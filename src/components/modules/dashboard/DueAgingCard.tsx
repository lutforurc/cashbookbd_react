import React from 'react';
import { useTranslation } from 'react-i18next';
import { FaRegHandshake } from 'react-icons/fa';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { CARD_FOOT, CardTitle } from './dashboardKit';

interface Bucket {
  label: string;
  amount: number;
  parties: number;
}

interface DueAgingCardProps {
  aging?: {
    total: number;
    parties: number;
    advance: number;
    buckets: Bucket[];
  };
  isLoading?: boolean;
  /**
   * ⚠️ THE THREE WORDS BELOW ARE PROPS BECAUSE THE CARD IS NOW DRAWN TWICE.
   *
   * The trading dashboard shows receivables and payables side by side, and the
   * same four buckets mean the opposite thing on each: money owed to the branch
   * that somebody has to chase, and money the branch owes that somebody has to
   * pay. A card headed "Receivable Ageing" over the supplier book would be read
   * as money coming in, and "1,20,000 to chase" against a supplier is a wrong
   * instruction rather than a wrong label.
   *
   * All three default to the wording the shop dashboard has always used, so its
   * one call site is untouched.
   */
  title?: string;
  /** What the past-sixty-days money is, from the reader's side of the book. */
  overdueLabel?: string;
  /** What a party in credit on this side is called. */
  advanceLabel?: string;
  /** The report behind the figures -- the Due List as on this day. */
  href?: string;
}

/**
 * Four buckets, and only one of them is allowed to shout.
 *
 * The card used to draw all four in bright amber, which is the worst hue to
 * spend a working day beside: yellow reads brighter than anything else at the
 * same lightness, so four amber bars on a dark card glare long before the
 * contrast figures say anything is wrong.
 *
 * The ramp is muted now -- grey, then two low-chroma earth tones -- and the
 * only saturated colour on the card is the overdue one. That is also the only
 * bucket anyone has to do something about, so the eye is spent where it buys
 * something. A book with nothing past sixty days draws no colour at all.
 *
 * The values live in tokens.css, with a further-dimmed set for dark mode: a
 * colour that reads as muted on white is still bright against a dark surface.
 */
const SEVERITY = [
  { bar: 'bg-[rgb(var(--c-age-current))]', text: 'text-slate-700 dark:text-slate-100' },
  { bar: 'bg-[rgb(var(--c-age-watch))]', text: 'text-slate-700 dark:text-slate-100' },
  { bar: 'bg-[rgb(var(--c-age-chase))]', text: 'text-[rgb(var(--c-age-chase))]' },
  { bar: 'bg-[rgb(var(--c-age-overdue))]', text: 'text-[rgb(var(--c-age-overdue))]' },
];

const severityFor = (index: number) => SEVERITY[Math.min(index, SEVERITY.length - 1)];

