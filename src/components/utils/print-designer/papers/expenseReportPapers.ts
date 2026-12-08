/**
 * Expense Report as a designer paper (`expense_report`), after
 * ExpenseReportPrint: Serial, Description, then Opening, Movement and Closing,
 * each as Dr and Cr, and a Grand Total.
 *
 * With Report Type = details each head is followed by its accounts, indented
 * and unnumbered, and the head is bold -- as on the old sheet. The Grand Total
 * is the screen's own (heads only, never heads + accounts), handed over in
 * `basic.__foot`.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle -- see deliveryReportPapers.ts).
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

const FIGURES: [string, string, string][] = [
  ['ex_opening_dr', 'Opening Dr', 'Opening'],
  ['ex_opening_cr', 'Opening Cr', 'Opening'],
  ['ex_movement_dr', 'Movement Dr', 'Movement'],
  ['ex_movement_cr', 'Movement Cr', 'Movement'],
  ['ex_closing_dr', 'Closing Dr', 'Closing'],
  ['ex_closing_cr', 'Closing Cr', 'Closing'],
];

export const EXPENSE_REPORT_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  ...FIGURES.map(([key, name]): FieldDef => ({ key: `total_${key}`, name: `Total ${name}`, group: 'total', numeric: true, format: 'money' })),
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const EXPENSE_REPORT_LINE_FIELDS: FieldDef[] = [
  { key: 'ex_sl', name: 'Serial', group: 'line' },
  { key: 'ex_description', name: 'Description', group: 'line' },
  // The head an account belongs to -- the head itself on a head's row. For grouping.
  { key: 'ex_head', name: 'Expense Head', group: 'line' },
  { key: 'ex_code', name: 'Account Code', group: 'line' },
  ...FIGURES.map(([key, name]): FieldDef => ({ key, name, group: 'line', numeric: true, format: 'money' })),
];

export const expenseReportPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'expense_report',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Expense Report', align: 'center', scale: 1.6, underline: false },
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
      items: [{ field: 'report_period', label: 'Report Date' }],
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
        { field: 'ex_sl', label: 'Serial', width: 6, align: 'center' },
        { field: 'ex_description', label: 'Description', width: 22, align: 'left' },
        ...FIGURES.map(([key, , group]): TableColumn => ({
          field: key,
          label: key.endsWith('_dr') ? 'Dr' : 'Cr',
          width: 12,
          align: 'right',
          group,
        })),
      ],
    },
  ],
});

export const EXPENSE_REPORT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Expense Report',
    hint: 'Each expense head with its opening, movement and closing as Dr and Cr, and a Grand Total.',
    build: expenseReportPaper,
  },
];

type Figures = {
  key: string;
  code: string;
  name: string;
  openingDebit: number;
  openingCredit: number;
  movementDebit: number;
  movementCredit: number;
  closingDebit: number;
  closingCredit: number;
};

const figuresOf = (row: Omit<Figures, 'key' | 'code' | 'name'>) => ({
  ex_opening_dr: Number(row.openingDebit) || 0,
  ex_opening_cr: Number(row.openingCredit) || 0,
  ex_movement_dr: Number(row.movementDebit) || 0,
  ex_movement_cr: Number(row.movementCredit) || 0,
  ex_closing_dr: Number(row.closingDebit) || 0,
  ex_closing_cr: Number(row.closingCredit) || 0,
});

/** The screen's heads (and, for the details report, their accounts) as paper rows. */
export const toExpenseReportDocumentData = (opts: {
  rows: Figures[];
  detailRows: (Figures & { coa3Id: number })[];
  showDetails: boolean;
  totals: Omit<Figures, 'key' | 'code' | 'name'>;
  period: string;
  branchName?: string;
}): DocumentData => {
  const products: Record<string, any>[] = [];
  (opts.rows ?? []).forEach((row, index) => {
    // Bold only where accounts follow it, as on the old sheet; a heads-only
    // list stays plain rows, so the designer may still group it.
    products.push({ ex_sl: index + 1, ex_description: row.name, ex_head: row.name, ex_code: row.code, ...figuresOf(row), ...(opts.showDetails ? { __bold: true } : {}) });
    if (!opts.showDetails) return;
    const groupId = Number(row.key || row.code);
    (opts.detailRows ?? [])
      .filter((detail) => Number(detail.coa3Id) === groupId)
      .forEach((detail) =>
        products.push({
          ex_description: ` ${detail.name}`,
          ex_head: row.name,
          ex_code: detail.code,
          ...figuresOf(detail),
        }),
      );
  });
  return {
    basic: { report_period: opts.period, branch_name: opts.branchName ?? '', __foot: figuresOf(opts.totals) },
    products,
  };
};

export const EXPENSE_REPORT_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/01/2026 to 08/12/2026',
    __foot: { ex_opening_dr: 0, ex_opening_cr: 0, ex_movement_dr: 186500, ex_movement_cr: 2500, ex_closing_dr: 184000, ex_closing_cr: 0 },
  },
  products: [
    { ex_sl: 1, ex_description: 'Office Expenses', ex_head: 'Office Expenses', ex_opening_dr: 0, ex_opening_cr: 0, ex_movement_dr: 64500, ex_movement_cr: 2500, ex_closing_dr: 62000, ex_closing_cr: 0 },
    { ex_sl: 2, ex_description: 'Salary & Allowances', ex_head: 'Salary & Allowances', ex_opening_dr: 0, ex_opening_cr: 0, ex_movement_dr: 110000, ex_movement_cr: 0, ex_closing_dr: 110000, ex_closing_cr: 0 },
    { ex_sl: 3, ex_description: 'Transport', ex_head: 'Transport', ex_opening_dr: 0, ex_opening_cr: 0, ex_movement_dr: 12000, ex_movement_cr: 0, ex_closing_dr: 12000, ex_closing_cr: 0 },
  ],
};
