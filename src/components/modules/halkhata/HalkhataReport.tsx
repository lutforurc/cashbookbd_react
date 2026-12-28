import { useEffect, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { PrintButton } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_HALKHATA_URL } from '../../services/apiRoutes';
import { day, failToast, money, unwrap } from '../quotation/quotationShared';
import { tableHead, tableRow, tableWrap, td, th } from './HalkhataList';
import { PagerBar, usePaged } from './HalkhataPager';
import HalkhataReportPrint from './HalkhataReportPrint';
import { useSavedPaper } from '../../utils/print-designer/useSavedPaper';
import { halkhataRows } from '../../utils/print-designer/papers/halkhataPapers';
import { formatAppDate } from '../../utils/utils-functions/appDate';

/** Halkhata Report: what each invited party owed then, paid in the window, and owes now. */
const HalkhataReport = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    httpService
      .get(`${API_HALKHATA_URL}/${id}/report`)
      .then((res) => setData(unwrap(res)))
      .catch((error) => failToast(error, t('halkhata:loadFailed')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const c = data?.campaign;
  const s = data?.summary;
  const rows: any[] = data?.rows ?? [];
  // Pages for the screen only; the cards and the Total row are always over every party.
  const pager = usePaged(rows);
  // The paper (HalkhataReportPrint) carries every party, whatever page the screen is on.
  const printRef = useRef<HTMLDivElement>(null);
  const handleOldPrint = useReactToPrint({ contentRef: printRef, documentTitle: t('halkhata:reportTitle') });
  // The branch's saved Paper Layout (`halkhata_report`) when there is one, else the sheet above.
  const { printPaper, paper } = useSavedPaper('halkhata_report', t('halkhata:reportTitle'));
  const handlePrint = () =>
    printPaper({
      fallback: () => handleOldPrint(),
      build: () => {
        const windowText = c ? `${formatAppDate(c.collect_from)} – ${formatAppDate(c.collect_to)}` : '';
        return {
          basic: {
            hk_report_title: t('halkhata:reportTitle'),
            hk_subtitle: c ? [c.title, c.venue, formatAppDate(c.event_date), t('halkhata:windowLine', { from: formatAppDate(c.collect_from), to: formatAppDate(c.collect_to) })].filter(Boolean).join(' · ') : '',
            hk_name: c?.title ?? '',
            hk_venue: c?.venue ?? '',
            hk_event_date: c ? formatAppDate(c.event_date) : '',
            hk_window: windowText,
            hk_invited: String(s?.invited ?? 0),
            hk_paid_parties: String(s?.paid_parties ?? 0),
            hk_settled_parties: String(s?.settled_parties ?? 0),
            hk_percent: `${s?.percent ?? 0}%`,
            line_count: rows.length,
          },
          products: halkhataRows(
            rows.map((r) => ({
              party: r.settled ? `${r.party_name} (${t('halkhata:settled')})` : r.party_name,
              mobile: r.mobile ?? '',
              due_at_invite: Number(r.due_at_invite) || 0,
              collected: Number(r.collected) || 0,
              due_now: Number(r.due_now) || 0,
              percent: `${r.percent}%`,
            })),
          ),
        };
      },
    });

  const card = (label: string, value: string) => (
    <div className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] p-3">
      <div className="text-xs text-[rgb(var(--c-text-muted))]">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );

  return (
    <div className="pb-6">
      <HelmetTitle title={t('halkhata:reportTitle')} />

      {c && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2 text-sm">
          <div>
            <span className="font-semibold">{c.title}</span> · {day(c.event_date)}
            <span className="block text-xs text-[rgb(var(--c-text-muted))]">
              {t('halkhata:windowLine', { from: day(c.collect_from), to: day(c.collect_to) })}
            </span>
          </div>
          <PrintButton onClick={() => handlePrint()} label={t('halkhata:print')} className="mr-0" disabled={!data} />
        </div>
      )}

      {s && (
        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
          {card(t('halkhata:sum.invited'), `${s.invited}`)}
          {card(t('halkhata:sum.paidParties'), `${s.paid_parties} / ${s.settled_parties}`)}
          {card(t('halkhata:sum.dueAtInvite'), money(s.due_at_invite))}
          {card(t('halkhata:sum.collected'), `${money(s.collected)} (${s.percent}%)`)}
        </div>
      )}

      <div className={tableWrap}>
        <table className="w-full text-sm text-left">
          <thead className={tableHead}>
            <tr>
              <th className={`${th} text-right`}>#</th>
              <th className={th}>{t('halkhata:col.party')}</th>
              <th className={th}>{t('halkhata:col.mobile')}</th>
              <th className={`${th} text-right`}>{t('halkhata:col.dueAtInvite')}</th>
              <th className={`${th} text-right`}>{t('halkhata:col.collected')}</th>
              <th className={`${th} text-right`}>{t('halkhata:col.dueNow')}</th>
              <th className={`${th} text-right`}>%</th>
            </tr>
          </thead>
          <tbody>
            {pager.rows.map((r, index) => (
              <tr key={r.coa4_id} className={tableRow}>
                <td className={`${td} text-right text-[rgb(var(--c-text-muted))]`}>{pager.offset + index + 1}</td>
                <td className={td}>
                  {r.party_name}
                  {r.settled ? <span className="ml-2 rounded bg-green-100 px-1.5 text-xs text-green-800">{t('halkhata:settled')}</span> : null}
                </td>
                <td className={`${td} whitespace-nowrap`}>{r.mobile}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{money(r.due_at_invite)}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{money(r.collected)}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{money(r.due_now)}</td>
                <td className={`${td} text-right`}>{r.percent}%</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className={tableRow}>
                <td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('halkhata:loading') : t('halkhata:nobodyInvited')}
                </td>
              </tr>
            )}
          </tbody>
          {s && rows.length > 0 && (
            <tfoot className={tableHead}>
              <tr>
                <td className={`${th}`} colSpan={3}>{t('halkhata:total')}</td>
                <td className={`${th} text-right`}>{money(s.due_at_invite)}</td>
                <td className={`${th} text-right`}>{money(s.collected)}</td>
                <td className={`${th} text-right`}>{money(s.due_now)}</td>
                <td className={`${th} text-right`}>{s.percent}%</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {rows.length > 0 && <PagerBar pager={pager}>{t('halkhata:partiesCount', { total: rows.length })}</PagerBar>}
      <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t('halkhata:reportNote')}</p>

      <div className="hidden">
        <HalkhataReportPrint ref={printRef} data={data} />
      </div>
      {paper}
    </div>
  );
};

export default HalkhataReport;
