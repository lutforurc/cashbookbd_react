/**
 * The zakat sum, kept apart from the page so it can be checked on its own.
 *
 * Zakatable wealth = the ticked asset groups (stock at the market value typed,
 * else its book value) - the ticked liabilities. Zakat is 2.5% of it once it
 * reaches the nisab: 7.5 bhori of gold or 52.5 bhori of silver at the price typed.
 */
export type ZakatGroup = {
  key: string;
  side: 'asset' | 'liability';
  amount: number;
  is_stock?: boolean;
};

export type ZakatInput = {
  groups: ZakatGroup[];
  included: Record<string, boolean>;
  /** Market value typed for a stock group, by key; empty = book value. */
  marketValue: Record<string, string>;
  basis: 'gold' | 'silver';
  goldPrice: number;
  silverPrice: number;
};

export const ZAKAT_RATE = 0.025;
export const NISAB_BHORI = { gold: 7.5, silver: 52.5 } as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** A group's figure as it counts: a stock group at its typed market value when there is one. */
export const countedAmount = (group: ZakatGroup, marketValue: Record<string, string>) => {
  const typed = group.is_stock ? marketValue[group.key] : undefined;
  return typed !== undefined && typed !== '' && Number.isFinite(Number(typed)) ? Number(typed) : Number(group.amount) || 0;
};

export const zakatSummary = (input: ZakatInput) => {
  let assets = 0;
  let liabilities = 0;
  for (const group of input.groups) {
    if (!input.included[group.key]) continue;
    const amount = countedAmount(group, input.marketValue);
    if (group.side === 'asset') assets += amount;
    else liabilities += amount;
  }

  const net = round2(assets - liabilities);
  const price = input.basis === 'gold' ? input.goldPrice : input.silverPrice;
  const nisab = price > 0 ? round2(price * NISAB_BHORI[input.basis]) : 0;
  // No price typed: the nisab is unknown, so nothing is said to be due.
  const reached = nisab > 0 && net >= nisab;

  return {
    assets: round2(assets),
    liabilities: round2(liabilities),
    net,
    nisab,
    priceMissing: !(price > 0),
    reached,
    zakat: reached ? round2(net * ZAKAT_RATE) : 0,
  };
};
