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

// 01XXXXXXXXX, 8801XXXXXXXXX or 1XXXXXXXXX, once everything but digits is gone.
const BD_MOBILE = /^(01\d{9}|8801\d{9}|1\d{9})$/;

type Device = { id: number; name: string; last_used_at: string | null };

/**
 * One screen, two doors: `signup` is what /register shows, `login` is the
 * "mobile code" way in from the sign-in page. The API call is the same -- a
 * known number is signed in, a new one gets an account -- only the words differ.
 */
const MobileSignup: React.FC<{ planId?: number | null; mode?: 'signup' | 'login' }> = ({
  planId,
  mode = 'signup',
}) => {
  const { t } = useTranslation();
  const [stage, setStage] = useState<'mobile' | 'code'>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [busy, setBusy] = useState<'' | 'send' | 'verify'>('');
  const [seconds, setSeconds] = useState(0);
  // Filled when the plan's device limit is full: the user signs one out here,
  // since an account with no password cannot use the password screen's chooser.
  const [devices, setDevices] = useState<Device[] | null>(null);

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

  const verifyCode = async (releaseTokenId?: number) => {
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
        ...(releaseTokenId ? { release_token_id: releaseTokenId } : {}),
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
      const data = error?.response?.data;
      // 10010: every device slot is taken. The server keeps the code alive
      // for this case, so the same six digits work once a slot is freed.
      if (error?.response?.status === 403 && data?.error?.code === 10010) {
        setDevices(Array.isArray(data?.data?.devices) ? data.data.devices : []);
      } else {
        setDevices(null);
        showError(error, t('mobileSignup.verifyFailed'));
      }
      setBusy('');
    }
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (stage === 'mobile') requestCode();
    else verifyCode();
  };

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[rgb(var(--c-surface))]">
      <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-md rounded-xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 shadow-sm sm:p-8">
          <HelmetTitle title={t(mode === 'login' ? 'mobileSignup.loginTitle' : 'mobileSignup.title')} />

          {stage === 'mobile' ? (
            <form className="mt-2" onSubmit={onSubmit}>
              <p className="text-center text-sm text-[rgb(var(--c-text))]/60">
                {t(mode === 'login' ? 'mobileSignup.loginSubtitle' : 'mobileSignup.subtitle')}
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
              <ButtonLoading
                type="submit"
                buttonLoading={busy === 'send'}
                label={busy === 'send' ? t('mobileSignup.sending') : t('mobileSignup.sendCode')}
                disabled={!!busy}
                variant="primary"
                className="whitespace-nowrap text-center mr-0 p-2 w-full mt-5 flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60"
                icon={<FiSend className="text-lg mr-2" />}
              />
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

              {devices && (
                <div className="mt-4 rounded-lg border border-warning bg-warning/10 p-4">
                  <h4 className="font-semibold text-[rgb(var(--c-text))]">{t('mobileSignup.deviceLimitTitle')}</h4>
                  <p className="mt-1 text-sm text-[rgb(var(--c-text))]/70">{t('mobileSignup.deviceLimitText')}</p>
                  <ul className="mt-3 space-y-2">
                    {devices.map((device) => (
                      <li key={device.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-[rgb(var(--c-text))]">{device.name}</span>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!!busy}
                          onClick={() => verifyCode(device.id)}
                          className="shrink-0 px-3 text-sm disabled:opacity-60"
                        >
                          {t('mobileSignup.deviceSignOut')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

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
                    setDevices(null);
                  }}
                  className="text-sm text-primary hover:underline disabled:opacity-60"
                >
                  {t('mobileSignup.changeNumber')}
                </button>
              </div>
            </>
          )}

          <p className="mt-4 text-center text-sm text-[rgb(var(--c-text))]/70">
            {mode === 'signup' && <>{t('mobileSignup.haveAccount')} </>}
            <Link className="text-primary hover:underline" to={ROUTES.login}>
              {t(mode === 'login' ? 'mobileSignup.usePassword' : 'mobileSignup.signIn')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default MobileSignup;
