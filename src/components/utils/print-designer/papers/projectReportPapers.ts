import type { DocumentData } from '../DocumentPrint';
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import thousandSeparator from '../../utils-functions/thousandSeparator';

/**
 * The three Real Estate project reports as designer papers:
 * Project Cost (`project_cost`), Project Income (`project_income`) and
 * Project Summary (`project_summary`).
 *
 * ⚠️ TYPE-ONLY imports from printTemplate.ts (see deliveryReportPapers.ts: a
 * value import back would be a cycle). Margins written out: 18 / 16.
 *
 * ONE PAPER PER REPORT, SEVERAL TABS. Project Cost prints three different
 * tables and Project Income four, from one Print button. The paper's catalogue
 * offers every tab's columns, there is a preset per tab, and the default paper
 * is the first tab's. A saved layout prints a tab only when every column it
 * names belongs to that tab (`layoutFitsSection`); any other tab keeps its old
 * print, so a Summary layout never prints the untagged list as empty columns.
 *
 * Money and counts arrive as numbers and are marked numeric, so the Total row
 * (PROJECT_FOOTED_KEYS in DocumentPrint) and a grouped table's subtotals add
 * them up. The one cost of that: a zero prints as a dash where the old print
 * wrote "0.00". Area and per-sqft stay text ("not recorded" / "no area") and
 * Margin stays text -- none of the three is a figure to add. Keys are prefixed
 * pc_ / pi_ / ps_ so they cannot rename anybody else's field in the flat maps.
 */

/* ---------------- Catalogues ---------------- */

const COMMON_INFO: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

const line = (key: string, name: string): FieldDef => ({ key, name, group: 'line' });
const figure = (key: string, name: string): FieldDef => ({ key, name, group: 'line', numeric: true });
const count = (key: string, name: string): FieldDef => ({ key, name, group: 'line', numeric: true, format: 'count' });

export const PROJECT_COST_INFO_FIELDS: FieldDef[] = [
  { key: 'pc_title', name: 'Report Title (the tab printed)', group: 'voucher' },
  ...COMMON_INFO,
];

export const PROJECT_COST_LINE_FIELDS: FieldDef[] = [
  line('sl', 'Sl. No.'),
  line('pc_project', 'Project'),
  line('pc_area', 'Area (sqft)'),
  line('pc_building', 'Building (with area share)'),
  line('pc_head', 'Head'),
  figure('pc_direct', 'Direct Cost'),
  figure('pc_common', 'Project-wide Cost'),
  figure('pc_allocated', 'Allocated Cost'),
  figure('pc_total', 'Total Cost'),
  line('pc_per_sqft', 'Cost per sqft'),
  line('pc_date', 'Voucher Date'),
  line('pc_voucher', 'Voucher No.'),
  line('pc_remarks', 'Remarks'),
  figure('pc_amount', 'Amount'),
];

export const PROJECT_INCOME_INFO_FIELDS: FieldDef[] = [
  { key: 'pi_title', name: 'Report Title (the tab printed)', group: 'voucher' },
  ...COMMON_INFO,
];

export const PROJECT_INCOME_LINE_FIELDS: FieldDef[] = [
  line('sl', 'Sl. No.'),
  line('pi_project', 'Project'),
  figure('pi_booked', 'Booked (sold)'),
  figure('pi_direct', 'Building Income'),
  figure('pi_common', 'Project-wide Income'),
  figure('pi_total', 'Total Income'),
  figure('pi_handover', 'Of which at handover'),
  figure('pi_advance', 'Advance, not yet income'),
  line('pi_building', 'Building'),
  line('pi_head', 'Head'),
  line('pi_unit', 'Unit (+ parking)'),
  line('pi_customer', 'Customer'),
  line('pi_handover_date', 'Handover Date'),
  line('pi_voucher', 'Voucher No.'),
  figure('pi_revenue', 'Revenue'),
  figure('pi_cost', 'Cost'),
  figure('pi_profit', 'Profit'),
  line('pi_margin', 'Margin'),
  line('pi_date', 'Voucher Date'),
  line('pi_remarks', 'Remarks'),
  figure('pi_amount', 'Amount'),
];

export const PROJECT_SUMMARY_INFO_FIELDS: FieldDef[] = COMMON_INFO;

