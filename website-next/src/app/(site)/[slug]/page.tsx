import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionRenderer } from '@/components/sections';
import { absoluteUrl } from '@/lib/api';
import { descriptionFor, mergeSeo, pageHeading, siteBrand } from '@/lib/brand';
import { getPage, getShell, getSiteLang } from '@/lib/site-data';
import { mediaUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const [shell, page] = await Promise.all([getShell(), getPage(slug)]);

  if (!shell.ok || !page.ok) return {};

  const site = shell.data.site;
  // The site's name stays the site's name; the page adds its own in front.
  const brand = siteBrand(site.seo, site.brand_fallback);
  const title = pageHeading(page.data.page, brand);
  const description = descriptionFor(site.seo, page.data.page.seo);
  const seo = mergeSeo(site.seo, page.data.page.seo);

  return {
    title,
    description,
    alternates: { canonical: await absoluteUrl(`/${slug}`) },
    openGraph: {
      type: 'website',
      siteName: brand,
      title,
      description,
      images: seo.og_image || site.logo_url ? [seo.og_image || mediaUrl(site.logo_url)!] : undefined,
    },
    twitter: { card: seo.og_image || site.logo_url ? 'summary_large_image' : 'summary' },
  };
}

export default async function SitePage({ params }: Params) {
  const { slug } = await params;
  const page = await getPage(slug);

  if (!page.ok) {
    notFound();
  }

  const shell = await getShell();
  const site = shell.ok ? shell.data.site : null;

  return (
    <SectionRenderer
      sections={page.data.page.content.sections}
      ctx={{
        products: page.data.products,
        media: site?.media ?? {},
        honeypot: site?.contact_honeypot ?? 'company_website_url',
        lang: await getSiteLang(),
      }}
    />
  );
}
