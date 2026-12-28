import type { DocumentData } from '../DocumentPrint';
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';

/**
 * The three Quotation reports as designer papers: Quotation Register,
 * Quotations Expiring Soon and Quotation Conversion Summary.
 *
 * NOT the 'quotation' paper -- that is the quotation document itself.
 *
 * ⚠️ TYPE-ONLY imports from printTemplate.ts. printTemplate spreads these
 * catalogues into its flat maps while it is still loading, so a value import
 * the other way round would be a cycle that crashes at start-up. That is also
 * why the margins and row spacing are written out below rather than imported:
 * MARGIN_LEFT 18, MARGIN_RIGHT 16, DEFAULT_LABEL_WIDTH 9, row padding 1, gap 0.
 *
 * Keys carry a `qt_` prefix so they cannot rename anybody else's field in the
 * flat maps; `amount`, `report_period`, `branch_name`, `printed_*` are shared
 * on purpose and mean what they mean everywhere. Counts, dates and rates come
 * in already written the way the screen writes them, so a count never prints
 * as "3.00" on a branch with two decimal places.
 */

/* ---------------- Catalogues ---------------- */

const COMMON_INFO: FieldDef[] = [
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

const QUOTE_LINES: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'qt_no', name: 'Quotation No. (with revision)', group: 'line' },
  { key: 'qt_date', name: 'Quotation Date', group: 'line' },
  { key: 'qt_party', name: 'Customer / Prospect', group: 'line' },
  { key: 'qt_valid_until', name: 'Valid Until', group: 'line' },
  { key: 'qt_status', name: 'Quotation Status', group: 'line' },
  { key: 'amount', name: 'Total', group: 'line', numeric: true },
];

export const QUOTATION_REGISTER_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'qt_customer_filter', name: 'Customer (filter)', group: 'voucher' },
  { key: 'qt_status_filter', name: 'Status (filter)', group: 'voucher' },
  { key: 'qt_count', name: 'Number of Quotations', group: 'total' },
  { key: 'qt_grand_total', name: 'Quotation Grand Total', group: 'total', numeric: true, format: 'money' },
  ...COMMON_INFO,
];

