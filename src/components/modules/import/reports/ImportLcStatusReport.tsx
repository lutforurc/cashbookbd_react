import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { withImportGate } from '../ImportGate';
import { ImportStatusChip } from '../ImportFiles';
import { PrintTable, ReportButtons, ReportPaper, ReportTable, exportReport, useImportReport, useReportPrint, type ReportCol, designedReportData } from './reportKit';

/** LC Status: every file that has an LC, with how long the LC has left. */
const ImportLcStatusReport = () => {
  const { t } = useTranslation('common');
  const title = t('importReport.lcStatus.title');
  const [status, setStatus] = useState('open');
  const { data, loading, run } = useImportReport<any>('lc-status');
  const { ref, print } = useReportPrint(title, true);
  // The branch's saved Paper Layout, if any; none saved = the report's own print.
  const designed = useDesignedPrint('import_lc_status', title);

  const search = () => run({ status });
  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: any[] = Array.isArray(data?.rows) ? data.rows : [];
  const days = (r: any) => {
    const d = Number(r.days_to_expiry);
    if (r.days_to_expiry === null || r.days_to_expiry === undefined || r.days_to_expiry === '' || !Number.isFinite(d)) return '-';
    return d < 0 ? t('importReport.expiredDays', { days: Math.abs(d), count: Math.abs(d) }) : t('importReport.daysLeftValue', { days: d, count: d });
  };
  const cols: ReportCol[] = [
    { key: 'file_no', label: t('importFile.fileNo'), fileLink: true },
    { key: 'lc_no', label: t('importFile.lcNo') },
    { key: 'lc_bank_name', label: t('importFile.lcBank') },
    { key: 'lc_date', label: t('importFile.lcDate'), type: 'date' },
    { key: 'lc_expiry_date', label: t('importFile.lcExpiry'), type: 'date' },
    { key: 'last_shipment_date', label: t('importFile.lastShipment'), type: 'date' },
    {
      key: 'days_to_expiry',
      label: t('importReport.daysToExpiry'),
      value: days,
      cell: (r) => (
        <span className={Number(r.days_to_expiry) < 0 ? 'font-semibold text-[rgb(var(--c-danger))]' : Number(r.days_to_expiry) <= 15 ? 'font-semibold' : ''}>{days(r)}</span>
      ),
    },
    { key: 'lc_margin_percent', label: t('importFile.lcMarginPercent'), type: 'num', places: 2 },
    { key: 'margin_held_bdt', label: t('importReport.marginHeld'), type: 'money', total: true },
    { key: 'total_foreign', label: t('importFile.totalForeign'), type: 'money', total: true },
    { key: 'paid_foreign', label: t('importReport.paidForeign'), type: 'money', total: true },
    { key: 'status', label: t('importFile.statusLabel'), value: (r) => t(`importFile.status.${r.status}`, r.status), cell: (r) => <ImportStatusChip status={r.status} /> },
  ];
  const lines = [status === 'open' ? t('importReport.lcStatus.open') : t('importReport.lcStatus.all')];

  return (
    <div className="pb-6">
      <HelmetTitle title={title} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-full md:w-48">
          <DropdownCommon
            id="lcStatus"
            name="status"
            label={t('importFile.statusLabel')}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            data={[
              { id: 'open', name: t('importReport.lcStatus.open') },
              { id: 'all', name: t('importReport.lcStatus.all') },
            ]}
          />
        </div>
        <ReportButtons
          onSearch={search}
          onPrint={() => designed.print(designedReportData(cols, rows, lines, data?.totals), () => print())}
          onExcel={() => exportReport(title, lines, cols, rows, data?.totals, t('importReport.total'))}
          loading={loading}
          canOutput={rows.length > 0}
        />
      </div>
      <ReportTable cols={cols} rows={rows} totals={data?.totals} loading={loading} />
      {designed.node}
      <ReportPaper ref={ref} title={title} lines={lines}>
        <PrintTable cols={cols} rows={rows} totals={data?.totals} />
      </ReportPaper>
    </div>
  );
};

export default withImportGate(ImportLcStatusReport);
