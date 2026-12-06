/**
 * The six LPG reports as Paper Layout papers (owner, 2026-12-06).
 *
 * Kept out of printTemplate.ts on purpose: one table of specs drives the
 * catalogue, the default paper and the sample of every LPG paper, and
 * printTemplate.ts only looks them up.
 *
 * ⚠️ Every line key is `lpg_` + the report column's own key -- LpgReport builds
 * the document rows that way -- so a key here never renames or foots a column
 * of another paper in the flat maps.
 *
 * ⚠️ Type-only imports from printTemplate.ts: it imports this file, and a value
 * import back would be a cycle at module load.
 */
import type {
  DocType,
  FieldDef,
  PresetDef,
  PrintTemplate,
  TableColumn,
} from '../printTemplate';
import type { DocumentData } from '../DocumentPrint';

export type LpgDocType =
  | 'lpg_stock'
  | 'lpg_other_brand_empties'
  | 'lpg_customer_owed'
  | 'lpg_company_owed'
  | 'lpg_daily_sales'
  | 'lpg_cylinder_ledger';

/** [column key, catalogue name, width %, kind]. `count`/`money` foot; `balance` is right-aligned and never footed. */
type Col = [string, string, number, 'text' | 'count' | 'money' | 'balance'];

type Spec = {
  name: string;
  title: string;
  hint: string;
  landscape: boolean;
  columns: Col[];
  sample: Record<string, any>[];
  subtitle: string;
};

