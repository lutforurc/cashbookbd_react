/**
 * The Tiles Purchase Report as a designer paper (`tiles_purchase`): its two
 * catalogues, its default layout, the preview's sample and the adapter.
 *
 * The screen has no data source yet (see TilesPurchaseReport.tsx), so nothing
 * prints today; the paper is ready for when it has. Each purchase invoice is a
 * HEADING row (supplier, invoice no, month, date) with its lines under it --
 * the old sheet's one table per invoice, in one table. `tp_sn` restarts at
 * each invoice, as the old sheet's SN does.
 *
 * Figures that are not footed come in already written the old sheet's way
 * (2 or 4 decimals, '-' for nothing); the footed ones come as numbers.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

/** The columns the Total row foots -- DocumentPrint's totals map lists the same keys. */
export const TILES_PURCHASE_FOOTED_KEYS = [
  'tp_box', 'tp_sft', 'tp_monthly_total', 'tp_broken_total', 'tp_quarterly_total',
  'tp_offer_total', 'tp_invoice', 'tp_quantity', 'tp_total',
];

export const TILES_PURCHASE_INFO_FIELDS: FieldDef[] = [
  { key: 'tp_month', name: 'Month', group: 'voucher' },
  { key: 'tp_invoice_count', name: 'Number of Invoices', group: 'total' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

const figure = (key: string, name: string): FieldDef =>
  TILES_PURCHASE_FOOTED_KEYS.includes(key)
    ? { key, name, group: 'line', numeric: true, ...(key === 'tp_quantity' ? { format: 'count' as const } : {}) }
    : { key, name, group: 'line' };

export const TILES_PURCHASE_LINE_FIELDS: FieldDef[] = [
  { key: 'tp_sn', name: 'SN', group: 'line' },
  { key: 'tp_supplier', name: 'Supplier', group: 'line' },
  { key: 'tp_invoice_no', name: 'Invoice No', group: 'line' },
  { key: 'tp_invoice_date', name: 'Invoice Date', group: 'line' },
  { key: 'tp_code', name: 'Code', group: 'line' },
  { key: 'tp_size', name: 'Size', group: 'line' },
  figure('tp_box', 'Box'),
  figure('tp_company_measurement', 'Company Measurement'),
  figure('tp_sft', 'SFT'),
  figure('tp_rate', 'Rate'),
  figure('tp_without_measurement', 'Without Measurement'),
  figure('tp_monthly', 'Monthly SFT'),
  figure('tp_monthly_total', 'Monthly Total'),
  figure('tp_broken', 'Broken SFT'),
  figure('tp_broken_total', 'Broken Total'),
  figure('tp_quarterly', 'Quarterly SFT'),
  figure('tp_quarterly_total', 'Quarterly Total'),
  figure('tp_offer', 'Offer SFT'),
  figure('tp_offer_total', 'Offer Total'),
  figure('tp_invoice', 'Invoice'),
  figure('tp_actual_per_sft', 'Actual Price/SFT'),
  figure('tp_actual_per_pcs', 'Actual Price/pcs'),
  figure('tp_quantity', 'Quaty'),
  figure('tp_total', 'Total'),
];

const col = (field: string, label: string, width: number, group?: string): TableColumn => ({
  field,
  label,
  width,
  align: field === 'tp_sn' ? 'center' : field === 'tp_code' || field === 'tp_size' ? 'left' : 'right',
  ...(group ? { group } : {}),
});

/** Today's sheet: no pad, a heading per invoice, 21 columns, the Total row. */
export const tilesPurchasePaper = (): PrintTemplate => ({
  version: 1,
  docType: 'tiles_purchase',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 8,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: false },
    { id: 'title', type: 'title', show: false, text: 'Tiles Purchase Report', align: 'center', scale: 1.5, underline: false },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        col('tp_sn', 'SN', 3),
        col('tp_code', 'Code', 9),
        col('tp_size', 'Size', 4),
        col('tp_box', 'Box', 4),
        col('tp_company_measurement', 'Company Measurement', 5),
        col('tp_sft', 'SFT', 5),
        col('tp_rate', 'Rate', 4),
        col('tp_without_measurement', 'Without Measurement', 5),
        col('tp_monthly', 'SFT', 4, 'Monthly'),
        col('tp_monthly_total', 'Total', 5, 'Monthly'),
        col('tp_broken', 'SFT', 4, 'Broken'),
        col('tp_broken_total', 'Total', 5, 'Broken'),
        col('tp_quarterly', 'SFT', 4, 'Quarterly'),
        col('tp_quarterly_total', 'Total', 5, 'Quarterly'),
        col('tp_offer', 'SFT', 4, 'Offer'),
        col('tp_offer_total', 'Total', 5, 'Offer'),
        col('tp_invoice', 'Invoice', 6),
        col('tp_actual_per_sft', 'Actual Price/SFT', 5),
        col('tp_actual_per_pcs', 'Actual Price/pcs', 5),
        col('tp_quantity', 'Quaty', 4),
        col('tp_total', 'Total', 6),
      ],
    },
  ],
});

