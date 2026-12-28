/**
 * The Order List as a designer paper (`order_list`): its two catalogues, its
 * default layout, the preview's sample and the adapter that turns the list's
 * rows into the paper's data.
 *
 * ⚠️ EVERY FACT IS ITS OWN FIELD, so any cell can hold any of them, in any
 * order, on as many lines as the tenant wants (owner, 2026-12-27). The default
 * layout puts them back together the way the screen has always shown them --
 * Order No. / Order Rate / Order Date in one cell -- through `own_format`
 * columns whose pattern breaks a line per fact. The Orders screen draws its
 * table from the same layout (orderListPaperColumns.tsx), so the paper and the
 * screen read alike.
 *
 * ⚠️ THE VALUES ARE READY STRINGS, a dash for nothing, exactly as the screen and
 * the old OrdersPrint wrote them. None is `numeric`, so DocumentPrint prints
 * each as it is, the screen does the same, and the two cannot drift apart.
 * The sums sit in the info fields below the table, where the old sheet had them.
 *
 * ⚠️ `ol_` ON EVERY KEY: isNumericLineField and the field names are looked up in
 * one table shared by every paper, so a bare `balance` here would collide.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a
 * cycle) -- see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';
import thousandSeparator from '../../utils-functions/thousandSeparator';
import { formatAppDate } from '../../utils-functions/appDate';

/**
 * The Orders screen's summary cards, in the screen's order. Each is an info
 * field, so a paper places, orders and renames them like any other; the screen
 * draws its cards from the info bands under the table (orderListPaperColumns).
 * `highlight` is the screen's amber card.
 */
export const ORDER_LIST_CARDS: { key: string; name: string; highlight?: boolean }[] = [
  { key: 'ol_total_trx_qty', name: 'Total Trx Qty' },
  { key: 'ol_po_trx_qty', name: 'PO Trx Qty' },
  { key: 'ol_do_trx_qty', name: 'DO Trx Qty' },
  { key: 'ol_po_trx_bal_qty', name: 'PO Trx. Bal. Qty', highlight: true },
  { key: 'ol_do_trx_bal_qty', name: 'DO Trx. Bal. Qty', highlight: true },
  { key: 'ol_trx_def_qty', name: 'Trx. Def. Qty', highlight: true },
  { key: 'ol_po_trx_bal_amt', name: 'PO Trx Bal Amt' },
  { key: 'ol_do_trx_bal_amt', name: 'DO Trx Bal Amt' },
  { key: 'ol_balance_amount_total', name: 'Balance Amount', highlight: true },
];

