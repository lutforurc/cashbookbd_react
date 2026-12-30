import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiMessageSquare, FiX } from 'react-icons/fi';

import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_PAYSLIP_SMS_URL } from '../../../services/apiRoutes';
import { tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Salary Sheet -> SMS (owner, 30 Dec 2026): a payslip text to each employee on
 * the sheet. Shows first how many have a mobile, the text one of them will
 * get, and whether the sheet was sent before -- each SMS is charged, so a
 * second send is asked for in so many words.
 */
const PayslipSmsDialog = ({ row, onClose }: { row: any; onClose: () => void }) => {
  const { t, i18n } = useTranslation();
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const [lang, setLang] = useState<'bn' | 'en'>(i18n.language === 'en' ? 'en' : 'bn');
  const [preview, setPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [again, setAgain] = useState(false);
  const mtmId = row?.main_trx?.mtmId;

  useEffect(() => {
    if (!mtmId) return;
    httpService
      .post(API_HRMS_PAYSLIP_SMS_URL, { mtmId, lang, send: 0 })
      .then((res) => setPreview(res?.data?.data?.data ?? res?.data?.data ?? null))
      .catch((e) => !e?.toastReported && toast.error(e?.response?.data?.message || t('hrmPayslip.previewFailed')));
  }, [mtmId, lang]);

  const send = async () => {
    setBusy(true);
    try {
      const res = await httpService.post(API_HRMS_PAYSLIP_SMS_URL, { mtmId, lang, send: 1, again: again ? 1 : 0 });
      toast.success(res?.data?.message || t('hrmPayslip.sent'));
      onClose();
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmPayslip.sendFailed'));
    } finally {
      setBusy(false);
    }
  };

  const sentBefore = preview?.sent_before;
  const canSend = preview && preview.with_mobile > 0 && (!sentBefore || again) && !busy;

  return (
    <div className="msg-nikosh fixed inset-0 z-[10001] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className={`${CARD} w-full max-w-lg rounded-lg shadow-2xl dark:bg-graydark`}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-3">
          <h3 className="text-lg font-semibold">{t('hrmPayslip.title')}</h3>
          <button type="button" onClick={onClose} title={t('hrmPayslip.close')} className="text-slate-500 hover:text-slate-800">
            <FiX />
          </button>
        </div>
        <div className="space-y-3 px-5 py-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">{t('hrmPayslip.language')}:</span>
            {(['bn', 'en'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} className={tabPill(lang === l)} onClick={() => setLang(l)}>
                <TabLabel>{l === 'bn' ? 'বাংলা' : 'English'}</TabLabel>
              </button>
            ))}
          </div>
          {!preview ? (
            <p className="text-slate-500">{t('hrmPayslip.loading')}</p>
          ) : (
            <>
              <p>
                {t('hrmPayslip.counts', { withMobile: n(preview.with_mobile), employees: n(preview.employees), without: n(preview.without_mobile) })}
              </p>
              <div>
                <div className="mb-1 text-xs text-slate-500">{t('hrmPayslip.sample')}</div>
                <div className="rounded border border-[rgb(var(--c-border))] bg-slate-50 p-3 dark:bg-slate-700/30" data-no-i18n>
                  {preview.sample}
                </div>
              </div>
              {preview.with_mobile === 0 && <p className="text-amber-700 dark:text-amber-300">{t('hrmPayslip.noMobiles')}</p>}
              {sentBefore && (
                <label className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 p-2 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                  <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} className="mt-0.5" />
                  <span>{t('hrmPayslip.sentBefore', { at: n(sentBefore.at), sent: n(sentBefore.sent) })}</span>
                </label>
              )}
              <p className="text-xs text-slate-500">{t('hrmPayslip.cost')}</p>
            </>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
          <button type="button" onClick={onClose} className={buttonClass('default', 'h-9 px-4 text-sm')}>
            {t('hrmPayslip.cancel')}
          </button>
          <button type="button" onClick={send} disabled={!canSend} className={`${buttonClass('primary', 'h-9 px-4 text-sm')} inline-flex items-center gap-2 disabled:opacity-50`}>
            <FiMessageSquare /> {t('hrmPayslip.send', { n: n(preview?.with_mobile ?? 0) })}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PayslipSmsDialog;
