import React from 'react';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import { PrintBranch } from '../../../utils/utils-functions/printBranch';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { formatPaymentMonth } from '../../../utils/utils-functions/formatDate';
import { rl } from '../../../../i18n/reportLabel';
import { toLocalMonth } from '../../../../i18n/mapper';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import i18n from '../../../../i18n';
import { accountRows, addFigures, departmentCosts, emptyFigures, monthIndexOf, YearEmployee } from './yearlySalaryData';

export type YearlyPrintKind = 'employee' | 'month' | 'statement' | 'department' | 'account';

type Props = {
  kind: YearlyPrintKind;
  year: string;
  fontSize: number;
  branch?: PrintBranch;
  /** The screen's own list, one row per sheet: the month summary reads it. */
  sheetList: any[];
  /** One line per employee: the other two prints read it. */
  employees: YearEmployee[];
};

const show = (value: number) => (value ? thousandSeparator(value) : '-');

/** "January", or "জানুয়ারি" on a Bangla sheet. */
const monthName = (index: number, year: string) =>
  String(toLocalMonth(formatPaymentMonth(`${String(index + 1).padStart(2, '0')}${year}`), i18n.language))
    .split(/[ ,]+/)[0];

const MONTHS = Array.from({ length: 12 }, (_, index) => index);

const Heading = ({ title, year, branch }: { title: string; year: string; branch?: PrintBranch }) => (
  <>
    <PadPrinting branch={branch} />
    <h1 className="text-center text-xl font-bold">{rl(title)}</h1>
    <div className="mb-1 text-center text-sm">
      {rl('Year')}: <span className="font-semibold">{year}</span>
    </div>
  </>
);

const nameOf = (person: YearEmployee) =>
  (i18n.language !== 'en' && person.nameLocal) || person.name || '-';
const designationOf = (person: YearEmployee) =>
  (i18n.language !== 'en' && person.designationLocal) || person.designation || '';

