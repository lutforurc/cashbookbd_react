import { formatAppDate } from '../../utils/utils-functions/appDate';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  FaBuilding,
  FaCar,
  FaExclamationTriangle,
  FaHourglassHalf,
  FaKey,
  FaRegCalendarAlt,
  FaRegClock,
  FaUsers,
  FaWallet,
} from 'react-icons/fa';

import HelmetTitle from '../../utils/others/HelmetTitle';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import routes from '../../services/appRoutes';
import { formatDayMonthYear } from '../../utils/utils-functions/formatDate';
import { API_REAL_ESTATE_DASHBOARD_URL } from '../../services/apiRoutes';
import { getDashboard } from './dashboardSlice';
import DashboardCustomizeButton, {
  DashboardWidget,
  useDashboardCustomization,
} from './dashboardCustomization';
import {
  DashboardRangeBar,
  businessTypeName,
  branchDisplayName,
  rangeCaption,
  useAutoRefresh,
  useCashBookRange,
  reportLinks,
  useDashboardRange,
  useViewBranch,
} from './dashboardRange';
import RangeCashCard from './RangeCashCard';
import BranchRollCallCard from './BranchRollCallCard';
import InterBranchTransfersCard from './InterBranchTransfersCard';
import { interBranchDashboardVisible } from '../../utils/userFeatureSettings';
// money(), count(), share(), CARD, CARD_HEAD and Tile moved to the shared kit so
// the trading dashboard cannot drift away from this one on how a taka is
// written. Nothing here changed but where they are read from.
import { CARD, CARD_HEAD, CardTitle, DASHBOARD_FADE, DASHBOARD_GRID, Tile, count, money, share } from './dashboardKit';

/**
 * The dashboard a developer opens the morning on: flats, plots and parking.
 *
 * ⚠️ IT REPLACES THE SHOP'S, it does not decorate it. The generic dashboard
 * answers what sold, what was bought, how many new customers arrived and what
 * the stock is short of — on a branch selling flats every one of those reads
 * nought forever, and four empty tiles at the top of the page teach a person
 * that the page is not worth looking at. What an estate actually asks is: what
 * is left to sell, what have I sold, what has come in, and who still owes me.
 *
 * ⚠️ EVERY FIGURE IS THE MODULE'S OWN, out of one call on the server. Nothing
 * here counts a unit or sums a receipt in the browser: the sold-units list is
 * paginated and the receipts list is paginated, so a browser-side total would
 * quietly be a total of the first page. And the receipt rule is copied from the
 * sold-units screen on purpose — Received here has to equal Received there to
 * the taka, because the first thing anybody does with a dashboard is check it
 * against the screen it links to.
 *
 * ⚠️ ONE BAND IS RANGED AND THE REST ARE NOT. Inventory, the sales book and the
 * installments standing are TODAY'S POSITIONS — "23 units left" is a standing,
 * not something that happened between the 1st and the 19th, and ranging it
 * would report a branch's whole estate as this month's. Only the takings band
 * honours the range, and the sales band says so in its own footer so that the
 * biggest figure on the page is not read as a month's work.
 *
 * ⚠️ A BAND THAT CANNOT BE READ DISAPPEARS — it never shows an error. The
 * permission is real.estate.view, granted per role, and a user without it gets
 * the same quiet page a stale route cache produces. A red box on the front page
 * for a permission nobody knew existed is worse than a missing tile; the note
 * at the foot of the page says which of the two it is.
 */

/*
 * ⚠️ ONE ITEM PER CARD, NOT ONE PER BAND. The sales band is four tiles in a row
 * and the inventory band is six, and a single switch for the lot meant turning
 * off "Parking sold" also took the lead Outstanding tile off the screen. The
 * four bands that are one card each keep the id they always had, so a layout
 * saved before this change still reads.
 */
