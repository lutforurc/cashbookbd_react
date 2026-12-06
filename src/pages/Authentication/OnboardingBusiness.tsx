import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiSave } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ROUTES from '../../components/services/appRoutes';
import {
  API_CSRF_COOKIES,
  API_ONBOARDING_BUSINESS_URL,
  API_REGISTER_BUSINESS_TYPES_URL,
} from '../../components/services/apiRoutes';
import httpService from '../../components/services/httpService';
import { Button, ButtonLoading } from '../UiElements/CustomButtons';
import HelmetTitle from '../../components/utils/others/HelmetTitle';
import { FIELD_BASE, FIELD_SELECT } from '../../theme/fieldStyles';
import { Input, Select } from '../../components/utils/fields/FormControls';
import { displayName } from '../../i18n/displayName';
import { getCurrentLanguage } from '../../i18n/currentLanguage';
import { getToken, logout, needsBusiness } from '../../features/authReducer';
import OnboardingMobileStep from './OnboardingMobileStep';

const LABEL = 'mb-2 block text-sm font-medium text-[rgb(var(--c-text))]';
const MUTED = 'text-sm text-[rgb(var(--c-text))]/60';

/**
 * The one form a signed-in person with no company yet fills in before the
 * software opens. Full screen: no sidebar, no header, only the form and a way
 * out.
 */
