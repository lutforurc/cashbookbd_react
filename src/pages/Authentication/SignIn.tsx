import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import ROUTES from '../../components/services/appRoutes';
import Loader from '../../common/Loader';
import { login } from '../../features/authReducer';
import HelmetTitle from '../../components/utils/others/HelmetTitle';
import { getSettings } from '../../components/modules/settings/settingsSlice';
import { useTranslation } from 'react-i18next';
import { FiEye, FiEyeOff, FiLogIn, FiMail, FiLock } from 'react-icons/fi';
import { Button, ButtonLoading } from '../UiElements/CustomButtons';
import { getSignInTitleByHost } from '../../components/services/tenantTitles';
import DeviceLimitNotice from '../../components/modules/devices/DeviceLimitNotice';
import { FIELD_BASE, FIELD_LABEL } from '../../theme/fieldStyles';
import ToggleSwitch from '../../components/utils/fields/ToggleSwitch';
import { Input } from '../../components/utils/fields/FormControls';
import DemoLoginAccounts from './DemoLoginAccounts';
import GoogleSignInButton from '../../components/modules/auth/GoogleSignInButton';

/**
 * Forgot password and Register: the quiet way out of this screen, so they are
 * text links rather than buttons competing with Sign In.
 *
 * Same size, weight and colour as the Remember me label beside them -- one
 * muted voice for everything on the card that is not the action. The underline
 * on hover is what says they are clickable, not a brighter colour.
 */
const TEXT_LINK = 'text-sm font-medium text-[rgb(var(--c-text-muted))] hover:underline dark:text-[rgb(var(--c-text-muted))]';

/**
 * One day of a small shop's cash book, drawn on the brand panel. Each balance
 * is the one before it plus what came in, less what went out -- change a
 * figure and the ones under it have to follow.
 */
const LEDGER: { key: string; received?: number; paid?: number; balance: number }[] = [
  { key: 'rowOpening', balance: 48500 },
  { key: 'rowSale', received: 12300, balance: 60800 },
  { key: 'rowSupplier', paid: 18000, balance: 42800 },
  { key: 'rowDeposit', paid: 20000, balance: 22800 },
  { key: 'rowDue', received: 9750, balance: 32550 },
];