export const ORDER_LIST_INFO_FIELDS: FieldDef[] = [
  { key: 'list_filter', name: 'List Filter', group: 'voucher' },
  { key: 'ol_order_count', name: 'Number of Orders', group: 'total' },
  ...ORDER_LIST_CARDS.map((card) => ({ key: card.key, name: card.name, group: 'total' as const })),
  // The old built-in sheet's three: the orders' whole value per side, not what is still to move.
  { key: 'ol_po_amount', name: 'PO Amount', group: 'total' },
  { key: 'ol_do_amount', name: 'DO Amount', group: 'total' },
  { key: 'ol_amount_difference', name: 'Amount Difference', group: 'total' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one order. Each fact is a column of its own and a token for Own format. */
export const ORDER_LIST_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'ol_order_for', name: 'Order For', group: 'line' },
  { key: 'ol_transaction_account', name: 'Transaction Account', group: 'line' },
  { key: 'ol_delivery_location', name: 'Delivery Location', group: 'line' },
  { key: 'ol_notes', name: 'Notes', group: 'line' },
  { key: 'ol_order_type', name: 'Order Type', group: 'line' },
  { key: 'ol_products', name: 'Product (one per line)', group: 'line' },
  { key: 'ol_trx_qty', name: 'Trx. Qty', group: 'line' },
  { key: 'ol_order_number', name: 'Order No.', group: 'line' },
  { key: 'ol_order_rate', name: 'Order Rate', group: 'line' },
  { key: 'ol_order_date', name: 'Order Date', group: 'line' },
  { key: 'ol_contract_qty', name: 'Contract Qty', group: 'line' },
  { key: 'ol_order_qty', name: 'Order Qty (one per line)', group: 'line' },
  { key: 'ol_remaining_qty', name: 'Remaining Qty', group: 'line' },
  { key: 'ol_order_amount', name: 'Order Amount', group: 'line' },
  { key: 'ol_trx_amount', name: 'DO Trx Bal Amt', group: 'line' },
  { key: 'ol_balance_amount', name: 'Balance Amount', group: 'line' },
  { key: 'ol_linked_orders', name: 'Linked Orders', group: 'line' },
  { key: 'ol_linked_qty', name: 'Linked Qty', group: 'line' },
  { key: 'ol_linked_remaining', name: 'Linked Remaining Qty', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/**
 * The screen's seven columns, on paper. A heading's `|` breaks it into lines
 * (order_list only -- see DocumentPrint's headCell), so each heading names the
 * facts stacked beneath it.
 */
export const orderListPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'order_list',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 12,
  marginLeft: 16,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Order List', align: 'center', scale: 1.5, underline: false },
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
      items: [{ field: 'list_filter', label: 'Filter', hideIfEmpty: true }],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      columns: [
        { field: 'sl', label: '#', width: 4, align: 'center' },
        {
          field: 'own_format',
          label: 'Order for',
          width: 24,
          align: 'left',
          pattern: '{ol_order_for}\n{ol_transaction_account}\n{ol_delivery_location}\n{ol_notes}',
        },
        { field: 'own_format', label: 'Product|Trx. Qty', width: 15, align: 'left', pattern: '{ol_products}\n{ol_trx_qty}' },
        {
          field: 'own_format',
          label: 'Order No.|Order Rate|Order Date',
          width: 14,
          align: 'left',
          pattern: '{ol_order_number}\n{ol_order_rate}\n{ol_order_date}',
        },
        {
          field: 'own_format',
          label: 'Contract Qty|Order Qty|Remaining Qty',
          width: 14,
          align: 'right',
          pattern: '{ol_contract_qty}\n{ol_order_qty}\n{ol_remaining_qty}',
        },
        {
          field: 'own_format',
          label: 'Order Amount|DO Trx Bal Amt|Balance Amount',
          width: 15,
          align: 'right',
          pattern: '{ol_order_amount}\n{ol_trx_amount}\n{ol_balance_amount}',
        },
        {
          field: 'own_format',
          label: 'Linked Orders|Linked Qty|Remaining Qty',
          width: 14,
          align: 'right',
          pattern: '{ol_linked_orders}\n{ol_linked_qty}\n{ol_linked_remaining}',
        },
      ],
    },
    {
      id: 'summary',
      type: 'info',
      show: true,
      columns: 3,
      layout: 'inline',
      boxed: true,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      // The screen's nine cards, in its order. The screen draws its cards from here.
      items: ORDER_LIST_CARDS.map((card) => ({ field: card.key, label: card.name })),
    },
  ],
});

export const ORDER_LIST_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Order List',
    hint: 'The Orders screen: seven columns, each fact on its own line, and the PO / DO balances under the table.',
    build: orderListPaper,
  },
];

export const ORDER_LIST_SAMPLE: DocumentData = {
  basic: {
    list_filter: 'Order Type: Sales Order  |  01/12/2026 to 27/12/2026',
    ol_order_count: '2',
    ol_total_trx_qty: '350',
    ol_po_trx_qty: '-',
    ol_do_trx_qty: '350',
    ol_po_trx_bal_qty: '-',
    ol_do_trx_bal_qty: '1,150',
    ol_trx_def_qty: '-1,150',
    ol_po_trx_bal_amt: '-',
    ol_do_trx_bal_amt: '5,33,000',
    ol_balance_amount_total: '5,33,000',
    ol_po_amount: '0',
    ol_do_amount: '7,15,000',
    ol_amount_difference: '-7,15,000',
    branch_name: 'Head Office',
  },
  products: [
    {
      ol_order_for: 'Mojumder Agrotech (Jhinaidah)',
      ol_transaction_account: 'Cash',
      ol_delivery_location: 'Amboil, Chanka, Sherpur, Bogura',
      ol_notes: '',
      ol_order_type: 'Sales Order',
      ol_products: ['Cement 50kg Bag'],
      ol_trx_qty: '350',
      ol_order_number: 'SO-2612000014',
      ol_order_rate: '520',
      ol_order_date: '05/12/2026',
      ol_contract_qty: '-',
      ol_order_qty: ['1,000'],
      ol_remaining_qty: '650',
      ol_order_amount: '5,20,000',
      ol_trx_amount: '1,82,000',
      ol_balance_amount: '3,38,000',
      ol_linked_orders: '-',
      ol_linked_qty: '-',
      ol_linked_remaining: '1,000',
    },
    {
      ol_order_for: 'Rahim Building Supplies',
      ol_transaction_account: '',
      ol_delivery_location: 'Main Road, Sherpur',
      ol_notes: 'Deliver before Friday',
      ol_order_type: 'Sales Order',
      ol_products: ['Rod 10mm', 'Rod 12mm'],
      ol_trx_qty: '-',
      ol_order_number: 'SO-2612000019',
      ol_order_rate: '2 products',
      ol_order_date: '12/12/2026',
      ol_contract_qty: '',
      ol_order_qty: ['300', '200'],
      ol_remaining_qty: '500',
      ol_order_amount: '1,95,000',
      ol_trx_amount: '-',
      ol_balance_amount: '1,95,000',
      ol_linked_orders: '-',
      ol_linked_qty: '-',
      ol_linked_remaining: '500',
    },
  ],
};

