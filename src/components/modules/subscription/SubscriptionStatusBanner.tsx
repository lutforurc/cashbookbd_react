import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import routes from '../../services/appRoutes';
import { formatDayMonthYear } from '../../utils/utils-functions/formatDate';
import type { CurrentSubscription, SubscriptionAccessState } from './subscriptionSlice';

interface SubscriptionStatusBannerProps {
  subscription: CurrentSubscription | null;
}

/**
 * The line across the top of every screen once a subscription has lapsed.
 *
 * It says one of two things, and the difference between them is the whole
 * feature: inside the grace window it counts the days down, and after it it
 * reports that access has closed. Both come from the server's own verdict --
 * see RequireSubscription for why the browser no longer works this out from
 * the dates itself.
 *
 * ⚠️ It renders on `limited` too, which looks like a warning about nothing
 * until you remember that 'limited' IS grace in the stored column.
 */
const SubscriptionStatusBanner: React.FC<SubscriptionStatusBannerProps> = ({
  subscription,
}) => {
  const { t } = useTranslation();

  if (!subscription || !subscription.status) return null;

  // Falls back to the stored column for an API that has not been redeployed.
  const state: SubscriptionAccessState =
    subscription.access_state ??
    (subscription.access_status === 'blocked'
      ? 'blocked'
      : subscription.access_status === 'limited'
        ? 'grace'
        : 'full');

  const planName = subscription.plan_name || '';
  // One message at a time: the grace countdown once lapsed, else days to expiry.
  let badge = '';
  let detail = '';
  const blocked = state === 'blocked';

  if (state === 'grace') {
    const left = subscription.grace_days_left ?? 0;
    badge = t(left === 1 ? 'shellUi.graceDayLeft' : 'shellUi.graceDaysLeft', { n: left });
  } else if (blocked) {
    const endedOn = subscription.end_date ? formatDayMonthYear(subscription.end_date) : null;
    badge = t('shellUi.accessClosed');
    detail = `Entries and reports are closed${endedOn ? ` — the plan ended on ${endedOn}` : ''}. Renew to restore access.`;
  } else {
    // A trial counts down its whole length, a paid plan only its last week.
    const trial = subscription.status === 'trialing';
    const ends = String((trial && subscription.trial_end_at) || subscription.end_date || '').slice(0, 10);
    const [y, m, d] = ends.split('-').map(Number);
    const left = y ? Math.round((new Date(y, m - 1, d).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000) : -1;
    if (left < 0 || (!trial && left > 7)) return null;
    badge = left === 0 ? t('shellUi.expiresToday') : t(left === 1 ? 'shellUi.expiresInDay' : 'shellUi.expiresInDays', { n: left });
  }

  return (
    <div
      className={`mb-4 flex flex-col gap-3 rounded-md border border-l-4 bg-[rgb(var(--c-surface))] px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between ${
        blocked ? 'border-[rgb(var(--c-border))] border-l-red-600' : 'border-[rgb(var(--c-border))] border-l-amber-500'
      }`}
    >
      <div className="min-w-0 sm:flex sm:flex-wrap sm:items-center sm:gap-x-3">
        <p className="text-sm font-semibold text-[rgb(var(--c-text))]">
          {t('shellUi.planTitle', { plan: planName })}
        </p>
        <span
          className={`mt-1 inline-block sm:mt-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            blocked
              ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200'
              : 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
          }`}
        >
          {badge}
        </span>
        {detail ? <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))] sm:mt-0">{detail}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2 text-sm font-medium">
        <Link to={routes.my_subscription} className="rounded border border-[rgb(var(--c-border))] px-3 py-1.5 text-[rgb(var(--c-text))] hover:border-blue-500 hover:text-blue-500">
          {t('shellUi.mySubscription')}
        </Link>
        <Link to={routes.subscription_payment_submit} className="rounded bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700">
          {t('uiLabel.Submit Payment')}
        </Link>
      </div>
    </div>
  );
};

export default SubscriptionStatusBanner;
