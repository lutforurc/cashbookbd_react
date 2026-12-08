/**
 * Date-wise Total as a designer paper (`date_wise_total`): its catalogues,
 * default layout, the preview's sample and the adapter.
 *
 * The rows are the screen's own (opening row, one row per date, Range Total),
 * running figures already worked out by the screen. No Grand Total row: the
 * old sheet has none, and the cumulative columns must never be added up.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const DATE_WISE_TOTAL_INFO_FIELDS: FieldDef[] = [
  { key: 'dw_from', name: 'From Date', group: 'voucher' },
  { key: 'dw_to', name: 'To Date', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one date (or the Opening / Range Total row). Zero prints as a dash. */
export const DATE_WISE_TOTAL_LINE_FIELDS: FieldDef[] = [
  { key: 'dw_sl', name: 'Sl', group: 'line' },
  { key: 'dw_date', name: 'Vr. Date', group: 'line' },
  { key: 'dw_debit', name: 'Debit', group: 'line', numeric: true },
  { key: 'dw_credit', name: 'Credit', group: 'line', numeric: true },
  { key: 'dw_cum_debit', name: 'Cum. Debit', group: 'line', numeric: true },
  { key: 'dw_cum_credit', name: 'Cum. Credit', group: 'line', numeric: true },
  { key: 'dw_balance', name: 'Balance', group: 'line', numeric: true },
  // For grouping by month; not in the default layout.
  { key: 'dw_month', name: 'Month', group: 'line' },
];

/** Today's DateWisePrint: pad, title, From / To, seven ruled columns. */
export const dateWiseTotalPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'date_wise_total',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 12,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Datewise Total', align: 'center', scale: 1.5, underline: false },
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
        { field: 'dw_from', label: 'From' },
        { field: 'dw_to', label: 'To' },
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
        { field: 'dw_sl', label: 'Sl', width: 8, align: 'center' },
        { field: 'dw_date', label: 'Vr. Date', width: 17, align: 'center' },
        { field: 'dw_debit', label: 'Debit', width: 15, align: 'right' },
        { field: 'dw_credit', label: 'Credit', width: 15, align: 'right' },
        { field: 'dw_cum_debit', label: 'Cum. Debit', width: 15, align: 'right' },
        { field: 'dw_cum_credit', label: 'Cum. Credit', width: 15, align: 'right' },
        { field: 'dw_balance', label: 'Balance', width: 15, align: 'right' },
      ],
    },
  ],
});

export const DATE_WISE_TOTAL_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Date-wise Total',
    hint: 'One row per date: debit, credit, the running debit and credit, and the balance.',
    build: dateWiseTotalPaper,
  },
];

export const DATE_WISE_TOTAL_SAMPLE: DocumentData = {
  basic: { dw_from: '01/12/2026', dw_to: '03/12/2026' },
  products: [
    { dw_sl: '', dw_date: 'Opening', dw_debit: 50000, dw_credit: 20000, dw_cum_debit: 50000, dw_cum_credit: 20000, dw_balance: 30000 },
    { dw_sl: 1, dw_date: '01/12/2026', dw_debit: 12000, dw_credit: 0, dw_cum_debit: 62000, dw_cum_credit: 20000, dw_balance: 42000 },
    { dw_sl: 2, dw_date: '02/12/2026', dw_debit: 0, dw_credit: 8000, dw_cum_debit: 62000, dw_cum_credit: 28000, dw_balance: 34000 },
    { dw_sl: '', dw_date: 'Range Total', dw_debit: 12000, dw_credit: 8000, dw_cum_debit: 62000, dw_cum_credit: 28000, dw_balance: 34000 },
  ],
};

/**
 * The screen's computed rows as the paper's data. A negative debit or credit
 * printed as a dash on the old sheet (it showed only figures above zero), so
 * it is sent as 0 here, which the renderer prints the same way.
 */
export const toDateWiseTotalDocumentData = (
  rows: any[],
  from: string,
  to: string,
  formatDate: (value: any) => string,
  monthOf: (value: any) => string,
): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  const n = (value: any) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return {
    basic: { dw_from: from, dw_to: to },
    products: list.map((row) => ({
      // The opening and Range Total rows are bold, as on the screen.
      ...(row?.sl_number == null ? { __bold: true } : { dw_month: monthOf(row?.vr_date) }),
      dw_sl: row?.sl_number ?? '',
      dw_date: formatDate(row?.vr_date) || row?.vr_date || '',
      dw_debit: n(row?.debit) > 0 ? n(row.debit) : 0,
      dw_credit: n(row?.credit) > 0 ? n(row.credit) : 0,
      dw_cum_debit: n(row?.cumulative_debit),
      dw_cum_credit: n(row?.cumulative_credit),
      dw_balance: n(row?.balance),
    })),
  };
};
