import httpService from '../services/httpService';
import { API_REMOTE_URL } from '../services/apiRoutes';
import { getCurrentLanguage } from '../../i18n/currentLanguage';

/**
 * The Website menu: the builder is the website-next app, served by nginx at
 * /site on the tenant's Laravel host (API_REMOTE_URL) -- not this SPA's host
 * (accounts.<x>...), so it cannot read our token cookie. Instead we ask the API
 * for a one-time code (60 s) and the builder's /site/login trades it for the
 * same token (SiteHandoffApiController). The token itself never goes in a URL.
 *
 * VITE_SITE_BUILDER_URL overrides the host for local work, where the Next dev
 * server runs on its own port.
 */
const BUILDER_ORIGIN = (import.meta.env.VITE_SITE_BUILDER_URL || API_REMOTE_URL).replace(/\/+$/, '');

export async function openSiteBuilder(path: string): Promise<void> {
  // Opened before the await, or the browser treats it as a popup and blocks it.
  const win = window.open('about:blank', '_blank');
  if (win) win.opener = null;

  let url = `${BUILDER_ORIGIN}/site/login?next=${encodeURIComponent(path)}`;
  try {
    const { data } = await httpService.post('/site/handoff');
    const lang = getCurrentLanguage() === 'bn' ? 'bn' : 'en';
    if (data?.code) url += `&handoff=${encodeURIComponent(data.code)}&lang=${lang}`;
  } catch {
    // No code: the builder's own sign-in page opens instead.
  }

  if (win) win.location.href = url;
  else window.location.href = url;
}

/** The published website, at the address the API gives for this company. */
export async function openPublicSite(): Promise<void> {
  const win = window.open('about:blank', '_blank');
  if (win) win.opener = null;

  let url = `${BUILDER_ORIGIN}/`;
  try {
    const { data } = await httpService.get('/site');
    if (typeof data?.public_url === 'string' && /^https?:\/\//.test(data.public_url)) url = data.public_url;
  } catch {
    // Fall back to the tenant's own host, which serves the site at /.
  }

  if (win) win.location.href = url;
  else window.location.href = url;
}