/** A heading's lines: `|` breaks it, blank pieces dropped -- the paper and the screen both read it so. */
export const headingLines = (label: string): string[] => {
  const lines = String(label ?? '')
    .split('|')
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length ? lines : [''];
};

/* ------------------------------------------------------------------ */
/* The adapter                                                         */
/* ------------------------------------------------------------------ */

const num = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** The screen's rule: nothing reads as a dash, everything else thousands-separated. */
const dash = (value: any) => (num(value) === 0 ? '-' : thousandSeparator(num(value)));

/** The order's value: its own total, else its lines, else rate × quantity (as OrdersPrint). */
export const orderAmountOf = (row: any) => {
  if (row?.total_amount !== undefined && row?.total_amount !== null && row?.total_amount !== '') {
    return num(row.total_amount);
  }
  const items = Array.isArray(row?.items) ? row.items : [];
  if (items.length) {
    return items.reduce((sum: number, item: any) => {
      const line = num(item?.line_amount);
      return sum + (line !== 0 ? line : num(item?.order_rate) * num(item?.total_order));
    }, 0);
  }
  return num(row?.order_rate) * num(row?.total_order);
};

/** One order as the paper's row: every fact a ready string, as the screen writes it. */
export const toOrderListRow = (row: any) => {
  const items: any[] = Array.isArray(row?.items) ? row.items : [];
  const many = items.length > 1;
  const linkedCount = row?.linked_order_count ?? row?.linked_orders_count;
  // The screen's Balance: what is still owed on this order, one side only.
  const outstanding = num(row?.balance_amount);
  const amount = Math.abs(orderAmountOf(row));

  return {
    id: row?.id,
    // Kept raw for the screen's link to the order's Delivery History.
    order_id: row?.id,
    ol_order_for: String(row?.order_for ?? ''),
    ol_transaction_account: String(row?.transaction_account ?? ''),
    ol_delivery_location: String(row?.delivery_location ?? ''),
    ol_notes: String(row?.notes ?? ''),
    ol_order_type: num(row?.order_type) === 1 ? 'Purchase Order' : num(row?.order_type) === 2 ? 'Sales Order' : '',
    ol_products: many ? items.map((item) => String(item?.product_name || '-')) : [String(row?.product_name || '-')],
    ol_trx_qty: dash(row?.trx_quantity),
    ol_order_number: String(row?.order_number ?? ''),
    // One rate across different products would be meaningless.
    ol_order_rate: num(row?.product_count ?? 1) > 1 ? `${num(row.product_count)} products` : dash(row?.order_rate),
    ol_order_date: String(formatAppDate(row?.order_date) || row?.order_date || ''),
    ol_contract_qty: many
      ? ''
      : row?.contract_order_qty != null && row?.contract_order_qty !== ''
        ? dash(row.contract_order_qty)
        : '-',
    ol_order_qty: many ? items.map((item) => dash(item?.total_order)) : [dash(row?.total_order)],
    ol_remaining_qty: dash(num(row?.total_order) - num(row?.trx_quantity)),
    ol_order_amount: dash(amount),
    ol_trx_amount: dash(amount - Math.abs(outstanding)),
    ol_balance_amount: dash(Math.abs(outstanding)),
    ol_linked_orders: linkedCount != null ? dash(linkedCount) : '-',
    ol_linked_qty: row?.linked_quantity != null ? dash(row.linked_quantity) : '-',
    ol_linked_remaining: dash(num(row?.total_order) - num(row?.linked_quantity)),
  };
};

