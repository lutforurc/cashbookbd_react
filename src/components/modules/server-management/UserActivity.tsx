import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiActivity, FiAlertTriangle, FiHome, FiBriefcase, FiLogIn, FiRefreshCw, FiSearch, FiSun, FiUsers } from 'react-icons/fi';

import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { Input, Select } from '../../utils/fields/FormControls';
import { fieldClass } from '../../../theme/fieldStyles';
import Pagination from '../../utils/utils-functions/Pagination';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_ACTIVITY_URL } from '../../services/apiRoutes';

type Row = Record<string, any>;
type Column = [string, (row: Row) => React.ReactNode];

const parse = (value: string) => new Date(value.replace(' ', 'T'));
const when = (value?: string | null) => (value ? parse(value).toLocaleString('en-GB') : '-');

/** "5 min ago" beside the exact time: how long ago is what the eye looks for. */
const ago = (value?: string | null) => {
  if (!value) return '';
  const min = Math.max(0, Math.round((Date.now() - parse(value).getTime()) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / 1440)} d ago`;
};

const HUES = [
  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-300',
  'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300',
];

/** The same name always gets the same colour. */
const hue = (text: string) => HUES[[...String(text)].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];

const Badge = ({ text }: { text: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${hue(text)}`}>{text}</span>
);

const Person = ({ name, sub, live }: { name: string; sub?: string; live?: boolean }) => (
  <div className="flex items-center gap-3">
    <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase ${hue(name)}`}>
      {String(name).trim().slice(0, 2)}
      {live ? (
        <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[rgb(var(--c-surface))] bg-emerald-500" />
      ) : null}
    </span>
    <span>
      <span className="block font-semibold">{name}</span>
      {sub ? <span className="block text-xs text-slate-500 dark:text-slate-400">{sub}</span> : null}
    </span>
  </div>
);

const Seen = ({ value }: { value?: string | null }) => (
  <div>
    <span className="block font-medium">{ago(value) || '-'}</span>
    {value ? <span className="block text-xs text-slate-500 dark:text-slate-400">{when(value)}</span> : null}
  </div>
);

const Count = ({ value, tone }: { value: number; tone: string }) => (
  <span className={`inline-block min-w-8 rounded-full px-2 py-0.5 text-center text-sm font-bold ${value ? tone : 'text-slate-400'}`}>
    {value}
  </span>
);

const TABS = [
  ['Live', FiActivity],
  ['Users', FiUsers],
  ['Login log', FiLogIn],
  ['Clients', FiBriefcase],
  ['Companies', FiHome],
  ['Idle', FiAlertTriangle],
] as const;
type Tab = (typeof TABS)[number][0];

const USER_COLUMNS: Column[] = [
  ['User', (r) => <Person name={r.name} sub={r.phone || r.email} live={r.live} />],
  ['Client', (r) => <Badge text={r.client} />],
  ['Company', (r) => r.company || '-'],
  ['Branch', (r) => r.branch || '-'],
  ['Last activity', (r) => <Seen value={r.last_seen_at} />],
];

const COMPANY_COLUMNS: Column[] = [
  ['Company', (r) => <Person name={r.name || '-'} sub={r.phone} />],
  ['Client', (r) => <Badge text={r.client} />],
  [
    'Status',
    (r) => (
      <span
        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
          !r.active
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
            : r.idle
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
        }`}
      >
        {!r.active ? 'Inactive' : r.idle ? 'No entry' : 'Active'}
      </span>
    ),
  ],
  ['Entries (30 days)', (r) => <Count value={r.recent_entries} tone="bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300" />],
  ['Last entry', (r) => (r.last_entry_at ? <Seen value={r.last_entry_at} /> : <span className="text-slate-400">never</span>)],
];

