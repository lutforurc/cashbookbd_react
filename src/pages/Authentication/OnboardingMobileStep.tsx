import React, { useEffect, useState } from 'react';
import { FiSend } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import OtpInput from '../../components/Forms/OtpInput';
import {
  API_CSRF_COOKIES,
  API_ONBOARDING_MOBILE_REQUEST_OTP_URL,
  API_ONBOARDING_MOBILE_VERIFY_OTP_URL,
} from '../../components/services/apiRoutes';
import httpService from '../../components/services/httpService';
import { Button, ButtonLoading } from '../UiElements/CustomButtons';
import { FIELD_BASE } from '../../theme/fieldStyles';
import { Input } from '../../components/utils/fields/FormControls';
import { BD_MOBILE } from './MobileSignup';

const LABEL = 'mb-2 block text-sm font-medium text-[rgb(var(--c-text))]';
const SUBMIT =
  'whitespace-nowrap text-center mr-0 p-2 w-full mt-5 flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Shown in place of the business form to somebody signed in without a mobile
 * number (Google sign-in): number -> one SMS code -> the number is on the
 * account. Same look and behaviour as MobileSignup's two stages.
 */
const OnboardingMobileStep: React.FC<{ onVerified: (phone: string) => void }> = ({ onVerified }) => {
  const { t } = useTranslation();
  const [stage, setStage] = useState<'mobile' | 'code'>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [busy, setBusy] = useState<'' | 'send' | 'verify'>('');
  const [seconds, setSeconds] = useState(0);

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
      const response = await httpService.post(API_ONBOARDING_MOBILE_REQUEST_OTP_URL, { mobile: digits });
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
      const response = await httpService.post(API_ONBOARDING_MOBILE_VERIFY_OTP_URL, {
        otp_session_id: sessionId,
        otp: otp.trim(),
      });
      const body = response?.data;
      if (body?.success !== true) {
        toast.error(body?.error?.message || t('mobileSignup.verifyFailed'));
        return;
      }
      toast.success(t('onboardingMobile.verified'));
      // The parent swaps this step for the business form.
      onVerified(String(body?.data?.phone || mobile.replace(/\D/g, '')));
    } catch (error: any) {
      showError(error, t('mobileSignup.verifyFailed'));
    } finally {
      setBusy('');
    }
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (stage === 'mobile') requestCode();
    else verifyCode();
  };

  if (stage === 'mobile') {
    return (
      <form onSubmit={onSubmit}>
        <label htmlFor="onb_mobile" className={LABEL}>
          {t('mobileSignup.mobileLabel')}
        </label>
        <Input
          id="onb_mobile"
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
          className={SUBMIT}
          icon={<FiSend className="text-lg mr-2" />}
        />
      </form>
    );
  }

  return (
    <>
      <p className="text-sm text-[rgb(var(--c-text))]/60">{t('mobileSignup.codeSentTo', { mobile })}</p>

      <form className="mt-6" onSubmit={onSubmit}>
        <label className={LABEL}>{t('mobileSignup.codeLabel')}</label>
        <OtpInput
          value={otp}
          onChange={setOtp}
          numInputs={6}
          renderInput={(props) => (
            <Input
              {...props}
              className={`${FIELD_BASE} w-10! text-center text-xl font-semibold transition-all duration-200 mx-0 shadow-sm sm:w-12!`}
            />
          )}
        />
        <ButtonLoading
          type="submit"
          buttonLoading={busy === 'verify'}
          label={busy === 'verify' ? t('mobileSignup.verifying') : t('mobileSignup.verify')}
          disabled={!!busy}
          variant="primary"
          className={SUBMIT}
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
  );
};

export default OnboardingMobileStep;
