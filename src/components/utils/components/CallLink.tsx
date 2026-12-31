import type { ReactNode } from 'react';
import { toast } from 'react-toastify';
import i18n from '../../../i18n';
import { confirmDialog } from './confirmDialog';

/**
 * A phone number you can act on, without the browser's own box.
 *
 * A bare tel: link on a computer opens Chrome's "Open app?" box, which looks
 * like nothing else in the app (owner, 1 Jan 2027) -- and no page can stop it
 * once tel: is followed. So on a computer the app's own dialog shows the
 * number and copies it; on a phone (touch screen) the tap dials, which a
 * phone does with no box at all.
 */
const isPhone = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

const CallLink = ({ phone, className, title, children }: { phone: string; className?: string; title?: string; children: ReactNode }) => {
  const digits = String(phone ?? '').replace(/[^\d+]/g, '');
  return (
    <a
      href={`tel:${digits}`}
      title={title}
      className={className}
      onClick={async (event) => {
        if (isPhone()) return;
        event.preventDefault();
        if (!(await confirmDialog(i18n.t('callLink.ask', { number: phone }), { confirmLabel: i18n.t('callLink.copy') }))) return;
        try {
          await navigator.clipboard.writeText(digits);
          toast.success(i18n.t('callLink.copied', { number: phone }));
        } catch {
          toast.info(phone);
        }
      }}
    >
      {children}
    </a>
  );
};

export default CallLink;
