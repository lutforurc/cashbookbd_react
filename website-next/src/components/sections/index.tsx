import type { CSSProperties, ReactNode } from 'react';
import SiteLink from '@/components/site/SiteLink';
import type { PublicProduct, Section } from '@/lib/site-types';
import { mediaPathUrl } from '@/lib/url';
import { siteT } from '@/i18n/site';
import ContactForm from './ContactForm';

/**
 * The section renderer. One component per type, the same set the Blade views
 * had, driven by the same JSON. Unknown or disabled sections render nothing, so
 * a section the server has no component for is invisible rather than broken.
 */

export type SectionContext = {
  products: PublicProduct[];
  media: Record<string, string>;
  honeypot: string;
  /** The site's language (theme.language). Visitor words follow it. Default 'en'. */
  lang?: string;
};

type Props = Record<string, unknown>;
type SP = { props: Props; ctx: SectionContext; isFirst?: boolean };

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const num = (v: unknown, fallback: number): number => (v == null || v === '' || isNaN(Number(v)) ? fallback : Number(v));
const bool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : v == null ? fallback : Boolean(v));
const list = (v: unknown): Props[] => (Array.isArray(v) ? (v as Props[]) : []);

function mediaSrc(ctx: SectionContext, id: unknown): string | null {
  const key = String(id ?? '');
  if (!key || key === 'null' || key === '0') return null;

  // A URL (or a path on this host) IS the image. The section validator accepts
  // either a media id or a URL -- master templates carry their pictures as URLs
  // so they can be distributed as plain data. A protocol-relative //host (or
  // /\host) is another site's picture and is refused, as on the server.
  if (/^\/[/\\]/.test(key)) return null;
  if (/^(https?:\/\/|\/)/i.test(key)) return key;

  const path = ctx.media[key];
  return path ? mediaPathUrl(path) : null;
}

// ------------------------------------------------------------------ rich text

