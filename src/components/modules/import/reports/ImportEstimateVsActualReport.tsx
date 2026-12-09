import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { withImportGate } from '../ImportGate';
import { fmt } from '../importConstants';
import {
  DateFilter,
  PrintTable,
  ReportButtons,
  ReportPaper,
  ReportTable,
  excelSheet,
  exportReport,
  rangeLine,
  useImportReport,
  useReportPrint,
  type ReportCol,
  designedReportData,
} from './reportKit';

/** Over the estimate is the red case: the shipment cost more than planned. */
const varianceTone = (v: unknown) => (Number(v) > 0 ? 'text-[rgb(var(--c-danger))]' : Number(v) < 0 ? 'text-[rgb(var(--c-success))]' : '');

/** Estimate vs Actual: how far each cost type ran from what was planned. */
const ImportEstimateVsActualReport = () => {
  const { t } = useTranslation('common');
  const title = t('importReport.estimateVsActual.title');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, loading, run } = useImportReport<any>('estimate-vs-actual');
  const { ref, print } = useReportPrint(title);
  // The branch's saved Paper Layout, if any; none saved = the report's own print.
  const designed = useDesignedPrint('import_estimate_vs_actual', title);

  const search = () => run({ from_date: from, to_date: to });
  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byType: any[] = Array.isArray(data?.by_type) ? data.by_type : [];
  const byFile: any[] = Array.isArray(data?.by_file) ? data.by_file : [];
  const costType = (r: any) => t(`importFile.costTypes.${r.cost_type}`, r.cost_type);
  const variance: ReportCol = {
    key: 'variance_bdt',
    label: t('importReport.variance'),
    type: 'money',
    total: true,
    cell: (r) => <span className={varianceTone(r.variance_bdt)}>{fmt(r.variance_bdt)}</span>,
  };
  const typeCols: ReportCol[] = [
    { key: 'cost_type', label: t('importFile.costType'), value: costType },
    { key: 'estimate_bdt', label: t('importReport.estimateBdt'), type: 'money', total: true },
    { key: 'actual_bdt', label: t('importReport.actualBdt'), type: 'money', total: true },
    variance,
    { key: 'variance_pct', label: t('importReport.variancePct'), type: 'num', places: 2 },
  ];
  const fileCols: ReportCol[] = [
    { key: 'file_no', label: t('importFile.fileNo'), fileLink: true },
    { key: 'cost_type', label: t('importFile.costType'), value: costType },
    { key: 'estimate_bdt', label: t('importReport.estimateBdt'), type: 'money', total: true },
    { key: 'actual_bdt', label: t('importReport.actualBdt'), type: 'money', total: true },
    variance,
  ];
  const lines = [rangeLine(t, from, to)];
  const byFileTitle = t('importReport.estimateVsActual.byFile');

  return (
    <div className="pb-6">
      <HelmetTitle title={title} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <DateFilter id="evaFrom" label={t('importFile.from')} value={from} onChange={setFrom} />
        <DateFilter id="evaTo" label={t('importFile.to')} value={to} onChange={setTo} />
        <ReportButtons
          onSearch={search}
          onPrint={() => designed.print(designedReportData(fileCols, [{ __heading: t('importReport.estimateVsActual.byType') }, ...byType, { __heading: byFileTitle }, ...byFile], lines), () => print())}
          onExcel={() => exportReport(title, lines, typeCols, byType, null, t('importReport.total'), [excelSheet(byFileTitle, fileCols, byFile)])}
          loading={loading}
          canOutput={byType.length > 0}
        />
      </div>
      <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importReport.estimateVsActual.hint')}</p>
      <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importReport.estimateVsActual.byType')}</h2>
      <ReportTable cols={typeCols} rows={byType} loading={loading} />
      <h2 className="mb-2 mt-5 text-sm font-semibold text-[rgb(var(--c-text))]">{byFileTitle}</h2>
      <ReportTable cols={fileCols} rows={byFile} loading={loading} />
      {designed.node}
      <ReportPaper ref={ref} title={title} lines={lines}>
        <h3>{t('importReport.estimateVsActual.byType')}</h3>
        <PrintTable cols={typeCols} rows={byType} />
        <h3>{byFileTitle}</h3>
        <PrintTable cols={fileCols} rows={byFile} />
      </ReportPaper>
    </div>
  );
};

export default withImportGate(ImportEstimateVsActualReport);
