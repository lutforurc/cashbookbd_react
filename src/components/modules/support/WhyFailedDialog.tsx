import { useEffect, useRef, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import httpService from '../../services/httpService';
import { API_SUPPORT_MY_REPORTS_URL, API_SUPPORT_PROBLEM_REPORT_URL } from '../../services/apiRoutes';
import { useHelp } from '../../help/HelpProvider';
import { buttonClass } from '../../../theme/buttonStyles';
import { FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { explainRefusal, normaliseMessage } from '../../../lib/whyFailed';
import { WHY_FAILED_EVENT, type WhyFailedOpen } from '../../../lib/whyFailed/installRefusalToast';

type SendState = 'idle' | 'sending' | 'sent' | 'failed';

/**
 * "Why did this fail?" -- one dialog for the whole app, mounted in the layout.
 *
 * It only explains: the reason and the way out from the catalogue, in the
 * user's language. Reporting to the owner is the one thing it sends, and what
 * it sends is the server's sentence, the screen, the request line and a
 * voucher number if there was one -- never amounts.
 */
const WhyFailedDialog = () => {
  const { t, i18n } = useTranslation();
  const openHelp = useHelp();
  const [open, setOpen] = useState<WhyFailedOpen | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [note, setNote] = useState('');
  const [state, setState] = useState<SendState>('idle');
  const [mine, setMine] = useState<any[] | null>(null);
  const [mineState, setMineState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      setOpen((event as CustomEvent<WhyFailedOpen>).detail);
      setNote('');
      setState('idle');
      setFormOpen(false);
      setMine(null);
      setMineState('idle');
    };

    window.addEventListener(WHY_FAILED_EVENT, onOpen);
    return () => window.removeEventListener(WHY_FAILED_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
    };

    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const message = normaliseMessage(open.message);
  const explained = explainRefusal(message);
  const bn = (i18n.language || 'en').startsWith('bn');
  const pick = (say: { en: string; bn: string }) => (bn ? say.bn : say.en);
  const showForm = !explained || formOpen;

  const send = async () => {
    setState('sending');

    try {
      const response = await httpService.post(API_SUPPORT_PROBLEM_REPORT_URL, {
        screen: `${window.location.pathname} | ${document.title}`.slice(0, 120),
        message: String(message).slice(0, 1000),
        detail: String(open.entry?.detail || '').slice(0, 4000),
        voucher_ref: String(open.entry?.voucher_ref || '').slice(0, 60),
        client_note: note.trim(),
      });

      setState(response?.data?.success === false ? 'failed' : 'sent');
    } catch {
      setState('failed');
    }
  };

  const loadMine = async () => {
    setMineState('loading');

    try {
      const response = await httpService.get(API_SUPPORT_MY_REPORTS_URL);
      const list = response?.data?.data?.data?.reports;

      setMine(Array.isArray(list) ? list : []);
      setMineState('idle');
    } catch {
      setMineState('failed');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 px-3 py-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('whyFailed.title')}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h2 className="text-base font-semibold">{t('whyFailed.title')}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(null)}
            aria-label={t('whyFailed.close')}
            title={t('whyFailed.close')}
            className="rounded p-1.5 text-[rgb(var(--c-text-muted))] transition hover:bg-[rgb(var(--c-page))] hover:text-[rgb(var(--c-text))]"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-[rgb(var(--c-text-muted))]">
              {t('whyFailed.serverSaid')}
            </div>
            <div className="rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-3 py-2 break-words">
              {message}
            </div>
          </div>

          {explained ? (
            <>
              <div>
                <div className="mb-1 text-xs font-semibold uppercase text-[rgb(var(--c-text-muted))]">
                  {t('whyFailed.reason')}
                </div>
                <p>{pick(explained)}</p>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold uppercase text-[rgb(var(--c-text-muted))]">
                  {t('whyFailed.fix')}
                </div>
                <p>{pick(explained.fix)}</p>
              </div>
            </>
          ) : (
            <p>{t('whyFailed.unknown')}</p>
          )}

          {showForm && state !== 'sent' ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[rgb(var(--c-text-muted))]" htmlFor="why-failed-note">
                {t('whyFailed.noteLabel')}
              </label>
              <textarea
                id="why-failed-note"
                value={note}
                onChange={(event) => setNote(event.target.value.slice(0, 1000))}
                placeholder={t('whyFailed.notePlaceholder')}
                rows={3}
                className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
              />
              <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('whyFailed.sendNote')}</p>
            </div>
          ) : null}

          {state === 'sent' ? (
            <p role="status" className="font-medium text-emerald-600 dark:text-emerald-400">
              {t('whyFailed.sent')}
            </p>
          ) : null}
          {mine ? (
            <div>
              <div className="mb-1 text-xs font-semibold uppercase text-[rgb(var(--c-text-muted))]">
                {t('whyFailed.myReports')}
              </div>
              {mine.length === 0 ? <p>{t('whyFailed.noReports')}</p> : null}
              <ul className="space-y-2">
                {mine.map((one) => (
                  <li key={one.id} className="rounded border border-[rgb(var(--c-border))] px-3 py-2">
                    <div className="break-words font-medium">{one.message}</div>
                    <div className="text-xs text-[rgb(var(--c-text-muted))]">
                      {t(`problemReports.status${String(one.status || 'open').replace(/^./, (c: string) => c.toUpperCase())}`)}
                    </div>
                    {one.reply ? (
                      <div className="mt-1 whitespace-pre-wrap break-words rounded bg-[rgb(var(--c-page))] px-2 py-1">
                        <span className="font-semibold">{t('whyFailed.ownerReply')}: </span>
                        {one.reply}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {mineState === 'failed' ? (
            <p role="alert" className="font-medium text-rose-600 dark:text-rose-400">
              {t('whyFailed.myReportsFailed')}
            </p>
          ) : null}
          {state === 'failed' ? (
            <p role="alert" className="font-medium text-rose-600 dark:text-rose-400">
              {t('whyFailed.sendFailed')}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setOpen(null);
              openHelp('why-failed');
            }}
            className="text-sm font-medium text-[rgb(var(--c-primary))] underline underline-offset-4"
          >
            {t('whyFailed.help')}
          </button>
          <div className="flex gap-2">
            {state === 'sent' && !mine ? (
              <button type="button" onClick={loadMine} disabled={mineState === 'loading'} className={buttonClass('outline', 'px-4')}>
                {t('whyFailed.seeMyReports')}
              </button>
            ) : null}
            {state !== 'sent' && !showForm ? (
              <button type="button" onClick={() => setFormOpen(true)} className={buttonClass('outline', 'px-4')}>
                {t('whyFailed.report')}
              </button>
            ) : null}
            {state !== 'sent' && showForm ? (
              <button
                type="button"
                onClick={send}
                disabled={state === 'sending'}
                className={buttonClass('default', 'px-4')}
              >
                {state === 'sending' ? t('whyFailed.sending') : t('whyFailed.report')}
              </button>
            ) : null}
            <button type="button" onClick={() => setOpen(null)} className={buttonClass('outline', 'px-4')}>
              {t('whyFailed.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhyFailedDialog;
