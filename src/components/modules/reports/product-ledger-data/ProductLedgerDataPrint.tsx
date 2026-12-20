import React from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { rl } from '../../../../i18n/reportLabel';

export type ProductLedgerPrintRow = {
  id?: number | string;
  sl?: number;
  label?: string;
  invoice_no?: string;
  invoice?: string;
  vr_no?: string;
  invoice_ref?: string | null;
  reason?: string | null;
  vr_date?: string;
  date?: string;
  trx_date?: string;
  opening?: number | string | null;
  opening_qty?: number | string | null;
  purchase?: number | string | null;
  purchase_qty?: number | string | null;
  sales_return?: number | string | null;
  salesReturn?: number | string | null;
  sale_return?: number | string | null;
  sales?: number | string | null;
  sale?: number | string | null;
  sales_qty?: number | string | null;
  purchase_return?: number | string | null;
  purchaseReturn?: number | string | null;
  product_out?: number | string | null;
  product_in?: number | string | null;
  stock?: number | string | null;
  balance?: number | string | null;
  closing_stock?: number | string | null;
};

type Props = {
  rows: ProductLedgerPrintRow[];
  branchName?: string;
  ledgerName?: string;
  startDate?: string;
  endDate?: string;
  title?: string;
  rowsPerPage?: number;
  fontSize?: number;
};

const getValue = (row: ProductLedgerPrintRow, keys: string[], fallback: any = '-') => {
  for (const key of keys) {
    const value = (row as any)?.[key];
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }
  return fallback;
};

const toNumber = (value: any) => {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
};

