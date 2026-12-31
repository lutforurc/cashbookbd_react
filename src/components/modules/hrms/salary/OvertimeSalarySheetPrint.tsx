import React from 'react';
import { payHeadName } from '../payHeadName';
import { rl } from '../../../../i18n/reportLabel';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import { PrintBranch } from '../../../utils/utils-functions/printBranch';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { formatDate, formatPaymentMonth } from '../../../utils/utils-functions/formatDate';
import i18n from '../../../../i18n';
import { toLocalMonth } from '../../../../i18n/mapper';
import { useTranslation } from 'react-i18next';
import { FIXED_DEDUCTION_CODES } from './salarySheetDocumentData';

type EmployeeHistory = {
  serial_no?: number;
  name?: string;
  designation_name?: string;
  month_days?: number | string;
  working_days?: number | string;
  monthly_basic_salary?: number | string;
  basic_salary?: number | string;
  ot_rate?: number | string;
  overtime_minutes?: number | string;
  overtime_amount?: number | string;
};

type EmployeeRow = {
  month_days?: number | string;
  payment_month?: string;
  monthly_basic_salary?: number | string;
  basic_salary?: number;
  gross_salary?: number;
  loan_deduction?: number;
  ot_rate?: number | string;
  overtime_minutes?: number | string;
  overtime_amount?: number | string;
  net_salary?: number;
  history?: string | EmployeeHistory;
  payment_amount?: number;
  vr_no?: string | number;
  /** The frozen pay-head lines (pay-head engine sheets only). */
  components?: { component_code?: string; component_name?: string; component_name_local?: string | null; component_type?: string; amount?: number | string }[];
};

type Props = {
  rows?: EmployeeRow[];
  meta?: any;
  rowsPerPage?: number;
  fontSize?: number;
  branchName?: string;
  /** The branch this sheet belongs to, which may not be the printer's own. */
  printBranch?: PrintBranch;
  vr_no?: string | number;
  vr_date?: string;
};

type Meta = {
  month_id?: string;
  level_name?: string;
  branch_name?: string;
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (!Array.isArray(data)) return [];
  // Zero is "All": one unbroken sheet. Returning [] printed nothing at all.
  if (size <= 0) return [data];
  const chunks: T[][] = [];
  for (let i = 0; i < data.length; i += size) chunks.push(data.slice(i, i + size));
  return chunks;
};

const getHistory = (history?: string | EmployeeHistory): EmployeeHistory => {
  if (!history) return {};
  if (typeof history !== 'string') return history;
  try {
    return JSON.parse(history);
  } catch {
    return {};
  }
};

const getMeta = (meta?: string | Meta): Meta => {
  if (!meta) return {};
  if (typeof meta !== 'string') return meta;

  const raw = meta.trim();
  const jsonPart = raw.startsWith('meta') ? raw.replace(/^meta\s*/i, '') : raw;
  try {
    return JSON.parse(jsonPart);
  } catch {
    return {};
  }
};

const sum = (arr: number[]) => arr.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);

const parseMonthYear = (value?: string | number | null) => {
  if (!value) return null;
  const raw = String(value).trim();
  let month: number | undefined;
  let year: number | undefined;

  if (/^\d{6}$/.test(raw)) {
    month = Number(raw.substring(0, 2));
    year = Number(raw.substring(2));
  } else if (/^\d{2}[-/]\d{4}$/.test(raw)) {
    const parts = raw.split(/[-/]/);
    month = Number(parts[0]);
    year = Number(parts[1]);
  } else if (/^\d{4}[-/]\d{2}$/.test(raw)) {
    const parts = raw.split(/[-/]/);
    year = Number(parts[0]);
    month = Number(parts[1]);
  }

  if (!month || !year || month < 1 || month > 12) return null;
  return { month, year };
};

const getMonthDays = (value?: string | number | null) => {
  const parsed = parseMonthYear(value);
  if (!parsed) return '';
  return new Date(parsed.year, parsed.month, 0).getDate();
};

