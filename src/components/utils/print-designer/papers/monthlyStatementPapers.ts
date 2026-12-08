/**
 * Monthly Statement as a designer paper (`monthly_statement`), after
 * MonthlyStatementPrint: the till's four figures across the top, Cash Receipts
 * beside Cash Payments with their totals, the credit transactions, the bank
 * totals and the profit summary.
 *
 * ⚠️ ONE TABLE, FOUR COLUMNS: receipts on the left, payments on the right, line
 * by line as the two sides of the old sheet; the credit transactions run on
 * under a heading in the same two pairs. Figures come in already written the
 * way the old sheet writes them -- a loss in brackets.
 *
 * ⚠️ The bank accounts print as their four totals; one line per bank is not on
 * this paper (the table has the receipts' shape, not the bank's).
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle -- see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const MONTHLY_STATEMENT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'ms_opening_cash', name: 'Opening Cash', group: 'total' },
  { key: 'ms_total_receipts', name: 'Total Receipts', group: 'total' },
  { key: 'ms_total_payments', name: 'Total Payments', group: 'total' },
  { key: 'ms_closing_cash', name: 'Closing Cash', group: 'total' },
  { key: 'ms_bank_opening', name: 'Bank Opening', group: 'total' },
  { key: 'ms_bank_deposit', name: 'Bank Deposit', group: 'total' },
  { key: 'ms_bank_withdraw', name: 'Bank Withdraw', group: 'total' },
  { key: 'ms_bank_closing', name: 'Bank Closing', group: 'total' },
  { key: 'ms_gross_profit', name: 'Gross Profit', group: 'total' },
  { key: 'ms_other_income', name: 'Add Other Income', group: 'total' },
  { key: 'ms_expenses', name: 'Less Expenses', group: 'total' },
  { key: 'ms_net_label', name: 'Net Profit or Net Loss (words)', group: 'total' },
  { key: 'ms_net_profit', name: 'Net Profit', group: 'total' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const MONTHLY_STATEMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'ms_receipt', name: 'Cash Receipt', group: 'line' },
  { key: 'ms_receipt_amount', name: 'Receipt Amount', group: 'line' },
  { key: 'ms_payment', name: 'Cash Payment', group: 'line' },
  { key: 'ms_payment_amount', name: 'Payment Amount', group: 'line' },
];

const block = (id: string, items: { field: string; label: string; hideIfEmpty?: boolean }[]) => ({
  id,
  type: 'totals' as const,
  show: true,
  align: 'right' as const,
  layout: 'rows' as const,
  items,
});

export const monthlyStatementPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'monthly_statement',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 12,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'MONTHLY STATEMENT', align: 'center', scale: 1.3, underline: false },
    { id: 'period', type: 'notes', show: true, text: '{report_period}', align: 'center', boxed: false },
    {
      ...block('cash', [
        { field: 'ms_opening_cash', label: 'Opening Cash' },
        { field: 'ms_total_receipts', label: '+ Receipts' },
        { field: 'ms_total_payments', label: '− Payments' },
        { field: 'ms_closing_cash', label: 'Closing Cash' },
      ]),
      align: 'center',
      layout: 'inline',
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: false,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Total',
      columns: [
        { field: 'ms_receipt', label: 'Cash Receipts', width: 32, align: 'left' },
        { field: 'ms_receipt_amount', label: '', width: 18, align: 'right' },
        { field: 'ms_payment', label: 'Cash Payments', width: 32, align: 'left' },
        { field: 'ms_payment_amount', label: '', width: 18, align: 'right' },
      ],
    },
    block('bank', [
      { field: 'ms_bank_opening', label: 'Bank Opening', hideIfEmpty: true },
      { field: 'ms_bank_deposit', label: 'Deposit', hideIfEmpty: true },
      { field: 'ms_bank_withdraw', label: 'Withdraw', hideIfEmpty: true },
      { field: 'ms_bank_closing', label: 'Bank Closing', hideIfEmpty: true },
    ]),
    block('profit', [
      { field: 'ms_gross_profit', label: 'Gross Profit' },
      { field: 'ms_other_income', label: 'Add Other Income', hideIfEmpty: true },
      { field: 'ms_expenses', label: 'Less Expenses' },
      { field: 'ms_net_profit', label: '{ms_net_label}' },
    ]),
  ],
});

export const MONTHLY_STATEMENT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Monthly Statement',
    hint: 'Cash receipts beside cash payments, the credit transactions, the bank totals and the profit summary.',
    build: monthlyStatementPaper,
  },
];

type StatementLine = { key: string; title: string; amount: number };

/**
 * The screen's statement as paper data. `fmt` writes a figure, `signed` a
 * figure that may be a loss (in brackets) -- the old sheet's own two.
 * `labels` are the screen's words for the headings the data carries.
 */
