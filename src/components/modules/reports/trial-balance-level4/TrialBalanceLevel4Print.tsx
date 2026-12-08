import React from "react";
import PadPrinting from "../../../utils/utils-functions/PadPrinting";
import PrintFooter from "../../../utils/utils-functions/PrintFooter";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { rl } from '../../../../i18n/reportLabel';
import { useTranslation } from 'react-i18next';
import type { DocumentData } from "../../../utils/print-designer/DocumentPrint";

type TrialBalancePrintRow = {
  key: string;
  code: string;
  name: string;
  openingDebit: number;
  openingCredit: number;
  movementDebit: number;
  movementCredit: number;
  closingDebit: number;
  closingCredit: number;
};

type TrialBalanceLevel4PrintProps = {
  branchName: string;
  startDate: string;
  endDate: string;
  fontSize?: number;
  rows: TrialBalancePrintRow[];
  rowsPerPage?: number;
  totals: {
    openingDebit: number;
    openingCredit: number;
    movementDebit: number;
    movementCredit: number;
    closingDebit: number;
    closingCredit: number;
  };
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (!Array.isArray(data)) return [[]];
  if (size <= 0) return [data];

  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) {
    out.push(data.slice(i, i + size));
  }

  return out;
};

const sumBy = (rows: TrialBalancePrintRow[], field: keyof TrialBalancePrintRow) =>
  rows.reduce((sum, row) => sum + Number(row[field] || 0), 0);

const TrialBalanceLevel4Print = React.forwardRef<
  HTMLDivElement,
  TrialBalanceLevel4PrintProps
