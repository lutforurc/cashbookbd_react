/**
 * Inventory papers: Low Stock, Stock Alert, Product List, Product Tracking and
 * the Due Installment report.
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

/* ------------------------------ Low Stock ------------------------------ */

export const LOW_STOCK_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'ls_count', name: 'Products', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const LOW_STOCK_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'ls_product', name: 'Product', group: 'line' },
  { key: 'ls_category', name: 'Category', group: 'line' },
  { key: 'ls_brand', name: 'Brand', group: 'line' },
  { key: 'ls_unit', name: 'Unit', group: 'line' },
  { key: 'ls_minimum', name: 'Minimum Stock', group: 'line', numeric: true, format: 'money' },
  { key: 'ls_stock_in', name: 'Stock In', group: 'line', numeric: true, format: 'money' },
  { key: 'ls_stock_out', name: 'Stock Out', group: 'line', numeric: true, format: 'money' },
  { key: 'ls_current', name: 'Current Stock', group: 'line', numeric: true, format: 'money' },
  { key: 'ls_status', name: 'Status', group: 'line' },
  { key: 'ls_code', name: 'Product Code', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const lowStockPaper = (): PrintTemplate =>
  listPaper({
    docType: 'low_stock',
    title: 'Low Stock Products',
    info: [{ field: 'ls_count', label: 'Products' }],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'ls_product', label: 'Product', width: 28, align: 'left' },
      { field: 'ls_category', label: 'Category', width: 13, align: 'left' },
      { field: 'ls_brand', label: 'Brand', width: 12, align: 'left' },
      { field: 'ls_unit', label: 'Unit', width: 7, align: 'center' },
      { field: 'ls_minimum', label: 'Minimum', width: 9, align: 'right' },
      { field: 'ls_stock_in', label: 'Stock In', width: 8, align: 'right' },
      { field: 'ls_stock_out', label: 'Stock Out', width: 9, align: 'right' },
      { field: 'ls_current', label: 'Current', width: 9, align: 'right' },
    ],
    totalRow: false,
  });

export const LOW_STOCK_PRESETS: PresetDef[] = [listPreset('Standard Low Stock', 'Products at or under their minimum: stock in, out and what is left.', lowStockPaper)];

export const LOW_STOCK_SAMPLE: DocumentData = {
  basic: { ls_count: 2, branch_name: 'Head Office' },
  products: [
    { sl: 1, ls_code: 'CM-01', ls_product: 'Cement (Shah)', ls_category: 'Construction', ls_brand: 'Shah', ls_unit: 'Bag', ls_minimum: 200, ls_stock_in: 600, ls_stock_out: 440, ls_current: 160, ls_status: 'Low' },
    { sl: 2, ls_code: 'RD-12', ls_product: 'Rod 12mm', ls_category: 'Construction', ls_brand: 'BSRM', ls_unit: 'Kg', ls_minimum: 2000, ls_stock_in: 4000, ls_stock_out: 2300, ls_current: 1700, ls_status: 'Low' },
  ],
};

/* ----------------------------- Stock Alert ----------------------------- */

