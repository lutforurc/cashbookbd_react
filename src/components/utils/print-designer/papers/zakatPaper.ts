/**
 * The Zakat Calculation as a Paper Layout paper (2026-12-29).
 *
 * Built the way papers/halkhataPapers.ts is. One table lists the groups that
 * counted -- assets first, then the debts deducted -- and a totals block
 * carries the sum: assets, debts, net, nisab, zakat. Own format (any facts) is
 * offered by lineFieldsFor, and on this paper its lines can be coloured and
 * made bold ON PAPER (PAPER_LINE_STYLE_DOC_TYPES in printTemplate.ts).
 *
 * ⚠️ Every key is `zk_` prefixed, so none renames or foots another paper's
 * column in the flat maps. No Total row: the table holds assets and debts
 * together, and one sum over both would mean nothing.
 *
 * ⚠️ Type-only imports from printTemplate.ts: it imports this file.
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const ZAKAT_DOC_TYPE = 'zakat_report' as const;
export type ZakatDocType = typeof ZAKAT_DOC_TYPE;

export const isZakatDocType = (docType: string): docType is ZakatDocType => docType === ZAKAT_DOC_TYPE;

export const ZAKAT_PAPER_LIST = [
  {
    id: ZAKAT_DOC_TYPE,
    name: 'Zakat Calculation',
    hint: 'The groups counted for zakat on a date -- assets, then the debts deducted -- with the net, the nisab and the zakat.',
  },
];

export const ZAKAT_OWN_FORMAT_DEFAULT = '{zk_name}\n{zk_section}';

export const ZAKAT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'zk_name', name: 'Group', group: 'line' },
  { key: 'zk_section', name: 'Section', group: 'line' },
  { key: 'zk_side', name: 'Asset / Debt', group: 'line' },
  { key: 'zk_book', name: 'Book Value', group: 'line', numeric: true, format: 'money' },
  { key: 'zk_amount', name: 'Counted', group: 'line', numeric: true, format: 'money' },
];

export const ZAKAT_INFO_FIELDS: FieldDef[] = [
  { key: 'zk_title', name: 'Report title (as on the screen)', group: 'voucher' },
  { key: 'zk_as_on', name: 'As On', group: 'voucher' },
  { key: 'zk_basis', name: 'Nisab By (gold / silver)', group: 'voucher' },
  { key: 'zk_price', name: 'Price per Bhori', group: 'voucher', numeric: true, format: 'money' },
  { key: 'zk_status', name: 'Nisab Reached?', group: 'voucher' },
  { key: 'zk_note', name: 'Note (consult a scholar)', group: 'voucher' },
  { key: 'zk_total_assets', name: 'Zakatable Assets', group: 'total', numeric: true, format: 'money' },
  { key: 'zk_total_liabilities', name: 'Debts Deducted', group: 'total', numeric: true, format: 'money' },
  { key: 'zk_net', name: 'Net Zakatable Wealth', group: 'total', numeric: true, format: 'money' },
  { key: 'zk_nisab', name: 'Nisab', group: 'total', numeric: true, format: 'money' },
  { key: 'zk_zakat', name: 'Zakat Payable (2.5%)', group: 'total', numeric: true, format: 'money' },
  { key: 'line_count', name: 'Number of rows', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** The default paper: today's sheet -- pad, title, date, the groups, the sum, the note. */
export const zakatPaper = (): PrintTemplate => {
  const columns: TableColumn[] = [
    { field: 'sl', label: '#', width: 6, align: 'center' },
    { field: 'zk_name', label: 'Group', width: 30, align: 'left' },
    { field: 'zk_section', label: 'Section', width: 26, align: 'left' },
    { field: 'zk_side', label: 'Asset / Debt', width: 14, align: 'left' },
    { field: 'zk_amount', label: 'Counted', width: 24, align: 'right' },
  ];
  return {
    version: 1,
    docType: ZAKAT_DOC_TYPE,
    orientation: 'portrait',
    pageSize: 'a4',
    fontSize: 10,
    rowsPerPage: 0,
    marginLeft: 18,
    marginRight: 16,
    showFooter: true,
    bands: [
      { id: 'header', type: 'header', show: true },
      { id: 'title', type: 'title', show: true, text: '{zk_title}', align: 'center', scale: 1.6, underline: false },
      { id: 'subtitle', type: 'notes', show: true, text: '{zk_as_on}', align: 'center', boxed: false },
      { id: 'table', type: 'table', show: true, bordered: true, repeatHeader: true, fillerRows: 0, totalRow: false, columns },
      {
        id: 'totals',
        type: 'totals',
        show: true,
        align: 'right',
        layout: 'rows',
        items: [
          { field: 'zk_total_assets', label: 'Zakatable Assets' },
          { field: 'zk_total_liabilities', label: 'Debts Deducted' },
          { field: 'zk_net', label: 'Net Zakatable Wealth' },
          { field: 'zk_nisab', label: 'Nisab' },
          { field: 'zk_zakat', label: 'Zakat Payable (2.5%)' },
        ],
      },
      { id: 'note', type: 'notes', show: true, text: '{zk_note}', align: 'left', boxed: false },
    ],
  } as PrintTemplate;
};

export const zakatPresets = (): PresetDef[] => [
  {
    id: 'standard',
    name: 'Standard Zakat Calculation',
    hint: 'The page as it prints today: the groups counted, then the sum and the note.',
    build: zakatPaper,
  },
];

export type ZakatPaperRow = { name: string; section: string; side: string; book: number; amount: number };

/** Rows as the paper reads them: `sl` and every key `zk_` prefixed. */
export const zakatRows = (rows: ZakatPaperRow[]): Record<string, any>[] =>
  rows.map((row, index) => ({
    sl: index + 1,
    zk_name: row.name,
    zk_section: row.section,
    zk_side: row.side,
    zk_book: row.book,
    zk_amount: row.amount,
  }));

/** The designer's preview data. */
export const zakatSample = (): DocumentData => ({
  basic: {
    zk_title: 'Zakat Calculation',
    zk_as_on: 'As on 29/12/2026',
    zk_basis: 'Silver (52.5 bhori)',
    zk_price: 2500,
    zk_status: 'Nisab reached',
    zk_note: 'This is the business’s books only. Consult a scholar for the final decision.',
    zk_total_assets: 2380000,
    zk_total_liabilities: 580000,
    zk_net: 1800000,
    zk_nisab: 131250,
    zk_zakat: 45000,
    branch_name: 'Main Branch',
    line_count: 4,
  },
  products: zakatRows([
    { name: 'Cash', section: 'Current Assets', side: 'Asset', book: 380000, amount: 380000 },
    { name: 'Account Receivable', section: 'Current Assets', side: 'Asset', book: 900000, amount: 900000 },
    { name: 'Stock in hand', section: 'Current Assets', side: 'Asset', book: 1000000, amount: 1100000 },
    { name: 'Account Payable', section: 'Current Liability', side: 'Debt', book: 580000, amount: 580000 },
  ]),
});
