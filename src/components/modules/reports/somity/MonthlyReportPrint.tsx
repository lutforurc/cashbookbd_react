import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { formatAppDate } from '../../../utils/utils-functions/appDate';

// One day's line, as /somity-report/monthly-report/data sends it (keyed by the date).
export type MonthlyReportRow = {
  selected_date?: string;
  sales?: number | string | null;
  downpayment?: number | string | null;
  kistyaday?: number | string | null;
  cashsales?: number | string | null;
  expenditure?: number | string | null;
};

export const toNumber = (value: unknown) => {
  const parsed = Number(String(value ?? 0).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

// The Blade's numberformat(): Intl en-IN, up to 11 significant digits (1,23,456).
const inr = new Intl.NumberFormat('en-IN', { maximumSignificantDigits: 11 });
export const money = (value: unknown) => inr.format(toNumber(value));

// The API sends an object keyed by Y-m-d; the rows read oldest day first.
export const getMonthlyReportRows = (response: any): MonthlyReportRow[] => {
  const raw = response?.data?.data ?? response?.data ?? response;
  const list: MonthlyReportRow[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
  return list.sort((a, b) => String(a.selected_date ?? '').localeCompare(String(b.selected_date ?? '')));
};

export const summarizeMonthlyRows = (rows: MonthlyReportRow[]) =>
  rows.reduce(
    (acc, row) => ({
      sales: acc.sales + toNumber(row.sales),
      downpayment: acc.downpayment + toNumber(row.downpayment),
      kistyaday: acc.kistyaday + toNumber(row.kistyaday),
      cashsales: acc.cashsales + toNumber(row.cashsales),
      expenditure: acc.expenditure + toNumber(row.expenditure),
    }),
    { sales: 0, downpayment: 0, kistyaday: 0, cashsales: 0, expenditure: 0 },
  );

export const AMOUNT_FIELDS = ['sales', 'downpayment', 'kistyaday', 'cashsales', 'expenditure'] as const;

type Props = {
  rows: MonthlyReportRow[];
  startDate: string;
  endDate: string;
  rowsPerPage: number;
  fontSize: number;
};

const pad = (n: number) => String(n).padStart(2, '0');
const printTime = () => {
  const d = new Date();
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const MonthlyReportPrint = forwardRef<HTMLDivElement, Props>(({ rows, startDate, endDate, rowsPerPage, fontSize }, ref) => {
  const { t } = useTranslation();
  const fs = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12;
  const size = rowsPerPage > 0 ? rowsPerPage : rows.length || 1;
  const pages: MonthlyReportRow[][] = [];
  for (let i = 0; i < rows.length; i += size) pages.push(rows.slice(i, i + size));
  if (pages.length === 0) pages.push([]);
  const total = summarizeMonthlyRows(rows);

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles />

      {pages.map((pageRows, pageIndex) => {
        const isLastPage = pageIndex === pages.length - 1;

        return (
          <div key={pageIndex} className="print-page">
            <PadPrinting />

            {/* Blade: the title in the middle, the print time on the right. */}
            <div className="mt-2 grid grid-cols-3 items-end">
              <div />
              <div className="text-center">
                <h2 className="text-lg font-bold">{t('monthlyReport.printTitle')}</h2>
                <div className="text-xs">
                  {t('monthlyReport.reportDate')}: {startDate} - {endDate}
                </div>
              </div>
              <div className="text-right text-xs">
                {t('monthlyReport.printTime')}: {printTime()}
              </div>
            </div>

            <table className="mt-2 w-full border-collapse" style={{ fontSize: fs }}>
              <thead>
                <tr>
                  <th style={{ ...styles.header, width: '1%', whiteSpace: 'nowrap' }}>#</th>
                  <th style={styles.header}>{t('monthlyReport.date')}</th>
                  <th style={styles.header}>{t('monthlyReport.distribution')}</th>
                  <th style={styles.header}>{t('monthlyReport.downPayment')}</th>
                  <th style={styles.header}>{t('monthlyReport.installment')}</th>
                  <th style={styles.header}>{t('monthlyReport.cashSales')}</th>
                  <th style={styles.header}>{t('monthlyReport.expense')}</th>
                  <th style={{ ...styles.header, width: '18%' }}>{t('monthlyReport.remarks')}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, index) => (
                  <tr key={`${row.selected_date}-${index}`} className="avoid-break">
                    <td style={styles.center}>{pageIndex * size + index + 1}</td>
                    <td style={styles.center}>{formatAppDate(row.selected_date)}</td>
                    {AMOUNT_FIELDS.map((field) => (
                      <td key={field} style={styles.right}>{money(row[field])}</td>
                    ))}
                    {/* Left blank, as on the Blade sheet: written in by hand. */}
                    <td style={styles.center}></td>
                  </tr>
                ))}
              </tbody>
              {isLastPage && rows.length > 0 ? (
                <tbody>
                  <tr style={{ fontWeight: 700 }}>
                    <td colSpan={2} style={styles.right}>{t('monthlyReport.grandTotalPrint')}</td>
                    {AMOUNT_FIELDS.map((field) => (
                      <td key={field} style={styles.right}>{money(total[field])}</td>
                    ))}
                    <td style={styles.right}></td>
                  </tr>
                </tbody>
              ) : null}
            </table>

            <PrintFooter page={pageIndex + 1} total={pages.length} fontSize={fs} fixed={pages.length === 1} />
            {!isLastPage && <div className="page-break" />}
          </div>
        );
      })}
    </div>
  );
});

const cell: React.CSSProperties = {
  border: '1px solid #111827',
  padding: '5px 6px',
  verticalAlign: 'middle',
};

const styles: Record<string, React.CSSProperties> = {
  header: { ...cell, fontWeight: 700, textAlign: 'center' },
  center: { ...cell, textAlign: 'center', whiteSpace: 'nowrap' },
  right: { ...cell, textAlign: 'right', whiteSpace: 'nowrap' },
};

MonthlyReportPrint.displayName = 'MonthlyReportPrint';
export default MonthlyReportPrint;