export const PROJECT_SUMMARY_LINE_FIELDS: FieldDef[] = [
  line('sl', 'Sl. No.'),
  line('ps_project', 'Project'),
  figure('ps_expense', 'Expense'),
  figure('ps_income', 'Income'),
  figure('ps_purchase', 'Purchase'),
  figure('ps_labour', 'Labour'),
  count('ps_units', 'Units'),
  count('ps_sold', 'Sold Units'),
  figure('ps_received', 'Received'),
  figure('ps_outstanding', 'Outstanding'),
  figure('ps_pl', 'P&L'),
];

/** Every key here, for the flat maps in printTemplate.ts. */
export const PROJECT_REPORT_INFO_FIELDS: FieldDef[] = [
  ...PROJECT_COST_INFO_FIELDS,
  ...PROJECT_INCOME_INFO_FIELDS,
];
export const PROJECT_REPORT_LINE_FIELDS: FieldDef[] = [
  ...PROJECT_COST_LINE_FIELDS,
  ...PROJECT_INCOME_LINE_FIELDS,
  ...PROJECT_SUMMARY_LINE_FIELDS,
];

/** The columns the Total row adds up, for DocumentPrint's totals map (the foot row reads only that map). */
export const PROJECT_FOOTED_KEYS = [
  'pc_direct', 'pc_common', 'pc_allocated', 'pc_total', 'pc_amount',
  'pi_booked', 'pi_direct', 'pi_common', 'pi_total', 'pi_handover', 'pi_advance',
  'pi_revenue', 'pi_cost', 'pi_profit', 'pi_amount',
  'ps_expense', 'ps_income', 'ps_purchase', 'ps_labour', 'ps_units', 'ps_sold',
  'ps_received', 'ps_outstanding', 'ps_pl',
];

/** Which columns each tab can fill. */
export const PROJECT_COST_SECTIONS: Record<string, string[]> = {
  summary: ['pc_project', 'pc_area', 'pc_direct', 'pc_common', 'pc_total', 'pc_per_sqft'],
  building: ['pc_project', 'pc_building', 'pc_head', 'pc_direct', 'pc_allocated', 'pc_total'],
  untagged: ['pc_date', 'pc_voucher', 'pc_head', 'pc_remarks', 'pc_amount'],
};

export const PROJECT_INCOME_SECTIONS: Record<string, string[]> = {
  summary: ['pi_project', 'pi_booked', 'pi_direct', 'pi_common', 'pi_total', 'pi_handover', 'pi_advance'],
  detail: ['pi_project', 'pi_building', 'pi_head', 'pi_amount'],
  profit: ['pi_project', 'pi_building', 'pi_unit', 'pi_customer', 'pi_handover_date', 'pi_voucher', 'pi_revenue', 'pi_cost', 'pi_profit', 'pi_margin'],
  untagged: ['pi_date', 'pi_voucher', 'pi_head', 'pi_remarks', 'pi_amount'],
};

/** True when every column of the layout's table is one this tab fills. */
export const layoutFitsSection = (template: PrintTemplate, sectionKeys: string[]): boolean => {
  const allowed = new Set([...sectionKeys, 'sl', 'own_format']);
  return template.bands.every(
    (band: any) => band.type !== 'table' || (band.columns || []).every((c: TableColumn) => allowed.has(c.field)),
  );
};

/* ---------------- Default papers ---------------- */

const col = (field: string, label: string, width: number, align: TableColumn['align'] = 'left'): TableColumn => ({
  field,
  label,
  width,
  align,
});

/** The old Project Cost / Income print: pad, the tab's title, the period, ruled columns, Total on the last page. */
const reportPaper = (
  docType: PrintTemplate['docType'],
  titleKey: string,
  orientation: PrintTemplate['orientation'],
  columns: TableColumn[],
): PrintTemplate =>
  ({
    version: 1,
    docType,
    orientation,
    pageSize: 'a4',
    fontSize: 10,
    rowsPerPage: 20,
    marginLeft: 18,
    marginRight: 16,
    showFooter: true,
    bands: [
      { id: 'header', type: 'header', show: true },
      { id: 'title', type: 'title', show: true, text: `{${titleKey}}`, align: 'center', scale: 1.4, underline: false },
      { id: 'period', type: 'notes', show: true, text: '{report_period}', align: 'center', boxed: false },
      {
        id: 'table',
        type: 'table',
        show: true,
        bordered: true,
        repeatHeader: true,
        fillerRows: 0,
        totalRow: true,
        totalRowLabel: 'Total',
        columns,
      },
    ],
  }) as PrintTemplate;

