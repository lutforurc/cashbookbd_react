import React from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import { money } from '../quotation/quotationShared';

type Props = { rows: any[]; fontSize?: number };

/**
 * The Halkhata List on paper, the way the other reports print: the branch's
 * pad, the title, a ruled table of every halkhata (never one screen page),
 * the totals, the foot. Same sheet as HalkhataReportPrint.
 */
const HalkhataListPrint = React.forwardRef<HTMLDivElement, Props>(({ rows, fontSize = 10 }, ref) => {
  const { t } = useTranslation();
  const cell = 'border border-gray-900 px-1.5 py-1';
  const num = `${cell} text-right whitespace-nowrap`;
  const invited = rows.reduce((sum, r) => sum + (Number(r.invited) || 0), 0);
  const due = rows.reduce((sum, r) => sum + (Number(r.due_at_invite) || 0), 0);

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles orientation="portrait" />

      <div className="print-page">
        <PadPrinting />

        <h1 className="mb-2 text-2xl font-bold text-center">{t('halkhata:listTitle')}</h1>

        <table className="w-full border-collapse" style={{ fontSize }}>
          <thead className="bg-gray-100">
            <tr>
              <th className={`${cell} text-right`}>#</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.title')}</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.eventDate')}</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.window')}</th>
              <th className={`${cell} text-right`}>{t('halkhata:col.invited')}</th>
              <th className={`${cell} text-right`}>{t('halkhata:col.dueAtInvite')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, index) => (
              <tr key={r.id} className="avoid-break">
                <td className={`${cell} text-right`}>{index + 1}</td>
                <td className={cell}>
                  {r.title}
                  {r.venue ? ` · ${r.venue}` : ''}
                </td>
                <td className={`${cell} whitespace-nowrap`}>{formatAppDate(r.event_date)}</td>
                <td className={`${cell} whitespace-nowrap`}>
                  {formatAppDate(r.collect_from)} – {formatAppDate(r.collect_to)}
                </td>
                <td className={num}>{Number(r.invited) || 0}</td>
                <td className={num}>{money(r.due_at_invite)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td colSpan={4} className={`${cell} text-right`}>
                {t('halkhata:total')}
              </td>
              <td className={num}>{invited}</td>
              <td className={num}>{money(due)}</td>
            </tr>
          </tfoot>
        </table>

        <PrintFooter fixed fontSize={fontSize} />
      </div>
    </div>
  );
});

HalkhataListPrint.displayName = 'HalkhataListPrint';
export default HalkhataListPrint;
