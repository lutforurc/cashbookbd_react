import { formatAppDate } from '../../../utils/utils-functions/appDate';
import React, { forwardRef, useMemo } from "react";
import dayjs from "dayjs";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import PurchaseLedgerCalculator from "../../../utils/calculators/PurchaseLedgerCalculator";
import { getRelevantCoaName } from "../utils/ledgerNameResolver";
import { ledgerProductLabel } from "../utils/ledgerProductLabel";
import { purchaseExtraCharges, purchaseInvoiceTotal } from "../utils/purchaseInvoiceTotal";
import PrintStyles from "../../../utils/utils-functions/PrintStyles";
import PadPrinting from "../../../utils/utils-functions/PadPrinting";
import PrintFooter from "../../../utils/utils-functions/PrintFooter";
import { useSelector } from "react-redux";
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';

type Props = {
  rows: any[];
  branchName?: string;
  accountName?: string;
  productName?: string;
  startDate?: Date | string | null;
  endDate?: Date | string | null;

  // same style controls like CashBookPrint
  title?: string; // default "Purchase Ledger"
  rowsPerPage?: number; // default 8
  fontSize?: number; // default 9
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (!Array.isArray(data)) return [[]];
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out;
};

/**
 * The rule under one product line on the printed sheet -- the screen's rule in
 * the paper's own ink. -mx-2/px-2 runs it to the cell edges, since the print
 * table's cells are px-2, and border-gray-900 is the colour of every other rule
 * on this sheet.
 */
const printDetailLineClass = '-mx-2 border-b border-gray-900 px-2';

/**
 * ...and the row's last line is left to the cell's own border to close.
 *
 * ⚠️ One product, no rule: as on the screen, a single item's figures sit in one
 * cell, centred, with no stand-in lines above or below (see the numeric cells).
 */
const printDetailRule = (hasNote: boolean, index: number, length: number) =>
  length > 1 && (index < length - 1 || hasNote) ? printDetailLineClass : '';

