import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiLogIn, FiMonitor, FiX } from 'react-icons/fi';
import { FcGoogle } from 'react-icons/fc';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import ROUTES from '../../services/appRoutes';
import {
  API_AUTH_GOOGLE_CONFIG_URL,
  API_AUTH_GOOGLE_URL,
  API_CSRF_COOKIES,
} from '../../services/apiRoutes';
import httpService from '../../services/httpService';
import { storeToken } from '../../../features/authReducer';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { Input } from '../../utils/fields/FormControls';
import { FIELD_BASE } from '../../../theme/fieldStyles';
import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';

declare global {
  interface Window {
    google?: any;
  }
}

const GSI_SRC = 'https://accounts.google.com/gsi/client';
// Whether this installation offered Google sign-in last time: '0' means no.
const AVAILABLE_KEY = 'google_signin_available';

type Device = {
  id: number;
  name: string | null;
  ip: string | null;
  last_used_at: string | null;
  created_at: string | null;
};

// Module-level on purpose: one answer and one <script> per page load, however
// many times React mounts this (StrictMode mounts twice).
let configPromise: Promise<string | null> | null = null;
let gsiPromise: Promise<void> | null = null;
let initializedFor = '';
let onCredential: ((response: any) => void) | null = null;

// Plain fetch, not httpService: that one toasts a network failure, and an
// installation without Google sign-in must stay silent.
const loadClientId = () =>
  (configPromise ??= fetch(API_AUTH_GOOGLE_CONFIG_URL, { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((body) => (body?.success === true && typeof body?.data?.client_id === 'string' && body.data.client_id) || null)
    .catch(() => null));

const loadGsi = () =>
  (gsiPromise ??= new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    const script = existing || document.createElement('script');
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => {
      gsiPromise = null;
      reject(new Error('gsi'));
    });
    if (!existing) {
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }));

/**
 * "Continue with Google", for under a sign-in or sign-up form. Renders nothing
 * where the installation has no Google client id.
 *
 * It sits inside the host's <form>, so nothing here is a <form> or a submit
 * button, and Enter in the password box is caught before it reaches the host.
 */
