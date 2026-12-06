/**
 * Landed cost of an import file, the same rules the API's LandedCostAllocator
 * follows (Phase 1 contract). Plain JavaScript so scripts/check-landed-cost.mjs
 * can run it under Node with no build step; landedCost.d.ts types it for the
 * screens.
 *
 * - Effective cost: per cost type, the actual rows if any exist, else the
 *   estimate rows. Only landed types enter the stock cost.
 * - Each cost is shared across items by value (amount_bdt), qty, weight
 *   (qty x weight_per_unit) or direct (all to one item). Shares are rounded to
 *   2 decimals and the remainder goes to the LAST eligible item, so not a
 *   paisa is lost. Items with qty <= 0 or a zero basis are skipped; if every
 *   basis is 0 the share falls back to qty.
 * - Landed unit cost = (amount_bdt + shares) / qty, to 4 decimals.
 */

export const LANDED_COST_TYPES = [
  'freight',
  'insurance',
  'customs_duty',
  'regulatory_duty',
  'supplementary_duty',
  'clearing',
  'transport',
  'lc_charge',
  'other_landed',
];

// Decimal-string rounding: 1.005 rounds to 1.01, which Math.round(x*100)/100 gets wrong.
const roundTo = (value, places) => {
  const n = Number(value) || 0;
  const sign = n < 0 ? -1 : 1;
  return sign * Number(`${Math.round(Number(`${Math.abs(n)}e${places}`))}e-${places}`);
};

export const round2 = (value) => roundTo(value, 2);
export const round4 = (value) => roundTo(value, 4);

export const isLanded = (costType) => LANDED_COST_TYPES.includes(costType);

/** amount_foreign and amount_bdt of an item line, as the server computes them. */
export const itemAmounts = (item, fileFxRate) => {
  const fx = Number(item?.fx_rate) > 0 ? Number(item.fx_rate) : Number(fileFxRate) || 0;
  const amountForeign = round2((Number(item?.qty) || 0) * (Number(item?.unit_price_foreign) || 0));
  return { amount_foreign: amountForeign, fx_rate: fx, amount_bdt: round2(amountForeign * fx) };
};

/** amount_bdt of a cost row: BDT rows are at rate 1. */
export const costBdt = (cost) => {
  const fx = cost?.currency === 'BDT' ? 1 : Number(cost?.fx_rate) || 0;
  return round2((Number(cost?.amount_foreign) || 0) * fx);
};

/** A posted or closed file counts ACTUAL rows only (the server's counted() rule). */
const ACTUAL_ONLY_STATUSES = ['posted', 'closed'];

/**
 * The rows that count: per type, actual rows replace estimate rows. On a posted
 * or closed file (`status`), only actual rows count: an estimate with no actual
 * was never posted.
 */
export const effectiveCosts = (costs, landedOnly = true, status = '') => {
  const list = Array.isArray(costs) ? costs : [];
  if (ACTUAL_ONLY_STATUSES.includes(status)) return list.filter((c) => (!landedOnly || isLanded(c?.cost_type)) && c?.kind === 'actual');
  const typesWithActual = new Set(list.filter((c) => c?.kind === 'actual').map((c) => c.cost_type));

  return list.filter(
    (c) =>
      (!landedOnly || isLanded(c?.cost_type)) &&
      (typesWithActual.has(c?.cost_type) ? c.kind === 'actual' : c?.kind === 'estimate'),
  );
};

const basisOf = (item, allocation) => {
  const qty = Number(item?.qty) || 0;
  if (allocation === 'value') return Number(item?.amount_bdt) || 0;
  if (allocation === 'weight') return qty * (Number(item?.weight_per_unit) || 0);
  return qty;
};

/**
 * One cost's share per item, in item order (0 where it gets nothing).
 * Items need qty, amount_bdt, weight_per_unit and (for direct) id.
 */
export const allocateCost = (amount, allocation, items, directItemId = null) => {
  const list = Array.isArray(items) ? items : [];
  const shares = list.map(() => 0);
  const total = round2(amount);

  if (!list.length || total === 0) return shares;

  if (allocation === 'direct') {
    const at = list.findIndex((i) => directItemId != null && String(i?.id) === String(directItemId));
    if (at >= 0) shares[at] = total;
    return shares;
  }

  const withQty = list.map((item, index) => ({ item, index })).filter(({ item }) => (Number(item?.qty) || 0) > 0);
  if (!withQty.length) return shares;

  let basis = withQty.map(({ item, index }) => ({ index, b: basisOf(item, allocation) }));
  if (basis.every((x) => x.b <= 0)) basis = withQty.map(({ item, index }) => ({ index, b: Number(item.qty) }));

  const eligible = basis.filter((x) => x.b > 0);
  const sum = eligible.reduce((s, x) => s + x.b, 0);
  let given = 0;

  eligible.forEach((x, k) => {
    if (k === eligible.length - 1) {
      shares[x.index] = round2(total - given);
    } else {
      shares[x.index] = round2((total * x.b) / sum);
      given = round2(given + shares[x.index]);
    }
  });

  return shares;
};

/**
 * The whole file: per-item shares and landed unit cost, plus the totals the
 * summary panel shows. `items` must already carry amount_bdt (see itemAmounts);
 * each cost's amount is costBdt(cost) unless it is given as amount_bdt.
 */
export const computeLanded = (items, costs, marginPercent = 0, status = '') => {
  const list = Array.isArray(items) ? items : [];
  const all = Array.isArray(costs) ? costs : [];
  const amountOf = (c) => (c?.amount_bdt != null && c.amount_bdt !== '' ? round2(c.amount_bdt) : costBdt(c));

  const shares = list.map(() => 0);
  const landed = effectiveCosts(all, true, status);

  landed.forEach((cost) => {
    allocateCost(amountOf(cost), cost.allocation, list, cost.import_file_item_id).forEach((share, i) => {
      shares[i] = round2(shares[i] + share);
    });
  });

  const margin = Number(marginPercent) || 0;
  const rows = list.map((item, i) => {
    const qty = Number(item?.qty) || 0;
    const unit = qty > 0 ? round4(((Number(item?.amount_bdt) || 0) + shares[i]) / qty) : null;
    return {
      share: shares[i],
      landed_unit_cost: unit,
      suggested_sales_price: unit == null ? null : round2(unit * (1 + margin / 100)),
    };
  });

  const sum = (rowsToAdd) => round2(rowsToAdd.reduce((s, c) => s + amountOf(c), 0));
  const totalBdt = round2(list.reduce((s, i) => s + (Number(i?.amount_bdt) || 0), 0));
  const effectiveLanded = sum(landed);

  return {
    rows,
    totals: {
      total_foreign: round2(list.reduce((s, i) => s + (Number(i?.amount_foreign) || 0), 0)),
      total_bdt: totalBdt,
      cost_estimate_bdt: sum(all.filter((c) => c?.kind === 'estimate')),
      cost_actual_bdt: sum(all.filter((c) => c?.kind === 'actual')),
      cost_effective_landed_bdt: effectiveLanded,
      cost_non_landed_bdt: sum(effectiveCosts(all, false, status).filter((c) => !isLanded(c.cost_type))),
      landed_bdt: round2(totalBdt + effectiveLanded),
    },
  };
};
