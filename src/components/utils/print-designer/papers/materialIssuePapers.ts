/**
 * Material Issue as three designer papers: the Summary Report, the
 * Product-wise Report and the issue slip itself.
 *
 * The two reports are the same columns as their screens; the slip carries the
 * issue's own facts and its item table. A saved layout is the only trigger --
 * a branch that has none prints the screen's old sheet.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see listPaperKit.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';
import { listPaper, listPreset } from './listPaperKit';

const COMMON_INFO: FieldDef[] = [
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const MATERIAL_ISSUE_SUMMARY_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'mi_warehouse', name: 'Warehouse', group: 'voucher' },
  { key: 'mi_total_qty', name: 'Total Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'mi_issue_qty', name: 'Issued Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'mi_remaining', name: 'Remaining Quantity', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const MATERIAL_ISSUE_SUMMARY_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'mi_product', name: 'Material', group: 'line' },
  { key: 'mi_unit', name: 'Unit', group: 'line' },
  { key: 'mi_total_qty', name: 'Total Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'mi_issue_qty', name: 'Issue Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'mi_remaining', name: 'Remaining', group: 'line', numeric: true, format: 'money' },
];

export const materialIssueSummaryPaper = (): PrintTemplate =>
  listPaper({
    docType: 'material_issue_summary',
    title: 'Materials Issue — Summary',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'mi_warehouse', label: 'Warehouse' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 6, align: 'center' },
      { field: 'mi_product', label: 'Material', width: 38, align: 'left' },
      { field: 'mi_unit', label: 'Unit', width: 10, align: 'center' },
      { field: 'mi_total_qty', label: 'Total Qty', width: 15, align: 'right' },
      { field: 'mi_issue_qty', label: 'Issue Qty', width: 15, align: 'right' },
      { field: 'mi_remaining', label: 'Remaining', width: 16, align: 'right' },
    ],
    totalRow: true,
    totalRowLabel: 'Total',
  });

export const MATERIAL_ISSUE_SUMMARY_PRESETS: PresetDef[] = [
  listPreset('Standard Materials Issue Summary', 'Every material’s received, issued and remaining quantities in the period.', materialIssueSummaryPaper),
];

export const MATERIAL_ISSUE_SUMMARY_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', mi_warehouse: 'Main Store', branch_name: 'Head Office' },
  products: [
    { sl: 1, mi_product: 'Cement (Shah)', mi_unit: 'Bag', mi_total_qty: 1200, mi_issue_qty: 940, mi_remaining: 260 },
    { sl: 2, mi_product: 'Rod 12mm', mi_unit: 'Kg', mi_total_qty: 8500, mi_issue_qty: 6100, mi_remaining: 2400 },
    { sl: 3, mi_product: 'Bricks (1st Class)', mi_unit: 'Pcs', mi_total_qty: 25000, mi_issue_qty: 18400, mi_remaining: 6600 },
  ],
};

export const MATERIAL_ISSUE_PRODUCT_WISE_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'mi_product_name', name: 'Material', group: 'voucher' },
  { key: 'mi_total_qty', name: 'Total Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'mi_issue_qty', name: 'Issued Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'mi_remaining', name: 'Remaining Quantity', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const MATERIAL_ISSUE_PRODUCT_WISE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'mi_date', name: 'Date', group: 'line' },
  { key: 'mi_description', name: 'Description', group: 'line' },
  { key: 'mi_unit', name: 'Unit', group: 'line' },
  { key: 'mi_total_qty', name: 'Total Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'mi_issue_qty', name: 'Issue Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'mi_remaining', name: 'Remaining', group: 'line', numeric: true, format: 'money' },
  { key: 'mi_note', name: 'Note', group: 'line' },
];

export const materialIssueProductWisePaper = (): PrintTemplate =>
  listPaper({
    docType: 'material_issue_product_wise',
    title: 'Materials Issue — Product Wise',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'mi_product_name', label: 'Material' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'mi_date', label: 'Date', width: 10, align: 'left' },
      { field: 'mi_description', label: 'Description', width: 33, align: 'left' },
      { field: 'mi_unit', label: 'Unit', width: 8, align: 'center' },
      { field: 'mi_total_qty', label: 'Total Qty', width: 11, align: 'right' },
      { field: 'mi_issue_qty', label: 'Issue Qty', width: 11, align: 'right' },
      { field: 'mi_remaining', label: 'Remaining', width: 12, align: 'right' },
      { field: 'mi_note', label: 'Note', width: 10, align: 'left' },
    ],
    totalRow: true,
    totalRowLabel: 'Total',
  });

export const MATERIAL_ISSUE_PRODUCT_WISE_PRESETS: PresetDef[] = [
  listPreset('Standard Product-wise Materials Issue', 'One material’s purchases and issues in date order, with the balance carried.', materialIssueProductWisePaper),
];

export const MATERIAL_ISSUE_PRODUCT_WISE_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', mi_product_name: 'Cement (Shah)', branch_name: 'Head Office' },
  products: [
    { sl: 1, mi_date: '02/12/2026', mi_description: 'Purchase — PI-2612-004 (Shah Cement)', mi_unit: 'Bag', mi_total_qty: 600, mi_issue_qty: 0, mi_remaining: 600, mi_note: 'Opening' },
    { sl: 2, mi_date: '05/12/2026', mi_description: 'Issue — MI-2612-001 (Project A, Block B)', mi_unit: 'Bag', mi_total_qty: 0, mi_issue_qty: 340, mi_remaining: 260, mi_note: '' },
    { sl: 3, mi_date: '09/12/2026', mi_description: 'Purchase — PI-2612-011', mi_unit: 'Bag', mi_total_qty: 400, mi_issue_qty: 0, mi_remaining: 660, mi_note: 'Returned 20' },
  ],
};

export const MATERIAL_ISSUE_INFO_FIELDS: FieldDef[] = [
  { key: 'mi_issue_no', name: 'Issue No', group: 'voucher' },
  { key: 'mi_issue_date', name: 'Issue Date', group: 'voucher' },
  { key: 'mi_project', name: 'Project / Site', group: 'voucher' },
  { key: 'mi_warehouse', name: 'From Warehouse', group: 'voucher' },
  { key: 'mi_received_by', name: 'Received By', group: 'party' },
  { key: 'mi_vr_no', name: 'Voucher No', group: 'voucher' },
  { key: 'mi_note', name: 'Note', group: 'voucher' },
  { key: 'mi_total_qty', name: 'Total Quantity', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const MATERIAL_ISSUE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'mi_item_name', name: 'Product', group: 'line' },
  { key: 'mi_qty', name: 'Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'mi_unit', name: 'Unit', group: 'line' },
  { key: 'mi_building', name: 'Building / Floor', group: 'line' },
  { key: 'mi_work_item', name: 'Work Item', group: 'line' },
  { key: 'mi_note', name: 'Note', group: 'line' },
];

export const materialIssueSlipPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'material_issue',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Material Issue Challan', align: 'center', scale: 1.6, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: 10,
      rowPadding: 0.5,
      rowGap: 1,
      items: [
        { field: 'mi_issue_no', label: 'Issue No' },
        { field: 'mi_issue_date', label: 'Date' },
        { field: 'mi_project', label: 'Project / Site' },
        { field: 'mi_warehouse', label: 'From Warehouse' },
        { field: 'mi_received_by', label: 'Received By' },
        { field: 'mi_vr_no', label: 'Voucher No' },
        { field: 'mi_note', label: 'Note' },
      ],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total Quantity',
      columns: [
        { field: 'sl', label: 'SL', width: 6, align: 'center' },
        { field: 'mi_item_name', label: 'Product', width: 33, align: 'left' },
        { field: 'mi_qty', label: 'Quantity', width: 12, align: 'right' },
        { field: 'mi_unit', label: 'Unit', width: 8, align: 'center' },
        { field: 'mi_building', label: 'Building / Floor', width: 16, align: 'left' },
        { field: 'mi_work_item', label: 'Work Item', width: 15, align: 'left' },
        { field: 'mi_note', label: 'Note', width: 10, align: 'left' },
      ],
    },
    {
      id: 'signature',
      type: 'signature',
      show: true,
      space: 18,
      items: [
        { label: 'Prepared By' },
        { label: 'Store In Charge' },
        { label: 'Received By' },
        { label: 'Site Engineer' },
        { label: 'Project In Charge' },
        { label: 'Authorized By' },
      ],
    },
  ],
});

export const MATERIAL_ISSUE_PRESETS: PresetDef[] = [
  listPreset('Standard Material Issue Challan', 'The issue slip: its facts, the items issued, the total quantity and the signatures.', materialIssueSlipPaper),
];

export const MATERIAL_ISSUE_SAMPLE: DocumentData = {
  basic: {
    mi_issue_no: 'MI-2612-004',
    mi_issue_date: '07/12/2026',
    mi_project: 'Shantipark Tower',
    mi_warehouse: 'Main Store',
    mi_received_by: 'Sample Site Engineer',
    mi_vr_no: '9-261200012',
    mi_note: 'Delivered to Block B store.',
    mi_total_qty: 420,
    branch_name: 'Head Office',
  },
  products: [
    { sl: 1, mi_item_name: 'Cement (Shah)', mi_qty: 300, mi_unit: 'Bag', mi_building: 'Block B', mi_work_item: 'Column casting', mi_note: '' },
    { sl: 2, mi_item_name: 'Rod 12mm', mi_qty: 120, mi_unit: 'Kg', mi_building: 'Block B', mi_work_item: 'Column casting', mi_note: 'Cut to 20 ft' },
  ],
};

/* ------------------------------ Adapters ------------------------------ */

