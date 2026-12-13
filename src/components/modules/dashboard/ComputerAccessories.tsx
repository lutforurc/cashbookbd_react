import React, { useEffect } from 'react';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getDashboard, getDashboardSummary } from './dashboardSlice';
import KpiRow, { DEFAULT_TILES, MONTH_TILES } from './KpiRow';
import DueAgingCard from './DueAgingCard';
import LowStockCard from './LowStockCard';
import StockValueCard from './StockValueCard';
import InstallmentDueCard from './InstallmentDueCard';
import BalanceSummaryCard from './BalanceSummaryCard';
import MonthlyPurchaseSalesChart from './MonthlyPurchaseSalesChart';
import DailyPurchaseChart from './DailyPurchaseChart';
import DailySalesChart from './DailySalesChart';
import { getMonthlyPurchaseSales } from './chartSlice';
import DashboardCustomizeButton, {
  DashboardWidget,
  useDashboardCustomization,
} from './dashboardCustomization';
import {
  DashboardRangeBar,
  businessTypeName,
  rangeCaption,
  useAutoRefresh,
  useCashBookRange,
  reportLinks,
  useDashboardRange,
  useViewBranch,
} from './dashboardRange';
import { CardTitle, DASHBOARD_FADE, DASHBOARD_GRID } from './dashboardKit';
import RangeCashCard from './RangeCashCard';
import BranchRollCallCard from './BranchRollCallCard';
import InterBranchTransfersCard from './InterBranchTransfersCard';
import routes from '../../services/appRoutes';
import { interBranchDashboardVisible } from '../../utils/userFeatureSettings';

/*
 * ⚠️ ONE ITEM PER TILE, NOT ONE PER ROW. The four KPI tiles sit in one band, and
 * a single switch for the lot meant turning off "New Customers" also took
 * Today's Sales off the screen. Each tile in the band is its own switch now, so
 * the ids below are `kpi-<key>` against the specs KpiRow exports as
 * DEFAULT_TILES.
 */
const NORMAL_DASHBOARD_WIDGETS: DashboardWidget[] = [
  // Head office only -- filtered out for everyone else below.
  // Titles are translation keys; the Customize panel translates them.
  { id: 'all-branches', title: 'stockUi.dash.w.allBranches' },
  { id: 'kpi-sales', title: 'stockUi.dash.w.todaySales' },
  { id: 'kpi-purchase', title: 'stockUi.dash.w.todayPurchase' },
  { id: 'kpi-newCustomers', title: 'stockUi.dash.w.newCustomers' },
  { id: 'kpi-vouchers', title: 'stockUi.dash.w.todayVouchers' },
  { id: 'kpi-monthSales', title: 'stockUi.dash.w.monthSales' },
  { id: 'kpi-monthPurchase', title: 'stockUi.dash.w.monthPurchase' },
  { id: 'summary', title: 'stockUi.dash.w.balanceSummary' },
  { id: 'summary-range', title: 'stockUi.dash.w.cashBookRange' },
  { id: 'inter-branch-transfers', title: 'stockUi.dash.w.interBranchTransfers' },
  { id: 'due-aging', title: 'stockUi.dash.receivableAgeing' },
  { id: 'payable-aging', title: 'stockUi.dash.payableAgeing' },
  { id: 'low-stock', title: 'stockUi.dash.w.lowStock' },
  { id: 'stock-value', title: 'stockUi.dash.stockOnHand' },
  { id: 'installments', title: 'stockUi.dash.installmentsDue' },
  { id: 'top-sales', title: 'stockUi.computerDash.topSalesProducts' },
  { id: 'top-purchase', title: 'stockUi.computerDash.topPurchaseProducts' },
  { id: 'daily-sales', title: 'stockUi.dash.w.dailySalesChart' },
  { id: 'daily-purchase', title: 'stockUi.dash.w.dailyPurchaseChart' },
  { id: 'monthly-purchase-sales', title: 'stockUi.dash.w.monthlyPurchaseSalesChart' },
];

