/**
 * The Monthly Wage Sheet ("মাসিক বেতন শীট") -- the customer's own A4 landscape
 * paper, six workers to a page, every figure a worker is paid by.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see listPaperKit.ts. The rows
 * come from POST salary-wage-sheet (WageSheetController); day counts, hours and
 * the rate are handed over as text so they print as written ("8.5", "64.42"),
 * and only the money columns are numeric, which is what the Total row foots.
 *
 * The tenant can rearrange, rename and re-size every column from Settings ->
 * Paper Layout; this is the starting point.
 */
import type { Band, FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import thousandSeparator from '../../utils-functions/thousandSeparator';
import type { DocumentData } from '../DocumentPrint';

export const WAGE_SHEET_INFO_FIELDS: FieldDef[] = [
  { key: 'salary_month', name: 'Salary Month', group: 'voucher' },
  { key: 'payment_date', name: 'Payment Date', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'department_name', name: 'Department', group: 'voucher' },
  { key: 'employee_count', name: 'Number of Employees', group: 'total', numeric: true },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

const text = (key: string, name: string): FieldDef => ({ key, name, group: 'line' });
/** Money figures print as text ("6,700", zero as "0", as on the customer's sheet); the Total row is handed over in `__foot`. */
const money = (key: string, name: string): FieldDef => ({ key, name, group: 'line' });

/** A wage figure as written: the app's thousandSeparator, like every report. */
export const wageMoney = (value: any): string =>
  Number(value) ? Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '-';

export const WAGE_SHEET_LINE_FIELDS: FieldDef[] = [
  text('sl', 'Sl. No.'),
  text('name', 'Name'),
  text('card_no', 'Card No'),
  text('designation', 'Designation'),
  // The tenant's own wording of a cell: "{name}" on one line, "{designation}" under it ...
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
  text('grade', 'Grade'),
  text('joining_date', 'Joining Date'),
  text('date_of_birth', 'Date of Birth'),
  money('basic', 'Basic'),
  money('house_rent', 'House Rent'),
  money('food', 'Food Allowance'),
  money('medical', 'Medical Allowance'),
  money('transport', 'Transport Allowance'),
  money('total_salary', 'Total Salary'),
  text('month_days', 'Days in Month'),
  text('working_days', 'Working Days'),
  text('weekly_holiday', 'Weekly Holiday'),
  text('festival_holiday', 'Festival Holiday'),
  text('present_days', 'Present Days'),
  text('casual_leave', 'Casual Leave'),
  text('sick_leave', 'Sick Leave'),
  text('earned_leave', 'Earned Leave'),
  text('absent_days', 'Absent Days'),
  text('late_days', 'Late Days'),
  text('ot_hours', 'OT Hours'),
  text('ot_rate', 'OT Rate'),
  money('attendance_bonus', 'Attendance Bonus'),
  money('ot_amount', 'OT Amount'),
  money('present_pay', 'Present Pay'),
  money('leave_pay', 'Leave Pay'),
  money('total_earning', 'Total Earning'),
  money('absence_deduction', 'Absence Deduction'),
  money('arrear', 'Arrear'),
  money('other_amount', 'Other'),
  money('advance', 'Advance'),
  money('revenue_stamp', 'Revenue Stamp'),
  money('payable', 'Net Payable Wage'),
  text('signature', 'Signature (blank)'),
];

const G_INFO = 'প্রাথমিক তথ্যাবলী';
const G_PAY = 'বেতনের তথ্য';
const G_MONTH = 'মাস';
const G_ATT = 'হাজিরা এবং ওভার টাইম';
const G_TOTAL = 'সর্বমোট বেতন';
const G_CUT = 'কর্তন';

/** A narrow figure column: heading and figures both read bottom to top, as on the paper. */
const narrow = (field: string, label: string, width: number, group?: string, align: 'center' | 'right' = 'center'): TableColumn => ({
  field,
  label,
  width,
  align,
  vertical: true,
  verticalText: true,
  ...(group ? { group } : {}),
});

export const wageSheetColumns = (): TableColumn[] => [
  { field: 'sl', label: 'ক্রমিক নং', width: 3, align: 'center', group: G_INFO },
  // Name, designation and card no, one to a line: the tenant rewrites the pattern in Paper Layout.
  { field: 'own_format', label: 'নাম', width: 13, align: 'left', group: G_INFO, pattern: '{name}\n{designation}\n{card_no}' },
  narrow('grade', 'গ্রেড', 2, G_INFO),
  narrow('joining_date', 'যোগঃ তাং', 2, G_INFO),
  narrow('date_of_birth', 'জন্ম তারিখ', 2, G_INFO),

  narrow('basic', 'মূল মজুরী', 2.6, G_PAY, 'right'),
  narrow('house_rent', 'বাড়ি ভাড়া', 2.6, G_PAY, 'right'),
  narrow('food', 'খাদ্য ভাতা', 2.6, G_PAY, 'right'),
  narrow('medical', 'চিকিৎসা ভাতা', 2.6, G_PAY, 'right'),
  narrow('transport', 'যাতায়াত ভাতা', 2.6, G_PAY, 'right'),
  narrow('total_salary', 'মোট বেতন', 2.8, G_PAY, 'right'),

  narrow('month_days', 'মাসের দিন', 2, G_MONTH),
  narrow('working_days', 'কর্ম দিবস', 2, G_MONTH),
  narrow('weekly_holiday', 'সাপ্তাহিক ছুটি', 2, G_MONTH),
  narrow('festival_holiday', 'উৎসব ছুটি', 2, G_MONTH),

  narrow('present_days', 'উপস্থিতি দিন', 2, G_ATT),
  narrow('casual_leave', 'নৈমিত্তিক ছুটি', 2, G_ATT),
  narrow('sick_leave', 'অসুস্থতা ছুটি', 2, G_ATT),
  narrow('earned_leave', 'অর্জিত ছুটি', 2, G_ATT),
  narrow('absent_days', 'অনুপস্থিতি দিন', 2, G_ATT),
  narrow('late_days', 'বিলম্ব দিন', 2, G_ATT),
  narrow('ot_hours', 'ওটি ঘণ্টা', 2.2, G_ATT),
  narrow('ot_rate', 'ওটি হার', 2.4, G_ATT),

  narrow('attendance_bonus', 'হাজিরা বোনাস', 2.2, undefined, 'right'),

  narrow('ot_amount', 'ওটি টাকা', 2.4, G_TOTAL, 'right'),
  narrow('present_pay', 'উপস্থিতি বেতন', 2.6, G_TOTAL, 'right'),
  narrow('leave_pay', 'ছুটির টাকা', 2.4, G_TOTAL, 'right'),

  { field: 'total_earning', label: 'সর্বমোট উপার্জন', width: 5, align: 'right' },
  { field: 'absence_deduction', label: 'অনুপস্থিতি কর্তন', width: 4, align: 'right' },
  { field: 'arrear', label: 'এরিয়ার পরিমান', width: 3.4, align: 'right' },
  { field: 'other_amount', label: 'অন্যান্য পরিমান', width: 3.4, align: 'right' },
  { field: 'advance', label: 'অগ্রিম', width: 4, align: 'right', group: G_CUT },
  { field: 'revenue_stamp', label: 'রেভিনিউ স্ট্যাম্প', width: 4, align: 'right', group: G_CUT },
  { field: 'payable', label: 'মোট প্রদেয় মজুরী', width: 5.4, align: 'right' },
  { field: 'signature', label: 'স্বাক্ষর', width: 11, align: 'center' },
];

export const wageSheetPaper = (): PrintTemplate => {
  const bands: Band[] = [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'মাসিক বেতন শীট', align: 'center', scale: 1.3, underline: false },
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
        { field: 'salary_month', label: 'মাস' },
        { field: 'department_name', label: 'বিভাগ', hideIfEmpty: true },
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
      totalRowLabel: 'মোট {employee_count} জন',
      columns: wageSheetColumns(),
    },
    {
      id: 'signature',
      type: 'signature',
      show: true,
      space: 38,
      items: [
        { label: 'প্রস্তুতকারী' },
        { label: 'হিসাব বিভাগ' },
        { label: 'এডমিন বিভাগ' },
        { label: 'মানব সম্পদ বিভাগ' },
        { label: 'জিএম(অপারেশন)' },
        { label: 'অনুমোদন কারী' },
      ],
    },
  ];

  return {
    version: 1,
    docType: 'salary_wage_sheet',
    language: 'local',
    orientation: 'landscape',
    pageSize: 'a4',
    fontSize: 9,
    rowsPerPage: 6,
    marginLeft: 6,
    marginRight: 6,
    showFooter: false,
    bands,
  };
};

