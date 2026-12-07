/**
 * The Pending Deliveries Report as a designer paper (`pending_deliveries`): its
 * two catalogues, its default layout, the preview's sample and the adapter.
 *
 * ⚠️ FLATTENED: one table row per product line. The bespoke print merges an
 * order's number, date and party down its block and closes the block with a
 * Total row; the designer's table has no per-group subtotal row, so here the
 * order's serial, number, date and party are written on its FIRST line only
 * (blank on the lines under it) and the table closes with one Grand Total.
 * Inside an order the products are numbered 1, 2, 3 -- except a one-product
 * order, whose single line carries no "1".
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts, for the reason given at the top
 * of deliveryReportPapers.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const PENDING_DELIVERIES_INFO_FIELDS: FieldDef[] = [
  { key: 'pd_report_period', name: 'Report Date', group: 'voucher' },
  { key: 'pd_report_filter', name: 'Report Filter', group: 'voucher' },
  { key: 'pd_order_count', name: 'Number of Orders', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one product line of an order. */
export const PENDING_DELIVERIES_LINE_FIELDS: FieldDef[] = [
  { key: 'pd_order_sl', name: 'Order Sl. No.', group: 'line' },
  { key: 'pd_order_no', name: 'Order No.', group: 'line' },
  { key: 'pd_order_date', name: 'Order Date', group: 'line' },
  { key: 'pd_order_for', name: 'Order For', group: 'line' },
  { key: 'pd_product', name: 'Product', group: 'line' },
  { key: 'pd_order_qty', name: 'Order Qty', group: 'line', numeric: true },
  { key: 'pd_delivered_qty', name: 'Delivered Qty', group: 'line', numeric: true },
  { key: 'pd_remaining_qty', name: 'Remaining Qty', group: 'line', numeric: true },
  { key: 'pd_rate', name: 'Rate', group: 'line', numeric: true },
  { key: 'pd_remaining_amount', name: 'Remaining Amount', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's OrdersUndeliveryPrint, flattened: pad, title, report date, nine ruled columns, Grand Total. */
export const pendingDeliveriesPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'pending_deliveries',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    {
      id: 'title',
      type: 'title',
      show: true,
      text: 'Pending Deliveries Report',
      align: 'center',
      scale: 1.5,
      underline: false,
    },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [
        { field: 'pd_report_period', label: 'Report Date' },
        { field: 'pd_report_filter', label: 'Filter' },
      ],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'In Total',
      columns: [
        { field: 'pd_order_sl', label: 'SL', width: 5, align: 'center' },
        { field: 'pd_order_no', label: 'Order No. & Date', width: 12, align: 'center', subField: 'pd_order_date' },
        { field: 'pd_order_for', label: 'Order For', width: 14, align: 'left' },
        { field: 'pd_product', label: 'Product', width: 23, align: 'left' },
        { field: 'pd_order_qty', label: 'Order Qty', width: 9, align: 'right' },
        { field: 'pd_delivered_qty', label: 'Delivered Qty', width: 10, align: 'right' },
        { field: 'pd_remaining_qty', label: 'Remaining Qty', width: 9, align: 'right' },
        { field: 'pd_rate', label: 'Rate', width: 8, align: 'right' },
        { field: 'pd_remaining_amount', label: 'Remaining Amount', width: 10, align: 'right' },
      ],
    },
  ],
});

export const PENDING_DELIVERIES_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Pending Deliveries Report',
    hint: 'One row per product line; the order is written on its first line, In Total at the foot.',
    build: pendingDeliveriesPaper,
  },
];

export const PENDING_DELIVERIES_SAMPLE: DocumentData = {
  basic: {
    pd_report_period: '01/12/2026 to 07/12/2026',
    pd_report_filter: 'Pending Only',
    pd_order_count: 2,
    branch_name: 'Head Office',
  },
  products: [
    { pd_order_sl: 1, pd_order_no: 'DO-261200001', pd_order_date: '01/12/2026', pd_order_for: 'Sample Traders Ltd.', pd_product: '1. Cement 50kg', pd_order_qty: 500, pd_delivered_qty: 200, pd_remaining_qty: 300, pd_rate: 520, pd_remaining_amount: 156000 },
    { pd_order_sl: '', pd_order_no: '', pd_order_date: '', pd_order_for: '', pd_product: '2. Rod 10mm', pd_order_qty: 2, pd_delivered_qty: 0, pd_remaining_qty: 2, pd_rate: 92000, pd_remaining_amount: 184000 },
    { pd_order_sl: 2, pd_order_no: 'DO-261200002', pd_order_date: '04/12/2026', pd_order_for: 'Rahim Building Supplies', pd_product: 'Sand (CFT)', pd_order_qty: 1000, pd_delivered_qty: 400, pd_remaining_qty: 600, pd_rate: 45, pd_remaining_amount: 27000 },
  ],
};

/** The parts of the screen's order block the paper reads -- see UndeliveredGroup. */
type PendingGroup = {
  order_number?: string;
  order_date?: string;
  order_for?: string;
  lines?: {
    product_name?: string;
    order_qty?: number;
    delivered_qty?: number;
    remaining_qty?: number;
    order_rate?: number;
    remaining_amount?: number;
  }[];
};

/**
 * The screen's order blocks as a `pending_deliveries` paper's data, one row
 * per product line. The header lines arrive already worded and dated; the
 * Grand Total is left to the renderer, which sums the four figure columns.
 */
export const toPendingDeliveriesDocumentData = (
  groups: PendingGroup[],
  reportPeriod: string,
  reportFilter: string,
  formatDate: (value: unknown) => string,
): DocumentData => {
  const list = Array.isArray(groups) ? groups : [];
  const products: Record<string, any>[] = [];

  list.forEach((group, groupIndex) => {
    const lines = Array.isArray(group?.lines) ? group.lines : [];
    lines.forEach((line, lineIndex) => {
      const first = lineIndex === 0;
      const name = line?.product_name || '-';
      products.push({
        pd_order_sl: first ? groupIndex + 1 : '',
        pd_order_no: first ? group?.order_number || '-' : '',
        pd_order_date: first ? formatDate(group?.order_date) || group?.order_date || '' : '',
        pd_order_for: first ? group?.order_for || '-' : '',
        // A one-product order carries no "1".
        pd_product: lines.length > 1 ? `${lineIndex + 1}. ${name}` : name,
        pd_order_qty: Number(line?.order_qty || 0),
        pd_delivered_qty: Number(line?.delivered_qty || 0),
        pd_remaining_qty: Number(line?.remaining_qty || 0),
        pd_rate: Number(line?.order_rate || 0),
        pd_remaining_amount: Number(line?.remaining_amount || 0),
      });
    });
  });

  return {
    basic: {
      pd_report_period: reportPeriod,
      pd_report_filter: reportFilter,
      pd_order_count: list.length,
    },
    products,
  };
};
