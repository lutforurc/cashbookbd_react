/**
 * The Production Register as a designer paper (`production_register`): its two
 * catalogues, its default layout, the preview's sample and the adapter.
 *
 * One row is one production batch: what it made, what it cost, and how it stood
 * against its recipe. A batch that makes several products prints an output each,
 * which is why the Output, Quantity and Unit Cost columns each have a
 * `*_lines` twin handing the list over one entry per line.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- a runtime import back would be a
 * cycle; see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const PRODUCTION_REGISTER_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'pr_batch_count', name: 'Number of Batches', group: 'total', numeric: true },
  // The server's own figures for the whole period, not sums of the rows below.
  // Named without a `total_` prefix on purpose: `total_pr_net_sales` would be
  // read by DocumentPrint as a sum of a column called `pr_net_sales`, which is
  // not how the register works the figure out.
  { key: 'pr_net_sales', name: 'Net Sales', group: 'total', numeric: true, format: 'money' },
  { key: 'pr_cost_of_goods', name: 'Cost of Goods (with allocated)', group: 'total', numeric: true, format: 'money' },
  { key: 'pr_true_gross_profit', name: 'True Gross Profit', group: 'total', numeric: true, format: 'money' },
  { key: 'pr_abnormal_loss', name: 'Abnormal Loss', group: 'total', numeric: true, format: 'money' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const PRODUCTION_REGISTER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'pr_batch_ref', name: 'Batch', group: 'line' },
  { key: 'pr_vr_no', name: 'Voucher No', group: 'line' },
  { key: 'pr_date', name: 'Date', group: 'line' },
  // The product(s) the batch made. The plain key joins several products onto
  // one line; the `_lines` one prints each on its own row, which is what a
  // several-product batch reads as.
  { key: 'pr_output', name: 'Output', group: 'line' },
  { key: 'pr_output_lines', name: 'Output (multi line)', group: 'line' },
  { key: 'pr_qty', name: 'Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_qty_lines', name: 'Quantity (multi line)', group: 'line' },
  { key: 'pr_expiry', name: 'Expiry', group: 'line' },
  { key: 'pr_expiry_lines', name: 'Expiry (multi line)', group: 'line' },
  { key: 'pr_material_cost', name: 'Material Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_allocated_cost', name: 'Allocated Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_true_cost', name: 'True Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_unit_cost', name: 'Unit Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_unit_cost_lines', name: 'Unit Cost (multi line)', group: 'line' },
  { key: 'pr_loss', name: 'Loss', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_loss_abnormal', name: 'Abnormal Loss', group: 'line', numeric: true, format: 'money' },
  { key: 'pr_recipe', name: 'Recipe', group: 'line' },
  { key: 'pr_variance', name: 'Variance', group: 'line' },
  { key: 'pr_status', name: 'Status', group: 'line' },
  { key: 'pr_flag', name: 'Source Changed', group: 'line' },
];

/** Today's Production Register sheet: pad, title, period, summary, ruled table. */
export const productionRegisterPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'production_register',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Production Register', align: 'center', scale: 1.6, underline: false },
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
      id: 'summary',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: 10,
      rowPadding: 0.5,
      rowGap: 1,
      items: [
        { field: 'pr_net_sales', label: 'Net Sales' },
        { field: 'pr_cost_of_goods', label: 'Cost of Goods (with allocated)' },
        { field: 'pr_true_gross_profit', label: 'True Gross Profit' },
        { field: 'pr_abnormal_loss', label: 'Abnormal Loss' },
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
        { field: 'sl', label: 'Sl', width: 4, align: 'center' },
        { field: 'pr_batch_ref', label: 'Batch', width: 12, align: 'left' },
        { field: 'pr_date', label: 'Date', width: 8, align: 'left' },
        { field: 'pr_output_lines', label: 'Output', width: 15, align: 'left' },
        { field: 'pr_qty_lines', label: 'Qty', width: 7, align: 'right' },
        { field: 'pr_expiry', label: 'Expiry', width: 8, align: 'left' },
        { field: 'pr_material_cost', label: 'Material', width: 8, align: 'right', valign: 'middle' },
        { field: 'pr_allocated_cost', label: 'Allocated', width: 8, align: 'right', valign: 'middle' },
        { field: 'pr_true_cost', label: 'True Cost', width: 8, align: 'right', valign: 'middle' },
        { field: 'pr_unit_cost_lines', label: 'Unit Cost', width: 8, align: 'right' },
        { field: 'pr_recipe', label: 'Recipe', width: 8, align: 'left' },
        { field: 'pr_variance', label: 'Variance', width: 10, align: 'left' },
        { field: 'pr_status', label: 'Status', width: 6, align: 'left' },
      ],
    },
  ],
});

export const PRODUCTION_REGISTER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Production Register',
    hint: 'One row per batch: output, quantity, expiry, material, allocated and true cost, unit cost, recipe, variance and status.',
    build: productionRegisterPaper,
  },
];