export const WAGE_SHEET_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Monthly Wage Sheet (new workers)',
    hint: 'The customer’s A4 landscape wage sheet: six workers a page, pay, attendance, overtime, deductions and six signatures.',
    build: wageSheetPaper,
  },
];

const SAMPLE_MONEY = ['basic', 'house_rent', 'food', 'medical', 'transport', 'total_salary', 'attendance_bonus', 'ot_amount', 'present_pay', 'leave_pay', 'total_earning', 'absence_deduction', 'arrear', 'other_amount', 'advance', 'revenue_stamp', 'payable'];

const SAMPLE_ROWS: Record<string, any>[] = [
    {
      sl: 1, name: 'আব্দুল করিম', card_no: '2037', designation: 'জুনিঃ আয়রনম্যান', grade: 'গ্রেড-03',
      joining_date: '08/10/2026', date_of_birth: '12/03/1986',
      basic: 8900, house_rent: 4450, food: 1250, medical: 450, transport: 750, total_salary: 15800,
      month_days: '31', working_days: '27', weekly_holiday: '4', festival_holiday: '0',
      present_days: '19', casual_leave: '0', sick_leave: '0', earned_leave: '0', absent_days: '1', late_days: '2',
      ot_hours: '8.5', ot_rate: '85.58', attendance_bonus: 0, ot_amount: 727, present_pay: 8603, leave_pay: 0,
      total_earning: 12960, absence_deduction: 297, arrear: 0, other_amount: 0, advance: 0, revenue_stamp: 20,
      payable: 12643, signature: '',
    },
  ];

