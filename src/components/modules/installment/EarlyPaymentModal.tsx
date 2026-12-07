import { SURFACE } from '../../../theme/surfaceStyles';
import React from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../utils/utils-functions/appDate';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { FiCheckSquare, FiX } from 'react-icons/fi';

dayjs.extend(customParseFormat);

type EarlyPaymentSummary = {
  invoiceNo: string;
  deadline: string;
  invoiceTotalAmount: number;
  discount: number;
  earlyPaymentAmount: number;
  totalPaidBeforeDeadline: number;
  remainingAfterDiscount: number;
  canApply: boolean;
  alreadyApplied?: boolean;
  message: string;
};

interface EarlyPaymentModalProps {
  open: boolean;
  onClose: () => void;
  summary: EarlyPaymentSummary | null;
  onApply?: () => void;
  applyLoading?: boolean;
}

const formatAmount = (value: number) => {
  if (value === 0) return '0';
  return thousandSeparator(value);
};

const formatDisplayDate = (value: string) => {
  const parsed = dayjs(value, ['YYYY-MM-DD', 'DD/MM/YYYY', 'YYYY-MM-DD HH:mm:ss', 'DD/MM/YYYY HH:mm:ss'], true);
  if (parsed.isValid()) return parsed.format(appDayjsFormat());

  const fallback = dayjs(value);
  return fallback.isValid() ? fallback.format(appDayjsFormat()) : value;
};

const SummaryRow = ({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: React.ReactNode;
  highlight?: boolean;
}) => (
  <div
    className={`flex items-center justify-between gap-3 rounded-sm border px-3 py-2 ${
 highlight
 ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100'
 : 'border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] text-gray-700 dark:text-gray-200'
 }`}
  >
    <span className="text-sm font-medium">{label}</span>
    <span className="text-sm font-semibold">{value}</span>
  </div>
);

const EarlyPaymentModal: React.FC<EarlyPaymentModalProps> = ({
  open,
  onClose,
  summary,
  onApply,
  applyLoading = false,
}) => {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className={`w-full max-w-xl rounded-lg border-2 border-gray-900 ${SURFACE} p-6 text-gray-900 shadow-md dark:border-gray-500 dark:text-gray-100`}>
        <h2 className="mb-1 text-lg font-bold">{t('uiLabel.Early Payment')}</h2>
        <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
          {t('stockUi.installment.earlyIntro')}
        </p>

        {summary ? (
          <div className="space-y-3">
            <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] p-3">
              <div className="text-sm">
                <span className="font-medium">{t('uiLabel.Invoice')}:</span> {summary.invoiceNo || '-'}
              </div>
              <div className="text-sm">
                <span className="font-medium">{t('uiLabel.Early Payment Date')}:</span>{' '}
                {summary.deadline ? formatDisplayDate(summary.deadline) : '-'}
              </div>
            </div>

            <SummaryRow
              label={t('uiLabel.Installment Total Amount')}
              value={formatAmount(summary.invoiceTotalAmount)}
            />
            <SummaryRow
              label={t('uiLabel.Early Payment Amount')}
              value={formatAmount(summary.earlyPaymentAmount)}
            />
            <SummaryRow
              label={t('uiLabel.Paid Before Deadline')}
              value={formatAmount(summary.totalPaidBeforeDeadline)}
            />
            
            <SummaryRow
              label={t('uiLabel.Remaining After Discount')}
              value={formatAmount(summary.remainingAfterDiscount)}
              highlight
            />
            <SummaryRow
              label={t('uiLabel.Early Payment Discount')}
              value={formatAmount(summary.discount)}
            />

            <div
              className={`rounded-sm border px-3 py-3 text-sm font-medium ${
                summary.canApply
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100'
                  : 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100'
              }`}
            >
              {summary.message}
            </div>
          </div>
        ) : (
          <div className="rounded-sm border border-red-300 bg-red-50 px-3 py-3 text-sm text-red-700 dark:border-red-700 dark:bg-red-950/40 dark:text-red-100">
            {t('stockUi.installment.earlyNoData')}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          {summary?.canApply && !summary?.alreadyApplied ? (
            <ButtonLoading
              onClick={onApply}
              label={applyLoading ? t('stockUi.installment.applying') : t('stockUi.installment.applyNow')}
              buttonLoading={applyLoading}
              disabled={applyLoading}
              className="mt-0 pt-[0.45rem] pb-[0.45rem] w-full"
              icon={<FiCheckSquare className="" />}
            />
          ) : null}
          <ButtonLoading
            onClick={onClose}
            label={t('uiLabel.Close')}
            disabled={applyLoading}
            className="mt-0 pt-[0.45rem] pb-[0.45rem] w-full"
            icon={<FiX className="" />}
          />
        </div>
      </div>
    </div>
  );
};

export default EarlyPaymentModal;
