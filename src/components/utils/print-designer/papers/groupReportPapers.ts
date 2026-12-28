/**
 * Group Report as a designer paper (`group_report`): its catalogues, default
 * layout, the preview's sample and the adapter.
 *
 * ⚠️ THE MONTHS ARE DATA, NOT COLUMNS ANYBODY KNOWS IN ADVANCE. The paper has
 * twelve month slots (two cells each) headed `{gr_month_1}` ... `{gr_month_12}`;
 * the screen fills the names, and a slot the range does not reach is empty on
 * every row and is left off the paper (see optionalLineFields in DocumentPrint).
 * A range of more than twelve months prints the old sheet.
 *
 * ⚠️ The cells are TEXT, written by the adapter the way the old sheet writes
 * them ("-" for nothing), so an empty slot ('') is told apart from a month
 * with nothing in it ('-'). Each section (Operating Cost, Purchase Cost) is a
 * heading row and ends in its own bold Grand Total row; the table has none of
 * its own. Not kept from the old sheet: its per-page "Page Total" row.
 *
 * ⚠️ TYPE-ONLY IMPORTS FROM printTemplate.ts (a runtime import back would be a cycle).
 */
import type { FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export const GROUP_REPORT_MONTH_SLOTS = 12;

const SLOTS = Array.from({ length: GROUP_REPORT_MONTH_SLOTS }, (_, i) => i + 1);

/** The month cells, dropped from the paper where no row has anything in them. */
export const GROUP_REPORT_MONTH_KEYS = SLOTS.flatMap((n) => [`gr_m${n}_l`, `gr_m${n}_r`]);

export const GROUP_REPORT_INFO_FIELDS: FieldDef[] = [
  { key: 'gr_period', name: 'Report Date', group: 'voucher' },
  { key: 'gr_left_label', name: 'First figure heading (Payment / Qty)', group: 'voucher' },
  { key: 'gr_right_label', name: 'Second figure heading (Bill / Amount)', group: 'voucher' },
  ...SLOTS.map((n): FieldDef => ({ key: `gr_month_${n}`, name: `Month ${n} name`, group: 'voucher' })),
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A row is one head (or a section's Grand Total). */
export const GROUP_REPORT_LINE_FIELDS: FieldDef[] = [
  { key: 'gr_desc', name: 'Description', group: 'line' },
  { key: 'gr_section', name: 'Section (Operating / Purchase Cost)', group: 'line' },
  ...SLOTS.flatMap((n): FieldDef[] => [
    { key: `gr_m${n}_l`, name: `Month ${n}: first figure`, group: 'line' },
    { key: `gr_m${n}_r`, name: `Month ${n}: second figure`, group: 'line' },
  ]),
  { key: 'gr_total_l', name: 'Line Total: first figure', group: 'line' },
  { key: 'gr_total_r', name: 'Line Total: second figure', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Today's GroupReportPrint: pad, title, report date, Description + two cells per month + Line Total. */
export const groupReportPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'group_report',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 8,
  rowsPerPage: 0,
  marginLeft: 18,
  marginRight: 16,
  showFooter: true,
  bands: [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: 'Group Report', align: 'center', scale: 1.5, underline: false },
    {
      id: 'info',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'rows',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: [{ field: 'gr_period', label: 'Report Date' }],
    },
    {
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'gr_desc', label: 'Description', width: 16, align: 'left' },
        ...SLOTS.flatMap((n): TableColumn[] => [
          { field: `gr_m${n}_l`, label: '{gr_left_label}', width: 3.2, align: 'right', group: `{gr_month_${n}}` },
          { field: `gr_m${n}_r`, label: '{gr_right_label}', width: 3.2, align: 'right', group: `{gr_month_${n}}` },
        ]),
        { field: 'gr_total_l', label: '{gr_left_label}', width: 4, align: 'right', group: 'Line Total' },
        { field: 'gr_total_r', label: '{gr_right_label}', width: 4, align: 'right', group: 'Line Total' },
      ],
    },
  ],
});

export const GROUP_REPORT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Group Report',
    hint: 'One row per head, two figures for each month of the range and the line total.',
    build: groupReportPaper,
  },
];

type Entry = { year?: string; debit?: any; credit?: any; qty?: any; total?: any };
type Section = { title: string; rows: Record<string, Entry[]> };

