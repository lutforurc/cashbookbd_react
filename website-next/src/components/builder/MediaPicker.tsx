'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/i18n';
import { ApiError, builderFetch, getToken } from '@/lib/builder-api';
import type { MediaItem } from '@/lib/site-types';
import { mediaUrl } from '@/lib/url';

/**
 * The media library as a picker: the current picture, and a modal with a
 * thumbnail grid where an image is chosen, uploaded, given alt text or deleted.
 *
 * value is a media id, or a URL (a template's picture), or null.
 * `media` is what the caller already has, used to draw the current thumbnail
 * before the library is opened; the modal always reads the library fresh.
 */
export default function MediaPicker({
  value,
  onChange,
  media = [],
  label,
  previewUrl,
  testId,
}: {
  value: unknown;
  onChange: (id: number | null, item?: MediaItem) => void;
  media?: MediaItem[];
  label?: string;
  previewUrl?: string | null;
  testId?: string;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  // A picture uploaded inside the picker is not in the caller's list yet.
  const [picked, setPicked] = useState<MediaItem | null>(null);

  const id = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)) ? Number(value) : null;
  const known = id !== null ? media.find((m) => m.id === id) ?? (picked?.id === id ? picked : undefined) : undefined;
  const src = known?.url ?? (typeof value === 'string' && id === null ? value : null) ?? previewUrl ?? null;

  return (
    <div>
      {label && <label className="b-label">{label}</label>}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {src
          ? <img src={mediaUrl(src) ?? ''} alt="" style={{ height: 56, width: 56, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
          : <span className="b-muted">{t('No image')}</span>}
        <button type="button" className="b-btn" onClick={() => setOpen(true)} data-testid={testId}>
          {src ? t('Change image') : t('Choose image')}
        </button>
        {(id !== null || src) && (
          <button type="button" className="b-btn" onClick={() => onChange(null)}>{t('Clear')}</button>
        )}
      </div>
      {open && (
        <MediaModal
          selectedId={id}
          onClose={() => setOpen(false)}
          onPick={(item) => { setPicked(item); onChange(item.id, item); setOpen(false); }}
        />
      )}
    </div>
  );
}

function MediaModal({ selectedId, onClose, onPick }: { selectedId: number | null; onClose: () => void; onPick: (item: MediaItem) => void }) {
  const { t } = useT();
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [current, setCurrent] = useState<number | null>(selectedId);
  const [alt, setAlt] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    builderFetch<{ media: MediaItem[] }>('/media')
      .then((r) => setItems(r.media))
      .catch(() => { setItems([]); setMsg({ kind: 'err', text: t('Could not load the media library.') }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const chosen = items?.find((m) => m.id === current);
  useEffect(() => { setAlt(chosen?.alt ?? ''); }, [chosen?.id, chosen?.alt]);

  async function upload(file: File | null) {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const body = new FormData();
    body.append('file', file);
    try {
      const res = await builderFetch<{ id: number; url: string; path: string; media?: MediaItem }>('/media', { method: 'POST', body });
      const item = res.media ?? { id: res.id, url: res.url, path: res.path, alt: null, width: null, height: null };
      setItems((list) => [item, ...(list ?? [])]);
      setCurrent(item.id);
      setMsg({ kind: 'ok', text: t('Image uploaded.') });
    } catch (e) {
      setMsg({ kind: 'err', text: e instanceof ApiError ? e.message : t('Upload failed.') });
    } finally {
      setBusy(false);
    }
  }

  async function saveAlt() {
    if (!chosen) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await builderFetch<{ media: MediaItem }>(`/media/${chosen.id}`, { method: 'PUT', body: JSON.stringify({ alt }) });
      setItems((list) => (list ?? []).map((m) => (m.id === chosen.id ? res.media : m)));
      setMsg({ kind: 'ok', text: t('Alt text saved.') });
    } catch (e) {
      setMsg({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not save.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!chosen || !window.confirm(t('Delete this image from the media library?'))) return;
    setBusy(true);
    setMsg(null);
    try {
      // Direct fetch: a refusal (409) carries the places the image is used in.
      const token = getToken();
      const res = await fetch(`/api/site/media/${chosen.id}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'same-origin',
      });
      if (res.status === 409) {
        const body = (await res.json().catch(() => ({}))) as { used_in?: string[] };
        setMsg({ kind: 'err', text: t('This image is still in use, so it was not deleted: {{places}}', { places: (body.used_in ?? []).join(', ') }) });
        return;
      }
      if (!res.ok) throw new Error();
      setItems((list) => (list ?? []).filter((m) => m.id !== chosen.id));
      setCurrent(null);
      setMsg({ kind: 'ok', text: t('Image deleted.') });
    } catch {
      setMsg({ kind: 'err', text: t('Could not delete.') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={t('Media library')} onClick={onClose}
         style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="b-card" onClick={(e) => e.stopPropagation()}
           style={{ width: 'min(900px, 100%)', maxHeight: '90vh', overflow: 'auto', margin: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <strong style={{ fontSize: '1.05rem' }}>{t('Media library')}</strong>
          <span style={{ marginLeft: 'auto' }} />
          <label className="b-btn">
            {t('Upload image')}
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden disabled={busy}
                   onChange={(e) => { void upload(e.target.files?.[0] ?? null); e.target.value = ''; }} data-testid="media-picker-upload" />
          </label>
          <button type="button" className="b-btn" onClick={onClose}>{t('Close')}</button>
        </div>

        {msg && <div className={`b-msg b-msg--${msg.kind}`}>{msg.text}</div>}

        {items === null ? (
          <p className="b-muted">{t('Loading…')}</p>
        ) : items.length === 0 ? (
          <p className="b-muted">{t('No images yet. Upload one to start.')}</p>
        ) : (
          <div className="b-media-grid">
            {items.map((m) => (
              <button type="button" key={m.id} onClick={() => setCurrent(m.id)} onDoubleClick={() => onPick(m)}
                      title={m.alt ?? ''} aria-pressed={m.id === current}
                      style={{ padding: 0, border: 0, background: 'none', cursor: 'pointer', borderRadius: 8, outline: m.id === current ? '3px solid #2563eb' : 'none', outlineOffset: 1 }}>
                <img src={mediaUrl(m.url) ?? ''} alt={m.alt ?? ''} loading="lazy" style={{ display: 'block' }} />
              </button>
            ))}
          </div>
        )}

        {chosen && (
          <div className="b-row" style={{ marginTop: 14, borderTop: '1px solid #e2e8f0', paddingTop: 12, alignItems: 'end' }}>
            <div>
              <label className="b-label">{t('Alt text (describes the picture for search engines and screen readers)')}</label>
              <input className="b-input" value={alt} maxLength={255} onChange={(e) => setAlt(e.target.value)} />
              <p className="b-muted" style={{ margin: '6px 0 0', fontSize: '.8rem' }}>
                {chosen.width && chosen.height ? `${chosen.width} × ${chosen.height}px` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: '0 1 auto' }}>
              <button type="button" className="b-btn" disabled={busy} onClick={saveAlt}>{t('Save alt text')}</button>
              <button type="button" className="b-btn b-btn--danger" disabled={busy} onClick={remove}>{t('Delete')}</button>
              <button type="button" className="b-btn b-btn--primary" disabled={busy} onClick={() => onPick(chosen)} data-testid="media-picker-use">{t('Use this image')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
