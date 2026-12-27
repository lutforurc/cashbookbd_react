import type { PrintTemplate } from '../../utils/print-designer/printTemplate';
import { ORDER_LIST_CARDS, toOrderListRow } from '../../utils/print-designer/papers/orderListPapers';
import { paperToScreenColumns } from '../../utils/print-designer/paperScreenColumns';

/**
 * The summary cards, as the paper lays them out: the card fields in the info
 * bands UNDER the table, in their order, under the paper's own label. A card
 * the paper leaves out is not drawn; nothing under the table, no cards.
 */
export const orderListPaperCards = (
  paper: PrintTemplate,
  values: Record<string, string>,
): { key: string; label: string; value: string; highlight?: boolean }[] => {
  const byKey = new Map(ORDER_LIST_CARDS.map((card) => [card.key, card]));
  const tableAt = paper.bands.findIndex((band: any) => band?.type === 'table');
  return paper.bands
    .slice(tableAt + 1)
    .filter((band: any) => band?.type === 'info' && band?.show !== false)
    .flatMap((band: any) => (Array.isArray(band.items) ? band.items : []))
    .filter((item: any) => byKey.has(item?.field))
    .map((item: any) => ({
      key: item.field,
      label: String(item.label ?? '').trim() || byKey.get(item.field)!.name,
      value: values[item.field] ?? '-',
      highlight: byKey.get(item.field)!.highlight,
    }));
};

/**
 * The Orders screen's table, drawn from the branch's saved `order_list` paper by
 * the shared renderer (paperScreenColumns.tsx): the paper adapter's row, the
 * screen's own serial, and the order number still opening that order's
 * Delivery History.
 */
export const paperToOrderColumns = (paper: PrintTemplate, openOrder: (row: any) => void): any[] =>
  paperToScreenColumns(paper, {
    rowOf: (data) => toOrderListRow(data),
    serialOf: (data, index) => Number(data?.serial) || index + 1,
    linkFor: (data, row, line) => (line && line === row.ol_order_number ? () => openOrder(data) : undefined),
    lineClass: (data, row, line, column, last) => (greenLine(data, row, line, column, last) ? GREEN : ''),
  });

const GREEN = 'font-semibold text-green-500';

/** The facts the screen has always drawn green; the order number only when it has linked orders. */
const GREEN_FIELDS = ['ol_transaction_account', 'ol_notes', 'ol_trx_qty', 'ol_remaining_qty', 'ol_balance_amount'];

/**
 * Whether this line is one of the green facts, where the column prints it.
 * A figure can equal another in the same cell (nothing delivered: Order Qty =
 * Remaining Qty); then only the bottom line, where the screen kept it, is green.
 */
const greenLine = (data: any, row: any, line: string, column: any, last: boolean) => {
  if (!line || line === '-') return false;
  // A column the tenant has coloured line by line keeps only their colours.
  if (column?.lineColors?.some(Boolean)) return false;
  const source = String(column?.pattern ?? column?.field ?? '');
  const fields = [...GREEN_FIELDS];
  if (Number(data?.linked_order_count ?? data?.linked_orders_count ?? 0) > 0) fields.push('ol_order_number');
  const named = (field: string) => source.includes(`{${field}}`) || column?.field === field;
  const hit = fields.find((field) => named(field) && String(row?.[field] ?? '') === line);
  if (!hit) return false;
  const tokens = [...source.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  const twin = tokens.some(
    (field) => field !== hit && [row?.[field]].flat().some((value) => String(value ?? '') === line),
  );
  return !twin || last;
};
