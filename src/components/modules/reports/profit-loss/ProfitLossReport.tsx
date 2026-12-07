import { Fragment } from "react";
import type { ReactNode } from "react";

import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { NoteRef } from "../../../utils/utils-functions/ReportNotes";
import { profitLossNoteIndex } from "./profitLossNotes";
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { SURFACE } from '../../../../theme/surfaceStyles';
import { useTranslation } from 'react-i18next';

type NetRow = {
  name?: string;
  debit?: number | string;
  credit?: number | string;
  /** The accounts inside the group, on an income row. See ProfitLoss.tsx. */
  children?: NetRow[];
};

type ProfitLossReportData = {
  trading: {
    opening: number;
    closing: number;
    purchaseDebit: number;
    purchaseReturnCredit: number;
    purchaseDiscountCredit: number;
    netPurchase: number;
    salesCredit: number;
    salesDiscountDebit: number;
    salesReturnDebit: number;
    netSalesCredit: number;
    goodsIssued: number;
    goodsReceived: number;
    grossProfit: number;
    grossLoss: number;
    totalDebit: number;
    totalCredit: number;
  };
  /**
   * The period's cost of goods sold, written out. A reading of the trading
   * account's own figures -- it is in no total.
   */
  cogs: {
    opening: number;
    netPurchase: number;
    directAcquisitionCosts: number;
    closing: number;
    total: number;
  };
  /**
   * What was written off as damaged or lost in this period, at FIFO cost.
   *
   * ⚠️ SHOWN, NEVER SUMMED. The money has already left the profit through a
   * smaller closing stock, so a line that added it to the expenses would take
   * it off twice.
   */
  productOut?: number;
  /**
   * Goods received without a purchase in the same period, at the rate the books
   * held. The other direction, and the opposite sign: this one has already
   * raised the profit by making the closing stock larger.
   */
  productIn?: number;
  net: {
    grossProfit: number;
    grossLoss: number;
    expenses: NetRow[];
    incomes: NetRow[];
    totalExpense: number;
    totalIncome: number;
    netProfit: number;
    netLoss: number;
    totalDebit: number;
    totalCredit: number;
  };
};

type ProfitLossReportProps = {
  loading?: boolean;
  report: ProfitLossReportData;
  loader: ReactNode;
  onNetExpenseClick?: (row: NetRow, side: "expense" | "income") => void;
};

const toNum = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmtZero = (n: number) => thousandSeparator(n || 0);
const fmtEmptyIfZero = (n: number) => (n ? thousandSeparator(n) : "");

