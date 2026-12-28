import React, { useEffect, useState } from 'react';
import httpService from '../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../services/apiRoutes';
import { getCurrentLanguage } from '../../../i18n/currentLanguage';
import { SCREEN_LINE_COLORS, composeProduct, composedPattern, fieldName, normalizeTemplate } from './printTemplate';
import type { DocType, PrintTemplate, TableColumn } from './printTemplate';
import { paperCellParts, paperCellText, paperComposeWrite } from './DocumentPrint';
import { headingLines } from './papers/orderListPapers';

/**
 * A screen's table drawn from its saved paper (Paper Layout).
 *
 * ⚠️ THE PAPER'S OWN RULES, NOT A LOOKALIKE. Each paper column becomes one screen
 * column -- its heading (a `|` breaks it into lines), its share of the width,
 * its alignment -- and every cell is written by paperCellParts / paperCellText,
 * the very functions DocumentPrint draws the paper with: Own format patterns,
 * a ledger's one-line-per-product figures with their rules and stand-in lines,
 * the "Under it" lines. So what the tenant designs is what the screen shows.
 *
 * Used by the Order List and the Sales / Purchase Ledger. The screen keeps what
 * only a screen has -- a link on a line (the order number, the challan) and its
 * own trailing columns (voucher image, Action), which the caller appends.
 */

