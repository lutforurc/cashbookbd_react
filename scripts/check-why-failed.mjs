/**
 * npm run why:check
 *
 * Runs every message in docs/refusal-survey.md through the catalogue and
 * reports how many of each group are explained. Fails if a group A or C
 * message is left unexplained. Node 24 reads the .ts file directly.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { explainRefusal, ruleIndex } = await import(pathToFileURL(path.join(root, 'src/lib/whyFailed/catalogue.ts')).href);
const text = fs.readFileSync(path.join(root, 'docs', 'refusal-survey.md'), 'utf8');
const groups = {};
let current = null;

for (const line of text.split(/\r?\n/)) {
  const head = line.match(/^## ([A-E]) /);
  if (head) { current = head[1]; groups[current] = []; continue; }
  const item = line.match(/^- \(\d+\) (.*)$/);
  if (item && current) {
    // {$var} placeholders stand for a real value on the server.
    groups[current].push(item[1].replace(/\{\$[^}]*\}?/g, 'X'));
  }
}

const verbose = process.argv.includes('--show');
let bad = 0;

for (const [group, list] of Object.entries(groups)) {
  const miss = list.filter((m) => !explainRefusal(m));
  console.log(`group ${group}: ${list.length - miss.length}/${list.length} matched`);
  if (group === 'A' || group === 'C') bad += miss.length;
  if (group === 'A' || group === 'B' || group === 'C') miss.forEach((m) => console.log(`   unmatched: ${m}`));
  if (verbose && (group === 'A' || group === 'B' || group === 'C')) list.forEach((m) => console.log(`   [${ruleIndex(m)}] ${m}`));
}

process.exit(bad ? 1 : 0);
