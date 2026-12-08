import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */

// The tenant's own Laravel install. Over the internal address the Host header
// would be 127.0.0.1, so every server-side call also forwards the visitor's
// real host in X-Site-Host (see src/lib/api.ts).
const LARAVEL = process.env.LARAVEL_INTERNAL_URL || 'http://127.0.0.1:8123';

// Locally there is no nginx splitting the paths, so the browser's same-origin
// /api and /sanctum calls have to be proxied here. In production nginx sends
// those straight to Laravel and this is switched off.
const DEV_PROXY = process.env.NEXT_DEV_PROXY === '1';

const DEV = process.env.NODE_ENV !== 'production';

// Security headers on every Next.js response. 'unsafe-inline' scripts: the App
// Router inlines its hydration payload and there is no nonce plumbing yet.
// ponytail: move to a nonce-based script-src in middleware if inline script
// ever becomes a real risk (no user HTML is rendered as script today).
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://fonts.bunny.net https://cdn.jsdelivr.net",
  "font-src 'self' data: https://fonts.gstatic.com https://fonts.bunny.net https://cdn.jsdelivr.net",
  // Company logos and section images may be any https URL the builder accepts.
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  `connect-src 'self'${DEV ? ' ws: http://127.0.0.1:* http://localhost:*' : ''}`,
  // The builder previews the site in a same-origin iframe; video sections embed
  // YouTube/Vimeo.
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
];

const nextConfig = {
  // A small, self-contained server bundle to drop beside each tenant's Laravel.
  output: 'standalone',
  // The admin SPA's lockfile lives one directory up; keep the standalone bundle
  // rooted at this app rather than at the whole repo.
  outputFileTracingRoot: appRoot,
  // Tenant media is served by Laravel at /site_media/...; leave it alone rather
  // than routing it through the image optimiser.
  images: { unoptimized: true },
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
  async rewrites() {
    if (!DEV_PROXY) return { beforeFiles: [] };

    // beforeFiles: these are matched BEFORE the app's own routes, so /login
    // cannot be swallowed by the public site's /[slug] page route.
    return {
      beforeFiles: [
        { source: '/api/:path*', destination: `${LARAVEL}/api/:path*` },
        { source: '/sanctum/:path*', destination: `${LARAVEL}/sanctum/:path*` },
        { source: '/site_media/:path*', destination: `${LARAVEL}/site_media/:path*` },
        // The application's own auth screens, so /login is reachable locally just
        // as nginx routes it in production. Everything else (/ , /about, ...) is
        // the public website and is served by Next.
        { source: '/login', destination: `${LARAVEL}/login` },
        { source: '/logout', destination: `${LARAVEL}/logout` },
      ],
    };
  },
};

export default nextConfig;
