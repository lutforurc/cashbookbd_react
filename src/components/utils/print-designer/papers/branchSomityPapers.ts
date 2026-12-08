/**
 * Five report papers (2026-12-08): Branch Transfer (Issue), Branch Receive,
 * Branch Stock, Connected Member and the Somity Monthly Report.
 *
 * Each default paper is the screen's own print redrawn: same title, same
 * heading line, same columns, same Total row. A branch that saved no layout
 * never reaches these -- the screen prints its old sheet.
 *
 * ⚠️ Type-only imports from printTemplate.ts (it imports this file; a value
 * import back would be a cycle at module load). Margins written out:
 * MARGIN_LEFT 18, MARGIN_RIGHT 16, label width 9.
 *
 * Grouping keys on offer: unit (all three branch papers), category and brand
 * (Branch Stock), month (Somity). No `*_local` fields: these reports send no
 * Unicode local names (Connected Member's `*_bng` are SutonnyMJ text).
 *
 * ⚠️ Keys carry `br_` / `bs_` / `cm_` / `sm_` prefixes so nothing here renames
 * or foots another paper's column in the flat maps.
 */
import type { DocType, FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export type BranchSomityDocType =
  | 'branch_transfer'
  | 'branch_receive'
  | 'branch_stock'
  | 'connected_member'
  | 'somity_report';

const IDS: BranchSomityDocType[] = ['branch_transfer', 'branch_receive', 'branch_stock', 'connected_member', 'somity_report'];

export const isBranchSomityDocType = (docType: DocType | string): docType is BranchSomityDocType =>
  (IDS as string[]).includes(docType);

/** Branch Stock's branch columns. The report's branch list varies per company; slots past this do not print. */
export const BRANCH_STOCK_SLOTS = 8;
const slots = Array.from({ length: BRANCH_STOCK_SLOTS }, (_, i) => i + 1);

/* ---------------- Catalogues ---------------- */

const COMMON_INFO: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

const BRANCH_INFO: FieldDef[] = [{ key: 'br_branch', name: 'Branch (filter)', group: 'voucher' }, ...COMMON_INFO];

const INFO: Record<BranchSomityDocType, FieldDef[]> = {
  branch_transfer: BRANCH_INFO,
  branch_receive: BRANCH_INFO,
  branch_stock: [
    ...BRANCH_INFO,
    ...slots.map((n): FieldDef => ({ key: `bs_branch_${n}_name`, name: `Branch column ${n} (name)`, group: 'voucher' })),
  ],
  connected_member: [
    { key: 'cm_project', name: 'Project', group: 'voucher' },
    { key: 'cm_pay_pct_total', name: 'Pay Member % (all)', group: 'total' },
    { key: 'cm_overview_total', name: 'Overview (all)', group: 'total' },
    ...COMMON_INFO,
  ],
  somity_report: COMMON_INFO,
};

const num = (key: string, name: string): FieldDef => ({ key, name, group: 'line', numeric: true });
const count = (key: string, name: string): FieldDef => ({ key, name, group: 'line', numeric: true, format: 'count' });
const text = (key: string, name: string): FieldDef => ({ key, name, group: 'line' });

const PRODUCT_LINES: FieldDef[] = [text('sl', 'Sl. No.'), text('br_product', 'Product'), text('br_unit', 'Unit')];

const LINES: Record<BranchSomityDocType, FieldDef[]> = {
  branch_transfer: [...PRODUCT_LINES, num('br_opening', 'Opening'), num('br_issued', 'Issued'), num('br_balance', 'Available')],
  branch_receive: [
    ...PRODUCT_LINES,
    num('br_opening', 'Opening'),
    num('br_received', 'Received'),
    num('br_damaged', 'Damaged'),
    num('br_shortage', 'Short'),
    num('br_balance', 'Available'),
  ],
  branch_stock: [
    ...PRODUCT_LINES,
    text('br_category', 'Category'),
    text('br_brand', 'Brand'),
    num('br_opening', 'Opening'),
    ...slots.map((n) => num(`bs_branch_${n}`, `Branch column ${n}`)),
    num('br_total', 'Total'),
    num('br_damaged', 'Damaged'),
    num('br_shortage', 'Short'),
  ],
  connected_member: [
    text('sl', 'Sl. No.'),
    text('cm_employee', 'Area (employee)'),
    count('cm_pay_member', 'Pay Member'),
    text('cm_pay_pct', 'Pay Member %'),
    count('cm_gt_member', 'GT Member'),
    num('cm_collection', 'Collection'),
    num('cm_dp', 'DP (Coll)'),
    num('cm_coll_dp', 'DP + Coll'),
    num('cm_salary', 'Salary'),
    num('cm_outstanding', 'Outstanding'),
    text('cm_overview', 'Overview'),
  ],
  somity_report: [
    text('sl', 'Sl. No.'),
    text('sm_date', 'Date'),
    text('sm_month', 'Month'),
    num('sm_sales', 'Distribution (sales)'),
    num('sm_downpayment', 'Down Payment'),
    num('sm_installment', 'Installment Collected'),
    num('sm_cash_sales', 'Cash Sales'),
    num('sm_expense', 'Expense'),
    text('sm_remarks', 'Remarks (blank, by hand)'),
  ],
};

export const branchSomityInfoFields = (docType: BranchSomityDocType): FieldDef[] => INFO[docType];
export const branchSomityLineFields = (docType: BranchSomityDocType): FieldDef[] => LINES[docType];

/** Every key once, for printTemplate's flat maps. */
const uniq = (list: FieldDef[]) => list.filter((f, i) => list.findIndex((g) => g.key === f.key) === i);
export const ALL_BRANCH_SOMITY_INFO_FIELDS: FieldDef[] = uniq(IDS.flatMap((id) => INFO[id]));
export const ALL_BRANCH_SOMITY_LINE_FIELDS: FieldDef[] = uniq(IDS.flatMap((id) => LINES[id]));

/** The columns a Total row foots, for DocumentPrint's totals map (the foot row reads only that map). */
export const BRANCH_SOMITY_FOOTED_KEYS: string[] = ALL_BRANCH_SOMITY_LINE_FIELDS.filter((f) => f.numeric).map((f) => f.key);

/* ---------------- Default papers ---------------- */

const page = (
  docType: BranchSomityDocType,
  orientation: PrintTemplate['orientation'],
  title: string,
  info: { field: string; label: string }[],
  columns: TableColumn[],
  totalRowLabel: string,
  after: PrintTemplate['bands'] = [],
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
      columns: info.length > 1 ? 2 : 1,
      layout: 'inline',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: info,
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel,
      columns,
    },
    ...after,
  ],
});

