/**
 * Batch Costing as a designer paper (`production_costing`): one batch traced to
 * its sources, as a single flowing sheet.
 *
 * ⚠️ THE SCREEN HAS FIVE TABLES AND THE PAPER HAS ONE, on purpose. A recipe's
 * lines, the inputs taken, the layers consumed, the expenses allocated and the
 * output layers do not share column headings -- but they are one page, read top
 * to bottom, and five separate table bands would each need their own band in
 * the designer and their own column list. Instead every line becomes a row with
 * a section heading above it (`__heading`, the same mechanism Product Stock
 * groups by brand with), so the tenant may lay out every column the sheet can
 * print once and leave blank the cells a row does not carry.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- a runtime import back would be a
 * cycle; see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const BATCH_COSTING_INFO_FIELDS: FieldDef[] = [
  { key: 'pc_batch_ref', name: 'Batch', group: 'voucher' },
  { key: 'pc_date', name: 'Date', group: 'voucher' },
  // The two above run onto one line, the way the desk says it: "BATCH-2612-002,
  // 07/12/2026". Offered beside the separate fields, never in place of them.
  { key: 'pc_batch_date', name: 'Batch & Date', group: 'voucher' },
  { key: 'pc_status', name: 'Status', group: 'voucher' },
  { key: 'pc_output_qty', name: 'Output Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_material_cost', name: 'Material Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_allocated_cost', name: 'Allocated Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_true_cost', name: 'True Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_unit_cost', name: 'Unit Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_loss_normal', name: 'Normal Loss', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_loss_abnormal', name: 'Abnormal Loss', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_abnormal_loss_cost', name: 'Abnormal Loss Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_total_cost', name: 'Total Cost', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_recipe', name: 'Recipe', group: 'voucher' },
  { key: 'pc_target_qty', name: 'Recipe Target Quantity', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_output_actual', name: 'Actually Produced', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_loss_allowed', name: 'Loss Allowed by Recipe', group: 'total', numeric: true, format: 'money' },
  { key: 'pc_variance_note', name: 'Variance', group: 'voucher' },
  { key: 'pc_source_changed', name: 'Source Changed', group: 'voucher' },
  { key: 'pc_reversed', name: 'Reversed', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const BATCH_COSTING_LINE_FIELDS: FieldDef[] = [
  { key: 'pc_section', name: 'Section', group: 'line' },
  { key: 'pc_item', name: 'Product / Head', group: 'line' },
  { key: 'pc_detail', name: 'Detail', group: 'line' },
  { key: 'pc_voucher', name: 'Voucher', group: 'line' },
  { key: 'pc_date', name: 'Date', group: 'line' },
  { key: 'pc_expected_qty', name: 'Recipe Says', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_actual_qty', name: 'Actually Used', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_difference', name: 'Difference', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_unit', name: 'Unit', group: 'line' },
  { key: 'pc_over', name: 'Over Recipe', group: 'line' },
  { key: 'pc_base_qty', name: 'Base Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_fifo_cost', name: 'FIFO Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_qty', name: 'Quantity', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_rate', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_share_pct', name: 'Cost Share %', group: 'line', numeric: true },
  { key: 'pc_cost', name: 'Unit Cost', group: 'line', numeric: true, format: 'money' },
  { key: 'pc_batch_no', name: 'Output Batch', group: 'line' },
  { key: 'pc_expiry', name: 'Expiry', group: 'line' },
  { key: 'pc_residual', name: 'Rounding Row', group: 'line' },
];

/** The batch's own facts over one flowing table, split by section headings. */
export const batchCostingPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'production_costing',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Batch Costing', align: 'center', scale: 1.6, underline: false },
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
        { field: 'pc_batch_date', label: 'Batch & Date' },
        { field: 'pc_status', label: 'Status' },
        { field: 'pc_material_cost', label: 'Material Cost' },
        { field: 'pc_allocated_cost', label: 'Allocated Cost' },
        { field: 'pc_true_cost', label: 'True Cost' },
        { field: 'pc_total_cost', label: 'Total Cost' },
        { field: 'pc_unit_cost', label: 'Unit Cost' },
        { field: 'pc_loss_normal', label: 'Normal Loss' },
        { field: 'pc_loss_abnormal', label: 'Abnormal Loss' },
        { field: 'pc_abnormal_loss_cost', label: 'Abnormal Loss Cost' },
        { field: 'pc_output_qty', label: 'Output Quantity' },
        { field: 'pc_recipe', label: 'Recipe' },
        { field: 'pc_loss_allowed', label: 'Loss Allowed by Recipe' },
        { field: 'pc_variance_note', label: 'Variance' },
        { field: 'pc_source_changed', label: 'Source Changed' },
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
        { field: 'pc_item', label: 'Product / Head', width: 19, align: 'left' },
        { field: 'pc_voucher', label: 'Voucher', width: 10, align: 'left' },
        { field: 'pc_date', label: 'Date', width: 8, align: 'left' },
        { field: 'pc_expected_qty', label: 'Recipe Says', width: 8, align: 'right', valign: 'middle' },
        { field: 'pc_actual_qty', label: 'Actually Used', width: 8, align: 'right', valign: 'middle' },
        { field: 'pc_difference', label: 'Difference', width: 8, align: 'right', valign: 'middle' },
        { field: 'pc_qty', label: 'Quantity', width: 7, align: 'right', valign: 'middle' },
        { field: 'pc_rate', label: 'Rate', width: 8, align: 'right', valign: 'middle' },
        { field: 'pc_amount', label: 'Amount', width: 9, align: 'right', valign: 'middle' },
        { field: 'pc_share_pct', label: 'Share %', width: 6, align: 'right', valign: 'middle' },
        { field: 'pc_batch_no', label: 'Output Batch', width: 8, align: 'left' },
        { field: 'pc_expiry', label: 'Expiry', width: 8, align: 'left' },
      ],
    },
  ],
});

