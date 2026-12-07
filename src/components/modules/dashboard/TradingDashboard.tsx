import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FaBalanceScale,
  FaBoxes,
  FaChartLine,
  FaFileInvoiceDollar,
  FaSnowflake,
  FaTruckLoading,
} from 'react-icons/fa';

import HelmetTitle from '../../utils/others/HelmetTitle';
import {
  DashboardRangeBar,
  branchDisplayName,
  rangeCaption,
  reportLinks,
  useAutoRefresh,
  useDashboardRange,
  useViewBranch,
} from './dashboardRange';
import httpService from '../../services/httpService';
import { hasPermission } from '../../utils/permissionChecker';
import { API_TRADING_DASHBOARD_URL } from '../../services/apiRoutes';
import { getDashboard, getDashboardSummary } from './dashboardSlice';
import { getMonthlyPurchaseSales } from './chartSlice';
import KpiRow, { TRADING_TILES } from './KpiRow';
import DueAgingCard from './DueAgingCard';
import BalanceSummaryCard from './BalanceSummaryCard';
import RangeCashCard from './RangeCashCard';
import BranchRollCallCard from './BranchRollCallCard';
import InterBranchTransfersCard from './InterBranchTransfersCard';
import routes from '../../services/appRoutes';
import { interBranchDashboardVisible } from '../../utils/userFeatureSettings';
import MonthlyPurchaseSalesChart from './MonthlyPurchaseSalesChart';
import DailySalesChart from './DailySalesChart';
import DailyPurchaseChart from './DailyPurchaseChart';
import DashboardCustomizeButton, {
  DashboardWidget,
  useDashboardCustomization,
} from './dashboardCustomization';
import { CARD, CARD_FOOT, CARD_HEAD, CardTitle, DASHBOARD_FADE, DASHBOARD_GRID, Tile, count, money, share } from './dashboardKit';
import { listedValue, rankProducts } from './topProducts';

/**
 * The dashboard a trader opens the morning on: goods in, goods out, and what
 * the difference was worth.
 *
 * ⚠️ IT REPLACES THE SHOP'S, it does not decorate it. Until now a branch whose
 * business type says "Trade Business" was handed the generic page — Today
 * Sales, Today Purchase, New Customers, Low Stock — which answers what happened
 * *today* and nothing about the two questions a trader actually runs the
 * business on: what is my godown worth, and did this month's selling make
 * anything. Those are the bands below.
 *
 * ⚠️ ONE PAYLOAD, TWO KINDS OF FIGURE, and the screen says which is which where
 * they are read.
 *
 *   Stock value and the two ageing columns are POSITIONS on the day being
 *   looked at. "4,20,000 of stock" is a fact about now, not about the 1st to
 *   the 19th, and ranging it would report a branch's whole godown as this
 *   month's arrivals — which is why those bands carry no date range in their
 *   own headers and say "as at" where the figure is.
 *
 *   Gross profit and the top-items table are FLOWS and honour the range in the
 *   page header.
 *
 * ⚠️ TODAY'S SALES, TODAY'S PURCHASE AND TODAY'S CASH ARE NOT COMPUTED HERE.
 * They come from getDashboardSummary(), the same call the shop dashboard makes,
 * and are drawn by the same KpiRow — so those four tiles read identically on
 * both pages and there is one rule behind them rather than two. The month-by-
 * month chart is likewise the shop's own component over the shop's own
 * endpoint. What this page adds is the four bands the shop cannot answer.
 *
 * ⚠️ THE PROFIT FIGURE HAS A KNOWN CEILING, and the foot of the page says so.
 * It is derived on the fly from the purchase layers rather than by rebuilding
 * product_opening_stock the way Product Profit/Loss does. On whole units the
 * two agree; on fractional receipts that report's row-counting approximation
 * under-collects and this page is the correct one. A dashboard that disagreed
 * with a report in silence would be worse than either.
 *
 * ⚠️ A BAND THAT CANNOT BE READ DISAPPEARS — it never shows an error. A refusal
 * (the branch does not trade, the route cache has not been cleared since the
 * endpoint was added) leaves the bands out and draws nothing red. The note at
 * the foot says which of the two it is.
 */