const REAL_ESTATE_DASHBOARD_WIDGETS: DashboardWidget[] = [
  // Head office only -- filtered out for everyone else below.
  // Titles are translation keys; the Customize panel translates them.
  { id: 'all-branches', title: 'stockUi.dash.w.allBranches' },
  { id: 'sales-booked', title: 'stockUi.dash.re.w.bookedValue' },
  { id: 'sales-received', title: 'uiLabel.Received' },
  { id: 'sales-outstanding', title: 'uiLabel.Outstanding' },
  { id: 'sales-buyers', title: 'stockUi.dash.re.buyers' },
  // The handover method's books (real estate steps 1-5); shown only where the
  // company has the RE_* heads, which the API reports as books = null otherwise.
  { id: 'books-wip', title: 'stockUi.dash.re.w.constructionWip' },
  { id: 'books-advance', title: 'stockUi.dash.re.w.advanceNotIncome' },
  { id: 'books-handover', title: 'stockUi.dash.re.w.handedOver' },
  { id: 'inventory-units-left', title: 'stockUi.dash.re.w.unitsLeft' },
  { id: 'inventory-units-sold', title: 'stockUi.dash.re.w.unitsSold' },
  { id: 'inventory-parking-left', title: 'stockUi.dash.re.w.parkingLeft' },
  { id: 'inventory-parking-sold', title: 'stockUi.dash.re.w.parkingSold' },
  { id: 'inventory-withdrawn', title: 'stockUi.dash.re.withdrawn' },
  { id: 'inventory-being-built', title: 'stockUi.dash.re.w.beingBuilt' },
  { id: 'projects', title: 'stockUi.dash.re.w.projectByProject' },
  { id: 'collection', title: 'stockUi.hotelDash.w.moneyTaken' },
  { id: 'installments', title: 'stockUi.dash.re.installments' },
  { id: 'balance', title: 'stockUi.dash.w.cashBook' },
  { id: 'balance-range', title: 'stockUi.dash.w.cashBookRange' },
  { id: 'inter-branch-transfers', title: 'stockUi.dash.w.interBranchTransfers' },
];


