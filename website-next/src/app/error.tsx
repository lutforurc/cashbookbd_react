'use client';

import { useEffect, useState } from 'react';
import { siteT } from '@/i18n/site';

/**
 * Shown when the website's data could not be read (Laravel down or answering
 * 5xx -- publicGet throws SiteUnavailableError). It sits at the app root so it
 * also catches a failure in (site)/layout.tsx. The response is a 5xx, not a
 * 404, so a search engine retries later instead of dropping the page. (Next
 * answers 500 here; an error boundary cannot choose 503.)
 */
// A fresh request rather than reset(): the failure was on the server.
export default function SiteError(_props: { error: Error & { digest?: string }; reset: () => void }) {
  const [lang, setLang] = useState<string>('en');

  useEffect(() => setLang(document.documentElement.lang), []);

  const t = (text: string) => siteT(lang, text);

  return (
    <div role="alert" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
      <div>
        <h1 style={{ fontSize: '1.6rem' }}>{t('This website is temporarily unavailable')}</h1>
        <p className="muted">{t('Please try again in a few minutes.')}</p>
        <p><button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>{t('Try again')}</button></p>
      </div>
    </div>
  );
}
