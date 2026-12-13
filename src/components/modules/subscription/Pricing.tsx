import { CARD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import HelmetTitle from '../../utils/others/HelmetTitle';
import routes from '../../services/appRoutes';
import { fetchSubscriptionPlans } from './subscriptionSlice';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { FiCheckSquare, FiPlusSquare, FiSquare } from 'react-icons/fi';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';

const Pricing: React.FC = () => {
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();
  const { plans, loadingPlans, current } = useSelector((state: any) => state.subscription);
  // Every feature any plan has, so a card also says what it lacks.
  const allFeatures: any[] = Array.from(
    new Map(plans.flatMap((plan: any) => plan?.features || []).map((f: any) => [f.feature_key, f])).values(),
  );
  const has = (plan: any, key: string) =>
    (plan?.features || []).some((f: any) => f.feature_key === key && String(f.feature_value) === '1');

  useEffect(() => {
    dispatch(fetchSubscriptionPlans());
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <HelmetTitle title="Subscription Pricing" />

      <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
          Subscription Plans
        </h1>
        <p className="mt-2 text-sm text-bodydark2">
          Manual billing mode is active. Choose a plan, send payment, and your
          subscription will be approved by admin.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {plans.map((plan: any) => (
          <div
            key={plan.id}
            className={`flex h-full flex-col rounded-sm border bg-[rgb(var(--c-surface))] p-6 shadow-lg shadow-slate-200/60 dark:shadow-none ${
              current?.plan_id === plan.id ? 'border-blue-500 ring-2 ring-blue-500/50' : 'border-[rgb(var(--c-border))]'
            }`}
          >
            {current?.plan_id === plan.id ? (
              <span className="mb-2 self-start rounded-full bg-blue-600 px-3 py-0.5 text-xs font-semibold text-white">
                {t('uiLabel.Current Plan')}
              </span>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {plan.name}
              </h2>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold capitalize tracking-wide text-slate-700">
                {plan.billing_interval}
              </span>
            </div>

            <div className="mt-5">
              <p className="text-4xl font-bold tracking-tight text-slate-950 dark:text-[rgb(var(--c-text))]">
                {plan.currency || 'BDT'} { thousandSeparator(Number(plan.price || 0)) }
              </p>
              <p className="mt-2 text-sm font-medium text-slate-500 dark:text-bodydark2">
                Trial: {plan.trial_days || 0} days
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-[rgb(var(--c-border))] bg-slate-50/80 p-4 dark:bg-slate-900/20">
              <ul className="space-y-3 text-sm text-slate-700 dark:text-bodydark2">
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Employees</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.max_employees ?? 'Unlimited'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Customers</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.max_customers ?? 'Unlimited'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Products</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.max_products ?? 'Unlimited'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Users</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.max_users ?? 'Unlimited'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Branches</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.max_branches ?? 'Unlimited'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Transactions/month</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.max_transactions_per_month ?? 'Unlimited'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-500 dark:text-slate-300">Support Time</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {plan.support_time || '-'}
                  </span>
                </li>
              </ul>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-bodydark2">
              {plan.description || 'Manual approval based subscription plan'}
            </p>

            {allFeatures.length > 0 && (
              <div className={`mt-5 rounded-2xl ${CARD} p-4`}>
                <ul className="space-y-2 text-sm">
                  {allFeatures.map((feature: any) => {
                    const included = has(plan, feature.feature_key);
                    return (
                      <li key={feature.feature_key} className="flex items-center gap-2">
                        <span className={`font-bold ${included ? 'text-success' : 'text-danger'}`} aria-label={included ? 'yes' : 'no'}>
                          {included ? '✓' : '✗'}
                        </span>
                        <span className={included ? 'font-medium text-[rgb(var(--c-text))]' : 'text-[rgb(var(--c-text-muted))]'}>
                          {feature.feature_name}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-auto flex gap-2 pt-6 [&>*]:min-w-0 [&>*]:flex-1">
              <Link
                to={`${routes.subscription_payment_submit}?plan_id=${plan.id}`}
                className="flex"
              >
                <ButtonLoading
                  label="Pay Manually"
                  className="mr-0 w-full whitespace-nowrap rounded-sm px-2 py-2.5 text-center"
                  icon={ <FiCheckSquare /> }
                />
              </Link>
              <Link
                to={routes.my_subscription}
                className={buttonClass('default', 'whitespace-nowrap px-2 text-sm')}
              >
                Current Status
              </Link>
            </div>
          </div>
        ))}
      </div>

      {!loadingPlans && plans.length === 0 && (
        <div className="rounded-xl border border-dashed border-[rgb(var(--c-border))] p-8 text-center text-sm text-bodydark2">
          No plans found yet. Connect the subscription API to show live pricing.
        </div>
      )}
    </div>
  );
};

export default Pricing;
