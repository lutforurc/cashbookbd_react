import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiCamera, FiCameraOff, FiClock, FiRefreshCcw, FiUserCheck, FiUserX, FiUsers, FiWifi, FiWifiOff } from 'react-icons/fi';
import { FaUser } from 'react-icons/fa';
import { TbReportMoney } from 'react-icons/tb';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import Loader from '../../../../common/Loader';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_DASHBOARD_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { toLocalDigits } from '../../../../i18n/mapper';
import InputDatePicker from '../../../utils/fields/DatePicker';
import SideDrawer from '../../../utils/components/SideDrawer';

/**
 * HRM Dashboard (owner, 30 Dec 2026): one branch's day on one screen -- who is
 * in, late, on leave or not in yet, by department; which face terminals have
 * gone quiet; how many faces are still to take and profiles to complete; and
 * the last salary sheet. Reads GET hrms/dashboard; refreshes every two minutes
 * so it can stay open on a supervisor's screen.
 */

const REFRESH_MS = 120_000;

/** Department rows: a colour each for the round initial, in turn. */
const DEPT_AVATAR = ['bg-indigo-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-pink-500', 'bg-orange-500'];
/** Attendance rate colours for a department's bar and % badge. */
const DEPT_TONE = {
  good: { bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  mid: { bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  low: { bar: 'bg-rose-500', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
};

interface Person {
  id: number;
  name: string;
  name_local?: string | null;
  serial?: number | string | null;
  device_code?: string | null;
  designation?: string;
  designation_local?: string | null;
  department?: string;
  department_local?: string | null;
  in_time?: string | null;
  late_minutes?: number;
}

interface DashboardData {
  date: string;
  totals: { employees: number; in: number; late: number; leave: number; absent: number; not_in: number; holiday: number };
  by_department: { id: number; name: string; name_local?: string | null; total: number; in: number; leave: number; face_taken?: number; face_pending?: number }[];
  late: Person[];
  not_in: Person[];
  devices: { id: number; name: string; serial_no?: string; on: boolean; last_seen_at?: string | null; offline: boolean }[];
  faces: { taken: number; pending: number };
  incomplete_info: number;
  last_salary: { payment_month: string; employees: number; gross: number; net: number } | null;
  probation_ending?: { id: number; name: string; name_local?: string | null; serial?: number; ends: string }[];
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** yyyy-mm-dd <-> Date, in local time (the picker hands back a Date). */
const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return y ? new Date(y, (m || 1) - 1, d || 1) : null;
};
const fromDate = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** "08:57" from "2026-12-30 08:57:12" or "08:57:12". */
const clock = (value?: string | null) => {
  const m = /(\d{1,2}):(\d{2})/.exec(String(value || ''));
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
};

const HrmDashboard = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const { t, i18n } = useTranslation();
  const local = i18n.language !== 'en';
  const n = (value: number | string) => toLocalDigits(String(value), i18n.language);
  const pick = (en?: string | null, bn?: string | null) => (local && bn) || en || '';

  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const [branchId, setBranchId] = useState<string>(user?.branch_id ? String(user.branch_id) : '');
  const [date, setDate] = useState(today());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // "Not in yet" scrolls in batches of 10 (owner, 31 Dec 2026). shown = rows on
  // screen, so the 1-minute refresh keeps them instead of falling back to 10.
  const shown = useRef(10);
  const moreBusy = useRef(false);
  // Set when a batch brought nobody new (an older server ignores not_in_offset
  // and sends the first rows again): stop asking until the next full load, or
  // the list would jump and ask forever.
  const moreDone = useRef(false);
  // Department bars grow from 0 once the numbers are on screen.
  const [barsGrown, setBarsGrown] = useState(false);
  useEffect(() => {
    if (!data || barsGrown) return undefined;
    const frame = requestAnimationFrame(() => setBarsGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [data, barsGrown]);
  const [moreLoading, setMoreLoading] = useState(false);
  // A tile clicked: everyone behind that number, in a side drawer (owner, 1 Jan 2027).
  // Ten at a time, the next ten when the list's end scrolls into view.
  const [listOpen, setListOpen] = useState<{ key: string; people: Person[] | null; total: number; failed: boolean; busy: boolean } | null>(null);
  const listEnd = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  useEffect(() => {
    if (user?.branch_id && !branchId) setBranchId(String(user.branch_id));
  }, [user?.branch_id]);

  const load = useCallback(
    async (quiet = false) => {
      if (!branchId) return;
      if (!quiet) {
        setLoading(true);
        shown.current = 10;
        moreDone.current = false;
      }
      try {
        const res = await httpService.get(API_HRMS_DASHBOARD_URL, {
          params: { branch_id: branchId, date, not_in_limit: shown.current },
        });
        setData(res?.data?.data?.data ?? res?.data?.data ?? null);
        setFailed(false);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [branchId, date],
  );

  const loadMore = async () => {
    if (!data || moreBusy.current || moreDone.current) return;
    if (data.not_in.length >= data.totals.not_in + data.totals.absent) return;
    moreBusy.current = true;
    setMoreLoading(true);
    try {
      const res = await httpService.get(API_HRMS_DASHBOARD_URL, {
        params: { branch_id: branchId, date, not_in_offset: data.not_in.length },
      });
      const rows: Person[] = (res?.data?.data?.data ?? res?.data?.data)?.not_in ?? [];
      setData((prev) => {
        if (!prev) return prev;
        const have = new Set(prev.not_in.map((p) => p.id));
        const fresh = rows.filter((p) => !have.has(p.id));
        if (fresh.length === 0) moreDone.current = true;
        const not_in = [...prev.not_in, ...fresh];
        shown.current = Math.max(10, not_in.length);
        return { ...prev, not_in };
      });
    } catch {
      // The next scroll tries again.
    } finally {
      moreBusy.current = false;
      setMoreLoading(false);
    }
  };

  // Card key -> the server's list name; same state the tile's number is counted from.
  const EMPTY_TEXT: Record<string, string> = { employees: 'noEmployees', in: 'emptyIn', late: 'noneLate', leave: 'emptyLeave', notIn: 'everyoneIn', absent: 'emptyAbsent' };
  const LIST_OF: Record<string, string> = { employees: 'employees', in: 'in', late: 'late', leave: 'leave', notIn: 'not_in', absent: 'absent' };
  const fetchListPage = async (key: string, offset: number) => {
    setListOpen((prev) => (prev && prev.key === key ? { ...prev, busy: true } : prev));
    try {
      const res = await httpService.get(API_HRMS_DASHBOARD_URL, { params: { branch_id: branchId, date, list: LIST_OF[key], list_offset: offset } });
      const body = res?.data?.data?.data ?? res?.data?.data;
      const rows: Person[] | null = Array.isArray(body?.people) ? body.people : null;
      setListOpen((prev) => {
        if (!prev || prev.key !== key) return prev;
        if (!rows) return { ...prev, busy: false, failed: true };
        const have = new Set((prev.people ?? []).map((q) => q.id));
        const people = [...(prev.people ?? []), ...rows.filter((q) => !have.has(q.id))];
        // A batch with nobody new ends the list, so it can never ask forever.
        const total = rows.length && people.length > (prev.people?.length ?? 0) ? Number(body.total ?? people.length) : people.length;
        return { ...prev, people, total, busy: false };
      });
    } catch {
      setListOpen((prev) => (prev && prev.key === key ? { ...prev, busy: false, failed: true } : prev));
    }
  };
  const openList = (key: string) => {
    setListOpen({ key, people: null, total: 0, failed: false, busy: true });
    fetchListPage(key, 0);
  };
  const listHasMore = !!listOpen?.people && listOpen.people.length < listOpen.total;
  useEffect(() => {
    const el = listEnd.current;
    if (!el || !listHasMore || listOpen?.busy) return undefined;
    const seen = new IntersectionObserver((items) => {
      if (items.some((item) => item.isIntersecting) && listOpen) fetchListPage(listOpen.key, listOpen.people!.length);
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [listHasMore, listOpen?.busy, listOpen?.people?.length, listOpen?.key]);

  const onNotInScroll = (e: React.UIEvent<HTMLUListElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 60) loadMore();
  };

  useEffect(() => {
    load();
    // Today's board keeps itself current; a past day does not change.
    if (date !== today()) return undefined;
    const timer = setInterval(() => load(true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, date]);

  const totals = data?.totals;
  const percent = totals && totals.employees > 0 ? Math.round((totals.in / totals.employees) * 100) : 0;

  const cards = totals
    ? [
        { key: 'employees', value: totals.employees, icon: FiUsers, bar: 'bg-indigo-500', text: 'text-indigo-600 dark:text-indigo-400' },
        { key: 'in', value: totals.in, icon: FiUserCheck, bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
        { key: 'late', value: totals.late, icon: FiClock, bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
        { key: 'leave', value: totals.leave, icon: FaUser, bar: 'bg-violet-500', text: 'text-violet-600 dark:text-violet-400' },
        { key: 'notIn', value: totals.not_in, icon: FiUserX, bar: 'bg-slate-400', text: 'text-slate-600 dark:text-slate-300' },
        { key: 'absent', value: totals.absent, icon: FiAlertTriangle, bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
      ]
    : [];

  const sinceText = (value?: string | null) => {
    if (!value) return t('hrmDashboard.never');
    const minutes = Math.max(0, Math.round((Date.now() - new Date(String(value).replace(' ', 'T')).getTime()) / 60000));
    if (minutes < 1) return t('hrmDashboard.justNow');
    if (minutes < 60) return t('hrmDashboard.minutesAgo', { n: n(minutes) });
    if (minutes < 1440) return t('hrmDashboard.hoursAgo', { n: n(Math.floor(minutes / 60)) });
    return t('hrmDashboard.daysAgo', { n: n(Math.floor(minutes / 1440)) });
  };

  const monthLabel = (mmyyyy: string) => {
    const month = Number(mmyyyy.slice(0, 2));
    return `${MONTHS[month - 1] ? t(`uiLabel.${MONTHS[month - 1]}`) : ''} ${n(mmyyyy.slice(2))}`.trim();
  };

  const offline = (data?.devices ?? []).filter((d) => d.offline);
  const profileLink = (id: number) => routes.hrms_employee_profile.replace(':id', String(id));

  // rowNo: the row's place in the list, shown on the left (owner, 31 Dec 2026).
  const personRow = (p: Person, right: React.ReactNode, rowNo?: number) => (
    <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
      {rowNo !== undefined && <span className="w-7 shrink-0 text-right text-xs text-slate-400">{n(rowNo)}.</span>}
      <div className="min-w-0 flex-1">
        <Link to={profileLink(p.id)} className="block truncate text-sm font-medium text-[rgb(var(--c-text))] hover:text-primary hover:underline">
          {pick(p.name, p.name_local)}
          {p.device_code ? ` (${n(p.device_code)})` : ''}
        </Link>
        <div className="truncate text-xs text-slate-500 dark:text-slate-400">
          {[pick(p.designation, p.designation_local), pick(p.department, p.department_local)].filter(Boolean).join(' · ')}
        </div>
      </div>
      {right}
    </li>
  );

  return (
    <>
      <HelmetTitle title={t('hrmDashboard.title')} />

      <div className={`${CARD} mb-3 flex flex-wrap items-end gap-3 p-3`}>
        <div className="w-60">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Branch/Project')}</label>
          <BranchDropdown
            name="branch_id"
            defaultValue={branchId}
            branchDdl={branches}
            value={branchId}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setBranchId(e.target.value)}
            className="w-full p-2 text-sm font-medium"
          />
        </div>
        {/* The app's own picker: Bangla digits and month names in Bangla, as everywhere else. */}
        <div className="w-44">
          <InputDatePicker
            id="hrm_dash_date"
            name="hrm_dash_date"
            label={t('uiLabel.Date')}
            selectedDate={toDate(date)}
            setSelectedDate={(d) => setDate(fromDate(d) || today())}
            setCurrentDate={(d) => setDate(fromDate(d) || today())}
            className="w-full"
          />
        </div>
        <Button type="button" onClick={() => load()} className={`inline-flex items-center justify-center ${buttonClass('default', 'h-10 px-4 text-sm')}`}>
          <FiRefreshCcw className="mr-2" />
          {t('hrmDashboard.refresh')}
        </Button>
        {date === today() && <span className="pb-2 text-xs text-slate-500 dark:text-slate-400">{t('hrmDashboard.autoRefresh')}</span>}
      </div>

      {loading && !data ? <Loader /> : null}
      {failed && !data ? <div className={`${CARD} p-6 text-center text-sm text-danger`}>{t('hrmDashboard.loadFailed')}</div> : null}

      {data && totals && (
        <>
          {/* A terminal gone quiet comes first: every punch it misses is a day to correct. */}
          {offline.length > 0 && (
            <Link
              to={routes.hrms_attendance_devices}
              className="mb-3 flex items-center gap-3 rounded border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200"
            >
              <FiWifiOff className="h-5 w-5 shrink-0" />
              <span>
                <strong>{t('hrmDashboard.offlineTitle', { n: n(offline.length) })}</strong>{' '}
                {offline.map((d) => `${d.name} (${sinceText(d.last_seen_at)})`).join(', ')}
              </span>
            </Link>
          )}

          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            {cards.map(({ key, value, icon: Icon, bar, text }) => (
              <button
                type="button"
                key={key}
                onClick={() => openList(key)}
                className={`${CARD} relative overflow-hidden p-3 pl-4 text-left transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5`}
              >
                <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} />
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-300">
                  {t(`hrmDashboard.card_${key}`)}
                  <Icon className={`h-4 w-4 ${text}`} />
                </div>
                <div className={`mt-1 text-2xl font-bold ${text}`}>{n(value)}</div>
              </button>
            ))}
          </div>

          <div className={`${CARD} mb-3 p-3`}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="font-semibold">{t('hrmDashboard.attendanceToday')}</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {n(totals.in)} / {n(totals.employees)} · {n(percent)}%
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
            </div>
          </div>

          <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
            <section className={`${CARD} lg:col-span-2`}>
              <h3 className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">
                {t('hrmDashboard.byDepartment')}
                <span className="flex items-center gap-3 text-xs font-normal text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />{t('hrmDashboard.legendIn')}</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-400" />{t('hrmDashboard.legendLeave')}</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />{t('hrmDashboard.legendAway')}</span>
                </span>
              </h3>
              {data.by_department.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">{t('hrmDashboard.noEmployees')}</p>
              ) : (
                <ul className="divide-y divide-[rgb(var(--c-border))]">
                  {data.by_department.map((d, i) => {
                    const share = d.total > 0 ? Math.round((d.in / d.total) * 100) : 0;
                    const leaveShare = d.total > 0 ? Math.round((d.leave / d.total) * 100) : 0;
                    const name = pick(d.name, d.name_local) || t('hrmDashboard.noDepartment');
                    // The rate decides the colour: 80%+ green, 50%+ amber, below that red.
                    const tone = share >= 80 ? DEPT_TONE.good : share >= 50 ? DEPT_TONE.mid : DEPT_TONE.low;
                    return (
                      <li key={d.id} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white shadow-sm ${DEPT_AVATAR[i % DEPT_AVATAR.length]}`}>
                          {Array.from(name)[0] ?? ''}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-medium">{name}</span>
                              {/* Faces on the terminals: green = taken, red = still to take (owner, 31 Dec 2026). */}
                              {(d.face_taken ?? 0) > 0 && (
                                <span title={t('hrmDashboard.faceTakenTip', { n: n(d.face_taken ?? 0) })} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                  <FiCamera className="h-3 w-3" />{n(d.face_taken ?? 0)}
                                </span>
                              )}
                              {(d.face_pending ?? 0) > 0 && (
                                <Link to={routes.hrms_attendance_devices} title={t('hrmDashboard.facePendingTip', { n: n(d.face_pending ?? 0) })} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300">
                                  <FiCameraOff className="h-3 w-3" />{n(d.face_pending ?? 0)}
                                </Link>
                              )}
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
                                {t('hrmDashboard.deptLine', { in: n(d.in), total: n(d.total), leave: n(d.leave) })}
                              </span>
                              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone.badge}`}>{n(share)}%</span>
                            </span>
                          </div>
                          <div className="flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div className={`h-full transition-[width] duration-700 ease-out ${tone.bar}`} style={{ width: barsGrown ? `${share}%` : 0 }} />
                            <div className="h-full bg-sky-400 transition-[width] duration-700 ease-out" style={{ width: barsGrown ? `${leaveShare}%` : 0 }} />
                          </div>
                          <div className="mt-1 text-xs text-slate-500 sm:hidden dark:text-slate-400">
                            {t('hrmDashboard.deptLine', { in: n(d.in), total: n(d.total), leave: n(d.leave) })}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className={CARD}>
              <h3 className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">
                {t('hrmDashboard.devices')}
                <Link to={routes.hrms_attendance_devices} className="text-xs font-medium text-primary hover:underline">
                  {t('hrmDashboard.open')}
                </Link>
              </h3>
              {data.devices.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">{t('hrmDashboard.noDevices')}</p>
              ) : (
                <ul className="divide-y divide-[rgb(var(--c-border))]">
                  {data.devices.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{d.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t('hrmDashboard.lastContact')}: {sinceText(d.last_seen_at)}
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          !d.on
                            ? 'bg-slate-100 text-slate-600 ring-slate-400/40 dark:bg-slate-500/20 dark:text-slate-300'
                            : d.offline
                              ? 'bg-rose-50 text-rose-700 ring-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                              : 'bg-emerald-50 text-emerald-700 ring-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                        }`}
                      >
                        {d.on && !d.offline ? <FiWifi className="h-3 w-3" /> : <FiWifiOff className="h-3 w-3" />}
                        {!d.on ? t('hrmDashboard.switchedOff') : d.offline ? t('hrmDashboard.offline') : t('hrmDashboard.online')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <section className={CARD}>
              <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmDashboard.lateToday')}</h3>
              {data.late.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">{t('hrmDashboard.noneLate')}</p>
              ) : (
                <ul className="max-h-[22rem] divide-y divide-[rgb(var(--c-border))] overflow-y-auto">
                  {data.late.map((p) =>
                    personRow(
                      p,
                      <span className="shrink-0 text-right text-xs">
                        <span className="block font-semibold">{n(clock(p.in_time))}</span>
                        <span className="text-amber-600 dark:text-amber-400">{t('hrmDashboard.lateBy', { n: n(p.late_minutes ?? 0) })}</span>
                      </span>,
                    ),
                  )}
                </ul>
              )}
            </section>

            <section className={CARD}>
              <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">
                {t('hrmDashboard.notInYet')}
                {totals.not_in + totals.absent > data.not_in.length && (
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {t('hrmDashboard.showingFirst', { n: n(data.not_in.length), total: n(totals.not_in + totals.absent) })}
                  </span>
                )}
              </h3>
              {data.not_in.length === 0 ? (
                <p className="p-4 text-sm text-emerald-600 dark:text-emerald-400">{t('hrmDashboard.everyoneIn')}</p>
              ) : (
                <ul onScroll={onNotInScroll} className="max-h-[22rem] divide-y divide-[rgb(var(--c-border))] overflow-y-auto">
                  {data.not_in.map((p, i) => personRow(p, <span className="shrink-0 text-xs text-slate-400">{n(p.serial ?? '')}</span>, i + 1))}
                  {data.not_in.length < totals.not_in + totals.absent && !moreDone.current && (
                    // Always there while more remain, so the list keeps its height and does not jump.
                    <li className="px-3 py-2 text-center text-xs text-slate-500">{moreLoading ? t('hrmDashboard.loadingMore') : '\u00a0'}</li>
                  )}
                </ul>
              )}
            </section>
          </div>

          <SideDrawer
            open={!!listOpen}
            onClose={() => setListOpen(null)}
            title={listOpen ? `${t(`hrmDashboard.card_${listOpen.key}`)}${listOpen.people ? ` (${n(listOpen.total)})` : ''}` : ''}
          >
            {listOpen && !listOpen.people && !listOpen.failed && <p className="text-sm text-slate-500">{t('hrmDashboard.loadingMore')}</p>}
            {listOpen?.failed && <p className="text-sm text-danger">{t('hrmDashboard.loadFailed')}</p>}
            {listOpen?.people && (listOpen.people.length === 0 ? (
              // Each list says its own "nobody" (owner, 1 Jan 2027).
              <p className="text-sm text-slate-500">{t(`hrmDashboard.${EMPTY_TEXT[listOpen.key] ?? 'noEmployees'}`)}</p>
            ) : (
              <ul className="-mx-4 divide-y divide-[rgb(var(--c-border))]">
                {listOpen.people.map((p, i) =>
                  personRow(
                    p,
                    listOpen.key === 'in' || listOpen.key === 'late' ? (
                      <span className="shrink-0 text-right text-xs">
                        <span className="block font-semibold">{n(clock(p.in_time))}</span>
                        {listOpen.key === 'late' && (
                          <span className="text-amber-600 dark:text-amber-400">{t('hrmDashboard.lateBy', { n: n(p.late_minutes ?? 0) })}</span>
                        )}
                      </span>
                    ) : (
                      <span className="shrink-0 text-xs text-slate-400">{n(p.serial ?? '')}</span>
                    ),
                    i + 1,
                  ),
                )}
                {listHasMore && (
                  // Watched: in view = fetch the next ten. Keeps its height so the list does not jump.
                  <li ref={listEnd} className="px-3 py-2 text-center text-xs text-slate-500">
                    {listOpen.busy ? t('hrmDashboard.loadingMore') : '\u00a0'}
                  </li>
                )}
              </ul>
            ))}
          </SideDrawer>

          {/* Probation ending within 30 days, or ended and not yet confirmed (s.4 of the Act). */}
          {(data.probation_ending?.length ?? 0) > 0 && (
            <section className={`${CARD} mb-3`}>
              <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmDashboard.probationEnding')}</h3>
              <ul className="max-h-[16rem] divide-y divide-[rgb(var(--c-border))] overflow-y-auto">
                {data.probation_ending!.map((p) => {
                  const over = p.ends < date;
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <Link to={profileLink(p.id)} className="truncate text-sm font-medium hover:text-primary hover:underline">
                        {pick(p.name, p.name_local)}
                      </Link>
                      <span className={`shrink-0 text-xs font-semibold ${over ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                        {over ? t('hrmDashboard.probationOver', { date: n(p.ends.split('-').reverse().join('/')) }) : t('hrmDashboard.probationEnds', { date: n(p.ends.split('-').reverse().join('/')) })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Link to={routes.hrms_attendance_devices} className={`${CARD} flex items-center gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-700/30`}>
              <FiCamera className="h-6 w-6 shrink-0 text-teal-500" />
              <div>
                <div className="text-sm font-semibold">{t('hrmDashboard.faces')}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {data.faces.taken + data.faces.pending > 0
                    ? t('hrmDashboard.facesLine', { taken: n(data.faces.taken), pending: n(data.faces.pending) })
                    : t('hrmDashboard.facesUnknown')}
                </div>
              </div>
            </Link>
            <Link to={`${routes.hrms_employee_list}?tab=incomplete`} className={`${CARD} flex items-center gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-700/30`}>
              <FiAlertTriangle className={`h-6 w-6 shrink-0 ${data.incomplete_info > 0 ? 'text-warning' : 'text-emerald-500'}`} />
              <div>
                <div className="text-sm font-semibold">{t('hrmDashboard.incomplete')}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{t('hrmDashboard.incompleteLine', { n: n(data.incomplete_info) })}</div>
              </div>
            </Link>
            <div className={`${CARD} flex items-center gap-3 p-3`}>
              <TbReportMoney className="h-6 w-6 shrink-0 text-emerald-500" />
              <div>
                <div className="text-sm font-semibold">{t('hrmDashboard.lastSalary')}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {data.last_salary
                    ? t('hrmDashboard.lastSalaryLine', {
                        month: monthLabel(data.last_salary.payment_month),
                        employees: n(data.last_salary.employees),
                        net: n(Math.round(data.last_salary.net).toLocaleString('en-IN')),
                      })
                    : t('hrmDashboard.noSalary')}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default HrmDashboard;
