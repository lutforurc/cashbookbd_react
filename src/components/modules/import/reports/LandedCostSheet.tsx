import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { withImportGate } from '../ImportGate';
import { ImportStatusChip } from '../ImportFiles';
import { getImportFiles } from '../importSlice';
import { fmtDate } from '../importConstants';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { LC_COST_TYPES } from '../../../utils/print-designer/papers/importLandedCostPaper';
import { FileLink, PrintTable, ReportButtons, ReportPaper, ReportTable, excelSheet, exportReport, useImportReport, useReportPrint, type ReportCol } from './reportKit';

/**
 * Landed Cost Sheet: one file, item by item, with one column per cost type
 * that file carries. Posted files show what was posted (late costs included);
 * an unposted file shows the estimate. Printed landscape.
 */
const LandedCostSheet = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileId = searchParams.get('file') || '';
  const [files, setFiles] = useState<any[]>([]);
  const { data, setData, loading, run } = useImportReport<any>(`landed-cost/${fileId}`);
  const sheetTitle = t('importReport.landed.title');
  const file = data?.file ?? {};
  const title = file.file_no ? `${sheetTitle} · ${file.file_no}` : sheetTitle;
  const { ref, print } = useReportPrint(title, true);
  // The branch's saved Paper Layout, if any; none saved = the sheet's own print.
  const designed = useDesignedPrint('import_landed_cost', title);

  useEffect(() => {
    dispatch(getImportFiles({}))
      .unwrap()
      .then((d: any) => setFiles(Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []))
      .catch((message: string) => message && toast.error(message));
  }, [dispatch]);

  useEffect(() => {
    setData(null);
    if (fileId) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId]);

  const items: any[] = Array.isArray(data?.items) ? data.items : [];
  const costTypes: string[] = Array.isArray(data?.cost_types) ? data.cost_types : [];
  const nonLanded: any[] = Array.isArray(data?.non_landed) ? data.non_landed : [];
  const totals = data?.totals ?? {};
  // The shares sit one level down; the totals row reads them by the same key.
  const flatTotals = { ...totals, ...Object.fromEntries(costTypes.map((c) => [`share_${c}`, totals?.shares?.[c]])) };
  const showStockQty = items.some((i) => i.stock_qty !== undefined && i.stock_qty !== null && Number(i.stock_qty) !== Number(i.qty));

  // Owner (2 Dec 2026): every figure on this sheet is written by the app's own
  // thousandSeparator -- the branch's Decimal Places, and '-' for a zero. The
  // exchange rate keeps its own places (it is a rate, not an amount).
  const sep = (v: unknown) => thousandSeparator(Number(v));
  const withSep = (list: ReportCol[]): ReportCol[] =>
    list.map((c) => (c.type === 'money' || c.type === 'num' ? { ...c, format: sep } : c));

  const cols: ReportCol[] = withSep([
    { key: 'product_name', label: t('importFile.product'), value: (r) => [r.product_code, r.product_name].filter(Boolean).join(' · ') },
    { key: 'hs_code', label: t('importFile.hsCode') },
    { key: 'qty', label: t('importFile.qty'), type: 'num' },
    ...(showStockQty ? [{ key: 'stock_qty', label: t('importReport.stockQty'), type: 'num' } as ReportCol] : []),
    { key: 'unit', label: t('importFile.unit') },
    { key: 'unit_price_foreign', label: t('importFile.unitPriceForeign', { currency: file.currency || '' }), type: 'num' },
    { key: 'amount_foreign', label: t('importFile.amountForeign'), type: 'money', total: true },
    { key: 'fx_rate', label: t('importFile.fxRate'), type: 'rate' },
    { key: 'amount_bdt', label: t('importFile.amountBdt'), type: 'money', total: true },
    ...costTypes.map<ReportCol>((c) => ({
      key: `share_${c}`,
      label: t(`importFile.costTypes.${c}`, c),
      type: 'money',
      total: true,
      value: (r) => r.shares?.[c] ?? 0,
    })),
    { key: 'landed_total', label: t('importFile.landedTotal'), type: 'money', total: true },
    { key: 'landed_unit_cost', label: t('importFile.landedUnitCost'), type: 'money' },
    { key: 'sales_price', label: t('importReport.salesPrice'), type: 'money' },
    { key: 'suggested_sales_price', label: t('importFile.suggestedPrice'), type: 'money' },
  ]);

  const basisText = data?.basis ? t(`importReport.basis.${data.basis}`, data.basis) : '';
  const headLine = [
    file.supplier_name,
    file.currency && `${file.currency} @ ${file.fx_rate ?? '-'}`,
    file.pi_no && `${t('importFile.piNo')} ${file.pi_no}`,
    file.lc_no && `${t('importFile.lcNo')} ${file.lc_no}`,
    file.status && t(`importFile.status.${file.status}`, file.status),
    file.posted_at && `${t('importReport.postedAt')} ${fmtDate(String(file.posted_at).slice(0, 10))}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const nonLandedCols: ReportCol[] = withSep([
    { key: 'cost_type', label: t('importFile.costType'), value: (r) => t(`importFile.costTypes.${r.cost_type}`, r.cost_type) },
    { key: 'amount_bdt', label: t('importFile.amountBdt'), type: 'money', total: true },
  ]);
  const nonLandedTotal = nonLanded.reduce((s, r) => s + (Number(r.amount_bdt) || 0), 0);

  const n = (v: unknown) => Number(v) || 0;
  const printSheet = () =>
    designed.print(
      {
        basic: {
          lc_file_no: file.file_no ?? '',
          lc_supplier: file.supplier_name ?? '',
          lc_currency: file.currency ? `${file.currency} @ ${file.fx_rate ?? '-'}` : '',
          lc_pi_no: file.pi_no ?? '',
          lc_lc_no: file.lc_no ?? '',
          lc_status: file.status ? t(`importFile.status.${file.status}`, file.status) : '',
          lc_posted_at: file.posted_at ? fmtDate(String(file.posted_at).slice(0, 10)) : '',
          lc_basis: basisText,
          lc_non_landed: nonLanded.map((r) => `${t(`importFile.costTypes.${r.cost_type}`, r.cost_type)} ${sep(r.amount_bdt)}`).join(' · '),
          lc_landed_grand: n(totals.landed_total),
          // The Total row reads only what it is handed.
          __foot: {
            lc_amount_fc: n(totals.amount_foreign),
            lc_amount_bdt: n(totals.amount_bdt),
            lc_landed_total: n(totals.landed_total),
            lc_costs: costTypes.reduce((s, c) => s + n(totals?.shares?.[c]), 0),
            ...Object.fromEntries(LC_COST_TYPES.map(([c]) => [`lc_share_${c}`, n(totals?.shares?.[c])])),
          },
        },
        products: items.map((r, i) => ({
          sl: i + 1,
          lc_product: [r.product_code, r.product_name].filter(Boolean).join(' · '),
          lc_hs_code: r.hs_code ?? '',
          lc_qty: n(r.qty),
          lc_unit: r.unit ?? '',
          lc_unit_price_fc: n(r.unit_price_foreign),
          lc_amount_fc: n(r.amount_foreign),
          lc_fx_rate: r.fx_rate ?? '',
          lc_amount_bdt: n(r.amount_bdt),
          ...Object.fromEntries(LC_COST_TYPES.map(([c]) => [`lc_share_${c}`, n(r.shares?.[c])])),
          lc_costs: costTypes.reduce((s, c) => s + n(r.shares?.[c]), 0),
          lc_landed_total: n(r.landed_total),
          lc_unit_cost: n(r.landed_unit_cost),
          lc_sales_price: n(r.sales_price),
          lc_suggested_price: n(r.suggested_sales_price),
        })),
      },
      () => print(),
    );

  const fileOptions = [
    { id: '', name: t('importReport.landed.pickFile') },
    ...files.map((f) => ({ id: String(f.id), name: [f.file_no, f.supplier_name].filter(Boolean).join(' · ') })),
  ];

  return (
    <div className="pb-6">
      <HelmetTitle title={sheetTitle} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-full md:w-80">
          <DropdownCommon
            id="landedFile"
            name="file"
            label={t('importReport.landed.file')}
            value={fileId}
            onChange={(e) => setSearchParams(e.target.value ? { file: e.target.value } : {})}
            data={fileOptions}
          />
        </div>
        <ReportButtons
          onSearch={() => (fileId ? run() : toast.info(t('importReport.landed.pickFile')))}
          onPrint={printSheet}
          onExcel={() =>
            exportReport(title, [headLine, basisText], cols, items, flatTotals, t('importReport.total'), nonLanded.length ? [excelSheet(t('importReport.landed.nonLanded'), nonLandedCols, nonLanded)] : [])
          }
          loading={loading}
          canOutput={items.length > 0}
        />
      </div>

      {fileId && data?.file && (
        <section className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 text-sm">
          <span className="text-base font-semibold">
            <FileLink row={{ file_id: fileId, file_no: file.file_no }} />
          </span>
          {file.status && <ImportStatusChip status={file.status} />}
          <span className="text-[rgb(var(--c-text-muted))]">{headLine}</span>
        </section>
      )}

      <ReportTable
        cols={cols}
        rows={items}
        totals={flatTotals}
        loading={loading}
        emptyText={fileId ? t('importReport.noRows') : t('importReport.landed.pickFile')}
      />

      {items.length > 0 && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 text-sm">
            <p className="mb-1 font-semibold text-[rgb(var(--c-text))]">{t('importReport.landed.nonLanded')}</p>
            <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importReport.landed.nonLandedHint')}</p>
            {nonLanded.length === 0 ? (
              <p className="text-[rgb(var(--c-text-muted))]">-</p>
            ) : (
              <table className="w-full">
                <tbody>
                  {nonLanded.map((r) => (
                    <tr key={r.cost_type} className="border-t border-[rgb(var(--c-border))]">
                      <td className="py-1">{t(`importFile.costTypes.${r.cost_type}`, r.cost_type)}</td>
                      <td className="py-1 text-right">{sep(r.amount_bdt)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-[rgb(var(--c-border))] font-semibold">
                    <td className="py-1">{t('importReport.total')}</td>
                    <td className="py-1 text-right">{sep(nonLandedTotal)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
          <div className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 text-sm">
            <p className="mb-1 font-semibold text-[rgb(var(--c-text))]">{t('importReport.landed.basis')}</p>
            <p className="text-[rgb(var(--c-text))]">{basisText}</p>
          </div>
        </div>
      )}

      {designed.node}
      <ReportPaper ref={ref} title={title} lines={[headLine]}>
        <PrintTable cols={cols} rows={items} totals={flatTotals} />
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', fontSize: 11 }}>
          <div style={{ flex: 1 }}>
            <h3>{t('importReport.landed.nonLanded')}</h3>
            <p style={{ marginBottom: 4 }}>{t('importReport.landed.nonLandedHint')}</p>
            {nonLanded.length > 0 && <PrintTable cols={nonLandedCols} rows={nonLanded} />}
          </div>
          <div style={{ flex: 1 }}>
            <h3>{t('importReport.landed.basis')}</h3>
            <p>{basisText}</p>
          </div>
        </div>
      </ReportPaper>
    </div>
  );
};

export default withImportGate(LandedCostSheet);
