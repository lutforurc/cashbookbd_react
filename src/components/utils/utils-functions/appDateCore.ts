/**
 * The branch's date format, as pure functions with no imports, so
 * scripts/check-app-date.mjs can run them under plain Node.
 *
 * appDate.ts binds these to the setting in the redux store; screens import
 * that file, not this one.
 */

/** Setting value -> dayjs pattern. The first is the default: what the app always showed. */
export const DATE_FORMATS = {
  'dd/mm/yyyy': 'DD/MM/YYYY',
  'dd/mm/yy': 'DD/MM/YY',
  'dd-mm-yyyy': 'DD-MM-YYYY',
  'dd-mm-yy': 'DD-MM-YY',
  'dd.mm.yyyy': 'DD.MM.YYYY',
  'mm/dd/yyyy': 'MM/DD/YYYY',
  'yyyy-mm-dd': 'YYYY-MM-DD',
  'dd MMM yyyy': 'DD MMM YYYY',
} as const;

export type AppDateFormat = keyof typeof DATE_FORMATS;

export const DEFAULT_DATE_FORMAT: AppDateFormat = 'dd/mm/yyyy';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Anything not on the list -- unset, false, a typo -- is the default. */
export const normalizeDateFormat = (value: unknown): AppDateFormat =>
  Object.prototype.hasOwnProperty.call(DATE_FORMATS, String(value))
    ? (String(value) as AppDateFormat)
    : DEFAULT_DATE_FORMAT;

/** The dayjs pattern, for call sites that already format with dayjs. */
export const dayjsPatternFor = (format: unknown): string => DATE_FORMATS[normalizeDateFormat(format)];

/** The date-fns / react-datepicker pattern: same letters, lower-case day and year. */
export const pickerPatternFor = (format: unknown): string =>
  dayjsPatternFor(format).replace(/YYYY/g, 'yyyy').replace(/YY/g, 'yy').replace(/DD/g, 'dd');

type Parts = { y: number; m: number; d: number; hh?: number; mi?: number };

const fromDate = (date: Date): Parts | null =>
  Number.isNaN(date.getTime())
    ? null
    : { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(), hh: date.getHours(), mi: date.getMinutes() };

/**
 * Plain date text is split, never handed to Date, so no timezone moves the day.
 * Only a string that names its own zone (ISO with Z or +06:00) is read as an
 * instant and shown in the local day.
 */
const parse = (value: unknown): Parts | null => {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return fromDate(value);
  if (typeof value === 'number') return fromDate(new Date(value));

  const text = String(value).trim();
  let m: RegExpExecArray | null;

  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(text))) {
    if (m[6]) return fromDate(new Date(text));
    return { y: +m[1], m: +m[2], d: +m[3], hh: m[4] === undefined ? undefined : +m[4], mi: m[5] === undefined ? undefined : +m[5] };
  }
  // Day first, as several APIs already send it: d/m/Y, d/m/y, d-m-Y.
  if ((m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(text))) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return { y, m: +m[2], d: +m[1], hh: m[4] === undefined ? undefined : +m[4], mi: m[5] === undefined ? undefined : +m[5] };
  }
  return null;
};

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/**
 * Any date the app holds, in the chosen format. Null or unreadable is ''.
 * `time: true` adds HH:mm when the value carries a time.
 */
export const formatDateAs = (value: unknown, format: unknown, opts: { time?: boolean } = {}): string => {
  const p = parse(value);
  if (!p || p.m < 1 || p.m > 12 || p.d < 1 || p.d > 31) return '';

  const text = dayjsPatternFor(format).replace(/YYYY|YY|MMM|MM|DD/g, (token) => {
    switch (token) {
      case 'YYYY': return pad(p.y, 4);
      case 'YY': return pad(p.y % 100);
      case 'MMM': return MONTHS[p.m - 1];
      case 'MM': return pad(p.m);
      default: return pad(p.d);
    }
  });

  return opts.time && p.hh !== undefined && p.mi !== undefined ? `${text} ${pad(p.hh)}:${pad(p.mi)}` : text;
};