>(({ branchName, startDate, endDate, fontSize, rows, rowsPerPage = 20, totals }, ref) => {
  const { t } = useTranslation();
  const fs = Number.isFinite(fontSize) ? Number(fontSize) : 12;
  const totalFs = Math.max(fs - 1, 8);
  const pages = chunkRows(rows || [], rowsPerPage);
  const safePages = pages.length > 0 ? pages : [[]];

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles />
      <style>{`
        @media print {
          .page-break { page-break-after: always; }
          .print-root { padding: 0 !important; }
          .print-page {
            padding: 8mm !important;
            min-height: var(--print-page-height);
            display: flex;
            flex-direction: column;
          }
        }
      `}</style>

      {safePages.map((pageRows, pageIndex) => {
        const pageTotals = {
          openingDebit: sumBy(pageRows, "openingDebit"),
          openingCredit: sumBy(pageRows, "openingCredit"),
          movementDebit: sumBy(pageRows, "movementDebit"),
          movementCredit: sumBy(pageRows, "movementCredit"),
          closingDebit: sumBy(pageRows, "closingDebit"),
          closingCredit: sumBy(pageRows, "closingCredit"),
        };

        const isLastPage = pageIndex === safePages.length - 1;

        return (
          <div key={pageIndex} className="print-page">
            <PadPrinting />

            <div className="mb-4" style={{ fontSize: `${fs}px` }}>
              <h1
                className="mt-3 text-center font-bold"
                style={{ fontSize: `${fs + 10}px` }}
              >
                {rl("Trial Balance Details")}
              </h1>
              <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
                <div className="text-left">
                  <span className="font-semibold">{rl("Report Date:")}</span> {startDate} - {endDate}
                </div>
              </div>
            </div>

            <div className="w-full overflow-hidden">
              <table className="w-full border-collapse leading-tight">
                <colgroup>
                  <col style={{ width: "36px" }} />
                  <col style={{ width: "140px" }} />
                  <col style={{ width: "72px" }} />
                  <col style={{ width: "72px" }} />
                  <col style={{ width: "72px" }} />
                  <col style={{ width: "72px" }} />
                  <col style={{ width: "72px" }} />
                  <col style={{ width: "72px" }} />
                </colgroup>
                <thead className="bg-gray-100">
                  <tr>
                    <th
                      rowSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-1 py-1 text-center"
                    >
                      {t('uiLabel.Sl')}
                    </th>
                    <th
                      rowSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-left whitespace-nowrap"
                    >
                      {rl("Description")}
                    </th>
                    <th
                      colSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-center"
                    >
                      {rl("Opening")}
                    </th>
                    <th
                      colSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-center"
                    >
                      {rl("Movement")}
                    </th>
                    <th
                      colSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-center"
                    >
                      {rl("Closing")}
                    </th>
                  </tr>
                  <tr>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-1 py-1 text-center">
                      {rl("Dr")}
                    </th>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-1 py-1 text-center">
                      {rl("Cr")}
                    </th>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-1 py-1 text-center">
                      {rl("Dr")}
                    </th>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-1 py-1 text-center">
                      {rl("Cr")}
                    </th>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-1 py-1 text-center">
                      {rl("Dr")}
                    </th>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-1 py-1 text-center">
                      {rl("Cr")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length > 0 ? (
                    pageRows.map((row, idx) => (
                      <tr key={row.key}>
                        <td
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-1 py-0.5 text-center align-middle"
                        >
                          {pageIndex * rowsPerPage + idx + 1}
                        </td>
                        <td
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-0.5 align-middle whitespace-nowrap"
                        >
                          {row.name}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-1 py-0.5 text-right">
                          {thousandSeparator(Number(row.openingDebit || 0))}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-1 py-0.5 text-right">
                          {thousandSeparator(Number(row.openingCredit || 0))}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-1 py-0.5 text-right">
                          {thousandSeparator(Number(row.movementDebit || 0))}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-1 py-0.5 text-right">
                          {thousandSeparator(Number(row.movementCredit || 0))}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-1 py-0.5 text-right">
                          {thousandSeparator(Number(row.closingDebit || 0))}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-1 py-0.5 text-right">
                          {thousandSeparator(Number(row.closingCredit || 0))}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                      >
                        {rl("No data found")}
                      </td>
                    </tr>
                  )}

                  {pageRows.length > 0 && !isLastPage && (
                    <tr className="font-semibold">
                      <td
                        colSpan={2}
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-0.5 text-right"
                      >
                        Subtotal (Page {pageIndex + 1})
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(pageTotals.openingDebit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(pageTotals.openingCredit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(pageTotals.movementDebit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(pageTotals.movementCredit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(pageTotals.closingDebit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(pageTotals.closingCredit)}
                      </td>
                    </tr>
                  )}
                </tbody>
                {isLastPage && (
                  <tfoot>
                    <tr className="bg-gray-100 font-semibold">
                      <td
                        colSpan={2}
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-0.5 text-right"
                      >
                        {rl("Grand Total")}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(totals.openingDebit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(totals.openingCredit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(totals.movementDebit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(totals.movementCredit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(totals.closingDebit)}
                      </td>
                      <td style={{ fontSize: totalFs }} className="border border-gray-900 px-1 py-0.5 text-right">
                        {thousandSeparator(totals.closingCredit)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <PrintFooter page={pageIndex + 1} total={safePages.length} fontSize={fs} />

            {!isLastPage && <div className="page-break" />}
          </div>
        );
      })}
    </div>
  );
});

/**
 * The same sheet as `trial_balance_level4` paper data (papers/trialBalancePapers.ts):
 * one row per ledger as this print writes it, and the Grand Total as a last
 * bold row. The per-page "Subtotal (Page n)" lines are not carried -- the
 * designer cuts its own pages and has no per-page footing.
 */
export const toTrialBalanceLevel4DocumentData = (
  props: Pick<TrialBalanceLevel4PrintProps, "branchName" | "startDate" | "endDate" | "rows" | "totals">,
): DocumentData => {
  const figures = (r: TrialBalanceLevel4PrintProps["totals"]) => ({
    tb_opening_dr: thousandSeparator(Number(r.openingDebit || 0)),
    tb_opening_cr: thousandSeparator(Number(r.openingCredit || 0)),
    tb_movement_dr: thousandSeparator(Number(r.movementDebit || 0)),
    tb_movement_cr: thousandSeparator(Number(r.movementCredit || 0)),
    tb_closing_dr: thousandSeparator(Number(r.closingDebit || 0)),
    tb_closing_cr: thousandSeparator(Number(r.closingCredit || 0)),
  });

  return {
    basic: { report_period: `${props.startDate} - ${props.endDate}`, branch_name: props.branchName },
    products: [
      ...(props.rows || []).map((row, index) => ({ tb_sl: String(index + 1), tb_name: row.name, ...figures(row) })),
      { tb_sl: "", tb_name: rl("Grand Total"), ...figures(props.totals), __bold: true },
    ],
  };
};

TrialBalanceLevel4Print.displayName = "TrialBalanceLevel4Print";

export default TrialBalanceLevel4Print;
