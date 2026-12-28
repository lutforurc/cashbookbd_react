import React from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import { money } from '../quotation/quotationShared';

type Props = { campaign: any; rows: any[]; fontSize?: number };

/** A party's invitation in words: SMS count, WhatsApp, or not invited. Shared with the saved paper. */
export const inviteStatus = (r: any, t: (key: string, opts?: any) => string) =>
  r.invited
    ? [r.sms_count > 0 ? t('halkhata:smsSent', { count: r.sms_count }) : '', r.whatsapp_at ? t('halkhata:whatsappOpened') : '']
        .filter(Boolean)
        .join(', ')
    : t('halkhata:notInvited');

/**
 * The invitation list on paper, the way the other reports print: the branch's
 * pad, the title and the halkhata, a ruled table of every party the search and
 * filter keep (never one screen page), the total due, the foot.
 */
const HalkhataInvitePrint = React.forwardRef<HTMLDivElement, Props>(({ campaign, rows, fontSize = 10 }, ref) => {
  const { t } = useTranslation();
  const cell = 'border border-gray-900 px-1.5 py-1';
  const num = `${cell} text-right whitespace-nowrap`;
  const due = rows.reduce((sum, r) => sum + (Number(r.due) || 0), 0);
  const status = (r: any) => inviteStatus(r, t);

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles orientation="portrait" />

      <div className="print-page">
        <PadPrinting />

        <div className="mb-2">
          <h1 className="text-2xl font-bold text-center">{t('halkhata:inviteTitle')}</h1>
          {campaign && (
            <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
              <div>
                <span className="font-semibold">{t('halkhata:col.title')}:</span> {campaign.title}
                {campaign.venue ? ` · ${campaign.venue}` : ''}
              </div>
              <div className="text-right">
                <span className="font-semibold">{t('halkhata:col.eventDate')}:</span> {formatAppDate(campaign.event_date)}
              </div>
              <div className="col-span-2">{t('halkhata:candidatesHint', { min: money(campaign.min_due) })}</div>
            </div>
          )}
        </div>

        <table className="w-full border-collapse" style={{ fontSize }}>
          <thead className="bg-gray-100">
            <tr>
              <th className={`${cell} text-right`}>#</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.party')}</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.mobile')}</th>
              <th className={`${cell} text-right`}>{t('halkhata:col.due')}</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.status')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, index) => (
              <tr key={r.coa4_id} className="avoid-break">
                <td className={`${cell} text-right`}>{index + 1}</td>
                <td className={cell}>{r.party_name}</td>
                <td className={`${cell} whitespace-nowrap`}>{r.mobile || t('halkhata:noMobile')}</td>
                <td className={num}>{money(r.due)}</td>
                <td className={cell}>{status(r)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td colSpan={3} className={`${cell} text-right`}>
                {t('halkhata:total')}
              </td>
              <td className={num}>{money(due)}</td>
              <td className={cell}>{t('halkhata:partiesCount', { total: rows.length })}</td>
            </tr>
          </tfoot>
        </table>

        <PrintFooter fixed fontSize={fontSize} />
      </div>
    </div>
  );
});

HalkhataInvitePrint.displayName = 'HalkhataInvitePrint';
export default HalkhataInvitePrint;
