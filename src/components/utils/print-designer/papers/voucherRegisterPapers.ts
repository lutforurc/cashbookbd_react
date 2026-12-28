/**
 * Voucher Register as a designer paper (`voucher_register`): its catalogues,
 * default layouts, the preview's sample and the adapter.
 *
 * A row is one month. The screen shows the two quantity columns only when a
 * month moved stock; a layout is fixed, so there are two presets -- without
 * them (the default, a cash register) and with them.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

/** Summed for the table's Total row -- see the totals map in DocumentPrint. */
export const VOUCHER_REGISTER_FOOTED_KEYS = [
  'vreg_total',
  'vreg_purchase_qty',
  'vreg_sales_qty',
  'vreg_received',
  'vreg_payment',
  'vreg_amount',
  'vreg_cancelled',
];

export const VOUCHER_REGISTER_INFO_FIELDS: FieldDef[] = [
  { key: 'vreg_voucher_type', name: 'Voucher Type', group: 'voucher' },
  { key: 'vreg_period', name: 'Report Date', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one month. Counts print without decimals; a zero prints blank, as on the screen. */
export const VOUCHER_REGISTER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'vreg_particulars', name: 'Particulars (month)', group: 'line' },
  { key: 'vreg_total', name: 'Total Vouchers', group: 'line', numeric: true, format: 'count' },
  { key: 'vreg_purchase_qty', name: 'Total Purchase Qty', group: 'line', numeric: true },
  { key: 'vreg_sales_qty', name: 'Total Sales Qty', group: 'line', numeric: true },
  { key: 'vreg_received', name: 'Total Received', group: 'line', numeric: true },
  { key: 'vreg_payment', name: 'Total Payment', group: 'line', numeric: true },
  { key: 'vreg_amount', name: 'Total Amount', group: 'line', numeric: true },
  { key: 'vreg_cancelled', name: 'Cancelled', group: 'line', numeric: true, format: 'count' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

const QTY_COLUMNS: TableColumn[] = [
  { field: 'vreg_purchase_qty', label: 'Total Purchase Qty', width: 11, align: 'right' },
  { field: 'vreg_sales_qty', label: 'Total Sales Qty', width: 11, align: 'right' },
];

const paper = (withQty: boolean): PrintTemplate => ({
  version: 1,
  docType: 'voucher_register',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Voucher Register', align: 'center', scale: 1.5, underline: false },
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
        { field: 'vreg_voucher_type', label: 'Voucher Type' },
        { field: 'vreg_period', label: 'Report Date' },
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
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl. No.', width: 6, align: 'left' },
        { field: 'vreg_particulars', label: 'Particulars', width: 18, align: 'left' },
        { field: 'vreg_total', label: 'Total Vouchers', width: 11, align: 'right' },
        ...(withQty ? QTY_COLUMNS : []),
        { field: 'vreg_received', label: 'Total Received', width: 11, align: 'right' },
        { field: 'vreg_payment', label: 'Total Payment', width: 11, align: 'right' },
        { field: 'vreg_amount', label: 'Total Amount', width: 12, align: 'right' },
        { field: 'vreg_cancelled', label: '(Cancelled)', width: 10, align: 'right' },
      ],
    },
  ],
});

/** Today's VoucherRegisterPrint for a register with no stock: pad, title, type and range, seven columns, Total. */
export const voucherRegisterPaper = (): PrintTemplate => paper(false);

export const VOUCHER_REGISTER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Voucher Register',
    hint: 'One row per month: vouchers written, cash received and paid, their value and the cancelled count.',
    build: voucherRegisterPaper,
  },
  {
    id: 'with_qty',
    name: 'Voucher Register with Quantities',
    hint: 'The same, with the purchase and sales quantity columns.',
    build: () => paper(true),
  },
];

export const VOUCHER_REGISTER_SAMPLE: DocumentData = {
  basic: { vreg_voucher_type: 'All Types', vreg_period: '01/07/2026 to 08/12/2026' },
  products: [
    { vreg_particulars: 'July 2026', vreg_total: 142, vreg_purchase_qty: 320, vreg_sales_qty: 290, vreg_received: 452000, vreg_payment: 318500, vreg_amount: 612000, vreg_cancelled: 2 },
    { vreg_particulars: 'August 2026', vreg_total: 156, vreg_purchase_qty: 280, vreg_sales_qty: 310, vreg_received: 498000, vreg_payment: 301200, vreg_amount: 655400, vreg_cancelled: '' },
    { vreg_particulars: 'September 2026', vreg_total: 131, vreg_purchase_qty: '', vreg_sales_qty: 240, vreg_received: 410750, vreg_payment: 289000, vreg_amount: 570300, vreg_cancelled: 1 },
  ],
};

/** The register's months as the paper's data. A zero is sent blank, as the screen shows it. */
export const toVoucherRegisterDocumentData = (report: any, voucherType: string, period: string): DocumentData => {
  const months: any[] = Array.isArray(report?.months) ? report.months : [];
  const figure = (value: any) => (Number(value) ? Number(value) : '');
  return {
    basic: { vreg_voucher_type: voucherType, vreg_period: period },
    products: months.map((row) => ({
      vreg_particulars: row?.label ?? '',
      vreg_total: figure(row?.total),
      vreg_purchase_qty: figure(row?.purchase_qty),
      vreg_sales_qty: figure(row?.sales_qty),
      vreg_received: figure(row?.received),
      vreg_payment: figure(row?.payment),
      vreg_amount: figure(row?.amount),
      vreg_cancelled: figure(row?.cancelled),
    })),
  };
};
