/**
 * The figures behind the three yearly salary prints. Nothing is recomputed:
 * every amount is what a month's sheet froze, only added up.
 */

export type YearMonthFigures = {
  gross: number;
  overtime: number;
  loan: number;
  attendance: number;
  net: number;
  paid: number;
};

export type YearEmployee = {
  key: string;
  serial: number;
  name: string;
  nameLocal: string;
  designation: string;
  designationLocal: string;
  cardNo: string;
  mobile: string;
  address: string;
  /** By month, 0 = January. A month with no sheet has no entry. */
  months: (YearMonthFigures | undefined)[];
};

/** One sheet of the year as `salary-sheet-print` returns it. */
export type YearSheet = { paymentMonth: string; rows: any[] };

const num = (value: unknown) => Number(value) || 0;

export const emptyFigures = (): YearMonthFigures => ({
  gross: 0, overtime: 0, loan: 0, attendance: 0, net: 0, paid: 0,
});

export const addFigures = (into: YearMonthFigures, from?: YearMonthFigures) => {
  if (from) {
    (Object.keys(into) as (keyof YearMonthFigures)[]).forEach((key) => {
      into[key] += from[key];
    });
  }
  return into;
};

/** "052026" -> 4. Null when the value is not a payment month. */
export const monthIndexOf = (paymentMonth: unknown) => {
  const month = Number(String(paymentMonth ?? '').slice(0, 2));
  return month >= 1 && month <= 12 ? month - 1 : null;
};

export const yearOf = (paymentMonth: unknown) => String(paymentMonth ?? '').slice(2, 6);

const historyOf = (history: unknown): any => {
  if (!history) return {};
  if (typeof history !== 'string') return history;
  try {
    return JSON.parse(history) || {};
  } catch {
    return {};
  }
};

/** One line per employee over the year, in the order of the sheets' serials. */
export const buildYearEmployees = (sheets: YearSheet[]): YearEmployee[] => {
  const people = new Map<string, YearEmployee>();
  // Oldest first, so the designation and card number left are the latest ones.
  const ordered = [...sheets].sort((a, b) => String(a.paymentMonth).localeCompare(String(b.paymentMonth)));

  ordered.forEach(({ paymentMonth, rows }) => {
    const month = monthIndexOf(paymentMonth);
    if (month === null) return;

    rows.forEach((row) => {
      const history = historyOf(row.history);
      const key = String(row.employee_id ?? history.name ?? row.id);
      const person = people.get(key) ?? {
        key, serial: 0, name: '', nameLocal: '', designation: '',
        designationLocal: '', cardNo: '', mobile: '', address: '', months: new Array(12).fill(undefined),
      };

      person.serial = num(history.serial_no) || person.serial;
      person.name = history.name || row.employee_name || person.name;
      person.nameLocal = row.employee?.name_local || person.nameLocal;
      person.designation = history.designation_name || person.designation;
      person.designationLocal = history.designation_name_local || person.designationLocal;
      person.cardNo = history.card_no || person.cardNo;
      person.mobile = row.employee?.mobile || person.mobile;
      person.address = row.employee?.present_address || person.address;

      const isOvertime = row.note === 'salary_sheet_type:overtime';
      person.months[month] = addFigures(person.months[month] ?? emptyFigures(), {
        gross: num(row.gross_salary),
        overtime: isOvertime ? num(row.gross_salary) : num(row.overtime_amount),
        loan: num(row.loan_deduction),
        attendance: num(row.attendance_deduction_amount),
        net: num(row.net_salary),
        paid: num(row.payment_amount),
      });
      people.set(key, person);
    });
  });

  return Array.from(people.values()).sort((a, b) => a.serial - b.serial || a.name.localeCompare(b.name));
};
