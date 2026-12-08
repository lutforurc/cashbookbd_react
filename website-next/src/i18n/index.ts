'use client';

// Builder words. Keys are the English text itself (as in the ERP's uiLabel);
// English needs no table, Bangla lives in bn/<area>.json -- one file per area so
// parallel work never edits the same file. A missing Bangla entry falls back to
// the English key. Placeholders: t('Hello {{name}}', { name }).
import { useEffect, useState } from 'react';
import shell from './bn/shell.json';
import setup from './bn/setup.json';
import pages from './bn/pages.json';
import editor from './bn/editor.json';
import products from './bn/products.json';
import media from './bn/media.json';
import messages from './bn/messages.json';
import templates from './bn/templates.json';
import { fill } from './fill';

export type Lang = 'en' | 'bn';

const BN: Record<string, string> = { ...shell, ...setup, ...pages, ...editor, ...products, ...media, ...messages, ...templates };

// The ERP keeps its language under i18nextLng on the same origin; the builder
// follows it and remembers its own switch under the same key.
const KEY = 'i18nextLng';

export function getLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  return (window.localStorage.getItem(KEY) || 'en').startsWith('bn') ? 'bn' : 'en';
}

export function setLang(lang: Lang) {
  window.localStorage.setItem(KEY, lang);
  window.dispatchEvent(new Event('builder-lang'));
}

export function translate(lang: Lang, text: string, vars?: Record<string, string | number>): string {
  return fill(lang === 'bn' ? BN[text] ?? text : text, vars);
}

export function useT() {
  const [lang, setL] = useState<Lang>('en');
  useEffect(() => {
    const sync = () => setL(getLang());
    sync();
    window.addEventListener('builder-lang', sync);
    return () => window.removeEventListener('builder-lang', sync);
  }, []);
  return { lang, t: (text: string, vars?: Record<string, string | number>) => translate(lang, text, vars) };
}
