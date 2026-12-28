/**
 * The three Digital Halkhata prints as Paper Layout papers (2026-12-28): the
 * Halkhata List, the Invitations list and the Halkhata Report.
 *
 * Built the way papers/lpgPapers.ts is: one table of specs drives the
 * catalogue, the default paper and the sample, and printTemplate.ts only looks
 * them up. Own format (any facts) is offered on all three by lineFieldsFor;
 * OWN_FORMAT_DEFAULTS in printTemplate.ts gives it a start that names these
 * papers' own facts.
 *
 * ⚠️ Every line key is `hk_` + the column's key -- the halkhata screens build
 * the document rows that way -- so a key here never renames or foots a column
 * of another paper in the flat maps.
 *
 * ⚠️ Type-only imports from printTemplate.ts: it imports this file, and a value
 * import back would be a cycle at module load.
 */
import type { DocType, FieldDef, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export type HalkhataDocType = 'halkhata_list' | 'halkhata_invite' | 'halkhata_report';

/** [column key, catalogue name, width %, kind]. `count`/`money` foot in the Total row. */
type Col = [string, string, number, 'text' | 'count' | 'money'];

type Spec = {
  name: string;
  title: string;
  hint: string;
  columns: Col[];
  /** A starting Own format pattern: the row's own facts, stacked. */
  ownFormat: string;
  sample: { subtitle: string; basic: Record<string, any>; rows: Record<string, any>[] };
};

const SPECS: Record<HalkhataDocType, Spec> = {
  halkhata_list: {
    name: 'Halkhata — List',
    title: 'Halkhata',
    hint: 'Every halkhata of the branch: its date, collection window, how many were invited and what they owed.',
    ownFormat: '{hk_title}\n{hk_venue}',
    columns: [
      ['title', 'Halkhata', 30, 'text'],
      ['venue', 'Venue', 0, 'text'],
      ['event_date', 'Event Date', 13, 'text'],
      ['window', 'Collection Window', 22, 'text'],
      ['invited', 'Invited', 10, 'count'],
      ['due_at_invite', 'Due When Invited', 19, 'money'],
    ],
    sample: {
      subtitle: '',
      basic: {},
      rows: [
        { title: 'Halkhata 1434', venue: 'Shop premises', event_date: '14/04/2027', window: '01/04/2027 – 30/04/2027', invited: 120, due_at_invite: 845000 },
        { title: 'Halkhata 1433', venue: '', event_date: '14/04/2026', window: '01/04/2026 – 30/04/2026', invited: 96, due_at_invite: 612500 },
      ],
    },
  },
  halkhata_invite: {
    name: 'Halkhata — Invitations',
    title: 'Halkhata Invitations',
    hint: 'The parties owing at least the minimum due, with today’s due and whether each was invited.',
    ownFormat: '{hk_party}\n{hk_mobile}',
    columns: [
      ['party', 'Party', 34, 'text'],
      ['mobile', 'Mobile', 16, 'text'],
      ['due', 'Due Today', 18, 'money'],
      ['status', 'Invitation', 26, 'text'],
    ],
    sample: {
      subtitle: 'Halkhata 1434 · Shop premises · 14/04/2027',
      basic: { hk_name: 'Halkhata 1434', hk_venue: 'Shop premises', hk_event_date: '14/04/2027', hk_min_due: 500 },
      rows: [
        { party: 'Rahim Traders', mobile: '01711000000', due: 12500, status: 'SMS × 1' },
        { party: 'Karim Store', mobile: '01811000000', due: 4200, status: 'SMS × 1, WhatsApp opened' },
        { party: 'Nadia Interiors', mobile: '', due: 30000, status: 'Not invited' },
      ],
    },
  },
  halkhata_report: {
    name: 'Halkhata — Report',
    title: 'Halkhata Report',
    hint: 'Per invited party: what was owed when invited, collected in the window, owed now, and the %.',
    ownFormat: '{hk_party}\n{hk_mobile}',
    columns: [
      ['party', 'Party', 28, 'text'],
      ['mobile', 'Mobile', 14, 'text'],
      ['due_at_invite', 'Due When Invited', 15, 'money'],
      ['collected', 'Collected', 14, 'money'],
      ['due_now', 'Due Now', 14, 'money'],
      ['percent', '%', 9, 'text'],
    ],
    sample: {
      subtitle: 'Halkhata 1434 · 14/04/2027 · Collection 01/04/2027 – 30/04/2027',
      basic: {
        hk_name: 'Halkhata 1434',
        hk_venue: 'Shop premises',
        hk_event_date: '14/04/2027',
        hk_window: '01/04/2027 – 30/04/2027',
        hk_invited: '3',
        hk_paid_parties: '2',
        hk_settled_parties: '1',
        hk_percent: '37.5%',
      },
      rows: [
        { party: 'Rahim Traders', mobile: '01711000000', due_at_invite: 1000, collected: 500, due_now: 500, percent: '50%' },
        { party: 'Karim Store (Settled)', mobile: '01811000000', due_at_invite: 1000, collected: 1500, due_now: 0, percent: '100%' },
        { party: 'Nadia Interiors', mobile: '', due_at_invite: 2000, collected: 0, due_now: 2500, percent: '0%' },
      ],
    },
  },
};

export const HALKHATA_DOC_TYPES = Object.keys(SPECS) as HalkhataDocType[];

export const isHalkhataDocType = (docType: string): docType is HalkhataDocType => docType in SPECS;

/** For printTemplate's DOC_TYPES: the designer's paper list. */
export const HALKHATA_PAPER_LIST: { id: DocType; name: string; hint: string }[] = HALKHATA_DOC_TYPES.map((id) => ({
  id,
  name: SPECS[id].name,
  hint: SPECS[id].hint,
}));

/** For printTemplate's OWN_FORMAT_DEFAULTS. */
export const HALKHATA_OWN_FORMAT_DEFAULTS: Record<string, string> = Object.fromEntries(
  HALKHATA_DOC_TYPES.map((id) => [id, SPECS[id].ownFormat]),
);

const lineField = ([key, name, , kind]: Col): FieldDef =>
  kind === 'text'
    ? { key: `hk_${key}`, name, group: 'line' }
    : { key: `hk_${key}`, name, group: 'line', numeric: true, format: kind === 'money' ? 'money' : 'count' };

/** Every halkhata paper's facts above or below the table. */
export const HALKHATA_INFO_FIELDS: FieldDef[] = [
  { key: 'hk_report_title', name: 'Report title (as on the screen)', group: 'voucher' },
  { key: 'hk_subtitle', name: 'Halkhata, date and window (one line)', group: 'voucher' },
  { key: 'hk_name', name: 'Halkhata Name', group: 'voucher' },
  { key: 'hk_venue', name: 'Venue', group: 'voucher' },
  { key: 'hk_event_date', name: 'Event Date', group: 'voucher' },
  { key: 'hk_window', name: 'Collection Window', group: 'voucher' },
  { key: 'hk_min_due', name: 'Minimum Due', group: 'voucher', numeric: true, format: 'money' },
  { key: 'hk_invited', name: 'Invited (parties)', group: 'total' },
  { key: 'hk_paid_parties', name: 'Paid (parties)', group: 'total' },
  { key: 'hk_settled_parties', name: 'Settled (parties)', group: 'total' },
  { key: 'hk_percent', name: 'Collection %', group: 'total' },
  { key: 'line_count', name: 'Number of rows', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const halkhataLineFields = (docType: HalkhataDocType): FieldDef[] => [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  ...SPECS[docType].columns.map(lineField),
];

/** Every halkhata line field once, for printTemplate's flat ALL_LINE_BY_KEY map. */
export const ALL_HALKHATA_LINE_FIELDS: FieldDef[] = HALKHATA_DOC_TYPES.flatMap(halkhataLineFields);

/** The columns the Total row foots, for DocumentPrint's totals map. */
export const HALKHATA_FOOTED_KEYS = Array.from(
  new Set(
    HALKHATA_DOC_TYPES.flatMap((id) =>
      SPECS[id].columns.filter((c) => c[3] !== 'text').map((c) => `hk_${c[0]}`),
    ),
  ),
);

/** The default paper: today's sheet -- pad, title, the halkhata line, SL + the columns, a Total row. */
export const halkhataPaper = (docType: HalkhataDocType): PrintTemplate => {
  const spec = SPECS[docType];
  const columns: TableColumn[] = [
    { field: 'sl', label: '#', width: 6, align: 'center' },
    // A width of 0 is a field the catalogue offers that the standard paper leaves off.
    ...spec.columns
      .filter(([, , width]) => width > 0)
      .map(([key, name, width, kind]): TableColumn => ({
        field: `hk_${key}`,
        label: name,
        width,
        align: kind === 'text' ? 'left' : 'right',
      })),
  ];
  return {
    version: 1,
    docType,
    orientation: 'portrait',
    pageSize: 'a4',
    fontSize: 10,
    rowsPerPage: 0,
    marginLeft: 18,
    marginRight: 16,
    showFooter: true,
    bands: [
      { id: 'header', type: 'header', show: true },
      { id: 'title', type: 'title', show: true, text: '{hk_report_title}', align: 'center', scale: 1.6, underline: false },
      { id: 'subtitle', type: 'notes', show: true, text: '{hk_subtitle}', align: 'center', boxed: false },
      {
        id: 'table',
        type: 'table',
        show: true,
        bordered: true,
        repeatHeader: true,
        fillerRows: 0,
        totalRow: true,
        totalRowLabel: 'Total',
        columns,
      },
    ],
  } as PrintTemplate;
};

export const halkhataPresets = (docType: HalkhataDocType): PresetDef[] => [
  {
    id: 'standard',
    name: `Standard ${SPECS[docType].title}`,
    hint: 'The page as it prints today: #, the columns, and a Total row.',
    build: () => halkhataPaper(docType),
  },
];

/** Rows as the papers read them: `sl` and every column key `hk_` prefixed. */
export const halkhataRows = (rows: Record<string, any>[]): Record<string, any>[] =>
  rows.map((row, index) => ({
    sl: index + 1,
    ...Object.fromEntries(Object.entries(row).map(([k, v]) => [`hk_${k}`, v])),
  }));

/** The designer's preview data. */
export const halkhataSample = (docType: HalkhataDocType): DocumentData => {
  const spec = SPECS[docType];
  return {
    basic: { hk_report_title: spec.title, hk_subtitle: spec.sample.subtitle, branch_name: 'Main Branch', ...spec.sample.basic },
    products: halkhataRows(spec.sample.rows),
  };
};
