import { TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { buttonClass, rowActionClass } from '../../../../theme/buttonStyles';
import React, { useEffect, useMemo, useState } from 'react';
import ApexChart from 'react-apexcharts';
import { useTranslation } from 'react-i18next';
import {
  FiActivity,
  FiAlertTriangle,
  FiCheckCircle,
  FiSmile,
  FiClock,
  FiHelpCircle,
  FiUserCheck,
  FiRefreshCcw,
  FiSend,
  FiUserMinus,
  FiUsers,
  FiWifi,
  FiWifiOff,
  FiXCircle,
} from 'react-icons/fi';
import httpService from '../../../services/httpService';
import { API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL } from '../../../services/apiRoutes';
import Loader from '../../../../common/Loader';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { getApexTheme } from '../../dashboard/chartTheme';
import { chartSeries, useIsDark, useThemeTokens } from '../../../../theme/themeColors';

/**
 * Attendance Devices → Analytics: the state of every terminal of a branch on one
 * page -- what is online, who is still to send, who left but can still punch,
 * fourteen days of punches and a week of command results -- with a "to do"
 * list that opens the right device.
 */
export type DeviceView = 'all' | 'software' | 'nocode' | 'noface' | 'left' | 'today' | 'punches';

type Props = {
  branchId: string;
  /** `view`: a member filter of the device page, or 'today' / 'punches' for its punch tab. */
  onOpenDevice: (deviceId: number, view?: DeviceView) => void;
  onGoDevices: () => void;
};

const timeAgo = (minutes: number | null, t: any) => {
  if (minutes === null) return t('attendanceDevice.an_never');
  if (minutes < 1) return t('attendanceDevice.an_justNow');
  if (minutes < 60) return t('attendanceDevice.an_minutesAgo', { n: minutes });
  if (minutes < 60 * 48) return t('attendanceDevice.an_hoursAgo', { n: Math.floor(minutes / 60) });
  return t('attendanceDevice.an_daysAgo', { n: Math.floor(minutes / 1440) });
};

/** "on time" within 2 minutes; otherwise how far and which way. */
const skewText = (m: number | null, t: any) => {
  if (m === null) return '—';
  if (Math.abs(m) <= 2) return t('attendanceDevice.an_clockOk');
  return m > 0 ? t('attendanceDevice.an_clockBehind', { n: m }) : t('attendanceDevice.an_clockAhead', { n: -m });
};

const AttendanceDeviceAnalytics = ({ branchId, onOpenDevice, onGoDevices }: Props) => {
  const { t } = useTranslation();
  const isDark = useIsDark();
  const ink = useThemeTokens(['success', 'warning', 'danger', 'surface', 'text', 'text-muted']);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showAbsent, setShowAbsent] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}analytics`, {
        params: branchId ? { branch_id: branchId } : {},
      });
      setData(response?.data?.data?.data ?? null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchId]);

  const s = data?.summary;
  const devices: any[] = data?.devices ?? [];

  // Things to do, worst first; each opens the device it is about.
  const todo = useMemo(() => {
    const items: { tone: string; icon: any; text: string; deviceId?: number; view?: DeviceView }[] = [];
    for (const d of devices) {
      if (d.status === 1 && d.is_offline) {
        items.push({ tone: 'red', icon: FiWifiOff, text: t('attendanceDevice.an_todoOffline', { name: d.device_name, ago: timeAgo(d.minutes_since_seen, t) }), deviceId: d.device_id });
      }
      if (d.left_on_device > 0) {
        items.push({ tone: 'red', icon: FiUserMinus, text: t('attendanceDevice.an_todoLeft', { name: d.device_name, count: d.left_on_device }), deviceId: d.device_id, view: 'left' });
      }
      if (d.clock_skew_minutes !== null && Math.abs(d.clock_skew_minutes) >= 5) {
        items.push({ tone: 'red', icon: FiClock, text: t('attendanceDevice.an_todoClock', { name: d.device_name, skew: skewText(d.clock_skew_minutes, t) }), deviceId: d.device_id });
      }
      if (d.no_face > 0) {
        items.push({ tone: 'amber', icon: FiSmile, text: t('attendanceDevice.an_todoNoFace', { name: d.device_name, count: d.no_face }), deviceId: d.device_id, view: 'noface' });
      }
      if (d.unmatched_punches > 0) {
        items.push({ tone: 'amber', icon: FiHelpCircle, text: t('attendanceDevice.an_todoUnmatched', { name: d.device_name, punches: d.unmatched_punches, codes: d.unmatched_codes }), deviceId: d.device_id });
      }
      if (d.failed_7d > 0) {
        items.push({ tone: 'amber', icon: FiXCircle, text: t('attendanceDevice.an_todoFailed', { name: d.device_name, count: d.failed_7d }), deviceId: d.device_id, view: 'punches' });
      }
      if (!d.fetched) {
        items.push({ tone: 'slate', icon: FiRefreshCcw, text: t('attendanceDevice.an_todoFetch', { name: d.device_name }), deviceId: d.device_id });
      }
    }
    if (s && (s.to_send > 0 || s.no_code > 0)) {
      items.push({ tone: 'amber', icon: FiSend, text: t('attendanceDevice.an_todoSend', { send: s.to_send, nocode: s.no_code }) });
    }
    return items;
  }, [devices, s, t]);

  const theme = getApexTheme(isDark ? 'dark' : 'light');
  const series = data?.daily?.series ?? [];
  const colors = useMemo(() => chartSeries(Math.max(1, series.length)), [series.length, isDark]);

  /**
   * 14 days as a soft area chart, one line per device. "monotoneCubic" keeps the
   * curve smooth without overshooting: it never rises above a real day's count or
   * dips below zero between days, so a day with no punches still reads as zero.
   */
  const punchChart = {
    ...theme,
    chart: { ...theme.chart, type: 'area', toolbar: { show: false }, zoom: { enabled: false } },
    colors,
    stroke: { curve: 'monotoneCubic', width: 2.5 },
    fill: {
      type: 'gradient',
      gradient: { type: 'vertical', shadeIntensity: 0, opacityFrom: isDark ? 0.45 : 0.35, opacityTo: 0.03, stops: [0, 100] },
    },
    markers: { size: 3.5, strokeWidth: 0, hover: { size: 6 } },
    dataLabels: { enabled: false },
    grid: theme.grid,
    yaxis: { ...theme.yaxis, min: 0, forceNiceScale: true, labels: { ...(theme as any).yaxis?.labels, formatter: (v: number) => String(Math.round(v)) } },
    tooltip: { ...theme.tooltip, shared: true, intersect: false, y: { formatter: (v: number) => String(v) } },
    xaxis: {
      ...theme.xaxis,
      categories: (data?.daily?.days ?? []).map((d: string) => d.slice(5).split('-').reverse().join('/')),
    },
    legend: { ...theme.legend, show: series.length > 1 },
  };

  const today = data?.today;
  // Same soft area chart as the 14 days (owner, 2026-11-29), one line, 24 hours.
  const hourlyChart = {
    ...punchChart,
    colors: [colors[0]],
    legend: { ...theme.legend, show: false },
    xaxis: { ...theme.xaxis, categories: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) },
  };

  const c7 = data?.commands_7d ?? { done: 0, pending: 0, failed: 0 };
  /**
   * The theme's fading gradient (made for area charts) washed this donut out to a
   * grey ring. Solid slices, a gap between them in the card's own colour, the
   * count on each slice and the week's total in the middle.
   */
  const commandChart = {
    ...theme,
    chart: { ...theme.chart, type: 'donut' },
    labels: [t('attendanceDevice.an_done'), t('attendanceDevice.an_pending'), t('attendanceDevice.an_failed')],
    colors: [ink.success, ink.warning, ink.danger],
    fill: { type: 'solid', opacity: 1 },
    stroke: { show: true, width: 3, colors: [ink.surface] },
    states: { hover: { filter: { type: 'darken', value: 0.9 } } },
    dataLabels: { enabled: false },
    plotOptions: {
      pie: {
        expandOnClick: false,
        donut: {
          size: '62%',
          labels: {
            show: true,
            name: { show: true, fontSize: '13px', color: ink['text-muted'], offsetY: 18 },
            value: { show: true, fontSize: '26px', fontWeight: 700, color: ink.text, offsetY: -12 },
            total: {
              show: true,
              showAlways: true,
              label: t('attendanceDevice.an_total'),
              fontSize: '13px',
              color: ink['text-muted'],
              formatter: (w: any) => String(w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0)),
            },
          },
        },
      },
    },
    legend: {
      ...theme.legend,
      position: 'bottom',
      // The count beside each name: white numbers on amber/green slices were hard to read.
      formatter: (name: string, o: any) => `${name} ${o.w.globals.series[o.seriesIndex]}`,
    },
    tooltip: { ...theme.tooltip, fillSeriesColor: false },
  };

  const tiles = s
    ? [
        { label: t('attendanceDevice.an_online'), value: `${s.online} / ${s.devices}`, icon: s.online === s.devices ? FiWifi : FiWifiOff, tone: s.online === s.devices ? 'emerald' : 'red' },
        { label: t('attendanceDevice.an_active'), value: s.active_employees, icon: FiUsers, tone: 'blue' },
        { label: t('attendanceDevice.an_presentToday'), value: `${s.present_today} / ${s.active_employees}`, icon: FiUserCheck, tone: 'blue' },
        { label: t('attendanceDevice.an_toSend'), value: s.to_send, icon: FiSend, tone: s.to_send ? 'amber' : 'emerald' },
        { label: t('attendanceDevice.an_noCode'), value: s.no_code, icon: FiActivity, tone: s.no_code ? 'amber' : 'emerald' },
        { label: t('attendanceDevice.an_left'), value: s.left_on_device, icon: FiUserMinus, tone: s.left_on_device ? 'red' : 'emerald' },
        { label: t('attendanceDevice.an_noFace'), value: s.no_face, icon: FiSmile, tone: s.no_face ? 'amber' : 'emerald' },
        { label: t('attendanceDevice.an_unmatched'), value: s.unmatched_punches, icon: FiHelpCircle, tone: s.unmatched_punches ? 'amber' : 'emerald' },
        { label: t('attendanceDevice.an_failed7'), value: s.failed_7d, icon: FiXCircle, tone: s.failed_7d ? 'amber' : 'emerald' },
      ]
    : [];

  const toneClass: Record<string, string> = {
    emerald: 'border-l-emerald-500 text-emerald-600 dark:text-emerald-400',
    blue: 'border-l-blue-500 text-blue-600 dark:text-blue-400',
    amber: 'border-l-amber-500 text-amber-600 dark:text-amber-400',
    red: 'border-l-red-600 text-red-600 dark:text-red-400',
    slate: 'border-l-slate-400 text-slate-500 dark:text-slate-400',
  };

  const num = (v: number | null, warn = 'text-amber-600 dark:text-amber-400') =>
    v === null ? <span className="text-slate-400">—</span> : <span className={v > 0 ? `font-semibold ${warn}` : ''}>{v}</span>;

  /** A count that opens only what it counted; zero stays plain text (the row still opens the device). */
  const countCell = (deviceId: number, v: number | null, view: DeviceView, content: React.ReactNode) => (
    <td className="px-3 py-2 text-center">
      {v ? (
        <button
          type="button"
          onClick={(ev) => {
            ev.stopPropagation();
            onOpenDevice(deviceId, view);
          }}
          className="rounded px-2 py-0.5 underline decoration-dotted underline-offset-4 hover:bg-slate-100 dark:hover:bg-slate-700/50"
        >
          {content}
        </button>
      ) : (
        content
      )}
    </td>
  );

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs text-slate-500 dark:text-slate-400">{t('attendanceDevice.an_hint')}</div>
        <Button
          type="button"
          onClick={load}
          className={buttonClass('default', 'px-4 text-sm')}
        >
          <FiRefreshCcw className="mr-2" /> {t('attendanceDevice.refresh')}
        </Button>
      </div>

      {loading && <Loader />}

      {s && (
        <>
          {/* Tiles */}
          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3">
            {tiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <div
                  key={tile.label}
                  className={`border border-l-4 border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-3 ${toneClass[tile.tone]}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{tile.label}</div>
                    <Icon />
                  </div>
                  <div className="mt-1 text-2xl font-bold">{tile.value}</div>
                </div>
              );
            })}
          </div>

          {/* To do */}
          <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
            <div className="mb-2 text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
              {t('attendanceDevice.an_todoTitle')}
            </div>
            {todo.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                <FiCheckCircle /> {t('attendanceDevice.an_allGood')}
              </div>
            ) : (
              <ul className="space-y-1.5">
                {todo.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                      <Icon className={toneClass[item.tone].split(' ').slice(1).join(' ')} />
                      <span className="flex-1 text-slate-700 dark:text-slate-200">{item.text}</span>
                      <button
                        type="button"
                        onClick={() => (item.deviceId ? onOpenDevice(item.deviceId, item.view) : onGoDevices())}
                        className={rowActionClass('primary', 'rounded')}
                      >
                        {item.deviceId ? t('attendanceDevice.an_open') : t('attendanceDevice.bulkTitle')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Per device */}
          <div className="mb-3 overflow-x-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            <table className="w-full min-w-[980px] text-sm">
              <thead className={`${TABLE_HEAD} text-left text-xs uppercase`}>
                <tr>
                  <th className="px-3 py-2">{t('attendanceDevice.an_device')}</th>
                  <th className="px-3 py-2">{t('attendanceDevice.an_lastContact')}</th>
                  <th className="px-3 py-2">{t('attendanceDevice.an_clock')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_onDevice')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_toSend')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_noCode')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_noFace')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_left')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_today')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_queued')}</th>
                  <th className="px-3 py-2 text-center">{t('attendanceDevice.an_failed7')}</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr
                    key={d.device_id}
                    onClick={() => onOpenDevice(d.device_id)}
                    className="cursor-pointer border-t border-[rgb(var(--c-border))] hover:bg-slate-50 dark:hover:bg-slate-700/30"
                    title={t('attendanceDevice.an_open')}
                  >
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${d.status !== 1 ? 'bg-slate-400' : d.is_offline ? 'bg-red-500' : 'bg-emerald-500'}`} />
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{d.device_name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{d.branch_name || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td className={`px-3 py-2 ${d.is_offline && d.status === 1 ? 'text-red-600 dark:text-red-400' : ''}`}>
                      {d.status !== 1 ? t('attendanceDevice.an_switchedOff') : timeAgo(d.minutes_since_seen, t)}
                    </td>
                    <td
                      className={`px-3 py-2 ${
                        d.clock_skew_minutes === null || Math.abs(d.clock_skew_minutes) <= 2
                          ? ''
                          : Math.abs(d.clock_skew_minutes) >= 5
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {skewText(d.clock_skew_minutes, t)}
                    </td>
                    <td className="px-3 py-2 text-center">{d.on_device ?? <span className="text-slate-400" title={t('attendanceDevice.an_notFetched')}>?</span>}</td>
                    {countCell(d.device_id, d.to_send, 'software', num(d.to_send))}
                    {countCell(d.device_id, d.no_code, 'nocode', num(d.no_code))}
                    {countCell(d.device_id, d.no_face, 'noface', num(d.no_face))}
                    {countCell(d.device_id, d.left_on_device, 'left', num(d.left_on_device, 'text-red-600 dark:text-red-400'))}
                    {countCell(d.device_id, d.punches_today, 'today', d.punches_today)}
                    {countCell(d.device_id, d.queued_commands, 'punches', d.queued_commands)}
                    {countCell(d.device_id, d.failed_7d, 'punches', num(d.failed_7d, 'text-red-600 dark:text-red-400'))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 lg:col-span-2">
              <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {t('attendanceDevice.an_punches14')}
              </div>
              <ApexChart
                options={punchChart as any}
                series={series.map((x: any) => ({ name: x.device_name, data: x.data }))}
                type="area"
                height={260}
              />
            </div>
            <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
              <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {t('attendanceDevice.an_commands7')}
              </div>
              {c7.done + c7.pending + c7.failed === 0 ? (
                <div className="flex h-[260px] items-center justify-center text-sm text-slate-500">
                  <FiAlertTriangle className="mr-2" /> {t('attendanceDevice.an_noCommands')}
                </div>
              ) : (
                <ApexChart options={commandChart as any} series={[c7.done, c7.pending, c7.failed]} type="donut" height={260} />
              )}
            </div>
          </div>

          {today && (
            <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
              <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 lg:col-span-2">
                <div className="mb-1 text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                  {t('attendanceDevice.an_hourly')}
                </div>
                <ApexChart options={hourlyChart as any} series={[{ name: t('attendanceDevice.an_today'), data: today.hourly }]} type="area" height={240} />
              </div>
              <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                    {t('attendanceDevice.an_todayTitle')}
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {today.present} / {today.active}
                  </span>
                </div>
                {/* present vs active */}
                <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${today.active ? Math.round((today.present / today.active) * 100) : 0}%` }}
                  />
                </div>
                {today.absent.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                    <FiCheckCircle /> {t('attendanceDevice.an_everyonePresent')}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowAbsent((v) => !v)}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {showAbsent
                        ? t('attendanceDevice.an_hideAbsent')
                        : t('attendanceDevice.an_showAbsent', { count: today.active - today.present })}
                    </button>
                    {showAbsent && (
                      <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto text-sm">
                        {today.absent.map((e: any) => (
                          <li key={e.id} className="flex justify-between border-b border-[rgb(var(--c-border))] py-1 text-slate-700 dark:text-slate-200">
                            <span>{e.name}</span>
                            {e.serial > 0 && <span className="text-xs text-slate-500">#{e.serial}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AttendanceDeviceAnalytics;
