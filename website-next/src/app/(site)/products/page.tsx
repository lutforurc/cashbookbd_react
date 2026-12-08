import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionRenderer } from '@/components/sections';
import SiteLink from '@/components/site/SiteLink';
import { siteT } from '@/i18n/site';
import { absoluteUrl, publicGet } from '@/lib/api';
import { descriptionFor, pageHeading, siteBrand } from '@/lib/brand';
import { getPage, getShell, getSiteLang } from '@/lib/site-data';
import type { ProductsResponse } from '@/lib/site-types';
import { mediaUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const pageNo = Math.max(1, Number((await searchParams).page) || 1);
  const shell = await getShell();
  if (!shell.ok) return {};

  const site = shell.data.site;
  const page = await getPage('products');
  const brand = siteBrand(site.seo, site.brand_fallback);
  // When the company kept a "products" page, use its title; otherwise the
  // catalogue is just the site itself.
  const title = page.ok ? pageHeading(page.data.page, brand) : brand;

  return {
    title,
    description: page.ok ? descriptionFor(site.seo, page.data.page.seo) : descriptionFor(site.seo, undefined),
    alternates: { canonical: await absoluteUrl(pageNo > 1 ? `/products?page=${pageNo}` : '/products') },
    openGraph: { type: 'website', siteName: brand, title },
    twitter: { card: 'summary_large_image' },
    icons: site.favicon_url ? { icon: mediaUrl(site.favicon_url)! } : undefined,
  };
}

export default async function ProductsPage({ searchParams }: Props) {
  const shell = await getShell();
  const lang = await getSiteLang();
  const pageNo = Math.max(1, Number((await searchParams).page) || 1);

  if (!shell.ok || !shell.data.site.published) {
    notFound();
  }

  const site = shell.data.site;

  // A template seeds a "products" page; if the company kept one, draw it as an
  // ordinary page (its products section fetches the grid).
  const page = await getPage('products');
  if (page.ok) {
    return (
      <SectionRenderer
        sections={page.data.page.content.sections}
        ctx={{ products: page.data.products, media: site.media, honeypot: site.contact_honeypot, lang }}
      />
    );
  }

  const products = await publicGet<ProductsResponse>(`/products${pageNo > 1 ? `?page=${pageNo}` : ''}`);
  if (!products.ok) {
    notFound();
  }

  const list = products.data.products;
  const meta = products.data.meta;
  const pageHref = (n: number) => (n > 1 ? `/products?page=${n}` : '/products');

  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <h1>{siteT(lang, 'Products')}</h1>
        </div>

        {list.length === 0 ? (
          <p className="muted" style={{ textAlign: 'center' }}>{siteT(lang, 'Products are being added. Please check back soon.')}</p>
        ) : (
          <div className="grid" style={{ ['--cols' as string]: 3 }}>
            {list.map((product) => (
              <article className="card" key={product.id}>
                {product.image_url && (
                  <SiteLink href={`/products/${product.id}`}>
                    <img src={mediaUrl(product.image_url) ?? ''} srcSet={product.image_srcset ?? undefined}
                         sizes="(max-width: 700px) 100vw, 33vw" alt={product.image_alt || product.title} loading="lazy"
                         width={product.image_width ?? undefined} height={product.image_height ?? undefined} />
                  </SiteLink>
                )}
                <h3><SiteLink href={`/products/${product.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>{product.title}</SiteLink></h3>
                {product.category && <p className="muted" style={{ margin: 0 }}>{product.category}</p>}
                {product.price_text !== null && <p className="price">{product.price_text}</p>}
              </article>
            ))}
          </div>
        )}

        {meta && meta.last_page > 1 && (
          <nav aria-label={siteT(lang, 'Pages')} style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 24 }}>
            {meta.current_page > 1 && <SiteLink className="btn" href={pageHref(meta.current_page - 1)}>&larr; {siteT(lang, 'Previous')}</SiteLink>}
            {Array.from({ length: meta.last_page }, (_, i) => i + 1).map((n) =>
              n === meta.current_page
                ? <span key={n} className="btn btn-primary" aria-current="page">{n}</span>
                : <SiteLink key={n} className="btn" href={pageHref(n)}>{n}</SiteLink>,
            )}
            {meta.current_page < meta.last_page && <SiteLink className="btn" href={pageHref(meta.current_page + 1)}>{siteT(lang, 'Next')} &rarr;</SiteLink>}
          </nav>
        )}
      </div>
    </section>
  );
}