const SPECS: Record<LpgDocType, Spec> = {
  lpg_stock: {
    name: 'LPG — Cylinder Stock',
    title: 'Cylinder Stock',
    hint: 'Brand × size: fulls, empties, damaged, at customers and with the company.',
    landscape: true,
    subtitle: '',
    columns: [
      ['cylinder', 'Cylinder', 24, 'text'],
      ['full', 'Full', 8, 'count'],
      ['empty', 'Empty', 8, 'count'],
      ['damaged', 'Damaged', 8, 'count'],
      ['at_customers', 'At Customers', 10, 'count'],
      ['at_company', 'At Company', 10, 'count'],
      ['full_value', 'Full Value', 14, 'money'],
      ['empty_value', 'Empty Value', 14, 'money'],
    ],
    sample: [
      { cylinder: 'Bashundhara 12 Kg', full: 40, empty: 25, damaged: 1, at_customers: 18, at_company: 10, full_value: 52000, empty_value: 50000 },
      { cylinder: 'Omera 12 Kg', full: 22, empty: 9, damaged: 0, at_customers: 7, at_company: 4, full_value: 28600, empty_value: 18000 },
    ],
  },
  lpg_other_brand_empties: {
    name: 'LPG — Other-Brand Empties',
    title: 'Other-Brand Empties',
    hint: 'Empties of brands the branch does not refill, held after exchanges.',
    landscape: false,
    subtitle: '',
    columns: [
      ['cylinder', 'Cylinder', 40, 'text'],
      ['empty', 'Empties in Hand', 16, 'count'],
      ['cylinder_cost', 'Value Each', 19, 'money'],
      ['value', 'Value', 19, 'money'],
    ],
    sample: [
      { cylinder: 'Jamuna 12 Kg', empty: 6, cylinder_cost: 2000, value: 12000 },
      { cylinder: 'Beximco 35 Kg', empty: 2, cylinder_cost: 5500, value: 11000 },
    ],
  },
  lpg_customer_owed: {
    name: 'LPG — Customer Owed Cylinders',
    title: 'Customer Owed Cylinders',
    hint: 'Fulls given without an empty back, less empties brought later, by customer and size.',
    landscape: false,
    subtitle: '',
    columns: [
      ['party_name', 'Customer', 34, 'text'],
      ['size_name', 'Size', 15, 'text'],
      ['out', 'Fulls Given Without Empty', 15, 'count'],
      ['in', 'Empties Brought Back', 15, 'count'],
      ['owed', 'Owed', 15, 'count'],
    ],
    sample: [
      { party_name: 'Shahi Hotel', size_name: '12 Kg', out: 10, in: 6, owed: 4 },
      { party_name: 'Karim Store', size_name: '35 Kg', out: 3, in: 1, owed: 2 },
    ],
  },
  lpg_company_owed: {
    name: 'LPG — Company Owed Cylinders',
    title: 'Company Owed Cylinders',
    hint: 'Empties sent to a company, less fulls received, by company and size.',
    landscape: false,
    subtitle: '',
    columns: [
      ['party_name', 'Company / Supplier', 34, 'text'],
      ['size_name', 'Size', 15, 'text'],
      ['out', 'Empties Sent', 15, 'count'],
      ['in', 'Fulls Received', 15, 'count'],
      ['owed', 'Owed', 15, 'count'],
    ],
    sample: [
      { party_name: 'Bashundhara LP Gas', size_name: '12 Kg', out: 50, in: 40, owed: 10 },
    ],
  },
  lpg_daily_sales: {
    name: 'LPG — Daily LPG Sales',
    title: 'Daily LPG Sales',
    hint: 'One row per day: refills, packages and bare cylinders sold, and the money in each.',
    landscape: true,
    subtitle: '01/12/2026 — 06/12/2026',
    columns: [
      ['date', 'Date', 9, 'text'],
      ['vouchers', 'Vouchers', 7, 'count'],
      ['refill_qty', 'Refill', 7, 'count'],
      ['package_qty', 'Package', 7, 'count'],
      ['cylinder_only_qty', 'Cylinder Only', 8, 'count'],
      ['gas_amount', 'Gas Amount', 9.5, 'money'],
      ['cylinder_amount', 'Cylinder Amount', 9.5, 'money'],
      ['item_amount', 'Items', 9.5, 'money'],
      ['exchange_charge', 'Exchange Charge', 9.5, 'money'],
      ['discount', 'Discount', 9.5, 'money'],
      ['total', 'Total', 10.5, 'money'],
    ],
    sample: [
      { date: '05/12/2026', vouchers: 6, refill_qty: 9, package_qty: 1, cylinder_only_qty: 0, gas_amount: 12600, cylinder_amount: 2500, item_amount: 350, exchange_charge: 100, discount: 50, total: 15500 },
      { date: '06/12/2026', vouchers: 4, refill_qty: 5, package_qty: 0, cylinder_only_qty: 1, gas_amount: 7000, cylinder_amount: 2400, item_amount: 0, exchange_charge: 0, discount: 0, total: 9400 },
    ],
  },
  lpg_cylinder_ledger: {
    name: 'LPG — Cylinder Ledger',
    title: 'Cylinder Ledger',
    hint: 'A party’s cylinder movements, voucher by voucher, with the running owed balance.',
    landscape: true,
    subtitle: '01/12/2026 — 06/12/2026 · Shahi Hotel',
    columns: [
      ['date', 'Date', 8, 'text'],
      ['vr_no', 'Voucher No.', 12.5, 'text'],
      ['type', 'Type', 14, 'text'],
      ['party_name', 'Party', 22, 'text'],
      ['cylinder', 'Cylinder', 17, 'text'],
      ['out', 'Out', 7.5, 'count'],
      ['in', 'In', 7.5, 'count'],
      ['balance', 'Balance', 7.5, 'balance'],
    ],
    sample: [
      { vr_no: 'Opening', balance: 3 },
      { date: '02/12/2026', vr_no: 'LPGS-0012', type: 'Refill Sale', party_name: 'Shahi Hotel', cylinder: 'Bashundhara 12 Kg', out: 4, in: 2, balance: 5 },
      { date: '04/12/2026', vr_no: 'LPGR-0003', type: 'Empty Return', party_name: 'Shahi Hotel', cylinder: 'Bashundhara 12 Kg', out: 0, in: 2, balance: 3 },
    ],
  },
};

