import React from 'react';
import { useTranslation } from 'react-i18next';

import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';

type Props = {
  rows: any[];
  /** "Client Type: All Types | Search: karim" -- what the sheet is showing. */
  filterLine?: string;
  title?: string;
  fontSize?: number;
  /** Rows per sheet; 0 means one unbroken page. */
  rowsPerPage?: number;
  /** The three columns the screen itself stands down: see `columns` there. */
  showNationalId?: boolean;
  showLedgerPage?: boolean;
  showOpening?: boolean;
};

/** One column of the sheet: the heading, the width, the cell it prints, and --
 *  for a money column -- how its total is arrived at. A column without `sum` is
 *  never totalled, which is what keeps a name or a mobile number out of the
 *  figures: there is nothing in this list to declare a column as money, so the
 *  column itself says so. */
type SheetColumn = {
  key: string;
  header: string;
  width: string;
  align?: 'text-center' | 'text-right';
  /**
   * The cell's own `vertical-align`, for a column that should sit in the middle
   * of its row rather than at the top.
   *
   * ⚠️ THE ROW IS `align-top` ON PURPOSE -- a name or an address that runs to a
   * second line should start at the top of the row, not float against a
   * one-line figure beside it. A column that asks for `middle` overrides that
   * on its OWN cells only; the rest of the row is left as it was.
   */
  valign?: 'middle';
  value: (row: any) => string | number;
  sum?: (rows: any[]) => number;
};

/**
 * The Customer list on paper.
 *
 * ⚠️ A COMPONENT OF ITS OWN, AND THAT IS WHAT MAKES IT PRINT. The caller points
 * its ref at this node while hiding a WRAPPER, never this node: react-to-print
 * clones what the ref points at, so a `hidden` on the node itself is cloned too
 * and the sheet comes out blank.
 *
 * ⚠️ THE ROWS ARE FETCHED FOR THE PRINT, NOT READ OFF THE SCREEN. The list is
 * paged ten at a time by the server, so the screen holds one page and the print
 * would carry ten customers out of four hundred. The caller asks for every row
 * under the filters on screen and hands them here.
 *
 * The columns are the screen's own, minus the actions: a sheet is read, not
 * clicked. The three the screen stands down -- the National ID when the branch
 * never asks for it, and the ledger page and the opening figure, which make way
 * for each other while the branch is in opening -- are stood down here by the
 * same three flags, so paper and screen can never disagree about the columns.
 */
const CustomerListPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      filterLine,
      title,
      fontSize = 10,
      rowsPerPage = 30,
      showNationalId = true,
      showLedgerPage = true,
      showOpening = false,
    },
    ref,
  ) => {
    const { t } = useTranslation();
    const fs = fontSize;
    const mobileFormat = useMobileFormat();
    const cell = 'border border-gray-900 px-2 py-1';
    const allRows = Array.isArray(rows) ? rows : [];

    /**
     * One cell's classes, for the heading, the body and the totals alike.
     *
     * ⚠️ ONE PLACE, so a column's alignment cannot be right in the heading and
     * wrong in the row under it -- and so `valign` reaches all three without
     * being repeated at each. Horizontal alignment is untouched: `align` is
     * passed through exactly as the column declared it.
     */
    const columnCells = (column: SheetColumn) =>
      [cell, column.align ?? '', column.valign ? 'align-middle' : '']
        .filter(Boolean)
        .join(' ');

    /**
     * ⚠️ ONE LIST, TWO USES: the heading row and every cell are drawn from it,
     * and the "No data found" row spans its length. Counting the columns by hand
     * beside it is how the span ends up covering a column the table no longer
     * has -- and it fails quietly, as a rule drawn short of the edge.
     */
    const sheetColumns: SheetColumn[] = [
      {
        key: 'serial',
        header: t('uiLabel.SL'),
        width: 'w-10',
        align: 'text-center',
        valign: 'middle',
        value: (row) => row?.serial ?? '',
      },
      { key: 'name', header: t('uiLabel.Name'), width: 'w-36', value: (row) => row?.name || '-' },
      ...(showNationalId
        ? [
            {
              key: 'national_id',
              header: t('uiLabel.National ID'),
              width: 'w-24',
              value: (row: any) =>
                row?.national_id && row.national_id !== '0' ? row.national_id : '',
            },
          ]
        : []),
      {
        key: 'manual_address',
        header: t('uiLabel.Address'),
        width: '',
        // ⚠️ Horizontal alignment stays LEFT (no `align`): only the vertical
        // position was asked for.
        valign: 'middle',
        value: (row) => row?.manual_address || '',
      },
      ...(showLedgerPage
        ? [
            {
              key: 'ledger_page',
              header: t('uiLabel.Ledger Page'),
              width: 'w-20',
              align: 'text-center' as const,
              valign: 'middle' as const,
              value: (row: any) => row?.ledger_page || '',
            },
          ]
        : []),
      {
        key: 'mobile',
        header: t('uiLabel.Mobile'),
        width: 'w-28',
        align: 'text-center',
        valign: 'middle',
        value: (row) => formatMobile(row?.mobile, mobileFormat),
      },
      ...(showOpening
        ? [
            {
              key: 'openingbalance',
              header: t('uiLabel.Opening'),
              width: 'w-20',
              align: 'text-right' as const,
              value: (row: any) => thousandSeparator(Number(row?.openingbalance ?? 0)),
              sum: (rows: any[]) =>
                rows.reduce((total, row) => total + Number(row?.openingbalance ?? 0), 0),
            },
          ]
        : []),
      {
        key: 'balance',
        header: t('uiLabel.Balance'),
        width: 'w-24',
        align: 'text-right',
        valign: 'middle',
        value: (row) => thousandSeparator(Number(row?.balance ?? 0)),
        sum: (rows) => rows.reduce((total, row) => total + Number(row?.balance ?? 0), 0),
      },
    ];

    /**
     * Where the totals row's label goes: across every column that carries no
     * figure, up to the first that does. Derived from the same list as the
     * heading and the cells, so adding a column moves it rather than printing
     * the total under the wrong one.
     */
    const totalLabelSpan = Math.max(
      sheetColumns.findIndex((column) => column.sum),
      1,
    );

    /**
     * A sheet's own total, and -- on the sheet that ends the report -- the
     * report's. The two rows are the same shape; only what they add up differs,
     * so a page total can never be the whole list by accident.
     */
    const totalsRow = (label: string, source: any[], key: string) => (
      <tr key={key} className="bg-gray-100 font-bold">
        <td
          style={{ fontSize: fs }}
          colSpan={totalLabelSpan}
          className={`${cell} text-right`}
        >
          {label}
        </td>
        {sheetColumns.slice(totalLabelSpan).map((column) => (
          <td
            key={column.key}
            style={{ fontSize: fs }}
            className={columnCells(column)}
          >
            {column.sum ? thousandSeparator(column.sum(source)) : ''}
          </td>
        ))}
      </tr>
    );

    // Sheets of a fixed number of rows rather than one long flow: a heading and
    // a footer per sheet is what makes the second page readable on its own.
    const pages: any[][] = [];

    if (rowsPerPage > 0) {
      for (let i = 0; i < allRows.length; i += rowsPerPage) {
        pages.push(allRows.slice(i, i + rowsPerPage));
      }
    } else {
      pages.push(allRows);
    }

    const pageCount = pages.length || 1;

    return (
      <div ref={ref} className="print-root p-8 text-gray-900">
        <PrintStyles />

        {(pages.length ? pages : [[]]).map((pageRows, pIdx) => (
          <div key={pIdx} className="print-page">
            <PadPrinting />

            <div className="mb-4 mt-2 text-center">
              <h2 className="text-xl font-bold">{title ?? t('uiLabel.Customer List')}</h2>
              {filterLine ? <div className="mt-1 text-xs">{filterLine}</div> : null}
            </div>

            <table className="w-full table-fixed border-collapse">
              <thead className="bg-gray-100">
                <tr>
                  {sheetColumns.map((column) => (
                    <th
                      key={column.key}
                      style={{ fontSize: fs }}
                      className={`${columnCells(column)} ${column.width}`}
                    >
                      {column.header}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {pageRows.length ? (
                  pageRows.map((row, index) => (
                    <tr key={row?.id ?? index} className="avoid-break align-top">
                      {sheetColumns.map((column) => (
                        <td
                          key={column.key}
                          style={{ fontSize: fs }}
                          className={columnCells(column)}
                        >
                          {column.value(row)}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      style={{ fontSize: fs }}
                      colSpan={sheetColumns.length}
                      className={`${cell} py-6 text-center text-gray-500`}
                    >
                      {t('uiLabel.No data found')}
                    </td>
                  </tr>
                )}
              </tbody>

              {pageRows.length ? (
                <tfoot>
                  {/* Every sheet closes with its own figure, so a sheet read on
                      its own still adds up. The last sheet of a run, and a list
                      that fits on one, also close with the whole list's. */}
                  {totalsRow(pageCount > 1 ? t('uiLabel.Page Total') : t('uiLabel.Grand Total'), pageRows, 'page')}
                  {pageCount > 1 && pIdx === pageCount - 1
                    ? totalsRow(t('uiLabel.Grand Total'), allRows, 'grand')
                    : null}
                </tfoot>
              ) : null}
            </table>

            <PrintFooter page={pIdx + 1} total={pageCount} fontSize={fs} />

            {pIdx !== pageCount - 1 && <div className="page-break" />}
          </div>
        ))}
      </div>
    );
  },
);

CustomerListPrint.displayName = 'CustomerListPrint';
export default CustomerListPrint;