export const STOCK_ALERT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'sa_alert_type', name: 'Alert Type', group: 'voucher' },
  { key: 'sa_count', name: 'Products', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const STOCK_ALERT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'sa_product', name: 'Product', group: 'line' },
  { key: 'sa_brand', name: 'Brand', group: 'line' },
  { key: 'sa_category', name: 'Category', group: 'line' },
  { key: 'sa_unit', name: 'Unit', group: 'line' },
  { key: 'sa_stock_in', name: 'Stock In', group: 'line', numeric: true, format: 'money' },
  { key: 'sa_stock_out', name: 'Stock Out', group: 'line', numeric: true, format: 'money' },
  { key: 'sa_current', name: 'Current Stock', group: 'line', numeric: true, format: 'money' },
  { key: 'sa_warehouse', name: 'Warehouse', group: 'line' },
  { key: 'sa_minimum', name: 'Min Stock', group: 'line', numeric: true, format: 'money' },
  { key: 'sa_maximum', name: 'Max Stock', group: 'line', numeric: true, format: 'money' },
  { key: 'sa_difference', name: 'Difference', group: 'line', numeric: true, format: 'money' },
  { key: 'sa_last_movement', name: 'Last Movement', group: 'line' },
  { key: 'sa_days_idle', name: 'Days Idle', group: 'line', numeric: true },
  { key: 'sa_status', name: 'Status', group: 'line' },
  { key: 'sa_code', name: 'Product Code', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const stockAlertPaper = (): PrintTemplate =>
  listPaper({
    docType: 'stock_alert',
    title: 'Stock Alert',
    info: [
      { field: 'sa_alert_type', label: 'Alert Type' },
      { field: 'sa_count', label: 'Products' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'sa_product', label: 'Product', width: 26, align: 'left' },
      { field: 'sa_brand', label: 'Brand', width: 11, align: 'left' },
      { field: 'sa_category', label: 'Category', width: 11, align: 'left' },
      { field: 'sa_unit', label: 'Unit', width: 6, align: 'center' },
      { field: 'sa_stock_in', label: 'In', width: 7, align: 'right' },
      { field: 'sa_stock_out', label: 'Out', width: 7, align: 'right' },
      { field: 'sa_current', label: 'Current', width: 8, align: 'right' },
      { field: 'sa_last_movement', label: 'Last Movement', width: 10, align: 'left' },
      { field: 'sa_days_idle', label: 'Days Idle', width: 9, align: 'right' },
    ],
    totalRow: false,
  });

export const STOCK_ALERT_PRESETS: PresetDef[] = [listPreset('Standard Stock Alert', 'Negative-stock or slow-moving products, with movement and how long they have sat.', stockAlertPaper)];

export const STOCK_ALERT_SAMPLE: DocumentData = {
  basic: { sa_alert_type: 'Slow Moving', sa_count: 2, branch_name: 'Head Office' },
  products: [
    { sl: 1, sa_code: 'TV-43', sa_product: 'LED Television 43"', sa_brand: 'Walton', sa_category: 'Electronics', sa_unit: 'Pcs', sa_stock_in: 15, sa_stock_out: 3, sa_current: 12, sa_last_movement: '02/08/2026', sa_days_idle: 131, sa_status: 'Slow' },
    { sl: 2, sa_code: 'RC-28', sa_product: 'Rice Cooker 2.8 Ltr', sa_brand: 'Singer', sa_category: 'Home Appliance', sa_unit: 'Pcs', sa_stock_in: 40, sa_stock_out: 6, sa_current: 34, sa_last_movement: '15/07/2026', sa_days_idle: 149, sa_status: 'Slow' },
  ],
};

/* ----------------------------- Product List ----------------------------- */

export const PRODUCT_LIST_INFO_FIELDS: FieldDef[] = [
  { key: 'plist_brand', name: 'Brand', group: 'voucher' },
  { key: 'plist_category', name: 'Category', group: 'voucher' },
  { key: 'plist_count', name: 'Products', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const PRODUCT_LIST_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'plist_product', name: 'Product', group: 'line' },
  { key: 'plist_category', name: 'Category', group: 'line' },
  { key: 'plist_unit', name: 'Unit', group: 'line' },
  { key: 'plist_measurement', name: 'Measurement', group: 'line' },
  { key: 'plist_package', name: 'Package Size', group: 'line' },
  { key: 'plist_stock', name: 'Stock Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'plist_current', name: 'Current Stock', group: 'line', numeric: true, format: 'money' },
  { key: 'plist_rate', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'plist_code', name: 'Product Code', group: 'line' },
  { key: 'plist_item_brand', name: 'Brand', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const productListPaper = (): PrintTemplate =>
  listPaper({
    docType: 'product_list',
    title: 'Product List',
    info: [
      { field: 'plist_brand', label: 'Brand' },
      { field: 'plist_category', label: 'Category' },
      { field: 'plist_count', label: 'Products' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 5, align: 'center' },
      { field: 'plist_product', label: 'Product', width: 30, align: 'left' },
      { field: 'plist_category', label: 'Category', width: 14, align: 'left' },
      { field: 'plist_unit', label: 'Unit', width: 7, align: 'center' },
      { field: 'plist_measurement', label: 'Measurement', width: 12, align: 'left' },
      { field: 'plist_package', label: 'Package', width: 11, align: 'left' },
      { field: 'plist_stock', label: 'Stock Qty', width: 10, align: 'right' },
      { field: 'plist_current', label: 'Current', width: 11, align: 'right' },
    ],
    totalRow: false,
  });

export const PRODUCT_LIST_PRESETS: PresetDef[] = [listPreset('Standard Product List', 'The Product screen’s list: name, category, unit, measurement and stock.', productListPaper)];

export const PRODUCT_LIST_SAMPLE: DocumentData = {
  basic: { plist_brand: 'Walton', plist_category: 'Electronics', plist_count: 2, branch_name: 'Head Office' },
  products: [
    { sl: 1, plist_code: 'RF-316', plist_item_brand: 'Walton', plist_product: 'Refrigerator 316 Ltr', plist_category: 'Electronics', plist_unit: 'Pcs', plist_measurement: '—', plist_package: '1 Box', plist_stock: 20, plist_current: 20 },
    { sl: 2, plist_code: 'TV-43', plist_item_brand: 'Walton', plist_product: 'LED Television 43"', plist_category: 'Electronics', plist_unit: 'Pcs', plist_measurement: '—', plist_package: '1 Box', plist_stock: 17, plist_current: 17 },
  ],
};

/* --------------------------- Product Tracking --------------------------- */

export const PRODUCT_TRACKING_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'pt_branch', name: 'Branch', group: 'voucher' },
  { key: 'pt_party', name: 'Party', group: 'party' },
  { key: 'pt_notice', name: 'Notice', group: 'voucher' },
  { key: 'pt_products', name: 'Products', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const PRODUCT_TRACKING_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'pt_product', name: 'Product', group: 'line' },
  { key: 'pt_recv_opening', name: 'Receivable Opening', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_recv_sales', name: 'Sales Bill', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_recv_return', name: 'Sales Return', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_recv_received', name: 'Cash Received', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_recv_closing', name: 'Receivable Closing', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_pay_opening', name: 'Payable Opening', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_pay_purchase', name: 'Purchase Bill', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_pay_return', name: 'Purchase Return', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_pay_payment', name: 'Cash Payment', group: 'line', numeric: true, format: 'money' },
  { key: 'pt_pay_closing', name: 'Payable Closing', group: 'line', numeric: true, format: 'money' },
];

export const productTrackingPaper = (): PrintTemplate =>
  listPaper({
    docType: 'product_tracking',
    title: 'Product-wise Receivable & Payable',
    orientation: 'landscape',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'pt_branch', label: 'Branch' },
      { field: 'pt_party', label: 'Party' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 3, align: 'center' },
      { field: 'pt_product', label: 'Product', width: 19, align: 'left' },
      { field: 'pt_recv_opening', label: 'Recv. Opening', width: 8, align: 'right', group: 'Receivable' },
      { field: 'pt_recv_sales', label: 'Sales Bill', width: 8, align: 'right', group: 'Receivable' },
      { field: 'pt_recv_return', label: 'Return', width: 8, align: 'right', group: 'Receivable' },
      { field: 'pt_recv_received', label: 'Received', width: 8, align: 'right', group: 'Receivable' },
      { field: 'pt_recv_closing', label: 'Closing', width: 8, align: 'right', group: 'Receivable' },
      { field: 'pt_pay_opening', label: 'Pay. Opening', width: 8, align: 'right', group: 'Payable' },
      { field: 'pt_pay_purchase', label: 'Purchase Bill', width: 8, align: 'right', group: 'Payable' },
      { field: 'pt_pay_return', label: 'Return', width: 8, align: 'right', group: 'Payable' },
      { field: 'pt_pay_payment', label: 'Payment', width: 8, align: 'right', group: 'Payable' },
      { field: 'pt_pay_closing', label: 'Closing', width: 8, align: 'right', group: 'Payable' },
    ],
  });

