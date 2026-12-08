/**
 * The Cash Flow Statement as a designer paper (`cash_flow_statement`).
 *
 * The rows are the statement's own (cashFlowRows), written by
 * toCashFlowStatementDocumentData beside CashFlowStatementPrint: a line
 * indented, a section / subtotal / total marked `__bold`, an amount bracketed
 * when it is negative. Nothing is summed by the renderer.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const CASH_FLOW_STATEMENT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'cf_method', name: 'Method (indirect)', group: 'voucher' },
  { key: 'cf_notes', name: 'Notes to the Cash Flow Statement', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const CASH_FLOW_STATEMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'cf_particulars', name: 'Particulars', group: 'line' },
  { key: 'cf_amount', name: 'Amount (BDT)', group: 'line' },
];

/** Today's CashFlowStatementPrint: title, method, branch and period, two ruled columns, the notes. */
export const cashFlowStatementPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'cash_flow_statement',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Cash Flow Statement', align: 'center', scale: 2, underline: false },
    { id: 'method', type: 'notes', show: true, text: '{cf_method}', align: 'center', boxed: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'inline',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [
        { field: 'branch_name', label: 'Branch' },
        { field: 'report_period', label: 'Period' },
      ],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Total',
      columns: [
        { field: 'cf_particulars', label: 'Particulars', width: 75, align: 'left' },
        { field: 'cf_amount', label: 'Amount (BDT)', width: 25, align: 'right' },
      ],
    },
    { id: 'notes', type: 'notes', show: true, text: '{cf_notes}', align: 'left', boxed: false },
  ],
});

export const CASH_FLOW_STATEMENT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Cash Flow Statement',
    hint: 'Operating, investing and financing activities with their totals, the net change in cash and the notes.',
    build: cashFlowStatementPaper,
  },
];

const IN = '    ';

export const CASH_FLOW_STATEMENT_SAMPLE: DocumentData = {
  basic: {
    branch_name: 'Head Office',
    report_period: '01/01/2026 - 30/11/2026',
    cf_method: 'Indirect method',
    cf_notes: 'Net profit is taken from the Profit & Loss account of the same period.',
  },
  products: [
    { cf_particulars: 'Cash flows from operating activities', cf_amount: '', __bold: true },
    { cf_particulars: `${IN}Net profit`, cf_amount: '45,000.00' },
    { cf_particulars: `${IN}Increase in Account Receivable`, cf_amount: '(50,000.00)' },
    { cf_particulars: 'Net cash from operating activities', cf_amount: '(5,000.00)', __bold: true },
    { cf_particulars: 'Cash flows from financing activities', cf_amount: '', __bold: true },
    { cf_particulars: `${IN}Capital`, cf_amount: '45,000.00' },
    { cf_particulars: 'Net cash from financing activities', cf_amount: '45,000.00', __bold: true },
    { cf_particulars: 'Net increase in cash', cf_amount: '40,000.00', __bold: true },
    { cf_particulars: `${IN}Opening cash`, cf_amount: '50,000.00' },
    { cf_particulars: 'Closing cash', cf_amount: '90,000.00', __bold: true },
  ],
};