const formatQty = (value: any) => {
  if (value === null || value === undefined || value === '') return '-';
  const numericValue = toNumber(value);
  if (numericValue === 0) return '-';

  return numericValue.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    useGrouping: true,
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

const ProductLedgerDataPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      branchName,
      ledgerName,
      startDate,
      endDate,
      title = 'Product In Out',
      rowsPerPage = 12,
      fontSize,
    },
    ref,
  ) => {
    const { t } = useTranslation('common');
    const safeRows = Array.isArray(rows) ? rows : [];
    const fs = Number.isFinite(fontSize) ? Number(fontSize) : 10;

    const openingRow = safeRows.find((row) => row?.label === 'Opening') ?? null;
    let runningStock = toNumber(getValue(openingRow || {}, ['stock', 'balance', 'opening', 'opening_qty'], 0));

    const detailRows = safeRows
      .filter((row) => row?.label !== 'Opening' && row?.label !== 'Total')
      .map((row, index) => {
        const purchase = toNumber(getValue(row, ['purchase', 'purchase_qty'], 0));
        const salesReturn = toNumber(getValue(row, ['sales_return', 'salesReturn', 'sale_return'], 0));
        const sales = toNumber(getValue(row, ['sales', 'sale', 'sales_qty'], 0));
        const purchaseReturn = toNumber(getValue(row, ['purchase_return', 'purchaseReturn'], 0));
        const productOut = toNumber(row?.product_out);
        // Stock that arrived outside a purchase. It joins the shelf, so like a
        // purchase it ADDS to the running balance.
        const productIn = toNumber(row?.product_in);

        runningStock += purchase + salesReturn + productIn - sales - purchaseReturn - productOut;

        return {
          ...row,
          sl: row?.sl ?? index + 1,
          running_stock: runningStock,
        };
      });

    const printableRows: any[] = [
      {
        rowType: 'opening',
        sl: '-',
        invoice_no: 'Opening',
        vr_date: '',
        opening: getValue(openingRow || {}, ['opening', 'opening_qty'], '-'),
        purchase: '-',
        sales_return: '-',
        sales: '-',
        purchase_return: '-',
        product_out: '-',
        product_in: '-',
        stock: getValue(openingRow || {}, ['stock', 'balance', 'opening', 'opening_qty'], '-'),
      },
      ...detailRows.map((row) => ({
        rowType: 'detail',
        sl: row.sl,
        invoice_no: getValue(row, ['invoice_no', 'invoice', 'vr_no', 'label'], '-'),
        invoice_ref: row.invoice_ref ?? null,
        reason: row.reason ?? '',
        vr_date: getValue(row, ['vr_date', 'date', 'trx_date'], '-'),
        opening: '-',
        purchase: getValue(row, ['purchase', 'purchase_qty'], '-'),
        sales_return: getValue(row, ['sales_return', 'salesReturn', 'sale_return'], '-'),
        sales: getValue(row, ['sales', 'sale', 'sales_qty'], '-'),
        purchase_return: getValue(row, ['purchase_return', 'purchaseReturn'], '-'),
        product_out: getValue(row, ['product_out'], '-'),
        product_in: getValue(row, ['product_in'], '-'),
        stock: row.running_stock,
      })),
    ];

    const pages = chunkRows(printableRows, rowsPerPage);
    const summary = {
      totalPurchase: detailRows.reduce((sum, row) => sum + toNumber(getValue(row, ['purchase', 'purchase_qty'], 0)), 0),
      totalSalesReturn: detailRows.reduce((sum, row) => sum + toNumber(getValue(row, ['sales_return', 'salesReturn', 'sale_return'], 0)), 0),
      totalSales: detailRows.reduce((sum, row) => sum + toNumber(getValue(row, ['sales', 'sale', 'sales_qty'], 0)), 0),
      totalPurchaseReturn: detailRows.reduce((sum, row) => sum + toNumber(getValue(row, ['purchase_return', 'purchaseReturn'], 0)), 0),
      totalProductOut: detailRows.reduce((sum, row) => sum + toNumber(row?.product_out), 0),
      totalProductIn: detailRows.reduce((sum, row) => sum + toNumber(row?.product_in), 0),
    };

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pageIndex) => (
          <div key={pageIndex} className="print-page">
            <PadPrinting />

            <div className="mb-4">
              <h1 className="text-center text-2xl font-bold">{title}</h1>
              <div className="mt-1 text-xs">
                <span className="font-semibold">{t('uiLabel.Branch')}:</span> {branchName || '-'}
              </div>
              <div className="mt-1 text-xs">
                <span className="font-semibold">{t('reportUiB.itemProductColon')}</span> {ledgerName || '-'}
              </div>
              <div className="mt-1 text-xs">
                <span className="font-semibold">{rl('Report Date:')}</span> {startDate || '-'} - {endDate || '-'}
              </div>
            </div>

            <table className="w-full border-collapse">
              <thead className="bg-gray-100">
                <tr>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-center">
                    {t('uiLabel.SL. NO.')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-left">
                    {t('uiLabel.Invoice No.').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-left">
                    {t('uiLabel.Reason').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-center">
                    {t('uiLabel.VR. DATE')}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.Opening').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('reportLabel.Purchase').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.Sales Return').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('reportLabel.Sales').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('uiLabel.Purchase Return').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('tabLabel.Product In').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('tabLabel.Product Out').toUpperCase()}
                  </th>
                  <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 text-right">
                    {t('menuLabel.Stock').toUpperCase()}
                  </th>
                </tr>
              </thead>

              <tbody>
                {pageRows.length ? (
                  pageRows.map((row, idx) => (
                    <tr key={`${row.invoice_no || 'row'}-${idx}`} className="avoid-break">
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-center">
                        {row?.sl ?? '-'}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1">
                        {row?.invoice_no || '-'}
                        {row?.invoice_ref ? (
                          <div style={{ fontSize: '0.85em' }} className="text-gray-600">{t('deliveryInvoiceRef', { no: row.invoice_ref })}</div>
                        ) : null}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1">
                        {row?.reason || ''}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-center">
                        {row?.vr_date || ''}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.opening)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.purchase)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.sales_return)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.sales)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.purchase_return)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.product_in)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.product_out)}
                      </td>
                      <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                        {formatQty(row?.stock)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={12} className="border border-gray-900 px-3 py-6 text-center text-gray-500">
                      {t('uiLabel.No data found')}
                    </td>
                  </tr>
                )}
              </tbody>

              {pageIndex === pages.length - 1 ? (
                <tfoot>
                  <tr>
                    <td
                      colSpan={4}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {t('uiLabel.Total')}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      -
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {summary.totalPurchase > 0 ? thousandSeparator(summary.totalPurchase) : '-'}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {summary.totalSalesReturn > 0 ? thousandSeparator(summary.totalSalesReturn) : '-'}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {summary.totalSales > 0 ? thousandSeparator(summary.totalSales) : '-'}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {summary.totalPurchaseReturn > 0 ? thousandSeparator(summary.totalPurchaseReturn) : '-'}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {summary.totalProductIn > 0 ? thousandSeparator(summary.totalProductIn) : '-'}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      {summary.totalProductOut > 0 ? thousandSeparator(summary.totalProductOut) : '-'}
                    </td>
                    <td
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 text-right font-bold"
                    >
                      -
                    </td>
                  </tr>
                </tfoot>
              ) : null}
            </table>

            <PrintFooter page={pageIndex + 1} total={pages.length} fontSize={fs} />

            {pageIndex !== pages.length - 1 && <div className="page-break" />}
          </div>
        ))}
      </div>
    );
  },
);

ProductLedgerDataPrint.displayName = 'ProductLedgerDataPrint';

export default ProductLedgerDataPrint;
