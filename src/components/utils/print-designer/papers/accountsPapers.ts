/**
 * Accounts and collection papers: Bank Reconciliation, Approval Audit, the
 * Date-wise Profit & Loss, the Somity Collection Sheet and the Employee
 * Collection report.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see listPaperKit.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';
import { listPaper, listPreset } from './listPaperKit';

const COMMON_INFO: FieldDef[] = [
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/* ------------------------- Bank Reconciliation ------------------------- */

export const BANK_RECON_INFO_FIELDS: FieldDef[] = [
  { key: 'bkr_account', name: 'Account', group: 'party' },
  { key: 'bkr_as_on', name: 'As On', group: 'voucher' },
  { key: 'bkr_book_balance', name: 'Balance as per Books', group: 'total', numeric: true, format: 'money' },
  { key: 'bkr_uncleared_out', name: 'Uncleared Out', group: 'total', numeric: true, format: 'money' },
  { key: 'bkr_uncleared_in', name: 'Uncleared In', group: 'total', numeric: true, format: 'money' },
  { key: 'bkr_expected_bank', name: 'Should Appear at Bank', group: 'total', numeric: true, format: 'money' },
  { key: 'bkr_statement_balance', name: 'Bank Statement', group: 'total', numeric: true, format: 'money' },
  { key: 'bkr_difference', name: 'Difference', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const BANK_RECON_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'bkr_date', name: 'Date', group: 'line' },
  { key: 'bkr_vr_no', name: 'Voucher', group: 'line' },
  { key: 'bkr_remarks', name: 'What it was', group: 'line' },
  { key: 'bkr_debit', name: 'Paid In', group: 'line', numeric: true, format: 'money' },
  { key: 'bkr_credit', name: 'Paid Out', group: 'line', numeric: true, format: 'money' },
  { key: 'bkr_on_statement', name: 'On the Statement', group: 'line' },
];

export const bankReconciliationPaper = (): PrintTemplate =>
  listPaper({
    docType: 'bank_reconciliation',
    title: 'Bank Reconciliation Statement',
    info: [
      { field: 'bkr_account', label: 'Account' },
      { field: 'bkr_as_on', label: 'As On' },
    ],
    totals: [
      { field: 'bkr_book_balance', label: 'Balance as per the books' },
      { field: 'bkr_uncleared_out', label: 'add — cheques written, not yet presented' },
      { field: 'bkr_uncleared_in', label: 'less — paid in, not yet credited' },
      { field: 'bkr_expected_bank', label: 'So the bank should say' },
      { field: 'bkr_statement_balance', label: 'And the bank says' },
      { field: 'bkr_difference', label: 'Difference' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'bkr_date', label: 'Date', width: 10, align: 'left' },
      { field: 'bkr_vr_no', label: 'Voucher', width: 14, align: 'left' },
      { field: 'bkr_remarks', label: 'What it was', width: 31, align: 'left' },
      { field: 'bkr_debit', label: 'Paid In', width: 12, align: 'right' },
      { field: 'bkr_credit', label: 'Paid Out', width: 12, align: 'right' },
      { field: 'bkr_on_statement', label: 'On Statement', width: 12, align: 'left' },
    ],
  });

export const BANK_RECON_PRESETS: PresetDef[] = [listPreset('Standard Bank Reconciliation', 'Every item not yet through the bank, with the book balance and what the bank should say.', bankReconciliationPaper)];

export const BANK_RECON_SAMPLE: DocumentData = {
  basic: { bkr_account: 'City Bank — CD-1102', bkr_as_on: '11/12/2026', bkr_book_balance: 485000, bkr_uncleared_out: 62000, bkr_uncleared_in: 18000, bkr_expected_bank: 429000, bkr_statement_balance: 429000, bkr_difference: 0, branch_name: 'Head Office' },
  products: [
    { sl: 1, bkr_date: '08/12/2026', bkr_vr_no: '2-261200021', bkr_remarks: 'Cheque to supplier', bkr_debit: 0, bkr_credit: 62000, bkr_on_statement: 'No' },
    { sl: 2, bkr_date: '10/12/2026', bkr_vr_no: '1-261200034', bkr_remarks: 'Customer deposit', bkr_debit: 18000, bkr_credit: 0, bkr_on_statement: 'No' },
  ],
};

/* ---------------------------- Approval Audit ---------------------------- */