const BRANCH_HEAD = [
  { field: 'br_branch', label: 'Branch' },
  { field: 'report_period', label: 'Period' },
];
const PRODUCT_COLS: TableColumn[] = [
  { field: 'sl', label: 'Sl', width: 6, align: 'center' },
  { field: 'br_product', label: 'Product', width: 34, align: 'left' },
  { field: 'br_unit', label: 'Unit', width: 10, align: 'center' },
];

/** BranchTransferReport's print: portrait, six ruled columns, Total row. */
export const branchTransferPaper = (): PrintTemplate =>
  page('branch_transfer', 'portrait', 'Branch Issue Report', BRANCH_HEAD, [
    ...PRODUCT_COLS,
    { field: 'br_opening', label: 'Opening', width: 16, align: 'right' },
    { field: 'br_issued', label: 'Issued', width: 16, align: 'right' },
    { field: 'br_balance', label: 'Available', width: 16, align: 'right' },
  ], 'Total');

/** BranchReceiveReport's print: landscape, eight columns, Total row. */
export const branchReceivePaper = (): PrintTemplate =>
  page('branch_receive', 'landscape', 'Receive Report', BRANCH_HEAD, [
    ...PRODUCT_COLS,
    { field: 'br_opening', label: 'Opening', width: 10, align: 'right' },
    { field: 'br_received', label: 'Received', width: 10, align: 'right' },
    { field: 'br_damaged', label: 'Damaged', width: 10, align: 'right' },
    { field: 'br_shortage', label: 'Short', width: 10, align: 'right' },
    { field: 'br_balance', label: 'Available', width: 10, align: 'right' },
  ], 'Total');

