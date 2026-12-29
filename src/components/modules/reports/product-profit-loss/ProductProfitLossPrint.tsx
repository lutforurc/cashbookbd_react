import React from "react";
import dayjs from "dayjs";
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import PadPrinting from "../../../utils/utils-functions/PadPrinting";
import PrintFooter from "../../../utils/utils-functions/PrintFooter";
import PrintStyles from "../../../utils/utils-functions/PrintStyles";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';

export type ProductProfitPrintRow = {
  sl?: number;
  vr_no?: string | number | null;
  vr_date?: string | null;
  purchase_invoice?: string | null;
  purchase_vr_no?: string | number | null;
  purchase_invoice_no?: string | number | null;
  purchase_invoices?: Array<string | number | null> | null;
  purchase_details?: Array<Record<string, any>> | null;
  product_name?: string;
  sold_qty?: number;
  unit_purchase_rate?: number | null;
  purchase_total?: number | null;
  unit_sale_rate?: number | null;
  sale_total?: number | null;
  profit?: number | null;
  warning?: string;
};

export const formatVoucherDate = (value: string | null | undefined) => {
  if (!value) return "-";

  // The server sends d/m/Y ('02/12/2026'); dayjs() would read it month-first.
  return formatAppDate(value) || value;
};

const normalizeTextList = (values: Array<unknown>) => {
  const seen = new Set<string>();

  return values
    .map((value) => {
      if (value === null || value === undefined) return "";
      return String(value).trim();
    })
    .filter((value) => {
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
};

export const getPurchaseInvoiceText = (row: ProductProfitPrintRow) => {
  const detailLines = Array.isArray(row?.purchase_details)
    ? row.purchase_details.flatMap((detail) =>
        normalizeTextList([
          detail?.purchase_invoice,
          detail?.purchase_invoice_no,
          detail?.purchase_vr_no,
          detail?.invoice_no,
          detail?.vr_no,
          detail?.label,
        ])
      )
    : [];

  const lines = normalizeTextList([
    row?.purchase_invoice,
    row?.purchase_vr_no,
    row?.purchase_invoice_no,
    ...(Array.isArray(row?.purchase_invoices) ? row.purchase_invoices : []),
    ...detailLines,
  ]);

  return lines.length ? lines.join(", ") : "-";
};

type Props = {
  rows: ProductProfitPrintRow[];
  startDate?: string;
  endDate?: string;
  title?: string;
  rowsPerPage?: number;
  fontSize?: number;
};

const formatNumber = (value: number | null | undefined, decimal = 2) => {
  if (value === null || value === undefined) return "-";
  // toLocaleString only accepts fraction digits in the 0–20 range; guard
  // against NaN / out-of-range config values.
  const safeDecimal = Number.isFinite(decimal)
    ? Math.min(Math.max(Math.trunc(decimal), 0), 20)
    : 2;
  return Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: safeDecimal,
    maximumFractionDigits: safeDecimal,
  });
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) {
    out.push(data.slice(i, i + size));
  }
  return out;
};

const ProductProfitLossPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      startDate,
      endDate,
      title = "Product Wise Profit Loss",
      rowsPerPage = 12,
      fontSize,
    },
    ref
  ) => {
    const { t } = useTranslation();
    const safeRows = Array.isArray(rows) ? rows : [];
    const fs = Number.isFinite(fontSize) ? Number(fontSize) : 10;
    const pages = chunkRows(safeRows, rowsPerPage);
    const summary = safeRows.reduce(
      (acc, row) => {
        acc.totalQty += Number(row?.sold_qty || 0);
        acc.totalPurchase += Number(row?.purchase_total || 0);
        acc.totalSales += Number(row?.sale_total || 0);
        acc.totalProfit += Number(row?.profit || 0);
        return acc;
      },
      {
        totalQty: 0,
        totalPurchase: 0,
        totalSales: 0,
        totalProfit: 0,
      }
    );
    const profitLabel =
      summary.totalProfit > 0
        ? "+"
        : summary.totalProfit < 0
          ? "-"
          : "";

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pageIndex) => (
          <div key={pageIndex} className="print-page">
            <PadPrinting />

            <div className="mb-4">
              <h1 className="text-center text-2xl font-bold">{title}</h1>
              <div className="mt-1 text-xs">
                <span className="font-semibold">{rl('Report Date:')}</span> {startDate || "-"} -{" "}
                {endDate || "-"}
              </div>
            </div>

            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col style={{ width: "4%" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "6%" }} />
                <col style={{ width: "7.5%" }} />
                <col style={{ width: "8.5%" }} />
                <col style={{ width: "7.5%" }} />
                <col style={{ width: "8.5%" }} />
                <col style={{ width: "7%" }} />
              </colgroup>
              <thead className="bg-gray-100">
                <tr>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-center">
                    {t('uiLabel.SL')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-left">
                    {t('uiLabel.Product Name')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-left">
                    {t('uiLabel.Invoice')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-left">
                    {t('uiLabel.Vr No')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-left">
                    {t('uiLabel.VR Date')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('reportUiB.soldQty')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.U. Pur.')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.P. Total')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.U. Sale')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.S. Total')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.Effect')}
                  </th>
                </tr>
              </thead>

              <tbody>
                {pageRows.length ? (
                  pageRows.map((row, idx) => (
                    <tr key={`${row.product_name || "row"}-${idx}`} className="avoid-break">
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-center">
                        {row?.sl ?? pageIndex * rowsPerPage + idx + 1}
                      </td>
                      <td style={{ fontSize: fs, lineHeight: 1.35 }} className="border border-gray-900 px-2 py-1 break-words">
                        {row?.product_name || "-"}
                      </td>
                      <td style={{ fontSize: (fs - 1), lineHeight: 1.35 }} className="border border-gray-900 px-2 py-1 break-words">
                        {getPurchaseInvoiceText(row)}
                      </td>
                      <td style={{ fontSize: (fs - 1) }} className="border border-gray-900 px-2 py-1 break-words">
                        {row?.vr_no || "-"}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 whitespace-nowrap">
                        {formatVoucherDate(row?.vr_date)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right whitespace-nowrap">
                        {thousandSeparator( Number(row?.sold_qty))}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right whitespace-nowrap">
                        {thousandSeparator( Number(row?.unit_purchase_rate))}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right whitespace-nowrap">
                        {thousandSeparator( Number(row?.purchase_total))}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right whitespace-nowrap">
                        {thousandSeparator( Number(row?.unit_sale_rate))}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right whitespace-nowrap">
                        {thousandSeparator( Number(row?.sale_total))}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right whitespace-nowrap">
                        {thousandSeparator( Number(row?.profit))}
                      </td>
                      
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={11} className="border border-gray-900 px-3 py-6 text-center text-gray-500">
                      {t('uiLabel.No data found')}
                    </td>
                  </tr>
                )}
              </tbody>

            </table>

            {pageIndex === pages.length - 1 ? (
              <div className="mt-3 border border-gray-900 px-3 py-3">
                <div className="flex flex-nowrap items-center justify-between gap-4 overflow-hidden text-sm">
                  <div style={{ fontSize: fs }} className="font-bold whitespace-nowrap">
                    {t('uiLabel.Summary')}
                  </div>
                  <div style={{ fontSize: fs }} className="text-right font-bold whitespace-nowrap">
                    Sold Qty: {thousandSeparator(summary.totalQty)}
                  </div>
                  <div style={{ fontSize: fs }} className="text-right font-bold whitespace-nowrap">
                    Purchase Total: {thousandSeparator(summary.totalPurchase)}
                  </div>
                  <div style={{ fontSize: fs }} className="text-right font-bold whitespace-nowrap">
                    Sale Total: {thousandSeparator(summary.totalSales)}
                  </div>
                  <div style={{ fontSize: fs }} className="text-right font-bold whitespace-nowrap">
                    { profitLabel == "+" ? "Profit" : "Loss"  } {profitLabel} {thousandSeparator(Math.abs(summary.totalProfit))}
                  </div>
                </div>
              </div>
            ) : null}

            <PrintFooter page={pageIndex + 1} total={pages.length} fontSize={fs} />

            {pageIndex !== pages.length - 1 && <div className="page-break" />}
          </div>
        ))}
      </div>
    );
  }
);

ProductProfitLossPrint.displayName = "ProductProfitLossPrint";

export default ProductProfitLossPrint;
