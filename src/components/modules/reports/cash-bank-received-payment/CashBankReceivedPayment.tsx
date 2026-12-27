import { useEffect, useMemo, useRef, useState } from 'react';
import { SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { FiCheckSquare, FiRefreshCcw } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { API_REPORT_CASH_BANK_RECEIVED_PAYMENT_URL } from '../../../services/apiRoutes';
import httpService from '../../../services/httpService';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import type { PrintBranch } from '../../../utils/utils-functions/printBranch';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import CashBankReceivedPaymentPrint from './CashBankReceivedPaymentPrint';
import { useCashBankPaper } from '../cashbook/useCashBankPaper';
import { toCashBankReceivedPaymentDocumentData } from '../../../utils/print-designer/papers/cashBankPapers';

export type CashBankSummaryRow = {
  name?: string;
  cash_debit?: number | string;
  cash_credit?: number | string;
  bank_debit?: number | string;
  bank_credit?: number | string;
};

export type BankDetailRow = {
  bank_account_id?: number | string;
  bank_name?: string;
  received?: number | string;
  payment?: number | string;
};

const numberValue = (value: unknown) => {
  const result = Number(String(value ?? 0).replace(/,/g, ''));
  return Number.isFinite(result) ? result : 0;
};

const responseRows = (value: any): CashBankSummaryRow[] => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.data?.data)) return value.data.data;
  return [];
};

const transactionDate = (value?: string) => {
  const [day, month, year] = String(value || '').split('/').map(Number);
  return day && month && year ? new Date(year, month - 1, day) : new Date();
};

