'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FieldEditor, type FieldCtx } from '@/components/builder/Fields';
import { BuilderShell, Forbidden, Notice, useRequireAuth } from '@/components/builder/Shell';
import { useT } from '@/i18n';
import { ApiError, builderFetch } from '@/lib/builder-api';
import type { BuilderPayload, FieldDef, Section, SectionDef } from '@/lib/site-types';

const HISTORY = 30;
const AUTOSAVE_MS = 30_000;

// English names of the known section types; t() turns them into Bangla. An
// unknown type falls back to the label the API sent.
const SECTION_NAMES: Record<string, string> = {
  hero: 'Hero', text: 'Text', image: 'Image', gallery: 'Gallery', features: 'Services / Features',
  products: 'Products', testimonials: 'Testimonials', faq: 'FAQ', contact: 'Contact',
  cta: 'Call to action', divider: 'Divider',
};

function defaultsFor(fields: FieldDef[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.type === 'group') out[field.key] = defaultsFor(field.fields ?? []);
    else if (field.type === 'repeater') out[field.key] = [];
    else if (field.type === 'bool') out[field.key] = field.default ?? false;
    else out[field.key] = field.default ?? '';
  }
  return out;
}

const newId = () => 'sec_' + Math.random().toString(36).slice(2, 10);

function blankSection(def: SectionDef): Section {
  return { id: newId(), type: def.type, enabled: true, props: defaultsFor(def.fields) };
}

