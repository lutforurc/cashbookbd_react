/**
 * The figures behind the yearly salary prints, as the server added them up
 * from what each month's sheet froze.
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
  department: string;
  departmentLocal: string;
  /** Festival bonus by month. */
  bonus: ({ amount: number; paid: number } | undefined)[];
  /** Loan still owed on 1 January. */
  loanOpening: number;
  loans: ({ taken: number; recovered: number } | undefined)[];
};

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

const byMonth = (months: any) => Array.from({ length: 12 }, (_, index) => months?.[index + 1]);

/** `salary-sheet-yearly` sends months keyed 1..12; the prints want a list. */
export const toYearEmployees = (data: unknown): YearEmployee[] =>
  (Array.isArray(data) ? data : []).map((person: any) => ({
    ...person,
    serial: num(person.serial),
    months: byMonth(person.months),
    bonus: byMonth(person.bonus),
    loans: byMonth(person.loans),
    loanOpening: num(person.loanOpening),
  }));

/**
 * A department's cost by month: gross salary (overtime sheets included) and
 * festival bonus. Employees with no department come last, under ''.
 */
export const departmentCosts = (employees: YearEmployee[], local: boolean) => {
  const groups = new Map<string, { name: string; employees: number; months: number[] }>();
  employees.forEach((person) => {
    const name = (local && person.departmentLocal) || person.department;
    const group = groups.get(name) ?? { name, employees: 0, months: new Array(12).fill(0) };
    group.employees += 1;
    group.months.forEach((_, month) => {
      group.months[month] += num(person.months[month]?.gross) + num(person.bonus[month]?.amount);
    });
    groups.set(name, group);
  });
  return Array.from(groups.values()).sort(
    (a, b) => Number(!a.name) - Number(!b.name) || a.name.localeCompare(b.name),
  );
};

/** One employee's year: salary, bonus and loan side by side, a row a month. */
export const accountRows = (person: YearEmployee) => {
  let balance = person.loanOpening;
  return Array.from({ length: 12 }, (_, month) => {
    const salary = num(person.months[month]?.net);
    const salaryPaid = num(person.months[month]?.paid);
    const bonus = num(person.bonus[month]?.amount);
    const bonusPaid = num(person.bonus[month]?.paid);
    const taken = num(person.loans[month]?.taken);
    const recovered = num(person.loans[month]?.recovered);
    balance += taken - recovered;
    return {
      salary, salaryPaid, bonus, bonusPaid,
      due: salary - salaryPaid + bonus - bonusPaid,
      taken, recovered, balance,
    };
  });
};