const COST_COLUMNS: Record<string, TableColumn[]> = {
  summary: [
    col('pc_project', 'Project', 30),
    col('pc_area', 'Area (sqft)', 12, 'right'),
    col('pc_direct', 'Direct', 15, 'right'),
    col('pc_common', 'Project-wide', 15, 'right'),
    col('pc_total', 'Total', 15, 'right'),
    col('pc_per_sqft', 'Per sqft', 13, 'right'),
  ],
  building: [
    col('pc_project', 'Project', 18),
    col('pc_building', 'Building', 22),
    col('pc_head', 'Head', 21),
    col('pc_direct', 'Direct', 13, 'right'),
    col('pc_allocated', 'Allocated', 13, 'right'),
    col('pc_total', 'Total', 13, 'right'),
  ],
  untagged: [
    col('pc_date', 'Date', 12),
    col('pc_voucher', 'Voucher', 16),
    col('pc_head', 'Head', 24),
    col('pc_remarks', 'Remarks', 33),
    col('pc_amount', 'Amount', 15, 'right'),
  ],
};

const INCOME_COLUMNS: Record<string, TableColumn[]> = {
  summary: [
    col('pi_project', 'Project', 22),
    col('pi_booked', 'Booked', 13, 'right'),
    col('pi_direct', 'Building', 13, 'right'),
    col('pi_common', 'Project-wide', 13, 'right'),
    col('pi_total', 'Total', 13, 'right'),
    col('pi_handover', 'At handover', 13, 'right'),
    col('pi_advance', 'Advance', 13, 'right'),
  ],
  detail: [
    col('pi_project', 'Project', 28),
    col('pi_building', 'Building', 24),
    col('pi_head', 'Head', 30),
    col('pi_amount', 'Amount', 18, 'right'),
  ],
  profit: [
    col('pi_project', 'Project', 12),
    col('pi_building', 'Building', 10),
    col('pi_unit', 'Unit', 9),
    col('pi_customer', 'Customer', 14),
    col('pi_handover_date', 'Handover Date', 9),
    col('pi_voucher', 'Voucher', 10),
    col('pi_revenue', 'Revenue', 10, 'right'),
    col('pi_cost', 'Cost', 10, 'right'),
    col('pi_profit', 'Profit', 10, 'right'),
    col('pi_margin', 'Margin', 6, 'right'),
  ],
  untagged: [
    col('pi_date', 'Date', 12),
    col('pi_voucher', 'Voucher', 16),
    col('pi_head', 'Head', 24),
    col('pi_remarks', 'Remarks', 33),
    col('pi_amount', 'Amount', 15, 'right'),
  ],
};

export const projectCostPaper = (section = 'summary'): PrintTemplate =>
  reportPaper('project_cost', 'pc_title', 'portrait', COST_COLUMNS[section] ?? COST_COLUMNS.summary);

export const projectIncomePaper = (section = 'summary'): PrintTemplate =>
  reportPaper(
    'project_income',
    'pi_title',
    section === 'profit' ? 'landscape' : 'portrait',
    INCOME_COLUMNS[section] ?? INCOME_COLUMNS.summary,
  );

/**
 * The old Project Summary print: NO letterhead, the title on the left, the
 * period under it, ten ruled columns, and no Total row.
 */
export const projectSummaryPaper = (): PrintTemplate =>
  ({
    version: 1,
    docType: 'project_summary',
    orientation: 'portrait',
    pageSize: 'a4',
    fontSize: 10,
    rowsPerPage: 0,
    marginLeft: 18,
    marginRight: 16,
    showFooter: false,
    bands: [
      { id: 'header', type: 'header', show: false },
      { id: 'title', type: 'title', show: true, text: 'Project Summary Report', align: 'left', scale: 1.4, underline: false },
      { id: 'period', type: 'notes', show: true, text: '{report_period}', align: 'left', boxed: false },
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
          col('ps_project', 'Project', 19),
          col('ps_expense', 'Expense', 9, 'right'),
          col('ps_income', 'Income', 9, 'right'),
          col('ps_purchase', 'Purchase', 9, 'right'),
          col('ps_labour', 'Labour', 9, 'right'),
          col('ps_units', 'Units', 7, 'center'),
          col('ps_sold', 'Sold', 7, 'center'),
          col('ps_received', 'Received', 10, 'right'),
          col('ps_outstanding', 'Outstanding', 11, 'right'),
          col('ps_pl', 'P&L', 10, 'right'),
        ],
      },
    ],
  }) as PrintTemplate;