export default function BuilderClient({ pageId }: { pageId: number }) {
  const ready = useRequireAuth();
  const router = useRouter();
  const { t } = useT();

  const [payload, setPayload] = useState<BuilderPayload | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [past, setPast] = useState<Section[][]>([]);
  const [future, setFuture] = useState<Section[][]>([]);

  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;
  const editSeq = useRef(0); // bumps on every edit; a save only clears `dirty` if none came in meanwhile
  const lastEdit = useRef<{ key?: string; at: number }>({ at: 0 });
  const dragFrom = useRef<number | null>(null);

  const typeName = (type: string) =>
    t(SECTION_NAMES[type] ?? payload?.schema.find((s) => s.type === type)?.label ?? type);

  const load = useCallback(async () => {
    try {
      const res = await builderFetch<BuilderPayload>(`/pages/${pageId}`);
      setPayload(res);
      setSections(res.content.sections ?? []);
      setSelected(res.content.sections?.[0]?.id ?? null);
      setPast([]);
      setFuture([]);
      editSeq.current++;
      setDirty(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
      else if (e instanceof ApiError && e.status === 401) router.replace('/site/login');
      else if (e instanceof ApiError && e.status === 404) setNotice({ kind: 'err', text: t('That page does not exist.') });
      else setNotice({ kind: 'err', text: t('Could not load the page.') });
    }
  // t is a fresh function every render; the language does not change what is loaded.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, router]);

  useEffect(() => { if (ready) void load(); }, [ready, load]);

  /** Every edit goes through here: one undo step, except rapid edits to the same field which merge. */
  function change(next: Section[], mergeKey?: string) {
    const now = Date.now();
    const merge = mergeKey && lastEdit.current.key === mergeKey && now - lastEdit.current.at < 1000;
    if (!merge) {
      setPast((p) => [...p, sections].slice(-HISTORY));
      setFuture([]);
    }
    lastEdit.current = { key: mergeKey, at: now };
    setSections(next);
    editSeq.current++;
    setDirty(true);
  }

  function undo() {
    if (!past.length) return;
    setFuture((f) => [sections, ...f].slice(0, HISTORY));
    setSections(past[past.length - 1]);
    setPast(past.slice(0, -1));
    lastEdit.current = { at: 0 };
    editSeq.current++;
    setDirty(true);
  }

  function redo() {
    if (!future.length) return;
    setPast((p) => [...p, sections].slice(-HISTORY));
    setSections(future[0]);
    setFuture(future.slice(1));
    lastEdit.current = { at: 0 };
    editSeq.current++;
    setDirty(true);
  }

  function update(sectionId: string, patch: Partial<Section>, mergeKey?: string) {
    change(sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)), mergeKey);
  }

  function moveTo(from: number, to: number) {
    if (from === to || to < 0 || to >= sections.length) return;
    const copy = sections.slice();
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    change(copy);
  }

  function addSection(type: string, at = sections.length) {
    const def = payload?.schema.find((s) => s.type === type);
    if (!def) return;
    const section = blankSection(def);
    change([...sections.slice(0, at), section, ...sections.slice(at)]);
    setSelected(section.id);
  }

  function duplicate(index: number) {
    const copy: Section = { ...structuredClone(sections[index]), id: newId() };
    change([...sections.slice(0, index + 1), copy, ...sections.slice(index + 1)]);
    setSelected(copy.id);
  }

  function removeSection(id: string) {
    change(sections.filter((s) => s.id !== id));
  }

  async function saveDraft(quiet = false): Promise<boolean> {
    const seq = editSeq.current;
    setSaving(true);
    if (!quiet) setNotice(null);
    try {
      await builderFetch(`/pages/${pageId}/draft`, {
        method: 'POST',
        body: JSON.stringify({ content: { version: 1, sections: sectionsRef.current } }),
      });
      if (!quiet) setNotice({ kind: 'ok', text: t('Draft saved.') });
      if (editSeq.current === seq) setDirty(false);
      return true;
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not save the draft.') });
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Autosave 30 s after the last change.
  const saveRef = useRef(saveDraft);
  saveRef.current = saveDraft;
  useEffect(() => {
    if (!dirty || busy) return;
    const timer = window.setTimeout(() => void saveRef.current(true), AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [sections, dirty, busy]);

  // Warn before the tab closes or reloads with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Ctrl+Z / Ctrl+Y (and Ctrl+Shift+Z). Inside a text box the browser's own undo wins.
  const keysRef = useRef({ undo, redo });
  keysRef.current = { undo, redo };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); keysRef.current.undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); keysRef.current.redo(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function openPreview() {
    // Open the tab now, inside the click, so the popup blocker lets it through.
    const tab = window.open('about:blank', '_blank');
    if (dirty && !(await saveDraft(true))) { tab?.close(); return; }
    const url = `/site/pages/${pageId}/preview`;
    if (tab) tab.location.href = url;
    else window.location.href = url;
  }

  async function publish() {
    setBusy(true);
    setNotice(null);
    try {
      if (dirty && !(await saveDraft(true))) return;
      const res = await builderFetch<{ message?: string }>(`/pages/${pageId}/publish`, { method: 'POST' });
      setNotice({ kind: 'ok', text: res.message ?? t('Page published.') });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not publish.') });
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!window.confirm(t('Discard your draft edits and go back to the published page?'))) return;
    setBusy(true);
    try {
      await builderFetch(`/pages/${pageId}/discard`, { method: 'POST' });
      await load();
      setNotice({ kind: 'ok', text: t('Draft discarded.') });
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not discard.') });
    } finally {
      setBusy(false);
    }
  }

  async function resetSection(id: string) {
    setBusy(true);
    try {
      // The reset works on the saved draft, and reloads it: keep unsaved edits first.
      if (dirty && !(await saveDraft(true))) return;
      await builderFetch(`/pages/${pageId}/reset-section`, { method: 'POST', body: JSON.stringify({ section_id: id }) });
      await load();
      setNotice({ kind: 'ok', text: t('Section reset to its default.') });
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not reset.') });
    } finally {
      setBusy(false);
    }
  }

  async function restoreRevision(revisionId: number) {
    const ask = dirty
      ? t('Restore this version as the draft? Your unsaved edits will be lost.')
      : t('Restore this version as the draft?');
    if (!window.confirm(ask)) return;
    setBusy(true);
    try {
      await builderFetch(`/pages/${pageId}/revisions/${revisionId}/restore`, { method: 'POST' });
      await load();
      setNotice({ kind: 'ok', text: t('Version restored to the draft.') });
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not restore.') });
    } finally {
      setBusy(false);
    }
  }

  async function uploadMedia(file: File | null) {
    if (!file) return;
    setBusy(true);
    const body = new FormData();
    body.append('file', file);
    try {
      const res = await builderFetch<{ id: number; url: string; path: string }>('/media', { method: 'POST', body });
      setPayload((p) => (p ? { ...p, media: [{ id: res.id, url: res.url, path: res.path, alt: null, width: null, height: null }, ...p.media] } : p));
      setNotice({ kind: 'ok', text: t('Image uploaded.') });
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Upload failed.') });
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;

  const title = payload ? `${t('Builder')} — ${payload.page.title}` : t('Builder');

  if (forbidden) return <BuilderShell title={title}><Forbidden /></BuilderShell>;
  if (!payload) return <BuilderShell title={title}>{notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : <p className="b-muted">{t('Loading…')}</p>}</BuilderShell>;

  const ctx: FieldCtx = { media: payload.media, iconOptions: payload.icon_options };
  const status = saving ? t('Saving…') : dirty ? t('Unsaved') : t('Saved');

  const addOptions = (
    <>
      <option value="">{t('— choose a section —')}</option>
      {payload.schema.map((def) => <option value={def.type} key={def.type}>{typeName(def.type)}</option>)}
    </>
  );

  return (
    <BuilderShell title={title}>
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}

      <div className="b-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="b-btn b-btn--primary" disabled={busy || saving} onClick={() => saveDraft()} data-testid="save-draft">{t('Save draft')}</button>
        <button className="b-btn" disabled={busy || saving} onClick={publish} data-testid="publish-page">{t('Publish')}</button>
        <button className="b-btn b-btn--danger" disabled={busy || saving} onClick={discard}>{t('Discard draft')}</button>
        <button className="b-btn" disabled={busy || saving} onClick={openPreview} data-testid="open-preview">{t('Preview')}</button>
        <button className="b-btn" disabled={!past.length} onClick={undo} title={t('Undo (Ctrl+Z)')} data-testid="undo">↶ {t('Undo')}</button>
        <button className="b-btn" disabled={!future.length} onClick={redo} title={t('Redo (Ctrl+Y)')} data-testid="redo">↷ {t('Redo')}</button>
        <Link
          className="b-btn"
          href="/site/pages"
          onClick={(e) => { if (dirty && !window.confirm(t('You have unsaved edits. Leave anyway?'))) e.preventDefault(); }}
        >
          ← {t('Pages')}
        </Link>
        <span className="b-pill" data-testid="save-status" aria-live="polite">{status}</span>
      </div>

      <div className="b-row" style={{ alignItems: 'flex-start' }}>
        <div className="b-card" style={{ flex: '1 1 340px' }}>
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>{t('Sections')}</h2>

          <ul className="b-sections">
            {sections.map((section, index) => (
              <li
                key={section.id}
                className={`b-section${section.id === selected ? ' is-active' : ''}`}
                data-testid="section-item"
                onDragOver={(e) => { if (dragFrom.current !== null) e.preventDefault(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom.current !== null) moveTo(dragFrom.current, index);
                  dragFrom.current = null;
                }}
              >
                <div
                  className="b-section-head"
                  draggable
                  onDragStart={(e) => { dragFrom.current = index; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', section.id); }}
                  onDragEnd={() => { dragFrom.current = null; }}
                  style={{ cursor: 'grab' }}
                >
                  <span aria-hidden="true" title={t('Drag to reorder')}>⠿</span>
                  <button type="button" onClick={() => moveTo(index, index - 1)} disabled={index === 0} aria-label={t('Move up')}>↑</button>
                  <button type="button" onClick={() => moveTo(index, index + 1)} disabled={index === sections.length - 1} aria-label={t('Move down')}>↓</button>
                  <button type="button" className="grow" onClick={() => setSelected(section.id)}>
                    {typeName(section.type)}
                  </button>
                  <label title={t('Show this section on the page')} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem' }}>
                    <input type="checkbox" checked={section.enabled} onChange={(e) => update(section.id, { enabled: e.target.checked })} />
                    {t('Show')}
                  </label>
                  <button type="button" onClick={() => duplicate(index)} title={t('Duplicate')} aria-label={t('Duplicate')} data-testid="duplicate-section">⧉</button>
                  <button type="button" onClick={() => resetSection(section.id)} title={t('Reset to default')}>{t('reset')}</button>
                  <button type="button" className="b-btn--danger" onClick={() => removeSection(section.id)} title={t('Remove')} aria-label={t('Remove')}>✕</button>
                </div>

                {section.id === selected && (
                  <div className="b-editor">
                    {(payload.schema.find((s) => s.type === section.type)?.fields ?? []).map((field) => (
                      <div key={field.key} style={{ marginBottom: 12 }}>
                        <FieldEditor
                          field={field}
                          value={(section.props as Record<string, unknown>)[field.key]}
                          onChange={(next) => update(section.id, { props: { ...section.props, [field.key]: next } }, `${section.id}:${field.key}`)}
                          ctx={ctx}
                        />
                      </div>
                    ))}
                    <label className="b-label">{t('Insert section below')}</label>
                    <select className="b-select" value="" onChange={(e) => e.target.value && addSection(e.target.value, index + 1)} data-testid="insert-below">
                      {addOptions}
                    </select>
                  </div>
                )}
              </li>
            ))}
          </ul>

          <div style={{ marginTop: 12 }}>
            <label className="b-label">{t('Add a section')}</label>
            <select className="b-select" value="" onChange={(e) => e.target.value && addSection(e.target.value)} data-testid="add-section">
              {addOptions}
            </select>
          </div>
        </div>

        <div className="b-card" style={{ flex: '1 1 300px' }}>
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>{t('Media')}</h2>
          <input type="file" accept="image/*" onChange={(e) => uploadMedia(e.target.files?.[0] ?? null)} data-testid="upload-media" />
          <div className="b-media-grid" style={{ marginTop: 12 }}>
            {payload.media.map((m) => <img src={m.url} alt={m.alt ?? ''} key={m.id} />)}
          </div>

          <h2 style={{ fontSize: '1rem', marginTop: 20 }}>{t('History')}</h2>
          <ul className="b-muted" style={{ paddingLeft: 18 }}>
            {payload.revisions.map((r) => (
              <li key={r.id} style={{ marginBottom: 4 }}>
                {r.label ?? t('Revision')} <span style={{ opacity: .7 }}>{r.created_at ?? ''}</span>{' '}
                <button type="button" className="b-btn" disabled={busy || saving} onClick={() => restoreRevision(r.id)} data-testid="restore-revision" style={{ padding: '2px 8px' }}>
                  {t('Restore')}
                </button>
              </li>
            ))}
            {payload.revisions.length === 0 && <li>{t('No revisions yet.')}</li>}
          </ul>

          <h2 style={{ fontSize: '1rem', marginTop: 20 }}>{t('Page')}</h2>
          <p className="b-muted">{t('Slug')}: /{payload.page.slug} · {payload.page.is_published ? t('published') : t('not published')}</p>
        </div>
      </div>
    </BuilderShell>
  );
}
