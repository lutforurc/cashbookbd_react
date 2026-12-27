import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  FiActivity, FiAlertTriangle, FiGlobe, FiKey, FiMonitor, FiSmartphone, FiBriefcase, FiHome, FiLogIn, FiLogOut, FiShield, FiSun, FiTrendingDown, FiUserCheck, FiUsers,
} from 'react-icons/fi';

import { rowActionClass } from '../../../theme/buttonStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { confirmDialog } from '../../utils/components/confirmDialog';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_ACTIVITY_URL } from '../../services/apiRoutes';
import {
  Badge, Board, Card, Column, Contact, Count, Person, Pill, Row, Seen, Tab, TONE, useTenantActivity, when,
} from './tenantKit';

const client: Column = ['Client', (r) => <Badge text={r.client} />, (r) => r.client];

const FROM: Record<string, [string, string, typeof FiMonitor]> = {
  app: ['Mobile app', TONE.good, FiSmartphone],
  web: ['Web', TONE.info, FiMonitor],
  'web-phone': ['Web (phone)', TONE.warn, FiGlobe],
};

const Device = ({ way }: { way: string }) => {
  const known = FROM[way];
  if (!known) return <span className="text-slate-400">-</span>;
  const [label, tone, Icon] = known;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${tone}`}>
      <Icon className="text-base" /> {label}
    </span>
  );
};

/** App or browser, and on a browser whether it was a phone. */
const from: Column = [
  'From',
  (r) => <Device way={r.from} />,
  (r) => FROM[r.from]?.[0],
];

const status = (r: Row) => (!r.active ? 'Inactive' : r.idle ? 'No entry' : 'Active');

const companyColumns: Column[] = [
  ['Company', (r) => <Person name={r.name || '-'} sub={r.phone} />, (r) => r.name],
  client,
  ['Status', (r) => <Pill text={status(r)} tone={!r.active ? TONE.bad : r.idle ? TONE.warn : TONE.good} />, status],
  ['Entries (30 days)', (r) => <Count value={r.recent_entries} tone={TONE.info} />, (r) => r.recent_entries],
  ['30 days before', (r) => <Count value={r.previous_entries} tone={TONE.info} />, (r) => r.previous_entries],
  [
    'Last entry',
    (r) => (r.last_entry_at ? <Seen value={r.last_entry_at} /> : <span className="text-slate-400">never</span>),
    (r) => (r.last_entry_at ? when(r.last_entry_at) : 'never'),
  ],
  ['Contact', (r) => <Contact phone={r.phone} />, (r) => r.phone],
];

/** Every client's users in one place, for the owner. The server decides who may see it. */
const UserActivity = () => {
  const { t } = useTranslation();
  // Not from/to: `from` is the From column above.
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { data, loading, load } = useTenantActivity(dateFrom, dateTo);

  const signOut = async (r: Row) => {
    if (!(await confirmDialog(`Sign ${r.name} (${r.client}) out of every device?`))) return;
    try {
      const response = await httpService.post(`${API_ADMIN_TENANT_ACTIVITY_URL}/${r.tenant_id}/logout/${r.id}`, {});
      toast.success(response?.data?.message || 'Signed out.');
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not sign out.');
    }
  };

  const userColumns: Column[] = [
    ['User', (r) => <Person name={r.name} sub={r.phone || r.email} live={r.live} />, (r) => r.name],
    client,
    ['Company', (r) => r.company || '-', (r) => r.company],
    ['Branch', (r) => r.branch || '-', (r) => r.branch],
    from,
    ['Last activity', (r) => <Seen value={r.last_seen_at} />, (r) => when(r.last_seen_at)],
    ['Phone / Email', (r) => <Contact phone={r.phone} />, (r) => r.phone || r.email],
    [
      'Action',
      (r) => (
        <Button type="button" onClick={() => signOut(r)} className={rowActionClass('outline', 'gap-1.5 rounded-full px-3! whitespace-nowrap border-danger! text-danger! hover:bg-danger! hover:text-white!')}>
          <FiLogOut /> Log out
        </Button>
      ),
    ],
  ];

  const signOutCustomer = async (r: Row) => {
    if (!(await confirmDialog(t('userActivity.logoutConfirm', { name: r.name, client: r.client })))) return;
    try {
      const response = await httpService.post(`${API_ADMIN_TENANT_ACTIVITY_URL}/${r.tenant_id}/customer-logout/${r.id}`, {});
      toast.success(response?.data?.message || t('userActivity.signedOutDone'));
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('userActivity.couldNotSignOut'));
    }
  };

  const ua = (key: string, options?: Record<string, unknown>) => t(`userActivity.${key}`, options);

  /** Customer portal sign-ins: who, and whether they are signed in still. */
  const customerColumns: Column[] = [
    [ua('customer'), (r) => <Person name={r.name || '-'} sub={r.phone} live={r.live} />, (r) => r.name],
    [ua('client'), (r) => <Badge text={r.client} />, (r) => r.client],
    [ua('company'), (r) => r.company || '-', (r) => r.company],
    [
      ua('from'),
      (r) => (
        <div title={r.device}>
          <Device way={r.from} />
          {r.device ? <span className="mt-0.5 block max-w-48 truncate text-xs text-slate-500">{r.device}</span> : null}
        </div>
      ),
      (r) => [FROM[r.from]?.[0], r.device].filter(Boolean).join(' - '),
    ],
    [
      ua('signedIn'),
      (r) => (!r.portal_on
        ? <Pill text={ua('portalOff')} tone={TONE.bad} />
        : r.signed_in
          ? <Pill text={ua('devices', { count: r.signed_in })} tone={TONE.good} />
          : <Pill text={ua('notSignedIn')} tone={TONE.warn} />),
      (r) => (!r.portal_on ? ua('portalOff') : r.signed_in ? ua('devices', { count: r.signed_in }) : ua('notSignedIn')),
    ],
    [ua('lastLogin'), (r) => <Seen value={r.last_login_at} />, (r) => when(r.last_login_at)],
    [ua('lastActivity'), (r) => <Seen value={r.last_seen_at} />, (r) => when(r.last_seen_at)],
    [ua('logins30'), (r) => <Count value={r.recent_logins} tone={TONE.info} />, (r) => r.recent_logins],
    [ua('contact'), (r) => <Contact phone={r.phone} />, (r) => r.phone],
    [
      ua('action'),
      (r) => (r.signed_in ? (
        <Button type="button" onClick={() => signOutCustomer(r)} className={rowActionClass('outline', 'gap-1.5 rounded-full px-3! whitespace-nowrap border-danger! text-danger! hover:bg-danger! hover:text-white!')}>
          <FiLogOut /> {ua('logOut')}
        </Button>
      ) : <span className="text-slate-400">-</span>),
    ],
  ];

  const customerLoginColumns: Column[] = [
    [ua('customer'), (r) => <Person name={r.name || r.login_input || '-'} sub={r.login_input} />, (r) => r.name || r.login_input],
    [ua('client'), (r) => <Badge text={r.client} />, (r) => r.client],
    [ua('from'), (r) => <Device way={r.from} />, (r) => FROM[r.from]?.[0]],
    [
      ua('result'),
      (r) => (
        <div>
          <Pill text={r.result === 'success' ? ua('success') : ua('failed')} tone={r.result === 'success' ? TONE.good : TONE.bad} />
          {r.reason ? <span className="mt-0.5 block text-xs text-slate-500">{ua(`reason.${r.reason}`, { defaultValue: r.reason })}</span> : null}
        </div>
      ),
      (r) => [r.result, r.reason].filter(Boolean).join(' - '),
    ],
    [ua('time'), (r) => <Seen value={r.in_time} />, (r) => when(r.in_time)],
    [
      ua('left'),
      (r) => (r.result !== 'success' ? <span className="text-slate-400">-</span> : r.out_time ? (
        <div>
          <Seen value={r.out_time} />
          {r.out_reason ? <span className="block text-xs text-slate-500">{ua(`outReason.${r.out_reason}`, { defaultValue: r.out_reason })}</span> : null}
        </div>
      ) : <span className="text-xs font-semibold text-emerald-600">{ua('stillIn')}</span>),
      (r) => (r.out_time ? `${when(r.out_time)} ${r.out_reason ?? ''}`.trim() : ''),
    ],
    [ua('ip'), (r) => r.ip_address || '-', (r) => r.ip_address],
    [ua('device'), (r) => <span className="line-clamp-1 max-w-60" title={r.computer_name}>{r.computer_name || '-'}</span>, (r) => r.computer_name],
  ];

  const customers: Row[] = data?.customers ?? [];
  // Today's, and anyone live even if their last stamp fell before midnight; live ones first.
  const customersToday = customers
    .filter((c) => c.live || String(c.last_seen_at).startsWith(new Date().toLocaleDateString('en-CA')))
    .sort((a, b) => Number(Boolean(b.live)) - Number(Boolean(a.live)));
  const customersLive = customersToday.filter((c) => c.live).length;

  const users: Row[] = data?.users ?? [];
  const companies: Row[] = data?.companies ?? [];
  const clients: Row[] = data?.clients ?? [];
  const suspicious: Row[] = data?.suspicious ?? [];
  const idle = companies.filter((c) => c.idle);
  const todayIs = new Date().toLocaleDateString('en-CA');
  const activeToday = users.filter((u) => String(u.last_seen_at).startsWith(todayIs));
  const today = (...ways: string[]) => activeToday.filter((u) => ways.includes(u.from));
  // With a date chosen the "today" tabs show that span instead; the cards stay today's.
  const seen = dateFrom || dateTo ? users : activeToday;
  const seenBy = (...ways: string[]) => seen.filter((u) => ways.includes(u.from));
  const falling = companies.filter((c) => c.falling);

  const tabs: Tab[] = [
    {
      name: 'Live', icon: FiActivity, rows: users.filter((u) => u.live), columns: userColumns,
      note: `Active in the last ${data?.live_minutes} minutes.`,
    },
    { name: t('uiLabel.Active today'), icon: FiSun, rows: seen, columns: userColumns, date: 'last_seen_at' },
    { name: 'Users', icon: FiUsers, rows: users, columns: userColumns, date: 'last_seen_at' },
    { name: 'Mobile app today', icon: FiSmartphone, rows: seenBy('app'), columns: userColumns, date: 'last_seen_at' },
    { name: 'Web today', icon: FiMonitor, rows: seenBy('web', 'web-phone'), columns: userColumns, date: 'last_seen_at' },
    {
      name: 'Login log', icon: FiLogIn, rows: data?.logins ?? [], date: 'in_time',
      columns: [
        ['User', (r) => <Person name={r.name || r.login_input || '-'} sub={r.ip_address} />, (r) => r.name || r.login_input],
        client,
        from,
        ['Result', (r) => <Pill text={r.result || '-'} tone={r.result === 'success' ? TONE.good : TONE.bad} />, (r) => r.result],
        ['Time', (r) => <Seen value={r.in_time} />, (r) => when(r.in_time)],
        ['IP', (r) => r.ip_address || '-', (r) => r.ip_address],
        ['Device', (r) => <span className="line-clamp-1 max-w-60" title={r.computer_name}>{r.computer_name || '-'}</span>, (r) => r.computer_name],
      ],
    },
    {
      name: ua('customersToday'), icon: FiUserCheck, rows: customersToday, columns: customerColumns,
      note: ua('customersTodayNote', { minutes: data?.live_minutes, live: customersLive }),
    },
    {
      name: ua('customers'), icon: FiUsers, rows: customers, columns: customerColumns, date: 'last_seen_at',
      note: ua('customersNote', { minutes: data?.live_minutes }),
    },
    {
      name: ua('customerLogins'), icon: FiKey, rows: data?.customer_logins ?? [], columns: customerLoginColumns, date: 'in_time',
      note: ua('customerLoginsNote'),
    },
    {
      name: 'Clients', icon: FiBriefcase, rows: clients,
      columns: [
        ['Client', (r) => <Person name={r.client} live={r.live > 0} />, (r) => r.client],
        ['Users', (r) => <Count value={r.users} tone={TONE.info} />, (r) => r.users],
        ['Live now', (r) => <Count value={r.live} tone={TONE.good} />, (r) => r.live],
        ['Active today', (r) => <Count value={r.today} tone={TONE.warn} />, (r) => r.today],
        [
          'Last activity',
          (r) => (r.error ? <span className="font-semibold text-danger">{r.error}</span> : <Seen value={r.last_seen_at} />),
          (r) => r.error || when(r.last_seen_at),
        ],
      ],
    },
    { name: 'Companies', icon: FiHome, rows: companies, columns: companyColumns, date: 'last_entry_at' },
    {
      name: 'Idle', icon: FiAlertTriangle, rows: idle, columns: companyColumns,
      note: `Inactive, or no voucher entry in the last ${data?.idle_days} days.`,
    },
    {
      name: 'Falling', icon: FiTrendingDown, rows: falling, columns: companyColumns,
      note: 'Fewer than half the entries of the 30 days before. Call them before they stop.',
    },
    {
      name: 'Suspicious', icon: FiShield, rows: suspicious,
      note: '5 or more failed sign-ins from one name and address in 24 hours.',
      columns: [
        ['Name tried', (r) => <Person name={r.login_input || '-'} />, (r) => r.login_input],
        client,
        [
          ua('login'),
          (r) => <Pill text={r.kind === 'customer' ? ua('customer') : ua('staff')} tone={r.kind === 'customer' ? TONE.warn : TONE.info} />,
          (r) => (r.kind === 'customer' ? ua('customer') : ua('staff')),
        ],
        ['IP', (r) => r.ip_address || '-', (r) => r.ip_address],
        ['Tries', (r) => <Count value={r.tries} tone={TONE.bad} />, (r) => r.tries],
        ['Last try', (r) => <Seen value={r.last_try} />, (r) => when(r.last_try)],
      ],
    },
  ];

  const sum = (key: string) => clients.reduce((n, c) => n + Number(c[key] || 0), 0);
  const cards: Card[] = [
    ['Live now', sum('live'), FiActivity, 'from-emerald-500 to-teal-600', 'Live'],
    [t('uiLabel.Active today'), activeToday.length, FiSun, 'from-amber-500 to-orange-600', t('uiLabel.Active today')],
    ['Total users', sum('users'), FiUsers, 'from-blue-500 to-indigo-600', 'Users'],
    ['Clients', clients.length, FiBriefcase, 'from-violet-500 to-fuchsia-600', 'Clients'],
    ['Companies', companies.length, FiHome, 'from-cyan-500 to-sky-600', 'Companies'],
    ['Idle companies', idle.length, FiAlertTriangle, 'from-rose-500 to-red-600', 'Idle'],
    ['On mobile app today', today('app').length, FiSmartphone, 'from-lime-500 to-green-600', 'Mobile app today'],
    ['On web today', today('web', 'web-phone').length, FiMonitor, 'from-sky-500 to-blue-700', 'Web today'],
    [ua('customersToday'), customersToday.length, FiUserCheck, 'from-orange-500 to-amber-600', ua('customersToday')],
  ];

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title="User Activity" />
      <Board
        tabs={tabs}
        cards={cards}
        ready={Boolean(data)}
        loading={loading}
        onRefresh={load}
        dates={{ from: dateFrom, to: dateTo, onChange: (f, t2) => { setDateFrom(f); setDateTo(t2); } }}
      />
    </div>
  );
};

export default UserActivity;
