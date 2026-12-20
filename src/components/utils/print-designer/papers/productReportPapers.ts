/**
 * Six product reports as Paper Layout papers: Product Statement, Product
 * Ledger, Godown Stock, IMEI Stock, Date-wise In/Out and Category-wise In/Out.
 * Their catalogues, default layouts, samples, the adapters that turn each
 * screen's rows into a paper's data, and the totals their foot rows read.
 *
 * One file for the six, as lpgPapers.ts holds the LPG reports: printTemplate.ts
 * only looks them up.
 *
 * ⚠️ Every report-specific line key carries the paper's prefix (ps_, pl_, gs_,
 * dw_, cw_) so it never renames or foots a column of another paper in the flat
 * maps. The product's own facts keep the names the stock papers use
 * (product_name, code, category, unit) and are composed the same way --
 * product_flat / product_lines / own_format, see composeProduct().
 *
 * ⚠️ Each default paper is the report's old print, column for column. No saved
 * layout = the old print itself; the screens only use this when one is saved.
 *
 * ⚠️ Type-only imports from printTemplate.ts: it imports this file, and a value
 * import back would be a cycle at module load.
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';
import i18n from '../../../../i18n';
import thousandSeparator from '../../utils-functions/thousandSeparator';

export type ProductReportDocType =
  | 'product_statement'
  | 'product_ledger'
  | 'godown_stock'
  | 'imei_stock'
  | 'date_wise_in_out'
  | 'category_wise_in_out';

const num = (value: any) => {
  const parsed = Number(String(value ?? '').replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

const COMMON_INFO: FieldDef[] = [
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** The composed product cells, as the stock papers offer them. */
const PRODUCT_COMPOSED: FieldDef[] = [
  { key: 'product_flat', name: 'Product — one line (own format)', group: 'line' },
  { key: 'product_lines', name: 'Product — stacked (own format)', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

const PRODUCT_NAME: FieldDef = { key: 'product_name', name: 'Product Name', group: 'line' };
const UNIT: FieldDef = { key: 'unit', name: 'Unit', group: 'line' };

type Spec = {
  name: string;
  hint: string;
  presetName: string;
  presetHint: string;
  info: FieldDef[];
  lines: FieldDef[];
  paper: () => PrintTemplate;
  sample: DocumentData;
};

/** The five layout numbers are printTemplate's MARGIN_LEFT / MARGIN_RIGHT / label width / padding / gap. */
const paper = (
  docType: ProductReportDocType,
  opts: {
    title: string;
    titleScale?: number;
    pad?: boolean;
    showTitle?: boolean;
    info: { field: string; label: string; hideIfEmpty?: boolean }[];
    infoAlign?: 'rows' | 'inline';
    columns: TableColumn[];
    totalRow: boolean;
    totalRowLabel?: string;
    bordered?: boolean;
    orientation?: 'portrait' | 'landscape';
    fontSize?: number;
  },
): PrintTemplate => ({
  version: 1,
  docType: docType as any,
  orientation: opts.orientation ?? 'portrait',
  pageSize: 'a4',
  fontSize: opts.fontSize ?? 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: opts.pad ?? true },
    {
      id: 'title',
      type: 'title',
      show: opts.showTitle ?? true,
      text: opts.title,
      align: 'center',
      scale: opts.titleScale ?? 1.5,
      underline: false,
    },
    {
      id: 'info',
      type: 'info',
      show: opts.info.length > 0,
      columns: 1,
      layout: opts.infoAlign ?? 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: opts.info,
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: opts.bordered ?? true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: opts.totalRow,
      totalRowLabel: opts.totalRowLabel ?? 'Total',
      columns: opts.columns,
    },
  ],
});

