import React, { useEffect, useId, useRef } from "react";
import { FiX } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import useEscapeClose from "../utils-functions/useEscapeClose";
// import { ButtonLoading } from "../../pages/UiElements/CustomButtons";
import { ButtonLoading, DeleteButton } from "../../../pages/UiElements/CustomButtons";


interface ConfirmModalProps {
  show: boolean;
  title?: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  showCancelButton?: boolean;
  loading?: boolean;
  /**
   * Take the confirm button away while the message itself explains why.
   *
   * Separate from `loading`, which means "wait" -- this means "not from here".
   * A dialog whose own text says the thing cannot be done, above a button that
   * still offers to do it, asks the reader to believe the button over the words.
   * The way out is Cancel, which stays live.
   */
  disabled?: boolean;
  className?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  show,
  title,
  message,
  confirmLabel,
  cancelLabel,
  showCancelButton = true,
  loading = false,
  disabled = false,
  className = "",
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Escape is the same as Cancel -- except while the action is running.
  useEscapeClose(show, () => {
    if (!loading) onCancel();
  });

  // Focus lands on the first button (Cancel when there is one), so Enter or
  // Space never confirms by accident and the keyboard starts inside the box.
  useEffect(() => {
    if (show) box.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [show]);

  if (!show) return null;

  return (
    // A dialog has to sit above the cards, not among them. Dark mode used to
    // paint it gray-900 (#111827) on a page of boxdark-2 (#171D25) with no
    // border -- the same colour, so the panel had no edge and its shadow was
    // invisible against the dark behind it.
    //
    // The surfaces now climb: page #171D25, cards #212932, this #313945
    // (graydark), so the dialog is the lightest thing on screen and reads as
    // the nearest. form-strokedark (#3A4451) draws the edge, a heavier and
    // blurred backdrop pushes the page away, and the divider under the title
    // gives the box a structure to be seen by.
    <div className="msg-nikosh fixed inset-0 z-[10001] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-2xl dark:bg-graydark"
      >
        <h3 id={titleId} className="border-b border-[rgb(var(--c-border))] px-5 py-3 text-lg font-semibold text-[rgb(var(--c-text))]">
          {title ?? t("uiLabel.Confirm Action")}
        </h3>

        <div className="px-5 py-4">{message}</div>

        <div className="flex flex-wrap justify-center gap-3 border-t border-[rgb(var(--c-border))] px-5 py-4">
          {showCancelButton ? (
            <ButtonLoading
              onClick={onCancel}
              label={cancelLabel ?? t("common.cancel")}
              variant="outline"
              className="whitespace-nowrap"
              icon={<FiX className="text-lg mr-2" />}
              disabled={loading}
            />
          ) : null}

          <DeleteButton
            label={confirmLabel ?? t("uiLabel.Confirm")}
            onClick={onConfirm}
            loading={loading}
            disabled={loading || disabled}
            // whitespace-nowrap here, the same as the Keep-it button beside
            // it: a three-word label ("Move the guest") was folding onto two
            // lines inside a button sized for one, and a wrapped button
            // reads as a broken one. The dialog grows instead.
            // DeleteButton is white text with no background of its own; a
            // screen that passed no colour got an invisible button. Red unless
            // the screen chose its own background.
            className={`whitespace-nowrap ${/\bbg-/.test(className) ? '' : 'bg-danger hover:opacity-90'} ${className}`}
          />
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