export const QUOTATION_REGISTER_LINE_FIELDS: FieldDef[] = [
  ...QUOTE_LINES,
  { key: 'qt_invoices', name: 'Sales Invoice No.', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const QUOTATION_EXPIRING_INFO_FIELDS: FieldDef[] = [
  { key: 'qt_within', name: 'Expiring Within', group: 'voucher' },
  { key: 'as_on_date', name: 'As On', group: 'voucher' },
  { key: 'qt_soon_count', name: 'Expiring Soon (count)', group: 'total' },
  { key: 'qt_expired_count', name: 'Already Expired (count)', group: 'total' },
  ...COMMON_INFO,
];

export const QUOTATION_EXPIRING_LINE_FIELDS: FieldDef[] = [
  ...QUOTE_LINES,
  { key: 'qt_days_left', name: 'Days Left', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const QUOTATION_CONVERSION_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'qt_total_count', name: 'Quoted', group: 'total' },
  { key: 'qt_quoted_amount', name: 'Quoted Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'qt_converted_count', name: 'Converted', group: 'total' },
  { key: 'qt_partly_count', name: 'Partly Invoiced', group: 'total' },
  { key: 'qt_rejected_count', name: 'Rejected', group: 'total' },
  { key: 'qt_open_count', name: 'Open', group: 'total' },
  { key: 'qt_expired_count', name: 'Expired', group: 'total' },
  { key: 'qt_conversion_rate', name: 'Conversion Rate', group: 'total' },
  { key: 'qt_invoiced_amount', name: 'Invoiced Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'qt_avg_days', name: 'Avg. Days to Convert', group: 'total' },
  ...COMMON_INFO,
];

export const QUOTATION_CONVERSION_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'qt_user', name: 'User', group: 'line' },
  { key: 'qt_user_count', name: 'Quotations', group: 'line' },
  { key: 'qt_user_converted', name: 'Converted', group: 'line' },
  { key: 'qt_user_rate', name: 'Conversion Rate', group: 'line' },
  { key: 'amount', name: 'Total', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Every key here, for the flat maps in printTemplate.ts. */
export const QUOTATION_REPORT_INFO_FIELDS: FieldDef[] = [
  ...QUOTATION_REGISTER_INFO_FIELDS,
  ...QUOTATION_EXPIRING_INFO_FIELDS,
  ...QUOTATION_CONVERSION_INFO_FIELDS,
];
export const QUOTATION_REPORT_LINE_FIELDS: FieldDef[] = [
  ...QUOTATION_REGISTER_LINE_FIELDS,
  ...QUOTATION_EXPIRING_LINE_FIELDS,
  ...QUOTATION_CONVERSION_LINE_FIELDS,
];

/* ---------------- Default papers ---------------- */

const page = (
  docType: PrintTemplate['docType'],
  orientation: PrintTemplate['orientation'],
  title: string,
  info: { field: string; label: string; hideIfEmpty?: boolean }[],
  infoColumns: 1 | 2 | 3,
  columns: TableColumn[],
  totalRow: boolean,
  extra: PrintTemplate['bands'] = [],
): PrintTemplate => ({
  version: 1,
  docType,
  orientation,
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: title, align: 'center', scale: 1.5, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: infoColumns,
      layout: 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: info,
    },
    ...extra,
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow,
      totalRowLabel: 'Total',
      columns,
    },
  ],
});

/** As the screen's own landscape print: eight columns, the Total footed. */
export const quotationRegisterPaper = (): PrintTemplate =>
  page(
    'quotation_register',
    'landscape',
    'Quotation Register',
    [
      { field: 'report_period', label: 'Period' },
      { field: 'qt_customer_filter', label: 'Customer', hideIfEmpty: true },
    ],
    2,
    [
      { field: 'sl', label: 'Sl No.', width: 5, align: 'center' },
      { field: 'qt_no', label: 'Quotation No.', width: 13, align: 'left' },
      { field: 'qt_date', label: 'Date', width: 9, align: 'left' },
      { field: 'qt_party', label: 'Customer / Prospect', width: 24, align: 'left' },
      { field: 'qt_valid_until', label: 'Valid Until', width: 9, align: 'left' },
      { field: 'qt_status', label: 'Status', width: 12, align: 'left' },
      { field: 'amount', label: 'Total', width: 11, align: 'right' },
      { field: 'qt_invoices', label: 'Invoice No.', width: 17, align: 'left' },
    ],
    true,
  );

/** The screen's two tables down one sheet: a heading row over each list. */
export const quotationExpiringPaper = (): PrintTemplate =>
  page(
    'quotation_expiring',
    'portrait',
    'Quotations Expiring Soon',
    [
      { field: 'qt_within', label: 'Expiring within' },
      { field: 'as_on_date', label: 'As On' },
    ],
    2,
    [
      { field: 'qt_no', label: 'Quotation No.', width: 15, align: 'left' },
      { field: 'qt_date', label: 'Date', width: 11, align: 'left' },
      { field: 'qt_party', label: 'Customer / Prospect', width: 28, align: 'left' },
      { field: 'qt_valid_until', label: 'Valid Until', width: 11, align: 'left' },
      { field: 'qt_days_left', label: 'Days Left', width: 8, align: 'right' },
      { field: 'qt_status', label: 'Status', width: 13, align: 'left' },
      { field: 'amount', label: 'Total', width: 14, align: 'right' },
    ],
    false,
  );

/** The nine tiles as a three-column info block, then the By user table. */
export const quotationConversionPaper = (): PrintTemplate =>
  page(
    'quotation_conversion',
    'portrait',
    'Quotation Conversion Summary',
    [
      { field: 'report_period', label: 'Period' },
      { field: 'qt_total_count', label: 'Quoted' },
      { field: 'qt_quoted_amount', label: 'Quoted Amount' },
      { field: 'qt_converted_count', label: 'Converted' },
      { field: 'qt_partly_count', label: 'Partly Invoiced' },
      { field: 'qt_rejected_count', label: 'Rejected' },
      { field: 'qt_open_count', label: 'Open' },
      { field: 'qt_expired_count', label: 'Expired' },
      { field: 'qt_conversion_rate', label: 'Conversion Rate' },
      { field: 'qt_invoiced_amount', label: 'Invoiced Amount' },
      { field: 'qt_avg_days', label: 'Avg. Days to Convert' },
    ],
    3,
    [
      { field: 'qt_user', label: 'User', width: 40, align: 'left' },
      { field: 'qt_user_count', label: 'Quotations', width: 15, align: 'right' },
      { field: 'qt_user_converted', label: 'Converted', width: 15, align: 'right' },
      { field: 'qt_user_rate', label: 'Conversion Rate', width: 15, align: 'right' },
      { field: 'amount', label: 'Total', width: 15, align: 'right' },
    ],
    false,
    [{ id: 'title-2', type: 'title', show: true, text: 'By user', align: 'left', scale: 1, underline: false }],
  );

export const QUOTATION_REGISTER_PRESETS: PresetDef[] = [
  { id: 'standard', name: 'Standard Quotation Register', hint: 'Every quotation in the period, its status, total and the invoices made from it.', build: quotationRegisterPaper },
];
export const QUOTATION_EXPIRING_PRESETS: PresetDef[] = [
  { id: 'standard', name: 'Standard Expiring Soon', hint: 'Open quotations running out soon, then those already past their date.', build: quotationExpiringPaper },
];
export const QUOTATION_CONVERSION_PRESETS: PresetDef[] = [
  { id: 'standard', name: 'Standard Conversion Summary', hint: 'The period in figures, then each user’s quotations and conversions.', build: quotationConversionPaper },
];

/* ---------------- Samples for the designer's preview ---------------- */

const sampleQuote = (n: number, extra: Record<string, any>) => ({
  qt_no: `QT-2026-${String(n).padStart(4, '0')}`,
  qt_date: '01/12/2026',
  qt_valid_until: '15/12/2026',
  ...extra,
});

export const QUOTATION_REGISTER_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/12/2026 to 06/12/2026',
    qt_customer_filter: '',
    qt_status_filter: 'All',
    qt_count: '3',
    qt_grand_total: 132500,
    branch_name: 'Main Branch',
  },
  products: [
    sampleQuote(1, { sl: 1, qt_party: 'Rahim Traders', qt_status: 'Converted', amount: 57000, qt_invoices: 'SI-1021' }),
    sampleQuote(2, { sl: 2, qt_no: 'QT-2026-0002 (Rev 1)', qt_party: 'Karim — 01711000000', qt_status: 'Sent', amount: 45500, qt_invoices: '' }),
    sampleQuote(3, { sl: 3, qt_party: 'Nadia Interiors', qt_status: 'Partly Invoiced', amount: 30000, qt_invoices: 'SI-1030, SI-1034' }),
  ],
};

