import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiPlus, FiPrinter, FiX, FiXCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import CategoryDropdown from '../../utils/utils-functions/CategoryDropdown';
import { getCoal3ByCoal4 } from '../chartofaccounts/levelthree/coal3Sliders';
import { VoucherPrintRegistry } from '../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../vouchers';
import { FX_TONE_CLASS, IMPORT_FX_PAYMENT_TYPES, IMPORT_PAYMENT_TYPES, dateFromIso, fmt, fmtDay, fxTone, isoFromDate, trxTodayIso } from './importConstants';
import { addImportPayment, cancelImportPayment, getImportPaymentPreview } from './importSlice';
import { ImportModal, LinesTable, Notice } from './ImportPostModals';
import type { ImportPayment } from './importTypes';

const th = 'px-2 py-2 font-medium whitespace-nowrap';
const td = 'px-2 py-1.5 align-top text-[rgb(var(--c-text))]';
const fail = (message: any) => {
  if (message) toast.error(String(message));
};

/** Types that may be paid in taka as well as in the file's currency. */
const BDT_ALLOWED = ['margin', 'bank_charge'];
/** A warning the server sends among the blockers; it does not stop the save. */
const SOFT_BLOCKERS = ['over_payment'];

/** Gain or loss in words, coloured: green for a gain, red for a loss. */
const FxAmount = ({ amount, paymentRate, fileRate }: { amount: unknown; paymentRate: unknown; fileRate: unknown }) => {
  const { t } = useTranslation('common');
  const tone = fxTone(paymentRate, fileRate);
  if (!tone || !Number(amount)) return <span className="text-[rgb(var(--c-text-muted))]">-</span>;
  return (
    <span className={`whitespace-nowrap font-medium ${FX_TONE_CLASS[tone]}`}>
      {t(`importFile.payments.${tone}`)} {fmt(Math.abs(Number(amount)))}
    </span>
  );
};

const TypeChip = ({ type }: { type: string }) => {
  const { t } = useTranslation('common');
  return (
    <span className="inline-block whitespace-nowrap rounded bg-[rgb(var(--c-primary)/0.12)] px-2 py-0.5 text-xs font-medium text-[rgb(var(--c-primary))] dark:bg-blue-500/25 dark:text-blue-200">
      {t(`importFile.payments.types.${type}`, type)}
    </span>
  );
};

interface Props {
  fileId: string;
  payments: ImportPayment[];
  currency: string;
  fileFxRate: string | number;
  lcBankId?: string;
  canManage: boolean;
  onChanged: () => void;
}

/**
 * Payments against the file: LC payments, TT, margin and its adjustment, bank
 * charges. The supplier is always carried at the file's rate, so a payment at
 * another rate shows its exchange gain or loss. Allowed at every status; a
 * cancel keeps the row, struck through.
 */
