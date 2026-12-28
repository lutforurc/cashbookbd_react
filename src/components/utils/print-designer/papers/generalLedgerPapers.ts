/**
 * General Ledger as a designer paper (`general_ledger`): its catalogues,
 * default layout, the preview's sample and the adapter.
 *
 * ⚠️ FLATTENED INTO ONE TABLE. The old sheet draws a table per account; here
 * each account is a heading row (name, type / group, code), its Opening Balance
 * row, its voucher lines, then its Total and Closing Balance rows -- all as
 * rows of one table. So the table has NO Grand Total row of its own (it would
 * add the openings and the account totals in with the lines); the grand
 * figures print in the totals band under it, from the report's own totals.
 * The balance is text ("1,250.00 Dr"), as the old sheet writes it. The Total
 * and Closing rows are marked `__bold`, so row grouping is off on this paper.
 * The API sends no local (Bangla) account names, so none are offered.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const GENERAL_LEDGER_INFO_FIELDS: FieldDef[] = [
  { key: 'gl_branch', name: 'Branch', group: 'voucher' },
  { key: 'gl_period', name: 'Period', group: 'voucher' },
  { key: 'gl_accounts_head', name: 'Accounts Head', group: 'voucher' },
  { key: 'gl_basis', name: 'Basis', group: 'voucher' },
  { key: 'gl_account_count', name: 'Number of Accounts', group: 'total', numeric: true },
  { key: 'gl_total_opening_dr', name: 'Grand Total: Opening Dr', group: 'total', numeric: true },
  { key: 'gl_total_opening_cr', name: 'Grand Total: Opening Cr', group: 'total', numeric: true },
  { key: 'gl_total_debit', name: 'Grand Total: Debit', group: 'total', numeric: true },
  { key: 'gl_total_credit', name: 'Grand Total: Credit', group: 'total', numeric: true },
  { key: 'gl_total_closing_dr', name: 'Grand Total: Closing Dr', group: 'total', numeric: true },
  { key: 'gl_total_closing_cr', name: 'Grand Total: Closing Cr', group: 'total', numeric: true },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one ledger line, or an account's Opening / Total / Closing line. */
export const GENERAL_LEDGER_LINE_FIELDS: FieldDef[] = [
  { key: 'gl_date', name: 'Date', group: 'line' },
  { key: 'gl_vr_no', name: 'Voucher', group: 'line' },
  { key: 'gl_narration', name: 'Narration', group: 'line' },
  { key: 'gl_debit', name: 'Debit', group: 'line', numeric: true },
  { key: 'gl_credit', name: 'Credit', group: 'line', numeric: true },
  { key: 'gl_balance', name: 'Balance (Dr / Cr)', group: 'line' },
  // Kept on every row for grouping; not in the default layout.
  { key: 'gl_account', name: 'Account', group: 'line' },
  { key: 'gl_account_code', name: 'Account Code', group: 'line' },
  { key: 'gl_type_name', name: 'Account Type', group: 'line' },
  { key: 'gl_group2_name', name: 'Account Sub-type', group: 'line' },
  { key: 'gl_group_name', name: 'Account Group', group: 'line' },
  { key: 'gl_month', name: 'Month', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's GeneralLedgerPrint, flattened: pad, title, four facts, one ruled table, the grand totals. */
export const generalLedgerPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'general_ledger',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'General Ledger', align: 'center', scale: 1.8, underline: false },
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
        { field: 'gl_branch', label: 'Branch' },
        { field: 'gl_period', label: 'Period' },
        { field: 'gl_accounts_head', label: 'Accounts Head' },
        { field: 'gl_basis', label: 'Basis' },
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
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'gl_date', label: 'Date', width: 12, align: 'left' },
        { field: 'gl_vr_no', label: 'Voucher', width: 15, align: 'left' },
        { field: 'gl_narration', label: 'Narration', width: 33, align: 'left' },
        { field: 'gl_debit', label: 'Debit', width: 12, align: 'right' },
        { field: 'gl_credit', label: 'Credit', width: 12, align: 'right' },
        { field: 'gl_balance', label: 'Balance', width: 16, align: 'right' },
      ],
    },
    {
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [
        { field: 'gl_total_opening_dr', label: 'Opening Dr' },
        { field: 'gl_total_opening_cr', label: 'Opening Cr' },
        { field: 'gl_total_debit', label: 'Debit' },
        { field: 'gl_total_credit', label: 'Credit' },
        { field: 'gl_total_closing_dr', label: 'Closing Dr' },
        { field: 'gl_total_closing_cr', label: 'Closing Cr' },
      ],
    },
  ],
});

export const GENERAL_LEDGER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard General Ledger',
    hint: 'Every account under its heading: opening, voucher lines, total and closing; the grand totals at the end.',
    build: generalLedgerPaper,
  },
];