const OnboardingBusiness: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { isLoggedIn, isLoading, me } = useSelector((s: any) => s.auth);

  const [businessTypes, setBusinessTypes] = useState<{ id: number; name: string; name_local?: string | null }[]>([]);
  // null while the list is in flight. A failed fetch counts as open: the form
  // is shown anyway and the API has the last word on whether sign-up is closed.
  const [signupOpen, setSignupOpen] = useState<boolean | null>(null);
  const [form, setForm] = useState({ user_name: '', company_name: '', business_type_id: '', address: '' });
  const [submitting, setSubmitting] = useState(false);
  // Set by the mobile step; `me` in the store is not re-read for this.
  const [verifiedPhone, setVerifiedPhone] = useState('');

  React.useEffect(() => {
    let alive = true;

    httpService
      .get(API_REGISTER_BUSINESS_TYPES_URL)
      .then((response) => {
        if (!alive) return;
        const data = response?.data?.data;
        setBusinessTypes(Array.isArray(data?.business_types) ? data.business_types : []);
        setSignupOpen(data?.self_signup_enabled !== false);
      })
      .catch(() => alive && setSignupOpen(true));

    return () => {
      alive = false;
    };
  }, []);

  if (!getToken()) return <Navigate to={ROUTES.login} replace />;

  const wrapper = (children?: React.ReactNode) => (
    <div className="fixed inset-0 overflow-y-auto bg-[rgb(var(--c-surface))]">{children}</div>
  );

  // App.tsx runs the auth check on startup; until it answers there is nobody
  // to draw the form for.
  if (isLoading || !isLoggedIn) return wrapper();

  if (!needsBusiness(me)) {
    return <Navigate to={ROUTES.dashboard} replace />;
  }

  // Somebody who signed up with a mobile number has the number standing in as
  // their name, so that counts as no name at all.
  // Empty for somebody who came in through Google sign-in: the API refuses
  // the business form (10043) until a number is on the account.
  const phone = me.phone || verifiedPhone;
  const needsName = !me.name || String(me.name).trim() === '' || me.name === phone;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const company_name = form.company_name.trim();
    const address = form.address.trim();
    const user_name = form.user_name.trim();

    if (!company_name || !address || !form.business_type_id || (needsName && !user_name)) {
      toast.error(t('onboarding.required'));
      return;
    }

    const payload: Record<string, any> = {
      company_name,
      address,
      business_type_id: Number(form.business_type_id),
    };
    if (needsName) payload.user_name = user_name;

    // Left by the sign-up screen when the person came in from a pricing card.
    const planId = Number(sessionStorage.getItem('signup_plan_id'));
    if (Number.isInteger(planId) && planId > 0) payload.plan_id = planId;

    try {
      setSubmitting(true);
      await httpService.get(API_CSRF_COOKIES);
      await httpService.post(API_ONBOARDING_BUSINESS_URL, payload);

      sessionStorage.removeItem('signup_plan_id');
      // A full load on purpose: the app's startup then reads the user, branch,
      // settings and subscription itself. Submitting stays true so the button
      // cannot be pressed again while the page is leaving.
      window.location.href = ROUTES.dashboard;
    } catch (error: any) {
      setSubmitting(false);

      const data = error?.response?.data;
      // The HTTP layer has already toasted (it does for every 403).
      if (!error?.toastReported) {
        const firstValidation = Object.values(data?.errors ?? {}).flat()[0];
        toast.error(
          data?.error?.message ||
            data?.message ||
            (typeof firstValidation === 'string' ? firstValidation : '') ||
            t('onboarding.failed'),
        );
      }

      // 10044: the account already has a business -- nothing left to do here.
      if (Number(data?.error?.code) === 10044) window.location.href = ROUTES.dashboard;
    }
  };

  const logoutButton = (
    <Button
      type="button"
      variant="outline"
      onClick={() => dispatch(logout() as any)}
      className="mt-6 w-full rounded px-4 text-sm font-medium"
    >
      {t('onboarding.logout')}
    </Button>
  );

  return wrapper(
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
      <div className="w-full max-w-lg rounded-xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 shadow-sm sm:p-8">
        {signupOpen === false ? (
          <div className="text-center">
            <HelmetTitle title={t('onboarding.closedTitle')} />
            <p className={`mt-2 ${MUTED}`}>{t('onboarding.closedText')}</p>
          </div>
        ) : (
          <>
            <div className="mb-6 text-center">
              <HelmetTitle title={t(phone ? 'onboarding.title' : 'onboardingMobile.title')} />
              <p className="mt-1 text-sm text-[rgb(var(--c-text))]/70">
                {t(phone ? 'onboarding.subtitle' : 'onboardingMobile.subtitle')}
              </p>
              <p className={`mt-1 ${MUTED}`}>{t('onboarding.signedInAs', { who: phone || me.email })}</p>
            </div>

            {signupOpen && !phone && <OnboardingMobileStep onVerified={setVerifiedPhone} />}

            {signupOpen && phone && (
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-4">
                  {needsName && (
                    <div>
                      <label htmlFor="onb_user_name" className={LABEL}>
                        {t('onboarding.yourName')} *
                      </label>
                      <Input
                        id="onb_user_name"
                        type="text"
                        name="user_name"
                        value={form.user_name}
                        onChange={handleChange}
                        placeholder={t('onboarding.yourNamePlaceholder')}
                        className={`${FIELD_BASE} w-full px-4 py-2.5`}
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="onb_company_name" className={LABEL}>
                      {t('onboarding.companyName')} *
                    </label>
                    <Input
                      id="onb_company_name"
                      type="text"
                      name="company_name"
                      maxLength={100}
                      value={form.company_name}
                      onChange={handleChange}
                      placeholder={t('onboarding.companyNamePlaceholder')}
                      className={`${FIELD_BASE} w-full px-4 py-2.5`}
                    />
                  </div>

                  <div>
                    <label htmlFor="onb_business_type_id" className={LABEL}>
                      {t('onboarding.businessType')} *
                    </label>
                    {/* Horizontal padding only. FIELD_SELECT already carries the
                        one control height, and a select given vertical padding on
                        top of it pushes its own text past the bottom edge -- an
                        input centres its text inside the box, a select does not. */}
                    <Select
                      id="onb_business_type_id"
                      name="business_type_id"
                      value={form.business_type_id}
                      onChange={handleChange}
                      className={`${FIELD_SELECT} w-full px-4`}
                    >
                      <option value="">{t('onboarding.selectBusinessType')}</option>
                      {businessTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {displayName(type, 'name', getCurrentLanguage())}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label htmlFor="onb_address" className={LABEL}>
                      {t('onboarding.address')} *
                    </label>
                    <Input
                      id="onb_address"
                      type="text"
                      name="address"
                      maxLength={250}
                      value={form.address}
                      onChange={handleChange}
                      placeholder={t('onboarding.addressPlaceholder')}
                      className={`${FIELD_BASE} w-full px-4 py-2.5`}
                    />
                  </div>
                </div>

                <ButtonLoading
                  type="submit"
                  label={submitting ? t('onboarding.submitting') : t('onboarding.submit')}
                  buttonLoading={submitting}
                  disabled={submitting}
                  className="whitespace-nowrap text-center mr-0 p-2 w-full mt-6 flex items-center justify-center"
                  icon={<FiSave className="text-lg mr-2" />}
                />

                <p className={`mt-4 text-center ${MUTED}`}>{t('onboarding.staffHint')}</p>
              </form>
            )}
          </>
        )}

        {logoutButton}
      </div>
    </div>,
  );
};

export default OnboardingBusiness;