export const PRODUCT_TRACKING_PRESETS: PresetDef[] = [listPreset('Standard Product Tracking', 'Each product’s receivable and payable movement, opening to closing.', productTrackingPaper)];

export const PRODUCT_TRACKING_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', pt_branch: 'Head Office', pt_party: 'All Parties', pt_products: 2, branch_name: 'Head Office' },
  products: [
    { sl: 1, pt_product: 'Cement (Shah)', pt_recv_opening: 120000, pt_recv_sales: 480000, pt_recv_return: 12000, pt_recv_received: 500000, pt_recv_closing: 88000, pt_pay_opening: 60000, pt_pay_purchase: 300000, pt_pay_return: 0, pt_pay_payment: 260000, pt_pay_closing: 100000 },
    { sl: 2, pt_product: 'Rod 12mm', pt_recv_opening: 80000, pt_recv_sales: 260000, pt_recv_return: 0, pt_recv_received: 300000, pt_recv_closing: 40000, pt_pay_opening: 0, pt_pay_purchase: 180000, pt_pay_return: 5000, pt_pay_payment: 150000, pt_pay_closing: 25000 },
  ],
};

/* --------------------------- Due Installment --------------------------- */

export const DUE_INSTALLMENT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'di_status', name: 'Status', group: 'voucher' },
  { key: 'di_count', name: 'Installments', group: 'total', numeric: true },
  { key: 'di_total_due', name: 'Total Due Amount', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const DUE_INSTALLMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'di_customer', name: 'Customer', group: 'line' },
  { key: 'di_guardian', name: 'Father / Guardian', group: 'line' },
  { key: 'di_address', name: 'Address', group: 'line' },
  { key: 'di_mobile', name: 'Mobile', group: 'line' },
  { key: 'di_employee', name: 'Employee', group: 'line' },
  { key: 'di_installment_no', name: 'Installment No', group: 'line' },
  { key: 'di_due_date', name: 'Due Date', group: 'line' },
  { key: 'di_amount', name: 'Installment Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'di_due_amount', name: 'Due Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'di_paid_amount', name: 'Received Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'di_received_date', name: 'Received Date', group: 'line' },
  { key: 'di_status', name: 'Status', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const dueInstallmentPaper = (): PrintTemplate =>
  listPaper({
    docType: 'due_installment',
    title: 'Due Installments',
    info: [
      { field: 'report_period', label: 'Report Period' },
      { field: 'di_status', label: 'Status' },
      { field: 'di_total_due', label: 'Total Due' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 4, align: 'center' },
      { field: 'di_customer', label: 'Customer', width: 18, align: 'left' },
      { field: 'di_installment_no', label: 'Inst', width: 6, align: 'center' },
      { field: 'di_due_date', label: 'Due Date', width: 9, align: 'left' },
      { field: 'di_amount', label: 'Amount', width: 9, align: 'right' },
      { field: 'di_due_amount', label: 'Due', width: 9, align: 'right' },
      { field: 'di_paid_amount', label: 'Received', width: 9, align: 'right' },
      { field: 'di_mobile', label: 'Mobile', width: 10, align: 'left' },
      { field: 'di_employee', label: 'Employee', width: 10, align: 'left' },
      { field: 'di_status', label: 'Status', width: 8, align: 'left' },
    ],
  });

export const DUE_INSTALLMENT_PRESETS: PresetDef[] = [listPreset('Standard Due Installments', 'Each unpaid or partly paid installment: amount, due, received and status.', dueInstallmentPaper)];

export const DUE_INSTALLMENT_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 to 11/12/2026', di_status: 'Due only', di_count: 2, di_total_due: 225000, branch_name: 'Head Office' },
  products: [
    { sl: 1, di_customer: 'Abdul Karim', di_guardian: 'Abdul Malek', di_address: 'Sherpur, Bogura', di_mobile: '01711-000001', di_employee: 'Sample Officer', di_installment_no: 6, di_due_date: '01/07/2026', di_amount: 125000, di_due_amount: 125000, di_paid_amount: 0, di_received_date: '', di_status: 'Due' },
    { sl: 2, di_customer: 'Rahima Begum', di_guardian: 'Rahim Uddin', di_address: 'Station Road, Bogura', di_mobile: '01811-000002', di_employee: 'Sample Officer', di_installment_no: 5, di_due_date: '01/06/2026', di_amount: 125000, di_due_amount: 100000, di_paid_amount: 25000, di_received_date: '08/06/2026', di_status: 'Partial' },
  ],
};

/* ------------------------------ Adapters ------------------------------ */

const period = (from: string, to: string) => (from && to ? `${from} to ${to}` : from || to || '');

// The stock reports send category / brand / unit as plain names; an object is read for its name.
const nameOf = (value: any): string => (value && typeof value === 'object' ? value.name : value) || '';

export const toLowStockData = (opts: { rows: any[]; period: string; status?: (row: any) => string }): DocumentData => ({
  basic: { report_period: opts.period, ls_count: (opts.rows ?? []).length },
  products: (opts.rows ?? []).map((row, index) => ({
    sl: index + 1,
    ls_product: row?.name || row?.product_name || '-',
    ls_code: row?.code || row?.product_code || '',
    ls_category: nameOf(row?.category) || row?.category_name || '',
    ls_brand: nameOf(row?.brand) || row?.brand_name || '',
    ls_unit: nameOf(row?.unit) || row?.unit_name || '',
    ls_minimum: Number(row?.order_level) || 0,
    ls_stock_in: Number(row?.stock_in) || 0,
    ls_stock_out: Number(row?.stock_out) || 0,
    ls_current: Number(row?.current_stock ?? row?.balance) || 0,
    ls_status: opts.status ? opts.status(row) : row?.stock_status || '',
  })),
});

export const toStockAlertData = (opts: {
  rows: any[];
  period: string;
  alertType: string;
  status?: (row: any) => string;
  dateText?: (value: any) => string;
}): DocumentData => ({
  basic: { report_period: opts.period, sa_alert_type: opts.alertType, sa_count: (opts.rows ?? []).length },
  products: (opts.rows ?? []).map((row, index) => ({
    sl: index + 1,
    sa_product: row?.name || row?.product_name || '-',
    sa_code: row?.code || row?.product_code || '',
    sa_brand: nameOf(row?.brand) || row?.brand_name || '',
    sa_category: nameOf(row?.category) || row?.category_name || '',
    sa_unit: nameOf(row?.unit) || row?.unit_name || '',
    sa_stock_in: Number(row?.stock_in) || 0,
    sa_stock_out: Number(row?.stock_out) || 0,
    sa_current: Number(row?.current_stock ?? row?.balance) || 0,
    sa_warehouse: row?.warehouse_name || '',
    sa_minimum: Number(row?.min_stock) || 0,
    sa_maximum: Number(row?.max_stock) || 0,
    sa_difference: Number(row?.stock_difference) || 0,
    sa_last_movement: opts.dateText ? opts.dateText(row?.last_movement_date) : row?.last_movement_date || '',
    sa_days_idle: Number(row?.days_without_movement) || 0,
    sa_status: opts.status ? opts.status(row) : row?.stock_status || '',
  })),
});

export const toProductListData = (opts: { rows: any[]; brand?: string; category?: string }): DocumentData => ({
  basic: { plist_brand: opts.brand || '', plist_category: opts.category || '', plist_count: (opts.rows ?? []).length },
  products: (opts.rows ?? []).map((row, index) => ({
    sl: index + 1,
    plist_product: row?.name || '',
    plist_code: row?.code || '',
    plist_item_brand: row?.brand || '',
    plist_category: row?.category || row?.category_name || '',
    plist_unit: row?.unit || row?.unit_name || '',
    // The list sends the unit NAMES as measurement_unit / package_unit; the _id columns are ids.
    plist_measurement: [row?.measurement, row?.measurement_unit].filter(Boolean).join(' '),
    plist_package: [row?.package_size, row?.package_unit].filter(Boolean).join(' '),
    plist_stock: Number(row?.qty ?? row?.current_stock) || 0,
    plist_current: Number(row?.current_stock ?? row?.balance) || 0,
    plist_rate: Number(row?.rate) || 0,
  })),
});

export const toProductTrackingData = (opts: { data: any }): DocumentData => {
  const data = opts.data ?? {};
  const rows: any[] = Array.isArray(data.rows) ? data.rows : [];
  const totals = data.totals ?? {};
  const map: [string, string][] = [
    ['opening_receivable', 'pt_recv_opening'],
    ['sales_bill', 'pt_recv_sales'],
    ['sales_return', 'pt_recv_return'],
    ['cash_received', 'pt_recv_received'],
    ['closing_receivable', 'pt_recv_closing'],
    ['opening_payable', 'pt_pay_opening'],
    ['purchase_bill', 'pt_pay_purchase'],
    ['purchase_return', 'pt_pay_return'],
    ['cash_payment', 'pt_pay_payment'],
    ['closing_payable', 'pt_pay_closing'],
  ];

  return {
    basic: {
      report_period: period(data.start_date, data.end_date),
      pt_branch: data?.branch?.name || '',
      pt_party: data?.party?.name || '',
      pt_notice: data?.notice || '',
      pt_products: rows.length,
      __foot: Object.fromEntries(map.map(([source, key]) => [key, Number(totals?.[source]) || 0])),
    },
    products: rows.map((row, index) => {
      const out: Record<string, any> = { sl: index + 1, pt_product: row?.product_name || '-' };
      map.forEach(([source, key]) => {
        out[key] = Number(row?.[source]) || 0;
      });
      return out;
    }),
  };
};

export const toDueInstallmentData = (opts: {
  rows: any[];
  from: string;
  to: string;
  statusLabel?: string;
  totalDue?: number;
  dateText?: (value: any) => string;
  mobileText?: (value: any) => string;
}): DocumentData => {
  const rows = opts.rows ?? [];
  const total = opts.totalDue ?? rows.reduce((sum, row) => sum + (Number(row?.due_amount) || 0), 0);

  return {
    basic: {
      report_period: period(opts.from, opts.to),
      di_status: opts.statusLabel || '',
      di_count: rows.length,
      di_total_due: total,
      __foot: { di_amount: rows.reduce((s, r) => s + (Number(r?.amount) || 0), 0), di_due_amount: total, di_paid_amount: rows.reduce((s, r) => s + (Number(r?.paid_amount) || 0), 0) },
    },
    products: rows.map((row, index) => ({
      sl: row?.sl_number ?? index + 1,
      di_customer: row?.customer_name || '-',
      di_guardian: row?.father || '',
      di_address: row?.customer_address || '',
      di_mobile: opts.mobileText ? opts.mobileText(row?.customer_mobile) : row?.customer_mobile || '',
      di_employee: row?.employee || '',
      di_installment_no: row?.installment_no ?? '',
      di_due_date: opts.dateText ? opts.dateText(row?.due_date) : row?.due_date || '',
      di_amount: Number(row?.amount) || 0,
      di_due_amount: Number(row?.due_amount) || 0,
      di_paid_amount: Number(row?.paid_amount) || 0,
      di_received_date: row?.received_date || '',
      di_status: row?.status || '',
    })),
  };
};
