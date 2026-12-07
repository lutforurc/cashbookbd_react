import { formatAppDate } from '../../utils/utils-functions/appDate';
import React from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FaArrowDown, FaArrowUp, FaRegCalendarAlt, FaRegClock, FaWallet } from 'react-icons/fa';

import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import Sparkline from './Sparkline';
import { token } from '../../../theme/themeColors';
import { CARD_FOOT, CardTitle } from './dashboardKit';
import { branchDisplayName } from './dashboardRange';

/**
 * The cash-book card: trx date, today's received and payment, and the running
 * book balance, each with its fortnight's trend beside it.
 *
 * Reads getDashboard()'s payload (figures, branch name, last update) and
 * getDashboardSummary()'s sparklines straight from the store, so a page that
 * shows it only has to dispatch both — the shop and the trade both do.
 */
const BalanceSummaryCard = ({
  rowClass = 'px-4 py-2.5',
  href,
}: {
  rowClass?: string;
  /** The Cash Book report for this day, where these three figures come from. */
  href?: string;
}) => {
  const { t } = useTranslation();
  const dashboard = useSelector((state: any) => state.dashboard);
  const settings = useSelector((s: any) => s.settings);
  const summaryData = useSelector((s: any) => s.dashboard?.summary?.data);

  return (
    <div className="group relative flex flex-col overflow-hidden bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-sm ring-1 ring-[rgb(var(--c-border))] transition hover:shadow-md hover:ring-slate-300 dark:text-[rgb(var(--c-text))]">
      <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3">
        <span className="min-w-0 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100">
          <CardTitle href={href}>{branchDisplayName(dashboard?.data?.branch)}</CardTitle>
        </span>
        <FaWallet className="shrink-0 text-indigo-500" />
      </div>

      <div className="divide-y divide-slate-100 dark:divide-gray-700">
        <div className={`flex items-center gap-3 ${rowClass}`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[rgb(var(--c-page))] text-slate-500 dark:text-slate-300">
            <FaRegCalendarAlt className="text-sm" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {t('stockUi.dash.trxDate')}
            </p>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-100">
              {formatAppDate(settings?.data?.trx_dt) || settings?.data?.trx_dt}
            </p>
          </div>
        </div>

        <div className={`flex items-center gap-3 ${rowClass}`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
            <FaArrowDown className="text-sm" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {t('stockUi.dash.w.todayReceived')}
            </p>
            <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {dashboard?.data?.todayReceived?.debit > 0
                ? thousandSeparator(dashboard?.data?.todayReceived?.debit)
                : 0}
            </p>
          </div>
          {/* Trend sits beside the figure rather than in its own tile,
              so the card answers "how much" and "which way" together. */}
          <Sparkline
            values={summaryData?.kpis?.received?.spark ?? []}
            stroke={token('emerald-500')}
            className="h-16 min-w-0 flex-1"
            ariaLabel={t('stockUi.dash.receivedOverLast14')}
          />
        </div>

        <div className={`flex items-center gap-3 ${rowClass}`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
            <FaArrowUp className="text-sm" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {t('stockUi.dash.w.todayPayment')}
            </p>
            <p className="text-base font-bold text-rose-600 dark:text-rose-400">
              {dashboard?.data?.todayReceived?.credit > 0
                ? thousandSeparator(dashboard?.data?.todayReceived?.credit)
                : 0}
            </p>
          </div>
          <Sparkline
            values={summaryData?.kpis?.payment?.spark ?? []}
            stroke={token('rose-500')}
            className="h-16 min-w-0 flex-1"
            ariaLabel={t('stockUi.dash.paymentOverLast14')}
          />
        </div>

        <div className={`flex items-center gap-3 ${rowClass}`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
            <FaWallet className="text-sm" />
          </span>
          <div className="min-w-0 flex-1">
            {/* ⚠️ "BOOK BALANCE", NOT "BALANCE". This is every taka
                through the cash head since the branch opened, not the
                drawer at the start of the day -- and "Balance" on a
                cash-book card beside a received/payment pair reads as
                today's, which is a different figure entirely. */}
            <p
              className="text-[11px] font-medium uppercase tracking-wide text-slate-400"
              title={t('stockUi.dash.bookBalanceHint')}
            >
              {t('stockUi.dash.bookBalance')}
            </p>
            <p className="text-base font-bold text-indigo-600 dark:text-indigo-300">
              {thousandSeparator(
                (Number(dashboard?.data?.totalTransaction?.debit) || 0) -
                  (Number(dashboard?.data?.totalTransaction?.credit) || 0),
              )}
            </p>
          </div>
          <Sparkline
            values={summaryData?.kpis?.balance?.spark ?? []}
            stroke={token('indigo-500')}
            className="h-16 min-w-0 flex-1"
            ariaLabel={t('stockUi.dash.balanceOverLast14')}
          />
        </div>
      </div>

      {/* ⚠️ THE CARD'S OWN NAME IS THE BRANCH'S, so this is the foot the owner
          compares the other cards' feet against — it is the shared CARD_FOOT
          height like every other card on the page. */}
      <div className={`${CARD_FOOT} gap-1.5 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] text-slate-400 dark:text-slate-400`}>
        <FaRegClock className="shrink-0 text-[11px]" />
        <span className="min-w-0 truncate">{t('stockUi.dash.lastUpdated', { time: dashboard?.data?.last_update })}</span>
      </div>
    </div>
  );
};

export default BalanceSummaryCard;