export const APPROVAL_AUDIT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'aa_branch', name: 'Branch', group: 'voucher' },
  { key: 'aa_total', name: 'Records', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const APPROVAL_AUDIT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'aa_action_at', name: 'Action At', group: 'line' },
  { key: 'aa_attendance_date', name: 'Attendance Date', group: 'line' },
  { key: 'aa_employee', name: 'Employee', group: 'line' },
  { key: 'aa_serial', name: 'Serial', group: 'line' },
  { key: 'aa_branch', name: 'Branch / Project', group: 'line' },
  { key: 'aa_action', name: 'Action', group: 'line' },
  { key: 'aa_action_by', name: 'Action By', group: 'line' },
  { key: 'aa_remarks', name: 'Remarks', group: 'line' },
];

export const approvalAuditPaper = (): PrintTemplate =>
  listPaper({
    docType: 'approval_audit',
    title: 'Attendance Approval Audit',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'aa_branch', label: 'Branch' },
      { field: 'aa_total', label: 'Records' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'aa_action_at', label: 'Action At', width: 16, align: 'left' },
      { field: 'aa_attendance_date', label: 'Attendance Date', width: 13, align: 'left' },
      { field: 'aa_employee', label: 'Employee', width: 20, align: 'left' },
      { field: 'aa_serial', label: 'Serial', width: 10, align: 'left' },
      { field: 'aa_branch', label: 'Branch / Project', width: 14, align: 'left' },
      { field: 'aa_action', label: 'Action', width: 9, align: 'left' },
      { field: 'aa_action_by', label: 'Action By', width: 13, align: 'left' },
    ],
    totalRow: false,
  });

export const APPROVAL_AUDIT_PRESETS: PresetDef[] = [listPreset('Standard Approval Audit', 'Every attendance approval action with who took it, when, and the remarks.', approvalAuditPaper)];

export const APPROVAL_AUDIT_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', aa_branch: 'Head Office', aa_total: 2, branch_name: 'Head Office' },
  products: [
    { sl: 1, aa_action_at: '10/12/2026 09:41', aa_attendance_date: '09/12/2026', aa_employee: 'Labonno Rahman', aa_serial: '2650', aa_branch: 'Head Office', aa_action: 'Approved', aa_action_by: 'Sample Admin', aa_remarks: 'OT verified' },
    { sl: 2, aa_action_at: '10/12/2026 10:02', aa_attendance_date: '09/12/2026', aa_employee: 'Anuar Hossen', aa_serial: '2651', aa_branch: 'Head Office', aa_action: 'Rejected', aa_action_by: 'Sample Admin', aa_remarks: 'Late entry questioned' },
  ],
};

/* ------------------------ Profit & Loss Date-wise ------------------------ */

export const PL_DATE_WISE_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'pld_purchase', name: 'Total Purchase', group: 'total', numeric: true, format: 'money' },
  { key: 'pld_sales', name: 'Total Sales', group: 'total', numeric: true, format: 'money' },
  { key: 'pld_profit', name: 'Profit', group: 'total', numeric: true, format: 'money' },
  { key: 'pld_loss', name: 'Loss', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const PL_DATE_WISE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'pld_date', name: 'Date', group: 'line' },
  { key: 'pld_purchase', name: 'Purchase', group: 'line', numeric: true, format: 'money' },
  { key: 'pld_sales', name: 'Sales', group: 'line', numeric: true, format: 'money' },
  { key: 'pld_profit', name: 'Profit', group: 'line', numeric: true, format: 'money' },
  { key: 'pld_loss', name: 'Loss', group: 'line', numeric: true, format: 'money' },
];

export const plDateWisePaper = (): PrintTemplate =>
  listPaper({
    docType: 'profit_loss_date_wise',
    title: 'Profit & Loss (Date Wise)',
    info: [{ field: 'report_period', label: 'Report Period' }],
    columns: [
      { field: 'sl', label: 'Sl', width: 6, align: 'center' },
      { field: 'pld_date', label: 'Date', width: 18, align: 'left' },
      { field: 'pld_purchase', label: 'Purchase', width: 19, align: 'right' },
      { field: 'pld_sales', label: 'Sales', width: 19, align: 'right' },
      { field: 'pld_profit', label: 'Profit', width: 19, align: 'right' },
      { field: 'pld_loss', label: 'Loss', width: 19, align: 'right' },
    ],
  });

export const PL_DATE_WISE_PRESETS: PresetDef[] = [listPreset('Standard Date-wise P&L', 'Purchase, sale, profit and loss day by day, with the totals.', plDateWisePaper)];

export const PL_DATE_WISE_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', pld_purchase: 1240000, pld_sales: 1580000, pld_profit: 340000, pld_loss: 0, branch_name: 'Head Office' },
  products: [
    { sl: 1, pld_date: '09/12/2026', pld_purchase: 620000, pld_sales: 790000, pld_profit: 170000, pld_loss: 0 },
    { sl: 2, pld_date: '10/12/2026', pld_purchase: 620000, pld_sales: 790000, pld_profit: 170000, pld_loss: 0 },
  ],
};

