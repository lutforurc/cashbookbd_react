import type { DocumentData } from '../DocumentPrint';
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';

/**
 * Six Import reports as designer papers, added 2026-12-09: Import Register,
 * Supplier Due, LC Status, Estimate vs Actual, Supplier Lead Time, Product
 * Import History.
 *
 * ⚠️ TYPE-ONLY imports from printTemplate.ts (see quotationReportPapers.ts).
 *
 * Every line key is `imp_` + the report's own column key, so one key means one
 * thing on all five papers (`imp_total_foreign` is the same figure wherever it
 * prints). Money columns arrive as numbers and are footed; days, rates and
 * percentages arrive already written the way the screen writes them.
 */

type Col = [key: string, name: string, money?: boolean];

const REGISTER: Col[] = [
  ['file_no', 'File No.'], ['pi_date', 'PI Date'], ['pi_no', 'PI No.'], ['supplier_name', 'Supplier'],
  ['status', 'Status'], ['currency', 'Currency'], ['total_foreign', 'Total (foreign)', true],
  ['total_bdt', 'Total (BDT)', true], ['landed_cost_bdt', 'Landed Costs', true], ['landed_bdt', 'Landed (BDT)', true],
  ['purchase_vr_no', 'Purchase Voucher'], ['posted_at', 'Posted On'], ['paid_foreign', 'Paid (foreign)', true],
  ['due_foreign', 'Due (foreign)', true],
];
const DUE: Col[] = [
  ['file_no', 'File No.'], ['supplier_name', 'Supplier'], ['currency', 'Currency'],
  ['total_foreign', 'Total (foreign)', true], ['paid_foreign', 'Paid (foreign)', true], ['due_foreign', 'Due (foreign)', true],
  ['file_rate', 'Exchange Rate'], ['due_bdt', 'Due (BDT)', true], ['payment_terms', 'Payment Terms'],
  ['due_date', 'Due Date'], ['days_left', 'Days Left'],
];
const LC: Col[] = [
  ['file_no', 'File No.'], ['lc_no', 'LC No.'], ['lc_bank_name', 'LC Bank'], ['lc_date', 'LC Date'],
  ['lc_expiry_date', 'LC Expiry'], ['last_shipment_date', 'Last Shipment'], ['days_to_expiry', 'Days to Expiry'],
  ['lc_margin_percent', 'LC Margin %'], ['margin_held_bdt', 'Margin Held', true], ['total_foreign', 'Total (foreign)', true],
  ['paid_foreign', 'Paid (foreign)', true], ['status', 'Status'],
];
const EVA: Col[] = [
  ['file_no', 'File No.'], ['cost_type', 'Cost Type'], ['estimate_bdt', 'Estimate (BDT)', true],
  ['actual_bdt', 'Actual (BDT)', true], ['variance_bdt', 'Variance', true], ['variance_pct', 'Variance %'],
];
const LEAD: Col[] = [
  ['supplier_name', 'Supplier'], ['files', 'Files'], ['avg_pi_to_shipment', 'PI → Shipment (avg days)'],
  ['avg_pi_to_arrival', 'PI → Arrival (avg days)'], ['avg_arrival_to_cleared', 'Arrival → Cleared (avg days)'],
  ['min_pi_to_arrival', 'PI → Arrival (fastest)'], ['max_pi_to_arrival', 'PI → Arrival (slowest)'],
];

const HISTORY: Col[] = [
  ['file_no', 'File No.'], ['date', 'Date'], ['supplier_name', 'Supplier'], ['qty', 'Quantity'], ['currency', 'Currency'],
  ['unit_price_foreign', 'Unit Price (foreign)'], ['fx_rate', 'Exchange Rate'], ['unit_price_bdt', 'Unit Price (BDT)', true],
  ['landed_unit_cost', 'Landed Unit Cost', true], ['status', 'Status'],
];

/** Which report column keys are money: the adapter sends those as numbers. */
export const IMPORT_REPORT_MONEY_KEYS = new Set(
  [REGISTER, DUE, LC, EVA, LEAD, HISTORY].flat().filter((c) => c[2]).map((c) => c[0]),
);

const lineFields = (cols: Col[]): FieldDef[] => [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  ...cols.map<FieldDef>(([k, n, money]) =>
    money ? { key: `imp_${k}`, name: n, group: 'line', numeric: true, format: 'money' } : { key: `imp_${k}`, name: n, group: 'line' },
  ),
];

