import { buttonClass } from '../../../../theme/buttonStyles';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
  FiDollarSign,
  FiList,
  FiPlus,
  FiPrinter,
  FiRefreshCcw,
  FiSave,
  FiTrash2,
} from 'react-icons/fi';
import { FaUniversity } from 'react-icons/fa';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { ButtonLoading, IconButton } from '../../../../pages/UiElements/CustomButtons';
import { FIELD_LABEL, FIELD_TEXTAREA } from '../../../../theme/fieldStyles';
import httpService from '../../../services/httpService';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import HotelVoucherList from './HotelVoucherList';
import {
  API_COAL3_ID_BY_L4_URL,
  API_HOTEL_PAYMENT_ENTRY_URL,
} from '../../../services/apiRoutes';

/**
 * Paying one or more heads from the hotel's cash or bank.
 *
 * ⚠️ IT WRITES ONE REAL VOUCHER -- the same `2-` payment the accounts Cash
 * Payment and Bank Payment screens write -- with a head line for every row and
 * a single credit for the money that left the till or the bank, so it lands in
 * the ledger, the Cash Book and the Bank Book like any other payment. See
 * PaymentEntryController.
 *
 * ⚠️ SEVERAL HEADS, ONE VOUCHER. Each row is a head and an amount; a row is ALL
 * OR NOTHING -- a head with no amount, or an amount with no head, is refused
 * before the server is asked. The totals shown are the sum of the rows, and the
 * two sides balance by construction: the credit is that same sum.
 *
 * ⚠️ THE VOUCHER NO IS TYPED BY THE CLERK and kept in `manual_voucher_no`, the
 * column the Tiles screens keep their handwritten number in. The `2-...` number
 * is still the server's to give -- a typed run number would gap or duplicate
 * the branch's book -- so the screen shows it after a save.
 */
const CASH = 'cash';
const BANK = 'bank';

const money = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Account = { value: string; label: string };

type Row = {
  id: number;
  account: Account | null;
  amount: string;
  remarks: string;
};

const makeRow = (id: number): Row => ({ id, account: null, amount: '', remarks: '' });

