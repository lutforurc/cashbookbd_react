import { forwardRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import type { PrintBranch } from '../../../utils/utils-functions/printBranch';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import type { BankDetailRow, CashBankSummaryRow } from './CashBankReceivedPayment';

type Props = {
  rows: CashBankSummaryRow[];
  bankDetails: BankDetailRow[];
  projectName: string;
  startDate: string;
  endDate: string;
  rowsPerPage?: number;
  fontSize?: number;
  /**
   * The branch the report was pulled for. Head office reads any branch's cash
   * and bank, and the pad has to name the branch the figures belong to rather
   * than the branch of whoever pressed Print. Left out, the pad falls back to
   * the logged-in user's own branch, which is right only when the two match.
   */
  branch?: PrintBranch;
};

const num = (value: unknown) => Number(String(value ?? 0).replace(/,/g, '')) || 0;
const chunkRows = <T,>(rows: T[], size: number) => {
  // ⚠️ Zero means ONE PAGE -- an unbroken statement -- and `|| 12` swallowed
  // it: asked for a continuous print you got twelve rows to a sheet, with
  // nothing on screen to say the setting had been ignored.
  if (size <= 0) return [rows];

  const pageSize = Math.max(1, Number(size) || 12);
  const pages: T[][] = [];
  for (let index = 0; index < rows.length; index += pageSize) pages.push(rows.slice(index, index + pageSize));
  return pages.length ? pages : [[]];
};

const CashBankReceivedPaymentPrint = forwardRef<HTMLDivElement, Props>(
  ({ rows, bankDetails, projectName, startDate, endDate, rowsPerPage = 12, fontSize = 12, branch }, ref) => {
    // Zero is "All": it reaches chunkRows untouched and comes back as one page.
    // Clamping to 1..12 before the call turned a continuous print into one row
    // per sheet, which is what the guard inside chunkRows exists to prevent.
    const { t } = useTranslation();
    const askedRows = Number(rowsPerPage) || 0;
    const pageSize = askedRows > 0 ? Math.min(askedRows, 12) : 0;
    const pages = chunkRows(rows, pageSize);
    const bankPages = bankDetails.length ? chunkRows(bankDetails, pageSize) : [];
    const totalPages = pages.length + bankPages.length;
    const totals = useMemo(() => rows.reduce((sum, row) => [
      sum[0] + num(row.cash_debit), sum[1] + num(row.cash_credit),
      sum[2] + num(row.bank_debit), sum[3] + num(row.bank_credit),
    ], [0, 0, 0, 0]), [rows]);
    const balances = [Math.max(totals[0] - totals[1], 0), Math.max(totals[1] - totals[0], 0), Math.max(totals[2] - totals[3], 0), Math.max(totals[3] - totals[2], 0)];
    const fs = Number(fontSize) || 12;
    const cell = { border: '1px solid #444', padding: '5px 6px', fontSize: fs, textAlign: 'right' as const };
    const slCell = { ...cell, textAlign: 'center' as const, width: '1%', whiteSpace: 'nowrap' as const, padding: '5px 0.5rem' };

    return <div ref={ref} className="print-root p-8 text-gray-900"><PrintStyles orientation="landscape" />
      <style>{`@media print {.cash-bank-print-page { box-sizing: border-box; height: var(--print-page-height); min-height: 0; max-height: var(--print-page-height); break-inside: avoid; page-break-inside: avoid; overflow: hidden; } .cash-bank-print-page.break-after { break-after: page; page-break-after: always; } }`}</style>
      {pages.map((pageRows, pageIndex) => {
        const lastPage = pageIndex === pages.length - 1;
        const offset = pageIndex * pageSize;
        return <div key={pageIndex} className={`print-page cash-bank-print-page ${(pageIndex + 1) < totalPages ? 'break-after' : ''}`}>
          <PadPrinting branch={branch} />
          <div className="mb-2" style={{ fontSize: fs }}><h1 className="text-center text-xl font-bold">{t('reportUiA.cashBankReceivedPayment.title')}</h1><div className="flex justify-between"><span><b>{t('reportUiA.cashBankReceivedPayment.branchColon')}</b> {projectName || '-'}</span><span><b>{rl('Period:')}</b> {startDate} {t('reportLabel.to')} {endDate}</span></div></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr><th rowSpan={2} style={slCell}>#</th><th rowSpan={2} style={{ ...cell, textAlign: 'left' }}>{t('uiLabel.Account Name')}</th><th colSpan={2} style={{ ...cell, textAlign: 'center' }}>{t('uiLabel.Cash Details')}</th><th colSpan={2} style={{ ...cell, textAlign: 'center' }}>{t('uiLabel.Bank Details')}</th></tr><tr>{[t('reportUiA.cashBankReceivedPayment.receivedTk'), t('reportUiA.cashBankReceivedPayment.paymentTk'), t('reportUiA.cashBankReceivedPayment.receivedTk'), t('reportUiA.cashBankReceivedPayment.paymentTk')].map((title, index) => <th key={index} style={{ ...cell, textAlign: 'center' }}>{title}</th>)}</tr></thead>
            <tbody>{pageRows.map((row, index) => <tr key={`${row.name}-${index}`}><td style={slCell}>{offset + index + 1}</td><td style={{ ...cell, textAlign: 'left' }}>{row.name}</td>{[row.cash_debit, row.cash_credit, row.bank_debit, row.bank_credit].map((value, i) => <td key={i} style={cell}>{num(value) ? thousandSeparator(num(value)) : '-'}</td>)}</tr>)}</tbody>
            {lastPage && <tfoot>{[[t('uiLabel.Total'), totals], [t('uiLabel.Balance'), balances]].map(([label, values]: any, rowIndex: number) => <tr key={rowIndex}><td colSpan={2} style={{ ...cell, fontWeight: 700 }}>{label}</td>{values.map((value: number, index: number) => <td key={index} style={{ ...cell, fontWeight: 700 }}>{value ? thousandSeparator(value) : '-'}</td>)}</tr>)}</tfoot>}
          </table>
          <PrintFooter page={pageIndex + 1} total={totalPages} fontSize={fs} />
        </div>;
      })}
      {bankPages.map((pageBanks, bankPageIndex) => {
        const pageNumber = pages.length + bankPageIndex + 1;
        const offset = bankPageIndex * pageSize;
        return <div key={`bank-${bankPageIndex}`} className={`print-page cash-bank-print-page ${pageNumber < totalPages ? 'break-after' : ''}`}>
          <PadPrinting branch={branch} />
          <div className="mb-2" style={{ fontSize: fs }}><h1 className="text-center text-xl font-bold">{t('uiLabel.Bank-wise Details')}</h1><div className="flex justify-between"><span><b>{t('reportUiA.cashBankReceivedPayment.branchColon')}</b> {projectName || '-'}</span><span><b>{rl('Period:')}</b> {startDate} {t('reportLabel.to')} {endDate}</span></div></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr>{['#', t('uiLabel.Bank Account'), t('reportUiA.cashBankReceivedPayment.receivedTk'), t('reportUiA.cashBankReceivedPayment.paymentTk'), t('reportUiA.cashBankReceivedPayment.balanceTk')].map((title, index) => <th key={index} style={index === 0 ? slCell : { ...cell, textAlign: index === 1 ? 'left' : 'right' }}>{title}</th>)}</tr></thead><tbody>{pageBanks.map((bank, index) => { const received = num(bank.received); const payment = num(bank.payment); return <tr key={`${bank.bank_account_id ?? bank.bank_name}-${index}`}><td style={slCell}>{offset + index + 1}</td><td style={{ ...cell, textAlign: 'left' }}>{bank.bank_name}</td><td style={cell}>{received ? thousandSeparator(received) : '-'}</td><td style={cell}>{payment ? thousandSeparator(payment) : '-'}</td><td style={cell}>{thousandSeparator(received - payment)}</td></tr>; })}</tbody></table>
          <PrintFooter page={pageNumber} total={totalPages} fontSize={fs} />
        </div>;
      })}
    </div>;
  },
);
CashBankReceivedPaymentPrint.displayName = 'CashBankReceivedPaymentPrint';
export default CashBankReceivedPaymentPrint;
