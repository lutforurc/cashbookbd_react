import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { withImportGate } from '../ImportGate';
import { ImportStatusChip } from '../ImportFiles';
import { PrintTable, ReportButtons, ReportPaper, ReportTable, exportReport, useImportReport, useReportPrint, designedReportData, type ReportCol } from './reportKit';

/** Product Import History: every time one product came in, at what price and cost. */
const ImportProductHistoryReport = () => {
  const { t } = useTranslation('common');
  const title = t('importReport.productHistory.title');
  const [product, setProduct] = useState<{ value: any; label: any } | null>(null);
  const { data, loading, run } = useImportReport<any>('product-history');
  const { ref, print } = useReportPrint(title, true);
  // The branch's saved Paper Layout, if any; none saved = the report's own print.
  const designed = useDesignedPrint('import_product_history', title);

  const search = () => {
    if (!product?.value) {
      toast.info(t('importReport.productHistory.pickProduct'));
      return;
    }
    run({ product_id: product.value });
  };

  const rows: any[] = Array.isArray(data?.rows) ? data.rows : [];
  const cols: ReportCol[] = [
    { key: 'file_no', label: t('importFile.fileNo'), fileLink: true },
    { key: 'date', label: t('importFile.date'), type: 'date' },
    { key: 'supplier_name', label: t('importFile.supplier') },
    { key: 'qty', label: t('importFile.qty'), type: 'num', total: true },
    { key: 'currency', label: t('importFile.currency') },
    { key: 'unit_price_foreign', label: t('importReport.unitPriceForeign'), type: 'num' },
    { key: 'fx_rate', label: t('importFile.fxRate'), type: 'rate' },
    { key: 'unit_price_bdt', label: t('importReport.unitPriceBdt'), type: 'money' },
    { key: 'landed_unit_cost', label: t('importFile.landedUnitCost'), type: 'money' },
    { key: 'status', label: t('importFile.statusLabel'), value: (r) => t(`importFile.status.${r.status}`, r.status), cell: (r) => <ImportStatusChip status={r.status} /> },
  ];
  const lines = [product?.label ? String(product.label) : ''];

  return (
    <div className="pb-6">
      <HelmetTitle title={title} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-full md:w-80">
          <label className="text-sm text-[rgb(var(--c-text))]">{t('importFile.product')}</label>
          <ProductDropdown
            id="importHistoryProduct"
            name="product"
            value={product}
            onSelect={(o: any) => setProduct(o?.value ? { value: o.value, label: o.label } : null)}
          />
        </div>
        <ReportButtons
          onSearch={search}
          onPrint={() => designed.print(designedReportData(cols, rows, lines), () => print())}
          onExcel={() => exportReport(title, lines, cols, rows, null, t('importReport.total'))}
          loading={loading}
          canOutput={rows.length > 0}
        />
      </div>
      <ReportTable
        cols={cols}
        rows={rows}
        loading={loading}
        emptyText={product ? t('importReport.noRows') : t('importReport.productHistory.pickProduct')}
      />
      {designed.node}
      <ReportPaper ref={ref} title={title} lines={lines}>
        <PrintTable cols={cols} rows={rows} />
      </ReportPaper>
    </div>
  );
};

export default withImportGate(ImportProductHistoryReport);
