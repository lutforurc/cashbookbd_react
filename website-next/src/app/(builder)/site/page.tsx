'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { BuilderShell, Forbidden, Notice, useRequireAuth } from '@/components/builder/Shell';
import { useT } from '@/i18n';
import { ApiError, builderFetch } from '@/lib/builder-api';
import type { NavItem, PagesResponse, SetupResponse, SiteFooter, SiteTheme } from '@/lib/site-types';

const COLORS = [
  ['primary_color', 'Main colour'],
  ['secondary_color', 'Second colour'],
  ['accent_color', 'Highlight colour'],
  ['text_color', 'Text colour'],
  ['bg_color', 'Background colour'],
] as const;

const SOCIALS = [
  ['facebook', 'Facebook link'],
  ['instagram', 'Instagram link'],
  ['youtube', 'YouTube link'],
  ['whatsapp', 'WhatsApp link'],
] as const;

type VerifyResult = { verified: boolean; txt_name?: string; txt_value?: string; message?: string };

export default function SetupPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const { t } = useT();

  const [data, setData] = useState<SetupResponse | null>(null);
  const [theme, setTheme] = useState<SiteTheme | null>(null);
  const [form, setForm] = useState({ subdomain: '', custom_domain: '', seo_title: '', seo_description: '' });
  const [template, setTemplate] = useState('');
  const [pageUrls, setPageUrls] = useState<{ url: string; title: string }[]>([]);
  const [verify, setVerify] = useState<VerifyResult | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await builderFetch<SetupResponse>('');
      setData(res);
      setTheme({ ...res.site.theme, language: res.site.theme.language ?? 'en' });
      setForm({
        subdomain: res.site.subdomain,
        custom_domain: res.site.custom_domain ?? '',
        seo_title: res.site.seo.title ?? '',
        seo_description: res.site.seo.description ?? '',
      });
      setTemplate((cur) => (cur && res.templates[cur] ? cur : Object.keys(res.templates)[0] ?? ''));
      // The menu's URL picker offers the site's own pages; a failure here only loses the suggestions.
      builderFetch<PagesResponse>('/pages')
        .then((p) => setPageUrls([
          ...p.pages.map((pg) => ({ url: pg.is_home ? '/' : `/${pg.slug}`, title: pg.title })),
          { url: '/products', title: 'Products' },
        ]))
        .catch(() => undefined);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
      else if (e instanceof ApiError && e.status === 401) router.replace('/site/login');
      else setNotice({ kind: 'err', text: 'Could not load the website.' });
    }
  }, [router]);

  useEffect(() => { if (ready) void load(); }, [ready, load]);

  async function post(path: string, body?: unknown, okText = 'Saved.') {
    setBusy(true);
    setNotice(null);
    try {
      const res = await builderFetch<{ message?: string }>(path, {
        method: 'POST',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      setNotice({ kind: 'ok', text: res.message ?? okText });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  }

  async function upload(field: 'logo' | 'favicon', file: File | null) {
    if (!file) return;
    setBusy(true);
    setNotice(null);
    const body = new FormData();
    body.append('file', file);
    try {
      await builderFetch(`/${field}`, { method: 'POST', body });
      setNotice({ kind: 'ok', text: 'Uploaded. Remember to publish.' });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : 'Upload failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function verifyDomain() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await builderFetch<VerifyResult>('/setup/verify-domain', { method: 'POST' });
      setVerify(res);
      if (res.message) setNotice({ kind: res.verified ? 'ok' : 'err', text: res.message });
      if (res.verified) await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;
  if (forbidden) return <BuilderShell title="Website setup"><Forbidden /></BuilderShell>;
  if (!data || !theme) return <BuilderShell title="Website setup"><p className="b-muted">{t('Loading…')}</p></BuilderShell>;

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setT = <K extends keyof SiteTheme>(key: K, value: SiteTheme[K]) => setTheme((th) => (th ? { ...th, [key]: value } : th));
  const setFooter = <K extends keyof SiteFooter>(key: K, value: SiteFooter[K]) => setT('footer', { ...theme.footer, [key]: value });

  const online = data.site.status === 1;
  const savedDomain = data.site.custom_domain;
  const txtName = verify?.txt_name ?? data.site.domain_txt_name;
  const txtValue = verify?.txt_value ?? data.site.domain_txt_value;

  return (
    <BuilderShell title="Website setup">
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}

      <div className="b-card">
        <div className="b-row">
          <div><span className="b-label">{t('Pages')}</span>{data.counts.pages}</div>
          <div><span className="b-label">{t('Products shown')}</span>{data.counts.products}</div>
          <div><span className="b-label">{t('Unread messages')}</span>{data.counts.unread_messages}</div>
          <div><span className="b-label">{t('Media')}</span>{data.counts.media}</div>
        </div>
        <p className="b-muted" style={{ marginTop: 12 }}>
          {t('Public address:')} <a href={data.public_url} target="_blank" rel="noreferrer">{data.public_url}</a>
          {' · '}{data.site.has_been_published ? t('published') : t('not published yet')}
        </p>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}>
          <input type="checkbox" checked={online} disabled={busy} data-testid="site-online"
                 onChange={(e) => post('/settings', { status: e.target.checked },
                   e.target.checked ? 'The site is online.' : 'The site is offline.')} />
          <strong>{t('Site online')}</strong>
          <span className="b-muted">
            {online ? t('Visitors can see the published site.') : t('Visitors see nothing until you switch this on.')}
          </span>
        </label>
      </div>

      <div className="b-card">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('Template')}</h2>
        {Object.keys(data.templates).length === 0 ? (
          <p className="b-muted">{t('No templates are published yet.')}</p>
        ) : (
          <div className="b-row">
            <div>
              <label className="b-label">{t('Start from')}</label>
              <select className="b-select" value={template} onChange={(e) => setTemplate(e.target.value)}>
                {Object.entries(data.templates).map(([key, tp]) => <option value={key} key={key}>{tp.label}</option>)}
              </select>
              <p className="b-muted" style={{ marginTop: 6 }}>{data.templates[template]?.description}</p>
            </div>
            <div style={{ alignSelf: 'end' }}>
              <button className="b-btn" disabled={busy || !template} onClick={() => post('/template', { template }, 'Template applied to your draft.')}>
                {t('Apply to draft')}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="b-card">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('Identity')}</h2>
        <div className="b-row">
          <div>
            <label className="b-label">{t('Subdomain')}</label>
            <input className="b-input" value={form.subdomain} onChange={(e) => set('subdomain', e.target.value)} />
          </div>
          <div>
            <label className="b-label">{t('Custom domain')}</label>
            <input className="b-input" value={form.custom_domain} placeholder="www.example.com"
                   onChange={(e) => set('custom_domain', e.target.value)} />
          </div>
          <div>
            <label className="b-label">{t('Site language')}</label>
            <select className="b-select" value={theme.language} onChange={(e) => setT('language', e.target.value as SiteTheme['language'])}>
              <option value="en">English</option>
              <option value="bn">বাংলা</option>
            </select>
          </div>
        </div>

        {savedDomain && (
          <div style={{ marginTop: 12 }} data-testid="domain-verify">
            <p style={{ margin: '0 0 6px' }}>
              <strong>{savedDomain}</strong>{' '}
              <span className="b-pill">{data.site.custom_domain_verified || verify?.verified ? t('Verified') : t('Not verified')}</span>
            </p>
            {!(data.site.custom_domain_verified || verify?.verified) && (
              <>
                <p className="b-muted" style={{ margin: '0 0 6px' }}>
                  {t('Add this TXT record at your domain provider, then press Verify. DNS changes can take a few hours.')}
                </p>
                {txtName && txtValue && (
                  <div className="b-row">
                    <div><span className="b-label">{t('Name')}</span><code>{txtName}</code></div>
                    <div><span className="b-label">{t('Value')}</span><code style={{ wordBreak: 'break-all' }}>{txtValue}</code></div>
                  </div>
                )}
                <button className="b-btn" style={{ marginTop: 8 }} disabled={busy} onClick={verifyDomain}>{t('Verify')}</button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="b-card">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('Theme')}</h2>
        <div className="b-row">
          {COLORS.map(([token, label]) => (
            <div key={token}>
              <label className="b-label">{t(label)}</label>
              <input className="b-input" type="color" value={String(theme[token])} onChange={(e) => setT(token, e.target.value)} />
            </div>
          ))}
        </div>
        <div className="b-row" style={{ marginTop: 12 }}>
          <div>
            <label className="b-label">{t('Heading font')}</label>
            <select className="b-select" value={theme.heading_font} onChange={(e) => setT('heading_font', e.target.value)}>
              {Object.entries(data.fonts).map(([k, f]) => <option value={k} key={k}>{f.label}</option>)}
            </select>
          </div>
          <div>
            <label className="b-label">{t('Body font')}</label>
            <select className="b-select" value={theme.body_font} onChange={(e) => setT('body_font', e.target.value)}>
              {Object.entries(data.fonts).map(([k, f]) => <option value={k} key={k}>{f.label}</option>)}
            </select>
          </div>
          <div>
            <label className="b-label">{t('Corner radius')}</label>
            <input className="b-input" type="number" min={0} max={32} value={theme.base_radius}
                   onChange={(e) => setT('base_radius', Number(e.target.value))} />
          </div>
        </div>
        <div className="b-row" style={{ marginTop: 12 }}>
          <div>
            <label className="b-label">{t('Button style')}</label>
            <select className="b-select" value={theme.button_style} onChange={(e) => setT('button_style', e.target.value as never)}>
              <option value="solid">{t('Solid')}</option><option value="outline">{t('Outline')}</option><option value="pill">{t('Pill')}</option>
            </select>
          </div>
          <div>
            <label className="b-label">{t('Container width')}</label>
            <select className="b-select" value={theme.container_width} onChange={(e) => setT('container_width', e.target.value as never)}>
              <option value="narrow">{t('Narrow')}</option><option value="normal">{t('Normal')}</option>
              <option value="wide">{t('Wide')}</option><option value="full">{t('Full')}</option>
            </select>
          </div>
          <div>
            <label className="b-label">{t('Header style')}</label>
            <select className="b-select" value={theme.header_style} onChange={(e) => setT('header_style', e.target.value as never)}>
              <option value="light">{t('Light')}</option><option value="dark">{t('Dark')}</option><option value="transparent">{t('Transparent')}</option>
            </select>
          </div>
        </div>
      </div>

      <datalist id="site-page-urls">
        {pageUrls.map((p) => <option value={p.url} key={p.url}>{p.title}</option>)}
      </datalist>

      <div className="b-card" data-testid="menu-editor">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('Menu')}</h2>
        <p className="b-muted" style={{ marginTop: 0 }}>{t('The links in the top bar of your site. Pick one of your pages or type any address.')}</p>
        <LinkList items={theme.nav ?? []} onChange={(nav) => setT('nav', nav)} />
      </div>

      <div className="b-card" data-testid="footer-editor">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('Footer')}</h2>
        <label className="b-label">{t('About text')}</label>
        <textarea className="b-textarea" maxLength={600} value={theme.footer?.about ?? ''} onChange={(e) => setFooter('about', e.target.value)} />
        <label className="b-label" style={{ marginTop: 10 }}>{t('Copyright line')}</label>
        <input className="b-input" maxLength={200} value={theme.footer?.copyright ?? ''} onChange={(e) => setFooter('copyright', e.target.value)} />
        <div className="b-label" style={{ marginTop: 10 }}>{t('Footer links')}</div>
        <LinkList items={theme.footer?.links ?? []} onChange={(links) => setFooter('links', links)} />
        <div className="b-row" style={{ marginTop: 12 }}>
          {SOCIALS.map(([key, label]) => (
            <div key={key}>
              <label className="b-label">{t(label)}</label>
              <input className="b-input" type="url" placeholder="https://" value={theme.footer?.[key] ?? ''}
                     onChange={(e) => setFooter(key, e.target.value)} />
            </div>
          ))}
        </div>
      </div>

      <div className="b-card">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('SEO')}</h2>
        <div className="b-row">
          <div>
            <label className="b-label">{t('Title')}</label>
            <input className="b-input" maxLength={70} value={form.seo_title} onChange={(e) => set('seo_title', e.target.value)} />
          </div>
          <div>
            <label className="b-label">{t('Description')}</label>
            <input className="b-input" maxLength={170} value={form.seo_description} onChange={(e) => set('seo_description', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="b-card">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>{t('Brand images')}</h2>
        <div className="b-row">
          <div>
            <label className="b-label">{t('Logo')}</label>
            <input type="file" accept="image/*" onChange={(e) => upload('logo', e.target.files?.[0] ?? null)} />
            {data.site.logo_url && <img src={data.site.logo_url} alt={t('Logo')} style={{ maxHeight: 44, marginTop: 8 }} />}
          </div>
          <div>
            <label className="b-label">{t('Favicon')}</label>
            <input type="file" accept="image/*" onChange={(e) => upload('favicon', e.target.files?.[0] ?? null)} />
            {data.site.favicon_url && <img src={data.site.favicon_url} alt={t('Favicon')} style={{ maxHeight: 32, marginTop: 8 }} />}
          </div>
        </div>
      </div>

      <div className="b-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="b-btn" disabled={busy} data-testid="save-settings"
                onClick={() => post('/settings', {
                  subdomain: form.subdomain,
                  custom_domain: form.custom_domain,
                  theme,
                  seo: { title: form.seo_title, description: form.seo_description },
                }, 'Saved. These changes are in your draft until you publish.')}>
          {t('Save draft')}
        </button>
        <button className="b-btn b-btn--primary" disabled={busy} data-testid="publish-site"
                onClick={() => post('/publish', undefined, 'Published. Your website is live.')}>
          {t('Publish')}
        </button>
        <Link className="b-btn" href="/site/templates">{t('Browse templates →')}</Link>
        <Link className="b-btn" href="/site/pages">{t('Manage pages →')}</Link>
      </div>
    </BuilderShell>
  );
}

/** Label + URL rows for the menu and the footer links. The URL box suggests the site's pages. */
function LinkList({ items, onChange }: { items: NavItem[]; onChange: (next: NavItem[]) => void }) {
  const { t } = useT();
  const move = (from: number, to: number) => {
    const copy = items.slice();
    [copy[from], copy[to]] = [copy[to], copy[from]];
    onChange(copy);
  };
  const edit = (index: number, patch: Partial<NavItem>) => onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));

  return (
    <div>
      {items.map((item, index) => (
        <div key={index} style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
          <input className="b-input" style={{ flex: '1 1 140px' }} maxLength={40} placeholder={t('Label')} aria-label={t('Label')}
                 value={item.label} onChange={(e) => edit(index, { label: e.target.value })} />
          <input className="b-input" style={{ flex: '2 1 200px' }} list="site-page-urls" placeholder={t('Page or address')}
                 aria-label={t('Page or address')} value={item.url} onChange={(e) => edit(index, { url: e.target.value })} />
          <button type="button" className="b-btn" aria-label={t('Move up')} disabled={index === 0} onClick={() => move(index, index - 1)}>↑</button>
          <button type="button" className="b-btn" aria-label={t('Move down')} disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>↓</button>
          <button type="button" className="b-btn b-btn--danger" onClick={() => onChange(items.filter((_, i) => i !== index))}>{t('Remove')}</button>
        </div>
      ))}
      <button type="button" className="b-btn" disabled={items.length >= 12} onClick={() => onChange([...items, { label: '', url: '/' }])}>
        {t('Add link')}
      </button>
    </div>
  );
}
