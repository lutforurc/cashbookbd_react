import { CARD, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import customerHttpService from '../../../services/customerHttpService';
import { API_CUSTOMER_STATEMENT_URL } from '../../../services/apiRoutes';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import CustomerVoucherModal from './CustomerVoucherModal';
import { Button } from '../../../../pages/UiElements/CustomButtons';

type StatementRow = {
  mtm_id: number;
  vr_no: string;
  vr_date: string;
  ledger_name: string;
  remarks: string;
  debit: number;
  credit: number;
  balance: number;
};

type StatementSummary = {
  opening_balance: number;
  total_debit: number;
  total_credit: number;
  closing_balance: number;
};

// Default range: first day of the current month → today.
const toInputDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

type CustomerStatementProps = {
  branchId: string;
  setBranchId: (id: string) => void;
  branches: { id: number; name: string }[];
  setBranches: (b: { id: number; name: string }[]) => void;
};

const CustomerStatement: React.FC<CustomerStatementProps> = ({
  branchId,
  setBranchId,
  branches,
  setBranches,
}) => {
  const { t } = useTranslation();
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const [startDate, setStartDate] = useState<Date | null>(monthStart);
  const [endDate, setEndDate] = useState<Date | null>(today);
  const [rows, setRows] = useState<StatementRow[]>([]);
  const [summary, setSummary] = useState<StatementSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [voucherId, setVoucherId] = useState<number | null>(null);

  const fetchStatement = () => {
    setLoading(true);
    setError('');
    customerHttpService
      .get(API_CUSTOMER_STATEMENT_URL, {
        params: {
          start_date: startDate ? toInputDate(startDate) : undefined,
          end_date: endDate ? toInputDate(endDate) : undefined,
          branch_id: branchId || undefined,
        },
      })
      .then((res) => {
        const data = res.data?.data;
        setRows(data?.rows || []);
        setSummary(data?.summary || null);
        if (Array.isArray(data?.branches)) setBranches(data.branches);
      })
      .catch((err) => {
        setError(err?.response?.data?.message || t('stockUi.customerDash.loadStatementFailed'));
        setRows([]);
        setSummary(null);
      })
      .finally(() => setLoading(false));
  };

  // Load on mount and whenever the selected branch changes.
  useEffect(() => {
    fetchStatement();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  const money = (n: number) => `Tk. ${thousandSeparator(Number(n || 0).toFixed(2))}`;

  return (
    <div className={`${CARD} shadow rounded p-4 transition-colors`}>
      <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3">{t('stockUi.customerDash.accountStatement')}</h2>

      {/* Date range filter */}
      <div className="flex flex-wrap items-end gap-3 mb-4">
        {branches.length > 1 && (
          <div className="w-52">
            <label className="text-gray-900 dark:text-[rgb(var(--c-text))] text-sm">{t('uiLabel.Select Branch')}</label>
            <BranchDropdown
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="mt-0.5 w-full font-medium text-sm p-2"
              branchDdl={[{ id: '', name: t('uiLabel.All Branches') }, ...branches.map((b) => ({ id: String(b.id), name: b.name }))]}
            />
          </div>
        )}
        <div className="w-40">
          <InputDatePicker
 label={t('uiLabel.From')}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
 setCurrentDate={setStartDate}
          />
        </div>
        <div className="w-40">
          <InputDatePicker
 label={t('uiLabel.To')}
 className="font-medium text-sm w-full "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
 setCurrentDate={setEndDate}
          />
        </div>
        <Button
          onClick={fetchStatement}
          disabled={loading}
          variant="primary"
          className="px-4 py-2 rounded text-sm disabled:opacity-60"
        >
          {loading ? t('uiLabel.Loading...') : t('uiLabel.Show')}
        </Button>
      </div>

      {error && <div className="text-red-600 text-sm mb-3">{error}</div>}

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 text-center">
          <div className="p-3 bg-[rgb(var(--c-page))] rounded">
            <p className="text-xs text-gray-600 dark:text-gray-300">{t('uiLabel.Opening')}</p>
            <p className="text-sm font-bold text-gray-800 dark:text-gray-100">{money(summary.opening_balance)}</p>
          </div>
          <div className="p-3 bg-[rgb(var(--c-page))] rounded">
            <p className="text-xs text-gray-600 dark:text-gray-300">{t('stockUi.customerDash.totalDebit')}</p>
            <p className="text-sm font-bold text-green-600 dark:text-green-400">{money(summary.total_debit)}</p>
          </div>
          <div className="p-3 bg-[rgb(var(--c-page))] rounded">
            <p className="text-xs text-gray-600 dark:text-gray-300">{t('stockUi.customerDash.totalCredit')}</p>
            <p className="text-sm font-bold text-cyan-700 dark:text-cyan-400">{money(summary.total_credit)}</p>
          </div>
          <div className="p-3 bg-[rgb(var(--c-page))] rounded">
            <p className="text-xs text-gray-600 dark:text-gray-300">{t('uiLabel.Closing')}</p>
            <p className="text-sm font-bold text-blue-600 dark:text-blue-400">{money(summary.closing_balance)}</p>
          </div>
        </div>
      )}

      {/* Ledger table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className={TABLE_HEAD}>
              <th className="p-2 text-left">{t('uiLabel.Date')}</th>
              <th className="p-2 text-left">{t('uiLabel.Vr. No')}</th>
              <th className="p-2 text-left">{t('uiLabel.Particulars')}</th>
              <th className="p-2 text-right">{t('uiLabel.Debit')}</th>
              <th className="p-2 text-right">{t('uiLabel.Credit')}</th>
              <th className="p-2 text-right">{t('uiLabel.Balance')}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[rgb(var(--c-border))] font-medium">
              <td className="p-2" colSpan={5}>{t('uiLabel.Opening Balance')}</td>
              <td className="p-2 text-right">{summary ? money(summary.opening_balance) : '-'}</td>
            </tr>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-[rgb(var(--c-border))] text-gray-700 dark:text-gray-300">
                <td className="p-2">{formatAppDate(r.vr_date) || r.vr_date}</td>
                <td className="p-2">
                  <Button
                    type="button"
                    onClick={() => setVoucherId(r.mtm_id)}
                    className="text-primary hover:underline"
                    title={t('uiLabel.View voucher')}
                  >
                    {r.vr_no}
                  </Button>
                </td>
                <td className="p-2">
                  <div className="font-medium text-gray-800 dark:text-gray-100">
                    {r.ledger_name || t('stockUi.customerDash.transaction')}
                  </div>
                  {r.remarks && r.remarks !== r.ledger_name && (
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {r.remarks}
                    </div>
                  )}
                </td>
                <td className="p-2 text-right">{r.debit ? thousandSeparator(r.debit.toFixed(2)) : '-'}</td>
                <td className="p-2 text-right">{r.credit ? thousandSeparator(r.credit.toFixed(2)) : '-'}</td>
                <td className="p-2 text-right">{thousandSeparator(r.balance.toFixed(2))}</td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td className="p-4 text-center text-gray-500" colSpan={6}>
                  {t('stockUi.customerDash.noTransactions')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {voucherId !== null && (
        <CustomerVoucherModal mtmId={voucherId} onClose={() => setVoucherId(null)} />
      )}
    </div>
  );
};

export default CustomerStatement;
