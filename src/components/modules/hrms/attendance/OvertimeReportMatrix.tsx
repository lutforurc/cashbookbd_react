import { TABLE_FOOT, TABLE_HEAD, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { employeeNameOf } from '../../../../i18n/displayName';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Pagination from '../../../utils/utils-functions/Pagination';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';

type OvertimeEmployeeRow = {
  employee_id?: string | number;
  employee_serial?: string | number;
  employee_name?: string;
  dates: Record<string, number>;
};

type Props = {
  title: string;
  dates: string[];
  rows: OvertimeEmployeeRow[];
  dayTotals: number[];
  grandTotal: number;
};

const cellBase =
  `border ${TABLE_LINE} px-1.5 py-1`;
const headBase =
  `border ${TABLE_LINE} ${TABLE_HEAD} px-1.5 py-1.5 font-semibold`;

const renderValue = (value: number) => {
  const num = Number(value || 0);
  return num > 0 ? (
    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{num.toFixed(2)}</span>
  ) : (
    <span className="text-slate-300 dark:text-slate-600">-</span>
  );
};

const OvertimeReportMatrix: React.FC<Props> = ({ title, dates, rows, dayTotals, grandTotal }) => {
  const { t } = useTranslation();
  // Paged on screen, 20/50/100 employees a page (owner, 31 Dec 2026). The
  // serial runs on across pages, and the Total row still adds up every
  // employee, not only the page shown. Print and Excel take all rows.
  const [perPage, setPerPage] = useState(20);
  const [page, setPage] = useState(1);
  const lastPage = Math.max(1, Math.ceil(rows.length / perPage));
  useEffect(() => setPage(1), [rows, perPage]);
  const start = (Math.min(page, lastPage) - 1) * perPage;
  const pageRows = rows.slice(start, start + perPage);
  const pager = (className?: string) =>
    rows.length > perPage ? (
      <Pagination className={className} currentPage={Math.min(page, lastPage)} totalPages={lastPage} handlePageChange={(next: number) => setPage(Math.min(Math.max(next, 1), lastPage))} />
    ) : null;

  return (
  <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm">
    <div className="border-b border-[rgb(var(--c-border))] bg-slate-50 px-3 py-2.5 text-center text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-100">
      {title}
    </div>

    {rows.length > 0 && (
      <div className="flex flex-wrap items-center gap-3 px-2 pt-2">
        <label className="inline-flex items-center gap-2 text-sm text-[rgb(var(--c-text-muted))]">
          <span>{t('uiLabel.Rows per page')}</span>
          <select
            value={perPage}
            onChange={(event) => setPerPage(Number(event.target.value))}
            className={`${FIELD_HEIGHT} rounded-sm border border-[rgb(var(--c-border-strong))] bg-[rgb(var(--c-surface))] px-2 text-sm`}
          >
            {[20, 50, 100].map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
        {pager('mt-0')}
      </div>
    )}

    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className={`${headBase} w-10 text-center`}>#</th>
            <th className={`${headBase} min-w-35 text-left`}>{t('uiLabel.Name')}</th>
            {dates.map((date) => (
              <th key={date} className={`${headBase} text-center`}>
                {Number(date.slice(8, 10))}
              </th>
            ))}
            <th className={`${headBase} w-12 text-center`}>{t('uiLabel.Total')}</th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map((employee, index) => {
            const employeeTotal = dates.reduce((total, date) => total + Number(employee.dates[date] || 0), 0);

            return (
              <tr
                key={employee.employee_id || employee.employee_name}
                className="text-slate-700 transition hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800/50"
              >
                <td className={`${cellBase} text-center text-slate-500 dark:text-slate-400`}>{start + index + 1}</td>
                <td className={`${cellBase} text-left font-medium`}>{employeeNameOf(employee) || '-'}</td>
                {dates.map((date) => (
                  <td key={`${employee.employee_id}-${date}`} className={`${cellBase} text-center`}>
                    {renderValue(Number(employee.dates[date] || 0))}
                  </td>
                ))}
                <td className={`${cellBase} bg-slate-50 text-center font-bold dark:bg-slate-800/60`}>
                  {renderValue(employeeTotal)}
                </td>
              </tr>
            );
          })}

          {rows.length === 0 && (
            <tr>
              <td
                colSpan={dates.length + 3}
                className={`${cellBase} px-2 py-6 text-center text-slate-400 dark:text-slate-500`}
              >
                {t('hrmOtMatrix.noData')}
              </td>
            </tr>
          )}
        </tbody>
        {rows.length > 0 && (
          <tfoot>
            <tr className={TABLE_FOOT}>
              <td colSpan={2} className={`${cellBase} text-center`}>{t('uiLabel.Total')}</td>
              {dayTotals.map((dayTotal, index) => (
                <td key={`${dates[index]}-total`} className={`${cellBase} text-center`}>
                  {renderValue(dayTotal)}
                </td>
              ))}
              <td className={`${cellBase} text-center font-bold`}>
                {renderValue(grandTotal)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
    {pager() ? <div className="flex justify-end px-2 pb-2">{pager('mt-2')}</div> : null}
  </div>
);
};

export default OvertimeReportMatrix;
