'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { BuilderShell, Forbidden, useRequireAuth } from '@/components/builder/Shell';
import { SectionRenderer } from '@/components/sections';
import { SiteFooter, SiteHeader } from '@/components/site/Chrome';
import { useT } from '@/i18n';
import { ApiError, builderFetch } from '@/lib/builder-api';
import { brandOf } from '@/lib/brand';
import type { PreviewData } from '@/lib/site-types';
import { mediaUrl } from '@/lib/url';

type Device = 'desktop' | 'tablet' | 'mobile';

// Tablet and phone render in an iframe of that real width, so the site's media
// queries see a narrow viewport. Desktop renders in place at the window width.
const WIDTHS: Record<Exclude<Device, 'desktop'>, number> = { tablet: 820, mobile: 390 };
const DEVICE_NAMES: Record<Device, string> = { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' };

function SitePage({ data }: { data: PreviewData }) {
  const brand = brandOf(data.seo, data.page.seo, data.brand_fallback);
  return (
    <div style={{ background: 'var(--site-bg, #fff)' }}>
      <style dangerouslySetInnerHTML={{ __html: data.theme_css }} />
      <div className={`btnstyle-${data.theme.button_style || 'solid'}`}>
        {/* navigable={false}: the draft preview is a picture of the site,
            not a way out of the builder. */}
        <SiteHeader brand={brand} logoUrl={mediaUrl(data.logo_url)} nav={data.nav} headerStyle={data.theme.header_style} navigable={false} lang={data.theme.language === 'bn' ? 'bn' : 'en'} />
        <main>
          <SectionRenderer
            sections={data.content.sections}
            ctx={{ products: data.products, media: data.media, honeypot: 'company_website_url', lang: data.theme.language }}
          />
        </main>
        <SiteFooter brand={brand} footer={data.footer} navigable={false} lang={data.theme.language === 'bn' ? 'bn' : 'en'} />
      </div>
    </div>
  );
}

/**
 * Renders the saved DRAFT in the public layout, with the same section
 * components as the live site. `embed` renders the page alone, for the
 * device iframes.
 */
export default function PreviewClient({ pageId, embed = false }: { pageId: number; embed?: boolean }) {
  const ready = useRequireAuth();
  const router = useRouter();
  const { t } = useT();

  const [data, setData] = useState<PreviewData | null>(null);
  const [device, setDevice] = useState<Device>('desktop');
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await builderFetch<PreviewData>(`/pages/${pageId}/preview-data`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
      else if (e instanceof ApiError && e.status === 401) router.replace('/site/login');
    }
  }, [pageId, router]);

  useEffect(() => { if (ready) void load(); }, [ready, load]);

  if (!ready) return null;
  if (embed) return data ? <SitePage data={data} /> : null;
  if (forbidden) return <BuilderShell title={t('Preview')}><Forbidden /></BuilderShell>;
  if (!data) return <BuilderShell title={t('Preview')}><p className="b-muted">{t('Loading…')}</p></BuilderShell>;

  return (
    <BuilderShell title={`${t('Preview')} — ${data.page.title}`}>
      <div className="b-card" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="b-label" style={{ margin: 0 }}>{t('Device')}</span>
        {(['desktop', 'tablet', 'mobile'] as const).map((d) => (
          <button key={d} type="button" className="b-btn" disabled={device === d} onClick={() => setDevice(d)} data-testid={`device-${d}`}>
            {t(DEVICE_NAMES[d])}
          </button>
        ))}
        <span style={{ marginLeft: 'auto' }} />
        <Link className="b-btn" href={`/site/pages/${pageId}/builder`}>← {t('Back to builder')}</Link>
      </div>

      <div className="b-preview" data-testid="preview-frame">
        <div className="b-preview__bar"><span className="b-muted">{t('Draft preview · not public')}</span></div>

        {device === 'desktop' ? (
          <SitePage data={data} />
        ) : (
          <div style={{ width: '100%', overflowX: 'auto', background: '#e2e8f0', padding: 10 }}>
            <iframe
              key={device}
              src={`/site/pages/${pageId}/preview?embed=1`}
              title={t('Preview')}
              style={{ display: 'block', width: WIDTHS[device], height: '80vh', margin: '0 auto', border: 0, background: '#fff' }}
            />
          </div>
        )}
      </div>
    </BuilderShell>
  );
}