const resolveMonthDays = (row: EmployeeRow, history: EmployeeHistory, fallbackMonth?: string) => {
  const savedMonthDays = Number(row.month_days || history.month_days || 0);
  if (savedMonthDays > 0) return savedMonthDays;
  return getMonthDays(row.payment_month || fallbackMonth);
};

const resolveMonthlyBasicSalary = (row: EmployeeRow, history: EmployeeHistory, monthDays: number | string) => {
  const savedMonthlyBasic = Number(row.monthly_basic_salary || history.monthly_basic_salary || 0);
  if (savedMonthlyBasic > 0) return savedMonthlyBasic;

  const paidBasic = Number(row.basic_salary || history.basic_salary || 0);
  const workingDays = Number(history.working_days || 0);
  const totalMonthDays = Number(monthDays || 0);

  if (paidBasic <= 0 || workingDays <= 0 || totalMonthDays <= 0) return paidBasic;
  if (workingDays >= totalMonthDays) return paidBasic;
  return Math.ceil((paidBasic / workingDays) * totalMonthDays);
};

const otMinutes = (row: EmployeeRow) => Number(row.overtime_minutes || getHistory(row.history).overtime_minutes || 0);
const otRate = (row: EmployeeRow) => Number(row.ot_rate || getHistory(row.history).ot_rate || 0);
const otAmount = (row: EmployeeRow) => Number(row.overtime_amount || getHistory(row.history).overtime_amount || 0);
const formatOtHours = (minutes: number | string) => (Number(minutes || 0) / 60).toFixed(2);
const headAmount = (row: EmployeeRow, code: string) =>
  Number((row.components || []).find((line) => line.component_code === code)?.amount || 0);

