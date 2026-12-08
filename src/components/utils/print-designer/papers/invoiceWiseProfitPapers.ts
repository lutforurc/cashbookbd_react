/**
 * Invoice-wise Profit as a designer paper (`invoice_wise_profit`), after
 * InvoiceWiseProfitPrint: one row per sales invoice -- amount, received,
 * discount and profit -- and the Total line under the table.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle -- see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const INVOICE_WISE_PROFIT_INFO_FIELDS: FieldDef[] = [
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'iwp_search', name: 'Invoice (search)', group: 'voucher' },
  { key: 'total_iwp_invoice_amount', name: 'Total Invoice Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'total_iwp_received', name: 'Total Received', group: 'total', numeric: true, format: 'money' },
  { key: 'total_iwp_discount', name: 'Total Discount', group: 'total', numeric: true, format: 'money' },
  { key: 'total_iwp_profit', name: 'Total Profit', group: 'total', numeric: true, format: 'money' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const INVOICE_WISE_PROFIT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'iwp_vr_no', name: 'Invoice No', group: 'line' },
  { key: 'iwp_date', name: 'Invoice Date', group: 'line' },
  { key: 'iwp_customer', name: 'Customer', group: 'line' },
  { key: 'iwp_invoice_amount', name: 'Invoice Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'iwp_received', name: 'Received Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'iwp_discount', name: 'Discount', group: 'line', numeric: true, format: 'money' },
  { key: 'iwp_profit', name: 'Profit', group: 'line', numeric: true, format: 'money' },
];

export const invoiceWiseProfitPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'invoice_wise_profit',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Invoice Wise Profit', align: 'center', scale: 1.6, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [
        { field: 'branch_name', label: 'Branch' },
        { field: 'report_period', label: 'Period' },
        { field: 'iwp_search', label: 'Invoice', hideIfEmpty: true },
      ],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: '#', width: 4, align: 'center' },
        { field: 'iwp_vr_no', label: 'Inv. No.', width: 15, align: 'left' },
        { field: 'iwp_date', label: 'Date', width: 10, align: 'left' },
        { field: 'iwp_customer', label: 'Customer', width: 21, align: 'left' },
        { field: 'iwp_invoice_amount', label: 'Inv. Amount', width: 14, align: 'right' },
        { field: 'iwp_received', label: 'Received Amt', width: 13, align: 'right' },
        { field: 'iwp_discount', label: 'Discount', width: 11, align: 'right' },
        { field: 'iwp_profit', label: 'Profit', width: 12, align: 'right' },
      ],
    },
    {
      id: 'summary',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'inline',
      items: [
        { field: 'total_iwp_invoice_amount', label: 'Inv. Amount' },
        { field: 'total_iwp_received', label: 'Received' },
        { field: 'total_iwp_discount', label: 'Discount' },
        { field: 'total_iwp_profit', label: 'Profit' },
      ],
    },
  ],
});

export const INVOICE_WISE_PROFIT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Invoice Wise Profit',
    hint: 'One row per sales invoice: amount, received, discount and profit, with the totals.',
    build: invoiceWiseProfitPaper,
  },
];

export const toInvoiceWiseProfitDocumentData = (
  rows: any[],
  filters: { branchName?: string; period: string; search?: string },
  dateText: (value: any) => string,
): DocumentData => ({
  basic: { branch_name: filters.branchName || '-', report_period: filters.period, iwp_search: filters.search ?? '' },
  products: (Array.isArray(rows) ? rows : []).map((row) => ({
    iwp_vr_no: row?.vr_no || '-',
    iwp_date: dateText(row?.vr_date),
    iwp_customer: row?.customer_name || '-',
    iwp_invoice_amount: Number(row?.invoice_amount) || 0,
    iwp_received: Number(row?.received_amount) || 0,
    iwp_discount: Number(row?.discount) || 0,
    iwp_profit: Number(row?.profit) || 0,
  })),
});

export const INVOICE_WISE_PROFIT_SAMPLE: DocumentData = {
  basic: { branch_name: 'Head Office', report_period: '01/12/2026 - 08/12/2026', iwp_search: '' },
  products: [
    { iwp_vr_no: 'SI-2045', iwp_date: '02/12/2026', iwp_customer: 'Rahim Traders', iwp_invoice_amount: 10200, iwp_received: 10000, iwp_discount: 200, iwp_profit: 1450 },
    { iwp_vr_no: 'SI-2051', iwp_date: '05/12/2026', iwp_customer: 'Karim Enterprise', iwp_invoice_amount: 7500, iwp_received: 5000, iwp_discount: 0, iwp_profit: 1500 },
  ],
};