const ImportPaymentsTab = ({ fileId, payments, currency, fileFxRate, lcBankId = '', canManage, onChanged }: Props) => {
  const { t } = useTranslation('common');
  const registryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(registryRef);
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState<ImportPayment | null>(null);

  return (
    <div>
      {canManage && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <ButtonLoading
            onClick={() => setAdding(true)}
            buttonLoading={false}
            label={t('importFile.payments.add')}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
          <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.payments.hint')}</p>
        </div>
      )}

      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.payments.type')}</th>
              <th className={th}>{t('importFile.date')}</th>
              <th className={`${th} text-right`}>{t('importFile.amount')}</th>
              <th className={`${th} text-right`}>{t('importFile.payments.rate')}</th>
              <th className={`${th} text-right`}>{t('importFile.amountBdt')}</th>
              <th className={`${th} text-right`}>{t('importFile.payments.fx')}</th>
              <th className={th}>{t('importFile.payments.source')}</th>
              <th className={th}>{t('importFile.vouchers.vrNo')}</th>
              <th className={th}>{t('importFile.statusLabel')}</th>
              {canManage && <th className={th} />}
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => {
              const cancelled = p.status === 'cancelled';
              return (
                <tr key={p.id} className={`border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] ${cancelled ? 'opacity-60' : ''}`}>
                  <td className={td}>
                    <TypeChip type={p.payment_type} />
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDay(p.payment_date)}</td>
                  <td className={`${td} whitespace-nowrap text-right ${cancelled ? 'line-through' : ''}`}>
                    {fmt(p.amount_foreign)} <span className="text-xs text-[rgb(var(--c-text-muted))]">{p.currency}</span>
                  </td>
                  <td className={`${td} text-right`}>{fmt(p.payment_rate, 'rate')}</td>
                  <td className={`${td} text-right ${cancelled ? 'line-through' : ''}`}>{fmt(p.amount_bdt)}</td>
                  <td className={`${td} text-right`}>
                    {IMPORT_FX_PAYMENT_TYPES.includes(p.payment_type) ? (
                      <FxAmount amount={p.fx_diff_bdt} paymentRate={p.payment_rate} fileRate={p.file_rate} />
                    ) : (
                      <span className="text-[rgb(var(--c-text-muted))]">-</span>
                    )}
                  </td>
                  <td className={td}>{p.source_head_name || (p.source_coa4_id ? `#${p.source_coa4_id}` : '-')}</td>
                  <td className={td}>
                    {p.vr_no ? (
                      <button
                        type="button"
                        onClick={() => handleVoucherPrint({ vr_no: p.vr_no, mtm_id: p.main_trx_id })}
                        className="inline-flex items-center gap-1 whitespace-nowrap text-[rgb(var(--c-primary))] hover:underline"
                        title={t('importFile.vouchers.print')}
                      >
                        <FiPrinter className="shrink-0" />
                        {p.vr_no}
                      </button>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className={td}>
                    <span
                      className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${
                        cancelled
                          ? 'bg-[rgb(var(--c-danger)/0.12)] text-[rgb(var(--c-danger))]'
                          : 'bg-[rgb(var(--c-success)/0.15)] text-[rgb(var(--c-success))] dark:bg-green-500/25 dark:text-green-200'
                      }`}
                      title={cancelled && p.cancel_reason ? p.cancel_reason : undefined}
                    >
                      {t(`importFile.payments.statuses.${cancelled ? 'cancelled' : 'active'}`)}
                    </span>
                    {cancelled && p.cancel_reason ? <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{p.cancel_reason}</p> : null}
                  </td>
                  {canManage && (
                    <td className={td}>
                      {!cancelled && (
                        <button
                          type="button"
                          onClick={() => setCancelling(p)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 text-[rgb(var(--c-danger))] transition hover:bg-[rgb(var(--c-page))]"
                          title={t('importFile.payments.cancel')}
                        >
                          <FiXCircle />
                          {t('importFile.payments.cancel')}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {payments.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={10} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {t('importFile.payments.none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <VoucherPrintRegistry ref={registryRef} rowsPerPage={12} fontSize={12} />

      {adding && (
        <ImportPaymentModal
          fileId={fileId}
          currency={currency}
          fileFxRate={fileFxRate}
          lcBankId={lcBankId}
          onClose={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            onChanged();
          }}
        />
      )}
      {cancelling && (
        <ImportPaymentCancelModal
          payment={cancelling}
          onClose={() => setCancelling(null)}
          onDone={() => {
            setCancelling(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
};

/** Add a payment: the voucher it will write is previewed by the server as the form changes. */
const ImportPaymentModal = ({
  fileId,
  currency,
  fileFxRate,
  lcBankId,
  onClose,
  onDone,
}: {
  fileId: string;
  currency: string;
  fileFxRate: string | number;
  lcBankId: string;
  onClose: () => void;
  onDone: () => void;
}) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const bankList = useSelector((s: any) => s.coal3?.coal4);
  const banks = useMemo(() => (Array.isArray(bankList) ? bankList : []), [bankList]);
  const [form, setForm] = useState({
    payment_type: 'lc_payment',
    payment_date: trxTodayIso(),
    currency: currency || 'USD',
    amount_foreign: '',
    payment_rate: String(fileFxRate || ''),
    source_kind: 'bank' as 'bank' | 'other',
    source_coa4_id: '',
    source_name: '',
    note: '',
  });
  const [preview, setPreview] = useState<any>(null);
  const [previewKey, setPreviewKey] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestNo = useRef(0);
  const set = (changes: Partial<typeof form>) => setForm((f) => ({ ...f, ...changes }));

  // The same bank list the Bank Payment screen offers.
  useEffect(() => {
    dispatch(getCoal3ByCoal4(2));
  }, [dispatch]);

  // The file's LC bank is the usual source; preset it once the list holds it.
  useEffect(() => {
    if (!form.source_coa4_id && lcBankId && banks.some((b: any) => String(b.id) === String(lcBankId))) set({ source_coa4_id: String(lcBankId) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banks, lcBankId]);

  const needsSource = form.payment_type !== 'margin_adjust';
  const isBdt = form.currency === 'BDT';
  const params = {
    payment_type: form.payment_type,
    payment_date: form.payment_date || undefined,
    currency: form.currency,
    amount_foreign: form.amount_foreign,
    payment_rate: isBdt ? '1' : form.payment_rate,
    source_coa4_id: needsSource ? form.source_coa4_id : '',
    note: form.note,
  };
  const key = JSON.stringify(params);

  // Ask the server what this payment would post, once typing pauses.
  useEffect(() => {
    if (!(Number(form.amount_foreign) > 0)) {
      setPreview(null);
      setPreviewKey('');
      return undefined;
    }
    const no = ++requestNo.current;
    const timer = setTimeout(() => {
      setPreviewing(true);
      dispatch(getImportPaymentPreview({ id: fileId, ...params }))
        .unwrap()
        .then((res: any) => {
          if (no !== requestNo.current) return;
          setPreview(res ?? {});
          setPreviewKey(key);
        })
        .catch((message: any) => no === requestNo.current && fail(message))
        .finally(() => no === requestNo.current && setPreviewing(false));
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fileId]);

  const blockers: any[] = Array.isArray(preview?.blockers) ? preview.blockers : [];
  const hard = blockers.filter((b) => !SOFT_BLOCKERS.includes(b.code));
  const soft = blockers.filter((b) => SOFT_BLOCKERS.includes(b.code));
  const lines = Array.isArray(preview?.lines) ? preview.lines : [];
  const fresh = preview && previewKey === key && !previewing;
  const tone = IMPORT_FX_PAYMENT_TYPES.includes(form.payment_type) ? fxTone(params.payment_rate, fileFxRate) : '';
  const fxDiff = Math.abs(Number(preview?.fx_diff_bdt) || 0);

  const confirm = () => {
    setSaving(true);
    dispatch(addImportPayment({ id: fileId, ...params, payment_date: form.payment_date || null }))
      .unwrap()
      .then((res: any) => {
        toast.success(t('importFile.payments.saved', { vrNo: String(res?.vr_no ?? '') }));
        onDone();
      })
      .catch(fail)
      .finally(() => setSaving(false));
  };

  const say = (row: any) => t(`importFile.payments.blockers.${row.code}`, { defaultValue: row.message || row.code });
  const currencies = [currency || 'USD', ...(BDT_ALLOWED.includes(form.payment_type) ? ['BDT'] : [])];

  return (
    <ImportModal
      title={t('importFile.payments.addTitle')}
      onClose={onClose}
      footer={
        <>
          <ButtonLoading onClick={onClose} buttonLoading={false} label={t('importFile.close')} className="whitespace-nowrap text-center mr-0" icon={<FiX className="text-lg" />} />
          <ButtonLoading
            onClick={confirm}
            buttonLoading={saving}
            disabled={saving || !fresh || hard.length > 0}
            label={t('importFile.payments.confirm')}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiCheck className="text-lg" />}
          />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <DropdownCommon
          id="paymentType"
          name="payment_type"
          label={t('importFile.payments.type')}
          value={form.payment_type}
          onChange={(e) => {
            const type = e.target.value;
            // Only margin and bank charge may be in taka.
            set({ payment_type: type, ...(BDT_ALLOWED.includes(type) ? {} : { currency: currency || 'USD', payment_rate: form.currency === 'BDT' ? String(fileFxRate || '') : form.payment_rate }) });
          }}
          data={IMPORT_PAYMENT_TYPES.map((type) => ({ id: type, name: t(`importFile.payments.types.${type}`) }))}
        />
        <InputDatePicker
          id="paymentDate"
          name="payment_date"
          label={t('importFile.date')}
          selectedDate={dateFromIso(form.payment_date)}
          setSelectedDate={(d) => set({ payment_date: isoFromDate(d) })}
          setCurrentDate={() => undefined}
          className="w-full"
        />
        <DropdownCommon
          id="paymentCurrency"
          name="currency"
          label={t('importFile.currency')}
          value={form.currency}
          onChange={(e) => set({ currency: e.target.value, payment_rate: e.target.value === 'BDT' ? '1' : String(fileFxRate || '') })}
          data={currencies.map((c) => ({ id: c, name: c }))}
        />
        <InputElement
          id="paymentAmount"
          name="amount_foreign"
          label={t('importFile.amount')}
          type="number"
          step="any"
          placeholder=""
          value={form.amount_foreign}
          onChange={(e) => set({ amount_foreign: e.target.value })}
          className="w-full"
        />
        <InputElement
          id="paymentRate"
          name="payment_rate"
          label={t('importFile.payments.rate')}
          type="number"
          step="any"
          placeholder=""
          value={isBdt ? '1' : form.payment_rate}
          disabled={isBdt}
          description={isBdt ? undefined : t('importFile.payments.fileRate', { rate: String(fileFxRate || '-') })}
          onChange={(e) => set({ payment_rate: e.target.value })}
          className="w-full"
        />
        <div className="hidden md:block" />
        {needsSource && (
          <>
            <DropdownCommon
              id="paymentSourceKind"
              name="source_kind"
              label={t('importFile.payments.payFrom')}
              value={form.source_kind}
              onChange={(e) => set({ source_kind: e.target.value as 'bank' | 'other', source_coa4_id: '', source_name: '' })}
              data={[
                { id: 'bank', name: t('importFile.payments.fromBank') },
                { id: 'other', name: t('importFile.payments.fromOther') },
              ]}
            />
            <div>
              <label className="text-sm text-[rgb(var(--c-text))]">{t('importFile.payments.source')}</label>
              {form.source_kind === 'bank' ? (
                <CategoryDropdown
                  categoryDdl={[{ id: '', name: t('importFile.payments.pickBank') }, ...banks]}
                  value={form.source_coa4_id}
                  onChange={(option: any) => set({ source_coa4_id: option?.value ? String(option.value) : '', source_name: option?.label || '' })}
                  placeholder={t('importFile.payments.pickBank')}
                  ariaLabel={t('importFile.payments.source')}
                  menuPortalTarget={document.body}
                  className="w-full text-sm"
                />
              ) : (
                <DdlMultiline
                  id="paymentSource"
                  name="source_coa4_id"
                  acType={''}
                  value={form.source_coa4_id ? { value: form.source_coa4_id, label: form.source_name || `#${form.source_coa4_id}` } : null}
                  onSelect={(option: any) => set({ source_coa4_id: option?.value ? String(option.value) : '', source_name: option?.label || '' })}
                />
              )}
            </div>
          </>
        )}
        <div className="md:col-span-2">
          <InputElement id="paymentNote" name="note" label={t('importFile.note')} placeholder="" value={form.note} onChange={(e) => set({ note: e.target.value })} className="w-full" />
        </div>
      </div>
      <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t(`importFile.payments.typeHints.${form.payment_type}`)}</p>

      <section className="mt-4">
        <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.payments.preview')}</h3>
        {!(Number(form.amount_foreign) > 0) ? (
          <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.payments.previewEmpty')}</p>
        ) : !preview ? (
          <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.loading')}</p>
        ) : (
          <div className={previewing || previewKey !== key ? 'opacity-60' : ''}>
            {hard.map((b, i) => (
              <Notice key={`b${i}`} tone="danger">
                {say(b)}
              </Notice>
            ))}
            {soft.map((b, i) => (
              <Notice key={`w${i}`} tone="warning">
                {say(b)}
              </Notice>
            ))}
            {lines.length > 0 && <LinesTable lines={lines} />}
            {tone && fxDiff > 0 ? (
              <p className={`mt-2 text-sm font-semibold ${FX_TONE_CLASS[tone]}`}>{t(`importFile.payments.fxLine.${tone}`, { amount: fmt(fxDiff) })}</p>
            ) : null}
            {preview?.vr_prefix ? <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.payments.vrPrefix', { prefix: String(preview.vr_prefix) })}</p> : null}
          </div>
        )}
      </section>
    </ImportModal>
  );
};

