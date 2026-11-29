import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';

import httpService from '../../../services/httpService';
import { API_HRMS_SALARY_ENGINE_URL } from '../../../services/apiRoutes';

/**
 * The branch's payroll engine: "components" pays from each employee's salary
 * revision (structures, grades, pay heads); off pays as before from the
 * employee's own Basic / allowance. An employee with no grade keeps his own
 * salary either way -- his revision was copied from those two figures.
 * Turning it on or off needs salary.engine.manage; reading it does not.
 */
const PayrollEngineSwitch = () => {
  const { t } = useTranslation();
  const me = useSelector((state: any) => state.auth?.me);
  const settings = useSelector((state: any) => state.settings);
  const branchId = me?.branch_id || settings?.data?.branch?.id;
  const [engine, setEngine] = useState<'legacy' | 'components' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!branchId) return;
    httpService
      .get(API_HRMS_SALARY_ENGINE_URL, { params: { branch_id: branchId } })
      .then((res) => {
        const data = res.data?.data?.data ?? res.data?.data;
        setEngine(data?.engine === 'components' ? 'components' : 'legacy');
      })
      .catch(() => setEngine(null));
  }, [branchId]);

  if (engine === null) return null;

  const on = engine === 'components';

  const toggle = async () => {
    setSaving(true);
    try {
      const res = await httpService.post(API_HRMS_SALARY_ENGINE_URL, { branch_id: branchId, enabled: !on });
      if (res.data?.success === false) {
        toast.error(res.data?.message || t('payrollEngine.failed'));
        return;
      }
      setEngine(on ? 'legacy' : 'components');
      toast.success(res.data?.message);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('payrollEngine.failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`mb-3 flex flex-col gap-2 border p-3 sm:flex-row sm:items-center ${
        on ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-700/60 dark:bg-emerald-900/20' : 'border-[rgb(var(--c-border))]'
      }`}
    >
      <div className="flex-1">
        <div className="text-sm font-semibold">
          {t('payrollEngine.title')}: {on ? t('payrollEngine.on') : t('payrollEngine.off')}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{t('payrollEngine.hint')}</div>
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={saving}
        role="switch"
        aria-checked={on}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-50 ${on ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}
        title={on ? t('payrollEngine.turnOff') : t('payrollEngine.turnOn')}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${on ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
};

export default PayrollEngineSwitch;