const CashBankReceivedPayment = ({ user }: { user: any }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchData = useSelector((state: any) => state.branchDdl);
  const printRef = useRef<HTMLDivElement>(null);
  const defaultBranch = String(user?.user?.branch_id ?? '');
  const [branchId, setBranchId] = useState(defaultBranch);
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [rows, setRows] = useState<CashBankSummaryRow[]>([]);
  const [bankDetails, setBankDetails] = useState<BankDetailRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(12);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
  }, [dispatch]);

  useEffect(() => {
    const date = branchData?.protectedData?.transactionDate;
    if (date) {
      const parsed = transactionDate(date);
      setStartDate(parsed);
      setEndDate(parsed);
    }
  }, [branchData?.protectedData?.transactionDate]);

  const totals = useMemo(() => rows.reduce((sum, row) => ({
    cashReceived: sum.cashReceived + numberValue(row.cash_debit),
    cashPayment: sum.cashPayment + numberValue(row.cash_credit),
    bankReceived: sum.bankReceived + numberValue(row.bank_debit),
    bankPayment: sum.bankPayment + numberValue(row.bank_credit),
  }), { cashReceived: 0, cashPayment: 0, bankReceived: 0, bankPayment: 0 }), [rows]);

  const balance = {
    cashReceived: Math.max(totals.cashReceived - totals.cashPayment, 0),
    cashPayment: Math.max(totals.cashPayment - totals.cashReceived, 0),
    bankReceived: Math.max(totals.bankReceived - totals.bankPayment, 0),
    bankPayment: Math.max(totals.bankPayment - totals.bankReceived, 0),
  };

  const loadReport = async () => {
    if (!branchId || !startDate || !endDate) {
      toast.info(t('reportUiA.cashBankReceivedPayment.selectBranchAndDates'));
      return;
    }
    if (dayjs(startDate).isAfter(dayjs(endDate), 'day')) {
      toast.info(t('reportUiA.cashBankReceivedPayment.startAfterEnd'));
      return;
    }
    setLoading(true);
    try {
      const response = await httpService.get(API_REPORT_CASH_BANK_RECEIVED_PAYMENT_URL, {
        params: {
          branch_id: branchId,
          start_date: dayjs(startDate).format('DD/MM/YYYY'),
          end_date: dayjs(endDate).format('DD/MM/YYYY'),
        },
      });
      setRows(responseRows(response.data));
      setBankDetails(Array.isArray(response.data?.bank_details) ? response.data.bank_details : []);
    } catch (error: any) {
      setRows([]);
      setBankDetails([]);
      toast.error(error?.response?.data?.message || t('reportUiA.cashBankReceivedPayment.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const print = useReactToPrint({ contentRef: printRef, documentTitle: t('reportUiA.cashBankReceivedPayment.title') });
  const branches = branchData?.protectedData?.data || [];

  useEffect(() => {
    if (branches.length === 1) {
      setBranchId(String(branches[0].id));
    }
  }, [branches]);

  // Reset puts the screen back as it opened: own branch (or the only branch),
  // the transaction date in both boxes, default print settings, no rows.
  const handleReset = () => {
    setBranchId(branches.length === 1 ? String(branches[0].id) : defaultBranch);
    const date = branchData?.protectedData?.transactionDate;
    const parsed = date ? transactionDate(date) : new Date();
    setStartDate(parsed);
    setEndDate(parsed);
    setRowsPerPage(0);
    setFontSize(12);
    setRows([]);
    setBankDetails([]);
  };

  const selectedBranchRow = branches.find((branch: any) => String(branch.id) === branchId);
  const selectedBranch = selectedBranchRow?.name || '';

  // The pad is headed with the branch the report is about. Address and phone
  // travel with the name -- one branch's name standing over another's address
  // is worse than no override at all. The user's own branch is left alone: the
  // session copy of it carries more than this list does (see usePrintBranch).
  const printBranch: PrintBranch | undefined =
    selectedBranchRow && branchId !== defaultBranch
      ? {
          name: selectedBranchRow.name,
          address: selectedBranchRow.address,
          phone: selectedBranchRow.phone,
        }
      : undefined;
  // The branch's saved cash_bank_received_payment Paper Layout where there is
  // one; CashBankReceivedPaymentPrint where not.
  const paper = useCashBankPaper('cash_bank_received_payment', t('reportUiA.cashBankReceivedPayment.title'));
  const printWithPaper = () => {
    const from = startDate ? dayjs(startDate).format(appDayjsFormat()) : '-';
    const to = endDate ? dayjs(endDate).format(appDayjsFormat()) : '-';
    void paper.print(
      () =>
        toCashBankReceivedPaymentDocumentData({
          rows,
          bankDetails,
          branchName: selectedBranch,
          period: `${from} ${t('reportLabel.to')} ${to}`,
          branch: printBranch,
          labels: {
            total: t('uiLabel.Total'),
            balance: t('uiLabel.Balance'),
            bankWise: t('uiLabel.Bank-wise Details'),
            accounts: t('reportUiA.cashBankReceivedPayment.title'),
          },
        }),
      () => print(),
      { rowsPerPage, fontSize },
    );
  };
  const labelClass = 'mb-1 block text-sm font-medium text-[rgb(var(--c-text))]';
  const amounts = [totals.cashReceived, totals.cashPayment, totals.bankReceived, totals.bankPayment];
  const balances = [balance.cashReceived, balance.cashPayment, balance.bankReceived, balance.bankPayment];

  return (
    <div className="text-[rgb(var(--c-text))]">
      <HelmetTitle title={t('reportUiA.cashBankReceivedPayment.title')} />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="grid min-w-[min(320px,100%)] flex-1 grid-cols-1 items-end gap-3 md:grid-cols-3">
          <div>
            <label className={labelClass}>{t('uiLabel.Select Branch')}</label>
            {branchData.isLoading ? <Loader /> : ''}
            <BranchDropdown
              defaultValue={defaultBranch}
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              className="w-full p-2 text-sm font-medium"
              branchDdl={branches}
            />
          </div>
          <div><label className={labelClass}>{t('uiLabel.Start Date')} <span className="text-red-500">*</span></label><InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }} selectedDate={startDate} setSelectedDate={setStartDate} setCurrentDate={setStartDate} className="font-medium text-sm w-full " /></div>
          <div><label className={labelClass}>{t('uiLabel.End Date')} <span className="text-red-500">*</span></label><InputDatePicker selectedDate={endDate} setSelectedDate={setEndDate} setCurrentDate={setEndDate} className="font-medium text-sm w-full " /></div>
        </div>
        <div className="grid max-w-full md:min-w-max grid-cols-[auto_auto_88px_88px_auto] items-end gap-2 overflow-x-auto max-md:grid-cols-6 max-md:overflow-visible max-md:[&>*]:col-span-2 max-md:[&>:nth-child(-n+2)]:col-span-3 max-md:[&_input]:w-full! xl:ml-auto">
          <ButtonLoading onClick={loadReport} buttonLoading={loading} label={t('uiLabel.Apply')} icon={<FiCheckSquare />} className="px-5" />
          <ButtonLoading onClick={handleReset} buttonLoading={false} label={t('uiLabel.Reset')} icon={<FiRefreshCcw />} className="px-5" />
          <PrintRowsInput id="cash-bank-rows" name="cash-bank-rows" label="" value={String(rowsPerPage)} onChange={(event: any) => setRowsPerPage(Number(event.target.value) || 0)} type="text" className="w-full! text-center text-sm font-medium" />
          <PrintFontInput id="cash-bank-font" name="cash-bank-font" label="" value={String(fontSize)} onChange={(event: any) => setFontSize(Number(event.target.value) || 12)} type="text" className="w-full! text-center text-sm font-medium" />
          <PrintButton onClick={printWithPaper} label={t('uiLabel.Print')} className="px-5" disabled={!rows.length} />
        </div>
      </div>

      {loading ? <div className="py-12"><Loader /></div> : <div className={`overflow-x-auto ${SURFACE}`}>
        <table className="w-full min-w-[760px] border-collapse" style={{ fontSize }}>
          <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}><tr><th rowSpan={2} className="w-[1%] whitespace-nowrap border border-[rgb(var(--c-border))] px-2 py-3 text-center">#</th><th rowSpan={2} className="border border-[rgb(var(--c-border))] px-3 py-3 text-left">{t('uiLabel.Account Name')}</th><th colSpan={2} className="border border-[rgb(var(--c-border))] px-3 py-2 text-center">{t('uiLabel.Cash Details')}</th><th colSpan={2} className="border border-[rgb(var(--c-border))] px-3 py-2 text-center">{t('uiLabel.Bank Details')}</th></tr><tr><th className="border border-[rgb(var(--c-border))] px-3 py-3 text-center">{t('reportUiA.cashBankReceivedPayment.receivedTk')}</th><th className="border border-[rgb(var(--c-border))] px-3 py-3 text-center">{t('reportUiA.cashBankReceivedPayment.paymentTk')}</th><th className="border border-[rgb(var(--c-border))] px-3 py-3 text-center">{t('reportUiA.cashBankReceivedPayment.receivedTk')}</th><th className="border border-[rgb(var(--c-border))] px-3 py-3 text-center">{t('reportUiA.cashBankReceivedPayment.paymentTk')}</th></tr></thead>
          <tbody className="divide-y divide-[rgb(var(--c-border))]">{rows.length ? rows.map((row, index) => <tr key={`${row.name}-${index}`} className={TABLE_BODY}><td className="w-[1%] whitespace-nowrap px-2 py-3 text-center">{index + 1}</td><td className="px-3 py-3">{row.name || '-'}</td>{[row.cash_debit, row.cash_credit, row.bank_debit, row.bank_credit].map((amount, cell) => <td key={cell} className="px-3 py-3 text-right">{thousandSeparator(numberValue(amount))}</td>)}</tr>) : <tr><td colSpan={6} className="px-3 py-8 text-center text-[rgb(var(--c-text-muted))]">{t('reportUiA.cashBankReceivedPayment.noData')}</td></tr>}</tbody>
          <tfoot className={TABLE_FOOT}><tr><td colSpan={2} className="px-3 py-3 text-right">{t('uiLabel.Total')}</td>{amounts.map((amount, index) => <td key={index} className="px-3 py-3 text-right">{thousandSeparator(amount)}</td>)}</tr><tr><td colSpan={2} className="px-3 py-3 text-right">{t('uiLabel.Balance')}</td>{balances.map((amount, index) => <td key={index} className="px-3 py-3 text-right">{thousandSeparator(amount)}</td>)}</tr></tfoot>
        </table>
      </div>}

      {!loading && bankDetails.length > 0 && <div className={`mt-5 overflow-x-auto ${SURFACE}`}>
        <h2 className={`${TABLE_HEAD} px-3 py-3 text-center text-sm font-bold uppercase`}>{t('uiLabel.Bank-wise Details')}</h2>
        <table className="w-full min-w-[620px] border-collapse" style={{ fontSize }}>
          <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}><tr><th className="w-[1%] whitespace-nowrap px-2 py-3 text-center">#</th><th className="px-3 py-3 text-left">{t('uiLabel.Bank Account')}</th><th className="px-3 py-3 text-right">{t('reportUiA.cashBankReceivedPayment.receivedTk')}</th><th className="px-3 py-3 text-right">{t('reportUiA.cashBankReceivedPayment.paymentTk')}</th><th className="px-3 py-3 text-right">{t('reportUiA.cashBankReceivedPayment.balanceTk')}</th></tr></thead>
          <tbody className="divide-y divide-[rgb(var(--c-border))]">{bankDetails.map((bank, index) => {
            const received = numberValue(bank.received);
            const payment = numberValue(bank.payment);
            return <tr key={`${bank.bank_account_id ?? bank.bank_name}-${index}`}><td className="w-[1%] whitespace-nowrap px-2 py-3 text-center">{index + 1}</td><td className="px-3 py-3 font-medium">{bank.bank_name || '-'}</td><td className="px-3 py-3 text-right">{received > 0 ? thousandSeparator(received) : '-'}</td><td className="px-3 py-3 text-right">{payment > 0 ? thousandSeparator(payment) : '-'}</td><td className="px-3 py-3 text-right font-bold">{thousandSeparator(received - payment)}</td></tr>;
          })}</tbody>
          <tfoot className={TABLE_FOOT}><tr><td colSpan={2} className="px-3 py-3 text-right">{t('uiLabel.Total')}</td><td className="px-3 py-3 text-right">{thousandSeparator(bankDetails.reduce((sum, bank) => sum + numberValue(bank.received), 0))}</td><td className="px-3 py-3 text-right">{thousandSeparator(bankDetails.reduce((sum, bank) => sum + numberValue(bank.payment), 0))}</td><td className="px-3 py-3 text-right">{thousandSeparator(bankDetails.reduce((sum, bank) => sum + numberValue(bank.received) - numberValue(bank.payment), 0))}</td></tr></tfoot>
        </table>
      </div>}
      <div className="hidden"><CashBankReceivedPaymentPrint ref={printRef} rows={rows} bankDetails={bankDetails} projectName={selectedBranch} startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'} endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'} rowsPerPage={rowsPerPage} fontSize={fontSize} branch={printBranch} /></div>
      {paper.node}
    </div>
  );
};

export default CashBankReceivedPayment;
