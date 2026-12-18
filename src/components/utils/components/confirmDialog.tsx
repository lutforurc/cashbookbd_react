import { useEffect, useState } from 'react';
import ConfirmModal from './ConfirmModalProps';
import { translateMessage } from '../../../i18n/translateMessage';

/** Red is the default; a go-ahead such as approving passes its own word and colour. */
type Look = { confirmLabel?: string; className?: string };
type Pending = Look & { message: string; resolve: (ok: boolean) => void };

let open: ((next: Pending) => void) | null = null;

/** window.confirm's shape, drawn by the app's own ConfirmModal: `if (!(await confirmDialog(msg))) return;` */
export const confirmDialog = (message: string, look: Look = {}) =>
  new Promise<boolean>((resolve) => (open ? open({ ...look, message: translateMessage(message), resolve }) : resolve(false)));

/** Mounted once, in App. */
export const ConfirmDialogHost = () => {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    open = (next) =>
      setPending((current) => {
        current?.resolve(false);
        return next;
      });
    return () => {
      open = null;
    };
  }, []);

  const answer = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <ConfirmModal
      show={pending !== null}
      message={pending?.message}
      confirmLabel={pending?.confirmLabel}
      className={pending?.className}
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
    />
  );
};
