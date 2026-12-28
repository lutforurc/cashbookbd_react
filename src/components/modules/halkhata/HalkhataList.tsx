import { useEffect, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiBarChart2, FiEdit, FiPlus, FiSend, FiTrash2 } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading, PrintButton } from '../../../pages/UiElements/CustomButtons';
import { confirmDialog } from '../../utils/components/confirmDialog';
import { hasPermission } from '../../utils/permissionChecker';
import httpService from '../../services/httpService';
import { API_HALKHATA_URL } from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import { day, failToast, money, unwrap } from '../quotation/quotationShared';
import { PagerBar, usePaged } from './HalkhataPager';
import HalkhataListPrint from './HalkhataListPrint';
import { useSavedPaper } from '../../utils/print-designer/useSavedPaper';
import { halkhataRows } from '../../utils/print-designer/papers/halkhataPapers';
import { formatAppDate } from '../../utils/utils-functions/appDate';

export const th = 'px-3 py-2 font-medium whitespace-nowrap';
export const td = 'px-3 py-2 align-top text-[rgb(var(--c-text))]';
export const tableWrap = 'overflow-x-auto rounded-md border border-[rgb(var(--c-border))]';
export const tableHead = 'bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]';
export const tableRow = 'border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]';
const iconBtn = 'rounded p-1.5 hover:bg-[rgb(var(--c-primary)/0.1)]';

/** Halkhata List: every halkhata of the branch, latest event first. */
const HalkhataList = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  const [rows, setRows] = useState<any[]>([]);
  const pager = usePaged(rows);
  // The paper (HalkhataListPrint) carries every halkhata, whatever page the screen is on.
  const printRef = useRef<HTMLDivElement>(null);
  const handleOldPrint = useReactToPrint({ contentRef: printRef, documentTitle: t('halkhata:listTitle') });
  // The branch's saved Paper Layout (`halkhata_list`) when there is one, else the sheet above.
  const { printPaper, paper } = useSavedPaper('halkhata_list', t('halkhata:listTitle'));
  const handlePrint = () =>
    printPaper({
      fallback: () => handleOldPrint(),
      build: () => ({
        basic: { hk_report_title: t('halkhata:listTitle'), hk_subtitle: '', line_count: rows.length },
        products: halkhataRows(
          rows.map((r) => ({
            title: r.title,
            venue: r.venue ?? '',
            event_date: formatAppDate(r.event_date),
            window: `${formatAppDate(r.collect_from)} – ${formatAppDate(r.collect_to)}`,
            invited: Number(r.invited) || 0,
            due_at_invite: Number(r.due_at_invite) || 0,
          })),
        ),
      }),
    });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = unwrap(await httpService.get(`${API_HALKHATA_URL}/list`));
      setRows(Array.isArray(data) ? data : []);
    } catch (error) {
      failToast(error, t('halkhata:loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = async (row: any) => {
    if (!(await confirmDialog(t('halkhata:deleteConfirm', { title: row.title })))) return;
    try {
      unwrap(await httpService.post(`${API_HALKHATA_URL}/delete/${row.id}`, {}));
      toast.success(t('halkhata:deleted'));
      void load();
    } catch (error) {
      failToast(error, t('halkhata:saveFailed'));
    }
  };

  const go = (route: string, id: number) => navigate(route.replace(':id', String(id)));

  return (
    <div className="pb-6">
      <HelmetTitle title={t('halkhata:listTitle')} />

      <div className="mb-3 flex justify-end gap-2">
        <PrintButton onClick={() => handlePrint()} label={t('halkhata:print')} className="mr-0" disabled={rows.length === 0} />
        {hasPermission(permissions, 'halkhata.manage') && (
          <ButtonLoading
            onClick={() => navigate(routes.halkhata_new)}
            buttonLoading={false}
            label={t('halkhata:newHalkhata')}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
        )}
      </div>

      <div className={tableWrap}>
        <table className="w-full text-sm text-left">
          <thead className={tableHead}>
            <tr>
              <th className={`${th} text-right`}>#</th>
              <th className={th}>{t('halkhata:col.title')}</th>
              <th className={th}>{t('halkhata:col.eventDate')}</th>
              <th className={th}>{t('halkhata:col.window')}</th>
              <th className={`${th} text-right`}>{t('halkhata:col.invited')}</th>
              <th className={`${th} text-right`}>{t('halkhata:col.dueAtInvite')}</th>
              <th className={th}>{t('halkhata:col.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {pager.rows.map((row, index) => (
              <tr key={row.id} className={tableRow}>
                <td className={`${td} text-right text-[rgb(var(--c-text-muted))]`}>{pager.offset + index + 1}</td>
                <td className={`${td} font-medium`}>
                  {row.title}
                  {row.venue ? <span className="block text-xs text-[rgb(var(--c-text-muted))]">{row.venue}</span> : null}
                </td>
                <td className={`${td} whitespace-nowrap`}>{day(row.event_date)}</td>
                <td className={`${td} whitespace-nowrap`}>
                  {day(row.collect_from)} – {day(row.collect_to)}
                </td>
                <td className={`${td} text-right`}>{Number(row.invited) || 0}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{money(row.due_at_invite)}</td>
                <td className={`${td} whitespace-nowrap`}>
                  {hasPermission(permissions, 'halkhata.send') && (
                    <button type="button" title={t('halkhata:invite')} className={iconBtn} onClick={() => go(routes.halkhata_invite, row.id)}>
                      <FiSend />
                    </button>
                  )}
                  <button type="button" title={t('halkhata:report')} className={iconBtn} onClick={() => go(routes.halkhata_report, row.id)}>
                    <FiBarChart2 />
                  </button>
                  {hasPermission(permissions, 'halkhata.manage') && (
                    <>
                      <button type="button" title={t('halkhata:edit')} className={iconBtn} onClick={() => go(routes.halkhata_edit, row.id)}>
                        <FiEdit />
                      </button>
                      <button type="button" title={t('halkhata:delete')} className={`${iconBtn} text-red-600`} onClick={() => void remove(row)}>
                        <FiTrash2 />
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className={tableRow}>
                <td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('halkhata:loading') : t('halkhata:none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > 0 && <PagerBar pager={pager}>{t('halkhata:halkhataCount', { total: rows.length })}</PagerBar>}

      <div className="hidden">
        <HalkhataListPrint ref={printRef} rows={rows} />
      </div>
      {paper}
    </div>
  );
};

export default HalkhataList;
