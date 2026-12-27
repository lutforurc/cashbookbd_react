import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { FiCheckSquare } from 'react-icons/fi';
import dayjs from 'dayjs';

import Loader from '../../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import AreaReportPrint, { PrintCell, PrintSizeInputs } from './AreaReportPrint';
import httpService from '../../../services/httpService';
import { API_SOMITY_AREA_COLLECTION_DATE_URL } from '../../../services/apiRoutes';
import { AreaRow, readList, toNumber } from './areaShared';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { toAreaReportDocumentData } from '../../../utils/print-designer/papers/branchSomityPapers';

// Due, To Collect and Received use the branch's own number format (decimal places, '-' for zero).
const money = (value: unknown) => thousandSeparator(toNumber(value));

type Status = 'collected' | 'today' | 'due';
type Row = AreaRow & { status?: Status; due?: number | string | null; be_collect?: number | string | null; received?: number | string | null };


// Row tint by status: collected fades to green, today stands out, due stays plain.
const STATUS_ROW: Record<Status, string> = {
  collected: 'bg-emerald-500/10 text-[rgb(var(--c-text-muted))]',
  today: 'bg-amber-400/25 font-semibold',
  due: '',
};
const STATUS_SWATCH: Record<Status, string> = {
  collected: 'bg-emerald-500/30',
  today: 'bg-amber-400/60',
  due: 'border border-[rgb(var(--c-border))]',
};

const AreaCollectionDate = () => {
  const { t } = useTranslation();
  const printRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const [month, setMonth] = useState<Date | null>(dayjs().startOf('month').toDate());
  const [ranMonth, setRanMonth] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    if (!month) {
      toast.info(t('areaCollectionDate.pickMonth'));
      return;
    }
    const ym = dayjs(month).format('YYYY-MM');
    setLoading(true);
    httpService
      .get(API_SOMITY_AREA_COLLECTION_DATE_URL, { params: { month: ym } })
      .then(({ data }) => { setRows(readList(data)); setRanMonth(ym); })
      .catch((error: any) => toast.error(error?.response?.data?.message || t('areaInfo.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = rows.reduce(
    (acc, r) => ({ due: acc.due + toNumber(r.due), toCollect: acc.toCollect + toNumber(r.be_collect), received: acc.received + toNumber(r.received) }),
    { due: 0, toCollect: 0, received: 0 },
  );

  const statusLabel: Record<Status, string> = {
    collected: t('areaCollectionDate.statusCollected'),
    today: t('areaCollectionDate.statusToday'),
    due: t('areaCollectionDate.statusDue'),
  };

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('areaCollectionDate.title') });
  const periodLine = ranMonth ? t('areaCollectionDate.monthLine', { month: dayjs(`${ranMonth}-01`).format('MMMM YYYY') }) : '';
  // A saved Paper Layout (area_collection_date) prints instead, with the toolbar's Rows/Font; none = AreaReportPrint.
  const designed = useDesignedPrint('area_collection_date', t('areaCollectionDate.title'));
  const onPrint = () => designed.print(toAreaReportDocumentData(rows, periodLine, (d) => String(formatAppDate(d) ?? '')), handlePrint, { rowsPerPage: perPage, fontSize });

  return (
    <div>
      <HelmetTitle title={t('areaCollectionDate.title')} />
      <div className="flex flex-wrap items-end gap-3 py-3">
        <div className="min-w-[min(120px,100%)] flex-1">
          <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('areaCollectionDate.month')}</label>
          <InputDatePicker month setCurrentDate={setMonth} className="font-medium text-sm w-full" selectedDate={month} setSelectedDate={setMonth} />
        </div>
        <ButtonLoading onClick={load} buttonLoading={loading} label={t('areaBalance.run')} icon={<FiCheckSquare />} className="px-6" />
        <div className="ml-auto flex items-end gap-3 max-sm:w-full max-sm:gap-2 max-sm:[&>:last-child]:flex-1">
          <PrintSizeInputs perPage={perPage} setPerPage={setPerPage} fontSize={fontSize} setFontSize={setFontSize} />
          <PrintButton onClick={onPrint} label={t('areaBalance.print')} className="px-6" disabled={rows.length === 0} />
        </div>
        {/* The colour key, on a line of its own just above the table it explains,
            so Print can stay beside Show on the line above. */}
        <div className="flex basis-full flex-wrap items-center gap-3 text-xs text-[rgb(var(--c-text))]">
          {(['collected', 'today', 'due'] as Status[]).map((s) => (
            <span key={s} className="flex items-center gap-1">
              <span className={`inline-block h-3 w-3 rounded-sm ${STATUS_SWATCH[s]}`} />
              {statusLabel[s]}
            </span>
          ))}
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-12"><Loader /></div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className={`${TABLE_HEAD} text-sm font-bold`}>
                <th className="w-[1%] whitespace-nowrap px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('areaBalance.somity')}</th>
                <th className="px-3 py-3 text-center">{t('areaInfo.somityNo')}</th>
                <th className="px-3 py-3 text-center">{t('areaCollectionDate.collectionDate')}</th>
                <th className="px-3 py-3 text-right">{t('areaCollectionDate.due')}</th>
                <th className="px-3 py-3 text-right">{t('areaCollectionDate.toCollect')}</th>
                <th className="px-3 py-3 text-right">{t('areaCollection.received')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {rows.length ? rows.map((r, i) => (
                <tr key={r.id} className={`${TABLE_BODY} ${STATUS_ROW[r.status ?? 'due'] ?? ''}`} title={statusLabel[r.status ?? 'due']}>
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{i + 1}</td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{r.name}</span>
                    {r.bangla ? <div className="font-['NikoshBAN'] text-sm text-[rgb(var(--c-text-muted))]">{r.bangla}</div> : null}
                  </td>
                  <td className="px-3 py-2 text-center">{r.somity_id}</td>
                  <td className="px-3 py-2 text-center whitespace-nowrap">{formatAppDate(r.collection_date)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.due)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.be_collect)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.received)}</td>
                </tr>
              )) : (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('areaInfo.noData')}</td></tr>
              )}
            </tbody>
            {rows.length ? (
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={4} className="px-3 py-3 text-right">{t('areaBalance.total')}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.due)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.toCollect)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.received)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      {designed.node}
      <div className="hidden">
        <AreaReportPrint
          ref={printRef}
          title={t('areaCollectionDate.title')}
          periodLine={periodLine}
          rowsPerPage={perPage}
          fontSize={fontSize}
          head={[{ value: '#', align: 'center' }, { value: t('areaBalance.somity'), align: 'left' }, { value: t('areaInfo.somityNo'), align: 'center' }, { value: t('areaCollectionDate.collectionDate'), align: 'center' }, { value: t('areaCollectionDate.due'), align: 'right' }, { value: t('areaCollectionDate.toCollect'), align: 'right' }, { value: t('areaCollection.received'), align: 'right' }]}
          rows={rows.map((r, i): PrintCell[] => [{ value: i + 1, align: 'center' }, { value: `${r.name}${r.bangla ? ` (${r.bangla})` : ''}` }, { value: r.somity_id, align: 'center' }, { value: formatAppDate(r.collection_date), align: 'center' }, { value: money(r.due), align: 'right' }, { value: money(r.be_collect), align: 'right' }, { value: money(r.received), align: 'right' }])}
          totals={[{ value: t('areaBalance.total'), align: 'right', span: 4 }, { value: money(total.due), align: 'right' }, { value: money(total.toCollect), align: 'right' }, { value: money(total.received), align: 'right' }]}
        />
      </div>
    </div>
  );
};

export default AreaCollectionDate;