const period = (from: string, to: string) => (from && to ? `${from} to ${to}` : from || to || '');

export const toMaterialIssueSummaryData = (opts: {
  rows: any[];
  totals: any;
  from: string;
  to: string;
  warehouse?: string;
}): DocumentData => ({
  basic: {
    report_period: period(opts.from, opts.to),
    mi_warehouse: opts.warehouse || '',
    mi_total_qty: Number(opts.totals?.total_qty) || 0,
    mi_issue_qty: Number(opts.totals?.issue_qty) || 0,
    mi_remaining: Number(opts.totals?.remaining) || 0,
  },
  products: (opts.rows ?? []).map((row, index) => ({
    sl: row?.sl ?? index + 1,
    mi_product: row?.product_name || '-',
    mi_unit: row?.unit_name || '',
    mi_total_qty: Number(row?.total_qty) || 0,
    mi_issue_qty: Number(row?.issue_qty) || 0,
    mi_remaining: Number(row?.remaining) || 0,
  })),
});

export const toMaterialIssueProductWiseData = (opts: {
  rows: any[];
  totals: any;
  from: string;
  to: string;
  productName?: string;
  describe?: (row: any) => string;
  formatDate?: (value: any) => string;
}): DocumentData => ({
  basic: {
    report_period: period(opts.from, opts.to),
    mi_product_name: opts.productName || '',
    mi_total_qty: Number(opts.totals?.total_qty) || 0,
    mi_issue_qty: Number(opts.totals?.issue_qty) || 0,
    mi_remaining: Number(opts.totals?.remaining) || 0,
  },
  products: (opts.rows ?? []).map((row, index) => ({
    sl: row?.sl ?? index + 1,
    mi_date: opts.formatDate ? opts.formatDate(row?.date) : row?.date || '',
    mi_description: opts.describe ? opts.describe(row) : row?.description || row?.remarks || '',
    mi_unit: row?.unit_name || '',
    mi_total_qty: Number(row?.total_qty) || 0,
    mi_issue_qty: Number(row?.issue_qty) || 0,
    mi_remaining: Number(row?.remaining) || 0,
    mi_note: row?.note || '',
  })),
});

export const toMaterialIssueSlipData = (opts: {
  master: any;
  details: any[];
  formatDate?: (value: any) => string;
}): DocumentData => {
  const master = opts.master ?? {};
  const details = Array.isArray(opts.details) ? opts.details : [];

  return {
    basic: {
      mi_issue_no: master.issue_no || '',
      mi_issue_date: opts.formatDate ? opts.formatDate(master.issue_date) : master.issue_date || '',
      mi_project: master.project_name || '',
      mi_warehouse: master.warehouse_name || '',
      mi_received_by: master.received_by || '',
      mi_vr_no: master.vr_no || '',
      mi_note: master.note || '',
      mi_total_qty: details.reduce((sum, row) => sum + (Number(row?.quantity) || 0), 0),
    },
    products: details.map((row, index) => ({
      sl: index + 1,
      mi_item_name: row?.product_name || '-',
      mi_qty: Number(row?.quantity) || 0,
      mi_unit: row?.unit_name || '',
      mi_building: row?.building || '',
      mi_work_item: row?.work_item || '',
      mi_note: row?.note || '',
    })),
  };
};