/** The branch's saved paper of this type, or null where none is saved or it could not be read. */
export const usePaperTemplate = (docType: DocType, branchId: unknown): PrintTemplate | null => {
  const [paper, setPaper] = useState<PrintTemplate | null>(null);

  useEffect(() => {
    let cancelled = false;
    httpService
      .get(`${API_PRINT_TEMPLATE_URL}/${docType}`, { params: { branch_id: branchId } })
      .then((res) => {
        const layout = res?.data?.data?.data?.layout ?? null;
        if (!cancelled) setPaper(layout ? normalizeTemplate(layout, docType) : null);
      })
      // Any failure leaves the screen as it was; the report is what they came for.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [docType, branchId]);

  return paper;
};

/**
 * The foot of a paper-drawn table: `label` across the columns before the first
 * one `totals` has a figure for, then each column's figure (blank where none),
 * then a blank cell for each of the screen's own trailing columns.
 */
export const paperFootRow = (
  paper: PrintTemplate,
  totals: Record<string, React.ReactNode>,
  label: React.ReactNode,
  trailing = 0,
): { label: React.ReactNode; colSpan?: number; className?: string }[] => {
  const columns = paperTableColumns(paper) ?? [];
  const first = columns.findIndex((column) => column.field in totals);
  const blanks = Array.from({ length: trailing }, () => ({ label: '' }));
  if (first < 0) return [{ label, colSpan: columns.length, className: 'text-left' }, ...blanks];
  return [
    ...(first > 0 ? [{ label, colSpan: first, className: 'text-right font-semibold' }] : []),
    ...columns.slice(first).map((column) => ({
      label: column.field in totals ? totals[column.field] : '',
      className: 'text-right font-semibold',
    })),
    ...blanks,
  ];
};

/** The paper's table columns, or null where it has none. */
export const paperTableColumns = (paper: PrintTemplate | null): TableColumn[] | null => {
  const table: any = paper?.bands.find((band: any) => band?.type === 'table' && band?.show !== false);
  return Array.isArray(table?.columns) && table.columns.length ? table.columns : null;
};

/**
 * The Table class a paper-drawn table wants: auto layout, so a column is never
 * narrower than its longest figure or date (the screen's type is larger than the
 * paper's, and a fixed layout broke "12,000" into "12,00" and "0"). The paper's
 * shares still guide how the rest of the width is spread.
 */
export const PAPER_TABLE_CLASS = 'lg:table-auto';

/** The width the paper's shares are laid over on the screen, before a wider page spreads them. */
const SCREEN_TABLE_PX = 1100;
const MIN_SCREEN_COLUMN_PX = 50;

const COLOR_CLASS = new Map(SCREEN_LINE_COLORS.map((color) => [color.key, color.className]));

/**
 * The colour of each written line of a composed cell, IN ORDER -- index for
 * index with what composeProduct writes -- from the column's per-pattern-line
 * colours (TableColumn.lineColors). Screen only: the paper never reads this.
 *
 * ⚠️ BY POSITION, NOT BY TEXT. Each pattern line is written out for the row on
 * its own (a list token gives several lines, an empty optional line none) and
 * its colour repeated for each line it gave. Matching by text painted Contract
 * Qty green because it read 40,000 like the green Order Qty under it.
 */
const lineColorList = (row: any, column: TableColumn): string[] | null => {
  const colors = column.lineColors;
  if (!colors?.some(Boolean)) return null;
  // The same split composeProduct makes of a [ ] stretch over several lines.
  const pattern = composedPattern(column).replace(/\[([^\[\]]*\n[^\[\]]*)\]/g, (_all, inner: string) =>
    inner
      .split('\n')
      .map((line) => (line.trim() ? `[${line}]` : line))
      .join('\n'),
  );
  const out: string[] = [];
  pattern.split('\n').forEach((line, index) => {
    const className = COLOR_CLASS.get(colors[index] ?? '') ?? '';
    const written = composeProduct(row, { ...column, pattern: line }, paperComposeWrite) ?? [];
    written.forEach(() => out.push(className));
  });
  return out;
};

const alignOf = (column: TableColumn) =>
  column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : 'text-left';

/** Where a cell's lines sit in a row taller than they are, as a flex column's justify. */
const justifyOf = (valign?: string) =>
  valign === 'top' ? 'justify-start' : valign === 'bottom' ? 'justify-end' : 'justify-center';

type Options = {
  /** The paper adapter's row for a screen row -- the same row the print gets. */
  rowOf: (data: any, index: number) => any;
  /** The number the `sl` column prints (the screen's own serial, which pages on the server). */
  serialOf?: (data: any, index: number) => number;
  /** A line that opens something on the screen (order number, challan): its handler, or undefined. */
  linkFor?: (data: any, row: any, line: string, column: TableColumn) => (() => void) | undefined;
  /**
   * A class for a line's text -- a Highlight Rule box on the notes, an order's
   * green figures -- or ''. `last` says the line is the cell's bottom one.
   */
  lineClass?: (data: any, row: any, line: string, column: TableColumn, last: boolean) => string;
};

export const paperToScreenColumns = (paper: PrintTemplate, options: Options): any[] => {
  const columns = paperTableColumns(paper) ?? [];
  const docType = paper.docType;
  const localPaper = paper.language === 'local' || getCurrentLanguage() !== 'en';
  const shares = columns.map((column) => Math.max(3, Number(column.width) || 10));
  const totalShare = shares.reduce((sum, share) => sum + share, 0) || 1;

  return columns.map((column, columnIndex) => {
    const align = alignOf(column);

    return {
      key: `paper_${columnIndex}_${column.field}`,
      header: (
        <span className={`block ${align}`}>
          {headingLines(column.label?.trim() || fieldName(column.field)).map((line, lineIndex) => (
            <span key={lineIndex} className="block">
              {line}
            </span>
          ))}
        </span>
      ),
      headerClass: align,
      // A cell holds several lines; it wraps instead of being cut. `h-px` lets the
      // inner box fill the row's height, so each row can sit its lines top or
      // middle as the paper does (a Table column's class cannot vary by row).
      cellClass: `${align} whitespace-normal! h-px align-top!`,
      width: `${Math.max(MIN_SCREEN_COLUMN_PX, Math.round((shares[columnIndex] / totalShare) * SCREEN_TABLE_PX))}px`,
      render: (data: any, rowIndex: number) => {
        const row = options.rowOf(data, rowIndex);
        if (!row) return null;
        // paperCellText prints index + 1 for `sl`.
        const index = (options.serialOf ? options.serialOf(data, rowIndex) : rowIndex + 1) - 1;
        const { subLines, composed, stacked, ruledLines, ledgerProductCount, singleItem, singleItemFigure } =
          paperCellParts(row, index, column, docType, localPaper);

        const lineCount = (ruledLines ? ruledLines.length : 1) + subLines.length;
        // Only where the cell's lines ARE the composed lines (sub-lines come after).
        const colorOf = composed && ruledLines === composed ? lineColorList(row, column) : null;
        const lineNode = (line: string, key: React.Key, className = '', at = 0) => {
          const open = options.linkFor?.(data, row, line, column);
          const boxed = [colorOf?.[Number(at)], options.lineClass?.(data, row, line, column, at === lineCount - 1)]
            .filter(Boolean)
            .join(' ');
          const text = boxed ? <span className={boxed}>{line}</span> : line;
          return open ? (
            <button key={key} type="button" className={`block w-full hover:underline ${align} ${className}`} onClick={open}>
              {text}
            </button>
          ) : (
            <div key={key} className={className}>
              {text}
            </div>
          );
        };

        // The paper's rule: the column's own setting, else top for a list and middle otherwise.
        const justify = justifyOf(column.valign ?? (stacked && !singleItemFigure ? 'top' : 'middle'));

        return (
          <div className={`flex h-full flex-col ${justify} ${align}`}>
            {ruledLines
              ? ruledLines.map((line, lineIndex) => {
                  const spacer = line === null;
                  const ruled = ledgerProductCount > 0 && !singleItem && lineIndex < ruledLines.length - 1;
                  // The rule spans the cell: the Table's cells carry px-3.
                  const className = `leading-snug${spacer ? ' invisible select-none' : ''}${
                    ruled ? ' -mx-3 border-b border-[rgb(var(--c-border))] px-3' : ''
                  }`;
                  return spacer ? (
                    <div key={lineIndex} className={className} aria-hidden="true">
                      {'\u00a0'}
                    </div>
                  ) : (
                    lineNode(line, lineIndex, className, lineIndex)
                  );
                })
              : lineNode(
                  composed ? composed.join(' ') : paperCellText(row, index, column.field, docType, localPaper),
                  'value',
                )}
            {subLines.map((sub, subIndex) =>
              lineNode(
                column.subInBrackets ? `(${sub})` : sub,
                `sub-${subIndex}`,
                'leading-snug',
                (ruledLines ? ruledLines.length : 1) + subIndex,
              ),
            )}
          </div>
        );
      },
    };
  });
};
