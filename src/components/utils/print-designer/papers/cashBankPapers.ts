import type { DocumentData } from '../DocumentPrint';
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';

/**
 * The five cash and bank reports as designer papers: Cash Book, Cash Book Two
 * Column, Bank Book, Daily Account Book and Cash/Bank Received & Payment.
 *
 * ⚠️ TYPE-ONLY imports from printTemplate.ts, for the reason given at the top
 * of quotationReportPapers.ts (a runtime import back would be a cycle). The
 * margins and row spacing are written out for the same reason.
 *
 * Keys carry a `cb_` prefix so they cannot rename anybody else's field in the
 * flat maps; `report_period`, `branch_name` and `printed_*` are shared on
 * purpose. Nothing here works a figure out: every number is the report's own,
 * and the footings the old sheets print (Balance B/D, Total, Balance C/D...)
 * arrive as ROWS, so no table here has a Grand Total row of its own -- one
 * would add the report's totals in a second time.
 */

/* ---------------- Catalogues ---------------- */

const COMMON_INFO: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const CASH_BOOK_INFO_FIELDS: FieldDef[] = [...COMMON_INFO];
export const BANK_BOOK_INFO_FIELDS: FieldDef[] = [...COMMON_INFO];
export const CASH_BOOK_TWO_COLUMN_INFO_FIELDS: FieldDef[] = [...COMMON_INFO];
export const CASH_BANK_RECEIVED_PAYMENT_INFO_FIELDS: FieldDef[] = [...COMMON_INFO];

export const DAILY_ACCOUNT_BOOK_INFO_FIELDS: FieldDef[] = [
  { key: 'cb_opening', name: 'Opening Balance', group: 'total', numeric: true },
  { key: 'cb_total_receipt', name: 'Total Receipt Amount', group: 'total', numeric: true },
  { key: 'cb_total_payment', name: 'Total Payment Amount', group: 'total', numeric: true },
  { key: 'cb_closing_receivable', name: 'Closing Receivable Amount', group: 'total', numeric: true },
  { key: 'cb_closing_payable', name: 'Closing Payable Amount', group: 'total', numeric: true },
  { key: 'cb_closing', name: 'Closing Balance', group: 'total', numeric: true },
  ...COMMON_INFO,
];

const VOUCHER_LINES: FieldDef[] = [
  { key: 'cb_sl', name: 'Sl. No.', group: 'line' },
  { key: 'cb_voucher', name: 'Voucher No. and Date', group: 'line' },
  { key: 'cb_vr_no', name: 'Voucher No.', group: 'line' },
  { key: 'cb_vr_date', name: 'Voucher Date', group: 'line' },
  { key: 'cb_description', name: 'Description', group: 'line' },
  { key: 'cb_party', name: 'Party', group: 'line' },
  { key: 'cb_account', name: 'Account Head', group: 'line' },
  { key: 'cb_branch', name: 'Paying Branch', group: 'line' },
  { key: 'cb_remarks', name: 'Remarks', group: 'line' },
  { key: 'cb_order_number', name: 'Order No.', group: 'line' },
  { key: 'cb_somity', name: 'Somity', group: 'line' },
];

