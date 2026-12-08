'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearToken, getToken } from '@/lib/builder-api';
import { setLang, useT } from '@/i18n';

/**
 * The builder chrome, and the one place that decides whether there is a
 * session. A missing token sends the visitor to the builder's own sign-in page
 * (the application's /login belongs to the admin panel, not to this app).
 */
export function useRequireAuth(): boolean {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/site/login');
      return;
    }
    setReady(true);
  }, [router]);

  return ready;
}

export function BuilderShell({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter();
  const { t, lang } = useT();

  function signOut() {
    clearToken();
    router.push('/site/login');
  }

  return (
    <div className="b-wrap">
      <div className="b-top">
        <strong>{t('Website builder')}</strong>
        <Link href="/site">{t('Setup')}</Link>
        <Link href="/site/templates">{t('Templates')}</Link>
        <Link href="/site/pages">{t('Pages')}</Link>
        <Link href="/site/products">{t('Products')}</Link>
        <Link href="/site/messages">{t('Messages')}</Link>
        <span className="spacer" />
        <span role="group" aria-label={t('Language')} style={{ display: 'flex', gap: 4 }}>
          {(['en', 'bn'] as const).map((l) => (
            <button key={l} type="button" className={`b-btn${lang === l ? ' b-btn--primary' : ''}`}
                    aria-pressed={lang === l} onClick={() => setLang(l)}>
              {l === 'en' ? 'EN' : 'বাংলা'}
            </button>
          ))}
        </span>
        <a href="/" target="_blank" rel="noreferrer">{t('View site')}</a>
        <button className="b-btn" type="button" onClick={signOut}>{t('Sign out')}</button>
      </div>

      <div className="b-main">
        <h1 style={{ fontSize: '1.4rem' }}>{t(title)}</h1>
        {children}
      </div>
    </div>
  );
}

/** A plain-text message (often the API's own English) is translated when a Bangla entry exists. */
export function Notice({ kind, children }: { kind: 'ok' | 'err'; children: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className={`b-msg b-msg--${kind}`} data-testid={`notice-${kind}`}>
      {typeof children === 'string' ? t(children) : children}
    </div>
  );
}

/** Rendered when the API said 403 -- the permission is not held. */
export function Forbidden() {
  const { t } = useT();
  return (
    <div className="b-card" data-testid="forbidden">
      <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>{t('Not permitted')}</h2>
      <p className="b-muted">{t('Your account does not have permission to manage the company website.')}</p>
    </div>
  );
}