export const WAGE_SHEET_SAMPLE: DocumentData = {
  basic: { salary_month: 'অক্টোবর-২০২৬', payment_date: '07/11/2026', branch_name: 'Head Office', employee_count: 1,
    __foot: { card_no: 1, basic: 8900, house_rent: 4450, food: 1250, medical: 450, transport: 750, total_salary: 15800, ot_hours: 8.5, ot_amount: 727, attendance_bonus: 0, present_pay: 8603, leave_pay: 0, total_earning: 12960, absence_deduction: 297, arrear: 0, other_amount: 0, advance: 0, revenue_stamp: 20, payable: 12643 } },
  products: SAMPLE_ROWS.map((row) => ({
    ...row,
    ...Object.fromEntries(SAMPLE_MONEY.map((key) => [key, wageMoney(row[key])])),
  })),
};


/* ------------------------------------------------------------------ *
 * Monthly Wage Summary: the last page of a department-wise wage sheet -- a line for each
 * department and the grand total of them all. Its own paper, so the tenant lays it out in
 * Paper Layout like the sheet itself.
 * ------------------------------------------------------------------ */

export const WAGE_SUMMARY_LINE_FIELDS: FieldDef[] = [
  text('sl', 'Sl. No.'),
  text('department_name', 'Department'),
  text('employee_count', 'Workers'),
  money('total_salary', 'Gross Wage'),
  money('ot_amount', 'OT Amount'),
  money('total_earning', 'Total Earning'),
  money('absence_deduction', 'Absence Deduction'),
  money('advance', 'Advance'),
  money('revenue_stamp', 'Revenue Stamp'),
  money('payable', 'Net Payable Wage'),
];

