/// <reference types="vite/client" />
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getCurrentLanguage } from './currentLanguage';

/**
 * Screen labels, by language, all under src/locales/<code>/<namespace>.json --
 * one folder per language, one file per namespace, one place to edit.
 *
 * Every file found there is bundled (import.meta.glob, eager), so a module that
 * brings its own namespace (lpg.json, lpgTrx.json) only adds the file: no line
 * here to forget. `t('lpg:key')` reads it; a bare key reads `common`.
 *
 * Both languages are bundled with the build, so no screen can open on an empty
 * label and there is no runtime fetch to wait for. `fallbackLng: 'en'` covers a
 * key a translation has not answered yet: it reads English, never blank.
 */
const files = import.meta.glob('../locales/*/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, unknown>
>;

const resources: Record<string, Record<string, Record<string, unknown>>> = {};

for (const [file, json] of Object.entries(files)) {
  const match = file.match(/locales\/([^/]+)\/([^/]+)\.json$/);
  if (!match) continue;
  (resources[match[1]] ??= {})[match[2]] = json;
}

i18n.use(initReactI18next).init({
  lng: getCurrentLanguage(),
  fallbackLng: 'en',
  ns: Object.keys(resources.en ?? { common: {} }),
  defaultNS: 'common',
  resources,
  interpolation: { escapeValue: false },
  // The app has no Suspense boundary of its own, and a label is not worth
  // blanking a screen for.
  react: { useSuspense: false },
});

export default i18n;
