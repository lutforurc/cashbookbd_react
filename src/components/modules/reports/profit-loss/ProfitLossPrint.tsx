import React, { forwardRef, Fragment } from "react";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import PadPrinting from "../../../utils/utils-functions/PadPrinting";
import PrintFooter from "../../../utils/utils-functions/PrintFooter";
import PrintStyles from "../../../utils/utils-functions/PrintStyles";
import ReportNotes, { NoteRef } from "../../../utils/utils-functions/ReportNotes";
import { buildProfitLossNotes, profitLossNoteIndex } from "./profitLossNotes";
import { rl } from '../../../../i18n/reportLabel';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import type { DocumentData } from "../../../utils/print-designer/DocumentPrint";

const fmtZero = (n: number) => thousandSeparator(n || 0);
const fmtEmptyIfZero = (n: number) => (n ? thousandSeparator(n) : "");

type Props = {
  report: any;
  title?: string;
  startDate?: string;
  endDate?: string;
  rowsPerPage?: number; // keep for compatibility (not needed here)
  fontSize?: number; // px
};

const ProfitLossPrint = forwardRef<HTMLDivElement, Props>(
  (
    { report, title = rl("Profit & Loss Account"), startDate = "-", endDate = "-", fontSize },
    ref
  ) => {
    const { t } = useTranslation();
    const fs = Number.isFinite(fontSize) ? (fontSize as number) : 11;

    // The numbers the rows carry, from the same place the notes are numbered.
    const noteIndex = profitLossNoteIndex(report);

    // ✅ fs অনুযায়ী padding-y (9-11 => 0.5px, 12-15 => 0.7px, 16+ => 1)
    const cellPy = fs <= 11 ? "py-[0.5px]" : fs <= 15 ? "py-[.9px]" : "py-1";


    // The notes ride as one more page after the statement, with an explicit
    // break between them -- they must never share a sheet with the figures.
    const notes = buildProfitLossNotes(report, { startDate, endDate });
    const pages = [1];
    const totalPages = pages.length + (notes.length ? 1 : 0);

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((_, pIdx) => (
          <div key={pIdx} className="print-page">
            <PadPrinting />

            {/* Per-page header (CashBookPrint style) */}
            <div className="mb-2">
              <h1 style={{ fontSize: (fs + 3) }} className="font-bold text-center uppercase">{rl(title)}</h1>
              <div className="mt-1 grid grid-cols-1 gap-1 text-xs">
                <div>
                  <span className="font-semibold">{rl("Report Date:")}</span>{" "}
                  {startDate} to {endDate}
                </div>
              </div>
            </div>

            {/* ===== TRADING ===== */}
            <div style={{ fontSize: (fs + 1) }} className="mb-2 text-center font-semibold">
              {rl("TRADING ACCOUNT")}
              <NoteRef n={noteIndex.basis} />
            </div>

            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed border-collapse">
                <thead className="bg-gray-100">
                  <tr>
                    <th
                      style={{ fontSize: fs }}
                      className={`border-l-0 border-t border-b border-gray-900 border-r-0 px-2 ${cellPy} text-left`}
                    >
                      {rl("Particulars")}
                    </th>

                    {/* Amount column (no left/right border) */}
                    <th
                      style={{ fontSize: fs }}
                      className={`border-t border-b border-gray-900 border-l-0 border-r-0 px-2 ${cellPy} w-[100px] text-right`}
                    >
                      {/* blank title */}
                    </th>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} w-[100px] text-right`}
                    >
                      {rl("Debit (Tk.)")}
                    </th>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} w-[100px] text-right`}
                    >
                      {rl("Credit (Tk.)")}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  <tr className="avoid-break">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Opening Stock")}
                      <NoteRef n={noteIndex.stock} />
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border-t border-b border-gray-900 border-l-0 border-r-0 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.trading?.opening)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(0)}
                    </td>
                  </tr>

                  <tr className="avoid-break">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Closing Stock")}
                      <NoteRef n={noteIndex.stock} />
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(0)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.trading?.closing)}
                    </td>
                  </tr>

                  {/* Purchase Breakdown */}
                  <tr className="avoid-break">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                    >
                      {rl("Purchase")}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtEmptyIfZero(report?.trading?.purchaseDebit)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>
                  </tr>

                  {/* ⚠️ THE RETURNS PRINT. Net Purchase and Net Sales are both
                      struck AFTER the returns come off, so a sheet that shows
                      the discounts but not the returns has a column that does
                      not add up to the Net line under it. The screen has
                      always shown both; the paper was missing them. */}
                  {Number(report?.trading?.purchaseReturnCredit || 0) !== 0 ? (
                    <tr className="avoid-break">
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                      >
                        {t('reportUiB.minusPurchaseReturn')}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                      >
                        {fmtEmptyIfZero(report?.trading?.purchaseReturnCredit)}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>
                    </tr>
                  ) : null}

                  {Number(report?.trading?.purchaseDiscountCredit || 0) !== 0 ? (
                    <tr className="avoid-break">
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                      >
                        {t('reportUiB.minusPurchaseDiscount')}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                      >
                        {fmtEmptyIfZero(report?.trading?.purchaseDiscountCredit)}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>
                    </tr>
                  ) : null}

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Net Purchase")}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.trading?.netPurchase)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(0)}
                    </td>
                  </tr>

                  {/* Sales Breakdown */}
                  <tr className="avoid-break">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                    >
                      {rl("Sales")}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtEmptyIfZero(report?.trading?.salesCredit)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>
                  </tr>

                  {Number(report?.trading?.salesDiscountDebit || 0) !== 0 ? (
                    <tr className="avoid-break">
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                      >
                        {t('reportUiB.minusSalesDiscount')}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                      >
                        {fmtEmptyIfZero(report?.trading?.salesDiscountDebit)}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>
                    </tr>
                  ) : null}

                  {Number(report?.trading?.salesReturnDebit || 0) !== 0 ? (
                    <tr className="avoid-break">
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                      >
                        {t('reportUiB.minusSalesReturn')}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                      >
                        {fmtEmptyIfZero(report?.trading?.salesReturnDebit)}
                      </td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>

                      <td
                        style={{ fontSize: fs }}
                        className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>
                    </tr>
                  ) : null}

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Net Sales")}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(0)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.trading?.netSalesCredit)}
                    </td>
                  </tr>

                  {/* Goods that crossed a branch line. Printed only when there
                      were any, so an ordinary branch's sheet is unchanged. */}
                  {Number(report?.trading?.goodsReceived || 0) > 0 ? (
                    <tr className="avoid-break font-bold">
                      <td style={{ fontSize: fs }} className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}>
                        {rl("Goods Received from Branch")}
                      </td>
                      <td style={{ fontSize: fs }} className={`border border-gray-900 px-2 ${cellPy} text-right`}></td>
                      <td style={{ fontSize: fs }} className={`border border-gray-900 px-2 ${cellPy} text-right`}>
                        {fmtZero(report?.trading?.goodsReceived)}
                      </td>
                      <td style={{ fontSize: fs }} className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}>
                        {fmtZero(0)}
                      </td>
                    </tr>
                  ) : null}

                  {Number(report?.trading?.goodsIssued || 0) > 0 ? (
                    <tr className="avoid-break font-bold">
                      <td style={{ fontSize: fs }} className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}>
                        {rl("Goods Issued to Branch")}
                      </td>
                      <td style={{ fontSize: fs }} className={`border border-gray-900 px-2 ${cellPy} text-right`}></td>
                      <td style={{ fontSize: fs }} className={`border border-gray-900 px-2 ${cellPy} text-right`}>
                        {fmtZero(0)}
                      </td>
                      <td style={{ fontSize: fs }} className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}>
                        {fmtZero(report?.trading?.goodsIssued)}
                      </td>
                    </tr>
                  ) : null}

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {Number(report?.trading?.grossProfit || 0) > 0
                        ? rl("Gross Profit")
                        : rl("Gross Loss")}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(
                        Number(report?.trading?.grossProfit || 0) > 0
                          ? report?.trading?.grossProfit
                          : 0
                      )}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(
                        Number(report?.trading?.grossLoss || 0) > 0
                          ? report?.trading?.grossLoss
                          : 0
                      )}
                    </td>
                  </tr>

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Total")}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.trading?.totalDebit)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.trading?.totalCredit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* ===== COST OF GOODS SOLD =====
                A reading of the trading account's own figures, written out
                because the account states the opening stock, the purchase and
                the closing stock at opposite ends of the page and never says
                what they come to. It is in no total -- the trading account's
                debit side already IS the first two lines of it. */}
            <div style={{ fontSize: fs + 1 }} className="mt-3 mb-2 text-center font-semibold">
              {rl("COST OF GOODS SOLD")}
            </div>

            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed border-collapse">
                <tbody>
                  {[
                    { label: rl("Opening Stock"), value: report?.cogs?.opening, sign: "" },
                    { label: rl("Net Purchase"), value: report?.cogs?.netPurchase, sign: "+" },
                    {
                      label: rl("Direct Acquisition Costs"),
                      value: report?.cogs?.directAcquisitionCosts,
                      sign: "+",
                      note: String(noteIndex.acquisition),
                    },
                    // The stock-movement note when the period moved stock
                    // either way -- a write-off or a receipt -- as on screen.
                    // The note explains both directions, so pointing at it for
                    // one of them alone would print the row's pointer on only
                    // half the periods that have the note.
                    {
                      label: rl("Closing Stock"),
                      value: report?.cogs?.closing,
                      sign: "-",
                      note: noteIndex.stockMovement
                        ? String(noteIndex.stockMovement)
                        : undefined,
                    },
                  ].map((line: any) => (
                    <tr key={rl(line.label)} className="avoid-break">
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-r-0 border-gray-900 px-2 pl-6 ${cellPy}`}
                      >
                        {line.sign ? `${line.sign} ` : ""}
                        {rl(line.label)}
                        {line.note ? <NoteRef n={line.note} /> : null}
                      </td>
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} w-[100px] text-right`}
                      ></td>
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 ${cellPy} text-right`}
                      >
                        {fmtZero(line.value || 0)}
                      </td>
                      <td
                        style={{ fontSize: fs }}
                        className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                      ></td>
                    </tr>
                  ))}

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      = Cost of Goods Sold
                      <NoteRef n={noteIndex.cogs} />
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    ></td>
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.cogs?.total || 0)}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* ===== NET PROFIT/LOSS ===== */}
            <div style={{ fontSize: fs + 1 }} className="mt-3 mb-2 text-center font-semibold">
              {rl("NET PROFIT OR LOSS ACCOUNT")}
            </div>

            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed border-collapse">
                <thead className="bg-gray-100">
                  <tr>
                    <th
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-left border-r-0`}
                    >
                      {rl("Particulars")}
                    </th>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy} w-[100px]`}
                    ></th>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} w-[100px] text-right`}
                    >
                      {rl("Debit (Tk.)")}
                    </th>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} w-[100px] text-right`}
                    >
                      {rl("Credit (Tk.)")}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {Number(report?.net?.grossProfit || 0) > 0
                        ? rl("Gross Profit B/F")
                        : rl("Gross Loss B/F")}
                    </td>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy}`}
                    ></th>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(
                        Number(report?.net?.grossLoss || 0) > 0
                          ? report?.net?.grossLoss
                          : 0
                      )}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(
                        Number(report?.net?.grossProfit || 0) > 0
                          ? report?.net?.grossProfit
                          : 0
                      )}
                    </td>
                  </tr>

                  {Array.isArray(report?.net?.expenses) &&
                    report.net.expenses.map((r: any, idx: number) => (
                      <tr key={`exp-${idx}`} className="avoid-break">
                        <td
                          style={{ fontSize: fs }}
                          className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                        >
                          (-) {r?.name}
                        </td>

                        <td
                          style={{ fontSize: fs }}
                          className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                        >
                          {fmtZero(Number(r?.debit || 0))}
                        </td>

                        <td
                          style={{ fontSize: fs }}
                          className={`border border-gray-900 px-2 ${cellPy} text-right`}
                        ></td>

                        <td
                          style={{ fontSize: fs }}
                          className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                        ></td>
                      </tr>
                    ))}

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Total Expense")}
                    </td>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy}`}
                    ></th>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.net?.totalExpense)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    ></td>
                  </tr>

                  {Array.isArray(report?.net?.incomes) &&
                  report.net.incomes.length > 0 ? (
                    <>
                      {report.net.incomes.map((r: any, idx: number) => (
                        <Fragment key={`inc-${idx}`}>
                          <tr className="avoid-break">
                            <td
                              style={{ fontSize: fs }}
                              className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-6`}
                            >
                              (+) {r?.name}
                              <span style={{ fontSize: fs - 2 }} className="align-super">
                                [{noteIndex.income}]
                              </span>
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                            >
                              {fmtZero(Number(r?.credit || 0))}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 ${cellPy} text-right`}
                            ></td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                            ></td>
                          </tr>

                          {/* The accounts the group is made of, one step in.
                              They are inside the group's own amount, never
                              beside it -- the totals below are untouched. */}
                          {(r?.children || []).map((child: any, cIdx: number) => (
                            <tr key={`inc-${idx}-${cIdx}`} className="avoid-break text-gray-600">
                              <td
                                style={{ fontSize: fs }}
                                className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy} pl-12`}
                              >
                                {child?.name}
                              </td>

                              <td
                                style={{ fontSize: fs }}
                                className={`border border-l-0 border-gray-900 px-2 ${cellPy} text-right`}
                              >
                                {fmtZero(Number(child?.credit || 0))}
                              </td>

                              <td
                                style={{ fontSize: fs }}
                                className={`border border-gray-900 px-2 ${cellPy} text-right`}
                              ></td>

                              <td
                                style={{ fontSize: fs }}
                                className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                              ></td>
                            </tr>
                          ))}
                        </Fragment>
                      ))}

                      <tr className="avoid-break font-bold">
                        <td
                          style={{ fontSize: fs }}
                          className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                        >
                          {rl("Total Income")}
                        </td>

                        <th
                          style={{ fontSize: fs }}
                          className={`border border-l-0 border-gray-900 px-2 ${cellPy}`}
                        ></th>

                        <td
                          style={{ fontSize: fs }}
                          className={`border border-gray-900 px-2 ${cellPy} text-right`}
                        ></td>

                        <td
                          style={{ fontSize: fs }}
                          className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                        >
                          {fmtZero(report?.net?.totalIncome)}
                        </td>
                      </tr>
                    </>
                  ) : null}

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {Number(report?.net?.netProfit || 0) > 0
                        ? rl("Net Profit")
                        : rl("Net Loss")}
                    </td>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy}`}
                    ></th>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(
                        Number(report?.net?.netProfit || 0) > 0
                          ? report?.net?.netProfit
                          : 0
                      )}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(
                        Number(report?.net?.netLoss || 0) > 0
                          ? report?.net?.netLoss
                          : 0
                      )}
                    </td>
                  </tr>

                  <tr className="avoid-break font-bold">
                    <td
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-r-0 border-gray-900 px-2 ${cellPy}`}
                    >
                      {rl("Total")}
                    </td>

                    <th
                      style={{ fontSize: fs }}
                      className={`border border-l-0 border-gray-900 px-2 ${cellPy}`}
                    ></th>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.net?.totalDebit)}
                    </td>

                    <td
                      style={{ fontSize: fs }}
                      className={`border border-r-0 border-gray-900 px-2 ${cellPy} text-right`}
                    >
                      {fmtZero(report?.net?.totalCredit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Page footer (CashBookPrint style) */}
            <PrintFooter page={pIdx + 1} total={totalPages} fontSize={fs} />

            {pIdx !== pages.length - 1 && <div className="page-break" />}
          </div>
        ))}

        {notes.length > 0 && (
          <>
            <div className="page-break" />
            <div className="print-page">
              <PadPrinting />

              <div className="mb-3 text-center" style={{ fontSize: fs }}>
                <p className="font-semibold">{rl(title)}</p>
                <p>
                  {startDate} to {endDate}
                </p>
              </div>

              <ReportNotes
                title={rl("Notes to the Profit & Loss Account")}
                notes={notes}
                fontSize={fs}
                variant="print"
              />

              <PrintFooter page={totalPages} total={totalPages} fontSize={fs} />
            </div>
          </>
        )}
      </div>
    );
  }
);

