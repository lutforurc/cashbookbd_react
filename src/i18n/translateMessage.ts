import { getCurrentLanguage } from './currentLanguage';
import dictionary from '../locales/bn/messages.json';

/**
 * A message the app shows (a toast, a confirm dialog) in the screen's language.
 *
 * The server and many screens write English sentences. This looks the sentence up in
 * locales/bn/messages.json when the screen is not English and returns the Bangla one; a sentence
 * that is not there comes back as it was, so nothing ever disappears for want of a translation.
 *
 * An entry may hold {name} for a part that varies ("... for {n} of these workers ..."): the part is
 * carried over into the Bangla sentence, wherever its own {name} stands there.
 *
 * Add a sentence by adding one line to messages.json. Warn in the console about a missing one with
 * `localStorage.setItem('log-untranslated', '1')`, to find what is still English.
 */
type Pattern = { regex: RegExp; names: string[]; target: string };

const exact = new Map<string, string>();
const patterns: Pattern[] = [];

for (const [english, bangla] of Object.entries(dictionary as Record<string, string>)) {
  if (!english.includes('{')) {
    exact.set(english, bangla);
    continue;
  }
  const names: string[] = [];
  const source = english
    .split(/(\{[a-zA-Z_]+\})/)
    .map((part) => {
      const slot = part.match(/^\{([a-zA-Z_]+)\}$/);
      if (slot) {
        names.push(slot[1]);
        return '(.+?)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  patterns.push({ regex: new RegExp(`^${source}$`), names, target: bangla });
}

export const translateMessage = (text: string): string => {
  if (typeof text !== 'string' || !text || getCurrentLanguage() === 'en') return text;

  const trimmed = text.trim();
  const hit = exact.get(trimmed);
  if (hit) return hit;

  for (const { regex, names, target } of patterns) {
    const match = trimmed.match(regex);
    if (match) {
      return target.replace(/\{([a-zA-Z_]+)\}/g, (_all, name: string) => {
        const at = names.indexOf(name);
        return at >= 0 ? match[at + 1] : '';
      });
    }
  }

  if (typeof localStorage !== 'undefined' && localStorage.getItem('log-untranslated') === '1') {
    // eslint-disable-next-line no-console
    console.warn('[untranslated message]', trimmed);
  }
  return text;
};
