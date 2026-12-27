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
 * Delivery History. Colours come only from the paper's Line colour
 * (TableColumn.lineColors); the old built-in green is gone (owner, 2026-12-27).
 */
export const paperToOrderColumns = (paper: PrintTemplate, openOrder: (row: any) => void): any[] =>
  paperToScreenColumns(paper, {
    rowOf: (data) => toOrderListRow(data),
    serialOf: (data, index) => Number(data?.serial) || index + 1,
    linkFor: (data, row, line) => (line && line === row.ol_order_number ? () => openOrder(data) : undefined),
  });