const GoogleSignInButton: React.FC<{
  /**
   * A second way in to stand on the Google button's right, at the same size --
   * the sign-in page's "Register your company". It is drawn on its own, full
   * width, where this installation has no Google sign-in.
   */
  before?: React.ReactNode;
}> = ({ before }) => {
  const { t, i18n } = useTranslation();
  const [clientId, setClientId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  // Until the config and Google's script answer, the button is drawn (inert)
  // where it will be: appearing late grew the centred card and made the page
  // jump. Skipped where the last answer was "no Google here".
  const [pending, setPending] = useState(() => localStorage.getItem(AVAILABLE_KEY) !== '0');
  const [view, setView] = useState<'button' | 'password' | 'devices'>('button');
  const [idToken, setIdToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [block, setBlock] = useState<{ message: string; limit: number | null; devices: Device[] } | null>(null);
  // '' idle, 'send' the sign-in itself, a number = that device being signed out.
  const [busy, setBusy] = useState<'' | 'send' | number>('');
  const busyRef = useRef(false);
  const buttonRef = useRef<HTMLDivElement>(null);

  const send = async (payload: { id_token: string; password?: string; release_token_id?: number }) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(payload.release_token_id ?? 'send');
    setError('');

    const stop = () => {
      busyRef.current = false;
      setBusy('');
    };

    try {
      await httpService.get(API_CSRF_COOKIES);
      const response = await httpService.post(API_AUTH_GOOGLE_URL, payload);
      const body = response?.data;
      // A disabled account answers 200 with success:false.
      if (body?.success !== true || !body?.data?.token) {
        toast.error(body?.error?.message || t('googleSignIn.failed'));
        stop();
        return;
      }
      storeToken(body.data.token, true);
      // A full load on purpose: the app's startup then loads the user, branch
      // and settings itself. `busy` stays set so nothing is pressed meanwhile.
      window.location.href = body.data.needs_business ? ROUTES.onboarding_business : ROUTES.dashboard;
    } catch (err: any) {
      stop();
      const data = err?.response?.data;
      const code = data?.error?.code;

      if (code === 10047) {
        setEmail(data?.data?.email || '');
        setPassword('');
        setView('password');
        return;
      }
      if (code === 10048) {
        setView('password');
        setError(data?.error?.message || t('googleSignIn.failed'));
        return;
      }
      if (code === 10010) {
        setBlock({
          message: data?.error?.message || '',
          limit: data?.data?.device_limit ?? null,
          devices: Array.isArray(data?.data?.devices) ? data.data.devices : [],
        });
        setView('devices');
        return;
      }

      // The HTTP layer has already put up a toast of its own.
      if (err?.toastReported) return;
      const firstValidation =
        data?.errors && typeof data.errors === 'object'
          ? Object.values(data.errors).flat().find((v) => typeof v === 'string' && v.trim())
          : '';
      toast.error(data?.error?.message || data?.message || firstValidation || t('googleSignIn.failed'));
    }
  };

  // Always the latest `send`: Google keeps the one callback it was given.
  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    let alive = true;
    loadClientId()
      .then((id) => (id ? loadGsi().then(() => id) : null))
      .then((id) => {
        if (!alive) return;
        if (!id) localStorage.setItem(AVAILABLE_KEY, '0');
        if (!id || !window.google?.accounts?.id) return setPending(false);
        if (initializedFor !== id) {
          window.google.accounts.id.initialize({
            client_id: id,
            callback: (response: any) => onCredential?.(response),
          });
          initializedFor = id;
        }
        localStorage.setItem(AVAILABLE_KEY, '1');
        setClientId(id);
        setReady(true);
        setPending(false);
      })
      // Script blocked or offline: stay invisible.
      .catch(() => alive && setPending(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const handler = (response: any) => {
      if (!response?.credential) return;
      setIdToken(response.credential);
      sendRef.current({ id_token: response.credential });
    };
    onCredential = handler;
    return () => {
      if (onCredential === handler) onCredential = null;
    };
  }, [ready]);

  // The Google button lives in a div that is unmounted while the password box
  // or the device list is up, so it is drawn again each time it comes back.
  useEffect(() => {
    const el = buttonRef.current;
    if (!ready || view !== 'button' || !el) return;
    el.innerHTML = '';
    window.google.accounts.id.renderButton(el, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      logo_alignment: 'center',
      // Google accepts 200 to 400.
      width: Math.min(400, Math.max(200, el.parentElement?.offsetWidth || 0)),
      locale: i18n.language,
    });
  }, [ready, view, i18n.language]);

  const hasGoogle = !!clientId && ready;
  const showGoogle = hasGoogle || pending;
  if (!showGoogle && !before) return null;

  const backToButton = () => {
    setView('button');
    setPassword('');
    setError('');
    setBlock(null);
  };

  const submitPassword = () => {
    if (!password) {
      setError(t('googleSignIn.passwordRequired'));
      return;
    }
    send({ id_token: idToken, password });
  };

  const formatWhen = (value: string | null): string => {
    if (!value) return t('googleSignIn.neverUsed');
    const parsed = new Date(value.replace(' ', 'T'));
    const when = Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
    return t('googleSignIn.lastUsed', { when });
  };

  return (
    <div className="mt-4">
      <div className="mb-4 flex items-center gap-3 text-xs text-[rgb(var(--c-text-muted))]">
        <span className="h-px flex-1 bg-[rgb(var(--c-border))]" />
        {t('googleSignIn.or')}
        <span className="h-px flex-1 bg-[rgb(var(--c-border))]" />
      </div>

      {!showGoogle && before}

      {showGoogle && view === 'button' && (
        <div className={`w-full ${before ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : ''} ${busy !== '' ? 'pointer-events-none opacity-60' : pending ? 'pointer-events-none' : ''}`} aria-busy={busy !== ''}>
          {/* Google's own button, shown as Google drew it. It used to sit
              invisible over our pill, but Google ignores a press on a hidden
              or transformed button (anti-clickjacking), so nothing happened.
              Our pill only holds the place until Google's button arrives. */}
          <div className="flex min-h-11.5 items-center justify-center">
            {!hasGoogle && (
              <div
                aria-hidden="true"
                className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] py-2.5 text-sm font-semibold text-[rgb(var(--c-text))]"
              >
                <FcGoogle className="h-5 w-5" />
                {t('googleSignIn.google')}
              </div>
            )}
            <div ref={buttonRef} className={hasGoogle ? 'flex w-full justify-center' : 'hidden'} />
          </div>
          {before}
        </div>
      )}

      {view === 'password' && (
        <div className="text-left">
          <p className="mb-3 text-sm text-[rgb(var(--c-text-muted))]">
            {t('googleSignIn.passwordPrompt', { email })}
          </p>
          <Input
            type="password"
            name="google-link-password"
            autoComplete="current-password"
            autoFocus
            aria-label={t('googleSignIn.passwordPlaceholder')}
            placeholder={t('googleSignIn.passwordPlaceholder')}
            value={password}
            disabled={busy !== ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key !== 'Enter') return;
              // Otherwise Enter would submit the form this sits inside.
              e.preventDefault();
              submitPassword();
            }}
            className={`${FIELD_BASE} w-full px-4 py-2.5`}
          />
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
          <ButtonLoading
            type="button"
            onClick={submitPassword}
            buttonLoading={busy === 'send'}
            label={busy === 'send' ? t('googleSignIn.checking') : t('googleSignIn.continue')}
            disabled={busy !== ''}
            icon={<FiLogIn className="h-5 w-5" />}
            className="mt-3 w-full disabled:cursor-not-allowed disabled:opacity-60"
          />
          <div className="mt-3 flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={busy !== ''}
              onClick={backToButton}
              className="text-primary hover:underline disabled:opacity-60"
            >
              {t('googleSignIn.cancel')}
            </button>
            <Link to={ROUTES.forgot_password} className="text-primary hover:underline">
              {t('googleSignIn.forgotPassword')}
            </Link>
          </div>
        </div>
      )}

      {view === 'devices' && block && (
        <div className="rounded-lg border border-warning bg-warning/10 p-4 text-left">
          <div className="mb-2 flex items-start justify-between gap-3">
            <h4 className="font-semibold text-[rgb(var(--c-text))]">{t('googleSignIn.deviceTitle')}</h4>
            <Button
              type="button"
              disabled={busy !== ''}
              onClick={backToButton}
              aria-label={t('googleSignIn.cancel')}
              className={ICON_BUTTON_QUIET}
            >
              <FiX />
            </Button>
          </div>

          <p className="mb-3 text-sm text-[rgb(var(--c-text-muted))]">
            {block.message}
            {block.limit !== null && <> {t('googleSignIn.devicePlanAllows', { count: block.limit })}</>}
          </p>

          <ul className="mb-3 flex flex-col gap-2">
            {block.devices.map((device) => (
              <li
                key={device.id}
                className="flex items-center justify-between gap-3 rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FiMonitor className="shrink-0 text-[rgb(var(--c-text-muted))]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[rgb(var(--c-text))]">
                      {device.name || t('googleSignIn.unknownDevice')}
                    </p>
                    <p className="truncate text-xs text-[rgb(var(--c-text-muted))]">
                      {device.ip ? `${device.ip} · ` : ''}
                      {formatWhen(device.last_used_at)}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  disabled={busy !== ''}
                  onClick={() =>
                    send({
                      id_token: idToken,
                      ...(password ? { password } : {}),
                      release_token_id: device.id,
                    })
                  }
                  variant="danger"
                  className="shrink-0 rounded px-3 py-1 text-xs font-medium disabled:opacity-60"
                >
                  {busy === device.id ? t('googleSignIn.signingOut') : t('googleSignIn.signOut')}
                </Button>
              </li>
            ))}
          </ul>

          <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('googleSignIn.deviceHint')}</p>
        </div>
      )}
    </div>
  );
};

export default GoogleSignInButton;
