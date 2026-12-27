import { useEffect, useState } from 'react';
import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import { composedPattern, normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { TableColumn } from '../../../utils/print-designer/printTemplate';

/**
 * The screen's columns follow the paper.
 *
 * A ledger's saved print layout (Print Designer) names the columns, their order
 * and their headings. The screen reads the same layout, so a column added,
 * removed, renamed or moved on the paper moves here too. No saved layout: null,
 * and the screen keeps its own columns, as the report has always printed them.
 */
export const useLedgerPaperColumns = (
  // The Order List reads its paper the same way (orders/orderListPaperColumns.tsx).
  docType: 'sales_ledger' | 'purchase_ledger' | 'order_list',
  branchId: unknown,
): TableColumn[] | null => {
  const [paper, setPaper] = useState<TableColumn[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    httpService
      .get(`${API_PRINT_TEMPLATE_URL}/${docType}`, { params: { branch_id: branchId } })
      .then((res) => {
        const layout = res?.data?.data?.data?.layout ?? null;
        if (!layout || cancelled) return;
        const table: any = normalizeTemplate(layout, docType).bands.find(
          (band: any) => band?.type === 'table',
        );
        setPaper(Array.isArray(table?.columns) && table.columns.length ? table.columns : null);
      })
      // Any failure leaves the screen as it was; the report is what they came for.
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [docType, branchId]);

  return paper;
};

/** Which screen column draws each field the paper can hold. */
const FIELD_TO_COLUMN: Record<string, string> = {
  sl: 'sl_number',
  challan_no: 'challan_no',
  challan_date: 'challan_no',
  coa_name: 'product_name',
  product_details_lines: 'product_name',
  product_details_flat: 'product_name',
  product_details_format: 'product_name',
  product_lines: 'product_name',
  qty_lines: 'quantity',
  unit_lines: 'quantity',
  qty: 'quantity',
  rate_lines: 'rate',
  amount_lines: 'total',
  amount: 'total',
  service_charge: 'service_charge',
  transportation: 'transportation',
  tds_vat: 'tds_vat',
  discount: 'discount',
  received: 'received',
  balance: 'balance',
  // The sales screen keys its vehicle column `vhicle`, the purchase one
  // `vehicle_no`; applyPaperColumns falls back from one to the other.
  vehicle_no: 'vhicle',
};

/**
 * Whether the paper prints the vehicle number INSIDE its Product & Details
 * cell, so the screen's own cell shows it there too.
 *
 * The adapter's ready-made block (multi line, one line, and the old
 * `product_lines`) always carries it; the composed column only where its
 * pattern -- its own, or the default -- names {vehicle_no}. No saved paper:
 * false, and the screen keeps its separate Vehicle column.
 */
export const paperShowsVehicleInDetails = (paper: TableColumn[] | null): boolean =>
  !!paper?.some((column) =>
    column.field === 'product_details_format'
      ? composedPattern(column).includes('{vehicle_no}')
      : ['product_details_lines', 'product_details_flat', 'product_lines'].includes(column.field),
  );

/** The width the paper's columns are laid over on the screen, before the page widens it. */
const SCREEN_TABLE_PX = 1100;
/** No paper column narrower than this on the screen, so a figure still fits. */
const MIN_SCREEN_COLUMN_PX = 50;

/**
 * Order, name and size the screen's columns by the paper.
 *
 * `pool` is every column the screen can draw (its own plus the three charge
 * columns whether or not a row carries them). Fields with no screen column
 * (notes, the party's name alone) are skipped. The voucher image and Action
 * stay, last: they are for the screen, not the paper.
 */
export const applyPaperColumns = (columns: any[], pool: any[], paper: TableColumn[] | null): any[] => {
  if (!paper) return columns;

  const byKey = new Map<string, any>(pool.map((column) => [column.key, column]));
  // The purchase ledger keeps its payment column under another key.
  if (!byKey.has('received') && byKey.has('acc_transaction_master')) {
    byKey.set('received', byKey.get('acc_transaction_master'));
  }
  if (!byKey.has('vhicle') && byKey.has('vehicle_no')) {
    byKey.set('vhicle', byKey.get('vehicle_no'));
  }

  const picked: any[] = [];
  const seen = new Set<string>();
  const shares: number[] = [];

  for (const field of paper) {
    const key = FIELD_TO_COLUMN[field.field];
    const column = key ? byKey.get(key) : undefined;
    if (!column || seen.has(column.key)) continue;

    seen.add(column.key);
    picked.push(field.label?.trim() ? { ...column, header: field.label } : column);
    // The paper's Width is a share of the table (DocumentPrint's columnWidths:
    // unset reads 10, never under 3), the same rule here.
    shares.push(Math.max(3, Number(field.width) || 10));
  }

  // ⚠️ THE WIDTHS FOLLOW THE PAPER TOO. Without this each screen column kept its
  // own fixed width (Vehicle 120px) while an unsized one (Product & Details)
  // took the rest, so two columns set to the same Width on the paper were far
  // apart on the screen. The shares become pixels over SCREEN_TABLE_PX: the
  // Table sums pixel widths to size itself, and a wider page spreads the extra
  // in the same proportion, so the paper's proportions hold either way.
  const totalShare = shares.reduce((sum, share) => sum + share, 0) || 1;
  picked.forEach((column, index) => {
    // Never narrower than the screen column's own width: a figure like
    // 5,01,750.00 was cut off when a small share came to under it. The table
    // scrolls sideways instead.
    const own = /^\s*\d+(\.\d+)?px\s*$/.test(String(column.width ?? '')) ? parseFloat(column.width) : 0;
    const px = Math.max(MIN_SCREEN_COLUMN_PX, own, Math.round((shares[index] / totalShare) * SCREEN_TABLE_PX));
    picked[index] = { ...column, width: `${px}px` };
  });

  if (!picked.length) return columns;

  const tail = columns.filter((column) => ['voucher_image', 'action'].includes(column.key));
  return [...picked, ...tail];
};
