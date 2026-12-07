/**
 * The Pending Deliveries Report's closing figures: the In Total row and, under
 * it, the same four columns split by order kind -- DO (sales) and PO
 * (purchase), plus Stock orders -- each only when it carries a figure. The rows always add up to
 * In Total, because every block falls into exactly one of them.
 *
 * Shared by the screen and its printed sheet so the two can never disagree.
 */

export interface TotalFigures {
  orderQty: number;
  deliveredQty: number;
  remainingQty: number;
  remainingAmount: number;
}

export type OrderKind = 'do' | 'po' | 'stock';

interface Summable {
  order_number: string;
  order_type?: string | number | null;
  order_qty: number;
  delivered_qty: number;
  remaining_qty: number;
  remaining_amount: number;
}

const emptyTotals = (): TotalFigures => ({
  orderQty: 0,
  deliveredQty: 0,
  remainingQty: 0,
  remainingAmount: 0,
});

/**
 * An order's kind is read off its type (1 Purchase, 2 Sales, 3 Stock); an
 * order without one falls back to its number's prefix, PO-… or DO-….
 */
export const orderKindOf = (group: Summable): OrderKind => {
  const type = Number(group.order_type);
  if (type === 1) return 'po';
  if (type === 2) return 'do';
  if (type === 3) return 'stock';

  const prefix = String(group.order_number ?? '').trim().toUpperCase();
  return prefix.startsWith('PO') ? 'po' : 'do';
};

const add = (acc: TotalFigures, group: Summable) => {
  acc.orderQty += group.order_qty;
  acc.deliveredQty += group.delivered_qty;
  acc.remainingQty += group.remaining_qty;
  acc.remainingAmount += group.remaining_amount;
};

export const undeliveryTotals = (groups: Summable[]) => {
  const all = emptyTotals();
  const byKind: Record<OrderKind, TotalFigures> = {
    do: emptyTotals(),
    po: emptyTotals(),
    stock: emptyTotals(),
  };
  groups.forEach((group) => {
    const kind = orderKindOf(group);
    add(all, group);
    add(byKind[kind], group);
  });

  // A kind row shows only when it carries a figure: every one zero, null or
  // NaN (the cells would all print "-") hides it. In Total always shows.
  const rows: { key: OrderKind; label: string; totals: TotalFigures }[] = [
    { key: 'do' as const, label: 'uiLabel.DO Total', totals: byKind.do },
    { key: 'po' as const, label: 'uiLabel.PO Total', totals: byKind.po },
    { key: 'stock' as const, label: 'uiLabel.Stock Order Total', totals: byKind.stock },
  ].filter((row) => Object.values(row.totals).some((value) => Number(value)));

  return { all, rows };
};
