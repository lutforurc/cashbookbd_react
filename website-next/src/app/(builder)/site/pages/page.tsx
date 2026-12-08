'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BuilderShell, Forbidden, Notice, useRequireAuth } from '@/components/builder/Shell';
import { ApiError, builderFetch } from '@/lib/builder-api';
import type { BuilderPage, MediaItem, PagesResponse } from '@/lib/site-types';
import { useT } from '@/i18n';
import MediaPicker from '@/components/builder/MediaPicker';

type Note = { kind: 'ok' | 'err'; text: string } | null;
type PageSettings = {
  title: string; slug: string; status: boolean;
  // og_image_id left out = keep the current share image.
  seo: { title: string; description: string; og_image_id?: number | null };
};

export default function PagesListPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const { t } = useT();

  const [pages, setPages] = useState<BuilderPage[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<Note>(null);
  const [newTitle, setNewTitle] = useState('');
  const [justAdded, setJustAdded] = useState<BuilderPage | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await builderFetch<PagesResponse>('/pages');
      setPages(res.pages);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
      else if (e instanceof ApiError && e.status === 401) router.replace('/site/login');
      else setNotice({ kind: 'err', text: t('Could not load the pages.') });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]); // t is a new function every render; listing it would reload forever

  useEffect(() => { if (ready) void load(); }, [ready, load]);
  useEffect(() => {
    if (ready) builderFetch<{ media: MediaItem[] }>('/media').then((r) => setMedia(r.media)).catch(() => {});
  }, [ready]);

  // One wrapper for every write: busy flag, error notice, reload.
  async function run(work: () => Promise<string | void>, fallback: string) {
    setBusy(true);
    try {
      const text = await work();
      if (text) setNotice({ kind: 'ok', text });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t(fallback) });
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    void run(async () => {
      const res = await builderFetch<{ page: BuilderPage }>('/pages', { method: 'POST', body: JSON.stringify({ title: newTitle }) });
      setNewTitle('');
      setJustAdded(res.page);
      return t('Page added. Open the builder to add sections.');
    }, 'Could not add the page.');
  }

  function addToMenu(page: BuilderPage) {
    void run(async () => {
      const res = await builderFetch<{ added: boolean }>(`/pages/${page.id}/add-to-menu`, { method: 'POST' });
      setJustAdded(null);
      return res.added ? t('Added to the menu. Publish to show it on your website.') : t('This page is already in the menu.');
    }, 'Could not add the page to the menu.');
  }

  function save(page: BuilderPage, s: PageSettings) {
    if (s.slug.trim() && s.slug.trim() !== page.slug &&
        !window.confirm(t('Changing the address takes effect on the live website now. Old links to /{{slug}} will stop working. Menu and footer links will be updated in your draft; publish to put them live. Continue?', { slug: page.slug }))) {
      return;
    }
    void run(async () => {
      const res = await builderFetch<{ relinked: number }>(`/pages/${page.id}`, { method: 'PUT', body: JSON.stringify(s) });
      setOpenId(null);
      return res.relinked
        ? t('Page updated. {{n}} menu or footer links now point to the new address. Publish to put them live.', { n: res.relinked })
        : t('Page updated.');
    }, 'Could not update the page.');
  }

  function move(index: number, dir: -1 | 1) {
    const ids = pages.map((p) => p.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    void run(async () => {
      await builderFetch('/pages/order', { method: 'POST', body: JSON.stringify({ ids }) });
    }, 'Could not change the order.');
  }

  function makeHome(page: BuilderPage) {
    if (!window.confirm(t('Make "{{title}}" the home page of your website?', { title: page.title }))) return;
    void run(async () => {
      await builderFetch(`/pages/${page.id}/home`, { method: 'POST' });
      return t('Home page changed.');
    }, 'Could not change the home page.');
  }

  function remove(page: BuilderPage) {
    if (!window.confirm(t('Delete the page "{{title}}"? It disappears from the live website now and cannot be brought back.', { title: page.title }))) return;
    void run(async () => {
      await builderFetch(`/pages/${page.id}`, { method: 'DELETE' });
      return t('Page removed.');
    }, 'Could not remove the page.');
  }

  if (!ready) return null;
  if (forbidden) return <BuilderShell title={t('Pages')}><Forbidden /></BuilderShell>;

  return (
    <BuilderShell title={t('Pages')}>
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}

      {justAdded && (
        <div className="b-card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span>{t('Show "{{title}}" in the website menu?', { title: justAdded.title })}</span>
          <button className="b-btn b-btn--primary" disabled={busy} onClick={() => addToMenu(justAdded)}>{t('Add to menu')}</button>
          <button className="b-btn" onClick={() => setJustAdded(null)}>{t('Not now')}</button>
        </div>
      )}

      <div className="b-card">
        <form onSubmit={add} className="b-row">
          <div>
            <label className="b-label">{t('New page title')}</label>
            <input className="b-input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
                   placeholder={t('e.g. Our services')} data-testid="new-page-title" />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button className="b-btn b-btn--primary" type="submit" disabled={busy} data-testid="add-page">{t('Add page')}</button>
          </div>
        </form>
      </div>

      <div className="b-card">
        <p className="b-label">{t('Title, address, on/off and delete change the live website at once. Page content and SEO go live when you publish.')}</p>
        <table className="b-table">
          <thead>
            <tr><th>{t('Order')}</th><th>{t('Title')}</th><th>{t('Address')}</th><th>{t('Status')}</th><th>{t('Published')}</th><th /></tr>
          </thead>
          <tbody>
            {pages.map((page, i) => (
              <PageRow key={page.id} page={page} index={i} last={i === pages.length - 1} busy={busy} media={media}
                       open={openId === page.id} onToggle={() => setOpenId(openId === page.id ? null : page.id)}
                       onMove={move} onSave={save} onHome={makeHome} onRemove={remove} />
            ))}
          </tbody>
        </table>
      </div>
    </BuilderShell>
  );
}

