import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The ONE English → Bangla table, exported for the mobile app.
 *
 * The web's `src/locales/bn/common.json` stays the source of truth. This script
 * merges the label namespaces that screens read (`menuLabel`, `tabLabel`,
 * `uiLabel`, `reportLabel`) and writes them as the Android asset the app ships
 * (`app/src/main/assets/i18n_bn.json`).
 *
 * Change a label in the web locale, run `npm run i18n:mobile`, and both clients
 * read the new word. The mobile path defaults to the sibling checkout
 * (`../mobileapp`); set MOBILE_APP_DIR to point somewhere else.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');

const SOURCE = path.join(repoRoot, 'src/locales/bn/common.json');
const NAMESPACES = ['menuLabel', 'tabLabel', 'uiLabel', 'reportLabel'];
const MOBILE_APP_DIR = process.env.MOBILE_APP_DIR || path.resolve(repoRoot, '..', 'mobileapp');
const TARGET = path.join(MOBILE_APP_DIR, 'app/src/main/assets/i18n_bn.json');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

const buildTable = () => {
  const bn = readJson(SOURCE);
  const table = {};
  for (const ns of NAMESPACES) {
    const dict = bn[ns];
    if (!dict || typeof dict !== 'object') continue;
    for (const [key, value] of Object.entries(dict)) {
      if (typeof value === 'string' && value.trim() !== '') table[key] = value;
    }
  }
  return table;
};

const table = buildTable();
if (!fs.existsSync(path.dirname(TARGET))) {
  console.error(`Mobile app not found at ${MOBILE_APP_DIR}. Set MOBILE_APP_DIR to its path.`);
  process.exit(1);
}

const next = `${JSON.stringify(table)}\n`;
const previous = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, 'utf8') : '';
if (previous === next) {
  console.log(`i18n: mobile dictionary already up to date (${Object.keys(table).length} entries).`);
  process.exit(0);
}

fs.writeFileSync(TARGET, next);
console.log(`i18n: wrote ${Object.keys(table).length} entries to ${TARGET}`);
