import React from 'react';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import dayjs from 'dayjs';
import { formatDateUsdToBd } from '../../../utils/utils-functions/formatDate';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { useTranslation } from 'react-i18next';

export type EmployeeData = {
  id?: number | string;
  name?: string;
  designation_name?: string;
  branch_name?: string;
};

export type LoanLedgerRow = {
  sl?: string | number;
  vr_date?: string;
  vr_no?: string | number;
  remarks?: string;
  received_amt?: number | string;
  payment_amt?: number | string;
  installment?: number | string;
  branch_name?: string;
};

export type Props = {
  rows: LoanLedgerRow[];
  startDate?: string;
  endDate?: string;
  title?: string;
  coal4?: any;
  rowsPerPage?: number;
  fontSize?: number;
  showBranchName?: boolean;
  employeeData?: EmployeeData;   // ✅ add this
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (!Array.isArray(data)) return [[]];
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out;
};

const sum = (arr: number[]) => arr.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);

const LoanLedgerPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      startDate,
      endDate,
      title = 'Loan Ledger',
      coal4,
      rowsPerPage = 12,
      fontSize,
      showBranchName = false,
      employeeData,
    },
    ref,
  ) => {
    const { t } = useTranslation();
    const rowsArr: LoanLedgerRow[] = Array.isArray(rows) ? rows : [];
    const pages = chunkRows(rowsArr, rowsPerPage);
    const fs = Number.isFinite(fontSize) ? (fontSize as number) : 9;
    const grandReceived = sum(rowsArr.map((r) => Number(r.received_amt ?? 0)));
    const grandPayment = sum(rowsArr.map((r) => Number(r.payment_amt ?? 0)));
    const grandBalance = grandReceived - grandPayment;

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />
        <style>{`
          @media print {
            .no-print { display: none !important; }
            .page-break { page-break-after: always; }
            .avoid-break { break-inside: avoid; }
            .print-root { padding: 0 !important; }
            .print-page { padding: 8mm !important; }
            .print-page {
              display: flex;
              flex-direction: column;
              min-height: var(--print-page-height);
            }
            h1, h2, h3 { margin-top: 0; }
          }
        `}</style>

        {pages.map((pageRows, pIdx) => {
          const pageReceived = sum(pageRows.map((r) => Number(r.received_amt ?? 0)));
          const pagePayment = sum(pageRows.map((r) => Number(r.payment_amt ?? 0)));

          return (
            <div key={pIdx} className="print-page">
              <PadPrinting />

              {/* Header */}
              <div className="mb-4">
                <h1 className="text-base font-bold text-center">{title}</h1>

                <div className="mt-1 grid grid-cols-2 gap-1 text-xs">

                  <div>
                    <span className="block ">
                      <span className='block'>{t('hrmLoan.printName', { name: employeeData?.name ?? '' })}</span>
                      <span className='block'>{t('hrmLoan.printDesignation', { designation: employeeData?.designation_name ?? '' })}</span>
                    </span>
                  </div>

                  {/* Right */}
                  <div className="text-right">
                    <span className="font-semibold">{t('hrmLoan.reportDate')}</span>{' '}
                    {startDate || '-'} — {endDate || '-'}
                  </div>
                </div>
              </div>

              <div className="w-full overflow-hidden">
                <table className="w-full table-fixed border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 w-10 text-center">
                        #
                      </th>
                      <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 w-32 text-center">
                        {t('uiLabel.Vr No')}
                      </th>
                      <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2">
                        {t('uiLabel.Remarks')}
                      </th>
                      <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 w-28 text-right">
                        {t('uiLabel.Received')}
                      </th>
                      <th style={{ fontSize: fs }} className="border border-gray-900 px-2 py-2 w-28 text-right">
                        {t('uiLabel.Payment')}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {pageRows.length ? (
                      pageRows.map((row, idx) => {
                        const vrDate = row?.vr_date
                          ? formatDateUsdToBd(dayjs(row.vr_date).format('YYYY-MM-DD'))
                          : '';

                        const sl = row?.sl === 0 || row?.sl === '0' ? '' : (row?.sl ?? '');

                        return (
                          <tr key={idx} className="avoid-break align-top">
                            <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-center">
                              {sl}
                            </td>

                            <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-center">
                              <div style={{ fontSize: fs }} className="leading-normal">
                                {row?.vr_no ?? ''}
                              </div>
                              <div style={{ fontSize: fs }} className="leading-normal">
                                {vrDate}
                              </div>
                            </td>

                            <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 align-middle">
                              <div className="leading-normal wrap-break-word whitespace-normal">
                                {row?.remarks ?? ''}
                              </div>

                              {showBranchName && row?.branch_name ? (
                                <div className="font-semibold wrap-break-word whitespace-normal">{row.branch_name}</div>
                              ) : null}
                            </td>

                            <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right align-middle">
                              {thousandSeparator(Number(row?.received_amt ?? 0))}
                              {Number(row?.installment) > 0 ? (
                                <div className="text-[0.85em]">{t('uiLabel.Installment')}: {thousandSeparator(Number(row.installment))}</div>
                              ) : null}
                            </td>

                            <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right align-middle">
                              {thousandSeparator(Number(row?.payment_amt ?? 0))}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="border border-gray-900 px-3 py-6 text-center text-gray-500">
                          {t('uiLabel.No data found')}
                        </td>
                      </tr>
                    )}

                    {/* Page subtotal (except last page) */}
                    {pageRows.length > 0 && pIdx !== pages.length - 1 && (
                      <tr className="font-semibold bg-gray-50">
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right" colSpan={3}>
                          {t('hrmLoan.pageSubtotal', { page: pIdx + 1 })}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                          {thousandSeparator(pageReceived)}
                        </td>
                        <td style={{ fontSize: fs }} className="border border-gray-900 px-2 py-1 text-right">
                          {thousandSeparator(pagePayment)}
                        </td>
                      </tr>
                    )}
                    {/* ✅ Final Balance row (only on last page) */}
                    {/* {pIdx === pages.length - 1 && pageRows.length > 0 && (
                      <tr className="font-semibold bg-gray-100">
                        <td
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-1 text-right"
                          colSpan={3}
                        >
                          {t('uiLabel.Balance')}
                        </td>
                        <td
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-1 text-right"
                        >
                          {thousandSeparator(grandBalance)}
                        </td> 
                        <td
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-1 text-right"
                        >
                          {thousandSeparator(grandBalance)}
                        </td> 
                      </tr>
                    )} */}
                  </tbody>
                </table>
              </div>
              <PrintFooter page={pIdx + 1} total={pages.length} fontSize={fs} />

              {pIdx !== pages.length - 1 && <div className="page-break" />}
            </div>
          );
        })}
      </div>
    );
  },
);

LoanLedgerPrint.displayName = 'LoanLedgerPrint';
export default LoanLedgerPrint;
