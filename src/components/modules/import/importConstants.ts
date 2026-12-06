import store from '../../../store';
import { LANDED_COST_TYPES } from './landedCost';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';

/** The Phase 1 contract's lists, word for word with the API. */
export const IMPORT_STATUSES = ['draft', 'lc_open', 'shipped', 'arrived', 'cleared', 'posted', 'closed'] as const;

/** Phase 3 sets these two; the status endpoint refuses them now. */
export const IMPORT_LOCKED_STATUSES = ['posted', 'closed'];
export const IMPORT_SETTABLE_STATUSES = IMPORT_STATUSES.filter((s) => !IMPORT_LOCKED_STATUSES.includes(s));

export const IMPORT_INCOTERMS = ['FOB', 'CFR', 'CIF', 'EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DDP'];

/** Only USD is selectable for now; stored as a 3-letter code. */
export const IMPORT_CURRENCIES = ['USD'];

export const IMPORT_LANDED_COST_TYPES = LANDED_COST_TYPES;
export const IMPORT_NON_LANDED_COST_TYPES = ['import_vat', 'ait', 'advance_tax', 'bank_charge', 'lc_margin'];
export const IMPORT_COST_TYPES = [...IMPORT_LANDED_COST_TYPES, ...IMPORT_NON_LANDED_COST_TYPES];

export const IMPORT_COST_KINDS = ['estimate', 'actual'];
export const IMPORT_ALLOCATIONS = ['value', 'qty', 'weight', 'direct'];
export const IMPORT_PAYMENT_TERMS = ['at_sight', 'usance', 'tt', 'cad'];

/** Chip colours per status, from the theme's own tokens. */
export const IMPORT_STATUS_CHIP: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-700/40 dark:text-gray-300',
  lc_open: 'bg-[rgb(var(--c-primary)/0.12)] text-[rgb(var(--c-primary))] dark:bg-blue-500/25 dark:text-blue-200',
  shipped: 'bg-[rgb(var(--c-warning)/0.15)] text-[rgb(var(--c-text))]',
  arrived: 'bg-[rgb(var(--c-warning)/0.3)] text-[rgb(var(--c-text))]',
  cleared: 'bg-[rgb(var(--c-success)/0.15)] text-[rgb(var(--c-success))]',
  posted: 'bg-[rgb(var(--c-success)/0.3)] text-[rgb(var(--c-success))] dark:bg-green-500/25 dark:text-green-200',
  closed: 'bg-gray-200 text-gray-800 dark:bg-gray-600/60 dark:text-gray-200',
};

/** The shared date picker works in Date objects; the API keeps ISO, parsed locally. */
export const dateFromIso = (value?: string | null): Date | null => {
  const [year, month, day] = String(value || '').slice(0, 10).split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

export const isoFromDate = (date: Date | null): string =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/**
 * The branch's business day (settings trx_dt, dd/mm/yyyy) as ISO, never the
 * computer's clock. '' before settings load: the server then uses its own
 * business date.
 */
export const trxTodayIso = (): string => {
  const [d, m, y] = String(store.getState()?.settings?.data?.trx_dt || '').split('/');
  return y && m && d ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : '';
};

/**
 * The branch's own Decimal Places (Branch Settings → Feature Controls), read the
 * way thousandSeparator reads it, clamped to what toLocaleString accepts.
 */
export const branchDecimals = (): number => {
  const raw = Number(store.getState()?.settings?.data?.branch?.decimal_places ?? 0);
  return Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 0), 20) : 0;
};

/**
 * A figure; '-' for nothing. Every amount, quantity and unit cost goes through
 * the app's own thousandSeparator (owner rule, 2 Dec 2026): Indian grouping,
 * the branch's Decimal Places, and '-' for a zero -- the same as every other
 * report in the app. Two exceptions pass their own places: a count (0) and an
 * exchange rate ('rate', up to 4, because the rate the FX line was worked out
 * at must be readable as it is).
 */
export const fmt = (value: unknown, places?: 0 | 'rate'): string => {
  const n = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return '-';
  if (places === 0) return n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  if (places === 'rate') return n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
  return thousandSeparator(n);
};

/** Not an amount -- a percentage, a number of days: up to `places`, as it is. */
export const fmtNum = (value: unknown, places: number): string => {
  const n = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return '-';
  return n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: places });
};

/**
 * A date in the branch's Date Format (dd/mm/yyyy unless the branch chose
 * otherwise), in every language. Takes 'Y-m-d' or 'Y-m-d H:i:s' (also ISO 'T');
 * a time, when present, is added as hh:mm. Text it cannot read is shown as is.
 */
export const fmtDate = (value: unknown): string => {
  const text = String(value ?? '').trim();
  return formatAppDate(text, { time: true }) || text;
};

/** A date-only value from a datetime, in the branch's Date Format. */
export const fmtDay = (value: unknown): string => fmtDate(String(value ?? '').slice(0, 10));

/** Phase 2 contract. */
export const IMPORT_DOC_TYPES = [
  'proforma_invoice',
  'lc_copy',
  'commercial_invoice',
  'packing_list',
  'bill_of_lading',
  'airway_bill',
  'certificate_of_origin',
  'insurance_cover_note',
  'bill_of_entry',
  'other',
];

export const IMPORT_DOC_MAX_BYTES = 10 * 1024 * 1024;
export const IMPORT_DOC_ACCEPT = '.pdf,.jpg,.jpeg,.png';

/** The six HS rates, in the customs order. */
export const IMPORT_HS_RATES = ['cd', 'rd', 'sd', 'vat', 'ait', 'at'] as const;

/**
 * One alert in words. The server's message is English; the screen says it by
 * type, in the user's language. A negative days_left is overdue.
 */
export const importAlertText = (t: any, alert: { type: string; days_left?: number | null; message?: string }) => {
  const days = Number(alert.days_left);
  if (alert.type === 'missing_docs' || alert.days_left === null || alert.days_left === undefined || !Number.isFinite(days)) {
    return t(`importFile.alerts.${alert.type}`, { days: '', defaultValue: alert.message || alert.type });
  }
  // count picks the "1 day" / "2 days" form.
  if (days < 0) return t(`importFile.alertsOverdue.${alert.type}`, { days: Math.abs(days), count: Math.abs(days), defaultValue: alert.message || alert.type });
  return t(`importFile.alerts.${alert.type}`, { days, count: days, defaultValue: alert.message || alert.type });
};

/** Phase 4 contract: what a payment is for. */
export const IMPORT_PAYMENT_TYPES = ['lc_payment', 'tt', 'margin', 'margin_adjust', 'bank_charge'];
/** These settle the supplier at the file's rate, so the rate gap is an exchange gain or loss. */
export const IMPORT_FX_PAYMENT_TYPES = ['lc_payment', 'tt', 'margin_adjust'];

/** A payment's rate against the file's: above it is a loss, below it a gain. */
export const fxTone = (paymentRate: unknown, fileRate: unknown): 'gain' | 'loss' | '' => {
  const diff = Number(paymentRate) - Number(fileRate);
  if (!Number.isFinite(diff) || Math.abs(diff) < 0.00005) return '';
  return diff > 0 ? 'loss' : 'gain';
};

export const FX_TONE_CLASS = { gain: 'text-[rgb(var(--c-success))]', loss: 'text-[rgb(var(--c-danger))]', '': '' } as const;
