import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { FiCheckSquare, FiX } from 'react-icons/fi';
import dayjs from 'dayjs';

import Loader from '../../../../common/Loader';
import { ButtonLoading, IconButton, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { CARD, SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import SearchInput from '../../../utils/fields/SearchInput';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import AreaReportPrint, { PrintCell, PrintSizeInputs } from './AreaReportPrint';
import httpService from '../../../services/httpService';
import { API_SOMITY_AREA_LIST_URL, API_SOMITY_AREA_MEMBERS_URL } from '../../../services/apiRoutes';
import { AreaRow, money, readList, toNumber } from './areaShared';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { toAreaReportDocumentData } from '../../../utils/print-designer/papers/branchSomityPapers';

type Member = { coa4_id: number; name: string; mobile?: string | null; debit_bal?: number | string; credit_bal?: number | string };


const AreaBalance = () => {
  const { t } = useTranslation();
  const printRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const [rows, setRows] = useState<AreaRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<AreaRow | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [asOf, setAsOf] = useState<Date | null>(new Date());
  // The date the shown figures were run for, so the modal and print match the table.
  const [ranAsOf, setRanAsOf] = useState('');

  const load = () => {
    const ymd = asOf ? dayjs(asOf).format('YYYY-MM-DD') : '';
    setLoading(true);
    httpService
      .get(API_SOMITY_AREA_LIST_URL, { params: ymd ? { as_of: ymd } : {} })
      .then(({ data }) => { setRows(readList(data)); setRanAsOf(ymd); })
      .catch((error: any) => toast.error(error?.response?.data?.message || t('areaInfo.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => [r.name, r.bangla, r.somity_id].some((v) => String(v ?? '').toLowerCase().includes(q))) : rows;
  }, [rows, search]);

  const total = filtered.reduce(
    (acc, r) => ({ dr: acc.dr + toNumber(r.debit_bal), cr: acc.cr + toNumber(r.credit_bal) }),
    { dr: 0, cr: 0 },
  );

  const openMembers = async (r: AreaRow) => {
    setOpen(r);
    setMembers([]);
    setMembersLoading(true);
    try {
      const { data } = await httpService.get(`${API_SOMITY_AREA_MEMBERS_URL}/${r.id}`, { params: ranAsOf ? { as_of: ranAsOf } : {} });
      setMembers(readList(data));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('areaBalance.membersFailed'));
    } finally {
      setMembersLoading(false);
    }
  };

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('areaBalance.title') });
  const periodLine = ranAsOf ? t('areaBalance.asOfLine', { date: formatAppDate(ranAsOf) }) : '';
  // A saved Paper Layout (area_balance) prints instead, with the toolbar's Rows/Font; none = AreaReportPrint.
  const designed = useDesignedPrint('area_balance', t('areaBalance.title'));
  const onPrint = () => designed.print(toAreaReportDocumentData(filtered, periodLine), handlePrint, { rowsPerPage: perPage, fontSize });

  return (
    <div>
      <HelmetTitle title={t('areaBalance.title')} />
      <div className="flex flex-wrap items-end gap-3 py-3">
        <div className="min-w-[min(120px,100%)] flex-1">
          <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('areaBalance.asOf')}</label>
          <InputDatePicker setCurrentDate={setAsOf} className="font-medium text-sm w-full" selectedDate={asOf} setSelectedDate={setAsOf} />
        </div>
        <ButtonLoading onClick={load} buttonLoading={loading} label={t('areaBalance.run')} icon={<FiCheckSquare />} className="px-6" />
        <SearchInput search={search} setSearchValue={setSearch} className="w-full sm:w-72" placeholder={t('areaInfo.searchPlaceholder')} />
        <div className="ml-auto flex items-end gap-3 max-sm:w-full max-sm:gap-2 max-sm:[&>:last-child]:flex-1">
          <PrintSizeInputs perPage={perPage} setPerPage={setPerPage} fontSize={fontSize} setFontSize={setFontSize} />
          <PrintButton onClick={onPrint} label={t('areaBalance.print')} className="px-6" disabled={filtered.length === 0} />
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-12"><Loader /></div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className={`${TABLE_HEAD} text-sm font-bold`}>
                <th className="w-[1%] whitespace-nowrap px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('areaBalance.somity')}</th>
                <th className="px-3 py-3 text-center">{t('areaInfo.somityNo')}</th>
                <th className="px-3 py-3 text-right">{t('areaInfo.dr')}</th>
                <th className="px-3 py-3 text-right">{t('areaInfo.cr')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {filtered.length ? filtered.map((r, i) => (
                <tr key={r.id} className={`${TABLE_BODY} cursor-pointer`} onClick={() => openMembers(r)} title={t('areaBalance.openMembers')}>
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{i + 1}</td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{r.name}</span>
                    <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{t('areaBalance.memberCount', { n: r.members ?? 0 })}</span>
                    {r.bangla ? <div className="font-['NikoshBAN'] text-sm text-[rgb(var(--c-text-muted))]">{r.bangla}</div> : null}
                  </td>
                  <td className="px-3 py-2 text-center">{r.somity_id}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.debit_bal)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.credit_bal)}</td>
                </tr>
              )) : (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('areaInfo.noData')}</td></tr>
              )}
            </tbody>
            {filtered.length ? (
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={3} className="px-3 py-3 text-right">{t('areaBalance.total')}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.dr)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.cr)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      {open ? createPortal(
        <div className="fixed inset-0 z-[10000] flex items-start justify-center bg-black/70 px-3 py-10 backdrop-blur-sm" onClick={() => setOpen(null)}>
          <div className={`flex max-h-[85vh] w-full max-w-3xl flex-col rounded-lg ${CARD} shadow-xl`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold uppercase">{open.name}</h3>
                {open.bangla ? <p className="font-['NikoshBAN'] text-sm text-[rgb(var(--c-text-muted))]">{open.bangla}</p> : null}
              </div>
              <IconButton title={t('areaInfo.close')} onClick={() => setOpen(null)} icon={<FiX />} />
            </div>
            <div className="overflow-auto p-4">
              {membersLoading ? <Loader /> : (
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className={`${TABLE_HEAD} font-bold`}>
                      <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
                      <th className="px-3 py-2 text-left">{t('areaBalance.name')}</th>
                      <th className="px-3 py-2 text-left">{t('areaBalance.mobile')}</th>
                      <th className="px-3 py-2 text-right">{t('areaInfo.dr')}</th>
                      <th className="px-3 py-2 text-right">{t('areaInfo.cr')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgb(var(--c-border))]">
                    {members.length ? members.map((m, i) => (
                      <tr key={m.coa4_id} className={TABLE_BODY}>
                        <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{i + 1}</td>
                        <td className="px-3 py-2">{m.name}</td>
                        <td className="px-3 py-2">{m.mobile || '-'}</td>
                        <td className="px-3 py-2 text-right">{money(m.debit_bal)}</td>
                        <td className="px-3 py-2 text-right">{money(m.credit_bal)}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={5} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('areaBalance.noMembers')}</td></tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      , document.body) : null}

      {designed.node}
      <div className="hidden">
        <AreaReportPrint
          ref={printRef}
          title={t('areaBalance.title')}
          periodLine={periodLine}
          rowsPerPage={perPage}
          fontSize={fontSize}
          head={[{ value: '#', align: 'center' }, { value: t('areaBalance.somity'), align: 'left' }, { value: t('areaInfo.members'), align: 'center' }, { value: t('areaInfo.somityNo'), align: 'center' }, { value: t('areaInfo.dr'), align: 'right' }, { value: t('areaInfo.cr'), align: 'right' }]}
          rows={filtered.map((r, i): PrintCell[] => [{ value: i + 1, align: 'center' }, { value: `${r.name}${r.bangla ? ` (${r.bangla})` : ''}` }, { value: r.members ?? 0, align: 'center' }, { value: r.somity_id, align: 'center' }, { value: money(r.debit_bal), align: 'right' }, { value: money(r.credit_bal), align: 'right' }])}
          totals={[{ value: t('areaBalance.total'), align: 'right', span: 4 }, { value: money(total.dr), align: 'right' }, { value: money(total.cr), align: 'right' }]}
        />
      </div>
    </div>
  );
};

export default AreaBalance;