const ComputerAccessories = () => {
  const { t } = useTranslation();
  const me = useSelector((s: any) => s.auth?.me);
  const settings = useSelector((s: any) => s.settings);
  const { purchaseSales } = useSelector((state) => state.charts);
  const dispatch = useDispatch();
  // The branch on the page: the user's own, or the one a head office picked.
  const view = useViewBranch();
  const branchId = view.viewBranchId;
  const topProductsSales = purchaseSales?.data?.data?.topProductsSales || [];
  const topProductsPurchase = purchaseSales?.data?.data?.topProductsPurchase || [];
  const sum = (rows: any[], key: string) =>
    rows.reduce((total, item) => total + Number(item?.[key] || 0), 0);
  const topProductsSalesQty = sum(topProductsSales, 'qty');
  const topProductsSalesAmount = sum(topProductsSales, 'amount');
  const topProductsPurchaseQty = sum(topProductsPurchase, 'qty');
  const topProductsPurchaseAmount = sum(topProductsPurchase, 'amount');

  /*
   * ⚠️ THE WINDOWS COME FROM THE PAYLOAD, NOT FROM THE BRANCH SETTING.
   *
   * The badges used to be painted from `settings`, which falls back to 7 when
   * the branch has never set one — while the server falls back to 1. A branch
   * that had never opened this screen therefore read "7 Days" over a list of
   * one day's sales, and the label was wrong in the direction nobody checks.
   * The two cards also read the same setting, so the purchase list was labelled
   * with the sales window. Whatever the server actually windowed is what the
   * badge now says; a payload from an older server shows no badge rather than a
   * wrong one.
   */
  const daysLabel = (days: unknown) => {
    if (days == null || days === '') return null;
    const n = Number(days);
    if (!n) return null;
    return n === 1 ? t('stockUi.computerDash.today') : t('stockUi.computerDash.nDays', { n });
  };
  const salesDaysLabel = daysLabel(purchaseSales?.data?.data?.topProductDays);
  const purchaseDaysLabel = daysLabel(purchaseSales?.data?.data?.topPurchaseDays);

  // Index, name, quantity, money. Shared with the footer so the two totals sit
  // under the columns they add up.
  const ROW_GRID =
    'grid grid-cols-[1.75rem_minmax(0,1fr)_4.25rem_5rem] items-center gap-2';
  const {
    density,
    orderedWidgets,
    visibleWidgets,
    isWidgetVisible,
    toggleWidget,
    moveWidget,
    setDensity,
    reset,
  } = useDashboardCustomization(
    `cashbook-normal-dashboard:${me?.id || 'user'}:${branchId || 'branch'}`,
    NORMAL_DASHBOARD_WIDGETS.filter(
      (w) =>
        (w.id !== 'all-branches' || view.isHeadOffice) &&
        (w.id !== 'inter-branch-transfers' || interBranchDashboardVisible(settings)),
    ),
    {
      dashboardKey: 'normal',
      branchId,
      enabled: Boolean(me?.id && branchId),
    },
  );
  const isCompact = density === 'compact';
  const cardRowClass = isCompact ? 'px-4 py-2' : 'px-4 py-2.5';
  const listRowClass = isCompact ? 'px-4 py-2' : 'px-4 py-2.5';
  // Feeds both the KPI row and the widget grid, so the two stay aligned.
  const dashboardGapClass = isCompact ? 'gap-3' : 'gap-4';

  /** The day's tiles, minus the ones switched off. One id per tile, `kpi-<key>`. */
  const kpiTiles = [...DEFAULT_TILES, ...MONTH_TILES].filter((tile) => isWidgetVisible(`kpi-${tile.key}`));

  const summary = useSelector((s: any) => s.dashboard?.summary);
  const summaryData = summary?.data;

  // The range windows the two daily charts; today's tiles, the ageing, the
  // godown and the two top lists are windowed by their own rules and only
  // re-read on a refresh.
  const range = useDashboardRange();
  const { tick, refresh, refreshedAt, markRefreshed } = useAutoRefresh();
  const cash = useCashBookRange(branchId, range.from, range.to, tick);
  // Where each card opens: its report, on this branch and these dates.
  const links = reportLinks(branchId, range.from, range.to);

  useEffect(() => {
    dispatch(getDashboard(branchId));
    dispatch(getDashboardSummary(branchId));
  }, [dispatch, tick, branchId]);

  useEffect(() => {
    (dispatch(getMonthlyPurchaseSales({ from: range.from, to: range.to, branch_id: branchId })) as any).finally(markRefreshed);
  }, [dispatch, tick, range.from, range.to, branchId]);

  return (
    <div>
      <HelmetTitle title={t('stockUi.dash.dashboard')} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        {/* The trade, then the dates it was read over -- the shape the trade
            dashboard has had all along. ⚠️ The name is off the branch: this
            same page is what "General Business", "LP Gas Business" and "Tiles
            and Sanitary" all land on. */}
        <div>
          <h1 className="text-lg font-bold text-slate-700 dark:text-slate-100">
            {businessTypeName(view.viewBranch)}
          </h1>
          <p className="text-xs text-slate-400">{rangeCaption(range.from, range.to, refreshedAt)}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <DashboardRangeBar range={range} view={view} onRefresh={refresh} busy={Boolean(summary?.isLoading)} />
          <DashboardCustomizeButton
            density={density}
            widgets={orderedWidgets}
            isWidgetVisible={isWidgetVisible}
            onToggleWidget={toggleWidget}
            onMoveWidget={moveWidget}
            onDensityChange={setDensity}
            onReset={reset}
          />
        </div>
      </div>

      {/* items-stretch, not items-start: every card in a row ends at the same
          line. Each card is a flex column with its footer on mt-auto, so the
          extra height goes to the body and the footers stay aligned too. */}
      <div className={`${DASHBOARD_GRID} items-stretch ${dashboardGapClass} md:text-xs ${DASHBOARD_FADE} ${summary?.isLoading ? 'opacity-60' : ''}`}>
        {/* ⚠️ NO isLoading GATE OVER THE WHOLE GRID. It used to hold back every
            card until /dashboard/data came back, so a slow request, a failed
            one or a branch whose payload never arrived left the page blank
            under the KPI row -- including the cards fed by a completely
            different endpoint. Each card waits for its own data now. */}
        {visibleWidgets.map((widget) => {
            const tile = [...DEFAULT_TILES, ...MONTH_TILES].find(tile => widget.id === `kpi-${tile.key}`);
            if (tile) return <KpiRow key={widget.id} embedded kpis={summaryData?.kpis} isLoading={summary?.isLoading} tiles={[tile]} />;
            if (widget.id === 'all-branches') {
              return (
                <div className="col-span-full min-w-0" key={widget.id}>
                  <BranchRollCallCard tick={tick} rowClass={listRowClass} />
                </div>
              );
            }
            if (widget.id === 'summary') {
              return <BalanceSummaryCard key={widget.id} rowClass={cardRowClass} href={links.cashBook} />;
            }
            if (widget.id === 'summary-range') {
              return <RangeCashCard key={widget.id} cash={cash} rowClass={cardRowClass} href={links.cashBook} />;
            }

            if (widget.id === 'inter-branch-transfers') {
              return (
                <div className="col-span-full min-w-0" key={widget.id}>
                  <InterBranchTransfersCard
                    branchId={branchId}
                    tick={tick}
                    href={routes.inter_branch}
                    canAct={view.viewingOwn}
                  />
                </div>
              );
            }

            if (widget.id === 'due-aging') {
              return (
                <DueAgingCard
                  key={widget.id}
                  aging={summaryData?.dueAging}
                  href={links.dueList}
                  isLoading={summary?.isLoading}
                />
              );
            }

            if (widget.id === 'payable-aging') {
              return (
                <DueAgingCard
                  key={widget.id}
                  aging={summaryData?.payableAging}
                  href={links.dueList}
                  isLoading={summary?.isLoading}
                  title={t('stockUi.dash.payableAgeing')}
                  overdueLabel={t('stockUi.dash.toPay')}
                  advanceLabel={t('stockUi.dash.advancePaid')}
                />
              );
            }

            if (widget.id === 'low-stock') {
              return (
                <LowStockCard
                  key={widget.id}
                  lowStock={summaryData?.lowStock}
                  isLoading={summary?.isLoading}
                />
              );
            }

            if (widget.id === 'stock-value') {
              return (
                <StockValueCard
                  key={widget.id}
                  stock={summaryData?.stock}
                  isLoading={summary?.isLoading}
                />
              );
            }

            if (widget.id === 'installments') {
              return (
                <InstallmentDueCard
                  key={widget.id}
                  installments={summaryData?.installments}
                  isLoading={summary?.isLoading}
                />
              );
            }

            if (widget.id === 'top-sales') {
              return (
              <div key={widget.id} className="relative flex flex-col overflow-hidden bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-sm ring-1 ring-[rgb(var(--c-border))] dark:text-[rgb(var(--c-text))]">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
                  <span className="min-w-0 text-sm font-bold">
                    <CardTitle href={links.salesLedger}>{t('stockUi.computerDash.topSalesProducts')}</CardTitle>
                  </span>
                  {salesDaysLabel && (
                    <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                      {salesDaysLabel}
                    </span>
                  )}
                </div>
                {/* Body */}
                <div className="hover-scrollbar max-h-72 overflow-y-auto">
                  {topProductsSales?.length > 0 ? (
                    <ul className="divide-y divide-slate-100 dark:divide-gray-700">
                      {topProductsSales.map(
                        (item, index) => {
                          const nameLength = item.name?.length || 0;
                          const fontClass =
                            nameLength <= 10
                              ? 'text-[12px]'
                              : nameLength <= 15
                                ? 'text-[11px]'
                                : 'text-[10px]';
                          return (
                            <li
                              key={item.product_id}
                              className={`${ROW_GRID} ${listRowClass} transition hover:bg-slate-50 dark:hover:bg-gray-700/50`}
                            >
                              <span className="text-[11px] font-bold tabular-nums text-slate-400 dark:text-slate-300">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <Link
                                to={links.productLedger(item.product_id, item.name)}
                                className={`min-w-0 truncate font-semibold hover:underline ${fontClass}`}
                                title={t('stockUi.dash.openProductLedger')}
                              >
                                {item.name}
                              </Link>
                              <span className={`text-right font-bold tabular-nums text-sky-600 dark:text-sky-300 ${fontClass}`}>
                                {thousandSeparator(Number(item.qty))}
                              </span>
                              {/* ⚠️ THE MONEY, BECAUSE THE UNITS LIE. A shop's
                                  best-selling line by units and its best-earning
                                  line are routinely two different products -- a
                                  phone case outsells a handset every week and
                                  does not pay the rent. The list stays ordered
                                  by quantity, which is what the card is titled;
                                  this column is where the reader sees the two
                                  answers disagree. */}
                              <span className={`text-right tabular-nums text-slate-500 dark:text-slate-300 ${fontClass}`}>
                                {thousandSeparator(Math.round(Number(item.amount) || 0))}
                              </span>
                            </li>
                          );
                        },
                      )}
                    </ul>
                  ) : (
                    <p className="px-4 py-6 text-center text-xs italic text-slate-400">
                      {t('stockUi.computerDash.noSalesFound')}
                    </p>
                  )}
                </div>

                {/* Total sits on the card floor, not directly under the last
                    row. The cards stretch to a common height, so a total left
                    mid-card leaves an empty stretch below it. It keeps the
                    body's columns so each total lands under its own figure. */}
                <div className={`mt-auto ${ROW_GRID} border-t border-[rgb(var(--c-border))] bg-slate-50 ${listRowClass} font-bold dark:bg-gray-700/50`}>
                  <span className="col-span-2 text-[12px]">{t('uiLabel.Total')}</span>
                  <span className="text-right text-[12px] tabular-nums text-sky-600 dark:text-sky-300">
                    {thousandSeparator(topProductsSalesQty)}
                  </span>
                  <span className="text-right text-[12px] tabular-nums text-slate-500 dark:text-slate-300">
                    {thousandSeparator(Math.round(topProductsSalesAmount))}
                  </span>
                </div>
              </div>
              );
            }

            if (widget.id === 'top-purchase') {
              return (
              <div key={widget.id} className="relative flex flex-col overflow-hidden bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-sm ring-1 ring-[rgb(var(--c-border))] dark:text-[rgb(var(--c-text))]">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
                  <span className="min-w-0 text-sm font-bold">
                    <CardTitle href={links.purchaseLedger}>{t('stockUi.computerDash.topPurchaseProducts')}</CardTitle>
                  </span>
                  {purchaseDaysLabel && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                      {purchaseDaysLabel}
                    </span>
                  )}
                </div>
                {/* Body */}
                <div className="hover-scrollbar max-h-72 overflow-y-auto">
                  {topProductsPurchase?.length > 0 ? (
                    <ul className="divide-y divide-slate-100 dark:divide-gray-700">
                      {topProductsPurchase.map(
                        (item, index) => {
                          const nameLength = item.name?.length || 0;
                          const fontClass =
                            nameLength <= 10
                              ? 'text-[12px]'
                              : nameLength <= 15
                                ? 'text-[11px]'
                                : 'text-[10px]';
                          return (
                            <li
                              key={item.product_id}
                              className={`${ROW_GRID} ${listRowClass} transition hover:bg-slate-50 dark:hover:bg-gray-700/50`}
                            >
                              <span className="text-[11px] font-bold tabular-nums text-slate-400 dark:text-slate-300">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <Link
                                to={links.productLedger(item.product_id, item.name)}
                                className={`min-w-0 truncate font-semibold hover:underline ${fontClass}`}
                                title={t('stockUi.dash.openProductLedger')}
                              >
                                {item.name}
                              </Link>
                              <span className={`text-right font-bold tabular-nums text-amber-600 dark:text-amber-300 ${fontClass}`}>
                                {thousandSeparator(Number(item.qty))}
                              </span>
                              <span className={`text-right tabular-nums text-slate-500 dark:text-slate-300 ${fontClass}`}>
                                {thousandSeparator(Math.round(Number(item.amount) || 0))}
                              </span>
                            </li>
                          );
                        },
                      )}
                    </ul>
                  ) : (
                    <p className="px-4 py-6 text-center text-xs italic text-slate-400">
                      {t('stockUi.computerDash.noPurchaseFound')}
                    </p>
                  )}
                </div>

                <div className={`mt-auto ${ROW_GRID} border-t border-[rgb(var(--c-border))] bg-slate-50 ${listRowClass} font-bold dark:bg-gray-700/50`}>
                  <span className="col-span-2 text-[12px]">{t('uiLabel.Total')}</span>
                  <span className="text-right text-[12px] tabular-nums text-amber-600 dark:text-amber-300">
                    {thousandSeparator(topProductsPurchaseQty)}
                  </span>
                  <span className="text-right text-[12px] tabular-nums text-slate-500 dark:text-slate-300">
                    {thousandSeparator(Math.round(topProductsPurchaseAmount))}
                  </span>
                </div>
              </div>
              );
            }

            if (widget.id === 'daily-sales') {
              return (
                <div className="col-span-full" key={widget.id}>
                  <DailySalesChart />
                </div>
              );
            }

            if (widget.id === 'daily-purchase') {
              return (
                <div className="col-span-full" key={widget.id}>
                  <DailyPurchaseChart />
                </div>
              );
            }

            if (widget.id === 'monthly-purchase-sales') {
              return (
                <div className="col-span-full" key={widget.id}>
                  <MonthlyPurchaseSalesChart />
                </div>
              );
            }

            return null;
          })}
      </div>
    </div>
  );
};

export default ComputerAccessories;
