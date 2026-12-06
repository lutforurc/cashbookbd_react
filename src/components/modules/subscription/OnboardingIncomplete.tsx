import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import httpService from '../../services/httpService';
import { API_SUBSCRIPTION_ADMIN_ONBOARDING_INCOMPLETE_URL } from '../../services/apiRoutes';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { chartDateTime } from '../../utils/utils-functions/formatDate';

/*
 * Platform operator only: accounts opened with a mobile code that never set up
 * a business. Read-only. The API (platform.admin) is what protects the data;
 * the route's permission gate only keeps the screen out of sight.
 */
const OnboardingIncomplete: React.FC = () => {
  const { t } = useTranslation('common');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    httpService
      .get(API_SUBSCRIPTION_ADMIN_ONBOARDING_INCOMPLETE_URL)
      .then((res) => {
        if (cancelled) return;
        const rows = res.data?.data;
        setItems(Array.isArray(rows) ? rows : []);
      })
      .catch((error) => {
        // httpService already toasts a 403 (and marks it) — do not say it twice.
        if (!cancelled && !error?.toastReported) {
          toast.error(t('onboardingIncomplete.loadFailed'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <HelmetTitle title={t('onboardingIncomplete.title')} />
      {loading ? <Loader /> : null}

      <div className="rounded-2xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-[rgb(var(--c-text))]">
          {t('onboardingIncomplete.title')}
        </h1>
        <p className="mt-2 text-sm text-bodydark2">{t('onboardingIncomplete.subtitle')}</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className={TABLE_HEAD}>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">{t('onboardingIncomplete.name')}</th>
                <th className="px-4 py-3">{t('onboardingIncomplete.mobile')}</th>
                <th className="px-4 py-3">{t('onboardingIncomplete.email')}</th>
                <th className="px-4 py-3">{t('onboardingIncomplete.openedOn')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => (
                <tr
                  key={row.id}
                  className="border-t border-[rgb(var(--c-border))] text-sm text-gray-800 dark:text-[rgb(var(--c-text))]"
                >
                  <td className="px-4 py-3">{index + 1}</td>
                  {/* A mobile sign-up has no real name yet: the API stores the phone as the name. */}
                  <td className="px-4 py-3">{row.name && row.name !== row.phone ? row.name : '—'}</td>
                  <td className="px-4 py-3">{row.phone || '—'}</td>
                  <td className="px-4 py-3">{row.email || '—'}</td>
                  <td className="px-4 py-3">{chartDateTime(row.created_at) || '—'}</td>
                </tr>
              ))}

              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-500">
                    {t('onboardingIncomplete.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OnboardingIncomplete;
