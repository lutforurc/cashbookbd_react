import React from 'react';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';

type Section = 'summary' | 'detail' | 'untagged' | 'profit';

type Props = {
  section: Section;
  rows: any[];
  totals: { direct: number; common: number; total: number; booked: number; handover: number; advance: number; revenue?: number; cost?: number; profit?: number };
  labels: { booked: string; atHandover: string; advance: string; unit: string; customer: string; handoverDate: string; revenue: string; cost: string; profit: string; margin: string };
  title?: string;
  startDate?: string;
  endDate?: string;
  rowsPerPage?: number;
  fontSize?: number;
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (size <= 0) return [data];

  const pages: T[][] = [];

  for (let i = 0; i < data.length; i += size) {
    pages.push(data.slice(i, i + size));
  }

  return pages.length ? pages : [[]];
};

/**
 * Zero and nothing-recorded read the same through thousandSeparator, which
 * turns 0 into a dash. On paper that difference cannot be asked about later, so
 * a real zero is printed as a zero.
 */
const amount = (value: any) => (Number(value) === 0 ? '0.00' : thousandSeparator(Number(value)));

const marginOf = (profit: any, revenue: any) =>
  Number(revenue) > 0 ? `${((Number(profit) / Number(revenue)) * 100).toFixed(1)}%` : '-';

const columnsFor = (labels: Props['labels']): Record<Section, { label: string; align?: string; get: (row: any) => React.ReactNode }[]> => ({
  summary: [
    { label: i18n.t('uiLabel.Project'), get: (r) => r.project_name },
    { label: labels.booked, align: 'text-right', get: (r) => amount(r.booked) },
    { label: i18n.t('uiLabel.Building'), align: 'text-right', get: (r) => amount(r.direct_income) },
    { label: i18n.t('reportUiB.projectWide'), align: 'text-right', get: (r) => amount(r.common_income) },
    { label: i18n.t('uiLabel.Total'), align: 'text-right', get: (r) => amount(r.total_income) },
    { label: labels.atHandover, align: 'text-right', get: (r) => amount(r.handover_revenue) },
    { label: labels.advance, align: 'text-right', get: (r) => amount(r.advance_unearned) },
  ],
  detail: [
    { label: i18n.t('uiLabel.Project'), get: (r) => r.project_name },
    { label: i18n.t('uiLabel.Building'), get: (r) => r.building_name || i18n.t('uiLabel.Whole project') },
    { label: i18n.t('uiLabel.Head'), get: (r) => r.head_name },
    { label: i18n.t('uiLabel.Amount'), align: 'text-right', get: (r) => amount(r.amount) },
  ],
  profit: [
    { label: i18n.t('uiLabel.Project'), get: (r) => r.project_name },
    { label: i18n.t('uiLabel.Building'), get: (r) => r.building_name },
    { label: labels.unit, get: (r) => `${r.unit_no}${r.parking_no ? ` + ${r.parking_no}` : ''}` },
    { label: labels.customer, get: (r) => r.customer },
    { label: labels.handoverDate, get: (r) => (r.handover_date ? (formatAppDate(String(r.handover_date).slice(0, 10)) || String(r.handover_date)) : '') },
    { label: i18n.t('uiLabel.Voucher'), get: (r) => r.vr_no },
    { label: labels.revenue, align: 'text-right', get: (r) => amount(r.revenue) },
    { label: labels.cost, align: 'text-right', get: (r) => amount(r.cost) },
    { label: labels.profit, align: 'text-right', get: (r) => amount(r.profit) },
    { label: labels.margin, align: 'text-right', get: (r) => marginOf(r.profit, r.revenue) },
  ],
  untagged: [
    { label: i18n.t('uiLabel.Date'), get: (r) => r.vr_date },
    { label: i18n.t('uiLabel.Voucher'), get: (r) => r.vr_no },
    { label: i18n.t('uiLabel.Head'), get: (r) => r.head_name },
    { label: i18n.t('uiLabel.Remarks'), get: (r) => r.remarks },
    { label: i18n.t('uiLabel.Amount'), align: 'text-right', get: (r) => amount(r.amount) },
  ],
});

const ProjectIncomeReportPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    { section, rows, totals, labels, title = 'Project Income', startDate, endDate, rowsPerPage = 20, fontSize = 10 },
    ref,
  ) => {
    const { t } = useTranslation();
    const columns = columnsFor(labels)[section];
    const pages = chunkRows(rows || [], rowsPerPage);

    return (
      <div ref={ref} className="print-root p-8 text-sm text-gray-900" style={{ fontSize: `${fontSize}px` }}>
        <PrintStyles />

        {pages.map((pageRows, pageIndex) => {
          const isLastPage = pageIndex === pages.length - 1;

          return (
            <div className="print-page" key={pageIndex}>
              <PadPrinting />

              <div className="mb-2 text-center">
                <h2 className="text-base font-bold">{title}</h2>
                {startDate || endDate ? (
                  <p className="text-xs">
                    {startDate} to {endDate}
                  </p>
                ) : null}
              </div>

              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column.label}
                        className={`border border-gray-400 px-1 py-1 text-left ${column.align || ''}`}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {columns.map((column) => (
                        <td
                          key={column.label}
                          className={`border border-gray-400 px-1 py-1 ${column.align || ''}`}
                        >
                          {column.get(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>

                {/* The total belongs on the last page only; repeating it per
                    page would read as several totals. */}
                {isLastPage ? (
                  <tfoot>
                    <tr className="font-bold">
                      {section === 'summary' ? (
                        <>
                          <td className="border border-gray-400 px-1 py-1">{t('uiLabel.Total')}</td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.booked)}
                          </td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.direct)}
                          </td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.common)}
                          </td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.total)}
                          </td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.handover)}
                          </td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.advance)}
                          </td>
                        </>
                      ) : section === 'profit' ? (
                        <>
                          <td className="border border-gray-400 px-1 py-1" colSpan={6}>{t('uiLabel.Total')}</td>
                          <td className="border border-gray-400 px-1 py-1 text-right">{amount(totals.revenue)}</td>
                          <td className="border border-gray-400 px-1 py-1 text-right">{amount(totals.cost)}</td>
                          <td className="border border-gray-400 px-1 py-1 text-right">{amount(totals.profit)}</td>
                          <td className="border border-gray-400 px-1 py-1 text-right">{marginOf(totals.profit, totals.revenue)}</td>
                        </>
                      ) : (
                        <>
                          <td
                            className="border border-gray-400 px-1 py-1"
                            colSpan={columns.length - 1}
                          >
                            {t('uiLabel.Total')}
                          </td>
                          <td className="border border-gray-400 px-1 py-1 text-right">
                            {amount(totals.total)}
                          </td>
                        </>
                      )}
                    </tr>
                  </tfoot>
                ) : null}
              </table>

              <PrintFooter page={pageIndex + 1} total={pages.length} />

              {!isLastPage ? <div className="page-break" /> : null}
            </div>
          );
        })}
      </div>
    );
  },
);

ProjectIncomeReportPrint.displayName = 'ProjectIncomeReportPrint';

export default ProjectIncomeReportPrint;