/**
 * The figures the screen's summary cards are written from -- the Orders
 * screen's `summary` (the server's totals over the whole filtered list).
 */
export type OrderListSummary = {
  totalTrxQuantity?: number;
  purchaseQuantity?: number;
  salesQuantity?: number;
  purchaseTrxQuantity?: number;
  salesTrxQuantity?: number;
  purchaseAmount?: number;
  salesAmount?: number;
  purchaseTrxAmount?: number;
  salesTrxAmount?: number;
};

/** The same summary worked out from the rows, where the screen's is not to hand. */
export const orderListSummaryOf = (rows: any[]): OrderListSummary => {
  const list = Array.isArray(rows) ? rows : [];
  const sum = (type: number, pick: (row: any) => number) =>
    list.filter((row) => num(row?.order_type) === type).reduce((total, row) => total + pick(row), 0);
  const poAmount = sum(1, orderAmountOf);
  const doAmount = sum(2, orderAmountOf);
  return {
    totalTrxQuantity: list.reduce((total, row) => total + num(row?.trx_quantity), 0),
    purchaseQuantity: sum(1, (row) => num(row?.total_order)),
    salesQuantity: sum(2, (row) => num(row?.total_order)),
    purchaseTrxQuantity: sum(1, (row) => num(row?.trx_quantity)),
    salesTrxQuantity: sum(2, (row) => num(row?.trx_quantity)),
    purchaseAmount: poAmount,
    salesAmount: doAmount,
    // A row's balance is what is still to move on it, so ordered less moved is their sum.
    purchaseTrxAmount: poAmount - sum(1, (row) => num(row?.balance_amount)),
    salesTrxAmount: doAmount - sum(2, (row) => num(row?.balance_amount)),
  };
};

/** The nine cards' values, written exactly as the screen's cards write them. */
export const orderListCardValues = (summary: OrderListSummary): Record<string, string> => {
  const poBalanceQty = num(summary.purchaseQuantity) - num(summary.purchaseTrxQuantity);
  const doBalanceQty = num(summary.salesQuantity) - num(summary.salesTrxQuantity);
  const poBalanceAmt = num(summary.purchaseAmount) - num(summary.purchaseTrxAmount);
  const doBalanceAmt = num(summary.salesAmount) - num(summary.salesTrxAmount);
  return {
    ol_total_trx_qty: dash(summary.totalTrxQuantity),
    ol_po_trx_qty: dash(summary.purchaseTrxQuantity),
    ol_do_trx_qty: dash(summary.salesTrxQuantity),
    ol_po_trx_bal_qty: dash(poBalanceQty),
    ol_do_trx_bal_qty: dash(doBalanceQty),
    ol_trx_def_qty: dash(poBalanceQty - doBalanceQty),
    ol_po_trx_bal_amt: dash(poBalanceAmt),
    ol_do_trx_bal_amt: dash(doBalanceAmt),
    ol_balance_amount_total: dash(doBalanceAmt - poBalanceAmt),
  };
};

/**
 * The list's printed rows as an `order_list` paper's data. The rows are the ones
 * the print fetched (every order under the filters, not the screen's page); the
 * PO / DO balances are the old sheet's, worked out the same way.
 */
export const toOrderListDocumentData = (
  rows: any[],
  filterLine: string,
  // The screen's own summary, so the paper's cards read what the screen's do.
  summary?: OrderListSummary,
): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  const sum = (type: number, pick: (row: any) => number) =>
    list.filter((row) => num(row?.order_type) === type).reduce((total, row) => total + pick(row), 0);

  const poAmount = sum(1, orderAmountOf);
  const doAmount = sum(2, orderAmountOf);

  return {
    basic: {
      list_filter: filterLine,
      ol_order_count: String(list.length),
      ...orderListCardValues(summary ?? orderListSummaryOf(list)),
      ol_po_amount: thousandSeparator(poAmount),
      ol_do_amount: thousandSeparator(doAmount),
      ol_amount_difference: thousandSeparator(poAmount - doAmount),
    },
    products: list.map(toOrderListRow),
  };
};
