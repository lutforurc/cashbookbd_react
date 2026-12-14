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

/** `salary-sheet-yearly` sends months keyed 1..12; the prints want a list. */
export const toYearEmployees = (data: unknown): YearEmployee[] =>
  (Array.isArray(data) ? data : []).map((person: any) => ({
    ...person,
    serial: num(person.serial),
    months: Array.from({ length: 12 }, (_, index) => person.months?.[index + 1]),
  }));
