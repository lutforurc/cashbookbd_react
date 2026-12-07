import React, { useMemo } from 'react';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { useTranslation } from 'react-i18next';

type ProductRow = {
  serial?: number | string;
  brand?: string;
  category?: string;
  name?: string;
  unit?: string;

  purchase?: number;
  sales?: number;

  openingbalance?: number;
  qty?: number;
  rate?: number;
  serial_no?: string;
};

type Props = {
  rows: ProductRow[];
  startDate?: string;
  endDate?: string;
  title?: string;
  rowsPerPage?: number;
  fontSize?: number;

  showPrice?: boolean;   // default true
  showOpening?: boolean; // default false
  showQtyRate?: boolean; // default false
};

// ✅ No Subtotal / Grand Total
type PrintRow =
  | { __type: 'CAT_HEADER'; category: string }
  | ({ __type: 'ITEM' } & ProductRow);

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out;
};

const toNum = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const formatMoney = (v: any) => {
  const n = toNum(v);
  return n > 0 ? thousandSeparator(n) : '-';
};

const ProductPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      startDate,
      endDate,
      title,
      rowsPerPage = 12,
      fontSize,
      showPrice = true,
      showOpening = false,
      showQtyRate = false,
    },
    ref,
  ) => {
    const { t } = useTranslation();
    const fs = Number.isFinite(fontSize) ? (fontSize as number) : 9;

    const printableRows: PrintRow[] = useMemo(() => {
      const rowsArr: ProductRow[] = Array.isArray(rows) ? rows : [];

      /* ⚠️ NO SORT OF ITS OWN HERE -- and it used to have one. It put the rows
         back into category-then-name order, which is precisely what silently
         undid the sort the clerk had just chosen on the screen: the paper came
         out in an order nobody had asked for, and the screen behind it disagreed
         with the sheet in the manager's hand.

         The rows are handed over in the order the table draws them -- sorted by
         the API, and only ever that order -- so the sheet and the screen are the
         same list read twice. Grouping keeps that order too: a heading is put
         where its first product appears, so the categories come out in the order
         the list is in, which is what a Category sort changes. */
      const map = new Map<string, ProductRow[]>();
      for (const r of rowsArr) {
        const key = (r.category || 'Uncategorized').trim() || 'Uncategorized';
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(r);
      }

      const out: PrintRow[] = [];
      let serial = 1;

      for (const [cat, items] of map.entries()) {
        out.push({ __type: 'CAT_HEADER', category: cat });

        for (const it of items) {
          out.push({
            __type: 'ITEM',
            ...it,
            serial: it.serial ?? serial++,
          });
        }
      }

      return out;
    }, [rows]);

    const pages = useMemo(
      () => chunkRows(printableRows, rowsPerPage),
      [printableRows, rowsPerPage],
    );

    const colCount = useMemo(() => {
      let c = 4; // SL + Product + Category + Unit
      if (showQtyRate) c += 2; // Qty + Rate
      if (showOpening) c += 1; // Opening
      if (showPrice) c += 2; // Purchase + Sales
      return c;
    }, [showPrice, showOpening, showQtyRate]);

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pIdx) => (
          <div key={pIdx} className="print-page">
            <PadPrinting />

            {/* Header */}
            <div className="mb-4">
              <h1 className="text-2xl font-bold text-center">{title ?? t('stockUi.productList.title')}</h1>
              {(startDate || endDate) && (
                <div className="mt-1 text-xs">
                  <span className="font-semibold">{t('stockUi.productList.reportDate')}:</span>{' '}
                  {t('stockUi.productList.dateRange', { from: startDate || '-', to: endDate || '-' })}
                </div>
              )}
            </div>

            {/* Table */}
            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed border-collapse">
                <thead className="bg-gray-100">
                  <tr>
                    <th
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 w-10 text-center"
                    >
                      {t('uiLabel.SL')}
                    </th>
                    <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2">
                      {t('uiLabel.Product')}
                    </th>
                    <th
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 w-40"
                    >
                      {t('stockUi.productList.colStock')}
                    </th>
                    <th
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-2 w-20"
                    >
                      {t('uiLabel.Unit')}
                    </th>

                    {showQtyRate && (
                      <>
                        <th
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-2 w-20 text-right"
                        >
                          {t('uiLabel.Qty')}
                        </th>
                        <th
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-2 w-24 text-right"
                        >
                          {t('uiLabel.Rate')}
                        </th>
                      </>
                    )}

                    {showOpening && (
                      <th
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-2 w-24 text-right"
                      >
                        {t('uiLabel.Opening')}
                      </th>
                    )}

                    {showPrice && (
                      <>
                        <th
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-2 w-24 text-right"
                        >
                          {t('uiLabel.P. Price')}
                        </th>
                        <th
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-2 w-24 text-right"
                        >
                          {t('uiLabel.S. Price')}
                        </th>
                      </>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {pageRows.length ? (
                    pageRows.map((row, idx) => {
                      if (row.__type === 'CAT_HEADER') {
                        return (
                          <tr key={idx} className="avoid-break">
                            <td
                              colSpan={colCount}
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-2 font-semibold bg-gray-50"
                            >
                              {t('uiLabel.Category')}: {row.category}
                            </td>
                          </tr>
                        );
                      }

                      // ITEM row
                      return (
                        <tr key={idx} className="avoid-break align-top">
                          <td
                            style={{ fontSize: fs }}
                            className="border border-gray-900 px-2 py-1 text-center"
                          >
                            {row.serial ?? ''}
                          </td>

                          <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1">
                            <span className="block">
                              {row.brand && (
                                <span className="text-xs text-gray-900">{row.brand} </span>
                              )}
                              {row.name && <span className="text-xs text-gray-900">{row.name}</span>}
                            </span>
                          </td>

                          <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1">
                            {/* {row.category || '-'} */}
                          </td>

                          <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1">
                            {row.unit || '-'}
                          </td>

                          {showQtyRate && (
                            <>
                              <td
                                style={{ fontSize: fs }}
                                className="border border-gray-900 px-2 py-1 text-right"
                              >
                                {toNum(row.qty) > 0 ? thousandSeparator(toNum(row.qty)) : '-'}
                              </td>
                              <td
                                style={{ fontSize: fs }}
                                className="border border-gray-900 px-2 py-1 text-right"
                              >
                                {toNum(row.rate) > 0 ? thousandSeparator(toNum(row.rate)) : '-'}
                              </td>
                            </>
                          )}

                          {showOpening && (
                            <td
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-right"
                            >
                              {toNum(row.openingbalance) > 0
                                ? thousandSeparator(toNum(row.openingbalance))
                                : '-'}
                            </td>
                          )}

                          {showPrice && (
                            <>
                              <td
                                style={{ fontSize: fs }}
                                className="border border-gray-900 px-2 py-1 text-right"
                              >
                                {formatMoney(row.purchase)}
                              </td>
                              <td
                                style={{ fontSize: fs }}
                                className="border border-gray-900 px-2 py-1 text-right"
                              >
                                {formatMoney(row.sales)}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={colCount}
                        className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                      >
                        {t('uiLabel.No data found')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <PrintFooter page={pIdx + 1} total={pages.length} fontSize={fs} />

            {pIdx !== pages.length - 1 && <div className="page-break" />}
          </div>
        ))}
      </div>
    );
  },
);

ProductPrint.displayName = 'ProductPrint';
export default ProductPrint;
