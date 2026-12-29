// node --experimental-strip-types scripts/check-zakat.mjs -- the zakat sum (zakatMath.ts).
import assert from 'node:assert/strict';
import { zakatSummary } from '../src/components/modules/zakat/zakatMath.ts';

const groups = [
  { key: 'cash', side: 'asset', amount: 100000 },
  { key: 'stock', side: 'asset', amount: 300000, is_stock: true },
  { key: 'fixed', side: 'asset', amount: 500000 },
  { key: 'payable', side: 'liability', amount: 50000 },
];
const base = {
  groups,
  included: { cash: true, stock: true, fixed: false, payable: true },
  marketValue: {},
  basis: 'silver',
  goldPrice: 0,
  silverPrice: 2000,
};

// Fixed asset left out; 100,000 + 300,000 - 50,000 = 350,000; nisab 52.5 x 2,000 = 105,000.
let s = zakatSummary(base);
assert.equal(s.net, 350000);
assert.equal(s.nisab, 105000);
assert.equal(s.zakat, 8750);

// Stock at a typed market value.
s = zakatSummary({ ...base, marketValue: { stock: '400000' } });
assert.equal(s.net, 450000);
assert.equal(s.zakat, 11250);

// Below the nisab: nothing due.
s = zakatSummary({ ...base, silverPrice: 10000 });
assert.equal(s.nisab, 525000);
assert.equal(s.reached, false);
assert.equal(s.zakat, 0);

// No price typed: nisab unknown, nothing due.
s = zakatSummary({ ...base, silverPrice: 0 });
assert.equal(s.priceMissing, true);
assert.equal(s.zakat, 0);

// Debts above the assets: negative wealth, nothing due.
s = zakatSummary({ ...base, groups: [...groups, { key: 'loan', side: 'liability', amount: 1000000 }], included: { ...base.included, loan: true } });
assert.ok(s.net < 0);
assert.equal(s.zakat, 0);

console.log('zakat check passed');
