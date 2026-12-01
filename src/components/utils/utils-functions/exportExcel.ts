import * as XLSX from 'xlsx';

export type ExcelCell = string | number | null | undefined;

type ExcelSheet = {
  /** Lines above the table, such as the report title and the date range. */
  titleLines?: string[];
  headers: string[];
  rows: ExcelCell[][];
  /** A closing row such as "Total"; left out when not given. */
  footer?: ExcelCell[];
  sheetName?: string;
};

/**
 * Download a report as an .xlsx file, exactly as the screen shows it: the same
 * columns, the same order, the same totals. Numbers stay numbers, so the file
 * can be summed and filtered in Excel instead of read as text.
 */
export const exportExcel = (fileName: string, sheet: ExcelSheet) => {
  const titleLines = (sheet.titleLines || []).filter(Boolean);
  const aoa: ExcelCell[][] = [
    ...titleLines.map((line) => [line]),
    ...(titleLines.length ? [[]] : []),
    sheet.headers,
    ...sheet.rows,
    ...(sheet.footer ? [sheet.footer] : []),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  // Each column as wide as its longest value, so nothing opens as "####".
  worksheet['!cols'] = sheet.headers.map((header, col) => {
    const longest = [header, ...sheet.rows.map((row) => row[col]), sheet.footer?.[col]]
      .reduce<number>((max, cell) => Math.max(max, String(cell ?? '').length), 0);
    return { wch: Math.min(Math.max(longest + 2, 6), 40) };
  });

  const workbook = XLSX.utils.book_new();
  // Excel refuses sheet names over 31 characters or with []:*?/\ in them.
  const sheetName = (sheet.sheetName || 'Report').replace(/[[\]:*?/\\]/g, ' ').slice(0, 31);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
};

/** A safe file-name piece from a report title: "Late Report" -> "late-report". */
export const excelFileSlug = (value: string) =>
  String(value || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'report';