/** Employee-wise: the year on one line each, a column a month. */
const EmployeeSheet = ({ year, fontSize, branch, employees }: Props) => {
  const cell: React.CSSProperties = { fontSize, textAlign: 'right' };
  const monthTotals = MONTHS.map((month) =>
    employees.reduce((total, person) => total + (person.months[month]?.net ?? 0), 0));
  const yearNet = (person: YearEmployee) =>
    person.months.reduce((total, figures) => total + (figures?.net ?? 0), 0);

  return (
    <>
      <Heading title="Yearly Salary Sheet" year={year} branch={branch} />
      <table>
        <thead>
          <tr>
            <th style={{ fontSize, width: '1%', whiteSpace: 'nowrap', textAlign: 'center' }}>#</th>
            <th style={{ fontSize, textAlign: 'left' }}>{rl('Name and Designation')}</th>
            {MONTHS.map((month) => (
              <th key={month} style={{ fontSize }}>
                {i18n.language === 'en' ? monthName(month, year).slice(0, 3) : monthName(month, year)}
              </th>
            ))}
            <th style={{ fontSize }}>{rl('Total')}</th>
          </tr>
        </thead>
        <tbody>
          {employees.map((person, index) => (
            <tr key={person.key}>
              <td style={{ fontSize, width: '1%', whiteSpace: 'nowrap', textAlign: 'center' }}>{index + 1}</td>
              <td style={{ fontSize }}>
                <span className="block leading-tight">{nameOf(person)}</span>
                {person.mobile ? <span className="block leading-tight">{person.mobile}</span> : null}
                {person.address ? <span className="block leading-tight">{person.address}</span> : null}
                <span className="block leading-tight">{designationOf(person)}</span>
              </td>
              {MONTHS.map((month) => (
                <td key={month} style={cell}>{show(person.months[month]?.net ?? 0)}</td>
              ))}
              <td style={{ ...cell, fontWeight: 700 }}>{show(yearNet(person))}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td colSpan={2} style={cell}>{rl('Grand Total')}</td>
            {monthTotals.map((value, month) => <td key={month} style={cell}>{show(value)}</td>)}
            <td style={cell}>{show(monthTotals.reduce((a, b) => a + b, 0))}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
};

/** Month-wise: the list on the screen, the year's twelve months on one page. */
const MonthSheet = ({ year, fontSize, branch, sheetList, employees }: Props) => {
  const columns = ['Employees', 'Gross Salary', 'OT Amount', 'Bonus', 'Loan Ded.', 'Net Salary', 'Payment Amount', 'Due'];
  const cell: React.CSSProperties = { fontSize, textAlign: 'right' };

  const rows = MONTHS.map((month) => {
    const sheets = sheetList.filter((row) => monthIndexOf(row.payment_month) === month);
    const sum = (key: string) => sheets.reduce((total, row) => total + (Number(row[key]) || 0), 0);
    const net = sum('net_salary');
    const paid = sum('payment_amount');
    const bonus = employees.reduce((total, person) => total + (Number(person.bonus[month]?.amount) || 0), 0);
    return [sum('total_employee'), sum('gross_salary'), sum('overtime_amount'), bonus, sum('total_deduction'), net, paid, net - paid];
  });
  // Head counts of different months are not added: the same people each month.
  const totals = columns.map((_, column) =>
    column === 0 ? 0 : rows.reduce((total, row) => total + row[column], 0));

  return (
    <>
      <Heading title="Yearly Salary Summary" year={year} branch={branch} />
      <table>
        <thead>
          <tr>
            <th style={{ fontSize, textAlign: 'left' }}>{rl('Month')}</th>
            {columns.map((label) => <th key={label} style={{ fontSize }}>{rl(label)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, month) => (
            <tr key={month}>
              <td style={{ fontSize }}>{monthName(month, year)}</td>
              {row.map((value, column) => <td key={column} style={cell}>{show(value)}</td>)}
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td style={{ fontSize }}>{rl('Grand Total')}</td>
            {totals.map((value, column) => <td key={column} style={cell}>{show(value)}</td>)}
          </tr>
        </tbody>
      </table>
    </>
  );
};

/** One employee's year, month by month; a page for each employee. */
const Statement = ({ person, year, fontSize, branch }: { person: YearEmployee; year: string; fontSize: number; branch?: PrintBranch }) => {
  const columns = ['Gross Salary', 'OT Amount', 'Loan Ded.', 'Att. Ded', 'Other Ded.', 'Net Salary', 'Payment Amount', 'Due'];
  const cell: React.CSSProperties = { fontSize, textAlign: 'right' };
  const total = person.months.reduce(addFigures, emptyFigures());

  // What is left of gross after the two named deductions and net.
  const valuesOf = (f = emptyFigures()) => [
    f.gross, f.overtime, f.loan, f.attendance,
    Math.round((f.gross - f.loan - f.attendance - f.net) * 100) / 100,
    f.net, f.paid, f.net - f.paid,
  ];

  return (
    <>
      <Heading title="Yearly Salary Statement" year={year} branch={branch} />
      <div className="mb-1 flex justify-between text-sm">
        <span>
          {rl('Name')}: <span className="font-semibold">{nameOf(person)}</span>
          {designationOf(person) ? ` (${designationOf(person)})` : ''}
        </span>
        {person.cardNo ? <span>{rl('Card No')}: {person.cardNo}</span> : null}
      </div>
      {person.mobile ? <div className="text-sm">{person.mobile}</div> : null}
      {person.address ? <div className="mb-1 text-sm">{person.address}</div> : null}
      <table>
        <thead>
          <tr>
            <th style={{ fontSize, textAlign: 'left' }}>{rl('Month')}</th>
            {columns.map((label) => <th key={label} style={{ fontSize }}>{rl(label)}</th>)}
          </tr>
        </thead>
        <tbody>
          {MONTHS.map((month) => (
            <tr key={month}>
              <td style={{ fontSize }}>{monthName(month, year)}</td>
              {valuesOf(person.months[month]).map((value, column) => <td key={column} style={cell}>{show(value)}</td>)}
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td style={{ fontSize }}>{rl('Grand Total')}</td>
            {valuesOf(total).map((value, column) => <td key={column} style={cell}>{show(value)}</td>)}
          </tr>
        </tbody>
      </table>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 56, fontSize: 12 }}>
        {['Employee Signature', 'Prepared By', 'Approved By'].map((label) => (
          <div key={label} style={{ width: '25%', textAlign: 'center', borderTop: '1px solid #000', paddingTop: 4 }}>
            {rl(label)}
          </div>
        ))}
      </div>
    </>
  );
};

/** Department-wise: what each department cost, month by month. */
const DepartmentSheet = ({ year, fontSize, branch, employees }: Props) => {
  const cell: React.CSSProperties = { fontSize, textAlign: 'right' };
  const groups = departmentCosts(employees, i18n.language !== 'en');
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const totals = MONTHS.map((month) => sum(groups.map((group) => group.months[month])));

  return (
    <>
      <Heading title="Yearly Department Salary Cost" year={year} branch={branch} />
      <table>
        <thead>
          <tr>
            <th style={{ fontSize, textAlign: 'left' }}>{rl('Department')}</th>
            <th style={{ fontSize }}>{rl('Employees')}</th>
            {MONTHS.map((month) => <th key={month} style={{ fontSize }}>{monthName(month, year)}</th>)}
            <th style={{ fontSize }}>{rl('Total')}</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.name}>
              <td style={{ fontSize }}>{group.name || rl('No Department')}</td>
              <td style={{ fontSize, textAlign: 'center' }}>{group.employees}</td>
              {group.months.map((value, month) => <td key={month} style={cell}>{show(value)}</td>)}
              <td style={{ ...cell, fontWeight: 700 }}>{show(sum(group.months))}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td style={{ fontSize }}>{rl('Grand Total')}</td>
            <td style={{ fontSize, textAlign: 'center' }}>{employees.length}</td>
            {totals.map((value, month) => <td key={month} style={cell}>{show(value)}</td>)}
            <td style={cell}>{show(sum(totals))}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
};

/** One employee's salary, bonus and loan for the year on one page. */
const Account = ({ person, year, fontSize, branch }: { person: YearEmployee; year: string; fontSize: number; branch?: PrintBranch }) => {
  const rows = accountRows(person);
  const keys = ['salary', 'salaryPaid', 'bonus', 'bonusPaid', 'due', 'taken', 'recovered', 'balance'] as const;
  const labels = ['Net Salary', 'Salary Paid', 'Bonus', 'Bonus Paid', 'Due', 'Loan Taken', 'Loan Recovered', 'Loan Balance'];
  const cell: React.CSSProperties = { fontSize, textAlign: 'right' };
  // A balance is carried, not added up: its total is where the year ended.
  const total = (key: (typeof keys)[number]) =>
    key === 'balance' ? rows[11].balance : rows.reduce((sum, row) => sum + row[key], 0);

  return (
    <>
      <Heading title="Employee Yearly Account" year={year} branch={branch} />
      <div className="mb-1 flex justify-between text-sm">
        <span>
          {rl('Name')}: <span className="font-semibold">{nameOf(person)}</span>
          {designationOf(person) ? ` (${designationOf(person)})` : ''}
        </span>
        {person.cardNo ? <span>{rl('Card No')}: {person.cardNo}</span> : null}
      </div>
      {person.mobile ? <div className="text-sm">{person.mobile}</div> : null}
      {person.address ? <div className="text-sm">{person.address}</div> : null}
      <div className="mb-1 text-sm">{rl('Opening Loan')}: {show(person.loanOpening)}</div>
      <table>
        <thead>
          <tr>
            <th style={{ fontSize, textAlign: 'left' }}>{rl('Month')}</th>
            {labels.map((label) => <th key={label} style={{ fontSize }}>{rl(label)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, month) => (
            <tr key={month}>
              <td style={{ fontSize }}>{monthName(month, year)}</td>
              {keys.map((key) => <td key={key} style={cell}>{show(row[key])}</td>)}
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td style={{ fontSize }}>{rl('Grand Total')}</td>
            {keys.map((key) => <td key={key} style={cell}>{show(total(key))}</td>)}
          </tr>
        </tbody>
      </table>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 56, fontSize: 12 }}>
        {['Employee Signature', 'Prepared By', 'Approved By'].map((label) => (
          <div key={label} style={{ width: '25%', textAlign: 'center', borderTop: '1px solid #000', paddingTop: 4 }}>
            {rl(label)}
          </div>
        ))}
      </div>
    </>
  );
};

const YearlySalaryPrint = React.forwardRef<HTMLDivElement, Props>((props, ref) => {
  const digitsRef = React.useRef<HTMLDivElement>(null);
  useLocalDigits(digitsRef, (i18n.language || 'en') !== 'en');
  const { kind, employees } = props;

  return (
    <div ref={ref} className="print-root yearly-salary-print text-gray-900">
      <div ref={digitsRef}>
        <PrintStyles orientation={kind === 'statement' || kind === 'account' ? 'portrait' : 'landscape'} narrowMargins />
        {/* A long year sheet runs on to the next page under a repeated head,
            rather than being held whole or shrunk. */}
        <style>{`
          @media print {
            .yearly-salary-print table { width: 100%; border-collapse: collapse; break-inside: auto; }
            .yearly-salary-print tr { break-inside: avoid; }
            .yearly-salary-print thead { display: table-header-group; background: #f3f3f3; }
            .yearly-salary-print th, .yearly-salary-print td { border: 1px solid #000; padding: 2px 3px; }
          }
        `}</style>

        {kind === 'employee' && <EmployeeSheet {...props} />}
        {kind === 'month' && <MonthSheet {...props} />}
        {kind === 'statement' && employees.map((person, index) => (
          <div key={person.key} style={index < employees.length - 1 ? { breakAfter: 'page' } : undefined}>
            <Statement person={person} year={props.year} fontSize={props.fontSize} branch={props.branch} />
          </div>
        ))}
        {kind === 'department' && <DepartmentSheet {...props} />}
        {kind === 'account' && employees.map((person, index) => (
          <div key={person.key} style={index < employees.length - 1 ? { breakAfter: 'page' } : undefined}>
            <Account person={person} year={props.year} fontSize={props.fontSize} branch={props.branch} />
          </div>
        ))}
        <PrintFooter fixed />
      </div>
    </div>
  );
});

YearlySalaryPrint.displayName = 'YearlySalaryPrint';
export default YearlySalaryPrint;
