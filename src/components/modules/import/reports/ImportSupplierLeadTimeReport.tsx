import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { withImportGate } from '../ImportGate';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { DateFilter, PrintTable, ReportButtons, ReportPaper, ReportTable, exportReport, rangeLine, useImportReport, useReportPrint, type ReportCol, designedReportData } from './reportKit';

/** Supplier Lead Time: how many days each supplier takes, PI to shipment to arrival to clearing. */
const ImportSupplierLeadTimeReport = () => {
  const { t } = useTranslation('common');
  const title = t('importReport.leadTime.title');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, loading, run } = useImportReport<any>('supplier-lead-time');
  const { ref, print } = useReportPrint(title);
  // The branch's saved Paper Layout, if any; none saved = the report's own print.
  const designed = useDesignedPrint('import_supplier_lead_time', title);

  const search = () => run({ from_date: from, to_date: to });
  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: any[] = Array.isArray(data?.rows) ? data.rows : [];
  // Owner (2 Dec 2026): these figures too go through the app's thousandSeparator
  // -- the branch's Decimal Places, '-' for a zero. Excel still gets the raw number.
  const sep = (v: unknown) => thousandSeparator(Number(v));
  const days = (key: string, label: string): ReportCol => ({ key, label, type: 'num', format: sep });
  const cols: ReportCol[] = [
    { key: 'supplier_name', label: t('importFile.supplier') },
    { key: 'files', label: t('importReport.leadTime.files'), type: 'num', total: true, format: sep },
    days('avg_pi_to_shipment', t('importReport.leadTime.piToShipment')),
    days('avg_pi_to_arrival', t('importReport.leadTime.piToArrival')),
    days('avg_arrival_to_cleared', t('importReport.leadTime.arrivalToCleared')),
    days('min_pi_to_arrival', t('importReport.leadTime.minPiToArrival')),
    days('max_pi_to_arrival', t('importReport.leadTime.maxPiToArrival')),
  ];
  const lines = [rangeLine(t, from, to)];

  return (
    <div className="pb-6">
      <HelmetTitle title={title} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <DateFilter id="sltFrom" label={t('importFile.from')} value={from} onChange={setFrom} />
        <DateFilter id="sltTo" label={t('importFile.to')} value={to} onChange={setTo} />
        <ReportButtons
          onSearch={search}
          onPrint={() => designed.print(designedReportData(cols, rows, lines), () => print())}
          onExcel={() => exportReport(title, lines, cols, rows, null, t('importReport.total'))}
          loading={loading}
          canOutput={rows.length > 0}
        />
      </div>
      <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importReport.leadTime.hint')}</p>
      <ReportTable cols={cols} rows={rows} loading={loading} />
      {designed.node}
      <ReportPaper ref={ref} title={title} lines={lines}>
        <PrintTable cols={cols} rows={rows} />
      </ReportPaper>
    </div>
  );
};

export default withImportGate(ImportSupplierLeadTimeReport);