function PageRow({
  page, index, last, busy, media, open, onToggle, onMove, onSave, onHome, onRemove,
}: {
  page: BuilderPage; index: number; last: boolean; busy: boolean; media: MediaItem[]; open: boolean;
  onToggle: () => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onSave: (page: BuilderPage, s: PageSettings) => void;
  onHome: (page: BuilderPage) => void;
  onRemove: (page: BuilderPage) => void;
}) {
  const { t } = useT();
  const live = page.status !== 0;

  return (
    <>
      <tr>
        <td style={{ whiteSpace: 'nowrap' }}>
          <button className="b-btn" disabled={busy || index === 0} onClick={() => onMove(index, -1)} aria-label={t('Move up')}>↑</button>{' '}
          <button className="b-btn" disabled={busy || last} onClick={() => onMove(index, 1)} aria-label={t('Move down')}>↓</button>
        </td>
        <td>{page.title}</td>
        <td>{page.is_home ? '/' : `/${page.slug}`}</td>
        <td>{live ? t('On') : t('Off')}</td>
        <td>{page.is_published ? t('Yes') : t('No')}{page.is_home ? ` · ${t('Home page')}` : ''}</td>
        <td style={{ whiteSpace: 'nowrap' }}>
          <Link className="b-btn" href={`/site/pages/${page.id}/builder`}>{t('Builder')}</Link>{' '}
          <Link className="b-btn" href={`/site/pages/${page.id}/preview`}>{t('Preview')}</Link>{' '}
          <button className="b-btn" disabled={busy} onClick={onToggle} aria-expanded={open}>{t('Settings')}</button>{' '}
          {!page.is_home && (
            <>
              <button className="b-btn" disabled={busy} onClick={() => onHome(page)}>{t('Set as home page')}</button>{' '}
              <button className="b-btn b-btn--danger" disabled={busy} onClick={() => onRemove(page)}>{t('Delete')}</button>
            </>
          )}
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6}><SettingsPanel page={page} busy={busy} media={media} onSave={onSave} /></td>
        </tr>
      )}
    </>
  );
}

function SettingsPanel({ page, busy, media, onSave }: {
  page: BuilderPage; busy: boolean; media: MediaItem[];
  onSave: (page: BuilderPage, s: PageSettings) => void;
}) {
  const { t } = useT();
  const [title, setTitle] = useState(page.title);
  const [slug, setSlug] = useState(page.slug);
  const [status, setStatus] = useState(page.status !== 0);
  const [seoTitle, setSeoTitle] = useState(page.seo?.title ?? '');
  const [seoDesc, setSeoDesc] = useState(page.seo?.description ?? '');
  // undefined = untouched, so a media list that has not loaded yet never clears the image.
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  // The API stores the share image as a URL; map it back to the media item it came from.
  const imageId = picked !== undefined ? picked : media.find((m) => m.url === page.seo?.og_image)?.id ?? null;

  return (
    <div className="b-row">
      <div>
        <label className="b-label">{t('Title')}</label>
        <input className="b-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
      </div>
      <div>
        <label className="b-label">{t('Address (slug)')}</label>
        <input className="b-input" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={150} disabled={page.is_home} />
      </div>
      <div>
        <label className="b-label">{t('Status')}</label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input type="checkbox" checked={status} disabled={page.is_home} onChange={(e) => setStatus(e.target.checked)} /> {t('Show on the website')}
        </label>
      </div>
      <div>
        <label className="b-label">{t('SEO title')}</label>
        <input className="b-input" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} maxLength={70} />
      </div>
      <div>
        <label className="b-label">{t('SEO description')}</label>
        <textarea className="b-input" value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} maxLength={170} rows={2} />
      </div>
      <div>
        <MediaPicker label={t('Share image')} value={imageId} media={media}
                     previewUrl={picked === undefined ? page.seo?.og_image ?? null : null}
                     onChange={(id) => setPicked(id)} />
      </div>
      <div style={{ alignSelf: 'end' }}>
        <button className="b-btn b-btn--primary" disabled={busy || !title.trim()}
                onClick={() => onSave(page, { title, slug, status, seo: { title: seoTitle, description: seoDesc, og_image_id: picked } })}>
          {t('Save')}
        </button>
      </div>
    </div>
  );
}
