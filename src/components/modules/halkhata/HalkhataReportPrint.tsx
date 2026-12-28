import React from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import { money } from '../quotation/quotationShared';

type Props = { data: any; fontSize?: number };

/**
 * The Halkhata Report on paper, laid out the way the other reports print: the
 * branch's pad at the top, the title and the halkhata, the summary, a ruled
 * table of every invited party (never one screen page), the totals, the foot.
 */
const HalkhataReportPrint = React.forwardRef<HTMLDivElement, Props>(({ data, fontSize = 10 }, ref) => {
  const { t } = useTranslation();
  const c = data?.campaign;
  const s = data?.summary;
  const rows: any[] = data?.rows ?? [];
  const cell = 'border border-gray-900 px-1.5 py-1';
  const num = `${cell} text-right whitespace-nowrap`;

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles orientation="portrait" />

      <div className="print-page">
        <PadPrinting />

        <div className="mb-2">
          <h1 className="text-2xl font-bold text-center">{t('halkhata:reportTitle')}</h1>
          {c && (
            <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
              <div>
                <span className="font-semibold">{t('halkhata:col.title')}:</span> {c.title}
                {c.venue ? ` · ${c.venue}` : ''}
              </div>
              <div className="text-right">
                <span className="font-semibold">{t('halkhata:col.eventDate')}:</span> {formatAppDate(c.event_date)}
              </div>
              <div>
                <span className="font-semibold">{t('halkhata:col.window')}:</span> {formatAppDate(c.collect_from)} – {formatAppDate(c.collect_to)}
              </div>
              {s && (
                <div className="text-right">
                  <span className="font-semibold">{t('halkhata:sum.paidParties')}:</span> {s.paid_parties} / {s.settled_parties} ·{' '}
                  <span className="font-semibold">{t('halkhata:sum.invited')}:</span> {s.invited}
                </div>
              )}
            </div>
          )}
        </div>

        <table className="w-full border-collapse" style={{ fontSize }}>
          <thead className="bg-gray-100">
            <tr>
              <th className={`${cell} text-right`}>#</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.party')}</th>
              <th className={`${cell} text-left`}>{t('halkhata:col.mobile')}</th>
              <th className={`${cell} text-right`}>{t('halkhata:col.dueAtInvite')}</th>
              <th className={`${cell} text-right`}>{t('halkhata:col.collected')}</th>
              <th className={`${cell} text-right`}>{t('halkhata:col.dueNow')}</th>
              <th className={`${cell} text-right`}>%</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, index) => (
              <tr key={r.coa4_id} className="avoid-break">
                <td className={`${cell} text-right`}>{index + 1}</td>
                <td className={cell}>
                  {r.party_name}
                  {r.settled ? ` (${t('halkhata:settled')})` : ''}
                </td>
                <td className={`${cell} whitespace-nowrap`}>{r.mobile}</td>
                <td className={num}>{money(r.due_at_invite)}</td>
                <td className={num}>{money(r.collected)}</td>
                <td className={num}>{money(r.due_now)}</td>
                <td className={num}>{r.percent}%</td>
              </tr>
            ))}
          </tbody>
          {s && (
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={3} className={`${cell} text-right`}>
                  {t('halkhata:total')}
                </td>
                <td className={num}>{money(s.due_at_invite)}</td>
                <td className={num}>{money(s.collected)}</td>
                <td className={num}>{money(s.due_now)}</td>
                <td className={num}>{s.percent}%</td>
              </tr>
            </tfoot>
          )}
        </table>

        <p className="mt-2 text-xs">{t('halkhata:reportNote')}</p>

        <PrintFooter fixed fontSize={fontSize} />
      </div>
    </div>
  );
});

HalkhataReportPrint.displayName = 'HalkhataReportPrint';
export default HalkhataReportPrint;
