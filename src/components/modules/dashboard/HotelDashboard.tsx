import { formatAppDate } from '../../utils/utils-functions/appDate';
import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FaBed,
  FaBroom,
  FaDoorOpen,
  FaRegCalendarAlt,
  FaRegClock,
  FaSignOutAlt,
  FaWallet,
} from 'react-icons/fa';

import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import routes from '../../services/appRoutes';
import {
  API_HOTEL_COLLECTION_URL,
  API_HOTEL_HOUSEKEEPING_URL,
  API_HOTEL_PERFORMANCE_URL,
  API_HOTEL_REGISTER_URL,
} from '../../services/apiRoutes';
import { getDashboard } from './dashboardSlice';
import DashboardCustomizeButton, {
  DashboardWidget,
  useDashboardCustomization,
} from './dashboardCustomization';
import {
  DashboardRangeBar,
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
import { CardTitle, DASHBOARD_FADE, DASHBOARD_GRID } from './dashboardKit';

/**
 * The dashboard a hotel opens the morning on.
 *
 * ⚠️ IT REPLACES THE SHOP'S, it does not decorate it. The generic dashboard
 * answers what sold, what was bought, how many new customers and what the stock
 * is short of — on a motel every one of those reads nought forever, and four
 * empty tiles at the top of the page teach a person that the page is not worth
 * looking at. What a property actually asks in the morning is: who is in the
 * building, who is arriving, what can I still sell tonight, which rooms are not
 * ready, and what has the month been worth.
 *
 * ⚠️ EVERY FIGURE IS THE REPORT'S OWN. Nothing here counts a night, sums a rent
 * or divides an average — it reads `reports/performance`, `reports/register`,
 * `reports/collection` and `housekeeping`, which are the same answers those
 * screens show. Two occupancy numbers in one product that disagree by a
 * rounding rule is the failure this module has guarded against everywhere else
 * (§31 vs §38), and a dashboard is precisely where somebody would notice.
 *
 * ⚠️ A BAND THAT CANNOT BE READ DISAPPEARS — it never shows an error. The three
 * hotel permissions are separate and are granted to nobody when they are
 * created, so a clerk with the desk's permission and not the owner's must see
 * the bands they are allowed and nothing where the others would be. A red box
 * on the front page for a permission nobody knew existed is worse than a
 * missing tile.
 *
 * ⚠️ TONIGHT IS THE CALENDAR DATE, never the branch's transaction date. The
 * books may be closed to July while a guest sleeps here in August, and the
 * guest is still in the building.
 */

/*
 * ⚠️ ONE ITEM PER CARD, NOT ONE PER BAND. The five tiles across the top are one
 * row and the four under them another, and a single switch for a whole row meant
 * turning off "Not ready" also took who is in the building off the screen.
 *
 * A band that is a single card already is one — 'nights', 'room-types' and the
 * rest keep their band name as their id, so only the two tile rows change.
 */
const HOTEL_DASHBOARD_WIDGETS: DashboardWidget[] = [
  // Head office only -- filtered out for everyone else below.
  // Titles are translation keys; the Customize panel translates them.
  { id: 'tonight-inhouse', title: 'stockUi.hotelDash.w.inTheBuilding' },
  { id: 'tonight-arrivals', title: 'stockUi.hotelDash.w.arriving' },
  { id: 'tonight-departures', title: 'stockUi.hotelDash.w.leaving' },
  { id: 'tonight-free', title: 'stockUi.hotelDash.w.freeTonight' },
  { id: 'tonight-notready', title: 'stockUi.hotelDash.w.notReady' },
  { id: 'all-branches', title: 'stockUi.dash.w.allBranches' },
  { id: 'performance-occupancy', title: 'stockUi.hotelDash.occupancy' },
  { id: 'performance-adr', title: 'stockUi.hotelDash.adr' },
  { id: 'performance-revpar', title: 'stockUi.hotelDash.revpar' },
  { id: 'performance-revenue', title: 'stockUi.hotelDash.w.roomRevenue' },
  { id: 'nights', title: 'stockUi.hotelDash.w.nightByNight' },
  { id: 'room-types', title: 'stockUi.hotelDash.w.byRoomType' },
  { id: 'takings', title: 'stockUi.hotelDash.w.moneyTaken' },
  { id: 'balance', title: 'stockUi.dash.w.cashBook' },
  { id: 'balance-range', title: 'stockUi.dash.w.cashBookRange' },
  { id: 'inter-branch-transfers', title: 'stockUi.dash.w.interBranchTransfers' },
];

const asText = (date: Date) => {
  // Local parts, never toISOString(): a night is a calendar date at the desk,
  // and going through UTC moves it a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const money = (value: number | null | undefined) =>
  Number(value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

const dayLabel = (date: string) => {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : String(parsed.getDate());
};

const CARD =
  'flex flex-col overflow-hidden rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-sm';

const CARD_HEAD =
  'flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100';

/** One tile: the figure, and underneath it the sum that produced it. */
const Tile = ({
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
  /**
   * What the label is short for, on hover.
   *
   * ⚠️ ADR and RevPAR are initials, and the tile has no room to spell
   * them out -- but somebody seeing them for the first time cannot guess
   * either, and the line underneath says how the figure was worked out rather
   * than what it is called.
   */
  hint?: string;
}) => (
  <div
    className={`flex min-w-0 flex-col justify-between rounded-lg border px-4 py-3 shadow-sm ${
      lead
        ? 'border-primary/40 bg-primary/5 dark:border-secondary/40 dark:bg-secondary/10'
        : 'border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]'
    }`}
  >
    <div
      className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300"
      title={hint}
    >
      {icon}
      <span
        className={hint ? 'cursor-help decoration-dotted underline-offset-2 hover:underline' : undefined}
      >
        {label}
      </span>
    </div>
    <div
      className={`mt-1 break-words text-2xl font-bold tabular-nums ${tone ?? 'text-[rgb(var(--c-text))]'}`}
    >
      {value}
    </div>
    {/* ⚠️ The working is on the tile deliberately. These figures are quoted at
        meetings by people who did not run the report, and "11% — 30 of 264
        room-nights" can be argued with where a bare 11% can only be believed. */}
    {working ? (
      <div
        className="mt-1 text-xs text-slate-600 dark:text-slate-300"
      >
        {working}
      </div>
    ) : null}
  </div>
);

const HotelDashboard = () => {
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();

  const settings = useSelector((state: any) => state.settings);
  const dashboard = useSelector((state: any) => state.dashboard);
  const me = useSelector((state: any) => state.auth?.me);

  // The branch on the page: the user's own, or the one a head office picked.
  const view = useViewBranch();
  const branchId = view.viewBranchId;

  const [run, setRun] = useState<any>(null);
  const [counts, setCounts] = useState<any>(null);
  const [rooms, setRooms] = useState<any>(null);
  const [takings, setTakings] = useState<any>(null);

  const {
    density,
    orderedWidgets,
    isWidgetVisible,
    toggleWidget,
    moveWidget,
    setDensity,
    reset,
  } = useDashboardCustomization(
    `cashbook-hotel-dashboard:${me?.id || 'user'}:${branchId || 'branch'}`,
    HOTEL_DASHBOARD_WIDGETS.filter(
      (w) =>
        (w.id !== 'all-branches' || view.isHeadOffice) &&
        (w.id !== 'inter-branch-transfers' || interBranchDashboardVisible(settings)),
    ),
    {
      dashboardKey: 'hotel',
      branchId,
      enabled: Boolean(me?.id && branchId),
    },
  );

  const isCompact = density === 'compact';
  const gap = isCompact ? 'gap-3' : 'gap-4';
  const rowClass = isCompact ? 'px-4 py-2' : 'px-4 py-2.5';

  // The range the performance and takings are read over, and the refresh.
  // The register and the rooms are always today's, whatever the range.
  const range = useDashboardRange();
  const { tick, refresh, refreshedAt, markRefreshed } = useAutoRefresh();
  const cash = useCashBookRange(branchId, range.from, range.to, tick);
  // Where each card opens: its report, on this branch and these dates.
  const links = reportLinks(branchId, range.from, range.to);

  useEffect(() => {
    dispatch(getDashboard(branchId));
  }, [dispatch, tick, branchId]);

  // A read in flight: the cards stay up and dim until the performance lands.
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!branchId) return;

    let alive = true;
    setBusy(true);

    const today = asText(new Date());
    const { from: monthStart, to: rangeEnd } = range;

    /*
     * Four reads, three permissions, and each lands on its own. Settled one at
     * a time rather than through Promise.all: a clerk who may see the register
     * and not the takings must get the register, and one rejection in an
     * all-or-nothing wait would have blanked the page for them.
     *
     * ⚠️ counts_only on the register. Its rows carry guests' names and NATIONAL
     * IDs — it is the paper a police officer asks for — and nothing here
     * displays one. Fetching the list to render "2 in the building" would put
     * it in the browser of everybody who opens a dashboard.
     */
    const settle = (promise: Promise<any>, apply: (payload: any) => void) =>
      promise
        .then((response) => {
          if (alive) apply(response?.data?.data?.data ?? null);
        })
        .catch(() => {
          // Silence is the behaviour, not a swallowed bug — see the header.
          // But the dimming lifts: a page left at 60% would read as still loading.
          if (alive) setBusy(false);
        });

    settle(
      httpService.get(API_HOTEL_PERFORMANCE_URL, {
        params: { from: monthStart, to: rangeEnd, branch_id: branchId },
      }),
      (payload) => {
        setRun(payload);
        setBusy(false);
        markRefreshed();
      },
    );

    settle(
      httpService.get(API_HOTEL_REGISTER_URL, {
        params: { date: today, branch_id: branchId, counts_only: 1 },
      }),
      (payload) => setCounts(payload?.counts ?? null),
    );

    settle(
      httpService.get(API_HOTEL_HOUSEKEEPING_URL, {
        params: { branch_id: branchId },
      }),
      (payload) => setRooms(payload?.counts ?? null),
    );

    settle(
      httpService.get(API_HOTEL_COLLECTION_URL, {
        params: { from: monthStart, to: rangeEnd, branch_id: branchId },
      }),
      (payload) =>
        setTakings(
          payload?.totals
            ? { ...payload.totals, unposted: payload.unposted }
            : null,
        ),
    );

    return () => {
      alive = false;
    };
  }, [branchId, range.from, range.to, tick]);

  const totals = run?.totals;

  // Tonight is the range's night dated today -- there when the range ends
  // today, absent on Last month or a custom range that ends earlier, and then
  // the tonight tiles say nothing rather than call last month's last night
  // tonight. One read answers both questions rather than two that could drift.
  const tonight = useMemo(() => {
    const today = asText(new Date());
    return Array.isArray(run?.daily)
      ? run.daily.find((night: any) => String(night?.date) === today) ?? null
      : null;
  }, [run]);

  // The strip only reads as a shape if every bar is measured against the same
  // ceiling, and that ceiling is the property — not the fullest night in it.
  const nights = useMemo(
    () => (Array.isArray(run?.daily) ? run.daily : []),
    [run],
  );

  const notReady = rooms
    ? Number(rooms.dirty ?? 0) + Number(rooms.cleaning ?? 0)
    : null;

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
      case 'tonight-inhouse':
        return (
          counts &&
          (isWidgetVisible('tonight-inhouse') ? (
            <Tile
              label={t('stockUi.hotelDash.inTheBuilding')}
              value={String(counts?.in_house ?? 0)}
              working={t('stockUi.hotelDash.inTheBuildingWorking')}
              icon={<FaBed className="text-[11px] text-indigo-500" />}
              tone="text-indigo-600 dark:text-indigo-300"
            />
          ) : null)
        );
      case 'tonight-arrivals':
        return (
          counts &&
          (isWidgetVisible('tonight-arrivals') ? (
            <Tile
              label={t('stockUi.hotelDash.arrivalsToday')}
              value={String(counts?.arrivals ?? 0)}
              working={t('stockUi.hotelDash.arrivalsTodayWorking')}
              icon={<FaDoorOpen className="text-[11px] text-emerald-500" />}
              tone="text-emerald-600 dark:text-emerald-400"
            />
          ) : null)
        );
      case 'tonight-departures':
        return (
          counts &&
          (isWidgetVisible('tonight-departures') ? (
            <Tile
              label={t('stockUi.hotelDash.departuresToday')}
              value={String(counts?.departures ?? 0)}
              working={t('stockUi.hotelDash.departuresTodayWorking')}
              icon={<FaSignOutAlt className="text-[11px] text-rose-500" />}
              tone="text-rose-600 dark:text-rose-400"
            />
          ) : null)
        );
      case 'tonight-free':
        return (
          (counts || tonight || rooms) &&
          (isWidgetVisible('tonight-free') ? (
            <Tile
              label={t('stockUi.hotelDash.freeTonight')}
              value={tonight ? String(tonight.free) : '—'}
              working={
                tonight
                  ? tonight.held
                    ? t('stockUi.hotelDash.letHeldOf', { sold: tonight.sold, held: tonight.held, rooms: run?.rooms ?? 0 })
                    : t('stockUi.hotelDash.letOf', { sold: tonight.sold, rooms: run?.rooms ?? 0 })
                  : t('stockUi.hotelDash.tonightUnavailable')
              }
            />
          ) : null)
        );
      case 'tonight-notready':
        return (
          (counts || tonight || rooms) &&
          (isWidgetVisible('tonight-notready') ? (
            <Tile
              label={t('stockUi.hotelDash.notReady')}
              value={notReady === null ? '—' : String(notReady)}
              working={
                rooms
                  ? `${t('stockUi.hotelDash.dirtyBeingDone', { dirty: rooms.dirty ?? 0, cleaning: rooms.cleaning ?? 0 })}${
                      rooms.out_of_order
                        ? `, ${t('stockUi.hotelDash.outOfOrder', { n: rooms.out_of_order })}`
                        : ''
                    }`
                  : t('stockUi.hotelDash.housekeepingHidden')
              }
              icon={<FaBroom className="text-[11px] text-amber-500" />}
              tone={notReady ? 'text-amber-600 dark:text-amber-400' : undefined}
            />
          ) : null)
        );
      case 'performance-occupancy':
        return (
          totals &&
          (isWidgetVisible('performance-occupancy') ? (
            <Tile
              label={t('stockUi.hotelDash.occupancy')}
              value={`${totals.occupancy}%`}
              working={t('stockUi.hotelDash.roomNightsOf', { sold: totals.room_nights_sold, available: totals.room_nights_available })}
            />
          ) : null)
        );
      case 'performance-adr':
        return (
          totals &&
          (isWidgetVisible('performance-adr') ? (
            <Tile
              label={t('stockUi.hotelDash.adr')}
              hint={t('stockUi.hotelDash.adrHint')}
              value={money(totals.adr)}
              working={t('stockUi.hotelDash.adrWorking')}
            />
          ) : null)
        );
      case 'performance-revpar':
        return (
          totals &&
          (isWidgetVisible('performance-revpar') ? (
            <Tile
              label={t('stockUi.hotelDash.revpar')}
              hint={t('stockUi.hotelDash.revparHint')}
              value={money(totals.revpar)}
              working={t('stockUi.hotelDash.revparWorking')}
              lead
              tone="text-primary dark:text-secondary"
            />
          ) : null)
        );
      case 'performance-revenue':
        return (
          totals &&
          (isWidgetVisible('performance-revenue') ? (
            <Tile
              label={t('stockUi.hotelDash.roomRevenue')}
              value={money(totals.revenue)}
              working={t('stockUi.hotelDash.roomsOverNights', { rooms: run?.rooms ?? 0, nights: run?.days ?? 0 })}
            />
          ) : null)
        );
      case 'nights':
        return isWidgetVisible('nights') && nights.length ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <span>{t('stockUi.hotelDash.nightByNight')}</span>
              <Link
                to={routes.hotel_reports}
                className="text-xs font-normal text-primary hover:underline dark:text-secondary"
              >
                {t('stockUi.hotelDash.fullReport')}
              </Link>
            </div>

            <div className="flex-1 overflow-x-auto px-4 py-4">
              {/* ⚠️ Every night in the range, empty ones included. A strip drawn
                  only from the nights that sold something closes the gaps, and
                  the gaps are the entire question. */}
              <div className="flex h-32 items-end gap-1">
                {nights.map((night: any) => (
                  <div
                    key={night.date}
                    className="group flex min-w-[0.5rem] flex-1 flex-col items-center justify-end gap-1"
                    title={`${night.date} — ${t('stockUi.hotelDash.nightTip', { sold: night.sold, rooms: run?.rooms ?? 0, pct: night.occupancy })}`}
                  >
                    <div className="flex h-24 w-full items-end">
                      <div
                        className="w-full rounded-t bg-primary/70 transition group-hover:bg-primary dark:bg-secondary/70 dark:group-hover:bg-secondary"
                        style={{
                          height: `${Math.max(2, Math.min(100, night.occupancy))}%`,
                        }}
                      />
                    </div>
                    <span className="text-[9px] tabular-nums text-slate-400">
                      {dayLabel(night.date)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-auto bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
              {t('stockUi.hotelDash.nightsFoot', { rooms: run?.rooms ?? 0 })}
            </div>
          </div>
        ) : null;
      case 'room-types':
        return isWidgetVisible('room-types') && run?.by_room_type?.length ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <span>{t('stockUi.hotelDash.byRoomType')}</span>
            </div>

            <div className="flex-1 divide-y divide-slate-100 dark:divide-gray-700">
              {run.by_room_type.map((type: any) => (
                <div
                  key={type.name}
                  className={`flex items-center gap-3 ${rowClass}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-100">
                      {type.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {t('stockUi.hotelDash.roomTypeLine', { rooms: type.rooms, sold: type.sold, available: type.room_nights_available })}
                    </p>
                  </div>
                  <div className="w-24 shrink-0">
                    <div className="h-1.5 overflow-hidden rounded bg-[rgb(var(--c-border))]">
                      <div
                        className="h-full rounded bg-primary dark:bg-secondary"
                        style={{
                          width: `${Math.min(100, Math.max(0, type.occupancy))}%`,
                        }}
                      />
                    </div>
                    <p className="mt-0.5 text-right text-[11px] tabular-nums text-slate-400">
                      {type.occupancy}%
                    </p>
                  </div>
                  <div className="w-20 shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-100">
                      {type.sold ? money(type.adr) : '—'}
                    </p>
                    <p className="text-[11px] text-slate-400">{t('stockUi.hotelDash.adr')}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-auto bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
              {t('stockUi.hotelDash.roomTypeFoot')}
            </div>
          </div>
        ) : null;
      case 'takings':
        return isWidgetVisible('takings') && takings ? (
          <div className={CARD}>
            <div className={CARD_HEAD}>
              <span>{t('stockUi.hotelDash.moneyTaken')}</span>
              <FaWallet className="shrink-0 text-indigo-500" />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-gray-700">
              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs text-slate-400">{t('uiLabel.Received')}</span>
                <span className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {money(takings.received)}
                </span>
              </div>
              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs text-slate-400">{t('stockUi.hotelDash.givenBack')}</span>
                <span className="text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {money(takings.refunded)}
                </span>
              </div>
              {/* ⚠️ Netted. A refund is stored positive — the direction lives in
                  the purpose — so this is the server's signed total, never the
                  column added up. */}
              <div className={`flex items-center justify-between ${rowClass}`}>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  {t('stockUi.hotelDash.inHand')}
                </span>
                <span className="text-lg font-bold tabular-nums text-primary dark:text-secondary">
                  {money(takings.net)}
                </span>
              </div>
            </div>

            {takings.by_method?.length ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-300">
                {takings.by_method.map((item: any) => (
                  <span key={item.name}>
                    {item.name}: <strong>{money(item.amount)}</strong>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="mt-auto">
              {takings.unposted ? (
                <p className="bg-amber-50 px-4 py-2 text-[11px] text-amber-900 dark:bg-amber-500/15 dark:text-amber-50">
                  <strong>{takings.unposted}</strong>{' '}
                  {takings.unposted === 1
                    ? t('stockUi.hotelDash.receiptNotInLedger')
                    : t('stockUi.hotelDash.receiptsNotInLedger')}
                </p>
              ) : (
                <p className="bg-[rgb(var(--c-page))] px-4 py-2 text-[11px] text-slate-400">
                  {t('stockUi.hotelDash.allReceiptsPosted', { n: takings.count })}
                </p>
              )}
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
      <title>{t('stockUi.hotelDash.title')}</title>

      <header className="mb-4 rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[rgb(var(--c-text))]">
              {t('stockUi.hotelDash.title')}
            </h1>
            {view.viewBranchName ? (
              <p className="mt-1 break-words text-sm font-medium text-[rgb(var(--c-text))]">
                {view.viewBranchName}
              </p>
            ) : null}
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {run?.from && run?.to
                ? rangeCaption(run.from, run.to, refreshedAt)
                : rangeCaption(range.from, range.to)}
            </p>
          </div>
          <div className="ml-auto">
            <DashboardCustomizeButton
              density={density}
              widgets={orderedWidgets}
              isWidgetVisible={isWidgetVisible}
              onToggleWidget={toggleWidget}
              onMoveWidget={moveWidget}
              onDensityChange={setDensity}
              onReset={reset}
              panelClassName="max-w-[calc(100vw-4rem)]"
            />
          </div>
        </div>
        <div className="border-t border-[rgb(var(--c-border))] px-4 py-3 sm:px-5">
          <DashboardRangeBar range={range} view={view} onRefresh={refresh} busy={busy} />
        </div>
      </header>

      {/* ------------------------------------------------------------ */}
      {/* Tonight. The desk's band, and it comes first because at nine in
          the morning nobody is asking about the month. */}
      {/* As many 18rem columns as the page has room for -- see DASHBOARD_GRID.
          Every card in a row stands as tall as the tallest; the cards' own
          mb-4 is taken off. The wide cards span two columns only from xl,
          where there are surely two to span. */}
      <div aria-busy={busy} className={`${DASHBOARD_GRID} ${gap} ${DASHBOARD_FADE} ${busy ? 'opacity-60' : ''}`}>
        {orderedWidgets
          .filter((widget) => isWidgetVisible(widget.id))
          .map((widget) => {
            const content = renderWidget(widget.id);
            if (!content) return null;
            return (
              <div
                key={widget.id}
                className={
                  `min-w-0 *:h-full *:mb-0 ${
                    ['all-branches', 'inter-branch-transfers'].includes(widget.id)
                      ? 'col-span-full'
                      : ['nights', 'room-types', 'takings', 'balance'].includes(widget.id)
                        ? 'xl:col-span-2'
                        : ''
                  }`
                }
              >
                {content}
              </div>
            );
          })}
      </div>

      {/* ⚠️ The caveat every occupancy report in the world has and most of them
          hide, said where it is read rather than only in the code.
          ⚠️ Shown WHEN THE REPORT IS THERE, which is what `run ?` says. It was
          `!run ?`, and that reads `run.rooms` in the one case where `run` is
          null -- so it threw on the first render, before the request had even
          come back, for everybody, every time. The caveat also has nothing to
          explain when there are no figures on the page to qualify. */}
      {run ? (
        <p className="mt-4 text-[11px] leading-snug text-slate-400">
          {t('stockUi.hotelDash.caveat', { rooms: run.rooms })}
        </p>
      ) : null}
    </div>
  );
};

export default HotelDashboard;
