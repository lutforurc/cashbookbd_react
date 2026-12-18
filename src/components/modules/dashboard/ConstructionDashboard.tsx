import { formatAppDate } from '../../utils/utils-functions/appDate';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  dispatchRemittance,
  getDashboard,
  getDashboardSummary,
} from './dashboardSlice';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import HelmetTitle from '../../utils/others/HelmetTitle';
import TransactionChart from './TransactionChart';
import {
  FaCheckCircle,
  FaMinus,
  FaPlus,
  FaArrowDown,
  FaArrowUp,
  FaWallet,
  FaRegClock,
  FaRegCalendarAlt,
  FaExclamationTriangle,
  FaRedoAlt,
  FaInbox,
} from 'react-icons/fa';
import { toast } from 'react-toastify';

import {
  getBranchChart,
  getHeadOfficeReceivedChart,
} from './chartSlice';
import HeadOfficePaymentChart from './HeadOfficePaymentChart';
import { getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import { formatDate } from '../../utils/utils-functions/formatDate';
import { FaRightToBracket } from 'react-icons/fa6';
import CompareSingleItem from './CompareSingleItem';
import KpiRow, { CONSTRUCTION_TILES, MONTH_TILES } from './KpiRow';
import Sparkline from './Sparkline';
import { token } from '../../../theme/themeColors';
import LogoLoader from '../../../common/Loader/LogoLoader';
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
import routes from '../../services/appRoutes';
import { interBranchDashboardVisible } from '../../utils/userFeatureSettings';
import { CARD_FOOT, CardTitle, DASHBOARD_FADE } from './dashboardKit';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../pages/UiElements/CustomButtons';

/*
 * ⚠️ ONE ITEM PER CARD, NOT ONE PER BAND. A band here is a row of tiles or a
 * card, and the tiles band carried a single switch for both of its figures —
 * so turning off "Today Vouchers" took "Today Purchase" off the screen with it.
 *
 * The tile ids are `kpi-<key>`, keyed to CONSTRUCTION_TILES' own keys, so the
 * panel and the row cannot drift apart. Everything else keeps the id it had.
 */
const CONSTRUCTION_DASHBOARD_WIDGETS: DashboardWidget[] = [
  // Head office only -- filtered out for everyone else below.
  // Titles are translation keys; the Customize panel translates them.
  { id: 'all-branches', title: 'stockUi.dash.w.allBranches' },
  { id: 'kpi-purchase', title: 'stockUi.dash.w.todayPurchase' },
  { id: 'kpi-vouchers', title: 'stockUi.dash.w.todayVouchers' },
  { id: 'kpi-monthSales', title: 'stockUi.dash.w.monthSales' },
  { id: 'kpi-monthPurchase', title: 'stockUi.dash.w.monthPurchase' },
  { id: 'summary', title: 'stockUi.dash.w.balanceSummary' },
  { id: 'summary-range', title: 'stockUi.dash.w.cashBookRange' },
  { id: 'inter-branch-transfers', title: 'stockUi.dash.w.interBranchTransfers' },
  { id: 'top-purchase', title: 'stockUi.constructionDash.topPurchase' },
  { id: 'receive-details', title: 'stockUi.constructionDash.w.receiveDetails' },
  { id: 'charts', title: 'stockUi.constructionDash.w.charts' },
];

const DASHBOARD_COLUMNS =
  'grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]';

const ConstructionDashboard = () => {
  const { t } = useTranslation();
  const dashboard = useSelector((state) => state.dashboard);
  const dispatch = useDispatch();
  const settings = useSelector((s: any) => s.settings);
  const me = useSelector((s: any) => s.auth?.me);
  const protectedBranches = useSelector(
    (s: any) => s.branchDdl?.protectedData?.data || [],
  );
  const summary = useSelector((s: any) => s.dashboard?.summary);
  const summaryData = summary?.data;
  const [displayMonth, setDisplayMonth] = useState<number | ''>('');
  const [branchId, setBranchId] = useState<number | null>(null);
  const [loadingItems, setLoadingItems] = useState<{ [key: string]: boolean }>(
    {},
  ); // Track loading state per item
  const [successItems, setSuccessItems] = useState<{ [key: string]: boolean }>(
    {},
  ); // Track success state per item
  const [totalDebit, setTotalDebit] = useState(0); // State to store the total sum of debits
  const [expandedBranchKey, setExpandedBranchKey] = useState<string | null>(null);

  // The range drives the Cash Book (Range) card and the remittance list
  // ("Received / Payment Details from H/O"); the chart has its own month box.
  const range = useDashboardRange();
  const { tick, refresh, refreshedAt, markRefreshed } = useAutoRefresh();
  // The branch on the page: the user's own, or the one a head office picked.
  const view = useViewBranch();
  const viewBranchId = view.viewBranchId;
  const cash = useCashBookRange(viewBranchId, range.from, range.to, tick);
  // Where each card opens: its report, on this branch and these dates.
  const links = reportLinks(viewBranchId, range.from, range.to);

  useEffect(() => {
    dispatch(getDashboard(viewBranchId, { from: range.from, to: range.to }));
    // dispatch(getBranchChart());
    dispatch(getHeadOfficeReceivedChart());
    dispatch(getDdlProtectedBranch());
    dispatch(getDashboardSummary(viewBranchId));
  }, [tick, viewBranchId, range.from, range.to]);

  // getDashboard is a plain thunk with nothing to await; the slice's loading
  // flag going down is when the page has its figures.
  useEffect(() => {
    if (dashboard?.isLoading === false) markRefreshed();
  }, [dashboard?.isLoading]);

  const groupedReceiveDetails = useMemo(() => {
    return dashboard?.data?.receiveDetails?.receivedDetails || {};
  }, [dashboard?.data?.receiveDetails?.receivedDetails]);

  // Of the branch being LOOKED AT: a head office viewing a site sees the
  // site's own page, with the site's own remittance list and charts.
  const isHeadOfficeBranch = Number(view.viewBranch?.branch_types_id) === 1;
  const hasReceiveDetails = Object.values(groupedReceiveDetails).some(
    (items): items is any[] => Array.isArray(items) && items.length > 0,
  );
  const {
    density,
    orderedWidgets,
    isWidgetVisible,
    toggleWidget,
    moveWidget,
    setDensity,
    reset,
  } = useDashboardCustomization(
    `cashbook-construction-dashboard:${me?.id || 'user'}:${viewBranchId || 'branch'}`,
    CONSTRUCTION_DASHBOARD_WIDGETS.filter(
      (w) =>
        (w.id !== 'all-branches' || view.isHeadOffice) &&
        (w.id !== 'inter-branch-transfers' || interBranchDashboardVisible(settings)),
    ),
    {
      dashboardKey: 'construction',
      branchId: viewBranchId,
      enabled: Boolean(me?.id && viewBranchId),
    },
  );
  /** The day's tiles, minus the ones switched off. One id per tile, `kpi-<key>`. */
  const kpiTiles = [...CONSTRUCTION_TILES, ...MONTH_TILES].filter((tile) =>
    isWidgetVisible(`kpi-${tile.key}`),
  );
  const isCompact = density === 'compact';
  const orderMap = useMemo(
    () => new Map(orderedWidgets.map((widget, index) => [widget.id, index])),
    [orderedWidgets],
  );
  const widgetOrder = (id: string) => orderMap.get(id) ?? 0;
  const dashboardGapClass = isCompact ? 'gap-4' : 'gap-6';
  const summaryRowClass = isCompact ? 'px-4 py-2' : 'px-4 py-2.5';
  const listRowClass = isCompact ? 'px-4 py-2.5' : 'px-4 py-3';
  const receiveDetailsRowClass = isCompact ? 'px-4 py-0.5' : 'px-4 py-1';
  const dashboardCardHeightClass = isCompact ? 'h-83' : 'h-87';
  const getReceiveDetailStatusKey = (item: any) =>
    String(item?.mtm_id ?? item?.vr_no ?? item?.id ?? '');

  const isRemittanceProcessed = (item: any) => {
    const rawStatus =
      item?.remittance ??
      item?.is_remittance ??
      item?.meta ??
      item?.status ??
      item?.is_received;

    if (typeof rawStatus === 'boolean') return rawStatus;
    if (typeof rawStatus === 'number') return rawStatus === 1;

    if (typeof rawStatus === 'string') {
      const normalized = rawStatus.trim().toLowerCase();

      if (!normalized || normalized === '0' || normalized === 'false' || normalized === 'no' || normalized === 'null') {
        return false;
      }

      if (normalized === '1' || normalized === 'true' || normalized === 'yes') {
        return true;
      }
    }

    return false;
  };

  const branchNameMap = useMemo(() => {
    const branchMap: Record<string, string> = {};

    if (Array.isArray(protectedBranches)) {
      protectedBranches.forEach((branch: any) => {
        if (branch?.id != null) {
          branchMap[String(branch.id)] =
            branch.name || branch.branch_name || branch.label || '';
        }
      });
    }

    if (dashboard?.data?.branch?.id != null && dashboard?.data?.branch?.name) {
      branchMap[String(dashboard.data.branch.id)] = dashboard.data.branch.name;
    }

    return branchMap;
  }, [protectedBranches, dashboard?.data?.branch]);

  useEffect(() => {
    const entries = Object.entries(groupedReceiveDetails).filter(
      ([, items]) => Array.isArray(items) && items.length > 0,
    );

    if (!entries.length) {
      setExpandedBranchKey(null);
      setTotalDebit(0);
      return;
    }

    setExpandedBranchKey((prev) => {
      if (!isHeadOfficeBranch) {
        return entries[0]?.[0] || null;
      }

      return prev && entries.some(([branchKey]) => branchKey === prev)
        ? prev
        : null;
    });

    const total = entries.reduce((sum, [, items]) => {
      const branchItems = Array.isArray(items) ? items : [];
      return (
        sum +
        branchItems.reduce(
          (branchSum: number, item: any) => branchSum + Number(item.debit || 0),
          0,
        )
      );
    }, 0);

    setTotalDebit(total);
  }, [groupedReceiveDetails, isHeadOfficeBranch]);

  useEffect(() => {
    const handleStorageChange = (event: any) => {
      // Check if the 'settings_updated' key was updated
      if (event.key === 'settings_updated') {
        //dispatch(getSettings()); // Fetch updated settings in the current tab
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [dispatch]);

  const handleDisplayMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDisplayMonth(Number(e.target.value));
  };
  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };

  const handleChart = () => {
    let params: any = {
      month: displayMonth,
      branch: branchId,
    };

    dispatch(getBranchChart(params));
    // dispatch(getHeadOfficePaymentChart(params));
    // dispatch(getHeadOfficeReceivedChart(params));
  };

  const handleCheckCircleClick = (item: any) => {
    const itemKey = getReceiveDetailStatusKey(item);
    setLoadingItems((prev) => ({ ...prev, [itemKey]: true }));

    const params = {
      mtm_id: item.mtm_id,
      branch_id: item.branch_id,
      remarks: item.remarks,
      amount: item.debit,
    };

    dispatch(
      dispatchRemittance(params, function (message, success) {
        if (success) {
          toast.success(message);
          setSuccessItems((prev) => ({ ...prev, [itemKey]: true }));
        } else {
          toast.error(message);
        }
        setLoadingItems((prev) => ({ ...prev, [itemKey]: false }));
      }),
    );
  };

  const toggleBranchDetails = (branchKey: string) => {
    if (!isHeadOfficeBranch) return;

    setExpandedBranchKey((prev) => (prev === branchKey ? null : branchKey));
  };



 
  return (
    <>
      <HelmetTitle title={t('stockUi.constructionDash.title')} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {/* The trade, then the dates it was read over -- the shape the trade
            dashboard has had all along. */}
        <div>
          <h1 className="text-lg font-bold text-slate-700 dark:text-slate-100">
            {businessTypeName(view.viewBranch, t('stockUi.constructionDash.construction'))}
          </h1>
          <p className="text-xs text-slate-400">{rangeCaption(range.from, range.to, refreshedAt)}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <DashboardRangeBar range={range} view={view} onRefresh={refresh} busy={Boolean(dashboard?.isLoading)} />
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

      {/* The skeleton only before the first figures; a re-read (refresh,
          branch, range) keeps the cards up and dims them until it lands --
          see DASHBOARD_FADE. */}
      <div
        aria-busy={dashboard.isLoading}
        className={`mt-4 ${DASHBOARD_COLUMNS} items-start ${dashboardGapClass} ${DASHBOARD_FADE} ${dashboard.isLoading ? 'opacity-60' : ''}`}
      >
        {isWidgetVisible('all-branches') ? (
          <div className="col-span-full min-w-0" style={{ order: widgetOrder('all-branches') }}>
            <BranchRollCallCard tick={tick} rowClass={listRowClass} />
          </div>
        ) : null}
        {interBranchDashboardVisible(settings) && isWidgetVisible('inter-branch-transfers') ? (
          <div className="col-span-full min-w-0" style={{ order: widgetOrder('inter-branch-transfers') }}>
            <InterBranchTransfersCard
              branchId={view.viewBranchId}
              tick={tick}
              href={routes.inter_branch}
              canAct={view.viewingOwn}
            />
          </div>
        ) : null}
        {orderedWidgets.filter(widget => isWidgetVisible(widget.id)).map(widget => {
          const tile = [...CONSTRUCTION_TILES, ...MONTH_TILES].find(tile => widget.id === `kpi-${tile.key}`);
          if (!tile) return null;
          return <div key={widget.id} className="min-w-0" style={{ order: widgetOrder(widget.id) }}><KpiRow embedded kpis={summaryData?.kpis} isLoading={summary?.isLoading} tiles={[tile]} /></div>;
        })}
        {dashboard.isLoading == false || dashboard?.data?.branch ? (
          <>
            {dashboard.errors ? (
              <div
                className="col-span-full flex min-h-64 flex-col items-center justify-center rounded-lg border border-rose-200 bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-sm dark:border-rose-900/60"
                role="alert"
              >
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-2xl text-rose-500 dark:bg-rose-900/30 dark:text-rose-400">
                  <FaExclamationTriangle />
                </span>
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  {t('stockUi.constructionDash.unableToLoad')}
                </h2>
                <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  {typeof dashboard.errors === 'string'
                    ? dashboard.errors
                    : t('stockUi.constructionDash.pleaseTryAgain')}
                </p>
                <Button
                  variant="default"
                  className="mt-5 inline-flex items-center gap-2 rounded-md px-4 text-sm font-semibold"
                  onClick={() => dispatch(getDashboard(viewBranchId, { from: range.from, to: range.to }))}
                  type="button"
                >
                  <FaRedoAlt className="text-xs" />
                  {t('stockUi.constructionDash.tryAgain')}
                </Button>
              </div>
            ) : null}

            {/* Branch summary card */}
            {!dashboard.errors && isWidgetVisible('summary') ? (
            <div
              className={`group relative flex min-w-0 flex-col overflow-hidden bg-[rgb(var(--c-surface))] shadow-sm ring-1 ring-[rgb(var(--c-border))] transition hover:shadow-md hover:ring-slate-300 ${dashboardCardHeightClass}`}
              style={{ order: widgetOrder('summary') }}
            >
              <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3">
                <span className="min-w-0 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100">
                  <CardTitle href={links.cashBook}>{branchDisplayName(dashboard?.data?.branch)}</CardTitle>
                </span>
                <FaWallet className="shrink-0 text-indigo-500" />
              </div>

              <div className="divide-y divide-slate-100 dark:divide-gray-700">
                <div className={`flex items-center gap-3 ${summaryRowClass}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[rgb(var(--c-page))] text-slate-500 dark:text-slate-300">
                    <FaRegCalendarAlt className="text-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      {t('uiLabel.Trx Date')}
                    </p>
                    <p className="truncate text-sm font-bold text-slate-700 dark:text-slate-100">
                      {formatAppDate(settings?.data?.trx_dt) || settings?.data?.trx_dt}
                    </p>
                  </div>
                </div>

                <div className={`flex items-center gap-3 ${summaryRowClass}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                    <FaArrowDown className="text-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      {t('uiLabel.Today Received')}
                    </p>
                    <p className="truncate text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {dashboard?.data?.todayReceived?.debit > 0
                        ? thousandSeparator(dashboard?.data?.todayReceived?.debit)
                        : 0}
                    </p>
                  </div>
                  {/* h-12 rather than the h-16 the trading card uses: this card
                      is pinned to a fixed height, and three taller rows would
                      push its footer past the bottom edge. */}
                  <Sparkline
                    values={summaryData?.kpis?.received?.spark ?? []}
                    stroke={token('emerald-500')}
                    className="h-12 min-w-0 flex-1"
                    ariaLabel={t('stockUi.dash.receivedOverLast14')}
                  />
                </div>

                <div className={`flex items-center gap-3 ${summaryRowClass}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
                    <FaArrowUp className="text-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      {t('uiLabel.Today Payment')}
                    </p>
                    <p className="truncate text-base font-bold text-rose-600 dark:text-rose-400">
                      {dashboard?.data?.todayReceived?.credit > 0
                        ? thousandSeparator(dashboard?.data?.todayReceived?.credit)
                        : 0}
                    </p>
                  </div>
                  <Sparkline
                    values={summaryData?.kpis?.payment?.spark ?? []}
                    stroke={token('rose-500')}
                    className="h-12 min-w-0 flex-1"
                    ariaLabel={t('stockUi.dash.paymentOverLast14')}
                  />
                </div>

                <div className={`flex items-center gap-3 ${summaryRowClass}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
                    <FaWallet className="text-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      {t('stockUi.hotelDash.balance')}
                    </p>
                    <p className="truncate text-base font-bold text-indigo-600 dark:text-indigo-300">
                      {dashboard?.data &&
                        !dashboard.isLoading &&
                        thousandSeparator(
                          (Number(dashboard?.data?.totalTransaction?.debit) ||
                            0) -
                          (Number(dashboard?.data?.totalTransaction?.credit) ||
                            0))}
                    </p>
                  </div>
                  <Sparkline
                    values={summaryData?.kpis?.balance?.spark ?? []}
                    stroke={token('indigo-500')}
                    className="h-12 min-w-0 flex-1"
                    ariaLabel={t('stockUi.dash.balanceOverLast14')}
                  />
                </div>
              </div>

              <div className="mt-auto flex items-center gap-1.5 bg-[rgb(var(--c-page))] px-4 py-2 text-xs text-slate-400 dark:text-slate-400">
                <FaRegClock className="text-[11px]" />
                <span className="min-w-0 truncate">
                  {t('stockUi.dash.lastUpdated', { time: dashboard?.data?.last_update })}
                </span>
              </div>
            </div>
            ) : null}

            {/* The same three figures over the chosen range, beside the today card. */}
            {!dashboard.errors && isWidgetVisible('summary-range') && cash ? (
              <div className={`min-w-0 ${dashboardCardHeightClass} *:h-full`} style={{ order: widgetOrder('summary-range') }}>
                <RangeCashCard cash={cash} rowClass={summaryRowClass} href={links.cashBook} />
              </div>
            ) : null}

            {!dashboard.errors && isWidgetVisible('top-purchase') && dashboard?.data?.topProductsPurchase?.length > 0 && (
              <div
                // The same fixed height as every other card on this page: this
                // one had none and stood as tall as its five rows, a head
                // shorter than the cash book beside it.
                className={`relative flex min-w-0 flex-col overflow-hidden border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm ${dashboardCardHeightClass}`}
                style={{ order: widgetOrder('top-purchase') }}
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3.5">
                  <span className="min-w-0 text-base font-bold tracking-wide text-slate-700 dark:text-slate-100">
                    <CardTitle href={links.purchaseLedger}>{t('stockUi.constructionDash.topPurchase')}</CardTitle>
                  </span>
                  {/* ⚠️ THE PAYLOAD'S WINDOW, NOT THE BRANCH SETTING. The
                      setting falls back to 7 in the client while the server
                      falls back to 1, so a branch that never set one was
                      labelled "Last 7 Days" over one day's list -- and this
                      card read the *sales* setting, so a branch that had set
                      only that got the sales window printed on the purchase
                      list. The server now sends what it actually windowed. */}
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-100 px-3 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                    {Number(dashboard?.data?.topPurchaseDays) === 1
                      ? t('stockUi.computerDash.today')
                      : t('stockUi.constructionDash.lastNDays', { n: dashboard?.data?.topPurchaseDays || 1 })}
                  </span>
                </div>
                {/* Body */}
                <div className="hover-scrollbar max-h-72 overflow-y-auto">
                  <ul className="divide-y divide-slate-200 dark:divide-slate-600/80">
                    {dashboard?.data?.topProductsPurchase.map(
                      (item: any, index: number) => {
                        const nameLength = item.name?.length || 0;
                        const fontClass =
                          nameLength <= 10
                            ? 'text-[13px]'
                            : nameLength <= 20
                              ? 'text-[12px]'
                              : 'text-[11px]';
                        return (
                          <li
                            key={item.product_id}
                            className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 ${listRowClass} transition hover:bg-slate-50 dark:hover:bg-slate-700/45`}
                          >
                            <span className="text-sm font-medium tabular-nums text-sky-500/70 dark:text-sky-300/60">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <Link
                              to={links.productLedger(item.product_id, item.name)}
                              title={t('stockUi.dash.openProductLedger')}
                              className={`min-w-0 flex-1 truncate font-bold text-slate-700 hover:underline dark:text-slate-100 ${fontClass}`}
                            >
                              {item.name}
                            </Link>
                            <span
                              className={`shrink-0 text-right font-bold tabular-nums text-yellow-500 dark:text-yellow-300 ${fontClass}`}
                            >
                              {thousandSeparator(Number(item.qty))}
                            </span>
                          </li>
                        );
                      },
                    )}
                  </ul>
                </div>
              </div>
            )}

            {!dashboard.errors && hasReceiveDetails && isWidgetVisible('receive-details') ? (
          <div
            className={`grid min-w-0 grid-cols-1 ${dashboardCardHeightClass}`}
            style={{ order: widgetOrder('receive-details') }}
          >
            <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-[rgb(var(--c-surface))] shadow-sm ring-1 ring-[rgb(var(--c-border))]">
              <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3">
                <span className="min-w-0 flex-1 truncate pr-2 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100">
                  {!dashboard.isLoading && dashboard?.data?.transactionText}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-sky-100 px-3 py-0.5 text-sm font-semibold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                  {totalDebit ? t('stockUi.constructionDash.tk', { amount: thousandSeparator(totalDebit) }) : '-'}
                </span>
              </div>
              {/* No reserved strip for the scrollbar: it showed as an empty band down the right edge. */}
              <div className="hover-scrollbar min-h-0 flex-1 overflow-y-auto" style={{ scrollbarGutter: 'auto' }}>
                {Object.entries(groupedReceiveDetails).map(([branchKey, items]) => {
                  if (!Array.isArray(items) || items.length === 0) {
                    return null;
                  }

                  const branchTotal = items.reduce(
                    (sum: number, item: any) => sum + Number(item.debit || 0),
                    0,
                  );
                  const isExpanded =
                    isHeadOfficeBranch ? expandedBranchKey === branchKey : true;
                  const branchName =
                    branchNameMap[branchKey] ||
                    t('stockUi.constructionDash.branchN', { id: branchKey });

                  return (
                    <div
                      className="border-b border-[rgb(var(--c-border))] last:border-b-0"
                      key={branchKey}
                    >
                      <Button
                        type="button"
                        onClick={() => toggleBranchDetails(branchKey)}
                        className={`w-full bg-[rgb(var(--c-page))] px-4 py-2.5 text-left transition hover:bg-[rgb(var(--c-table-head))] ${
                          isHeadOfficeBranch ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs min-[462px]:text-sm">
                          <span className="min-w-0 flex-1 truncate font-semibold text-slate-700 dark:text-slate-100">
                            {branchName}
                          </span>
                          <span className="font-bold text-slate-800 whitespace-nowrap dark:text-[rgb(var(--c-text))]">
                            {thousandSeparator(branchTotal)}
                          </span>
                          {/* Same column as the tick on each voucher below, so the total lines up with
                              the amounts. A head office toggles the branch open; anywhere else the
                              mark says whether every voucher of the branch has been received. */}
                          <span className="w-7 shrink-0 text-right text-sky-600">
                            {isHeadOfficeBranch ? (
                              isExpanded ? (
                                <FaMinus className="inline-block text-xs" />
                              ) : (
                                <FaPlus className="inline-block text-xs" />
                              )
                            ) : items.every((item: any) => isRemittanceProcessed(item) || successItems[getReceiveDetailStatusKey(item)]) ? (
                              <FaCheckCircle className="inline-block text-sm text-green-500" />
                            ) : (
                              <FaRightToBracket className="inline-block text-sm text-red-500" />
                            )}
                          </span>
                        </div>
                      </Button>

                      {isExpanded && (
                        <div>
                          {items.map((item: any, index: number) => {
                            const itemKey = getReceiveDetailStatusKey(item);
                            const isProcessed =
                              isRemittanceProcessed(item) || successItems[itemKey];
                            const isLoading = Boolean(loadingItems[itemKey]);

                            return (
                              <div
                                className={`flex items-center gap-3 border-t border-[rgb(var(--c-border))] transition hover:bg-sky-50/50 dark:hover:bg-gray-700/40 ${receiveDetailsRowClass}`}
                                key={`${branchKey}-${itemKey}-${index}`}
                              >
                                <div className="w-6 shrink-0 text-center text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-300">
                                  {index + 1}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-bold leading-tight text-slate-700 min-[462px]:text-sm dark:text-slate-100">
                                    {item.vr_no}
                                  </p>
                                  <p className="truncate whitespace-nowrap text-[11px] leading-tight text-slate-400 dark:text-slate-400">
                                    {formatDate(item.vr_date)}
                                  </p>
                                </div>
                                <div className="shrink-0 whitespace-nowrap text-right text-xs font-bold text-slate-800 min-[462px]:text-sm dark:text-[rgb(var(--c-text))]">
                                  {thousandSeparator(item.debit)}
                                </div>
                                <div className="w-7 shrink-0 text-right text-sm">
                                  {/* The receive button is offered only on
                                      one's OWN branch. A head office looking
                                      at a site sees the mark and cannot press
                                      it: looking is all it may do there. */}
                                  {!isProcessed ? (
                                    isHeadOfficeBranch || !view.viewingOwn ? (
                                      <FaRightToBracket className="inline-block text-sm text-red-500" />
                                    ) : (
                                      <div
                                        onClick={() =>
                                          !isLoading &&
                                          handleCheckCircleClick(item)
                                        }
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-red-50 transition hover:bg-red-100 cursor-pointer dark:bg-red-900/30"
                                      >
                                        {isLoading ? (
                                          <LogoLoader size={14} />
                                        ) : successItems[itemKey] ? (
                                          <FaCheckCircle className="inline-block text-sm text-green-500" />
                                        ) : (
                                          <FaRightToBracket className="text-sm text-red-500" />
                                        )}
                                      </div>
                                    )
                                  ) : (
                                    <FaCheckCircle className="inline-block text-sm text-green-500" />
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* The foot every other card has: how many vouchers, how many still to be received. */}
              <div className={`${CARD_FOOT} gap-1.5 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] text-slate-400 dark:text-slate-400`}>
                <FaRegClock className="shrink-0 text-[11px]" />
                <span className="min-w-0 truncate">
                  {(() => {
                    const all = Object.values(groupedReceiveDetails).flat() as any[];
                    const pending = all.filter((item) => !(isRemittanceProcessed(item) || successItems[getReceiveDetailStatusKey(item)])).length;
                    return t('stockUi.dash.receivedFoot', { count: all.length, pending });
                  })()}
                </span>
              </div>
            </div>
          </div>
            ) : null}

            {!dashboard.errors && !hasReceiveDetails && isWidgetVisible('receive-details') ? (
              <div
                className={`flex min-w-0 flex-col overflow-hidden bg-[rgb(var(--c-surface))] shadow-sm ring-1 ring-[rgb(var(--c-border))] ${dashboardCardHeightClass}`}
                style={{ order: widgetOrder('receive-details') }}
              >
                <div className="border-b border-[rgb(var(--c-border))] px-4 py-3 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100">
                  {t('stockUi.constructionDash.receivedDetails')}
                </div>
                <div className="flex flex-1 flex-col items-center justify-center px-6 text-center text-slate-400">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[rgb(var(--c-page))] text-xl dark:text-slate-400">
                    <FaInbox />
                  </span>
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    {t('stockUi.constructionDash.noReceivedDetails')}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {t('stockUi.constructionDash.newTransactionsAppear')}
                  </p>
                </div>
              </div>
            ) : null}

            {!dashboard.errors && isWidgetVisible('charts') ? (
        <div className="col-span-full min-w-0" style={{ order: widgetOrder('charts') }}>
          <div className=""></div>
          <div className="border-slate-200 pb-3 text-white pt-2">
            {isHeadOfficeBranch ? (
              <div className="grid grid-cols-1">
                <div>
                  <HeadOfficePaymentChart />
                </div>
                <div>{/* <HeadOfficeReceivedChart /> */}</div>
              </div>
            ) : (
              <>
                <TransactionChart branchId={viewBranchId} />
                <CompareSingleItem />
              </>
            )}
          </div>
        </div>
            ) : null}
          </>
        ) : (
          <div
            aria-label={t('stockUi.constructionDash.dashboardLoading')}
            className="contents"
            role="status"
          >
            {[0, 1, 2].map((cardIndex) => (
              <div
                className="min-w-0 animate-pulse overflow-hidden bg-[rgb(var(--c-surface))] shadow-sm ring-1 ring-[rgb(var(--c-border))]"
                key={cardIndex}
              >
                <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3.5">
                  <div className="h-4 w-32 rounded bg-[rgb(var(--c-border))]" />
                  <div className="h-7 w-20 rounded-full bg-[rgb(var(--c-border))]" />
                </div>

                <div className="divide-y divide-slate-100 dark:divide-gray-700">
                  {[0, 1, 2, 3].map((rowIndex) => (
                    <div
                      className={`flex items-center gap-3 ${summaryRowClass}`}
                      key={rowIndex}
                    >
                      <div className="h-9 w-9 shrink-0 rounded-lg bg-[rgb(var(--c-border))]" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div
                          className={`h-2.5 rounded bg-[rgb(var(--c-border))] ${
                            rowIndex % 2 === 0 ? 'w-24' : 'w-20'
                          }`}
                        />
                        <div
                          className={`h-4 rounded bg-[rgb(var(--c-border))] ${
                            rowIndex % 2 === 0 ? 'w-32' : 'w-28'
                          }`}
                        />
                      </div>
                      {cardIndex > 0 ? (
                        <div className="h-4 w-16 rounded bg-[rgb(var(--c-border))]" />
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 bg-[rgb(var(--c-page))] px-4 py-2.5">
                  <div className="h-3 w-3 rounded-full bg-[rgb(var(--c-border))]" />
                  <div className="h-2.5 w-28 rounded bg-[rgb(var(--c-border))]" />
                </div>
              </div>
            ))}
            <span className="sr-only">{t('stockUi.constructionDash.dashboardDataLoading')}</span>
          </div>
        )}
      </div>
    </>
  );
};

export default ConstructionDashboard;