/*
 * ⚠️ ONE ITEM PER CARD, NOT ONE PER BAND. A band on this page is four tiles in a
 * row with a card under them, and a single switch for the lot meant turning off
 * "Not sold in 90 days" also took the godown's value off the screen.
 *
 * The band words ('stock', 'profit', 'top-profit') survive as PERMISSION scopes
 * — see PERMISSION_BY_BAND — so a card id is read by prefix: `stock-*` is the
 * godown's door. Everything else in the id is only the gate's name.
 */
const TRADING_DASHBOARD_WIDGETS: DashboardWidget[] = [
  // Head office only -- filtered out for everyone else below.
  // Titles are translation keys; the Customize panel translates them.
  { id: 'all-branches', title: 'stockUi.dash.w.allBranches' },
  { id: 'kpi-sales', title: 'stockUi.dash.w.todaySales' },
  { id: 'kpi-purchase', title: 'stockUi.dash.w.todayPurchase' },
  { id: 'kpi-received', title: 'stockUi.dash.w.todayReceived' },
  { id: 'kpi-payment', title: 'stockUi.dash.w.todayPayment' },
  { id: 'stock-value', title: 'stockUi.dash.w.stockValue' },
  { id: 'stock-qty', title: 'stockUi.trading.w.quantityOnHand' },
  { id: 'stock-lines', title: 'stockUi.trading.w.linesInStock' },
  { id: 'stock-dead', title: 'stockUi.trading.w.notSoldLately' },
  { id: 'money-asleep', title: 'stockUi.trading.moneyAsleep' },
  { id: 'profit-sales', title: 'stockUi.trading.sales' },
  { id: 'profit-cogs', title: 'stockUi.trading.w.costOfGoods' },
  { id: 'profit-variance', title: 'stockUi.trading.w.purchaseVariance' },
  { id: 'profit-gross', title: 'stockUi.trading.w.grossProfit' },
  { id: 'profit-margin', title: 'stockUi.trading.margin' },
  { id: 'dues-balance', title: 'stockUi.dash.w.cashBook' },
  { id: 'dues-balance-range', title: 'stockUi.dash.w.cashBookRange' },
  { id: 'inter-branch-transfers', title: 'stockUi.dash.w.interBranchTransfers' },
  { id: 'dues-receivable', title: 'stockUi.dash.receivableAgeing' },
  { id: 'dues-payable', title: 'stockUi.dash.payableAgeing' },
  { id: 'dues-net', title: 'stockUi.trading.w.netPosition' },
  { id: 'top-profit', title: 'stockUi.trading.whatMadeTheMoney' },
  { id: 'top-sales', title: 'stockUi.dash.w.topSalesQty' },
  { id: 'top-sales-value', title: 'stockUi.dash.w.topSalesValue' },
  { id: 'top-purchase', title: 'stockUi.dash.w.topPurchaseQty' },
  { id: 'top-purchase-value', title: 'stockUi.dash.w.topPurchaseValue' },
  { id: 'daily-sales', title: 'stockUi.dash.w.dailySalesChart' },
  { id: 'daily-purchase', title: 'stockUi.dash.w.dailyPurchaseChart' },
  { id: 'monthly-purchase-sales', title: 'stockUi.dash.w.monthlyPurchaseSalesChart' },
];

/**
 * A quantity, not a count.
 *
 * ⚠️ NOT count(). A count is whole things — units, parties, invoices — and
 * truncating is right for all of them. A quantity is a weight as often as it is
 * a number of pieces, and this trade moves goods by the kilo: 43,294,476.00 of
 * something on this branch's own books. Rounding that to a whole number would
 * quietly report a godown that does not add up, and a trader checks it against
 * the stock report row by row.
 */
