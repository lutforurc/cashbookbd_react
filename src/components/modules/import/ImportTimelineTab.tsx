import { useTranslation } from 'react-i18next';
import type { ImportEvent } from './importTypes';
import { fmt, fmtDate, fmtDay } from './importConstants';

/** What happened to the file, newest first. */
const ImportTimelineTab = ({ events }: { events: ImportEvent[] }) => {
  const { t } = useTranslation('common');
  const list = [...events].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);

  // A status change carries from -> to; a header change, the fields it touched.
  const detail = (event: ImportEvent) => {
    const p = typeof event.payload === 'string' ? safeJson(event.payload) : event.payload;
    if (!p || typeof p !== 'object') return null;
    if (event.event === 'status_changed' && (p.from || p.to)) {
      return `${t(`importFile.status.${p.from}`, p.from || '-')} → ${t(`importFile.status.${p.to}`, p.to || '-')}`;
    }
    if (event.event === 'file_no_changed' && (p.from || p.to)) return `${p.from || '-'} → ${p.to || '-'}`;
    if (event.event === 'header_changed') {
      // A new file rate re-prices the items: said in words, not as field names.
      const fields = Object.keys(p).filter((k) => !['biz_date', 'repriced', ...(p.repriced ? ['fx_rate'] : [])].includes(k));
      const repriced = p.repriced
        ? t('importFile.timelineRepriced', {
            from: fmt(p.fx_rate?.from, 'rate'),
            to: fmt(p.fx_rate?.to ?? p.repriced.rate, 'rate'),
            count: Array.isArray(p.repriced.items) ? p.repriced.items.length : 0,
          })
        : '';
      return [repriced, fields.join(', ')].filter(Boolean).join(' · ') || null;
    }
    // Phase 3: the voucher a post or a late cost wrote; a price change as old -> new.
    if (event.event === 'posted' || event.event === 'late_cost') return p.purchase_vr_no || p.vr_no || null;
    if (event.event === 'unposted') return p.reason || null;
    // Phase 4: a payment's voucher, type and amount; a cancel adds its reason.
    if (event.event === 'payment_added' || event.event === 'payment_cancelled') {
      return [
        p.vr_no,
        p.payment_type && t(`importFile.payments.types.${p.payment_type}`, p.payment_type),
        p.amount_foreign !== undefined && p.amount_foreign !== null ? `${fmt(p.amount_foreign)}${p.currency ? ` ${p.currency}` : ''}` : '',
        event.event === 'payment_cancelled' ? p.reason : '',
      ]
        .filter(Boolean)
        .join(' · ') || null;
    }
    if (event.event === 'sales_price_updated' && Array.isArray(p.items)) {
      return p.items
        .map((i: any) => `${i.product_name || `#${i.item_id ?? i.product_id ?? ''}`}: ${fmt(i.old ?? i.old_price)} → ${fmt(i.new ?? i.new_price ?? i.sales_price)}`)
        .join(', ');
    }
    return null;
  };

  const payloadOf = (event: ImportEvent) => {
    const p = typeof event.payload === 'string' ? safeJson(event.payload) : event.payload;
    return p && typeof p === 'object' ? p : {};
  };
  // A server-made status change: payload.auto now; older rows wrote the note 'auto'.
  const isAuto = (event: ImportEvent) => payloadOf(event).auto === true || event.note === 'auto';
  // The business (Day Close) date, shown only when it is not the clock's day.
  const bizDate = (event: ImportEvent) => {
    const biz = String(payloadOf(event).biz_date || '');
    return biz && biz !== String(event.created_at || '').slice(0, 10) ? biz : '';
  };

  if (!list.length) {
    return <p className="py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.noEvents')}</p>;
  }

  return (
    <ol className="relative ml-2 border-l border-[rgb(var(--c-border))]">
      {list.map((event) => (
        <li key={event.id} className="mb-4 ml-4">
          <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-[rgb(var(--c-primary))]" aria-hidden />
          <p className="text-xs text-[rgb(var(--c-text-muted))]">
            {fmtDate(event.created_at)}
            {bizDate(event) ? ` · ${t('importFile.timelineBizDate', { date: fmtDay(bizDate(event)) })}` : ''}
            {event.created_by_name ? ` · ${event.created_by_name}` : ''}
          </p>
          <p className="text-sm font-medium text-[rgb(var(--c-text))]">
            {t(`importFile.events.${event.event}`, event.event)}
            {isAuto(event) ? <span className="ml-1 text-xs font-normal text-[rgb(var(--c-text-muted))]">({t('importFile.timelineAuto')})</span> : null}
            {payloadOf(event).backward === true ? (
              <span className="ml-1 rounded bg-[rgb(var(--c-warning)/0.15)] px-1.5 text-xs font-normal text-[rgb(var(--c-text))]">{t('importFile.timelineBackward')}</span>
            ) : null}
          </p>
          {detail(event) ? <p className="text-sm text-[rgb(var(--c-text-muted))]">{detail(event)}</p> : null}
          {event.note && event.note !== 'auto' ? <p className="text-sm text-[rgb(var(--c-text))]">{event.note}</p> : null}
        </li>
      ))}
    </ol>
  );
};

const safeJson = (text: string) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export default ImportTimelineTab;
