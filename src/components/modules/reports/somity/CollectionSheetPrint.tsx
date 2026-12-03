import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';

// One member's line, as /somity-report/collection-sheet sends it. The Bangla
// fields (bangla, father_bangla, relation_bangla) are SutonnyMJ-encoded text,
// the same as the old Blade sheet, so they are drawn in that font.
export type CollectionSheetRow = {
  coa4_id?: number | string;
  idfr_code?: string | number | null;
  name?: string | null;
  bangla?: string | null;
  relation?: string | number | null;
  relation_bangla?: string | null;
  father_bangla?: string | null;
  mobile?: string | null;
  sales?: number | string | null;
  down_payment?: number | string | null;
  previous_collection?: number | string | null;
  installment?: number | string | null;
  this_month_collection?: number | string | null;
};

export type SomityInfo = {
  id: string;
  name: string;
  bangla?: string | null;
  somity_id?: string | null;
  collection_date?: number | string | null;
};

export const toNumber = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

// PHP's number_format(): whole taka, thousands by three, and 0 stays 0.
export const money = (value: unknown) => Math.round(toNumber(value)).toLocaleString('en-US');

// Blade: sales - (down payment + previous collection + this month).
export const balanceOf = (row: CollectionSheetRow) =>
  toNumber(row.sales) - toNumber(row.down_payment) - toNumber(row.previous_collection) - toNumber(row.this_month_collection);

// "wc:/¯^v:" is পি:/স্বা: in SutonnyMJ -- the Blade's word when the relation is unknown.
export const relationWordOf = (row: CollectionSheetRow) =>
  row.relation_bangla ? `${row.relation_bangla.trim()}:` : 'wc:/¯^v:';

export const withCode = (text?: string | null, code?: string | number | null) =>
  `${String(text ?? '').trim()}${code !== null && code !== undefined && code !== '' ? ` (${code})` : ''}`;

export const summarize = (rows: CollectionSheetRow[]) =>
  rows.reduce(
    (acc, row) => ({
      sales: acc.sales + toNumber(row.sales),
      downPayment: acc.downPayment + toNumber(row.down_payment),
      previous: acc.previous + toNumber(row.previous_collection),
      thisMonth: acc.thisMonth + toNumber(row.this_month_collection),
      balance: acc.balance + balanceOf(row),
    }),
    { sales: 0, downPayment: 0, previous: 0, thisMonth: 0, balance: 0 },
  );

type Props = {
  rows: CollectionSheetRow[];
  somity?: SomityInfo;
  monthTitle: string;
  reportDate: string;
  rowsPerPage: number;
  fontSize: number;
};