const RealEstateDashboard = () => {
  const dispatch = useDispatch<any>();

  const settings = useSelector((state: any) => state.settings);
  const dashboard = useSelector((state: any) => state.dashboard);
  const me = useSelector((state: any) => state.auth?.me);
  const { t } = useTranslation('common');

  // The branch on the page: the user's own, or the one a head office picked.
  const view = useViewBranch();
  const branchId = view.viewBranchId;

  const [payload, setPayload] = useState<any>(null);
  /**
   * ⚠️ "Nothing has answered yet" and "nothing answered at all" are different
   * pages, and without this they render the same. The note at the foot of the
   * page claims a band was left out rather than shown empty, and it has no
   * business saying that while the request is still in the air.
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
    `cashbook-real-estate-dashboard:${me?.id || 'user'}:${branchId || 'branch'}`,
    REAL_ESTATE_DASHBOARD_WIDGETS.filter(
      (w) =>
        (w.id !== 'all-branches' || view.isHeadOffice) &&
        (w.id !== 'inter-branch-transfers' || interBranchDashboardVisible(settings)),
    ),
    {
      dashboardKey: 'real-estate',
      branchId,
      enabled: Boolean(me?.id && branchId),
    },
  );

  const isCompact = density === 'compact';
  const gap = isCompact ? 'gap-3' : 'gap-4';
  const rowClass = isCompact ? 'px-4 py-2' : 'px-4 py-2.5';

  // The range the period bands are read over, and the refresh.
  const range = useDashboardRange();
  const { tick, refresh, refreshedAt, markRefreshed } = useAutoRefresh();
  const cash = useCashBookRange(branchId, range.from, range.to, tick);
  // Where each card opens: its report, on this branch and these dates.
  const links = reportLinks(branchId, range.from, range.to);

  useEffect(() => {
    dispatch(getDashboard(branchId));
  }, [dispatch, tick, branchId]);

  useEffect(() => {
    if (!branchId) return;

    let alive = true;
    setSettled(false);

    const { from: monthStart, to: today } = range;

    /*
     * One read, because the server is where the pieces are made to agree: the
     * sales book and the sold-units list share a payment subquery, and the
     * takings band and the sales band would drift apart if the browser summed
     * either of them itself.
     *
     * ⚠️ The empty catch is the behaviour, not a swallowed bug — see the
     * header. A refusal (no permission, wrong business type, a route cache that
     * has not been cleared) leaves every band out and draws nothing red.
     */
    httpService
      .get(API_REAL_ESTATE_DASHBOARD_URL, {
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

  const inventory = payload?.inventory;
  const sales = payload?.sales;
  const collection = payload?.collection;
  const installments = payload?.installments;
  const books = payload?.books;
  const projects: any[] = Array.isArray(payload?.by_project)
    ? payload.by_project
    : [];

  /*
   * ⚠️ Sold and available are the two halves of the switch, and withdrawn is
   * neither. `inactive` is a unit taken off the market — a dispute, a
   * re-plan — and the Unit List screen prints it as its own status, so it gets
   * its own tile when there is one and no tile at all when there is not.
   * Folding it into "units left" would advertise a flat nobody can sell.
   */
  const hasWithdrawn = Number(inventory?.total?.inactive ?? 0) > 0;
  const hasUnbuilt = Number(inventory?.total?.under_development ?? 0) > 0;

  const renderWidget = (id: string): React.ReactNode => {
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
      case 'sales-booked':
        return (
          sales &&
          (isWidgetVisible('sales-booked') ? (
            <Tile
              label={t('stockUi.dash.re.bookedValue')}
              value={money(sales.booked_value)}
              working={
                Number(sales.sale_count) === 1
                  ? t('stockUi.dash.re.liveSaleAllTime', { n: count(sales.sale_count) })
                  : t('stockUi.dash.re.liveSalesAllTime', { n: count(sales.sale_count) })
              }
              icon={<FaBuilding className="text-[11px] text-slate-400" />}
            />
          ) : null)
        );
      case 'sales-received':
        return (
          sales &&
          (isWidgetVisible('sales-received') ? (
            <Tile
              label={t('uiLabel.Received')}
              value={money(sales.received)}
              working={t('stockUi.dash.re.receivedWorking')}
              tone="text-emerald-600 dark:text-emerald-400"
            />
          ) : null)
        );
      case 'sales-outstanding':
        return (
          sales &&
          (isWidgetVisible('sales-outstanding') ? (
            <Tile
              label={t('uiLabel.Outstanding')}
              value={money(sales.outstanding)}
              working={t('stockUi.dash.re.stillToCollect')}
              lead
              tone="text-primary dark:text-secondary"
            />
          ) : null)
        );
      case 'sales-buyers':
        return (
          sales &&
          (isWidgetVisible('sales-buyers') ? (
            <Tile
              label={t('stockUi.dash.re.buyers')}
              value={count(sales.buyer_count)}
              working={
                t('stockUi.dash.re.salesBetweenThem', { n: count(sales.sale_count) }) +
                (Number(sales.parking_only_sales) > 0
                  ? ` · ${t('stockUi.dash.re.parkingOnly', { n: count(sales.parking_only_sales) })}`
                  : '')
              }
              icon={<FaUsers className="text-[11px] text-indigo-500" />}
            />
          ) : null)
        );
      case 'books-wip':
        return (
          books &&
          (isWidgetVisible('books-wip') ? (
            <Tile
              label={t('reDashboard.wip')}
              value={money(books.wip)}
              working={t('reDashboard.wipHint')}
              icon={<FaBuilding className="text-[11px] text-sky-500" />}
              tone="text-sky-600 dark:text-sky-400"
            />
          ) : null)
        );
      case 'books-advance':
        return (
          books &&
          (isWidgetVisible('books-advance') ? (
            <Tile
              label={t('reDashboard.advance')}
              value={money(books.advance)}
              working={t('reDashboard.advanceHint')}
              icon={<FaWallet className="text-[11px] text-amber-500" />}
              tone="text-amber-600 dark:text-amber-400"
            />
          ) : null)
        );
      case 'books-handover':
        return (
          books &&
          (isWidgetVisible('books-handover') ? (
            <Tile
              label={t('reDashboard.handedOver')}
              value={count(books.handed_count)}
              working={t('reDashboard.handedHint', {
                revenue: money(books.revenue),
                profit: money(books.profit),
                landowner: count(books.landowner_count),
              })}
              icon={<FaKey className="text-[11px] text-indigo-500" />}
              tone="text-indigo-600 dark:text-indigo-400"
            />
          ) : null)
        );
      case 'inventory-units-left':
        return (
          inventory &&
          (isWidgetVisible('inventory-units-left') ? (
            <Tile
              label={t('stockUi.dash.re.unitsLeft')}
              value={count(inventory.unit?.available)}
              working={t('stockUi.dash.re.ofFlatsPlots', { n: count(inventory.unit?.total) })}
              icon={<FaBuilding className="text-[11px] text-emerald-500" />}
              tone="text-emerald-600 dark:text-emerald-400"
            />
          ) : null)
        );
      case 'inventory-units-sold':
        return (
          inventory &&
          (isWidgetVisible('inventory-units-sold') ? (
            <Tile
              label={t('stockUi.dash.re.unitsSold')}
              value={count(inventory.unit?.sold)}
              working={t('stockUi.dash.re.ofN', { n: count(inventory.unit?.total) })}
            />
          ) : null)
        );
      case 'inventory-parking-left':
        return (
          inventory &&
          (isWidgetVisible('inventory-parking-left') ? (
            <Tile
              label={t('stockUi.dash.re.parkingLeft')}
              value={count(inventory.parking?.available)}
              working={t('stockUi.dash.re.ofSpaces', { n: count(inventory.parking?.total) })}
              icon={<FaCar className="text-[11px] text-emerald-500" />}
            />
          ) : null)
        );
      case 'inventory-parking-sold':
        return (
          inventory &&
          (isWidgetVisible('inventory-parking-sold') ? (
            <Tile
              label={t('stockUi.dash.re.parkingSold')}
              value={count(inventory.parking?.sold)}
              working={t('stockUi.dash.re.ofN', { n: count(inventory.parking?.total) })}
            />
          ) : null)
        );
      case 'inventory-withdrawn':
        return (
          inventory &&
          (isWidgetVisible('inventory-withdrawn') && hasWithdrawn ? (
            <Tile
              label={t('stockUi.dash.re.withdrawn')}
              value={count(inventory.total?.inactive)}
              working={t('stockUi.dash.re.offMarket')}
              tone="text-slate-400"
            />
          ) : null)
        );
      case 'inventory-being-built':
        return (
          inventory &&
          (isWidgetVisible('inventory-being-built') && hasUnbuilt ? (
            <Tile
              label={t('stockUi.dash.re.beingBuilt')}
              value={count(inventory.total?.under_development)}
              working={t('stockUi.dash.re.notFinished')}
            />
          ) : null)
        );
      case 'projects':
        return isWidgetVisible('projects') && projects.length ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <span>{t('stockUi.dash.re.projectByProject')}</span>
              <Link
                to={routes.report_sales_summary}
                className="text-xs font-normal text-primary hover:underline dark:text-secondary"
              >
                {t('stockUi.dash.re.salesSummaryLink')}
              </Link>
            </div>

            <div className="flex-1 divide-y divide-slate-100 dark:divide-gray-700">
              {projects.map((project: any) => {
                const soldThrough = share(
                  project.unit_sold,
                  project.unit_total,
                );

                return (
                  <div
                    key={project.project_id ?? project.project_name ?? 'none'}
                    className={`flex items-center gap-3 ${rowClass}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-100">
                        {project.project_name || t('stockUi.dash.re.noProject')}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {t('stockUi.dash.re.projectLine', {
                          unitSold: project.unit_sold,
                          unitTotal: project.unit_total,
                          parkingSold: project.parking_sold,
                          parkingTotal: project.parking_total,
                        })}
                      </p>
                    </div>

                    {/* ⚠️ The bar measures units only. Parking has its own
                        count on the line above, and a bar that mixed the two
                        would show a project as less sold than it is. */}
                    <div className="w-20 shrink-0">
                      <div className="h-1.5 overflow-hidden rounded bg-[rgb(var(--c-border))]">
                        <div
                          className="h-full rounded bg-primary dark:bg-secondary"
                          style={{ width: `${soldThrough}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-right text-[11px] tabular-nums text-slate-400">
                        {soldThrough}%
                      </p>
                    </div>

                    <div className="w-24 shrink-0 text-right">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          Number(project.outstanding) > 0
                            ? 'text-primary dark:text-secondary'
                            : 'text-slate-400'
                        }`}
                      >
                        {money(project.outstanding)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {t('stockUi.dash.re.ofN', { n: money(project.booked_value) })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-auto bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
              {t('stockUi.dash.re.projectsFoot')}
            </div>
          </div>
        ) : null;
      case 'collection':
        return isWidgetVisible('collection') && collection ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <span>{t('stockUi.hotelDash.moneyTaken')}</span>
              <FaWallet className="shrink-0 text-indigo-500" />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-gray-700">
              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs text-slate-400">{t('uiLabel.Received')}</span>
                <span className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {money(collection.received)}
                </span>
              </div>
              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs text-slate-400">{t('stockUi.hotelDash.givenBack')}</span>
                <span className="text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {money(collection.refunded)}
                </span>
              </div>
              {/* ⚠️ Netted. A refund is stored positive — the direction lives in
                  payment_type — so this is the server's signed total, never the
                  column added up. */}
              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  {t('stockUi.dash.re.inNet')}
                </span>
                <span className="text-lg font-bold tabular-nums text-primary dark:text-secondary">
                  {money(collection.net)}
                </span>
              </div>
            </div>

            {collection.by_mode?.length ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-300">
                {collection.by_mode.map((item: any) => (
                  <span key={item.name}>
                    {item.name}: <strong>{money(item.amount)}</strong>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="mt-auto bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
              {t(Number(collection.receipt_count) === 1 ? 'stockUi.dash.re.receiptConfirmedIn' : 'stockUi.dash.re.receiptsConfirmedIn', {
                n: count(collection.receipt_count),
                from: payload?.from ? formatDayMonthYear(payload.from) : '—',
                to: payload?.to ? formatDayMonthYear(payload.to) : '—',
              })}{' '}
              —{' '}
              <Link
                to={routes.unit_payment_list}
                className="text-primary hover:underline dark:text-secondary"
              >
                {t('stockUi.dash.re.theReceiptList')}
              </Link>
            </div>
          </div>
        ) : null;
      case 'installments':
        return isWidgetVisible('installments') && installments ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <span>{t('stockUi.dash.re.installments')}</span>
              <Link
                to={routes.due_installment_list}
                className="text-xs font-normal text-primary hover:underline dark:text-secondary"
              >
                {t('stockUi.dash.dueListArrow')}
              </Link>
            </div>

            <div className="flex-1 divide-y divide-slate-100 dark:divide-gray-700">
              <div className={`flex items-center gap-3 ${rowClass}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300">
                  <FaExclamationTriangle className="text-sm" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {t('uiLabel.Overdue')}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {t(Number(installments.overdue_count) === 1 ? 'stockUi.dash.oneInstallmentHint' : 'stockUi.dash.nInstallmentsHint', {
                      n: count(installments.overdue_count),
                      hint: t('stockUi.dash.pastDueDate'),
                    })}
                  </p>
                </div>
                <span className="shrink-0 text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {money(installments.overdue_amount)}
                </span>
              </div>

              <div className={`flex items-center gap-3 ${rowClass}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-500 dark:bg-amber-500/15 dark:text-amber-300">
                  <FaHourglassHalf className="text-sm" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {t('stockUi.dash.re.dueInDays', { n: count(payload?.due_soon_days ?? 30) })}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {t(Number(installments.due_soon_count) === 1 ? 'stockUi.dash.oneInstallmentHint' : 'stockUi.dash.nInstallmentsHint', {
                      n: count(installments.due_soon_count),
                      hint: t('stockUi.dash.re.notYetLate'),
                    })}
                  </p>
                </div>
                <span className="shrink-0 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {money(installments.due_soon_amount)}
                </span>
              </div>
            </div>

            <div className="mt-auto bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
              {t('stockUi.dash.installmentFootBefore')}{' '}
              <Link
                to={routes.due_installment_list}
                className="text-primary hover:underline dark:text-secondary"
              >
                {t('stockUi.dash.dueList')}
              </Link>{' '}
              {t('stockUi.dash.re.installmentFootAfter')}
            </div>
          </div>
        ) : null;
      case 'balance':
        return isWidgetVisible('balance') &&
          !dashboard?.isLoading &&
          dashboard?.data ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <CardTitle href={links.cashBook}>{branchDisplayName(dashboard?.data?.branch)}</CardTitle>
              <FaWallet className="shrink-0 text-indigo-500" />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-gray-700">
              <div className={`flex items-center gap-3 ${rowClass}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[rgb(var(--c-page))] text-slate-500 dark:text-slate-300">
                  <FaRegCalendarAlt className="text-sm" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {t('uiLabel.Trx Date')}
                  </p>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-100">
                    {formatAppDate(settings?.data?.trx_dt) || settings?.data?.trx_dt}
                  </p>
                </div>
              </div>

              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs text-slate-400">{t('stockUi.hotelDash.todayReceived')}</span>
                <span className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {thousandSeparator(
                    dashboard?.data?.todayReceived?.debit || 0,
                  )}
                </span>
              </div>

              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs text-slate-400">{t('stockUi.hotelDash.todayPayment')}</span>
                <span className="text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {thousandSeparator(
                    dashboard?.data?.todayReceived?.credit || 0,
                  )}
                </span>
              </div>

              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  {t('stockUi.hotelDash.balance')}
                </span>
                <span className="text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
                  {thousandSeparator(
                    (Number(dashboard?.data?.totalTransaction?.debit) || 0) -
                      (Number(dashboard?.data?.totalTransaction?.credit) || 0),
                  )}
                </span>
              </div>
            </div>

            <div className="mt-auto flex items-center gap-1.5 bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
              <FaRegClock className="text-[11px]" />
              <span>{t('stockUi.dash.lastUpdated', { time: dashboard?.data?.last_update })}</span>
            </div>
          </div>
        ) : null;
      case 'all-branches':
        return isWidgetVisible('all-branches') ? (
          <div className="mb-4">
            <BranchRollCallCard tick={tick} rowClass={rowClass} />
          </div>
        ) : null;
      case 'balance-range':
        return isWidgetVisible('balance-range') ? (
          <RangeCashCard cash={cash} rowClass={rowClass} href={links.cashBook} />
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
            {businessTypeName(view.viewBranch, t('stockUi.dash.re.theEstate'))}
          </h1>
          <p className="text-xs text-slate-400">
            {payload?.from && payload?.to
              ? rangeCaption(payload.from, payload.to, refreshedAt)
              : t('stockUi.dash.re.readingEstate')}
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
      {/* The sales book. Deliberately NOT this month's — see the header. */}
      {/* As many 18rem columns as the page has room for -- see DASHBOARD_GRID.
          Every card in a row stands as tall as the tallest; the cards' own
          mb-4 is taken off, since a full-height card plus a margin is taller
          than its cell. The wide cards span two columns only from xl, where
          there are surely two to span. */}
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
                  (['all-branches', 'inter-branch-transfers'].includes(widget.id)
                    ? 'col-span-full'
                    : ['projects', 'collection', 'installments', 'balance'].includes(widget.id)
                      ? 'xl:col-span-2'
                      : '')
                }
              >
                {content}
              </div>
            );
          })}
      </div>

      {/* ⚠️ Said once, at the foot, rather than as an error on every band that
          came back empty. A band is missing for one of two reasons and this
          page cannot tell them apart: the permission is not held, or the route
          cache has not been cleared since the endpoint was added. Both look
          like a quiet page, and neither is a fault on this screen. */}
      {settled && !payload ? (
        <p className="mt-4 text-[11px] leading-snug text-slate-400">
          {t('stockUi.dash.re.nothingReadNote')}
        </p>
      ) : null}
    </div>
  );
};

export default RealEstateDashboard;