const DueAgingCard: React.FC<DueAgingCardProps> = ({
  aging,
  isLoading,
  title: titleProp,
  overdueLabel: overdueProp,
  advanceLabel: advanceProp,
  href,
}) => {
  const { t } = useTranslation();
  const title = titleProp ?? t('stockUi.dash.receivableAgeing');
  const overdueLabel = overdueProp ?? t('stockUi.dash.toChase');
  const advanceLabel = advanceProp ?? t('stockUi.dash.advanceReceived');
  const parties = (n: number) =>
    n === 1 ? t('stockUi.dash.oneParty', { n }) : t('stockUi.dash.nParties', { n });
  if (isLoading && !aging) {
    return <div className="h-56 animate-pulse bg-[rgb(var(--c-border))]" />;
  }

  if (!aging) return null;

  const buckets = aging.buckets || [];
  const total = buckets.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  /**
   * Anything past sixty days, which is the figure somebody has to act on.
   *
   * The outstanding total is the headline but it is not the question -- a large
   * book with everything current is healthy, and a small one that is all ninety
   * days old is not.
   */
  const overdue = buckets
    .slice(2)
    .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const overdueParties = buckets.slice(2).reduce((sum, b) => sum + (Number(b.parties) || 0), 0);
  const overdueShare = total > 0 ? (overdue / total) * 100 : 0;

  const share = (amount: number) => (total > 0 ? (amount / total) * 100 : 0);

  return (
    <div className="flex flex-col overflow-hidden bg-[rgb(var(--c-surface))] shadow-sm ring-1 ring-[rgb(var(--c-border))]">
      <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
        <span className="min-w-0 text-sm font-bold text-slate-700 dark:text-slate-100">
          <CardTitle href={href}>{title}</CardTitle>
        </span>
        <FaRegHandshake className="shrink-0 text-slate-400" />
      </div>

      <div className="px-4 pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {t('stockUi.dash.outstanding')}
        </p>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <p className="text-2xl font-bold tabular-nums text-slate-700 dark:text-slate-100">
            {thousandSeparator(Math.round(Number(aging.total) || 0))}
          </p>
          {/* The one number worth reading twice, and only shown when there is
              something to read. */}
          {overdue > 0 && (
            <span className="rounded-full bg-[rgb(var(--c-age-overdue))]/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[rgb(var(--c-age-overdue))]">
              {t('stockUi.dash.pctOver60Days', { pct: overdueShare.toFixed(0) })}
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-400">
          {t('stockUi.dash.acrossParties', { parties: parties(aging.parties) })}
        </p>
      </div>

      {/* The whole book as one bar. Four separate bars say how big each bucket
          is; this says what the book is made of, which is the thing a glance is
          actually after. */}
      {total > 0 && (
        <div className="mt-3 flex h-2 gap-px overflow-hidden px-4">
          {buckets.map((bucket, index) => {
            const width = share(Number(bucket.amount) || 0);
            if (width <= 0) return null;

            return (
              <div
                key={`stack-${bucket.label}`}
                className={`h-full ${severityFor(index).bar}`}
                style={{ width: `${width}%` }}
                title={`${t('stockUi.dash.bucketDays', { label: bucket.label })} — ${width.toFixed(0)}%`}
              />
            );
          })}
        </div>
      )}

      <ul className="mt-3 space-y-2.5 px-4 pb-3">
        {buckets.map((bucket, index) => {
          const amount = Number(bucket.amount) || 0;
          const severity = severityFor(index);
          // Scaled against the total, so a row's bar and its share are the same
          // fact told twice rather than two different ones.
          const width = share(amount);

          return (
            <li key={bucket.label} className="text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-300">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${severity.bar}`} />
                  {t('stockUi.dash.bucketDays', { label: bucket.label })}
                </span>
                <span
                  className={`tabular-nums font-bold ${
                    index >= 2 && amount > 0
                      ? severity.text
                      : 'text-slate-700 dark:text-slate-100'
                  }`}
                >
                  {thousandSeparator(Math.round(amount))}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgb(var(--c-border))]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${severity.bar}`}
                    style={{ width: `${Math.max(width, amount > 0 ? 2 : 0)}%` }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right tabular-nums font-semibold text-slate-500 dark:text-slate-300">
                  {width >= 1 ? `${width.toFixed(0)}%` : amount > 0 ? '<1%' : '—'}
                </span>
                <span className="w-16 shrink-0 text-right tabular-nums text-slate-400">
                  {parties(bucket.parties)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      {/* ⚠️ ONE STRIP, ONE HEIGHT — IT WAS TWO STACKED ROWS. The overdue and the
          advance each had a row of their own, so an ageing card standing beside
          a product card ended a row lower along the bottom edge: the same
          complaint the shared CARD_FOOT was written for. Both facts now share
          the one strip — the overdue on the left where it has always been, the
          advance on the right — and where there is no advance to say, the
          parties count takes the right-hand place instead.

          Said in words, because a row of figures does not tell anyone what to
          do on Monday morning. A card with neither fact carries no strip at
          all, rather than an empty one. */}
      {(overdue > 0 || Number(aging.advance) > 0) && (
        <div
          className={`${CARD_FOOT} justify-between gap-3 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))]`}
        >
          <span
            className={`min-w-0 truncate font-semibold ${
              overdue > 0 ? 'text-[rgb(var(--c-age-overdue))]' : 'text-slate-400'
            }`}
          >
            {overdue > 0 ? `${thousandSeparator(Math.round(overdue))} ${overdueLabel}` : ''}
          </span>
          <span className="shrink-0 tabular-nums text-slate-400">
            {Number(aging.advance) > 0
              ? `${overdueParties > 0 ? `${parties(overdueParties)} · ` : ''}${advanceLabel} ${thousandSeparator(Math.round(Number(aging.advance)))}`
              : t('stockUi.dash.partiesOver60Days', { parties: parties(overdueParties) })}
          </span>
        </div>
      )}
    </div>
  );
};

export default DueAgingCard;