export const LPG_DOC_TYPES = Object.keys(SPECS) as LpgDocType[];

export const isLpgDocType = (docType: string): docType is LpgDocType =>
  docType in SPECS;

/** For printTemplate's DOC_TYPES: the designer's paper list. */
export const LPG_PAPER_LIST: { id: DocType; name: string; hint: string }[] =
  LPG_DOC_TYPES.map((id) => ({ id, name: SPECS[id].name, hint: SPECS[id].hint }));

const lineField = ([key, name, , kind]: Col): FieldDef =>
  kind === 'text'
    ? { key: `lpg_${key}`, name, group: 'line' }
    : { key: `lpg_${key}`, name, group: 'line', numeric: true, format: kind === 'money' ? 'money' : 'count' };

/** Every LPG paper's facts above the table. */
export const LPG_INFO_FIELDS: FieldDef[] = [
  { key: 'lpg_title', name: 'Report title (as on the screen)', group: 'voucher' },
  { key: 'lpg_subtitle', name: 'Period / party (as on the screen)', group: 'voucher' },
  { key: 'line_count', name: 'Number of rows', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

export const lpgLineFields = (docType: LpgDocType): FieldDef[] => [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  ...SPECS[docType].columns.map(lineField),
];

/** Every LPG line field once, for printTemplate's flat ALL_LINE_BY_KEY map. */
export const ALL_LPG_LINE_FIELDS: FieldDef[] = LPG_DOC_TYPES.flatMap(lpgLineFields);

/**
 * The columns the Total row foots, for DocumentPrint's totals map (the foot
 * row reads only that map). The ledger's running balance is not among them.
 */
export const LPG_FOOTED_KEYS = Array.from(
  new Set(
    LPG_DOC_TYPES.flatMap((id) =>
      SPECS[id].columns.filter((c) => c[3] === 'count' || c[3] === 'money').map((c) => `lpg_${c[0]}`),
    ),
  ),
);

/** The default paper: today's LPG print -- pad, title, the period line, SL + the columns, a Total row. */
export const lpgPaper = (docType: LpgDocType): PrintTemplate => {
  const spec = SPECS[docType];
  const sl = spec.landscape ? 4 : 6;
  const columns: TableColumn[] = [
    { field: 'sl', label: 'SL', width: sl, align: 'center' },
    ...spec.columns.map(([key, name, width, kind]): TableColumn => ({
      field: `lpg_${key}`,
      label: name,
      width,
      align: kind === 'text' ? 'left' : 'right',
    })),
  ];
  return {
    version: 1,
    docType,
    orientation: spec.landscape ? 'landscape' : 'portrait',
    pageSize: 'a4',
    fontSize: 10,
    rowsPerPage: 0,
    marginLeft: 18,
    marginRight: 16,
    showFooter: true,
    bands: [
      { id: 'header', type: 'header', show: true },
      { id: 'title', type: 'title', show: true, text: '{lpg_title}', align: 'center', scale: 1.6, underline: false },
      { id: 'subtitle', type: 'notes', show: true, text: '{lpg_subtitle}', align: 'center', boxed: false },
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

export const lpgPresets = (docType: LpgDocType): PresetDef[] => [
  {
    id: 'standard',
    name: `Standard ${SPECS[docType].title}`,
    hint: 'The report as it prints today: SL, the columns, and a Total row.',
    build: () => lpgPaper(docType),
  },
];

/** The designer's preview data. */
export const lpgSample = (docType: LpgDocType): DocumentData => {
  const spec = SPECS[docType];
  return {
    basic: { lpg_title: spec.title, lpg_subtitle: spec.subtitle },
    products: spec.sample.map((row, index) => ({
      sl: index + 1,
      ...Object.fromEntries(Object.entries(row).map(([k, v]) => [`lpg_${k}`, v])),
    })),
  };
};
