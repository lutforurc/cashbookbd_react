/**
 * The Customer Sales Report as a designer paper (`customer_sales`): its two
 * catalogues, its default layout, the preview's sample and the adapter.
 *
 * The customer and the invoice are HEADING rows (`__heading`), as on
 * CustomerSalesPrint: the customer at depth 0, each invoice one step in, each
 * with its own Qty / Amount written into the heading. The product lines under
 * them are the table's rows; the Grand Total row foots `qty` and `amount`.
 *
 * `cs_sl` is the line's serial INSIDE its invoice -- the old sheet restarts it
 * at every invoice, and the shared `sl` would count the heading rows too.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see deliveryReportPapers.ts.
 */
import type { TFunction } from 'i18next';
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';
import type { CustomerSalesDisplayRow } from '../../../modules/reports/customer-sales/customerSalesGroups';

export const CUSTOMER_SALES_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'total_qty', name: 'Total Quantity', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one invoice line; the customer and invoice head their blocks. */
export const CUSTOMER_SALES_LINE_FIELDS: FieldDef[] = [
  { key: 'cs_sl', name: 'Sl No (in invoice)', group: 'line' },
  { key: 'cs_customer', name: 'Customer', group: 'line' },
  { key: 'cs_invoice_no', name: 'Invoice No', group: 'line' },
  { key: 'cs_invoice_date', name: 'Invoice Date', group: 'line' },
  { key: 'cs_brand', name: 'Brand', group: 'line' },
  { key: 'cs_group', name: 'Group', group: 'line' },
  { key: 'cs_category', name: 'Category', group: 'line' },
  { key: 'cs_product', name: 'Product (code and name)', group: 'line' },
  { key: 'cs_unit', name: 'Unit', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'price', name: 'Rate', group: 'line', numeric: true },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
];

/** Today's CustomerSalesPrint: pad, title, date line, eight ruled columns, Grand Total. */
export const customerSalesPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'customer_sales',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Customer Sales Report', align: 'center', scale: 1.5, underline: false },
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
      items: [{ field: 'report_period', label: 'Date' }],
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
        { field: 'cs_sl', label: 'SL', width: 5, align: 'center' },
        { field: 'cs_brand', label: 'Brand', width: 12, align: 'left' },
        { field: 'cs_group', label: 'Group', width: 12, align: 'left' },
        { field: 'cs_category', label: 'Category', width: 12, align: 'left' },
        { field: 'cs_product', label: 'Product', width: 29, align: 'left' },
        { field: 'qty', label: 'Qty', width: 9, align: 'right' },
        { field: 'price', label: 'Rate', width: 9, align: 'right' },
        { field: 'amount', label: 'Amount', width: 12, align: 'right' },
      ],
    },
  ],
});

export const CUSTOMER_SALES_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Customer Sales',
    hint: 'Customer and invoice as headings, one row per product line.',
    build: customerSalesPaper,
  },
];

export const CUSTOMER_SALES_SAMPLE: DocumentData = {
  basic: { report_period: '01/12/2026 - 08/12/2026', branch_name: 'Head Office' },
  products: [
    { __heading: 'Sample Traders Ltd.  —  Qty: 15 | Amount: 9,500' },
    { __heading: 'Invoice: 3-261200001   Date: 02/12/2026  —  Qty: 15 | Amount: 9,500', __depth: 1 },
    { cs_sl: 1, cs_brand: 'Walton', cs_group: 'Electronics', cs_category: 'Fan', cs_product: 'P-101 - Ceiling Fan 56"', qty: 5, price: 1500, amount: 7500 },
    { cs_sl: 2, cs_brand: 'Walton', cs_group: 'Electronics', cs_category: 'Light', cs_product: 'P-205 - LED Bulb 12W', qty: 10, price: 200, amount: 2000 },
    { __heading: 'Rahim Building Supplies  —  Qty: 20 | Amount: 11,000' },
    { __heading: 'Invoice: 3-261200004   Date: 05/12/2026  —  Qty: 20 | Amount: 11,000', __depth: 1 },
    { cs_sl: 1, cs_brand: 'Akij', cs_group: 'Cement', cs_category: 'OPC', cs_product: 'C-01 - Akij Cement 50kg', qty: 20, price: 550, amount: 11000 },
  ],
};

/**
 * The screen's grouped rows (buildCustomerSalesRows) as a `customer_sales`
 * paper's data. `t` is the screen's, so the headings read as the old sheet's
 * do; `formatDate` writes a date the branch's way.
 */
export const toCustomerSalesDocumentData = (
  rows: CustomerSalesDisplayRow[],
  reportPeriod: string,
  t: TFunction,
  formatDate: (date: string) => string,
  money: (n: number) => string,
): DocumentData => {
  let customer = '';
  let invoiceNo = '';
  let invoiceDate = '';
  const products: any[] = [];

  for (const row of Array.isArray(rows) ? rows : []) {
    const qtyAmount =
      row.__type === 'ITEM' ? '' : t('reportUiA.customerSales.qtyAmount', { qty: money(row.quantity), amount: money(row.amount) });

    if (row.__type === 'CUSTOMER') {
      customer = row.customer_name;
      products.push({ __heading: `${row.customer_name}  —  ${qtyAmount}` });
      continue;
    }

    if (row.__type === 'INVOICE') {
      invoiceNo = row.invoice_no;
      invoiceDate = row.invoice_date && row.invoice_date !== '-' ? formatDate(row.invoice_date) || row.invoice_date : '';
      const parts = [
        t('reportUiA.customerSales.invoiceNo', { no: row.invoice_no }),
        invoiceDate ? t('reportUiA.customerSales.dateValue', { date: invoiceDate }) : '',
        row.manual_voucher_no ? t('reportUiA.customerSales.memoNo', { no: row.manual_voucher_no }) : '',
        row.manual_challan_no ? t('reportUiA.customerSales.challanNo', { no: row.manual_challan_no }) : '',
      ].filter(Boolean);
      products.push({ __heading: `${parts.join('   ')}  —  ${qtyAmount}`, __depth: 1 });
      continue;
    }

    const line = row.row;
    const code = String(line.product_code ?? '').trim();
    products.push({
      cs_sl: row.sl,
      cs_customer: customer,
      // Printed instead on a local-language paper, where the server sends one.
      cs_customer_local: (line as any).customer_name_local,
      cs_product_local: (line as any).product_name_local,
      cs_unit: line.unit || '',
      cs_invoice_no: invoiceNo,
      cs_invoice_date: invoiceDate,
      cs_brand: line.brand_name || '-',
      cs_group: line.group_name || '-',
      cs_category: line.category_name || '-',
      cs_product: code ? `${code} - ${line.product_name || '-'}` : line.product_name || '-',
      qty: Number(line.quantity) || 0,
      price: Number(line.rate) || 0,
      amount: Number(line.amount) || 0,
    });
  }

  return { basic: { report_period: reportPeriod }, products };
};
