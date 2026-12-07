import { formatAppDate } from '../../../utils/utils-functions/appDate';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import { reportDescription as description } from '../../../utils/utils-functions/reportDescription';

type Somity = {
  idfr_code?: string;
  somity_name?: string;
  somity_id?: string | number;
  mobile?: string;
};

export type CashRow = {
  sl_number?: string | number;
  vr_date?: string; // already formatted string
  vr_no?: string | number;
  nam?: string; // may contain HTML
  pay_branch_name?: string;
  somity?: Somity | null;
  remarks?: string;
  order_number?: string | number | null;
  credit?: number; // Received
  debit?: number; // Payment
  branchPad?: string;
  is_approved?: boolean;
};

type Props = {
  rows: CashRow[];
  startDate?: string; // e.g. '01/10/2025'
  endDate?: string; // e.g. '31/10/2025'
  title?: string; // default 'Cash Book'
  rowsPerPage?: number; // default 20
  fontSize?: number; // default 9 (in px)
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out;
};

const CashBookPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      startDate,
      endDate,
      title = 'Cash Book',
      rowsPerPage = 8,
      fontSize,
    },
    ref,
  ) => {
    const { t } = useTranslation();
    // SAFETY: ensure array to avoid reduce/map errors
    const rowsArr: CashRow[] = Array.isArray(rows) ? rows : [];
    const mobileFormat = useMobileFormat();

    const pages = chunkRows(rowsArr, rowsPerPage);
    const fs = Number.isFinite(fontSize) ? fontSize! : 9;

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {/* Pages */}
        {pages.map((pageRows, pIdx) => {
          return (
            <div key={pIdx} className="print-page">
              <PadPrinting />
              {/* Per-page header (prints on every page) */}
              <div className="mb-2">
                <h1 className="text-2xl font-bold text-center">{title}</h1>
                <div className="mt-1 grid grid-cols-1 gap-1 text-xs">
                  <div>
                    <span className="font-semibold">{rl('Report Date:')}</span>{' '}
                    {startDate || '-'} {t('reportLabel.to')} {endDate || '-'}
                  </div>
                </div>
              </div>

              <div className="w-full overflow-hidden">
                <table className="w-full table-fixed border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      <th
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 py-2 w-8 text-center`}
                      >
                        #
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 py-2 w-25 text-center`}
                      >
                        {t('uiLabel.Vr No')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 py-2`}
                      >
                        {t('uiLabel.Description')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 py-2 w-28 text-right`}
                      >
                        {t('uiLabel.Received')}
                      </th>
                      <th
                        style={{ fontSize: fs }}
                        className={`border border-gray-900 px-2 py-2 w-28 text-right`}
                      >
                        {t('uiLabel.Payment')}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {pageRows.length ? (pageRows.map((row, idx) => (
                      <tr key={idx} className="avoid-break align-top">
                        <td
                          style={{ fontSize: fs }}
                          className={`border border-gray-900 px-2 py-1 text-center`}
                        >
                          {row?.sl_number == 0 ? '' : row?.sl_number}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-center leading-normal">
                          <div className={`text-[${fs - 3}px]`}>
                            {row?.vr_no}
                          </div>
                          <div className={`text-[${fs}px]`}>
                            {formatAppDate(row?.vr_date) || row?.vr_date}
                          </div>
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1">
                          <div className="w-full max-w-4xl leading-normal">
                            <div className="truncate leading-normal">
	                              {description(row).party ? (
	                                <span className={`block text-[${fs}px]`}>
	                                  {description(row).party}
	                                </span>
	                              ) : null}
	                              <span className={`text-[${fs}px]`}>
	                                {description(row).account}
	                              </span>
	                              {row?.pay_branch_name && (
	                                <div className={` font-semibold text-[${fs}px]`}>
	                                  {row.pay_branch_name}
	                                </div>
	                              )}
	                              {row?.somity?.idfr_code && (
	                                <span className={`text-[${fs}px]`}>
	                                  {' '}
                                  ({row.somity.idfr_code})
                                </span>
                              )}
                            </div>
                            {row?.somity && (
                              <div className={`text-[${fs}px]`}>
                                {row.somity.somity_name &&
                                  row.somity.somity_id && (
                                    <div>
                                      {row.somity.somity_name} (
                                      {row.somity.somity_id})
                                    </div>
                                  )}
                                {row.somity.mobile && (
                                  <div>{formatMobile(row.somity.mobile, mobileFormat)}</div>
                                )}
                              </div>
                            )}
                            {row?.remarks && (
                              <div
                                className={`wrap-break-word whitespace-normal`}
                              >
                                {row.remarks}
                              </div>
                            )}
                            {row?.order_number && (
                              <div
                                className={`wrap-break-word whitespace-normal`}
                              >
                                {row.order_number}
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ fontSize: fs }} className={`border border-gray-900 px-2 py-1 text-right align-middle`}>
                          <span>{thousandSeparator(Number(row?.credit))}</span>
                        </td>
                        <td
                          style={{ fontSize: fs }}
                          className={`border border-gray-900 px-2 py-1 text-right align-middle`}
                        >
                          {thousandSeparator(Number(row?.debit))}
                        </td>
                      </tr>
                    ))
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                        >
                          {t('uiLabel.No data found')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* 👇 Force break after each page except the last */}
              </div>
              {/* ⚠️ PINNED ONLY WHEN THE REPORT DID NOT CUT ITS OWN PAGES. The
                  Rows box starts at 0 (see CashBook.tsx's perPage state), which
                  makes the whole report one block and leaves the breaks to the
                  browser -- and a line left in the flow then prints once, under
                  the last row, on whichever sheet the table happens to end.
                  Pinned, it is repainted at the foot of every sheet instead.

                  A numbered run keeps the in-flow line: one block per sheet, so
                  `mt-auto` already holds each copy at the foot of its own sheet,
                  and it can say which page this is. */}
              <PrintFooter
                fixed={pages.length === 1}
                page={pIdx + 1}
                total={pages.length}
                fontSize={fs}
              />

              {/* Page break between pages */}

              {pIdx !== pages.length - 1 && <div className="page-break" />}

            </div>
          );
        })}

        {/* Note */}
      </div>
    );
  },
);

CashBookPrint.displayName = 'CashBooPrint';
export default CashBookPrint;
