import type { DocumentData } from '../DocumentPrint';
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';

/**
 * Cash Received voucher (the 1- prefix) as a designer paper, added 2026-12-09.
 *
 * ⚠️ TYPE-ONLY imports from printTemplate.ts (see quotationReportPapers.ts).
 *
 * One paper for a cash and a bank receipt: they share the 1- prefix and the
 * voucher type, and only the server can tell them apart. So the title is a
 * field, `{cv_title}`, which reads "Cash Credit (Received) Voucher" or "Bank
 * Credit (Received) Voucher" as the old paper did.
 *
 * Keys carry a `cv_` prefix so they rename nobody else's field.
 */

export const CASH_RECEIVED_INFO_FIELDS: FieldDef[] = [
  { key: 'cv_title', name: 'Voucher Title (Cash / Bank)', group: 'voucher' },
  { key: 'cv_vr_no', name: 'Voucher No', group: 'voucher' },
  { key: 'cv_vr_date', name: 'Voucher Date', group: 'voucher' },
  { key: 'cv_manual_no', name: 'Manual Voucher / Cheque No', group: 'voucher' },
  { key: 'cv_order_no', name: 'Order No', group: 'voucher' },
  { key: 'cv_gross', name: 'Total Before Discount', group: 'total', numeric: true, format: 'money' },
  { key: 'cv_discount', name: 'Less Discount', group: 'total', numeric: true, format: 'money' },
  { key: 'cv_amount', name: 'Total Amount (Received)', group: 'total', numeric: true, format: 'money' },
  { key: 'cv_in_words', name: 'Amount in Words', group: 'total', format: 'words', from: 'cv_amount' },
  { key: 'cv_prepared_by', name: 'Prepared By', group: 'voucher' },
  { key: 'cv_prepared_at', name: 'Prepared At', group: 'voucher' },
  { key: 'cv_approved_by', name: 'Approved By', group: 'voucher' },
  { key: 'cv_approved_at', name: 'Approved At', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const CASH_RECEIVED_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'cv_head', name: 'Head of Account (with address, mobile, remarks)', group: 'line' },
  { key: 'cv_head_name', name: 'Head of Account (name only)', group: 'line' },
  { key: 'cv_address', name: 'Address', group: 'line' },
  { key: 'cv_mobile', name: 'Mobile', group: 'line' },
  { key: 'cv_remarks', name: 'Remarks', group: 'line' },
  { key: 'cv_line_amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
];

/** As the old paper: title, number and date, the heads, the total, the words, three signatures. */
export const cashReceivedPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'cash_received',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: '{cv_title}', align: 'center', scale: 1.6, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: 8,
      rowPadding: 1,
      rowGap: 0,
      items: [
        { field: 'cv_vr_no', label: 'Voucher No' },
        { field: 'cv_vr_date', label: 'Date' },
        { field: 'cv_manual_no', label: 'Manual No', hideIfEmpty: true },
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
      totalRowLabel: 'Total Amount (Taka)',
      columns: [
        { field: 'cv_head', label: 'Head of Account', width: 75, align: 'left' },
        { field: 'cv_line_amount', label: 'Amount (Taka)', width: 25, align: 'right', valign: 'middle' },
      ],
    },
    {
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [
        { field: 'cv_discount', label: 'Less Discount', hideIfEmpty: true },
      ],
    },
    {
      id: 'words',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'rows',
      boxed: false,
      labelWidth: 8,
      rowPadding: 1,
      rowGap: 0,
      items: [{ field: 'cv_in_words', label: 'Taka in Word' }],
    },
    {
      id: 'signature',
      type: 'signature',
      show: true,
      space: 50,
      items: [
        { label: 'Received By' },
        { label: 'Prepared by', field: 'cv_prepared_by' },
        { label: 'Approved By', field: 'cv_approved_by' },
      ],
    },
  ],
} as PrintTemplate);

export const CASH_RECEIVED_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Received Voucher',
    hint: 'The heads received from, the total, the amount in words and three signatures.',
    build: cashReceivedPaper,
  },
];

export const CASH_RECEIVED_SAMPLE: DocumentData = {
  basic: {
    cv_title: 'CASH CREDIT (RECEIVED) VOUCHER',
    cv_vr_no: '1-261200032',
    cv_vr_date: '03/12/2026',
    cv_amount: 398690,
    cv_prepared_by: 'Sample User',
    cv_prepared_at: '05/12/2026 19:55:07',
    cv_approved_by: 'Sample User',
    cv_approved_at: '05/12/2026 20:24:00',
    branch_name: 'Main Branch',
    __foot: { cv_line_amount: 398690 },
  },
  products: [
    {
      sl: 1,
      cv_head: ['Sample Trading', 'Sherpur, Bogura', '01711-000000', 'PBL-66'],
      cv_head_name: 'Sample Trading',
      cv_address: 'Sherpur, Bogura',
      cv_mobile: '01711-000000',
      cv_remarks: 'PBL-66',
      cv_line_amount: 398690,
    },
  ],
};

/**
 * The voucher-print payload (`electronics/sales/invoice-print`) -> paper data.
 * `v` is CashVoucherPrintBase's own reading of it, so both papers print the
 * same heads, the same total and the same title.
 */
export const toCashReceivedDocumentData = (
  data: any,
  v: { lines: any[]; amount: number; discount: number; isBankTitle: boolean; orderNumber: string; preparedBy: string; approvedBy: string; approvedAt: string; manualVoucherNo: string },
  fmt: { date: (d: any) => string; dateTime: (d: any) => string; mobile: (m: any) => string; title: string },
): DocumentData => ({
  basic: {
    cv_title: fmt.title.toUpperCase(),
    cv_vr_no: data?.vr_no ?? '',
    cv_vr_date: fmt.date(data?.vr_date),
    cv_manual_no: v.manualVoucherNo,
    cv_order_no: v.orderNumber,
    cv_gross: v.discount > 0 ? v.amount + v.discount : 0,
    cv_discount: v.discount,
    cv_amount: v.amount,
    cv_prepared_by: v.preparedBy,
    cv_prepared_at: data?.created_at ? fmt.dateTime(data.created_at) : '',
    cv_approved_by: v.approvedBy,
    cv_approved_at: v.approvedAt ? fmt.dateTime(v.approvedAt) : '',
    __foot: { cv_line_amount: v.amount },
  },
  products: v.lines.map((l, i) => {
    const mobile = String(l.mobile ?? '').length > 5 ? fmt.mobile(l.mobile) : '';
    return {
      sl: i + 1,
      cv_head: [l.headOfAccount, l.address, mobile, l.remarks, i === 0 ? v.orderNumber : ''].filter(Boolean),
      cv_head_name: l.headOfAccount,
      cv_address: l.address,
      cv_mobile: mobile,
      cv_remarks: l.remarks,
      cv_line_amount: l.amount,
    };
  }),
});
