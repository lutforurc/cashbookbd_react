import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
import React from 'react';
import { FiX } from 'react-icons/fi';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { useTranslation } from 'react-i18next';
import useEscapeClose from '../../utils/utils-functions/useEscapeClose';

interface SmsTemplatePreviewModalProps {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  error: string | null;
  content: string;
  title?: string;
}

const SmsTemplatePreviewModal: React.FC<SmsTemplatePreviewModalProps> = ({
  open,
  onClose,
  loading,
  error,
  content,
  title,
}) => {
  const { t } = useTranslation();
  useEscapeClose(open, onClose);

  if (!open) return null;
  const heading = title ?? t('uiLabel.SMS Preview');

  return (
    <div
      className="fixed inset-0 z-1000 flex items-center justify-center overflow-y-auto bg-slate-900/60 px-4 py-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-3xl flex-col overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{heading}</h3>
          <Button
            type="button"
            onClick={onClose}
            aria-label={t('uiLabel.Close')}
            className={`${ICON_BUTTON_QUIET} rounded-sm border border-[rgb(var(--c-border))]`}
          >
            <FiX className="h-4 w-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-slate-50 px-4 py-8 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              {t('shellUi.smsPreviewLoading')}
            </div>
          ) : error ? (
            <div className="rounded-sm border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-700/50 dark:bg-rose-900/20 dark:text-rose-200">
              {error}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[rgb(var(--c-border))] bg-slate-50 p-4 dark:bg-slate-800">
                <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                  {t('uiLabel.Rendered Message')}
                </div>
                <pre className="whitespace-pre-wrap wrap-break-word font-sans text-sm leading-6 text-slate-700 dark:text-slate-100">
                  {content || t('shellUi.smsNoPreview')}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmsTemplatePreviewModal;
