import { formatAppDate } from '../../utils/utils-functions/appDate';
import { useTranslation } from 'react-i18next';
import React, { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { useDispatch, useSelector } from 'react-redux';
import {
  getInstallment,
  getInstallmentDetails,
  installmentEarlyPaymentApply,
  installmentReceived,
} from './installmentSlice';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../utils/others/HelmetTitle';
import StatusIcon from '../../utils/utils-functions/StatusIcon';
import InstallmentModal from './InstallmentModal';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import PaymentDetailsModal from './PaymentDetailsModal';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { toast } from 'react-toastify'; 
import EarlyPaymentModal from './EarlyPaymentModal';
import { FiCheckSquare } from 'react-icons/fi';

dayjs.extend(customParseFormat);

type Installment = {
  sl_number: number;
  invoice_no: string;
  installment_id: string;
  installment_no: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  paid_at?: string | null;
  due_amount: number;
  overdue: string;
  status: string;
  received_date: string;
  early_payment_discount?: number;
  early_payment_date?: string | null;
  early_payment_applied?: number | boolean;
  payments?: {
    amount?: number | string;
    paid_at?: string | null;
    date?: string | null;
  }[];
};

const parseInstallmentDate = (value?: string | null) => {
  if (!value) return null;

  const parsed = dayjs(value, ['YYYY-MM-DD', 'DD/MM/YYYY', 'YYYY-MM-DD HH:mm:ss', 'DD/MM/YYYY HH:mm:ss'], true);
  if (parsed.isValid()) return parsed;

  const fallback = dayjs(value);
  return fallback.isValid() ? fallback : null;
};

const InstallmentDetails = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const installment = useSelector((state) => state.installment);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [ledgerId, setLedgerAccount] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedInstallmentId, setSelectedInstallmentId] = useState(null);
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [reportType, setReportType] = useState(false);
  const [earlyPayment, setEarlyPayment] = useState(false);
  const [earlyPaymentLoading, setEarlyPaymentLoading] = useState(false);
  const [paymentInstallments, setPaymentInstallments] = useState([]);
  const [showPaymentsModal, setShowPaymentsModal] = useState(false);

  useEffect(() => {
    const installmentData = installment?.customerInstallment?.data?.data;
    if (Array.isArray(installmentData) && installmentData.length > 0) {
      setInstallments(installmentData);
    } else {
      // Clear old data if new customer has no data
      setInstallments([]);
    }
  }, [installment?.customerInstallment]);

  const handleReceive = (installment_id: any, amount: number) => {
    setSelectedInstallmentId(installment_id);
    setAmount(amount.toString());
    setRemarks('');
    setShowModal(true);
  };

  const handleSave = () => {

    let payload = {
      installment_id: selectedInstallmentId,
      amount,
      remarks
    };
    // The modal stays open until the server has taken it.
    return dispatch(installmentReceived(payload))
      .unwrap()
      .then((response:any) => {
        const message = response.message || t('stockUi.installment.receivedOk');
        if (!response.success) {
          toast.info(message);
          return;
        }
        dispatch(getInstallmentDetails({ customerId: ledgerId }));
        toast.success(message);
        setShowModal(false);
      })
      .catch((error) => {
        toast.error(error.message || t('stockUi.installment.receiveFailed'));
      });
  };

  const handleCustomerSelect = (option: any) => {
    setLedgerAccount(option.value);
    dispatch(getInstallmentDetails({ customerId: option.value }));
  };

  const handleGroupToggle = (checked) => {
    setReportType(checked);
    dispatch(
      getInstallmentDetails({
        customerId: ledgerId,
        report: checked,
      }),
    );
  };

  const handleInstallments = (installments: any) => {
    setPaymentInstallments(installments);
    setShowPaymentsModal(true);
  };

  useEffect(() => {
    setTableData(installment?.customerInstallment?.data?.data);
  }, [installment]);

  const earlyPaymentSummary = useMemo(() => {
    if (!Array.isArray(tableData) || tableData.length === 0) return null;

    const rows = tableData as Installment[];
    const candidate = rows[0];

    if (
      !candidate ||
      Number(candidate?.early_payment_discount || 0) <= 0 ||
      !candidate?.early_payment_date
    ) {
      return null;
    }

    const deadline = parseInstallmentDate(candidate.early_payment_date);
    if (!deadline) return null;

    const invoiceRows = rows.filter(
      (row) => String(row?.invoice_no || '') === String(candidate?.invoice_no || ''),
    );

    const invoiceTotalAmount = invoiceRows.reduce(
      (sum, row) => sum + Number(row?.amount || 0),
      0,
    );

    const discount = Number(candidate?.early_payment_discount || 0);
    const earlyPaymentAmount = Number(
      (invoiceTotalAmount - discount).toFixed(2),
    );
    const totalPaidBeforeDeadline = invoiceRows.reduce((sum, row) => {
      if (Array.isArray(row?.payments) && row.payments.length > 0) {
        return (
          sum +
          row.payments.reduce((paymentSum, payment) => {
            const paidAt = parseInstallmentDate(payment?.paid_at || payment?.date);
            if (!paidAt) return paymentSum;
            if (paidAt.isAfter(deadline, 'day')) return paymentSum;
            return paymentSum + Number(payment?.amount || 0);
          }, 0)
        );
      }

      const receivedAt = parseInstallmentDate(row?.paid_at || row?.received_date);
      if (receivedAt && !receivedAt.isAfter(deadline, 'day')) {
        return sum + Number(row?.paid_amount || 0);
      }

      return sum;
    }, 0);
    const remainingAfterDiscount = Number(
      (earlyPaymentAmount - totalPaidBeforeDeadline).toFixed(2),
    );
    const alreadyApplied = Number(candidate?.early_payment_applied || 0) === 1;
    const canApply = !alreadyApplied && remainingAfterDiscount <= 0;

    return {
      invoiceNo: candidate?.invoice_no || '',
      deadline: candidate.early_payment_date,
      invoiceTotalAmount,
      discount,
      earlyPaymentAmount,
      totalPaidBeforeDeadline,
      remainingAfterDiscount,
      canApply,
      alreadyApplied,
      message: alreadyApplied
        ? t('stockUi.installment.earlyAlreadyApplied')
        : canApply
          ? t('stockUi.installment.earlyConditionMet')
          : t('stockUi.installment.earlyNeedMore', { amount: thousandSeparator(Math.max(remainingAfterDiscount, 0)) }),
    };
  }, [tableData, t]);

  const earlyPaymentInstallmentId = useMemo(() => {
    const rows = Array.isArray(tableData) ? (tableData as Installment[]) : [];
    const row = rows[0];

    if (
      !row ||
      Number(row?.early_payment_discount || 0) <= 0 ||
      !row?.early_payment_date
    ) {
      return '';
    }

    return row?.installment_id ?? '';
  }, [tableData]);

  const hasApplicableEarlyPayment = !!earlyPaymentSummary;

  const handleEarlyPaymentToggle = (checked: boolean) => {
    if (checked && !ledgerId) {
      toast.info(t('stockUi.installment.selectCustomerFirst'));
      return;
    }

    if (checked && !hasApplicableEarlyPayment) {
      toast.info(t('stockUi.installment.earlyNotApplicable'));
      return;
    }

    setEarlyPayment(checked);
  };

  const handleApplyEarlyPayment = () => {
    if (!ledgerId || !earlyPaymentSummary) return;

    setEarlyPaymentLoading(true);

    dispatch(
      installmentEarlyPaymentApply({
        installment_id: earlyPaymentInstallmentId,
      }) as any,
    )
      .unwrap()
      .then((response: any) => {
        const message = response?.message || t('stockUi.installment.earlyAppliedOk');
        setEarlyPayment(false);
        dispatch(getInstallmentDetails({ customerId: ledgerId, report: reportType }) as any);
        setTimeout(() => {
          toast.success(message);
        }, 100);
      })
      .catch((error: any) => {
        toast.error(error?.message || t('stockUi.installment.earlyPayFailed'));
      })
      .finally(() => {
        setEarlyPaymentLoading(false);
      });
  };

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="">{row?.sl_number ? row.sl_number : '-'}</div>
      ),
    },
    {
      key: 'invoice_no',
      header: t('uiLabel.Sales Invoice'),
      width: '100px',
      headerClass: 'text-left',
      cellClass: 'text-left',
      render: (row: any) => (
        <div className="w-25">{row?.invoice_no ? row.invoice_no : '-'}</div>
      ),
    },
    {
      key: 'installment_no',
      header: t('stockUi.installment.installmentNo'),
      render: (row: any) => (
        <>
          {Array.isArray(row?.payments) && row.payments.length > 0 ? (
            <Button
              type="button"
              onClick={() => handleInstallments(row.payments)}
              title={t('uiLabel.View payment details')}
              className="inline-flex min-w-[76px] items-center justify-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:bg-blue-500/20 focus:outline-none focus:ring-2 focus:ring-blue-400/60 dark:border-slate-400/60 dark:bg-slate-700/45 dark:text-[rgb(var(--c-text))]"
            >
              <span className="text-blue-600 dark:text-blue-300">#</span>
              <span>{row.installment_no ?? ''}</span>
              <span className="text-[10px] font-medium uppercase text-slate-500 dark:text-slate-300">{t('uiLabel.Details')}</span>
            </Button>
          ) : (
            <span className="inline-flex min-w-[38px] justify-center px-3 py-1 text-sm font-semibold text-slate-700 dark:text-slate-100">
              {row.installment_no}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'due_date',
      header: t('uiLabel.Inst. Date'),
      width: '100px',
      headerClass: 'text-left',
      cellClass: 'text-left',
      render: (row: any) => (
        <div className="w-25">{row?.due_date ? formatAppDate(row.due_date) || row.due_date : '-'}</div>
      ),
    },
    {
      key: 'due_amount',
      header: t('stockUi.installment.instAmount'),
      width: '150px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      // Three states, read off what was paid:
      //   unpaid  -> the scheduled amount
      //   partial -> each receipt voucher's date, oldest first, then what is left
      //   paid    -> each receipt voucher's date alone
      // A rule between every line, so two receipts read as two receipts.
      render: (row: any) => {
        const due = Number(row?.due_amount || 0);
        const paid = Number(row?.paid_amount || 0);

        if (paid > 0) {
          const dates: string[] =
            Array.isArray(row?.received_dates) && row.received_dates.length
              ? row.received_dates
              : [row?.received_date || '-'];
          const lines = due > 0 ? [...dates, `${t('uiLabel.Due')}: ${thousandSeparator(due)}`] : dates;

          return (
            <div className="inline-block text-right">
              {lines.map((line, index) => (
                <div
                  key={index}
                  className={index ? 'border-t border-gray-300 dark:border-gray-600' : ''}
                >
                  {formatAppDate(line) || line}
                </div>
              ))}
            </div>
          );
        }

        return (
          <div className="text-right">
            {row?.amount ? thousandSeparator(row.amount) : '-'}
          </div>
        );
      },
    },
    {
      key: 'installment_id',
      header: t('uiLabel.Action'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <>
          {row.due_amount > 0 ? (
            <ButtonLoading
              onClick={() => handleReceive(row.installment_id, row.due_amount)}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Receive')}
              className="mt-0 pt-2 pb-2"
              icon={<FiCheckSquare size={18} />}
            />
          ) : (
            <div className="text-center">
              {row?.received_date ? formatAppDate(row.received_date) || row.received_date : '-'}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <StatusIcon status={row.status} />,
    },
  ];

  const columnToSum = 'due_amount'; // or any dynamic key you choose
  const totalSum = tableData?.reduce((acc, row) => {
    const value = Number(row?.[columnToSum]);
    return acc + (isNaN(value) ? 0 : value);
  }, 0);




  return (
    <div className="p-4">
      <HelmetTitle title={t('menuLabel.Installments')} />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="mb-4">
          <div className="">
            <label htmlFor="" className="dark:text-[rgb(var(--c-text))]">
              {t('uiLabel.Select Customer')}
            </label>
            <DdlMultiline onSelect={handleCustomerSelect} acType={''} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <ToggleSwitch
            label={t('uiLabel.Show All')}
            checked={reportType}
            onChange={handleGroupToggle}
          />
          {hasApplicableEarlyPayment ? (
            <ToggleSwitch
              label={t('uiLabel.Early Payment')}
              checked={earlyPayment}
              onChange={handleEarlyPaymentToggle}
            />
          ) : null}
        </div>
      </div>
      {installment.loading ? <Loader /> : ''}

      <>
        <Table columns={columns} data={tableData || []} />
        <div className="text-right font-semibold mt-2">
          {t('stockUi.installment.totalDueAmount')}:{' '}
          {totalSum ? thousandSeparator(totalSum) : 0}
        </div>
      </>
      <InstallmentModal
        open={showModal}
        onClose={() => setShowModal(false)}
        onSave={handleSave}
        amount={amount}
        setAmount={setAmount}
        remarks={remarks}
        setRemarks={setRemarks}
      />
      <PaymentDetailsModal
        open={showPaymentsModal}
        onClose={() => setShowPaymentsModal(false)}
        installments={paymentInstallments}
      />
      {hasApplicableEarlyPayment ? (
        <EarlyPaymentModal
          open={earlyPayment}
          onClose={() => setEarlyPayment(false)}
          summary={earlyPaymentSummary}
          onApply={handleApplyEarlyPayment}
          applyLoading={earlyPaymentLoading}
        />
      ) : null}
    </div>
  );
};

export default InstallmentDetails;