/** The same rules as SectionRegistry::cleanUrl. null = not a link. */
function safeHref(raw: string): string | null {
  const url = raw.trim();
  if (!url || /^\/[/\\]/.test(url)) return null;
  if (/^[/#?]/.test(url) || /^(mailto:|tel:)/i.test(url)) return url;
  if (/^https?:\/\//i.test(url)) {
    try {
      new URL(url);
      return url;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * **bold**, *italic* and [text](url). No HTML is ever parsed: every piece is a
 * React text node, so it is escaped. Line breaks survive through the
 * `.rich` class (white-space: pre-wrap).
 */
export function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[([^\]\n]*)\]\(([^)\s]*)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = m.index;
    if (m[1] !== undefined) out.push(<strong key={k}>{m[1]}</strong>);
    else if (m[2] !== undefined) out.push(<em key={k}>{m[2]}</em>);
    else {
      const href = safeHref(m[4]);
      out.push(href ? <SiteLink key={k} href={href} rel={/^https?:/i.test(href) ? 'noopener' : undefined}>{m[3] || href}</SiteLink> : m[3]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** A rich text block, or nothing when empty. */
function RichBlock({ text, className = '', style }: { text: unknown; className?: string; style?: CSSProperties }) {
  const s = str(text);
  if (!s) return null;
  return <div className={`rich ${className}`.trim()} style={style}><Rich text={s} /></div>;
}

/** The heading block most sections open with. The page's first section's heading is its h1. */
function Head({ props, isFirst, center = true }: { props: Props; isFirst?: boolean; center?: boolean }) {
  const H = isFirst ? 'h1' : 'h2';
  if (!str(props.heading) && !str(props.subheading)) return null;
  return (
    <div className="section-head" style={center ? undefined : { textAlign: 'left', marginLeft: 0 }}>
      {str(props.heading) && <H>{str(props.heading)}</H>}
      {str(props.subheading) && <RichBlock className="muted" text={props.subheading} />}
    </div>
  );
}

// ------------------------------------------------------------------ sections

function Hero({ props, ctx }: SP) {
  const bg = mediaSrc(ctx, props.image);
  const align = str(props.align) || 'center';
  const overlay = Math.min(90, Math.max(0, num(props.overlay, 0))) / 100;
  const primary = (props.primary_button ?? {}) as Props;
  const secondary = (props.secondary_button ?? {}) as Props;

  const style: CSSProperties = bg
    ? { backgroundImage: `linear-gradient(rgba(15,23,42,${overlay}), rgba(15,23,42,${overlay})), url(${JSON.stringify(bg)})`, color: '#fff' }
    : {};

  return (
    <section className={`hero hero-align-${align}`} style={style}>
      <div className="container">
        {str(props.heading) && <h1 style={bg ? { color: '#fff' } : undefined}>{str(props.heading)}</h1>}
        {str(props.subheading) && (
          <RichBlock className="lead" text={props.subheading} style={bg ? { color: 'rgba(255,255,255,.92)' } : undefined} />
        )}
        {(str(primary.label) || str(secondary.label)) && (
          <div className="hero-actions">
            {str(primary.label) && <SiteLink className="btn btn-primary" href={str(primary.url) || '#'}>{str(primary.label)}</SiteLink>}
            {str(secondary.label) && (
              <SiteLink className="btn btn-outline" href={str(secondary.url) || '#'} style={bg ? { color: '#fff' } : undefined}>
                {str(secondary.label)}
              </SiteLink>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Text({ props, isFirst }: SP) {
  const width = ({ narrow: '720px', normal: '900px', wide: '100%' } as Record<string, string>)[str(props.width) || 'normal'] ?? '900px';
  const align = (str(props.align) || 'left') as CSSProperties['textAlign'];
  const H = isFirst ? 'h1' : 'h2';

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: width }}>
        {str(props.heading) && <H style={{ textAlign: align }}>{str(props.heading)}</H>}
        <RichBlock text={props.body} style={{ textAlign: align }} />
      </div>
    </section>
  );
}

function ImageSection({ props, ctx }: SP) {
  const src = mediaSrc(ctx, props.image);
  if (!src) return null;
  const align = str(props.align) || 'center';

  return (
    <section className="section">
      <div className="container" style={bool(props.full_width) ? { maxWidth: '100%' } : undefined}>
        <img src={src} alt={str(props.caption)} loading="lazy" style={{ margin: '0 auto', borderRadius: 'var(--site-radius)' }} />
        {str(props.caption) && (
          <p className="muted" style={{ textAlign: align as CSSProperties['textAlign'], marginTop: 12 }}>{str(props.caption)}</p>
        )}
      </div>
    </section>
  );
}

function Gallery({ props, ctx, isFirst }: SP) {
  const items = list(props.items).filter((i) => mediaSrc(ctx, i.image));
  if (items.length === 0) return null;

  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <div className="grid" style={{ '--cols': num(props.columns, 3) } as CSSProperties}>
          {items.map((item, i) => (
            <figure className="gallery-item" key={i}>
              <img src={mediaSrc(ctx, item.image)!} alt={str(item.caption)} loading="lazy" />
              {str(item.caption) && <figcaption>{str(item.caption)}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function Features({ props, isFirst }: SP) {
  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <div className="grid" style={{ '--cols': num(props.columns, 3) } as CSSProperties}>
          {list(props.items).map((item, i) => (
            <div className="card" key={i}>
              <div className="feature-icon">
                <span className="material-icons" aria-hidden="true">{str(item.icon) || 'star'}</span>
              </div>
              <h3>{str(item.title)}</h3>
              <RichBlock className="muted" text={item.text} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Products({ props, ctx, isFirst }: SP) {
  let items = ctx.products.slice();
  if ((str(props.source) || 'featured') === 'featured') {
    const featured = items.filter((p) => p.is_featured);
    if (featured.length > 0) items = featured;
  }
  items = items.slice(0, num(props.limit, 6));
  const showPrice = bool(props.show_price, true);

  return (
    <section className="section section--tint">
      <div className="container">
        <Head props={props} isFirst={isFirst} />

        {items.length === 0 ? (
          <p className="muted" style={{ textAlign: 'center' }}>{siteT(ctx.lang, 'No products have been selected for the website yet.')}</p>
        ) : (
          <div className="grid" style={{ '--cols': num(props.columns, 3) } as CSSProperties}>
            {items.map((product) => (
              <article className="card" key={product.id}>
                {product.image_url && (
                  <SiteLink href={`/products/${product.id}`}>
                    <img src={product.image_url} alt={product.title} loading="lazy" />
                  </SiteLink>
                )}
                <h3><SiteLink href={`/products/${product.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>{product.title}</SiteLink></h3>
                {product.category && <p className="muted" style={{ margin: 0 }}>{product.category}</p>}
                {showPrice && product.price_text !== null && <p className="price">{product.price_text}</p>}
              </article>
            ))}
          </div>
        )}

        {str(props.button_label) && (
          <p style={{ textAlign: 'center', margin: '34px 0 0' }}>
            <SiteLink className="btn btn-primary" href="/products">{str(props.button_label)}</SiteLink>
          </p>
        )}
      </div>
    </section>
  );
}

function Testimonials({ props, ctx, isFirst }: SP) {
  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <div className="grid" style={{ '--cols': num(props.columns, 3) } as CSSProperties}>
          {list(props.items).map((item, i) => {
            const avatar = mediaSrc(ctx, item.avatar);
            const rating = Math.max(1, Math.min(5, num(item.rating, 5)));
            return (
              <figure className="card" key={i}>
                {avatar && (
                  <img src={avatar} alt={str(item.name)} loading="lazy"
                       style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover' }} />
                )}
                <blockquote className="quote rich" style={{ margin: '0 0 12px' }}><Rich text={str(item.quote)} /></blockquote>
                <div className="stars" role="img" aria-label={siteT(ctx.lang, '{{n}} out of 5', { n: rating })}>{'★'.repeat(rating)}</div>
                <figcaption className="muted" style={{ marginTop: 8 }}>
                  <strong>{str(item.name)}</strong>
                  {str(item.role) && <> — {str(item.role)}</>}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Faq({ props, isFirst }: SP) {
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 820 }}>
        <Head props={props} isFirst={isFirst} />
        {list(props.items).map((item, i) => (
          <details className="faq-item" key={i}>
            <summary>{str(item.question)}</summary>
            <RichBlock className="muted" text={item.answer} style={{ marginTop: 10 }} />
          </details>
        ))}
      </div>
    </section>
  );
}

function Contact({ props, ctx, isFirst }: SP) {
  const showForm = bool(props.show_form, true);
  const t = (s: string) => siteT(ctx.lang, s);

  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <div className="contact-grid">
          <div>
            {str(props.address) && <p><strong>{t('Address')}</strong><br /><span style={{ whiteSpace: 'pre-wrap' }}>{str(props.address)}</span></p>}
            {str(props.phone) && <p><strong>{t('Phone')}</strong><br /><a href={`tel:${str(props.phone)}`}>{str(props.phone)}</a></p>}
            {str(props.email) && <p><strong>{t('Email')}</strong><br /><a href={`mailto:${str(props.email)}`}>{str(props.email)}</a></p>}
            {str(props.hours) && <p><strong>{t('Opening hours')}</strong><br />{str(props.hours)}</p>}
            {str(props.map_embed_url) && (
              <p><a href={str(props.map_embed_url)} rel="noopener" target="_blank">{t('View on map')}</a></p>
            )}
          </div>
          {showForm && <div><ContactForm honeypot={ctx.honeypot} lang={ctx.lang} /></div>}
        </div>
      </div>
    </section>
  );
}

function Cta({ props, isFirst }: SP) {
  const button = (props.button ?? {}) as Props;
  const boxed = (str(props.style) || 'band') === 'boxed';
  const H = isFirst ? 'h1' : 'h2';

  if (boxed) {
    return (
      <section className="section">
        <div className="container">
          <div className="cta-boxed">
            {str(props.heading) && <H>{str(props.heading)}</H>}
            <RichBlock className="muted" text={props.text} />
            {str(button.label) && <SiteLink className="btn btn-primary" href={str(button.url) || '#'}>{str(button.label)}</SiteLink>}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="cta-band">
      <div className="container">
        {str(props.heading) && <H>{str(props.heading)}</H>}
        <RichBlock text={props.text} style={{ color: 'rgba(255,255,255,.9)' }} />
        {str(button.label) && (
          <SiteLink className="btn" style={{ background: '#fff', color: 'var(--site-primary)' }} href={str(button.url) || '#'}>
            {str(button.label)}
          </SiteLink>
        )}
      </div>
    </section>
  );
}

function Divider({ props }: SP) {
  const style = str(props.style) || 'line';

  return (
    <div className="container">
      {style === 'space' ? (
        <div style={{ height: 56 }} />
      ) : style === 'label' ? (
        <div className="divider-label"><span>{str(props.label)}</span></div>
      ) : (
        <hr className="divider-line" />
      )}
    </div>
  );
}

function ImageText({ props, ctx, isFirst }: SP) {
  const src = mediaSrc(ctx, props.image);
  const button = (props.button ?? {}) as Props;
  const H = isFirst ? 'h1' : 'h2';

  return (
    <section className="section">
      <div className={`container image-text${str(props.image_side) === 'right' ? ' image-text--right' : ''}${src ? '' : ' image-text--noimg'}`}>
        {src && <img className="image-text-img" src={src} alt="" loading="lazy" />}
        <div>
          {str(props.heading) && <H>{str(props.heading)}</H>}
          <RichBlock text={props.body} />
          {str(button.label) && (
            <p style={{ marginTop: 22 }}><SiteLink className="btn btn-primary" href={str(button.url) || '#'}>{str(button.label)}</SiteLink></p>
          )}
        </div>
      </div>
    </section>
  );
}

function Stats({ props, isFirst }: SP) {
  const items = list(props.items).filter((i) => str(i.value) || str(i.label));
  if (items.length === 0) return null;

  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <dl className="grid stats" style={{ '--cols': num(props.columns, 4) } as CSSProperties}>
          {items.map((item, i) => (
            <div className="stat" key={i}>
              <dt className="muted">{str(item.label)}</dt>
              <dd>{str(item.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Team({ props, ctx, isFirst }: SP) {
  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <div className="grid" style={{ '--cols': num(props.columns, 4) } as CSSProperties}>
          {list(props.items).map((item, i) => {
            const photo = mediaSrc(ctx, item.photo);
            const name = str(item.name);
            return (
              <article className="card team-card" key={i}>
                {photo
                  ? <img className="team-photo" src={photo} alt={name} loading="lazy" />
                  : <div className="team-photo team-initial" aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</div>}
                <h3>{name}</h3>
                {str(item.role) && <p className="team-role">{str(item.role)}</p>}
                <RichBlock className="muted" text={item.bio} />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** A YouTube/Vimeo address as a privacy-friendly embed URL, or null. */
export function videoEmbed(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  const yt = (id: string | null | undefined) =>
    id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;

  if (host === 'youtu.be') return yt(u.pathname.split('/')[1]);
  if (host === 'youtube.com') {
    const parts = u.pathname.split('/');
    if (parts[1] === 'watch') return yt(u.searchParams.get('v'));
    if (parts[1] === 'embed' || parts[1] === 'shorts' || parts[1] === 'live') return yt(parts[2]);
    return null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = u.pathname.split('/').find((p) => /^\d{3,12}$/.test(p));
    return id ? `https://player.vimeo.com/video/${id}?dnt=1` : null;
  }
  return null;
}

function Video({ props, ctx, isFirst }: SP) {
  const src = videoEmbed(str(props.url));
  if (!src) return null;
  const title = str(props.heading) || str(props.caption) || siteT(ctx.lang, 'Video');

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 960 }}>
        <Head props={props} isFirst={isFirst} />
        <div className="video-frame">
          <iframe src={src} title={title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
                  allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>
        {str(props.caption) && <p className="muted" style={{ textAlign: 'center', marginTop: 12 }}>{str(props.caption)}</p>}
      </div>
    </section>
  );
}

function Logos({ props, ctx, isFirst }: SP) {
  const items = list(props.items).filter((i) => mediaSrc(ctx, i.image) || str(i.name));
  if (items.length === 0) return null;

  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <ul className={`logos${bool(props.grayscale, true) ? ' logos--grey' : ''}`}>
          {items.map((item, i) => {
            const src = mediaSrc(ctx, item.image);
            const inner = src ? <img src={src} alt={str(item.name)} loading="lazy" /> : <span>{str(item.name)}</span>;
            const href = safeHref(str(item.url));
            return <li key={i}>{href ? <SiteLink href={href} rel="noopener">{inner}</SiteLink> : inner}</li>;
          })}
        </ul>
      </div>
    </section>
  );
}

function Pricing({ props, isFirst }: SP) {
  return (
    <section className="section">
      <div className="container">
        <Head props={props} isFirst={isFirst} />
        <div className="grid" style={{ '--cols': num(props.columns, 3) } as CSSProperties}>
          {list(props.items).map((item, i) => {
            const button = (item.button ?? {}) as Props;
            const features = str(item.features).split('\n').map((f) => f.trim()).filter(Boolean);
            return (
              <article className={`card plan${bool(item.highlight) ? ' plan--highlight' : ''}`} key={i}>
                <h3>{str(item.name)}</h3>
                {str(item.price) && (
                  <p className="plan-price">{str(item.price)}{str(item.period) && <span className="muted"> / {str(item.period)}</span>}</p>
                )}
                {features.length > 0 && <ul className="plan-features">{features.map((f, j) => <li key={j}><Rich text={f} /></li>)}</ul>}
                {str(button.label) && (
                  <SiteLink className={`btn ${bool(item.highlight) ? 'btn-primary' : 'btn-outline'}`} href={str(button.url) || '#'}>{str(button.label)}</SiteLink>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ renderer

const REGISTRY: Record<string, (p: SP) => ReactNode> = {
  hero: Hero,
  text: Text,
  image: ImageSection,
  gallery: Gallery,
  features: Features,
  products: Products,
  testimonials: Testimonials,
  faq: Faq,
  contact: Contact,
  cta: Cta,
  divider: Divider,
  image_text: ImageText,
  stats: Stats,
  team: Team,
  video: Video,
  logos: Logos,
  pricing: Pricing,
};

const BACKGROUNDS = ['light', 'dark', 'brand', 'image'];
const PADDINGS = ['compact', 'spacious'];
const ALIGNS = ['left', 'center', 'right'];

/** The shared Style group (props.design) as a wrapper, or the section as is when all defaults. */
function Styled({ props, ctx, children }: { props: Props; ctx: SectionContext; children: ReactNode }) {
  const design = (props.design ?? {}) as Props;
  const bg = BACKGROUNDS.includes(str(design.background)) ? str(design.background) : '';
  const pad = PADDINGS.includes(str(design.padding)) ? str(design.padding) : '';
  const align = ALIGNS.includes(str(design.text_align)) ? str(design.text_align) : '';
  if (!bg && !pad && !align) return <>{children}</>;

  const img = bg === 'image' ? mediaSrc(ctx, design.background_image) : null;
  const cls = ['sx', bg && `sx-bg-${bg === 'image' && !img ? 'dark' : bg}`, pad && `sx-pad-${pad}`, align && `sx-align-${align}`]
    .filter(Boolean).join(' ');
  const style: CSSProperties | undefined = img
    ? { backgroundImage: `linear-gradient(rgba(15,23,42,.6), rgba(15,23,42,.6)), url(${JSON.stringify(img)})` }
    : undefined;

  return <div className={cls} style={style}>{children}</div>;
}

export function SectionRenderer({ sections, ctx }: { sections: Section[]; ctx: SectionContext }) {
  const shown = sections.filter((s) => s.enabled && REGISTRY[s.type]);
  // A page that does not open with a hero still needs one h1: the first
  // section's heading becomes it.
  const firstNeedsH1 = shown.length > 0 && shown[0].type !== 'hero';

  return (
    <>
      {shown.map((section, index) => {
        const Component = REGISTRY[section.type];
        const props = (section.props ?? {}) as Props;
        return (
          <Styled key={section.id} props={props} ctx={ctx}>
            <Component props={props} ctx={ctx} isFirst={firstNeedsH1 && index === 0} />
          </Styled>
        );
      })}
    </>
  );
}
