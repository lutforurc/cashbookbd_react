import { TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import customerHttpService from '../../../services/customerHttpService';
import { API_CUSTOMER_STATEMENT_URL } from '../../../services/apiRoutes';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import CustomerVoucherModal from './CustomerVoucherModal';
import { FiSearch } from 'react-icons/fi';
import { EmptyNote, PhoneRow } from './customerKit';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';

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

// What was taken adds to the debt; what was paid takes from it.
const DEBIT = 'text-amber-700 dark:text-amber-300';
const CREDIT = 'text-emerald-700 dark:text-emerald-300';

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

  const money = (n: number) => {
    const text = thousandSeparator(Number(n || 0));
    return `Tk. ${text === '-' ? '0' : text}`;
  };

  const waiting = loading && !summary;
  const empty = (
    <EmptyNote
      text={waiting ? t('uiLabel.Loading...') : t('stockUi.customerDash.noTransactions')}
      hint={waiting || error ? undefined : t('stockUi.customerDash.emptyHint')}
    />
  );

  return (
    <div>
      <h2 className="text-xl font-semibold text-[rgb(var(--c-text))] mb-3">{t('stockUi.customerDash.accountStatement')}</h2>

      {/* Date range filter. A grid on a phone so the two dates share a line and
          the Show button fills the row, instead of fixed widths wrapping into a
          ragged column; from sm it becomes the single flex row. */}
      <div className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        {branches.length > 1 && (
          <div className="col-span-2 w-full sm:w-52">
            <label className="text-[rgb(var(--c-text))] text-sm">{t('uiLabel.Select Branch')}</label>
            <BranchDropdown
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="mt-0.5 w-full font-medium text-sm p-2"
              branchDdl={[{ id: '', name: t('uiLabel.All Branches') }, ...branches.map((b) => ({ id: String(b.id), name: b.name }))]}
            />
          </div>
        )}
        <div className="w-full sm:w-40">
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }}
 label={t('uiLabel.From')}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
 setCurrentDate={setStartDate}
          />
        </div>
        <div className="w-full sm:w-40">
          <InputDatePicker
 label={t('uiLabel.To')}
 className="font-medium text-sm w-full "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
 setCurrentDate={setEndDate}
          />
        </div>
        {/* Keeps its size while loading: only the icon turns into a spinner. */}
        <ButtonLoading
          onClick={fetchStatement}
          buttonLoading={loading}
          label={t('uiLabel.Show')}
          icon={<FiSearch size={16} />}
          variant="primary"
          className="col-span-2 w-full justify-center sm:w-auto"
        />
      </div>

      {error && <div className="text-danger dark:text-rose-400 text-sm mb-3">{error}</div>}

      {/* The sum the ledger works out, laid out as the sum it is. Two by two on a
          phone, one line from md. */}
      {summary && (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
          {[
            { id: 'opening', sign: '', label: t('uiLabel.Opening'), value: summary.opening_balance, tone: 'bg-sky-50 text-sky-900 dark:bg-sky-500/10 dark:text-sky-200' },
            { id: 'debit', sign: '+', label: t('stockUi.customerDash.totalDebit'), value: summary.total_debit, tone: 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200' },
            { id: 'credit', sign: '−', label: t('stockUi.customerDash.totalCredit'), value: summary.total_credit, tone: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200' },
            { id: 'closing', sign: '=', label: t('uiLabel.Closing'), value: summary.closing_balance, tone: 'bg-primary text-white' },
          ].map((part) => (
            <div key={part.id} className={`flex items-center gap-2.5 p-3 ${part.tone}`}>
              {part.sign ? <span className="text-2xl font-semibold leading-none opacity-70">{part.sign}</span> : null}
              <div className="min-w-0">
                <p className="text-sm">{part.label}</p>
                <p className="break-words text-base font-bold sm:text-lg">{money(part.value)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* A phone reads the ledger as a list, not as a table to push sideways. */}
      <ul className="sm:hidden">
        {rows.map((r, i) => (
          <PhoneRow
            key={i}
            title={r.ledger_name || t('stockUi.customerDash.transaction')}
            detail={
              <>
                {formatAppDate(r.vr_date) || r.vr_date}
                <Button
                  type="button"
                  onClick={() => setVoucherId(r.mtm_id)}
                  className="ml-2 font-medium text-primary underline underline-offset-2 dark:text-blue-400"
                  title={t('uiLabel.View voucher')}
                >
                  {r.vr_no}
                </Button>
                {r.remarks && r.remarks !== r.ledger_name ? <div className="mt-0.5">{r.remarks}</div> : null}
              </>
            }
            amount={
              r.credit ? (
                <span className={CREDIT}>− {thousandSeparator(r.credit)}</span>
              ) : (
                <span className={DEBIT}>+ {thousandSeparator(r.debit)}</span>
              )
            }
            note={`${t('uiLabel.Balance')} ${thousandSeparator(r.balance)}`}
          />
        ))}
        {rows.length === 0 && <li>{empty}</li>}
      </ul>

      <div className="max-sm:hidden">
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
            <tr className="border-b border-[rgb(var(--c-border))] bg-sky-50 font-semibold dark:bg-sky-500/10">
              <td className="p-2" colSpan={5}>{t('uiLabel.Opening Balance')}</td>
              <td className="p-2 text-right">{summary ? money(summary.opening_balance) : '-'}</td>
            </tr>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-[rgb(var(--c-border))] text-[rgb(var(--c-text))] transition-colors hover:bg-primary/5">
                <td className="p-2">{formatAppDate(r.vr_date) || r.vr_date}</td>
                <td className="p-2">
                  <Button
                    type="button"
                    onClick={() => setVoucherId(r.mtm_id)}
                    className="text-primary dark:text-blue-400 hover:underline"
                    title={t('uiLabel.View voucher')}
                  >
                    {r.vr_no}
                  </Button>
                </td>
                <td className="p-2">
                  <div className="font-medium text-[rgb(var(--c-text))]">
                    {r.ledger_name || t('stockUi.customerDash.transaction')}
                  </div>
                  {r.remarks && r.remarks !== r.ledger_name && (
                    <div className="text-xs text-[rgb(var(--c-text-muted))]">
                      {r.remarks}
                    </div>
                  )}
                </td>
                <td className={`p-2 text-right ${DEBIT}`}>{r.debit ? thousandSeparator(r.debit) : '-'}</td>
                <td className={`p-2 text-right ${CREDIT}`}>{r.credit ? thousandSeparator(r.credit) : '-'}</td>
                <td className="p-2 text-right font-semibold">{thousandSeparator(r.balance)}</td>
              </tr>
            ))}
            {/* Stays while loading: taken away, the card shrank and grew on every Show. */}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6}>
                  {empty}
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
