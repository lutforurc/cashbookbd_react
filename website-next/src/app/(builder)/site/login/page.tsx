'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, exchangeHandoff, login } from '@/lib/builder-api';
import { setLang, useT } from '@/i18n';

// Only a builder path may be the target after sign-in: never another host.
function safeNext(next: string | null): string {
  return next && /^\/site(\/|$|\?)/.test(next) ? next : '/site';
}

export default function BuilderLoginPage() {
  const router = useRouter();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [handoff, setHandoff] = useState(false);
  const [next, setNext] = useState('/site');

  // Opened from the ERP sidebar: ?handoff=<one-time code>&next=/site/...&lang=bn
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('handoff');
    const target = safeNext(params.get('next'));
    setNext(target);
    const lang = params.get('lang');
    if (lang === 'bn' || lang === 'en') setLang(lang);
    if (!code) return;

    setHandoff(true);
    // Drop the code from the address bar and history straight away.
    window.history.replaceState(null, '', window.location.pathname);

    exchangeHandoff(code)
      .then(() => router.replace(target))
      .catch(() => {
        setError('This link has expired. Please sign in.');
        setHandoff(false);
      });
  }, [router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');

    const data = new FormData(event.currentTarget);
    const loginId = String(data.get('login_id') ?? '');
    const password = String(data.get('password') ?? '');
    const remember = data.get('remember') === 'on';

    try {
      await login(loginId, password, remember);
      router.push(next);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="b-wrap">
      <div className="b-main b-login">
        <div className="b-card">
          <h1 style={{ fontSize: '1.2rem', marginTop: 0 }}>{t('Website builder')}</h1>

          {handoff ? (
            <p className="b-muted" data-testid="login-handoff">{t('Opening the website builder…')}</p>
          ) : (
            <>
              <p className="b-muted">{t('Sign in with your company account.')}</p>

              {error && <div className="b-msg b-msg--err" data-testid="login-error">{t(error)}</div>}

              <form onSubmit={onSubmit}>
                <div style={{ marginBottom: 12 }}>
                  <label className="b-label" htmlFor="login_id">{t('Email or phone')}</label>
                  <input className="b-input" id="login_id" name="login_id" required autoComplete="username" data-testid="login-id" />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="b-label" htmlFor="password">{t('Password')}</label>
                  <input className="b-input" id="password" name="password" type="password" required autoComplete="current-password" data-testid="login-password" />
                </div>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
                  <input type="checkbox" name="remember" /> <span className="b-muted">{t('Keep me signed in')}</span>
                </label>
                <button className="b-btn b-btn--primary" type="submit" disabled={busy} data-testid="login-submit">
                  {busy ? t('Signing in…') : t('Sign in')}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
