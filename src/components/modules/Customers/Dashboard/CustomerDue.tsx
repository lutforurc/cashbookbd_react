import { TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import customerHttpService from '../../../services/customerHttpService';
import { API_CUSTOMER_DUES_URL } from '../../../services/apiRoutes';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

type DueRow = {
  sl_number: number;
  invoice_no: string;
  installment_no: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  due_amount: number;
  status: string;
};

type DueSummary = {
  total_installments: number;
  paid_installments: number;
  due_installments: number;
  overdue_installments: number;
  early_discount_message: string | null;
};

const statusClasses: Record<string, string> = {
  overdue: 'bg-danger/10 dark:bg-danger/20 text-danger dark:text-rose-400',
  'due today': 'bg-warning/15 text-[rgb(var(--c-text))]',
  upcoming: 'bg-primary/10 dark:bg-primary/20 text-primary dark:text-blue-400',
  pending: 'bg-[rgb(var(--c-page))] text-[rgb(var(--c-text-muted))]',
  partial: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
};

const CustomerDue: React.FC = () => {
  const { t } = useTranslation();
  const [dues, setDues] = useState<DueRow[]>([]);
  const [summary, setSummary] = useState<DueSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    customerHttpService
      .get(API_CUSTOMER_DUES_URL)
      .then((res) => {
        const data = res.data?.data;
        setDues(Array.isArray(data?.dues) ? data.dues : []);
        setSummary(data?.summary || null);
      })
      .catch((err) => {
        setError(err?.response?.data?.message || t('stockUi.customerDash.loadDuesFailed'));
        setDues([]);
        setSummary(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const totalDue = dues.reduce((sum, d) => sum + Number(d.due_amount || 0), 0);
  const money = (n: number) => thousandSeparator(Number(n || 0).toFixed(2));

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-[rgb(var(--c-text))] sm:text-xl">{t('stockUi.customerDash.outstandingDues')}</h2>
        <div className="text-left sm:text-right">
          <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('stockUi.customerDash.totalDue')}</p>
          <p className="text-lg font-bold text-danger dark:text-rose-400">Tk. {money(totalDue)}</p>
        </div>
      </div>

      {summary?.early_discount_message && (
        <div className="mb-3 border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-[rgb(var(--c-text))]">
          {summary.early_discount_message}
        </div>
      )}

      {/* Summary counts */}
      {summary && (
        <div className="grid grid-cols-2 gap-2 mb-4 text-center sm:gap-3 md:grid-cols-4">
          <div className="p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]">
            <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Total')}</p>
            <p className="text-lg font-bold text-[rgb(var(--c-text))]">{summary.total_installments}</p>
          </div>
          <div className="p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]">
            <p className="text-xs text-success dark:text-emerald-400">{t('uiLabel.Paid')}</p>
            <p className="text-lg font-bold text-success dark:text-emerald-400">{summary.paid_installments}</p>
          </div>
          <div className="p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]">
            <p className="text-xs text-primary dark:text-blue-400">{t('uiLabel.Due')}</p>
            <p className="text-lg font-bold text-primary dark:text-blue-400">{summary.due_installments}</p>
          </div>
          <div className="p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]">
            <p className="text-xs text-danger dark:text-rose-400">{t('uiLabel.Overdue')}</p>
            <p className="text-lg font-bold text-danger dark:text-rose-400">{summary.overdue_installments}</p>
          </div>
        </div>
      )}

      {error && <div className="text-danger dark:text-rose-400 text-sm mb-3">{error}</div>}

      {/* Due table. Edge-to-edge and sideways-scrolling on a phone, with a min
          width so the seven columns stay legible. */}
      <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[760px] text-sm border-collapse">
          <thead>
            <tr className={TABLE_HEAD}>
              <th className="p-2 text-left">{t('uiLabel.Invoice')}</th>
              <th className="p-2 text-center">{t('uiLabel.Inst. No')}</th>
              <th className="p-2 text-left">{t('uiLabel.Due Date')}</th>
              <th className="p-2 text-right">{t('uiLabel.Amount')}</th>
              <th className="p-2 text-right">{t('uiLabel.Paid')}</th>
              <th className="p-2 text-right">{t('uiLabel.Due')}</th>
              <th className="p-2 text-center">{t('uiLabel.Status')}</th>
            </tr>
          </thead>
          <tbody>
            {dues.map((d, i) => (
              <tr key={i} className="border-b border-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
                <td className="p-2">{d.invoice_no}</td>
                <td className="p-2 text-center">{d.installment_no}</td>
                <td className="p-2">{formatAppDate(d.due_date) || d.due_date}</td>
                <td className="p-2 text-right">{money(d.amount)}</td>
                <td className="p-2 text-right">{money(d.paid_amount)}</td>
                <td className="p-2 text-right font-medium">{money(d.due_amount)}</td>
                <td className="p-2 text-center">
                  <span className={`inline-block px-2 py-0.5 rounded text-xs capitalize ${statusClasses[d.status] || 'bg-[rgb(var(--c-page))] text-[rgb(var(--c-text-muted))]'}`}>
                    {t(`stockUi.customerDash.status.${d.status}`, { defaultValue: d.status })}
                  </span>
                </td>
              </tr>
            ))}
            {!loading && dues.length === 0 && (
              <tr>
                <td className="p-4 text-center text-[rgb(var(--c-text-muted))]" colSpan={7}>
                  {error ? '—' : t('stockUi.customerDash.noDues')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CustomerDue;
