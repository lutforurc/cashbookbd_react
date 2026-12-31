// src/components/CustomerDashboard.tsx

import { TAB_BAR, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import React, { useState, useEffect } from 'react';
import { useTranslation, Trans } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import Table from '../../../utils/others/Table';
import StatusIcon from '../../../utils/utils-functions/StatusIcon';
import DarkModeSwitcher from '../../../Header/DarkModeSwitcher';
import {
  FiLogOut,
  FiShoppingBag,
  FiCreditCard,
  FiLayers,
  FiClock,
  FiGrid,
  FiFileText,
  FiPhone,
  FiMapPin,
} from 'react-icons/fi';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import { logout } from '../../../../features/customerAuthReducer';
import customerHttpService from '../../../services/customerHttpService';
import { API_CUSTOMER_SUMMARY_URL } from '../../../services/apiRoutes';
import CustomerStatement from './CustomerStatement';
import CustomerDue from './CustomerDue';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { CARD } from '../../dashboard/dashboardKit';
import { EmptyNote, InstallmentCounts, PhoneRow } from './customerKit';
import HeldPane from '../../../utils/others/HeldPane';

interface CustomerProfile {
  id: number;
  name: string;
  phone: string;
  address: string;
  /** Absolute URL built by the API, or '' when the customer has no photo. */
  photoUrl: string;
}
interface Summary {
  totalInstallments: number;
  paid: number;
  due: number;
  overdue: number;
  earlyPaymentMessage: string;
  total: any[];
}
interface PaidInstallment {
  id: number;
  installmentNo: number;
  dueDate: string;
  amount: number;
}
interface Payment {
  id: number;
  date: string;
  amount: number;
  installmentNo: number;
  method: 'Cash' | 'Wallet' | 'Online';
}

const CustomerDashboard: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const customer = useSelector((state: any) => state.customerAuth);
  const mobileFormat = useMobileFormat();
  // Active tab: 'overview' | 'installments' | 'payments'
  const [activeTab, setActiveTab] = useState<'overview' | 'statement' | 'due' | 'installments' | 'payments'>('overview');
  const [installments, setInstallments] = useState<any[]>([]);
  const [payment, setPayments] = useState<any[]>([]); // Make it an array from the start
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);

  useEffect(() => { 
  }, [customer]);
  // Demo data
  const [profile, setProfile] = useState<CustomerProfile>({
    id: 0,
    name: '',
    phone: '',
    address: '',
    photoUrl: '',
  });

  // A photo that 404s falls back to the initials rather than leaving a broken
  // image in the header -- the file can go missing while the path stays.
  const [photoFailed, setPhotoFailed] = useState(false);


  const [summary, setSummary] = useState<Summary>({
    totalInstallments: 0,
    paid: 0,
    due: 0,
    overdue: 0,
    earlyPaymentMessage: '',
    total: [],
  });

  // Branch filter shared with the Statement tab. Changing it also refreshes
  // the header KPI totals (Total Received / Payment / Balance) for that branch.
  const [branchId, setBranchId] = useState<string>('');
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [branchTotals, setBranchTotals] = useState<{ total_debit: number; total_credit: number } | null>(null);

  useEffect(() => {
    customerHttpService
      .get(API_CUSTOMER_SUMMARY_URL, { params: { branch_id: branchId || undefined } })
      .then((res) => {
        const d = res.data?.data;
        if (d) setBranchTotals({ total_debit: Number(d.total_debit || 0), total_credit: Number(d.total_credit || 0) });
      })
      .catch(() => {
        /* keep last known totals on error */
      });
  }, [branchId]);

  useEffect(() => {
    const currentCustomer = customer?.me.data?.user;
    const dueList = customer?.me.data?.installments?.original?.data?.data;
    setInstallments(Array.isArray(dueList) ? dueList : []);

    if (currentCustomer?.id) {
      setProfile({
        id: currentCustomer.id,
        name: currentCustomer.name,
        phone: currentCustomer.mobile,
        address: currentCustomer.manual_address || currentCustomer.address || '',
        // The API resolves this to an absolute URL; the portal never has to
        // work out where the file lives.
        photoUrl: customer?.me?.data?.photo_url || '',
      });
      setPhotoFailed(false);
    }
    const summeries = customer?.me.data?.payments?.original?.data?.data.summary;
    if (summeries) {
      setSummary({
        totalInstallments: summeries.total_installments,
        paid: summeries.paid_installments,
        due: summeries.due_installments,
        overdue: summeries.overdue_installments,
        earlyPaymentMessage: summeries.early_discount_message,
        total: customer?.me?.data?.summery,
      });
    }

    const raw = customer?.me?.data?.payments?.original?.data?.data?.data;

    if (raw && Array.isArray(raw)) {
      setPayments(raw);
    }

    const firstInstallment = customer?.me?.data?.installments?.original?.data?.data?.[0];
    if (firstInstallment?.payments) {
      setPaymentHistory(firstInstallment.payments);
    }

  }, [customer]);
 



