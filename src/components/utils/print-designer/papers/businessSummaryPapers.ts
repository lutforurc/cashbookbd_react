/**
 * Business Summary as a designer paper (`business_summary`): month by month,
 * Assets, Liabilities and Equity, each under its heading and closing on its
 * total, with the Difference after the last -- BusinessSummaryPrint's sheet.
 *
 * ⚠️ THE MONTHS ARE COLUMNS, up to twelve. `bs_opening` is the first month's
 * opening, `bs_m1`..`bs_m12` each month's closing, and each column's heading
 * names its month through `{bs_mN_label}`. A month the report did not ask for
 * has nothing in any row and its column is left off the sheet -- the data says
 * so in `__hide_empty` (see DocumentPrint's table).
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle -- see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export const BUSINESS_SUMMARY_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const BUSINESS_SUMMARY_LINE_FIELDS: FieldDef[] = [
  { key: 'bs_description', name: 'Description', group: 'line' },
  { key: 'bs_opening', name: 'First Month Opening', group: 'line', numeric: true, format: 'money' },
  ...MONTHS.map((n): FieldDef => ({ key: `bs_m${n}`, name: `Month ${n} Closing`, group: 'line', numeric: true, format: 'money' })),
];

/** Today's BusinessSummaryPrint: landscape, Description then the months, Opening + Closing under the first. */
export const businessSummaryPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'business_summary',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Business Summary', align: 'center', scale: 1.6, underline: false },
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
      items: [{ field: 'report_period', label: 'Period' }],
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
        { field: 'bs_description', label: 'Description', width: 18, align: 'left' },
        { field: 'bs_opening', label: 'Opening', width: 7, align: 'right', group: '{bs_m1_label}' },
        ...MONTHS.map((n): TableColumn => ({ field: `bs_m${n}`, label: 'Closing', width: 7, align: 'right', group: `{bs_m${n}_label}` })),
      ],
    },
  ],
});

export const BUSINESS_SUMMARY_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Business Summary',
    hint: 'Assets, Liabilities and Equity month by month, each with its total, then the Difference.',
    build: businessSummaryPaper,
  },
];

type MonthValue = { opening: number; closing: number };
type Line =
  | { kind: 'section'; title: string }
  | { kind: 'group'; row: { name: string; months?: Record<string, MonthValue> } }
  | { kind: 'total'; label: string; values: Record<string, MonthValue> };

/**
 * The report's running list (businessBlocks(data).flat()) as paper rows.
 * `monthLabel` writes a month's heading the way the screen does.
 */
export const toBusinessSummaryDocumentData = (
  lines: Line[],
  months: { month: string }[],
  period: string,
  monthLabel: (month: { month: string }) => string,
): DocumentData => {
  const list = months.slice(0, 12);
  const figures = (values: Record<string, MonthValue> | undefined) => {
    const out: Record<string, number> = {};
    list.forEach((m, i) => {
      if (i === 0) out.bs_opening = Number(values?.[m.month]?.opening || 0);
      out[`bs_m${i + 1}`] = Number(values?.[m.month]?.closing || 0);
    });
    return out;
  };
  return {
    basic: {
      report_period: period,
      ...Object.fromEntries(list.map((m, i) => [`bs_m${i + 1}_label`, monthLabel(m)])),
      __hide_empty: MONTHS.map((n) => `bs_m${n}`),
    },
    products: lines.map((line) => {
      if (line.kind === 'section') return { __heading: line.title };
      if (line.kind === 'group') return { bs_description: line.row.name, ...figures(line.row.months) };
      return { bs_description: line.label, ...figures(line.values), __bold: true };
    }),
  };
};

export const BUSINESS_SUMMARY_SAMPLE: DocumentData = {
  basic: { report_period: 'Oct-26 to Dec-26', bs_m1_label: 'Oct-26', bs_m2_label: 'Nov-26', bs_m3_label: 'Dec-26', __hide_empty: MONTHS.map((n) => `bs_m${n}`) },
  products: [
    { __heading: 'Assets' },
    { bs_description: 'Cash in Hand', bs_opening: 120000, bs_m1: 135000, bs_m2: 142500, bs_m3: 150000 },
    { bs_description: 'Accounts Receivable', bs_opening: 480000, bs_m1: 455000, bs_m2: 470000, bs_m3: 498000 },
    { bs_description: 'Total Assets', bs_opening: 600000, bs_m1: 590000, bs_m2: 612500, bs_m3: 648000, __bold: true },
    { __heading: 'Liabilities' },
    { bs_description: 'Accounts Payable', bs_opening: 250000, bs_m1: 230000, bs_m2: 241000, bs_m3: 260000 },
    { bs_description: 'Total Liabilities', bs_opening: 250000, bs_m1: 230000, bs_m2: 241000, bs_m3: 260000, __bold: true },
    { __heading: 'Equity' },
    { bs_description: 'Capital', bs_opening: 350000, bs_m1: 360000, bs_m2: 371500, bs_m3: 388000 },
    { bs_description: 'Total Equity', bs_opening: 350000, bs_m1: 360000, bs_m2: 371500, bs_m3: 388000, __bold: true },
    { bs_description: 'Difference', bs_opening: 0, bs_m1: 0, bs_m2: 0, bs_m3: 0, __bold: true },
  ],
};
