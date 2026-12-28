/**
 * HRMS report papers: Department Salary Cost, Loan Ledger, Festival Bonus,
 * Attendance (grouped totals), Attendance Monthly Summary and Employee List.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see listPaperKit.ts. Footed
 * columns are handed over in `basic.__foot`, the same contract the Expense
 * Report uses, so the designer's Grand Total row adds up without the renderer
 * knowing these keys.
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

/* ---------------------- Department Salary Cost ---------------------- */

export const DEPT_SALARY_INFO_FIELDS: FieldDef[] = [
  { key: 'salary_month', name: 'Salary Month', group: 'voucher' },
  ...COMMON_INFO,
];

export const DEPT_SALARY_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'dsc_department', name: 'Department', group: 'line' },
  { key: 'dsc_employees', name: 'Employees', group: 'line', numeric: true },
  { key: 'dsc_gross', name: 'Total Salary', group: 'line', numeric: true, format: 'money' },
  { key: 'dsc_deduction', name: 'Deduction', group: 'line', numeric: true, format: 'money' },
  { key: 'dsc_net', name: 'Net Salary', group: 'line', numeric: true, format: 'money' },
  { key: 'dsc_overtime', name: 'Overtime', group: 'line', numeric: true, format: 'money' },
  { key: 'dsc_total_cost', name: 'Total Cost', group: 'line', numeric: true, format: 'money' },
];

export const departmentSalaryCostPaper = (): PrintTemplate =>
  listPaper({
    docType: 'dept_salary_cost',
    title: 'Department Salary Cost',
    info: [{ field: 'salary_month', label: 'Salary Month' }],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'dsc_department', label: 'Department', width: 25, align: 'left' },
      { field: 'dsc_employees', label: 'Employees', width: 9, align: 'right' },
      { field: 'dsc_gross', label: 'Total Salary', width: 13, align: 'right' },
      { field: 'dsc_deduction', label: 'Deduction', width: 12, align: 'right' },
      { field: 'dsc_net', label: 'Net Salary', width: 12, align: 'right' },
      { field: 'dsc_overtime', label: 'Overtime', width: 11, align: 'right' },
      { field: 'dsc_total_cost', label: 'Total Cost', width: 13, align: 'right' },
    ],
  });

export const DEPT_SALARY_PRESETS: PresetDef[] = [
  listPreset('Standard Department Salary Cost', 'Each department’s employees, salary, deduction, net, overtime and total cost, with a Grand Total.', departmentSalaryCostPaper),
];

export const DEPT_SALARY_SAMPLE: DocumentData = {
  basic: { salary_month: 'November 2026', branch_name: 'Head Office' },
  products: [
    { sl: 1, dsc_department: 'Production', dsc_employees: 24, dsc_gross: 412000, dsc_deduction: 38000, dsc_net: 374000, dsc_overtime: 26000, dsc_total_cost: 438000 },
    { sl: 2, dsc_department: 'Sales', dsc_employees: 9, dsc_gross: 186000, dsc_deduction: 14000, dsc_net: 172000, dsc_overtime: 8000, dsc_total_cost: 194000 },
  ],
};

/* ---------------------------- Loan Ledger ---------------------------- */

export const LOAN_LEDGER_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'll_employee', name: 'Employee', group: 'party' },
  { key: 'll_designation', name: 'Designation', group: 'party' },
  ...COMMON_INFO,
];

export const LOAN_LEDGER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'll_vr_date', name: 'Voucher Date', group: 'line' },
  { key: 'll_vr_no', name: 'Voucher No', group: 'line' },
  { key: 'll_remarks', name: 'Remarks', group: 'line' },
  { key: 'll_received', name: 'Received', group: 'line', numeric: true, format: 'money' },
  { key: 'll_payment', name: 'Payment', group: 'line', numeric: true, format: 'money' },
  { key: 'll_installment', name: 'Installment', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const loanLedgerPaper = (): PrintTemplate =>
  listPaper({
    docType: 'loan_ledger',
    title: 'Loan Ledger',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'll_employee', label: 'Employee' },
      { field: 'll_designation', label: 'Designation' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'll_vr_date', label: 'Vr Date', width: 11, align: 'left' },
      { field: 'll_vr_no', label: 'Vr No', width: 15, align: 'left' },
      { field: 'll_remarks', label: 'Remarks', width: 33, align: 'left' },
      { field: 'll_received', label: 'Received', width: 12, align: 'right' },
      { field: 'll_payment', label: 'Payment', width: 12, align: 'right' },
      { field: 'll_installment', label: 'Installment', width: 12, align: 'left' },
    ],
  });

