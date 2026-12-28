/**
 * Real-estate papers: Buyer Dues, Sold Unit List, Unit Fittings, Unit Handover
 * and the Installment Statement.
 *
 * The first four are list reports and use the shared kit; the statement is one
 * flowing sheet -- its schedule rows and its receipt rows under section
 * headings, the same shape Batch Costing uses -- because a tenant may only lay
 * out one table per paper.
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

/* ----------------------------- Buyer Dues ----------------------------- */

export const BUYER_DUES_INFO_FIELDS: FieldDef[] = [
  { key: 'bd_as_of', name: 'As On', group: 'voucher' },
  { key: 'bd_total', name: 'Total', group: 'total', numeric: true, format: 'money' },
  { key: 'bd_received', name: 'Total Received', group: 'total', numeric: true, format: 'money' },
  { key: 'bd_due', name: 'Total Due', group: 'total', numeric: true, format: 'money' },
  { key: 'bd_overdue', name: 'Overdue', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const BUYER_DUES_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'bd_unit', name: 'Unit / Parking', group: 'line' },
  { key: 'bd_customer', name: 'Buyer', group: 'line' },
  { key: 'bd_mobile', name: 'Mobile', group: 'line' },
  { key: 'bd_total', name: 'Total', group: 'line', numeric: true, format: 'money' },
  { key: 'bd_received', name: 'Received', group: 'line', numeric: true, format: 'money' },
  { key: 'bd_due', name: 'Due', group: 'line', numeric: true, format: 'money' },
  { key: 'bd_installments', name: 'Installments', group: 'line', numeric: true },
  { key: 'bd_next_date', name: 'Next Due Date', group: 'line' },
  { key: 'bd_next_amount', name: 'Next Due Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'bd_overdue', name: 'Overdue', group: 'line', numeric: true, format: 'money' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const buyerDuesPaper = (): PrintTemplate =>
  listPaper({
    docType: 'buyer_dues',
    title: 'Buyer Dues',
    info: [{ field: 'bd_as_of', label: 'As On' }],
    columns: [
      { field: 'sl', label: '#', width: 4, align: 'center' },
      { field: 'bd_unit', label: 'Unit / Parking', width: 14, align: 'left' },
      { field: 'bd_customer', label: 'Buyer', width: 20, align: 'left' },
      { field: 'bd_total', label: 'Total', width: 11, align: 'right' },
      { field: 'bd_received', label: 'Received', width: 11, align: 'right' },
      { field: 'bd_due', label: 'Due', width: 11, align: 'right' },
      { field: 'bd_installments', label: 'Installments', width: 9, align: 'center' },
      { field: 'bd_next_date', label: 'Next Due', width: 10, align: 'left' },
      { field: 'bd_overdue', label: 'Overdue', width: 10, align: 'right' },
    ],
  });

export const BUYER_DUES_PRESETS: PresetDef[] = [
  listPreset('Standard Buyer Dues', 'Each sold unit’s total, received, due, installment count and overdue as on a date.', buyerDuesPaper),
];

export const BUYER_DUES_SAMPLE: DocumentData = {
  basic: { bd_as_of: '11/12/2026', branch_name: 'Head Office' },
  products: [
    { sl: 1, bd_unit: 'Unit 4/A', bd_customer: 'Abdul Karim', bd_mobile: '01711-000001', bd_total: 4500000, bd_received: 3000000, bd_due: 1500000, bd_installments: '12 / 20', bd_next_date: '01/01/2027', bd_next_amount: 125000, bd_overdue: 0 },
    { sl: 2, bd_unit: 'Unit 6/B', bd_customer: 'Rahima Begum', bd_mobile: '01811-000002', bd_total: 5200000, bd_received: 4500000, bd_due: 700000, bd_installments: '18 / 24', bd_next_date: '01/12/2026', bd_next_amount: 100000, bd_overdue: 100000 },
  ],
};

/* --------------------------- Sold Unit List --------------------------- */

export const SOLD_UNIT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'su_customers', name: 'Customers', group: 'total', numeric: true },
  { key: 'su_units', name: 'Units', group: 'total', numeric: true },
  { key: 'su_parking', name: 'Parking', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const SOLD_UNIT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'su_customer', name: 'Customer', group: 'line' },
  { key: 'su_unit', name: 'Unit / Parking', group: 'line' },
  { key: 'su_amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'su_total', name: 'Total', group: 'line', numeric: true, format: 'money' },
  { key: 'su_received', name: 'Received', group: 'line', numeric: true, format: 'money' },
  { key: 'su_due', name: 'Due', group: 'line', numeric: true, format: 'money' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const soldUnitPaper = (): PrintTemplate =>
  listPaper({
    docType: 'sold_unit_list',
    title: 'Customer Wise Sold Unit List',
    info: [
      { field: 'report_period', label: 'Period' },
      { field: 'su_customers', label: 'Customers' },
      { field: 'su_units', label: 'Units' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 4, align: 'center' },
      { field: 'su_customer', label: 'Customer', width: 24, align: 'left' },
      { field: 'su_unit', label: 'Unit / Parking', width: 22, align: 'left' },
      { field: 'su_amount', label: 'Amount', width: 12, align: 'right' },
      { field: 'su_total', label: 'Total', width: 13, align: 'right' },
      { field: 'su_received', label: 'Received', width: 13, align: 'right' },
      { field: 'su_due', label: 'Due', width: 12, align: 'right' },
    ],
  });

export const SOLD_UNIT_PRESETS: PresetDef[] = [
  listPreset('Standard Sold Unit List', 'Every buyer’s sold units and parking, with amount, total, received and due.', soldUnitPaper),
];

export const SOLD_UNIT_SAMPLE: DocumentData = {
  basic: { report_period: 'All dates', su_customers: 2, su_units: 3, su_parking: 1, branch_name: 'Head Office' },
  products: [
    { sl: 1, su_customer: 'Abdul Karim', su_unit: 'Unit 4/A', su_amount: 4200000, su_total: 4500000, su_received: 3000000, su_due: 1500000 },
    { sl: 1, su_customer: '', su_unit: 'Parking P-2', su_amount: 300000, su_total: 4500000, su_received: 3000000, su_due: 1500000 },
    { sl: 2, su_customer: 'Rahima Begum', su_unit: 'Unit 6/B', su_amount: 5200000, su_total: 5200000, su_received: 4500000, su_due: 700000 },
  ],
};

/* --------------------------- Unit Fittings --------------------------- */

export const UNIT_FITTINGS_INFO_FIELDS: FieldDef[] = [
  { key: 'uf_project', name: 'Project', group: 'voucher' },
  { key: 'uf_building', name: 'Building', group: 'voucher' },
  { key: 'uf_unit', name: 'Unit', group: 'voucher' },
  { key: 'uf_size', name: 'Size', group: 'voucher' },
  { key: 'uf_customer', name: 'Customer', group: 'party' },
  { key: 'uf_date', name: 'Date', group: 'voucher' },
  { key: 'uf_vr_no', name: 'Voucher No', group: 'voucher' },
  { key: 'uf_notes', name: 'Notes', group: 'voucher' },
  { key: 'uf_total', name: 'Total Charge', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const UNIT_FITTINGS_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'uf_item', name: 'Item', group: 'line' },
  { key: 'uf_brands', name: 'Brand', group: 'line' },
  { key: 'uf_unit_name', name: 'Unit', group: 'line' },
  { key: 'uf_qty', name: 'Qty', group: 'line', numeric: true, format: 'money' },
  { key: 'uf_rate', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'uf_line_total', name: 'Total', group: 'line', numeric: true, format: 'money' },
  { key: 'uf_new_item', name: 'Taken Item', group: 'line' },
  { key: 'uf_new_brands', name: 'Taken Brand', group: 'line' },
  { key: 'uf_new_qty', name: 'Taken Qty', group: 'line', numeric: true, format: 'money' },
  { key: 'uf_new_rate', name: 'Taken Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'uf_new_total', name: 'Taken Total', group: 'line', numeric: true, format: 'money' },
  { key: 'uf_charge', name: 'Charge', group: 'line', numeric: true, format: 'money' },
];

export const unitFittingsPaper = (): PrintTemplate =>
  listPaper({
    docType: 'unit_fittings',
    title: 'Unit Fittings',
    info: [
      { field: 'uf_building', label: 'Building' },
      { field: 'uf_unit', label: 'Unit' },
      { field: 'uf_size', label: 'Size' },
      { field: 'uf_customer', label: 'Customer' },
      { field: 'uf_date', label: 'Date' },
      { field: 'uf_total', label: 'Total Charge' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 3, align: 'center' },
      { field: 'uf_item', label: 'Item', width: 20, align: 'left' },
      { field: 'uf_brands', label: 'Brand', width: 10, align: 'left' },
      { field: 'uf_unit_name', label: 'Unit', width: 5, align: 'center' },
      { field: 'uf_qty', label: 'Qty', width: 5, align: 'right' },
      { field: 'uf_rate', label: 'Rate', width: 6, align: 'right' },
      { field: 'uf_line_total', label: 'Total', width: 8, align: 'right' },
    ],
    // The owner's paper: every default line on top, only the buyer's changes
    // underneath, each table with its own columns (2026-12-12).
    splitColumns: [
      { field: 'sl', label: 'Sl', width: 4, align: 'center' },
      { field: 'uf_item', label: 'Item', width: 22, align: 'left' },
      { field: 'uf_rate', label: 'Rate', width: 9, align: 'right' },
      { field: 'uf_new_item', label: 'Taken', width: 22, align: 'left' },
      { field: 'uf_new_qty', label: 'Taken Qty', width: 9, align: 'right' },
      { field: 'uf_new_rate', label: 'Taken Rate', width: 10, align: 'right' },
      { field: 'uf_new_total', label: 'Taken Total', width: 12, align: 'right' },
      { field: 'uf_charge', label: 'Charge', width: 12, align: 'right' },
    ],
  });

export const UNIT_FITTINGS_PRESETS: PresetDef[] = [
  listPreset('Standard Unit Fittings', 'One unit’s fittings against what the buyer took, with the charge they leave.', unitFittingsPaper),
];

export const UNIT_FITTINGS_SAMPLE: DocumentData = {
  basic: { uf_building: 'Shantipark Tower', uf_unit: 'Unit 4/A', uf_size: '1250 sqft', uf_customer: 'Abdul Karim', uf_date: '11/12/2026', uf_total: 28500, branch_name: 'Head Office' },
  products: [
    { sl: 1, uf_item: 'Kitchen Cabinet', uf_brands: 'Local', uf_unit_name: 'Set', uf_qty: 1, uf_rate: 18000, uf_line_total: 18000, uf_new_item: 'Kitchen Cabinet', uf_new_brands: 'Local', uf_new_qty: 1, uf_new_rate: 18000, uf_new_total: 18000, uf_charge: 0 },
    { sl: 2, uf_item: 'Geyser', uf_brands: 'Walton', uf_unit_name: 'Pcs', uf_qty: 1, uf_rate: 8500, uf_line_total: 8500, uf_new_item: 'Geyser', uf_new_brands: 'Singer', uf_new_qty: 1, uf_new_rate: 11300, uf_new_total: 11300, uf_charge: 2800, __changed: true },
  ],
};

/* --------------------------- Unit Handover --------------------------- */

export const UNIT_HANDOVER_INFO_FIELDS: FieldDef[] = [
  { key: 'uh_building', name: 'Building', group: 'voucher' },
  { key: 'uh_date', name: 'Handover Date', group: 'voucher' },
  { key: 'uh_completed_on', name: 'Completed On', group: 'voucher' },
  { key: 'uh_building_cost', name: 'Building Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'uh_cost_split', name: 'Cost Share', group: 'voucher' },
  { key: 'uh_total', name: 'Total', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const UNIT_HANDOVER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'uh_unit', name: 'Unit', group: 'line' },
  { key: 'uh_customer', name: 'Customer', group: 'line' },
  { key: 'uh_sale_price', name: 'Sale Price', group: 'line', numeric: true, format: 'money' },
  { key: 'uh_received', name: 'Received', group: 'line', numeric: true, format: 'money' },
  { key: 'uh_due', name: 'Due', group: 'line', numeric: true, format: 'money' },
  { key: 'uh_due_pct', name: 'Due %', group: 'line' },
  { key: 'uh_share', name: 'Landowner Share', group: 'line', numeric: true, format: 'money' },
  { key: 'uh_cost', name: 'Handover Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'uh_state', name: 'State', group: 'line' },
  { key: 'uh_handover_date', name: 'Handover Date', group: 'line' },
  { key: 'uh_vr_no', name: 'Voucher No', group: 'line' },
];

export const unitHandoverPaper = (): PrintTemplate =>
  listPaper({
    docType: 'unit_handover_list',
    title: 'Unit Handover',
    info: [
      { field: 'uh_building', label: 'Building' },
      { field: 'uh_date', label: 'Date' },
      { field: 'uh_completed_on', label: 'Completed On' },
      { field: 'uh_building_cost', label: 'Building Cost' },
    ],
    columns: [
      { field: 'sl', label: 'Sl', width: 4, align: 'center' },
      { field: 'uh_unit', label: 'Unit', width: 10, align: 'left' },
      { field: 'uh_customer', label: 'Customer', width: 20, align: 'left' },
      { field: 'uh_sale_price', label: 'Sale Price', width: 12, align: 'right' },
      { field: 'uh_received', label: 'Received', width: 11, align: 'right' },
      { field: 'uh_due', label: 'Due', width: 10, align: 'right' },
      { field: 'uh_due_pct', label: 'Due %', width: 8, align: 'right', valign: 'middle' },
      { field: 'uh_share', label: 'Share', width: 10, align: 'right' },
      { field: 'uh_cost', label: 'Cost', width: 10, align: 'right' },
      { field: 'uh_state', label: 'State', width: 13, align: 'left' },
    ],
  });

export const UNIT_HANDOVER_PRESETS: PresetDef[] = [
  listPreset('Standard Unit Handover', 'Every unit’s sale price, received, due, landowner share, handover cost and state.', unitHandoverPaper),
];

export const UNIT_HANDOVER_SAMPLE: DocumentData = {
  basic: { uh_building: 'Shantipark Tower', uh_date: '11/12/2026', uh_completed_on: '30/11/2026', uh_building_cost: 48000000, branch_name: 'Head Office' },
  products: [
    { sl: 1, uh_unit: 'Unit 4/A', uh_customer: 'Abdul Karim', uh_sale_price: 4500000, uh_received: 4500000, uh_due: 0, uh_due_pct: '0.00%', uh_share: 0, uh_cost: 0, uh_state: 'Handed over', uh_handover_date: '05/12/2026', uh_vr_no: '12-261200004' },
    { sl: 2, uh_unit: 'Unit 6/B', uh_customer: 'Rahima Begum', uh_sale_price: 5200000, uh_received: 4500000, uh_due: 700000, uh_due_pct: '13.46%', uh_share: 0, uh_cost: 0, uh_state: 'Sold', uh_handover_date: '', uh_vr_no: '' },
  ],
};

/* ------------------------ Installment Statement ------------------------ */

export const INSTALLMENT_STATEMENT_INFO_FIELDS: FieldDef[] = [
  { key: 'ist_customer', name: 'Customer', group: 'party' },
  { key: 'ist_address', name: 'Address', group: 'party' },
  { key: 'ist_unit', name: 'Unit / Parking', group: 'voucher' },
  { key: 'ist_sale_date', name: 'Sale Date', group: 'voucher' },
  { key: 'ist_plan', name: 'Plan', group: 'voucher' },
  { key: 'ist_scheduled', name: 'Scheduled', group: 'total', numeric: true, format: 'money' },
  { key: 'ist_received', name: 'Received', group: 'total', numeric: true, format: 'money' },
  { key: 'ist_remaining', name: 'Outstanding', group: 'total', numeric: true, format: 'money' },
  { key: 'ist_paid_count', name: 'Paid', group: 'total', numeric: true },
  { key: 'ist_partial_count', name: 'Partial', group: 'total', numeric: true },
  { key: 'ist_due_count', name: 'Due', group: 'total', numeric: true },
  ...COMMON_INFO,
];

export const INSTALLMENT_STATEMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'ist_installment_no', name: 'Installment', group: 'line' },
  { key: 'ist_due_date', name: 'Due Date', group: 'line' },
  { key: 'ist_amount', name: 'Scheduled', group: 'line', numeric: true, format: 'money' },
  { key: 'ist_received_amount', name: 'Received', group: 'line', numeric: true, format: 'money' },
  { key: 'ist_remaining_amount', name: 'Remaining', group: 'line', numeric: true, format: 'money' },
  { key: 'ist_status', name: 'Status', group: 'line' },
  { key: 'ist_receipt_no', name: 'Receipt No', group: 'line' },
  { key: 'ist_receipt_date', name: 'Receipt Date', group: 'line' },
  { key: 'ist_receipt_amount', name: 'Receipt Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'ist_mode', name: 'Mode', group: 'line' },
  { key: 'ist_covers', name: 'Covers', group: 'line' },
  { key: 'ist_allocations', name: 'Allocations', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const installmentStatementPaper = (): PrintTemplate =>
  listPaper({
    docType: 'installment_statement',
    title: 'Installment Statement',
    info: [
      { field: 'ist_customer', label: 'Customer' },
      { field: 'ist_unit', label: 'Unit / Parking' },
      { field: 'ist_sale_date', label: 'Sale Date' },
      { field: 'ist_scheduled', label: 'Scheduled' },
      { field: 'ist_received', label: 'Received' },
      { field: 'ist_remaining', label: 'Outstanding' },
    ],
    columns: [
      { field: 'ist_installment_no', label: 'Inst', width: 6, align: 'center' },
      { field: 'ist_due_date', label: 'Due Date', width: 11, align: 'left' },
      { field: 'ist_amount', label: 'Scheduled', width: 12, align: 'right' },
      { field: 'ist_received_amount', label: 'Received', width: 12, align: 'right' },
      { field: 'ist_remaining_amount', label: 'Remaining', width: 12, align: 'right' },
      { field: 'ist_status', label: 'Status', width: 9, align: 'left' },
      { field: 'ist_receipt_no', label: 'Receipt No', width: 12, align: 'left' },
      { field: 'ist_receipt_date', label: 'Receipt Date', width: 10, align: 'left' },
      { field: 'ist_receipt_amount', label: 'Amount', width: 10, align: 'right' },
      { field: 'ist_mode', label: 'Mode', width: 6, align: 'left' },
    ],
    totalRow: false,
  });

export const INSTALLMENT_STATEMENT_PRESETS: PresetDef[] = [
  listPreset('Standard Installment Statement', 'The schedule (scheduled, received, remaining) and the receipts against it, under section headings.', installmentStatementPaper),
];

export const INSTALLMENT_STATEMENT_SAMPLE: DocumentData = {
  basic: {
    ist_customer: 'Abdul Karim',
    ist_unit: 'Unit 4/A',
    ist_sale_date: '01/01/2026',
    ist_scheduled: 1500000,
    ist_received: 500000,
    ist_remaining: 1000000,
    ist_paid_count: 4,
    ist_partial_count: 1,
    ist_due_count: 7,
    branch_name: 'Head Office',
  },
  products: [
    { __heading: 'Schedule' },
    { ist_installment_no: '1', ist_due_date: '01/02/2026', ist_amount: 125000, ist_received_amount: 125000, ist_remaining_amount: 0, ist_status: 'Paid' },
    { ist_installment_no: '2', ist_due_date: '01/03/2026', ist_amount: 125000, ist_received_amount: 125000, ist_remaining_amount: 0, ist_status: 'Paid' },
    { ist_installment_no: '5', ist_due_date: '01/06/2026', ist_amount: 125000, ist_received_amount: 100000, ist_remaining_amount: 25000, ist_status: 'Partial' },
    { ist_installment_no: '6', ist_due_date: '01/07/2026', ist_amount: 125000, ist_received_amount: 0, ist_remaining_amount: 125000, ist_status: 'Due' },
    { __heading: 'Receipts' },
    { ist_receipt_no: 'MR-2602-001', ist_receipt_date: '05/02/2026', ist_receipt_amount: 125000, ist_mode: 'Cash', ist_covers: 'Inst 1' },
    { ist_receipt_no: 'MR-2606-014', ist_receipt_date: '08/06/2026', ist_receipt_amount: 100000, ist_mode: 'Bank', ist_covers: 'Inst 5 (part)' },
  ],
};

/* ------------------------------ Adapters ------------------------------ */

export const toBuyerDuesData = (opts: { rows: any[]; totals: any; asOf: string }): DocumentData => {
  const rows = opts.rows ?? [];
  const totals = opts.totals ?? {};

  return {
    basic: {
      bd_as_of: opts.asOf,
      bd_total: Number(totals.total) || 0,
      bd_received: Number(totals.received) || 0,
      bd_due: Number(totals.due) || 0,
      bd_overdue: Number(totals.overdue) || 0,
      // The Total row's figures, so the foot does not stand empty.
      __foot: {
        bd_total: Number(totals.total) || 0,
        bd_received: Number(totals.received) || 0,
        bd_due: Number(totals.due) || 0,
        bd_overdue: Number(totals.overdue) || 0,
      },
    },
    products: rows.map((row, index) => ({
      sl: index + 1,
      bd_unit: [row?.unit_no, row?.parking_no].filter(Boolean).join(' / ') || '-',
      bd_customer: row?.customer || '-',
      bd_mobile: row?.mobile || '',
      bd_total: Number(row?.total) || 0,
      bd_received: Number(row?.received) || 0,
      bd_due: Number(row?.due) || 0,
      bd_installments: `${Number(row?.paid_count) || 0} / ${Number(row?.inst_count) || 0}`,
      bd_next_date: row?.next_due_date || '',
      bd_next_amount: Number(row?.next_due_amount) || 0,
      bd_overdue: Number(row?.overdue_amount) || 0,
    })),
  };
};

export const toSoldUnitData = (opts: { customers: any[]; totals?: any; period?: string }): DocumentData => {
  const products: Record<string, any>[] = [];

  (opts.customers ?? []).forEach((customer, customerIndex) => {
    const units = Array.isArray(customer?.units) ? customer.units : [];
    if (!units.length) {
      products.push({ sl: customerIndex + 1, su_customer: customer?.customer_name || '', su_unit: '-' });
      return;
    }
    units.forEach((unit: any, unitIndex: number) => {
      products.push({
        sl: customerIndex + 1,
        su_customer: unitIndex === 0 ? customer?.customer_name || '' : '',
        su_unit: [unit?.unit_no, unit?.parking_no ? `Parking ${unit.parking_no}` : ''].filter(Boolean).join(' / ') || '-',
        su_amount: (Number(unit?.unit_price_amount) || 0) + (Number(unit?.parking_amount) || 0) + (Number(unit?.other_amount) || 0),
        su_total: Number(unit?.total_amount) || 0,
        su_received: Number(unit?.received_amount) || 0,
        su_due: Number(unit?.due_amount) || 0,
      });
    });
  });

  const totals = opts.totals ?? {};
  return {
    basic: {
      report_period: opts.period || '',
      su_customers: Number(totals.customer_count) || 0,
      su_units: Number(totals.unit_count) || 0,
      su_parking: Number(totals.parking_count) || 0,
      __foot: {
        su_amount: products.reduce((sum, row) => sum + (Number(row.su_amount) || 0), 0),
        su_total: Number(totals.total_amount) || 0,
        su_received: Number(totals.received_amount) || 0,
        su_due: Number(totals.due_amount) || 0,
      },
    },
    products,
  };
};

export const toUnitFittingsData = (opts: {
  unit?: any;
  customer?: string;
  lines: any[];
  total: number;
  date?: string;
  vrNo?: string;
  notes?: string;
  project?: string;
}): DocumentData => ({
  basic: {
    uf_project: opts.project || '',
    uf_building: opts.unit?.building_name || '',
    uf_unit: opts.unit?.unit_no || '',
    uf_size: opts.unit?.size_sqft ? `${opts.unit.size_sqft} sqft` : '',
    uf_customer: opts.customer || '',
    uf_date: opts.date || '',
    uf_vr_no: opts.vrNo || '',
    uf_notes: opts.notes || '',
    uf_total: Number(opts.total) || 0,
    __foot: { uf_charge: Number(opts.total) || 0 },
  },
  products: (opts.lines ?? []).map((line, index) => {
    // An unchanged taken side falls back to the default line, as the built-in
    // sheet does, so both Totals can be read against each other.
    const qty = Number(line?.qty) || 0;
    const rate = Number(line?.rate) || 0;
    const newQty = line?.new_qty === null || line?.new_qty === undefined || line?.new_qty === '' ? qty : Number(line.new_qty) || 0;
    const newRate = line?.new_rate === null || line?.new_rate === undefined || line?.new_rate === '' ? rate : Number(line.new_rate) || 0;

    const rawNewQty = line?.new_qty;
    const rawNewRate = line?.new_rate;
    const changed =
      Boolean(line?.new_product_id) ||
      (rawNewQty !== null && rawNewQty !== undefined && rawNewQty !== '' && Number(rawNewQty) !== qty) ||
      (rawNewRate !== null && rawNewRate !== undefined && rawNewRate !== '' && Number(rawNewRate) !== rate);

    return {
      sl: index + 1,
      __changed: changed,
      // An extra item: no default quantity, so it never belongs in the
      // "included with the unit" table.
      __extra: qty <= 0,
      uf_item: line?.product_name || '-',
      uf_brands: line?.brands || '',
      uf_unit_name: line?.unit_name || '',
      uf_qty: qty,
      uf_rate: rate,
      uf_line_total: Math.round(qty * rate * 100) / 100,
      uf_new_item: line?.new_product_name || '',
      uf_new_brands: line?.new_brands || '',
      uf_new_qty: newQty,
      uf_new_rate: newRate,
      uf_new_total: Math.round(newQty * newRate * 100) / 100,
      uf_charge: Number(line?.charge) || 0,
    };
  }),
});

export const toUnitHandoverData = (opts: {
  data: any;
  buildingName?: string;
  stateLabel?: (row: any) => string;
}): DocumentData => {
  const rows: any[] = Array.isArray(opts.data?.rows) ? opts.data.rows : [];
  const sum = (pick: (row: any) => number) => rows.reduce((total, row) => total + (pick(row) || 0), 0);

  return {
    basic: {
      uh_building: opts.buildingName || opts.data?.building?.name || '',
      uh_date: opts.data?.date || '',
      uh_completed_on: opts.data?.building?.completed_on || '',
      uh_building_cost: Number(opts.data?.cost?.total) || 0,
      __foot: {
        uh_sale_price: sum((row) => Number(row?.sale_total) || 0),
        uh_received: sum((row) => Number(row?.received) || 0),
        uh_due: sum((row) => Number(row?.due) || 0),
        uh_share: sum((row) => Number(row?.share) || 0),
        uh_cost: sum((row) => Number(row?.cost) || 0),
      },
    },
    products: rows.map((row, index) => ({
      sl: index + 1,
      uh_unit: [row?.unit_no, row?.parking_no].filter(Boolean).join(' / ') || '-',
      uh_customer: row?.customer || '',
      uh_sale_price: Number(row?.sale_total) || 0,
      uh_received: Number(row?.received) || 0,
      uh_due: Number(row?.due) || 0,
      uh_due_pct: Number(row?.sale_total) > 0
        ? `${(((Number(row?.due) || 0) / Number(row.sale_total)) * 100).toFixed(2)}%`
        : '-',
      uh_share: Number(row?.share) || 0,
      uh_cost: Number(row?.cost) || 0,
      uh_state: opts.stateLabel ? opts.stateLabel(row) : row?.state || '',
      uh_handover_date: row?.handover?.date || '',
      uh_vr_no: row?.handover?.vr_no || '',
    })),
  };
};

export const toInstallmentStatementData = (opts: {
  plan: any;
  planIndex?: number;
  planCount?: number;
}): DocumentData => {
  const plan = opts.plan ?? {};
  const products: Record<string, any>[] = [];

  products.push({ __heading: 'Schedule' });
  (plan.installments ?? []).forEach((row: any) => {
    products.push({
      ist_installment_no: row?.installmentNo ?? '',
      ist_due_date: row?.dueDate || '',
      ist_amount: Number(row?.scheduled) || 0,
      ist_received_amount: Number(row?.received) || 0,
      ist_remaining_amount: Number(row?.remaining) || 0,
      ist_status: row?.status || '',
    });
  });

  products.push({ __heading: 'Receipts' });
  (plan.receipts ?? []).forEach((row: any) => {
    products.push({
      ist_receipt_no: row?.receiptNo || '',
      ist_receipt_date: row?.date || '',
      ist_receipt_amount: Number(row?.amount) || 0,
      ist_mode: row?.mode || '',
      ist_covers: Array.isArray(row?.covers) ? row.covers.join(', ') : row?.covers || '',
      ist_allocations: Array.isArray(row?.allocations)
        ? row.allocations.map((one: any) => `#${one?.installmentNo}: ${one?.applied}`).join(', ')
        : '',
    });
  });

  return {
    basic: {
      ist_customer: plan.customerName || '',
      ist_address: plan.customerAddress || '',
      ist_unit: [plan.unitNo, plan.parkingNo].filter(Boolean).join(' / '),
      ist_sale_date: plan.saleDate || '',
      ist_plan: opts.planCount && opts.planCount > 1 ? `${opts.planIndex} / ${opts.planCount}` : '',
      ist_scheduled: Number(plan?.totals?.scheduled) || 0,
      ist_received: Number(plan?.totals?.received) || 0,
      ist_remaining: Number(plan?.totals?.remaining) || 0,
      ist_paid_count: Number(plan?.totals?.paidCount) || 0,
      ist_partial_count: Number(plan?.totals?.partialCount) || 0,
      ist_due_count: Number(plan?.totals?.dueCount) || 0,
    },
    products,
  };
};
