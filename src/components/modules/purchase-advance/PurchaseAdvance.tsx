import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiDollarSign, FiFileText, FiRefreshCcw, FiSave } from 'react-icons/fi';
import { FaUniversity } from 'react-icons/fa';

import HelmetTitle from '../../utils/others/HelmetTitle';
import InputElement from '../../utils/fields/InputElement';
import ToggleSwitch from '../../utils/fields/ToggleSwitch';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { hasPermission } from '../../utils/permissionChecker';
import { FIELD_HEIGHT, FIELD_LABEL } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import { API_PURCHASE_ADVANCE_URL } from '../../services/apiRoutes';
import PurchaseAdvanceLedger from './PurchaseAdvanceLedger';
import { formatAppDate } from '../../utils/utils-functions/appDate';

/**
 * Purchase Advance -- money handed to a member of staff to buy goods with.
 *
 * ⚠️ NOT A LOAN. A salary loan is on the Employee Loan screen and is recovered
 * by the salary run; nothing on this screen reaches it, and the salary run
 * never reads what is entered here.
 *
 * Three things happen to an advance, and only two of them here:
 *
 *   given     here -- "Give advance"
 *   spent     on the purchase screen (Transaction -> Asset & Inventory Purchase,
 *             "Advance"), where the goods are entered as a purchase
 *   squared   here -- "Settle": what is left comes back, or, where the bills
 *             ran past the advance, the difference is paid to the employee
 *
 * ⚠️ THE BALANCE DECIDES WHICH WAY "SETTLE" GOES; the screen does not ask.
 * Above zero he holds the company's money and hands it back; below zero the
 * company owes him and pays.
 *
 * ⚠️ NO DATE AND NO EDIT. The server books every entry on the branch's
 * transaction date. One put down wrong is deleted with Voucher Delete -- the
 * balance follows by itself -- and entered again.
 */

type Staff = {
  id: number;
  name: string;
  designation?: string | null;
  balance: number;
  last_advance?: string | null;
  last_movement?: string | null;
};


const GIVE = 'give';
const SETTLE = 'settle';
const CASH = 'cash';
const BANK = 'bank';


const money = (value: number) => thousandSeparator(Number(value) || 0);
const day = (value?: string | null) => (value ? (formatAppDate(String(value).slice(0, 10)) || String(value)) : '-');

const daysSince = (value?: string | null, today?: string | null) => {
  if (!value || !today) return null;
  const from = new Date(String(value).slice(0, 10)).getTime();
  const to = new Date(String(today).slice(0, 10)).getTime();
  return Number.isFinite(from) && Number.isFinite(to) ? Math.max(0, Math.round((to - from) / 86400000)) : null;
};