/**
 * BranchStockReport's print: landscape, one column per branch. The paper
 * starts with four branch columns headed by the branch's own name; add or
 * remove `Branch column N` to match the company's branches.
 */
export const branchStockPaper = (): PrintTemplate =>
  page('branch_stock', 'landscape', 'Branch Stock Report', BRANCH_HEAD, [
    { field: 'sl', label: 'Sl', width: 4, align: 'center' },
    { field: 'br_product', label: 'Product', width: 26, align: 'left' },
    { field: 'br_unit', label: 'Unit', width: 6, align: 'center' },
    { field: 'br_opening', label: 'Opening', width: 8, align: 'right' },
    ...[1, 2, 3, 4].map((n): TableColumn => ({ field: `bs_branch_${n}`, label: `{bs_branch_${n}_name}`, width: 8, align: 'right' })),
    { field: 'br_total', label: 'Total', width: 8, align: 'right' },
    { field: 'br_damaged', label: 'Damaged', width: 8, align: 'right' },
    { field: 'br_shortage', label: 'Short', width: 8, align: 'right' },
  ], 'Total');

/** ConnectedMemberPrint: one row per employee, Grand Total, the overall Overview under it. */
export const connectedMemberPaper = (): PrintTemplate =>
  page(
    'connected_member',
    'portrait',
    'Total Collection and Salary Generate',
    [
      { field: 'cm_project', label: 'Project' },
      { field: 'report_period', label: 'Report Date' },
    ],
    [
      { field: 'sl', label: '#', width: 4, align: 'center' },
      { field: 'cm_employee', label: 'Area', width: 20, align: 'left' },
      { field: 'cm_pay_member', label: 'Pay Member', width: 9, align: 'center', subField: 'cm_pay_pct', subInBrackets: true },
      { field: 'cm_gt_member', label: 'GT Member', width: 8, align: 'center' },
      { field: 'cm_collection', label: 'Collection', width: 10, align: 'right' },
      { field: 'cm_dp', label: 'DP (Coll)', width: 10, align: 'right' },
      { field: 'cm_coll_dp', label: 'DP + Coll', width: 10, align: 'right' },
      { field: 'cm_salary', label: 'Salary', width: 9, align: 'right' },
      { field: 'cm_outstanding', label: 'Outstanding', width: 11, align: 'right' },
      { field: 'cm_overview', label: 'Overview', width: 9, align: 'center' },
    ],
    'Grand Total',
    [
      {
        id: 'totals',
        type: 'totals',
        show: true,
        align: 'right',
        layout: 'inline',
        items: [{ field: 'cm_overview_total', label: 'Overview' }],
      },
    ],
  );

/** MonthlyReportPrint: one row per day, the Bangla headings of the old sheet, a blank Remarks column. */
export const somityReportPaper = (): PrintTemplate =>
  page(
    'somity_report',
    'portrait',
    'Monthly Statement',
    [{ field: 'report_period', label: 'Report Date' }],
    [
      { field: 'sl', label: '#', width: 5, align: 'center' },
      { field: 'sm_date', label: 'তারিখ', width: 13, align: 'center' },
      { field: 'sm_sales', label: 'বিতরণ', width: 13, align: 'right' },
      { field: 'sm_downpayment', label: 'ডাউন পেমেন্ট', width: 13, align: 'right' },
      { field: 'sm_installment', label: 'কিস্তি আদায়', width: 13, align: 'right' },
      { field: 'sm_cash_sales', label: 'নগদ বিক্রয়', width: 13, align: 'right' },
      { field: 'sm_expense', label: 'খরচ', width: 12, align: 'right' },
      { field: 'sm_remarks', label: 'মন্তব্য', width: 18, align: 'center' },
    ],
    'সর্বমোট',
  );

