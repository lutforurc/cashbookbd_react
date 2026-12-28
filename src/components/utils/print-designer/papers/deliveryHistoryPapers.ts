/**
 * Orders -> Delivery History as a designer paper (`delivery_history`): its two
 * catalogues, its default layout and the preview's sample. The screen's data
 * becomes this paper's in modules/orders/deliveryHistoryDocumentData.ts.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts, for the reason given at the top
 * of deliveryReportPapers.ts (a runtime import back would be a cycle).
 *
 * The quantity facts of the order (Order Qty, Delivered, ...) are sent as ready
 * text with the unit -- "1,000 Bag" -- under keys of this paper's own, so the
 * shared numeric keys of the order sheet (total_order, trx_quantity) keep
 * printing exactly as they did there.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const DELIVERY_HISTORY_INFO_FIELDS: FieldDef[] = [
  { key: 'order_number', name: 'Order No', group: 'voucher' },
  { key: 'order_date', name: 'Order Date', group: 'voucher' },
  { key: 'order_for', name: 'Order For', group: 'party' },
  { key: 'order_type_label', name: 'Type (Purchase / Sales)', group: 'party' },
  { key: 'product_name', name: 'Product', group: 'order' },
  { key: 'history_order_qty', name: 'Order Qty', group: 'order' },
  { key: 'history_contract_qty', name: 'Contract Qty', group: 'order' },
  { key: 'history_delivered_qty', name: 'Delivered', group: 'order' },
  { key: 'history_remaining_qty', name: 'Remaining', group: 'order' },
  { key: 'history_deliveries', name: 'Deliveries (count)', group: 'order' },
  { key: 'history_deliveries_text', name: 'Deliveries (e.g. 3 deliveries)', group: 'order' },
  { key: 'unit', name: 'Unit', group: 'order' },
  { key: 'total_qty', name: 'Total Delivery Qty', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'total_freight', name: 'Total Freight', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * A row is one delivery against the order. `qty`, `price` and `amount` are the
 * keys the renderer already separates and foots; `freight` is footed too.
 * `delivery_due` is a RUNNING balance (the server carries it down), so it is
 * never footed -- adding it up would count every earlier delivery again.
 */
export const DELIVERY_HISTORY_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'challan_no', name: 'Challan No.', group: 'line' },
  { key: 'challan_date', name: 'Challan Date', group: 'line' },
  { key: 'vehicle_no', name: 'Vehicle No.', group: 'line' },
  { key: 'remarks', name: 'Remarks', group: 'line' },
  { key: 'qty', name: 'Delivery Qty', group: 'line', numeric: true },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'price', name: 'Rate', group: 'line', numeric: true },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'freight', name: 'Freight', group: 'line', numeric: true },
  { key: 'delivery_due', name: 'Due Amount (running)', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's OrdersDeliveryHistoryPrint: pad, title, two info lines, eight ruled columns, total. */
export const deliveryHistoryPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'delivery_history',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    {
      id: 'title',
      type: 'title',
      show: true,
      text: 'Delivery History',
      align: 'center',
      scale: 1.5,
      underline: false,
    },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 5,
      layout: 'rows',
      boxed: false,
      labelWidth: 7,
      rowPadding: 1,
      rowGap: 0,
      items: [
        { field: 'order_number', label: 'Order No' },
        { field: 'order_date', label: 'Order Date' },
        { field: 'order_for', label: 'Order For' },
        { field: 'order_type_label', label: 'Type' },
        { field: 'product_name', label: 'Product' },
        { field: 'history_order_qty', label: 'Order Qty' },
        { field: 'history_contract_qty', label: 'Contract Qty' },
        { field: 'history_delivered_qty', label: 'Delivered' },
        { field: 'history_remaining_qty', label: 'Remaining' },
        { field: 'history_deliveries', label: 'Deliveries' },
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
      totalRowLabel: 'Total ({history_deliveries_text})',
      columns: [
        { field: 'sl', label: 'SL. NO.', width: 5, align: 'center' },
        { field: 'challan_no', label: 'CHALLAN NO. & DATE', width: 19, align: 'left', subField: 'challan_date' },
        { field: 'vehicle_no', label: 'VEHICLE / REMARKS', width: 22, align: 'left', subField: 'remarks' },
        { field: 'qty', label: 'DELIVERY QTY', width: 12, align: 'right' },
        { field: 'price', label: 'RATE', width: 9, align: 'right' },
        { field: 'amount', label: 'AMOUNT', width: 12, align: 'right' },
        { field: 'freight', label: 'FREIGHT', width: 9, align: 'right' },
        { field: 'delivery_due', label: 'DUE AMOUNT', width: 12, align: 'right' },
      ],
    },
  ],
});

export const DELIVERY_HISTORY_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Delivery History',
    hint: "One order's facts, then one row per delivery: challan, vehicle, quantity, rate, amount, freight and due.",
    build: deliveryHistoryPaper,
  },
];

export const DELIVERY_HISTORY_SAMPLE: DocumentData = {
  basic: {
    order_number: 'ORD-0012',
    order_date: '01/12/2026',
    order_for: 'Sample Traders Ltd.',
    order_type_label: 'Sales',
    product_name: 'Cement (50 Kg)',
    unit: 'Bag',
    history_order_qty: '1,000 Bag',
    history_contract_qty: '1,200',
    history_delivered_qty: '650 Bag',
    history_remaining_qty: '350 Bag',
    history_deliveries: '3',
    history_deliveries_text: '3 deliveries',
    branch_name: 'Head Office',
  },
  products: [
    { challan_no: '10-261200001', challan_date: '02/12/2026', vehicle_no: 'DHAKA METRO-TA-11-2233', remarks: '', qty: 250, unit: 'Bag', price: 520, amount: 130000, freight: 2500, delivery_due: 127500 },
    { challan_no: '10-261200004', challan_date: '04/12/2026', vehicle_no: 'BOGURA-DA-12-0045', remarks: 'Night delivery', qty: 200, unit: 'Bag', price: 520, amount: 104000, freight: 2000, delivery_due: 229500 },
    { challan_no: '10-261200009', challan_date: '06/12/2026', vehicle_no: '', remarks: 'Picked up by customer', qty: 200, unit: 'Bag', price: 520, amount: 104000, freight: 0, delivery_due: 333500 },
  ],
};