export const BATCH_COSTING_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Batch Costing',
    hint: 'The batch facts, then recipe, inputs, consumed layers, allocated lines and output layers as one sheet split by section headings.',
    build: batchCostingPaper,
  },
];

export const BATCH_COSTING_SAMPLE: DocumentData = {
  basic: {
    pc_batch_ref: 'BATCH-2612-002',
    pc_date: '07/12/2026',
    pc_batch_date: 'BATCH-2612-002, 07/12/2026',
    pc_status: 'Posted',
    pc_output_qty: 150,
    pc_material_cost: 84000,
    pc_allocated_cost: 28000,
    pc_true_cost: 112000,
    pc_unit_cost: 746,
    pc_loss_normal: 168,
    pc_loss_abnormal: 48,
    pc_abnormal_loss_cost: 12600,
    pc_total_cost: 124600,
    pc_recipe: 'Maida Standard v1',
    pc_target_qty: 155,
    pc_output_actual: 150,
    pc_loss_allowed: 150,
    pc_variance_note: '1 material above; output short; loss over',
    pc_source_changed: '',
    branch_name: 'Head Office',
  },
  products: [
    { __heading: 'Recipe — Maida Standard v1' },
    { pc_section: 'Recipe', pc_item: 'Wheat', pc_expected_qty: 300, pc_actual_qty: 310, pc_difference: 10, pc_unit: 'Kg' },
    { pc_section: 'Recipe', pc_item: 'Packaging', pc_detail: '(packaging)', pc_expected_qty: 150, pc_actual_qty: 150, pc_difference: 0, pc_unit: 'Pcs' },
    { __heading: 'Inputs' },
    { pc_section: 'Inputs', pc_item: 'Wheat', pc_base_qty: 310, pc_fifo_cost: 210 },
    { __heading: 'Consumed Layers' },
    { pc_section: 'Layers', pc_item: 'Wheat', pc_voucher: '4-261200011', pc_date: '02/12/2026', pc_qty: 200, pc_rate: 208 },
    { pc_section: 'Layers', pc_item: 'Wheat', pc_voucher: '4-261200018', pc_date: '05/12/2026', pc_qty: 110, pc_rate: 213 },
    { __heading: 'Allocated Lines' },
    { pc_section: 'Allocated', pc_item: 'Factory Labour', pc_voucher: '2-261200007', pc_date: '06/12/2026', pc_amount: 18000 },
    { pc_section: 'Allocated', pc_item: 'Factory Electricity', pc_voucher: '2-261200009', pc_date: '06/12/2026', pc_amount: 10000 },
    { __heading: 'Output Layers' },
    { pc_section: 'Output', pc_item: 'Maida 50 Kg', pc_qty: 150, pc_cost: 746, pc_share_pct: 100, pc_batch_no: 'BATCH-2612-002', pc_expiry: '30/04/2027', pc_residual: '' },
  ],
};

type CostingOptions = {
  detail: any;
  /** The five section headings, already worded for the paper. */
  headings?: { recipe?: string; inputs?: string; layers?: string; allocations?: string; outputs?: string };
  /** The screen's variance notes, joined here onto one line. */
  varianceNotes?: string[];
  /** How the screen words the rounding row's "yes". */
  residualLabel?: string;
  /** How the screen words "source changed" and "reversed". */
  sourceChangedLabel?: string;
  reversedLabel?: string;
  branchName?: string;
};

const HEADINGS = {
  recipe: 'Recipe',
  inputs: 'Inputs',
  layers: 'Consumed Layers',
  allocations: 'Allocated Lines',
  outputs: 'Output Layers',
};

/**
 * One batch's costing sheet as a `production_costing` paper's data.
 *
 * Every source becomes rows in one list, each run under its section heading.
 * A fact only some sections carry (expected quantity, rate, cost share) is laid
 * on the rows that have it and left blank elsewhere, which is what lets one
 * column list serve all five tables.
 */
