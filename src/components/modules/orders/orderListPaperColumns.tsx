import React, { useEffect, useState } from 'react';
import httpService from '../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../services/apiRoutes';
import {
  composeProduct,
  fieldName,
  isStackedComposed,
  normalizeTemplate,
} from '../../utils/print-designer/printTemplate';
import type { PrintTemplate, TableColumn } from '../../utils/print-designer/printTemplate';
import { ORDER_LIST_CARDS, headingLines, toOrderListRow } from '../../utils/print-designer/papers/orderListPapers';

/**
 * The branch's saved `order_list` paper, or null where none is saved (or it
 * could not be read) -- the screen then keeps its own table and cards.
 */
export const useOrderListPaper = (branchId: unknown): PrintTemplate | null => {
  const [paper, setPaper] = useState<PrintTemplate | null>(null);

  useEffect(() => {
    let cancelled = false;
    httpService
      .get(`${API_PRINT_TEMPLATE_URL}/order_list`, { params: { branch_id: branchId } })
      .then((res) => {
        const layout = res?.data?.data?.data?.layout ?? null;
        if (!cancelled) setPaper(layout ? normalizeTemplate(layout, 'order_list') : null);
      })
      // Any failure leaves the screen as it was; the list is what they came for.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  return paper;
};

/** The paper's table columns, or null where it has no table. */
export const orderListTableColumns = (paper: PrintTemplate | null): TableColumn[] | null => {
  const table: any = paper?.bands.find((band: any) => band?.type === 'table' && band?.show !== false);
  return Array.isArray(table?.columns) && table.columns.length ? table.columns : null;
};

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
 * The Orders screen's table, drawn from the branch's saved `order_list` paper.
 *
 * ⚠️ THE SAME RULES AS THE PAPER, not a lookalike. Each paper column becomes one
 * screen column -- its heading (a `|` breaks it into lines), its share of the
 * width, its alignment -- and each cell is written by the same steps
 * DocumentPrint takes: an Own format column through composeProduct, a list
 * field one entry to a line, anything else as its text, then the "Under it"
 * lines. The row is the paper adapter's (toOrderListRow), so a figure reads
 * the same on screen and on paper.
 *
 * Kept on the screen only: the order number still opens that order's Delivery
 * History, and the Action column stays last.
 */

/** The width the paper's shares are laid over, as on the ledgers (ledgerPaperColumns.ts). */
const SCREEN_TABLE_PX = 1100;
const MIN_SCREEN_COLUMN_PX = 50;

const alignOf = (column: TableColumn) =>
  column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : 'text-left';

/** One cell's lines, the way DocumentPrint writes them. */
export const orderListCellLines = (row: any, column: TableColumn, serial: number): string[] => {
  const text = (key: string): string => {
    if (key === 'sl') return String(serial);
    const raw = row?.[key];
    return raw === null || raw === undefined ? '' : String(raw).trim();
  };

  let lines: string[];
  const composed = composeProduct(row, column);
  if (composed) {
    lines = isStackedComposed(column) ? composed : [composed.join(' ')].filter(Boolean);
  } else if (Array.isArray(row?.[column.field])) {
    lines = row[column.field].map((entry: any) => String(entry ?? '').trim()).filter(Boolean);
  } else {
    lines = [text(column.field)].filter(Boolean);
  }

  const under = (column.subField ? column.subField.split(',') : [])
    .map((key) => text(key.trim()))
    .filter(Boolean)
    .map((line) => (column.subInBrackets ? `(${line})` : line));

  return [...lines, ...under];
};

export const paperToOrderColumns = (
  paper: TableColumn[],
  openOrder: (row: any) => void,
): any[] => {
  const shares = paper.map((column) => Math.max(3, Number(column.width) || 10));
  const totalShare = shares.reduce((sum, share) => sum + share, 0) || 1;

  return paper.map((column, index) => {
    const align = alignOf(column);

    return {
      key: `paper_${index}_${column.field}`,
      header: (
        <span className={`block ${align}`}>
          {headingLines(column.label?.trim() || fieldName(column.field)).map((line, lineIndex) => (
            <span key={lineIndex} className="block">
              {line}
            </span>
          ))}
        </span>
      ),
      headerClass: align,
      // A cell holds several lines; it wraps instead of being cut.
      cellClass: `${align} whitespace-normal! break-words ${column.valign === 'top' ? 'align-top' : column.valign === 'bottom' ? 'align-bottom' : 'align-middle'}`,
      width: `${Math.max(MIN_SCREEN_COLUMN_PX, Math.round((shares[index] / totalShare) * SCREEN_TABLE_PX))}px`,
      render: (data: any, rowIndex: number) => {
        const row = toOrderListRow(data);
        const lines = orderListCellLines(row, column, Number(data?.serial) || rowIndex + 1);
        if (!lines.length) return null;

        return (
          <div className={align}>
            {lines.map((line, lineIndex) =>
              line === row.ol_order_number && line ? (
                <button
                  key={lineIndex}
                  type="button"
                  title="Open this order's delivery history"
                  className={`block w-full hover:underline ${align}`}
                  onClick={() => openOrder(data)}
                >
                  {line}
                </button>
              ) : (
                <span key={lineIndex} className="block">
                  {line}
                </span>
              ),
            )}
          </div>
        );
      },
    };
  });
};