export const LOAN_LEDGER_PRESETS: PresetDef[] = [
  listPreset('Standard Loan Ledger', 'One employee’s loan vouchers: received, payment and the installment they belong to.', loanLedgerPaper),
];

export const LOAN_LEDGER_SAMPLE: DocumentData = {
  basic: { report_period: '01/01/2026 to 11/12/2026', ll_employee: 'Labonno Rahman', ll_designation: 'Project Manager', branch_name: 'Head Office' },
  products: [
    { sl: 1, ll_vr_date: '05/01/2026', ll_vr_no: '10-260100002', ll_remarks: 'Loan taken', ll_received: 50000, ll_payment: 0, ll_installment: '1 / 10' },
    { sl: 2, ll_vr_date: '28/02/2026', ll_vr_no: '10-260200011', ll_remarks: 'Installment', ll_received: 0, ll_payment: 5000, ll_installment: '2 / 10' },
  ],
};

/* --------------------------- Festival Bonus --------------------------- */

export const FESTIVAL_BONUS_INFO_FIELDS: FieldDef[] = [
  { key: 'fb_year', name: 'Year', group: 'voucher' },
  { key: 'fb_bonus_title', name: 'Bonus Title', group: 'voucher' },
  { key: 'fb_payment_month', name: 'Payment Month', group: 'voucher' },
  ...COMMON_INFO,
];

export const FESTIVAL_BONUS_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'fb_branch', name: 'Branch', group: 'line' },
  { key: 'fb_title', name: 'Bonus Title', group: 'line' },
  { key: 'fb_month', name: 'Month', group: 'line' },
  { key: 'fb_employees', name: 'Employees', group: 'line', numeric: true },
  { key: 'fb_bonus', name: 'Bonus Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'fb_paid', name: 'Paid', group: 'line', numeric: true, format: 'money' },
  { key: 'fb_due', name: 'Due', group: 'line', numeric: true, format: 'money' },
  { key: 'fb_vr_no', name: 'Payment Voucher', group: 'line' },
  { key: 'fb_vr_date', name: 'Payment Date', group: 'line' },
];

export const festivalBonusPaper = (): PrintTemplate =>
  listPaper({
    docType: 'festival_bonus',
    title: 'Festival Bonus Sheet',
    info: [
      { field: 'fb_year', label: 'Year' },
      { field: 'fb_bonus_title', label: 'Bonus Title' },
      { field: 'fb_payment_month', label: 'Payment Month' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'fb_branch', label: 'Branch', width: 16, align: 'left' },
      { field: 'fb_title', label: 'Bonus Title', width: 16, align: 'left' },
      { field: 'fb_month', label: 'Month', width: 10, align: 'left' },
      { field: 'fb_employees', label: 'Employees', width: 8, align: 'right' },
      { field: 'fb_bonus', label: 'Bonus', width: 12, align: 'right' },
      { field: 'fb_paid', label: 'Paid', width: 11, align: 'right' },
      { field: 'fb_due', label: 'Due', width: 11, align: 'right' },
      { field: 'fb_vr_no', label: 'Vr No', width: 11, align: 'left' },
    ],
  });

export const FESTIVAL_BONUS_PRESETS: PresetDef[] = [
  listPreset('Standard Festival Bonus', 'One row per branch and bonus sheet, with employees, bonus, paid and due.', festivalBonusPaper),
];

export const FESTIVAL_BONUS_SAMPLE: DocumentData = {
  basic: { fb_year: '2026', fb_bonus_title: 'Eid-ul-Fitr Bonus', fb_payment_month: 'March 2026', branch_name: 'Head Office' },
  products: [
    { sl: 1, fb_branch: 'Head Office', fb_title: 'Eid-ul-Fitr Bonus', fb_month: 'March 2026', fb_employees: 34, fb_bonus: 186000, fb_paid: 186000, fb_due: 0, fb_vr_no: '10-260300004', fb_vr_date: '28/03/2026' },
    { sl: 2, fb_branch: 'Bogura', fb_title: 'Eid-ul-Fitr Bonus', fb_month: 'March 2026', fb_employees: 18, fb_bonus: 92000, fb_paid: 70000, fb_due: 22000, fb_vr_no: '', fb_vr_date: '' },
  ],
};

