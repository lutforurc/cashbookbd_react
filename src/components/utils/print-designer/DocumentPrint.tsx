import { useSelector } from 'react-redux';
import React from 'react';
import dayjs from 'dayjs';
import { appDayjsFormat, formatAppDate } from '../utils-functions/appDate';
import PadPrinting from '../utils-functions/PadPrinting';
import PrintFooter from '../utils-functions/PrintFooter';
import PrintStyles from '../utils-functions/PrintStyles';
import thousandSeparator from '../utils-functions/thousandSeparator';
import numberToWords from '../utils-functions/numberToWords';
import { formatMobile, useMobileFormat } from '../utils-functions/mobileFormat';
import { formatTransportationNumber } from '../utils-functions/formatRoleName';
import { useLocalDigits } from '../../../i18n/useLocalDigits';
import { useTranslation } from 'react-i18next';
import { getCurrentLanguage } from '../../../i18n/currentLanguage';
import type { PrintBranch } from '../utils-functions/printBranch';
import {
  Align,
  Band,
  DEFAULT_INSTALLMENT_COLUMNS,
  InfoBand,
  InfoItem,
  InstallmentBand,
  NotesBand,
  OrderItemsBand,
  PrintTemplate,
  RULE_FIELD,
  RULE_SPACE,
  SignatureBand,
  SpacerBand,
  TableBand,
  TableColumn,
  TitleBand,
  TotalsBand,
  Valign,
  composeProduct,
  composedPattern,
  isStackedComposed,
  SCREEN_LINE_COLORS,
  fieldFormat,
  fieldName,
  isNumericField,
  isNumericLineField,
  sourceKeyFor,
  unitFittingsColumns,
} from './printTemplate';
import { LPG_FOOTED_KEYS } from './papers/lpgPapers';
import { HALKHATA_FOOTED_KEYS } from './papers/halkhataPapers';
import { headingLines } from './papers/orderListPapers';
import { BANK_INFORMATION_FOOTED_KEYS } from './papers/bankInformationPapers';
import { VOUCHER_REGISTER_FOOTED_KEYS } from './papers/voucherRegisterPapers';
import { GROUP_REPORT_MONTH_KEYS } from './papers/groupReportPapers';
import { TILES_PURCHASE_FOOTED_KEYS } from './papers/tilesPurchasePapers';
import { productReportTotals } from './papers/productReportPapers';
import { PROJECT_FOOTED_KEYS } from './papers/projectReportPapers';
import { BRANCH_SOMITY_FOOTED_KEYS } from './papers/branchSomityPapers';

/**
 * What a document has to print, in the shape the challan-data endpoint answers
 * with. `basic` is the voucher's own facts, `products` its lines; everything
 * else on the paper is worked out from those two here rather than by the
 * server, so a template that starts asking for a new total does not need the
 * API changed to get it.
 */
export type DocumentData = {
  basic?: Record<string, any> | null;
  products?: any[] | null;
  /** A sale's own repayment schedule -- {due_date, amount}[]. */
  installments?: any[] | null;
  /**
   * An order's products with what has been delivered of each --
   * {product_name, unit, ordered, delivered, remaining, rate, amount}[].
   */
  order_items?: any[] | null;
  /** Whose letterhead heads the page -- the voucher's branch, not the reader's. */
  branch?: PrintBranch | null;
};

type Props = {
  template: PrintTemplate;
  data: DocumentData;
  /**
   * Sample rather than real. Draws the same paper with a watermark and without
   * the print footer's live timestamp, for the designer's preview pane.
   */
  preview?: boolean;
};

const num = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const blank = (value: any) =>
  value === null || value === undefined || String(value).trim() === '';

/**
 * The ledger columns that hold one figure per product line.
 *
 * ⚠️ ONLY THE TWO LEDGERS STACK THESE. A voucher's table has one row per
 * product, so every cell holds one value; a ledger row is one voucher, and
 * these three hold its figures as a LIST. The rules below have to know which
 * cells they may pad, hence the list.
 */
const LEDGER_LINE_LIST_FIELDS = new Set(['qty_lines', 'unit_lines', 'rate_lines', 'amount_lines']);

/**
 * A registration number as it should appear on paper.
 *
 * ⚠️ One function because a designed sheet can carry the SAME field twice --
 * `vehicle_no` is in the catalogue both as a document field and as a line
 * column -- and the two are read together on one page. Formatted in one place
 * and raw in the other, the header and the table would disagree about the same
 * lorry, which is the version of this bug that shipped: the header was raised
 * and the column printed whatever the typist's caps-lock had been.
 *
 * Settled on the way to the paper rather than at entry, so it fixes the sales
 * already in the books without rewriting a column the accounts may match on.
 */
const plate = (value: any) => (blank(value) ? '' : formatTransportationNumber(value));

/**
 * How tall a page stands in the designer's preview.
 *
 * A4 at the 96dpi a browser lays out in, less the 76px the preview's paper
 * wrapper puts around it. On screen the print stylesheet is asleep -- @media
 * print governs the real height -- so without a height stated here every
 * preview page would be exactly as tall as the rows on it, and a tenant could
 * not see how much of the sheet a challan actually fills.
 *
 * Keyed by pageSize then orientation. The a4 numbers are unchanged from
 * before pageSize existed; half.portrait is roughly half A4's height at the
 * same 96dpi/-76px basis (148.5mm vs 297mm). half.landscape is NOT a
 * fraction of anything -- PrintStyles swaps a page's two edges for
 * landscape, and the edge that becomes the printed height is the one 'half'
 * never shrinks (210mm, same as A4's own width), so a half-page sheet turned
 * sideways stands exactly as tall on screen as an A4 one does.
 */
const PREVIEW_PAGE_HEIGHT = {
  a4: { portrait: 1046, landscape: 718 },
  half: { portrait: 485, landscape: 718 },
};

const alignClass: Record<Align, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

const valignClass: Record<Valign, string> = {
  top: 'align-top',
  middle: 'align-middle',
  bottom: 'align-bottom',
};

/**
 * Product lines split into pages -- never inside a line, which on a signed
 * document would part a product from its own quantity across a page break.
 */
const chunkRows = <T,>(rows: T[], size: number): T[][] => {
  if (size <= 0) return [rows];
  const pages: T[][] = [];
  for (let index = 0; index < rows.length; index += size) {
    pages.push(rows.slice(index, index + size));
  }
  return pages.length ? pages : [[]];
};

/**
 * Columns are stored as rough shares and are not required to add up -- a
 * tenant who drags a column out leaves the rest summing to 80, and a tenant who
 * widens one leaves them summing to 140. Scaled here so the table always fills
 * its width and nothing has to be corrected as it is edited.
 */
/** A cell's text turned 90 degrees, read bottom to top, when the column asks. */
const Turned: React.FC<{ on?: boolean; children?: React.ReactNode }> = ({ on, children }) =>
  on ? (
    <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', whiteSpace: 'nowrap', display: 'inline-block' }}>
      {children}
    </span>
  ) : (
    <>{children}</>
  );

/** A count as the LPG reports print it: thousandSeparator, a whole count without its ".00". */
const countText = (value: number) => {
  const text = thousandSeparator(value);
  return Number.isInteger(value) ? text.replace(/\.0+$/, '') : text;
};

const columnWidths = (columns: TableColumn[]) => {
  const raw = columns.map((column) => Math.max(3, num(column.width) || 10));
  const total = raw.reduce((sum, width) => sum + width, 0) || 1;
  return raw.map((width) => `${((width / total) * 100).toFixed(3)}%`);
};

/**
 * A field printed the way its catalogue entry says to print it.
 *
 * The switches above were written when there was one document; there are three
 * now, and a fourth would need twenty more cases of which the twenty-first
 * would be forgotten. So a field may DECLARE its formatting instead -- see
 * FieldDef.format -- and this is the last thing tried, after every case above
 * has had its chance.
 *
 * ⚠️ Nothing on the sales challan reaches here with a format: every one of its
 * fields is a plain string or has a case of its own, so no challan anywhere
 * prints differently for this existing.
 *
 * @param source  The row or the voucher, for a `words` field that has to look
 *                up the figure it is spelling.
 */
