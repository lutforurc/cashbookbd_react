/**
 * The Balance Sheet as a designer paper (`balance_sheet`).
 *
 * Two presets, the two views the screen prints: the WORKSHEET (Serial,
 * Description, Opening / Movement / Closing in Dr and Cr, Grand Total -- the
 * old print's default) and the STATEMENT (Description, Opening, Closing).
 * The rows come from toBalanceSheetDocumentData beside BalanceSheetPrint, which
 * runs the print's own buildLines: sections and level-2 groups are `__heading`
 * rows, subtotals and totals `__bold` rows, every figure written as the old
 * sheet wrote it ("-" for nothing, brackets for a negative). Nothing is summed
 * by the renderer.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const BALANCE_SHEET_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'as_on_date', name: 'As On', group: 'voucher' },
  { key: 'bs_opening_date', name: 'Opening Date', group: 'voucher' },
  { key: 'bs_closing_date', name: 'Closing Date', group: 'voucher' },
  { key: 'bs_notes', name: 'Notes to the Balance Sheet', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const BALANCE_SHEET_LINE_FIELDS: FieldDef[] = [
  { key: 'bs_sl', name: 'Serial', group: 'line' },
  { key: 'bs_name', name: 'Description', group: 'line' },
  { key: 'bs_opening_dr', name: 'Opening Dr', group: 'line' },
  { key: 'bs_opening_cr', name: 'Opening Cr', group: 'line' },
  { key: 'bs_movement_dr', name: 'Movement Dr', group: 'line' },
  { key: 'bs_movement_cr', name: 'Movement Cr', group: 'line' },
  { key: 'bs_closing_dr', name: 'Closing Dr', group: 'line' },
  { key: 'bs_closing_cr', name: 'Closing Cr', group: 'line' },
  { key: 'bs_opening', name: 'Opening', group: 'line' },
  { key: 'bs_closing', name: 'Closing', group: 'line' },
];

const sheet = (bordered: boolean, columns: TableColumn[]): PrintTemplate => ({
  version: 1,
  docType: 'balance_sheet',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Balance Sheet', align: 'center', scale: 2, underline: false },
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
        { field: 'report_period', label: 'Period' },
        { field: 'as_on_date', label: 'As at' },
      ],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Grand Total',
      columns,
    },
    { id: 'notes', type: 'notes', show: true, text: '{bs_notes}', align: 'left', boxed: false },
  ],
});

/** Today's BalanceSheetPrint, worksheet view (its default). */
export const balanceSheetPaper = (): PrintTemplate =>
  sheet(true, [
    { field: 'bs_sl', label: 'Serial', width: 6, align: 'center' },
    { field: 'bs_name', label: 'Description', width: 28, align: 'left' },
    ...(['opening', 'movement', 'closing'] as const).flatMap((step) => {
      const group = step[0].toUpperCase() + step.slice(1);
      return [
        { field: `bs_${step}_dr`, label: 'Dr', width: 11, align: 'right', group } as TableColumn,
        { field: `bs_${step}_cr`, label: 'Cr', width: 11, align: 'right', group } as TableColumn,
      ];
    }),
  ]);

/** Today's BalanceSheetPrint, statement view: no grid, Opening and Closing. */
export const balanceSheetStatementPaper = (): PrintTemplate =>
  sheet(false, [
    { field: 'bs_name', label: 'Description', width: 60, align: 'left' },
    { field: 'bs_opening', label: 'Opening {bs_opening_date}', width: 20, align: 'right' },
    { field: 'bs_closing', label: 'Closing {bs_closing_date}', width: 20, align: 'right' },
  ]);

export const BALANCE_SHEET_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Balance Sheet Worksheet',
    hint: 'Serial, description, Opening / Movement / Closing in Dr and Cr, section totals and the Grand Total.',
    build: balanceSheetPaper,
  },
  {
    id: 'statement',
    name: 'Balance Sheet Statement',
    hint: 'Sections, groups and totals with Opening and Closing, no grid.',
    build: balanceSheetStatementPaper,
  },
];

const row = (sl: string, name: string, o: string, m: string, c: string, side: 'dr' | 'cr', extra: Record<string, any> = {}) => ({
  bs_sl: sl,
  bs_name: name,
  bs_opening_dr: side === 'dr' ? o : '-',
  bs_opening_cr: side === 'cr' ? o : '-',
  bs_movement_dr: side === 'dr' ? m : '-',
  bs_movement_cr: side === 'cr' ? m : '-',
  bs_closing_dr: side === 'dr' ? c : '-',
  bs_closing_cr: side === 'cr' ? c : '-',
  bs_opening: o,
  bs_closing: c,
  ...extra,
});

export const BALANCE_SHEET_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/01/2026 to 30/11/2026',
    as_on_date: '30/11/2026',
    bs_opening_date: '01/01/2026',
    bs_closing_date: '30/11/2026',
    bs_notes: 'Notes to the Balance Sheet\n1. Basis: the figures are the ledger balances as at the date.',
  },
  products: [
    { __heading: 'Assets' },
    { __heading: 'Current Assets', __depth: 1 },
    row('1', 'Cash in Hand', '50,000.00', '40,000.00', '90,000.00', 'dr'),
    row('2', 'Account Receivable', '1,20,000.00', '50,000.00', '1,70,000.00', 'dr'),
    row('', 'Total Current Assets', '1,70,000.00', '90,000.00', '2,60,000.00', 'dr', { __bold: true }),
    row('', 'Total Assets', '1,70,000.00', '90,000.00', '2,60,000.00', 'dr', { __bold: true }),
    { __heading: 'Equity' },
    { __heading: 'Capital Account', __depth: 1 },
    row('3', 'Capital', '1,70,000.00', '90,000.00', '2,60,000.00', 'cr'),
    row('', 'Total Capital Account', '1,70,000.00', '90,000.00', '2,60,000.00', 'cr', { __bold: true }),
    row('', 'Total Equity', '1,70,000.00', '90,000.00', '2,60,000.00', 'cr', { __bold: true }),
    row('', 'Total Liabilities & Equity', '1,70,000.00', '90,000.00', '2,60,000.00', 'cr', { __bold: true }),
  ],
};
