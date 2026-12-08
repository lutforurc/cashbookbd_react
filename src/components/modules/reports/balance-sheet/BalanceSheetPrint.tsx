import PadPrinting from "../../../utils/utils-functions/PadPrinting";
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from "../../../utils/utils-functions/PrintStyles";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import ReportNotes, { NoteRef } from "../../../utils/utils-functions/ReportNotes";
import {
  balanceSheetNoteIndex,
  buildBalanceSheetNotes,
  reportGroupLabel,
  reportSectionLabel,
  stockMoved,
} from "./balanceSheetNotes";
import { rl } from '../../../../i18n/reportLabel';
import type { DocumentData } from "../../../utils/print-designer/DocumentPrint";

type ColumnAmounts = {
  opening: number;
  movement: number;
  closing: number;
};

type BalanceSheetItem = {
  name?: string;
  balance?: number;
};

type BalanceSheetGroup = {
  group_name?: string;
  is_contra?: boolean;
  total?: number;
  opening?: number;
  movement?: number;
  closing?: number;
  items?: BalanceSheetItem[];
};

export type BalanceSheetPrintProps = {
  /**
   * Which layout goes to paper: the statement (sections, indents, ruled
   * totals, Opening and Closing) or the worksheet (six money columns, Dr and
   * Cr, a serial). Follows whatever the screen is showing.
   */
  view?: "statement" | "worksheet";
  branchName: string;
  startDate: string;
  endDate: string;
  rowsPerPage?: number;
  fontSize?: number;
  assets: BalanceSheetGroup[];
  liabilities: BalanceSheetGroup[];
  equity: BalanceSheetGroup[];
  /** The chart's level-2 grouping. Absent from an older server; see buildLines. */
  sections?: {
    assets?: BalanceSheetSection[];
    liabilities?: BalanceSheetSection[];
    equity?: BalanceSheetSection[];
  };
  /**
   * The period's write-offs at cost, for note 9. Null means the figure was not
   * read (or read over another scope) and the note is left out -- it is never
   * taken for a zero. The screen hands over the same figure it shows, so the
   * printed note and the on-screen note cannot differ.
   */
  productOut?: number | null;
  /** Goods received without a purchase in the same period, for the same note. */
  productIn?: number | null;
  totals: {
    assets: number;
    liabilities: number;
    equity: number;
    liabilitiesAndEquity: number;
    difference: number;
    assetsColumns?: ColumnAmounts;
    liabilitiesColumns?: ColumnAmounts;
    equityColumns?: ColumnAmounts;
  };
};

/**
 * One line of the printed sheet. The balance sheet reads as a single running
 * table -- the way the trial balance prints -- so the section headings and the
 * section totals travel in the same list as the accounts and break across
 * pages with them.
 *
 * `side` is which column the money stands in: assets are debits, liabilities
 * and equity are credits. That is what makes the Grand Total's two figures
 * agree when the sheet balances.
 */
type PrintLine =
  | { kind: "section"; label: string }
  | { kind: "subsection"; label: string }
  | { kind: "item"; serial: number; name: string; side: Side; amounts: ColumnAmounts }
  | { kind: "subtotal"; label: string; side: Side; amounts: ColumnAmounts; indent?: boolean }
  | { kind: "total"; label: string; side: Side; amounts: ColumnAmounts };

type Side = "debit" | "credit";