export const toMonthlyStatementDocumentData = (
  data: any,
  period: string,
  fmt: (n: number) => string,
  signed: (n: number) => string,
  labels: { totalReceipts: string; totalPayments: string; creditTransactions: string; netProfit: string; netLoss: string },
): DocumentData => {
  const cash = data?.cash ?? {};
  const credit: StatementLine[] = cash.credit ?? [];
  const debit: StatementLine[] = cash.debit ?? [];
  const memo: StatementLine[] = (data?.memo ?? []).filter((m: StatementLine) => Number(m.amount) !== 0);
  const bank = data?.bank ?? { rows: [], totals: {} };
  const profit = data?.profit ?? {};
  const net = Number(profit.net_profit) || 0;

  const pairs = (left: StatementLine[], right: StatementLine[]) =>
    Array.from({ length: Math.max(left.length, right.length) }, (_, i) => ({
      ms_receipt: left[i]?.title ?? '',
      ms_receipt_amount: left[i] ? fmt(left[i].amount) : '',
      ms_payment: right[i]?.title ?? '',
      ms_payment_amount: right[i] ? fmt(right[i].amount) : '',
    }));

  // The credit transactions are one list in two columns, as on the old sheet.
  const half = Math.ceil(memo.length / 2);
  const hasBank = Array.isArray(bank.rows) && bank.rows.length > 0;

  return {
    basic: {
      report_period: period,
      ms_opening_cash: signed(cash.opening),
      ms_total_receipts: fmt(cash.total_credit),
      ms_total_payments: fmt(cash.total_debit),
      ms_closing_cash: signed(cash.closing),
      ms_bank_opening: hasBank ? signed(bank.totals?.opening) : '',
      ms_bank_deposit: hasBank ? fmt(bank.totals?.deposit) : '',
      ms_bank_withdraw: hasBank ? fmt(bank.totals?.withdraw) : '',
      ms_bank_closing: hasBank ? signed(bank.totals?.closing) : '',
      ms_gross_profit: signed(profit.gross_profit),
      ms_other_income: Number(profit.other_income) ? fmt(profit.other_income) : '',
      ms_expenses: Number(profit.expenses) ? `(${fmt(profit.expenses)})` : fmt(0),
      ms_net_label: net < 0 ? labels.netLoss : labels.netProfit,
      ms_net_profit: signed(net),
    },
    products: [
      ...pairs(credit, debit),
      {
        ms_receipt: labels.totalReceipts,
        ms_receipt_amount: fmt(cash.total_credit),
        ms_payment: labels.totalPayments,
        ms_payment_amount: fmt(cash.total_debit),
        __bold: true,
      },
      ...(memo.length ? [{ __heading: labels.creditTransactions }, ...pairs(memo.slice(0, half), memo.slice(half))] : []),
    ],
  };
};

export const MONTHLY_STATEMENT_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/12/2026 to 08/12/2026',
    ms_opening_cash: '25,000.00',
    ms_total_receipts: '1,48,500.00',
    ms_total_payments: '1,12,300.00',
    ms_closing_cash: '61,200.00',
    ms_bank_opening: '3,40,000.00',
    ms_bank_deposit: '80,000.00',
    ms_bank_withdraw: '45,000.00',
    ms_bank_closing: '3,75,000.00',
    ms_gross_profit: '42,600.00',
    ms_other_income: '',
    ms_expenses: '(18,250.00)',
    ms_net_label: 'Net Profit',
    ms_net_profit: '24,350.00',
  },
  products: [
    { ms_receipt: 'Cash Sales', ms_receipt_amount: '96,500.00', ms_payment: 'Purchase', ms_payment_amount: '64,000.00' },
    { ms_receipt: 'Received from Customers', ms_receipt_amount: '52,000.00', ms_payment: 'Expenses', ms_payment_amount: '18,300.00' },
    { ms_receipt: '', ms_receipt_amount: '', ms_payment: 'Bank Deposit', ms_payment_amount: '30,000.00' },
    { ms_receipt: 'Total Receipts', ms_receipt_amount: '1,48,500.00', ms_payment: 'Total Payments', ms_payment_amount: '1,12,300.00', __bold: true },
    { __heading: 'Credit Transactions' },
    { ms_receipt: 'Credit Sales', ms_receipt_amount: '35,000.00', ms_payment: 'Credit Purchase', ms_payment_amount: '22,000.00' },
  ],
};
