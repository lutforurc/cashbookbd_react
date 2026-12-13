import React from 'react';
import { useTranslation } from 'react-i18next';
import { FaArrowDown, FaArrowUp, FaMinus } from 'react-icons/fa';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import Sparkline from './Sparkline';
import { DASHBOARD_GRID } from './dashboardKit';

interface KpiValue {
  value: number;
  previous: number;
  spark: number[];
}

export interface KpiTileSpec {
  key: string;
  label: string;
  colour: string;
  money?: boolean;
  /** Month tiles: print last month's figure, and compare with that. */
  monthly?: boolean;
}

/** This month so far against last month up to the same day. */
export const MONTH_TILES: KpiTileSpec[] = [
  { key: 'monthSales', label: 'stockUi.dash.w.monthSales', colour: 'rgb(var(--c-primary))', money: true, monthly: true },
  { key: 'monthPurchase', label: 'stockUi.dash.w.monthPurchase', colour: 'rgb(var(--c-warning))', money: true, monthly: true },
];

interface KpiRowProps {
  /** Render a tile directly in the dashboard grid so it can move between other widgets. */
  embedded?: boolean;
  kpis?: Record<string, KpiValue>;
  isLoading?: boolean;
  /**
   * Gutter class from the dashboard's density setting. It has to be the same
   * value the widget grid below uses — see DEFAULT_COLUMNS.
   */
  gapClass?: string;
  /**
   * Which figures to show. A branch only earns a tile for something it actually
   * moves — see DEFAULT_TILES and CONSTRUCTION_TILES.
   */
  tiles?: KpiTileSpec[];
  /**
   * Column class of the widget grid this band sits above. The two dashboards
   * lay their cards out differently, so the band follows whichever it is on.
   */
  columnsClass?: string;
}

/**
 * Deliberately identical to the widget grid the band sits above.
 *
 * The two grids sit directly on top of each other, so any difference in column
 * count or gutter leaves the tiles straddling the card edges below them --
 * which is why it is the one shared constant rather than a copy.
 */
const DEFAULT_COLUMNS = DASHBOARD_GRID;

/**
 * Fixed order, fixed hue per tile.
 *
 * The hue is decoration — the label carries identity — so it never rotates
 * with the data. Green and red are deliberately absent: they are reserved for
 * genuine warnings (ageing debt, negative stock), and paying a supplier is not
 * a bad outcome that deserves a red number.
 */
export const DEFAULT_TILES: KpiTileSpec[] = [
  // Received, payment and balance are not here on purpose: the branch summary
  // card already carries all three, now with their own sparklines. Repeating
  // them would be the same number twice on one screen.
  {
    key: 'sales',
    label: 'stockUi.dash.w.todaySales',
    colour: 'rgb(var(--c-teal-500))',
    money: true,
  },
  {
    key: 'purchase',
    label: 'stockUi.dash.w.todayPurchase',
    colour: 'rgb(var(--c-amber-500))',
    money: true,
  },
  {
    key: 'newCustomers',
    label: 'stockUi.dash.w.newCustomers',
    colour: 'rgb(var(--c-cyan-500))',
  },
  { key: 'vouchers', label: 'stockUi.dash.w.todayVouchers', colour: 'rgb(var(--c-body))' },
];

/**
 * A construction site sells nothing and registers no customers of its own — it
 * draws money from head office, buys materials and pays them out — so the sales
 * and customer tiles would print a permanent zero there.
 *
 * Received and payment are left out for the same reason they are absent from
 * the default set: the summary card below already carries both, each with its
 * own sparkline, and repeating them would be the same number twice on one
 * screen.
 */
export const CONSTRUCTION_TILES: KpiTileSpec[] = [
  {
    key: 'purchase',
    label: 'stockUi.dash.w.todayPurchase',
    colour: 'rgb(var(--c-amber-500))',
    money: true,
  },
  { key: 'vouchers', label: 'stockUi.dash.w.todayVouchers', colour: 'rgb(var(--c-body))' },
];

/**
 * A trader's day is four figures: what went out of the shop, what came into the
 * godown, and the two directions money moved for both.
 *
 * Received and payment are here, though the default set leaves them out. They
 * are absent there because the shop's dashboard draws them again on its balance
 * summary card, a few inches below, each with its own sparkline — and this page
 * has no such card. Without them the row would carry the goods and none of the
 * cash, which on a trade where everything is bought and sold for money is the
 * half of the day nobody can afford to be missing.
 *
 * Customers and vouchers are dropped for the space. A branch that keeps a
 * ledger knows how many bills it wrote; it does not learn anything from being
 * told so on a tile.
 */
