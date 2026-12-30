import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_LEAVE_MATERNITY_URL } from '../../../services/apiRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Employee Profile -> maternity benefit (Labour Act s.46-47) (owner, 30 Dec 2026):
 * whether she qualifies (six months' service) and the estimated benefit for the
 * 16 weeks -- the average daily wage of the last three months times 112.
 */
const MaternityCard = ({ employeeId }: { employeeId: number }) => {
  const { t, i18n } = useTranslation();
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const money = (v: number) => n(Math.round(Number(v || 0)).toLocaleString('en-IN'));
  const [info, setInfo] = useState<any>(null);

  useEffect(() => {
    httpService
      .get(`${API_HRMS_LEAVE_MATERNITY_URL}/${employeeId}`)
      .then((res) => setInfo(res?.data?.data?.data ?? res?.data?.data ?? null))
      .catch(() => setInfo(null));
  }, [employeeId]);

  if (!info) return null;

  return (
    <section className={CARD}>
      <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmMaternity.title')}</h3>
      <div className="space-y-1 p-3 text-sm">
        <div className={`font-medium ${info.eligible ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
          {info.eligible
            ? t('hrmMaternity.eligible', { months: n(info.service_months) })
            : t('hrmMaternity.notYet', { months: n(info.service_months), min: n(info.min_months) })}
        </div>
        <div>{t('hrmMaternity.leave', { days: n(info.days) })}</div>
        <div>
          {t('hrmMaternity.benefit', { amount: money(info.benefit), daily: money(info.daily_wage) })}
          <span className="ml-1 text-xs text-slate-500">({t(`hrmMaternity.basis_${info.basis}`)})</span>
        </div>
        {!info.has_type && <p className="text-xs text-slate-500">{t('hrmMaternity.noType')}</p>}
      </div>
    </section>
  );
};

export default MaternityCard;
