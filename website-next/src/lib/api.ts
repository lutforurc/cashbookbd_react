import { headers } from 'next/headers';
import { resolveTenantHost } from './tenant-host';

/**
 * Server-side reads of the tenant's public site API.
 *
 * The tenant is decided by the HOST, and over the internal Laravel address the
 * Host header would be 127.0.0.1 -- so the visitor's real host travels in
 * X-Site-Host, the same signal nginx sends in production.
 */
const LARAVEL = process.env.LARAVEL_INTERNAL_URL || 'http://127.0.0.1:8123';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number };

export async function currentHost(): Promise<string> {
  const h = await headers();
  // ⚠️ Host only: nginx overwrites it with $host on every proxy_pass. A
  // client-sent X-Forwarded-Host would let a visitor pick another company's
  // site and poison any cache keyed on the URL.
  const raw = h.get('host') ?? '';

  return resolveTenantHost(raw);
}

/** The absolute URL of a path on the host the visitor actually asked for. */
export async function absoluteUrl(path: string): Promise<string> {
  const h = await headers();
  const host = resolveTenantHost(h.get('host'));
  const proto = h.get('x-forwarded-proto') ?? (process.env.NODE_ENV === 'production' ? 'https' : 'http');

  return `${proto}://${host}${path}`;
}

/** Thrown when Laravel is down (no answer, or 5xx): an outage, not a missing page. */
export class SiteUnavailableError extends Error {
  constructor(public status: number) {
    super(`Site API unavailable (${status})`);
  }
}

/** The cache tag of one host's public reads; /api/revalidate drops it. */
export const siteTag = (host: string) => `site:${host}`;

export async function publicGet<T>(path: string): Promise<ApiResult<T>> {
  const host = await currentHost();

  let res: Response;
  try {
    res = await fetch(`${LARAVEL}/api/public/site${path}`, {
      // X-Site-Host is part of Next's fetch cache key (headers are hashed into
      // it), so one host's cached answer is never served to another host.
      headers: { Accept: 'application/json', 'X-Site-Host': host },
      // Held for 60s; a publish drops it early through /api/revalidate. Only a
      // 200 is ever cached.
      next: { revalidate: 60, tags: [siteTag(host), 'site'] },
    });
  } catch {
    throw new SiteUnavailableError(0);
  }

  // ⚠️ An outage must not become a 404: a crawler would drop the page. Throw,
  // and app/error.tsx shows "temporarily unavailable".
  if (res.status >= 500) throw new SiteUnavailableError(res.status);

  if (!res.ok) return { ok: false, status: res.status };

  return { ok: true, data: (await res.json()) as T };
}