export const TRADING_TILES: KpiTileSpec[] = [
  {
    key: 'sales',
    label: 'stockUi.dash.w.todaySales',
    colour: 'rgb(var(--c-teal-500))',
    money: true,
  },
  {
    key: 'purchase',
    label: 'stockUi.dash.w.todayPurchase',
    colour: 'rgb(var(--c-amber-500))',
    money: true,
  },
  {
    key: 'received',
    label: 'stockUi.dash.w.todayReceived',
    colour: 'rgb(var(--c-emerald-500))',
    money: true,
  },
  {
    key: 'payment',
    label: 'stockUi.dash.w.todayPayment',
    colour: 'rgb(var(--c-rose-500))',
    money: true,
  },
];

const formatValue = (value: number, money?: boolean) => {
  const n = Math.round(Number(value) || 0);

  // thousandSeparator renders zero as "-", which reads as "no data" rather
  // than "nothing came in today". The existing balance card prints 0 here, so
  // these tiles do the same.
  if (n === 0) return '0';

  return money ? thousandSeparator(n) : String(n);
};

/**
 * Percentage change against the previous day.
 *
 * Returns null when there is no baseline: "up from zero" is not a percentage,
 * and printing ∞ or 100% there would invent a trend the data doesn't support.
 */
const changePercent = (value: number, previous: number): number | null => {
  const prev = Number(previous) || 0;
  if (prev === 0) return null;
  return (((Number(value) || 0) - prev) / Math.abs(prev)) * 100;
};

const KpiTile: React.FC<{
  label: string;
  colour: string;
  money?: boolean;
  monthly?: boolean;
  kpi?: KpiValue;
}> = ({ label: labelKey, colour, money, monthly, kpi }) => {
  // The label is a translation key (a plain string comes back unchanged).
  const { t } = useTranslation();
  const label = t(labelKey);
  const value = kpi?.value ?? 0;
  const change = changePercent(value, kpi?.previous ?? 0);
  const spark = kpi?.spark ?? [];

  const Arrow =
    change === null || change === 0
      ? FaMinus
      : change > 0
        ? FaArrowUp
        : FaArrowDown;

  return (
    <div className="flex flex-col overflow-hidden bg-[rgb(var(--c-surface))] shadow-sm ring-1 ring-[rgb(var(--c-border))] transition hover:shadow-md hover:ring-slate-300">
      <div className="px-3 pt-2.5">
        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-400">
          {label}
        </p>

        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <span className="truncate text-lg font-bold tabular-nums text-slate-700 dark:text-slate-100">
            {formatValue(value, money)}
          </span>

          {/* Direction stays in muted ink: "payment is up" is information,
              not an alarm, so it must not read as one. */}
          <span
            className="flex shrink-0 items-center gap-1 text-[10px] font-semibold tabular-nums text-slate-400 dark:text-slate-400"
            title={t(monthly ? 'stockUi.dash.comparedWithLastMonth' : 'stockUi.dash.comparedWithPreviousDay')}
          >
            <Arrow className="text-[8px]" />
            {change === null ? '—' : `${Math.abs(change).toFixed(0)}%`}
          </span>
        </div>
        {monthly ? (
          <p className="truncate text-[10px] tabular-nums text-slate-400">
            {t('stockUi.dash.lastMonthSameDays')}: {formatValue(kpi?.previous ?? 0, money)}
          </p>
        ) : null}
      </div>

      <Sparkline
        values={spark}
        stroke={colour}
        className="mt-1 h-7 w-full"
        ariaLabel={t('stockUi.dash.labelOverLastDays', { label, n: spark.length })}
      />
    </div>
  );
};

const KpiRow: React.FC<KpiRowProps> = ({
  kpis,
  embedded = false,
  isLoading,
  gapClass = 'gap-4',
  tiles = DEFAULT_TILES,
  columnsClass = DEFAULT_COLUMNS,
}) => {
  if (embedded) {
    if (isLoading && !kpis)
      return (
        <div className="h-[86px] animate-pulse bg-[rgb(var(--c-border))]" />
      );
    if (!kpis) return null;
    return (
      <>
        {tiles.map((tile) => (
          <KpiTile
            key={tile.key}
            label={tile.label}
            colour={tile.colour}
            money={tile.money}
            monthly={tile.monthly}
            kpi={kpis[tile.key]}
          />
        ))}
      </>
    );
  }

  if (isLoading && !kpis) {
    return (
      <div className={`${columnsClass} ${gapClass}`}>
        {tiles.map((tile) => (
          <div
            key={tile.key}
            className="h-[86px] animate-pulse bg-[rgb(var(--c-border))]"
          />
        ))}
      </div>
    );
  }

  if (!kpis) return null;

  return (
    <div className={`${columnsClass} ${gapClass}`}>
      {tiles.map((tile) => (
        <KpiTile
          key={tile.key}
          label={tile.label}
          colour={tile.colour}
          money={tile.money}
          kpi={kpis[tile.key]}
        />
      ))}
    </div>
  );
};

export default KpiRow;
