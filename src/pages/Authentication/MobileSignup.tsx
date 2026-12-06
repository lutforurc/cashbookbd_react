import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSend } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import OtpInput from '../../components/Forms/OtpInput';
import ROUTES from '../../components/services/appRoutes';
import {
  API_AUTH_OTP_REQUEST_URL,
  API_AUTH_OTP_VERIFY_URL,
  API_CSRF_COOKIES,
} from '../../components/services/apiRoutes';
import httpService from '../../components/services/httpService';
import { storeToken } from '../../features/authReducer';
import { Button, ButtonLoading } from '../UiElements/CustomButtons';
import HelmetTitle from '../../components/utils/others/HelmetTitle';
import { FIELD_BASE } from '../../theme/fieldStyles';
import { Input } from '../../components/utils/fields/FormControls';
import GoogleSignInButton from '../../components/modules/auth/GoogleSignInButton';

// 01XXXXXXXXX, 8801XXXXXXXXX or 1XXXXXXXXX, once everything but digits is gone.
export const BD_MOBILE = /^(01\d{9}|8801\d{9}|1\d{9})$/;

/**
 * What /register shows where self sign-up is on: number + password, one code
 * to prove the number, then straight in. Signing in afterwards is by password
 * -- a code is sent here and nowhere else.
 */
// The logo's own teal and orange (the Android app's Color.kt). Fixed, not
// theme tokens: a logo keeps its colours whichever design is on.
const TEAL = '27 175 179'; // #1BAFB3
const ORANGE = '229 106 53'; // #E56A35