const SignIn: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { isLoading, errors, isLoggedIn, deviceLimit } = useSelector((state: any) => state.auth);

  const [checkPassword, setCheckPassword] = useState(true);
  const hostname = window.location.hostname;
  const shouldShowCompanyRegistration =
    window.location.origin === 'https://app.cashbookbd.com' ||
    window.location.origin === 'https://accounts.staging.cashbookbd.com' ||
    window.location.origin === 'http://localhost:5173';

  const prevLocation = useLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoggedIn) return;

    const { from } = (prevLocation.state as any) || {
      from: { pathname: ROUTES.dashboard },
    };

    navigate(from, { replace: true });
    dispatch(getSettings() as any);
  }, [isLoggedIn, prevLocation.state, navigate, dispatch]);

  const [formData, setFormData] = useState({
    loginId: '',
    password: '',
    remember: false,
  });

  const handleChange = (e: any) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleCheckPassword = () => setCheckPassword((p) => !p);

  /**
   * Fills the form from a demo account. It stops at the fields on purpose: the
   * visitor reads what was entered and presses Sign In themselves, so a stray
   * tap on the demo table never signs anyone in.
   */
  const handleUseDemoAccount = (loginId: string, password: string) => {
    setFormData((prev) => ({ ...prev, loginId, password }));
  };

  const submitLogin = () => {
    dispatch(
      login({
        loginId: formData.loginId,
        password: formData.password,
        remember: formData.remember,
        callback: () => { },
      }) as any,
    );
  };

  const handleLogin = (e: any) => {
    e.preventDefault();

    if (!formData.loginId || !formData.password) {
      dispatch({
        type: 'AUTH/login/error',
        payload: { message: t('signIn.required') },
      });
      toast.error(t('signIn.required'), { toastId: 'login-error' } as any);
      return;
    }

    submitLogin();
  };

  useEffect(() => {
    const msg = errors?.message;
    if (!msg) return;

    toast.info(msg, { toastId: 'login-error' } as any);
  }, [errors?.message]);


  const amount = (value?: number) =>
    value === undefined ? '' : value.toLocaleString(i18n.language === 'bn' ? 'bn-BD' : 'en-IN');

  const wordmark = (
    <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight">
      <span className="h-2.5 w-2.5 rounded-full bg-[rgb(var(--c-meta-6))]" />
      CashbookBD
    </span>
  );

  return (
    <>
      {isLoading && <Loader />}

      <div className="fixed inset-0 overflow-y-auto bg-[rgb(var(--c-surface))] xl:overflow-hidden">
        <div className="grid min-h-full grid-cols-1 xl:h-full xl:grid-cols-[1.1fr_1fr]">

          {/* LEFT: the brand panel. Below xl it folds down to a short band
              holding the name and the headline; the ledger page is desktop
              only. The colour is the theme's own primary, deepened towards the
              bottom, so the panel follows whichever theme is on. */}
          <div
            className="relative flex flex-col justify-center overflow-hidden px-6 py-7 text-white sm:px-10 xl:h-screen xl:px-14 2xl:px-20"
            style={{
              background:
                'linear-gradient(165deg, rgb(var(--c-primary)) 0%, color-mix(in srgb, rgb(var(--c-primary)) 52%, black) 100%)',
            }}
          >
            <div className="relative z-10 mx-auto w-full max-w-xl">
              {wordmark}

              <h1 className="mt-4 max-w-md text-balance text-2xl font-bold leading-[1.15] tracking-tight xl:mt-8 xl:text-[2.5rem] 2xl:text-5xl">
                {t('signIn.headline')}
              </h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75 xl:mt-4 xl:text-base">
                {t('signIn.tagline')}
              </p>

              {/* A page out of a cash book: the thing this software keeps.
                  Each line carries the balance after it, the way the real
                  report prints it, and the closing line sits under a double
                  rule as it does on paper. Rows arrive one after another once,
                  on load -- the only motion on the page. */}
              <div className="mt-8 hidden rounded-lg bg-white text-sm text-[rgb(var(--c-gray-950))] shadow-2xl shadow-black/30 xl:block 2xl:mt-10 2xl:text-[15px]">
                <div className="flex items-baseline justify-between border-b border-black/10 px-5 py-3">
                  <span className="text-base font-bold">{t('signIn.ledgerTitle')}</span>
                  <span className="text-black/50">{t('signIn.today')}</span>
                </div>

                <div className="grid grid-cols-[1fr_5.5rem_5.5rem_6rem] px-5 py-2 text-xs font-semibold text-black/50">
                  <span>{t('signIn.particulars')}</span>
                  <span className="text-right">{t('signIn.received')}</span>
                  <span className="text-right">{t('signIn.paid')}</span>
                  <span className="text-right">{t('signIn.balance')}</span>
                </div>

                {LEDGER.map((row, index) => (
                  <div
                    key={row.key}
                    className="grid animate-fade-in-up grid-cols-[1fr_5.5rem_5.5rem_6rem] border-t border-black/[0.07] px-5 py-2.5 tabular-nums motion-reduce:animate-none"
                    style={{ animationDelay: `${200 + index * 110}ms` }}
                  >
                    <span>{t(`signIn.${row.key}`)}</span>
                    <span className="text-right font-medium text-[rgb(var(--c-meta-3))]">{amount(row.received)}</span>
                    <span className="text-right font-medium text-[rgb(var(--c-danger))]">{amount(row.paid)}</span>
                    <span className="text-right">{amount(row.balance)}</span>
                  </div>
                ))}

                <div
                  className="grid animate-fade-in-up grid-cols-[1fr_6rem] border-t-4 border-double border-black/30 px-5 py-3 font-bold tabular-nums motion-reduce:animate-none"
                  style={{ animationDelay: `${200 + LEDGER.length * 110}ms` }}
                >
                  <span>{t('signIn.rowClosing')}</span>
                  <span className="text-right">{amount(LEDGER[LEDGER.length - 1].balance)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: the form. 400px wide on purpose -- it is the widest the
              Google button can be drawn, so that button, the fields and Sign
              In all share one left and one right edge. */}
          <div className="flex justify-center px-5 py-8 sm:px-10 xl:h-screen xl:overflow-y-auto">
            <div className="my-auto w-full max-w-[400px]">
              {/* HelmetTitle centres its own row and sets a small heading;
                  here it leads the column, so it is pulled left and enlarged. */}
              <div className="[&_.justify-center]:justify-start [&_h1]:text-3xl [&_h1]:tracking-tight">
                <HelmetTitle title={getSignInTitleByHost(hostname)} />
              </div>

              <p className="mb-7 mt-2 text-sm text-[rgb(var(--c-text-muted))]">
                {t('signIn.subtitle')}
              </p>

              <form onSubmit={handleLogin}>
                <div className="mb-4">
                  <label htmlFor="emailaddress" className={`mb-2 block text-sm font-medium ${FIELD_LABEL}`}>
                    {t('signIn.loginId')}
                  </label>
                  <div className="relative">
                    <FiMail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[rgb(var(--c-text-muted))] dark:text-bodydark2" />
                    <Input
                      type="text"
                      name="loginId"
                      id="emailaddress"
                      value={formData.loginId}
                      onChange={handleChange}
                      placeholder={t('signIn.loginIdPlaceholder')}
                      autoComplete="username"
                      className={`${FIELD_BASE} w-full py-2.5 pl-11 pr-4`}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="password" className={`mb-2 block text-sm font-medium ${FIELD_LABEL}`}>
                    {t('signIn.password')}
                  </label>
                  <div className="relative">
                    <FiLock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[rgb(var(--c-text-muted))] dark:text-bodydark2" />
                    <Input
                      name="password"
                      type={checkPassword ? 'password' : 'text'}
                      id="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder={t('signIn.passwordPlaceholder')}
                      autoComplete="current-password"
                      className={`${FIELD_BASE} w-full py-2.5 pl-11 pr-14`}
                    />

                    <Button
                      type="button"
                      onClick={handleCheckPassword}
                      title={t(checkPassword ? 'signIn.showPassword' : 'signIn.hidePassword')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgb(var(--c-text-muted))] transition-colors hover:text-primary dark:text-bodydark2 dark:hover:text-primary"
                    >
                      {checkPassword ? <FiEye className="h-5 w-5" /> : <FiEyeOff className="h-5 w-5" />}
                    </Button>
                  </div>
                </div>

                <div className="mb-6 flex items-center justify-between">
                  <ToggleSwitch
                    name="remember"
                    checked={formData.remember}
                    onChange={handleChange}
                    label={t('signIn.remember')}
                    labelClassName="text-sm text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]"
                  />
                  <Link to={ROUTES.forgot_password} className={TEXT_LINK}>
                    {t('signIn.forgot')}
                  </Link>
                </div>

                {deviceLimit && (
                  <div className="mb-4">
                    <DeviceLimitNotice
                      block={deviceLimit}
                      loginId={formData.loginId}
                      password={formData.password}
                      onReleased={submitLogin}
                      onCancel={() => dispatch({ type: 'AUTH/login/deviceLimitDismissed' })}
                    />
                  </div>
                )}

                {/* The app's own button, unmodified: the `default` variant that
                    Add New, Save and Home already wear. Full width is the only
                    thing this screen asks for. */}
                <ButtonLoading
                  type="submit"
                  label={t('signIn.submit')}
                  buttonLoading={isLoading}
                  icon={<FiLogIn className="h-5 w-5" />}
                  className="w-full"
                />

                <GoogleSignInButton />
              </form>

              {/* Its own box, under the form: registering is the other thing a
                  visitor may have come for, so it is not left as a line of
                  grey text. */}
              {shouldShowCompanyRegistration && (
                <p className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-[rgb(var(--c-border))] px-4 py-3 text-sm text-[rgb(var(--c-text-muted))]">
                  {t('signIn.newHere')}
                  <Link to={ROUTES.public_register} className="font-semibold text-primary hover:underline">
                    {t('signIn.register')}
                  </Link>
                </p>
              )}

              {/* Staging only, and only on the exact demo hostname -- see
                  DemoLoginAccounts, which renders nothing anywhere else. */}
              <DemoLoginAccounts onUseLogin={handleUseDemoAccount} />

              <p className="mt-8 text-xs text-[rgb(var(--c-text-muted))] dark:text-bodydark2">
                © {new Date().getFullYear()} CashbookBD. {t('signIn.rights')}
              </p>
            </div>
          </div>

        </div>
      </div>
    </>
  );
};

export default SignIn;
