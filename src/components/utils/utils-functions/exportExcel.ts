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
const buildWorksheet = (sheet: ExcelSheet) => {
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

  return worksheet;
};

/**
 * Further sheets go after the first, in order -- a summary beside the list it
 * sums up, say. Two sheets with the same name get a number, as Excel refuses
 * duplicates.
 */
export const exportExcel = (fileName: string, sheet: ExcelSheet, extraSheets: ExcelSheet[] = []) => {
  const workbook = XLSX.utils.book_new();
  const used = new Set<string>();

  [sheet, ...extraSheets].forEach((current, index) => {
    // Excel refuses sheet names over 31 characters or with []:*?/\ in them.
    let name = (current.sheetName || (index === 0 ? 'Report' : `Sheet ${index + 1}`))
      .replace(/[[\]:*?/\\]/g, ' ')
      .slice(0, 31);
    if (used.has(name)) name = `${name.slice(0, 28)} ${index + 1}`;
    used.add(name);
    XLSX.utils.book_append_sheet(workbook, buildWorksheet(current), name);
  });

  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
};

/** A safe file-name piece from a report title: "Late Report" -> "late-report". */
export const excelFileSlug = (value: string) =>
  String(value || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'report';
