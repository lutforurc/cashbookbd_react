import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiRefreshCw } from 'react-icons/fi';

import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { Input } from '../../utils/fields/FormControls';
import { fieldClass } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_ACTIVITY_URL } from '../../services/apiRoutes';

type Row = Record<string, any>;
type Column = [string, (row: Row) => React.ReactNode];

const when = (value?: string | null) => (value ? new Date(value.replace(' ', 'T')).toLocaleString('en-GB') : '-');

const TABS = ['Live', 'Users', 'Login log', 'Clients'] as const;

const USER_COLUMNS: Column[] = [
  ['Client', (r) => r.client],
  ['User', (r) => r.name],
  ['Phone / Email', (r) => r.phone || r.email || '-'],
  ['Company', (r) => r.company || '-'],
  ['Branch', (r) => r.branch || '-'],
  ['Last activity', (r) => when(r.last_seen_at)],
];

const COLUMNS: Record<(typeof TABS)[number], Column[]> = {
  Live: USER_COLUMNS,
  Users: USER_COLUMNS,
  'Login log': [
    ['Client', (r) => r.client],
    ['User', (r) => r.name || r.login_input || '-'],
    ['Result', (r) => <span className={r.result === 'success' ? '' : 'font-semibold text-danger'}>{r.result || '-'}</span>],
    ['Time', (r) => when(r.in_time)],
    ['IP', (r) => r.ip_address || '-'],
    ['Device', (r) => <span className="line-clamp-1 max-w-60" title={r.computer_name}>{r.computer_name || '-'}</span>],
  ],
  Clients: [
    ['Client', (r) => r.client],
    ['Users', (r) => r.users],
    ['Live now', (r) => r.live],
    ['Active today', (r) => r.today],
    ['Last activity', (r) => r.error || when(r.last_seen_at)],
  ],
};

/** Every client's users in one place, for the owner. The server decides who may see it. */
const UserActivity = () => {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Live');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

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
          : data?.clients ?? [];
  const needle = search.trim().toLowerCase();
  const rows = needle ? source.filter((r) => Object.values(r).join(' ').toLowerCase().includes(needle)) : source;
  const columns = COLUMNS[tab];

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title="User Activity" />

      <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3">
          <div className="flex flex-wrap gap-1">
            {TABS.map((one) => (
              <Button
                key={one}
                type="button"
                onClick={() => setTab(one)}
                className={buttonClass(tab === one ? 'default' : 'outline', 'px-3 text-sm')}
              >
                {one}
                {one === 'Live' && data ? ` (${data.users.filter((u: Row) => u.live).length})` : ''}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className={fieldClass(undefined, 'w-48 text-sm')}
            />
            <Button type="button" onClick={load} className={buttonClass('outline', 'w-8 shrink-0')} aria-label="Refresh">
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
          </div>
        </div>

        {tab === 'Live' && data ? (
          <p className="px-4 pt-3 text-xs text-slate-500">Active in the last {data.live_minutes} minutes.</p>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
              <tr>
                {columns.map(([head]) => (
                  <th key={head} className="px-4 py-3 text-left">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">
                    {loading ? 'Loading...' : 'Nothing to show.'}
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={index}>
                    {columns.map(([head, cell]) => (
                      <td key={head} className="px-4 py-2">{cell(row)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserActivity;
