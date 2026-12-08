import { timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextRequest } from 'next/server';
import { siteTag } from '@/lib/api';
import { resolveTenantHost } from '@/lib/tenant-host';

/**
 * Laravel calls this after a publish so the frontend drops what it had cached.
 * The public reads are fetch-cached for 60s under `site:<host>` (and `site`),
 * so a missed call costs at most a minute of the old version.
 *
 * Body: { secret, hosts?: string[], paths?: string[] }. With `hosts`, only
 * those hosts' reads are dropped; without, every host this process serves.
 */
function secretMatches(given: unknown, secret: string): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;

  const body = (await request.json().catch(() => ({}))) as { secret?: unknown; hosts?: unknown; paths?: unknown };

  if (!secret || !secretMatches(body.secret, secret)) {
    return Response.json({ ok: false, message: 'Unauthorized.' }, { status: 401 });
  }

  const hosts = Array.isArray(body.hosts)
    ? body.hosts.filter((h): h is string => typeof h === 'string').map((h) => resolveTenantHost(h)).filter(Boolean)
    : [];

  const tags = hosts.length ? hosts.map(siteTag) : ['site'];
  tags.forEach((tag) => revalidateTag(tag));

  // Rendered pages are dynamic, but a path purge is harmless and keeps the
  // router cache honest.
  const paths = Array.isArray(body.paths) ? body.paths : ['/'];
  const revalidated: string[] = [];
  for (const path of paths) {
    if (typeof path === 'string' && path.startsWith('/')) {
      revalidatePath(path);
      revalidated.push(path);
    }
  }

  return Response.json({ ok: true, tags, revalidated });
}
