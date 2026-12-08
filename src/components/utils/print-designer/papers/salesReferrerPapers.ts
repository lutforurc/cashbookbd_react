/**
 * The Sales Referrer report as a designer paper (`sales_referrer`): its two
 * catalogues, its default layout, the preview's sample and the adapter.
 *
 * A row is one referrer and what the bills they recommended came to. The old
 * sheet also prints the bills under whichever referrer is open on screen; this
 * paper has one table, so the screen keeps its own sheet while bills are open.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const SALES_REFERRER_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'sr_referrer_count', name: 'Number of Referrers', group: 'total' },
  { key: 'total_sr_total', name: 'Total Bill Value', group: 'total', numeric: true },
  { key: 'total_sr_discount', name: 'Total Discount', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const SALES_REFERRER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'sr_name', name: 'Referrer', group: 'line' },
  { key: 'sr_mobile', name: 'Mobile', group: 'line' },
  { key: 'sr_bills', name: 'Bills', group: 'line', numeric: true, format: 'count' },
  { key: 'sr_total', name: 'Bill Value', group: 'line', numeric: true },
  { key: 'sr_discount', name: 'Discount', group: 'line', numeric: true },
];

/** Today's SalesReferrerPrint: pad, title, report date, six ruled columns, Total. */
export const salesReferrerPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'sales_referrer',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Referer', align: 'center', scale: 1.7, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'inline',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [{ field: 'report_period', label: 'Report Date' }],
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
        { field: 'sl', label: 'Sl. No.', width: 8, align: 'left' },
        { field: 'sr_name', label: 'Referrer', width: 30, align: 'left' },
        { field: 'sr_mobile', label: 'Mobile', width: 17, align: 'left' },
        { field: 'sr_bills', label: 'Bills', width: 10, align: 'right' },
        { field: 'sr_total', label: 'Bill Value', width: 19, align: 'right' },
        { field: 'sr_discount', label: 'Discount', width: 16, align: 'right' },
      ],
    },
  ],
});

export const SALES_REFERRER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Sales Referrer',
    hint: 'One row per referrer: mobile, bills, bill value and discount.',
    build: salesReferrerPaper,
  },
];

export const SALES_REFERRER_SAMPLE: DocumentData = {
  basic: { report_period: '01/07/2026 to 08/12/2026', sr_referrer_count: '2', branch_name: 'Head Office' },
  products: [
    { sr_name: 'Kamal Hossain', sr_mobile: '01711-000001', sr_bills: 4, sr_total: 86500, sr_discount: 1500 },
    { sr_name: 'Jamal Uddin', sr_mobile: '01811-000002', sr_bills: 2, sr_total: 32000, sr_discount: 0 },
  ],
};

/** The report's referrer rows as a `sales_referrer` paper's data. */
export const toSalesReferrerDocumentData = (rows: any[], reportPeriod: string): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  return {
    basic: { report_period: reportPeriod, sr_referrer_count: String(list.length) },
    products: list.map((row) => ({
      sr_name: row?.name || `#${row?.referrer_id ?? ''}`,
      sr_mobile: row?.mobile || '',
      sr_bills: Number(row?.bills) || 0,
      sr_total: Number(row?.total) || 0,
      sr_discount: Number(row?.discount) || 0,
    })),
  };
};