const PAPERS: Record<BranchSomityDocType, { build: () => PrintTemplate; name: string; hint: string }> = {
  branch_transfer: { build: branchTransferPaper, name: 'Branch Transfer (Issue) Report', hint: 'Reports → Branch Transfer: each product’s opening, issued and available, with a Total row.' },
  branch_receive: { build: branchReceivePaper, name: 'Branch Receive Report', hint: 'Reports → Branch Receive: opening, received, damaged, short and available per product.' },
  branch_stock: { build: branchStockPaper, name: 'Branch Stock Report', hint: 'Reports → Branch Stock: each product’s stock per branch, with total, damaged and short.' },
  connected_member: { build: connectedMemberPaper, name: 'Connected Member', hint: 'Installment & Somity → Connected Member: collection and salary per employee.' },
  somity_report: { build: somityReportPaper, name: 'Somity Monthly Report', hint: 'Installment & Somity → Monthly Report: each day’s distribution, down payment, installment, cash sales and expense.' },
};

/** For DOC_TYPES (the designer's Paper list). */
export const BRANCH_SOMITY_PAPER_LIST: { id: BranchSomityDocType; name: string; hint: string }[] = IDS.map((id) => ({
  id,
  name: PAPERS[id].name,
  hint: PAPERS[id].hint,
}));

export const branchSomityPaper = (docType: BranchSomityDocType): PrintTemplate => PAPERS[docType].build();

export const branchSomityPresets = (docType: BranchSomityDocType): PresetDef[] => [
  { id: 'standard', name: `Standard ${PAPERS[docType].name}`, hint: 'As the report’s own print.', build: PAPERS[docType].build },
];

/* ---------------- Samples for the designer's preview ---------------- */

const SAMPLES: Record<BranchSomityDocType, DocumentData> = {
  branch_transfer: {
    basic: { br_branch: 'Head Office', report_period: '01/12/2026 — 08/12/2026' },
    products: [
      { br_product: 'Cement 50kg', br_unit: 'Bag', br_opening: 120, br_issued: 80, br_balance: 40 },
      { br_product: 'Rod 10mm', br_unit: 'Kg', br_opening: 900, br_issued: 650, br_balance: 250 },
    ],
  },
  branch_receive: {
    basic: { br_branch: 'Bogura Shop', report_period: '01/12/2026 — 08/12/2026' },
    products: [
      { br_product: 'Cement 50kg', br_unit: 'Bag', br_opening: 10, br_received: 80, br_damaged: 2, br_shortage: 1, br_balance: 87 },
      { br_product: 'Rod 10mm', br_unit: 'Kg', br_opening: 0, br_received: 650, br_damaged: 0, br_shortage: 5, br_balance: 645 },
    ],
  },
  branch_stock: {
    basic: {
      br_branch: 'All Branch',
      report_period: '01/12/2026 — 08/12/2026',
      bs_branch_1_name: 'Head Office',
      bs_branch_2_name: 'Bogura Shop',
      bs_branch_3_name: 'Sherpur Shop',
    },
    products: [
      { br_product: 'Cement 50kg', br_unit: 'Bag', br_opening: 120, bs_branch_1: 40, bs_branch_2: 87, bs_branch_3: null, br_total: 127, br_damaged: 2, br_shortage: 1 },
      { br_product: 'Rod 10mm', br_unit: 'Kg', br_opening: 900, bs_branch_1: 250, bs_branch_2: 645, bs_branch_3: 100, br_total: 995, br_damaged: null, br_shortage: 5 },
    ],
  },
  connected_member: {
    basic: { cm_project: 'Head Office', report_period: '01/12/2026 to 08/12/2026', cm_pay_pct_total: '80.00%', cm_overview_total: '12.50%' },
    products: [
      { cm_employee: 'Rahim Uddin', cm_pay_member: 18, cm_pay_pct: '90.00%', cm_gt_member: 20, cm_collection: 45000, cm_dp: 5000, cm_coll_dp: 50000, cm_salary: 2500, cm_outstanding: 400000, cm_overview: '12.50%' },
      { cm_employee: 'Karim Mia', cm_pay_member: 14, cm_pay_pct: '70.00%', cm_gt_member: 20, cm_collection: 30000, cm_dp: 0, cm_coll_dp: 30000, cm_salary: 1500, cm_outstanding: 240000, cm_overview: '12.50%' },
    ],
  },
  somity_report: {
    basic: { report_period: '01/12/2026 - 08/12/2026' },
    products: [
      { sm_date: '01/12/2026', sm_month: '12/2026', sm_sales: 25000, sm_downpayment: 5000, sm_installment: 12000, sm_cash_sales: 3000, sm_expense: 500, sm_remarks: '' },
      { sm_date: '02/12/2026', sm_month: '12/2026', sm_sales: 18000, sm_downpayment: 3000, sm_installment: 9500, sm_cash_sales: 0, sm_expense: 200, sm_remarks: '' },
    ],
  },
};