export const PRODUCTION_REGISTER_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/12/2026 to 11/12/2026',
    pr_batch_count: 2,
    pr_net_sales: 262000,
    pr_cost_of_goods: 214400,
    pr_true_gross_profit: 47600,
    pr_abnormal_loss: 1800,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      pr_batch_ref: 'BATCH-2612-001',
      pr_vr_no: '7-261200004',
      pr_date: '03/12/2026',
      pr_output_lines: ['Deshi Atta 50 Kg', 'Bran 40 Kg'],
      pr_output: 'Deshi Atta 50 Kg, Bran 40 Kg',
      pr_qty: 210,
      pr_qty_lines: ['200', '10'],
      pr_expiry: '30/05/2027, 30/01/2027',
      pr_expiry_lines: ['30/05/2027', '30/01/2027'],
      pr_material_cost: 78000,
      pr_allocated_cost: 24500,
      pr_true_cost: 102500,
      pr_unit_cost: 0,
      pr_unit_cost_lines: ['488', '500'],
      pr_loss: 12,
      pr_loss_abnormal: 0,
      pr_recipe: 'Atta Blend v2',
      pr_variance: 'On recipe',
      pr_status: 'Posted',
      pr_flag: '',
    },
    {
      sl: 2,
      pr_batch_ref: 'BATCH-2612-002',
      pr_vr_no: '',
      pr_date: '07/12/2026',
      pr_output_lines: ['Maida 50 Kg'],
      pr_output: 'Maida 50 Kg',
      pr_qty: 150,
      pr_qty_lines: ['150'],
      pr_expiry: '30/04/2027',
      pr_expiry_lines: ['30/04/2027'],
      pr_material_cost: 84000,
      pr_allocated_cost: 28000,
      pr_true_cost: 112000,
      pr_unit_cost: 746,
      pr_unit_cost_lines: ['746'],
      pr_loss: 168,
      pr_loss_abnormal: 48,
      pr_recipe: 'Maida Standard v1',
      pr_variance: '1 material over, abnormal loss over',
      pr_status: 'source changed',
      pr_flag: 'Material issue voucher was edited after posting',
    },
  ],
};

type RegisterOptions = {
  report: any;
  /** "01/12/2026 to 11/12/2026", already worded for the paper. */
  period: string;
  branchName?: string;
  /** How the screen words a batch's variance. */
  varianceText?: (row: any) => string;
  /** How the screen words a row's status -- flagged batches included. */
  statusText?: (row: any) => string;
};

/**
 * The register's batches as a `production_register` paper's data.
 *
 * A batch that made several products hands over one line per product to the
 * `*_lines` cells, and the same facts closed onto one line to the plain ones, so
 * a layout picks whichever arrangement it has room for.
 */
export const toProductionRegisterDocumentData = (opts: RegisterOptions): DocumentData => {
  const registry = opts.report ?? {};
  const rows: any[] = Array.isArray(registry.rows) ? registry.rows : [];
  const summary = registry.summary ?? {};

  return {
    basic: {
      report_period: opts.period,
      pr_batch_count: rows.length,
      pr_net_sales: Number(summary.net_sales) || 0,
      pr_cost_of_goods: Number(summary.cost_of_goods) || 0,
      pr_true_gross_profit: Number(summary.true_gross_profit) || 0,
      pr_abnormal_loss: Number(summary.abnormal_loss_total) || 0,
      branch_name: opts.branchName || '',
    },
    products: rows.map((row, index) => {
      const outputs: any[] = Array.isArray(row?.outputs) ? row.outputs : [];
      const many = outputs.length > 1;

      const names = outputs.length
        ? outputs.map((one) => one?.product_name || '')
        : [row?.output_product || ''];
      const qtys = outputs.length
        ? outputs.map((one) => Number(one?.qty) || 0)
        : [Number(row?.output_qty) || 0];
      const unitCosts = outputs.length
        ? outputs.map((one) => Number(one?.unit_cost) || 0)
        : [Number(row?.unit_cost) || 0];
      const expiries = outputs.length
        ? outputs.map((one) => one?.expiry_date || '')
        : [row?.outputs?.[0]?.expiry_date || ''];

      const filled = (list: string[]) => list.filter(Boolean);

      return {
        sl: index + 1,
        pr_batch_ref: row?.batch_ref || (row?.id ? `#${row.id}` : ''),
        // The voucher only where the batch reference says something else; a
        // blank ref is saved as the voucher number, which would read twice.
        pr_vr_no: row?.vr_no && row?.vr_no !== row?.batch_ref ? row.vr_no : '',
        pr_date: row?.date || '',
        pr_output: filled(names).join(', '),
        pr_output_lines: filled(names),
        pr_qty: qtys.reduce((sum, qty) => sum + qty, 0),
        pr_qty_lines: qtys.map((qty) => String(qty)),
        pr_expiry: filled(expiries).join(', '),
        pr_expiry_lines: filled(expiries),
        pr_material_cost: Number(row?.material_cost) || 0,
        pr_allocated_cost: Number(row?.allocated_cost) || 0,
        pr_true_cost: Number(row?.true_cost) || 0,
        pr_unit_cost: many ? '' : unitCosts[0] ?? '',
        pr_unit_cost_lines: unitCosts.map((cost) => String(cost)),
        pr_loss: Number(row?.loss_actual) || 0,
        pr_loss_abnormal: Number(row?.loss_abnormal) || 0,
        pr_recipe: row?.recipe
          ? `${row.recipe.name}${row.recipe.version ? ` v${row.recipe.version}` : ''}`
          : '',
        pr_variance: opts.varianceText ? opts.varianceText(row) : '',
        pr_status: opts.statusText ? opts.statusText(row) : (row?.flag ? 'source changed' : row?.status || ''),
        pr_flag: row?.flag ? row?.flag?.message || 'source changed' : '',
      };
    }),
  };
};