/* -------------------------- Collection Sheet -------------------------- */

export const COLLECTION_SHEET_INFO_FIELDS: FieldDef[] = [
  { key: 'cs_somity', name: 'Somity', group: 'voucher' },
  { key: 'cs_month', name: 'Month', group: 'voucher' },
  { key: 'cs_report_date', name: 'Report Date', group: 'voucher' },
  { key: 'cs_sales', name: 'Total Sales', group: 'total', numeric: true, format: 'money' },
  { key: 'cs_down_payment', name: 'Down Payment', group: 'total', numeric: true, format: 'money' },
  { key: 'cs_this_month', name: 'This Month Collection', group: 'total', numeric: true, format: 'money' },
  { key: 'cs_balance', name: 'Balance', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const COLLECTION_SHEET_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'cs_member', name: 'Member', group: 'line' },
  { key: 'cs_code', name: 'Code', group: 'line' },
  { key: 'cs_guardian', name: 'Father / Guardian', group: 'line' },
  { key: 'cs_mobile', name: 'Mobile', group: 'line' },
  { key: 'cs_sales', name: 'Total Sales', group: 'line', numeric: true, format: 'money' },
  { key: 'cs_down_payment', name: 'Down Payment', group: 'line', numeric: true, format: 'money' },
  { key: 'cs_previous', name: 'Previous Collection', group: 'line', numeric: true, format: 'money' },
  { key: 'cs_installment', name: 'Installment', group: 'line', numeric: true, format: 'money' },
  { key: 'cs_this_month', name: 'This Month', group: 'line', numeric: true, format: 'money' },
  { key: 'cs_balance', name: 'Balance', group: 'line', numeric: true, format: 'money' },
];

export const collectionSheetPaper = (): PrintTemplate =>
  listPaper({
    docType: 'somity_collection_sheet',
    title: 'Collection Sheet',
    info: [
      { field: 'cs_somity', label: 'Somity' },
      { field: 'cs_month', label: 'Month' },
      { field: 'cs_report_date', label: 'Report Date' },
    ],
    columns: [
      { field: 'sl', label: '#', width: 4, align: 'center' },
      { field: 'cs_member', label: 'Member', width: 18, align: 'left' },
      { field: 'cs_code', label: 'Code', width: 8, align: 'left' },
      { field: 'cs_guardian', label: 'Guardian', width: 12, align: 'left' },
      { field: 'cs_mobile', label: 'Mobile', width: 9, align: 'left' },
      { field: 'cs_sales', label: 'Sales', width: 10, align: 'right' },
      { field: 'cs_down_payment', label: 'Down', width: 9, align: 'right' },
      { field: 'cs_previous', label: 'Previous', width: 9, align: 'right' },
      { field: 'cs_installment', label: 'Installment', width: 9, align: 'right' },
      { field: 'cs_this_month', label: 'This Month', width: 8, align: 'right' },
      { field: 'cs_balance', label: 'Balance', width: 8, align: 'right' },
    ],
  });

export const COLLECTION_SHEET_PRESETS: PresetDef[] = [listPreset('Standard Collection Sheet', 'Each member’s sales, down payment, previous and this-month collection and balance.', collectionSheetPaper)];

export const COLLECTION_SHEET_SAMPLE: DocumentData = {
  basic: { cs_somity: 'Shantipark Somity', cs_month: 'December 2026', cs_report_date: '11/12/2026', branch_name: 'Head Office' },
  products: [
    { sl: 1, cs_member: 'Abdul Karim', cs_code: 'M-014', cs_guardian: 'Abdul Malek', cs_mobile: '01711-000001', cs_sales: 450000, cs_down_payment: 90000, cs_previous: 210000, cs_installment: 15000, cs_this_month: 15000, cs_balance: 150000 },
    { sl: 2, cs_member: 'Rahima Begum', cs_code: 'M-015', cs_guardian: 'Rahim Uddin', cs_mobile: '01811-000002', cs_sales: 300000, cs_down_payment: 60000, cs_previous: 150000, cs_installment: 10000, cs_this_month: 5000, cs_balance: 90000 },
  ],
};

/* ------------------------ Employee Collection ------------------------ */

