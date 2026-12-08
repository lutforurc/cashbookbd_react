// Visitor-facing words on the public site, in the site's own language
// (theme.language, 'en' | 'bn'). Server-safe: no hooks, no window.
import bn from './bn/site.json';
import { fill } from './fill';

export type SiteLang = 'en' | 'bn';

export function siteT(lang: SiteLang | string | undefined, text: string, vars?: Record<string, string | number>): string {
  const table = bn as Record<string, string>;
  return fill(lang === 'bn' ? table[text] ?? text : text, vars);
}