const OvertimeSalarySheetPrint = React.forwardRef<HTMLDivElement, Props>(
  ({ rows, meta, rowsPerPage = 5, fontSize = 10, branchName, printBranch, vr_no, vr_date }, ref) => {
    const { t } = useTranslation();
    const safeRows: EmployeeRow[] = Array.isArray(rows) ? rows : [];
    const pages = chunkRows(safeRows, rowsPerPage);
    const fs = fontSize;
    const lastPageIndex = pages.length - 1;
    const hasMultiplePages = pages.length > 1;
    const metaInfo = getMeta(meta);

    // Head the page with the branch the sheet was generated for, not the
    // printer's own branch — a head-office user can pull any branch's sheet.
    const headerBranch: PrintBranch = {
      ...(printBranch ?? {}),
      name: metaInfo.branch_name || printBranch?.name || branchName,
    };

    const grandMonthlyBasic = sum(safeRows.map((r) => {
      const history = getHistory(r.history);
      return resolveMonthlyBasicSalary(r, history, resolveMonthDays(r, history, metaInfo.month_id));
    }));
    const grandBasic = sum(safeRows.map((r) => Number(r.basic_salary || 0)));
    const grandOtMinutes = sum(safeRows.map(otMinutes));
    const grandOtAmount = sum(safeRows.map(otAmount));
    const grandGross = sum(safeRows.map((r) => Number(r.gross_salary || 0)));
    const grandLoan = sum(safeRows.map((r) => Number(r.loan_deduction || 0)));
    const grandNet = sum(safeRows.map((r) => Number(r.net_salary || 0)));
    const grandPayment = sum(safeRows.map((r) => Number(r.payment_amount || 0)));

    // A deduction head from the salary revision gets its own column, as on the
    // monthly sheet -- same columns on every page, first-seen order.
    const local = i18n.language !== 'en';
    const deductionHeads: { code: string; name: string }[] = [];
    safeRows.forEach((row) =>
      (row.components || []).forEach((line) => {
        const code = line.component_code;
        if (line.component_type !== 'deduction' || !code || FIXED_DEDUCTION_CODES.has(code)) return;
        if (deductionHeads.some((h) => h.code === code)) return;
        deductionHeads.push({ code, name: (local && line.component_name_local) || line.component_name || code });
      }),
    );
    const headTotals = (list: EmployeeRow[]) =>
      deductionHeads.map((head) => (
        <td key={head.code} style={{ textAlign: 'right' }}>{thousandSeparator(sum(list.map((r) => headAmount(r, head.code))))}</td>
      ));

    return (
      <div ref={ref} className="print-root text-gray-900">
        <PrintStyles orientation="landscape" />
        <style>{`
          @media print {
            .print-root { padding: 0 !important; }
            .page-break { page-break-after: always; }
            table { width: 100%; border-collapse: collapse; break-inside: avoid; }
            th, td { border: 1px solid #000; padding: 4px; }
            thead { background: #f3f3f3; }
          }
        `}</style>

        {pages.map((pageRows, pageIndex) => {
          const isLastPage = pageIndex === lastPageIndex;
          const pageMonthlyBasic = sum(pageRows.map((r) => {
            const history = getHistory(r.history);
            return resolveMonthlyBasicSalary(r, history, resolveMonthDays(r, history, metaInfo.month_id));
          }));
          const pageBasic = sum(pageRows.map((r) => Number(r.basic_salary || 0)));
          const pageOtMinutes = sum(pageRows.map(otMinutes));
          const pageOtAmount = sum(pageRows.map(otAmount));
          const pageGross = sum(pageRows.map((r) => Number(r.gross_salary || 0)));
          const pageLoan = sum(pageRows.map((r) => Number(r.loan_deduction || 0)));
          const pageNet = sum(pageRows.map((r) => Number(r.net_salary || 0)));
          const pagePayment = sum(pageRows.map((r) => Number(r.payment_amount || 0)));

          return (
            <React.Fragment key={pageIndex}>
              <PadPrinting branch={headerBranch} />
              <div className="grid grid-cols-3 items-center w-full">
                <span className="justify-self-start text-sm">
                  <span className="font-semibold text-xs!">{rl('Vr. No. & Date:')}</span>
                  <span className="text-xs!"> {vr_no}, {formatDate(vr_date)}</span>
                </span>
                <h1 className="justify-self-center text-xl font-bold text-center">{t('hrmSalary.dailyBasisSheet')}</h1>
                <div />
              </div>
              <div className="flex justify-between">
                <div className="text-sm text-right">
                  <span>{rl('Salary for')}</span> <span className="font-semibold">{metaInfo.level_name}</span>
                </div>
                <div className="text-sm text-right">
                  <span>{rl('Salary for the Month of')} <span className="font-semibold">{toLocalMonth(formatPaymentMonth(metaInfo.month_id), i18n.language) || formatPaymentMonth(metaInfo.month_id)}</span></span>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th style={{ fontSize: fs, width: '1%', whiteSpace: 'nowrap', textAlign: 'center' }}>#</th>
                    <th className="text-left" style={{ fontSize: fs }}>{rl('Name and Designation')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center', width: 60, maxWidth: 60, lineHeight: 1.1 }}>{rl('M. Days')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center', width: 60, maxWidth: 60, lineHeight: 1.1 }}>{rl('W. Days')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('M. Basic')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('Salary')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{t('uiLabel.OT Hr.')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('OT Rate')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('OT Amount')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('Total')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('Loan')}</th>
                    {deductionHeads.map((head) => (
                      <th key={head.code} style={{ fontSize: fs, textAlign: 'center' }}>{payHeadName(head, i18n.language)}</th>
                    ))}
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('Net Salary')}</th>
                    <th style={{ fontSize: fs, textAlign: 'center' }}>{rl('Payment')}</th>
                    <th style={{ fontSize: fs }}>{rl('Signature')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, idx) => {
                    const h = getHistory(row.history);
                    const monthDays = resolveMonthDays(row, h, metaInfo.month_id);
                    const monthlyBasicSalary = resolveMonthlyBasicSalary(row, h, monthDays);
                    return (
                      <tr key={idx}>
                        <td style={{ fontSize: fs, width: '1%', whiteSpace: 'nowrap', textAlign: 'center' }}>{h.serial_no ?? idx + 1}</td>
                        <td style={{ fontSize: fs }}>
                          <span className="block m-0 leading-tight">{(i18n.language !== 'en' && (row as any).employee?.name_local) || h.name || '-'}</span>
                          <span className="block m-0 leading-tight">{h.designation_name || '-'}</span>
                        </td>
                        <td style={{ fontSize: fs, textAlign: 'center', width: 60, maxWidth: 60 }}>{monthDays}</td>
                        <td style={{ fontSize: fs, textAlign: 'center', width: 60, maxWidth: 60 }}>{h.working_days || ''}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(monthlyBasicSalary)}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(row.basic_salary ?? 0)}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{formatOtHours(otMinutes(row))}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(otRate(row))}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(otAmount(row))}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(row.gross_salary ?? 0)}</td>
                        <td style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(row.loan_deduction ?? 0)}</td>
                        {deductionHeads.map((head) => (
                          <td key={head.code} style={{ fontSize: fs, textAlign: 'right' }}>{thousandSeparator(headAmount(row, head.code))}</td>
                        ))}
                        <td style={{ fontSize: fs, textAlign: 'right', fontWeight: 600 }}>{thousandSeparator(row.net_salary ?? 0)}</td>
                        <td style={{ fontSize: fs, textAlign: 'right', fontWeight: 600 }}>{thousandSeparator(row.payment_amount ?? 0)}</td>
                        <td style={{ fontSize: fs, textAlign: 'center' }}>
                          {String(row.vr_no || '')
                            .split(',')
                            .map((voucher) => voucher.trim())
                            .filter(Boolean)
                            .map((voucher, index) => (
                              <span key={`${voucher}-${index}`} className="block m-0 leading-tight">{voucher}</span>
                            ))}
                        </td>
                      </tr>
                    );
                  })}

                  {!isLastPage && (
                    <tr style={{ fontSize: fs, fontWeight: 600, background: '#f3f3f3' }}>
                      <td colSpan={4}>{t('hrmSalary.pageSubtotal', { page: pageIndex + 1 })}</td>
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pageMonthlyBasic)}</td>
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pageBasic)}</td>
                      <td style={{ textAlign: 'right' }}>{formatOtHours(pageOtMinutes)}</td>
                      <td />
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pageOtAmount)}</td>
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pageGross)}</td>
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pageLoan)}</td>
                      {headTotals(pageRows)}
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pageNet)}</td>
                      <td style={{ textAlign: 'right' }}>{thousandSeparator(pagePayment)}</td>
                      <td />
                    </tr>
                  )}

                  {isLastPage && (
                    <>
                      {hasMultiplePages && (
                        <tr style={{ fontSize: fs, fontWeight: 600, background: '#f3f3f3' }}>
                          <td colSpan={4}>{rl('Page Total')}</td>
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pageMonthlyBasic)}</td>
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pageBasic)}</td>
                          <td style={{ textAlign: 'right' }}>{formatOtHours(pageOtMinutes)}</td>
                          <td />
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pageOtAmount)}</td>
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pageGross)}</td>
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pageLoan)}</td>
                          {headTotals(pageRows)}
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pageNet)}</td>
                          <td style={{ textAlign: 'right' }}>{thousandSeparator(pagePayment)}</td>
                          <td />
                        </tr>
                      )}
                      <tr style={{ fontSize: fs, fontWeight: 700, background: '#e5e5e5' }}>
                        <td colSpan={4}>{rl('Grand Total')}</td>
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandMonthlyBasic)}</td>
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandBasic)}</td>
                        <td style={{ textAlign: 'right' }}>{formatOtHours(grandOtMinutes)}</td>
                        <td />
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandOtAmount)}</td>
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandGross)}</td>
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandLoan)}</td>
                        {headTotals(safeRows)}
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandNet)}</td>
                        <td style={{ textAlign: 'right' }}>{thousandSeparator(grandPayment)}</td>
                        <td />
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
              {!isLastPage && <div className="page-break" />}
            </React.Fragment>
          );
        })}
        <PrintFooter fixed />
      </div>
    );
  }
);

OvertimeSalarySheetPrint.displayName = 'OvertimeSalarySheetPrint';
export default OvertimeSalarySheetPrint;
