import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle } from 'react-icons/fi';
import type { LandedResult } from './landedCost';
import { IMPORT_LOCKED_STATUSES, dateFromIso, fmt, fmtDay, importAlertText, trxTodayIso } from './importConstants';
import type { ImportAlert, ImportDue } from './importTypes';

interface Props {
  totals: LandedResult['totals'];
  currency: string;
  status: string;
  lcExpiryDate: string;
  itemCount: number;
  /** Phase 2: the server's alerts for this file. */
  alerts?: ImportAlert[];
  /** Phase 3: once posted, when, and the landed total the server posted. */
  postedAt?: string;
  finalLanded?: number | null;
  /** Phase 4: what is still owed to the supplier, and the margin the bank holds. */
  due?: ImportDue | null;
}

/** Always on screen beside the tabs: the file's figures and its warnings. */
const ImportSummaryPanel = ({ totals, currency, status, lcExpiryDate, itemCount, alerts = [], postedAt = '', finalLanded = null, due = null }: Props) => {
  const { t } = useTranslation('common');

  const expiry = dateFromIso(lcExpiryDate);
  const today = dateFromIso(trxTodayIso());
  const daysLeft = expiry && today ? Math.round((expiry.getTime() - today.getTime()) / 86400000) : null;
  // The server's own LC alert, once it sends one, says the same; one line, not two.
  const warnExpiry = daysLeft !== null && daysLeft <= 15 && !IMPORT_LOCKED_STATUSES.includes(status) && !alerts.some((a) => a.type === 'lc_expiry');

  const line = (label: string, value: React.ReactNode, strong = false) => (
    <div className={`flex items-baseline justify-between gap-3 py-1 ${strong ? 'border-t border-[rgb(var(--c-border))] pt-2 font-semibold' : ''}`}>
      <span className="text-sm text-[rgb(var(--c-text-muted))]">{label}</span>
      <span className="text-right text-sm text-[rgb(var(--c-text))]">{value}</span>
    </div>
  );

  return (
    <aside className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
      <h2 className="mb-2 text-base font-semibold text-[rgb(var(--c-text))]">{t('importFile.summary')}</h2>
      {line(t('importFile.items'), fmt(itemCount, 0))}
      {line(t('importFile.goodsForeign'), `${fmt(totals.total_foreign)} ${currency || ''}`)}
      {line(t('importFile.goodsBdt'), fmt(totals.total_bdt))}
      {line(t('importFile.costEstimate'), fmt(totals.cost_estimate_bdt))}
      {line(t('importFile.costActual'), fmt(totals.cost_actual_bdt))}
      {line(t('importFile.costLanded'), fmt(totals.cost_effective_landed_bdt))}
      {line(t('importFile.costNonLanded'), fmt(totals.cost_non_landed_bdt))}
      {line(t('importFile.landedTotal'), fmt(totals.landed_bdt), true)}
      {postedAt ? (
        <div className="mt-2 rounded bg-[rgb(var(--c-success)/0.12)] px-2 py-1.5">
          {line(t('importFile.postedOn'), fmtDay(postedAt))}
          {finalLanded !== null && line(t('importFile.finalLanded'), fmt(finalLanded), true)}
        </div>
      ) : null}
      {due ? (
        <div className="mt-2 border-t border-[rgb(var(--c-border))] pt-2">
          {line(t('importFile.payments.paidForeign'), `${fmt(due.paid_foreign)} ${currency || ''}`)}
          {line(t('importFile.payments.dueForeign'), `${fmt(due.due_foreign)} ${currency || ''}`, true)}
          {line(t('importFile.payments.dueBdt'), fmt(due.due_bdt_at_file_rate))}
          {line(t('importFile.payments.marginHeld'), fmt(due.margin_held_bdt))}
          {Number(due.fx_gain_loss_total)
            ? line(
                t(Number(due.fx_gain_loss_total) > 0 ? 'importFile.payments.fxLossTotal' : 'importFile.payments.fxGainTotal'),
                <span className={Number(due.fx_gain_loss_total) > 0 ? 'text-[rgb(var(--c-danger))]' : 'text-[rgb(var(--c-success))]'}>
                  {fmt(Math.abs(Number(due.fx_gain_loss_total)))}
                </span>,
              )
            : null}
        </div>
      ) : null}
      <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.summaryHint')}</p>

      {warnExpiry ? (
        <p role="alert" className="mt-3 flex items-center gap-2 rounded bg-[rgb(var(--c-warning)/0.15)] px-2 py-1.5 text-sm text-[rgb(var(--c-text))]">
          <FiAlertTriangle className="shrink-0 text-[rgb(var(--c-warning))]" />
          {daysLeft! < 0 ? t('importFile.lcExpired') : t('importFile.lcExpiresIn', { days: daysLeft, count: daysLeft! })}
        </p>
      ) : null}

      {alerts.map((alert, index) => (
        <p
          key={`${alert.type}-${index}`}
          role="alert"
          className={`mt-2 flex items-center gap-2 rounded px-2 py-1.5 text-sm text-[rgb(var(--c-text))] ${
            Number(alert.days_left) < 0 ? 'bg-[rgb(var(--c-danger)/0.12)]' : 'bg-[rgb(var(--c-warning)/0.15)]'
          }`}
        >
          <FiAlertTriangle className={`shrink-0 ${Number(alert.days_left) < 0 ? 'text-[rgb(var(--c-danger))]' : 'text-[rgb(var(--c-warning))]'}`} />
          {importAlertText(t, alert)}
        </p>
      ))}
    </aside>
  );
};

export default ImportSummaryPanel;
