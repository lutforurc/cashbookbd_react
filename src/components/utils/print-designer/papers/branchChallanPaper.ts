/**
 * The branch transfer / receive challan as one designer paper
 * (`branch_challan`).
 *
 * ⚠️ ONE PAPER FOR BOTH DIRECTIONS. ChallanPrint draws the same sheet for a
 * transfer and for the receive note, and only its heading says which it is; the
 * heading is a FIELD here, so a branch lays the paper out once.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see listPaperKit.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';
import { listPaper, listPreset } from './listPaperKit';

export const BRANCH_CHALLAN_INFO_FIELDS: FieldDef[] = [
  { key: 'bc_heading', name: 'Document Heading', group: 'voucher' },
  { key: 'bc_challan_no', name: 'Challan No', group: 'voucher' },
  { key: 'bc_vr_no', name: 'Voucher No', group: 'voucher' },
  { key: 'bc_date', name: 'Date', group: 'voucher' },
  { key: 'bc_receiver', name: 'Receiver', group: 'party' },
  { key: 'bc_receiver_mobile', name: 'Receiver Mobile', group: 'party' },
  { key: 'bc_from_branch', name: 'From Branch', group: 'voucher' },
  { key: 'bc_from_address', name: 'From Address', group: 'voucher' },
  { key: 'bc_to_branch', name: 'To Branch', group: 'voucher' },
  { key: 'bc_to_address', name: 'To Address', group: 'voucher' },
  { key: 'bc_driver', name: 'Driver', group: 'transport' },
  { key: 'bc_driver_mobile', name: 'Driver Mobile', group: 'transport' },
  { key: 'bc_note', name: 'Note', group: 'voucher' },
  { key: 'bc_issued_by', name: 'Delivered By', group: 'voucher' },
  { key: 'bc_received_by', name: 'Received By', group: 'voucher' },
  { key: 'bc_total_qty', name: 'Total Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'bc_total_amount', name: 'Total Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const BRANCH_CHALLAN_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'bc_product', name: 'Product', group: 'line' },
  { key: 'bc_issued', name: 'Issued Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'bc_received', name: 'Received Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'bc_damaged', name: 'Damaged', group: 'line', numeric: true, format: 'money' },
  { key: 'bc_short', name: 'Short', group: 'line', numeric: true, format: 'money' },
  { key: 'bc_rate', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'bc_amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
];

export const branchChallanPaper = (): PrintTemplate => ({
  ...listPaper({
    docType: 'branch_challan',
    title: 'Delivery Challan',
    info: [
      { field: 'bc_challan_no', label: 'Challan No' },
      { field: 'bc_vr_no', label: 'Voucher No' },
      { field: 'bc_date', label: 'Date' },
      { field: 'bc_from_branch', label: 'From Branch' },
      { field: 'bc_to_branch', label: 'To Branch' },
      { field: 'bc_receiver', label: 'Receiver' },
      { field: 'bc_driver', label: 'Driver' },
      { field: 'bc_note', label: 'Note' },
    ],
    infoColumns: 2,
    infoLayout: 'rows',
    columns: [
      { field: 'sl', label: '#', width: 5, align: 'center' },
      { field: 'bc_product', label: 'Product', width: 35, align: 'left' },
      { field: 'bc_issued', label: 'Qty', width: 11, align: 'right' },
      { field: 'bc_received', label: 'Received', width: 11, align: 'right' },
      { field: 'bc_damaged', label: 'Damaged', width: 10, align: 'right' },
      { field: 'bc_short', label: 'Short', width: 9, align: 'right' },
      { field: 'bc_rate', label: 'Rate', width: 9, align: 'right' },
      { field: 'bc_amount', label: 'Amount', width: 10, align: 'right' },
    ],
  }),
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: '{bc_heading}', align: 'center', scale: 1.6, underline: false },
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
        { field: 'bc_challan_no', label: 'Challan No' },
        { field: 'bc_vr_no', label: 'Voucher No' },
        { field: 'bc_date', label: 'Date' },
        { field: 'bc_receiver', label: 'Receiver' },
        { field: 'bc_from_branch', label: 'From Branch' },
        { field: 'bc_to_branch', label: 'To Branch' },
        { field: 'bc_driver', label: 'Driver' },
        { field: 'bc_driver_mobile', label: 'Driver Mobile' },
        { field: 'bc_note', label: 'Note' },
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
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: '#', width: 5, align: 'center' },
        { field: 'bc_product', label: 'Product', width: 35, align: 'left' },
        { field: 'bc_issued', label: 'Qty', width: 11, align: 'right' },
        { field: 'bc_received', label: 'Received', width: 11, align: 'right' },
        { field: 'bc_damaged', label: 'Damaged', width: 10, align: 'right' },
        { field: 'bc_short', label: 'Short', width: 9, align: 'right' },
        { field: 'bc_rate', label: 'Rate', width: 9, align: 'right' },
        { field: 'bc_amount', label: 'Amount', width: 10, align: 'right' },
      ],
    },
    {
      id: 'signature',
      type: 'signature',
      show: true,
      space: 16,
      items: [{ field: 'bc_issued_by', label: 'Delivered By' }, { field: 'bc_received_by', label: 'Received By' }],
    },
  ],
});

export const BRANCH_CHALLAN_PRESETS: PresetDef[] = [
  listPreset('Standard Branch Challan', 'The transfer/receive challan: both branches, the receiver, the items and the signatures.', branchChallanPaper),
];

export const BRANCH_CHALLAN_SAMPLE: DocumentData = {
  basic: {
    bc_heading: 'Delivery Challan',
    bc_challan_no: 'CH-2612-0007',
    bc_vr_no: '6-261200021',
    bc_date: '11/12/2026',
    bc_receiver: 'Sample Receiver',
    bc_receiver_mobile: '01711223344',
    bc_from_branch: 'Head Office',
    bc_from_address: '12 Station Road, Dhaka',
    bc_to_branch: 'Bogura',
    bc_to_address: 'Sherpur Road, Bogura',
    bc_driver: 'Sample Driver',
    bc_driver_mobile: '01811556677',
    bc_note: 'Deliver before noon.',
    bc_issued_by: 'Sample Store Keeper',
    bc_received_by: 'Sample Receiver',
    bc_total_qty: 260,
    bc_total_amount: 0,
    branch_name: 'Head Office',
  },
  products: [
    { sl: 1, bc_product: 'Cement (Shah)', bc_issued: 200, bc_received: 200, bc_damaged: 0, bc_short: 0, bc_rate: 520, bc_amount: 104000 },
    { sl: 2, bc_product: 'Rod 12mm', bc_issued: 60, bc_received: 58, bc_damaged: 1, bc_short: 1, bc_rate: 88, bc_amount: 5280 },
  ],
};

export const toBranchChallanData = (opts: {
  master: any;
  details: any[];
  heading?: string;
  dateText?: (value: string) => string;
}): DocumentData => {
  const master = opts.master ?? {};
  const details = Array.isArray(opts.details) ? opts.details : [];
  // ChallanPrint's Qty: an issue line fills issued_qty/stock_out, a receive line
  // received_qty/stock_in, so the first non-zero of the four.
  const lineQty = (row: any) =>
    Number(row?.issued_qty) || Number(row?.received_qty) || Number(row?.stock_out) || Number(row?.stock_in) || 0;
  const rawDate = master.challan_date || master.vr_date || '';

  return {
    basic: {
      bc_heading: opts.heading || 'Delivery Challan',
      bc_challan_no: master.challan_number || '',
      bc_vr_no: master.vr_no || '',
      bc_date: rawDate && opts.dateText ? opts.dateText(rawDate) : rawDate,
      bc_receiver: master.receiver_name || '',
      bc_receiver_mobile: master.receiver_mobile_number || '',
      bc_from_branch: master.from_branch_name || '',
      bc_from_address: master.from_branch_address || '',
      bc_to_branch: master.to_branch_name || '',
      bc_to_address: master.to_branch_address || '',
      bc_driver: master.driver_name || master.reference || '',
      bc_driver_mobile: master.driver_mobile || '',
      bc_note: master.notes || '',
      bc_issued_by: master.issued_by_name || '',
      bc_received_by: master.received_by_name || '',
      bc_total_qty: details.reduce((sum, row) => sum + lineQty(row), 0),
      bc_total_amount: details.reduce((sum, row) => sum + (Number(row?.amount) || 0), 0),
      __foot: {
        bc_issued: details.reduce((sum, row) => sum + lineQty(row), 0),
        bc_received: details.reduce((sum, row) => sum + (Number(row?.received_qty) || Number(row?.stock_in) || 0), 0),
        bc_damaged: details.reduce((sum, row) => sum + (Number(row?.damaged_qty) || 0), 0),
        bc_short: details.reduce((sum, row) => sum + (Number(row?.short_qty) || 0), 0),
        bc_amount: details.reduce((sum, row) => sum + (Number(row?.amount) || 0), 0),
      },
    },
    products: details.map((row, index) => ({
      sl: index + 1,
      bc_product: row?.product_name || '-',
      bc_issued: lineQty(row),
      bc_received: Number(row?.received_qty) || Number(row?.stock_in) || 0,
      bc_damaged: Number(row?.damaged_qty) || 0,
      bc_short: Number(row?.short_qty) || 0,
      bc_rate: Number(row?.rate) || 0,
      bc_amount: Number(row?.amount) || 0,
    })),
  };
};
