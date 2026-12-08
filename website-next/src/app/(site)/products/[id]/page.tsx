import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SiteLink from '@/components/site/SiteLink';
import { siteT } from '@/i18n/site';
import { absoluteUrl } from '@/lib/api';
import { siteBrand } from '@/lib/brand';
import { getProduct, getShell, getSiteLang } from '@/lib/site-data';
import { mediaUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const [shell, product] = await Promise.all([getShell(), getProduct(Number(id))]);

  if (!shell.ok || !product.ok) return {};

  const site = shell.data.site;
  const item = product.data.product;
  const brand = siteBrand(site.seo, site.brand_fallback);
  const title = `${item.title} — ${brand}`;
  const image = item.image_url ? await absoluteUrl(mediaUrl(item.image_url)!) : null;
  const description = item.description ? item.description.slice(0, 300) : undefined;

  return {
    title,
    description,
    alternates: { canonical: await absoluteUrl(`/products/${id}`) },
    openGraph: {
      type: 'website',
      siteName: brand,
      title,
      description,
      images: image ? [{ url: image, alt: item.image_alt || item.title, width: item.image_width ?? undefined, height: item.image_height ?? undefined }] : undefined,
    },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function ProductPage({ params }: Params) {
  const { id } = await params;
  const [product, lang] = await Promise.all([getProduct(Number(id)), getSiteLang()]);

  if (!product.ok) {
    notFound();
  }

  const item = product.data.product;
  const src = mediaUrl(item.image_url);
  const url = await absoluteUrl(`/products/${id}`);

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.title,
    url,
    ...(item.description ? { description: item.description } : {}),
    ...(src ? { image: await absoluteUrl(src) } : {}),
    ...(item.category ? { category: item.category } : {}),
    ...(item.price !== null
      ? { offers: { '@type': 'Offer', price: item.price.toFixed(2), url, availability: 'https://schema.org/InStock' } }
      : {}),
  };

  return (
    <section className="section">
      {/* '<' escaped so a product text can never close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className="container product-detail">
        <div>
          {src && (
            <img src={src} srcSet={item.image_srcset ?? undefined} sizes="(max-width: 800px) 100vw, 50vw"
                 alt={item.image_alt || item.title} width={item.image_width ?? undefined} height={item.image_height ?? undefined} />
          )}
        </div>
        <div>
          <h1>{item.title}</h1>
          {item.category && <p className="muted">{item.category}</p>}
          {item.price_text !== null && <p className="price" style={{ fontSize: '1.4rem' }}>{item.price_text}</p>}
          {item.description && <p style={{ whiteSpace: 'pre-wrap' }}>{item.description}</p>}
          <p><SiteLink className="btn btn-primary" href="/contact">{siteT(lang, 'Enquire about this product')}</SiteLink></p>
          <p><SiteLink href="/products">&larr; {siteT(lang, 'All products')}</SiteLink></p>
        </div>
      </div>
    </section>
  );
}