export const PROJECT_COST_PRESETS: PresetDef[] = [
  { id: 'summary', name: 'Project Cost — Project Summary', hint: 'Each project: area, direct, project-wide and total cost, cost per sqft.', build: () => projectCostPaper('summary') },
  { id: 'building', name: 'Project Cost — Building Detail', hint: 'Each building and head: direct, allocated and total cost.', build: () => projectCostPaper('building') },
  { id: 'untagged', name: 'Project Cost — Expenses Without a Project', hint: 'Expense vouchers not tagged to any project.', build: () => projectCostPaper('untagged') },
];

export const PROJECT_INCOME_PRESETS: PresetDef[] = [
  { id: 'summary', name: 'Project Income — Project Summary', hint: 'Each project: booked, building, project-wide and total income, handover and advance.', build: () => projectIncomePaper('summary') },
  { id: 'detail', name: 'Project Income — Income Detail', hint: 'Each project, building and head with its amount.', build: () => projectIncomePaper('detail') },
  { id: 'profit', name: 'Project Income — Unit Profit', hint: 'Each handed-over unit: revenue, cost, profit and margin.', build: () => projectIncomePaper('profit') },
  { id: 'untagged', name: 'Project Income — Income Without a Project', hint: 'Income vouchers not tagged to any project.', build: () => projectIncomePaper('untagged') },
];

export const PROJECT_SUMMARY_PRESETS: PresetDef[] = [
  { id: 'standard', name: 'Standard Project Summary', hint: 'Each project: expense, income, purchase, labour, units, received, outstanding and P&L.', build: projectSummaryPaper },
];

/* ---------------- Adapters: report rows -> paper data ---------------- */

/** The old prints' area / per-sqft text: a real zero is "0.00", not a dash. */
const amount = (value: any) => (Number(value) === 0 ? '0.00' : thousandSeparator(Number(value)));

const n = (value: any) => Number(value) || 0;

const margin = (profit: any, revenue: any) =>
  Number(revenue) > 0 ? `${((Number(profit) / Number(revenue)) * 100).toFixed(1)}%` : '-';

export const toProjectCostDocumentData = (section: string, rows: any[], title: string, period: string): DocumentData => ({
  basic: { pc_title: title, report_period: period },
  products: (Array.isArray(rows) ? rows : []).map((r) => {
    if (section === 'untagged') {
      return { pc_date: r.vr_date, pc_voucher: r.vr_no, pc_head: r.head, pc_remarks: r.remarks, pc_amount: n(r.amount) };
    }
    if (section === 'building') {
      return {
        pc_project: r.project_name,
        pc_building:
          Number(r.building_sqft) > 0 ? `${r.building_name} (${amount(r.building_sqft)} sqft, ${r.sqft_pct}%)` : r.building_name,
        pc_head: r.head,
        pc_direct: n(r.direct_cost),
        pc_allocated: n(r.allocated_cost),
        pc_total: n(r.total_cost),
      };
    }
    return {
      pc_project: r.project_name,
      pc_area: Number(r.total_sqft) > 0 ? amount(r.total_sqft) : 'not recorded',
      pc_direct: n(r.direct_cost),
      pc_common: n(r.common_cost),
      pc_total: n(r.total_cost),
      pc_per_sqft: r.cost_per_sqft === null ? 'no area' : amount(r.cost_per_sqft),
    };
  }),
});

