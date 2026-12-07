import React from 'react';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';

import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

type Props = {
  report: any;
  fontSize?: number;
  rowsPerPage?: number;
};

const money = (value: any) => {
  const amount = Number(value || 0);
  return amount ? thousandSeparator(amount) : '';
};

const day = (value: any) => (value ? dayjs(value).format(appDayjsFormat()) : '');

const chunkRows = <T,>(rows: T[], size: number): T[][] => {
  if (size <= 0) return [rows];
  const pages: T[][] = [];
  for (let index = 0; index < rows.length; index += size) {
    pages.push(rows.slice(index, index + size));
  }
  return pages.length ? pages : [[]];
};

/**
 * The cash book as it goes on paper.
 *
 * ⚠️ Balance BD on the FIRST page and the totals with Balance C/D on the LAST.
 * A page total repeated on every sheet would read as four more balances, and a
 * balance brought down twice is the one thing nobody can reconcile.
 */
const CashBookTwoColumnPrint = React.forwardRef<HTMLDivElement, Props>(
  ({ report, fontSize = 10, rowsPerPage = 22 }, ref) => {
    const { t } = useTranslation();
    if (!report) return <div ref={ref} />;

    const rows: any[] = report.rows ?? [];
    const pages = chunkRows(rows, rowsPerPage);
    const fs = `${fontSize}px`;

    const cell = 'border border-black px-1 py-0.5';
    const figure = `${cell} text-right`;

    return (
      <div ref={ref} className="text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pageIndex) => {
          const isFirst = pageIndex === 0;
          const isLast = pageIndex === pages.length - 1;

          return (
            <div key={pageIndex} className="print-page">
              <PadPrinting />

              {/* The same head every other report here prints: the title
                  centred, and the period on its own line labelled. The branch
                  is NOT repeated -- the pad above has already named it, and a
                  branch printed twice on one sheet reads as two. */}
              <div className="mb-2">
                <h1 className="text-center text-2xl font-bold">{t('tabLabel.Cash & Bank Book')}</h1>
                <div className="mt-1 text-xs">
                  <span className="font-semibold">{rl('Report Date:')}</span>{' '}
                  {day(report.from) || '-'} {t('reportLabel.to')} {day(report.to) || '-'}
                </div>
              </div>

              <table className="w-full border-collapse" style={{ fontSize: fs }}>
                <thead>
                  <tr>
                    <th rowSpan={2} className={`${cell} text-center`}>{t('uiLabel.Date')}</th>
                    <th rowSpan={2} className={`${cell} text-center`}>{t('uiLabel.Voucher#')}</th>
                    <th rowSpan={2} className={`${cell} text-center`}>{t('uiLabel.Description')}</th>
                    <th colSpan={2} className={`${cell} text-center`}>{t('uiLabel.Received')}</th>
                    <th colSpan={2} className={`${cell} text-center`}>{t('uiLabel.Payment')}</th>
                  </tr>
                  <tr>
                    <th className={`${cell} text-center`}>{t('uiLabel.Cash')}</th>
                    <th className={`${cell} text-center`}>{t('uiLabel.Bank')}</th>
                    <th className={`${cell} text-center`}>{t('uiLabel.Cash')}</th>
                    <th className={`${cell} text-center`}>{t('uiLabel.Bank')}</th>
                  </tr>
                </thead>

                <tbody>
                  {isFirst ? (
                    <tr className="font-bold">
                      <td className={cell}>{day(report.from)}</td>
                      <td className={cell} />
                      <td className={cell}>{t('uiLabel.Balance B/D')}</td>
                      <td className={figure}>{money(report.opening?.cash_debit)}</td>
                      <td className={figure}>{money(report.opening?.bank_debit)}</td>
                      <td className={figure}>{money(report.opening?.cash_credit)}</td>
                      <td className={figure}>{money(report.opening?.bank_credit)}</td>
                    </tr>
                  ) : null}

                  {pageRows.map((row: any) => (
                    <tr key={row.row_key ?? row.mtm_id}className="avoid-break align-top">
                      <td className={`${cell} whitespace-nowrap`}>{day(row.vr_date)}</td>
                      <td className={`${cell} whitespace-nowrap`}>{row.vr_no}</td>
                      <td className={cell}>
                        <div>
                          {row.description}
                          {/* The account the money actually passed through. A
                              contra names both heads already, so it is left
                              alone. */}
                          {row.bank_name && !row.is_contra ? (
                            <span style={{ fontSize: `${Math.max(7, fontSize - 2)}px` }}>
                              {' '}→ ({row.bank_name})
                            </span>
                          ) : null}
                          {row.is_contra ? <span className="font-bold"> (C)</span> : null}
                        </div>
                        {row.note && !row.is_contra ? (
                          <div style={{ fontSize: `${Math.max(7, fontSize - 2)}px` }}>({row.note})</div>
                        ) : null}
                      </td>
                      <td className={figure}>{money(row.debit_cash)}</td>
                      <td className={figure}>{money(row.debit_bank)}</td>
                      <td className={figure}>{money(row.credit_cash)}</td>
                      <td className={figure}>{money(row.credit_bank)}</td>
                    </tr>
                  ))}

                  {isLast ? (
                    <>
                      {/* Carried down first and on the opposite side to the one
                          it opened on -- that entry is what squares the account
                          -- and the footing after it, balances included. */}
                      <tr className="font-bold">
                        <td colSpan={3} className={`${cell} text-right`}>{t('uiLabel.Balance C/D')}</td>
                        <td className={figure}>{money(report.closing?.cash_debit)}</td>
                        <td className={figure}>{money(report.closing?.bank_debit)}</td>
                        <td className={figure}>{money(report.closing?.cash_credit)}</td>
                        <td className={figure}>{money(report.closing?.bank_credit)}</td>
                      </tr>
                      <tr className="font-bold">
                        <td colSpan={3} className={`${cell} text-right`}>{t('uiLabel.Total')}</td>
                        <td className={figure}>{money(report.totals?.debit_cash)}</td>
                        <td className={figure}>{money(report.totals?.debit_bank)}</td>
                        <td className={figure}>{money(report.totals?.credit_cash)}</td>
                        <td className={figure}>{money(report.totals?.credit_bank)}</td>
                      </tr>
                    </>
                  ) : null}
                </tbody>
              </table>

              {/* ⚠️ PINNED ONLY WHEN THE REPORT DID NOT CUT ITS OWN PAGES. The
                  Rows box starts at 0 (see CashBookTwoColumn.tsx's rowsPerPage
                  state), which makes the whole report one block and leaves the
                  breaks to the browser -- and a line left in the flow then
                  prints once, under the last row, on whichever sheet the table
                  happens to end. Pinned, it is repainted at the foot of every
                  sheet instead. A numbered run keeps the in-flow line, where
                  `mt-auto` holds each copy at the foot of its own sheet. */}
              <PrintFooter
                fixed={pages.length === 1}
                page={pageIndex + 1}
                total={pages.length}
                fontSize={fontSize}
              />

              {!isLast ? <div className="page-break" /> : null}
            </div>
          );
        })}
      </div>
    );
  },
);

CashBookTwoColumnPrint.displayName = 'CashBookTwoColumnPrint';

export default CashBookTwoColumnPrint;