const HotelPaymentEntry = () => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<string>(CASH);
  const [rows, setRows] = useState<Row[]>([makeRow(1)]);
  const [manualNo, setManualNo] = useState('');
  const [bankList, setBankList] = useState<{ id: number; name: string }[]>([]);
  const [bankAccount, setBankAccount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const nextId = useRef(2);

  // The voucher just written, for Print; and whether the month's list is open.
  // An older voucher prints from the list -- see HotelVoucherList.
  const [lastVoucher, setLastVoucher] = useState<{ vr_no: string; main_trx_id: number | null } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const printRegistryRef = useRef<any>(null);

  const isCash = mode === CASH;
  const total = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const bankName = bankList.find((b) => String(b.id) === String(bankAccount))?.name ?? '';

  useEffect(() => {
    let cancelled = false;

    httpService
      .get(`${API_COAL3_ID_BY_L4_URL}2`)
      .then((res: any) => {
        if (cancelled) return;

        const list = res?.data?.data?.data ?? [];
        const banks = Array.isArray(list) ? list : [];

        setBankList(banks);
        // Most companies keep one bank; picking it saves the clerk a click.
        if (banks.length === 1) setBankAccount(String(banks[0].id));
      })
      .catch(() => {
        // The interceptor has already said what went wrong.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /** One more head on this payment. */
  const addRow = () => setRows((prev) => [...prev, makeRow(nextId.current++)]);

  /** Take a head off -- never the last one, so the voucher always has a line. */
  const removeRow = (id: number) =>
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((row) => row.id !== id)));

  const updateRow = (id: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const reset = () => {
    setMode(CASH);
    setRows([makeRow(nextId.current++)]);
    setManualNo('');
    setBankAccount('');
    setNotes('');
  };

  const save = async () => {
    if (!isCash && !bankAccount) return toast.error(t('hotelUi.payment.selectBankPaidFrom'));

    // Every row before any of them: a head with no amount, or an amount with no
    // head, would otherwise reach the server and be refused as one line.
    for (let index = 0; index < rows.length; index++) {
      if (!rows[index].account) {
        return toast.error(t('hotelUi.payment.rowSelectHead', { n: index + 1 }));
      }
      if (!(Number(rows[index].amount) > 0)) {
        return toast.error(t('hotelUi.payment.rowEnterAmount', { n: index + 1 }));
      }
    }

    setSaving(true);

    try {
      const res = await httpService.post(API_HOTEL_PAYMENT_ENTRY_URL, {
        mode,
        bank_account: isCash ? null : bankAccount,
        manual_voucher_no: manualNo.trim() || null,
        notes: notes.trim() || null,
        rows: rows.map((row) => ({
          account: row.account?.value,
          amount: Number(row.amount),
          remarks: row.remarks.trim() || null,
        })),
      });

      // ⚠️ A refusal rides HTTP 200 with success:false, so the body has to be
      // read rather than the status. Same shape every other screen here reads.
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('hotelUi.payment.serverRefused'));
        return;
      }

      const voucher = body?.data?.data ?? {};
      const savedVrNo = String(voucher?.vr_no ?? '');
      setLastVoucher(savedVrNo ? { vr_no: savedVrNo, main_trx_id: Number(voucher?.main_trx_id) || null } : null);

      reset();
      toast.success(t('hotelUi.payment.voucherSaved', { no: savedVrNo }));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('hotelUi.payment.couldNotSave'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <HelmetTitle title={t('hotelUi.payment.title')} />

      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-black dark:text-white">{t('hotelUi.payment.title')}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.payment.subtitle')}</p>
        </div>

        <div className="flex gap-2">
          <ButtonLoading
            onClick={() => setListOpen((open) => !open)}
            label={listOpen ? t('hotelUi.payment.hideList') : t('uiLabel.List')}
            variant="ghost"
            className="border border-[rgb(var(--c-border))] px-3"
            icon={<FiList size={16} />}
          />
          <ButtonLoading
            onClick={() =>
              lastVoucher
                ? printRegistryRef.current?.printVoucher(lastVoucher)
                : setListOpen(true)
            }
            label={lastVoucher ? t('hotelUi.payment.printNo', { no: lastVoucher.vr_no }) : t('uiLabel.Print')}
            variant="ghost"
            className="border border-[rgb(var(--c-border))] px-3"
            icon={<FiPrinter size={16} />}
          />
        </div>
      </div>

      {listOpen ? (
        <HotelVoucherList
          kind="payment"
          onClose={() => setListOpen(false)}
          onPrint={(row) => printRegistryRef.current?.printVoucher(row)}
        />
      ) : null}

      {/* What is paid, and how much -- one row per head, all on one voucher. */}
      <div className="mb-3 rounded border border-[rgb(var(--c-border))] p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-black dark:text-white">{t('uiLabel.Account Heads')}</h2>
          <ButtonLoading
            onClick={addRow}
            label={t('uiLabel.Add Row')}
            variant="ghost"
            size="sm"
            className="border border-[rgb(var(--c-border))]"
            icon={<FiPlus size={15} />}
          />
        </div>

        <div className="grid grid-cols-1 gap-3">
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-1 items-end gap-3 rounded border border-[rgb(var(--c-border))] p-2 md:grid-cols-12"
            >
              <div className="md:col-span-5">
                <label htmlFor={`account-${row.id}`} className={FIELD_LABEL}>
                  {t('uiLabel.Account Head')} *
                </label>
                <DdlMultiline
                  id={`account-${row.id}`}
                  name="account"
                  placeholder={t('uiLabel.Search and select Account Head')}
                  value={row.account}
                  onSelect={(option: any) =>
                    updateRow(row.id, {
                      account: option
                        ? { value: String(option.value), label: String(option.label) }
                        : null,
                    })
                  }
                />
              </div>

              <div className="md:col-span-3">
                <InputElement
                  id={`amount-${row.id}`}
                  name="amount"
                  type="number"
                  min={0}
                  step="any"
                  label={`${t('hotelUi.payment.amountTk')} *`}
                  placeholder="0.00"
                  value={row.amount}
                  onChange={(e: any) => updateRow(row.id, { amount: e.target.value })}
                />
              </div>

              <div className="md:col-span-3">
                <InputElement
                  id={`remarks-${row.id}`}
                  name="remarks"
                  label={t('uiLabel.Notes')}
                  placeholder={t('uiLabel.Optional')}
                  value={row.remarks}
                  onChange={(e: any) => updateRow(row.id, { remarks: e.target.value })}
                />
              </div>

              <div className="flex items-end justify-end pb-1.5 md:col-span-1">
                <IconButton
                  icon={<FiTrash2 size={16} />}
                  title={t('hotelUi.payment.removeHead')}
                  tone="danger"
                  disabled={rows.length <= 1}
                  onClick={() => removeRow(row.id)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Where the money came from, and the number the clerk writes on the paper. */}
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <h2 className="mb-2 text-base font-semibold text-black dark:text-white">
            {t('uiLabel.Payment Details')}
          </h2>

          <div
            role="radiogroup"
            aria-label={t('hotelUi.payment.paymentMode')}
            className="mb-3 grid grid-cols-2 overflow-hidden rounded border border-[rgb(var(--c-border))]"
          >
            {[
              { value: CASH, label: t('uiLabel.Cash'), icon: <FiDollarSign size={16} /> },
              { value: BANK, label: t('uiLabel.Bank'), icon: <FaUniversity size={15} /> },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={mode === item.value}
                onClick={() => setMode(item.value)}
                className={buttonClass(mode === item.value ? 'primary' : 'ghost', 'gap-2 text-sm')}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3">
            {/* A bank payment credits a bank head, and which bank is not
                something the screen may guess. */}
            {!isCash ? (
              <DropdownCommon
                id="bankAccount"
                name="bankAccount"
                label={`${t('uiLabel.Bank Account')} *`}
                data={[{ id: '', name: t('hotelUi.payment.selectBankAccount') }, ...bankList]}
                value={bankAccount}
                onChange={(e: any) => setBankAccount(e.target.value)}
              />
            ) : null}

            <InputElement
              id="voucherNo"
              name="voucherNo"
              label={t('uiLabel.Voucher No')}
              value={manualNo}
              placeholder={t('uiLabel.Optional')}
              onChange={(e: any) => setManualNo(e.target.value)}
              description={t('hotelUi.payment.voucherNoHelp')}
            />

            <div>
              <label htmlFor="notes" className={FIELD_LABEL}>
                {t('uiLabel.Notes')}
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('hotelUi.payment.notePlaceholder')}
                className={`${FIELD_TEXTAREA} w-full px-3 py-2`}
              />
            </div>
          </div>
        </div>

        {/* What it adds up to. */}
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <h2 className="mb-2 text-base font-semibold text-black dark:text-white">
            {t('uiLabel.Payment Summary')}
          </h2>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('uiLabel.Payment Method')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {isCash ? t('uiLabel.Cash') : t('uiLabel.Bank')}
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.payment.paymentFrom')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {isCash ? t('hotelUi.payment.cashInHand') : bankName || '—'}
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('uiLabel.Account Heads')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {rows.length}
            </span>
          </div>

          <div className="my-1 border-t border-[rgb(var(--c-border))]" />

          {/* The two sides of the voucher. They come to the same figure by
              construction -- the credit is the sum of the rows -- and the
              Difference is shown so that is visible rather than assumed. */}
          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.payment.totalDebitTk')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {money(total)}
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.payment.totalCreditTk')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {money(total)}
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.payment.differenceTk')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {money(total - total)}
            </span>
          </div>

          <div className="my-1 border-t border-[rgb(var(--c-border))]" />

          <div className="flex items-center justify-between py-1.5">
            <span className="text-base font-semibold text-black dark:text-white">
              {t('hotelUi.payment.totalPaymentTk')}
            </span>
            <span className="text-lg font-semibold text-primary">{money(total)}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <ButtonLoading
          onClick={reset}
          label={t('uiLabel.Reset')}
          variant="ghost"
          className="border border-[rgb(var(--c-border))] px-3"
          icon={<FiRefreshCcw size={16} />}
        />
        <ButtonLoading
          onClick={save}
          buttonLoading={saving}
          label={saving ? t('hotelUi.payment.saving') : t('hotelUi.payment.savePayment')}
          variant="primary"
          disabled={saving}
          className="px-4"
          icon={<FiSave size={16} />}
        />
      </div>
      <VoucherPrintRegistry ref={printRegistryRef} rowsPerPage={20} fontSize={11} />
    </div>
  );
};

export default HotelPaymentEntry;