export const toProjectIncomeDocumentData = (
  section: string,
  rows: any[],
  title: string,
  period: string,
  wholeProject: string,
  formatDate: (raw: any) => string,
): DocumentData => ({
  basic: { pi_title: title, report_period: period },
  products: (Array.isArray(rows) ? rows : []).map((r) => {
    if (section === 'untagged') {
      return { pi_date: r.vr_date, pi_voucher: r.vr_no, pi_head: r.head_name, pi_remarks: r.remarks, pi_amount: n(r.amount) };
    }
    if (section === 'detail') {
      return { pi_project: r.project_name, pi_building: r.building_name || wholeProject, pi_head: r.head_name, pi_amount: n(r.amount) };
    }
    if (section === 'profit') {
      return {
        pi_project: r.project_name,
        pi_building: r.building_name,
        pi_unit: `${r.unit_no}${r.parking_no ? ` + ${r.parking_no}` : ''}`,
        pi_customer: r.customer,
        pi_handover_date: r.handover_date ? formatDate(r.handover_date) : '',
        pi_voucher: r.vr_no,
        pi_revenue: n(r.revenue),
        pi_cost: n(r.cost),
        pi_profit: n(r.profit),
        pi_margin: margin(r.profit, r.revenue),
      };
    }
    return {
      pi_project: r.project_name,
      pi_booked: n(r.booked),
      pi_direct: n(r.direct_income),
      pi_common: n(r.common_income),
      pi_total: n(r.total_income),
      pi_handover: n(r.handover_revenue),
      pi_advance: n(r.advance_unearned),
    };
  }),
});

export const toProjectSummaryDocumentData = (rows: any[], period: string): DocumentData => ({
  basic: { report_period: period },
  products: (Array.isArray(rows) ? rows : []).map((p) => ({
    ps_project: p.project_name,
    ps_expense: n(p.total_expense),
    ps_income: n(p.total_income),
    ps_purchase: n(p.total_purchase),
    ps_labour: n(p.total_labour),
    ps_units: n(p.total_units),
    ps_sold: n(p.sold_units),
    ps_received: n(p.received_amount),
    ps_outstanding: n(p.outstanding_amount),
    ps_pl: n(p.total_income) - n(p.total_expense),
  })),
});

/* ---------------- Samples for the designer's preview ---------------- */

// Built on call, not at load: thousandSeparator reads the store, which may not
// exist yet while printTemplate is loading.

const projectCostSample = (): DocumentData => toProjectCostDocumentData(
  'summary',
  [
    { project_name: 'Green Valley Tower', total_sqft: 24000, direct_cost: 18500000, common_cost: 2300000, total_cost: 20800000, cost_per_sqft: 866.67 },
    { project_name: 'Lake View Residency', total_sqft: 0, direct_cost: 6400000, common_cost: 0, total_cost: 6400000, cost_per_sqft: null },
  ],
  'Project Summary',
  '01/01/2026 to 08/12/2026',
);

const projectIncomeSample = (): DocumentData => toProjectIncomeDocumentData(
  'summary',
  [
    { project_name: 'Green Valley Tower', booked: 32000000, direct_income: 28500000, common_income: 450000, total_income: 28950000, handover_revenue: 12000000, advance_unearned: 16950000 },
    { project_name: 'Lake View Residency', booked: 9000000, direct_income: 7200000, common_income: 0, total_income: 7200000, handover_revenue: 0, advance_unearned: 7200000 },
  ],
  'Project Summary',
  '01/01/2026 to 08/12/2026',
  'Whole project',
  (raw) => String(raw),
);

const projectSummarySample = (): DocumentData => toProjectSummaryDocumentData(
  [
    { project_name: 'Green Valley Tower', total_expense: 20800000, total_income: 28950000, total_purchase: 9600000, total_labour: 4100000, total_units: 40, sold_units: 32, received_amount: 21000000, outstanding_amount: 11000000 },
    { project_name: 'Lake View Residency', total_expense: 6400000, total_income: 7200000, total_purchase: 3100000, total_labour: 1200000, total_units: 18, sold_units: 6, received_amount: 4500000, outstanding_amount: 4500000 },
  ],
  '01/01/2026 to 08/12/2026',
);

/** For sampleFor() in the designer; null when the doc type is not one of these three. */
export const projectReportSample = (docType: string): DocumentData | null => {
  if (docType === 'project_cost') return projectCostSample();
  if (docType === 'project_income') return projectIncomeSample();
  if (docType === 'project_summary') return projectSummarySample();
  return null;
};
