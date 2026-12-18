import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { findRefusal, type RefusalEntry } from './refusalContext';
import { translateMessage } from '../../i18n/translateMessage';

/**
 * The one place the "Why did this fail?" button is added.
 *
 * Every screen shows a refusal with toast.error(<server sentence>). Rather than
 * edit hundreds of screens, toast.error itself is wrapped once: when the text
 * is the sentence of a refusal the interceptor has just seen, the toast carries
 * the sentence plus a button, and the button opens the dialog (mounted in the
 * layout, see WhyFailedDialog). Any other toast is passed through untouched.
 */
export const WHY_FAILED_EVENT = 'why-failed:open';

export type WhyFailedOpen = { message: string; entry: RefusalEntry | null };

const RefusalToast = ({ text, entry }: { text: string; entry: RefusalEntry }) => {
  const { t } = useTranslation();

  return (
    <div>
      <div>{translateMessage(text)}</div>
      <button
        type="button"
        className="mt-1 text-xs font-semibold underline underline-offset-2"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent<WhyFailedOpen>(WHY_FAILED_EVENT, { detail: { message: entry.message, entry } }),
          )
        }
      >
        {t('whyFailed.button')}
      </button>
    </div>
  );
};

let installed = false;

export const installRefusalToast = (): void => {
  if (installed) return;
  installed = true;

  const original = toast.error.bind(toast);

  (toast as any).error = (content: any, options?: any) => {
    if (typeof content === 'string') {
      const entry = findRefusal(content);

      if (entry) {
        // The corner toast closes in 1.5 s; reading a button takes longer.
        return original(<RefusalToast text={content} entry={entry} />, { autoClose: 8000, ...options });
      }
    }

    return original(typeof content === 'string' ? translateMessage(content) : content, options);
  };

  // Every other kind of toast says its sentence in the screen's language too (the refusal toast above
  // looks its sentence up as the server wrote it, then shows it translated).
  for (const kind of ['success', 'info', 'warning', 'warn'] as const) {
    const wrapped = (toast as any)[kind]?.bind(toast);
    if (!wrapped) continue;
    (toast as any)[kind] = (content: any, options?: any) =>
      wrapped(typeof content === 'string' ? translateMessage(content) : content, options);
  }
};

installRefusalToast();

/** For a screen that shows a refusal inline instead of as a toast. */
export const openWhyFailed = (message: string): void => {
  window.dispatchEvent(
    new CustomEvent<WhyFailedOpen>(WHY_FAILED_EVENT, { detail: { message, entry: findRefusal(message) } }),
  );
};
