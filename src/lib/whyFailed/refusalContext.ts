import { normaliseMessage } from './catalogue';

/**
 * What the screen was doing when the server said no.
 *
 * Kept in memory only, filled by the response interceptor in httpService, and
 * read when a user presses "Why did this fail?". It holds the request's method
 * and path plus a voucher number if the request carried one -- never the body,
 * so no amounts ever leave through a report.
 */
export type RefusalEntry = {
  message: string;
  detail: string;
  voucher_ref: string;
  at: number;
};

const KEEP = 40;
const FRESH_MS = 30000;
const VOUCHER_KEYS = ['vr_no', 'voucher_no', 'voucher_number', 'vr_number', 'vrNo', 'voucherNo', 'voucher'];

const entries: RefusalEntry[] = [];

const voucherIn = (source: any): string => {
  if (!source || typeof source !== 'object') return '';

  for (const key of VOUCHER_KEYS) {
    const value = source[key];
    if ((typeof value === 'string' || typeof value === 'number') && String(value).trim() !== '') {
      return String(value).trim().slice(0, 40);
    }
  }

  return '';
};

const asObject = (data: any): any => {
  if (typeof data !== 'string') return data;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

/** Called for every response; remembers it only when it is a refusal. */
export const noteRefusal = (response: any): void => {
  try {
    const data = response?.data;
    const message = data && typeof data === 'object' ? data.message : null;
    const refused = data?.success === false || Number(response?.status) >= 400;

    if (!refused || typeof message !== 'string' || message.trim() === '') return;

    const config = response?.config || {};
    const url = String(config.url || '').split('?')[0];
    const query = String(config.url || '').split('?')[1] || '';
    const fromQuery = voucherIn(Object.fromEntries(new URLSearchParams(query)));

    entries.unshift({
      message: normaliseMessage(message),
      detail: `${String(config.method || 'get').toUpperCase()} ${url} (HTTP ${response?.status ?? '?'})`.slice(0, 250),
      voucher_ref: voucherIn(asObject(config.data)) || voucherIn(config.params) || fromQuery,
      at: Date.now(),
    });
    entries.length = Math.min(entries.length, KEEP);
  } catch {
    /* never get in the way of a response */
  }
};

/** The fresh refusal a toast's text belongs to: the toast carries the server's sentence, maybe with words around it. */
export const findRefusal = (toastText: string): RefusalEntry | null => {
  const text = normaliseMessage(toastText);
  const now = Date.now();

  return entries.find((entry) => now - entry.at < FRESH_MS && text.includes(entry.message)) ?? null;
};