const COLUMNS: Record<Tab, Column[]> = {
  Companies: COMPANY_COLUMNS,
  Idle: COMPANY_COLUMNS,
  Live: USER_COLUMNS,
  Users: USER_COLUMNS,
  'Login log': [
    ['User', (r) => <Person name={r.name || r.login_input || '-'} sub={r.ip_address} />],
    ['Client', (r) => <Badge text={r.client} />],
    [
      'Result',
      (r) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.result === 'success'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
          }`}
        >
          {r.result || '-'}
        </span>
      ),
    ],
    ['Time', (r) => <Seen value={r.in_time} />],
    ['Device', (r) => <span className="line-clamp-1 max-w-60" title={r.computer_name}>{r.computer_name || '-'}</span>],
  ],
  Clients: [
    ['Client', (r) => <Person name={r.client} live={r.live > 0} />],
    ['Users', (r) => <Count value={r.users} tone="bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300" />],
    ['Live now', (r) => <Count value={r.live} tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" />],
    ['Active today', (r) => <Count value={r.today} tone="bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300" />],
    ['Last activity', (r) => (r.error ? <span className="font-semibold text-danger">{r.error}</span> : <Seen value={r.last_seen_at} />)],
  ],
};

/** Every client's users in one place, for the owner. The server decides who may see it. */
const UserActivity = () => {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('Live');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  const load = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(API_ADMIN_TENANT_ACTIVITY_URL);
      setData(response?.data?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load activity.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const source: Row[] =
    tab === 'Live'
      ? (data?.users ?? []).filter((u: Row) => u.live)
      : tab === 'Users'
        ? data?.users ?? []
        : tab === 'Login log'
          ? data?.logins ?? []
          : tab === 'Clients'
            ? data?.clients ?? []
            : tab === 'Companies'
              ? data?.companies ?? []
              : (data?.companies ?? []).filter((c: Row) => c.idle);
  const needle = search.trim().toLowerCase();
  const rows = needle ? source.filter((r) => Object.values(r).join(' ').toLowerCase().includes(needle)) : source;
  const columns = COLUMNS[tab];
  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, totalPages);
  const first = (current - 1) * perPage;
  useEffect(() => {
    setPage(1);
  }, [tab, needle, perPage]);
  const sum = (key: string) => (data?.clients ?? []).reduce((n: number, c: Row) => n + Number(c[key] || 0), 0);
  const cards = [
    ['Live now', sum('live'), FiActivity, 'from-emerald-500 to-teal-600', 'Live'],
    ['Active today', sum('today'), FiSun, 'from-amber-500 to-orange-600', 'Users'],
    ['Total users', sum('users'), FiUsers, 'from-blue-500 to-indigo-600', 'Users'],
    ['Clients', data?.clients?.length ?? 0, FiBriefcase, 'from-violet-500 to-fuchsia-600', 'Clients'],
    ['Companies', data?.companies?.length ?? 0, FiHome, 'from-cyan-500 to-sky-600', 'Companies'],
    ['Idle companies', (data?.companies ?? []).filter((c: Row) => c.idle).length, FiAlertTriangle, 'from-rose-500 to-red-600', 'Idle'],
  ] as const;

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title="User Activity" />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {cards.map(([label, value, Icon, gradient, target]) => (
          <button
            key={label}
            type="button"
            onClick={() => setTab(target)}
            className={`flex items-center justify-between rounded-lg bg-linear-to-br p-4 text-left text-white shadow-default transition-transform hover:-translate-y-0.5 ${gradient}`}
          >
            <span>
              <span className="block text-3xl font-bold">{data ? value : '…'}</span>
              <span className="block text-sm opacity-90">{label}</span>
            </span>
            <Icon className="text-4xl opacity-50" />
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3">
          <div className="flex flex-wrap gap-1">
            {TABS.map(([one, Icon]) => (
              <Button
                key={one}
                type="button"
                onClick={() => setTab(one)}
                className={buttonClass(tab === one ? 'default' : 'outline', 'gap-1.5 px-3 text-sm')}
              >
                <Icon /> {one}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <FiSearch className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className={fieldClass(undefined, 'w-52 pl-8! text-sm')}
              />
            </div>
            <Button type="button" onClick={load} className={buttonClass('outline', 'w-8 shrink-0')} aria-label="Refresh">
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
          </div>
        </div>

        {tab === 'Live' && data ? (
          <p className="px-4 pt-3 text-xs text-slate-500">Active in the last {data.live_minutes} minutes.</p>
        ) : null}

        {tab === 'Idle' && data ? (
          <p className="px-4 pt-3 text-xs text-slate-500">Inactive, or no voucher entry in the last {data.idle_days} days.</p>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
              <tr>
                <th className="w-14 px-4 py-3 text-center">#</th>
                {columns.map(([head]) => (
                  <th key={head} className="px-4 py-3 text-left">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-slate-500">
                    {loading ? 'Loading...' : 'Nothing to show.'}
                  </td>
                </tr>
              ) : (
                rows.slice(first, first + perPage).map((row, index) => (
                  <tr key={index} className="transition-colors hover:bg-[rgb(var(--c-page))]">
                    <td className="px-4 py-2 text-center text-slate-500">{first + index + 1}</td>
                    {columns.map(([head, cell]) => (
                      <td key={head} className="px-4 py-2">{cell(row)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {rows.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 text-sm">
            <div className="flex items-center gap-2 text-slate-500">
              <Select
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value))}
                className={fieldClass(undefined, 'w-20 text-sm')}
                aria-label="Rows per page"
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
              {first + 1}-{Math.min(first + perPage, rows.length)} of {rows.length}
            </div>
            {totalPages > 1 ? (
              <Pagination currentPage={current} totalPages={totalPages} handlePageChange={(next: number) => setPage(next)} />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default UserActivity;
