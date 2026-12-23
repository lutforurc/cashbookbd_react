import { useEffect, useState } from 'react';
import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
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
  docType: 'sales_ledger' | 'purchase_ledger',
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
};

/**
 * Order and name the screen's columns by the paper.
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

  const picked: any[] = [];
  const seen = new Set<string>();

  for (const field of paper) {
    const key = FIELD_TO_COLUMN[field.field];
    const column = key ? byKey.get(key) : undefined;
    if (!column || seen.has(column.key)) continue;

    seen.add(column.key);
    picked.push(field.label?.trim() ? { ...column, header: field.label } : column);
  }

  if (!picked.length) return columns;

  const tail = columns.filter((column) => ['voucher_image', 'action'].includes(column.key));
  return [...picked, ...tail];
};
