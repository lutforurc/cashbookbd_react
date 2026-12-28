import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

// One field officer's line, as /somity-report/emp-wise-aday/data sends it.
export type EmployeeCollectionRow = {
  id?: number;
  asign_officer?: string | null;
  collection?: number | string | null;
  sales?: number | string | null;
  downpayment?: number | string | null;
  cur_bal?: number | string | null;
};

export const toNumber = (value: unknown) => {
  const parsed = Number(String(value ?? 0).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const money = (value: unknown) => thousandSeparator(toNumber(value));

/**
 * Collection as a share of what the officer's members still owe. No
 * outstanding means no share to speak of, so null (shown as "-") rather than
 * the Blade's Infinity / NaN.
 */
export const collectionPercent = (row: EmployeeCollectionRow): number | null => {
  const outstanding = toNumber(row.cur_bal);
  return outstanding > 0 ? (toNumber(row.collection) / outstanding) * 100 : null;
};

// Blade's grades: collection over 13% is A, over 7% B, else C.
export const collectionGrade = (percent: number | null) => {
  if (percent === null) return '-';
  const rounded = Math.ceil(percent);
  return rounded > 13 ? 'A' : rounded > 7 ? 'B' : 'C';
};

// Sales over 4,00,000 is A, from 2,00,000 B, else C.
export const salesGrade = (value: unknown) => {
  const sales = toNumber(value);
  return sales > 400000 ? 'A' : sales >= 200000 ? 'B' : 'C';
};

export const formatPercent = (percent: number | null) => (percent === null ? '-' : `${percent.toFixed(2)}%`);

export const getEmployeeCollectionRows = (response: any): EmployeeCollectionRow[] => {
  const raw = response?.data?.data ?? response?.data ?? response;
  return Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
};

type Totals = { collection: number; sales: number; downpayment: number; cur_bal: number };

export const summarizeEmployeeCollection = (rows: EmployeeCollectionRow[]) =>
  rows.reduce<Totals>(
    (acc, row) => ({
      collection: acc.collection + toNumber(row.collection),
      sales: acc.sales + toNumber(row.sales),
      downpayment: acc.downpayment + toNumber(row.downpayment),
      cur_bal: acc.cur_bal + toNumber(row.cur_bal),
    }),
    { collection: 0, sales: 0, downpayment: 0, cur_bal: 0 },
  );

type Props = {
  rows: EmployeeCollectionRow[];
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

const EmployeeCollectionPrint = forwardRef<HTMLDivElement, Props>(({ rows, startDate, endDate, rowsPerPage, fontSize }, ref) => {
  const { t } = useTranslation();
  const fs = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12;
  const size = rowsPerPage > 0 ? rowsPerPage : rows.length || 1;
  const pages: EmployeeCollectionRow[][] = [];
  for (let i = 0; i < rows.length; i += size) pages.push(rows.slice(i, i + size));
  if (pages.length === 0) pages.push([]);
  const total = summarizeEmployeeCollection(rows);

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles />

      {pages.map((pageRows, pageIndex) => {
        const isLastPage = pageIndex === pages.length - 1;

        return (
          <div key={pageIndex} className="print-page">
            <PadPrinting />

            <div className="mt-2 grid grid-cols-3 items-end">
              <div className="text-left text-xs font-bold">
                {t('employeeCollection.dateRange')}: {startDate} - {endDate}
              </div>
              <div className="text-center">
                <h2 className="text-lg font-bold">{t('employeeCollection.title')}</h2>
              </div>
              <div className="text-right text-xs">
                {t('employeeCollection.printTime')}: {printTime()}
              </div>
            </div>

            {/* Blade's two-row head: Collection (Taka, %, Grade) and Sales (Taka, Grade). */}
            <table className="mt-2 w-full border-collapse" style={{ fontSize: fs }}>
              <thead>
                <tr>
                  <th rowSpan={2} style={{ ...styles.header, width: '1%', whiteSpace: 'nowrap', padding: '5px 0.5rem' }}>#</th>
                  <th rowSpan={2} style={{ ...styles.header, textAlign: 'left' }}>{t('employeeCollection.employee')}</th>
                  <th colSpan={3} style={styles.header}>{t('employeeCollection.collection')}</th>
                  <th colSpan={2} style={styles.header}>{t('employeeCollection.sales')}</th>
                  <th rowSpan={2} style={styles.header}>{t('employeeCollection.downPayment')}</th>
                  <th rowSpan={2} style={styles.header}>{t('employeeCollection.outstanding')}</th>
                </tr>
                <tr>
                  <th style={styles.header}>{t('employeeCollection.taka')}</th>
                  <th style={styles.header}>%</th>
                  <th style={styles.header}>{t('employeeCollection.grade')}</th>
                  <th style={styles.header}>{t('employeeCollection.taka')}</th>
                  <th style={styles.header}>{t('employeeCollection.grade')}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, index) => {
                  const percent = collectionPercent(row);
                  return (
                    <tr key={`${row.asign_officer}-${index}`} className="avoid-break">
                      <td style={{ ...styles.center, width: '1%', padding: '5px 0.5rem' }}>{pageIndex * size + index + 1}</td>
                      <td style={styles.left}>{row.asign_officer}</td>
                      <td style={styles.right}>{money(row.collection)}</td>
                      <td style={styles.center}>{formatPercent(percent)}</td>
                      <td style={styles.center}>{collectionGrade(percent)}</td>
                      <td style={styles.right}>{money(row.sales)}</td>
                      <td style={styles.center}>{salesGrade(row.sales)}</td>
                      <td style={styles.right}>{money(row.downpayment)}</td>
                      <td style={styles.right}>{money(row.cur_bal)}</td>
                    </tr>
                  );
                })}
              </tbody>
              {isLastPage && rows.length > 0 ? (
                <tbody>
                  <tr style={{ fontWeight: 700 }}>
                    <td colSpan={2} style={styles.right}>{t('employeeCollection.total')}</td>
                    <td style={styles.right}>{money(total.collection)}</td>
                    <td style={styles.center}></td>
                    <td style={styles.center}></td>
                    <td style={styles.right}>{money(total.sales)}</td>
                    <td style={styles.center}></td>
                    <td style={styles.right}>{money(total.downpayment)}</td>
                    <td style={styles.right}>{money(total.cur_bal)}</td>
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
  left: { ...cell, textAlign: 'left' },
  center: { ...cell, textAlign: 'center', whiteSpace: 'nowrap' },
  right: { ...cell, textAlign: 'right', whiteSpace: 'nowrap' },
};

EmployeeCollectionPrint.displayName = 'EmployeeCollectionPrint';
export default EmployeeCollectionPrint;