/** Cancel a payment: a reason is required; the voucher is marked cancelled, never removed. */
const ImportPaymentCancelModal = ({ payment, onClose, onDone }: { payment: ImportPayment; onClose: () => void; onDone: () => void }) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const confirm = () => {
    setBusy(true);
    dispatch(cancelImportPayment({ id: payment.id, reason: reason.trim() }))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.payments.cancelled'));
        onDone();
      })
      .catch(fail)
      .finally(() => setBusy(false));
  };

  return (
    <ImportModal
      title={t('importFile.payments.cancelTitle', { vrNo: payment.vr_no || `#${payment.id}` })}
      onClose={onClose}
      footer={
        <>
          <ButtonLoading onClick={onClose} buttonLoading={false} label={t('importFile.close')} className="whitespace-nowrap text-center mr-0" icon={<FiX className="text-lg" />} />
          <ButtonLoading
            onClick={confirm}
            buttonLoading={busy}
            disabled={busy || !reason.trim()}
            label={t('importFile.payments.cancel')}
            variant="danger"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiCheck className="text-lg" />}
          />
        </>
      }
    >
      <p className="mb-3 text-sm text-[rgb(var(--c-text))]">{t('importFile.payments.cancelHint')}</p>
      <InputElement id="paymentCancelReason" name="reason" label={t('importFile.unpost.reason')} placeholder="" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full" />
    </ImportModal>
  );
};

export default ImportPaymentsTab;
