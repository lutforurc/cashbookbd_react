/**
 * The (real-estate) Sales Summary Report as a designer paper (`sales_summary`):
 * its two catalogues, its default layout, the preview's sample and the adapter.
 *
 * A row is one buyer. The old sheet stacks the buyer's name, mobile and every
 * flat (place, then unit) in one cell; `ss_customer_lines` hands that block
 * over as lines, and the parts are offered on their own as well.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts -- see deliveryReportPapers.ts.
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const SALES_SUMMARY_INFO_FIELDS: FieldDef[] = [
  { key: 'ss_filter', name: 'Report Filter', group: 'voucher' },
  { key: 'ss_customer_count', name: 'Number of Customers', group: 'total' },
  { key: 'total_ss_sales', name: 'Total Sales Amount', group: 'total', numeric: true },
  { key: 'total_ss_received', name: 'Total Received Amount', group: 'total', numeric: true },
  { key: 'total_ss_due', name: 'Total Due Amount', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const SALES_SUMMARY_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'ss_customer_lines', name: 'Customer and Flats (multi line)', group: 'line' },
  { key: 'ss_customer', name: 'Customer Name', group: 'line' },
  { key: 'ss_mobile', name: 'Mobile', group: 'line' },
  { key: 'ss_flats', name: 'Flats (multi line)', group: 'line' },
  { key: 'ss_place', name: 'Location, Project and Building', group: 'line' },
  { key: 'ss_sales', name: 'Sales Amount', group: 'line', numeric: true },
  { key: 'ss_received', name: 'Received Amount', group: 'line', numeric: true },
  { key: 'ss_due', name: 'Due Amount', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's SalesSummaryPrint: pad, title, filter line, five ruled columns, Grand Total. */
export const salesSummaryPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'sales_summary',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 14,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Sales Summary Report', align: 'center', scale: 1.5, underline: false },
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
      items: [{ field: 'ss_filter', label: 'Filter' }],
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
        { field: 'sl', label: 'Sl', width: 6, align: 'center' },
        { field: 'ss_customer_lines', label: 'Customer Name', width: 49, align: 'left' },
        { field: 'ss_sales', label: 'Sales Amount', width: 15, align: 'right', valign: 'middle' },
        { field: 'ss_received', label: 'Received Amt', width: 15, align: 'right', valign: 'middle' },
        { field: 'ss_due', label: 'Due Amt', width: 15, align: 'right', valign: 'middle' },
      ],
    },
  ],
});

export const SALES_SUMMARY_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Sales Summary',
    hint: 'One row per buyer: name, mobile and flats, with sales, received and due.',
    build: salesSummaryPaper,
  },
];

export const SALES_SUMMARY_SAMPLE: DocumentData = {
  basic: {
    ss_filter: 'Location: All Locations  |  Project: All Projects  |  Building: All Buildings',
    ss_customer_count: '2',
    branch_name: 'Head Office',
  },
  products: [
    {
      ss_customer_lines: ['Abdul Karim', '01711-000001', 'Sherpur, Bogura → Baganbari → Shantipark Tower', '4th Floor · Unit# 4/A'],
      ss_customer: 'Abdul Karim',
      ss_mobile: '01711-000001',
      ss_flats: ['Sherpur, Bogura → Baganbari → Shantipark Tower', '4th Floor · Unit# 4/A'],
      ss_sales: 4500000,
      ss_received: 3000000,
      ss_due: 1500000,
    },
    {
      ss_customer_lines: ['Rahima Begum', '01811-000002', 'Sherpur, Bogura → Baganbari → Shantipark Tower', '6th Floor · Unit# 6/B'],
      ss_customer: 'Rahima Begum',
      ss_mobile: '01811-000002',
      ss_flats: ['Sherpur, Bogura → Baganbari → Shantipark Tower', '6th Floor · Unit# 6/B'],
      ss_sales: 5200000,
      ss_received: 5200000,
      ss_due: 0,
    },
  ],
};

type Unit = { area_name?: any; project_name?: any; building_name?: any; floor_name?: any; unit_no?: any; parking_no?: any };

/**
 * The report's buyers as a `sales_summary` paper's data. `placeOf`/`unitOf`
 * are the screen's own (salesSummaryLines.ts), `formatMobile` the screen's.
 */
export const toSalesSummaryDocumentData = (
  customers: any[],
  filterLine: string,
  customerCount: number,
  placeOf: (unit: any) => string,
  unitOf: (unit: any) => string,
  formatMobile: (mobile: any) => string,
): DocumentData => ({
  basic: { ss_filter: filterLine, ss_customer_count: String(customerCount) },
  products: (Array.isArray(customers) ? customers : []).map((customer) => {
    const mobile = customer?.customer_mobile ? formatMobile(customer.customer_mobile) : '';
    const flats = (Array.isArray(customer?.units) ? customer.units : []).flatMap((unit: Unit) =>
      [placeOf(unit), unitOf(unit)].filter(Boolean),
    );
    const places = (Array.isArray(customer?.units) ? customer.units : []).map(placeOf).filter(Boolean);
    return {
      ss_place: [...new Set(places)].join(', '),
      ss_customer_lines: [customer?.customer_name || '-', mobile, ...flats].filter(Boolean),
      ss_customer: customer?.customer_name || '-',
      ss_mobile: mobile,
      ss_flats: flats,
      ss_sales: Number(customer?.total_amount) || 0,
      ss_received: Number(customer?.received_amount) || 0,
      ss_due: Number(customer?.due_amount) || 0,
    };
  }),
});