export const toBatchCostingDocumentData = (opts: CostingOptions): DocumentData => {
  const detail = opts.detail ?? {};
  const master = detail.master ?? {};
  const recipe = detail.recipe ?? null;
  const variance = detail.variance ?? null;
  const outputs: any[] = Array.isArray(detail.outputs) ? detail.outputs : [];
  const several = new Set(outputs.map((row) => row?.product_name)).size > 1;
  const headings = { ...HEADINGS, ...(opts.headings ?? {}) };

  const products: Record<string, any>[] = [];

  if (recipe) {
    products.push({ __heading: `${headings.recipe} — ${recipe.name}${recipe.version ? ` v${recipe.version}` : ''}` });
    (detail.recipe_lines ?? []).forEach((row: any) => {
      const notes = [
        row?.line_type === 'packaging' ? '(packaging)' : '',
        row?.not_in_recipe ? '(not in recipe)' : '',
      ].filter(Boolean);
      products.push({
        pc_section: headings.recipe,
        pc_item: row?.product_name || '-',
        pc_detail: notes.join(' '),
        pc_expected_qty: Number(row?.expected_qty) || 0,
        pc_actual_qty: Number(row?.actual_qty) || 0,
        pc_difference: Number(row?.difference) || 0,
        pc_unit: row?.unit || '',
        pc_over: row?.over ? 'over' : '',
      });
    });
  }

  products.push({ __heading: headings.inputs });
  (detail.inputs ?? []).forEach((row: any) => {
    products.push({
      pc_section: headings.inputs,
      pc_item: row?.product_name || '-',
      pc_base_qty: Number(row?.base_qty) || 0,
      pc_fifo_cost: Number(row?.fifo_cost) || 0,
    });
  });

  products.push({ __heading: headings.layers });
  (detail.layers ?? []).forEach((row: any) => {
    products.push({
      pc_section: headings.layers,
      pc_item: row?.product_name || '-',
      pc_voucher: row?.source_voucher_no || '',
      pc_date: row?.layer_vr_date || '',
      pc_qty: Number(row?.layer_qty) || 0,
      pc_rate: Number(row?.layer_rate) || 0,
    });
  });

  products.push({ __heading: headings.allocations });
  (detail.allocations ?? []).forEach((row: any) => {
    products.push({
      pc_section: headings.allocations,
      pc_item: row?.head_name || '-',
      pc_voucher: row?.source_voucher_no || '',
      pc_date: row?.source_date || '',
      pc_amount: Number(row?.allocated_amount) || 0,
    });
  });

  products.push({ __heading: headings.outputs });
  outputs.forEach((row: any) => {
    products.push({
      pc_section: headings.outputs,
      pc_item: row?.product_name || '-',
      pc_qty: Number(row?.qty) || 0,
      pc_cost: Number(row?.unit_cost) || 0,
      pc_share_pct: row?.cost_share_pct != null ? Number(row.cost_share_pct) : '',
      pc_batch_no: row?.batch_no || '',
      pc_expiry: row?.expiry_date || '',
      pc_residual: Number(row?.is_residual) === 1 ? opts.residualLabel || 'yes' : '',
    });
  });

  return {
    basic: {
      pc_batch_ref: master.batch_ref || (master.id ? `#${master.id}` : ''),
      pc_date: master.date || '',
      pc_batch_date: [
        master.batch_ref || (master.id ? `#${master.id}` : ''),
        master.date || '',
      ].filter(Boolean).join(', '),
      pc_status: master.status || '',
      // Only meaningful on a single-output batch: on several, the master's qty
      // and unit cost belong to the first product and the output rows carry each.
      pc_output_qty: several ? '' : Number(master.output_qty) || 0,
      pc_unit_cost: several ? '' : Number(master.unit_cost) || 0,
      pc_material_cost: Number(master.material_cost) || 0,
      pc_allocated_cost: Number(master.allocated_cost) || 0,
      pc_true_cost: Number(master.true_cost) || 0,
      pc_total_cost: Number(master.total_cost) || 0,
      pc_loss_normal: Number(master.loss_normal) || 0,
      pc_loss_abnormal: Number(master.loss_abnormal) || 0,
      pc_abnormal_loss_cost: Number(master.abnormal_loss_cost) || 0,
      pc_recipe: recipe ? `${recipe.name}${recipe.version ? ` v${recipe.version}` : ''}` : '',
      pc_target_qty: recipe ? Number(recipe.target_qty) || 0 : '',
      pc_output_actual: variance ? Number(variance.output_actual) || 0 : '',
      pc_loss_allowed: variance ? Number(variance.loss_allowed) || 0 : '',
      pc_variance_note: (opts.varianceNotes ?? []).join('; '),
      pc_source_changed: master.flag ? master.flag.message || opts.sourceChangedLabel || 'source changed' : '',
      pc_reversed: master.status === 'reversed' ? opts.reversedLabel || 'reversed' : '',
      branch_name: opts.branchName || '',
    },
    products,
  };
};
