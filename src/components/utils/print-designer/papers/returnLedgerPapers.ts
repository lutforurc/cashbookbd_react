/**
 * The Return Ledger -- Purchase Return and Sales Return alike -- as a designer
 * paper (`return_ledger`): its two catalogues, its default layout, the
 * preview's sample and the adapter.
 *
 * NOT the `sales_return` / `purchase_return` papers: those are the return
 * VOUCHERS. This is the report that lists the returns.
 *
 * One paper serves both reports. Its title and its cash column's heading are
 * the two words that differ, so while a layout keeps the default words the
 * screen writes its own in at print time (`forReturnMode`); a word the tenant
 * typed is left alone.
 *
 * A row is one return voucher. Its product lines are handed over as LINES
 * (`rl_*_lines`, arrays) the way the old sheet stacks them; the money figures
 * are the ones returnLedgerTotals.ts works out for the screen, so the paper and
 * the screen foot the same.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const RETURN_LEDGER_TITLE = 'Return Ledger';
export const RETURN_LEDGER_CASH_LABEL = 'Cash';

export const RETURN_LEDGER_INFO_FIELDS: FieldDef[] = [
  { key: 'report_range', name: 'Report Date', group: 'voucher' },
  { key: 'total_rl_qty', name: 'Total Quantity', group: 'total', numeric: true },
  { key: 'total_rl_amount', name: 'Total Value', group: 'total', numeric: true },
  { key: 'total_rl_discount', name: 'Total Discount', group: 'total', numeric: true },
  { key: 'total_rl_cash', name: 'Total Cash', group: 'total', numeric: true },
  { key: 'total_rl_balance', name: 'Total Balance', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const RETURN_LEDGER_LINE_FIELDS: FieldDef[] = [
  { key: 'rl_sl', name: 'Sl No', group: 'line' },
  { key: 'rl_challan_lines', name: 'Challan, Date and Invoice (multi line)', group: 'line' },
  { key: 'rl_challan_no', name: 'Challan No', group: 'line' },
  { key: 'rl_challan_date', name: 'Challan Date', group: 'line' },
  { key: 'rl_ref_invoice', name: 'Reference Invoice', group: 'line' },
  { key: 'rl_details_lines', name: 'Account, Products and Notes (multi line)', group: 'line' },
  { key: 'rl_account', name: 'Account', group: 'line' },
  { key: 'rl_notes', name: 'Notes', group: 'line' },
  { key: 'vehicle_no', name: 'Vehicle No', group: 'line' },
  { key: 'rl_qty_lines', name: 'Quantity (one per line)', group: 'line' },
  { key: 'rl_rate_lines', name: 'Rate (one per line)', group: 'line' },
  { key: 'rl_amount_lines', name: 'Total (one per line)', group: 'line' },
  { key: 'rl_qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'rl_amount', name: 'Total', group: 'line', numeric: true },
  { key: 'rl_discount', name: 'Discount', group: 'line', numeric: true },
  { key: 'rl_cash', name: 'Cash', group: 'line', numeric: true },
  { key: 'rl_balance', name: 'Balance', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's ReturnLedgerPrint: pad, title, report date, ten ruled columns, Grand Total. */
export const returnLedgerPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'return_ledger',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: RETURN_LEDGER_TITLE, align: 'center', scale: 1.7, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'inline',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [{ field: 'report_range', label: 'Report Date' }],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'rl_sl', label: 'Sl', width: 5, align: 'center' },
        { field: 'rl_challan_lines', label: 'Chal. & Date', width: 11, align: 'center' },
        { field: 'rl_details_lines', label: 'Description', width: 25, align: 'left' },
        { field: 'vehicle_no', label: 'Vehicle', width: 9, align: 'left' },
        { field: 'rl_qty_lines', label: 'Qty', width: 8, align: 'right' },
        { field: 'rl_rate_lines', label: 'Rate', width: 8, align: 'right' },
        { field: 'rl_amount_lines', label: 'Total', width: 10, align: 'right' },
        { field: 'rl_discount', label: 'Discount', width: 8, align: 'right' },
        { field: 'rl_cash', label: RETURN_LEDGER_CASH_LABEL, width: 8, align: 'right' },
        { field: 'rl_balance', label: 'Balance', width: 8, align: 'right' },
      ],
    },
  ],
});

export const RETURN_LEDGER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Return Ledger',
    hint: 'One row per return: challan, account and products, quantity, rate, total, discount, cash and balance.',
    build: returnLedgerPaper,
  },
];

