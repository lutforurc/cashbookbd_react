// node scripts/check-local-digits.mjs -- the Bangla-digit rule in src/i18n/mapper.ts.
import assert from 'node:assert/strict';
import { toLocalDigits as d } from '../src/i18n/mapper.ts';

assert.equal(d('ডিসেম্বর 2026', 'bn'), 'ডিসেম্বর ২০২৬');
assert.equal(d('1,250.00', 'bn'), '১,২৫০.০০');
assert.equal(d('31/12/2026', 'bn'), '৩১/১২/২০২৬');
assert.equal(d('09:05 AM', 'bn'), '০৯:০৫ AM');
// English left untranslated keeps its digits.
assert.equal(d('SenseFace 7B - Main Gate', 'bn'), 'SenseFace 7B - Main Gate');
assert.equal(d('VJE42549000073 - FAM Clothing Ltd.', 'bn'), 'VJE42549000073 - FAM Clothing Ltd.');
assert.equal(d('Room 12', 'bn'), 'Room 12');
// Mixed: the English word keeps its digits, the rest turns.
assert.equal(d('৫ জন SenseFace 7B-এ', 'bn'), '৫ জন SenseFace 7B-এ');
assert.equal(d('৩ জন, কোড EMP001', 'bn'), '৩ জন, কোড EMP001');
assert.equal(d('SenseFace 7B', 'en'), 'SenseFace 7B');
console.log('toLocalDigits: ok');
