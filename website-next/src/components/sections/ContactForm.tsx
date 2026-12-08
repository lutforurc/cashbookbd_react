'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { siteT } from '@/i18n/site';

/**
 * The public contact form. Posts same-origin to the Laravel public API (nginx
 * routes /api there in production, the dev proxy does locally), so the message
 * is stamped with the tenant the visitor is actually on. Rendered by the
 * `contact` section and by the standalone /contact page.
 *
 * `lang` is the site's language; without it the form follows <html lang>.
 */
export default function ContactForm({ honeypot, lang: langProp }: { honeypot: string; lang?: string }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  const [docLang, setDocLang] = useState<string | undefined>(undefined);
  // When the form appeared. The server refuses a form sent faster than a person
  // could fill it in; the elapsed time is measured here, so clocks never matter.
  const openedAt = useRef(0);

  useEffect(() => {
    openedAt.current = Date.now();
    if (!langProp) setDocLang(document.documentElement.lang);
  }, [langProp]);

  const t = (text: string) => siteT(langProp ?? docLang, text);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const data: Record<string, unknown> = Object.fromEntries(new FormData(event.currentTarget).entries());

    // An email or a phone, or the company has no way to answer.
    if (!String(data.email ?? '').trim() && !String(data.phone ?? '').trim()) {
      setError(t('Please give an email or a phone number so we can reply.'));
      setStatus('error');
      return;
    }

    data._elapsed_ms = Date.now() - openedAt.current;
    setStatus('sending');

    try {
      const res = await fetch('/api/public/site/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({} as Record<string, unknown>));
        const errors = (body as { errors?: Record<string, string[]> }).errors;
        const first = errors ? Object.values(errors)[0]?.[0] : undefined;
        const message = first ?? (body as { message?: string }).message;
        // Laravel answers in English; the ones the site knows are translated.
        setError(message ? t(message) : t('Please check the form and try again.'));
        setStatus('error');
        return;
      }

      setStatus('sent');
    } catch {
      setError(t('Please check the form and try again.'));
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return <div className="notice" role="status" data-testid="contact-sent">{t('Thank you — your message has been sent.')}</div>;
  }

  return (
    <form onSubmit={onSubmit} data-testid="contact-form">
      {status === 'error' && <div className="notice notice--error" role="alert">{error}</div>}

      {/* Honeypot: hidden from people, tempting to bots. */}
      <input className="honeypot" type="text" name={honeypot} tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <div className="field">
        <label htmlFor="site-name">{t('Your name')} *</label>
        <input id="site-name" name="name" required autoComplete="name" data-testid="contact-name" />
      </div>
      <p className="muted" id="site-reach">{t('An email or a phone number, so we can reply.')}</p>
      <div className="field">
        <label htmlFor="site-email">{t('Email')}</label>
        <input id="site-email" type="email" name="email" autoComplete="email" aria-describedby="site-reach" data-testid="contact-email" />
      </div>
      <div className="field">
        <label htmlFor="site-phone">{t('Phone')}</label>
        <input id="site-phone" type="tel" name="phone" autoComplete="tel" aria-describedby="site-reach" />
      </div>
      <div className="field">
        <label htmlFor="site-subject">{t('Subject')}</label>
        <input id="site-subject" name="subject" />
      </div>
      <div className="field">
        <label htmlFor="site-message">{t('Message')} *</label>
        <textarea id="site-message" name="message" rows={5} required data-testid="contact-message" />
      </div>
      <button className="btn btn-primary" type="submit" disabled={status === 'sending'} data-testid="contact-submit">
        {status === 'sending' ? t('Sending…') : t('Send message')}
      </button>
    </form>
  );
}
