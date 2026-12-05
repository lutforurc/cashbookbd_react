import dayjs from 'dayjs';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

/** The three Quotation reports' small shared bits: dates, money, the status badge. */

export const asText = (date: Date | null) => (date ? dayjs(date).format('YYYY-MM-DD') : undefined);

export const showDate = (value: any) => (value ? dayjs(value).format(appDayjsFormat()) : '');

export const money = (n: any) => thousandSeparator(Number(n) || 0);

/** res.data.data.data -- the foundData() envelope. */
export const unwrap = (response: any) => response?.data?.data?.data ?? response?.data?.data ?? null;

/** A report answer is a bare array, or { rows }, or a paginator { data }. */
export const rowsOf = (payload: any): any[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rows)) return payload.rows;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

export const reportError = (error: any, fallback: string) => {
  if (!error?.toastReported) toast.error(error?.response?.data?.message || fallback);
};

/** The customer on file, else the prospect typed on the quote. */
export const partyText = (row: any) =>
  row?.customer_name || [row?.prospect_name, row?.prospect_mobile].filter(Boolean).join(' — ');

/** Linked sales invoice numbers, whichever shape the row carries them in. */
export const invoiceText = (row: any) => {
  const list = row?.invoice_numbers ?? row?.invoice_nos ?? row?.invoices;
  if (Array.isArray(list)) return list.map((i: any) => (typeof i === 'object' ? i?.vr_no : i)).filter(Boolean).join(', ');
  return list ? String(list) : '';
};

const STATUS_TONE: Record<number, string> = {
  1: 'bg-slate-100 text-slate-700',
  2: 'bg-sky-100 text-sky-700',
  3: 'bg-emerald-100 text-emerald-700',
  4: 'bg-rose-100 text-rose-700',
  5: 'bg-teal-100 text-teal-700',
  6: 'bg-gray-100 text-gray-500',
  7: 'bg-amber-100 text-amber-700',
};

/** Status, plus an Expired badge -- expired is never stored, the API flags it. */
export const StatusBadge = ({ row }: { row: any }) => {
  const { t } = useTranslation();
  const status = Number(row?.status) || 0;

  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${STATUS_TONE[status] ?? ''}`}>
        {t(`quotationReport.status.${status}`, { defaultValue: row?.status_label ?? String(status) })}
      </span>
      {row?.is_expired ? (
        <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-700">
          {t('quotationReport.status.expired')}
        </span>
      ) : null}
    </span>
  );
};
