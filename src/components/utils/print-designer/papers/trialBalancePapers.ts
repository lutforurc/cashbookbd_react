/**
 * The two Trial Balances as designer papers: `trial_balance_level3` (Trial
 * Balance, the groups -- with their ledgers under them in Detailed mode) and
 * `trial_balance_level4` (Trial Balance Details, the ledgers).
 *
 * ⚠️ THE FIGURES ARRIVE WRITTEN. The adapters beside the two old prints
 * (TrialBalanceLevel3Print / TrialBalanceLevel4Print) hand every money cell
 * over as the text the old sheet printed, and the Grand Total as one more row
 * marked `__bold` -- a ledger row adds into its group, so a column sum would
 * count the book twice. Nothing here is summed by the renderer.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts, for the reason given at the top
 * of deliveryReportPapers.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const TRIAL_BALANCE_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'tb_notes', name: 'Notes to the Trial Balance', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is a group, a ledger, or the Grand Total. */
export const TRIAL_BALANCE_LINE_FIELDS: FieldDef[] = [
  { key: 'tb_sl', name: 'Sl. No.', group: 'line' },
  { key: 'tb_name', name: 'Description', group: 'line' },
  { key: 'tb_opening_dr', name: 'Opening Dr', group: 'line' },
  { key: 'tb_opening_cr', name: 'Opening Cr', group: 'line' },
  { key: 'tb_movement_dr', name: 'Movement Dr', group: 'line' },
  { key: 'tb_movement_cr', name: 'Movement Cr', group: 'line' },
  { key: 'tb_closing_dr', name: 'Closing Dr', group: 'line' },
  { key: 'tb_closing_cr', name: 'Closing Cr', group: 'line' },
];

const columns = (): TableColumn[] => [
  { field: 'tb_sl', label: 'Sl. No.', width: 6, align: 'center' },
  { field: 'tb_name', label: 'Description', width: 22, align: 'left' },
  ...(['opening', 'movement', 'closing'] as const).flatMap((step) => [
    { field: `tb_${step}_dr`, label: 'Dr', width: 12, align: 'right', group: step[0].toUpperCase() + step.slice(1) } as TableColumn,
    { field: `tb_${step}_cr`, label: 'Cr', width: 12, align: 'right', group: step[0].toUpperCase() + step.slice(1) } as TableColumn,
  ]),
];

const paper = (docType: PrintTemplate['docType'], title: string, periodLabel: string, withNotes: boolean): PrintTemplate => ({
  version: 1,
  docType,
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 20,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: title, align: 'center', scale: 2, underline: false },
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
      items: [{ field: 'report_period', label: periodLabel }],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Grand Total',
      columns: columns(),
    },
    ...(withNotes
      ? [{ id: 'notes', type: 'notes', show: true, text: '{tb_notes}', align: 'left', boxed: false } as PrintTemplate['bands'][number]]
      : []),
  ],
});

/** Today's TrialBalanceLevel3Print: title, period, the six ruled columns, Grand Total, the notes. */
export const trialBalanceLevel3Paper = (): PrintTemplate =>
  paper('trial_balance_level3', 'Trial Balance', 'Period', true);

/** Today's TrialBalanceLevel4Print: title, report date, the six ruled columns, Grand Total. */
export const trialBalanceLevel4Paper = (): PrintTemplate =>
  paper('trial_balance_level4', 'Trial Balance Details', 'Report Date', false);

export const TRIAL_BALANCE_LEVEL3_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Trial Balance',
    hint: 'Groups (ledgers indented under them in Detailed mode), Opening, Movement and Closing Dr/Cr, Grand Total and the notes.',
    build: trialBalanceLevel3Paper,
  },
];

export const TRIAL_BALANCE_LEVEL4_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Trial Balance Details',
    hint: 'One row per ledger: Opening, Movement and Closing Dr/Cr, and the Grand Total.',
    build: trialBalanceLevel4Paper,
  },
];

const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sampleRow = (sl: string, name: string, figures: number[], extra: Record<string, any> = {}) => ({
  tb_sl: sl,
  tb_name: name,
  tb_opening_dr: money(figures[0]),
  tb_opening_cr: money(figures[1]),
  tb_movement_dr: money(figures[2]),
  tb_movement_cr: money(figures[3]),
  tb_closing_dr: money(figures[4]),
  tb_closing_cr: money(figures[5]),
  ...extra,
});

export const TRIAL_BALANCE_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/01/2026 to 30/11/2026',
    tb_notes: 'Notes to the Trial Balance\n1. Basis: the figures are the ledger balances of the period.',
  },
  products: [
    sampleRow('1', 'Cash in Hand', [50000, 0, 420000, 380000, 90000, 0]),
    sampleRow('', '    Cash', [50000, 0, 420000, 380000, 90000, 0]),
    sampleRow('2', 'Account Receivable', [120000, 0, 300000, 250000, 170000, 0]),
    sampleRow('3', 'Capital Account', [0, 170000, 0, 90000, 0, 260000]),
    sampleRow('', 'Grand Total', [170000, 170000, 720000, 720000, 260000, 260000], { __bold: true }),
  ],
};