/**
 * The screen's sections as the paper's data, or null where the range has
 * more months than the paper has slots (the caller then prints the old sheet).
 * `words` are the screen's translated words and its money formatter.
 */
export const toGroupReportDocumentData = (
  sections: Section[],
  months: string[],
  period: string,
  words: {
    sectionName: (title: string) => string;
    payment: string;
    bill: string;
    qty: string;
    amount: string;
    grandTotal: string;
    money: (value: number) => string;
  },
): DocumentData | null => {
  if (months.length > GROUP_REPORT_MONTH_SLOTS) return null;
  const list = Array.isArray(sections) ? sections : [];
  const isPurchase = (s: Section) => s.title === 'Purchase Cost';
  const text = (value: number) => (value > 0 ? words.money(value) : '-');
  const both = list.some(isPurchase) && list.some((s) => !isPurchase(s));
  const left = (s?: Section) => (s && isPurchase(s) ? words.qty : words.payment);
  const right = (s?: Section) => (s && isPurchase(s) ? words.amount : words.bill);

  const products: any[] = [];
  list.forEach((section) => {
    const purchase = isPurchase(section);
    const name = words.sectionName(section.title);
    products.push({ __heading: both ? `${name} (${left(section)} / ${right(section)})` : name });
    const foot: Record<string, number> = {};
    const add = (key: string, value: number) => {
      foot[key] = (foot[key] ?? 0) + value;
    };

    Object.entries(section.rows || {}).forEach(([head, entries], index) => {
      const row: any = { gr_desc: purchase ? `(${index + 1}) ${head}` : head, gr_section: name };
      let rowLeft = 0;
      let rowRight = 0;
      months.forEach((month, m) => {
        const pair = (entries || [])
          .filter((entry) => entry.year === month)
          .reduce(
            (sum, entry) => ({
              l: sum.l + Number((purchase ? entry.qty : entry.debit) || 0),
              r: sum.r + Number((purchase ? entry.total : entry.credit) || 0),
            }),
            { l: 0, r: 0 },
          );
        row[`gr_m${m + 1}_l`] = text(pair.l);
        row[`gr_m${m + 1}_r`] = text(pair.r);
        add(`gr_m${m + 1}_l`, pair.l);
        add(`gr_m${m + 1}_r`, pair.r);
        rowLeft += pair.l;
        rowRight += pair.r;
      });
      row.gr_total_l = text(rowLeft);
      row.gr_total_r = text(rowRight);
      add('gr_total_l', rowLeft);
      add('gr_total_r', rowRight);
      products.push(row);
    });

    const total: any = { gr_desc: words.grandTotal, gr_section: name, __bold: true };
    months.forEach((_, m) => {
      total[`gr_m${m + 1}_l`] = text(foot[`gr_m${m + 1}_l`] ?? 0);
      total[`gr_m${m + 1}_r`] = text(foot[`gr_m${m + 1}_r`] ?? 0);
    });
    total.gr_total_l = text(foot.gr_total_l ?? 0);
    total.gr_total_r = text(foot.gr_total_r ?? 0);
    products.push(total);
  });

  const basic: Record<string, any> = {
    gr_period: period,
    gr_left_label: both ? `${words.payment} / ${words.qty}` : left(list[0]),
    gr_right_label: both ? `${words.bill} / ${words.amount}` : right(list[0]),
  };
  months.forEach((month, m) => {
    basic[`gr_month_${m + 1}`] = month;
  });

  return { basic, products };
};

export const GROUP_REPORT_SAMPLE: DocumentData = toGroupReportDocumentData(
  [
    {
      title: 'Operating Cost',
      rows: {
        'Office Rent': [
          { year: 'Oct-2026', debit: 15000, credit: 15000 },
          { year: 'Nov-2026', debit: 15000, credit: 15000 },
        ],
        Electricity: [
          { year: 'Oct-2026', debit: 3200, credit: 3400 },
          { year: 'Dec-2026', debit: 2900, credit: 2900 },
        ],
      },
    },
  ],
  ['Oct-2026', 'Nov-2026', 'Dec-2026'],
  '01/10/2026 to 08/12/2026',
  {
    sectionName: (title) => title,
    payment: 'Payment',
    bill: 'Bill',
    qty: 'Qty',
    amount: 'Amount',
    grandTotal: 'Grand Total',
    money: (value) => value.toLocaleString('en-IN', { minimumFractionDigits: 2 }),
  },
) as DocumentData;
