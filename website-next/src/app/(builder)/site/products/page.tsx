'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import MediaPicker from '@/components/builder/MediaPicker';
import { BuilderShell, Forbidden, Notice, useRequireAuth } from '@/components/builder/Shell';
import { useT } from '@/i18n';
import { ApiError, builderFetch } from '@/lib/builder-api';
import type { ProductRow, ProductsAdminResponse } from '@/lib/site-types';

type Patch = {
  selected: boolean;
  is_featured: boolean;
  override_title: string;
  override_price: string;
  override_description: string;
  image_media_id: number | null;
};

export default function ProductsPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const { t } = useT();

  const [rows, setRows] = useState<ProductRow[]>([]);
  const [meta, setMeta] = useState<ProductsAdminResponse['meta'] | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (q: string) => {
    try {
      const res = await builderFetch<ProductsAdminResponse>(`/products${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setRows(res.products);
      setMeta(res.meta);
      setSearch(res.search);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
      else if (e instanceof ApiError && e.status === 401) router.replace('/site/login');
      else setNotice({ kind: 'err', text: t('Could not load the products.') });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  useEffect(() => { if (ready) void load(query); }, [ready, query, load]);

  async function save(row: ProductRow, patch: Patch) {
    setBusy(true);
    setNotice(null);
    try {
      await builderFetch('/products/save', { method: 'POST', body: JSON.stringify({ product_id: row.id, ...patch }) });
      setNotice({ kind: 'ok', text: t('Product saved. Publish to update your website.') });
      await load(query);
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not save.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ProductRow) {
    setBusy(true);
    try {
      await builderFetch('/products/remove', { method: 'POST', body: JSON.stringify({ product_id: row.id }) });
      await load(query);
      setNotice({ kind: 'ok', text: t('Product removed from the website.') });
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : t('Could not remove.') });
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;
  if (forbidden) return <BuilderShell title={t('Products')}><Forbidden /></BuilderShell>;

  return (
    <BuilderShell title={t('Products on the website')}>
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}

      <form className="b-card b-row" onSubmit={(e) => { e.preventDefault(); setQuery(search); }}>
        <div>
          <label className="b-label">{t('Search your products')}</label>
          <input className="b-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('Name or code')} data-testid="product-search" />
        </div>
        <div style={{ alignSelf: 'end' }}>
          <button className="b-btn b-btn--primary" type="submit">{t('Search')}</button>
        </div>
      </form>

      <div className="b-card">
        <table className="b-table">
          <thead>
            <tr>
              <th>{t('Product')}</th><th>{t('Picture')}</th><th>{t('Shown')}</th><th>{t('Featured')}</th>
              <th>{t('What the website says')}</th><th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => <ProductRowItem key={row.id} row={row} busy={busy} onSave={save} onRemove={remove} />)}
            {rows.length === 0 && <tr><td colSpan={6} className="b-muted">{t('No products found.')}</td></tr>}
          </tbody>
        </table>
        {meta && (
          <p className="b-muted" style={{ marginTop: 10 }}>
            {t('Page {{page}} of {{pages}} · {{total}} products', { page: meta.current_page, pages: meta.last_page, total: meta.total })}
          </p>
        )}
      </div>
    </BuilderShell>
  );
}

function ProductRowItem({
  row,
  busy,
  onSave,
  onRemove,
}: {
  row: ProductRow;
  busy: boolean;
  onSave: (row: ProductRow, patch: Patch) => void;
  onRemove: (row: ProductRow) => void;
}) {
  const { t } = useT();
  const [selected, setSelected] = useState(row.selected);
  const [featured, setFeatured] = useState(row.site?.is_featured ?? false);
  const [title, setTitle] = useState(row.site?.override_title ?? '');
  const [price, setPrice] = useState(row.site?.override_price ?? '');
  const [description, setDescription] = useState(row.site?.override_description ?? '');
  const [image, setImage] = useState<number | null>(row.site?.image_media_id ?? null);

  return (
    <tr>
      <td>
        {row.name}<br /><span className="b-muted">{row.code}</span><br />
        <span className="b-muted">{t('Price')}: {row.sales_price ?? '—'}</span>
      </td>
      <td style={{ minWidth: 150 }}>
        <MediaPicker value={image} previewUrl={image === row.site?.image_media_id ? row.site?.image_url : null}
                     onChange={(id) => setImage(id)} testId={`product-image-${row.id}`} />
      </td>
      <td><input type="checkbox" checked={selected} onChange={(e) => setSelected(e.target.checked)} aria-label={t('Show {{name}}', { name: row.name })} /></td>
      <td><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} aria-label={t('Feature {{name}}', { name: row.name })} /></td>
      <td style={{ minWidth: 260 }}>
        <input className="b-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('Title (blank: the product name)')} aria-label={t('Title override')} />
        <input className="b-input" style={{ marginTop: 6 }} type="number" min={0} step="0.01" value={price}
               onChange={(e) => setPrice(e.target.value)} placeholder={t('Price (blank: the sales price)')} aria-label={t('Price override')} />
        <textarea className="b-textarea" style={{ marginTop: 6, minHeight: 70 }} value={description} maxLength={4000}
                  onChange={(e) => setDescription(e.target.value)} placeholder={t('Description (blank: the product description)')} aria-label={t('Description override')} />
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>
        <button className="b-btn" disabled={busy}
                onClick={() => onSave(row, { selected, is_featured: featured, override_title: title, override_price: price, override_description: description, image_media_id: image })}>
          {t('Save')}
        </button>{' '}
        <button className="b-btn b-btn--danger" disabled={busy} onClick={() => onRemove(row)}>{t('Remove')}</button>
      </td>
    </tr>
  );
}
