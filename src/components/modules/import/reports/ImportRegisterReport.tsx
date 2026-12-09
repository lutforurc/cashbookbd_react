import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { withImportGate } from '../ImportGate';
import { ImportStatusChip } from '../ImportFiles';
import { IMPORT_STATUSES } from '../importConstants';
import SupplierFilter from './SupplierFilter';
import { DateFilter, PrintTable, ReportButtons, ReportPaper, ReportTable, exportReport, rangeLine, useImportReport, useReportPrint, type ReportCol, designedReportData } from './reportKit';

/** Import Register: every file in the period, with its money and its voucher. */
const ImportRegisterReport = () => {
  const { t } = useTranslation('common');
  const title = t('importReport.register.title');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('');
  const [supplier, setSupplier] = useState<{ value: any; label: any } | null>(null);
  const { data, loading, run } = useImportReport<any>('register');
  const { ref, print } = useReportPrint(title, true);
  // The branch's saved Paper Layout, if any; none saved = the report's own print.
  const designed = useDesignedPrint('import_register', title);

  const search = () => run({ from_date: from, to_date: to, status, supplier_id: supplier?.value });
  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: any[] = Array.isArray(data?.rows) ? data.rows : [];
  const cols: ReportCol[] = [
    { key: 'file_no', label: t('importFile.fileNo'), fileLink: true },
    { key: 'pi_date', label: t('importFile.piDate'), type: 'date' },
    { key: 'pi_no', label: t('importFile.piNo') },
    { key: 'supplier_name', label: t('importFile.supplier') },
    { key: 'status', label: t('importFile.statusLabel'), value: (r) => t(`importFile.status.${r.status}`, r.status), cell: (r) => <ImportStatusChip status={r.status} /> },
    { key: 'currency', label: t('importFile.currency') },
    { key: 'total_foreign', label: t('importFile.totalForeign'), type: 'money', total: true },
    { key: 'total_bdt', label: t('importFile.totalBdt'), type: 'money', total: true },
    { key: 'landed_cost_bdt', label: t('importReport.landedCost'), type: 'money', total: true },
    { key: 'landed_bdt', label: t('importFile.landedBdt'), type: 'money', total: true },
    { key: 'purchase_vr_no', label: t('importReport.purchaseVoucher') },
    { key: 'posted_at', label: t('importReport.postedAt'), type: 'date', value: (r) => String(r.posted_at || '').slice(0, 10) },
    { key: 'paid_foreign', label: t('importReport.paidForeign'), type: 'money', total: true },
    { key: 'due_foreign', label: t('importReport.dueForeign'), type: 'money', total: true },
  ];
  const statusText = status ? t(`importFile.status.${status}`) : t('importFile.allStatuses');
  const lines = [rangeLine(t, from, to), [statusText, supplier?.label].filter(Boolean).join(' · ')];

  return (
    <div className="pb-6">
      <HelmetTitle title={title} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <DateFilter id="irFrom" label={t('importFile.from')} value={from} onChange={setFrom} />
        <DateFilter id="irTo" label={t('importFile.to')} value={to} onChange={setTo} />
        <div className="w-full md:w-44">
          <DropdownCommon
            id="irStatus"
            name="status"
            label={t('importFile.statusLabel')}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            data={[{ id: '', name: t('importFile.allStatuses') }, ...IMPORT_STATUSES.map((s) => ({ id: s, name: t(`importFile.status.${s}`) }))]}
          />
        </div>
        <SupplierFilter value={supplier} onChange={setSupplier} />
        <ReportButtons
          onSearch={search}
          onPrint={() => designed.print(designedReportData(cols, rows, lines, data?.totals), () => print())}
          onExcel={() => exportReport(title, lines, cols, rows, data?.totals, t('importReport.total'))}
          loading={loading}
          canOutput={rows.length > 0}
        />
      </div>
      <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importReport.register.hint')}</p>
      <ReportTable cols={cols} rows={rows} totals={data?.totals} loading={loading} />
      {designed.node}
      <ReportPaper ref={ref} title={title} lines={lines}>
        <PrintTable cols={cols} rows={rows} totals={data?.totals} />
      </ReportPaper>
    </div>
  );
};

export default withImportGate(ImportRegisterReport);