/* ---------------------- Attendance (grouped) ---------------------- */

export const ATTENDANCE_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'att_group_by', name: 'Grouped By', group: 'voucher' },
  ...COMMON_INFO,
];

export const ATTENDANCE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'att_group', name: 'Shift / Employee Type', group: 'line' },
  { key: 'att_employees', name: 'Employees', group: 'line', numeric: true },
  { key: 'att_present', name: 'Present', group: 'line', numeric: true },
  { key: 'att_late', name: 'Late', group: 'line', numeric: true },
  { key: 'att_early_out', name: 'Early Out', group: 'line', numeric: true },
  { key: 'att_half_day', name: 'Half Day', group: 'line', numeric: true },
  { key: 'att_absent', name: 'Absent', group: 'line', numeric: true },
  { key: 'att_leave', name: 'Leave', group: 'line', numeric: true },
  { key: 'att_holiday', name: 'Holiday', group: 'line', numeric: true },
  { key: 'att_overtime', name: 'OT Hours', group: 'line', numeric: true },
];

export const attendanceSummaryPaper = (): PrintTemplate =>
  listPaper({
    docType: 'attendance_summary',
    title: 'Attendance Summary',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'att_group_by', label: 'Grouped By' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'att_group', label: 'Shift / Type', width: 19, align: 'left' },
      { field: 'att_employees', label: 'Employees', width: 9, align: 'right' },
      { field: 'att_present', label: 'Present', width: 8, align: 'right' },
      { field: 'att_late', label: 'Late', width: 7, align: 'right' },
      { field: 'att_early_out', label: 'Early Out', width: 8, align: 'right' },
      { field: 'att_half_day', label: 'Half Day', width: 8, align: 'right' },
      { field: 'att_absent', label: 'Absent', width: 8, align: 'right' },
      { field: 'att_leave', label: 'Leave', width: 7, align: 'right' },
      { field: 'att_holiday', label: 'Holiday', width: 8, align: 'right' },
      { field: 'att_overtime', label: 'OT Hrs', width: 8, align: 'right' },
    ],
  });

export const ATTENDANCE_PRESETS: PresetDef[] = [
  listPreset('Standard Attendance Summary', 'The attendance grouped by shift or employee type: employees, present, late, absent, leave and overtime.', attendanceSummaryPaper),
];

export const ATTENDANCE_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', att_group_by: 'Shift', branch_name: 'Head Office' },
  products: [
    { sl: 1, att_group: 'General (9am-5pm)', att_employees: 28, att_present: 24, att_late: 2, att_early_out: 0, att_half_day: 1, att_absent: 2, att_leave: 1, att_holiday: 0, att_overtime: 36 },
    { sl: 2, att_group: 'Night (10pm-6am)', att_employees: 9, att_present: 8, att_late: 0, att_early_out: 1, att_half_day: 0, att_absent: 1, att_leave: 0, att_holiday: 0, att_overtime: 54 },
  ],
};

/* ------------------- Attendance Monthly Summary ------------------- */

export const ATT_MONTHLY_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'am_month', name: 'Month', group: 'voucher' },
  ...COMMON_INFO,
];

export const ATT_MONTHLY_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'am_employee', name: 'Employee', group: 'line' },
  { key: 'am_present', name: 'Present', group: 'line', numeric: true },
  { key: 'am_paid_leave', name: 'Paid Leave', group: 'line', numeric: true },
  { key: 'am_unpaid_leave', name: 'Unpaid Leave', group: 'line', numeric: true },
  { key: 'am_absent', name: 'Absent', group: 'line', numeric: true },
  { key: 'am_late', name: 'Late', group: 'line', numeric: true },
  { key: 'am_early_out', name: 'Early Out', group: 'line', numeric: true },
  { key: 'am_half_day', name: 'Half Day', group: 'line', numeric: true },
  { key: 'am_payable', name: 'Payable', group: 'line', numeric: true },
  { key: 'am_deduction', name: 'Deduction', group: 'line', numeric: true },
];

