import { useEffect, useMemo, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { FiSend } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading, PrintButton } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import { confirmDialog } from '../../utils/components/confirmDialog';
import httpService from '../../services/httpService';
import { API_HALKHATA_URL } from '../../services/apiRoutes';
import { day, failToast, money, unwrap } from '../quotation/quotationShared';
import { renderMessage, smsParts } from './HalkhataForm';
import { tableHead, tableRow, tableWrap, td, th } from './HalkhataList';
import { PagerBar, usePaged } from './HalkhataPager';
import HalkhataInvitePrint, { inviteStatus } from './HalkhataInvitePrint';
import { useSavedPaper } from '../../utils/print-designer/useSavedPaper';
import { halkhataRows } from '../../utils/print-designer/papers/halkhataPapers';
import { formatAppDate } from '../../utils/utils-functions/appDate';

/** The server takes at most 50 a request; a bigger choice goes in turns. */
const BATCH = 50;

/** 01XXXXXXXXX -> 8801XXXXXXXXX, the form wa.me wants. */
const waNumber = (mobile: string) => {
  const digits = String(mobile || '').replace(/\D+/g, '');
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  return digits;
};

/** Invite: everyone owing at least the halkhata's minimum, to pick and send to. */
const HalkhataInvite = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const [campaign, setCampaign] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [onlyNew, setOnlyNew] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [c, list] = await Promise.all([
        httpService.get(`${API_HALKHATA_URL}/show/${id}`),
        httpService.get(`${API_HALKHATA_URL}/${id}/candidates`),
      ]);
      setCampaign(unwrap(c));
      setRows(unwrap(list) ?? []);
    } catch (error) {
      failToast(error, t('halkhata:loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) => (!onlyNew || !r.invited) && (!q || String(r.party_name).toLowerCase().includes(q) || String(r.mobile ?? '').includes(q)),
    );
  }, [rows, search, onlyNew]);

  // A new search or filter starts on page 1. "Select all" below still covers every match, not one page.
  const pager = usePaged(filtered, [search, onlyNew]);
  // The paper (HalkhataInvitePrint) carries every party the search and filter keep, not one screen page.
  const printRef = useRef<HTMLDivElement>(null);
  const handleOldPrint = useReactToPrint({ contentRef: printRef, documentTitle: t('halkhata:inviteTitle') });
  // The branch's saved Paper Layout (`halkhata_invite`) when there is one, else the sheet above.
  const { printPaper, paper } = useSavedPaper('halkhata_invite', t('halkhata:inviteTitle'));
  const handlePrint = () =>
    printPaper({
      fallback: () => handleOldPrint(),
      build: () => ({
        basic: {
          hk_report_title: t('halkhata:inviteTitle'),
          hk_subtitle: campaign ? [campaign.title, campaign.venue, formatAppDate(campaign.event_date)].filter(Boolean).join(' · ') : '',
          hk_name: campaign?.title ?? '',
          hk_venue: campaign?.venue ?? '',
          hk_event_date: campaign ? formatAppDate(campaign.event_date) : '',
          hk_min_due: Number(campaign?.min_due) || 0,
          line_count: filtered.length,
        },
        products: halkhataRows(
          filtered.map((r) => ({
            party: r.party_name,
            mobile: r.mobile || t('halkhata:noMobile'),
            due: Number(r.due) || 0,
            status: inviteStatus(r, t),
          })),
        ),
      }),
    });

  const allChosen = filtered.length > 0 && filtered.every((r) => selected.has(r.coa4_id));
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      filtered.forEach((r) => (allChosen ? next.delete(r.coa4_id) : next.add(r.coa4_id)));
      return next;
    });
  const toggle = (coa4: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(coa4) ? next.delete(coa4) : next.add(coa4);
      return next;
    });

  const sample = (row: any) =>
    renderMessage(campaign?.message ?? '', {
      party_name: row?.party_name ?? '',
      due: money(row?.due).replace(/\.00$/, ''),
      event_date: day(campaign?.event_date),
      venue: campaign?.venue ?? '',
    });

  const chosen = rows.filter((r) => selected.has(r.coa4_id));
  const withMobile = chosen.filter((r) => String(r.mobile ?? '').trim() !== '');
  const totalParts = withMobile.reduce((sum, r) => sum + smsParts(sample(r)), 0);

  const sendSms = async () => {
    if (withMobile.length === 0) {
      toast.error(t('halkhata:noneWithMobile'));
      return;
    }
    const ok = await confirmDialog(
      t('halkhata:sendConfirm', { count: withMobile.length, parts: totalParts, skipped: chosen.length - withMobile.length }),
    );
    if (!ok) return;

    const ids = withMobile.map((r) => r.coa4_id);
    let sent = 0;
    setProgress({ done: 0, total: ids.length });
    try {
      for (let i = 0; i < ids.length; i += BATCH) {
        const result = unwrap(
          await httpService.post(`${API_HALKHATA_URL}/${id}/invite`, { channel: 'sms', coa4_ids: ids.slice(i, i + BATCH) }),
        );
        sent += (result ?? []).filter((r: any) => r.status === 'sent').length;
        setProgress({ done: Math.min(i + BATCH, ids.length), total: ids.length });
      }
      toast.success(t('halkhata:sentCount', { count: sent }));
      setSelected(new Set());
    } catch (error) {
      failToast(error, t('halkhata:sendFailed'));
    } finally {
      setProgress(null);
      void load();
    }
  };

  const whatsapp = async (row: any) => {
    // Opened before the request: a window opened after an await is blocked as a pop-up.
    const win = window.open('', '_blank');
    try {
      const [result] = unwrap(await httpService.post(`${API_HALKHATA_URL}/${id}/invite`, { channel: 'whatsapp', coa4_ids: [row.coa4_id] })) ?? [];
      const url = `https://wa.me/${waNumber(row.mobile)}?text=${encodeURIComponent(result?.message ?? sample(row))}`;
      if (win) win.location.href = url;
      else window.location.href = url;
      setRows((prev) => prev.map((r) => (r.coa4_id === row.coa4_id ? { ...r, invited: true, whatsapp_at: dayjs().format() } : r)));
    } catch (error) {
      win?.close();
      failToast(error, t('halkhata:sendFailed'));
    }
  };

  return (
    <div className="pb-6">
      <HelmetTitle title={t('halkhata:inviteTitle')} />

      {campaign && (
        <div className="mb-3 text-sm">
          <span className="font-semibold">{campaign.title}</span> · {day(campaign.event_date)}
          {campaign.venue ? ` · ${campaign.venue}` : ''}
          <span className="block text-xs text-[rgb(var(--c-text-muted))]">
            {t('halkhata:candidatesHint', { min: money(campaign.min_due) })}
          </span>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-full md:w-72">
          <InputElement id="hkSearch" name="search" label={t('halkhata:search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
          {t('halkhata:onlyNotInvited')}
        </label>
        <ButtonLoading
          onClick={() => void sendSms()}
          buttonLoading={Boolean(progress)}
          disabled={chosen.length === 0}
          label={progress ? t('halkhata:sending', progress) : t('halkhata:sendSms', { count: withMobile.length, parts: totalParts })}
          variant="primary"
          className="whitespace-nowrap mr-0"
          icon={<FiSend className="text-lg" />}
        />
        <PrintButton onClick={() => handlePrint()} label={t('halkhata:print')} className="mr-0" disabled={filtered.length === 0} />
      </div>

      <div className={tableWrap}>
        <table className="w-full text-sm text-left">
          <thead className={tableHead}>
            <tr>
              <th className={th}>
                <input type="checkbox" checked={allChosen} onChange={toggleAll} aria-label={t('halkhata:selectAll')} />
              </th>
              <th className={`${th} text-right`}>#</th>
              <th className={th}>{t('halkhata:col.party')}</th>
              <th className={th}>{t('halkhata:col.mobile')}</th>
              <th className={`${th} text-right`}>{t('halkhata:col.due')}</th>
              <th className={th}>{t('halkhata:col.status')}</th>
              <th className={th}>WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {pager.rows.map((row, index) => (
              <tr key={row.coa4_id} className={tableRow}>
                <td className={td}>
                  <input type="checkbox" checked={selected.has(row.coa4_id)} onChange={() => toggle(row.coa4_id)} aria-label={row.party_name} />
                </td>
                <td className={`${td} text-right text-[rgb(var(--c-text-muted))]`}>{pager.offset + index + 1}</td>
                <td className={td}>{row.party_name}</td>
                <td className={`${td} whitespace-nowrap`}>{row.mobile || <span className="text-red-600">{t('halkhata:noMobile')}</span>}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{money(row.due)}</td>
                <td className={`${td} text-xs`}>
                  {row.invited ? (
                    <>
                      {row.sms_count > 0 && <span className="block">{t('halkhata:smsSent', { count: row.sms_count })}</span>}
                      {row.whatsapp_at && <span className="block">{t('halkhata:whatsappOpened')}</span>}
                    </>
                  ) : (
                    <span className="text-[rgb(var(--c-text-muted))]">{t('halkhata:notInvited')}</span>
                  )}
                </td>
                <td className={td}>
                  {row.mobile ? (
                    <button type="button" title={t('halkhata:openWhatsapp')} className="rounded p-1.5 text-green-600 hover:bg-green-50" onClick={() => void whatsapp(row)}>
                      <FaWhatsapp className="text-lg" />
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr className={tableRow}>
                <td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('halkhata:loading') : t('halkhata:noCandidates')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <PagerBar pager={pager}>{t('halkhata:countLine', { total: filtered.length, chosen: chosen.length })}</PagerBar>

      <div className="hidden">
        <HalkhataInvitePrint ref={printRef} campaign={campaign} rows={filtered} />
      </div>
      {paper}
    </div>
  );
};

export default HalkhataInvite;