/**
 * The same account as `profit_loss` paper data (papers/profitLossPapers.ts):
 * the three parts in one table, each opened by a heading row, every line and
 * figure as this print writes it -- the breakdown figures in the unnamed
 * column, the struck lines bold, the note numbers in brackets.
 */
export const toProfitLossDocumentData = (report: any, startDate = "-", endDate = "-"): DocumentData => {
  const noteIndex = profitLossNoteIndex(report);
  const ref = (n: any) => (n ? ` [${n}]` : "");
  const trading = report?.trading || {};
  const net = report?.net || {};
  const rows: any[] = [];
  const indent = "    ";
  const line = (label: string, cells: { inner?: string; debit?: string; credit?: string }, bold = false, step = 0) =>
    rows.push({
      pl_particulars: `${indent.repeat(step)}${label}`,
      pl_inner: cells.inner ?? "",
      pl_debit: cells.debit ?? "",
      pl_credit: cells.credit ?? "",
      ...(bold ? { __bold: true } : {}),
    });
  const positive = (n: any) => (Number(n || 0) > 0 ? n : 0);

  rows.push({ __heading: `${rl("TRADING ACCOUNT")}${ref(noteIndex.basis)}` });
  line(`${rl("Opening Stock")}${ref(noteIndex.stock)}`, { debit: fmtZero(trading.opening), credit: fmtZero(0) });
  line(`${rl("Closing Stock")}${ref(noteIndex.stock)}`, { debit: fmtZero(0), credit: fmtZero(trading.closing) });
  line(rl("Purchase"), { inner: fmtEmptyIfZero(trading.purchaseDebit) }, false, 1);
  if (Number(trading.purchaseReturnCredit || 0) !== 0)
    line(i18n.t("reportUiB.minusPurchaseReturn"), { inner: fmtEmptyIfZero(trading.purchaseReturnCredit) }, false, 1);
  if (Number(trading.purchaseDiscountCredit || 0) !== 0)
    line(i18n.t("reportUiB.minusPurchaseDiscount"), { inner: fmtEmptyIfZero(trading.purchaseDiscountCredit) }, false, 1);
  line(rl("Net Purchase"), { debit: fmtZero(trading.netPurchase), credit: fmtZero(0) }, true);
  line(rl("Sales"), { inner: fmtEmptyIfZero(trading.salesCredit) }, false, 1);
  if (Number(trading.salesDiscountDebit || 0) !== 0)
    line(i18n.t("reportUiB.minusSalesDiscount"), { inner: fmtEmptyIfZero(trading.salesDiscountDebit) }, false, 1);
  if (Number(trading.salesReturnDebit || 0) !== 0)
    line(i18n.t("reportUiB.minusSalesReturn"), { inner: fmtEmptyIfZero(trading.salesReturnDebit) }, false, 1);
  line(rl("Net Sales"), { debit: fmtZero(0), credit: fmtZero(trading.netSalesCredit) }, true);
  if (Number(trading.goodsReceived || 0) > 0)
    line(rl("Goods Received from Branch"), { debit: fmtZero(trading.goodsReceived), credit: fmtZero(0) }, true);
  if (Number(trading.goodsIssued || 0) > 0)
    line(rl("Goods Issued to Branch"), { debit: fmtZero(0), credit: fmtZero(trading.goodsIssued) }, true);
  line(
    Number(trading.grossProfit || 0) > 0 ? rl("Gross Profit") : rl("Gross Loss"),
    { debit: fmtZero(positive(trading.grossProfit)), credit: fmtZero(positive(trading.grossLoss)) },
    true,
  );
  line(rl("Total"), { debit: fmtZero(trading.totalDebit), credit: fmtZero(trading.totalCredit) }, true);

  rows.push({ __heading: rl("COST OF GOODS SOLD") });
  [
    { label: rl("Opening Stock"), value: report?.cogs?.opening, sign: "" },
    { label: rl("Net Purchase"), value: report?.cogs?.netPurchase, sign: "+" },
    { label: rl("Direct Acquisition Costs"), value: report?.cogs?.directAcquisitionCosts, sign: "+", note: noteIndex.acquisition },
    { label: rl("Closing Stock"), value: report?.cogs?.closing, sign: "-", note: noteIndex.stockMovement },
  ].forEach((cogs) =>
    line(`${cogs.sign ? `${cogs.sign} ` : ""}${cogs.label}${ref(cogs.note)}`, { debit: fmtZero(cogs.value || 0) }, false, 1),
  );
  line(`= Cost of Goods Sold${ref(noteIndex.cogs)}`, { debit: fmtZero(report?.cogs?.total || 0) }, true);

  rows.push({ __heading: rl("NET PROFIT OR LOSS ACCOUNT") });
  line(
    Number(net.grossProfit || 0) > 0 ? rl("Gross Profit B/F") : rl("Gross Loss B/F"),
    { debit: fmtZero(positive(net.grossLoss)), credit: fmtZero(positive(net.grossProfit)) },
    true,
  );
  (Array.isArray(net.expenses) ? net.expenses : []).forEach((r: any) =>
    line(`(-) ${r?.name}`, { inner: fmtZero(Number(r?.debit || 0)) }, false, 1),
  );
  line(rl("Total Expense"), { debit: fmtZero(net.totalExpense) }, true);
  if (Array.isArray(net.incomes) && net.incomes.length > 0) {
    net.incomes.forEach((r: any) => {
      line(`(+) ${r?.name} [${noteIndex.income}]`, { inner: fmtZero(Number(r?.credit || 0)) }, false, 1);
      (r?.children || []).forEach((child: any) =>
        line(child?.name, { inner: fmtZero(Number(child?.credit || 0)) }, false, 2),
      );
    });
    line(rl("Total Income"), { credit: fmtZero(net.totalIncome) }, true);
  }
  line(
    Number(net.netProfit || 0) > 0 ? rl("Net Profit") : rl("Net Loss"),
    { debit: fmtZero(positive(net.netProfit)), credit: fmtZero(positive(net.netLoss)) },
    true,
  );
  line(rl("Total"), { debit: fmtZero(net.totalDebit), credit: fmtZero(net.totalCredit) }, true);

  const notes = buildProfitLossNotes(report, { startDate, endDate });

  return {
    basic: {
      report_period: `${startDate} to ${endDate}`,
      pl_notes: notes.length
        ? [rl("Notes to the Profit & Loss Account"), ...notes.map((note) => `${note.n}. ${note.title} ${note.body}`.trim())].join("\n")
        : "",
    },
    products: rows,
  };
};

ProfitLossPrint.displayName = "ProfitLossPrint";
export default ProfitLossPrint;