export const attendanceMonthlyPaper = (): PrintTemplate =>
  listPaper({
    docType: 'attendance_monthly',
    title: 'Attendance Monthly Summary',
    info: [
      { field: 'am_month', label: 'Month' },
      { field: 'report_period', label: 'Report Period' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'am_employee', label: 'Employee', width: 27, align: 'left' },
      { field: 'am_present', label: 'Present', width: 7, align: 'right' },
      { field: 'am_paid_leave', label: 'Paid Leave', width: 9, align: 'right' },
      { field: 'am_unpaid_leave', label: 'Unpaid Leave', width: 10, align: 'right' },
      { field: 'am_absent', label: 'Absent', width: 7, align: 'right' },
      { field: 'am_late', label: 'Late', width: 6, align: 'right' },
      { field: 'am_early_out', label: 'Early Out', width: 8, align: 'right' },
      { field: 'am_half_day', label: 'Half Day', width: 7, align: 'right' },
      { field: 'am_payable', label: 'Payable', width: 7, align: 'right' },
      { field: 'am_deduction', label: 'Deduction', width: 7, align: 'right' },
    ],
  });

export const ATT_MONTHLY_PRESETS: PresetDef[] = [
  listPreset('Standard Monthly Attendance', 'One row per employee: present, leave, absent, late, payable and deduction days.', attendanceMonthlyPaper),
];

export const ATT_MONTHLY_SAMPLE: DocumentData = {
  basic: { report_period: '01/11/2026 to 30/11/2026', am_month: 'November 2026', branch_name: 'Head Office' },
  products: [
    { sl: 1, am_employee: 'Labonno Rahman', am_present: 24, am_paid_leave: 0, am_unpaid_leave: 1, am_absent: 0, am_late: 2, am_early_out: 1, am_half_day: 0, am_payable: 30, am_deduction: 1 },
    { sl: 2, am_employee: 'Anuar Hossen', am_present: 24, am_paid_leave: 1, am_unpaid_leave: 0, am_absent: 0, am_late: 0, am_early_out: 0, am_half_day: 0, am_payable: 30, am_deduction: 0 },
  ],
};

/* --------------------------- Employee List --------------------------- */

