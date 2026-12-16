/**
 * The shared shape of the list-report papers added in this batch: a pad, a
 * title, an optional heading line, one ruled table and an optional summary.
 *
 * ⚠️ TYPE-ONLY IMPORTS from printTemplate.ts -- a runtime import back would be a
 * cycle; see deliveryReportPapers.ts. The five layout numbers are printTemplate's
 * MARGIN_LEFT / MARGIN_RIGHT / label width / row padding / row gap.
 */
import type { Band, DocType, InfoItem, PresetDef, PrintTemplate, TableColumn } from '../printTemplate';

type ListPaperOptions = {
  docType: DocType;
  title: string;
  titleScale?: number;
  /** The heading line(s) under the title. */
  info?: InfoItem[];
  infoColumns?: 1 | 2 | 3;
  infoLayout?: 'rows' | 'inline';
  /** A second labelled block, printed under the table (a report's own totals). */
  totals?: InfoItem[];
  columns: TableColumn[];
  totalRow?: boolean;
  totalRowLabel?: string;
  /** Unit Fittings: a second table (only the changes) with its own columns. */
  splitColumns?: TableColumn[];
  bordered?: boolean;
  orientation?: 'portrait' | 'landscape';
  fontSize?: number;
  rowsPerPage?: number;
};

export const listPaper = (opts: ListPaperOptions): PrintTemplate => {
  const bands: Band[] = [
    { id: 'header', type: 'header', show: true },
    { id: 'title', type: 'title', show: true, text: opts.title, align: 'center', scale: opts.titleScale ?? 1.6, underline: false },
  ];

  if (opts.info?.length) {
    bands.push({
      id: 'info',
      type: 'info',
      show: true,
      columns: opts.infoColumns ?? 1,
      layout: opts.infoLayout ?? 'inline',
      boxed: false,
      labelWidth: 9,
      rowPadding: 1,
      rowGap: 0,
      items: opts.info,
    });
  }

  bands.push({
    id: 'table',
    type: 'table',
    show: true,
    bordered: opts.bordered ?? true,
    repeatHeader: true,
    fillerRows: 0,
    totalRow: opts.totalRow ?? true,
    totalRowLabel: opts.totalRowLabel ?? 'Grand Total',
    columns: opts.columns,
    ...(opts.splitColumns ? { splitSides: true, splitColumns: opts.splitColumns } : {}),
  });

  if (opts.totals?.length) {
    bands.push({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: opts.totals,
    });
  }

  return {
    version: 1,
    docType: opts.docType,
    orientation: opts.orientation ?? 'portrait',
    pageSize: 'a4',
    fontSize: opts.fontSize ?? 10,
    rowsPerPage: opts.rowsPerPage ?? 0,
    marginLeft: 18,
    marginRight: 16,
    showFooter: true,
    bands,
  };
};

/** One preset is all any of these reports ships -- the screen's own sheet. */
export const listPreset = (
  name: string,
  hint: string,
  build: () => PrintTemplate,
  id = 'standard',
): PresetDef => ({ id, name, hint, build });
