import { useCallback, useEffect, useState } from 'react';
import { FiRefreshCw } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import httpService from '../../services/httpService';
import { API_ADMIN_SUPPORT_SERVER_HEALTH_URL } from '../../services/apiRoutes';
import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { FIELD_OPTION, FIELD_SELECT } from '../../../theme/fieldStyles';
import { Select } from '../../utils/fields/FormControls';
import HistoryCharts from './HistoryCharts';

const DAY_CHOICES = [1, 3, 7, 14];

type Level = 'ok' | 'warn' | 'bad' | 'unknown';

const DOT: Record<Level, string> = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  bad: 'bg-rose-500',
  unknown: 'bg-slate-400',
};
const BAR: Record<Level, string> = { ...DOT };

const bytes = (n?: number | null) => {
  if (n === null || n === undefined) return '-';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = n;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(i > 1 ? 1 : 0)} ${units[i]}`;
};

const level = (m: any): Level => (['ok', 'warn', 'bad'].includes(m?.status) ? m.status : 'unknown');

const Bar = ({ percent, status }: { percent: number; status: Level }) => (
  <div className="mt-2 h-2 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
    <div className={`h-full ${BAR[status]}`} style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }} />
  </div>
);

const ServerHealthTab = () => {
  const { t } = useTranslation();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState(7);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await httpService.get(`${API_ADMIN_SUPPORT_SERVER_HEALTH_URL}?days=${days}`);
      const body = response?.data?.data?.data;
      if (response?.data?.success === false || !body) throw new Error('empty');
      setData(body);
    } catch {
      toast.error(t('serverHealth.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t, days]);

  useEffect(() => {
    load();
  }, [load]);

  const card = (title: string, m: any, body: (m: any) => JSX.Element, percent?: number) => {
    const status = level(m);
    const ok = m?.available;
    return (
      <div className="min-w-0 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase text-[rgb(var(--c-text-muted))]">{title}</span>
          <span className="flex items-center gap-1.5 text-xs font-bold">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${DOT[status]}`} aria-hidden="true" />
            {t(`serverHealth.${status}`)}
          </span>
        </div>
        {ok ? (
          <div className="mt-2 break-words text-sm">
            {body(m)}
            {percent !== undefined ? <Bar percent={percent} status={status} /> : null}
          </div>
        ) : (
          <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {t('serverHealth.notAvailable')}
            {m?.note ? <div className="text-xs">{m.note}</div> : null}
          </div>
        )}
      </div>
    );
  };

  const dbs = Array.isArray(data?.databases?.items) ? data.databases.items : [];
  const topRefusals = Array.isArray(data?.refusals_today?.top) ? data.refusals_today.top : [];
  const totalMb = Number(data?.databases?.total_mb) || 0;
  const srv = data?.database_server;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {data?.generated_at ? t('serverHealth.readAt', { time: data.generated_at }) : ''}
        </span>
        <Button
          type="button"
          onClick={load}
          className={buttonClass('outline', 'w-8 shrink-0')}
          aria-label={t('serverHealth.refresh')}
          title={t('serverHealth.refresh')}
        >
          <FiRefreshCw className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {data ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {card(
              t('serverHealth.disk'),
              data.disk,
              (m) => <>{t('serverHealth.freeOf', { free: bytes(m.free_bytes), total: bytes(m.total_bytes) })}</>,
              data.disk?.used_percent,
            )}
            {card(
              t('serverHealth.memory'),
              data.memory,
              (m) => <>{t('serverHealth.usedOf', { used: bytes(m.used_bytes), total: bytes(m.total_bytes) })}</>,
              data.memory?.used_percent,
            )}
            {card(
              t('serverHealth.swap'),
              data.swap,
              (m) => <>{t('serverHealth.usedOf', { used: bytes(m.used_bytes), total: bytes(m.total_bytes) })}</>,
              data.swap?.used_percent,
            )}
            {card(t('serverHealth.load'), data.load, (m) => (
              <>
                {t('serverHealth.loadAvg', { a: m.load1, b: m.load5, c: m.load15 })}
                {m.per_cpu !== null && m.per_cpu !== undefined ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {t('serverHealth.perCpu', { value: m.per_cpu, cpus: m.cpu_count })}
                  </div>
                ) : null}
              </>
            ))}
            {card(t('serverHealth.database'), srv, (m) => (
              <>
                <div>{m.version}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {t('serverHealth.connections', {
                    now: m.threads_connected ?? '-',
                    max: m.max_connections ?? '-',
                    peak: m.max_used_connections ?? '-',
                  })}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {t('serverHealth.slowQueries', {
                    count: m.slow_queries ?? '-',
                    log: m.slow_query_log ? t('serverHealth.on') : t('serverHealth.off'),
                  })}
                </div>
              </>
            ))}
            {card(t('serverHealth.failedJobs'), data.failed_jobs, (m) => (
              <>{t('serverHealth.failedCount', { count: m.count })}</>
            ))}
          </div>


          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm font-bold">
              <span>{t('serverHealth.history')}</span>
              <Select
                value={days}
                onChange={(event) => setDays(Number(event.target.value))}
                aria-label={t('serverHealth.range')}
                className={`${FIELD_SELECT} w-full rounded-sm px-3 text-sm font-normal sm:w-40`}
              >
                {DAY_CHOICES.map((d) => (
                  <option key={d} value={d} className={FIELD_OPTION}>{t(`serverHealth.days${d}`)}</option>
                ))}
              </Select>
            </div>
          </div>
          <HistoryCharts history={data.history} days={days} />

          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-3 text-sm font-bold">
              <span>{t('serverHealth.databases')}</span>
              {data.databases?.available ? (
                <span className="text-xs font-normal">{t('serverHealth.total', { mb: totalMb })}</span>
              ) : null}
            </div>
            {data.databases?.available ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                    <tr>
                      <th className="px-3 py-3 text-left">{t('serverHealth.dbName')}</th>
                      <th className="px-3 py-3 text-right">{t('serverHealth.sizeMb')}</th>
                      <th className="px-3 py-3 text-right">{t('serverHealth.tables')}</th>
                      <th className="px-3 py-3 text-left">{t('serverHealth.largestTables')}</th>
                      <th className="px-3 py-3 text-left">{t('serverHealth.share')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
                    {dbs.map((row: any) => {
                      const share = totalMb ? (row.size_mb / totalMb) * 100 : 0;
                      return (
                        <tr key={row.name} className="align-top">
                          <td className="px-3 py-3 font-medium">
                            {row.name}
                            {row.current ? (
                              <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-xs font-bold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                                {t('serverHealth.current')}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">{row.size_mb}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{row.table_count}</td>
                          <td className="px-3 py-3 text-xs">
                            {(Array.isArray(row.largest_tables) ? row.largest_tables : []).map((one: any) => (
                              <div key={one.name}>
                                {one.name} ({one.size_mb} MB)
                              </div>
                            ))}
                          </td>
                          <td className="w-40 px-3 py-3">
                            <div className="text-xs tabular-nums">{share.toFixed(1)}%</div>
                            <Bar percent={share} status="ok" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-3 py-4 text-sm text-slate-500">{t('serverHealth.notAvailable')}</div>
            )}
          </div>

          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-3 text-sm font-bold">
              <span>{t('serverHealth.refusalsToday')}</span>
              {data.refusals_today?.available ? (
                <span className="text-xs font-normal">
                  {t('serverHealth.refusalHits', { count: data.refusals_today.total_hits })}
                </span>
              ) : null}
            </div>
            {!data.refusals_today?.available ? (
              <div className="px-3 py-4 text-sm text-slate-500">
                {t('serverHealth.notAvailable')}
                {data.refusals_today?.note ? <div className="text-xs">{data.refusals_today.note}</div> : null}
              </div>
            ) : topRefusals.length === 0 ? (
              <div className="px-3 py-4 text-sm text-slate-500">{t('serverHealth.noRefusals')}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                    <tr>
                      <th className="px-3 py-3 text-left">{t('serverHealth.message')}</th>
                      <th className="px-3 py-3 text-left">{t('serverHealth.route')}</th>
                      <th className="px-3 py-3 text-right">{t('serverHealth.hits')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
                    {topRefusals.map((row: any, i: number) => (
                      <tr key={`${row.message}-${row.route}-${i}`} className="align-top">
                        <td className="max-w-md break-words px-3 py-3">{row.message}</td>
                        <td className="break-words px-3 py-3">{row.route || '-'}</td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums">{row.hits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="py-10 text-center text-sm text-slate-500">{loading ? '…' : ''}</div>
      )}
    </div>
  );
};

export default ServerHealthTab;
