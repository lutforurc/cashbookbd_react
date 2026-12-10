import React, { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { FiFileText, FiPrinter, FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import { IMPORT_REPORT_MONEY_KEYS } from '../../../utils/print-designer/papers/importReportPapers';
import { excelFileSlug, exportExcel, type ExcelCell } from '../../../utils/utils-functions/exportExcel';
import routes from '../../../services/appRoutes';
import { getImportReport } from '../importSlice';
import { dateFromIso, fmt, fmtDate, fmtNum, isoFromDate } from '../importConstants';

/**
 * The pieces every import report shares: one column list drives the screen
 * table, the printed paper and the Excel file, so the three never disagree.
 */
export type ReportCol = {
  key: string;
  label: string;
  /**
   * money and num: the branch's Decimal Places (num with `places` set -- a
   * percentage, days, a count -- keeps those places); rate: an exchange rate,
   * up to 4; date: dd/mm/yyyy; text as is.
   */
  type?: 'money' | 'num' | 'rate' | 'date' | 'text';
  places?: number;
  /** Shown in the totals row. */
  total?: boolean;
  /** The raw value (Excel gets this); defaults to row[key]. */
  value?: (row: any) => ExcelCell;
  /** Screen-only rendering, e.g. a chip. */
  cell?: (row: any) => React.ReactNode;
  /** Render as a link that opens the import file (row.file_id). */
  fileLink?: boolean;
  /** A screen's own number writer, used everywhere the column is drawn (cell, total, print). */
  format?: (v: unknown) => string;
};

const isNum = (c: ReportCol) => c.type === 'money' || c.type === 'num' || c.type === 'rate';
const raw = (c: ReportCol, row: any): ExcelCell => (c.value ? c.value(row) : row?.[c.key]);

export const cellText = (c: ReportCol, v: unknown): string => {
  if (c.format) return c.format(v);
  if (c.type === 'money') return fmt(v);
  if (c.type === 'num') return c.places === undefined ? fmt(v) : fmtNum(v, c.places);
  if (c.type === 'rate') return fmt(v, 'rate');
  if (c.type === 'date') return fmtDate(v) || '-';
  return v === null || v === undefined || v === '' ? '-' : String(v);
};

/** The server's total when it sent one, else the sum of the rows. */
export const totalOf = (c: ReportCol, rows: any[], totals?: Record<string, any> | null) => {
  if (totals && totals[c.key] !== undefined && totals[c.key] !== null) return Number(totals[c.key]);
  return rows.reduce((s, r) => s + (Number(raw(c, r)) || 0), 0);
};

/** Load one report endpoint; the caller is the one place that toasts. */
export const useImportReport = <T = any,>(path: string) => {
  const dispatch = useDispatch<any>();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const run = (params: Record<string, any> = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
    setLoading(true);
    return dispatch(getImportReport({ path, params: clean }))
      .unwrap()
      .then((d: T) => setData(d))
      .catch((message: string) => message && toast.error(message))
      .finally(() => setLoading(false));
  };
  return { data, setData, loading, run };
};

/** A print paper ref and its trigger; landscape for the wide sheets. */
export const useReportPrint = (title: string, landscape = false) => {
  const ref = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({
    contentRef: ref,
    documentTitle: title,
    pageStyle: `@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 8mm; }`,
  });
  return { ref, print };
};

export const exportReport = (
  title: string,
  lines: string[],
  cols: ReportCol[],
  rows: any[],
  totals?: Record<string, any> | null,
  totalLabel = 'Total',
  extraSheets: Parameters<typeof exportExcel>[2] = [],
) => {
  const hasTotal = cols.some((c) => c.total);
  exportExcel(
    excelFileSlug(title),
    {
      titleLines: [title, ...lines],
      headers: cols.map((c) => c.label),
      rows: rows.map((r) => cols.map((c) => (c.type === 'date' ? fmtDate(raw(c, r)) : (isNum(c) ? numOrBlank(raw(c, r)) : raw(c, r))))),
      footer: hasTotal ? cols.map((c, i) => (c.total ? totalOf(c, rows, totals) : i === 0 ? totalLabel : '')) : undefined,
      sheetName: title,
    },
    extraSheets,
  );
};

const numOrBlank = (v: ExcelCell) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? '' : Number(v));

/** A sheet for exportReport's extraSheets. */
export const excelSheet = (title: string, cols: ReportCol[], rows: any[]) => ({
  sheetName: title,
  headers: cols.map((c) => c.label),
  rows: rows.map((r) => cols.map((c) => (c.type === 'date' ? fmtDate(raw(c, r)) : isNum(c) ? numOrBlank(raw(c, r)) : raw(c, r)))),
});

export const FileLink = ({ row }: { row: any }) =>
  row?.file_id ? (
    <Link
      to={routes.import_file_edit.replace(':id', String(row.file_id))}
      // Owner (2 Dec 2026): the file number reads in the same colour as the
      // other columns; only a constant underline says it opens the file.
      className="text-inherit underline underline-offset-2"
    >
      {row.file_no || `#${row.file_id}`}
    </Link>
  ) : (
    <>{row?.file_no || '-'}</>
  );

const th = 'px-3 py-2 font-medium whitespace-nowrap';
const td = 'px-3 py-2 text-[rgb(var(--c-text))]';

/** The screen table: the Import Files list's look, with a totals row. */
export const ReportTable = ({
  cols,
  rows,
  totals,
  loading,
  emptyText,
}: {
  cols: ReportCol[];
  rows: any[];
  totals?: Record<string, any> | null;
  loading?: boolean;
  emptyText?: string;
}) => {
  const { t } = useTranslation('common');
  const hasTotal = cols.some((c) => c.total);
  return (
    <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
      <table className="w-full text-sm text-left">
        <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
          <tr>
            {cols.map((c) => (
              <th key={c.key} className={`${th} ${isNum(c) ? 'text-right' : ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.file_id ? `${row.file_id}-${i}` : i} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
              {cols.map((c) => (
                <td key={c.key} className={`${td} ${isNum(c) || c.type === 'date' ? 'whitespace-nowrap' : ''} ${isNum(c) ? 'text-right' : ''}`}>
                  {c.fileLink ? <FileLink row={row} /> : c.cell ? c.cell(row) : cellText(c, raw(c, row))}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
              <td colSpan={cols.length} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                {loading ? t('importFile.loading') : emptyText || t('importReport.noRows')}
              </td>
            </tr>
          ) : (
            hasTotal && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-head))] font-semibold">
                {cols.map((c, i) => (
                  <td key={c.key} className={`${td} whitespace-nowrap ${isNum(c) ? 'text-right' : ''}`}>
                    {c.total ? cellText(c, totalOf(c, rows, totals)) : i === 0 ? t('importReport.totalRows', { count: rows.length }) : ''}
                  </td>
                ))}
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  );
};

/** The printed table: black on white, as Production Register prints. */
export const PrintTable = ({ cols, rows, totals }: { cols: ReportCol[]; rows: any[]; totals?: Record<string, any> | null }) => {
  const { t } = useTranslation('common');
  const hasTotal = rows.length > 0 && cols.some((c) => c.total);
  return (
    <table>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.key} className={isNum(c) ? 'num' : ''}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {cols.map((c) => (
              <td key={c.key} className={isNum(c) ? 'num' : ''}>
                {c.fileLink ? row.file_no || '-' : cellText(c, raw(c, row))}
              </td>
            ))}
          </tr>
        ))}
        {hasTotal && (
          <tr style={{ fontWeight: 700 }}>
            {cols.map((c, i) => (
              <td key={c.key} className={isNum(c) ? 'num' : ''}>
                {c.total ? cellText(c, totalOf(c, rows, totals)) : i === 0 ? t('importReport.totalRows', { count: rows.length }) : ''}
              </td>
            ))}
          </tr>
        )}
      </tbody>
    </table>
  );
};

/** The paper: company pad, title, filter line, then whatever goes inside. */
export const ReportPaper = React.forwardRef<HTMLDivElement, { title: string; lines?: string[]; children: React.ReactNode }>(
  ({ title, lines = [], children }, ref) => (
    <div style={{ display: 'none' }}>
      <div ref={ref} className="import-report-print" style={{ color: '#000', background: '#fff' }}>
        <style>{`
          .import-report-print, .import-report-print * { color: #000 !important; background: transparent !important; border-color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .import-report-print table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
          .import-report-print th, .import-report-print td { border: 1px solid #000; padding: 3px 5px; font-size: 10px; text-align: left; }
          .import-report-print .num { text-align: right; white-space: nowrap; }
          .import-report-print h3 { font-weight: 700; font-size: 12px; margin: 8px 0 4px; }
        `}</style>
        <PadPrinting />
        <h2 style={{ textAlign: 'center', fontWeight: 700 }}>{title}</h2>
        {lines.filter(Boolean).map((line) => (
          <p key={line} style={{ textAlign: 'center', fontSize: 12 }}>
            {line}
          </p>
        ))}
        {children}
      </div>
    </div>
  ),
);
ReportPaper.displayName = 'ReportPaper';

/** Search, Print and Excel, in the filter row. */
export const ReportButtons = ({
  onSearch,
  onPrint,
  onExcel,
  loading,
  canOutput,
}: {
  onSearch: () => void;
  onPrint: () => void;
  onExcel: () => void;
  loading: boolean;
  canOutput: boolean;
}) => {
  const { t } = useTranslation('common');
  // One group, so the three never part across lines; on a phone the shared
  // button-group rule (style.css) stretches it to the full width, the three
  // splitting the line evenly.
  return (
    <div className="flex gap-2">
      <ButtonLoading
        onClick={onSearch}
        buttonLoading={loading}
        label={t('importFile.searchButton')}
        className="whitespace-nowrap text-center mr-0"
        icon={<FiSearch className="text-lg" />}
      />
      <ButtonLoading
        onClick={onPrint}
        buttonLoading={false}
        disabled={!canOutput}
        label={t('importFile.print')}
        className="whitespace-nowrap text-center mr-0"
        icon={<FiPrinter className="text-lg" />}
      />
      <ButtonLoading
        onClick={onExcel}
        buttonLoading={false}
        disabled={!canOutput}
        label={t('importReport.excel')}
        className="whitespace-nowrap text-center mr-0"
        icon={<FiFileText className="text-lg" />}
      />
    </div>
  );
};

/** A clearable date box sending Y-m-d. */
export const DateFilter = ({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (iso: string) => void }) => (
  <div className="w-full md:w-40">
    <InputDatePicker
      id={id}
      name={id}
      label={label}
      selectedDate={dateFromIso(value)}
      setSelectedDate={(d) => onChange(isoFromDate(d))}
      setCurrentDate={() => undefined}
      isClearable
      className="w-full"
    />
  </div>
);

/** "From 01/12/2026 to 31/12/2026" for the paper and the Excel title. */
export const rangeLine = (t: any, from: string, to: string) =>
  from || to ? `${t('importFile.from')} ${fmtDate(from) || '…'} ${t('importFile.to')} ${fmtDate(to) || '…'}` : t('importReport.allDates');

export { fmt, fmtDate };

/**
 * The report's own columns and rows as Paper Layout data: each column under
 * `imp_<key>`, money as a number (the paper writes and foots it), the rest as
 * the screen writes it. A `{ __heading }` row passes through as a heading.
 */
export const designedReportData = (cols: ReportCol[], rows: any[], lines: string[], totals?: Record<string, any> | null) => ({
  basic: {
    imp_filter: lines.filter(Boolean).join(' · '),
    // The Total row reads only what it is handed: each money column's total,
    // the server's where it sent one (headings carry no figures).
    __foot: Object.fromEntries(
      cols
        .filter((c) => IMPORT_REPORT_MONEY_KEYS.has(c.key))
        .map((c) => [`imp_${c.key}`, totalOf(c, rows.filter((r) => !r?.__heading), totals)]),
    ),
  },
  products: rows.map((r, i) =>
    r?.__heading
      ? r
      : {
          sl: i + 1,
          ...Object.fromEntries(
            cols.map((c) => [`imp_${c.key}`, IMPORT_REPORT_MONEY_KEYS.has(c.key) ? Number(raw(c, r)) || 0 : cellText(c, raw(c, r))]),
          ),
        },
  ),
});
