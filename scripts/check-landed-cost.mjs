/**
 * npm run landed:check
 *
 * Node only, no packages. Asserts the import landed-cost rules in
 * src/components/modules/import/landedCost.js (the Phase 1 contract).
 */

import assert from 'node:assert/strict';
import {
  allocateCost,
  computeLanded,
  effectiveCosts,
  itemAmounts,
  round2,
  round4,
} from '../src/components/modules/import/landedCost.js';

const sum = (xs) => round2(xs.reduce((s, x) => s + x, 0));
let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
};

check('rounding is decimal-safe', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round4(1.00005), 1.0001);
});

check('100 / 3 items: shares sum exactly, remainder on the last', () => {
  const items = [{ qty: 1 }, { qty: 1 }, { qty: 1 }];
  const shares = allocateCost(100, 'qty', items);
  assert.deepEqual(shares, [33.33, 33.33, 33.34]);
  assert.equal(sum(shares), 100);
});

check('awkward split by value loses no paisa', () => {
  const items = [{ qty: 3, amount_bdt: 1234.57 }, { qty: 7, amount_bdt: 999.99 }, { qty: 11, amount_bdt: 0.01 }];
  for (const amount of [0.01, 0.07, 10, 1000.01, 98765.43]) {
    assert.equal(sum(allocateCost(amount, 'value', items)), round2(amount));
  }
});

check('qty 0 (and negative) items are skipped', () => {
  const items = [{ qty: 0, amount_bdt: 500 }, { qty: 2, amount_bdt: 100 }, { qty: -1, amount_bdt: 100 }, { qty: 2, amount_bdt: 300 }];
  const shares = allocateCost(100, 'value', items);
  assert.deepEqual(shares, [0, 25, 0, 75]);
});

check('weight basis is qty x weight_per_unit; zero weight skipped', () => {
  const items = [{ qty: 2, weight_per_unit: 5 }, { qty: 10, weight_per_unit: 0 }, { qty: 1, weight_per_unit: 30 }];
  assert.deepEqual(allocateCost(80, 'weight', items), [20, 0, 60]);
});

check('every basis 0 falls back to qty', () => {
  const items = [{ qty: 1, weight_per_unit: 0 }, { qty: 3, weight_per_unit: 0 }];
  assert.deepEqual(allocateCost(40, 'weight', items), [10, 30]);
});

check('direct goes wholly to its item', () => {
  const items = [{ id: 11, qty: 1 }, { id: 12, qty: 5 }];
  assert.deepEqual(allocateCost(250, 'direct', items, 12), [0, 250]);
  assert.deepEqual(allocateCost(250, 'direct', items, '11'), [250, 0]);
});

check('actual replaces estimate per type, estimate kept for other types', () => {
  const costs = [
    { cost_type: 'freight', kind: 'estimate', amount_bdt: 1000, allocation: 'qty' },
    { cost_type: 'freight', kind: 'actual', amount_bdt: 900, allocation: 'qty' },
    { cost_type: 'clearing', kind: 'estimate', amount_bdt: 300, allocation: 'qty' },
  ];
  const eff = effectiveCosts(costs);
  assert.deepEqual(eff.map((c) => `${c.cost_type}:${c.kind}`), ['freight:actual', 'clearing:estimate']);
  const { totals } = computeLanded([{ qty: 1, amount_bdt: 0 }], costs);
  assert.equal(totals.cost_effective_landed_bdt, 1200);
  assert.equal(totals.cost_estimate_bdt, 1300);
  assert.equal(totals.cost_actual_bdt, 900);
});

check('non-landed types are excluded from landed cost', () => {
  const costs = [
    { cost_type: 'import_vat', kind: 'actual', amount_bdt: 5000, allocation: 'value' },
    { cost_type: 'ait', kind: 'estimate', amount_bdt: 700, allocation: 'value' },
    { cost_type: 'freight', kind: 'estimate', amount_bdt: 100, allocation: 'value' },
  ];
  const { rows, totals } = computeLanded([{ qty: 10, amount_bdt: 1000 }], costs);
  assert.equal(totals.cost_effective_landed_bdt, 100);
  assert.equal(totals.cost_non_landed_bdt, 5700);
  assert.equal(rows[0].landed_unit_cost, 110);
});

check('landed unit cost to 4 decimals, suggested price with margin', () => {
  const item = { qty: 3, unit_price_foreign: 10, fx_rate: '' };
  const amounts = itemAmounts(item, 121.5);
  assert.deepEqual(amounts, { amount_foreign: 30, fx_rate: 121.5, amount_bdt: 3645 });
  const costs = [{ cost_type: 'freight', kind: 'estimate', currency: 'BDT', amount_foreign: 100, fx_rate: 1, allocation: 'qty' }];
  const { rows, totals } = computeLanded([{ ...item, ...amounts }], costs, 20);
  assert.equal(rows[0].landed_unit_cost, round4(3745 / 3));
  assert.equal(rows[0].landed_unit_cost, 1248.3333);
  assert.equal(rows[0].suggested_sales_price, 1498);
  assert.equal(totals.landed_bdt, 3745);
});

check('a foreign-currency cost converts at its own rate', () => {
  const costs = [{ cost_type: 'insurance', kind: 'estimate', currency: 'USD', amount_foreign: 10, fx_rate: 120, allocation: 'value' }];
  assert.equal(computeLanded([{ qty: 1, amount_bdt: 100 }], costs).totals.cost_effective_landed_bdt, 1200);
});

check('a posted or closed file counts actual rows only (file 28: 57,675 not 57,755)', () => {
  const costs = [
    { cost_type: 'customs_duty', kind: 'actual', amount_bdt: 3000, allocation: 'value' },
    { cost_type: 'freight', kind: 'estimate', amount_bdt: 80, allocation: 'value' },
    { cost_type: 'import_vat', kind: 'actual', amount_bdt: 1500, allocation: 'value' },
    { cost_type: 'ait', kind: 'estimate', amount_bdt: 40, allocation: 'value' },
  ];
  const items = [{ qty: 1, amount_bdt: 54675 }];
  assert.equal(computeLanded(items, costs).totals.landed_bdt, 57755);
  for (const status of ['posted', 'closed']) {
    const { totals } = computeLanded(items, costs, 0, status);
    assert.equal(totals.landed_bdt, 57675);
    assert.equal(totals.cost_non_landed_bdt, 1500);
    assert.deepEqual(effectiveCosts(costs, true, status).map((c) => c.cost_type), ['customs_duty']);
  }
  assert.equal(computeLanded(items, costs, 0, 'cleared').totals.landed_bdt, 57755);
});

check('empty lists do not crash', () => {
  assert.deepEqual(allocateCost(100, 'value', []), []);
  const r = computeLanded([], []);
  assert.deepEqual(r.rows, []);
  assert.equal(r.totals.landed_bdt, 0);
  assert.deepEqual(computeLanded(undefined, undefined).rows, []);
  assert.deepEqual(allocateCost(100, 'value', [{ qty: 0 }]), [0]);
});

console.log(`\nlanded:check — ${passed} checks passed.`);
