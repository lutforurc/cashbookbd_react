/**
 * The Customer List as a designer paper (`customer_list`): its two catalogues,
 * its default layout and the preview's sample.
 *
 * One paper for every client type -- the list screen prints customers and
 * suppliers alike through one CustomerListPrint, and the filter line says which.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts, for the reason given at the top
 * of deliveryReportPapers.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const CUSTOMER_LIST_INFO_FIELDS: FieldDef[] = [
  { key: 'list_filter', name: 'List Filter', group: 'voucher' },
  { key: 'party_count', name: 'Number of Parties', group: 'total', numeric: true },
  { key: 'total_balance', name: 'Total Balance', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one party, as the list screen shows it. */
export const CUSTOMER_LIST_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'party_name', name: 'Name', group: 'line' },
  { key: 'manual_address', name: 'Address', group: 'line' },
  { key: 'ledger_page', name: 'Ledger Page', group: 'line' },
  { key: 'mobile', name: 'Mobile', group: 'line' },
  { key: 'national_id', name: 'National ID', group: 'line' },
  { key: 'opening', name: 'Opening', group: 'line', numeric: true },
  { key: 'balance', name: 'Balance', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's CustomerListPrint: pad, title, filter line, six ruled columns, Grand Total. */
export const customerListPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'customer_list',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 30,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    {
      id: 'title',
      type: 'title',
      show: true,
      text: 'Customer List',
      align: 'center',
      scale: 1.5,
      underline: false,
    },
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
      items: [{ field: 'list_filter', label: 'Filter' }],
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
        { field: 'sl', label: 'SL', width: 6, align: 'center' },
        { field: 'party_name', label: 'Name', width: 22, align: 'left' },
        { field: 'manual_address', label: 'Address', width: 28, align: 'left' },
        { field: 'ledger_page', label: 'Ledger Page', width: 12, align: 'center' },
        { field: 'mobile', label: 'Mobile', width: 16, align: 'center' },
        { field: 'balance', label: 'Balance', width: 16, align: 'right' },
      ],
    },
  ],
});

export const CUSTOMER_LIST_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Customer List',
    hint: 'One row per party: name, address, ledger page, mobile and balance.',
    build: customerListPaper,
  },
];

export const CUSTOMER_LIST_SAMPLE: DocumentData = {
  basic: {
    list_filter: 'Client Type: Customer  |  3 customers',
    party_count: 3,
    branch_name: 'Head Office',
  },
  products: [
    { party_name: 'Sample Traders Ltd.', manual_address: 'Station Road, Bogura', ledger_page: '12', mobile: '01711-000001', national_id: '', opening: 0, balance: 15250 },
    { party_name: 'Rahim Building Supplies', manual_address: 'Main Road, Sherpur', ledger_page: '18', mobile: '01811-000002', national_id: '', opening: 5000, balance: 8400 },
    { party_name: 'Karim Enterprise', manual_address: 'College Road, Joypurhat', ledger_page: '', mobile: '01911-000003', national_id: '', opening: 0, balance: -1200 },
  ],
};

/**
 * The list's printed rows as a `customer_list` paper's data. The rows are the
 * ones the print fetched (every row under the filters, not the screen's page);
 * the Balance and Opening totals are left to the renderer, which sums them.
 * `formatMobile` is the screen's, so the paper writes a number as the list does.
 */
export const toCustomerListDocumentData = (
  rows: any[],
  filterLine: string,
  formatMobile: (mobile: any) => string,
): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  return {
    basic: { list_filter: filterLine, party_count: list.length },
    products: list.map((row) => ({
      party_name: row?.name || '-',
      manual_address: row?.manual_address || '',
      ledger_page: row?.ledger_page || '',
      mobile: formatMobile(row?.mobile),
      national_id: row?.national_id && row.national_id !== '0' ? row.national_id : '',
      opening: Number(row?.openingbalance ?? 0),
      balance: Number(row?.balance ?? 0),
    })),
  };
};