const paymentList = customer?.me?.data?.payments?.original?.data?.data?.payments || [];

const allPayments = paymentList.map((pay: any) => ({
  id: pay.id,
  vr_no: pay.main_transaction?.vr_no || pay.main_trx_id, // main_transaction থেকে vr_no
  paid_at: formatAppDate(pay.paid_at) || pay.paid_at,
  amount: pay.amount,
  installment_no: pay.installment?.installment_no,       // installment relation থেকে
  due_date: pay.installment?.due_date,
  status: pay.installment?.status,
  invoice_no: pay.installment?.invoice_no ?? null,       // future-proof
}));
 
  // The API sends "6250.00"; the page writes money its own way.
  const amountOf = (row: any) => thousandSeparator(Number(String(row.amount ?? 0).replace(/,/g, '')));

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'invoice_no',
      header: t('uiLabel.Invoice No'),
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'installment_no',
      header: t('uiLabel.Inst. No'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'due_date',
      header: t('uiLabel.Due Date'),
      width: '100px',
      render: (row: any) => {
        return (
          <>
            <div>{row.due_date}</div>
          </>
        );
      },
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => amountOf(row),
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      width: '100px',
      render: (row: any) => <StatusIcon status={row.status} />,
    },
  ];

  const paymentsColumns = [
    {
      key: 'vr_no',
      header: t('uiLabel.Vr. No'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'paid_at',
      header: t('stockUi.customerDash.vrDate'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'installment_no',
      header: t('uiLabel.Inst. No'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      width: '90px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        return (
          <>
            <div className="text-right">
              Tk. {thousandSeparator(row.amount)}
            </div>
          </>
        );
      },
    }, 
  ];

  // Build avatar initials from real letters only — skip punctuation like "("
  // so a name such as "Abdur Rahim (House Owner)" yields "AR", not "R(".
  const initials =
    (profile.name || 'Customer')
      .replace(/[^\p{L}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w: string) => w[0])
      .join('')
      .toUpperCase() || 'C';

  // Prefer the branch-aware totals; fall back to the login payload until loaded.
  const totalDebit = branchTotals
    ? branchTotals.total_debit
    : Number(summary.total?.[0]?.total_debit || 0);
  const totalCredit = branchTotals
    ? branchTotals.total_credit
    : Number(summary.total?.[0]?.total_credit || 0);
  const balance = totalDebit - totalCredit;
  // A dash reads as "missing" beside a balance; nothing owed is a real 0.
  const figure = (n: number) => {
    const text = thousandSeparator(Number(n || 0));
    return text === '-' ? '0' : text;
  };
  // Rounded down, so it never says 100% while something is still owed.
  const paidShare = totalDebit > 0 ? Math.min(100, Math.max(0, Math.floor((totalCredit / totalDebit) * 100))) : balance > 0 ? 0 : 100;

  return (
    <div className="min-h-screen bg-[rgb(var(--c-page))] transition-colors">
      {/* Widened to the app's own container. The statement and payment tables
          inside the tabs are the real beneficiaries -- at 5xl they scrolled
          sideways on a screen with room to spare. */}
      <div className="mx-auto w-full max-w-(--breakpoint-2xl) space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6">
        <HelmetTitle title={t('menuLabel.Customer Dashboard')} />
        {/* The account in one panel: whose it is, what is owed, and how much of
            what was taken has been paid. The balance is the figure a customer
            opens this page for, so it is the only large one. */}
        <section className={CARD}>
          <div className="flex flex-col gap-4 bg-primary p-4 text-white sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-white/60 sm:h-16 sm:w-16">
                {profile.photoUrl && !photoFailed ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.name || t('uiLabel.Customer')}
                    onError={() => setPhotoFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl font-bold text-primary">
                    {initials}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-white/85">{t('stockUi.customerDash.welcomeBack')}</p>
                <h1 className="break-words text-xl font-bold leading-tight text-white sm:text-2xl">
                  {profile.name || t('uiLabel.Customer')}
                </h1>
                <div className="mt-1.5 flex flex-col gap-x-4 gap-y-1 text-sm text-white/90 sm:flex-row sm:flex-wrap">
                  {profile.phone && (
                    <span className="flex items-center gap-1.5">
                      <FiPhone className="h-3.5 w-3.5 shrink-0" />
                      {formatMobile(profile.phone, mobileFormat)}
                    </span>
                  )}
                  {profile.address && (
                    <span className="flex items-start gap-1.5">
                      <FiMapPin className="mt-1 h-3.5 w-3.5 shrink-0" />
                      <span>{profile.address}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2">
              {/* The same Light / Dark / Modern control as the staff user menu,
                  on a surface of its own so its words read on the band. */}
              <div className="inline-flex rounded-full bg-[rgb(var(--c-surface))]">
                <DarkModeSwitcher />
              </div>
              <Button
                onClick={() => dispatch(logout() as any)}
                className="inline-flex h-9 items-center gap-1.5 border border-white/50 px-4 text-sm font-semibold text-white transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"
              >
                <FiLogOut />
                <span>{t('stockUi.customerDash.logout')}</span>
              </Button>
            </div>
          </div>

          <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-12">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--c-text-muted))]">
                {balance > 0 ? t('stockUi.customerDash.balanceDue') : t('uiLabel.Balance')}
              </p>
              <p
                className={`text-4xl font-bold leading-tight sm:text-5xl ${
                  balance > 0 ? 'text-danger dark:text-rose-400' : 'text-success dark:text-emerald-400'
                }`}
              >
                <span className="mr-1.5 text-xl font-semibold sm:text-2xl">Tk.</span>
                {figure(balance)}
              </p>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                <div>
                  <p className="flex items-center gap-1.5 text-sm text-[rgb(var(--c-text-muted))]">
                    <FiCreditCard className="text-success dark:text-emerald-400" />
                    {t('stockUi.customerDash.totalPayment')}
                  </p>
                  <p className="text-xl font-bold text-success dark:text-emerald-400">{figure(totalCredit)}</p>
                </div>
                <div className="text-right">
                  <p className="flex items-center justify-end gap-1.5 text-sm text-[rgb(var(--c-text-muted))]">
                    <FiShoppingBag className="text-primary dark:text-blue-400" />
                    {t('uiLabel.Total Received')}
                  </p>
                  <p className="text-xl font-bold text-[rgb(var(--c-text))]">{figure(totalDebit)}</p>
                </div>
              </div>
              {/* The whole bar is what was received; the green is what has been paid. */}
              <div className="h-3 overflow-hidden rounded-full bg-danger/25 dark:bg-rose-400/30" aria-hidden="true">
                <div className="h-full bg-success transition-[width] duration-500 dark:bg-emerald-500" style={{ width: `${paidShare}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-[rgb(var(--c-text-muted))]">
                <span className="font-semibold text-success dark:text-emerald-400">
                  {t('stockUi.customerDash.paidShare', { pct: paidShare })}
                </span>
                {balance > 0 ? <span>{t('stockUi.customerDash.receivedLessHint')}</span> : null}
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className={CARD}>
          {/* On a phone the five sit in one line, icon over label, with nothing
              to scroll; from sm they are the app's own pills. */}
          <nav
            role="tablist"
            aria-label={t('stockUi.customerDash.accountSections')}
            className="grid grid-cols-5 border-b border-[rgb(var(--c-border))] sm:flex sm:flex-wrap sm:gap-2 sm:px-3 sm:py-3"
          >
            {[
              { key: 'overview', label: t('uiLabel.Overview'), icon: <FiGrid /> },
              { key: 'statement', label: t('menuLabel.Statement'), icon: <FiFileText /> },
              { key: 'due', label: t('uiLabel.Due'), icon: <FiClock /> },
              { key: 'installments', label: t('menuLabel.Installments'), icon: <FiLayers /> },
              { key: 'payments', label: t('stockUi.customerDash.payments'), icon: <FiCreditCard /> },
            ].map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key as any)}
                  className="min-w-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
                >
                  <span
                    className={`flex flex-col items-center gap-1 border-b-2 px-0.5 py-2.5 text-[11px] leading-tight sm:hidden [&>svg]:h-5 [&>svg]:w-5 ${
                      active
                        ? 'border-primary bg-primary/10 font-semibold text-primary dark:border-blue-400 dark:text-blue-400'
                        : 'border-transparent text-[rgb(var(--c-text-muted))]'
                    }`}
                  >
                    {tab.icon}
                    <span className="max-w-full truncate">{tab.label}</span>
                  </span>
                  <span className={`max-sm:hidden! ${tabPill(active)}`}>
                    {tab.icon}
                    <TabLabel>{tab.label}</TabLabel>
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="p-3 sm:p-4">
            <HeldPane switchKey={activeTab}>
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-5">
                {summary.earlyPaymentMessage && (
                  <div className="flex items-start gap-2 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-[rgb(var(--c-text))]">
                    <span>🎁</span>
                    <span>{summary.earlyPaymentMessage}</span>
                  </div>
                )}

                <div>
                  <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">
                    {t('uiLabel.Installment Summary')}
                  </h2>
                  <InstallmentCounts
                    total={summary.totalInstallments}
                    paid={summary.paid}
                    due={summary.due}
                    overdue={summary.overdue}
                  />
                </div>

                {/* These two read as links, so now they behave as them. Text
                    painted link-blue that does nothing when tapped is a small
                    lie the page was telling. */}
                <div className="bg-primary/5 p-4 text-center text-sm text-[rgb(var(--c-text))] dark:bg-primary/15">
                  <Trans
                    i18nKey="stockUi.customerDash.overviewHint"
                    components={{
                      s: (
                        <Button
                          type="button"
                          onClick={() => setActiveTab('statement')}
                          className="font-medium text-primary dark:text-blue-400 underline-offset-2 hover:underline"
                        />
                      ),
                      d: (
                        <Button
                          type="button"
                          onClick={() => setActiveTab('due')}
                          className="font-medium text-primary dark:text-blue-400 underline-offset-2 hover:underline"
                        />
                      ),
                    }}
                  />
                </div>
              </div>
            )}

            {/* Statement Tab */}
            {activeTab === 'statement' && (
              <CustomerStatement
                branchId={branchId}
                setBranchId={setBranchId}
                branches={branches}
                setBranches={setBranches}
              />
            )}

            {/* Due Tab */}
            {activeTab === 'due' && <CustomerDue />}

            {/* Installments Tab
                No card of its own: this already sits inside one, and the second
                border and shadow only drew a box around a box. */}
            {activeTab === 'installments' && (
              <div>
                <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">
                  {t('uiLabel.Installment Information')}
                </h2>
                <div className="max-sm:hidden">
                  <Table columns={columns} data={installments} />
                </div>
                <ul className="sm:hidden">
                  {installments.map((row: any, i: number) => (
                    <PhoneRow
                      key={row.id ?? i}
                      title={row.invoice_no || `${t('uiLabel.Inst. No')} ${row.installment_no}`}
                      detail={`${t('uiLabel.Inst. No')} ${row.installment_no}, ${t('uiLabel.Due Date')} ${row.due_date}`}
                      amount={amountOf(row)}
                      note={<div className="flex justify-end"><StatusIcon status={row.status} /></div>}
                    />
                  ))}
                  {!installments.length && <EmptyNote text={t('stockUi.customerDash.nothingYet')} />}
                </ul>
              </div>
            )}

            {/* Payments Tab */}
            {activeTab === 'payments' && (
              <div>
                <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">
                  {t('uiLabel.Payment History')}
                </h2>
                <div className="max-sm:hidden">
                  <Table columns={paymentsColumns} data={allPayments || []} />
                </div>
                <ul className="sm:hidden">
                  {allPayments.map((row: any) => (
                    <PhoneRow
                      key={row.id}
                      title={row.vr_no}
                      detail={row.paid_at}
                      amount={<span className="text-success dark:text-emerald-400">Tk. {thousandSeparator(row.amount)}</span>}
                      note={row.installment_no ? `${t('uiLabel.Inst. No')} ${row.installment_no}` : undefined}
                    />
                  ))}
                  {!allPayments.length && <EmptyNote text={t('stockUi.customerDash.nothingYet')} />}
                </ul>
              </div>
            )}
            </HeldPane>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;