const toNum = (value: any) => {
  const parsed = Number(typeof value === "string" ? value.replace(/,/g, "") : value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatAmount = (amount: number | null) => {
  if (amount === null) return "-";

  const numericAmount = Number(amount || 0);
  if (numericAmount === 0) return "-";

  const formatted = thousandSeparator(Math.abs(numericAmount));

  return numericAmount < 0 ? `(${formatted})` : formatted;
};

/**
 * The stair the STATEMENT draws: a level-1 section at the margin, its level-2
 * group one step in, the level-3 groups under that another -- the same rule the
 * screen follows (level2Indent / level3Indent in sheetLines), one step
 * narrower, because print type is small and the page is narrow. A step that
 * reads as an indent at 14px on screen would be a gutter here.
 *
 * ⚠️ THE WORKSHEET DOES NOT USE EITHER. Its rows come off a serial number, so
 * the serial is the hierarchy: every name sits at the cell's own padding and
 * the eye reads down the column instead of down a stair. See the worksheet
 * rows below -- they carry px-2, the same padding the section band uses.
 */
const level2Indent = "pl-4";
const level3Indent = "pl-8";

const groupAmounts = (group: BalanceSheetGroup): ColumnAmounts => ({
  opening: toNum(group.opening),
  movement: toNum(group.movement),
  closing: toNum(group.closing ?? group.total),
});

const addAmounts = (left: ColumnAmounts, right: ColumnAmounts): ColumnAmounts => ({
  opening: left.opening + right.opening,
  movement: left.movement + right.movement,
  closing: left.closing + right.closing,
});

const chunkLines = (lines: PrintLine[], size: number): PrintLine[][] => {
  if (!Array.isArray(lines)) return [[]];
  // Zero is "All": one unbroken sheet.
  if (size <= 0) return [lines];

  const out: PrintLine[][] = [];
  for (let index = 0; index < lines.length; index += size) {
    out.push(lines.slice(index, index + size));
  }

  return out.length > 0 ? out : [[]];
};

type BalanceSheetSection = {
  name?: string;
  groups?: BalanceSheetGroup[];
  columns?: ColumnAmounts;
  total?: number | string;
  has_contra?: boolean;
  cost_columns?: ColumnAmounts;
  depreciation_columns?: ColumnAmounts;
};

const buildLines = (
  assets: BalanceSheetGroup[],
  liabilities: BalanceSheetGroup[],
  equity: BalanceSheetGroup[],
  sections: {
    assets?: BalanceSheetSection[];
    liabilities?: BalanceSheetSection[];
    equity?: BalanceSheetSection[];
  },
  sectionTotals: {
    assets: ColumnAmounts;
    liabilities: ColumnAmounts;
    equity: ColumnAmounts;
    liabilitiesAndEquity: ColumnAmounts;
  },
  productOut?: number | null,
  productIn?: number | null,
): PrintLine[] => {
  const lines: PrintLine[] = [];
  let serial = 0;

  // The same numbering the notes are written under, so a row's [n] is a note
  // that exists on this sheet -- see balanceSheetNoteIndex. The stock figures
  // decide whether the Closing Stock row carries the stock-movement note.
  const noteIndex = balanceSheetNoteIndex(sections, stockMoved(productOut, productIn));

  const pushSection = (
    title: string,
    groups: BalanceSheetGroup[],
    side: Side,
    totalLabel: string,
    totalAmounts: ColumnAmounts,
  ) => {
    if (groups.length === 0) return;

    lines.push({ kind: "section", label: title });

    groups.forEach((group) => {
      serial += 1;
      lines.push({
        kind: "item",
        serial,
        name: reportGroupLabel(group.group_name, noteIndex),
        side,
        amounts: groupAmounts(group),
      });
    });

    lines.push({ kind: "total", label: totalLabel, side, amounts: totalAmounts });
  };

  /**
   * One level-2 group of the chart.
   *
   * ⚠️ A section that deducts prints cost, less, net -- and does NOT also
   * list the contra group among the others. Two lines at the same level invite
   * the reader to add them, and adding depreciation to cost is the mistake this
   * layout exists to prevent. Same rule as the screen.
   */
  const pushSubSection = (section: BalanceSheetSection, side: Side) => {
    const groups = section.groups ?? [];
    const shown = section.has_contra ? groups.filter((g) => !g.is_contra) : groups;

    if (groups.length === 0) return;

    lines.push({ kind: "subsection", label: reportSectionLabel(section.name) });

    shown.forEach((group) => {
      serial += 1;
      lines.push({ kind: "item", serial, name: reportGroupLabel(group.group_name, noteIndex), side, amounts: groupAmounts(group) });
    });

    const zero = { opening: 0, movement: 0, closing: 0 };

    if (section.has_contra) {
      const dep = section.depreciation_columns ?? zero;

      lines.push({
        kind: "subtotal",
        label: rl("Less: Accumulated Depreciation"),
        side,
        indent: true,
        amounts: {
          opening: -1 * Number(dep.opening ?? 0),
          movement: -1 * Number(dep.movement ?? 0),
          closing: -1 * Number(dep.closing ?? 0),
        },
      });
      lines.push({ kind: "subtotal", label: `${rl("Net")} ${reportSectionLabel(section.name)}`, side, amounts: section.columns ?? zero });

      return;
    }

    lines.push({ kind: "subtotal", label: `${rl("Total")} ${reportSectionLabel(section.name)}`, side, amounts: section.columns ?? zero });
  };

  const pushSectioned = (
    title: string,
    list: BalanceSheetSection[],
    side: Side,
    totalLabel: string,
    totalAmounts: ColumnAmounts,
  ) => {
    if (list.length === 0) return;

    lines.push({ kind: "section", label: title });
    list.forEach((section) => pushSubSection(section, side));
    lines.push({ kind: "total", label: totalLabel, side, amounts: totalAmounts });
  };

  const hasSections =
    (sections.assets?.length ?? 0) > 0 ||
    (sections.liabilities?.length ?? 0) > 0 ||
    (sections.equity?.length ?? 0) > 0;

  if (hasSections) {
    pushSectioned("Assets", sections.assets ?? [], "debit", "Total Assets", sectionTotals.assets);
    pushSectioned("Liabilities", sections.liabilities ?? [], "credit", "Total Liabilities", sectionTotals.liabilities);
    pushSectioned("Equity", sections.equity ?? [], "credit", "Total Equity", sectionTotals.equity);
  } else {
    pushSection("Assets", assets, "debit", "Total Assets", sectionTotals.assets);
    pushSection("Liabilities", liabilities, "credit", "Liabilities Total", sectionTotals.liabilities);
    pushSection("Equity", equity, "credit", "Equity Total", sectionTotals.equity);
  }

  lines.push({
    kind: "total",
    label: rl("Total Liabilities & Equity"),
    side: "credit",
    amounts: sectionTotals.liabilitiesAndEquity,
  });

  return lines;
};

/**
 * One page of the statement layout: description, Opening, Closing. No serial,
 * no Dr / Cr, no grid -- a rule over each subtotal and a double rule under
 * each total carry the structure, the way a filed statement is set. Same
 * lines as the worksheet, so the two print the same figures.
 *
 * A figure is printed as it stands, not by its side: assets are debits and
 * liabilities credits, so every line is normally positive, and a bracketed one
 * is the exception the reader is meant to notice.
 */
const StatementTable = ({
  lines,
  isLastPage,
  fs,
  totalFs,
  openingDate,
  closingDate,
  difference,
}: {
  lines: PrintLine[];
  isLastPage: boolean;
  fs: number;
  totalFs: number;
  openingDate: string;
  closingDate: string;
  /** Null when the sheet balances; the row is then not printed at all. */
  difference: number | null;
}) => {
  const amount = "whitespace-nowrap text-right tabular-nums";
  const subtotalRule = "border-t border-gray-600";
  const totalRule = "border-t border-b-4 border-double border-gray-900";

  return (
    <table className="w-full border-collapse leading-tight">
      <colgroup>
        <col />
        <col style={{ width: "110px" }} />
        <col style={{ width: "110px" }} />
      </colgroup>
      <thead>
        <tr>
          <th className="pb-1" />
          <th style={{ fontSize: fs }} className="pb-1 pl-3 text-right align-bottom font-semibold">
            {rl("Opening")}
            <span className="block font-normal text-gray-600" style={{ fontSize: Math.max(fs - 2, 7) }}>
              {openingDate}
            </span>
          </th>
          <th style={{ fontSize: fs }} className="pb-1 pl-3 text-right align-bottom font-semibold">
            {rl("Closing")}
            <span className="block font-normal text-gray-600" style={{ fontSize: Math.max(fs - 2, 7) }}>
              {closingDate}
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.length > 0 ? (
          lines.map((line, index) => {
            if (line.kind === "section") {
              return (
                <tr key={`${rl(line.label)}-${index}`}>
                  <td colSpan={3} style={{ fontSize: fs + 2 }} className="pt-4 pb-0.5 font-bold">
                    {rl(line.label)}
                  </td>
                </tr>
              );
            }

            if (line.kind === "subsection") {
              return (
                <tr key={`${rl(line.label)}-${index}`}>
                  <td colSpan={3} style={{ fontSize: fs }} className={`pt-2 ${level2Indent} font-semibold`}>
                    {rl(line.label)}
                  </td>
                </tr>
              );
            }

            /* The level-2 subtotal, and the "Less:" line above it. The Less
               line is a deduction rather than a sum, so it sits with the
               accounts -- indented, plain, unruled -- and only the Net line
               that follows it is ruled. */
            if (line.kind === "subtotal") {
              const cellClass = line.indent
                ? `py-0.5 pl-3 ${amount}`
                : `${subtotalRule} pt-1 pb-1.5 pl-3 font-semibold ${amount}`;

              return (
                <tr key={`${rl(line.label)}-${index}`}>
                  <td
                    style={{ fontSize: fs }}
                    className={line.indent ? `py-0.5 ${level3Indent}` : `pt-1 pb-1.5 ${level2Indent} font-semibold`}
                  >
                    {rl(line.label)}
                  </td>
                  <td style={{ fontSize: totalFs }} className={cellClass}>
                    {formatAmount(line.amounts.opening)}
                  </td>
                  <td style={{ fontSize: totalFs }} className={cellClass}>
                    {formatAmount(line.amounts.closing)}
                  </td>
                </tr>
              );
            }

            if (line.kind === "total") {
              const cellClass = `${totalRule} pt-1 pb-0.5 pl-3 font-bold ${amount}`;

              return (
                <tr key={`${rl(line.label)}-${index}`}>
                  <td style={{ fontSize: fs }} className="pt-1 pb-0.5 font-bold">
                    {rl(line.label)}
                  </td>
                  <td style={{ fontSize: totalFs }} className={cellClass}>
                    {formatAmount(line.amounts.opening)}
                  </td>
                  <td style={{ fontSize: totalFs }} className={cellClass}>
                    {formatAmount(line.amounts.closing)}
                  </td>
                </tr>
              );
            }

            return (
              <tr key={`${rl(line.name)}-${line.serial}`}>
                <td style={{ fontSize: fs }} className={`py-0.5 ${level3Indent}`}>
                  {rl(line.name)}
                </td>
                <td style={{ fontSize: fs }} className={`py-0.5 pl-3 ${amount}`}>
                  {formatAmount(line.amounts.opening)}
                </td>
                <td style={{ fontSize: fs }} className={`py-0.5 pl-3 ${amount}`}>
                  {formatAmount(line.amounts.closing)}
                </td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td colSpan={3} className="px-3 py-6 text-center text-gray-500">
              {rl("No data found")}
            </td>
          </tr>
        )}
      </tbody>
      {/* The statement ends on Total Liabilities & Equity, which is its grand
          total; a second one would only repeat it. The difference line is the
          one thing that still needs saying when the two sides disagree. */}
      {isLastPage && difference !== null && (
        <tfoot>
          <tr className="font-semibold">
            <td style={{ fontSize: fs }} className="pt-2 text-right">
              {rl("Difference")}
            </td>
            <td colSpan={2} style={{ fontSize: totalFs }} className={`pt-2 pl-3 ${amount}`}>
              {formatAmount(difference)}
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
};

const BalanceSheetPrint = ({
  view = "worksheet",
  branchName,
  startDate,
  endDate,
  rowsPerPage,
  fontSize,
  assets,
  liabilities,
  equity,
  sections,
  productOut,
  productIn,
  totals,
}: BalanceSheetPrintProps) => {
  const fs = Number.isFinite(fontSize) ? Number(fontSize) : 12;
  const totalFs = Math.max(fs - 1, 8);
  const askedRows = Number(rowsPerPage);
  const isStatement = view === "statement";

  // Older callers passed closing figures only; the opening and movement
  // columns then print empty rather than wrong.
  const assetsColumns = totals.assetsColumns || { opening: 0, movement: 0, closing: totals.assets };
  const liabilitiesColumns =
    totals.liabilitiesColumns || { opening: 0, movement: 0, closing: totals.liabilities };
  const equityColumns = totals.equityColumns || { opening: 0, movement: 0, closing: totals.equity };
  const liabilitiesAndEquityColumns = addAmounts(liabilitiesColumns, equityColumns);

  const lines = buildLines(
    assets,
    liabilities,
    equity,
    sections ?? {},
    {
      assets: assetsColumns,
      liabilities: liabilitiesColumns,
      equity: equityColumns,
      liabilitiesAndEquity: liabilitiesAndEquityColumns,
    },
    productOut,
    productIn,
  );
  const pages = chunkLines(lines, askedRows > 0 ? askedRows : 0);
  const isUnbalanced = Math.abs(totals.difference) > 0.009;

  // The notes are a page of their own, and the page numbering counts it -- a
  // sheet whose footer says "page 1 of 1" over a two-page document is the kind
  // of thing that gets a stapled report handed back.
  const notes = buildBalanceSheetNotes(sections ?? {}, {
    asOn: endDate,
    productOut,
    productIn,
  });
  const totalPages = pages.length + (notes.length ? 1 : 0);

  /** The six money cells of one line: Opening, Movement and Closing, Dr then Cr. */
  const amountCells = (side: Side, amounts: ColumnAmounts, cellFs: number, bold: boolean) => {
    const cellClass = `border border-gray-900 px-1 py-0.5 text-right${bold ? " font-semibold" : ""}`;

    return (["opening", "movement", "closing"] as const).flatMap((column) => [
      <td key={`${column}-dr`} style={{ fontSize: cellFs }} className={cellClass}>
        {formatAmount(side === "debit" ? amounts[column] : null)}
      </td>,
      <td key={`${column}-cr`} style={{ fontSize: cellFs }} className={cellClass}>
        {formatAmount(side === "credit" ? amounts[column] : null)}
      </td>,
    ]);
  };

  return (
    <div className="bg-white text-gray-900 print-root p-8 text-sm">
      <PrintStyles />
      <style>{`
        @media print {
          .page-break { page-break-after: always; }
          .print-root { padding: 0 !important; }
          .print-page {
            padding: 8mm !important;
            min-height: var(--print-page-height);
            display: flex;
            flex-direction: column;
          }
        }
      `}</style>

      {pages.map((pageLines, pageIndex) => {
        const isLastPage = pageIndex === pages.length - 1;

        return (
          <div key={pageIndex} className="print-page">
            <PadPrinting />

            <div className="mt-3 text-center" style={{ fontSize: `${fs}px` }}>
              <h1 className="mt-3 font-bold" style={{ fontSize: `${fs + 10}px` }}>
                {rl("Balance Sheet")}
                {/* ⚠️ NOTE 1 HANGS ON THE SHEET'S OWN TITLE, which is the only
                    thing on the page it explains. Every other note is pointed at
                    by the row it explains — reportGroupLabel puts the number the
                    note is listed under after the group — while note 1 is the
                    basis of the whole sheet and belongs to no row. Without this
                    reference the notes listed from 1 while nothing on the sheet
                    pointed at 1, so a reader counting the references found one
                    missing. The Profit & Loss and the Trial Balance both hang
                    theirs here (ProfitLossReport's "TRADING ACCOUNT",
                    TrialBalanceLevel3Print's "Trial Balance"); this is the third
                    of the three. */}
                <NoteRef n={1} />
              </h1>
              <p>
                {rl("Period:")} {startDate} {rl("to")} {endDate}
              </p>
              <p>{rl("As at")}: {endDate}</p>
            </div>

            <div className="w-full overflow-hidden">
              {isStatement ? (
                <StatementTable
                  lines={pageLines}
                  isLastPage={isLastPage}
                  fs={fs}
                  totalFs={totalFs}
                  openingDate={startDate}
                  closingDate={endDate}
                  difference={isUnbalanced ? totals.difference : null}
                />
              ) : (
              <table className="w-full border-collapse leading-tight">
                <colgroup>
                  <col style={{ width: "40px" }} />
                  <col />
                  <col style={{ width: "78px" }} />
                  <col style={{ width: "78px" }} />
                  <col style={{ width: "78px" }} />
                  <col style={{ width: "78px" }} />
                  <col style={{ width: "78px" }} />
                  <col style={{ width: "78px" }} />
                </colgroup>
                <thead className="bg-gray-100">
                  <tr>
                    <th
                      rowSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-1 py-1 text-center"
                    >
                      {rl("Serial")}
                    </th>
                    <th
                      rowSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-left"
                    >
                      {rl("Description")}
                    </th>
                    <th
                      colSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-center"
                    >
                      {rl("Opening")}
                    </th>
                    <th
                      colSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-center"
                    >
                      {rl("Movement")}
                    </th>
                    <th
                      colSpan={2}
                      style={{ fontSize: fs }}
                      className="border border-gray-900 px-2 py-1 text-center"
                    >
                      {rl("Closing")}
                    </th>
                  </tr>
                  <tr>
                    {["Dr", "Cr", "Dr", "Cr", "Dr", "Cr"].map((label, index) => (
                      <th
                        key={`${label}-${index}`}
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-1 py-1 text-center"
                      >
                        {rl(label)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageLines.length > 0 ? (
                    pageLines.map((line, index) => {
                      if (line.kind === "section") {
                        return (
                          <tr key={`${rl(line.label)}-${index}`} className="bg-gray-100 font-semibold">
                            <td
                              colSpan={8}
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-1 text-left uppercase"
                            >
                              {rl(line.label)}
                            </td>
                          </tr>
                        );
                      }

                      if (line.kind === "subsection") {
                        return (
                          <tr key={`${rl(line.label)}-${index}`} className="bg-gray-50 font-medium">
                            <td
                              colSpan={8}
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-0.5 text-left"
                            >
                              {rl(line.label)}
                            </td>
                          </tr>
                        );
                      }

                      /* The level-2 subtotal, and the "Less:" line above it. */
                      if (line.kind === "subtotal") {
                        return (
                          <tr key={`${rl(line.label)}-${index}`} className={line.indent ? "" : "font-semibold"}>
                            {/* ⚠️ No left padding, and no wrapping.

                                The cell is right-aligned, so a left padding
                                cannot indent anything -- the text hugs the far
                                edge either way. All the old pl-12 did was take
                                48px off the width, which is what broke "Less:
                                Accumulated Depreciation" across two lines: a
                                label wrapped by padding that was drawing
                                nothing. The bold on the Net and Total lines is
                                what tells these two apart, as it already was.

                                nowrap on the indented line only. That one is a
                                fixed phrase this file writes itself, so it can
                                be held to one line safely. The Net and Total
                                labels are built from a section's name, which a
                                branch chooses -- forbidding those to wrap would
                                let one long name push the table wider than the
                                paper, trading a folded heading for a report
                                that no longer fits. */}
                            <td
                              colSpan={2}
                              style={{ fontSize: fs }}
                              className={`border border-gray-900 py-0.5 px-2 text-right${
                                line.indent ? " whitespace-nowrap" : ""
                              }`}
                            >
                              {rl(line.label)}
                            </td>
                            {amountCells(line.side, line.amounts, totalFs, !line.indent)}
                          </tr>
                        );
                      }

                      if (line.kind === "total") {
                        return (
                          <tr key={`${rl(line.label)}-${index}`} className="font-semibold">
                            <td
                              colSpan={2}
                              style={{ fontSize: fs }}
                              className="border border-gray-900 px-2 py-0.5 text-right"
                            >
                              {rl(line.label)}
                            </td>
                            {amountCells(line.side, line.amounts, totalFs, true)}
                          </tr>
                        );
                      }

                      return (
                        <tr key={`${rl(line.name)}-${line.serial}`}>
                          <td
                            style={{ fontSize: fs }}
                            className="border border-gray-900 px-1 py-0.5 text-center align-middle"
                          >
                            {line.serial}
                          </td>
                          <td
                            style={{ fontSize: fs }}
                            className="border border-gray-900 px-2 py-0.5 align-middle"
                          >
                            {rl(line.name)}
                          </td>
                          {amountCells(line.side, line.amounts, fs, false)}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                      >
                        {rl("No data found")}
                      </td>
                    </tr>
                  )}
                </tbody>
                {isLastPage && (
                  <tfoot>
                    <tr className="bg-gray-100 font-semibold">
                      <td
                        colSpan={2}
                        style={{ fontSize: fs }}
                        className="border border-gray-900 px-2 py-1 text-right"
                      >
                        {rl("Grand Total")}
                      </td>
                      {(["opening", "movement", "closing"] as const).flatMap((column) => [
                        <td
                          key={`grand-${column}-dr`}
                          style={{ fontSize: totalFs }}
                          className="border border-gray-900 px-1 py-1 text-right"
                        >
                          {formatAmount(assetsColumns[column])}
                        </td>,
                        <td
                          key={`grand-${column}-cr`}
                          style={{ fontSize: totalFs }}
                          className="border border-gray-900 px-1 py-1 text-right"
                        >
                          {formatAmount(liabilitiesAndEquityColumns[column])}
                        </td>,
                      ])}
                    </tr>
                    {isUnbalanced && (
                      <tr className="font-semibold">
                        <td
                          colSpan={2}
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-2 py-0.5 text-right"
                        >
                          {rl("Difference")}
                        </td>
                        <td
                          colSpan={6}
                          style={{ fontSize: totalFs }}
                          className="border border-gray-900 px-2 py-0.5 text-right"
                        >
                          {formatAmount(totals.difference)}
                        </td>
                      </tr>
                    )}
                  </tfoot>
                )}
              </table>
              )}
            </div>

            <PrintFooter page={pageIndex + 1} total={totalPages} fontSize={fs} />

            {!isLastPage && <div className="page-break" />}
          </div>
        );
      })}

      {/* The notes follow the sheet on a page of their own, so a two-sided
          print or an export to PDF keeps them off the figures. */}
      {notes.length > 0 && (
        <>
          <div className="page-break" />

          <div className="print-page">
            <PadPrinting />

            <div className="mb-3 mt-3 text-center" style={{ fontSize: `${fs}px` }}>
              {/* <p className="font-semibold">{branchName}</p> */}
              <p>{rl("As at")}: {endDate}</p>
            </div>

            <ReportNotes
              title={rl("Notes to the Balance Sheet")}
              notes={notes}
              fontSize={fs}
              variant="print"
            />

            <PrintFooter page={totalPages} total={totalPages} fontSize={fs} />
          </div>
        </>
      )}
    </div>
  );
};

/**
 * The same sheet as `balance_sheet` paper data (papers/balanceSheetPapers.ts),
 * from the very props this print takes and through the same buildLines: a
 * section or level-2 group is a heading row, a group a numbered row, a subtotal
 * or total a bold row ("Less:" stays plain). Every row carries both layouts'
 * figures -- Dr/Cr per column for the worksheet, Opening/Closing as they stand
 * for the statement. The worksheet's Grand Total is a last bold row on the
 * worksheet view only; the Difference follows when the sheet does not balance.
 */
export const toBalanceSheetDocumentData = (props: BalanceSheetPrintProps): DocumentData => {
  const { view = "worksheet", startDate, endDate, totals } = props;
  const assetsColumns = totals.assetsColumns || { opening: 0, movement: 0, closing: totals.assets };
  const liabilitiesColumns = totals.liabilitiesColumns || { opening: 0, movement: 0, closing: totals.liabilities };
  const equityColumns = totals.equityColumns || { opening: 0, movement: 0, closing: totals.equity };
  const liabilitiesAndEquityColumns = addAmounts(liabilitiesColumns, equityColumns);

  const lines = buildLines(
    props.assets,
    props.liabilities,
    props.equity,
    props.sections ?? {},
    { assets: assetsColumns, liabilities: liabilitiesColumns, equity: equityColumns, liabilitiesAndEquity: liabilitiesAndEquityColumns },
    props.productOut,
    props.productIn,
  );

  const figures = (side: Side | "both", amounts: ColumnAmounts, crAmounts: ColumnAmounts = amounts) => ({
    bs_opening_dr: formatAmount(side !== "credit" ? amounts.opening : null),
    bs_opening_cr: formatAmount(side !== "debit" ? crAmounts.opening : null),
    bs_movement_dr: formatAmount(side !== "credit" ? amounts.movement : null),
    bs_movement_cr: formatAmount(side !== "debit" ? crAmounts.movement : null),
    bs_closing_dr: formatAmount(side !== "credit" ? amounts.closing : null),
    bs_closing_cr: formatAmount(side !== "debit" ? crAmounts.closing : null),
    bs_opening: side === "both" ? "" : formatAmount(amounts.opening),
    bs_closing: side === "both" ? "" : formatAmount(amounts.closing),
  });

  const products: any[] = lines.map((line) => {
    if (line.kind === "section") return { __heading: rl(line.label) };
    if (line.kind === "subsection") return { __heading: rl(line.label), __depth: 1 };
    if (line.kind === "item") return { bs_sl: String(line.serial), bs_name: rl(line.name), ...figures(line.side, line.amounts) };
    return {
      bs_sl: "",
      bs_name: rl(line.label),
      ...figures(line.side, line.amounts),
      ...(line.kind === "subtotal" && line.indent ? {} : { __bold: true }),
    };
  });

  if (view !== "statement") {
    products.push({ bs_sl: "", bs_name: rl("Grand Total"), ...figures("both", assetsColumns, liabilitiesAndEquityColumns), __bold: true });
  }
  if (Math.abs(totals.difference) > 0.009) {
    products.push({ bs_sl: "", bs_name: rl("Difference"), bs_closing_cr: formatAmount(totals.difference), bs_closing: formatAmount(totals.difference), __bold: true });
  }

  const notes = buildBalanceSheetNotes(props.sections ?? {}, { asOn: endDate, productOut: props.productOut, productIn: props.productIn });

  return {
    basic: {
      report_period: `${startDate} ${rl("to")} ${endDate}`,
      as_on_date: endDate,
      branch_name: props.branchName,
      bs_opening_date: startDate,
      bs_closing_date: endDate,
      bs_notes: notes.length
        ? [rl("Notes to the Balance Sheet"), ...notes.map((note) => `${note.n}. ${note.title} ${note.body}`.trim())].join("\n")
        : "",
    },
    products,
  };
};

export default BalanceSheetPrint;