export const EMPLOYEE_COLLECTION_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'ec_collection', name: 'Total Collection', group: 'total', numeric: true, format: 'money' },
  { key: 'ec_sales', name: 'Total Sales', group: 'total', numeric: true, format: 'money' },
  { key: 'ec_down_payment', name: 'Down Payment', group: 'total', numeric: true, format: 'money' },
  { key: 'ec_outstanding', name: 'Outstanding', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const EMPLOYEE_COLLECTION_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'ec_officer', name: 'Collection Officer', group: 'line' },
  { key: 'ec_collection', name: 'Collection', group: 'line', numeric: true, format: 'money' },
  { key: 'ec_percent', name: 'Collection %', group: 'line' },
  { key: 'ec_grade', name: 'Collection Grade', group: 'line' },
  { key: 'ec_sales', name: 'Sales', group: 'line', numeric: true, format: 'money' },
  { key: 'ec_sales_grade', name: 'Sales Grade', group: 'line' },
  { key: 'ec_down_payment', name: 'Down Payment', group: 'line', numeric: true, format: 'money' },
  { key: 'ec_outstanding', name: 'Outstanding', group: 'line', numeric: true, format: 'money' },
];

export const employeeCollectionPaper = (): PrintTemplate =>
  listPaper({
    docType: 'somity_employee_collection',
    title: 'Employee Collection',
    info: [{ field: 'report_period', label: 'Report Period' }],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'ec_officer', label: 'Officer', width: 20, align: 'left' },
      { field: 'ec_collection', label: 'Collection', width: 12, align: 'right' },
      { field: 'ec_percent', label: 'Coll %', width: 8, align: 'right' },
      { field: 'ec_grade', label: 'Coll Grade', width: 9, align: 'left' },
      { field: 'ec_sales', label: 'Sales', width: 12, align: 'right' },
      { field: 'ec_sales_grade', label: 'Sales Grade', width: 9, align: 'left' },
      { field: 'ec_down_payment', label: 'Down Payment', width: 12, align: 'right' },
      { field: 'ec_outstanding', label: 'Outstanding', width: 13, align: 'right' },
    ],
  });

export const EMPLOYEE_COLLECTION_PRESETS: PresetDef[] = [listPreset('Standard Employee Collection', 'Each officer’s collection, percentage, grades, sales and outstanding.', employeeCollectionPaper)];

export const EMPLOYEE_COLLECTION_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', branch_name: 'Head Office' },
  products: [
    { sl: 1, ec_officer: 'Sample Officer', ec_collection: 185000, ec_percent: '82%', ec_grade: 'A', ec_sales: 420000, ec_sales_grade: 'A', ec_down_payment: 84000, ec_outstanding: 151000 },
    { sl: 2, ec_officer: 'Second Officer', ec_collection: 96000, ec_percent: '64%', ec_grade: 'B', ec_sales: 280000, ec_sales_grade: 'B', ec_down_payment: 56000, ec_outstanding: 128000 },
  ],
};

/* ------------------------------ Adapters ------------------------------ */

const period = (from: string, to: string) => (from && to ? `${from} to ${to}` : from || to || '');

export const toBankReconciliationData = (opts: {
  accountName?: string;
  upTo?: string;
  rows: any[];
  totals: any;
}): DocumentData => {
  const totals = opts.totals ?? {};

  return {
    basic: {
      bkr_account: opts.accountName || '',
      bkr_as_on: opts.upTo || '',
      bkr_book_balance: Number(totals.book_balance) || 0,
      bkr_uncleared_out: Number(totals.uncleared_out) || 0,
      bkr_uncleared_in: Number(totals.uncleared_in) || 0,
      bkr_expected_bank: Number(totals.expected_bank) || 0,
      bkr_statement_balance: Number(totals.statement_balance) || 0,
      bkr_difference: Number(totals.difference) || 0,
    },
    products: (opts.rows ?? []).map((row, index) => ({
      sl: index + 1,
      bkr_date: row?.vr_date || '',
      bkr_vr_no: row?.vr_no || '',
      bkr_remarks: row?.remarks || row?.note || '',
      bkr_debit: Number(row?.debit) || 0,
      bkr_credit: Number(row?.credit) || 0,
      bkr_on_statement: row?.cleared ? 'Yes' : 'No',
    })),
  };
};

export const toApprovalAuditData = (opts: {
  rows: any[];
  from: string;
  to: string;
  branchLabel?: string;
  total: number;
}): DocumentData => ({
  basic: { report_period: period(opts.from, opts.to), aa_branch: opts.branchLabel || '', aa_total: opts.total || (opts.rows ?? []).length },
  products: (opts.rows ?? []).map((row, index) => ({
    sl: index + 1,
    aa_action_at: row?.action_at || '',
    aa_attendance_date: row?.attendance_date || '',
    aa_employee: row?.employee_name || '',
    aa_serial: row?.employee_serial || '',
    aa_branch: row?.branch_name || '',
    aa_action: row?.action || '',
    aa_action_by: row?.action_by_name || '',
    aa_remarks: row?.remarks || '',
  })),
});

