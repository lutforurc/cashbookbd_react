/**
 * Product Profit Summary as a designer paper (`product_profit_summary`), after
 * ProductProfitSummaryPrint: one row per product, quantity, sales, cost and
 * profit, and the Grand Total -- the server's own summary, handed over in
 * `basic.__foot` so the foot reads exactly what the old sheet did.
 *
 * Category, Brand and Group ride on every row so the designer can group by them.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle -- see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const PRODUCT_PROFIT_SUMMARY_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'pps_filters', name: 'Filters (branch, category, brand, group)', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'total_pps_qty', name: 'Total Qty', group: 'total', numeric: true },
  { key: 'total_pps_sales', name: 'Total Sales Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'total_pps_cost', name: 'Total Cost Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'total_pps_profit', name: 'Total Profit Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const PRODUCT_PROFIT_SUMMARY_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'pps_product', name: 'Code - Product Name', group: 'line' },
  { key: 'pps_product_name', name: 'Product Name', group: 'line' },
  { key: 'pps_code', name: 'Product Code', group: 'line' },
  { key: 'pps_category', name: 'Category', group: 'line' },
  { key: 'pps_brand', name: 'Brand', group: 'line' },
  { key: 'pps_group', name: 'Product Group', group: 'line' },
  { key: 'pps_unit', name: 'Unit', group: 'line' },
  { key: 'pps_qty', name: 'Qty', group: 'line', numeric: true },
  { key: 'pps_sales', name: 'Sales Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'pps_cost', name: 'Cost Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'pps_profit', name: 'Profit Amount', group: 'line', numeric: true, format: 'money' },
];

export const productProfitSummaryPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'product_profit_summary',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Product Profit Summary', align: 'center', scale: 1.6, underline: false },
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
      items: [
        { field: 'report_period', label: 'Report Date' },
        { field: 'pps_filters', label: 'Filter', hideIfEmpty: true },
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
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: 'SL', width: 6, align: 'center' },
        { field: 'pps_product', label: 'Code - Product Name', width: 38, align: 'left' },
        { field: 'pps_unit', label: 'Unit', width: 8, align: 'left' },
        { field: 'pps_qty', label: 'Qty', width: 10, align: 'right' },
        { field: 'pps_sales', label: 'Sales Amount', width: 13, align: 'right' },
        { field: 'pps_cost', label: 'Cost Amount', width: 13, align: 'right' },
        { field: 'pps_profit', label: 'Profit Amount', width: 12, align: 'right' },
      ],
    },
  ],
});

export const PRODUCT_PROFIT_SUMMARY_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Product Profit Summary',
    hint: 'One row per product: quantity, sales, cost and profit, with a Grand Total.',
    build: productProfitSummaryPaper,
  },
];

const amount = (value: any, row: any) => (row?.is_adjustment && value === undefined ? undefined : Number(value || 0));

export const toProductProfitSummaryDocumentData = (
  rows: any[],
  summary: { totalQty: number; totalSales: number; totalCost: number; totalProfit: number },
  period: string,
  filters: string,
): DocumentData => ({
  basic: {
    report_period: period,
    pps_filters: filters,
    __foot: { pps_qty: summary.totalQty, pps_sales: summary.totalSales, pps_cost: summary.totalCost, pps_profit: summary.totalProfit },
  },
  products: (Array.isArray(rows) ? rows : []).map((row) => ({
    pps_product: `${row?.code ? `${row.code} - ` : ''}${row?.product_name || '-'}`,
    pps_product_name: row?.product_name || '-',
    pps_code: row?.code ?? '',
    pps_category: row?.category_name ?? '',
    pps_brand: row?.brand_name ?? '',
    pps_group: row?.group_name ?? '',
    pps_unit: row?.unit ?? '',
    pps_qty: amount(row?.sales_qty, row),
    pps_sales: amount(row?.sales_amount, row),
    pps_cost: amount(row?.cost_amount, row),
    pps_profit: amount(row?.profit, row),
  })),
});

export const PRODUCT_PROFIT_SUMMARY_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/12/2026 - 08/12/2026',
    pps_filters: 'Branch: Head Office',
    __foot: { pps_qty: 28, pps_sales: 17700, pps_cost: 14550, pps_profit: 3150 },
  },
  products: [
    { pps_product: 'CF-56 - Ceiling Fan 56"', pps_product_name: 'Ceiling Fan 56"', pps_code: 'CF-56', pps_category: 'Fans', pps_brand: 'Walton', pps_unit: 'Pcs', pps_qty: 3, pps_sales: 10200, pps_cost: 8550, pps_profit: 1650 },
    { pps_product: 'LB-18 - LED Bulb 18W', pps_product_name: 'LED Bulb 18W', pps_code: 'LB-18', pps_category: 'Lights', pps_brand: 'Super Star', pps_unit: 'Pcs', pps_qty: 25, pps_sales: 7500, pps_cost: 6000, pps_profit: 1500 },
  ],
};
