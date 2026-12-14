import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import type { DocType } from '../../../utils/print-designer/printTemplate';
import { toLocalMonth } from '../../../../i18n/mapper';
import { accountRows, addFigures, departmentCosts, emptyFigures, monthIndexOf, YearEmployee, YearMonthFigures } from './yearlySalaryData';
import type { YearlyPrintKind } from './YearlySalaryPrint';

/** The yearly prints as the Print Designer's documents. */
export const YEARLY_DOC_TYPES: Record<YearlyPrintKind, DocType> = {
  employee: 'salary_year_employee',
  month: 'salary_year_month',
  statement: 'salary_statement',
  department: 'salary_year_department',
  account: 'salary_year_account',
};

const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const monthName = (index: number, local: boolean) => {
  const date = new Date(2000, index, 1);
  return local
    ? String(toLocalMonth(date, 'bn')).split(/[ ,]+/)[0]
    : date.toLocaleString('en', { month: 'long' });
};

const amounts = (f: YearMonthFigures) => ({
  y_gross: f.gross,
  y_ot: f.overtime,
  y_loan: f.loan,
  y_att: f.attendance,
  y_other: Math.round((f.gross - f.loan - f.attendance - f.net) * 100) / 100,
  y_net: f.net,
  y_paid: f.paid,
  y_due: f.net - f.paid,
});

const who = (person: YearEmployee, local: boolean) => ({
  name: (local && person.nameLocal) || person.name,
  designation: (local && person.designationLocal) || person.designation,
});

/** The Total row: the paper's table foots only what it is handed. */
const footOf = (rows: Record<string, any>[]) =>
  Object.fromEntries(
    Object.keys(rows[0] ?? {})
      .filter((key) => key.startsWith('y_') && key !== 'y_month' && key !== 'y_employees')
      .map((key) => [key, rows.reduce((total, row) => total + (Number(row[key]) || 0), 0)]),
  );

/** One document for the two sheets, one per employee for the statement. */
export const toYearlyDocuments = ({
  kind,
  year,
  local,
  branchName,
  sheetList,
  employees,
}: {
  kind: YearlyPrintKind;
  year: string;
  local: boolean;
  branchName?: string;
  sheetList: any[];
  employees: YearEmployee[];
}): DocumentData[] => {
  const basic = { salary_year: year, branch_name: branchName ?? '' };

  if (kind === 'month') {
    const products = MONTH_KEYS.map((_, month) => {
      const sheets = sheetList.filter((row) => monthIndexOf(row.payment_month) === month);
      const sum = (key: string) => sheets.reduce((total, row) => total + (Number(row[key]) || 0), 0);
      return {
        y_month: monthName(month, local),
        y_employees: sum('total_employee') || '',
        y_gross: sum('gross_salary'),
        y_ot: sum('overtime_amount'),
        y_bonus: employees.reduce((total, person) => total + (person.bonus[month]?.amount ?? 0), 0),
        y_loan: sum('total_deduction'),
        y_net: sum('net_salary'),
        y_paid: sum('payment_amount'),
        y_due: sum('net_salary') - sum('payment_amount'),
      };
    });
    return [{ basic: { ...basic, __foot: footOf(products) }, products }];
  }

  if (kind === 'department') {
    const products = departmentCosts(employees, local).map((group) => ({
      y_department: group.name || (local ? 'বিভাগ নেই' : 'No Department'),
      y_employees: group.employees,
      ...Object.fromEntries(MONTH_KEYS.map((key, month) => [`y_${key}`, group.months[month]])),
      y_total: group.months.reduce((a, b) => a + b, 0),
    }));
    return [{ basic: { ...basic, employee_count: employees.length, __foot: footOf(products) }, products }];
  }

  if (kind === 'account') {
    return employees.map((person) => {
      const { name, designation } = who(person, local);
      const rows = accountRows(person);
      const products = rows.map((row, month) => ({
        y_month: monthName(month, local),
        y_net: row.salary,
        y_paid: row.salaryPaid,
        y_bonus: row.bonus,
        y_bonus_paid: row.bonusPaid,
        y_due: row.due,
        y_taken: row.taken,
        y_recovered: row.recovered,
        y_balance: row.balance,
      }));
      return {
        basic: {
          ...basic,
          // A balance is carried, not added up.
          __foot: { ...footOf(products), y_balance: rows[11].balance },
          emp_name: name,
          emp_designation: designation,
          emp_mobile: person.mobile,
          emp_address: person.address,
          emp_card_no: person.cardNo,
          loan_opening: person.loanOpening,
          loan_closing: rows[11].balance,
        },
        products,
      };
    });
  }

  if (kind === 'employee') {
    const products = employees.map((person, index) => ({
      sl: index + 1,
      ...who(person, local),
      mobile: person.mobile,
      address: person.address,
      card_no: person.cardNo,
      ...Object.fromEntries(MONTH_KEYS.map((key, month) => [`y_${key}`, person.months[month]?.net ?? 0])),
      y_total: person.months.reduce((total, f) => total + (f?.net ?? 0), 0),
    }));
    return [{
      basic: {
        ...basic,
        employee_count: products.length,
        __foot: footOf(products),
        total_net: products.reduce((total, row) => total + row.y_total, 0),
      },
      products,
    }];
  }

  return employees.map((person) => {
    const { name, designation } = who(person, local);
    const products = MONTH_KEYS.map((_, month) => ({
      y_month: monthName(month, local),
      ...amounts(person.months[month] ?? addFigures(emptyFigures())),
    }));
    return {
      basic: {
        ...basic,
        __foot: footOf(products),
        emp_name: name,
        emp_designation: designation,
        emp_mobile: person.mobile,
        emp_address: person.address,
        emp_card_no: person.cardNo,
        total_net: person.months.reduce((total, f) => total + (f?.net ?? 0), 0),
      },
      products,
    };
  });
};
