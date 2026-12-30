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

/**
 * One sentence, one toast. A refusal is often said twice -- by the interceptor
 * in httpService and again by the screen that made the call -- so a sentence
 * still on screen is not shown a second time, whatever kind of toast it is.
 */
const shown = new Map<string, any>();

const once = (content: any, options: any, show: () => any) => {
  if (typeof content !== 'string') return show();

  const text = content.trim();
  const last = shown.get(text);
  if (last !== undefined && toast.isActive(last)) return last;

  // A toast held back by its own toastId was never read, so it does not count.
  const heldBack = options?.toastId !== undefined && toast.isActive(options.toastId);
  const id = show();
  if (!heldBack) shown.set(text, id);
  return id;
};

/**
 * Which icon a sentence deserves, whatever kind of toast it was handed to.
 *
 * ⚠️ AN EMPTY RESULT IS NOT A FAILURE. The server answers "No festival bonus
 * records were found for the selected year and branch." through the same
 * not-found path as a real refusal, and every screen shows that with
 * toast.error -- a red cross and a "Why did this fail?" button over a report
 * that simply has nothing in it. Such a sentence is information (or, for a
 * missing account the screen needs, a warning), so it is shown as one. A
 * refusal about permission, sign-in or the connection stays an error.
 *
 * The opposite slip -- a failure handed to toast.success -- goes to error.
 */
const STILL_AN_ERROR = /permission|not allowed|access|sign ?in|log ?in|session|token|internet|connection|network|server|অনুমতি|প্রবেশাধিকার|সাইন ইন|লগ ইন|সেশন|ইন্টারনেট|সংযোগ|সার্ভার/i;

export const noticeKind = (text: string): 'info' | 'warning' | null => {
  const s = String(text || '').trim();
  if (!s || STILL_AN_ERROR.test(s)) return null;
  if (/^there (is|are) no\b/i.test(s)) return 'warning';
  if (/^(no|nothing)\b/i.test(s)) return 'info';
  if (/\bnot found for (the )?(selected|given|specified)\b/i.test(s)) return 'info';
  if (/^(এখনো )?কোনো[^।!?]*(পাওয়া যায়নি|নেই)[।!]?$/.test(s)) return 'info';
  if (/^(কিছু নেই|দেখানোর কিছু নেই|প্রিন্ট করার কিছু নেই)/.test(s)) return 'info';
  return null;
};

const looksLikeFailure = (text: string): boolean =>
  /^(something went wrong|failed\b|could ?n[o']t\b|unable to\b)/i.test(String(text || '').trim())
  || /^(কিছু একটা সমস্যা|[^।]*ব্যর্থ হয়েছে)/.test(String(text || '').trim());

let installed = false;

export const installRefusalToast = (): void => {
  if (installed) return;
  installed = true;

  const original = toast.error.bind(toast);

  const showError = (content: any, options?: any) => {
    if (typeof content === 'string') {
      const kind = noticeKind(content);
      if (kind) return (toast as any)[kind](content, options);

      const entry = findRefusal(content);

      if (entry) {
        // The corner toast closes in 1.5 s; reading a button takes longer.
        return original(<RefusalToast text={content} entry={entry} />, { autoClose: 8000, ...options });
      }
    }

    return original(typeof content === 'string' ? translateMessage(content) : content, options);
  };

  (toast as any).error = (content: any, options?: any) =>
    once(content, options, () => showError(content, options));

  // Every other kind of toast says its sentence in the screen's language too (the refusal toast above
  // looks its sentence up as the server wrote it, then shows it translated).
  for (const kind of ['success', 'info', 'warning', 'warn'] as const) {
    const wrapped = (toast as any)[kind]?.bind(toast);
    if (!wrapped) continue;
    const show = (content: any, options?: any) =>
      kind === 'success' && typeof content === 'string' && looksLikeFailure(content)
        ? (toast as any).error(content, options)
        : wrapped(typeof content === 'string' ? translateMessage(content) : content, options);
    // Two saves in a row are two successes, and each is worth saying.
    (toast as any)[kind] =
      kind === 'success'
        ? show
        : (content: any, options?: any) => once(content, options, () => show(content, options));
  }
};

installRefusalToast();

/** For a screen that shows a refusal inline instead of as a toast. */
export const openWhyFailed = (message: string): void => {
  window.dispatchEvent(
    new CustomEvent<WhyFailedOpen>(WHY_FAILED_EVENT, { detail: { message, entry: findRefusal(message) } }),
  );
};
