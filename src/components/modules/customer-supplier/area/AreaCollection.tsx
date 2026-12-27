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
import { API_SOMITY_AREA_COLLECTION_URL } from '../../../services/apiRoutes';
import { AreaRow, money, readList, toNumber } from './areaShared';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { toAreaReportDocumentData } from '../../../utils/print-designer/papers/branchSomityPapers';

type Row = AreaRow & { received?: number | string | null; paid?: number | string | null };

const labelClass = 'mb-1 block text-sm font-medium text-[rgb(var(--c-text))]';

const AreaCollection = () => {
  const { t } = useTranslation();
  const printRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const [startDate, setStartDate] = useState<Date | null>(dayjs().startOf('month').toDate());
  const [endDate, setEndDate] = useState<Date | null>(dayjs().endOf('month').toDate());
  const [ran, setRan] = useState<{ from: string; to: string } | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    if (!startDate || !endDate) {
      toast.info(t('areaCollection.pickDates'));
      return;
    }
    const from = dayjs(startDate).format('YYYY-MM-DD');
    const to = dayjs(endDate).format('YYYY-MM-DD');
    setLoading(true);
    httpService
      .get(API_SOMITY_AREA_COLLECTION_URL, { params: { start_date: from, end_date: to } })
      .then(({ data }) => { setRows(readList(data)); setRan({ from, to }); })
      .catch((error: any) => toast.error(error?.response?.data?.message || t('areaInfo.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = rows.reduce(
    (acc, r) => ({ members: acc.members + toNumber(r.members), received: acc.received + toNumber(r.received), paid: acc.paid + toNumber(r.paid) }),
    { members: 0, received: 0, paid: 0 },
  );

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('areaCollection.title') });
  const periodLine = ran ? t('areaCollection.periodLine', { from: formatAppDate(ran.from), to: formatAppDate(ran.to) }) : '';
  // A saved Paper Layout (area_collection) prints instead, with the toolbar's Rows/Font; none = AreaReportPrint.
  const designed = useDesignedPrint('area_collection', t('areaCollection.title'));
  const onPrint = () => designed.print(toAreaReportDocumentData(rows, periodLine), handlePrint, { rowsPerPage: perPage, fontSize });

  return (
    <div>
      <HelmetTitle title={t('areaCollection.title')} />
      <div className="flex flex-wrap items-end gap-3 py-3">
        <div className="min-w-[min(120px,100%)] flex-1">
          <label className={labelClass}>{t('areaCollection.from')}</label>
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }} setCurrentDate={setStartDate} className="font-medium text-sm w-full" selectedDate={startDate} setSelectedDate={setStartDate} />
        </div>
        <div className="min-w-[min(120px,100%)] flex-1">
          <label className={labelClass}>{t('areaCollection.to')}</label>
          <InputDatePicker setCurrentDate={setEndDate} className="font-medium text-sm w-full" selectedDate={endDate} setSelectedDate={setEndDate} />
        </div>
        <ButtonLoading onClick={load} buttonLoading={loading} label={t('areaBalance.run')} icon={<FiCheckSquare />} className="px-6" />
        <div className="ml-auto flex items-end gap-3 max-sm:w-full max-sm:gap-2 max-sm:[&>:last-child]:flex-1">
          <PrintSizeInputs perPage={perPage} setPerPage={setPerPage} fontSize={fontSize} setFontSize={setFontSize} />
          <PrintButton onClick={onPrint} label={t('areaBalance.print')} className="px-6" disabled={rows.length === 0} />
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
                <th className="px-3 py-3 text-center">{t('areaInfo.members')}</th>
                <th className="px-3 py-3 text-right">{t('areaCollection.received')}</th>
                <th className="px-3 py-3 text-right">{t('areaCollection.paid')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {rows.length ? rows.map((r, i) => (
                <tr key={r.id} className={TABLE_BODY}>
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{i + 1}</td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{r.name}</span>
                    {r.bangla ? <div className="font-['NikoshBAN'] text-sm text-[rgb(var(--c-text-muted))]">{r.bangla}</div> : null}
                  </td>
                  <td className="px-3 py-2 text-center">{r.somity_id}</td>
                  <td className="px-3 py-2 text-center">{r.members ?? 0}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.received)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.paid)}</td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('areaInfo.noData')}</td></tr>
              )}
            </tbody>
            {rows.length ? (
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={3} className="px-3 py-3 text-right">{t('areaBalance.total')}</td>
                  <td className="px-3 py-3 text-center">{total.members}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.received)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.paid)}</td>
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
          title={t('areaCollection.title')}
          periodLine={periodLine}
          rowsPerPage={perPage}
          fontSize={fontSize}
          head={[{ value: '#', align: 'center' }, { value: t('areaBalance.somity'), align: 'left' }, { value: t('areaInfo.somityNo'), align: 'center' }, { value: t('areaInfo.members'), align: 'center' }, { value: t('areaCollection.received'), align: 'right' }, { value: t('areaCollection.paid'), align: 'right' }]}
          rows={rows.map((r, i): PrintCell[] => [{ value: i + 1, align: 'center' }, { value: `${r.name}${r.bangla ? ` (${r.bangla})` : ''}` }, { value: r.somity_id, align: 'center' }, { value: r.members ?? 0, align: 'center' }, { value: money(r.received), align: 'right' }, { value: money(r.paid), align: 'right' }])}
          totals={[{ value: t('areaBalance.total'), align: 'right', span: 3 }, { value: total.members, align: 'center' }, { value: money(total.received), align: 'right' }, { value: money(total.paid), align: 'right' }]}
        />
      </div>
    </div>
  );
};

export default AreaCollection;
