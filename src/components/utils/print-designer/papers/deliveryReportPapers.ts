/**
 * The Delivery Report as a designer paper (`delivery_report`): its two
 * catalogues, its default layout and the preview's sample.
 *
 * One paper only -- the report's Status and Invoices filters choose which rows
 * come, not what the sheet looks like, so the bespoke DeliveryReportPrint has
 * a single shape and so does this.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts, on purpose. printTemplate spreads
 * these catalogues into its flat name maps at load time, so a runtime import
 * back the other way is a cycle: whichever module a screen happens to load
 * first, one of the two would read the other's arrays before they exist. The
 * five layout numbers below are therefore written out -- they are the values of
 * MARGIN_LEFT / MARGIN_RIGHT / DEFAULT_LABEL_WIDTH / DEFAULT_ROW_PADDING /
 * DEFAULT_ROW_GAP there.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const DELIVERY_REPORT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'status_filter', name: 'Status Filter', group: 'voucher' },
  { key: 'invoice_filter', name: 'Invoice Filter', group: 'voucher' },
  { key: 'invoice_count', name: 'Number of Invoices', group: 'total', numeric: true },
  { key: 'complete_count', name: 'Complete Invoices', group: 'total', numeric: true },
  { key: 'partial_count', name: 'Partial Invoices', group: 'total', numeric: true },
  { key: 'none_count', name: 'Not Delivered Invoices', group: 'total', numeric: true },
  { key: 'closed_count', name: 'Closed Invoices', group: 'total', numeric: true },
  { key: 'total_ordered', name: 'Total Ordered', group: 'total', numeric: true },
  { key: 'total_delivered', name: 'Total Delivered', group: 'total', numeric: true },
  { key: 'total_cancelled', name: 'Total Cancelled', group: 'total', numeric: true },
  { key: 'total_pending', name: 'Total Pending', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one invoice: what it ordered, what went out, what is left. */
export const DELIVERY_REPORT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'vr_no', name: 'Invoice No.', group: 'line' },
  { key: 'vr_date', name: 'Date', group: 'line' },
  { key: 'customer_name', name: 'Customer', group: 'line' },
  { key: 'ordered', name: 'Ordered', group: 'line', numeric: true },
  { key: 'delivered', name: 'Delivered', group: 'line', numeric: true },
  { key: 'cancelled', name: 'Cancelled', group: 'line', numeric: true },
  { key: 'pending', name: 'Pending', group: 'line', numeric: true },
  { key: 'delivery_status', name: 'Status', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's DeliveryReportPrint: pad, title, report date, nine ruled columns, total. */
export const deliveryReportPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'delivery_report',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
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
      text: 'Delivery Report',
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
        { field: 'sl', label: 'Sl.', width: 5, align: 'center' },
        { field: 'vr_no', label: 'Invoice No.', width: 14, align: 'center' },
        { field: 'vr_date', label: 'Date', width: 10, align: 'center' },
        { field: 'customer_name', label: 'Customer', width: 21, align: 'left' },
        { field: 'ordered', label: 'Ordered', width: 9, align: 'right' },
        { field: 'delivered', label: 'Delivered', width: 9, align: 'right' },
        { field: 'cancelled', label: 'Cancelled', width: 9, align: 'right' },
        { field: 'pending', label: 'Pending', width: 9, align: 'right' },
        { field: 'delivery_status', label: 'Status', width: 14, align: 'center' },
      ],
    },
  ],
});

export const DELIVERY_REPORT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Delivery Report',
    hint: 'One row per invoice: ordered, delivered, cancelled, pending and its status.',
    build: deliveryReportPaper,
  },
];

export const DELIVERY_REPORT_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/12/2026 to 06/12/2026',
    status_filter: 'All',
    invoice_filter: 'Delivery invoices',
    invoice_count: 3,
    complete_count: 1,
    partial_count: 1,
    none_count: 1,
    closed_count: 0,
    branch_name: 'Head Office',
  },
  products: [
    { vr_no: '10-261200001', vr_date: '2026-12-01', customer_name: 'Sample Traders Ltd.', ordered: 120, delivered: 120, cancelled: 0, pending: 0, delivery_status: 'Complete' },
    { vr_no: '10-261200002', vr_date: '2026-12-03', customer_name: 'Rahim Building Supplies', ordered: 80, delivered: 50, cancelled: 0, pending: 30, delivery_status: 'Partial' },
    { vr_no: '10-261200003', vr_date: '2026-12-05', customer_name: 'Karim Enterprise', ordered: 45, delivered: 0, cancelled: 0, pending: 45, delivery_status: 'Not delivered' },
  ],
};
