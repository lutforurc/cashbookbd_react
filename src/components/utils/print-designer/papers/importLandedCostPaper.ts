import type { DocumentData } from '../DocumentPrint';
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';

/**
 * Landed Cost Sheet (Import) as a designer paper, added 2026-12-09.
 *
 * ⚠️ TYPE-ONLY imports from printTemplate.ts, for the same reason as
 * quotationReportPapers.ts: printTemplate spreads these catalogues while it is
 * still loading. Keys carry an `lc_` prefix so they rename nobody else's field.
 *
 * The screen draws one column per cost type the file carries; a paper's
 * columns are fixed, so every landed cost type has its own key here
 * (`lc_share_<type>`, blank when the file has none), and `lc_costs` is all of
 * them added together for a paper that wants one column.
 */

export const LC_COST_TYPES = [
  ['freight', 'Freight'],
  ['insurance', 'Insurance'],
  ['customs_duty', 'Customs Duty'],
  ['regulatory_duty', 'Regulatory Duty'],
  ['supplementary_duty', 'Supplementary Duty'],
  ['clearing', 'Clearing'],
  ['transport', 'Transport'],
  ['lc_charge', 'LC Charge'],
  ['other_landed', 'Other (Landed)'],
] as const;

export const IMPORT_LANDED_COST_INFO_FIELDS: FieldDef[] = [
  { key: 'lc_file_no', name: 'Import File No.', group: 'voucher' },
  { key: 'lc_supplier', name: 'Supplier', group: 'voucher' },
  { key: 'lc_currency', name: 'Currency @ Rate', group: 'voucher' },
  { key: 'lc_pi_no', name: 'PI No.', group: 'voucher' },
  { key: 'lc_lc_no', name: 'LC No.', group: 'voucher' },
  { key: 'lc_status', name: 'File Status', group: 'voucher' },
  { key: 'lc_posted_at', name: 'Posted On', group: 'voucher' },
  { key: 'lc_basis', name: 'Cost Sharing Basis', group: 'voucher' },
  { key: 'lc_non_landed', name: 'Not in Cost (VAT, AIT …)', group: 'voucher' },
  { key: 'lc_landed_grand', name: 'Landed Total', group: 'total', numeric: true, format: 'money' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const IMPORT_LANDED_COST_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'lc_product', name: 'Product (code · name)', group: 'line' },
  { key: 'lc_hs_code', name: 'HS Code', group: 'line' },
  { key: 'lc_qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'lc_unit', name: 'Unit', group: 'line' },
  { key: 'lc_unit_price_fc', name: 'Unit Price (foreign)', group: 'line', numeric: true },
  { key: 'lc_amount_fc', name: 'Amount (foreign)', group: 'line', numeric: true, format: 'money' },
  { key: 'lc_fx_rate', name: 'Exchange Rate', group: 'line' },
  { key: 'lc_amount_bdt', name: 'Amount (BDT)', group: 'line', numeric: true, format: 'money' },
  ...LC_COST_TYPES.map<FieldDef>(([k, n]) => ({ key: `lc_share_${k}`, name: n, group: 'line', numeric: true, format: 'money' })),
  { key: 'lc_costs', name: 'All Landed Costs', group: 'line', numeric: true, format: 'money' },
  { key: 'lc_landed_total', name: 'Landed Total', group: 'line', numeric: true, format: 'money' },
  { key: 'lc_unit_cost', name: 'Landed Unit Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'lc_sales_price', name: 'Sales Price', group: 'line', numeric: true, format: 'money' },
  { key: 'lc_suggested_price', name: 'Suggested Sales Price', group: 'line', numeric: true, format: 'money' },
];

/** Landscape, as the screen's own print: the file's facts, then one row per item. */
export const importLandedCostPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'import_landed_cost',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Landed Cost Sheet', align: 'center', scale: 1.5, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 3,
      layout: 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [
        { field: 'lc_file_no', label: 'File No.' },
        { field: 'lc_supplier', label: 'Supplier' },
        { field: 'lc_currency', label: 'Currency' },
        { field: 'lc_pi_no', label: 'PI No.', hideIfEmpty: true },
        { field: 'lc_lc_no', label: 'LC No.', hideIfEmpty: true },
        { field: 'lc_status', label: 'Status' },
        { field: 'lc_posted_at', label: 'Posted On', hideIfEmpty: true },
        { field: 'lc_basis', label: 'Basis', hideIfEmpty: true },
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
        { field: 'sl', label: 'Sl', width: 4, align: 'center' },
        { field: 'lc_product', label: 'Product', width: 20, align: 'left' },
        { field: 'lc_hs_code', label: 'HS Code', width: 8, align: 'left' },
        { field: 'lc_qty', label: 'Qty', width: 6, align: 'right' },
        { field: 'lc_unit', label: 'Unit', width: 5, align: 'center' },
        { field: 'lc_amount_fc', label: 'Amount (FC)', width: 9, align: 'right' },
        { field: 'lc_amount_bdt', label: 'Amount (BDT)', width: 10, align: 'right' },
        { field: 'lc_costs', label: 'Landed Costs', width: 10, align: 'right' },
        { field: 'lc_landed_total', label: 'Landed Total', width: 10, align: 'right' },
        { field: 'lc_unit_cost', label: 'Unit Cost', width: 9, align: 'right' },
        { field: 'lc_sales_price', label: 'Sales Price', width: 9, align: 'right' },
      ],
    },
    {
      id: 'note',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'rows',
      boxed: false,
      labelWidth: 12,
      rowPadding: 1,
      rowGap: 0,
      items: [{ field: 'lc_non_landed', label: 'Not in cost', hideIfEmpty: true }],
    },
  ],
});

export const IMPORT_LANDED_COST_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Landed Cost Sheet',
    hint: 'One row per item: its price, all landed costs together, landed total and unit cost.',
    build: importLandedCostPaper,
  },
];

export const IMPORT_LANDED_COST_SAMPLE: DocumentData = {
  basic: {
    lc_file_no: 'IMP-26-12-0012',
    lc_supplier: 'Sample Supplier Ltd.',
    lc_currency: 'USD @ 125.9',
    lc_pi_no: 'PI-7781',
    lc_lc_no: 'LC-0099',
    lc_status: 'Posted',
    lc_posted_at: '09/12/2026',
    lc_basis: 'By value',
    lc_non_landed: 'Import VAT 45,000 · AIT 12,000',
    lc_landed_grand: 1689500,
    branch_name: 'Main Branch',
  },
  products: [
    { sl: 1, lc_product: 'P-101 · Steel Sheet', lc_hs_code: '7208.51', lc_qty: 500, lc_unit: 'Kg', lc_unit_price_fc: 12, lc_amount_fc: 6000, lc_fx_rate: '125.9', lc_amount_bdt: 755400, lc_share_freight: 30000, lc_share_customs_duty: 120000, lc_costs: 150000, lc_landed_total: 905400, lc_unit_cost: 1810.8, lc_sales_price: 2100 },
    { sl: 2, lc_product: 'P-102 · Steel Pipe', lc_hs_code: '7306.30', lc_qty: 300, lc_unit: 'Pcs', lc_unit_price_fc: 18, lc_amount_fc: 5400, lc_fx_rate: '125.9', lc_amount_bdt: 679860, lc_share_freight: 24240, lc_share_customs_duty: 80000, lc_costs: 104240, lc_landed_total: 784100, lc_unit_cost: 2613.67, lc_sales_price: 3000 },
  ],
};