const declared = (key: string, raw: any, source: any): string => {
  const field = fieldFormat(key);

  if (field?.format === 'words') {
    const figure = num(source?.[field.from ?? key]);
    // ⚠️ Zero spells nothing. "Zero Only" on a receipt is a receipt for no
    // money, and printing it is worse than leaving the line blank.
    // numberToWords already writes the branch's own money format, Only included.
    return figure ? numberToWords(figure) : '';
  }

  if (blank(raw)) return '';

  if (field?.format === 'money') {
    // thousandSeparator turns 0 into a dash, which is right on a bill: a line
    // of nothing should read as nothing rather than as a figure.
    return thousandSeparator(num(raw));
  }

  if (field?.format === 'money2') {
    const figure = num(raw);
    // Nothing still reads as a dash, like `money`; everything else keeps both
    // decimals, so a gross of 1,200 prints as 1,200.00.
    return Math.round(figure * 100) === 0
      ? '-'
      : figure.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  if (field?.format === 'date') {
    // Some fields arrive Y-m-d, some d/m/Y; formatAppDate reads both day-first.
    return formatAppDate(raw) || (dayjs(raw).isValid() ? dayjs(raw).format(appDayjsFormat()) : String(raw));
  }

  if (field?.format === 'count') return countText(num(raw));

  // "15.00%" and "7.50%" -- always two decimals, so a column of rates lines up
  // with the money beside it (owner, 2026-10-27).
  if (field?.format === 'percent') {
    return `${Number(raw).toFixed(2)}%`;
  }

  return String(raw);
};

/**
 * The columns a money row has nothing to say in.
 *
 * Kept as a list rather than "everything between the date and the money"
 * because a branch designs its own table: it may leave the unit out, or put the
 * vehicle last. Naming the fields means the merge follows the layout instead of
 * assuming one.
 */
const MONEY_ROW_MERGE_FIELDS = ['vehicle_no', 'qty', 'unit', 'qty_unit', 'price', 'amount'];

/**
 * One cell of a product table, as text -- the paper's and, for the papers whose
 * screen follows them (Order List, the two ledgers), the screen's too.
 *
 * `docType` is the paper's; `localPaper` says whether a `<key>_local` value
 * prints in place of the English one (template.language, or a Bangla screen).
 */
export const paperCellText = (
  row: any,
  index: number,
  key: string,
  docType?: string,
  localPaper = false,
): string => {
  const localOf = (source: any, field: string): any => {
if (!localPaper || !source) return undefined;
const local = source[`${field}_local`];
return blank(local) ? undefined : local;
  };
  const lineAmount = (line: any) => num(line?.amount) || num(line?.qty) * num(line?.price);

  // Any column the line has a local version of prints that one -- a
  // product_name cell reads product_name_local on a Bangla paper.
  const localValue = localOf(row, key);
  if (localValue !== undefined) return String(localValue);

  switch (key) {
    case 'sl':
      return String(index + 1);
    case 'qty_unit': {
      const quantity = thousandSeparator(num(row?.qty));
      return blank(row?.unit) ? quantity : `${quantity} ${row.unit}`;
    }
    /**
     * ⚠️ THE "Meas." COLUMN: the measured figure and the unit it is measured
     * in, in ONE cell -- "256.06 sqf".
     *
     * Two decimals, which is the precision the server works the figure out
     * at. The unit is the line's own MEASUREMENT unit (the snapshot's
     * `measurement_unit`), never the product's base unit and never the
     * package type: a product sold by the piece but measured by area reads
     * "256.06 sqf" here and "20 Pcs" in the quantity column.
     *
     * Empty when the line carries no measurement at all -- a product nobody
     * measured leaves the cell blank rather than printing "0.00" or the
     * word undefined. The figure is the DELIVERED quantity's on a delivery
     * slip, because the server computed `measurement_qty` from that.
     */
    case 'measurement_qty_unit': {
      if (blank(row?.measurement_qty)) return '';
      const measured = Number(row.measurement_qty);
      if (!Number.isFinite(measured)) return '';

      const figure = measured.toFixed(2);
      return blank(row?.measurement_unit) ? figure : `${figure} ${row.measurement_unit}`;
    }
    case 'amount':
      return thousandSeparator(lineAmount(row));
    /**
     * ⚠️ ON THE DELIVERY CHALLAN THE QUANTITY CARRIES ITS OWN UNIT.
     *
     * "20 Bag", not a bare 20 in one column and the unit in another. The
     * figure is formatted exactly as it always was and the unit is appended
     * only when the row actually carries one, so a product with no unit
     * still prints the bare quantity and nothing is ever repeated inside
     * the cell.
     *
     * EVERY OTHER PAPER KEEPS THE PLAIN NUMBER. This was asked of the
     * challan alone, and `qty` is shared with the invoice, the purchase and
     * the order sheet -- changing it everywhere would put units on three
     * papers nobody asked about. Scoping by the template's own docType also
     * means a clerk's saved challan layout naming `qty` prints this way
     * without being migrated.
     */
    case 'qty': {
      const quantity = thousandSeparator(num(row?.qty));
      // The Delivery History prints its unit too, as its old sheet did.
      return (docType === 'sales_challan' || docType === 'delivery_history') &&
        !blank(row?.unit)
        ? `${quantity} ${row.unit}`
        : quantity;
    }
    case 'bag':
    case 'price':
      return thousandSeparator(num(row?.[key]));
    case 'warranty_days':
      return num(row?.warranty_days) ? `${num(row.warranty_days)} days` : '';
    case 'vehicle_no':
      // ⚠️ Named here rather than left to the default below, which returns
      // String(raw) -- the stored text exactly as typed. That is what put
      // "dmt-13-1641" in a column of "DMT-11-7226" on a delivered order
      // sheet: down a column of registration numbers, which is the only
      // reason they are printed, a case difference reads as a different
      // lorry rather than the same one typed in a hurry.
      return plate(row?.vehicle_no);
    default: {
      // The same union as the info band above: a declared format first,
      // then the plain numeric columns.
      // A field offered under an alias (`product_description`) reads the
      // one row key that holds the fact -- see sourceKeyFor.
      const source = sourceKeyFor(key);
      if (fieldFormat(key)?.format) return declared(key, row?.[source], row);

      const raw = row?.[source];

      if (blank(raw)) return '';

      // Any other column the catalogue calls a number -- an order's
      // Received and Due among them. Listing them above by name would have
      // meant editing this switch for every paper added.
      return isNumericLineField(key) ? thousandSeparator(num(raw)) : String(raw);
    }
  }
};

/**
 * The LINES a cell holds, where it holds lines rather than a value: a ledger
 * row's per-product figures arrive as an array of ready strings. Null for any
 * other value. Blank entries are dropped -- an empty line box would step the
 * row up and down the page for nothing.
 */
export const paperListLines = (row: any, key: string): string[] | null => {
  const raw = row?.[key];
  if (!Array.isArray(raw)) return null;
  return raw.map((entry) => String(entry ?? '').trim()).filter((entry) => entry !== '');
};

export type PaperCellParts = {
  /** The "Under it" lines, blank ones dropped. */
  subLines: string[];
  /** An Own format / composed column's lines, or null. */
  composed: string[] | null;
  /** The cell as lines (a stacked pattern or a list field), or null for one value. */
  stacked: string[] | null;
  /** `stacked`, with null stand-ins on a ledger so the rules line up across the row. */
  ruledLines: Array<string | null> | null;
  ledgerProductCount: number;
  singleItem: boolean;
  singleItemFigure: boolean;
};

/**
 * Everything one table cell says, as DocumentPrint draws it -- and the screens
 * that follow their paper (Order List, the two ledgers) draw it from this too,
 * so the paper and the screen cannot drift. The rules are explained where the
 * table renderer uses them.
 */
/** How a composed column writes each fact: a figure with its separators, anything else as it is. */
export const paperComposeWrite = (key: string, raw: any): string =>
  isNumericLineField(key) && !blank(raw) ? thousandSeparator(num(raw)) : String(raw ?? '');

/**
 * For each line a composed cell writes, IN ORDER, the pattern line that wrote
 * it -- so a per-pattern-line colour or bold lands on the right written line.
 *
 * ⚠️ BY POSITION, NOT BY TEXT. Each pattern line is written out for the row on
 * its own (a list token gives several lines, an empty optional line none) and
 * its index repeated for each line it gave. Matching by text painted Contract
 * Qty green because it read 40,000 like the green Order Qty under it.
 */
export const composedLineIndexes = (row: any, column: TableColumn): number[] => {
  // The same split composeProduct makes of a [ ] stretch over several lines.
  const pattern = composedPattern(column).replace(/\[([^\[\]]*\n[^\[\]]*)\]/g, (_all, inner: string) =>
    inner
      .split('\n')
      .map((line) => (line.trim() ? `[${line}]` : line))
      .join('\n'),
  );
  const out: number[] = [];
  pattern.split('\n').forEach((line, index) => {
    const written = composeProduct(row, { ...column, pattern: line }, paperComposeWrite) ?? [];
    written.forEach(() => out.push(index));
  });
  return out;
};

/**
 * The class each written line of a composed cell prints in: bold only.
 *
 * ⚠️ PAPER IS BLACK (owner, 31 Dec 2026). A line's colour (lineColors) is for
 * the screen; on paper every line prints black, as most of these go to a laser
 * printer. Bold still prints. Null when no line is bold.
 */
export const paperLineClasses = (row: any, column: TableColumn): string[] | null => {
  if (!column.lineBold?.some(Boolean)) return null;
  return composedLineIndexes(row, column).map((at) => (column.lineBold?.[at] ? 'font-bold' : ''));
};

/**
 * A multi-line LIST column (Description (multi line), Party (name, mobile,
 * address), Quantity (one per line) ...) has no pattern, so its lines are
 * styled by position: line 1, line 2, and the last setting for every line
 * after it (owner, 2026-12-29). A blank part is not written, so the parts
 * below it move up a line.
 */
export const LIST_STYLE_ROWS = 3;

const SCREEN_COLOR_CLASS = new Map(SCREEN_LINE_COLORS.map((color) => [color.key, color.className]));

/**
 * The classes of a list cell, index for index with its ruledLines (a stand-in
 * null gets ''). Colour only with [onScreen]: paper is black, as paperLineClasses.
 */
export const listLineClasses = (column: TableColumn, ruledLines: Array<string | null>, onScreen = false): string[] | null => {
  const colors = onScreen ? column.lineColors : undefined;
  if (!colors?.some(Boolean) && !column.lineBold?.some(Boolean)) return null;
  let written = 0;
  return ruledLines.map((line) => {
    if (line === null) return '';
    const at = Math.min(written++, LIST_STYLE_ROWS - 1);
    return [SCREEN_COLOR_CLASS.get(colors?.[at] ?? '') ?? '', column.lineBold?.[at] ? 'font-bold' : '']
      .filter(Boolean)
      .join(' ');
  });
};

export const paperCellParts = (
  row: any,
  index: number,
  column: TableColumn,
  docType?: string,
  localPaper = false,
): PaperCellParts => {
  const isLedgerPaper = docType === 'sales_ledger' || docType === 'purchase_ledger';
  const subLines = (column.subField ? column.subField.split(',') : [])
    .map((key) => String(paperCellText(row, index, key.trim(), docType, localPaper) ?? '').trim())
    .filter(Boolean);
  const composed = composeProduct(row, column, paperComposeWrite);
  const stacked =
    composed && composed.length ? (isStackedComposed(column) ? composed : null) : paperListLines(row, column.field);
  const ledgerProductCount = isLedgerPaper && Array.isArray(row?.products) ? row.products.length : 0;
  const singleItem = isLedgerPaper && ledgerProductCount === 1;
  const singleItemFigure = singleItem && LEDGER_LINE_LIST_FIELDS.has(String(column.field));
  const ruledLines: Array<string | null> | null =
    stacked && ledgerProductCount > 0 && !singleItem
      ? LEDGER_LINE_LIST_FIELDS.has(String(column.field))
        ? [...(blank(row?.coa_name) ? [] : [null]), ...stacked, ...(blank(row?.notes) ? [] : [null])]
        : stacked
      : stacked;
  return { subLines, composed, stacked, ruledLines, ledgerProductCount, singleItem, singleItemFigure };
};

const DocumentPrint = React.forwardRef<HTMLDivElement, Props>(
  ({ template, data, preview = false }, ref) => {
    const mobileFormat = useMobileFormat();

    // Every figure on the paper -- amounts, dates, phone, voucher no -- reads in
    // Bangla digits when a local language is on. Done here, on the one root
    // every printed document shares, rather than in each formatter.
    const rootRef = React.useRef<HTMLDivElement>(null);
    React.useImperativeHandle(ref, () => rootRef.current as HTMLDivElement);
    const { i18n } = useTranslation();
    // The Monthly Wage Sheet is a Bangla paper: its digits are Bangla whatever the screen says.
    useLocalDigits(rootRef, (i18n.language || 'en') !== 'en' || (template.docType === 'salary_wage_sheet' || template.docType === 'salary_wage_summary'));

    /**
     * Who is at the printer.
     *
     * ⚠️ Filled in HERE rather than by each payload builder, and it has to be:
     * the server knows who created a voucher, but who is printing this copy is
     * a fact about the session in front of the paper. Five endpoints each
     * remembering to add it is five places for it to go missing from.
     *
     * A payload that carries its own `printed_by` wins -- nothing does today,
     * and a document generated for somebody else should be able to say so.
     */
    const printedBy = useSelector((state: any) => state.settings?.data?.user?.name) || '';

    const basic = { printed_by: printedBy, ...(data?.basic ?? {}) };
    const rows = Array.isArray(data?.products) ? data.products : [];

    const lineAmount = (row: any) =>
      num(row?.amount) || num(row?.qty) * num(row?.price);

    /**
     * The rate the order was agreed at, on a paper that was raised on one --
     * and only where the paper was raised on ONE rate. See offRate below.
     */
    const orderItems = Array.isArray(basic?.items) ? basic.items : [];
    const agreedRate = orderItems.length > 1 ? 0 : num(basic?.order_rate);

    /**
     * A delivery billed at a rate that is not the rate that was agreed.
     *
     * ⚠️ THE POINT OF THE ORDER SHEET IS THAT THE TWO MATCH. An order agreed at
     * 19.40 and a lorry invoiced at 21.00 is either a price change nobody
     * recorded or a typing mistake, and on a sheet of eighteen deliveries it is
     * one figure in a column of identical ones -- the reader's eye slides over
     * it. Marked, the sheet points at it.
     *
     * Half a paisa of tolerance, because the rate reaches this row as a stored
     * decimal and the order's as another: 19.4 and 19.400 are the same price,
     * and a sheet that marked every row for that would mark every row.
     *

     * ⚠️ NOTHING IS MARKED ON A MULTI-PRODUCT ORDER. One order can carry several
     * products at several agreed rates, and a delivery row does not say which
     * product it delivered -- so a lorry of the second product, correctly
     * billed, would be marked against the first product's rate. Silence is the
     * only honest answer until the rows name their product.
     *
     * ⚠️ A row with no rate is never marked. The money rows -- a receipt
     * against the order, "Cash" across the delivery columns -- carry no rate at
     * all, and zero is not a disagreement with 19.40, it is silence. Nor is
     * anything marked on a paper that names no agreed rate: a challan has none,
     * and every line on it would otherwise be wrong.
     */
    const offRate = (row: any): boolean =>
      agreedRate > 0 &&
      num(row?.price) > 0 &&
      Math.abs(num(row.price) - agreedRate) >= 0.005;

    const totalReceived = rows.reduce((sum, row) => sum + num(row?.received), 0);
    const totalAmount = rows.reduce((sum, row) => sum + lineAmount(row), 0);

    const totals: Record<string, number> = {
      total_qty: rows.reduce((sum, row) => sum + num(row?.qty), 0),
      total_bag: rows.reduce((sum, row) => sum + num(row?.bag), 0),
      total_amount: totalAmount,
      total_received: totalReceived,
      /**
       * ⚠️ NOT the sum of the `due` column, and this is the one total that
       * cannot be left to the generic rule below.
       *
       * On a sales order the due column is a RUNNING balance -- what is still
       * owed after this delivery and every one above it -- so adding the column
       * up counts every earlier delivery again and again. Six deliveries owing
       * 24,01,810 in total would foot as 84,03,048.
       *
       * What is owed is what was charged less what was taken, which is also
       * what the last row of a running column already reads.
       */
      total_due: totalAmount - totalReceived,
      /**
       * ⚠️ A HEADING IS NOT A LINE. A stock report carries the brand and the
       * category it is grouped by as rows of their own among the products (see
       * the heading branch in the table below), and counting those would report
       * four products on a page that printed two.
       */
      line_count: rows.filter((row: any) => !row?.__heading).length,

      /**
       * The two a ledger foots, and the only entries here that exist for one
       * family of papers.
       *
       * ⚠️ They are the sums of the `discount` and `balance` columns, written
       * out rather than left to the generic rule below -- that rule feeds the
       * totals BAND, and the table's Grand Total row reads this map directly
       * (see footOf), so a ledger's Discount and Balance columns would otherwise
       * foot as blank cells. Adding them costs every other paper nothing: no
       * other catalogue offers a column of either name, so no other paper can
       * ask for these totals, and no paper's data carries the keys.
       */
      // The Salary Sheet's money columns, for its Grand Total row -- every
      // figure a column of it can name. Days are not summed.
      ...Object.fromEntries(
        ['basic', 'house_rent', 'medical_allowance', 'conveyance', 'lunch_bill', 'mobile_bill',
          'attendance_bonus', 'ot_hours', 'overtime', 'gross', 'loan_deduction', 'attendance_deduction',
          'revenue_stamp', 'total_deduction', 'net_salary', 'paid'].map((key) => [
          `total_${key}`,
          rows.reduce((sum, row) => sum + num(row?.[key]), 0),
        ]),
      ),
      total_discount: rows.reduce((sum, row) => sum + num(row?.discount), 0),
      total_balance: rows.reduce((sum, row) => sum + num(row?.balance), 0),

      /**
       * The Ledger Details foot -- six columns, four of them a pair by side.
       *
       * ⚠️ HERE RATHER THAN LEFT TO THE GENERIC RULE BELOW, and that is not a
       * preference: the Grand Total ROW reads this map directly (see footOf),
       * and the generic rule feeds the totals BAND. A statement whose columns
       * were not named here would draw no foot at all -- firstFigure comes back
       * -1 and there is no row -- because not one column of it would answer.
       *
       * ⚠️ AND `running_balance` IS DELIBERATELY NOT AMONG THEM. That column is
       * a balance carried down, not a total of what is above it; the statement
       * ends at the closing figure the totals band prints, and a foot under the
       * column would put a second, different, wrong figure on the same line.
       * Nothing here sums it, so the cell under it comes out blank.
       */
      total_pur_qty: rows.reduce((sum, row) => sum + num(row?.pur_qty), 0),
      total_sal_qty: rows.reduce((sum, row) => sum + num(row?.sal_qty), 0),
      total_pur_total: rows.reduce((sum, row) => sum + num(row?.pur_total), 0),
      total_sal_total: rows.reduce((sum, row) => sum + num(row?.sal_total), 0),
      total_inv_amt: rows.reduce((sum, row) => sum + num(row?.inv_amt), 0),
      total_debit: rows.reduce(
        (sum, row) => sum + num(row?.debit_full ?? row?.debit),
        0,
      ),
      total_credit: rows.reduce(
        (sum, row) => sum + num(row?.credit_full ?? row?.credit),
        0,
      ),

      // The Due List's four ages, here for the same reason as the six above:
      // the Grand Total row reads this map and nothing else.
      total_age_0_30: rows.reduce((sum, row) => sum + num(row?.age_0_30), 0),
      total_age_31_60: rows.reduce((sum, row) => sum + num(row?.age_31_60), 0),
      total_age_61_90: rows.reduce((sum, row) => sum + num(row?.age_61_90), 0),
      total_age_90_plus: rows.reduce((sum, row) => sum + num(row?.age_90_plus), 0),

      /**
       * The Product Stock paper's three middle columns. Here for exactly the
       * reason the two above and the six before them are: the Grand Total row
       * reads this map directly and not the generic rule below it, so a column
       * of openings would foot as a blank cell.
       *
       * ⚠️ THE GENERIC RULE WOULD ALREADY SUM THESE for the totals BAND --
       * `opening` is a numeric line field, so `total_opening` resolves. What it
       * cannot do is feed the foot row, which is the whole point of a stocktake:
       * the four columns a reader runs a finger down are the ones that have to
       * come to something at the bottom.
       *
       * Nothing else offers a column of any of these three names, so no other
       * paper can ask for these totals and no paper's data carries the keys.
       * `total_balance` is NOT repeated here -- it is already above, summing
       * the `balance` column this paper shares with the ledgers.
       */
      total_opening: rows.reduce((sum, row) => sum + num(row?.opening), 0),
      total_stock_in: rows.reduce((sum, row) => sum + num(row?.stock_in), 0),
      total_stock_out: rows.reduce((sum, row) => sum + num(row?.stock_out), 0),
      // The Delivery History's Freight column, for its Total row. Its Due
      // column (`delivery_due`) is a running balance and is not summed.
      total_freight: rows.reduce((sum, row) => sum + num(row?.freight), 0),
      // The Delivery Report's four quantity columns, for its Total row.
      ...Object.fromEntries(
        ['ordered', 'delivered', 'cancelled', 'pending'].map((key) => [
          `total_${key}`,
          rows.reduce((sum, row) => sum + num(row?.[key]), 0),
        ]),
      ),
      // The LPG papers' count and money columns, for the Total row (the
      // Cylinder Ledger's running balance is deliberately not among them).
      ...Object.fromEntries(
        LPG_FOOTED_KEYS.map((key) => [`total_${key}`, rows.reduce((sum, row) => sum + num(row?.[key]), 0)]),
      ),
      // The Digital Halkhata papers' count and money columns, for the Total row.
      ...Object.fromEntries(
        HALKHATA_FOOTED_KEYS.map((key) => [`total_${key}`, rows.reduce((sum, row) => sum + num(row?.[key]), 0)]),
      ),
      // The six product report papers' figure columns (papers/productReportPapers.ts).
      ...productReportTotals(rows, basic),
      // The Project Cost / Income / Summary papers' figure columns, for the Total row.
      ...Object.fromEntries(
        PROJECT_FOOTED_KEYS.map((key) => [`total_${key}`, rows.reduce((sum, row) => sum + num(row?.[key]), 0)]),
      ),
      // Branch Transfer/Receive/Stock, Connected Member and Somity papers' figure columns.
      ...Object.fromEntries(
        BRANCH_SOMITY_FOOTED_KEYS.map((key) => [`total_${key}`, rows.reduce((sum, row) => sum + num(row?.[key]), 0)]),
      ),
      // The Pending Deliveries paper's four figure columns, for its In Total
      // row (the rate column is not summed).
      ...Object.fromEntries(
        ['pd_order_qty', 'pd_delivered_qty', 'pd_remaining_qty', 'pd_remaining_amount'].map((key) => [
          `total_${key}`,
          rows.reduce((sum, row) => sum + num(row?.[key]), 0),
        ]),
      ),
      // Bank Information's six money columns and the Voucher Register's
      // figure columns, for their Total rows.
      ...Object.fromEntries(
        [...BANK_INFORMATION_FOOTED_KEYS, ...VOUCHER_REGISTER_FOOTED_KEYS].map((key) => [
          `total_${key}`,
          rows.reduce((sum, row) => sum + num(row?.[key]), 0),
        ]),
      ),
      /**
       * Unit Fittings' Total row: the quantities, the two line values and the
       * charge. ⚠️ The rate columns are deliberately left out -- a rate is a
       * price, and adding two prices together is not a figure anybody reads.
       * The row starts at the first column here, the rates above it blank.
       */
      ...Object.fromEntries(
        ['uf_qty', 'uf_line_total', 'uf_new_qty', 'uf_new_total', 'uf_charge'].map((key) => [
          `total_${key}`,
          rows.reduce((sum, row) => sum + num(row?.[key]), 0),
        ]),
      ),
      /**
       * The remaining papers' additive columns, for their Total rows. Money and
       * quantities only: rates, percentages, per-unit costs and running
       * balances are left out on purpose -- adding two prices, or a column that
       * carries its balance down, is not a figure anybody reads.
       *
       * ⚠️ Here rather than left to `totalOf`, which fills the totals BAND: the
       * table's Grand Total row reads this map directly (see footOf), so a
       * column missing here draws a blank cell even though the band adds up.
       */
      ...Object.fromEntries(
        [
          // Bank Reconciliation, Approval Audit, the Somity Collection Sheet.
          'bkr_debit', 'bkr_credit', 'aa_total', 'cs_installment',
          // Cash & Bank books (cb_balance is a running balance).
          'cb_received', 'cb_payment', 'cb_cash_received', 'cb_bank_received',
          'cb_cash_payment', 'cb_bank_payment', 'cb_amount',
          // Date-wise totals (dw_balance is a running balance).
          'dw_debit', 'dw_credit',
          // General Ledger.
          'gl_debit', 'gl_credit',
          // Invoice Wise Profit.
          'iwp_invoice_amount', 'iwp_received', 'iwp_discount', 'iwp_profit',
          // Materials Issue.
          'mi_total_qty', 'mi_issue_qty', 'mi_remaining', 'mi_qty',
          // Production Register (pr_unit_cost is a price).
          'pr_qty', 'pr_material_cost', 'pr_allocated_cost', 'pr_true_cost', 'pr_loss', 'pr_loss_abnormal',
          // Batch Costing (rate, unit cost and share % are not summed).
          'pc_expected_qty', 'pc_actual_qty', 'pc_difference', 'pc_base_qty',
          'pc_fifo_cost', 'pc_qty', 'pc_cost',
          // Product Profit & Loss (unit prices are not summed).
          'ppl_sold_qty', 'ppl_purchase_total', 'ppl_sale_total', 'ppl_profit',
          // Product Statement / Product Ledger / Godown Stock / Date-wise / Category-wise.
          'ps_qty', 'ps_amount', 'pl_purchase', 'pl_sales_return', 'pl_sales',
          'pl_purchase_return', 'pl_product_in', 'pl_product_out', 'gs_stock_qty',
          'dw_in_qty', 'dw_out_qty', 'dw_damage', 'dw_over', 'cw_qty',
          // Low Stock / Stock Alert / Product List / Product Tracking.
          'ls_minimum', 'ls_stock_in', 'ls_stock_out', 'ls_current',
          'sa_stock_in', 'sa_stock_out', 'sa_current', 'sa_minimum', 'sa_maximum', 'sa_difference',
          'plist_stock', 'plist_current',
          'pt_recv_opening', 'pt_recv_sales', 'pt_recv_return', 'pt_recv_received', 'pt_recv_closing',
          'pt_pay_opening', 'pt_pay_purchase', 'pt_pay_return', 'pt_pay_payment', 'pt_pay_closing',
          // Import Landed Cost (unit and suggested prices are not summed).
          'lc_qty', 'lc_amount_fc', 'lc_amount_bdt', 'lc_costs', 'lc_landed_total',
          // HRMS counts and money.
          'dsc_employees', 'dsc_gross', 'dsc_deduction', 'dsc_net', 'dsc_overtime', 'dsc_total_cost',
          'att_employees', 'att_present', 'att_late', 'att_early_out', 'att_half_day',
          'att_absent', 'att_leave', 'att_holiday', 'att_overtime',
          'am_present', 'am_paid_leave', 'am_unpaid_leave', 'am_absent', 'am_late',
          'am_early_out', 'am_half_day', 'am_payable', 'am_deduction', 'emp_count',
          // The two Quotation reports' figure columns.
          'qt_quoted_amount', 'qt_invoiced_amount',
        ].map((key) => [`total_${key}`, rows.reduce((sum, row) => sum + num(row?.[key]), 0)]),
      ),
      // Sales Summary, Sales Referrer, Return Ledger and Tiles Purchase: their
      // footed columns, for the Total row (Customer Sales foots qty/amount above).
      ...Object.fromEntries(
        ['ss_sales', 'ss_received', 'ss_due', 'sr_bills', 'sr_total', 'sr_discount',
          'rl_qty', 'rl_amount', 'rl_discount', 'rl_cash', 'rl_balance',
          ...TILES_PURCHASE_FOOTED_KEYS].map((key) => [
          `total_${key}`,
          rows.reduce((sum, row) => sum + num(row?.[key]), 0),
        ]),
      ),
      // A paper whose foot is NOT the sum of its rows hands it over itself:
      // `basic.__foot` = { column key: figure }. The Expense Report (heads and
      // their accounts both on the sheet) and Product Profit Summary (the
      // server's own summary) do. Last, so it wins over a plain sum.
      ...Object.fromEntries(
        Object.entries((basic as any)?.__foot ?? {}).map(([key, figure]) => [`total_${key}`, num(figure)]),
      ),
    };

    /**
     * Any other total the paper asks for, summed from the column of that name.
     *
     * `total_received` adds up `received`, and so would `total_anything` for a
     * numeric line field called `anything`. The four above stay written out
     * because they are not all plain sums -- total_amount falls back to qty
     * times rate where a row carries no amount of its own, and line_count
     * counts rather than adds.
     *
     * This is what let the sales order arrive without the renderer learning
     * about sales orders: its table carries money received and money owed, and
     * the totals band adds them up by knowing only that they are numbers.
     */
    const totalOf = (key: string): number | null => {
      if (key in totals) return totals[key];
      if (!key.startsWith('total_')) return null;

      const column = key.slice('total_'.length);

      // The column has to be a real numeric line field, and that guard is doing
      // more work than it looks. `total_order` is a sales order's own quantity
      // -- a fact on the voucher, not a column added up -- and it begins with
      // the same six letters. It falls through to the voucher because there is
      // no line field called `order`. A numeric line field of that name would
      // silently turn Order Quantity into a sum of the table; if one is ever
      // added, rename it.
      if (!isNumericLineField(column)) return null;

      totals[key] = rows.reduce((sum, row) => sum + num(row?.[column]), 0);

      return totals[key];
    };

    /**
     * One value, by key, formatted for paper.
     *
     * A key the voucher has nothing for comes back as an empty string rather
     * than "undefined" -- which is what lets `hideIfEmpty` work and what keeps
     * a template naming a field this server does not send from printing the
     * word undefined across a customer's challan.
     */
    /**
     * Every product line's answer to one question, run together into a value a
     * single labelled line can hold.
     *
     * Blanks are dropped rather than printed as empty gaps between commas, and
     * repeats are dropped too -- three bags of the same category on one challan
     * should read "Flour", not "Flour, Flour, Flour".
     */
    const listOf = (pick: (row: any) => any): string => {
      const seen: string[] = [];
      rows.forEach((row) => {
        const text = blank(pick(row)) ? '' : String(pick(row)).trim();
        if (text && !seen.includes(text)) seen.push(text);
      });
      return seen.join(', ');
    };

    /**
     * Two facts on one line for a pad with no room for two rows --
     * "3-260900001, 13/10/2026". A part with nothing in it drops out rather
     * than leaving a dangling separator: a memo with no date, or a date with no
     * memo, prints the one it has; both empty prints nothing at all.
     */
    const onOneLine = (...parts: string[]): string =>
      parts.filter((part) => !blank(part)).join(', ');

    /**
     * A local-language value, when this paper prints in the local language.
     *
     * `party_name` reads `party_name_local`, `product_name` reads
     * `product_name_local`, and so on -- the adapters put the Unicode names
     * under those keys. A row with no local value falls back to the English
     * one at the call site, so a half-translated book still prints.
     */
    const localOf = (source: any, key: string): any => {
      // The paper prints local names when its own language says so, or when the
      // screen is in Bangla -- a branch that has filled in Bangla names expects
      // them on the paper, not only after a separate print-language setting.
      const localPaper = template?.language === 'local' || getCurrentLanguage() !== 'en';
      if (!localPaper || !source) return undefined;

      const local = source[`${key}_local`];

      return blank(local) ? undefined : local;
    };

    const value = (key: string): string => {
      // Any field the books have a local version of prints that one.
      const localValue = localOf(basic, key);
      if (localValue !== undefined) return String(localValue);

      switch (key) {
        // A label the software has no answer for, and is not meant to have --
        // it is a rule for somebody to write on. See FIELD_CATALOG.
        case 'blank':
          return '';
        // A rule is drawn, not written: it answers with nothing, and the totals
        // block draws it where the row would have been. See RULE_FIELD.
        case 'rule':
          return '';
        case 'product_names':
          return listOf((row) => localOf(row, 'product_name') ?? row?.product_name);
        case 'product_categories':
          return listOf((row) => localOf(row, 'category') ?? row?.category);
        case 'product_qty_list':
          return listOf((row) => {
            const quantity = thousandSeparator(num(row?.qty));
            return blank(row?.unit) ? quantity : `${quantity} ${row.unit}`;
          });
        case 'product_bag_list':
          return listOf((row) => (num(row?.bag) ? thousandSeparator(num(row.bag)) : ''));
        case 'product_serials':
          return listOf((row) => row?.serial_no);
        case 'vr_date': {
          const raw = basic?.vr_date;
          return raw ? formatAppDate(raw) || dayjs(raw).format(appDayjsFormat()) : '';
        }
        // ⚠️ THE THREE COMPACT PAIRS -- a number and its own date on one line.
        // They read the SAME keys the separate fields do, so the two can never
        // disagree, and the date comes through `value()` like any other field,
        // so it is the app's one date format. Offered beside the separate
        // fields, never in place of them.
        case 'invoice_no_date':
          return onOneLine(value('vr_no'), value('vr_date'));
        case 'memo_no_date':
          return onOneLine(value('manual_voucher_no'), value('manual_voucher_date'));
        case 'challan_no_date':
          return onOneLine(value('manual_challan_no'), value('manual_challan_date'));
        case 'printed_at':
          return dayjs().format(`${appDayjsFormat()} hh:mm A`);
        // The day the bill is made, date and no hour: the hour is what
        // printed_at is for, and a paper carrying both would say the same thing
        // twice. See the note beside bill_date in HOTEL_BILL_FIELDS.
        case 'bill_date':
          return dayjs().format(appDayjsFormat());
        // The legacy "Party Name (Bangla)" field. On a local-language paper it
        // prints the Unicode local name the books now hold; a database with
        // only the old Bijoy column keeps printing that instead.
        case 'bangla_name':
          return String(localOf(basic, 'party_name') ?? basic?.bangla_name ?? '');
        case 'branch_name': {
          const branchNode = data?.branch;
          const localBranch = branchNode?.name_local;
          const localPaper = template?.language === 'local' || getCurrentLanguage() !== 'en';
          return String(localPaper && localBranch ? localBranch : (branchNode?.name ?? basic?.branch_name ?? ''));
        }
        case 'branch_address':
          return String(data?.branch?.address ?? basic?.branch_address ?? '');
        case 'mobile':
        case 'driver_mobile':
          return blank(basic?.[key]) ? '' : formatMobile(basic[key], mobileFormat);
        case 'vehicle_no':
          // A registration number is in capitals on the plate, so it belongs in
          // capitals on the paper that quotes it -- this is the line somebody at
          // a gate reads against the lorry in front of them, and a number that
          // does not match the plate character for character is one they have to
          // stop and puzzle over.
          //
          // Settled here rather than at entry: what is stored is whatever the
          // typist's caps-lock happened to be, across every sale already in the
          // books. Correcting it on the way to the paper fixes the old ones too,
          // and does not quietly rewrite a column the accounts may match on.
          //
          // Through the same plate() the line columns use, so a sheet carrying
          // this field in its header and in its table cannot print the one
          // lorry two ways.
          return plate(basic?.vehicle_no);
        case 'truck_fare':
          // NULL and 0 are different answers here. Nobody agreeing a fare
          // leaves the line blank -- which in a boxed pad is a rule for the
          // gate to write on -- while a fare of nothing prints as a figure.
          // thousandSeparator turns 0 into a dash, so it is not asked.
          return blank(basic?.truck_fare)
            ? ''
            : thousandSeparator(num(basic.truck_fare)) || '0';
        case 'line_count':
          return String(totals.line_count);
        case 'amount_words': {
          // ⚠️ An invoice spells its NET -- after the installment charge, the
          // other charges and the discount -- and only its own adapter knows
          // that figure, so it sends the words ready-made. Spelling the lines
          // here printed 19,460 in words under a Net of 21,350. A challan or an
          // order sends none and spells the sum of its lines, as before.
          //
          // ⚠️ THE FIGURE IS SPELLED HERE where the catalogue names one, so the
          // branch's money format applies to a ready-made string an adapter or a
          // sample sent. `from` resolves through the flat catalogue map, so a
          // paper with no such figure (a challan, an order) falls through below.
          const spelled = fieldFormat('amount_words');
          const figure = num(basic?.[spelled?.from ?? '']);
          if (spelled?.from && figure) return numberToWords(figure);

          if (!blank(basic?.amount_words)) return String(basic.amount_words);
          return totals.total_amount ? numberToWords(totals.total_amount) : '';
        }
        default: {
          // A total, if the key names one -- total_qty and total_bag as before,
          // and total_received or any other numeric column of the table.
          const total = totalOf(key);
          if (total !== null) return thousandSeparator(total);

          // ⚠️ BOTH BRANCHES WROTE THIS DEFAULT AND EACH KNEW HALF THE ANSWER.
          // One separated any field the catalogue calls numeric; the other
          // routed everything through declared(), whose fallback is String()
          // and separates nothing. Taken alone, the second prints an order's
          // rate as 2600000 in the head of a paper whose table beneath it says
          // 26,00,000; the first prints a hotel bill's date and its amount in
          // words as raw values.
          //
          // The catalogue's own format goes first, and it runs BEFORE the blank
          // check on purpose: a `words` field reads its figure from another key
          // and would be skipped for having nothing under its own.
          if (fieldFormat(key)?.format) return declared(key, basic?.[key], basic);

          const raw = basic?.[key];

          if (blank(raw)) return '';

          // A figure the voucher carries rather than one worked out here --
          // an order's rate, its quantity, its amount.
          return isNumericField(key) ? thousandSeparator(num(raw)) : String(raw);
        }
      }
    };

    /**
     * A heading as it should read on THIS document.
     *
     * A title, a label or a column heading may name a field in braces --
     * "{order_type_label} Details" -- and gets this voucher's answer to that
     * field in its place. It exists because ONE saved layout serves papers that
     * are not all called the same thing: the order sheet is a purchase order as
     * often as a sales one, and a heading fixed at "Sales Details" over a
     * supplier's name prints a lie on half of them.
     *
     * Any field the paper can print is a token, so this is not three special
     * words -- "Order {order_number}" heads a sheet with its own number.
     *
     * ⚠️ A token this voucher has no answer for takes itself out of the line
     * rather than reaching a customer as its own braces, and the space it
     * leaves goes with it. That is what makes the tokens safe to put in a
     * DEFAULT: a challan's own layout naming none of them is unaffected, and a
     * server too old to send the labels prints "Details" rather than
     * "{order_type_label} Details".
     */
    const caption = (text: string | undefined, fallback = ''): string => {
      const raw = text ?? fallback;
      if (!raw.includes('{')) return raw;

      return raw
        .replace(/\{\s*([a-z0-9_]+)\s*\}/gi, (_match, key: string) => value(key))
        .replace(/\s{2,}/g, ' ')
        .trim();
    };

    /** One cell of the product table -- see paperCellText. */
    const localPaper = template?.language === 'local' || getCurrentLanguage() !== 'en';
    const cell = (row: any, index: number, key: string): string =>
      paperCellText(row, index, key, template?.docType, localPaper);
    /**
     * The LINES a cell holds, where it holds lines rather than a value.
     *
     * A ledger row is a whole voucher: several products, each with its own
     * quantity, rate and amount, printed one under the other inside one cell.
     * That is what makes the report readable, and it is the one thing a table
     * of single values cannot say -- so the adapter hands those columns over as
     * an array of ready strings and this is where they become lines.
     *
     * Returns null for every other column, so strings and numbers alike go
     * through `cell` exactly as they did before. Blank entries are dropped: an
     * empty line box would step the row up and down the page for nothing, and
     * the same rule already governs a column's subField.
     */

    /* -------------------------------------------------------------- */
    /* Bands                                                          */
    /* -------------------------------------------------------------- */

    const InfoBlock: React.FC<{ band: InfoBand }> = ({ band }) => {
      // Worked out before anything is drawn: a band whose every field is empty
      // and hidden must take its own margin away with it, not leave a gap.
      const visible = band.items.filter(
        (item) => !(item.hideIfEmpty && blank(value(item.field))),
      );
      if (!visible.length) return null;

      const label = (item: InfoItem) => caption(item.label, fieldName(item.field));

      if (band.layout === 'inline') {
        return (
          <div className="mb-2 flex flex-wrap gap-x-6 gap-y-1">
            {visible.map((item, index) => (
              <span key={`${item.field}-${index}`}>
                <b>{label(item)}:</b> {value(item.field) || ' '}
              </span>
            ))}
          </div>
        );
      }

      return (
        <div
          className="mb-2 grid gap-x-6"
          style={{
            gridTemplateColumns: `repeat(${band.columns}, minmax(0, 1fr))`,
            // Zero leaves boxed rows sharing an edge, so the block reads as one
            // ruled table; anything above it separates them into the distinct
            // boxes a pad from the press prints.
            rowGap: `${band.rowGap}mm`,
          }}
        >
          {visible.map((item, index) => (
            <div
              key={`${item.field}-${index}`}
              className={
                'flex min-w-0 items-baseline gap-2 ' +
                (band.boxed ? 'border border-gray-800 px-2' : '')
              }
              // The depth of the row, stated rather than left to a utility
              // class, because this is the one measurement a tenant sets
              // against a printed pad with a ruler.
              style={{
                paddingTop: `${band.rowPadding}mm`,
                paddingBottom: `${band.rowPadding}mm`,
              }}
            >
              {/* A stated width, not the width of the word.
                  Left to size itself, every label is as wide as its own text,
                  so the colons walk down the page in a ragged line and each
                  value starts somewhere different -- the first thing anybody
                  notices about a pad that was not printed by a press. A long
                  label wraps to a second line inside its column rather than
                  pushing the value out of the shared one. */}
              <span
                className="shrink-0 font-semibold"
                style={{ width: `${band.labelWidth}em` }}
              >
                {label(item)}
              </span>
              <span className="shrink-0">:</span>
              {/* The rule under the value is what makes a boxed pad a pad: a
                  field nobody filled leaves a line to write on by hand. */}
              <span
                className={
                  'min-w-0 flex-1 wrap-break-word ' +
                  (band.boxed ? '' : 'border-b border-dotted border-gray-400')
                }
              >
                {value(item.field) || ' '}
              </span>
            </div>
          ))}
        </div>
      );
    };

    const TitleBlock: React.FC<{ band: TitleBand }> = ({ band }) => (
      <div className={`mb-2 ${alignClass[band.align]}`}>
        <span
          className={
            'font-bold ' + (band.underline ? 'border-b-2 border-gray-900 pb-0.5' : '')
          }
          style={{ fontSize: `${template.fontSize * band.scale}px` }}
        >
          {caption(band.text)}
        </span>
      </div>
    );

    const TotalsBlock: React.FC<{ band: TotalsBand }> = ({ band }) => {
      /**
       * ⚠️ NOUGHT COUNTS AS EMPTY HERE, and only here.
       *
       * A money field formats 0 as a dash, which is not blank -- so
       * `hideIfEmpty` never hid one, and a bill with no discount printed
       * "Discount : —" under every stay. The line then invites the question
       * every time, and the answer is always "none was given".
       *
       * Kept to the totals: an info field showing a real nought -- nights,
       * children, a serial -- means nought and must print.
       */
      const nothing = (field: string) =>
        blank(value(field)) || (isNumericField(field) && num(basic?.[field]) === 0);

      /**
       * A line that comes to the same figure as another one, and is therefore
       * saying nothing. See InfoItem.hideIfEqualTo -- "Gross 3,600 / Net Amount
       * 3,600" on an undiscounted bill sends the reader hunting for a
       * difference that is not there.
       */
      // ⚠️ Compared as PRINTED, not as stored. A bill of 3,018.75 rounds to
      // 3,019 and its net is 3,019 exactly -- two different numbers that reach
      // the paper as one, so comparing the stored figures left "Gross 3,019 /
      // Net Amount 3,019" sitting there being the same line twice. What matters
      // is whether the reader is being shown the same thing.
      const repeats = (item: (typeof band.items)[number]) =>
        !!item.hideIfEqualTo && value(item.field) === value(item.hideIfEqualTo);

      /**
       * ⚠️ A RULE IS NEVER HIDDEN. Every other line here can be dropped for
       * having nothing to say -- a nought, or the same figure as the line above
       * it -- but a rule the tenant placed on the paper is not stating a figure,
       * and a filter written for figures would take it away without a word.
       */
      const isRule = (item: (typeof band.items)[number]) => item.field === RULE_FIELD;

      /**
       * A line that stands on its own, before any condition on another line.
       */
      const stands = (item: (typeof band.items)[number]) =>
        isRule(item) || (!(item.hideIfEmpty && nothing(item.field)) && !repeats(item));

      /**
       * ⚠️ AND THEN THE LINES THAT DEPEND ON OTHER LINES.
       *
       * See InfoItem.hideUnlessShown -- "Net Tk." that only prints where
       * "Previous Due Tk." did. The test is made against the OTHER LINE'S OWN
       * VERDICT, not against the voucher, so it answers the question the tenant
       * is asking: did that line reach the paper?
       *
       * Resolved by walking the chain, because the line it names may itself be
       * waiting on a third. The seen-set stops the walk: a pair naming each
       * other is two controls away in the designer, and without it the print
       * would hang rather than come out wrong.
       *
       * A name that is on no line of this paper is satisfied -- the tenant took
       * that line away deliberately, and dropping this one behind their back
       * would take away a figure they never asked to lose.
       */
      const prints = (item: (typeof band.items)[number], seen = new Set<string>()): boolean => {
        if (!stands(item)) return false;

        const needs = item.hideUnlessShown;
        if (!needs || seen.has(item.field)) return true;

        seen.add(item.field);
        const other = band.items.find((one) => one.field === needs);

        return !other || prints(other, seen);
      };

      const visible = band.items.filter((item) => prints(item));
      if (!visible.length) return null;

      /**
       * The footing, measured against the TABLE'S OWN COLUMNS.
       *
       *   value  -- exactly the last column, so the colon lands on that
       *             column's left rule and the figures stand under the money
       *             they foot;
       *   label  -- as wide as the longest word in it and no wider, so a rule
       *             across the footing starts where the reading does;
       *   the rest of the width is empty and carries no rule -- a line running
       *             out to the left margin points at nothing.
       *
       * ⚠️ The value column is read from the table band rather than guessed, so
       * a tenant who drags a column wider drags the footing with it. Without
       * this the block was
       * `min-w-[45%]` floated right, which put a wide figure onto two lines the
       * moment a bill ran to six digits -- the one thing that must never happen
       * to an amount.
       */
      const footedTo = (() => {
        const table = template.bands.find(
          (one): one is TableBand => one.type === 'table' && one.show,
        );

        const columns = table?.columns ?? [];

        // Under three columns there is no "last but two" to measure a label
        // against, and the old floated block is the better answer.
        if (columns.length < 3) return null;

        const raw = columns.map((column) => Math.max(3, num(column.width) || 10));
        const total = raw.reduce((sum, width) => sum + width, 0) || 1;
        const share = (width: number) => (width / total) * 100;

        const value = share(raw[raw.length - 1]);

        // ⚠️ THE LABELS ARE MEASURED, not given a share of the table. Handed a
        // column of its own -- Rate and Amount's width, say -- the block began
        // wherever those columns happened to begin, with a stretch of empty
        // paper between the rule's left end and the first letter under it. The
        // widest word decides instead, so the footing is as narrow as the words
        // in it and the rule starts where the reading does.
        //
        // `ch` is the width of a nought in the paper's own face, which is what
        // these labels are mostly made of; the extra rem is the gap before the
        // colon. Both survive the print stylesheet's font size, which a figure
        // in pixels would not.
        const widest = Math.max(
          8,
          ...visible
            // A rule has no label to measure, and "Line" is not one of the words
            // this column is being sized for.
            .filter((item) => !isRule(item))
            .map((item) => caption(item.label, fieldName(item.field)).length),
        );

        return {
          value: `${value.toFixed(3)}%`,
          label: `calc(${widest}ch + 1rem)`,
        };
      })();

      const side =
        band.align === 'left'
          ? 'justify-start'
          : band.align === 'center'
            ? 'justify-center'
            : 'justify-end';

      /**
       * Across one line instead of down four.
       *
       * ⚠️ Wrapping, not scrolling off the paper: six totals on a narrow sheet
       * run onto a second line rather than past the margin, which is the one
       * thing that cannot be allowed to happen to a figure.
       *
       * The label stays bold and the figure bolder, as in the stacked form --
       * the difference is the arrangement, not the reading.
       */
      /**
       * Each total in a box of its own, side by side across the page: the
       * label small above, the figure large below. A rule has nothing to
       * separate here -- the boxes already are separate -- so it is left out.
       */
      if (band.layout === 'boxes') {
        const boxes = visible.filter((item) => !isRule(item));
        return (
          <div
            className="mb-3 mt-1 grid border border-gray-800"
            style={{ gridTemplateColumns: `repeat(${boxes.length}, minmax(0, 1fr))` }}
          >
            {boxes.map((item, index) => (
              <div
                key={`${item.field}-${index}`}
                className={'px-2 py-1.5 text-center ' + (index > 0 ? 'border-l border-gray-800' : '')}
              >
                <div className="text-[0.75em] uppercase tracking-wide text-gray-600">
                  {caption(item.label, fieldName(item.field))}
                </div>
                <div className="text-[1.2em] font-bold">{value(item.field)}</div>
              </div>
            ))}
          </div>
        );
      }

      if (band.layout === 'inline') {
        return (
          <div className={`mb-2 flex flex-wrap gap-x-6 gap-y-1 ${side}`}>
            {visible.map((item, index) =>
              // Across one line a rule has nothing to rule off, so it stands up
              // instead: what it separates is still told apart, and a blank
              // space with a label on it is not printed.
              isRule(item) ? (
                <span
                  key={`${item.field}-${index}`}
                  aria-hidden
                  className={
                    item.ruleStyle === 'dashed'
                      ? 'border-l border-dashed border-gray-400'
                      : 'border-l border-gray-800'
                  }
                  style={{
                    marginLeft: `${item.ruleSpaceAbove ?? RULE_SPACE}px`,
                    marginRight: `${item.ruleSpaceBelow ?? RULE_SPACE}px`,
                  }}
                />
              ) : (
                <span key={`${item.field}-${index}`}>
                  <b>{caption(item.label, fieldName(item.field))}:</b>{' '}
                  <b>{value(item.field)}</b>
                </span>
              ),
            )}
          </div>
        );
      }

      // Footed to the table's last column where there is a table to foot to;
      // otherwise the old floated block, which is right for a paper that has
      // no line items at all.
      return (
        <div className={'mb-2 flex ' + side}>
          {/* ⚠️ table-fixed, and it is the whole reason the widths hold. Under
              the default auto layout a colgroup is a SUGGESTION: the first
              column here is empty, so the browser gave it no width at all and
              let the labels -- and the rule across them -- stretch back to the
              left margin, exactly what the widths were written to prevent. The
              product table above is fixed for the same reason. */}
          <table className={footedTo ? 'w-full table-fixed' : 'min-w-[45%]'}>
            {footedTo ? (
              <colgroup>
                {/* Empty, and it carries no rule: the footing starts where the
                    labels start, not at the left margin. */}
                <col />
                <col style={{ width: footedTo.label }} />
                <col style={{ width: '1.2em' }} />
                <col style={{ width: footedTo.value }} />
              </colgroup>
            ) : null}
            <tbody>
              {visible.map((item, index) => {
                // ⚠️ A line of its own, drawn across the same columns the sums
                // are ruled across: the empty column on the left stays empty,
                // exactly as it does for ruleAbove below. Its two gaps are the
                // only thing that tells it apart from a plain gap in the block.
                if (isRule(item)) {
                  return (
                    <tr key={`${item.field}-${index}`}>
                      {footedTo ? <td /> : null}
                      <td
                        colSpan={3}
                        style={{
                          paddingTop: `${item.ruleSpaceAbove ?? RULE_SPACE}px`,
                          paddingBottom: `${item.ruleSpaceBelow ?? RULE_SPACE}px`,
                        }}
                      >
                        <div
                          className={
                            item.ruleStyle === 'dashed'
                              ? 'border-t border-dashed border-gray-400'
                              : 'border-t border-gray-800'
                          }
                        />
                      </td>
                    </tr>
                  );
                }

                // A rule where a sum happens -- above the gross, the net and
                // the balance.
                //
                // ⚠️ Its OWN ROW, not a border on the cells. Drawn on the cells
                // it could not be given margins: the line sat hard against the
                // figure, and the tenant had no way to take it off the paper or
                // to open a gap above it. As a row it is the same line the
                // standalone "Line" draws, so it carries the same three knobs --
                // and the margins default to nought rather than RULE_SPACE, so
                // every paper already saved prints exactly as it did.
                //
                // Still never on the first line drawn, where it would only
                // underline the table above.
                const ruled = item.ruleAbove && index > 0;

                return (
                  <React.Fragment key={`${item.field}-${index}`}>
                    {ruled ? (
                      <tr>
                        {footedTo ? <td /> : null}
                        <td
                          colSpan={3}
                          style={{
                            paddingTop: `${item.ruleSpaceAbove ?? 0}px`,
                            paddingBottom: `${item.ruleSpaceBelow ?? 0}px`,
                          }}
                        >
                          <div
                            className={
                              item.ruleStyle === 'dashed'
                                ? 'border-t border-dashed border-gray-400'
                                : 'border-t border-gray-800'
                            }
                          />
                        </td>
                      </tr>
                    ) : null}
                    <tr>
                      {footedTo ? <td /> : null}
                      <td className="pr-3 text-right font-semibold">
                        {caption(item.label, fieldName(item.field))}
                      </td>
                      <td className="pr-1 text-right">:</td>
                      <td
                        className={
                          'font-bold ' +
                          (isNumericField(item.field) ? 'text-right' : 'text-left')
                        }
                      >
                        {value(item.field)}
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    };

    const NotesBlock: React.FC<{ band: NotesBand }> = ({ band }) => {
      // Resolved before the blank check, not after: a note made of nothing but
      // a token this voucher cannot answer has nothing left to say, and should
      // take its box away with it rather than rule an empty one.
      const text = caption(band.text);
      if (blank(text)) return null;
      return (
        <div
          className={
            `mb-2 whitespace-pre-wrap ${alignClass[band.align]} ` +
            (band.boxed ? 'border border-gray-800 p-2' : '')
          }
          style={{ fontSize: `${Math.max(8, template.fontSize - 2)}px` }}
        >
          {text}
        </div>
      );
    };

    const InstallmentBlock: React.FC<{ band: InstallmentBand }> = ({ band }) => {
      const rows = Array.isArray(data?.installments) ? data.installments : [];
      if (!rows.length) return null;

      // Reorder, resize, realign -- see InstallmentBand's own comment for why
      // this is a TableColumn[] restricted to three fields rather than a
      // mechanism of its own. Falls back to the standard order if a very old
      // saved layout somehow reaches the renderer with none, though
      // normalizeTemplate never lets that through in practice.
      const columns = band.columns?.length ? band.columns : DEFAULT_INSTALLMENT_COLUMNS;
      const widths = columnWidths(columns);

      // The row-independent facts a column can print, by field. Unlike
      // TableBlock's `cell()` this never reads FIELD_CATALOG -- the three
      // fields here are not in any catalogue, because they name a row of
      // `data.installments`, not a row of `data.basic` or `data.products`.
      const cellValue = (column: TableColumn, row: any, index: number) => {
        if (column.field === 'sl') return index + 1;
        if (column.field === 'due_date') {
          return dayjs(row?.due_date).isValid() ? dayjs(row.due_date).format(appDayjsFormat()) : '';
        }
        if (column.field === 'amount') return thousandSeparator(num(row?.amount));
        return '';
      };

      const border = band.bordered ? 'border border-gray-800' : '';

      return (
        <div className={`mb-2 ${border}`} style={{ width: `${band.width}%` }}>
          {band.title ? (
            <h2 className="w-full border-b border-gray-800 px-2 py-0.5 text-center text-[0.9em] font-semibold">
              {band.title}
            </h2>
          ) : null}
          <table className="w-full table-fixed">
            <colgroup>
              {columns.map((column, index) => (
                <col key={column.field} style={{ width: widths[index] }} />
              ))}
            </colgroup>
            <thead>
              <tr className="border-b border-gray-800 text-[0.85em] font-semibold">
                {columns.map((column) => (
                  <th
                    key={column.field}
                    className={`px-2 py-0.5 ${alignClass[column.align ?? 'left']}`}
                  >
                    {column.label || fieldName(column.field)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row: any, index: number) => (
                <tr key={index} className="border-b border-gray-300 last:border-b-0">
                  {columns.map((column) => (
                    <td
                      key={column.field}
                      className={`px-2 py-0.5 ${alignClass[column.align ?? 'left']} ${
                        column.field === 'amount' ? 'font-medium' : ''
                      }`}
                    >
                      {cellValue(column, row, index)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    };

    /**
     * The order's products, each with what has been delivered of it. See
     * OrderItemsBand. Delivered over the order is bold with an asterisk, not
     * red: the sheet is printed in black and photocopied.
     */
    const OrderItemsBlock: React.FC<{ band: OrderItemsBand }> = ({ band }) => {
      const rows = Array.isArray(data?.order_items) ? data.order_items : [];
      if (!rows.length) return null;

      const columns = band.columns;
      const widths = columnWidths(columns);
      const over = (row: any) => num(row?.delivered) - num(row?.ordered) >= 0.005;
      const anyOver = rows.some(over);
      const money = (n: number) => thousandSeparator(n);

      const cellValue = (column: TableColumn, row: any, index: number) => {
        switch (column.field) {
          case 'sl':
            return index + 1;
          case 'product_name':
          case 'unit':
            return localOf(row, column.field) ?? row?.[column.field] ?? '';
          case 'delivered':
            return `${money(num(row?.delivered))}${over(row) ? ' *' : ''}`;
          case 'ordered':
          case 'remaining':
          case 'rate':
          case 'amount':
            return money(num(row?.[column.field]));
          default:
            return '';
        }
      };

      const cellBorder = band.bordered ? 'border border-gray-800' : 'border-b border-gray-300';
      // Neighbouring columns sharing a Group heading print under one cell.
      const groupRuns: { group: string; start: number; count: number }[] = [];
      columns.forEach((column, index) => {
        const group = column.group ?? '';
        const last = groupRuns[groupRuns.length - 1];
        if (last && group && last.group === group) last.count += 1;
        else groupRuns.push({ group, start: index, count: 1 });
      });
      const inGroup = columns.map((column) => Boolean(column.group));
      const total = rows.reduce((sum: number, row: any) => sum + num(row?.amount), 0);
      const amountAt = columns.findIndex((column) => column.field === 'amount');

      return (
        <div style={{ width: `${band.width}%` }}>
          {band.title ? (
            <h2 className="mb-1 text-center text-[1.1em] font-bold">{caption(band.title, '')}</h2>
          ) : null}
          <table className="w-full table-fixed border-collapse">
            <colgroup>
              {columns.map((column, index) => (
                <col key={column.field} style={{ width: widths[index] }} />
              ))}
            </colgroup>
            <thead>
              {groupRuns.some((run) => run.group) ? (
                <tr className="font-semibold">
                  {groupRuns.map((run) =>
                    run.group ? (
                      <th
                        key={`g-${run.start}`}
                        colSpan={run.count}
                        className={`${cellBorder} px-1.5 py-1 text-center`}
                      >
                        {caption(run.group, run.group)}
                      </th>
                    ) : null,
                  )}
                </tr>
              ) : null}
              <tr className="font-semibold">
                {columns.map((column, index) =>
                  inGroup[index] ? null : (
                  <th
                    rowSpan={groupRuns.some((run) => run.group) ? 2 : 1}
                    key={column.field}
                    className={`${cellBorder} px-1.5 py-1 ${alignClass[column.align ?? 'left']}`}
                  >
                    {caption(column.label, fieldName(column.field))}
                  </th>
                  ),
                )}
              </tr>
              {groupRuns.some((run) => run.group) ? (
                <tr className="font-semibold">
                  {columns.map((column, index) =>
                    inGroup[index] ? (
                      <th
                        key={`s-${column.field}`}
                        className={`${cellBorder} px-1.5 py-1 ${alignClass[column.align ?? 'left']}`}
                      >
                        {caption(column.label, fieldName(column.field))}
                      </th>
                    ) : null,
                  )}
                </tr>
              ) : null}
            </thead>
            <tbody>
              {rows.map((row: any, index: number) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td
                      key={column.field}
                      className={`${cellBorder} px-1.5 py-0.5 ${alignClass[column.align ?? 'left']} ${
                        column.field === 'delivered' && over(row) ? 'font-bold' : ''
                      }`}
                    >
                      {cellValue(column, row, index)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {band.totalRow && amountAt >= 0 ? (
              <tfoot>
                <tr className="font-bold">
                  {amountAt > 0 ? (
                    <td colSpan={amountAt} className={`${cellBorder} px-1.5 py-1 text-right`}>
                      Total
                    </td>
                  ) : null}
                  <td className={`${cellBorder} px-1.5 py-1 text-right`}>{money(total)}</td>
                  {columns.length - amountAt - 1 > 0 ? (
                    <td colSpan={columns.length - amountAt - 1} className={cellBorder} />
                  ) : null}
                </tr>
              </tfoot>
            ) : null}
          </table>
          {anyOver ? (
            <div className="mt-1 text-[0.85em] font-semibold">* Delivered more than ordered.</div>
          ) : null}
        </div>
      );
    };

    /**
     * Blank paper of a stated height.
     *
     * `shrink-0` matters: the page is a flex column, and without it a gap put
     * on a full page would be squeezed to nothing by the rows around it -- the
     * one thing a spacer must never do is give its space back.
     */
    const SpacerBlock: React.FC<{ band: SpacerBand }> = ({ band }) => (
      <div className="shrink-0" style={{ height: `${band.height}mm` }}>
        {band.rule ? (
          <div className="h-full w-full border-b border-dashed border-gray-400" />
        ) : null}
      </div>
    );

    const SignatureBlock: React.FC<{ band: SignatureBand }> = ({ band }) => {
      if (!band.items.length) return null;

      // Spread across the sheet with `justify-between` only where there is
      // more than one column to spread -- that is what puts "Received By"
      // at the left edge and "Authorized By" at the right on a challan.
      // ONE column stretched by the same rule (a lone `flex-1` child still
      // fills its row regardless of `justify-content`) sat centred across
      // the whole page under a single line reading "Authorized Signature".
      // A bill with one signature is signed at the foot, on the right, the
      // way the bespoke Sales/Purchase Invoice components this system
      // replaced always drew it -- so a single column drops `flex-1` (its
      // own width, from the text-fit rule above, not the row's) and the row
      // becomes `justify-end` to put it there.
      const multi = band.items.length > 1;

      return (
        // Top-aligned, so the rules agree even where one column's label runs to
        // two lines. Bottom-aligning them let the tallest column push its own
        // rule up, and three signature lines sat at two heights on one sheet.
        <div
          className={`flex items-start gap-8 ${multi ? 'justify-between' : 'justify-end'}`}
          style={{ marginTop: `${band.space}px` }}
        >
          {band.items.map((item, index) => {
            const name = item.field ? value(item.field) : '';

            return (
              <div key={`${item.label}-${index}`} className={multi ? 'flex-1 text-center' : 'text-center'}>
                {/* Nothing above the rule -- that is what somebody signs on,
                    and the room to do it is the space this band carries on its
                    top. Under it goes who signed and in what capacity, which is
                    the order the paper is read in: the signature first, then
                    the name that explains it.

                    A column with no name prints no line for one. Reserving a
                    blank there would keep every label level with its
                    neighbours', but it also puts a gap under rules that are
                    waiting to be signed by hand -- and a "Receiver Signature"
                    hanging a line below its own rule reads as a mistake on the
                    paper. The rules stay level either way, which is the
                    alignment that shows; the labels sit where their own column
                    puts them. */}
                {/* ⚠️ SIZED TO THE TEXT, not to 4/5 of the column. `flex-1`
                    above stretches a single-item band's one column to the
                    band's whole width, and 4/5 OF THAT is most of the page --
                    correct-looking beside two or three neighbours, absurd
                    alone under "Authorized Signature". `w-fit` makes the rule
                    exactly as long as the wider of the name printed above it
                    and the label under it; `min-w-[110px]` is the floor a
                    short name or label would otherwise fall under -- the same
                    figure the bespoke invoice components this system replaced
                    always drew their own signature line at. */}
                <div className="mx-auto w-fit min-w-[110px] max-w-full border-t border-gray-800 px-2 pt-0.5">
                  {name ? <div>{name}</div> : null}
                  <div>{caption(item.label)}</div>
                </div>
              </div>
            );
          })}
        </div>
      );
    };

    const TableBlock: React.FC<{
      band: TableBand;
      pageRows: any[];
      /** Every row of the table across all pages, so a column that happens to be
          empty on this page but filled on another is not dropped mid-paper. */
      allRows: any[];
      startIndex: number;
      fillers: number;
      /** Off on later pages when the template says not to repeat the headings. */
      withHeader: boolean;
      /** The footing row, on the last page only -- a total per page is not one. */
      withTotal: boolean;
    }> = ({ band, pageRows, allRows, startIndex, fillers, withHeader, withTotal }) => {
      const templateColumns = band.columns.length
        ? band.columns
        : ([{ field: 'product_name', width: 100, align: 'left' }] as TableColumn[]);

      // ⚠️ An optional line column that NO line on this paper carries is left
      // out entirely -- no empty heading, no empty cell. This is what keeps a
      // bill of products without measurement or packaging printing exactly as
      // it always did, while one that does carry them shows the columns. Asked
      // over ALL rows, not just this page, so the columns cannot appear on one
      // page and vanish on the next. A template saved before these fields
      // existed names none of them, so it is untouched.
      // The value a column is judged by: the combined Meas. cell is carried by
      // the measured FIGURE, which is what the data holds -- the row has no
      // `measurement_qty_unit` key of its own, so asking for that name would
      // drop the column on every paper.
      const optionalLineFields = new Map<string, string>([
        ['measurement_qty', 'measurement_qty'],
        ['measurement_unit', 'measurement_unit'],
        ['measurement_qty_unit', 'measurement_qty'],
        ['packaging_text', 'packaging_text'],
        // The Group Report's twelve month slots: a slot the range does not
        // reach is blank on every row and is left off the paper.
        ...GROUP_REPORT_MONTH_KEYS.map((key): [string, string] => [key, key]),
      ]);
      const columns = templateColumns.filter((column) => {
        // ⚠️ A COLUMN THE LAYOUT NAMED IS NOT OURS TO WITHDRAW. The hide below
        // is for a paper nobody has drawn -- the built-in default, where an
        // all-blank "Meas." or "Packaging" column is noise. Where a tenant put
        // the column on their own sheet, a this-month's-empty bill must draw it
        // (blank cells and all) rather than silently delete it; see
        // TableColumn.explicit, set on read from a saved layout.
        if (column.explicit) return true;

        // A paper may name more such columns in `basic.__hide_empty` -- the
        // Business Summary's twelve month columns, of which a three-month run
        // fills three. Kept off the explicit rule above on purpose: a saved
        // layout names all twelve and must still drop the unused ones.
        const hideEmpty: string[] = Array.isArray((basic as any)?.__hide_empty) ? (basic as any).__hide_empty : [];
        const source =
          optionalLineFields.get(column.field) ?? (hideEmpty.includes(column.field) ? column.field : undefined);
        if (!source) return true;

        return allRows.some((row) => {
          const value = row?.[source];
          return value !== null && value !== undefined && String(value).trim() !== '';
        });
      });

      const widths = columnWidths(columns);
      // Order papers: unticked still draws a light single rule under each
      // row, like the Order Items band (owner, 9 Dec 2026).
      const border = band.bordered
        ? 'border border-gray-800'
        : template.docType === 'sales_order' || template.docType === 'order_transaction'
          ? 'border-b border-gray-300'
          : '';
      // The two report papers whose cells stack one line per product -- see
      // LEDGER_LINE_LIST_FIELDS and the rules drawn in each row below.
      const isLedgerPaper =
        template.docType === 'sales_ledger' || template.docType === 'purchase_ledger';

      /**
       * The footing row.
       *
       * ⚠️ IT FOOTS WHAT THE PAPER KNOWS A TOTAL FOR, never every column of
       * numbers. `totals` above holds the ones that mean something -- and one
       * of them, total_due, is deliberately NOT the sum of its column, because
       * a running balance added up counts every earlier delivery again. A rate
       * column has no total at all and gets a blank cell rather than the sum of
       * six identical prices.
       *
       * The label takes the columns before the first figure, so it has room to
       * be read: on an order sheet that is Sl, Invoice, Date and Vehicle, and
       * "Grand Total" sits at the right-hand end of them, directly against the
       * first number it is totalling.
       */
      const footOf = (field: string): string | null => {
        // ⚠️ A COLUMN OF LINES FOOTS ITS SCALAR TWIN. A ledger row prints one
        // figure per product line -- three quantities down the cell -- while
        // what the column comes to is one figure per voucher, kept on the row
        // beside the lines rather than drawn. So `qty_lines` foots with
        // `total_qty`, and the row under the table agrees with the figures above
        // it instead of standing empty beside them.
        //
        // Only a key the map already holds resolves, so a `rate_lines` column
        // still gets a blank cell rather than the sum of six identical rates --
        // which is the whole point of that map.
        const figure =
          totals[`total_${field}`] ?? totals[`total_${field.replace(/_lines$/, '')}`];

        if (figure === undefined) return null;
        // The wage sheet's Total row: the app's thousandSeparator, like its lines.
        // Hours and the rate read to two places, days keep a half day; money follows the branch.
        if (template.docType === 'salary_wage_sheet' || template.docType === 'salary_wage_summary') {
          // Zero prints as a dash, like every cell of the sheet.
          return Number(figure) ? Number(figure).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '-';
        }
        return fieldFormat(field)?.format === 'count' ? countText(figure) : thousandSeparator(figure);
      };

      const firstFigure = columns.findIndex((column) => footOf(column.field) !== null);

      const footRow =
        firstFigure < 0 ? null : (
          <tr className="avoid-break font-bold">
            <td
              colSpan={Math.max(1, firstFigure)}
              className={`${border} px-1 py-0.5 text-right`}
            >
              {caption(band.totalRowLabel) || 'Grand Total'}
            </td>

            {columns.slice(Math.max(1, firstFigure)).map((column, index) => (
              <td
                key={`foot-${column.field}-${index}`}
                className={`${border} px-1 py-0.5 ${alignClass[column.align ?? 'left']}`}
              >
                <Turned on={column.verticalText}>{footOf(column.field) ?? ''}</Turned>
              </td>
            ))}
          </tr>
        );

      const grouped = columns.some((column) => Boolean(column.group));
      const groupRuns: { group: string; start: number; count: number }[] = [];
      columns.forEach((column, index) => {
        const group = column.group ?? '';
        const last = groupRuns[groupRuns.length - 1];
        if (group && last && last.group === group) last.count += 1;
        else groupRuns.push({ group, start: index, count: 1 });
      });
      const headCell = (column: TableColumn, index: number, rowSpan: number) => (
        <th
          key={`${column.field}-${index}`}
          rowSpan={rowSpan > 1 ? rowSpan : undefined}
          className={`${border} px-1 py-1 font-semibold ${column.vertical ? 'text-center' : alignClass[column.align ?? 'left']}`}
          style={column.vertical ? { verticalAlign: 'bottom' } : undefined}
        >
          {column.vertical ? (
            <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', whiteSpace: 'nowrap', display: 'inline-block' }}>
              {caption(column.label, fieldName(column.field))}
            </span>
          ) : ['order_list', 'sales_ledger', 'purchase_ledger'].includes(String(template.docType)) ? (
            // The papers whose screen follows them: a heading names every fact
            // stacked in its cells -- "Order No.|Order Rate|Order Date" is three
            // lines, as on the screen (paperScreenColumns.tsx).
            headingLines(caption(column.label, fieldName(column.field))).map((line, lineIndex) => (
              <span key={lineIndex} className="block">
                {line}
              </span>
            ))
          ) : (
            caption(column.label, fieldName(column.field))
          )}
        </th>
      );

      const table = (
        <table className="mb-2 w-full table-fixed border-collapse">
          <colgroup>
            {widths.map((width, index) => (
              <col key={index} style={{ width }} />
            ))}
          </colgroup>
          {withHeader ? (
            <thead>
              {/* Group headings over runs of columns, where the layout names any. */}
              {grouped ? (
                <tr>
                  {groupRuns.map((run, runIndex) =>
                    run.group ? (
                      <th key={`g-${runIndex}`} colSpan={run.count} className={`${border} px-1 py-1 text-center font-semibold`}>
                        {caption(run.group, run.group)}
                      </th>
                    ) : (
                      headCell(columns[run.start], run.start, 2)
                    ),
                  )}
                </tr>
              ) : null}
              <tr>
                {columns.map((column, index) =>
                  grouped && !column.group ? null : headCell(column, index, 1),
                )}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {pageRows.map((row, rowIndex) => {
              /**
               * A GROUP HEADING -- the brand, or the category, that the rows
               * beneath it belong to.
               *
               * ⚠️ A ROW OF ITS OWN, ONE CELL ACROSS THE TABLE, and it comes
               * from the DATA rather than from a setting here: the report is
               * grouped by brand and category on the screen already (a branch
               * turns that on at Edit Branch -> "Stock: Brand->Category->Item"),
               * and the adapter hands those heading rows through instead of
               * dropping them. So a branch that lists its stock straight gets no
               * headings on the paper either, with nothing to configure twice.
               *
               * Left and bold, no figures: there is nothing to align and nothing
               * to add up. The Grand Total row is NOT among these -- the table's
               * own foot prints it, and a second one would count everything
               * twice.
               *
               * ⚠️ AND IT STEPS IN BY `__depth`. A brand heading stands at the
               * margin and its category under it one step in, so the nesting the
               * report is grouped by is visible at a glance -- the same fact the
               * category heading spells out in words ("ATI" + arrow + "Tiles").
               * The step is the SAME for every paper: a heading that carries no
               * depth sits where headings have always sat.
               */
              const heading = String(row?.__heading ?? '').trim();
              if (heading) {
                const depth = Math.max(0, Number(row?.__depth) || 0);
                return (
                  <tr key={row?.id ?? rowIndex} className="avoid-break">
                    <td
                      colSpan={columns.length}
                      className={`${border} px-1 py-0.5 font-bold`}
                      style={depth ? { paddingLeft: 4 + depth * 14 } : undefined}
                    >
                      {heading}
                    </td>
                  </tr>
                );
              }

              /**
               * A money row -- a receipt or a payment against this order, not a
               * delivery.
               *
               * ⚠️ IT HAS NOTHING TO PUT IN THE DELIVERY COLUMNS. No lorry, no
               * quantity, no rate, no invoice value: four cells of dashes with
               * the account name squeezed into the first of them. Merged into
               * one cell they read as what they are -- "City Bank Bank-SME", or
               * "Cash".
               *
               * A delivery row always answers 0 to `received` unless it carries
               * a freight charge, and then it has a quantity and a value too --
               * so the two cannot be mistaken for each other.
               */
              const isMoneyRow =
                num(row?.received) > 0 && !num(row?.qty) && !num(row?.amount);

              // Only the run of delivery columns is merged, wherever the branch
              // put them: the invoice number, the date, the money and the due
              // are still that row's own and stay in their own cells.
              const mergeFrom = isMoneyRow
                ? columns.findIndex((column) => MONEY_ROW_MERGE_FIELDS.includes(column.field))
                : -1;

              let mergeTo = mergeFrom;

              while (
                mergeTo >= 0 &&
                mergeTo + 1 < columns.length &&
                MONEY_ROW_MERGE_FIELDS.includes(columns[mergeTo + 1].field)
              ) {
                mergeTo += 1;
              }

              // `__bold`: a subtotal or total line a statement carries among its
              // rows (Trial Balance, Profit & Loss, Balance Sheet, Cash Flow).
              return (
              <tr key={row?.id ?? rowIndex} className={row?.__bold ? 'avoid-break font-bold' : 'avoid-break'}>
                {columns.map((column, index) => {
                  // Swallowed by the merged cell to their left.
                  if (mergeFrom >= 0 && index > mergeFrom && index <= mergeTo) {
                    return null;
                  }

                  if (index === mergeFrom) {
                    return (
                      <td
                        key={`${column.field}-${index}`}
                        colSpan={mergeTo - mergeFrom + 1}
                        // Left, not centred: the name is words, and words in a
                        // table of figures read from the left edge like every
                        // other piece of text on the paper.
                        className={`${border} px-1 py-0.5 align-middle text-left`}
                      >
                        {String(row?.vehicle_no ?? '').trim() || '-'}
                      </td>
                    );
                  }

                  /**
                   * The second line, where a column asks for one.
                   *
                   * ⚠️ Drawn only when the row HAS something to say. An empty
                   * sub-line still occupies a line box, and a table where some
                   * rows carry one and some do not would step up and down the
                   * page for nothing.
                   *
                   * ⚠️ READ AT THE SIZE OF THE LINE ABOVE IT. It was 0.80em --
                   * a note on the line above, which is what the room line this
                   * was built for is, and what a voucher's DATE under its
                   * number is not: the date is half of what the cell says.
                   * Owner's ruling, 2026-09-29, for every paper. A column that
                   * wants its second line quiet again would need an option of
                   * its own; there is none.
                   */
                  // Everything the cell says, worked out once for the paper and the screen alike.
                  const {
                    subLines,
                    composed,
                    stacked,
                    ruledLines,
                    ledgerProductCount,
                    singleItem,
                    singleItemFigure,
                  } = paperCellParts(row, startIndex + rowIndex, column, template?.docType, localPaper);

                  // ⚠️ The rate column only, and only where it disagrees with
                  // the order. Marked in the paper's own black -- bold, with an
                  // asterisk -- and not in colour (see offRate).
                  const marked = column.field === 'price' && offRate(row);
                  // Colour and bold per line, as the layout set them.
                  const lineClasses = composed ? paperLineClasses(row, column) : null;
                  // A multi-line list column's lines, by position.
                  const listClasses = !composed && ruledLines ? listLineClasses(column, ruledLines) : null;

                  return (
                    <td
                      key={`${column.field}-${index}`}
                      // ⚠️ Middle, not top. A row is as tall as its tallest
                      // cell -- and one column carries two lines, the room and
                      // what it was let as -- so the figures beside it hung
                      // from the top of a box twice their height, reading as
                      // though they belonged to the line above.
                      //
                      // ⚠️ Top, though, where the cell holds a LIST. A voucher's
                      // products are a block that starts at the row's top edge,
                      // and the one figure beside them -- the balance, say --
                      // centred against a block of six lines reads as belonging
                      // to whichever line it happens to sit level with.
                      //
                      // A column that sets `valign` overrides both, because a
                      // rule about a cell's shape cannot tell a figure beside
                      // two lines from one beside six, and the tenant can.
                      className={
                        `${border} px-1 py-0.5 ${column.valign ? valignClass[column.valign] : stacked && !singleItemFigure ? 'align-top' : 'align-middle'} ${alignClass[column.align ?? 'left']} ` +
                        (marked ? 'font-bold' : '')
                      }
                    >
                      <Turned on={column.verticalText}>
                      {ruledLines
                        ? ruledLines.map((line, lineIndex) => {
                            // null is a stand-in line -- the account or the note
                            // a neighbouring cell carries and this one has not.
                            const spacer = line === null;
                            const ruled =
                              ledgerProductCount > 0 && !singleItem && lineIndex < ruledLines.length - 1;

                            return (
                              <div
                                key={lineIndex}
                                className={
                                  `leading-snug${spacer ? ' invisible' : ''}` +
                                  (ruled ? ' -mx-1 border-b border-gray-800 px-1' : '') +
                                  (lineClasses && ruledLines === composed && lineClasses[lineIndex] ? ` ${lineClasses[lineIndex]}` : '') +
                                  (listClasses?.[lineIndex] ? ` ${listClasses[lineIndex]}` : '')
                                }
                              >
                                {spacer ? '\u00a0' : line}
                              </div>
                            );
                          })
                        : composed
                          ? lineClasses
                            ? composed.map((part, at) => (
                                <span key={at} className={lineClasses[at] || undefined}>
                                  {at ? ' ' : ''}
                                  {part}
                                </span>
                              ))
                            : composed.join(' ')
                          : cell(row, startIndex + rowIndex, column.field)}
                      {marked ? ' *' : ''}

                      {subLines.map((sub, subIndex) => (
                        <div key={subIndex} className="leading-snug">
                          {column.subInBrackets ? `(${sub})` : sub}
                        </div>
                      ))}
                      </Turned>
                    </td>
                  );
                })}
              </tr>
              );
            })}

            {/* Empty ruled lines under the last product, so a short challan
                still fills its table and nobody can write a line in after it
                has been signed. */}
            {Array.from({ length: fillers }).map((_, fillerIndex) => (
              <tr key={`filler-${fillerIndex}`}>
                {columns.map((column, index) => (
                  <td
                    key={`${column.field}-${index}`}
                    className={`${border} px-1 py-0.5`}
                  >
                    &nbsp;
                  </td>
                ))}
              </tr>
            ))}

            {withTotal ? footRow : null}
          </tbody>
        </table>
      );

      /**
       * What the asterisks in the rate column mean.
       *
       * Under the table and on the LAST page only, beside the grand total --
       * where a footnote belongs, and where it is read once rather than on
       * every sheet of a long order.
       *
       * Printed only when something is actually marked. A note explaining a
       * mark nobody can find is a reader hunting an error that is not there.
       */
      const rateNote =
        withTotal && rows.some(offRate) ? (
          <div className="mb-2 text-[0.85em] font-semibold">
            * Rate differs from the order rate ({thousandSeparator(agreedRate)}).
          </div>
        ) : null;

      if (!rateNote) return table;

      return (
        <>
          {table}
          {rateNote}
        </>
      );
    };

    /* -------------------------------------------------------------- */
    /* Pages                                                          */
    /* -------------------------------------------------------------- */

    const tableBand = template.bands.find(
      (item): item is TableBand => item.type === 'table',
    );
    const tableIndex = tableBand ? template.bands.indexOf(tableBand) : -1;

    const shown = template.bands.filter((item) => item.show);

    // Everything above the table repeats on every page -- a second sheet
    // without the party's name on it is not a document anybody can act on.
    // Everything below it prints once, at the end, because a total or a
    // signature repeated per page is a total repeated per page.
    const isRepeated = (band: Band) =>
      tableIndex < 0 || template.bands.indexOf(band) < tableIndex;

    const repeatedBands = shown.filter((band) => band.type !== 'table' && isRepeated(band));
    const closingBands = shown.filter((band) => band.type !== 'table' && !isRepeated(band));
    const printTable = Boolean(tableBand && tableBand.show);

    /**
     * Unit Fittings' two-sided paper: the default columns in one table, the
     * buyer's change columns (plus Item and Rate, so a changed line can be read
     * against what it replaced) in the other. Used only when the band asks for
     * it; every other paper keeps its single table.
     */
    // With splitColumns saved, each table has its own set (`columns` = first,
    // `splitColumns` = second). An older layout without it splits one set.
    const splitColumns = (band: TableBand, side: 'defaults' | 'changes') =>
      band.splitColumns?.length
        ? side === 'changes' ? band.splitColumns : band.columns
        : unitFittingsColumns(band.columns, side);

    /**
     * Whether the foot should stamp the sheet with the time it was printed.
     *
     * Only when the paper does not already say a date somewhere of its own.
     * A challan carrying its invoice date at the top and a printer's timestamp
     * an inch below reads as two dates that disagree, and whoever files it has
     * to work out which one the document is about -- which is exactly the
     * complaint the order sheet drew before its timestamp was taken off.
     */
    const printsADateAlready = shown.some(
      (band) =>
        (band.type === 'info' || band.type === 'totals') &&
        band.items.some((item) => item.field === 'vr_date' || item.field === 'printed_at'),
    );

    const pages = printTable
      ? chunkRows(rows, template.rowsPerPage)
      : [[] as any[]];

    const renderBand = (band: Band) => {
      switch (band.type) {
        case 'header':
          return <PadPrinting key={band.id} branch={data?.branch ?? undefined} />;
        case 'title':
          return <TitleBlock key={band.id} band={band} />;
        case 'info':
          return <InfoBlock key={band.id} band={band} />;
        case 'totals':
          return <TotalsBlock key={band.id} band={band} />;
        case 'notes':
          return <NotesBlock key={band.id} band={band} />;
        case 'signature':
          return <SignatureBlock key={band.id} band={band} />;
        case 'installments':
          return <InstallmentBlock key={band.id} band={band as InstallmentBand} />;
        case 'order_items':
          return <OrderItemsBlock key={band.id} band={band as OrderItemsBand} />;
        case 'spacer':
          return <SpacerBlock key={band.id} band={band} />;
        default:
          return null;
      }
    };

    let consumed = 0;

    // No background of its own, here or on the pages below.
    //
    // A document is printed onto paper that is already the colour it is, so a
    // fill painted underneath it can only be wrong -- white no less than any
    // other colour: a browser asked to print backgrounds lays toner over the
    // whole sheet for nothing, and on screen a white page painted by the
    // renderer hid where the sheet actually ended. The designer's preview
    // paints the white sheet behind this instead, which is where a sheet of
    // paper belongs.
    return (
      <div ref={rootRef} className="print-root text-black">
        <PrintStyles orientation={template.orientation} pageSize={template.pageSize} />

        {/*
          This document's own side margins, and nothing else's.

          PrintStyles states the page for some forty reports at once, and its
          numbers must not move -- a challan that could edit the shared sheet
          would move every report in the app with it. So the shared rules stand
          and these two are overridden here, after them, for the pages this
          component draws.

          Both halves are needed. `@page` is where the printer is told to start,
          and `.print-page`'s padding is the gap drawn inside that; leaving
          either standing would add itself to whatever the tenant typed, and the
          number on screen would stop being the number on the ruler. So the
          horizontal `@page` margin goes to zero and the whole distance is the
          padding -- measured from the edge of the sheet, which is what somebody
          setting a margin means. The vertical margins are left exactly as they
          were, because the foot is pinned against them.

          A printer still has an edge it physically cannot reach, and will quietly
          hold anything smaller than that at its own minimum.
        */}
        <style>
          {`
            @media print {
              @page { margin-left: 0; margin-right: 0; }
              .print-page {
                padding-left: ${template.marginLeft}mm !important;
                padding-right: ${template.marginRight}mm !important;
              }
            }
          `}
        </style>

        {pages.map((pageRows, pageIndex) => {
          const startIndex = consumed;
          consumed += pageRows.length;
          const isLast = pageIndex === pages.length - 1;

          return (
            <div
              key={pageIndex}
              className={
                'print-page relative flex flex-col text-black ' +
                (pageIndex < pages.length - 1 ? 'page-break ' : '') +
                // Only in the designer. On screen the print stylesheet is
                // asleep, so without this a two-page challan previews as one
                // long sheet and there is no way to judge a rows-per-page
                // setting by looking at it.
                (preview && !isLast
                  ? 'mb-5 border-b-2 border-dashed border-gray-300 pb-3 '
                  : '')
              }
              style={{
                fontSize: `${template.fontSize}px`,
                ...(preview
                  ? {
                      minHeight: PREVIEW_PAGE_HEIGHT[template.pageSize ?? 'a4'][template.orientation],
                      // On screen the print stylesheet is asleep, so the margins
                      // have to be drawn here or the preview would show the text
                      // running to the edge of a sheet it will not run to.
                      paddingLeft: `${template.marginLeft}mm`,
                      paddingRight: `${template.marginRight}mm`,
                    }
                  : {}),
              }}
            >
              {preview ? (
                <span className="pointer-events-none absolute right-3 top-2 select-none text-[10px] uppercase tracking-widest text-gray-300">
                  Sample
                </span>
              ) : null}

              {/* The order's product list is read once, not per page. */}
              {repeatedBands
                .filter((band) => band.type !== 'order_items' || pageIndex === 0)
                .map(renderBand)}

              {printTable && tableBand ? (
                tableBand.splitSides ? (
                  <>
                    {tableBand.splitFirstTitle ? (
                      <div className="mb-1 mt-2 font-semibold">{tableBand.splitFirstTitle}</div>
                    ) : null}
                    <TableBlock
                      band={{ ...tableBand, splitSides: false, columns: splitColumns(tableBand, 'defaults') }}
                      pageRows={pageRows.filter((row) => row.__extra !== true)}
                      allRows={rows.filter((row) => row.__extra !== true)}
                      startIndex={startIndex}
                      fillers={isLast ? tableBand.fillerRows : 0}
                      withHeader={pageIndex === 0 || tableBand.repeatHeader}
                      // The defaults are the whole list; their value is the
                      // totals band's or the change table's to state, not a
                      // second Grand Total under them.
                      withTotal={false}
                    />

                    {tableBand.splitSecondTitle ? (
                      <div className="mb-1 mt-4 font-semibold">{tableBand.splitSecondTitle}</div>
                    ) : null}
                    <TableBlock
                      band={{ ...tableBand, splitSides: false, columns: splitColumns(tableBand, 'changes') }}
                      pageRows={pageRows.filter((row) => row.__changed)}
                      allRows={rows.filter((row) => row.__changed)}
                      startIndex={0}
                      fillers={0}
                      withHeader={pageIndex === 0 || tableBand.repeatHeader}
                      withTotal={isLast && tableBand.totalRow}
                    />
                  </>
                ) : (
                  <TableBlock
                    band={tableBand}
                    pageRows={pageRows}
                    allRows={rows}
                    startIndex={startIndex}
                    // Filler lines belong under the last product, not under every
                    // page's worth of them.
                    fillers={isLast ? tableBand.fillerRows : 0}
                    withHeader={pageIndex === 0 || tableBand.repeatHeader}
                    // Once, under the last product. A total repeated at the foot
                    // of every page is a total repeated per page.
                    withTotal={isLast && tableBand.totalRow}
                  />
                )
              ) : null}

              {isLast ? closingBands.map(renderBand) : null}

              {template.showFooter ? (
                /* ⚠️ PINNED WHEN THE PAPER DID NOT CUT ITS OWN PAGES (Rows 0): the
                   whole report is one block and the browser breaks the sheets, so
                   a line left in the flow printed once, right under the last row
                   on the last sheet. Pinned, it stands at the foot of every sheet
                   -- CashBookPrint's rule. A numbered run keeps the in-flow line,
                   held at each sheet's foot by mt-auto, and says which page. */
                <PrintFooter
                  fixed={pages.length === 1 && !preview}
                  page={pages.length === 1 && !preview ? undefined : pageIndex + 1}
                  total={pages.length === 1 && !preview ? undefined : pages.length}
                  fontSize={template.fontSize}
                  hidePrintedAt={printsADateAlready}
                />
              ) : (
                <div className="mt-auto" />
              )}
            </div>
          );
        })}
      </div>
    );
  },
);

DocumentPrint.displayName = 'DocumentPrint';

export default DocumentPrint;
