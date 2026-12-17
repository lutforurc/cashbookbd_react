import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiAlertCircle, FiCheckCircle, FiClock, FiCreditCard, FiDollarSign, FiHome, FiInbox, FiList, FiPrinter } from 'react-icons/fi';

import { rowActionClass } from '../../../theme/buttonStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_PAYMENTS_URL } from '../../services/apiRoutes';
import TenantPlanModal from './TenantPlanModal';
import ReminderPanel from './ReminderPanel';
import { printReceipt } from './receipt';
import { Badge, Board, Card, Column, Contact, Person, Pill, Row, Tab, TONE, useTenantActivity } from './tenantKit';

const day = (value?: string | null) => (value ? String(value).slice(0, 10).split('-').reverse().join('/') : '-');

const state = (r: Row) => (r.due ? 'Lapsed' : r.ending_soon ? 'Ending soon' : r.plan ? 'Running' : 'No plan');

const left = (r: Row) => {
  if (r.days_left === null || r.days_left === undefined) return '-';
  if (r.days_left < 0) return `${-r.days_left} days over`;
  return r.days_left === 0 ? 'today' : `${r.days_left} days`;
};

/** Who is paid up, who is about to run out and who has sent money, across every client. */
const Billing = () => {
  const { data, loading, load } = useTenantActivity();
  const [planFor, setPlanFor] = useState<Row | null>(null);
  const [payments, setPayments] = useState<Row[]>([]);

  const loadPayments = async () => {
    try {
      const response = await httpService.get(API_ADMIN_TENANT_PAYMENTS_URL);
      setPayments(response?.data?.data?.data?.payments ?? []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load payments.');
    }
  };
  useEffect(() => {
    loadPayments();
  }, []);
  const refresh = () => {
    load();
    loadPayments();
  };

  const columns: Column[] = [
    ['Company', (r) => <Person name={r.name || '-'} sub={r.phone} />, (r) => r.name],
    ['Client', (r) => <Badge text={r.client} />, (r) => r.client],
    ['Plan', (r) => r.plan || '-', (r) => r.plan],
    ['State', (r) => <Pill text={state(r)} tone={r.due ? TONE.bad : r.ending_soon ? TONE.warn : r.plan ? TONE.good : TONE.info} />, state],
    ['Ends', (r) => <div><span className="block font-medium">{day(r.end_date)}</span><span className="block text-xs text-slate-500">{left(r)}</span></div>, (r) => day(r.end_date)],
    [
      'Waiting payment',
      (r) => (r.pending_count ? <Pill text={`${r.pending_amount} (${r.pending_count})`} tone={TONE.warn} /> : <span className="text-slate-400">-</span>),
      (r) => r.pending_amount || '',
    ],
    ['Contact', (r) => <Contact phone={r.phone} />, (r) => r.phone],
    [
      'Action',
      (r) => (
        <Button type="button" onClick={() => setPlanFor(r)} className={rowActionClass('default', 'gap-1')}>
          <FiCreditCard /> Plan
        </Button>
      ),
    ],
  ];

  const companies: Row[] = data?.companies ?? [];
  const soon = companies.filter((c) => c.ending_soon);
  const due = companies.filter((c) => c.due);
  const pending = companies.filter((c) => c.pending_count > 0);
  const running = companies.filter((c) => c.plan && !c.due);

  const history: Column[] = [
    ['Paid on', (r) => day(r.paid_on), (r) => day(r.paid_on)],
    ['Company', (r) => <Person name={r.company || '-'} sub={r.phone} />, (r) => r.company],
    ['Client', (r) => <Badge text={r.client} />, (r) => r.client],
    ['Plan', (r) => r.plan || '-', (r) => r.plan],
    ['Amount', (r) => <b>{Number(r.amount).toLocaleString('en-IN')}</b>, (r) => r.amount],
    ['Method', (r) => <Pill text={r.payment_method} tone={TONE.info} />, (r) => r.payment_method],
    ['Reference', (r) => r.transaction_id || '-', (r) => r.transaction_id],
    [
      'Receipt',
      (r) => (
        <Button type="button" onClick={() => printReceipt(r)} className={rowActionClass('outline', 'gap-1')}>
          <FiPrinter /> Print
        </Button>
      ),
    ],
  ];

  // Money by month, newest first.
  const months = Object.entries(
    payments.reduce<Record<string, { total: number; count: number }>>((all, p) => {
      const month = String(p.paid_on).slice(0, 7);
      all[month] = { total: (all[month]?.total ?? 0) + Number(p.amount), count: (all[month]?.count ?? 0) + 1 };
      return all;
    }, {}),
  )
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, one]) => ({ month: month.split('-').reverse().join('/'), ...one }));
  const thisMonth = new Date().toLocaleDateString('en-CA').slice(0, 7).split('-').reverse().join('/');

  const tabs: Tab[] = [
    { name: 'All', icon: FiHome, rows: companies, columns },
    { name: 'Ending soon', icon: FiClock, rows: soon, columns, note: `Ends within ${data?.soon_days} days.` },
    { name: 'Lapsed', icon: FiAlertCircle, rows: due, columns, note: 'End date passed, or the subscription is not active.' },
    { name: 'Payments', icon: FiInbox, rows: pending, columns, note: 'Sent by the company, waiting for your approval.' },
    { name: 'History', icon: FiList, rows: payments, columns: history, note: 'Approved and hand-recorded payments.' },
    {
      name: 'Monthly', icon: FiDollarSign, rows: months,
      columns: [
        ['Month', (r) => <b>{r.month}</b>, (r) => r.month],
        ['Payments', (r) => r.count, (r) => r.count],
        ['Total', (r) => <b>{Number(r.total).toLocaleString('en-IN')}</b>, (r) => r.total],
      ],
    },
  ];

  const cards: Card[] = [
    ['Companies', companies.length, FiHome, 'from-cyan-500 to-sky-600', 'All'],
    ['Running', running.length, FiCheckCircle, 'from-emerald-500 to-teal-600', 'All'],
    ['Ending soon', soon.length, FiClock, 'from-amber-500 to-orange-600', 'Ending soon'],
    ['Lapsed', due.length, FiAlertCircle, 'from-rose-500 to-red-600', 'Lapsed'],
    ['Waiting payments', pending.length, FiInbox, 'from-violet-500 to-fuchsia-600', 'Payments'],
    ['Received this month', months.find((m) => m.month === thisMonth)?.total ?? 0, FiDollarSign, 'from-blue-500 to-indigo-600', 'History'],
  ];

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title="Billing" />
      <Board tabs={tabs} cards={cards} ready={Boolean(data)} loading={loading} onRefresh={refresh} />
      <ReminderPanel />
      {planFor && (
        <TenantPlanModal
          tenant={{ id: planFor.tenant_id, domain: planFor.domain }}
          companyId={planFor.company_id}
          onClose={() => {
            setPlanFor(null);
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default Billing;