export const toProfitLossDateWiseData = (opts: {
  rows: any[];
  totals: any;
  from: string;
  to: string;
}): DocumentData => {
  const totals = opts.totals ?? {};

  return {
    basic: {
      report_period: period(opts.from, opts.to),
      pld_purchase: Number(totals.purchase) || 0,
      pld_sales: Number(totals.sales) || 0,
      pld_profit: Number(totals.profit) || 0,
      pld_loss: Number(totals.loss) || 0,
      __foot: {
        pld_purchase: Number(totals.purchase) || 0,
        pld_sales: Number(totals.sales) || 0,
        pld_profit: Number(totals.profit) || 0,
        pld_loss: Number(totals.loss) || 0,
      },
    },
    products: (opts.rows ?? []).map((row, index) => ({
      sl: row?.sl_no ?? index + 1,
      pld_date: row?.date_display || row?.vr_date || '',
      pld_purchase: Number(row?.purchase) || 0,
      pld_sales: Number(row?.sales) || 0,
      pld_profit: Number(row?.profit) || 0,
      pld_loss: Number(row?.loss) || 0,
    })),
  };
};

export const toCollectionSheetData = (opts: {
  rows: any[];
  total: any;
  somity?: string;
  monthLabel?: string;
  reportDate?: string;
}): DocumentData => {
  const total = opts.total ?? {};

  return {
    basic: {
      cs_somity: opts.somity || '',
      cs_month: opts.monthLabel || '',
      cs_report_date: opts.reportDate || '',
      cs_sales: Number(total.sales) || 0,
      cs_down_payment: Number(total.downPayment) || 0,
      cs_this_month: Number(total.thisMonth) || 0,
      cs_balance: Number(total.balance) || 0,
      __foot: {
        cs_sales: Number(total.sales) || 0,
        cs_down_payment: Number(total.downPayment) || 0,
        cs_previous: Number(total.previous) || 0,
        cs_this_month: Number(total.thisMonth) || 0,
        cs_balance: Number(total.balance) || 0,
      },
    },
    products: (opts.rows ?? []).map((row, index) => ({
      sl: index + 1,
      cs_member: row?.name || row?.bangla || '',
      cs_code: row?.idfr_code || '',
      cs_guardian: row?.father_bangla || '',
      cs_mobile: row?.mobile || '',
      cs_sales: Number(row?.sales) || 0,
      cs_down_payment: Number(row?.down_payment) || 0,
      cs_previous: Number(row?.previous_collection) || 0,
      cs_installment: Number(row?.installment) || 0,
      cs_this_month: Number(row?.this_month_collection) || 0,
      // The rows carry no balance: sales - (down payment + previous + this month), as CollectionSheetPrint.
      cs_balance:
        (Number(row?.sales) || 0) -
        (Number(row?.down_payment) || 0) -
        (Number(row?.previous_collection) || 0) -
        (Number(row?.this_month_collection) || 0),
    })),
  };
};

export const toEmployeeCollectionData = (opts: {
  rows: any[];
  total: any;
  from: string;
  to: string;
  percentOf?: (row: any) => string;
  collectionGrade?: (row: any) => string;
  salesGrade?: (row: any) => string;
}): DocumentData => {
  const total = opts.total ?? {};

  return {
    basic: {
      report_period: period(opts.from, opts.to),
      ec_collection: Number(total.collection) || 0,
      ec_sales: Number(total.sales) || 0,
      ec_down_payment: Number(total.downpayment) || 0,
      ec_outstanding: Number(total.cur_bal) || 0,
      __foot: {
        ec_collection: Number(total.collection) || 0,
        ec_sales: Number(total.sales) || 0,
        ec_down_payment: Number(total.downpayment) || 0,
        ec_outstanding: Number(total.cur_bal) || 0,
      },
    },
    products: (opts.rows ?? []).map((row, index) => ({
      sl: index + 1,
      ec_officer: row?.asign_officer || '',
      ec_collection: Number(row?.collection) || 0,
      ec_percent: opts.percentOf ? opts.percentOf(row) : '',
      ec_grade: opts.collectionGrade ? opts.collectionGrade(row) : '',
      ec_sales: Number(row?.sales) || 0,
      ec_sales_grade: opts.salesGrade ? opts.salesGrade(row) : '',
      ec_down_payment: Number(row?.downpayment) || 0,
      ec_outstanding: Number(row?.cur_bal) || 0,
    })),
  };
};
