import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { FiCheckSquare } from 'react-icons/fi';

import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import { Tile } from '../../dashboard/dashboardKit';
import httpService from '../../../services/httpService';
import { API_QUOTATION_REPORT_CONVERSION_URL } from '../../../services/apiRoutes';
import { asText, money, reportError, unwrap } from './quotationReportShared';
import { toConversionDocumentData, useDesignedPrint } from './quotationReportPrint';
import { PAPER_TABLE_CLASS, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';

const count = (n: any) => (Number(n) || 0).toLocaleString('en-IN');
const percent = (n: any) => `${(Number(n) || 0).toFixed(1)}%`;

/** How many quotations became sales, in a date range, and by whom. */
export default function ConversionSummary() {
  const { t } = useTranslation();
  const [startDate, setStartDate] = useState<Date | null>(dayjs().startOf('month').toDate());
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const designed = useDesignedPrint('quotation_conversion', t('quotationReport.conversion.title'));

  const load = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(API_QUOTATION_REPORT_CONVERSION_URL, {
        params: { from: asText(startDate), to: asText(endDate) },
      });
      setData(unwrap(response));
    } catch (error: any) {
      reportError(error, t('quotationReport.loadFailed'));
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const d = data ?? {};
  const tiles = [
    { key: 'quoted', value: count(d.total_count), working: money(d.quoted_amount), lead: true },
    { key: 'converted', value: count(d.converted_count) },
    { key: 'partly', value: count(d.partly_count) },
    { key: 'rejected', value: count(d.rejected_count) },
    { key: 'open', value: count(d.open_count) },
    { key: 'expired', value: count(d.expired_count) },
    { key: 'rate', value: percent(d.conversion_rate), lead: true },
    { key: 'invoiced', value: money(d.invoiced_amount) },
    { key: 'avgDays', value: d.avg_days_to_convert == null ? '—' : (Number(d.avg_days_to_convert) || 0).toFixed(1) },
  ];

  const byUser: any[] = Array.isArray(d.by_user) ? d.by_user : [];
  const right = 'text-right';
  const columns = [
    { key: 'name', header: t('quotationReport.col.user'), render: (r: any) => r.name || `#${r.user_id}` },
    { key: 'count', header: t('quotationReport.col.quotes'), headerClass: right, cellClass: right, render: (r: any) => count(r.count) },
    { key: 'converted', header: t('quotationReport.tile.converted'), headerClass: right, cellClass: right, render: (r: any) => count(r.converted) },
    { key: 'rate', header: t('quotationReport.tile.rate'), headerClass: right, cellClass: right, render: (r: any) => percent(r.rate) },
    { key: 'amount', header: t('quotationReport.col.total'), headerClass: right, cellClass: right, render: (r: any) => money(r.amount) },
  ];


  /*
   * ⚠️ THE SAVED PAPER DRAWS THE BY-USER TABLE. Where the branch has a
   * Conversion Summary layout, it shows the paper's columns, names, lines and
   * Own format -- the cells the print writes (paperScreenColumns.tsx). The
   * tiles stay the screen's. No layout: the screen's own columns, as before.
   */
  const conversionPaper = usePaperTemplate('quotation_conversion', undefined);
  const conversionProducts: any[] = conversionPaper
    ? toConversionDocumentData({ data, startDate, endDate, count, percent }).products ?? []
    : [];
  const conversionRowOf = new Map<any, any>(byUser.map((row: any, index: number) => [row, conversionProducts[index]]));
  const shownColumns: any[] = conversionPaper
    ? paperToScreenColumns(conversionPaper, { rowOf: (data) => conversionRowOf.get(data) })
    : columns;

  return (
    <div>
      <HelmetTitle title={t('quotationReport.conversion.title')} />

      {/* The two dates share the width; Apply and Print sit at the right. */}
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[min(140px,100%)] flex-1 sm:max-w-60">
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }} label={t('quotationReport.from')} className="w-full text-sm font-medium" selectedDate={startDate} setSelectedDate={setStartDate} setCurrentDate={setStartDate} />
        </div>
        <div className="min-w-[min(140px,100%)] flex-1 sm:max-w-60">
          <InputDatePicker label={t('quotationReport.to')} className="w-full text-sm font-medium" selectedDate={endDate} setSelectedDate={setEndDate} setCurrentDate={setEndDate} />
        </div>
        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
        <ButtonLoading onClick={load} buttonLoading={loading} label={t('quotationReport.apply')} icon={<FiCheckSquare />} className="px-6" />
        {designed.printBoxes}
        <PrintButton
          onClick={() => designed.print(toConversionDocumentData({ data, startDate, endDate, count, percent }))}
          label={t('quotationReport.print')}
          className="px-6"
          disabled={!data}
        />
        </div>
      </div>

      {loading ? <Loader /> : null}

      {data ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
            {tiles.map((tile) => (
              <Tile
                key={tile.key}
                label={t(`quotationReport.tile.${tile.key}`)}
                value={tile.value}
                working={tile.working}
                lead={tile.lead}
              />
            ))}
          </div>

          <h2 className="mb-2 text-base font-semibold">{t('quotationReport.conversion.byUser')}</h2>
          <Table columns={shownColumns} tableClassName={conversionPaper ? PAPER_TABLE_CLASS : undefined} data={byUser} getRowKey={(r: any) => r.user_id ?? r.name} noDataMessage={t('quotationReport.noData')} />
        </>
      ) : (
        <p className="text-sm text-slate-500">{t('quotationReport.pressApply')}</p>
      )}
      {designed.node}
    </div>
  );
}