export const GENERAL_LEDGER_SAMPLE: DocumentData = {
  basic: {
    gl_branch: 'Head Office',
    gl_period: '01/12/2026 - 08/12/2026',
    gl_accounts_head: 'All Accounts',
    gl_basis: 'Posted vouchers, excluding year-closing entries',
    gl_account_count: 1,
    gl_total_opening_dr: 50000,
    gl_total_opening_cr: 0,
    gl_total_debit: 25000,
    gl_total_credit: 18000,
    gl_total_closing_dr: 57000,
    gl_total_closing_cr: 0,
  },
  products: [
    { __heading: 'Cash in Hand  (Assets / Current Assets / Cash)  Code: 1001' },
    { __bold: true, gl_date: '-', gl_vr_no: '-', gl_narration: 'Opening Balance', gl_debit: 50000, gl_credit: '', gl_balance: '50,000.00 Dr' },
    { gl_date: '02/12/2026', gl_vr_no: '1-145', gl_narration: 'Cash sale to Sample Traders', gl_debit: 25000, gl_credit: '', gl_balance: '75,000.00 Dr' },
    { gl_date: '05/12/2026', gl_vr_no: '2-88', gl_narration: 'Office rent paid', gl_debit: '', gl_credit: 18000, gl_balance: '57,000.00 Dr' },
    { __bold: true, gl_date: '', gl_vr_no: '', gl_narration: 'Total', gl_debit: 25000, gl_credit: 18000, gl_balance: '57,000.00 Dr' },
    { __bold: true, gl_date: '', gl_vr_no: '', gl_narration: 'Closing Balance', gl_debit: '', gl_credit: '', gl_balance: '57,000.00 Dr' },
  ],
};

/**
 * The report's accounts (every page of them, as the print loads) as the
 * paper's data. `words` carries the screen's translated words and the two
 * formatters it already prints with, so the paper writes what the old sheet did.
 */
export const toGeneralLedgerDocumentData = (
  accounts: any[],
  totals: any,
  info: { branch: string; period: string; accountsHead: string; basis: string },
  words: {
    opening: string;
    total: string;
    closing: string;
    codeLine: (code: string) => string;
    balanceText: (value: number, type?: string) => string;
    dateText: (value?: string) => string;
  },
): DocumentData => {
  const list = Array.isArray(accounts) ? accounts : [];
  const abs = (value: any) => Math.abs(Number(value) || 0);
  const figure = (value: any) => (abs(value) ? abs(value) : '');
  const products: any[] = [];

  list.forEach((account) => {
    const facts = {
      gl_account: account?.name ?? '',
      gl_account_code: account?.code ?? '',
      gl_type_name: account?.type_name ?? '',
      gl_group2_name: account?.group2_name ?? '',
      gl_group_name: account?.group_name ?? '',
    };
    products.push({
      __heading: `${account?.name ?? ''}  (${account?.type_name ?? ''} / ${account?.group2_name ?? ''} / ${account?.group_name ?? ''})  ${words.codeLine(account?.code ?? '')}`,
    });
    products.push({
      ...facts,
      __bold: true,
      gl_date: '-',
      gl_vr_no: '-',
      gl_narration: words.opening,
      gl_debit: figure(account?.opening_debit),
      gl_credit: figure(account?.opening_credit),
      gl_balance: words.balanceText(account?.opening_balance),
    });
    (Array.isArray(account?.rows) ? account.rows : []).forEach((row: any) => {
      products.push({
        ...facts,
        gl_month: String(row?.vr_date ?? '').slice(0, 7),
        gl_date: words.dateText(row?.vr_date),
        gl_vr_no: row?.vr_no || '-',
        gl_narration: row?.narration || '-',
        gl_debit: figure(row?.debit),
        gl_credit: figure(row?.credit),
        gl_balance: words.balanceText(row?.balance, row?.balance_type),
      });
    });
    products.push({
      ...facts,
      __bold: true,
      gl_narration: words.total,
      gl_debit: abs(account?.debit) || '',
      gl_credit: abs(account?.credit) || '',
      gl_balance: words.balanceText(account?.closing_balance),
    });
    products.push({ ...facts, __bold: true, gl_narration: words.closing, gl_balance: words.balanceText(account?.closing_balance) });
  });

  return {
    basic: {
      gl_branch: info.branch,
      gl_period: info.period,
      gl_accounts_head: info.accountsHead,
      gl_basis: info.basis,
      gl_account_count: list.length,
      gl_total_opening_dr: abs(totals?.opening_debit),
      gl_total_opening_cr: abs(totals?.opening_credit),
      gl_total_debit: abs(totals?.debit),
      gl_total_credit: abs(totals?.credit),
      gl_total_closing_dr: abs(totals?.closing_debit),
      gl_total_closing_cr: abs(totals?.closing_credit),
    },
    products,
  };
};