const PurchaseAdvance = () => {
  const { t } = useTranslation();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  const canEnter = hasPermission(permissions, 'purchase.advance.create');

  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [banks, setBanks] = useState<{ id: number; name: string }[]>([]);
  const [summary, setSummary] = useState({ held: 0, owed: 0, date: '' });
  const [check, setCheck] = useState<{ head: number; rows: number; agrees: boolean } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const [action, setAction] = useState<typeof GIVE | typeof SETTLE>(GIVE);
  const [employeeId, setEmployeeId] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<typeof CASH | typeof BANK>(CASH);
  const [bankAccount, setBankAccount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // The employee whose ledger is open below the list, and a counter bumped
  // after every save so an open ledger reads again.
  const [ledgerOf, setLedgerOf] = useState<Staff | null>(null);
  const [savedCount, setSavedCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(`${API_PURCHASE_ADVANCE_URL}/list`);
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('stockUi.purchaseAdvance.readFailed'));
        return;
      }

      const data = body?.data?.data ?? {};

      setStaff((data.employees ?? []).map((one: any) => ({ ...one, balance: Number(one.balance) || 0 })));
      setBanks(data.banks ?? []);
      setSummary({ held: Number(data.held) || 0, owed: Number(data.owed) || 0, date: data.date || '' });
      setCheck(data.check ?? null);
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || t('stockUi.purchaseAdvance.readFailed'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const chosen = useMemo(() => staff.find((one) => String(one.id) === employeeId) ?? null, [staff, employeeId]);
  const held = chosen?.balance ?? 0;

  // Settling starts at the whole of what stands between them; it may be lowered.
  useEffect(() => {
    if (action === SETTLE) setAmount(held !== 0 ? String(Math.abs(held)) : '');
  }, [action, held]);

  const save = async () => {
    if (!employeeId) return toast.error(t('stockUi.purchaseAdvance.chooseEmployee'));
    if (!(Number(amount) > 0)) return toast.error(t('stockUi.purchaseAdvance.enterAmount'));
    if (mode === BANK && !bankAccount) return toast.error(t('stockUi.purchaseAdvance.whichBank'));

    if (action === SETTLE) {
      if (held === 0) return toast.error(t('stockUi.purchaseAdvance.holdsNothing', { name: chosen?.name }));
      if (Number(amount) > Math.abs(held)) {
        return toast.error(
          held > 0
            ? t('stockUi.purchaseAdvance.holdsNoMoreBack', { amount: money(held) })
            : t('stockUi.purchaseAdvance.owedNoMorePaid', { amount: money(Math.abs(held)) }),
        );
      }
    }

    setSaving(true);

    try {
      const res = await httpService.post(`${API_PURCHASE_ADVANCE_URL}/${action === GIVE ? 'give' : 'settle'}`, {
        employee_id: Number(employeeId),
        amount: Number(amount),
        mode,
        bank_account: mode === BANK ? Number(bankAccount) : null,
        note: note.trim() || null,
      });

      // A refusal rides HTTP 200 with success:false.
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('stockUi.purchaseAdvance.serverRefused'));
        return;
      }

      toast.success(t('stockUi.purchaseAdvance.voucherSaved', { vrNo: body?.data?.data?.vr_no }));
      setAmount('');
      setNote('');
      await load();
      setSavedCount((n) => n + 1);
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('stockUi.purchaseAdvance.couldNotSave'));
      }
    } finally {
      setSaving(false);
    }
  };

  const listed = showAll ? staff : staff.filter((one) => one.balance !== 0);
  const cell = 'px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]';
  const pick = (value: string, current: string) =>
    `${FIELD_HEIGHT} inline-flex items-center justify-center gap-2 text-sm font-medium ${
      value === current
        ? 'bg-primary text-white'
        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-meta-4'
    }`;

  // What "Settle" will do, said before the button is pressed.
  const settleSays =
    !chosen || held === 0
      ? t('stockUi.purchaseAdvance.chooseHolder')
      : held > 0
        ? t(mode === BANK ? 'stockUi.purchaseAdvance.settleHoldsBank' : 'stockUi.purchaseAdvance.settleHoldsCash', { name: chosen.name, amount: money(held) })
        : t(mode === BANK ? 'stockUi.purchaseAdvance.settleOwedBank' : 'stockUi.purchaseAdvance.settleOwedCash', { name: chosen.name, amount: money(Math.abs(held)) });

  return (
    <div>
      <HelmetTitle title={t('stockUi.purchaseAdvance.title')} />
      <div className='mb-2'></div>
      

      {check && !check.agrees ? (
        <div className="mb-3 rounded border border-danger bg-danger/10 px-3 py-2 text-sm text-[rgb(var(--c-text))]">
          {t('stockUi.purchaseAdvance.headMismatch', { head: money(check.head), rows: money(check.rows) })}
        </div>
      ) : null}

      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <div className="text-xs text-gray-500 dark:text-gray-400">{t('stockUi.purchaseAdvance.inEmployeesHands')}</div>
          <div className="text-lg font-semibold text-[rgb(var(--c-text))]">{money(summary.held)}</div>
        </div>
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <div className="text-xs text-gray-500 dark:text-gray-400">{t('stockUi.purchaseAdvance.owedToEmployees')}</div>
          <div className="text-lg font-semibold text-[rgb(var(--c-text))]">{money(summary.owed)}</div>
        </div>
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <div className="text-xs text-gray-500 dark:text-gray-400">{t('stockUi.purchaseAdvance.entriesDated')}</div>
          <div className="text-lg font-semibold text-[rgb(var(--c-text))]">{day(summary.date)}</div>
        </div>
      </div>

      {/* Side by side only from xl: a third of a 1024px page left the form
          about 210px, too narrow for its two tab captions. */}
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-3">
        {canEnter ? (
          <div className="rounded border border-[rgb(var(--c-border))] p-3">
            <div
              role="radiogroup"
              aria-label={t('stockUi.purchaseAdvance.whatToEnter')}
              className="mb-3 grid grid-cols-2 overflow-hidden rounded border border-[rgb(var(--c-border))]"
            >
              <button type="button" role="radio" aria-checked={action === GIVE} onClick={() => { setAction(GIVE); setAmount(''); }} className={pick(GIVE, action)}>
                {t('uiLabel.Advance Payment')}
              </button>
              <button type="button" role="radio" aria-checked={action === SETTLE} onClick={() => setAction(SETTLE)} className={pick(SETTLE, action)}>
                {t('uiLabel.Advance Settlement')}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <DropdownCommon
                id="advanceEmployee"
                name="advanceEmployee"
                label={t('uiLabel.Employee *')}
                data={[
                  { id: '', name: t('stockUi.purchaseAdvance.selectEmployee') },
                  ...staff.map((one) => ({
                    id: one.id,
                    name:
                      one.balance !== 0
                        ? `${one.name} — ${t(one.balance > 0 ? 'stockUi.purchaseAdvance.holdsAmount' : 'stockUi.purchaseAdvance.isOwedAmount', { amount: money(Math.abs(one.balance)) })}`
                        : one.name,
                  })),
                ]}
                value={employeeId}
                onChange={(e: any) => setEmployeeId(e.target.value)}
              />

              <p className="text-xs leading-snug text-gray-500 dark:text-gray-400">
                {action === SETTLE
                  ? settleSays
                  : chosen && held > 0
                    ? t('stockUi.purchaseAdvance.alreadyHolds', { name: chosen.name, amount: money(held) })
                    : t('stockUi.purchaseAdvance.giveHint')}
              </p>

              <InputElement
                id="advanceAmount"
                name="advanceAmount"
                type="number"
                label={action === GIVE ? t('stockUi.purchaseAdvance.amountTk') : held < 0 ? t('stockUi.purchaseAdvance.payHimTk') : t('stockUi.purchaseAdvance.receiveBackTk')}
                value={amount}
                onChange={(e: any) => setAmount(e.target.value)}
              />

              <div
                role="radiogroup"
                aria-label={t('stockUi.purchaseAdvance.cashOrBank')}
                className="grid grid-cols-2 overflow-hidden rounded border border-[rgb(var(--c-border))]"
              >
                <button type="button" role="radio" aria-checked={mode === CASH} onClick={() => setMode(CASH)} className={pick(CASH, mode)}>
                  <FiDollarSign size={16} /> {t('uiLabel.Cash')}
                </button>
                <button type="button" role="radio" aria-checked={mode === BANK} onClick={() => setMode(BANK)} className={pick(BANK, mode)}>
                  <FaUniversity size={15} /> {t('uiLabel.Bank')}
                </button>
              </div>

              {mode === BANK ? (
                <DropdownCommon
                  id="advanceBank"
                  name="advanceBank"
                  label={t('uiLabel.Bank Account *')}
                  data={[{ id: '', name: t('uiLabel.Select a bank account') }, ...banks]}
                  value={bankAccount}
                  onChange={(e: any) => setBankAccount(e.target.value)}
                />
              ) : null}

              <InputElement
                id="advanceNote"
                name="advanceNote"
                label={t('uiLabel.Note')}
                placeholder={t('uiLabel.Optional')}
                value={note}
                onChange={(e: any) => setNote(e.target.value)}
              />

              <ButtonLoading
                onClick={save}
                buttonLoading={saving}
                disabled={saving}
                label={action === GIVE ? t('uiLabel.Advance Payment') : held < 0 ? t('stockUi.purchaseAdvance.payDifference') : t('stockUi.purchaseAdvance.receiveBack')}
                className="whitespace-nowrap text-center mr-0 py-2"
                icon={<FiSave className="text-lg" />}
              />
            </div>
          </div>
        ) : null}

        <div className={canEnter ? 'xl:col-span-2' : 'xl:col-span-3'}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <ToggleSwitch
              id="showEveryEmployee"
              name="showEveryEmployee"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
              label={t('uiLabel.Show every employee')}
              labelClassName={FIELD_LABEL}
            />
            <ButtonLoading
              onClick={load}
              buttonLoading={loading}
              label={t('uiLabel.Refresh')}
              className="whitespace-nowrap text-center mr-0 py-2"
              icon={<FiRefreshCcw className="text-lg" />}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-500 dark:text-gray-400">
              <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-700 dark:text-gray-200">
                <tr>
                  <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
                  <th className="px-2 py-2">{t('uiLabel.Employee')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Balance')}</th>
                  <th className="px-2 py-2">{t('uiLabel.Last advance')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Days open')}</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {listed.map((one, index) => {
                  const open = one.balance !== 0 ? daysSince(one.last_advance || one.last_movement, summary.date) : null;

                  return (
                    <tr key={one.id} className="border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                      <td className={`w-[1%] whitespace-nowrap ${cell} text-center`}>{index + 1}</td>
                      <td className={cell}>
                        {one.name}
                        {one.designation ? <span className="ml-1 text-xs text-gray-500">({one.designation})</span> : null}
                      </td>
                      <td className={`px-2 py-2 text-right font-semibold ${one.balance < 0 ? 'text-danger' : 'text-gray-900 dark:text-[rgb(var(--c-text))]'}`}>
                        {one.balance === 0 ? '-' : money(Math.abs(one.balance))}
                        {one.balance < 0 ? <span className="ml-1 text-xs font-normal">{t('stockUi.purchaseAdvance.owedToHim')}</span> : null}
                      </td>
                      <td className={cell}>{day(one.last_advance)}</td>
                      <td className={`${cell} text-right`}>{open === null ? '-' : open}</td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setLedgerOf(one)}
                          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                        >
                          <FiFileText size={15} /> {t('uiLabel.Ledger')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!listed.length ? (
                  <tr className="border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                    <td colSpan={6} className="px-2 py-3 text-center text-gray-500 dark:text-gray-300">
                      {loading ? t('stockUi.purchaseAdvance.loading') : t('stockUi.purchaseAdvance.nobodyHolds')}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {ledgerOf ? (
            <PurchaseAdvanceLedger
              key={ledgerOf.id}
              employee={ledgerOf}
              today={summary.date}
              refreshKey={savedCount}
              onClose={() => setLedgerOf(null)}
            />
          ) : null}
        </div>
      </div>

      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        {t('stockUi.purchaseAdvance.footNote')}
      </p>
    </div>
  );
};

export default PurchaseAdvance;
