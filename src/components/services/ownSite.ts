/**
 * The hosts that are CashBookBD's own sites, not a client's.
 *
 * ⚠️ These always wear the current CashBookBD mark (tab icon and menu logo),
 * whatever logo was uploaded to their company before. Leave a host out and
 * the tab opens with the new icon from index.html, then FaviconUpdater swaps
 * in the uploaded old one once the company loads -- which is what
 * accounts-admin.cashbookbd.com did until it was added here (29 Dec 2026).
 */
const OWN_SITE_HOSTS = new Set(['app.cashbookbd.com', 'accounts-admin.cashbookbd.com']);

export const isOwnSite = (hostname: string = window.location.hostname) => OWN_SITE_HOSTS.has(hostname);