export const RETURN_LEDGER_SAMPLE: DocumentData = {
  basic: { report_range: '01/12/2026 to 08/12/2026', branch_name: 'Head Office' },
  products: [
    {
      rl_sl: 1,
      rl_challan_lines: ['SR-1201', '03/12/2026', '3-261200001'],
      rl_details_lines: ['Sample Traders Ltd.', 'Ceiling Fan 56"', 'LED Bulb 12W'],
      vehicle_no: '',
      rl_qty_lines: ['2', '5'],
      rl_rate_lines: ['1,500', '200'],
      rl_amount_lines: ['3,000', '1,000'],
      rl_qty: 7,
      rl_amount: 4000,
      rl_discount: 100,
      rl_cash: 1000,
      rl_balance: 2900,
    },
    {
      rl_sl: 2,
      rl_challan_lines: ['SR-1202', '06/12/2026'],
      rl_details_lines: ['Karim Enterprise', 'Akij Cement 50kg'],
      vehicle_no: 'DHAKA-METRO-TA-11-2233',
      rl_qty_lines: ['4'],
      rl_rate_lines: ['550'],
      rl_amount_lines: ['2,200'],
      rl_qty: 4,
      rl_amount: 2200,
      rl_discount: 0,
      rl_cash: 0,
      rl_balance: 2200,
    },
  ],
};

/**
 * The report's own title and cash heading written into a layout that still
 * carries the default words. Rows and font come from the screen's toolbar.
 */
export const forReturnMode = (
  template: PrintTemplate,
  opts: { title: string; cashLabel: string; rowsPerPage: number; fontSize: number },
): PrintTemplate => ({
  ...template,
  rowsPerPage: opts.rowsPerPage,
  fontSize: opts.fontSize,
  bands: template.bands.map((band: any) => {
    if (band.type === 'title' && band.text === RETURN_LEDGER_TITLE) return { ...band, text: opts.title };
    if (band.type === 'table') {
      return {
        ...band,
        columns: band.columns.map((column: any) =>
          column.field === 'rl_cash' && (column.label ?? RETURN_LEDGER_CASH_LABEL) === RETURN_LEDGER_CASH_LABEL
            ? { ...column, label: opts.cashLabel }
            : column,
        ),
      };
    }
    return band;
  }),
});

/** The pieces of a return the adapter needs -- returnLedgerTotals.ts and the screen's own helpers. */
export type ReturnLedgerAdapter = {
  lines: (row: any) => any[];
  rowTotal: (row: any) => number;
  rowDiscount: (row: any) => number;
  rowCash: (row: any) => number;
  rowBalance: (row: any) => number;
  coaName: (row: any) => string;
  productLabel: (line: any) => string;
  notes: (row: any) => string;
  formatDate: (date: any) => string;
  formatVehicle: (vehicle: any) => string;
  money: (n: number) => string;
  showProductDetails: boolean;
};

export const toReturnLedgerDocumentData = (
  rows: any[],
  reportRange: string,
  a: ReturnLedgerAdapter,
): DocumentData => ({
  basic: { report_range: reportRange },
  products: (Array.isArray(rows) ? rows : []).map((row, index) => {
    const lines = a.lines(row);
    const show = a.showProductDetails && lines.length > 0;
    const coa = a.coaName(row) || '';
    const notes = a.notes(row) || '';
    const challanDate = a.formatDate(row?.challan_date) || row?.challan_date || '';
    return {
      rl_sl: row?.sl_number ?? index + 1,
      rl_challan_lines: [row?.challan_no || '', challanDate, row?.ref_invoice_no || ''],
      rl_challan_no: row?.challan_no || '',
      rl_challan_date: challanDate,
      rl_ref_invoice: row?.ref_invoice_no || '',
      rl_details_lines: [coa, ...(a.showProductDetails ? lines.map(a.productLabel) : []), notes],
      rl_account: coa,
      rl_notes: notes,
      vehicle_no: a.formatVehicle(row?.vehicle_no),
      rl_qty_lines: show ? lines.map((line) => a.money(Number(line?.quantity) || 0)) : ['-'],
      rl_rate_lines: show ? lines.map((line) => a.money(Number(line?.return_price) || 0)) : ['-'],
      rl_amount_lines: show
        ? lines.map((line) => a.money((Number(line?.return_price) || 0) * (Number(line?.quantity) || 0)))
        : [a.money(a.rowTotal(row))],
      rl_qty: lines.reduce((sum, line) => sum + (Number(line?.quantity) || 0), 0),
      rl_amount: a.rowTotal(row),
      rl_discount: a.rowDiscount(row),
      rl_cash: a.rowCash(row),
      rl_balance: a.rowBalance(row),
    };
  }),
});