export const TILES_PURCHASE_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Tiles Purchase',
    hint: 'A heading per purchase invoice, one row per tile with its commissions.',
    build: tilesPurchasePaper,
  },
];

export const TILES_PURCHASE_SAMPLE: DocumentData = {
  basic: { tp_month: 'Dec 2026', tp_invoice_count: '1', branch_name: 'Head Office' },
  products: [
    { __heading: 'Sample Ceramics Ltd.  —  Invoice No: 4-261200001   Month: Dec-26   Invoice Date: 02-12-26' },
    {
      tp_sn: 1, tp_supplier: 'Sample Ceramics Ltd.', tp_invoice_no: '4-261200001', tp_invoice_date: '02-12-26',
      tp_code: 'FT-6060-01', tp_size: '60x60', tp_box: 50, tp_company_measurement: '15.5000', tp_sft: 775,
      tp_rate: '62.00', tp_without_measurement: '82.37', tp_monthly: '2.00', tp_monthly_total: 1550,
      tp_broken: '0.4650', tp_broken_total: 360.38, tp_quarterly: '1.00', tp_quarterly_total: 775,
      tp_offer: '-', tp_offer_total: 0, tp_invoice: 48050, tp_actual_per_sft: '58.54',
      tp_actual_per_pcs: '226.84', tp_quantity: 200, tp_total: 45368,
    },
  ],
};

type Invoice = { invoice: { supplier: string; invoiceNo: string; invoiceDate: string }; rows: any[] };

/**
 * The screen's invoices (the ones with no missing settings) as a
 * `tiles_purchase` paper's data. `fmt` and the two date writers are the
 * screen's, so a figure reads as the old sheet writes it.
 */
export const toTilesPurchaseDocumentData = (
  invoices: Invoice[],
  month: string,
  fmt: (n: number, decimals?: number) => string,
  monthOf: (date: string) => string,
  dateOf: (date: string) => string,
): DocumentData => {
  const list = Array.isArray(invoices) ? invoices : [];
  const products: any[] = [];

  for (const { invoice, rows } of list) {
    const date = dateOf(invoice.invoiceDate);
    products.push({
      __heading: `${invoice.supplier}  —  Invoice No: ${invoice.invoiceNo}   Month: ${monthOf(invoice.invoiceDate)}   Invoice Date: ${date}`,
    });
    rows.forEach((r, index) => {
      products.push({
        tp_sn: index + 1,
        tp_supplier: invoice.supplier,
        tp_invoice_no: invoice.invoiceNo,
        tp_invoice_date: date,
        tp_code: r.code,
        tp_size: r.size,
        tp_box: r.box,
        tp_company_measurement: fmt(r.companyMeasurement, 4),
        tp_sft: r.sft,
        tp_rate: fmt(r.rate),
        tp_without_measurement: fmt(r.withoutMeasurement),
        tp_monthly: fmt(r.monthly),
        tp_monthly_total: r.monthlyTotal,
        tp_broken: fmt(r.broken, 4),
        tp_broken_total: r.brokenTotal,
        tp_quarterly: fmt(r.quarterly),
        tp_quarterly_total: r.quarterlyTotal,
        tp_offer: fmt(r.offer),
        tp_offer_total: r.offerTotal,
        tp_invoice: r.invoice,
        tp_actual_per_sft: fmt(r.actualPerSft),
        tp_actual_per_pcs: fmt(r.actualPerPcs),
        tp_quantity: r.quantity,
        tp_total: r.total,
      });
    });
  }

  return { basic: { tp_month: month, tp_invoice_count: String(list.length) }, products };
};