const qty = (value: number | null | undefined) => {
  const amount = Number(value ?? 0);
  return amount.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

const TradingDashboard = () => {
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();

  const currentBranch = useSelector(
    (state: any) => state.branchList?.currentBranch,
  );
  const summary = useSelector((state: any) => state.dashboard?.summary);
  const me = useSelector((state: any) => state.auth?.me);
  const settings = useSelector((state: any) => state.settings);
  const permissions =
    useSelector((state: any) => state.settings?.data?.permissions) ?? [];

  const summaryData = summary?.data;
  // The branch on the page: the user's own, or the one a head office picked.
  const view = useViewBranch();
  const branchId = view.viewBranchId;

  /*
   * ⚠️ THE GODOWN, THE MARGIN AND THE TOP TABLE ARE THE OWNER'S FIGURES. The
   * server already leaves `stock`, `profit` and `top` out of the payload
   * without the matching permission; this is the same door on the customize
   * list, so the widgets are not offered as switches that would toggle nothing.
   */
  const PERMISSION_BY_BAND: Record<string, string> = {
    stock: 'dashboard.stock.view',
    profit: 'dashboard.profit.view',
    'top-profit': 'dashboard.top.profit.view',
  };
  /*
   * ⚠️ BY PREFIX, because the list is cards now and the permissions are still
   * per band: `stock-dead` is the godown's door and `profit-margin` the margin's.
   * Twenty ids written against three permissions would be twenty places to
   * forget one, and a card whose permission was forgotten is offered as a switch
   * that toggles nothing.
   */
  const isPermitted = (id: string) =>
    Object.entries(PERMISSION_BY_BAND).every(
      ([band, permission]) =>
        !(id === band || id.startsWith(`${band}-`)) ||
        hasPermission(permissions, permission),
    );
  const widgets = TRADING_DASHBOARD_WIDGETS.filter(
    (w) =>
      isPermitted(w.id) &&
      (w.id !== 'all-branches' || view.isHeadOffice) &&
      (w.id !== 'inter-branch-transfers' || interBranchDashboardVisible(settings)),
  );

  const [payload, setPayload] = useState<any>(null);
  /**
   * ⚠️ "Nothing has answered yet" and "nothing answered at all" are different
   * pages, and without this they render the same. The note at the foot claims a
   * band was left out rather than shown empty, and it has no business saying
   * that while the request is still in the air.
   */
  const [settled, setSettled] = useState(false);

  const {
    density,
    orderedWidgets,
    isWidgetVisible,
    toggleWidget,
    moveWidget,
    setDensity,
    reset,
  } = useDashboardCustomization(
    `cashbook-trading-dashboard:${me?.id || 'user'}:${branchId || 'branch'}`,
    widgets,
    {
      dashboardKey: 'trading',
      branchId,
      enabled: Boolean(me?.id && branchId),
    },
  );

  const isCompact = density === 'compact';
  const gap = isCompact ? 'gap-3' : 'gap-4';
  const rowClass = isCompact ? 'px-4 py-2' : 'px-4 py-2.5';

  // The range the month-figures are read over, and the refresh. The server
  // takes any range up to a year (MAX_DAYS), so this page never knows the rule.
  const range = useDashboardRange();
  const { tick, refresh, refreshedAt, markRefreshed } = useAutoRefresh();
  // Where each card opens: its report, on this branch and these dates.
  const links = reportLinks(branchId, range.from, range.to);

  useEffect(() => {
    dispatch(getDashboard(branchId)); // the cash-book card's figures
    dispatch(getDashboardSummary(branchId));
    dispatch(getMonthlyPurchaseSales({ from: range.from, to: range.to, branch_id: branchId }));
  }, [dispatch, tick, range.from, range.to, branchId]);

  useEffect(() => {
    if (!branchId) return;

    let alive = true;
    setSettled(false);

    const { from: monthStart, to: today } = range;

    /*
     * One read, because the server is where the pieces are made to agree: the
     * margin and the top-items table are summed over the same vouchers, and the
     * stock value and the dead list come off the same layer walk. The browser
     * sums neither.
     *
     * ⚠️ The empty catch is the behaviour, not a swallowed bug — see the header.
     */
    httpService
      .get(API_TRADING_DASHBOARD_URL, {
        params: { from: monthStart, to: today, branch_id: branchId },
      })
      .then((response) => {
        if (!alive) return;
        setPayload(response?.data?.data?.data ?? null);
        setSettled(true);
        markRefreshed();
      })
      .catch(() => {
        if (alive) {
          setPayload(null);
          setSettled(true);
        }
      });

    return () => {
      alive = false;
    };
  }, [branchId, range.from, range.to, tick]);

  const stock = payload?.stock;
  const profit = payload?.profit;
  const dues = payload?.dues;
  const top: any[] = Array.isArray(payload?.top) ? payload.top : [];
  const topSales: any[] = Array.isArray(payload?.top_sales) ? payload.top_sales : [];
  const topPurchase: any[] = Array.isArray(payload?.top_purchase)
    ? payload.top_purchase
    : [];
  // The same two windows ranked by value, sent separately by the server so the
  // value cards are a rank over the whole window and not the unit list's five.
  const topSalesValue: any[] = Array.isArray(payload?.top_sales_value)
    ? payload.top_sales_value
    : [];
  const topPurchaseValue: any[] = Array.isArray(payload?.top_purchase_value)
    ? payload.top_purchase_value
    : [];

  const dead: any[] = Array.isArray(stock?.dead) ? stock.dead : [];
  const deadDays = Number(stock?.dead_days ?? 60);

  /** What the five listed lines made between them. */
  const topProfit = listedValue(top, 'profit');

  /*
   * A margin on no sales is not nought per cent, it is a question with no
   * answer — and the server sends null rather than 0 for exactly that reason.
   * Printing "0%" there would read as "sold at cost", which is a claim.
   */
  const margin =
    profit?.margin === null || profit?.margin === undefined
      ? '—'
      : `${profit.margin}%`;

  /*
   * What the purchase bills said over what the godown took in.
   *
   * ⚠️ THE BAND GROWS A TILE ONLY WHEN THERE IS SOMETHING TO SAY. Goods are
   * bought by the bill and received by the weighbridge, and on most months the
   * two agree — a permanent tile reading 0 would sit there every month to be
   * read once. When they do not agree the tile appears, and it is positive when
   * more was billed than arrived, which is the direction that costs money.
   */
  const variance = Number(profit?.variance || 0);

  /*
   * The four lists: rank, product, and the one figure the card is about -- the
   * same card, once per question. A branch's fastest-moving line and its
   * highest-earning line are routinely two different products, so quantity and
   * value are ranked separately, each card ordered by its own metric and never
   * by the other card's, and each drawing only its own figure. "What Made the
   * Money" is the same card by profit; its header says why the three must not
   * be read as the same question.
   */
  const productCard = (
    id: string,
    title: string,
    rows: any[],
    metric: 'qty' | 'amount',
    tone: string,
    days: number,
    href: string,
  ): React.ReactNode => {
    if (!isWidgetVisible(id) || rows.length === 0) return null;
    /*
     * ⚠️ RANKED HERE, BY THE CARD'S OWN METRIC. The server sends each list in
     * its own order -- units for the quantity card, money for the value card --
     * but sorting on the metric the card is titled for is what keeps the two
     * from ever sharing an order, whatever order they arrive in.
     */
    const byQuantity = metric === 'qty';
    const ranked = rankProducts(rows, metric);
    const units = (n: number | null | undefined) =>
      Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    // The card's own figure, in the card's own unit -- money for the value
    // cards, a quantity for the unit cards. Nothing else is formatted here.
    const format = (value: number | null | undefined) =>
      byQuantity ? units(value) : money(value);
    // The window the server actually counted -- the branch's own setting, not
    // the page's month -- said in the foot so the list is not read as the month.
    const windowLabel = (d: number) =>
      d === 1 ? t('stockUi.dash.today') : t('stockUi.dash.lastNDays', { n: d });
    const window = windowLabel(days);
    return (
      <div className={`mb-4 ${CARD}`}>
        <div className={CARD_HEAD}>
          <CardTitle href={href}>{t(title)}</CardTitle>
          <span className="shrink-0 text-[11px] font-normal text-slate-400">
            {byQuantity ? t('stockUi.dash.byQuantity') : t('stockUi.dash.byValue')}
          </span>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-gray-700">
          {ranked.map((row, index) => (
            <li
              key={row.id}
              className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 ${rowClass} text-[12px] transition hover:bg-slate-50 dark:hover:bg-gray-700/50`}
            >
              <span className="text-[11px] font-bold tabular-nums text-slate-400 dark:text-slate-300">
                {String(index + 1).padStart(2, '0')}
              </span>
              {/* The product's own ledger, on this branch and range. */}
              <Link
                to={links.productLedger(row.id, row.name)}
                title={t('stockUi.dash.openProductLedger')}
                className="min-w-0 truncate font-semibold text-slate-700 hover:underline dark:text-slate-100"
              >
                {row.name}
              </Link>
              <span
                className={`shrink-0 whitespace-nowrap text-right font-bold tabular-nums ${tone}`}
              >
                {format(row?.[metric])}
              </span>
            </li>
          ))}
        </ul>

        <div
          className={`${CARD_FOOT} justify-between gap-3 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))]`}
        >
          <span className="min-w-0 truncate text-slate-500 dark:text-slate-300">
            {t('stockUi.dash.topN', { n: ranked.length })} · {window}
          </span>
          <span className={`shrink-0 font-bold tabular-nums ${tone}`}>
            {format(listedValue(ranked, metric))}
          </span>
        </div>
      </div>
    );
  };

  const renderWidget = (id: string): React.ReactNode => {
    const tile = TRADING_TILES.find((tile) => id === `kpi-${tile.key}`);
    if (tile)
      return (
        <KpiRow
          embedded
          kpis={summaryData?.kpis}
          isLoading={summary?.isLoading}
          tiles={[tile]}
        />
      );
    switch (id) {
      case 'inter-branch-transfers':
        return (
          <InterBranchTransfersCard
            branchId={branchId}
            tick={tick}
            href={routes.inter_branch}
            canAct={view.viewingOwn}
          />
        );
      case 'stock-value':
        return (
          stock &&
          (isWidgetVisible('stock-value') ? (
            <Tile
              label={t('stockUi.trading.stockValue')}
              value={money(stock.value)}
              working={t('stockUi.trading.stockValueWorking')}
              icon={<FaBoxes className="text-[11px] text-slate-400" />}
              lead
              tone="text-primary dark:text-secondary"
              hint={t('stockUi.trading.stockValueHint')}
            />
          ) : null)
        );
      case 'stock-qty':
        return (
          stock &&
          (isWidgetVisible('stock-qty') ? (
            <Tile
              label={t('stockUi.trading.quantityOnHand')}
              value={qty(stock.qty)}
              working={t('stockUi.trading.quantityOnHandWorking')}
              icon={<FaTruckLoading className="text-[11px] text-slate-400" />}
            />
          ) : null)
        );
      case 'stock-lines':
        return (
          stock &&
          (isWidgetVisible('stock-lines') ? (
            <Tile
              label={t('stockUi.trading.linesInStock')}
              value={count(stock.items)}
              working={t('stockUi.trading.linesInStockWorking')}
              icon={
                <FaFileInvoiceDollar className="text-[11px] text-slate-400" />
              }
            />
          ) : null)
        );
      case 'stock-dead':
        return (
          stock &&
          (isWidgetVisible('stock-dead') ? (
            <Tile
              label={t('stockUi.trading.notSoldInDays', { n: deadDays })}
              value={money(stock.dead_value)}
              working={
                Number(stock.dead_items) === 1
                  ? t('stockUi.trading.lineSittingStill', { n: count(stock.dead_items) })
                  : t('stockUi.trading.linesSittingStill', { n: count(stock.dead_items) })
              }
              icon={<FaSnowflake className="text-[11px] text-sky-500" />}
              tone={
                Number(stock.dead_value) > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : undefined
              }
            />
          ) : null)
        );
      case 'money-asleep':
        return (
          stock &&
          (isWidgetVisible('money-asleep') && dead.length > 0 ? (
            <div>
              <div className={CARD}>
                <div className={CARD_HEAD}>
                  <span className="truncate">{t('stockUi.trading.moneyAsleep')}</span>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                    {t('stockUi.trading.nPlusDays', { n: deadDays })}
                  </span>
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-gray-700">
                  {dead.map((item) => (
                    <li
                      key={item.id}
                      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 ${rowClass} text-[12px] transition hover:bg-slate-50 dark:hover:bg-gray-700/50`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-700 dark:text-slate-100">
                          {item.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {t('stockUi.trading.qtyOnHand', { qty: qty(item.qty) })} ·{' '}
                          {/* ⚠️ "never" is a different
                          claim from "a long time ago", and a product nobody has
                          ever bought is the one most likely to be a buying
                          mistake — so it is said in words rather than as a
                          number of days nobody can check. */}
                          {item.idle_days === null ||
                          item.idle_days === undefined
                            ? t('stockUi.trading.neverSold')
                            : t('stockUi.trading.lastSoldDaysAgo', { n: count(item.idle_days) })}
                        </p>
                      </div>
                      <span className="text-right font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {money(item.value)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div
                  className={`${CARD_FOOT} justify-between gap-3 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] font-bold`}
                >
                  <span className="min-w-0 truncate text-slate-500 dark:text-slate-300">
                    {dead.length < Number(stock.dead_items)
                      ? t('stockUi.trading.worstNOfM', { n: dead.length, m: count(stock.dead_items) })
                      : t('stockUi.trading.allOfIt')}
                  </span>
                  <span className="shrink-0 tabular-nums text-amber-600 dark:text-amber-400">
                    {money(listedValue(dead, 'value'))}
                  </span>
                </div>
              </div>
            </div>
          ) : null)
        );
      case 'profit-sales':
        return (
          profit &&
          (isWidgetVisible('profit-sales') ? (
            <Tile
              label={t('stockUi.trading.sales')}
              value={money(profit.sales)}
              working={
                Number(profit.invoices) === 1
                  ? t('stockUi.trading.invoiceBilled', { n: count(profit.invoices), qty: qty(profit.sold_qty) })
                  : t('stockUi.trading.invoicesBilled', { n: count(profit.invoices), qty: qty(profit.sold_qty) })
              }
              icon={
                <FaFileInvoiceDollar className="text-[11px] text-slate-400" />
              }
            />
          ) : null)
        );
      case 'profit-cogs':
        return (
          profit &&
          (isWidgetVisible('profit-cogs') ? (
            <Tile
              label={t('stockUi.trading.costOfGoods')}
              value={money(profit.cogs)}
              working={t('stockUi.trading.costOfGoodsWorking')}
              icon={<FaTruckLoading className="text-[11px] text-slate-400" />}
            />
          ) : null)
        );
      case 'profit-variance':
        return (
          profit &&
          (isWidgetVisible('profit-variance') && variance !== 0 ? (
            <Tile
              label={t('stockUi.trading.purchaseVariance')}
              value={money(variance)}
              working={
                variance > 0
                  ? t('stockUi.trading.shortOnBilled', { amount: money(profit.purchase_billed) })
                  : t('stockUi.trading.overOnBilled', { amount: money(profit.purchase_billed) })
              }
              icon={<FaBalanceScale className="text-[11px] text-slate-400" />}
              tone={
                variance > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }
              hint={t('stockUi.trading.purchaseVarianceHint')}
            />
          ) : null)
        );
      case 'profit-gross':
        return (
          profit &&
          (isWidgetVisible('profit-gross') ? (
            <Tile
              label={t('stockUi.trading.grossProfit')}
              value={money(profit.gross)}
              working={
                variance !== 0
                  ? t('stockUi.trading.salesLessCostLessVariance')
                  : t('stockUi.trading.salesLessCost')
              }
              lead
              tone={
                Number(profit.gross) < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }
            />
          ) : null)
        );
      case 'profit-margin':
        return (
          profit &&
          (isWidgetVisible('profit-margin') ? (
            <Tile
              label={t('stockUi.trading.margin')}
              value={margin}
              working={t('stockUi.trading.marginWorking')}
              icon={<FaChartLine className="text-[11px] text-slate-400" />}
              hint={t('stockUi.trading.marginHint')}
            />
          ) : null)
        );
      case 'dues-balance':
        return (
          dues &&
          (isWidgetVisible('dues-balance') ? (
            <BalanceSummaryCard rowClass={rowClass} href={links.cashBook} />
          ) : null)
        );
      case 'dues-balance-range':
        return isWidgetVisible('dues-balance-range') ? (
          <RangeCashCard cash={payload?.cash} rowClass={rowClass} href={links.cashBook} />
        ) : null;
      case 'dues-receivable':
        return (
          dues &&
          (isWidgetVisible('dues-receivable') ? (
            <DueAgingCard aging={dues.receivable} href={links.dueList} />
          ) : null)
        );
      case 'dues-payable':
        return (
          dues &&
          (isWidgetVisible('dues-payable') ? (
            <DueAgingCard
              aging={dues.payable}
              href={links.dueList}
              title={t('stockUi.dash.payableAgeing')}
              overdueLabel={t('stockUi.dash.toPay')}
              advanceLabel={t('stockUi.dash.advancePaid')}
            />
          ) : null)
        );
      case 'dues-net':
        return (
          dues &&
          (isWidgetVisible('dues-net') ? (
            <Tile
              label={t('stockUi.trading.netPosition')}
              value={money(dues.net)}
              working={t('stockUi.trading.netPositionWorking')}
              icon={<FaBalanceScale className="text-[11px]" />}
              tone={
                Number(dues.net) < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-700 dark:text-slate-100'
              }
              hint={t('stockUi.trading.netPositionHint')}
            />
          ) : null)
        );
      case 'top-profit':
        return isWidgetVisible('top-profit') && top.length > 0 ? (
          <div className={`mb-4 ${CARD}`}>
            <div className={CARD_HEAD}>
              <span className="truncate">{t('stockUi.trading.whatMadeTheMoney')}</span>
              <span className="shrink-0 text-[11px] font-normal text-slate-400">
                {t('stockUi.trading.byProfit')}
              </span>
            </div>

            <ul className="divide-y divide-slate-100 dark:divide-gray-700">
              {top.map((row, index) => (
                <li
                  key={row.id}
                  className={`grid grid-cols-[2rem_minmax(0,1fr)_auto_auto] items-center gap-2 ${rowClass} text-[12px] transition hover:bg-slate-50 dark:hover:bg-gray-700/50`}
                >
                  <span className="text-[11px] font-bold tabular-nums text-slate-400 dark:text-slate-300">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <Link
                      to={links.productLedger(row.id, row.name)}
                      title={t('stockUi.dash.openProductLedger')}
                      className="block truncate font-semibold text-slate-700 hover:underline dark:text-slate-100"
                    >
                      {row.name}
                    </Link>
                    <p className="truncate text-[11px] text-slate-400">
                      {t('stockUi.trading.soldAndCost', { sold: money(row.sales), cost: money(row.cogs) })}
                    </p>
                  </div>
                  <span className="w-14 shrink-0 text-right text-[11px] tabular-nums text-slate-400">
                    {row.margin === null || row.margin === undefined
                      ? '—'
                      : `${row.margin}%`}
                  </span>
                  <span
                    className={`w-24 shrink-0 text-right font-bold tabular-nums ${
                      Number(row.profit) < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {money(row.profit)}
                  </span>
                </li>
              ))}
            </ul>

            <div
              className={`${CARD_FOOT} justify-between gap-3 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))]`}
            >
              {/* ⚠️ The footer says how much of the month these rows are, because
                five rows above a big number reads as the whole of it. A line
                that lost money is worth seeing sooner than a thin profit, so
                the five are the five best — and on a month that went wrong the
                best of them can still be a loss. */}
              <span className="min-w-0 truncate text-slate-500 dark:text-slate-300">
                {t('stockUi.dash.topN', { n: top.length })}
                {/* ⚠️ A share of a NEGATIVE gross is not a share of anything —
                  percent-of-a-loss reads as a percent of a profit and would be
                  the wrong number with the right sign. Said only when there is
                  a profit for these rows to be a share of. */}
                {profit && Number(profit.gross) > 0
                  ? ` · ${t('stockUi.trading.pctOfGrossProfit', { pct: share(topProfit, Number(profit.gross)) })}`
                  : ''}
              </span>
              <span
                className={`shrink-0 font-bold tabular-nums ${
                  topProfit < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {money(topProfit)}
              </span>
            </div>
          </div>
        ) : null;
      case 'top-sales':
        return productCard(
          'top-sales',
          'stockUi.dash.topSalesByQty',
          topSales,
          'qty',
          'text-emerald-600 dark:text-emerald-400',
          Number(payload?.top_sales_days) || 1,
          links.salesLedger,
        );
      case 'top-sales-value':
        return productCard(
          'top-sales-value',
          'stockUi.dash.topSalesByValue',
          topSalesValue,
          'amount',
          'text-emerald-600 dark:text-emerald-400',
          Number(payload?.top_sales_days) || 1,
          links.salesLedger,
        );
      case 'top-purchase':
        return productCard(
          'top-purchase',
          'stockUi.dash.topPurchaseByQty',
          topPurchase,
          'qty',
          'text-primary dark:text-secondary',
          Number(payload?.top_purchase_days) || 1,
          links.purchaseLedger,
        );
      case 'top-purchase-value':
        return productCard(
          'top-purchase-value',
          'stockUi.dash.topPurchaseByValue',
          topPurchaseValue,
          'amount',
          'text-primary dark:text-secondary',
          Number(payload?.top_purchase_days) || 1,
          links.purchaseLedger,
        );
      case 'all-branches':
        return isWidgetVisible('all-branches') ? (
          <div className="mb-4">
            <BranchRollCallCard tick={tick} rowClass={rowClass} />
          </div>
        ) : null;
      case 'daily-sales':
        return isWidgetVisible('daily-sales') ? (
          <div className="mb-4">
            <DailySalesChart />
          </div>
        ) : null;
      case 'daily-purchase':
        return isWidgetVisible('daily-purchase') ? (
          <div className="mb-4">
            <DailyPurchaseChart />
          </div>
        ) : null;
      case 'monthly-purchase-sales':
        return isWidgetVisible('monthly-purchase-sales') ? (
          <div className="mb-4">
            <MonthlyPurchaseSalesChart />
          </div>
        ) : null;
      default:
        return null;
    }
  };

  return (
    <div>
      <HelmetTitle title={t('stockUi.dash.dashboard')} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-700 dark:text-slate-100">
            {branchDisplayName(payload?.branch || currentBranch) || t('stockUi.trading.theTrade')}
          </h1>
          <p className="text-xs text-slate-400">
            {payload?.from && payload?.to
              ? rangeCaption(payload.from, payload.to, refreshedAt)
              : t('stockUi.trading.readingGodown')}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <DashboardRangeBar range={range} view={view} onRefresh={refresh} busy={!settled} />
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

      {/* ------------------------------------------------------------ */}
      {/* Today. The shop's own call and the shop's own tiles, so these four
          read the same on both pages. */}
      {/* ------------------------------------------------------------ */}
      {/* Every card in a row stands as tall as the tallest: the grid stretches
          the cell and the card fills it. Each card is a flex column with its
          foot on mt-auto, so the extra height opens between list and foot
          rather than under the foot. The cards' own mb-4 is taken off here:
          a full-height card plus a margin is taller than its cell. */}
      <div className={`${DASHBOARD_GRID} ${gap} ${DASHBOARD_FADE} ${settled ? '' : 'opacity-60'}`}>
        {orderedWidgets
          .filter((widget) => isWidgetVisible(widget.id))
          .map((widget) => {
            const content = renderWidget(widget.id);
            if (!content) return null;
            return (
              <div
                key={widget.id}
                className={
                  'min-w-0 *:h-full *:mb-0 ' +
                  (['all-branches', 'inter-branch-transfers', 'daily-sales', 'daily-purchase', 'monthly-purchase-sales'].includes(widget.id)
                    ? 'col-span-full'
                    : widget.id === 'money-asleep'
                      ? // Two cards wide only where there are surely two columns
                        // to span: a span on a one-column grid overflows it.
                        'xl:col-span-2'
                      : '')
                }
              >
                {content}
              </div>
            );
          })}
      </div>

      {/* ⚠️ Said once, at the foot, rather than as an error on every band that
          came back empty. */}
      {settled && !payload ? (
        <p className="mt-4 text-[11px] leading-snug text-slate-400">
          {t('stockUi.trading.nothingReadNote')}
        </p>
      ) : null}

      {/* ⚠️ And the one disagreement worth naming where the figure is read. The
          report is one link away and will not always agree to the paisa. */}
      {profit ? (
        <p className="mt-2 text-[11px] leading-snug text-slate-400">
          {t('stockUi.trading.grossProfitNote')}
        </p>
      ) : null}
    </div>
  );
};

export default TradingDashboard;
