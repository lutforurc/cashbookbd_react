import React from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight } from 'react-icons/fa';
import { useTranslation } from 'react-i18next';

/**
 * The few pieces every vertical dashboard draws its own way of.
 *
 * ⚠️ SHARED ON PURPOSE, AND `money()` IS THE REASON. Each dashboard was going to
 * carry its own copy of these six, which works until somebody fixes a rounding
 * in one of them: two screens then format the same taka differently and the
 * desk has to work out which figure to believe. The rules below are not
 * formatting preferences, they are claims about what a figure means — `money()`
 * exists precisely because the obvious helper gets nought wrong — and a claim
 * with two copies is a claim that will disagree with itself.
 *
 * ⚠️ AND `money()` IS NOT thousandSeparator. That one returns "-" for nought,
 * and a tile printing "-" makes "the answer is zero" and "this figure could not
 * be read" look identical — which is the exact question a tile is asked. It is
 * still right where it already appears, reading an empty drawer on the shop's
 * cash-book card.
 *
 * en-IN, so lakh and crore group the way every other screen in this product
 * groups them. The `(-)` is soldUnitReport's habit and is kept for the same
 * reason.
 */
export const money = (value: number | null | undefined) => {
  const amount = Math.trunc(Number(value ?? 0));
  return amount < 0
    ? `(-) ${Math.abs(amount).toLocaleString('en-IN')}`
    : amount.toLocaleString('en-IN');
};

export const count = (value: number | null | undefined) => String(Math.trunc(Number(value ?? 0)));

export const share = (part: number, whole: number) =>
  !whole ? 0 : Math.min(100, Math.max(0, Math.round((part / whole) * 100)));

/**
 * The card grid: as many columns as 18rem cards fit in the space the page
 * actually has, not in the viewport. `lg:grid-cols-4` counted the sidebar as
 * room and squeezed four cards into 190px each on a 1024px screen -- a name
 * column of nothing beside a truncated figure. Construction had this right.
 */
export const DASHBOARD_GRID = 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]';

/**
 * How a page shows a read in flight: the cards stay where they are and dim,
 * then come back up as the figures land. Add `opacity-60` while busy. Cards
 * that vanished and reappeared read as the page jumping.
 */
export const DASHBOARD_FADE = 'transition-opacity duration-300';

export const CARD =
  'flex flex-col overflow-hidden bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-sm ring-1 ring-[rgb(var(--c-border))] transition hover:shadow-md dark:text-[rgb(var(--c-text))]';

/**
 * A card's title, and the way into the report behind it.
 *
 * Given `href`, the title is a link and carries a small arrow: the card's
 * figures are a summary, and the report it links to -- opened on the same
 * dates and branch, see reportUrl -- is where they are argued over. Without
 * one it is plain text, so a card with nothing to open looks like nothing
 * to open.
 */
export const CardTitle = ({ children, href }: { children: React.ReactNode; href?: string }) => {
  const { t } = useTranslation();
  return href ? (
    <Link
      to={href}
      title={t('stockUi.dash.openReport')}
      className="group/title inline-flex min-w-0 items-center gap-1.5 hover:underline"
    >
      <span className="truncate">{children}</span>
      <FaArrowRight className="shrink-0 text-[10px] text-slate-400 transition group-hover/title:translate-x-0.5 group-hover/title:text-primary" />
    </Link>
  ) : (
    <span className="truncate">{children}</span>
  );
};

export const CARD_HEAD =
  'flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100';

/**
 * A card's foot — the strip along the bottom — at one height on every card.
 *
 * ⚠️ IT IS A CONSTANT BECAUSE IT KEPT COMING OUT DIFFERENT. Each card wrote its
 * own foot where the card was: `text-[12px]` on one, `text-xs` on the next,
 * `text-[11px]` on a third — three font sizes and three line boxes — and the
 * padding followed the density setting on the cards that were handed a rowClass
 * while the others had it hard-coded. Cards standing side by side then ended in
 * strips at three heights, which reads as a layout that came apart rather than
 * as three cards. So the strip carries its own size, its own padding and its own
 * line box, and the density setting no longer moves it: one line, one height,
 * whatever the card is.
 *
 * What a foot SAYS still varies — that is the card's business. Whether it sits
 * its two facts apart (`justify-between gap-3`) or runs them together (`gap-1.5`)
 * is the card's business too, so the flex arrangement is left to the call site;
 * only the geometry is fixed here.
 *
 * ⚠️ ONE LINE, AND THE FIGURES GO FIRST. `whitespace-nowrap` plus a truncated
 * span on whichever end can afford it — a foot that wrapped to two lines would
 * be taller than every other card's again, which is what this exists to stop.
 */
export const CARD_FOOT =
  'mt-auto flex items-center px-4 py-1.5 text-[12px] leading-[18px] whitespace-nowrap';

/** One tile: the figure, and underneath it the sum that produced it. */
export const Tile = ({
  label,
  value,
  working,
  icon,
  tone,
  lead,
  hint,
}: {
  label: string;
  value: string;
  working?: string;
  icon?: JSX.Element;
  tone?: string;
  lead?: boolean;
  /** What the label is short for, on hover. */
  hint?: string;
}) => (
  <div
    className={`flex flex-col justify-between px-4 py-3 shadow-sm ring-1 transition hover:shadow-md ${
      lead
        ? 'bg-primary/5 ring-primary/40 dark:bg-secondary/10 dark:ring-secondary/40'
        : 'bg-[rgb(var(--c-surface))] ring-[rgb(var(--c-border))]'
    }`}
  >
    <div
      className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400"
      title={hint}
    >
      {icon}
      <span
        className={`truncate ${
          hint ? 'cursor-help decoration-dotted underline-offset-2 hover:underline' : ''
        }`}
      >
        {label}
      </span>
    </div>
    <div className={`mt-1 text-2xl font-bold ${tone ?? 'text-slate-700 dark:text-slate-100'}`}>
      {value}
    </div>
    {/* ⚠️ The working is on the tile deliberately. "2,57,45,000 outstanding" is
        quoted at meetings by people who did not run the report, and "still to
        collect on 6 sales" can be argued with where a bare figure can only be
        believed. */}
    {working ? (
      <div className="mt-0.5 truncate text-[11px] text-slate-400" title={working}>
        {working}
      </div>
    ) : null}
  </div>
);
