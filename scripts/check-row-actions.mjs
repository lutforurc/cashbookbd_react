/**
 * npm run actions:check
 *
 * Node only, no packages. Every table's Action column draws its buttons through
 * the one shared look -- RowActions / RowAction (src/components/utils/fields/
 * RowActions.tsx) or ActionButtons, which uses it -- so the gap, the chip, the
 * colours and the width are decided in one file and cannot drift apart again.
 *
 * ⚠️ WHY. The column was written by hand on every screen: 4px between two icons
 * on one list, 12px on another, Edit blue here and green there, and on Labour
 * Category List the two icons touching. A column a chip too narrow pushed its
 * last button out of the cell. This refuses, inside a column whose key is
 * 'action':
 *
 *   - an IconButton written there       -> <RowAction kind="…" /> instead
 *   - a <Button>/<button> holding only an icon -> the same
 *   - buttons with no rowActionsWidth(…) width -> the column's width follows
 *     its buttons, never a hand-written number
 *
 * A button with a WORD on it ("Cancel", "Receive") is not an icon chip and is
 * left alone. A screen whose buttons must hold fixed slots is listed in
 * ALLOWED below, with the reason -- add one only with a reason.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');

/** Files whose Action column is drawn its own way on purpose. Path from src/, forward slashes. */
const ALLOWED = {
  'components/modules/hotel/booking/BookingsScreen.tsx':
    'seven fixed slots, so each action stays in one place down the column',
  'components/modules/chartofaccounts/opening-balance/AccountOpeningBalance.tsx':
    'three fixed slots, so Save and Cancel do not slide when Delete comes and goes',
  'components/modules/customer-supplier/CustomerSupplier.tsx':
    'one eye that opens the row menu; the actions live in the menu',
  'components/modules/hrms/attendance/AttendanceDevices.tsx':
    "its 'action' key is a column of device commands, not buttons",
  'components/modules/chartofaccounts/levelone/CoaL1.tsx':
    'no buttons: the cell shows "Don\'t have permission", which needs 180px',
};

const problems = [];
const fail = (file, line, message) =>
  problems.push(`${path.relative(root, file).split(path.sep).join('/')}:${line}: ${message}`);

const walk = (dir, out = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.tsx')) out.push(full);
  }
  return out;
};

/** The object literal around `key: 'action'`: from its `{` line to the `}` at that indent. */
const actionColumns = (text) => {
  const columns = [];
  for (const match of text.matchAll(/key: ?['"]action['"]/g)) {
    const at = match.index;
    let lineEnd = text.lastIndexOf('\n', at);
    let open = null;
    // Up past comment lines to the line that opens the object.
    for (let guard = 0; guard < 40 && lineEnd > 0; guard++) {
      const start = text.lastIndexOf('\n', lineEnd - 1) + 1;
      const line = text.slice(start, lineEnd);
      if (line.trim() === '' || /^\s*(\/\/|\/\*|\*)/.test(line)) {
        lineEnd = start - 1;
        continue;
      }
      if (/^\s*\{\s*$/.test(line)) open = { start, indent: /^\s*/.exec(line)[0] };
      break;
    }
    if (!open) continue; // `key: 'action'` written inline, not a table column we can read
    const end = new RegExp(`\\n${open.indent}\\}`, 'g');
    end.lastIndex = at;
    const closing = end.exec(text);
    if (!closing) continue;
    columns.push({ start: open.start, body: text.slice(open.start, closing.index) });
  }
  return columns;
};

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** `<Button …>` … `</Button>` whose only content is one self-closing element (an icon). */
const iconOnly = (body, tag) => {
  const hits = [];
  const open = new RegExp(`<${tag}\\b`, 'g');
  for (const m of body.matchAll(open)) {
    // the end of the opening tag: the first `>` not inside {…}
    let depth = 0, i = m.index + tag.length + 1;
    for (; i < body.length; i++) {
      const c = body[i];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    if (body[i - 1] === '/') continue; // <Button … /> with no children
    const close = body.indexOf(`</${tag}>`, i);
    if (close < 0) continue;
    const inner = body.slice(i + 1, close).trim();
    if (/^<[A-Za-z][\w.]*\b[^<>]*\/>$/.test(inner)) hits.push(m.index);
  }
  return hits;
};

const files = walk(srcDir);
let columnsSeen = 0;

for (const file of files) {
  const rel = path.relative(srcDir, file).split(path.sep).join('/');
  if (ALLOWED[rel]) continue;
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (!/key: ?['"]action['"]/.test(text)) continue;

  for (const column of actionColumns(text)) {
    columnsSeen++;
    const { body, start } = column;
    const at = (index) => lineOf(text, start + index);

    for (const m of body.matchAll(/<IconButton\b/g)) {
      fail(file, at(m.index), 'Action কলামে IconButton — <RowAction kind="…" /> ব্যবহার করুন');
    }
    // A row's actions open as a ⋯ list, each line named by its title: a custom
    // icon with no title is a line with no word (owner, 2026-12-27).
    for (const m of body.matchAll(/<RowAction\b(?!s)/g)) {
      let depth = 0, i = m.index;
      for (; i < body.length; i++) {
        const c = body[i];
        if (c === '{') depth++;
        else if (c === '}') depth--;
        else if (c === '>' && depth === 0) break;
      }
      const tag = body.slice(m.index, i);
      if (!/\bkind=/.test(tag) && !/\btitle=\s*(\{\s*[^}\s'"`]|\{\s*(['"`])[^'"`]|"[^"])/.test(tag)) {
        fail(file, at(m.index), 'RowAction-এ নাম নেই — kind="…" বা title দিন, না হলে ⋯ তালিকায় লাইনটি নামহীন দেখায়');
      }
    }
    for (const tag of ['Button', 'button']) {
      for (const index of iconOnly(body, tag)) {
        fail(file, at(index), `Action কলামে শুধু আইকনের <${tag}> — <RowAction /> ব্যবহার করুন`);
      }
    }

    const hasChips = /<RowAction\b|<ActionButtons\b/.test(body);
    if (hasChips) {
      const width = /\n\s*width:([^\n]*)/.exec(body.slice(0, body.indexOf('render:') >>> 0));
      if (!width || !/rowActionsWidth\(/.test(width[1])) {
        fail(file, at(width ? width.index + 1 : 0), 'Action কলামের width হাতে লেখা — width: rowActionsWidth(বোতামের সংখ্যা) দিন');
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`\nAction বোতাম যাচাই ব্যর্থ — ${problems.length}টি সমস্যা:\n`);
  problems.forEach((problem) => console.error('  ✗ ' + problem));
  console.error(
    '\nসব Action কলাম RowActions/RowAction দিয়ে আঁকুন (src/components/utils/fields/RowActions.tsx)।' +
      '\nঠিক করে আবার চালান: npm run actions:check\n',
  );
  process.exit(1);
}

console.log(
  `Action বোতাম যাচাই ঠিক আছে — ${columnsSeen}টি Action কলাম, ${Object.keys(ALLOWED).length}টি ইচ্ছাকৃত ব্যতিক্রম।`,
);