export const QUOTATION_EXPIRING_SAMPLE: DocumentData = {
  basic: { qt_within: '7 days', as_on_date: '06/12/2026', qt_soon_count: '2', qt_expired_count: '1', branch_name: 'Main Branch' },
  products: [
    { __heading: 'Expiring soon' },
    sampleQuote(4, { qt_party: 'Rahim Traders', qt_valid_until: '08/12/2026', qt_days_left: '2', qt_status: 'Sent', amount: 45500 }),
    sampleQuote(5, { qt_party: 'Nadia Interiors', qt_valid_until: '12/12/2026', qt_days_left: '6', qt_status: 'Accepted', amount: 30000 }),
    { __heading: 'Already expired, still open' },
    sampleQuote(6, { qt_party: 'Karim — 01711000000', qt_valid_until: '30/11/2026', qt_days_left: '-6', qt_status: 'Draft, Expired', amount: 12000 }),
  ],
};

export const QUOTATION_CONVERSION_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/12/2026 to 06/12/2026',
    qt_total_count: '12',
    qt_quoted_amount: 845000,
    qt_converted_count: '5',
    qt_partly_count: '2',
    qt_rejected_count: '1',
    qt_open_count: '3',
    qt_expired_count: '1',
    qt_conversion_rate: '41.7%',
    qt_invoiced_amount: 390000,
    qt_avg_days: '3.4',
    branch_name: 'Main Branch',
  },
  products: [
    { sl: 1, qt_user: 'Admin', qt_user_count: '8', qt_user_converted: '4', qt_user_rate: '50.0%', amount: 560000 },
    { sl: 2, qt_user: 'Sales Desk', qt_user_count: '4', qt_user_converted: '1', qt_user_rate: '25.0%', amount: 285000 },
  ],
};

/** For sampleFor() in the designer; null when the doc type is not one of these three. */
export const quotationReportSample = (docType: string): DocumentData | null => {
  if (docType === 'quotation_register') return QUOTATION_REGISTER_SAMPLE;
  if (docType === 'quotation_expiring') return QUOTATION_EXPIRING_SAMPLE;
  if (docType === 'quotation_conversion') return QUOTATION_CONVERSION_SAMPLE;
  return null;
};
