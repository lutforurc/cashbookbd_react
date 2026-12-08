/**
 * Bank Information as a designer paper (`bank_information`): its catalogues,
 * default layout, the preview's sample and the adapter.
 *
 * ⚠️ The two balance headings under Opening and Closing are NOT fixed words:
 * on a bank account they are Balance / Overdraft, on a bank loan Advance /
 * Outstanding (see balanceLabels in BankInformationPrint). So the default
 * columns are labelled `{bi_debit_label}` / `{bi_credit_label}` and the screen
 * fills them, and one layout serves both report types.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

/** Summed for the table's Total row -- see the totals map in DocumentPrint. */
export const BANK_INFORMATION_FOOTED_KEYS = [
  'bi_opening_dr',
  'bi_opening_cr',
  'bi_received',
  'bi_payment',
  'bi_closing_dr',
  'bi_closing_cr',
];

export const BANK_INFORMATION_INFO_FIELDS: FieldDef[] = [
  { key: 'bi_report_type', name: 'Report Type', group: 'voucher' },
  { key: 'bi_period', name: 'Period', group: 'voucher' },
  { key: 'bi_debit_label', name: 'Balance heading (Balance / Advance)', group: 'voucher' },
  { key: 'bi_credit_label', name: 'Balance heading (Overdraft / Outstanding)', group: 'voucher' },
  { key: 'bi_bank_count', name: 'Number of Banks', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one bank account (or loan). */
export const BANK_INFORMATION_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'bi_bank_name', name: 'Bank Name', group: 'line' },
  { key: 'bi_opening_dr', name: 'Opening (Balance / Advance)', group: 'line', numeric: true },
  { key: 'bi_opening_cr', name: 'Opening (Overdraft / Outstanding)', group: 'line', numeric: true },
  { key: 'bi_received', name: 'Received', group: 'line', numeric: true },
  { key: 'bi_payment', name: 'Payment', group: 'line', numeric: true },
  { key: 'bi_closing_dr', name: 'Closing (Balance / Advance)', group: 'line', numeric: true },
  { key: 'bi_closing_cr', name: 'Closing (Overdraft / Outstanding)', group: 'line', numeric: true },
];

/** Today's BankInformationPrint: pad, title, report type and period, eight ruled columns, Total. */
export const bankInformationPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'bank_information',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Bank Information', align: 'center', scale: 1.5, underline: false },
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
        { field: 'bi_report_type', label: 'Report Type' },
        { field: 'bi_period', label: 'Period' },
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
        { field: 'sl', label: 'Sl. No.', width: 6, align: 'center' },
        { field: 'bi_bank_name', label: 'Bank Name', width: 28, align: 'left' },
        { field: 'bi_opening_dr', label: '{bi_debit_label}', width: 11, align: 'right', group: 'Opening' },
        { field: 'bi_opening_cr', label: '{bi_credit_label}', width: 11, align: 'right', group: 'Opening' },
        { field: 'bi_received', label: 'Received', width: 11, align: 'right', group: 'Movement' },
        { field: 'bi_payment', label: 'Payment', width: 11, align: 'right', group: 'Movement' },
        { field: 'bi_closing_dr', label: '{bi_debit_label}', width: 11, align: 'right', group: 'Closing' },
        { field: 'bi_closing_cr', label: '{bi_credit_label}', width: 11, align: 'right', group: 'Closing' },
      ],
    },
  ],
});

export const BANK_INFORMATION_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Bank Information',
    hint: 'One row per bank: opening, received, payment and closing, each balance on its side.',
    build: bankInformationPaper,
  },
];

export const BANK_INFORMATION_SAMPLE: DocumentData = {
  basic: {
    bi_report_type: 'Bank Balance',
    bi_period: '01/12/2026 to 08/12/2026',
    bi_debit_label: 'Balance',
    bi_credit_label: 'Overdraft',
    bi_bank_count: 2,
  },
  products: [
    { bi_bank_name: 'Sample Bank - Current A/C', bi_opening_dr: 250000, bi_opening_cr: 0, bi_received: 120000, bi_payment: 80000, bi_closing_dr: 290000, bi_closing_cr: 0 },
    { bi_bank_name: 'Sample Bank - CC A/C', bi_opening_dr: 0, bi_opening_cr: 50000, bi_received: 30000, bi_payment: 10000, bi_closing_dr: 0, bi_closing_cr: 30000 },
  ],
};

/**
 * The screen's rows as the paper's data. `split` is the screen's own
 * splitBankRow, so the paper puts every figure on the side the screen does.
 */
export const toBankInformationDocumentData = (
  rows: any[],
  split: (row: any) => {
    openingDebit: number;
    openingCredit: number;
    movementDebit: number;
    movementCredit: number;
    closingDebit: number;
    closingCredit: number;
  },
  info: { reportType: string; period: string; debitLabel: string; creditLabel: string },
): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  return {
    basic: {
      bi_report_type: info.reportType,
      bi_period: info.period,
      bi_debit_label: info.debitLabel,
      bi_credit_label: info.creditLabel,
      bi_bank_count: list.length,
    },
    products: list.map((row) => {
      const c = split(row);
      return {
        bi_bank_name: row?.bank_name || '-',
        bi_opening_dr: c.openingDebit,
        bi_opening_cr: c.openingCredit,
        bi_received: c.movementDebit,
        bi_payment: c.movementCredit,
        bi_closing_dr: c.closingDebit,
        bi_closing_cr: c.closingCredit,
      };
    }),
  };
};