const INFO: FieldDef[] = [
  { key: 'imp_filter', name: 'Report Period / Filter', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

const LISTS: Record<string, Col[]> = {
  import_register: REGISTER,
  import_supplier_due: DUE,
  import_lc_status: LC,
  import_estimate_vs_actual: EVA,
  import_supplier_lead_time: LEAD,
  import_product_history: HISTORY,
};

export type ImportReportDocType = keyof typeof LISTS;
export const isImportReportDocType = (d: string): d is ImportReportDocType => d in LISTS;

export const IMPORT_REPORT_INFO_FIELDS = INFO;
export const IMPORT_REPORT_LINE_FIELDS: FieldDef[] = lineFields([...REGISTER, ...DUE, ...LC, ...EVA, ...LEAD, ...HISTORY]);
export const importReportLineFields = (d: ImportReportDocType) => lineFields(LISTS[d]);

/* ---------------- Default papers ---------------- */

const TITLES: Record<ImportReportDocType, string> = {
  import_register: 'Import Register',
  import_supplier_due: 'Supplier Due',
  import_lc_status: 'LC Status',
  import_estimate_vs_actual: 'Estimate vs Actual',
  import_supplier_lead_time: 'Supplier Lead Time',
  import_product_history: 'Product Import History',
};

/** Columns the default paper shows (the screen's, minus what will not fit). */
const DEFAULT_COLS: Record<ImportReportDocType, string[]> = {
  import_register: ['file_no', 'pi_date', 'supplier_name', 'status', 'currency', 'total_foreign', 'total_bdt', 'landed_bdt', 'paid_foreign', 'due_foreign'],
  import_supplier_due: DUE.map((c) => c[0]),
  import_lc_status: LC.map((c) => c[0]),
  import_estimate_vs_actual: EVA.map((c) => c[0]),
  import_supplier_lead_time: LEAD.map((c) => c[0]),
  import_product_history: HISTORY.map((c) => c[0]),
};

export const importReportPaper = (d: ImportReportDocType): PrintTemplate => {
  const keys = DEFAULT_COLS[d];
  const names = Object.fromEntries(LISTS[d].map((c) => [c[0], c]));
  const width = Math.floor(95 / keys.length);
  const columns: TableColumn[] = [
    { field: 'sl', label: 'Sl', width: 100 - width * keys.length, align: 'center' },
    ...keys.map<TableColumn>((k) => ({ field: `imp_${k}`, label: names[k][1], width, align: names[k][2] ? 'right' : 'left' })),
  ];
  return {
    version: 1,
    docType: d,
    orientation: keys.length > 7 ? 'landscape' : 'portrait',
    pageSize: 'a4',
    fontSize: 9,
    rowsPerPage: 0,
    marginLeft: 18,
    marginRight: 16,
    showFooter: true,
    bands: [
      { id: 'header', type: 'header', show: true },
      { id: 'title', type: 'title', show: true, text: TITLES[d], align: 'center', scale: 1.5, underline: false },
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
        items: [{ field: 'imp_filter', label: 'Report', hideIfEmpty: true }],
      },
      {
        id: 'table',
        type: 'table',
        show: true,
        bordered: true,
        repeatHeader: true,
        fillerRows: 0,
        // Estimate vs Actual prints two lists on one table, and Product History's
        // money is unit prices: a foot would add up what must not be added.
        totalRow: d !== 'import_estimate_vs_actual' && d !== 'import_product_history',
        totalRowLabel: 'Total',
        columns,
      },
    ],
  } as PrintTemplate;
};

export const importReportPresets = (d: ImportReportDocType): PresetDef[] => [
  { id: 'standard', name: `Standard ${TITLES[d]}`, hint: `As the ${TITLES[d]} screen prints it.`, build: () => importReportPaper(d) },
];

/* ---------------- Sample for the designer's preview ---------------- */

export const importReportSample = (d: string): DocumentData | null => {
  if (!isImportReportDocType(d)) return null;
  const row = (i: number) =>
    Object.fromEntries([
      ['sl', i],
      ...LISTS[d].map(([k, , money]) => [`imp_${k}`, money ? 100000 * i : k === 'file_no' ? `IMP-26-12-000${i}` : k === 'supplier_name' ? 'Sample Supplier Ltd.' : 'Sample']),
    ]);
  return { basic: { imp_filter: 'From 01/12/2026 To 09/12/2026', branch_name: 'Main Branch' }, products: [row(1), row(2)] };
};
