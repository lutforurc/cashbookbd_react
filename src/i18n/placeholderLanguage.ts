import i18n from './index';
import { uiTranslate } from './useUiTranslation';

/**
 * A bilingual box's hint in the language of the side shown, whatever the screen is in
 * (owner, 31 Dec 2026): EN in English, the local side in the local language. A box with
 * no EN | বাংলা switch is not touched: its hint follows the screen's language.
 *
 * The screen hands over one placeholder (or none, and the label stands in) in its
 * own language, so the other language is found by pairing the app's own strings key
 * by key across every namespace, plus the on-screen glossaries keyed by their English.
 */
type Pairs = { toLocal: Map<string, string>; toEnglish: Map<string, string> };
const cache: Record<string, Pairs> = {};

const pairsFor = (lng: string): Pairs => {
  if (cache[lng]) return cache[lng];
  const pairs: Pairs = { toLocal: new Map(), toEnglish: new Map() };
  const add = (en: unknown, lo: unknown) => {
    if (typeof en !== 'string' || typeof lo !== 'string' || en === lo || en.includes('{{') || lo.includes('{{')) return;
    const e = en.trim();
    const l = lo.trim();
    if (!pairs.toLocal.has(e)) pairs.toLocal.set(e, l);
    if (!pairs.toEnglish.has(l)) pairs.toEnglish.set(l, e);
  };
  const walk = (en: any, lo: any) => {
    if (!en || !lo || typeof en !== 'object' || typeof lo !== 'object') return;
    for (const key of Object.keys(lo)) {
      if (lo[key] && typeof lo[key] === 'object') walk(en[key], lo[key]);
      else add(en[key], lo[key]);
    }
  };
  const data: any = i18n.store?.data ?? {};
  for (const glossary of ['uiLabel', 'tabLabel', 'menuLabel']) {
    for (const [en, lo] of Object.entries(data[lng]?.common?.[glossary] ?? {})) add(en, lo);
  }
  for (const ns of Object.keys(data[lng] ?? {})) walk(data.en?.[ns], data[lng][ns]);
  return (cache[lng] = pairs);
};

/** Anything outside ASCII is taken as local text. */
const isLocalText = (text: string) => /[^\x00-\x7F]/.test(text);

const labelText = (label: unknown) =>
  typeof label === 'string' ? label.replace(/\s*\*\s*$/, '').trim() : '';

const englishOf = (text: string, lng: string) =>
  isLocalText(text) ? pairsFor(lng).toEnglish.get(text.trim()) : text;

const localOf = (text: string, lng: string) =>
  isLocalText(text) ? text : pairsFor(lng).toLocal.get(text.trim()) ?? uiTranslate(text, lng);

/** The hint in English, or undefined when the app knows no English for it. `lng`: the local language. */
export const englishPlaceholder = (placeholder: string | undefined, label: unknown, lng: string): string | undefined => {
  if (placeholder) {
    const own = englishOf(placeholder, lng);
    if (own) return own;
  }
  const name = labelText(label);
  const english = name ? englishOf(name, lng) : undefined;
  return english ? `Enter ${english}` : undefined;
};

/** The hint in the local language; "বাংলায় লিখুন" when nothing better is known. */
export const localPlaceholder = (placeholder: string | undefined, label: unknown, lng: string, languageName: string): string => {
  const t = i18n.getFixedT(lng, 'common');
  if (placeholder) {
    const own = localOf(placeholder, lng);
    if (own) return own;
  }
  const name = labelText(label);
  const local = name ? localOf(name, lng) : undefined;
  return local ? t('data.enterField', { field: local }) : t('data.typeInLanguage', { language: languageName });
};
