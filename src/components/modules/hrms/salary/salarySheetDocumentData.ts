import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { toLocalMonth } from '../../../../i18n/mapper';

const num = (value: any) => Number(value) || 0;

/**
 * Deduction heads the salary sheet already gives a column of their own. Any
 * other deduction line (a head on the employee's salary revision) gets a
 * column of its own on Generate and on the print.
 */
export const FIXED_DEDUCTION_CODES = new Set([
  'loan_deduction',
  'attendance_deduction',
  'revenue_stamp',
  'other_deduction',
  'others_deduction',
]);

const parseHistory = (history: any) => {
  if (!history) return {};
  if (typeof history === 'object') return history;
  try {
    return JSON.parse(history) ?? {};
  } catch {
    return {};
  }
};

/** "112026" -> "November 2026". */
const monthLabel = (paymentMonth: any, local: boolean) => {
  const text = String(paymentMonth ?? '').padStart(6, '0');
  const month = Number(text.slice(0, 2));
  const year = Number(text.slice(2));
  if (!month || !year) return '';
  if (local) return toLocalMonth(new Date(year, month - 1, 1), 'bn');
  return new Date(year, month - 1, 1).toLocaleString('en', { month: 'long' }) + ' ' + year;
};

/**
 * The salary sheet's rows as the Print Designer's document. Every pay head the
 * row carries is its own key by code, so a head the catalogue does not list
 * still prints through "Own format" -- {mobile_bill}.
 */
export const toSalarySheetDocumentData = ({
  rows,
  local,
  branchName,
  vrNo,
  vrDate,
}: {
  rows: any[];
  local: boolean;
  branchName?: string;
  vrNo?: string | number;
  vrDate?: string;
}): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];

  const products = list.map((row, index) => {
    const h = parseHistory(row?.history);
    const name = (local && row?.employee?.name_local) || h.name || '';
    const designation = (local && h.designation_name_local) || h.designation_name || '';
    const heads: Record<string, number> = {};
    (row?.components || []).forEach((line: any) => {
      if (line?.component_code) heads[line.component_code] = num(line.amount);
    });

    return {
      ...heads,
      sl: h.serial_no ?? index + 1,
      name_designation: [name, designation],
      name,
      designation,
      card_no: h.card_no ?? '',
      grade: h.grade ?? row?.grade ?? '',
      month_days: num(row?.month_days ?? h.month_days),
      working_days: num(h.working_days),
      // Frozen with the sheet in history.day_counts; an older sheet has none.
      present_days: num(h.day_counts?.present),
      absent_days: num(h.day_counts?.absent ?? row?.attendance_absent_days),
      leave_days:
        num(h.day_counts?.paid_leave) + num(h.day_counts?.unpaid_leave) ||
        Object.values(h.day_counts?.leave_by_type || {}).reduce((sum: number, n: any) => sum + num(n), 0),
      holiday_days: num(h.day_counts?.weekly_holiday) + num(h.day_counts?.holiday),
      // Overtime worked and its hourly rate, frozen with the sheet.
      ot_hours: Math.round((num(h.overtime_minutes ?? row?.overtime_minutes) / 60) * 100) / 100,
      ot_rate: num(h.ot_rate ?? row?.ot_rate),
      basic: heads.basic ?? num(row?.basic_salary),
      gross: num(row?.gross ?? row?.gross_salary),
      loan_deduction: num(row?.loan_deduction),
      attendance_deduction: num(row?.attendance_deduction_amount),
      revenue_stamp: heads.revenue_stamp ?? 0,
      net_salary: num(row?.net_salary),
      // Everything taken off: what the sheet's gross and net disagree by.
      total_deduction: num(row?.total_deduction) || Math.max(0, num(row?.gross ?? row?.gross_salary) - num(row?.net_salary)),
      paid: num(row?.payment_amount),
      payment_vr_no: String(row?.vr_no ?? ''),
      signature: '',
    };
  });

  return {
    basic: {
      salary_month: monthLabel(list[0]?.payment_month, local),
      vr_no: vrNo ?? '',
      vr_date: vrDate ?? '',
      employee_count: products.length,
      total_gross: products.reduce((sum, row) => sum + row.gross, 0),
      total_net: products.reduce((sum, row) => sum + row.net_salary, 0),
      branch_name: branchName ?? '',
    },
    products,
  };
};