export const CASH_BOOK_LINE_FIELDS: FieldDef[] = [
  ...VOUCHER_LINES,
  { key: 'cb_received', name: 'Received', group: 'line', numeric: true },
  { key: 'cb_payment', name: 'Payment', group: 'line', numeric: true },
  // Any facts, on as many lines as wanted -- "{cb_party}\n{cb_account}\n{cb_remarks}"
  // -- and the Cash Book screen draws it too (paperScreenColumns.tsx).
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const BANK_BOOK_LINE_FIELDS: FieldDef[] = [
  ...CASH_BOOK_LINE_FIELDS,
  { key: 'cb_bank', name: 'Transaction Bank', group: 'line' },
];

const FOUR_MONEY_LINES: FieldDef[] = [
  { key: 'cb_cash_received', name: 'Cash Received', group: 'line', numeric: true },
  { key: 'cb_bank_received', name: 'Bank Received', group: 'line', numeric: true },
  { key: 'cb_cash_payment', name: 'Cash Payment', group: 'line', numeric: true },
  { key: 'cb_bank_payment', name: 'Bank Payment', group: 'line', numeric: true },
];

export const CASH_BOOK_TWO_COLUMN_LINE_FIELDS: FieldDef[] = [
  { key: 'cb_vr_date', name: 'Voucher Date', group: 'line' },
  { key: 'cb_vr_no', name: 'Voucher No.', group: 'line' },
  { key: 'cb_description', name: 'Description', group: 'line' },
  { key: 'cb_bank', name: 'Transaction Bank', group: 'line' },
  ...FOUR_MONEY_LINES,
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const DAILY_ACCOUNT_BOOK_LINE_FIELDS: FieldDef[] = [
  { key: 'cb_sl', name: 'Sl. No.', group: 'line' },
  { key: 'cb_description', name: 'Description', group: 'line' },
  { key: 'cb_amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'cb_side', name: 'Receipt or Payment', group: 'line' },
  { key: 'cb_section', name: 'Section', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const CASH_BANK_RECEIVED_PAYMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'cb_sl', name: 'Sl. No.', group: 'line' },
  { key: 'cb_description', name: 'Account Name', group: 'line' },
  ...FOUR_MONEY_LINES,
  { key: 'cb_balance', name: 'Bank Balance', group: 'line', numeric: true },
  { key: 'cb_section', name: 'Section', group: 'line' },
];

/** Every cb_ key here, for the flat maps in printTemplate.ts (the shared ones are others'). */
export const CASH_BANK_INFO_FIELDS: FieldDef[] = DAILY_ACCOUNT_BOOK_INFO_FIELDS.filter((field) =>
  field.key.startsWith('cb_'),
);
export const CASH_BANK_LINE_FIELDS: FieldDef[] = [
  ...BANK_BOOK_LINE_FIELDS,
  ...FOUR_MONEY_LINES,
  ...DAILY_ACCOUNT_BOOK_LINE_FIELDS,
  ...CASH_BANK_RECEIVED_PAYMENT_LINE_FIELDS,
];

/* ---------------- Default papers ---------------- */

type InfoItems = { field: string; label: string; hideIfEmpty?: boolean }[];

const page = (
  docType: PrintTemplate['docType'],
  orientation: PrintTemplate['orientation'],
  title: string,
  info: InfoItems,
  infoColumns: 1 | 2 | 3,
  columns: TableColumn[],
  after: PrintTemplate['bands'] = [],
): PrintTemplate => ({
  version: 1,
  docType,
  orientation,
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: title, align: 'center', scale: 1.5, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: infoColumns,
      layout: 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: info,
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
      columns,
    },
    ...after,
  ],
});

const PERIOD: InfoItems = [{ field: 'report_period', label: 'Report Date' }];

/** CashBookPrint: #, Vr No (number over date), Description, Received, Payment. */
export const cashBookPaper = (): PrintTemplate =>
  page('cash_book', 'portrait', 'Cash Book', PERIOD, 1, [
    { field: 'cb_sl', label: '#', width: 5, align: 'center' },
    { field: 'cb_voucher', label: 'Vr No', width: 14, align: 'center' },
    { field: 'cb_description', label: 'Description', width: 51, align: 'left' },
    { field: 'cb_received', label: 'Received', width: 15, align: 'right' },
    { field: 'cb_payment', label: 'Payment', width: 15, align: 'right' },
  ]);

/** BankBookPrint: the Cash Book's columns with Transaction Bank before the money. */
export const bankBookPaper = (): PrintTemplate =>
  page('bank_book', 'portrait', 'Bank Book', PERIOD, 1, [
    { field: 'cb_sl', label: '#', width: 5, align: 'center' },
    { field: 'cb_voucher', label: 'Vr No', width: 13, align: 'center' },
    { field: 'cb_description', label: 'Description', width: 38, align: 'left' },
    { field: 'cb_bank', label: 'Transaction Bank', width: 16, align: 'left' },
    { field: 'cb_received', label: 'Received', width: 14, align: 'right' },
    { field: 'cb_payment', label: 'Payment', width: 14, align: 'right' },
  ]);

/**
 * CashBookTwoColumnPrint: its two-row heading is the columns' group heading
 * (Received over Cash | Bank, Payment over Cash | Bank). Balance B/D, Balance
 * C/D and Total are rows, as on the old sheet.
 */
export const cashBookTwoColumnPaper = (): PrintTemplate =>
  page('cash_book_two_column', 'portrait', 'Cash & Bank Book', PERIOD, 1, [
    { field: 'cb_vr_date', label: 'Date', width: 11, align: 'left' },
    { field: 'cb_vr_no', label: 'Voucher#', width: 11, align: 'left' },
    { field: 'cb_description', label: 'Description', width: 34, align: 'left' },
    { field: 'cb_cash_received', label: 'Cash', group: 'Received', width: 11, align: 'right' },
    { field: 'cb_bank_received', label: 'Bank', group: 'Received', width: 11, align: 'right' },
    { field: 'cb_cash_payment', label: 'Cash', group: 'Payment', width: 11, align: 'right' },
    { field: 'cb_bank_payment', label: 'Bank', group: 'Payment', width: 11, align: 'right' },
  ]);

/**
 * DailyAccountBookPrint, down one column instead of receipts beside payments
 * (the designer draws one table): RECEIPT and PAYMENT and each section as
 * heading rows, each section's Total as a row, then the bank and mobile
 * balances the same way, and the closing figures in a totals block under it.
 */
export const dailyAccountBookPaper = (): PrintTemplate =>
  page(
    'daily_account_book',
    'portrait',
    'Daily Account Book',
    [
      { field: 'report_period', label: 'Report Date' },
      { field: 'cb_opening', label: 'Opening Balance' },
    ],
    1,
    [
      { field: 'cb_sl', label: 'SL', width: 8, align: 'center' },
      { field: 'cb_description', label: 'Description', width: 72, align: 'left' },
      { field: 'cb_amount', label: 'Amount', width: 20, align: 'right' },
    ],
    [
      {
        id: 'totals',
        type: 'totals',
        show: true,
        align: 'right',
        layout: 'rows',
        items: [
          { field: 'cb_total_receipt', label: 'Total Receipt Amount' },
          { field: 'cb_total_payment', label: 'Total Payment Amount' },
          { field: 'cb_closing_receivable', label: 'Closing Receivable Amount' },
          { field: 'cb_closing_payable', label: 'Closing Payable Amount' },
          { field: 'cb_closing', label: 'Closing Balance' },
        ],
      },
    ],
  );

/**
 * CashBankReceivedPaymentPrint: landscape, Sl / Account Name / the four money
 * columns, Total and Balance as rows, then the bank-wise rows under a heading.
 */
export const cashBankReceivedPaymentPaper = (): PrintTemplate =>
  page(
    'cash_bank_received_payment',
    'landscape',
    'Cash & Bank (Received & Payment)',
    [
      { field: 'branch_name', label: 'Branch' },
      { field: 'report_period', label: 'Period' },
    ],
    2,
    [
      { field: 'cb_sl', label: 'Sl. No.', width: 7, align: 'center' },
      { field: 'cb_description', label: 'Account Name', width: 37, align: 'left' },
      { field: 'cb_cash_received', label: 'Received (Tk.)', group: 'Cash Details', width: 14, align: 'right' },
      { field: 'cb_cash_payment', label: 'Payment (Tk.)', group: 'Cash Details', width: 14, align: 'right' },
      { field: 'cb_bank_received', label: 'Received (Tk.)', group: 'Bank Details', width: 14, align: 'right' },
      { field: 'cb_bank_payment', label: 'Payment (Tk.)', group: 'Bank Details', width: 14, align: 'right' },
    ],
  );

const preset = (name: string, hint: string, build: () => PrintTemplate): PresetDef[] => [
  { id: 'standard', name, hint, build },
];

export const CASH_BOOK_PRESETS = preset('Standard Cash Book', 'Every cash voucher in the period: received and paid.', cashBookPaper);
export const BANK_BOOK_PRESETS = preset('Standard Bank Book', 'Every bank voucher in the period, with the bank it went through.', bankBookPaper);
export const CASH_BOOK_TWO_COLUMN_PRESETS = preset(
  'Standard Cash & Bank Book',
  'Cash and bank side by side, from Balance B/D to Balance C/D.',
  cashBookTwoColumnPaper,
);
export const DAILY_ACCOUNT_BOOK_PRESETS = preset(
  'Standard Daily Account Book',
  'Receipts, payments, bank and mobile balances, and the closing figures.',
  dailyAccountBookPaper,
);
export const CASH_BANK_RECEIVED_PAYMENT_PRESETS = preset(
  'Standard Cash & Bank Received & Payment',
  'Each account’s cash and bank received and paid, then bank by bank.',
  cashBankReceivedPaymentPaper,
);

/* ---------------- Adapters: the screens' rows -> designer data ---------------- */

const num = (value: unknown) => Number(String(value ?? 0).replace(/,/g, '')) || 0;
/** Blank for nought, as the two-column and day-book sheets print it. */
const orBlank = (value: unknown) => (num(value) ? num(value) : '');
const lines = (...parts: unknown[]): string[] =>
  parts.map((part) => String(part ?? '').trim()).filter(Boolean);

/**
 * Cash Book and Bank Book rows. `dateText` is the screen's formatAppDate and
 * `mobileText` its formatMobile, so the paper writes them as the old sheet does.
 * The description is the old sheet's, one line per part.
 */
export const toCashBookDocumentData = (opts: {
  rows: any[];
  period: string;
  dateText: (value: any) => string;
  mobileText: (value: any) => string;
  describe: (row: any) => { party: string; account: string };
}): DocumentData => ({
  basic: { report_period: opts.period },
  products: (Array.isArray(opts.rows) ? opts.rows : []).map((row, index) => {
    const { party, account } = opts.describe(row);
    const somity = row?.somity;
    const vrDate = opts.dateText(row?.vr_date) || row?.vr_date || '';
    return {
      id: `${row?.mtm_id ?? 'row'}-${index}`,
      cb_sl: row?.sl_number == 0 ? '' : row?.sl_number ?? '',
      cb_vr_no: row?.vr_no ?? '',
      cb_vr_date: vrDate,
      cb_voucher: lines(row?.vr_no, vrDate),
      cb_description: lines(
        party,
        `${account}${somity?.idfr_code ? ` (${somity.idfr_code})` : ''}`,
        row?.pay_branch_name,
        somity?.somity_name && somity?.somity_id ? `${somity.somity_name} (${somity.somity_id})` : '',
        somity?.mobile ? opts.mobileText(somity.mobile) : '',
        row?.remarks,
        row?.order_number,
      ),
      cb_party: party,
      cb_account: account,
      cb_branch: row?.pay_branch_name || '',
      cb_remarks: String(row?.remarks ?? '').trim(),
      cb_order_number: row?.order_number || '',
      cb_somity: somity?.somity_name && somity?.somity_id ? `${somity.somity_name} (${somity.somity_id})` : '',
      cb_bank: row?.from_bank || '',
      // The report's own Range Total / Total / Balance rows carry no voucher.
      __bold: !row?.mtm_id && !row?.vr_no ? true : undefined,
      cb_received: num(row?.credit),
      cb_payment: num(row?.debit),
    };
  }),
});

/** The two-column report: Balance B/D first, the rows, then Balance C/D and Total. */
export const toCashBookTwoColumnDocumentData = (opts: {
  report: any;
  period: string;
  dateText: (value: any) => string;
  labels: { balanceBd: string; balanceCd: string; total: string };
}): DocumentData => {
  const { report, dateText, labels } = opts;
  const four = (cr: any, br: any, cp: any, bp: any) => ({
    cb_cash_received: orBlank(cr),
    cb_bank_received: orBlank(br),
    cb_cash_payment: orBlank(cp),
    cb_bank_payment: orBlank(bp),
  });
  const rows: any[] = report?.rows ?? [];

  return {
    basic: { report_period: opts.period },
    products: [
      {
        id: 'opening',
        __bold: true,
        cb_vr_date: dateText(report?.from),
        cb_description: labels.balanceBd,
        ...four(report?.opening?.cash_debit, report?.opening?.bank_debit, report?.opening?.cash_credit, report?.opening?.bank_credit),
      },
      ...rows.map((row, index) => ({
        id: `${row?.row_key ?? row?.mtm_id ?? 'row'}-${index}`,
        cb_vr_date: dateText(row?.vr_date),
        cb_vr_no: row?.vr_no ?? '',
        cb_bank: row?.bank_name ?? '',
        cb_description: lines(
          `${row?.description ?? ''}${row?.bank_name && !row?.is_contra ? ` → (${row.bank_name})` : ''}${row?.is_contra ? ' (C)' : ''}`,
          row?.note && !row?.is_contra ? `(${row.note})` : '',
        ),
        ...four(row?.debit_cash, row?.debit_bank, row?.credit_cash, row?.credit_bank),
      })),
      {
        id: 'closing',
        __bold: true,
        cb_description: labels.balanceCd,
        ...four(report?.closing?.cash_debit, report?.closing?.bank_debit, report?.closing?.cash_credit, report?.closing?.bank_credit),
      },
      {
        id: 'total',
        __bold: true,
        cb_description: labels.total,
        ...four(report?.totals?.debit_cash, report?.totals?.debit_bank, report?.totals?.credit_cash, report?.totals?.credit_bank),
      },
    ],
  };
};

/**
 * The day book down one column. Empty sections and empty balance tables are
 * left out, as the old sheet leaves them out.
 */
/** One entry of a Daily Account Book section as a paper row -- the print's and the screen's. */
export const dailyAccountBookLine = (row: any, side: string, section: string, local?: boolean) => ({
  cb_sl: row?.sl ?? '',
  cb_description: lines((local && row?.description_local) || row?.description, row?.bank_name),
  cb_amount: orBlank(row?.amount),
  cb_side: side,
  cb_section: section,
});

export const toDailyAccountBookDocumentData = (opts: {
  report: any;
  /** The app is in a local language: Product In/Out rows read their `description_local`. */
  local?: boolean;
  period: string;
  labels: { receipt: string; payment: string; total: string; banks: string; mobiles: string };
}): DocumentData => {
  const { report, labels } = opts;
  const products: any[] = [];

  const side = (heading: string, sections: any[]) => {
    const filled = (sections ?? []).filter((section: any) => (section?.rows ?? []).length > 0);
    if (!filled.length) return;
    products.push({ __heading: heading });
    filled.forEach((section: any) => {
      products.push({ __heading: section.title, __depth: 1 });
      section.rows.forEach((row: any) => products.push(dailyAccountBookLine(row, heading, section.title, opts.local)));
      products.push({ __bold: true, cb_description: labels.total, cb_amount: orBlank(section.total) });
    });
  };

  const balances = (heading: string, table: any) => {
    const rows: any[] = table?.rows ?? [];
    if (!rows.length) return;
    products.push({ __heading: heading });
    rows.forEach((row) =>
      products.push({
        cb_sl: row?.sl ?? '',
        cb_description: lines(row?.name, row?.account_number, row?.details),
        cb_amount: orBlank(row?.balance),
        cb_section: heading,
      }),
    );
    products.push({ __bold: true, cb_description: labels.total, cb_amount: orBlank(table?.total) });
  };

  side(labels.receipt, report?.sections?.receipt);
  side(labels.payment, report?.sections?.payment);
  balances(labels.banks, report?.banks);
  balances(labels.mobiles, report?.mobiles);

  return {
    basic: {
      report_period: opts.period,
      cb_opening: num(report?.opening),
      cb_total_receipt: num(report?.totals?.receipt),
      cb_total_payment: num(report?.totals?.payment),
      cb_closing_receivable: num(report?.closing_receivable),
      cb_closing_payable: num(report?.closing_payable),
      cb_closing: num(report?.closing),
    },
    products,
  };
};

/**
 * Received & Payment: the account rows, Total and Balance (the screen's own
 * sums, worked the old sheet's way), then the bank-wise rows under a heading.
 */
export const toCashBankReceivedPaymentDocumentData = (opts: {
  rows: any[];
  bankDetails: any[];
  branchName: string;
  period: string;
  branch?: DocumentData['branch'];
  labels: { total: string; balance: string; bankWise: string; accounts: string };
}): DocumentData => {
  const rows = Array.isArray(opts.rows) ? opts.rows : [];
  const banks = Array.isArray(opts.bankDetails) ? opts.bankDetails : [];
  const t = rows.reduce(
    (sum, row) => [
      sum[0] + num(row?.cash_debit),
      sum[1] + num(row?.cash_credit),
      sum[2] + num(row?.bank_debit),
      sum[3] + num(row?.bank_credit),
    ],
    [0, 0, 0, 0],
  );
  const money = (values: number[]) => ({
    cb_cash_received: values[0],
    cb_cash_payment: values[1],
    cb_bank_received: values[2],
    cb_bank_payment: values[3],
  });

  return {
    branch: opts.branch ?? null,
    basic: { branch_name: opts.branchName || '-', report_period: opts.period },
    products: [
      ...rows.map((row, index) => ({
        cb_sl: index + 1,
        cb_description: row?.name ?? '',
        cb_section: opts.labels.accounts,
        ...money([num(row?.cash_debit), num(row?.cash_credit), num(row?.bank_debit), num(row?.bank_credit)]),
      })),
      { __bold: true, cb_description: opts.labels.total, ...money(t) },
      {
        __bold: true,
        cb_description: opts.labels.balance,
        ...money([Math.max(t[0] - t[1], 0), Math.max(t[1] - t[0], 0), Math.max(t[2] - t[3], 0), Math.max(t[3] - t[2], 0)]),
      },
      ...(banks.length ? [{ __heading: opts.labels.bankWise }] : []),
      ...banks.map((bank, index) => ({
        cb_sl: index + 1,
        cb_description: bank?.bank_name ?? '',
        cb_bank_received: num(bank?.received),
        cb_bank_payment: num(bank?.payment),
        cb_balance: num(bank?.received) - num(bank?.payment),
        cb_section: opts.labels.bankWise,
      })),
    ],
  };
};

/* ---------------- Samples for the designer's preview ---------------- */

const PERIOD_SAMPLE = '01/12/2026 to 06/12/2026';

const CASH_BOOK_SAMPLE: DocumentData = {
  basic: { report_period: PERIOD_SAMPLE, branch_name: 'Main Branch' },
  products: [
    { cb_sl: '', cb_voucher: [], cb_description: ['Opening Balance'], cb_account: 'Opening Balance', cb_received: 25000, cb_payment: 0 },
    { cb_sl: 1, cb_vr_no: '1-1021', cb_vr_date: '01/12/2026', cb_voucher: ['1-1021', '01/12/2026'], cb_description: ['Rahim Traders', 'Cash', 'Paid against invoice SI-1021'], cb_party: 'Rahim Traders', cb_account: 'Cash', cb_remarks: 'Paid against invoice SI-1021', cb_bank: 'City Bank', cb_received: 15000, cb_payment: 0 },
    { cb_sl: 2, cb_vr_no: '2-0412', cb_vr_date: '02/12/2026', cb_voucher: ['2-0412', '02/12/2026'], cb_description: ['Office Rent', 'December rent'], cb_account: 'Office Rent', cb_remarks: 'December rent', cb_bank: 'City Bank', cb_received: 0, cb_payment: 8000 },
  ],
};

const CASH_BOOK_TWO_COLUMN_SAMPLE: DocumentData = {
  basic: { report_period: PERIOD_SAMPLE, branch_name: 'Main Branch' },
  products: [
    { cb_vr_date: '01/12/2026', cb_description: 'Balance B/D', cb_cash_received: 25000, cb_bank_received: 140000 },
    { cb_vr_date: '01/12/2026', cb_vr_no: '1-1021', cb_description: ['Rahim Traders → (City Bank)'], cb_bank_received: 15000 },
    { cb_vr_date: '02/12/2026', cb_vr_no: '2-0412', cb_description: ['Office Rent', '(December rent)'], cb_cash_payment: 8000 },
    { cb_description: 'Balance C/D', cb_cash_payment: 17000, cb_bank_payment: 155000 },
    { cb_description: 'Total', cb_cash_received: 25000, cb_bank_received: 155000, cb_cash_payment: 25000, cb_bank_payment: 155000 },
  ],
};

const DAILY_ACCOUNT_BOOK_SAMPLE: DocumentData = {
  basic: {
    report_period: '06/12/2026',
    branch_name: 'Main Branch',
    cb_opening: 25000,
    cb_total_receipt: 15000,
    cb_total_payment: 8000,
    cb_closing_receivable: 120000,
    cb_closing_payable: 45000,
    cb_closing: 32000,
  },
  products: [
    { __heading: 'RECEIPT' },
    { __heading: 'Cash Received', __depth: 1 },
    { cb_sl: 1, cb_description: ['Rahim Traders'], cb_amount: 15000 },
    { cb_description: 'Total', cb_amount: 15000 },
    { __heading: 'PAYMENT' },
    { __heading: 'Cash Payment', __depth: 1 },
    { cb_sl: 1, cb_description: ['Office Rent'], cb_amount: 8000 },
    { cb_description: 'Total', cb_amount: 8000 },
    { __heading: 'Closing Bank Balance' },
    { cb_sl: 1, cb_description: ['City Bank', '1234567890'], cb_amount: 155000 },
    { cb_description: 'Total', cb_amount: 155000 },
  ],
};

const CASH_BANK_RECEIVED_PAYMENT_SAMPLE: DocumentData = {
  basic: { report_period: PERIOD_SAMPLE, branch_name: 'Main Branch' },
  products: [
    { cb_sl: 1, cb_description: 'Sales', cb_cash_received: 25000, cb_cash_payment: 0, cb_bank_received: 15000, cb_bank_payment: 0 },
    { cb_sl: 2, cb_description: 'Office Rent', cb_cash_received: 0, cb_cash_payment: 8000, cb_bank_received: 0, cb_bank_payment: 0 },
    { cb_description: 'Total', cb_cash_received: 25000, cb_cash_payment: 8000, cb_bank_received: 15000, cb_bank_payment: 0 },
    { cb_description: 'Balance', cb_cash_received: 17000, cb_cash_payment: 0, cb_bank_received: 15000, cb_bank_payment: 0 },
    { __heading: 'Bank-wise Details' },
    { cb_sl: 1, cb_description: 'City Bank', cb_bank_received: 15000, cb_bank_payment: 0, cb_balance: 15000 },
  ],
};

/** For sampleFor() in the designer; null when the doc type is not one of these five. */
export const cashBankSample = (docType: string): DocumentData | null => {
  if (docType === 'cash_book' || docType === 'bank_book') return CASH_BOOK_SAMPLE;
  if (docType === 'cash_book_two_column') return CASH_BOOK_TWO_COLUMN_SAMPLE;
  if (docType === 'daily_account_book') return DAILY_ACCOUNT_BOOK_SAMPLE;
  if (docType === 'cash_bank_received_payment') return CASH_BANK_RECEIVED_PAYMENT_SAMPLE;
  return null;
};