const pad = (n: number) => String(n).padStart(2, '0');
const printTime = () => {
  const d = new Date();
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const CollectionSheetPrint = forwardRef<HTMLDivElement, Props>(
  ({ rows, somity, monthTitle, reportDate, rowsPerPage, fontSize }, ref) => {
    const { t } = useTranslation();
    const fs = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12;
    const size = rowsPerPage > 0 ? rowsPerPage : rows.length || 1;
    const pages: CollectionSheetRow[][] = [];
    for (let i = 0; i < rows.length; i += size) pages.push(rows.slice(i, i + size));
    if (pages.length === 0) pages.push([]);
    const total = summarize(rows);
    const code = somity?.somity_id;

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pageIndex) => {
          const isLastPage = pageIndex === pages.length - 1;

          return (
            <div key={pageIndex} className="print-page">
              <PadPrinting />

              <div className="mt-2 flex items-start justify-between gap-4 font-bold">
                <div className="flex items-start gap-2">
                  <span className="sutonny-text text-[20px] leading-6 font-normal">mwgwZ:</span>
                  <div>
                    {somity?.bangla ? <div className="sutonny-text text-[20px] leading-6">{withCode(somity.bangla, code)}</div> : null}
                    <div>{withCode(somity?.name, code)}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div>{monthTitle}</div>
                  <div>{t('collectionSheet.reportDate')}: {reportDate}</div>
                  <div className="text-xs font-normal">{t('collectionSheet.printTime')}: {printTime()}</div>
                </div>
              </div>

              <h2 className="my-2 text-center text-lg font-bold">{t('collectionSheet.sheetTitle')}</h2>

              {/* Auto layout: # and the figures take what they need, Member Details the rest. */}
              <table className="w-full border-collapse" style={{ fontSize: fs }}>
                <thead>
                  <tr>
                    <th style={{ ...styles.header, width: '1%' }}>#</th>
                    <th style={{ ...styles.header, textAlign: 'left' }}>{t('collectionSheet.memberDetails')}</th>
                    <th style={styles.header}>{t('collectionSheet.totalSales')}</th>
                    <th style={styles.header}>{t('collectionSheet.downPayment')}</th>
                    <th style={styles.header}>{t('collectionSheet.prevColl')}</th>
                    <th style={styles.header}>{t('collectionSheet.installment')}</th>
                    <th style={styles.header}>{t('collectionSheet.thisMonth')}</th>
                    <th style={styles.header}>{t('collectionSheet.balance')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, index) => {
                    const balance = balanceOf(row);
                    const thisMonth = toNumber(row.this_month_collection);

                    return (
                      <tr key={`${row.coa4_id ?? ''}-${index}`} className="avoid-break" style={balance === 0 ? { fontWeight: 700 } : undefined}>
                        <td style={styles.center}>{pageIndex * size + index + 1}</td>
                        <td style={styles.left}>
                          {row.bangla ? <div className="sutonny-text" style={styles.bangla}>{withCode(row.bangla, row.idfr_code)}</div> : null}
                          <div>{withCode(row.name, row.idfr_code)}</div>
                          {row.father_bangla ? (
                            <div className="sutonny-text" style={styles.bangla}>{relationWordOf(row)} {row.father_bangla}</div>
                          ) : null}
                          {row.mobile ? <div>{row.mobile}</div> : null}
                        </td>
                        <td style={styles.right}>{money(row.sales)}</td>
                        <td style={styles.right}>{money(row.down_payment)}</td>
                        <td style={styles.right}>{money(row.previous_collection)}</td>
                        <td style={styles.right}>{money(row.installment)}</td>
                        {/* Left blank when nothing came in: the collector writes it in. */}
                        <td style={styles.right}>{thisMonth ? money(thisMonth) : ''}</td>
                        <td style={styles.right}>{money(balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                {isLastPage && rows.length > 0 ? (
                  <tbody>
                    <tr style={{ fontWeight: 700 }}>
                      <td colSpan={2} style={styles.right}>{t('collectionSheet.grandTotal')}</td>
                      <td style={styles.right}>{money(total.sales)}</td>
                      <td style={styles.right}>{money(total.downPayment)}</td>
                      <td style={styles.right}>{money(total.previous)}</td>
                      <td style={styles.right}></td>
                      <td style={styles.right}>{total.thisMonth ? money(total.thisMonth) : ''}</td>
                      <td style={styles.right}>{money(total.balance)}</td>
                    </tr>
                  </tbody>
                ) : null}
              </table>

              <PrintFooter fixed={pages.length === 1} page={pageIndex + 1} total={pages.length} fontSize={fs} />
              {!isLastPage && <div className="page-break" />}
            </div>
          );
        })}
      </div>
    );
  },
);

const cell: React.CSSProperties = {
  border: '1px solid #111827',
  padding: '5px 6px',
  verticalAlign: 'middle',
};

const styles: Record<string, React.CSSProperties> = {
  header: { ...cell, fontWeight: 700, textAlign: 'center', whiteSpace: 'nowrap' },
  center: { ...cell, textAlign: 'center', whiteSpace: 'nowrap' },
  left: { ...cell, textAlign: 'left' },
  right: { ...cell, textAlign: 'right', whiteSpace: 'nowrap' },
  bangla: { fontSize: '1.35em', lineHeight: 1.2 },
};

CollectionSheetPrint.displayName = 'CollectionSheetPrint';
export default CollectionSheetPrint;
