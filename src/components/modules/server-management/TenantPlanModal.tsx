import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiSave, FiX } from 'react-icons/fi';

import { buttonClass, ICON_BUTTON_QUIET, rowActionClass } from '../../../theme/buttonStyles';
import { fieldClass } from '../../../theme/fieldStyles';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { Input, Select } from '../../utils/fields/FormControls';
import InputElement from '../../utils/fields/InputElement';
import { confirmDialog } from '../../utils/components/confirmDialog';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANTS_URL } from '../../services/apiRoutes';

type Props = { tenant: { id: number; domain: string }; companyId?: number; onClose: () => void };

const ACCESS: Record<string, string> = {
  active: 'full',
  trialing: 'full',
  pending_payment: 'billing_only',
  expired: 'blocked',
  suspended: 'blocked',
  cancelled: 'blocked',
};

const day = (value?: string | null) => (value ? String(value).slice(0, 10) : '');
const errorText = (error: any, fallback: string) => error?.response?.data?.message || fallback;

/** One client's plans and waiting payments, changed from the admin host. */
const TenantPlanModal = ({ tenant, companyId: initial, onClose }: Props) => {
  const url = `${API_ADMIN_TENANTS_URL}/${tenant.id}`;
  const [data, setData] = useState<any>(null);
  const [companyId, setCompanyId] = useState('');
  const [form, setForm] = useState({ plan_id: '', status: 'active', start_date: '', end_date: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const noMoney = { paid_amount: '', paid_method: 'cash', paid_reference: '' };
  const [money, setMoney] = useState(noMoney);

  const currentOf = (source: any, id: string) =>
    source?.subscriptions?.find((one: any) => String(one.company_id) === id);

  /** The form starts from what the company has now. */
  const pick = (source: any, id: string) => {
    const now = currentOf(source, id);
    setCompanyId(id);
    setForm({
      plan_id: now?.plan_id ? String(now.plan_id) : '',
      status: now?.status ?? 'active',
      start_date: day(now?.start_date),
      end_date: day(now?.end_date),
      notes: now?.notes ?? '',
    });
  };

  const load = async (keep = '') => {
    try {
      const response = await httpService.get(`${url}/plans`);
      const next = response?.data?.data?.data;
      setData(next);
      pick(next, keep || String(next?.companies?.[0]?.id ?? ''));
    } catch (error: any) {
      toast.error(errorText(error, 'Could not load plans.'));
      onClose();
    }
  };

  useEffect(() => {
    load(initial ? String(initial) : '');
  }, []);

  const save = async () => {
    if (!form.plan_id || !form.end_date) {
      toast.info('Please choose the plan and the end date.');
      return;
    }
    setSaving(true);
    try {
      const response = await httpService.post(`${url}/plans`, {
        company_id: Number(companyId),
        plan_id: Number(form.plan_id),
        status: form.status,
        access_status: ACCESS[form.status] ?? 'blocked',
        start_date: form.start_date || null,
        end_date: form.end_date,
        trial_end_at: form.status === 'trialing' ? form.end_date : null,
        notes: form.notes || null,
        ...(Number(money.paid_amount) > 0 ? { ...money, paid_amount: Number(money.paid_amount) } : {}),
      });
      setMoney(noMoney);
      toast.success(response?.data?.message || 'Saved.');
      await load(companyId);
    } catch (error: any) {
      toast.error(errorText(error, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  const decide = async (payment: any, decision: 'approve' | 'reject') => {
    const word = decision === 'approve' ? 'Approve' : 'Reject';
    const look = { confirmLabel: word, className: decision === 'approve' ? 'bg-success hover:opacity-90' : '' };
    if (!(await confirmDialog(`${word} ${payment.amount} ${payment.currency ?? ''} from ${payment.company_name}?`, look))) return;
    setSaving(true);
    try {
      const response = await httpService.post(`${url}/payments/${payment.id}/${decision}`, {});
      toast.success(response?.data?.message || 'Done.');
      if (decision === 'approve') onClose();
      else await load(companyId);
    } catch (error: any) {
      toast.error(errorText(error, 'Could not do it.'));
    } finally {
      setSaving(false);
    }
  };

  const change = (name: keyof typeof form) => (e: any) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const label = 'mb-1 block text-sm font-medium';
  const box = fieldClass(undefined, 'w-full text-sm');
  const current = currentOf(data, companyId);

  return (
    // z-10000: above the sidebar, below ConfirmModal.
    <div className="fixed inset-0 z-10000 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-full w-full max-w-lg flex-col rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-3">
          <h2 className="text-lg font-bold">Plan — {tenant.domain}</h2>
          <button type="button" onClick={onClose} className={ICON_BUTTON_QUIET} aria-label="Close">
            <FiX size={20} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {!data ? (
            <p>Loading...</p>
          ) : (
            <>
              <div>
                <label className={label}>Company</label>
                <Select value={companyId} onChange={(e) => pick(data, e.target.value)} className={box}>
                  {data.companies.map((one: any) => (
                    <option key={one.id} value={one.id}>{one.name}</option>
                  ))}
                </Select>
              </div>
              <p className="text-slate-500">
                Now:{' '}
                {current
                  ? `${current.plan_name ?? 'no plan'}, ${current.status}, until ${day(current.end_date) || '-'}`
                  : 'no subscription'}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={label}>Plan</label>
                  <Select value={form.plan_id} onChange={change('plan_id')} className={box}>
                    <option value="">Choose</option>
                    {data.plans.map((one: any) => (
                      <option key={one.id} value={one.id}>{one.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className={label}>Status</label>
                  <Select value={form.status} onChange={change('status')} className={box}>
                    {Object.keys(ACCESS).map((status) => (
                      <option key={status} value={status}>{status.replace('_', ' ')}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className={label}>Start date</label>
                  <InputElement type="date" value={form.start_date} onChange={change('start_date')} className={box} />
                </div>
                <div>
                  <label className={label}>End date</label>
                  <InputElement type="date" value={form.end_date} onChange={change('end_date')} className={box} />
                </div>
              </div>
              <div>
                <label className={label}>Note</label>
                <Input value={form.notes} onChange={change('notes')} className={box} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className={label}>Money received</label>
                  <Input type="number" min="0" value={money.paid_amount} onChange={(e) => setMoney((x) => ({ ...x, paid_amount: e.target.value }))} placeholder="Optional" className={box} />
                </div>
                <div>
                  <label className={label}>Method</label>
                  <Select value={money.paid_method} onChange={(e) => setMoney((x) => ({ ...x, paid_method: e.target.value }))} className={box}>
                    {['cash', 'bkash', 'nagad', 'bank'].map((way) => (
                      <option key={way} value={way}>{way}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className={label}>Reference</label>
                  <Input value={money.paid_reference} onChange={(e) => setMoney((x) => ({ ...x, paid_reference: e.target.value }))} placeholder="Trx ID" className={box} />
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-bold">Waiting payments</h3>
                {data.payments.length === 0 ? (
                  <p className="text-slate-500">None.</p>
                ) : (
                  data.payments.map((payment: any) => (
                    <div
                      key={payment.id}
                      className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded border border-[rgb(var(--c-border))] p-2"
                    >
                      <div>
                        <div className="font-medium">
                          {payment.company_name}: {payment.amount} {payment.currency}
                        </div>
                        <div className="text-xs text-slate-500">
                          {[payment.plan_name, `${payment.billing_months} month(s)`, payment.payment_method, payment.transaction_id, payment.sender_number]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button type="button" disabled={saving} onClick={() => decide(payment, 'approve')} className={rowActionClass('success')}>
                          Approve
                        </Button>
                        <Button type="button" disabled={saving} onClick={() => decide(payment, 'reject')} className={rowActionClass('danger')}>
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
          <Button type="button" onClick={onClose} className={buttonClass('outline', 'px-4 text-sm')}>
            Close
          </Button>
          <ButtonLoading onClick={save} buttonLoading={saving} label="Save plan" icon={<FiSave />} className="px-6" />
        </div>
      </div>
    </div>
  );
};

export default TenantPlanModal;