export const wageSummaryPaper = (): PrintTemplate => {
  const bands: Band[] = [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'বিভাগভিত্তিক বেতন সারাংশ', align: 'center', scale: 1.3, underline: false },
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
      items: [{ field: 'salary_month', label: 'মাস' }],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'সর্বমোট (সব বিভাগ)',
      columns: [
        { field: 'sl', label: 'ক্রমিক নং', width: 4, align: 'center' },
        { field: 'department_name', label: 'বিভাগ', width: 16, align: 'left' },
        { field: 'employee_count', label: 'জন', width: 5, align: 'center' },
        { field: 'total_salary', label: 'মোট বেতন', width: 10, align: 'right' },
        { field: 'ot_amount', label: 'ওটি টাকা', width: 9, align: 'right' },
        { field: 'total_earning', label: 'সর্বমোট উপার্জন', width: 11, align: 'right' },
        { field: 'absence_deduction', label: 'অনুপস্থিতি কর্তন', width: 10, align: 'right' },
        { field: 'advance', label: 'অগ্রিম', width: 8, align: 'right' },
        { field: 'revenue_stamp', label: 'রেভিনিউ স্ট্যাম্প', width: 8, align: 'right' },
        { field: 'payable', label: 'মোট প্রদেয় মজুরী', width: 11, align: 'right' },
      ],
    },
    {
      id: 'signature',
      type: 'signature',
      show: true,
      space: 38,
      items: [
        { label: 'প্রস্তুতকারী' },
        { label: 'হিসাব বিভাগ' },
        { label: 'মানব সম্পদ বিভাগ' },
        { label: 'অনুমোদন কারী' },
      ],
    },
  ];

  return {
    version: 1,
    docType: 'salary_wage_summary',
    language: 'local',
    orientation: 'landscape',
    pageSize: 'a4',
    fontSize: 11,
    rowsPerPage: 0,
    marginLeft: 8,
    marginRight: 8,
    showFooter: false,
    bands,
  };
};

export const WAGE_SUMMARY_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Monthly Wage Summary (by department)',
    hint: 'One line for each department and the grand total of them all.',
    build: wageSummaryPaper,
  },
];

export const WAGE_SUMMARY_SAMPLE: DocumentData = {
  basic: {
    salary_month: 'অক্টোবর-২০২৬',
    department_name: '',
    __foot: { employee_count: 8, total_salary: 103300, ot_amount: 6654, total_earning: 81790, absence_deduction: 2753, advance: 0, revenue_stamp: 160, payable: 78877 },
  },
  products: [
    { sl: 1, department_name: 'Production', employee_count: 5, total_salary: wageMoney(65800), ot_amount: wageMoney(4914), total_earning: wageMoney(56260), absence_deduction: wageMoney(743), advance: wageMoney(0), revenue_stamp: wageMoney(100), payable: wageMoney(55417) },
    { sl: 2, department_name: 'Quality Control', employee_count: 2, total_salary: wageMoney(25000), ot_amount: wageMoney(838), total_earning: wageMoney(15757), absence_deduction: wageMoney(2010), advance: wageMoney(0), revenue_stamp: wageMoney(40), payable: wageMoney(13707) },
    { sl: 3, department_name: 'Admin and Store', employee_count: 1, total_salary: wageMoney(12500), ot_amount: wageMoney(902), total_earning: wageMoney(9773), absence_deduction: wageMoney(0), advance: wageMoney(0), revenue_stamp: wageMoney(20), payable: wageMoney(9753) },
  ],
};
