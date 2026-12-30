import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiEdit2, FiSave, FiX } from 'react-icons/fi';

import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_PAY_ACCOUNT_URL } from '../../../services/apiRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/** Employee Profile -> how pay is taken: cash, a bank account or a mobile wallet (owner, 30 Dec 2026). */

const WALLETS = ['bKash', 'Nagad', 'Rocket', 'Upay'];

const PayAccountCard = ({ employeeId }: { employeeId: number }) => {
  const { t, i18n } = useTranslation();
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const [account, setAccount] = useState<any>(null);
  const [form, setForm] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    httpService
      .get(`${API_HRMS_PAY_ACCOUNT_URL}/${employeeId}`)
      .then((res) => setAccount(res?.data?.data?.data ?? res?.data?.data ?? null))
      .catch((e) => setMessage(e?.response?.data?.message || t('hrmPayAccount.loadFailed')));
  }, [employeeId]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await httpService.post(`${API_HRMS_PAY_ACCOUNT_URL}/${employeeId}`, form);
      setAccount(res?.data?.data?.data ?? res?.data?.data ?? form);
      setForm(null);
      toast.success(res?.data?.message || t('hrmPayAccount.saved'));
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmPayAccount.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const field = 'h-9 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 text-sm';
  const input = (key: string, label: string, placeholder = '') => (
    <div key={key}>
      <label htmlFor={`pay_${key}`} className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">{label}</label>
      <input id={`pay_${key}`} value={form?.[key] ?? ''} placeholder={placeholder} onChange={(e) => setForm((f: any) => ({ ...f, [key]: e.target.value }))} className={field} />
    </div>
  );

  return (
    <section className={CARD}>
      <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-3 py-2">
        <h3 className="text-sm font-semibold">{t('hrmPayAccount.title')}</h3>
        {account && !form && (
          <button type="button" onClick={() => setForm({ ...account })} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <FiEdit2 /> {t('hrmPayAccount.change')}
          </button>
        )}
      </div>
      {message ? (
        <p className="p-3 text-sm text-danger">{message}</p>
      ) : form ? (
        <div className="space-y-2 p-3">
          <DropdownCommon
            id="pay_method"
            name="method"
            label={t('hrmPayAccount.method')}
            value={form.method}
            data={['cash', 'bank', 'mobile'].map((m) => ({ id: m, name: t(`hrmPayAccount.m_${m}`) }))}
            onChange={(e) => setForm((f: any) => ({ ...f, method: e.target.value, provider: e.target.value === 'mobile' ? 'bKash' : '' }))}
          />
          {form.method === 'mobile' && (
            <DropdownCommon
              id="pay_provider"
              name="provider"
              label={t('hrmPayAccount.wallet')}
              value={form.provider || 'bKash'}
              data={WALLETS.map((w) => ({ id: w, name: w }))}
              onChange={(e) => setForm((f: any) => ({ ...f, provider: e.target.value }))}
            />
          )}
          {form.method === 'bank' && input('provider', t('hrmPayAccount.bank'), 'Dutch-Bangla Bank')}
          {form.method !== 'cash' && input('account_no', form.method === 'mobile' ? t('hrmPayAccount.walletNo') : t('hrmPayAccount.accountNo'), form.method === 'mobile' ? '01XXXXXXXXX' : '')}
          {form.method !== 'cash' && input('account_name', t('hrmPayAccount.accountName'))}
          {form.method === 'bank' && input('bank_branch', t('hrmPayAccount.branch'))}
          {form.method === 'bank' && input('routing_no', t('hrmPayAccount.routing'))}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setForm(null)} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
              <FiX /> {t('hrmPayAccount.cancel')}
            </button>
            <button type="button" onClick={save} disabled={saving} className={`${buttonClass('primary', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
              <FiSave /> {t('hrmPayAccount.save')}
            </button>
          </div>
        </div>
      ) : account ? (
        <div className="p-3 text-sm">
          <div className="font-medium">{t(`hrmPayAccount.m_${account.method || 'cash'}`)}</div>
          {account.method !== 'cash' && (
            <div className="text-xs text-slate-500">
              {account.provider} · {n(account.account_no)}
              {account.bank_branch ? ` · ${account.bank_branch}` : ''}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
};

export default PayAccountCard;
