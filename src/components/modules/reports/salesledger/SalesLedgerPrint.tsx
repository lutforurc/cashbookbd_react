import { formatAppDate } from '../../../utils/utils-functions/appDate';
import React, { forwardRef, useMemo } from "react";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import PrintStyles from "../../../utils/utils-functions/PrintStyles";
import PadPrinting from "../../../utils/utils-functions/PadPrinting";
import PrintFooter from "../../../utils/utils-functions/PrintFooter";
import SalesLedgerCalculator from "../../../utils/calculators/SalesLedgerCalculator";
import { getRelevantCoaName } from "../utils/ledgerNameResolver";
import { ledgerProductLabel } from "../utils/ledgerProductLabel";
import { formatDateUsdToBd, formatLongDateUsdToBd } from "../../../utils/utils-functions/formatDate";
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';

type Props = {
  rows: any[];
  branchName?: string;
  accountName?: string;
  productName?: string;
  startDate?: Date | string | null;
  endDate?: Date | string | null;

  title?: string; // default "Sales Ledger"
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
 * the paper's own ink.
 *
 * ⚠️ -mx-2/px-2 IS WHAT MAKES IT CROSS THE CELL: the print table's cells carry
 * px-2, so a plain `border-b` would stop an 8px gutter short on each side.
 * `border-gray-900` is the colour every other rule on this sheet is drawn in.
 */
const printDetailLineClass = '-mx-2 border-b border-gray-900 px-2';

/** A rule only between two product lines -- none under the last, none for one product. */
const printDetailRule = (_hasNote: boolean, index: number, length: number) =>
  index < length - 1 ? printDetailLineClass : '';

const SalesLedgerPrint = forwardRef<HTMLDivElement, Props>(
  (
    {
      rows = [],
      branchName,
      accountName,
      productName,
      startDate,
      endDate,
      title = "Sales Ledger",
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
    // Bill charges: all three for a real-estate branch, else only those some row carries.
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

    const startText = startDate || "-";
    const endText = endDate || "";

    const ledgerCalc = useMemo(
      () => new SalesLedgerCalculator(rowsArr || []),
      [rowsArr]
    );

    const totalQuantity = ledgerCalc.getTotalQuantity();
    const totalPayment = ledgerCalc.getTotalPayment(); // Total (sales total)
    const grandTotal = ledgerCalc.getGrandTotal(); // Received
    const totalDiscount = ledgerCalc.getDiscountTotal();
    const totalBalance = ledgerCalc.getTotalBalance(); // Due

    const parseNumber = (v: any) => {
      if (v == null) return NaN;
      if (typeof v === "number") return v;
      const cleaned = String(v).replace(/[^\d.-]/g, "");
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : NaN;
    };

    const getAllAccDetails = (row: any) => {
      const masters = Array.isArray(row?.acc_transaction_master)
        ? row.acc_transaction_master
        : row?.acc_transaction_master
        ? [row.acc_transaction_master]
        : [];

      return masters.reduce((acc: any[], m: any) => {
        if (Array.isArray(m?.acc_transaction_details))
          acc.push(...m.acc_transaction_details);
        return acc;
      }, []);
    };

    const getDiscountValue = (row: any) => {
      // discount coa4_id = 23 (debit)
      const allDetails = getAllAccDetails(row);
      const discount = allDetails
        .filter((d: any) => d?.coa4_id === 23)
        .reduce((s: number, d: any) => {
          const n = parseNumber(d?.debit);
          return s + (Number.isFinite(n) ? n : 0);
        }, 0);

      return discount;
    };

    const getReceivedValue = (row: any) => {
      // received coa4_id = 17 (debit)
      const allDetails = getAllAccDetails(row);
      const received = allDetails
        .filter((d: any) => d?.coa4_id === 17)
        .reduce((s: number, d: any) => {
          const n = parseNumber(d?.debit);
          return s + (Number.isFinite(n) ? n : 0);
        }, 0);

      return received;
    };

    // ✅ Dynamic font for long product names (no ellipsis, no cut)
    const getProductFs = (name: string, baseFs: number) => {
      const len = (name || "").trim().length;

      if (len > 35) return Math.max(baseFs - 4, 7);
      if (len > 28) return Math.max(baseFs - 3, 7);
      if (len > 20) return Math.max(baseFs - 2, 7);
      if (len > 16) return Math.max(baseFs - 1, 7);

      return baseFs;
    };

    const getCompactLineHeight = (currentFs: number) => {
      if (currentFs <= 7) return 1.05;
      if (currentFs <= 8) return 1.1;
      if (currentFs <= 9) return 1.2;
      return 1.3;
    };

    const makeLabel = (detail: any) =>
      ledgerProductLabel(detail, String(stockReportType) === "1");

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pIdx) => {
          return (
            <div key={pIdx} className="print-page">
              <PadPrinting />

              {/* header */}
              <div className="mb-2">
                <h1
                  style={{ fontSize: fs + 2 }}
                  className="font-bold text-center"
                >
                  {title}
                </h1>
                <div className="mt-2 grid grid-cols-1 gap-1 text-xs">
                  <div>
                    <span className="font-semibold">{rl('Report Date:')}</span>{" "}
                    {startText?.toString()} { formatLongDateUsdToBd(endText.toString()) ? `to ${ formatLongDateUsdToBd(endText.toString())}` : ""}
                  </div>

                  {(branchName || accountName || productName) && (
                    <div className="grid grid-cols-1 gap-1">
                      {branchName ? (
                        <div>
                          <span className="font-semibold">{t('uiLabel.Branch')}:</span>{" "}
                          {branchName}
                        </div>
                      ) : null}
                      {accountName ? (
                        <div>
                          <span className="font-semibold">{t('uiLabel.Account')}:</span>{" "}
                          {accountName}
                        </div>
                      ) : null}
                      {productName ? (
                        <div>
                          <span className="font-semibold">{t('uiLabel.Product')}:</span>{" "}
                          {productName}
                        </div>
                      ) : null}
                    </div>
                  )}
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
                        className="border border-gray-900 px-2 py-2 w-20 text-left"
                      >
                        {t('uiLabel.Chal. & Date')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 text-left"
                      >
                        {t('uiLabel.Product & Details')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-16 text-right"
                      >
                        {t('uiLabel.Qty')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-20 text-right"
                      >
                        {t('uiLabel.Rate')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-20 text-right"
                      >
                        {t('uiLabel.Total')}
                      </th>
                      {chargeCols.map((c) => (
                        <th
                          key={c.key}
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-2 w-20 text-right"
                        >
                          {c.label}
                        </th>
                      ))}
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-10 text-right"
                      >
                        {t('uiLabel.Disc.')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-18 text-right"
                      >
                        {t('uiLabel.Received')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-14 text-right"
                      >
                        {t('uiLabel.Due')}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {pageRows.length ? (
                      pageRows.map((row: any, idx: number) => {
                        const details = row?.sales_master?.details || [];
                        const coaName = getRelevantCoaName(row);

                        const discountValue = getDiscountValue(row);
                        const receivedValue = getReceivedValue(row);

                        const total = parseNumber(row?.sales_master?.total);
                        const due =
                          (Number.isFinite(total) ? (total as number) : 0) -
                          (Number.isFinite(receivedValue) ? receivedValue : 0) -
                          (Number.isFinite(discountValue) ? discountValue : 0);

                        const remarks =
                          row?.acc_transaction_master?.[0]
                            ?.acc_transaction_details?.[0]?.remarks ?? "";
                        const notes = row?.sales_master?.notes ?? row?.notes ?? "";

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
                              style={{ fontSize: fs - 1 }}
                              className="border border-gray-900 px-2 py-1 text-left"
                            >
                              <div
                                style={{
                                  fontSize: fs - 1,
                                  lineHeight: getCompactLineHeight(fs - 2),
                                }}
                              >
                                {row?.challan_no || ""}
                              </div>
                              <div
                                style={{
                                  fontSize: fs - 1,
                                  lineHeight: getCompactLineHeight(fs),
                                }}
                              >
                                {formatAppDate(row?.challan_date) || row?.challan_date || ""}
                              </div>
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 align-top"
                            >
                              <div
                                className="w-full max-w-4xl"
                                style={{ lineHeight: getCompactLineHeight(fs) }}
                              >
                                {coaName ? (
                                  <div className="font-semibold">{coaName}</div>
                                ) : null}

                                {showProductDetails &&
                                  Array.isArray(details) &&
                                  details.length > 0 &&
                                  details.map((detail: any, i: number) => {
                                    const label = makeLabel(detail);

                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`whitespace-nowrap font-semibold ${printDetailRule(Boolean(notes), i, details.length)}`}
                                        style={{
                                          fontSize: getProductFs(label, fs),
                                          lineHeight: getCompactLineHeight(
                                            getProductFs(label, fs)
                                          ),
                                        }}
                                      >
                                        {label}
                                      </div>
                                    );
                                  })}
                                  {notes ? (
                                  <div
                                    style={{
                                      fontSize: fs,
                                      lineHeight: getCompactLineHeight(fs),
                                    }}
                                    className="text-xs"
                                  >
                                    {notes}
                                  </div>
                                ) : null} 
                              </div>
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 py-1 text-right ${details.length === 1 ? 'align-middle' : 'align-top'}`}
                            >
                              {showProductDetails && details?.length ? (
                                <>
                                  {/* The account line the product cell draws above
                                      its products, stood in for here so the rules
                                      below it land level across the row. */}
                                  {coaName && details.length > 1 ? (
                                    <div
                                      className="invisible select-none"
                                      style={{ fontSize: fs, lineHeight: getCompactLineHeight(fs) }}
                                      aria-hidden="true"
                                    >
                                      &nbsp;
                                    </div>
                                  ) : null}
                                  {details.map((detail: any, i: number) => {
                                    const label = makeLabel(detail);
                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`leading-normal ${printDetailRule(Boolean(notes), i, details.length)}`}
                                        style={{
                                          fontSize: getProductFs(label, fs),
                                          lineHeight: getCompactLineHeight(
                                            getProductFs(label, fs)
                                          ),
                                        }}
                                      >
                                        {thousandSeparator(detail?.quantity)}{" "}
                                        {/* {detail?.product?.unit?.name ?? ""} */}
                                      </div>
                                    );
                                  })}
                                </>
                              ) : "-"}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 py-1 text-right ${details.length === 1 ? 'align-middle' : 'align-top'}`}
                            >
                              {showProductDetails && details?.length ? (
                                <>
                                  {coaName && details.length > 1 ? (
                                    <div
                                      className="invisible select-none"
                                      style={{ fontSize: fs, lineHeight: getCompactLineHeight(fs) }}
                                      aria-hidden="true"
                                    >
                                      &nbsp;
                                    </div>
                                  ) : null}
                                  {details.map((detail: any, i: number) => {
                                    const label = makeLabel(detail);
                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`leading-normal ${printDetailRule(Boolean(notes), i, details.length)}`}
                                        style={{
                                          fontSize: getProductFs(label, fs),
                                          lineHeight: getCompactLineHeight(
                                            getProductFs(label, fs)
                                          ),
                                        }}
                                      >
                                        {detail?.sales_price ? thousandSeparator(detail?.sales_price) : "-"}
                                      </div>
                                    );
                                  })}
                                </>
                              ) : "-"}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 px-2 py-1 text-right ${details.length === 1 ? 'align-middle' : 'align-top'}`}
                            >
                              {showProductDetails && details?.length ? (
                                <>
                                  {coaName && details.length > 1 ? (
                                    <div
                                      className="invisible select-none"
                                      style={{ fontSize: fs, lineHeight: getCompactLineHeight(fs) }}
                                      aria-hidden="true"
                                    >
                                      &nbsp;
                                    </div>
                                  ) : null}
                                  {details.map((detail: any, i: number) => {
                                    const label = makeLabel(detail);
                                    return (
                                      <div
                                        key={detail?.id ?? i}
                                        className={`leading-normal ${printDetailRule(Boolean(notes), i, details.length)}`}
                                        style={{
                                          fontSize: getProductFs(label, fs),
                                          lineHeight: getCompactLineHeight(
                                            getProductFs(label, fs)
                                          ),
                                        }}
                                      >
                                        {detail?.sales_price 
                                          ? thousandSeparator(
                                              Math.floor(
                                                detail?.quantity * detail?.sales_price
                                              )
                                            )
                                          : "-"}
                                      </div>
                                    );
                                  })}
                                </>
                              ) : (total ? thousandSeparator(total) : "-")}
                            </td>

                            {chargeCols.map((c) => (
                              <td
                                key={c.key}
                                style={{ fontSize: fs }}
                                className="border border-gray-900 px-2 py-1 text-right align-top"
                              >
                                {Number(row?.[c.key]) ? thousandSeparator(Number(row[c.key])) : "-"}
                              </td>
                            ))}
                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-right align-top"
                            >
                              {discountValue
                                ? thousandSeparator(discountValue)
                                : "-"}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-right align-top"
                            >
                              {receivedValue
                                ? thousandSeparator(receivedValue)
                                : "-"}
                            </td>

                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-right align-top"
                            >
                              {thousandSeparator(due)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={9 + chargeCols.length}
                          className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                        >
                          {t('uiLabel.No data found')}
                        </td>
                      </tr>
                    )}
                  </tbody>

                  {/* ⚠️ A ROW OF THE TABLE, NOT A STRIP UNDER IT. Drawn outside,
                      its rules were its own: two lines of the same colour but
                      with no sides, floating below a table whose frame they did
                      not continue -- it read as a separate box rather than the
                      table's last row. As a cell it is bounded by the table's
                      own border on all four sides, its top rule collapses into
                      the last detail row's bottom rule (border-collapse), and
                      both side edges line up with the table's. */}
                  {rowsArr?.length > 0 && pIdx === pages.length - 1 && (
                    <tfoot>
                      <tr className="avoid-break">
                        <td
                          colSpan={9 + chargeCols.length}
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
                                Discount: {thousandSeparator(totalDiscount)}
                              </div>
                              <div>
                                Received: {thousandSeparator(grandTotal)}
                              </div>
                              <div>
                                Balance: {thousandSeparator(totalBalance)}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Pinned only when the report did not cut its own pages -- see
                  the full note in PurchaseLedgerPrint.tsx. */}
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

SalesLedgerPrint.displayName = "SalesLedgerPrint";
export default SalesLedgerPrint;