const MobileSignup: React.FC<{ planId?: number | null }> = ({
  planId,
}) => {
  const { t } = useTranslation();
  const [stage, setStage] = useState<'mobile' | 'code'>('mobile');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [busy, setBusy] = useState<'' | 'send' | 'verify'>('');
  const [seconds, setSeconds] = useState(0);

  // The onboarding form reads this later. A missing planId leaves an earlier
  // choice alone.
  useEffect(() => {
    if (typeof planId === 'number' && planId > 0) {
      sessionStorage.setItem('signup_plan_id', String(planId));
    }
  }, [planId]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const showError = (error: any, fallback: string) => {
    // The HTTP layer has already put up a toast of its own.
    if (error?.toastReported) return;
    const data = error?.response?.data;
    const firstValidation =
      data?.errors && typeof data.errors === 'object'
        ? Object.values(data.errors).flat().find((v) => typeof v === 'string' && v.trim())
        : '';
    toast.error(data?.error?.message || data?.message || firstValidation || fallback);
  };

  const requestCode = async () => {
    if (busy) return;
    const digits = mobile.replace(/\D/g, '');
    if (!BD_MOBILE.test(digits)) {
      toast.error(t('mobileSignup.invalidMobile'));
      return;
    }
    if (password.length < 8) {
      toast.error(t('mobileSignup.invalidPassword'));
      return;
    }

    try {
      setBusy('send');
      await httpService.get(API_CSRF_COOKIES);
      const response = await httpService.post(API_AUTH_OTP_REQUEST_URL, { mobile: digits });
      const body = response?.data;
      if (body?.success !== true || !body?.data?.otp_session_id) {
        toast.error(body?.error?.message || t('mobileSignup.sendFailed'));
        return;
      }
      setSessionId(body.data.otp_session_id);
      setSeconds(Number(body.data.resend_after_seconds) || 60);
      setOtp('');
      setStage('code');
      toast.success(t('mobileSignup.codeSent'));
    } catch (error: any) {
      showError(error, t('mobileSignup.sendFailed'));
    } finally {
      setBusy('');
    }
  };

  const verifyCode = async () => {
    if (busy) return;
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error(t('mobileSignup.invalidCode'));
      return;
    }

    try {
      setBusy('verify');
      await httpService.get(API_CSRF_COOKIES);
      const response = await httpService.post(API_AUTH_OTP_VERIFY_URL, {
        otp_session_id: sessionId,
        otp: otp.trim(),
        password,
      });
      const body = response?.data;
      // A disabled account answers 200 with success:false.
      if (body?.success !== true || !body?.data?.token) {
        toast.error(body?.error?.message || t('mobileSignup.verifyFailed'));
        setBusy('');
        return;
      }
      storeToken(body.data.token, true);
      // A full load on purpose: the app's startup then loads the user, branch
      // and settings itself. `busy` stays set so nothing is pressed meanwhile.
      window.location.href = body.data.needs_business ? ROUTES.onboarding_business : ROUTES.dashboard;
    } catch (error: any) {
      showError(error, t('mobileSignup.verifyFailed'));
      setBusy('');
    }
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (stage === 'mobile') requestCode();
    else verifyCode();
  };

  return (
    <div
      className="fixed inset-0 overflow-y-auto bg-[rgb(var(--c-page))]"
      style={{
        // The brand's three colours, washed over the page from its corners.
        backgroundImage: `radial-gradient(60rem 32rem at 0% 0%, rgb(var(--c-primary) / 0.22), transparent 60%),
          radial-gradient(48rem 30rem at 100% 100%, rgb(${TEAL} / 0.22), transparent 60%),
          radial-gradient(30rem 20rem at 100% 0%, rgb(${ORANGE} / 0.14), transparent 60%)`,
      }}
    >
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8">
        {/* The company's mark: a grid of ledger cells with one coin in it. */}
        <div className="mb-5 flex items-center gap-3">
          <svg viewBox="0 0 32 32" className="h-12 w-12" role="img" aria-label="CashbookBD">
            {[0, 1, 2].flatMap((row) =>
              [0, 1, 2].map((col) => {
                if (row === 1 && col === 1) return null;
                if (row === 1 && col === 2) return <circle key="coin" cx="24" cy="16" r="4.5" fill={`rgb(${ORANGE})`} />;
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={2 + col * 10}
                    y={2 + row * 10}
                    width="8"
                    height="8"
                    rx="2"
                    fill="rgb(var(--c-primary))"
                  />
                );
              }),
            )}
          </svg>
          <span className="text-2xl font-bold tracking-tight text-primary">CashbookBD</span>
        </div>

        <div
          className="w-full max-w-md overflow-hidden rounded-xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl"
          style={{ boxShadow: '0 24px 60px -28px rgb(var(--c-primary) / 0.5)' }}
        >
          <div
            className="h-1.5"
            style={{ background: `linear-gradient(90deg, rgb(var(--c-primary)), rgb(${TEAL}) 60%, rgb(${ORANGE}))` }}
          />
          <div className="p-6 sm:p-8">
          <HelmetTitle title={t('mobileSignup.title')} />

          {stage === 'mobile' ? (
            <form className="mt-2" onSubmit={onSubmit}>
              <p className="text-center text-sm text-[rgb(var(--c-text))]/60">
                {t('mobileSignup.subtitle')}
              </p>
              <label
                htmlFor="signup-mobile"
                className="mb-2 mt-6 block text-sm font-medium text-[rgb(var(--c-text))]"
              >
                {t('mobileSignup.mobileLabel')}
              </label>
              <Input
                id="signup-mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                autoFocus
                name="mobile"
                value={mobile}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMobile(e.target.value)}
                placeholder={t('mobileSignup.mobilePlaceholder')}
                className={`${FIELD_BASE} w-full px-4 py-2.5`}
              />
              <label
                htmlFor="signup-password"
                className="mb-2 mt-4 block text-sm font-medium text-[rgb(var(--c-text))]"
              >
                {t('mobileSignup.passwordLabel')}
              </label>
              <Input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                name="password"
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                placeholder={t('mobileSignup.passwordPlaceholder')}
                className={`${FIELD_BASE} w-full px-4 py-2.5`}
              />
              <ButtonLoading
                type="submit"
                buttonLoading={busy === 'send'}
                label={busy === 'send' ? t('mobileSignup.sending') : t('mobileSignup.sendCode')}
                disabled={!!busy}
                variant="primary"
                className="whitespace-nowrap text-center mr-0 p-2 w-full mt-5 flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60"
                icon={<FiSend className="text-lg mr-2" />}
              />
              <GoogleSignInButton />
            </form>
          ) : (
            <>
              <h2 className="mt-4 text-lg font-semibold text-[rgb(var(--c-text))]">
                {t('mobileSignup.codeTitle')}
              </h2>
              <p className="mt-2 text-sm text-[rgb(var(--c-text))]/60">
                {t('mobileSignup.codeSentTo', { mobile })}
              </p>

              <form className="mt-6" onSubmit={onSubmit}>
                <label className="mb-2 block text-sm font-medium text-[rgb(var(--c-text))]">
                  {t('mobileSignup.codeLabel')}
                </label>
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  numInputs={6}
                  renderInput={(props) => (
                    <Input
                      {...props}
 className={`${FIELD_BASE} ! w-10! text-center text-xl font-semibold transition-all duration-200 mx-0 shadow-sm sm:! sm:w-12!`}
                    />
                  )}
                />
                <ButtonLoading
                  type="submit"
                  buttonLoading={busy === 'verify'}
                  label={busy === 'verify' ? t('mobileSignup.verifying') : t('mobileSignup.verify')}
                  disabled={!!busy}
                  variant="primary"
                  className="whitespace-nowrap text-center mr-0 p-2 w-full mt-5 flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60"
                  icon={<FiSend className="text-lg mr-2" />}
                />
              </form>

              <Button
                type="button"
                onClick={requestCode}
                disabled={!!busy || seconds > 0}
                variant="outline"
                className="mt-4 w-full px-4 text-sm font-medium disabled:opacity-60"
              >
                {seconds > 0
                  ? t('mobileSignup.resendIn', { seconds })
                  : busy === 'send'
                    ? t('mobileSignup.sending')
                    : t('mobileSignup.resend')}
              </Button>

              <div className="mt-3 text-center">
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => {
                    setStage('mobile');
                    setOtp('');
                  }}
                  className="text-sm text-primary hover:underline disabled:opacity-60"
                >
                  {t('mobileSignup.changeNumber')}
                </button>
              </div>
            </>
          )}

          <p className="mt-4 text-center text-sm text-[rgb(var(--c-text))]/70">
            {t('mobileSignup.haveAccount')}{' '}
            <Link className="text-primary hover:underline" to={ROUTES.login}>
              {t('mobileSignup.signIn')}
            </Link>
          </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobileSignup;
