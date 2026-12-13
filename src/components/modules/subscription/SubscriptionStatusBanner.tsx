import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import routes from '../../services/appRoutes';
import { formatDayMonthYear } from '../../utils/utils-functions/formatDate';
import type { CurrentSubscription, SubscriptionAccessState } from './subscriptionSlice';

interface SubscriptionStatusBannerProps {
  subscription: CurrentSubscription | null;
}

const GRACE_TONE =
  'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-900/20 dark:text-amber-100';

const BLOCKED_TONE =
  'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-900/20 dark:text-red-100';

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

  // Said before it runs out: a trial for its whole length, a paid plan in its last week.
  if (state === 'full') {
    const trial = subscription.status === 'trialing';
    const ends = String((trial && subscription.trial_end_at) || subscription.end_date || '').slice(0, 10);
    const [y, m, d] = ends.split('-').map(Number);
    const left = y ? Math.round((new Date(y, m - 1, d).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000) : -1;
    if (left < 0 || (!trial && left > 7)) return null;

    return (
      <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-1.5 text-sm ${GRACE_TONE}`}>
        <span>
          {subscription.plan_name}
          {trial ? ` — ${t('uiLabel.Trial')}` : ''}
          <span className="ml-2 rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
            {t('uiLabel.Days left')}: {left}
          </span>
        </span>
        <Link to={routes.subscription_payment_submit} className="font-medium hover:underline">
          {t('uiLabel.Submit Payment')}
        </Link>
      </div>
    );
  }

  const planName = subscription.plan_name || 'Current plan';
  const daysLeft = subscription.grace_days_left;
  const isGrace = state === 'grace';

  // The API speaks ISO; every date the rest of the app puts on screen is
  // day-first, and a banner is no place to make somebody parse 2026-09-10.
  const endedOn = subscription.end_date ? formatDayMonthYear(subscription.end_date) : null;

  const headline = isGrace
    ? `${planName} - Subscription expired`
    : `${planName} - Access closed`;

  const detail = isGrace
    ? daysLeft === 0
      ? `Your subscription ended${endedOn ? ` on ${endedOn}` : ''}. Access closes at the end of today — renew now to keep working.`
      : daysLeft != null
        ? `Your subscription ended${endedOn ? ` on ${endedOn}` : ''}. Access closes in ${daysLeft} day${daysLeft === 1 ? '' : 's'} unless it is renewed.`
        : `Your subscription has expired. Renew to keep your access.`
    : `Entries and reports are closed${endedOn ? ` — the plan ended on ${endedOn}` : ''}. Renew to restore access.`;

  return (
    <div className={`mb-4 rounded border px-4 py-3 ${isGrace ? GRACE_TONE : BLOCKED_TONE}`}>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold capitalize">{headline}</p>
          <p className="text-xs opacity-90">{detail}</p>
        </div>
        <div className="flex gap-4 text-sm font-medium">
          <Link to={routes.my_subscription} className="hover:underline">
            My Subscription
          </Link>
          <Link to={routes.subscription_payment_submit} className="hover:underline">
            Submit Payment
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionStatusBanner;