export const EMPLOYEE_LIST_INFO_FIELDS: FieldDef[] = [
  { key: 'emp_branch', name: 'Branch', group: 'voucher' },
  { key: 'emp_count', name: 'Number of Employees', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const EMPLOYEE_LIST_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'emp_serial', name: 'Sal Sl No', group: 'line' },
  { key: 'emp_name', name: 'Employee Name', group: 'line' },
  { key: 'emp_designation', name: 'Designation', group: 'line' },
  { key: 'emp_department', name: 'Department', group: 'line' },
  { key: 'emp_grade', name: 'Grade', group: 'line' },
  { key: 'emp_mobile', name: 'Mobile', group: 'line' },
  { key: 'emp_project', name: 'Project / Section', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const employeeListPaper = (): PrintTemplate =>
  listPaper({
    docType: 'employee_list',
    title: 'Employee List',
    info: [
      { field: 'emp_branch', label: 'Branch' },
      { field: 'emp_count', label: 'Employees' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'emp_serial', label: 'Sal Sl', width: 8, align: 'left' },
      { field: 'emp_name', label: 'Employee Name', width: 24, align: 'left' },
      { field: 'emp_designation', label: 'Designation', width: 16, align: 'left' },
      { field: 'emp_department', label: 'Department', width: 15, align: 'left' },
      { field: 'emp_grade', label: 'Grade', width: 10, align: 'left' },
      { field: 'emp_mobile', label: 'Mobile', width: 12, align: 'left' },
      { field: 'emp_project', label: 'Project', width: 10, align: 'left' },
    ],
    totalRow: false,
  });

export const EMPLOYEE_LIST_PRESETS: PresetDef[] = [
  listPreset('Standard Employee List', 'Every employee under the filters: serial, name, section, designation, grade and mobile.', employeeListPaper),
];

export const EMPLOYEE_LIST_SAMPLE: DocumentData = {
  basic: { emp_branch: 'Head Office', emp_count: 2, branch_name: 'Head Office' },
  products: [
    { sl: 1, emp_serial: '2650', emp_name: 'Labonno Rahman', emp_designation: 'Project Manager', emp_department: 'Production', emp_grade: '10th Grade', emp_mobile: '01711223344', emp_project: 'Hatboi' },
    { sl: 2, emp_serial: '2651', emp_name: 'Anuar Hossen', emp_designation: 'Cook', emp_department: 'Support', emp_grade: '12th Grade', emp_mobile: '01811556677', emp_project: 'Hatboi' },
  ],
};

/* ------------------------------ Adapters ------------------------------ */

const period = (from: string, to: string) => (from && to ? `${from} to ${to}` : from || to || '');

export const toDepartmentSalaryData = (opts: { rows: any[]; monthLabel?: string; nameOf?: (row: any) => string }): DocumentData => {
  const rows = opts.rows ?? [];
  const sum = (key: string) => rows.reduce((total, row) => total + (Number(row?.[key]) || 0), 0);
  const foot = {
    dsc_employees: sum('employees'),
    dsc_gross: sum('gross'),
    dsc_deduction: sum('deduction'),
    dsc_net: sum('net'),
    dsc_overtime: sum('overtime'),
    dsc_total_cost: sum('total_cost'),
  };

  return {
    basic: { salary_month: opts.monthLabel || '', __foot: foot },
    products: rows.map((row, index) => ({
      sl: index + 1,
      dsc_department: opts.nameOf ? opts.nameOf(row) : row?.department_name || '-',
      dsc_employees: Number(row?.employees) || 0,
      dsc_gross: Number(row?.gross) || 0,
      dsc_deduction: Number(row?.deduction) || 0,
      dsc_net: Number(row?.net) || 0,
      dsc_overtime: Number(row?.overtime) || 0,
      dsc_total_cost: Number(row?.total_cost) || 0,
    })),
  };
};

export const toLoanLedgerData = (opts: {
  rows: any[];
  employee?: any;
  from: string;
  to: string;
  dateText?: (value: string) => string;
}): DocumentData => {
  const rows = opts.rows ?? [];
  const sum = (key: string) => rows.reduce((total, row) => total + (Number(row?.[key]) || 0), 0);

  return {
    basic: {
      report_period: period(opts.from, opts.to),
      ll_employee: opts.employee?.name || '',
      ll_designation: opts.employee?.designation_name || '',
      __foot: { ll_received: sum('received_amt'), ll_payment: sum('payment_amt') },
    },
    products: rows.map((row, index) => ({
      // The opening row comes with sl 0; LoanLedgerPrint leaves it blank.
      sl: row?.sl === 0 || row?.sl === '0' ? '' : row?.sl ?? index + 1,
      ll_vr_date: row?.vr_date ? (opts.dateText ? opts.dateText(row.vr_date) : row.vr_date) : '',
      ll_vr_no: row?.vr_no || '',
      ll_remarks: row?.remarks || '',
      ll_received: Number(row?.received_amt) || 0,
      ll_payment: Number(row?.payment_amt) || 0,
      ll_installment: Number(row?.installment) > 0 ? String(row.installment) : '',
    })),
  };
};

export const toFestivalBonusData = (opts: {
  rows: any[];
  year?: string;
  bonusTitle?: string;
  paymentMonth?: string;
  monthText?: (value: string) => string;
}): DocumentData => {
  const rows = opts.rows ?? [];
  const sum = (key: string) => rows.reduce((total, row) => total + (Number(row?.[key]) || 0), 0);

  return {
    basic: {
      fb_year: opts.year || '',
      fb_bonus_title: opts.bonusTitle || '',
      fb_payment_month: opts.paymentMonth || '',
      __foot: {
        fb_employees: sum('total_employee'),
        fb_bonus: sum('bonus_amount'),
        fb_paid: sum('payment_amount'),
        fb_due: sum('bonus_amount') - sum('payment_amount'),
      },
    },
    products: rows.map((row, index) => {
      const bonus = Number(row?.bonus_amount) || 0;
      const paid = Number(row?.payment_amount) || 0;
      return {
        sl: row?.serial_no ?? index + 1,
        fb_branch: row?.branch_name || row?.main_trx?.branch?.name || '',
        fb_title: row?.bonus_title || '',
        fb_month: row?.payment_month ? (opts.monthText ? opts.monthText(row.payment_month) : row.payment_month) : '',
        fb_employees: Number(row?.total_employee) || 0,
        fb_bonus: bonus,
        fb_paid: paid,
        fb_due: bonus - paid,
        fb_vr_no: row?.vr_no || '',
        fb_vr_date: row?.vr_date || '',
      };
    }),
  };
};

export const toAttendanceSummaryData = (opts: {
  groupLabel: string;
  groupByLabel?: string;
  period: string;
  rows: { label: string; [key: string]: any }[];
}): DocumentData => {
  const rows = opts.rows ?? [];
  const keys = ['employees', 'present', 'late', 'early_out', 'half_day', 'absent', 'leave', 'holiday', 'overtime_minutes'];
  const foot = Object.fromEntries(keys.map((key) => [`att_${key}`, rows.reduce((sum, row) => sum + (Number(row?.[key]) || 0), 0)]));

  return {
    basic: { report_period: opts.period, att_group_by: opts.groupByLabel || '', __foot: foot },
    products: rows.map((row, index) => ({
      sl: index + 1,
      att_group: row.label || '',
      att_employees: Number(row?.employees) || 0,
      att_present: Number(row?.present) || 0,
      att_late: Number(row?.late) || 0,
      att_early_out: Number(row?.early_out) || 0,
      att_half_day: Number(row?.half_day) || 0,
      att_absent: Number(row?.absent) || 0,
      att_leave: Number(row?.leave) || 0,
      att_holiday: Number(row?.holiday) || 0,
      att_overtime: Number(row?.overtime_minutes) || 0,
    })),
  };
};

export const toAttendanceMonthlyData = (opts: {
  rows: any[];
  monthLabel: string;
  period: string;
}): DocumentData => {
  const rows = opts.rows ?? [];
  const map: [string, string][] = [
    ['present_days', 'am_present'],
    ['paid_leave_days', 'am_paid_leave'],
    ['unpaid_leave_days', 'am_unpaid_leave'],
    ['absent_days', 'am_absent'],
    ['late_count', 'am_late'],
    ['early_out_count', 'am_early_out'],
    ['half_days', 'am_half_day'],
    ['payable_days', 'am_payable'],
    ['deduction_days', 'am_deduction'],
  ];
  const foot = Object.fromEntries(
    map.map(([source, key]) => [key, rows.reduce((sum, row) => sum + (Number(row?.[source]) || 0), 0)]),
  );

  return {
    basic: { am_month: opts.monthLabel, report_period: opts.period, __foot: foot },
    products: rows.map((row, index) => ({
      sl: index + 1,
      am_employee: row?.employee_name || '-',
      am_present: Number(row?.present_days) || 0,
      am_paid_leave: Number(row?.paid_leave_days) || 0,
      am_unpaid_leave: Number(row?.unpaid_leave_days) || 0,
      am_absent: Number(row?.absent_days) || 0,
      am_late: Number(row?.late_count) || 0,
      am_early_out: Number(row?.early_out_count) || 0,
      am_half_day: Number(row?.half_days) || 0,
      am_payable: Number(row?.payable_days) || 0,
      am_deduction: Number(row?.deduction_days) || 0,
    })),
  };
};

export const toEmployeeListData = (opts: {
  rows: any[];
  branchName?: string;
  groupName?: (row: any) => string;
  mobileText?: (value: string) => string;
}): DocumentData => ({
  basic: { emp_branch: opts.branchName || '', emp_count: (opts.rows ?? []).length },
  // Read as EmployeePrint reads them: `serial` is the list's own number and
  // `employee_serial` the salary serial; `designation` is an id, the words are
  // `designation_name`; the Project column is the branch.
  products: (opts.rows ?? []).map((row, index) => ({
    sl: row?.serial ?? index + 1,
    emp_serial: row?.employee_serial || '',
    emp_name: row?.name || '',
    emp_designation: row?.designation_name || '',
    emp_department: row?.department_name || '',
    emp_grade: row?.grade_name || '',
    emp_mobile: row?.mobile ? (opts.mobileText ? opts.mobileText(row.mobile) : row.mobile) : '',
    emp_project: opts.groupName ? opts.groupName(row) : row?.branch_name || '',
  })),
});
