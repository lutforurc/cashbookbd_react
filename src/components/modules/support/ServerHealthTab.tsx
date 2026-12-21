import { useCallback, useEffect, useState } from 'react';
import { FiRefreshCw } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import httpService from '../../services/httpService';
import {
  API_ADMIN_SUPPORT_SERVER_HEALTH_URL,
  API_ADMIN_SUPPORT_TENANT_TABLES_URL,
  API_ADMIN_SUPPORT_TENANT_SCHEMA_PLAN_URL,
  API_ADMIN_SUPPORT_TENANT_SCHEMA_APPLY_URL,
  API_ADMIN_SUPPORT_TENANT_SCHEMA_REFERENCE_URL,
  API_ADMIN_SUPPORT_TENANT_CREATE_URL,
} from '../../services/apiRoutes';
import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { FIELD_OPTION, FIELD_SELECT } from '../../../theme/fieldStyles';
import { Select } from '../../utils/fields/FormControls';
import HistoryCharts from './HistoryCharts';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import ConfirmModal from '../../utils/components/ConfirmModalProps';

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
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: 'size_mb', dir: -1 });
  // Tenant databases compared table by table; read only when asked.
  const [tenantTables, setTenantTables] = useState<any>(null);
  const [comparing, setComparing] = useState(false);
  // Make one tenant database like a chosen one. The plan is read first; Apply runs
  // only its safe part (never a DROP) after a confirmation.
  const [schemaRef, setSchemaRef] = useState('tenant_ppd');
  const [savedRef, setSavedRef] = useState('');
  const [refList, setRefList] = useState<any[]>([]);
  // The tenant databases and the saved reference, read as soon as the tab opens so
  // the reference can be changed without running a comparison first.
  const loadRefs = async () => {
    try {
      const response = await httpService.get(API_ADMIN_SUPPORT_TENANT_SCHEMA_REFERENCE_URL);
      const body = response?.data?.data?.data;
      if (!body?.available) return;
      setRefList(body.items || []);
      setSchemaRef(body.reference);
      setSavedRef(body.reference);
    } catch {
      /* the selector simply stays empty */
    }
  };
  useEffect(() => {
    loadRefs();
  }, []);

  // A NEW tenant database, built like a chosen one (structure always; data only
  // for the tables named). Registered in the tenants list at the end.
  const [nt, setNt] = useState({ name: '', domain: '', note: '', copyFrom: '', copyTables: '' });
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const createTenant = async () => {
    setCreating(true);
    try {
      const response = await httpService.post(API_ADMIN_SUPPORT_TENANT_CREATE_URL, {
        name: nt.name,
        domain: nt.domain,
        note: nt.note,
        reference: nt.copyFrom || schemaRef,
        copy_tables: nt.copyTables.split(/[\s,]+/).filter(Boolean),
      });
      const body = response?.data?.data?.data;
      if (response?.data?.success === false || !body) {
        throw new Error(response?.data?.message || response?.data?.error?.message || 'failed');
      }
      const rows = Object.entries(body.copied || {}).map(([t, n]) => `${t}: ${n}`).join(', ');
      toast.success(`${body.name} is ready (${body.tables} tables${rows ? '; data copied — ' + rows : ''}) at ${body.domain}.`);
      setNt({ name: '', domain: '', note: '', copyFrom: '', copyTables: '' });
      await loadRefs();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.response?.data?.error?.message || e?.message || 'The database could not be created.');
    } finally {
      setCreating(false);
      setConfirmCreate(false);
    }
  };
  const saveReference = async () => {
    try {
      const response = await httpService.post(API_ADMIN_SUPPORT_TENANT_SCHEMA_REFERENCE_URL, { reference: schemaRef });
      if (response?.data?.success === false) throw new Error('refused');
      setSavedRef(schemaRef);
      toast.success(`${schemaRef} is now the reference database.`);
    } catch {
      toast.error('Could not save the reference database.');
    }
  };
  const [plan, setPlan] = useState<any>(null);
  const [planLoading, setPlanLoading] = useState('');
  const [confirmApply, setConfirmApply] = useState(false);
  const [applying, setApplying] = useState(false);
  const loadPlan = async (db: string) => {
    setPlanLoading(db);
    try {
      const response = await httpService.get(
        `${API_ADMIN_SUPPORT_TENANT_SCHEMA_PLAN_URL}?db=${encodeURIComponent(db)}&reference=${encodeURIComponent(schemaRef)}`,
      );
      const body = response?.data?.data?.data;
      if (response?.data?.success === false || !body) throw new Error('empty');
      setPlan(body);
    } catch {
      toast.error('Could not read the change plan.');
    } finally {
      setPlanLoading('');
    }
  };
  const [fillTarget, setFillTarget] = useState<any>(null);
  const applyPlan = async (fill: string[] = []) => {
    if (!plan) return;
    setApplying(true);
    try {
      const response = await httpService.post(API_ADMIN_SUPPORT_TENANT_SCHEMA_APPLY_URL, { db: plan.db, reference: plan.reference, fill });
      const body = response?.data?.data?.data;
      if (response?.data?.success === false || !body) throw new Error('empty');
      if (body.error) toast.error(`Stopped after ${body.ran} of ${body.total}: ${body.error}`);
      else toast.success(`Done: ${body.ran} change(s) applied to ${plan.db}.`);
      await loadPlan(plan.db);
      await compareTenantTables();
    } catch {
      toast.error('The changes could not be applied.');
    } finally {
      setApplying(false);
      setConfirmApply(false);
      setFillTarget(null);
    }
  };
  const compareTenantTables = async () => {
    setComparing(true);
    try {
      const response = await httpService.get(`${API_ADMIN_SUPPORT_TENANT_TABLES_URL}?reference=${encodeURIComponent(schemaRef)}`);
      const body = response?.data?.data?.data;
      if (response?.data?.success === false || !body) throw new Error('empty');
      setTenantTables(body);
    } catch {
      toast.error('Could not compare the tenant databases.');
    } finally {
      setComparing(false);
    }
  };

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

  const rawDbs = Array.isArray(data?.databases?.items) ? data.databases.items : [];
  const sortVal = (r: any) => {
    const v = sort.key === 'last_write_at' ? (r.last_write_at ? Date.parse(r.last_write_at) : null) : r[sort.key === 'change' ? 'growth_mb_7d' : sort.key];
    return v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v);
  };
  const dbs = [...rawDbs].sort((a: any, b: any) => {
    const x = sortVal(a);
    const y = sortVal(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return (x - y) * sort.dir;
  });
  const sortBy = (key: string) => setSort((o) => ({ key, dir: o.key === key ? (o.dir === 1 ? -1 : 1) : -1 }));
  const dash = (v: any) => (v === null || v === undefined ? '—' : v);
  const lastWrite = (row: any) => {
    if (!row.last_write_at) return '—';
    const ms = Date.parse(row.last_write_at);
    if (Number.isNaN(ms)) return '—';
    const mins = Math.max(0, Math.round((Date.now() - ms) / 60000));
    const rel =
      mins < 1 ? t('serverHealth.justNow')
        : mins < 60 ? t('serverHealth.agoMin', { n: mins })
          : mins < 1440 ? t('serverHealth.agoHour', { n: Math.round(mins / 60) })
            : t('serverHealth.agoDay', { n: Math.round(mins / 1440) });
    const quiet = mins > 14 * 1440;
    return (
      <span title={new Date(ms).toLocaleString()} className={quiet ? 'italic text-slate-500 dark:text-slate-400' : ''}>
        {rel}
        {quiet ? ` · ${t('serverHealth.quiet')}` : ''}
      </span>
    );
  };
  const th = (key: string, label: string) => (
    <th
      className="px-3 py-3 text-right"
      aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
    >
      <button type="button" onClick={() => sortBy(key)} className="font-bold uppercase">
        {label}
        {sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
      </button>
    </th>
  );
  const topRefusals = Array.isArray(data?.refusals_today?.top) ? data.refusals_today.top : [];
  const totalMb = Number(data?.databases?.total_mb) || 0;
  const srv = data?.database_server;
  const src = data?.databases?.source;
  const note =
    src === 'datadir'
      ? t('serverHealth.noteDatadir', { time: data.databases.snapshot_at ? new Date(data.databases.snapshot_at).toLocaleString() : '—' })
      : src === 'information_schema'
        ? t('serverHealth.noteInfoSchema')
        : '';

  const growthCell = (row: any) => {
    const g = row.growth_mb_7d;
    if (g === null || g === undefined || Number.isNaN(Number(g))) return '—';
    const n = Number(g);
    if (n === 0) return '0';
    const text = `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(1)} MB`;
    if (n > 0 && n > 0.1 * (Number(row.size_mb) || 0)) {
      return (
        <span className="font-bold text-amber-600 dark:text-amber-400" title={t('serverHealth.growing')}>
          ▲ {text}
        </span>
      );
    }
    return text;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {data?.generated_at ? t('serverHealth.readAt', { time: formatAppDate(data.generated_at, { time: true }) || data.generated_at }) : ''}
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
              <div className="max-h-[32rem] overflow-auto">
                <table className="w-full min-w-[1000px] border-collapse text-sm">
                  <thead className={`${TABLE_HEAD} sticky top-0 z-20 text-xs font-bold uppercase`}>
                    <tr>
                      <th className={`${TABLE_HEAD} sticky left-0 z-30 w-12 px-3 py-3 text-center`}>#</th>
                      <th className={`${TABLE_HEAD} sticky left-12 z-30 px-3 py-3 text-left`}>{t('serverHealth.dbName')}</th>
                      {th('size_mb', t('serverHealth.sizeMb'))}
                      {th('table_count', t('serverHealth.tables'))}
                      <th className="px-3 py-3 text-right">{t('serverHealth.views')}</th>
                      <th className="px-3 py-3 text-right">{t('serverHealth.triggers')}</th>
                      {th('last_write_at', t('serverHealth.lastWrite'))}
                      {th('change', t('serverHealth.change7d'))}
                      <th className="px-3 py-3 text-left">{t('serverHealth.largestTables')}</th>
                      <th className="px-3 py-3 text-left">{t('serverHealth.share')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
                    {dbs.map((row: any, index: number) => {
                      const share = totalMb ? (row.size_mb / totalMb) * 100 : 0;
                      return (
                        <tr key={row.name} className="align-top">
                          <td className="sticky left-0 z-10 w-12 bg-[rgb(var(--c-surface))] px-3 py-3 text-center text-slate-500">{index + 1}</td>
                          <td className="sticky left-12 z-10 bg-[rgb(var(--c-surface))] px-3 py-3 font-medium">
                            {row.name}
                            {row.current ? (
                              <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-xs font-bold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                                {t('serverHealth.current')}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">{row.size_mb}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{dash(row.table_count)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{dash(row.views)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{dash(row.triggers)}</td>
                          <td className="whitespace-nowrap px-3 py-3 text-right">{lastWrite(row)}</td>
                          <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{growthCell(row)}</td>
                          <td className="min-w-[16rem] px-3 py-3 text-xs">
                            {(Array.isArray(row.largest_tables) ? row.largest_tables : []).map((one: any) => (
                              <div key={one.name} className="whitespace-nowrap">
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
            {data.databases?.available && note ? (
              <div className="border-t border-[rgb(var(--c-border))] px-3 py-2 text-xs text-slate-500 dark:text-slate-400">{note}</div>
            ) : null}

            <div className="border-t border-[rgb(var(--c-border))] px-3 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">Tenant tables check</span>
                <Button type="button" onClick={compareTenantTables} disabled={comparing} className={buttonClass('default', 'h-8 px-3 text-xs')}>
                  {comparing ? 'Comparing…' : 'Compare tenant tables & columns'}
                </Button>
              </div>
              {refList.length ? (
                <details className="mt-3 rounded-sm border border-[rgb(var(--c-border))] p-3 text-sm">
                  <summary className="cursor-pointer font-bold">Create a new tenant database from a reference</summary>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="block text-xs">
                      Database name
                      <input
                        className={`${FIELD_SELECT} mt-1 h-9 w-full rounded-sm px-2 text-sm`}
                        value={nt.name}
                        onChange={(e) => setNt({ ...nt, name: e.target.value.trim() })}
                        placeholder="tenant_abc"
                      />
                    </label>
                    <label className="block text-xs">
                      Domain
                      <input
                        className={`${FIELD_SELECT} mt-1 h-9 w-full rounded-sm px-2 text-sm`}
                        value={nt.domain}
                        onChange={(e) => setNt({ ...nt, domain: e.target.value.trim().toLowerCase() })}
                        placeholder="accounts-abc.cashbookbd.com"
                      />
                    </label>
                    <label className="block text-xs">
                      Make it like
                      <Select
                        value={nt.copyFrom || schemaRef}
                        onChange={(e) => setNt({ ...nt, copyFrom: e.target.value })}
                        className={`${FIELD_SELECT} mt-1 h-9 w-full rounded-sm px-2 text-sm`}
                      >
                        {refList.map((one: any) => (
                          <option key={one.name} value={one.name} className={FIELD_OPTION}>
                            {one.name} ({one.table_count ?? '?'} tables)
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label className="block text-xs">
                      Note (optional)
                      <input
                        className={`${FIELD_SELECT} mt-1 h-9 w-full rounded-sm px-2 text-sm`}
                        value={nt.note}
                        onChange={(e) => setNt({ ...nt, note: e.target.value })}
                      />
                    </label>
                    <label className="block text-xs md:col-span-2">
                      Tables whose DATA is copied too (names, separated by commas — leave empty to copy structure only)
                      <input
                        className={`${FIELD_SELECT} mt-1 h-9 w-full rounded-sm px-2 text-sm`}
                        value={nt.copyTables}
                        onChange={(e) => setNt({ ...nt, copyTables: e.target.value })}
                        placeholder="acc_vr_type, product_reasons"
                      />
                    </label>
                  </div>
                  <div className="mt-3">
                    <Button
                      type="button"
                      onClick={() => setConfirmCreate(true)}
                      disabled={!nt.name || !nt.domain || creating}
                      className={buttonClass('default', 'h-8 px-3 text-xs')}
                    >
                      Create database
                    </Button>
                  </div>
                  <ConfirmModal
                    show={confirmCreate}
                    title="Create tenant database"
                    message={`Create database ${nt.name} for ${nt.domain}, built like ${nt.copyFrom || schemaRef}${nt.copyTables ? ', with the data of: ' + nt.copyTables : ' (structure only)'}? It is added to the tenants list when it is ready.`}
                    confirmLabel="Create"
                    loading={creating}
                    className="bg-success hover:opacity-90"
                    onCancel={() => setConfirmCreate(false)}
                    onConfirm={createTenant}
                  />
                </details>
              ) : null}
              {tenantTables && !tenantTables.available ? (
                <div className="mt-2 text-sm text-slate-500">{tenantTables.note}</div>
              ) : null}
              {refList.length ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span>Reference database (the others are made like it):</span>
                  <Select
                    value={schemaRef}
                    onChange={(e) => {
                      setSchemaRef(e.target.value);
                      setPlan(null);
                    }}
                    className={`${FIELD_SELECT} h-9 rounded-sm px-2 text-sm`}
                  >
                    {refList.map((one: any) => (
                      <option key={one.name} value={one.name} className={FIELD_OPTION}>
                        {one.name} ({one.table_count ?? '?'} tables)
                      </option>
                    ))}
                  </Select>
                  <Button type="button" onClick={saveReference} disabled={schemaRef === savedRef} className={buttonClass('default', 'h-8 px-3 text-xs')}>
                    {schemaRef === savedRef ? 'Saved as reference' : 'Set as reference'}
                  </Button>
                </div>
              ) : null}
              {tenantTables?.available ? (
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Reference: {tenantTables.reference_tables} tables (the tables of {tenantTables.reference}). Everything is compared with that
                  database; what a database has beyond it is not listed here.
                  <div className="mt-2 max-h-80 overflow-auto">
                    <table className="w-full border-collapse text-sm text-slate-900 dark:text-[rgb(var(--c-text))]">
                      <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                        <tr>
                          <th className="px-3 py-2 text-left">Database</th>
                          <th className="px-3 py-2 text-right">Tables</th>
                          <th className="px-3 py-2 text-right">Missing</th>
                          <th className="px-3 py-2 text-left">Missing tables</th>
                          <th className="px-3 py-2 text-left">Missing columns</th>
                          <th className="px-3 py-2 text-left">Column type differences</th>
                          <th className="px-3 py-2 text-left">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
                        {tenantTables.items.map((one: any) => (
                          <tr key={one.name} className="align-top">
                            <td className="px-3 py-2 font-medium">{one.name}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{dash(one.table_count)}</td>
                            <td className={`px-3 py-2 text-right tabular-nums ${one.missing.length ? 'font-bold text-rose-600' : ''}`}>
                              {one.readable ? one.missing.length : '—'}
                            </td>
                            <td className="px-3 py-2 text-xs">
                              {!one.readable ? 'Not readable from this server' : one.missing.length ? one.missing.join(', ') : 'Complete'}
                            </td>
                            <td className="px-3 py-2 text-xs">
                              {one.readable ? (one.missing_columns?.length ? one.missing_columns.join(', ') : 'Complete') : '—'}
                            </td>
                            <td className="px-3 py-2 text-xs">
                              {one.readable
                                ? one.type_differences?.length
                                  ? one.type_differences.map((d: any) => (
                                      <div key={d.column} className="whitespace-nowrap">
                                        {d.column}: {d.has} <span className="text-slate-500">(expected {d.expected})</span>
                                      </div>
                                    ))
                                  : 'Same'
                                : '—'}
                            </td>
                            <td className="px-3 py-2">
                              {one.readable && one.name !== schemaRef ? (
                                <Button type="button" onClick={() => loadPlan(one.name)} disabled={planLoading === one.name} className={buttonClass('default', 'h-8 px-3 text-xs')}>
                                  {planLoading === one.name ? '…' : 'Plan'}
                                </Button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {plan ? (
                    <div className="mt-3 rounded-sm border border-[rgb(var(--c-border))] p-3 text-slate-900 dark:text-[rgb(var(--c-text))]">
                      <div className="text-sm font-bold">
                        {plan.db} → like {plan.reference}
                      </div>
                      <div className="mt-2 text-xs font-bold">Will be applied ({plan.safe.length}) — adds and data-checked type changes, never drops</div>
                      <div className="max-h-48 overflow-auto text-xs">
                        {plan.safe.length ? plan.safe.map((i: any, n: number) => <div key={n}>{i.note}</div>) : 'Nothing to apply.'}
                      </div>
                      <div className="mt-2 text-xs font-bold">Needs a person to look at ({plan.review.length}) — not applied (the reason is on each line)</div>
                      <div className="max-h-32 overflow-auto text-xs">
                        {plan.review.length
                          ? plan.review.map((i: any, n: number) => (
                              <div key={n}>
                                {i.note}
                                {i.fill ? (
                                  <Button type="button" onClick={() => setFillTarget(i)} disabled={applying} className={buttonClass('default', 'ml-2 h-7 px-2 text-xs')}>
                                    Set {i.fill.nulls} NULL to 0 and apply
                                  </Button>
                                ) : null}
                              </div>
                            ))
                          : 'None.'}
                      </div>
                      <div className="mt-2 text-xs font-bold">Only in {plan.db} ({plan.extra.length}) — left alone</div>
                      <div className="max-h-32 overflow-auto text-xs">
                        {plan.extra.length ? plan.extra.map((i: any, n: number) => <div key={n}>{i.note}</div>) : 'None.'}
                      </div>
                      <div className="mt-3">
                        <Button type="button" onClick={() => setConfirmApply(true)} disabled={!plan.safe.length || applying} className={buttonClass('default', 'h-8 px-3 text-xs')}>
                          Apply {plan.safe.length} change(s)
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  <ConfirmModal
                    show={confirmApply}
                    title="Apply schema changes"
                    message={`Add the ${plan?.safe?.length ?? 0} missing table(s), column(s) and safe type changes to ${plan?.db}? Nothing is dropped. This cannot be undone from here: take a backup of ${plan?.db} first.`}
                    confirmLabel="Apply"
                    loading={applying}
                    className="bg-success hover:opacity-90"
                    onCancel={() => setConfirmApply(false)}
                    onConfirm={() => applyPlan()}
                  />
                  <ConfirmModal
                    show={fillTarget !== null}
                    title="Fill empty values"
                    message={`This changes DATA in ${plan?.db}: the ${fillTarget?.fill?.nulls ?? 0} empty (NULL) value(s) in ${fillTarget?.key} become 0, then the column is made NOT NULL. Take a backup first.`}
                    confirmLabel="Set to 0 and apply"
                    loading={applying}
                    onCancel={() => setFillTarget(null)}
                    onConfirm={() => applyPlan([fillTarget.key])}
                  />
                </div>
              ) : null}
            </div>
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