const ProfitLossReport = ({
  loading = false,
  report,
  loader,
  onNetExpenseClick,
}: ProfitLossReportProps) => {
  const { t } = useTranslation();
  // The numbers the rows below carry, from the same place the notes are
  // numbered: a pointer and its note cannot disagree.
  const noteIndex = profitLossNoteIndex(report);

  return (
    <div className={`overflow-x-auto ${SURFACE} text-[rgb(var(--c-text))] p-3 rounded`}>
      {loading ? loader : null}

      <div className="text-center font-semibold mb-2 dark:text-[rgb(var(--c-text))] text-[rgb(var(--c-text))] p-2">
        {t('uiLabel.TRADING ACCOUNT')}
        <NoteRef n={noteIndex.basis} />
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[rgb(var(--c-border))]">
            <th className="text-left text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">{t('uiLabel.Particulars')}</th>
            <th className="text-right text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 w-30"></th>
            <th className="text-right text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 w-[160px]">{t('reportLabel.Debit (Tk.)')}</th>
            <th className="text-right text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 w-[160px]">{t('reportLabel.Credit (Tk.)')}</th>
          </tr>
        </thead>

        <tbody>
          <tr className="border-b border-[rgb(var(--c-border))]">
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">
              {t('uiLabel.Opening Stock')}
              <NoteRef n={noteIndex.stock} />
            </td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(report.trading.opening)}</td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(0)}</td>
          </tr>

          <tr className="border-b border-[rgb(var(--c-border))]">
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">
              {t('uiLabel.Closing Stock')}
              <NoteRef n={noteIndex.stock} />
            </td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(0)}</td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(report.trading.closing)}</td>
          </tr>

          {report.trading.purchaseDiscountCredit || report.trading.purchaseReturnCredit ? (
            <tr className="border-b border-[rgb(var(--c-border))]">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 pl-6">{t('reportLabel.Purchase')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
                {fmtEmptyIfZero(report.trading.purchaseDebit)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            </tr>
          ) : null}

          {/* `!== 0`, not `> 0`: the two head values are net (see sumNatural), so
              a return that forfeited more discount than was granted makes one
              negative -- and the row still has to print, or the column stops
              adding up to the Net line below it. */}
          {report.trading.purchaseReturnCredit !== 0 ? (
            <tr className="border-b border-[rgb(var(--c-border))]">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 pl-6">{t('reportUiB.minusPurchaseReturn')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
                {fmtEmptyIfZero(report.trading.purchaseReturnCredit)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            </tr>
          ) : null}

          {report.trading.purchaseDiscountCredit !== 0 ? (
            <tr className="border-b border-[rgb(var(--c-border))]">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 pl-6">{t('reportUiB.minusPurchaseDiscount')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
                {fmtEmptyIfZero(report.trading.purchaseDiscountCredit)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            </tr>
          ) : null}

          <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">{t('reportLabel.Net Purchase')}</td>
            <td
              className={`text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right ${
                report.trading.purchaseDiscountCredit || report.trading.purchaseReturnCredit
                  ? "border-t dark:border-gray-100 border-gray-600"
                  : ""
              }`}
            ></td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(report.trading.netPurchase)}</td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(0)}</td>
          </tr>

          {report.trading.salesDiscountDebit || report.trading.salesReturnDebit ? (
            <tr className="border-b border-[rgb(var(--c-border))]">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 pl-6">{t('reportLabel.Sales')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
                {fmtEmptyIfZero(report.trading.salesCredit)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            </tr>
          ) : null}

          {report.trading.salesDiscountDebit !== 0 ? (
            <tr className="border-b border-[rgb(var(--c-border))]">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 pl-6">{t('reportUiB.minusSalesDiscount')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right w-30">
                {fmtEmptyIfZero(report.trading.salesDiscountDebit)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            </tr>
          ) : null}

          {report.trading.salesReturnDebit !== 0 ? (
            <tr className="border-b border-[rgb(var(--c-border))]">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 pl-6">{t('reportUiB.minusSalesReturn')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right w-30">
                {fmtEmptyIfZero(report.trading.salesReturnDebit)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            </tr>
          ) : null}

          <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">{t('reportLabel.Net Sales')}</td>
            <td
              className={`text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right ${
                report.trading.salesDiscountDebit || report.trading.salesReturnDebit
                  ? "border-t dark:border-gray-100 border-gray-600"
                  : ""
              }`}
            ></td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(0)}</td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(report.trading.netSalesCredit)}</td>
          </tr>

          {/* Only shown when goods actually crossed a branch line -- on the
              many branches that never transfer, the report reads as before. */}
          {report.trading.goodsReceived > 0 ? (
            <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">{t('reportLabel.Goods Received from Branch')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
                {fmtZero(report.trading.goodsReceived)}
              </td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(0)}</td>
            </tr>
          ) : null}

          {report.trading.goodsIssued > 0 ? (
            <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">{t('reportLabel.Goods Issued to Branch')}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(0)}</td>
              <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
                {fmtZero(report.trading.goodsIssued)}
              </td>
            </tr>
          ) : null}

          <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">
              {report.trading.grossProfit > 0 ? "Gross Profit" : "Gross Loss"}
            </td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
              {fmtZero(report.trading.grossProfit > 0 ? report.trading.grossProfit : 0)}
            </td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">
              {fmtZero(report.trading.grossLoss > 0 ? report.trading.grossLoss : 0)}
            </td>
          </tr>

          <tr className="font-semibold border-t-2 dark:border-gray-300 border-gray-600">
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2">{t('uiLabel.Total')}</td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right"></td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(report.trading.totalDebit)}</td>
            <td className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right">{fmtZero(report.trading.totalCredit)}</td>
          </tr>
        </tbody>
      </table>

      {/* Cost of goods sold, written out. The trading account states the two
          stock figures and the purchase at opposite ends of the page and never
          says what they come to; this says it. It is a reading of those same
          figures -- nothing here is added to the totals above or below. */}
      <div className="text-center font-semibold mt-6 mb-2 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
        {t('uiLabel.COST OF GOODS SOLD')}
      </div>

      <table className="w-full text-sm text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
        <tbody>
          {[
            { label: t('uiLabel.Opening Stock'), value: report.cogs.opening, sign: "" },
            { label: t('reportLabel.Net Purchase'), value: report.cogs.netPurchase, sign: "+" },
            {
              label: t('reportLabel.Direct Acquisition Costs'),
              value: report.cogs.directAcquisitionCosts,
              sign: "+",
              note: String(noteIndex.acquisition),
            },
            // The stock-movement note when the period moved stock either way
            // -- the note is absent when it did neither, and so is the pointer.
            {
              label: t('uiLabel.Closing Stock'),
              value: report.cogs.closing,
              sign: "-",
              note: noteIndex.stockMovement
                ? String(noteIndex.stockMovement)
                : undefined,
            },
          ].map((line) => (
            <tr key={line.label} className="border-b border-[rgb(var(--c-border))]">
              <td className="p-2 pl-6">
                {line.sign ? `${line.sign} ` : ""}
                {line.label}
                {line.note ? <NoteRef n={line.note} /> : null}
              </td>
              <td className="p-2 text-right w-[160px]">{fmtZero(line.value)}</td>
            </tr>
          ))}

          <tr className="border-t font-semibold border-gray-600 dark:border-gray-300">
            <td className="p-2">
              = Cost of Goods Sold
              <NoteRef n={noteIndex.cogs} />
            </td>
            <td className="p-2 text-right">{fmtZero(report.cogs.total)}</td>
          </tr>
        </tbody>
      </table>

      <div className="text-center font-semibold mt-6 mb-2 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
        {t('uiLabel.NET PROFIT OR LOSS ACCOUNT')}
      </div>

      <table className="w-full text-sm text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
        <thead>
          <tr className="border-b border-[rgb(var(--c-border))]">
            <th className="text-left p-2">{t('uiLabel.Particulars')}</th>
            <th className="text-right p-2"></th>
            <th className="text-right p-2 w-[160px]">{t('reportLabel.Debit (Tk.)')}</th>
            <th className="text-right p-2 w-[160px]">{t('reportLabel.Credit (Tk.)')}</th>
          </tr>
        </thead>

        <tbody>
          <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
            <td className="p-2">{report.net.grossProfit > 0 ? "Gross Profit B/F" : "Gross Loss B/F"}</td>
            <td></td>
            <td className="p-2 text-right">{fmtZero(report.net.grossLoss > 0 ? report.net.grossLoss : 0)}</td>
            <td className="p-2 text-right">{fmtZero(report.net.grossProfit > 0 ? report.net.grossProfit : 0)}</td>
          </tr>

          {report.net.expenses.map((r, idx) => (
            <tr key={`exp-${idx}`} className="border-b border-[rgb(var(--c-border))]">
              <td className="p-2 pl-6">
                {onNetExpenseClick ? (
                  <Button
                    type="button"
                    onClick={() => onNetExpenseClick(r, "expense")}
                    className="text-left text-sky-700 underline decoration-dotted underline-offset-4 transition hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-200"
                  >
                    (-) {r.name}
                  </Button>
                ) : (
                  <> (-) {r.name}</>
                )}
              </td>
              <td className="p-2 text-right">{fmtZero(toNum(r.debit))}</td>
              <td></td>
              <td className="p-2 text-right"></td>
            </tr>
          ))}

          <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
            <td className="p-2">{t('reportLabel.Total Expense')}</td>
            <td
              className={`text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] p-2 text-right w-30 ${
                report.net.expenses.length > 0 ? "border-t dark:border-gray-100 border-gray-600" : ""
              }`}
            ></td>
            <td className="p-2 text-right">{fmtZero(report.net.totalExpense)}</td>
            <td className="p-2 text-right"></td>
          </tr>

          {report.net.incomes.length > 0 ? (
            <>
              {/* ⚠️ The income rows open the same summary the expense rows do.
                  The server's summary is a list of the heads under a level-3
                  with their debit, credit and difference -- it was never
                  expense-shaped, only named that way, so an income line needs
                  no endpoint of its own.

                  Each group is followed by the accounts it is made of, one
                  step further in. Without them a year's income can read as a
                  single line: everything but the sales figures is filed under
                  one level-3 here, so a commission and an interest are
                  invisible behind the group's own name. The children are
                  inside the group's amount, never beside it -- the totals
                  below are untouched by them. */}
              {report.net.incomes.map((r, idx) => (
                <Fragment key={`inc-${idx}`}>
                  <tr className="border-b border-[rgb(var(--c-border))]">
                    <td className="p-2 pl-6">
                      {onNetExpenseClick ? (
                        <Button
                          type="button"
                          onClick={() => onNetExpenseClick(r, "income")}
                          className="text-left text-sky-700 underline decoration-dotted underline-offset-4 transition hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-200"
                        >
                          {r.name}
                        </Button>
                      ) : (
                        <>{r.name}</>
                      )}
                      <NoteRef n={noteIndex.income} />
                    </td>
                    <td className="p-2 text-right">{fmtZero(toNum(r.credit))}</td>
                    <td className="p-2 text-right"></td>
                    <td className="p-2 text-right"></td>
                  </tr>

                  {(r.children || []).map((child, cIdx) => (
                    <tr
                      key={`inc-${idx}-${cIdx}`}
                      className="border-b border-[rgb(var(--c-border))] text-gray-600 dark:text-gray-400"
                    >
                      <td className="p-2 pl-12">{child.name}</td>
                      <td className="p-2 text-right">{fmtZero(toNum(child.credit))}</td>
                      <td className="p-2 text-right"></td>
                      <td className="p-2 text-right"></td>
                    </tr>
                  ))}
                </Fragment>
              ))}

              <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
                <td className="p-2">{t('reportLabel.Total Income')}</td>
                <td
                  className={`p-2 text-right ${
                    report.net.incomes.length > 0 ? "border-t dark:border-gray-100 border-gray-600" : ""
                  }`}
                ></td>
                <td className="p-2 text-right"></td>
                <td className="p-2 text-right">{fmtZero(report.net.totalIncome)}</td>
              </tr>
            </>
          ) : null}

          <tr className="border-b border-[rgb(var(--c-border))] font-semibold">
            <td className="p-2">{report.net.netProfit > 0 ? "Net Profit" : "Net Loss"}</td>
            <td className="p-2 text-right"></td>
            <td className="p-2 text-right">{fmtZero(report.net.netProfit > 0 ? report.net.netProfit : 0)}</td>
            <td className="p-2 text-right">{fmtZero(report.net.netLoss > 0 ? report.net.netLoss : 0)}</td>
          </tr>

          <tr className="font-semibold border-t-2 dark:border-gray-300 border-gray-600">
            <td className="p-2">{t('uiLabel.Total')}</td>
            <td className="p-2 text-right"></td>
            <td className="p-2 text-right">{fmtZero(report.net.totalDebit)}</td>
            <td className="p-2 text-right">{fmtZero(report.net.totalCredit)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export default ProfitLossReport;