const PurchaseLedgerPrint = forwardRef<HTMLDivElement, Props>(
  (
    {
      rows = [],
      branchName,
      accountName,
      productName,
      startDate,
      endDate,
      title = "Purchase Ledger",
      rowsPerPage = 8,
      fontSize,
    },
    ref
  ) => {
    const { t } = useTranslation();
    const settings = useSelector((state: any) => state.settings);
    const stockReportType = settings?.data?.branch?.stock_report_type;
    // Branch > Invoice Setup > "Show Product Information in Ledger Details".
    // Unset prints them, as the paper always has; only an explicit '0' hides
    // the product lines. The account, the note and the numeric columns stay.
    const showProductDetails =
      String(settings?.data?.branch?.ledger_show_product_details ?? '1') !== '0';
    const rowsArr: any[] = Array.isArray(rows) ? rows : [];
    const pages = chunkRows(rowsArr, rowsPerPage);
    // Bill charges: a column only when some row carries it.
    const chargeCols = [
      { key: 'service_charge', label: 'Service Charge' },
      { key: 'transportation', label: 'Transportation' },
      { key: 'tds_vat', label: 'TDS / VAT' },
    ].filter(
      (c) =>
        Number(settings?.data?.branch?.business_type_id) === 9 ||
        rowsArr.some((r: any) => Number(r?.[c.key]) > 0),
    );
    const fs = Number.isFinite(fontSize) ? (fontSize as number) : 9;

    const startText = startDate;
    const endText = endDate;

    const purchaseCalc = useMemo(
      () => new PurchaseLedgerCalculator(rowsArr || []),
      [rowsArr]
    );
    const totalQuantity = purchaseCalc.getTotalQuantity();
    const totalPayment = purchaseCalc.getTotalPayment();
    const discountTotal = purchaseCalc.getDiscountTotal();
    const extraChargeTotal = rowsArr.reduce((sum: number, r: any) => sum + purchaseExtraCharges(r), 0);
    const grandTotal = purchaseCalc.getGrandTotal();


    const getProductFs = (name: string, baseFs: number) => {
      const len = (name || "").trim().length;
 
      if (len > 35) return Math.max(baseFs - 4, 7);
      if (len > 28) return Math.max(baseFs - 3, 7);
      if (len > 20) return Math.max(baseFs - 2, 7);
      if (len > 16) return Math.max(baseFs - 1, 7);

      return baseFs;
    };

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pIdx) => {
          return (
            <div key={pIdx} className="print-page">
              <PadPrinting />

              {/* Per-page header (prints on every page) */}
              <div className="mb-4">
                <h1 className="text-2xl font-bold text-center">{title}</h1>

                <div className="mt-1 grid grid-cols-1 gap-1 text-xs">
                  <div>
                    <span className="font-semibold">{rl('Report Date:')}</span>{" "}
                    {startText || "-"} {endText ? `to ${endText}` : ""}
                  </div>
                </div>
              </div>
              <div className="w-full overflow-hidden">
                <table className="w-full table-fixed border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-10 text-center"
                      >
                        {t('uiLabel.Sl')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-22 text-center"
                      >
                        {t('uiLabel.Chal. & Date')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 text-left"
                      >
                        {t('uiLabel.Description')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-18 text-center"
                      >
                        {t('uiLabel.Qty')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-20 text-center"
                      >
                        {t('uiLabel.Rate')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-24 text-center"
                      >
                        {t('uiLabel.Total')}
                      </th>
                      {chargeCols.map((c) => (
                        <th
                          key={c.key}
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-2 w-20 text-center"
                        >
                          {c.label}
                        </th>
                      ))}
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-16 text-center"
                      >
                        {t('uiLabel.Discount')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-18 text-center"
                      >
                        {t('uiLabel.Payment')}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {pageRows.length ? (
                      pageRows.map((row: any, idx: number) => {
                        // Discount (coa4_id === 40)
                        const discountTrx = row?.acc_transaction_master?.find(
                          (tm: any) =>
                            tm?.acc_transaction_details?.some(
                              (d: any) => d?.coa4_id === 40
                            )
                        );
                        const discountValue =
                          discountTrx?.acc_transaction_details?.find(
                            (d: any) => d?.coa4_id === 40
                          )?.credit;

                        // Payment (coa4_id === 17)
                        const paymentTrx = row?.acc_transaction_master?.find(
                          (tm: any) =>
                            tm?.acc_transaction_details?.some(
                              (d: any) => d?.coa4_id === 17
                            )
                        );
                        const paymentValue =
                          paymentTrx?.acc_transaction_details?.find(
                            (d: any) => d?.coa4_id === 17
                          )?.credit;

                        const coaName = getRelevantCoaName(row);
                        const details = row?.purchase_master?.details || [];
                        // The invoice's own total, for the one summary line the
                        // Total column reads when product information is off.
                        const invoiceTotal = purchaseInvoiceTotal(row);

                        return (
                          <tr
                            key={row?.id ?? `${pIdx}-${idx}`}
                            className="avoid-break align-top"
                          >
                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-center"
                            >
                              {row?.sl_number ?? idx + 1 + pIdx * rowsPerPage}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-center leading-normal"
                            >
                              <div className={`text-[${fs - 2}px]`}>
                                {row?.challan_no || ""}
                              </div>
                              <div className={`text-[${fs}px]`}>
                                {formatAppDate(row?.challan_date) || row?.challan_date || ""}
                              </div>
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1"
                            >
                              <div className="w-full max-w-4xl leading-normal">
                                {/* Product list */}
                                {/* COA Name */}
                                {coaName ? (
                                  <div className="font-semibold">
                                    {coaName}
                                  </div>
                                ) : null}
                                
                                {showProductDetails &&
                                  Array.isArray(details) && details.length > 0 &&
                                  details.map((detail: any, i: number) => {
                                    const label = ledgerProductLabel(detail, String(stockReportType) === "1");

                                    return (
                                      
                                        <div
                                          key={detail?.id ?? i}
                                          className={`leading-normal whitespace-nowrap ${printDetailRule(Boolean(row?.purchase_master?.notes), i, details.length)}`}
                                          style={{ fontSize: getProductFs(label, fs) }}
                                        >
                                          {label}
                                        </div>
                                     
                                    );
                                  })}
                                
                                { row?.purchase_master?.notes ? (
                                  <div className="mt-1 text-xs">
                                    {row?.purchase_master?.notes}
                                  </div>
                                ) : null}
                              </div>
                            </td>
                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 py-1 text-right ${details.length > 1 ? "align-top" : "align-middle"}`}
                            >
                              {showProductDetails && details.length ? (
                                <>
                                  {/* The account line the product cell draws above
                                      its products, stood in for here so the rules
                                      below it land level across the row. */}
                                  {coaName && details.length > 1 ? (
                                    <div
                                      className="leading-normal invisible select-none"
                                      style={{ fontSize: fs }}
                                      aria-hidden="true"
                                    >
                                      &nbsp;
                                    </div>
                                  ) : null}
                                  {details.map((detail: any, i: number) => {
                                    const label = ledgerProductLabel(detail, String(stockReportType) === "1");

                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`leading-normal ${printDetailRule(Boolean(row?.purchase_master?.notes), i, details.length)}`}
                                        style={{ fontSize: getProductFs(label, fs) }}
                                      >
                                        { thousandSeparator(detail?.quantity ?? 0) }
                                      </div>
                                    );
                                  })}
                                </>
                              ) : "-"}
                            </td>
                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 py-1 text-right ${details.length > 1 ? "align-top" : "align-middle"}`}
                            >
                              {showProductDetails && details.length ? (
                                <>
                                  {coaName && details.length > 1 ? (
                                    <div
                                      className="leading-normal invisible select-none"
                                      style={{ fontSize: fs }}
                                      aria-hidden="true"
                                    >
                                      &nbsp;
                                    </div>
                                  ) : null}
                                  {details.map((detail: any, i: number) => {
                                    const label = ledgerProductLabel(detail, String(stockReportType) === "1");

                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`leading-normal ${printDetailRule(Boolean(row?.purchase_master?.notes), i, details.length)}`}
                                        style={{ fontSize: getProductFs(label, fs) }}
                                      >
                                        {thousandSeparator(
                                          (detail?.purchase_price || 0) )}
                                      </div>
                                    );
                                  })}
                                </>
                              ) : "-"}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 py-1 text-right ${details.length > 1 ? "align-top" : "align-middle"}`}
                            >
                              {showProductDetails && details.length ? (
                                <>
                                  {coaName && details.length > 1 ? (
                                    <div
                                      className="leading-normal invisible select-none"
                                      style={{ fontSize: fs }}
                                      aria-hidden="true"
                                    >
                                      &nbsp;
                                    </div>
                                  ) : null}
                                  {details.map((detail: any, i: number) => {
                                    const label = ledgerProductLabel(detail, String(stockReportType) === "1");

                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`leading-normal ${printDetailRule(Boolean(row?.purchase_master?.notes), i, details.length)}`}
                                        style={{ fontSize: getProductFs(label, fs) }}
                                      >
                                        {thousandSeparator(
                                          (detail?.purchase_price || 0) * (detail?.quantity || 0))}
                                      </div>
                                    );
                                  })}
                                </>
                              ) : (invoiceTotal ? thousandSeparator(invoiceTotal) : "-")}
                            </td>

                            {chargeCols.map((c) => (
                              <td
                                key={c.key}
                                style={{ fontSize: fs }}
                                className="border border-gray-900 px-2 py-1 text-right"
                              >
                                {Number(row?.[c.key]) ? thousandSeparator(Number(row[c.key])) : "-"}
                              </td>
                            ))}
                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-right"
                            >
                              {discountValue
                                ? thousandSeparator(discountValue)
                                : "-"}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-right"
                            >
                              {paymentValue
                                ? thousandSeparator(paymentValue)
                                : "-"}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={8 + chargeCols.length}
                          className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                        >
                          {t('uiLabel.No data found')}
                        </td>
                      </tr>
                    )}
                  </tbody>

                  {/* ⚠️ A ROW OF THE TABLE, NOT A STRIP UNDER IT -- same note
                      as SalesLedgerPrint.tsx. Outside the table the summary
                      drew its own two rules with no sides and no column frame,
                      so it read as a separate box under the details table
                      instead of that table's last row.

                      ⚠️ AND 8, NOT 9. This table has EIGHT headings -- unlike
                      Sales it has no Balance column -- and an HTML table takes
                      its column count from the widest row, so a stray
                      `colSpan={9}` here quietly added a ninth phantom column
                      that stole width from the eight real ones: every detail
                      row ended short of the table's right edge and only the
                      summary reached it. The number must equal the headings
                      above. */}
                  {rowsArr?.length > 0 && pIdx === pages.length - 1 && (
                    <tfoot>
                      <tr className="avoid-break">
                        <td
                          colSpan={8 + chargeCols.length}
                          className="border border-gray-900 px-2 py-1"
                        >
                          <div
                            className="flex items-center justify-end gap-3 whitespace-nowrap font-bold"
                            style={{ fontSize: Math.max(fs - 2, 7) }}
                          >
                            <div>{t('uiLabel.Grand Total')}</div>
                            <div className="flex gap-3">
                              <div>
                                Quantity: {thousandSeparator(totalQuantity)}
                              </div>
                              <div>Total: {thousandSeparator(totalPayment)}</div>
                              <div>
                                Discount: {thousandSeparator(discountTotal)}
                              </div>
                              <div>Payment: {thousandSeparator(grandTotal)}</div>
                              <div>
                                Balance:{" "}
                                {thousandSeparator(
                                  totalPayment + extraChargeTotal - grandTotal - discountTotal
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* ⚠️ PINNED ONLY WHEN THE REPORT DID NOT CUT ITS OWN PAGES. The
                  Rows box starts at 0 (see PurchaseLedger.tsx's perPage state),
                  which makes the whole report one unbroken flex box -- and
                  `mt-auto` alone only reaches the foot of a box whose own
                  height is still the sheet's. A box that grew past it has
                  nothing left for `mt-auto` to push into, so the line came to
                  rest under the last row instead. Pinned, it is repainted at
                  the foot of every sheet.

                  A numbered run keeps the in-flow line: one block per sheet,
                  so `mt-auto` already holds each copy at the foot of its own
                  sheet, and it can say which page this is. */}
              <PrintFooter
                fixed={pages.length === 1}
                page={pIdx + 1}
                total={pages.length}
                fontSize={fs}
              />

              {pIdx !== pages.length - 1 && <div className="page-break" />}

            </div>
          );
        })}
      </div>
    );
  }
);

PurchaseLedgerPrint.displayName = "PurchaseLedgerPrint";
export default PurchaseLedgerPrint;