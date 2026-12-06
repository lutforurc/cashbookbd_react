/**
 * node scripts/check-look.mjs
 *
 * The Off / Light / Dark control and the "New design" switch, as rules.
 * Node 22.18+ reads the .ts file directly; no packages.
 */
import assert from 'node:assert/strict';
import { choiceOf, settle, withDesign, withMode } from '../src/theme/look.ts';

const classicDark = settle('classic', 'dark', 'light');

// New design on: mode shows Off, the page is light, dark is remembered.
const brand = withDesign(classicDark, 'brand');
assert.deepEqual(brand, { design: 'brand', mode: 'light', before: 'dark' });
assert.equal(choiceOf(brand), 'off');

// New design off by its own switch: back to the mode in use before.
assert.deepEqual(withDesign(brand, 'classic'), { design: 'classic', mode: 'dark', before: 'dark' });
// Never had a mode before: light.
assert.equal(withDesign(settle('brand', 'light', 'light'), 'classic').mode, 'light');

// Mode set to Off turns the new design on -- the same state as the switch.
assert.deepEqual(withMode(classicDark, 'off'), brand);
// Off twice does not lose what is remembered.
assert.deepEqual(withMode(brand, 'off'), brand);

// Light or Dark turns the new design off and is the classic mode.
assert.deepEqual(withMode(brand, 'light'), { design: 'classic', mode: 'light', before: 'light' });
assert.deepEqual(withMode(brand, 'dark'), { design: 'classic', mode: 'dark', before: 'dark' });
assert.equal(choiceOf(withMode(brand, 'dark')), 'dark');

// Stored before the looks were exclusive: brand + dark lands on the new design.
assert.deepEqual(settle('brand', 'dark', 'light'), brand);

console.log('look: ok');
