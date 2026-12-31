import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiKey, FiSmartphone, FiSlash } from 'react-icons/fi';

import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import StatusBadge from '../../../utils/others/StatusBadge';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_EMPLOYEE_PORTAL_URL } from '../../../services/apiRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Employee Profile -> app login (owner, 30 Dec 2026): HR lets the employee into
 * the mobile app. Switching on (or resetting) gives a six-digit temporary
 * password, shown here once, to hand over; the employee changes it on first login.
 */
const PortalAccessCard = ({ employeeId }: { employeeId: number }) => {
  const { t, i18n } = useTranslation();
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const [info, setInfo] = useState<any>(null);
  const [temporary, setTemporary] = useState('');
  const [confirmOff, setConfirmOff] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () =>
    httpService
      .get(`${API_HRMS_EMPLOYEE_PORTAL_URL}/${employeeId}`)
      .then((res) => setInfo(res?.data?.data?.data ?? res?.data?.data ?? null))
      .catch(() => setInfo(null));

  useEffect(() => {
    load();
  }, [employeeId]);

  const act = async (action: 'enable' | 'reset' | 'disable') => {
    setBusy(true);
    try {
      const res = await httpService.post(`${API_HRMS_EMPLOYEE_PORTAL_URL}/${employeeId}`, { action });
      const d = res?.data?.data?.data ?? res?.data?.data;
      setTemporary(d?.temporary_password ?? '');
      setConfirmOff(false);
      // Said in the screen's own words: the server answers in English when its
      // language list lacks the screen's language (owner, 31 Dec 2026).
      toast.success(t(action === 'disable' ? 'hrmPortal.disabledOk' : 'hrmPortal.enabledOk'));
      load();
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmPortal.failed'));
    } finally {
      setBusy(false);
    }
  };

  if (!info) return null;

  return (
    <section className={CARD}>
      <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-3 py-2">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <FiSmartphone /> {t('hrmPortal.title')}
        </h3>
        <StatusBadge tone={info.enabled ? 'success' : 'neutral'}>{info.enabled ? t('hrmPortal.on') : t('hrmPortal.off')}</StatusBadge>
      </div>
      <div className="space-y-2 p-3 text-sm">
        <div className="text-xs text-slate-500">
          {t('hrmPortal.signInWith')}: <span className="font-medium text-[rgb(var(--c-text))]">{info.login_ids?.length ? n(info.login_ids.join(' / ')) : t('hrmPortal.noIds')}</span>
          {' · '}
          {t('hrmPortal.companyCode')}: <span className="font-medium text-[rgb(var(--c-text))]">{n(info.company_code)}</span>
        </div>
        {temporary && (
          <div className="rounded border border-amber-300 bg-amber-50 p-2 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200" data-no-i18n>
            <div className="text-xs">{t('hrmPortal.tempHint')}</div>
            <div className="mt-1 font-mono text-xl font-bold tracking-widest">{temporary}</div>
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {!info.enabled ? (
            <button type="button" disabled={busy || !info.login_ids?.length} onClick={() => act('enable')} className={`${buttonClass('primary', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
              <FiSmartphone /> {t('hrmPortal.enable')}
            </button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => act('reset')} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
                <FiKey /> {t('hrmPortal.reset')}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmOff(true)} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
                <FiSlash /> {t('hrmPortal.disable')}
              </button>
            </>
          )}
        </div>
        {info.last_login_at && <div className="text-xs text-slate-500">{t('hrmPortal.lastLogin', { at: n(String(info.last_login_at).slice(0, 16)) })}</div>}
      </div>
      <ConfirmModal
        show={confirmOff}
        title={t('hrmPortal.disable')}
        message={t('hrmPortal.disableMessage')}
        confirmLabel={t('hrmPortal.disable')}
        loading={busy}
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => act('disable')}
      />
    </section>
  );
};

export default PortalAccessCard;
