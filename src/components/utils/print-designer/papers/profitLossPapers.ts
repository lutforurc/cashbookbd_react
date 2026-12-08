/**
 * The Profit & Loss Account as a designer paper (`profit_loss`).
 *
 * ⚠️ ONE TABLE, THREE PARTS. The old sheet (ProfitLossPrint) prints the
 * Trading Account, the Cost of Goods Sold and the Net Profit or Loss Account
 * as three tables; here they are one, each part opened by a `__heading` row.
 * Every figure arrives written as the old sheet wrote it (toProfitLossDocumentData
 * beside that print) and the struck lines -- Net Purchase, Gross Profit, Total
 * -- are rows marked `__bold`. Nothing is summed by the renderer.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const PROFIT_LOSS_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'pl_notes', name: 'Notes to the Profit & Loss Account', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const PROFIT_LOSS_LINE_FIELDS: FieldDef[] = [
  { key: 'pl_particulars', name: 'Particulars', group: 'line' },
  { key: 'pl_inner', name: 'Breakdown amount', group: 'line' },
  { key: 'pl_debit', name: 'Debit', group: 'line' },
  { key: 'pl_credit', name: 'Credit', group: 'line' },
];

/** Today's ProfitLossPrint: title, report date, Particulars / breakdown / Debit / Credit, the notes. */
export const profitLossPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'profit_loss',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 11,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'PROFIT & LOSS ACCOUNT', align: 'center', scale: 1.3, underline: false },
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
        { field: 'pl_particulars', label: 'Particulars', width: 52, align: 'left' },
        { field: 'pl_inner', label: '', width: 16, align: 'right' },
        { field: 'pl_debit', label: 'Debit (Tk.)', width: 16, align: 'right' },
        { field: 'pl_credit', label: 'Credit (Tk.)', width: 16, align: 'right' },
      ],
    },
    { id: 'notes', type: 'notes', show: true, text: '{pl_notes}', align: 'left', boxed: false },
  ],
});

export const PROFIT_LOSS_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Profit & Loss Account',
    hint: 'Trading Account, Cost of Goods Sold and Net Profit or Loss Account in one table, with the notes.',
    build: profitLossPaper,
  },
];

const IN = '    ';

export const PROFIT_LOSS_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/01/2026 to 30/11/2026',
    pl_notes: 'Notes to the Profit & Loss Account\n1. Basis: the figures are the ledger balances of the period.',
  },
  products: [
    { __heading: 'TRADING ACCOUNT [1]' },
    { pl_particulars: 'Opening Stock', pl_debit: '50,000.00', pl_credit: '0.00' },
    { pl_particulars: 'Closing Stock', pl_debit: '0.00', pl_credit: '65,000.00' },
    { pl_particulars: `${IN}Purchase`, pl_inner: '3,00,000.00' },
    { pl_particulars: 'Net Purchase', pl_debit: '3,00,000.00', pl_credit: '0.00', __bold: true },
    { pl_particulars: `${IN}Sales`, pl_inner: '3,60,000.00' },
    { pl_particulars: 'Net Sales', pl_debit: '0.00', pl_credit: '3,60,000.00', __bold: true },
    { pl_particulars: 'Gross Profit', pl_debit: '75,000.00', pl_credit: '0.00', __bold: true },
    { pl_particulars: 'Total', pl_debit: '4,25,000.00', pl_credit: '4,25,000.00', __bold: true },
    { __heading: 'NET PROFIT OR LOSS ACCOUNT' },
    { pl_particulars: 'Gross Profit B/F', pl_debit: '0.00', pl_credit: '75,000.00', __bold: true },
    { pl_particulars: `${IN}(-) Salary`, pl_inner: '30,000.00' },
    { pl_particulars: 'Total Expense', pl_debit: '30,000.00', __bold: true },
    { pl_particulars: 'Net Profit', pl_debit: '45,000.00', pl_credit: '0.00', __bold: true },
    { pl_particulars: 'Total', pl_debit: '75,000.00', pl_credit: '75,000.00', __bold: true },
  ],
};
