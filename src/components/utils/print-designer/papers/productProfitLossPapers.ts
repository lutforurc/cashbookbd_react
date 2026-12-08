/**
 * Product Profit & Loss as a designer paper (`product_profit_loss`), after
 * ProductProfitLossPrint: one row per product sold on a voucher, its purchase
 * and sale side by side, and the Summary line under the table.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle -- see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const PRODUCT_PROFIT_LOSS_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'total_ppl_sold_qty', name: 'Total Sold Qty', group: 'total', numeric: true },
  { key: 'total_ppl_purchase_total', name: 'Purchase Total', group: 'total', numeric: true, format: 'money' },
  { key: 'total_ppl_sale_total', name: 'Sale Total', group: 'total', numeric: true, format: 'money' },
  { key: 'ppl_result_label', name: 'Profit or Loss (words)', group: 'total' },
  { key: 'ppl_result', name: 'Profit or Loss (amount)', group: 'total', numeric: true, format: 'money' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const PRODUCT_PROFIT_LOSS_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'ppl_product', name: 'Product Name', group: 'line' },
  { key: 'ppl_product_code', name: 'Product Code', group: 'line' },
  { key: 'ppl_purchase_invoice', name: 'Purchase Invoice', group: 'line' },
  { key: 'ppl_vr_no', name: 'Sales Voucher No', group: 'line' },
  { key: 'ppl_vr_date', name: 'Voucher Date', group: 'line' },
  { key: 'ppl_sold_qty', name: 'Sold Qty', group: 'line', numeric: true },
  { key: 'ppl_unit_purchase', name: 'Unit Purchase Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'ppl_purchase_total', name: 'Purchase Total', group: 'line', numeric: true, format: 'money' },
  { key: 'ppl_unit_sale', name: 'Unit Sale Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'ppl_sale_total', name: 'Sale Total', group: 'line', numeric: true, format: 'money' },
  { key: 'ppl_profit', name: 'Profit (Effect)', group: 'line', numeric: true, format: 'money' },
];

export const productProfitLossPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'product_profit_loss',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Product Wise Profit Loss', align: 'center', scale: 1.6, underline: false },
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
      totalRow: false,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'SL', width: 5, align: 'center' },
        { field: 'ppl_product', label: 'Product Name', width: 15, align: 'left' },
        { field: 'ppl_purchase_invoice', label: 'Invoice', width: 13, align: 'left' },
        { field: 'ppl_vr_no', label: 'Vr No', width: 11, align: 'left' },
        { field: 'ppl_vr_date', label: 'VR Date', width: 10, align: 'left' },
        { field: 'ppl_sold_qty', label: 'Sold Qty', width: 8, align: 'right' },
        { field: 'ppl_unit_purchase', label: 'U. Pur.', width: 8, align: 'right' },
        { field: 'ppl_purchase_total', label: 'P. Total', width: 8, align: 'right' },
        { field: 'ppl_unit_sale', label: 'U. Sale', width: 8, align: 'right' },
        { field: 'ppl_sale_total', label: 'S. Total', width: 8, align: 'right' },
        { field: 'ppl_profit', label: 'Effect', width: 8, align: 'right' },
      ],
    },
    {
      id: 'summary',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'inline',
      items: [
        { field: 'total_ppl_sold_qty', label: 'Sold Qty' },
        { field: 'total_ppl_purchase_total', label: 'Purchase Total' },
        { field: 'total_ppl_sale_total', label: 'Sale Total' },
        { field: 'ppl_result', label: '{ppl_result_label}' },
      ],
    },
  ],
});

export const PRODUCT_PROFIT_LOSS_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Product Profit Loss',
    hint: 'Each product sold: purchase and sale rate and total, the effect, and a summary line.',
    build: productProfitLossPaper,
  },
];

/**
 * The screen's rows as paper rows. `invoiceText` and `dateText` are the old
 * sheet's own (ProductProfitLossPrint), so the two papers write them alike.
 */
export const toProductProfitLossDocumentData = (
  rows: any[],
  period: string,
  invoiceText: (row: any) => string,
  dateText: (value: any) => string,
  labels: { profit: string; loss: string },
): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  const profit = list.reduce((sum, row) => sum + Number(row?.profit || 0), 0);
  return {
    basic: {
      report_period: period,
      ppl_result_label: profit > 0 ? `${labels.profit} +` : profit < 0 ? `${labels.loss} -` : labels.loss,
      ppl_result: Math.abs(profit),
    },
    products: list.map((row) => ({
      ppl_product: row?.product_name || '-',
      ppl_product_code: row?.product_code ?? '',
      ppl_purchase_invoice: invoiceText(row),
      ppl_vr_no: row?.vr_no || '-',
      ppl_vr_date: dateText(row?.vr_date),
      ppl_sold_qty: Number(row?.sold_qty) || 0,
      ppl_unit_purchase: Number(row?.unit_purchase_rate) || 0,
      ppl_purchase_total: Number(row?.purchase_total) || 0,
      ppl_unit_sale: Number(row?.unit_sale_rate) || 0,
      ppl_sale_total: Number(row?.sale_total) || 0,
      ppl_profit: Number(row?.profit) || 0,
    })),
  };
};

export const PRODUCT_PROFIT_LOSS_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 - 08/12/2026', ppl_result_label: 'Profit +', ppl_result: 3150 },
  products: [
    { ppl_product: 'Ceiling Fan 56"', ppl_product_code: 'CF-56', ppl_purchase_invoice: 'PI-1021', ppl_vr_no: 'SI-2045', ppl_vr_date: '02/12/2026', ppl_sold_qty: 3, ppl_unit_purchase: 2850, ppl_purchase_total: 8550, ppl_unit_sale: 3400, ppl_sale_total: 10200, ppl_profit: 1650 },
    { ppl_product: 'LED Bulb 18W', ppl_product_code: 'LB-18', ppl_purchase_invoice: 'PI-1018, PI-1024', ppl_vr_no: 'SI-2051', ppl_vr_date: '05/12/2026', ppl_sold_qty: 25, ppl_unit_purchase: 240, ppl_purchase_total: 6000, ppl_unit_sale: 300, ppl_sale_total: 7500, ppl_profit: 1500 },
  ],
};
