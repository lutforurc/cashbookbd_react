import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiCheckCircle, FiPlus, FiRefreshCcw } from 'react-icons/fi';

import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_LEAVE_EARNED_URL, API_HRMS_LEAVE_LABOUR_TYPES_URL } from '../../../services/apiRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Leave Balance -> earned leave under the Labour Act (s.117) (owner, 30 Dec 2026):
 * one day per 18 worked last year, unused carried forward, capped at 40.
 * "Work it out" shows the figures; "Apply" writes them to the year's balances.
 */
const EarnedLeavePanel = ({ year, branchId, onApplied }: { year: string; branchId: string; onApplied: () => void }) => {
  const { t, i18n } = useTranslation();
  const local = i18n.language !== 'en';
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const [rows, setRows] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);

  const addTypes = async () => {
    try {
      const res = await httpService.post(API_HRMS_LEAVE_LABOUR_TYPES_URL);
      toast.success(res?.data?.message || t('hrmEarnedLeave.typesAdded'));
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmEarnedLeave.failed'));
    }
  };

  const workOut = async () => {
    if (!branchId) return toast.warn(t('hrmEarnedLeave.pickBranch'));
    setBusy(true);
    try {
      const res = await httpService.get(API_HRMS_LEAVE_EARNED_URL, { params: { year, branch_id: branchId } });
      setRows((res?.data?.data?.data ?? res?.data?.data)?.rows ?? []);
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmEarnedLeave.failed'));
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    setBusy(true);
    try {
      const res = await httpService.post(API_HRMS_LEAVE_EARNED_URL, { year, branch_id: branchId });
      toast.success(res?.data?.message || t('hrmEarnedLeave.applied'));
      setRows(null);
      onApplied();
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmEarnedLeave.failed'));
    } finally {
      setBusy(false);
    }
  };

  const eligible = (rows ?? []).filter((r) => r.eligible);

  return (
    <section className={`${CARD} mb-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-2">
        <div>
          <h3 className="text-sm font-semibold">{t('hrmEarnedLeave.title', { year: n(year) })}</h3>
          <p className="text-xs text-slate-500">{t('hrmEarnedLeave.rule')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={addTypes} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
            <FiPlus /> {t('hrmEarnedLeave.addTypes')}
          </button>
          <button type="button" onClick={workOut} disabled={busy} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
            <FiRefreshCcw /> {t('hrmEarnedLeave.workOut')}
          </button>
          {rows && eligible.length > 0 && (
            <button type="button" onClick={apply} disabled={busy} className={`${buttonClass('primary', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
              <FiCheckCircle /> {t('hrmEarnedLeave.apply', { n: n(eligible.length) })}
            </button>
          )}
        </div>
      </div>
      {rows && (
        <div className="max-h-[22rem] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-700/40 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 text-left">{t('hrmEarnedLeave.employee')}</th>
                <th className="px-3 py-2 text-right">{t('hrmEarnedLeave.worked', { year: n(Number(year) - 1) })}</th>
                <th className="px-3 py-2 text-right">{t('hrmEarnedLeave.carried')}</th>
                <th className="px-3 py-2 text-right">{t('hrmEarnedLeave.earned')}</th>
                <th className="px-3 py-2 text-right">{t('hrmEarnedLeave.total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))]">
              {rows.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-4 text-center text-slate-500">{t('hrmEarnedLeave.noEmployees')}</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.employee_id} className={r.eligible ? '' : 'text-slate-400'}>
                  <td className="px-3 py-1.5">
                    {(local && r.name_local) || r.name}
                    {!r.eligible && <span className="ml-2 text-xs">({t('hrmEarnedLeave.underOneYear')})</span>}
                  </td>
                  <td className="px-3 py-1.5 text-right">{n(r.worked_days)}</td>
                  <td className="px-3 py-1.5 text-right">{n(r.carried)}</td>
                  <td className="px-3 py-1.5 text-right font-semibold">{n(r.earned)}</td>
                  <td className="px-3 py-1.5 text-right">{n(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default EarnedLeavePanel;
