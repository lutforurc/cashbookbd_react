import { CARD, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { localField, personNameOf } from '../../../../i18n/displayName';
import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { FiArrowLeft, FiCheckCircle, FiPrinter } from "react-icons/fi";
import { toast } from "react-toastify";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import Checkbox from "../../../utils/fields/Checkbox";
import InputElement from "../../../utils/fields/InputElement";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { formatPaymentMonth } from "../../../utils/utils-functions/formatDate";
import { useTranslation } from "react-i18next";

type BonusHistory = {
  name?: string;
  designation_name?: string;
};

type BonusRow = {
  id: number;
  serial_no?: number;
  bonus_amount?: number;
  payment_amount?: number;
  history?: string | BonusHistory;
};

type PaymentSubmitRow = {
  id: number;
  pay_amount: number;
};

type Props = {
  open: boolean;
  loading?: boolean;
  rows?: BonusRow[];
  paymentMonth?: string;
  bonusTitle?: string;
  onClose: () => void;
  onPrint: () => void;
  onSubmit: (rows: PaymentSubmitRow[]) => void;
};

const getHistory = (history?: string | BonusHistory): BonusHistory => {
  if (!history) return {};
  if (typeof history === "string") {
    try {
      return JSON.parse(history);
    } catch {
      return {};
    }
  }
  return history;
};

const getDueAmount = (row: BonusRow) =>
  Math.max(Number(row.bonus_amount || 0) - Number(row.payment_amount || 0), 0);

const FestivalBonusPaymentSelectionModal = ({
  open,
  loading = false,
  rows = [],
  paymentMonth,
  bonusTitle,
  onClose,
  onPrint,
  onSubmit,
}: Props) => {
  const { t } = useTranslation();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [paymentValues, setPaymentValues] = useState<Record<number, string>>({});

  // Callers pass a fresh array every render (`data || []`); keying on the content
  // stops the reset below from looping.
  const rowsKey = rows.map((row) => `${row.id}:${getDueAmount(row)}`).join(',');

  useEffect(() => {
    if (!open) return;

    const nextValues: Record<number, string> = {};
    rows.forEach((row) => {
      nextValues[row.id] = getDueAmount(row).toString();
    });

    setSelectedIds([]);
    setPaymentValues(nextValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rowsKey]);

  const payableRows = useMemo(
    () => rows.filter((row) => getDueAmount(row) > 0),
    [rows]
  );

  const isAllSelected =
    payableRows.length > 0 &&
    payableRows.every((row) => selectedIds.includes(row.id));

  const selectedSummary = useMemo(
    () =>
      selectedIds.reduce(
        (acc, id) => {
          const row = rows.find((item) => item.id === id);
          if (!row) return acc;

          const payAmount = Number(paymentValues[id] || 0);
          if (!payAmount || Number.isNaN(payAmount) || payAmount <= 0) return acc;

          acc.count += 1;
          acc.amount += payAmount;
          return acc;
        },
        { count: 0, amount: 0 }
      ),
    [paymentValues, rows, selectedIds]
  );

  const hasInvalidSelection = useMemo(
    () =>
      selectedIds.some((id) => {
        const row = rows.find((item) => item.id === id);
        if (!row) return true;

        const dueAmount = getDueAmount(row);
        const payAmount = Number(paymentValues[id] || 0);

        return !payAmount || Number.isNaN(payAmount) || payAmount <= 0 || payAmount > dueAmount;
      }),
    [paymentValues, rows, selectedIds]
  );

  if (!open) return null;

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? payableRows.map((row) => row.id) : []);
  };

  const toggleRow = (rowId: number, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, rowId] : prev.filter((id) => id !== rowId)
    );
  };

  const handleSubmit = () => {
    if (selectedIds.length === 0) {
      toast.info(t('hrmBonus.pleaseSelectEmployee'));
      return;
    }

    const payload = selectedIds
      .map((id) => {
        const row = rows.find((item) => item.id === id);
        if (!row) return null;

        const dueAmount = getDueAmount(row);
        const payAmount = Number(paymentValues[id] || 0);
        if (!payAmount || Number.isNaN(payAmount) || payAmount <= 0 || payAmount > dueAmount) {
          return null;
        }

        return { id, pay_amount: payAmount };
      })
      .filter(Boolean) as PaymentSubmitRow[];

    onSubmit(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 px-4 py-6 backdrop-blur-[2px] md:px-6 md:py-8">
      <div className="h-full w-full max-w-6xl overflow-y-auto border border-amber-200 bg-[rgb(var(--c-page))] p-5 shadow-2xl dark:border-slate-700">
        <div className="mb-4 flex items-start justify-between gap-4 border border-amber-200 bg-linear-to-r from-amber-50 via-white to-emerald-50 px-5 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/95">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('hrmBonus.paymentTitle')}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {paymentMonth
                ? t('hrmBonus.titleForMonth', { title: bonusTitle || t('hrmBonus.festivalBonus'), month: formatPaymentMonth(paymentMonth) })
                : bonusTitle || t('hrmBonus.festivalBonus')}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <ButtonLoading
              onClick={onPrint}
              label={t('uiLabel.Print List')}
              icon={<FiPrinter className="h-4 w-4" />}
              className="whitespace-nowrap px-4 py-2"
            />
            <ButtonLoading
              onClick={onClose}
              label={t('uiLabel.Back')}
              icon={<FiArrowLeft className="h-4 w-4" />}
              variant="primary"
              className="whitespace-nowrap px-4 py-2"
            />
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-amber-100 bg-white px-4 py-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <Checkbox
            id="bonus_select_all"
            name="bonus_select_all"
            checked={isAllSelected}
            onChange={(e: ChangeEvent<HTMLInputElement>) => toggleAll(e.target.checked)}
            label={t('hrmBonus.selectAllPayable', { n: payableRows.length })}
            className="text-sm font-medium text-slate-700 dark:text-slate-200"
          />

          <div className="text-sm text-slate-700 dark:text-slate-200">
            {t('hrmBonus.selectedLabel')} <span className="font-semibold">{selectedSummary.count}</span>
            {" | "}
            {t('hrmBonus.amountLabel')} <span className="font-semibold">{thousandSeparator(selectedSummary.amount)}</span>
          </div>
        </div>

        {hasInvalidSelection && (
          <div className="mb-4 border border-[rgb(var(--c-danger)/0.4)] bg-[rgb(var(--c-danger)/0.12)] px-3 py-2 text-sm text-[rgb(var(--c-danger))]">
            {t('hrmBonus.invalidSelection')}
          </div>
        )}

        <div className={`overflow-x-auto ${CARD} shadow-sm`}>
          <table className="min-w-full text-sm">
            <thead className={TABLE_HEAD}>
              <tr>
                <th className="w-6 px-3 py-3 text-center">{t('uiLabel.Mark')}</th>
                <th className="w-[1%] whitespace-nowrap px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('uiLabel.Employee')}</th>
                <th className="px-3 py-3 text-right">{t('uiLabel.Bonus')}</th>
                <th className="px-3 py-3 text-right">{t('uiLabel.Paid')}</th>
                <th className="px-3 py-3 text-right">{t('uiLabel.Due')}</th>
                <th className="px-3 py-3 text-right">{t('uiLabel.Pay Amount')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const history = getHistory(row.history);
                const dueAmount = getDueAmount(row);
                const isChecked = selectedIds.includes(row.id);

                return (
                  <tr
                    key={row.id}
                    className="border-t border-[rgb(var(--c-border))] text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/40"
                  >
                    <td className="px-3 py-2 align-top">
                      <Checkbox
                        id={`bonus_row_${row.id}`}
                        name={`bonus_row_${row.id}`}
                        checked={isChecked}
                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                          dueAmount > 0 && toggleRow(row.id, e.target.checked)
                        }
                        label=""
                        inputClassName="h-4 w-4"
                        className={dueAmount <= 0 ? "opacity-50" : ""}
                      />
                    </td>
                    <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center align-top">{row.serial_no}</td>
                    <td className="px-3 py-2 align-top">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {personNameOf(history) || "-"}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {localField(history, 'designation_name') || "-"}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right align-top">
                      {thousandSeparator(Number(row.bonus_amount || 0))}
                    </td>
                    <td className="px-3 py-2 text-right align-top">
                      {thousandSeparator(Number(row.payment_amount || 0))}
                    </td>
                    <td className="px-3 py-2 text-right align-top">
                      <span className={dueAmount > 0 ? "font-semibold text-amber-700" : "text-green-600"}>
                        {thousandSeparator(dueAmount)}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right align-top">
                      <InputElement
                        id={`bonus_pay_amount_${row.id}`}
                        name={`bonus_pay_amount_${row.id}`}
                        value={paymentValues[row.id] ?? ""}
                        onChange={(e) =>
                          setPaymentValues((prev) => ({
                            ...prev,
                            [row.id]: e.target.value,
                          }))
                        }
                        type="number"
                        inputMode="decimal"
                        disabled={dueAmount <= 0}
                        className="ml-auto w-32 border-[rgb(var(--c-border))] bg-white text-right dark:bg-slate-900"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className={`mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${CARD} px-4 py-3 shadow-sm`}>
          <div className="text-sm text-slate-600 dark:text-slate-300">
            {t('hrmBonus.tickHint')}
          </div>

          <div className="flex gap-2">
            <ButtonLoading
              onClick={onClose}
              label={t('uiLabel.Back')}
              icon={<FiArrowLeft className="h-4 w-4" />}
              variant="outline"
              className="whitespace-nowrap px-4 py-2"
            />
            <ButtonLoading
              onClick={handleSubmit}
              buttonLoading={loading}
              disabled={loading || hasInvalidSelection}
              label={t('uiLabel.Pay Selected')}
              // Same tick as the salary modal -- it is the same last step.
              icon={<FiCheckCircle className="h-4 w-4" />}
              variant="success"
              className="whitespace-nowrap px-4 py-2"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FestivalBonusPaymentSelectionModal;