export const branchSomitySample = (docType: string): DocumentData | null =>
  isBranchSomityDocType(docType) ? SAMPLES[docType] : null;

/* ---------------- Adapters: the screens' rows -> designer data ---------------- */

const n = (value: any) => {
  const parsed = Number(String(value ?? 0).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};
/** Branch Stock prints a dash for zero; the paper leaves the cell blank. */
const nz = (value: any) => (n(value) === 0 ? null : n(value));

/** Branch Transfer and Branch Receive rows (same shape; receive adds three columns). */
export const toBranchMovementDocumentData = (rows: any[], branch: string, period: string): DocumentData => ({
  basic: { br_branch: branch, report_period: period },
  products: rows.map((r) => ({
    br_product: r?.product_name ?? '',
    br_unit: r?.unit || '-',
    br_opening: n(r?.opening),
    br_issued: n(r?.issued),
    br_received: n(r?.received),
    br_damaged: n(r?.damaged),
    br_shortage: n(r?.shortage),
    br_balance: n(r?.balance),
  })),
});

export const toBranchStockDocumentData = (
  rows: any[],
  branches: { id: number | string; name: string }[],
  branch: string,
  period: string,
): DocumentData => {
  const shown = branches.slice(0, BRANCH_STOCK_SLOTS);
  return {
    basic: {
      br_branch: branch,
      report_period: period,
      ...Object.fromEntries(shown.map((b, i) => [`bs_branch_${i + 1}_name`, b.name])),
    },
    products: rows.map((r) => ({
      br_product: r?.product_name ?? '',
      br_unit: r?.unit || '-',
      br_category: r?.cat_name ?? '',
      br_brand: r?.brand_name ?? '',
      br_opening: nz(r?.opening),
      ...Object.fromEntries(shown.map((b, i) => [`bs_branch_${i + 1}`, nz(r?.branches?.[String(b.id)])])),
      br_total: n(r?.total),
      br_damaged: nz(r?.damaged),
      br_shortage: nz(r?.shortage),
    })),
  };
};

/** One summarised row per employee, as ConnectedMemberPrint draws it (`summarize` is its summarizeRows). */
export const toConnectedMemberDocumentData = (
  groups: { employeeName: string; rows: any[] }[],
  summarize: (rows: any[]) => any,
  project: string,
  period: string,
): DocumentData => {
  const all = summarize(groups.flatMap((g) => g.rows));
  return {
    basic: { cm_project: project, report_period: period, cm_pay_pct_total: all.payMemberPct, cm_overview_total: all.overview },
    products: groups.map((g) => {
      const s = summarize(g.rows);
      return {
        cm_employee: g.employeeName,
        cm_pay_member: s.connectedMember,
        cm_pay_pct: s.payMemberPct,
        cm_gt_member: s.gtMember,
        cm_collection: s.collection,
        cm_dp: s.downpayment,
        cm_coll_dp: s.collectionWithDp,
        cm_salary: s.salary,
        cm_outstanding: s.outstanding,
        cm_overview: s.overview,
      };
    }),
  };
};

/** MonthlyReportPrint's rows; `showDate` is the screen's formatAppDate. */
export const toSomityReportDocumentData = (rows: any[], period: string, showDate: (d: any) => string): DocumentData => ({
  basic: { report_period: period },
  products: rows.map((r) => ({
    sm_date: showDate(r?.selected_date),
    // For grouping by month: MM/YYYY of the Y-m-d date.
    sm_month: String(r?.selected_date ?? '').slice(0, 7).split('-').reverse().join('/'),
    sm_sales: n(r?.sales),
    sm_downpayment: n(r?.downpayment),
    sm_installment: n(r?.kistyaday),
    sm_cash_sales: n(r?.cashsales),
    sm_expense: n(r?.expenditure),
    sm_remarks: '',
  })),
});
