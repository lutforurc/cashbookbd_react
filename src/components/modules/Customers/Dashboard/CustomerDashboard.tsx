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
  FiTrendingUp,
  FiLayers,
  FiCheckCircle,
  FiClock,
  FiAlertTriangle,
  FiGrid,
  FiFileText,
  FiPhone,
  FiMapPin,
} from 'react-icons/fi';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import formatDate from '../../../utils/utils-functions/formatDate';
import { logout } from '../../../../features/customerAuthReducer';
import customerHttpService from '../../../services/customerHttpService';
import { API_CUSTOMER_SUMMARY_URL } from '../../../services/apiRoutes';
import CustomerStatement from './CustomerStatement';
import CustomerDue from './CustomerDue';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD, Tile } from '../../dashboard/dashboardKit';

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
  const [activeTab, setActiveTab] = useState<'overview' | 'statement' | 'due' | 'installments' | 'payments' | 'others'>('overview');
  const [installments, setInstallments] = useState(null);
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
    setInstallments(customer?.me.data?.installments?.original?.data?.data);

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
  paid_at: pay.paid_at,
  amount: pay.amount,
  installment_no: pay.installment?.installment_no,       // installment relation থেকে
  due_date: pay.installment?.due_date,
  status: pay.installment?.status,
  invoice_no: pay.installment?.invoice_no ?? null,       // future-proof
}));
 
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
      key: 'installment_id',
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
  const money = (n: number) => thousandSeparator(Number(n || 0).toFixed(2));

  return (
    <div className="min-h-screen bg-[rgb(var(--c-page))] transition-colors">
      {/* Widened to the app's own container. The statement and payment tables
          inside the tabs are the real beneficiaries -- at 5xl they scrolled
          sideways on a screen with room to spare. */}
      <div className="mx-auto w-full max-w-(--breakpoint-2xl) space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6">
        <HelmetTitle title={t('menuLabel.Customer Dashboard')} />
        {/* ===== Hero header ===== */}
        {/* Cards come from the staff dashboard's kit (dashboardKit): square, a thin
            ring, the theme's surface. The portal had rounded, bordered boxes of
            its own, so under Modern it looked like a different product. */}
        <div className={`${CARD} p-4 sm:p-5`}>
          {/* Wraps rather than truncates on a phone: the address is the line
              that used to be cut, and it is the one worth reading. */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              {/* The ring keeps a light photo from bleeding into the white
                  card, and holds the circle's edge whichever it is. */}
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-[rgb(var(--c-border))] sm:h-14 sm:w-14">
                {profile.photoUrl && !photoFailed ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.name || t('uiLabel.Customer')}
                    onError={() => setPhotoFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-primary text-lg font-bold text-white sm:text-xl">
                    {initials}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('stockUi.customerDash.welcomeBack')}</p>
                <h1 className="truncate text-lg font-bold text-[rgb(var(--c-text))] sm:text-2xl">
                  {profile.name || t('uiLabel.Customer')}
                </h1>
                <div className="mt-1 flex flex-col gap-x-4 gap-y-0.5 text-xs text-[rgb(var(--c-text-muted))] sm:flex-row sm:flex-wrap sm:text-sm">
                  {profile.phone && (
                    <span className="flex items-center gap-1.5">
                      <FiPhone className="h-3.5 w-3.5 shrink-0" />
                      {formatMobile(profile.phone, mobileFormat)}
                    </span>
                  )}
                  {profile.address && (
                    <span className="flex items-start gap-1.5">
                      <FiMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{profile.address}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 max-sm:w-full">
              {/* The same Light / Dark / Modern control as the staff user menu.
                  The old moon/sun button knew only light and dark, so pressing it
                  under Modern dropped the portal out of the theme in force. */}
              <DarkModeSwitcher />
              <Button
                onClick={() => dispatch(logout() as any)}
                className={buttonClass('primary', 'gap-1.5 px-4 text-sm max-sm:flex-1')}
              >
                <FiLogOut />
                <span>{t('stockUi.customerDash.logout')}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* ===== KPI cards =====
            The staff dashboard's Tile: label small and upper-case, the figure
            bold beneath it. Balance is the figure a customer opens this page
            for, so it leads -- the Tile's highlighted form, two columns wide --
            and the other two read as the workings behind it. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          <Tile
            label={t('uiLabel.Total Received')}
            value={money(totalDebit)}
            icon={<FiShoppingBag className="text-success dark:text-emerald-400" />}
          />
          <Tile
            label={t('stockUi.customerDash.totalPayment')}
            value={money(totalCredit)}
            icon={<FiCreditCard className="text-primary dark:text-blue-400" />}
          />
          <div className="sm:col-span-2 [&>div]:h-full">
            <Tile
              lead
              label={balance > 0 ? t('stockUi.customerDash.balanceDue') : t('uiLabel.Balance')}
              value={money(balance)}
              icon={<FiTrendingUp />}
              tone={balance > 0 ? 'text-danger dark:text-rose-400' : undefined}
              working={balance > 0 ? t('stockUi.customerDash.receivedLessHint') : undefined}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className={CARD}>
          {/* The row scrolls on a phone rather than wrapping into two rows that
              push the content down. */}
          <nav
            role="tablist"
            aria-label={t('stockUi.customerDash.accountSections')}
            className="flex gap-2 overflow-x-auto border-b border-[rgb(var(--c-border))] px-2 py-3 sm:px-3"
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
                  className={`shrink-0 ${tabPill(active)}`}
                >
                  {tab.icon}
                  <TabLabel>{tab.label}</TabLabel>
                </button>
              );
            })}
          </nav>
          <div className="p-3 sm:p-4">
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
                  {/* The same Tile as the cards above. The count stays in
                      ordinary ink and the icon carries the state, so a number is
                      never told apart by its colour alone. Overdue is the
                      exception: a genuine warning, red only while there is
                      something to warn about. */}
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[
                      { id: 'total', label: t('uiLabel.Total'), value: summary.totalInstallments, icon: <FiLayers />, alert: false },
                      { id: 'paid', label: t('uiLabel.Paid'), value: summary.paid, icon: <FiCheckCircle className="text-success dark:text-emerald-400" />, alert: false },
                      { id: 'due', label: t('uiLabel.Due'), value: summary.due, icon: <FiClock className="text-primary dark:text-blue-400" />, alert: false },
                      { id: 'overdue', label: t('uiLabel.Overdue'), value: summary.overdue, icon: <FiAlertTriangle className="text-danger dark:text-rose-400" />, alert: true },
                    ].map((s) => (
                      <Tile
                        key={s.id}
                        label={s.label}
                        value={String(s.value ?? 0)}
                        icon={s.icon}
                        tone={s.alert && Number(s.value) > 0 ? 'text-danger dark:text-rose-400' : undefined}
                      />
                    ))}
                  </div>
                </div>

                {/* These two read as links, so now they behave as them. Text
                    painted link-blue that does nothing when tapped is a small
                    lie the page was telling. */}
                <div className="border border-dashed border-[rgb(var(--c-border))] p-4 text-center text-sm text-[rgb(var(--c-text-muted))]">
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
                <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
                  <Table columns={columns} data={installments || []} />
                </div>
              </div>
            )}

            {/* Payments Tab */}
            {activeTab === 'payments' && (
              <div>
                <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">
                  {t('uiLabel.Payment History')}
                </h2>
                <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
                  <Table columns={paymentsColumns} data={allPayments || []} />
                </div>
              </div>
            )}

            {activeTab === 'others' && (
              <div>
                <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">
                  {t('uiLabel.Payment History')}
                </h2>
                <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
                  <Table columns={paymentsColumns} data={allPayments || []} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;
