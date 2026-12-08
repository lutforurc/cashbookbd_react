import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site/Chrome';
import { siteT } from '@/i18n/site';
import { absoluteUrl } from '@/lib/api';
import { brandOf } from '@/lib/brand';
import { getHome, getPage, getShell, getSiteLang } from '@/lib/site-data';
import type { Section } from '@/lib/site-types';
import { mediaUrl } from '@/lib/url';

// Rendered per request (the host decides the company); the reads underneath are
// fetch-cached per host for 60s -- see publicGet().
export const dynamic = 'force-dynamic';

const GOOGLE_FONTS: Record<string, string> = {
  inter: 'Inter:wght@400;600;700',
  poppins: 'Poppins:wght@400;600;700',
  roboto: 'Roboto:wght@400;500;700',
  merri: 'Merriweather:wght@400;700',
  hind: 'Hind+Siliguri:wght@400;500;600;700',
  notobn: 'Noto+Sans+Bengali:wght@400;600;700',
};

/**
 * Site-wide metadata. metadataBase makes every relative og:image / icon an
 * absolute URL on the visitor's host (without it Next fell back to localhost).
 */
export async function generateMetadata(): Promise<Metadata> {
  const shell = await getShell();
  if (!shell.ok) return {};

  const site = shell.data.site;
  const hasImage = Boolean(site.seo.og_image || site.logo_url);

  return {
    metadataBase: new URL(await absoluteUrl('/')),
    icons: site.favicon_url ? { icon: mediaUrl(site.favicon_url)! } : undefined,
    twitter: { card: hasImage ? 'summary_large_image' : 'summary' },
  };
}

/** The first contact section on the home page, else on the contact page. */
async function contactProps(): Promise<Record<string, unknown> | null> {
  const find = (sections: Section[]) =>
    sections.find((s) => s.enabled && s.type === 'contact')?.props as Record<string, unknown> | undefined;

  const home = await getHome();
  const fromHome = home.ok ? find(home.data.page.content.sections) : undefined;
  if (fromHome) return fromHome;

  const page = await getPage('contact');
  return (page.ok ? find(page.data.page.content.sections) : undefined) ?? null;
}

async function organizationJsonLd(name: string, logo: string | null, description?: string) {
  const url = await absoluteUrl('/');
  const contact = await contactProps();
  const text = (key: string) => (typeof contact?.[key] === 'string' ? (contact[key] as string).trim() : '');

  const address = text('address');
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    // A street address makes it a place people can visit.
    '@type': address ? 'LocalBusiness' : 'Organization',
    name,
    url,
  };
  if (logo) data.logo = new URL(logo, url).toString();
  if (address) data.address = address;
  if (text('phone')) data.telephone = text('phone');
  if (text('email')) data.email = text('email');
  if (description) data.description = description;

  // '<' escaped so a company's text can never close the script tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const shell = await getShell();

  // No resolvable site (disabled, or nobody has published): render the page
  // bare -- the page itself decides to redirect or 404.
  if (!shell.ok) {
    return <>{children}</>;
  }

  const site = shell.data.site;
  const lang = await getSiteLang();
  const brand = brandOf(site.seo, undefined, site.brand_fallback);
  const logoUrl = mediaUrl(site.logo_url);

  const chosen = [site.theme.heading_font, site.theme.body_font];
  // A Bangla site whose chosen fonts are Latin still needs a Bangla face for its
  // words: Hind Siliguri, which globals.css names as the fallback.
  if (lang === 'bn' && !chosen.some((k) => k === 'hind' || k === 'notobn')) chosen.push('hind');

  const families = Array.from(new Set(chosen)).filter((key) => GOOGLE_FONTS[key]);

  const fontHref = families.length
    ? `https://fonts.googleapis.com/css2?${families.map((k) => `family=${GOOGLE_FONTS[k]}`).join('&')}&display=swap`
    : null;

  const jsonLd = site.published ? await organizationJsonLd(brand, logoUrl, site.seo.description?.trim() || undefined) : null;

  return (
    <>
      {/* Laravel's own SiteTheme::css(), injected verbatim so the design tokens
          and the Blade rendering cannot drift. */}
      <style dangerouslySetInnerHTML={{ __html: site.theme_css }} />
      {fontHref && <link rel="stylesheet" href={fontHref} />}
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}

      <div className={`btnstyle-${site.theme.button_style || 'solid'}`}>
        <a className="skip-link" href="#main">{siteT(lang, 'Skip to content')}</a>

        <SiteHeader
          brand={brand}
          logoUrl={logoUrl}
          nav={site.nav}
          headerStyle={site.theme.header_style}
          lang={lang}
        />

        <main id="main">{children}</main>

        <SiteFooter brand={brand} footer={site.footer} lang={lang} />
      </div>
    </>
  );
}
