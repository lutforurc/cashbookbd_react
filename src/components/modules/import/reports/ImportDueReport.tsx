import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { withImportGate } from '../ImportGate';
import { fmtDate } from '../importConstants';
import SupplierFilter from './SupplierFilter';
import { DateFilter, PrintTable, ReportButtons, ReportPaper, ReportTable, exportReport, useImportReport, useReportPrint, type ReportCol, designedReportData } from './reportKit';

/** Supplier Due: what is still owed abroad, file by file, and how soon. */
const ImportDueReport = () => {
  const { t } = useTranslation('common');
  const title = t('importReport.due.title');
  const [asOf, setAsOf] = useState('');
  const [supplier, setSupplier] = useState<{ value: any; label: any } | null>(null);
  const { data, loading, run } = useImportReport<any>('due');
  const { ref, print } = useReportPrint(title, true);
  // The branch's saved Paper Layout, if any; none saved = the report's own print.
  const designed = useDesignedPrint('import_supplier_due', title);

  const search = () => run({ as_of: asOf, supplier_id: supplier?.value });
  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: any[] = Array.isArray(data?.rows) ? data.rows : [];
  const daysCell = (r: any) => {
    const d = Number(r.days_left);
    if (r.days_left === null || r.days_left === undefined || r.days_left === '' || !Number.isFinite(d)) return '-';
    return d < 0 ? t('importReport.overdueDays', { days: Math.abs(d), count: Math.abs(d) }) : t('importReport.daysLeftValue', { days: d, count: d });
  };
  const cols: ReportCol[] = [
    { key: 'file_no', label: t('importFile.fileNo'), fileLink: true },
    { key: 'supplier_name', label: t('importFile.supplier') },
    { key: 'currency', label: t('importFile.currency') },
    { key: 'total_foreign', label: t('importFile.totalForeign'), type: 'money', total: true },
    { key: 'paid_foreign', label: t('importReport.paidForeign'), type: 'money', total: true },
    { key: 'due_foreign', label: t('importReport.dueForeign'), type: 'money', total: true },
    { key: 'file_rate', label: t('importFile.fxRate'), type: 'rate' },
    { key: 'due_bdt', label: t('importReport.dueBdt'), type: 'money', total: true },
    { key: 'payment_terms', label: t('importFile.paymentTerms'), value: (r) => (r.payment_terms ? t(`importFile.paymentTermsList.${r.payment_terms}`, r.payment_terms) : '') },
    { key: 'due_date', label: t('importReport.dueDate'), type: 'date' },
    {
      key: 'days_left',
      label: t('importReport.daysLeft'),
      value: daysCell,
      cell: (r) => <span className={Number(r.days_left) < 0 ? 'font-semibold text-[rgb(var(--c-danger))]' : ''}>{daysCell(r)}</span>,
    },
  ];
  const lines = [`${t('importReport.asOf')} ${asOf ? fmtDate(asOf) : t('importReport.today')}`, supplier?.label || ''];

  return (
    <div className="pb-6">
      <HelmetTitle title={title} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <DateFilter id="idAsOf" label={t('importReport.asOf')} value={asOf} onChange={setAsOf} />
        <SupplierFilter value={supplier} onChange={setSupplier} />
        <ReportButtons
          onSearch={search}
          onPrint={() => designed.print(designedReportData(cols, rows, lines, data?.totals), () => print())}
          onExcel={() => exportReport(title, lines, cols, rows, data?.totals, t('importReport.total'))}
          loading={loading}
          canOutput={rows.length > 0}
        />
      </div>
      <ReportTable cols={cols} rows={rows} totals={data?.totals} loading={loading} emptyText={t('importReport.due.none')} />
      {designed.node}
      <ReportPaper ref={ref} title={title} lines={lines}>
        <PrintTable cols={cols} rows={rows} totals={data?.totals} />
      </ReportPaper>
    </div>
  );
};

export default withImportGate(ImportDueReport);