const SPECS: Record<ProductReportDocType, Spec> = {
  /* Product Statement: ProductStatementPrint -- pad, title, Branch / Product /
     Report Date, ten ruled columns, Total under Qty, Amount and Stock (the
     closing, not a sum). */
  product_statement: {
    name: 'Product Statement',
    hint: 'Reports -> Product Statement: every movement of a product, its rate and the running stock.',
    presetName: 'Standard Product Statement',
    presetHint: 'One row per movement: type, invoice, quantity, rates, amount and stock.',
    info: [
      { key: 'report_range', name: 'Report Date', group: 'voucher' },
      { key: 'ps_product', name: 'Product (filter)', group: 'product' },
      { key: 'total_ps_qty', name: 'Net Quantity', group: 'total', numeric: true },
      { key: 'total_ps_amount', name: 'Total Amount', group: 'total', numeric: true },
      { key: 'total_ps_stock', name: 'Closing Stock', group: 'total', numeric: true },
      ...COMMON_INFO,
    ],
    lines: [
      { key: 'sl', name: 'Sl. No.', group: 'line' },
      PRODUCT_NAME,
      UNIT,
      ...PRODUCT_COMPOSED,
      { key: 'ps_type', name: 'Type', group: 'line' },
      { key: 'ps_invoice_no', name: 'Inv. No.', group: 'line' },
      { key: 'ps_invoice_ref', name: 'Invoice Reference', group: 'line' },
      { key: 'ps_invoice_date', name: 'Inv. Date', group: 'line', format: 'date' },
      { key: 'ps_qty', name: 'Qty', group: 'line', numeric: true },
      { key: 'ps_purchase_price', name: 'Purchase Price', group: 'line', numeric: true },
      { key: 'ps_sales_price', name: 'Sales Price', group: 'line', numeric: true },
      { key: 'ps_amount', name: 'Amount', group: 'line', numeric: true },
      { key: 'ps_stock', name: 'Stock', group: 'line', numeric: true },
    ],
    paper: () =>
      paper('product_statement', {
        title: 'Product Statement',
        info: [
          { field: 'branch_name', label: 'Branch' },
          { field: 'ps_product', label: 'Product' },
          { field: 'report_range', label: 'Report Date' },
        ],
        totalRow: true,
        columns: [
          { field: 'sl', label: '#', width: 5, align: 'center' },
          { field: 'product_flat', label: 'NAME', width: 19, align: 'left', pattern: '{product_name}' },
          { field: 'ps_type', label: 'TYPE', width: 9, align: 'center' },
          { field: 'ps_invoice_no', label: 'INV. NO.', width: 12, align: 'center', subField: 'ps_invoice_ref' },
          { field: 'ps_invoice_date', label: 'INV. DATE', width: 9, align: 'center' },
          { field: 'ps_qty', label: 'QTY', width: 8, align: 'right' },
          { field: 'ps_purchase_price', label: 'PUR PRICE', width: 9, align: 'right' },
          { field: 'ps_sales_price', label: 'SAL PRICE', width: 9, align: 'right' },
          { field: 'ps_amount', label: 'AMOUNT', width: 10, align: 'right' },
          { field: 'ps_stock', label: 'STOCK', width: 10, align: 'right' },
        ],
      }),
    sample: {
      basic: { report_range: '01/12/2026 - 08/12/2026', ps_product: 'Sample Cement 50kg', branch_name: 'Head Office', ps_closing: 70 },
      products: [
        { product_name: 'Sample Cement 50kg', unit: 'Bag', ps_type: 'Opening', ps_invoice_no: 'Opening', ps_qty: 0, ps_purchase_price: 0, ps_sales_price: 0, ps_amount: 0, ps_stock: 50 },
        { product_name: 'Sample Cement 50kg', unit: 'Bag', ps_type: 'Purchase', ps_invoice_no: '2-261200004', ps_invoice_date: '2026-12-02', ps_qty: 40, ps_purchase_price: 520, ps_sales_price: 0, ps_amount: 20800, ps_stock: 90 },
        { product_name: 'Sample Cement 50kg', unit: 'Bag', ps_type: 'Sales', ps_invoice_no: '3-261200011', ps_invoice_ref: 'Inv. 3-261200009', ps_invoice_date: '2026-12-05', ps_qty: -20, ps_purchase_price: 0, ps_sales_price: 560, ps_amount: 11200, ps_stock: 70 },
      ],
    },
  },

  /* Product Ledger: ProductLedgerDataPrint -- pad, title, Branch / Product /
     Report Date, an Opening row then one row per voucher with the running stock,
     Total under the six movement columns. */
  product_ledger: {
    name: 'Product Ledger',
    hint: 'Reports -> Product Ledger: one product, opening, each voucher that moved it, and the stock after it.',
    presetName: 'Standard Product Ledger',
    presetHint: 'Opening, purchase, sales and returns, product in/out and the running stock.',
    info: [
      { key: 'report_range', name: 'Report Date', group: 'voucher' },
      { key: 'pl_product', name: 'Product (filter)', group: 'product' },
      ...COMMON_INFO,
    ],
    lines: [
      { key: 'pl_sl', name: 'Sl. No.', group: 'line' },
      { key: 'pl_invoice_no', name: 'Invoice No.', group: 'line' },
      { key: 'pl_invoice_ref', name: 'Invoice Reference', group: 'line' },
      { key: 'pl_reason', name: 'Reason', group: 'line' },
      { key: 'pl_date', name: 'VR. Date', group: 'line' },
      { key: 'pl_opening', name: 'Opening', group: 'line', numeric: true },
      { key: 'pl_purchase', name: 'Purchase', group: 'line', numeric: true },
      { key: 'pl_sales_return', name: 'Sales Return', group: 'line', numeric: true },
      { key: 'pl_sales', name: 'Sales', group: 'line', numeric: true },
      { key: 'pl_purchase_return', name: 'Purchase Return', group: 'line', numeric: true },
      { key: 'pl_product_in', name: 'Product In', group: 'line', numeric: true },
      { key: 'pl_product_out', name: 'Product Out', group: 'line', numeric: true },
      { key: 'pl_stock', name: 'Stock', group: 'line', numeric: true },
      { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
    ],
    paper: () =>
      paper('product_ledger', {
        title: 'Product In Out',
        info: [
          { field: 'branch_name', label: 'Branch' },
          { field: 'pl_product', label: 'Item/Product' },
          { field: 'report_range', label: 'Report Date' },
        ],
        totalRow: true,
        columns: [
          { field: 'pl_sl', label: 'SL. NO.', width: 5, align: 'center' },
          { field: 'pl_invoice_no', label: 'INVOICE NO.', width: 12, align: 'left', subField: 'pl_invoice_ref' },
          { field: 'pl_reason', label: 'REASON', width: 12, align: 'left' },
          { field: 'pl_date', label: 'VR. DATE', width: 9, align: 'center' },
          { field: 'pl_opening', label: 'OPENING', width: 7, align: 'right' },
          { field: 'pl_purchase', label: 'PURCHASE', width: 7, align: 'right' },
          { field: 'pl_sales_return', label: 'SALES RETURN', width: 7, align: 'right' },
          { field: 'pl_sales', label: 'SALES', width: 7, align: 'right' },
          { field: 'pl_purchase_return', label: 'PURCHASE RETURN', width: 8, align: 'right' },
          { field: 'pl_product_in', label: 'PRODUCT IN', width: 8, align: 'right' },
          { field: 'pl_product_out', label: 'PRODUCT OUT', width: 9, align: 'right' },
          { field: 'pl_stock', label: 'STOCK', width: 9, align: 'right' },
        ],
      }),
    sample: {
      basic: { report_range: '01/12/2026 - 08/12/2026', pl_product: 'Sample Cement 50kg', branch_name: 'Head Office' },
      products: [
        { pl_sl: '-', pl_invoice_no: 'Opening', pl_opening: 50, pl_stock: 50 },
        { pl_sl: 1, pl_invoice_no: '2-261200004', pl_reason: 'Purchase', pl_date: '02/12/2026', pl_purchase: 40, pl_stock: 90 },
        { pl_sl: 2, pl_invoice_no: '3-261200011', pl_reason: 'Sales', pl_date: '05/12/2026', pl_sales: 20, pl_stock: 70 },
        { pl_sl: 3, pl_invoice_no: '6-261200002', pl_reason: 'Sales Return', pl_date: '06/12/2026', pl_sales_return: 2, pl_stock: 72 },
      ],
    },
  },

  /* Godown Stock: the screen's own print -- no pad, no title, Branch /
     Warehouse / End Date, five ruled columns, no total. */
  godown_stock: {
    name: 'Godown Stock',
    hint: 'Reports -> Godown Stock: what each warehouse holds on a date, product by product.',
    presetName: 'Standard Godown Stock',
    presetHint: 'One row per warehouse and product: unit and stock quantity.',
    info: [
      { key: 'gs_warehouse', name: 'Warehouse (filter)', group: 'voucher' },
      { key: 'gs_end_date', name: 'End Date', group: 'voucher' },
      { key: 'total_gs_stock_qty', name: 'Total Stock', group: 'total', numeric: true },
      { key: 'line_count', name: 'Number of Products', group: 'total', numeric: true },
      ...COMMON_INFO,
    ],
    lines: [
      { key: 'sl', name: 'Sl. No.', group: 'line' },
      { key: 'gs_warehouse_name', name: 'Warehouse', group: 'line' },
      { key: 'gs_branch', name: 'Branch', group: 'line' },
      PRODUCT_NAME,
      { key: 'code', name: 'Code', group: 'line' },
      UNIT,
      ...PRODUCT_COMPOSED,
      { key: 'gs_stock_qty', name: 'Stock (Qty)', group: 'line', numeric: true },
    ],
    paper: () =>
      paper('godown_stock', {
        title: 'Godown Stock Report',
        pad: false,
        showTitle: false,
        info: [
          { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
          { field: 'gs_warehouse', label: 'Warehouse' },
          { field: 'gs_end_date', label: 'End Date', hideIfEmpty: true },
        ],
        totalRow: false,
        columns: [
          { field: 'sl', label: 'Sl. No', width: 9, align: 'center' },
          { field: 'gs_warehouse_name', label: 'Warehouse', width: 26, align: 'left' },
          { field: 'product_flat', label: 'Product', width: 35, align: 'left', pattern: '{product_name}' },
          { field: 'unit', label: 'Unit', width: 12, align: 'left' },
          { field: 'gs_stock_qty', label: 'Stock (Qty)', width: 18, align: 'right' },
        ],
      }),
    sample: {
      basic: { branch_name: 'Head Office', gs_warehouse: 'All Warehouses', gs_end_date: '08/12/2026' },
      products: [
        { gs_warehouse_name: 'Main Godown', product_name: 'Sample Cement 50kg', unit: 'Bag', gs_stock_qty: 70 },
        { gs_warehouse_name: 'Main Godown', product_name: 'Sample Rod 10mm', unit: 'Kg', gs_stock_qty: 1250 },
        { gs_warehouse_name: 'Shop Store', product_name: 'Sample Tiles 12x12', unit: 'Box', gs_stock_qty: 36 },
      ],
    },
  },

  /* IMEI Stock: the screen's own print -- a plain numbered list of the IMEIs
     still in stock, no pad, no title, no rules. */
  imei_stock: {
    name: 'IMEI Stock',
    hint: 'Reports -> IMEI Stock: the IMEIs of one product still in stock.',
    presetName: 'Standard IMEI Stock',
    presetHint: 'A numbered list of the IMEIs still in stock.',
    info: [
      { key: 'im_product', name: 'Product (filter)', group: 'product' },
      { key: 'line_count', name: 'Number of IMEIs', group: 'total', numeric: true },
      ...COMMON_INFO,
    ],
    lines: [
      { key: 'sl', name: 'Sl. No.', group: 'line' },
      { key: 'imei', name: 'IMEI', group: 'line' },
    ],
    paper: () =>
      paper('imei_stock', {
        title: 'IMEI Stock',
        pad: false,
        showTitle: false,
        info: [],
        totalRow: false,
        bordered: false,
        columns: [
          { field: 'sl', label: '', width: 8, align: 'right' },
          { field: 'imei', label: '', width: 92, align: 'left' },
        ],
      }),
    sample: {
      basic: { im_product: 'Sample Phone X1', branch_name: 'Head Office' },
      products: [{ imei: '356789100000011' }, { imei: '356789100000029' }, { imei: '356789100000037' }],
    },
  },

  /* Date-wise In/Out: DateWiseInOutPrint (the list, not the one-day detail) --
     pad, title, seven ruled columns, Total under the five figures. */
  date_wise_in_out: {
    name: 'Date-wise In/Out',
    hint: 'Reports -> Date Wise In Out: per day, what came in, went out, damage, over and the balance.',
    presetName: 'Standard Date-wise In/Out',
    presetHint: 'One row per day: in, out, damage, over and balance.',
    info: [
      { key: 'report_range', name: 'Report Date', group: 'voucher' },
      { key: 'dw_product', name: 'Product (filter)', group: 'product' },
      ...COMMON_INFO,
    ],
    lines: [
      { key: 'sl', name: 'Sl. No.', group: 'line' },
      { key: 'dw_date', name: 'Date', group: 'line' },
      PRODUCT_NAME,
      ...PRODUCT_COMPOSED,
      { key: 'dw_in_qty', name: 'In Qty', group: 'line', numeric: true },
      { key: 'dw_out_qty', name: 'Out Qty', group: 'line', numeric: true },
      { key: 'dw_damage', name: 'Damage', group: 'line', numeric: true },
      { key: 'dw_over', name: 'Over', group: 'line', numeric: true },
      { key: 'dw_balance', name: 'Balance', group: 'line', numeric: true },
    ],
    paper: () =>
      paper('date_wise_in_out', {
        title: 'Date Wise In Out',
        titleScale: 1.4,
        info: [],
        totalRow: true,
        columns: [
          { field: 'sl', label: 'Sl. No.', width: 10, align: 'center' },
          { field: 'dw_date', label: 'Date', width: 15, align: 'center' },
          { field: 'dw_in_qty', label: 'In Qty', width: 15, align: 'right' },
          { field: 'dw_out_qty', label: 'Out Qty', width: 15, align: 'right' },
          { field: 'dw_damage', label: 'Damage', width: 15, align: 'right' },
          { field: 'dw_over', label: 'Over', width: 15, align: 'right' },
          { field: 'dw_balance', label: 'Balance', width: 15, align: 'right' },
        ],
      }),
    sample: {
      basic: { report_range: '01/12/2026 - 08/12/2026', branch_name: 'Head Office' },
      products: [
        { dw_date: '01/12/2026', product_name: 'Sample Rice', dw_in_qty: 1200, dw_out_qty: 800, dw_damage: 10, dw_over: 0, dw_balance: 390 },
        { dw_date: '02/12/2026', product_name: 'Sample Rice', dw_in_qty: 0, dw_out_qty: 300, dw_damage: 0, dw_over: 5, dw_balance: -295 },
        { dw_date: '03/12/2026', product_name: 'Sample Rice', dw_in_qty: 900, dw_out_qty: 450, dw_damage: 0, dw_over: 0, dw_balance: 450 },
      ],
    },
  },

  /* Category-wise In/Out: CatWiseInOutPrint -- pad, title, the date line, a
     heading per category, its products, its total, and the Grand Total. */
  category_wise_in_out: {
    name: 'Category-wise In/Out',
    hint: 'Reports -> Category Wise In & Out: quantities per product, grouped by category, with category totals.',
    presetName: 'Standard Category-wise In/Out',
    presetHint: 'Products under their category heading, a total per category and the grand total.',
    info: [
      { key: 'report_range', name: 'Report Date', group: 'voucher' },
      { key: 'cw_category', name: 'Category (filter)', group: 'product' },
      { key: 'cw_report_type', name: 'Report Type', group: 'voucher' },
      { key: 'total_cw_qty', name: 'Grand Total Quantity', group: 'total', numeric: true },
      ...COMMON_INFO,
    ],
    lines: [
      { key: 'cw_sl', name: 'Sl. No.', group: 'line' },
      PRODUCT_NAME,
      { key: 'category', name: 'Category', group: 'line' },
      UNIT,
      ...PRODUCT_COMPOSED,
      { key: 'cw_qty', name: 'Quantity', group: 'line', numeric: true },
      { key: 'cw_qty_unit', name: 'Quantity with Unit', group: 'line' },
    ],
    paper: () =>
      paper('category_wise_in_out', {
        title: 'Category Wise In/Out Report',
        titleScale: 1.1,
        info: [{ field: 'report_range', label: 'Date' }],
        infoAlign: 'inline',
        totalRow: true,
        totalRowLabel: 'Grand Total:',
        columns: [
          { field: 'cw_sl', label: 'Sl', width: 8, align: 'center' },
          { field: 'product_flat', label: 'Product', width: 67, align: 'left', pattern: '{product_name}' },
          { field: 'cw_qty_unit', label: 'Quantity', width: 25, align: 'right' },
        ],
      }),
    sample: {
      basic: { report_range: '01/12/2026 to 08/12/2026', branch_name: 'Head Office' },
      products: [
        { __heading: 'Category: Cement' },
        { cw_sl: 1, product_name: 'Sample Cement 50kg', category: 'Cement', unit: 'Bag', cw_qty: 120, cw_qty_unit: '120 Bag' },
        { cw_sl: 2, product_name: 'Sample White Cement', category: 'Cement', unit: 'Bag', cw_qty: 15, cw_qty_unit: '15 Bag' },
        { __subtotal: true, __bold: true, product_name: 'Cement Total:', cw_qty_unit: '135' },
        { __heading: 'Category: Rod' },
        { cw_sl: 3, product_name: 'Sample Rod 10mm', category: 'Rod', unit: 'Kg', cw_qty: 800, cw_qty_unit: '800 Kg' },
        { __subtotal: true, __bold: true, product_name: 'Rod Total:', cw_qty_unit: '800' },
      ],
    },
  },
};

export const PRODUCT_REPORT_DOC_TYPES = Object.keys(SPECS) as ProductReportDocType[];

export const isProductReportDocType = (docType: string): docType is ProductReportDocType =>
  docType in SPECS;

export const PRODUCT_REPORT_PAPER_LIST = PRODUCT_REPORT_DOC_TYPES.map((id) => ({
  id,
  name: SPECS[id].name,
  hint: SPECS[id].hint,
}));

export const productReportInfoFields = (docType: ProductReportDocType) => SPECS[docType].info;
export const productReportLineFields = (docType: ProductReportDocType) => SPECS[docType].lines;
export const productReportPaper = (docType: ProductReportDocType) => SPECS[docType].paper();
export const productReportSample = (docType: ProductReportDocType) => SPECS[docType].sample;
export const productReportPresets = (docType: ProductReportDocType): PresetDef[] => [
  { id: 'standard', name: SPECS[docType].presetName, hint: SPECS[docType].presetHint, build: SPECS[docType].paper },
];

/** For printTemplate's flat by-key maps. */
export const ALL_PRODUCT_REPORT_INFO_FIELDS = PRODUCT_REPORT_DOC_TYPES.flatMap((id) => SPECS[id].info);
export const ALL_PRODUCT_REPORT_LINE_FIELDS = PRODUCT_REPORT_DOC_TYPES.flatMap((id) => SPECS[id].lines);

/** The figure columns these papers foot as plain sums (DocumentPrint's totals map). */
const SUMMED_KEYS = [
  'ps_qty', 'ps_amount',
  'pl_purchase', 'pl_sales_return', 'pl_sales', 'pl_purchase_return', 'pl_product_in', 'pl_product_out',
  'gs_stock_qty',
  'dw_in_qty', 'dw_out_qty', 'dw_damage', 'dw_over', 'dw_balance',
  'cw_qty',
];

/**
 * What the Total row reads for these papers. Category subtotal rows are left
 * out, or the grand total would count every category twice. `ps_stock` foots
 * with the report's closing stock, as the old sheet did -- a running stock
 * added up is nonsense. `cw_qty_unit` is a text column, footed with the sum.
 */
export const productReportTotals = (rows: any[], basic: any): Record<string, number> => {
  const lines = rows.filter((row) => !row?.__subtotal && !row?.__heading);
  const out: Record<string, number> = Object.fromEntries(
    SUMMED_KEYS.map((key) => [`total_${key}`, lines.reduce((sum, row) => sum + num(row?.[key]), 0)]),
  );
  out.total_ps_stock = num(basic?.ps_closing);
  out.total_cw_qty_unit = out.total_cw_qty;
  return out;
};

/* ------------------------------------------------------------------ */
/* Adapters: the screen's rows -> the paper's data                     */
/* ------------------------------------------------------------------ */

const refText = (ref: any) => (ref ? i18n.t('common:deliveryInvoiceRef', { no: ref }) : '');

/** ProductStatement's `details` rows and `totals`. */
export const toProductStatementData = (
  rows: any[],
  totals: any,
  heading: { branchName: string; productName: string; range: string },
): DocumentData => ({
  basic: {
    branch_name: heading.branchName,
    ps_product: heading.productName,
    report_range: heading.range,
    ps_closing: num(totals?.closing),
  },
  products: (Array.isArray(rows) ? rows : []).map((row) => ({
    product_name: row?.product_name || '-',
    unit: row?.unit || '',
    ps_type: row?.type || '-',
    ps_invoice_no: row?.invoice_no || (row?.type === 'Opening' ? 'Opening' : ''),
    ps_invoice_ref: refText(row?.invoice_ref),
    ps_invoice_date: row?.invoice_date || '',
    ps_qty: num(row?.qty),
    ps_purchase_price: num(row?.purchase_price),
    ps_sales_price: num(row?.sales_price),
    ps_amount: num(row?.amount),
    ps_stock: num(row?.stock),
  })),
});

const pick = (row: any, keys: string[], fallback: any = '') => {
  for (const key of keys) {
    const value = row?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return fallback;
};

/** ProductLedgerData's rows, laid out as ProductLedgerDataPrint lays them: Opening first, running stock after. */
export const toProductLedgerData = (
  rows: any[],
  heading: { branchName: string; productName: string; range: string },
): DocumentData => {
  const safe = Array.isArray(rows) ? rows : [];
  const openingRow = safe.find((row) => row?.label === 'Opening') ?? {};
  let running = num(pick(openingRow, ['stock', 'balance', 'opening', 'opening_qty'], 0));

  const details = safe
    .filter((row) => row?.label !== 'Opening' && row?.label !== 'Total')
    .map((row, index) => {
      const purchase = num(pick(row, ['purchase', 'purchase_qty'], 0));
      const salesReturn = num(pick(row, ['sales_return', 'salesReturn', 'sale_return'], 0));
      const sales = num(pick(row, ['sales', 'sale', 'sales_qty'], 0));
      const purchaseReturn = num(pick(row, ['purchase_return', 'purchaseReturn'], 0));
      const productOut = num(row?.product_out);
      const productIn = num(row?.product_in);
      running += purchase + salesReturn + productIn - sales - purchaseReturn - productOut;

      return {
        pl_sl: row?.sl ?? index + 1,
        pl_invoice_no: pick(row, ['invoice_no', 'invoice', 'vr_no', 'label'], '-'),
        pl_invoice_ref: refText(row?.invoice_ref),
        pl_reason: row?.reason ?? '',
        pl_date: pick(row, ['vr_date', 'date', 'trx_date'], '-'),
        pl_purchase: purchase,
        pl_sales_return: salesReturn,
        pl_sales: sales,
        pl_purchase_return: purchaseReturn,
        pl_product_in: productIn,
        pl_product_out: productOut,
        pl_stock: running,
      };
    });

  return {
    basic: { branch_name: heading.branchName, pl_product: heading.productName, report_range: heading.range },
    products: [
      {
        pl_sl: '-',
        pl_invoice_no: 'Opening',
        pl_opening: num(pick(openingRow, ['opening', 'opening_qty'], 0)),
        pl_stock: num(pick(openingRow, ['stock', 'balance', 'opening', 'opening_qty'], 0)),
      },
      ...details,
    ],
  };
};

/** GodownStockReport's rows. The stock is rounded, as the old sheet printed it. */
export const toGodownStockData = (
  rows: any[],
  heading: { branchName: string; warehouse: string; endDate: string },
): DocumentData => ({
  basic: { branch_name: heading.branchName, gs_warehouse: heading.warehouse, gs_end_date: heading.endDate },
  products: (Array.isArray(rows) ? rows : []).map((row) => ({
    gs_warehouse_name: row?.warehouse || '',
    gs_branch: row?.branch_name || '',
    product_name: row?.product_name || '',
    code: row?.product_code || '',
    unit: row?.unit || '-',
    gs_stock_qty: Math.round(num(row?.stock_qty)),
  })),
});

/** ImeiStock's list of IMEIs. */
export const toImeiStockData = (
  imeis: string[],
  heading: { branchName: string; productName: string },
): DocumentData => ({
  basic: { branch_name: heading.branchName, im_product: heading.productName },
  products: (Array.isArray(imeis) ? imeis : []).map((imei) => ({ imei })),
});

/** DateWiseInOut's rows -- their figures arrive formatted ("1,200" / "-"). */
export const toDateWiseInOutData = (
  rows: any[],
  heading: { branchName: string; productName: string; range: string },
): DocumentData => ({
  basic: { branch_name: heading.branchName, dw_product: heading.productName, report_range: heading.range },
  products: (Array.isArray(rows) ? rows : []).map((row) => ({
    dw_date: row?.vr_date || '-',
    product_name: row?.product_name || '',
    dw_in_qty: num(row?.in_qty),
    dw_out_qty: num(row?.out_qty),
    dw_damage: num(row?.damage),
    dw_over: num(row?.over),
    dw_balance: num(row?.stock),
  })),
});

/** CatWiseInOut's rows, grouped as CatWiseInOutPrint groups them: heading, products, category total. */
export const toCategoryWiseInOutData = (
  rows: any[],
  heading: { branchName: string; category: string; reportType: string; range: string },
): DocumentData => {
  const t = (key: string, options?: any) => String(i18n.t(key, { ns: 'common', ...options }));
  const groups = new Map<string, any[]>();
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const key = row?.cat_name || t('reportUiA.catwiseinout.unknown');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  });

  const products: any[] = [];
  groups.forEach((items, category) => {
    products.push({ __heading: `${t('reportUiA.catwiseinout.categoryColon')} ${category}` });
    items.forEach((row) =>
      products.push({
        cw_sl: row?.sl_number ?? '',
        product_name: row?.product_name || '',
        category: row?.cat_name || '',
        unit: row?.unit || '',
        cw_qty: num(row?.quantity),
        cw_qty_unit: `${thousandSeparator(num(row?.quantity))} ${row?.unit || ''}`.trim(),
      }),
    );
    // __bold marks a structural row, as the other papers do (grouping stays off).
    products.push({
      __subtotal: true,
      __bold: true,
      product_name: t('reportUiA.catwiseinout.categoryTotal', { category }),
      cw_qty_unit: thousandSeparator(items.reduce((sum, row) => sum + num(row?.quantity), 0)),
    });
  });

  return {
    basic: {
      branch_name: heading.branchName,
      cw_category: heading.category,
      cw_report_type: heading.reportType,
      report_range: heading.range,
    },
    products,
  };
};
