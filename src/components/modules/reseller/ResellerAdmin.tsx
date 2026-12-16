import { confirmDialog } from '../../utils/components/confirmDialog';
import { TABLE_BODY, TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import React, { useEffect, useMemo, useState } from 'react';
import { FiCreditCard, FiEdit2, FiRefreshCw, FiSave, FiUserX, FiUsers } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { useDispatch, useSelector } from 'react-redux';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';
import { Button, ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import { ROW_ICON_CHIP } from '../quotation/quotationShared';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import InputElement from '../../utils/fields/InputElement';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import Table from '../../utils/others/Table';
import Pagination from '../../utils/utils-functions/Pagination';
import {
  assignCompanyToReseller,
  clearResellerFeedback,
  fetchResellerAdminData,
  payResellerCommission,
  Reseller,
  saveReseller as saveResellerAction,
} from './resellerSlice';
import { FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { Textarea } from '../../utils/fields/FormControls';

const emptyForm = {
  id: '',
  name: '',
  business_name: '',
  email: '',
  phone: '',
  address: '',
  commission_type: 'percentage',
  commission_value: '0',
  password: '',
  status: '1',
  notes: '',
};

const emptyPaymentForm = {
  reseller_id: '',
  amount: '',
  payment_method: 'bkash',
  paid_to_account: '',
  payment_reference: '',
  ledger_date: new Date().toISOString().slice(0, 10),
  notes: '',
};

const currency = (value: number | string | null | undefined, code = 'BDT') => {
  const formatted = thousandSeparator(Number(value || 0));
  return formatted === '-' ? '-' : `${code} ${formatted}`;
};

const ResellerAdmin: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const { overview, resellers, companies, payments, commissionLedgers, commissionLedgerPagination, loading, saving, error, successMessage } = useSelector(
    (state: any) => state.reseller,
  );
  const [form, setForm] = useState(emptyForm);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [selectedResellerId, setSelectedResellerId] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const mobileFormat = useMobileFormat();

  const resellerColumns = [
    {
      key: 'name',
      header: t('uiLabel.Name'),
      render: (reseller: Reseller) => (
        <>
          <p className="font-medium text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{reseller.name}</p>
          <p className="text-xs text-slate-500 dark:text-bodydark2">{reseller.business_name || '-'}</p>
        </>
      ),
    },
    {
      key: 'contact',
      header: t('uiLabel.Contact'),
      render: (reseller: Reseller) => (
        <>
          <p>{formatMobile(reseller.phone, mobileFormat) || '-'}</p>
          <p className="text-xs">{reseller.email || '-'}</p>
        </>
      ),
    },
    { key: 'company_count', header: t('uiLabel.Companies') },
    { key: 'approved_commission', header: t('uiLabel.Commission') },
    { key: 'status_label', header: t('uiLabel.Status') },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '80px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (reseller: Reseller) => (
        <div className="flex flex-nowrap items-center justify-center gap-2">
          <IconButton icon={<FiEdit2 className="h-4 w-4" />} tone="warning" className={ROW_ICON_CHIP} title={t('uiLabel.Edit')} onClick={() => editReseller(reseller)} />
        </div>
      ),
    },
  ];
  const resellerTableData = resellers.map((reseller) => ({
    ...reseller,
    company_count: reseller.company_count || 0,
    approved_commission: currency(reseller.approved_commission),
    status_label: Number(reseller.status) === 1 ? t('uiLabel.Active') : t('uiLabel.Inactive'),
  }));
  const tableClassNames = {
    className: 'shadow-none',
    theadClassName: TABLE_HEAD,
    tbodyClassName: TABLE_BODY,
  };
  const assignedCompanyColumns = [
    { key: 'company', header: t('uiLabel.Company') },
    { key: 'reseller', header: t('uiLabel.Reseller') },
    { key: 'plan', header: t('uiLabel.Plan') },
    { key: 'status', header: t('uiLabel.Status') },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '110px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (company: any) => (
        <Button
          type="button"
          onClick={() => unassignCompany(Number(company.id), Number(company.reseller_id))}
          disabled={saving}
          variant="danger"
          className="inline-flex items-center gap-1 rounded-sm px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FiUserX />
          {t('uiLabel.Cancel')}
        </Button>
      ),
    },
  ];
  const assignedCompanyTableData = companies.filter((company) => company.reseller_id).map((company) => ({
    ...company,
    company: company.name,
    reseller: company.reseller_name || '-',
    plan: company.plan_name || '-',
    status: company.subscription_status || '-',
  }));
  const paymentCommissionColumns = [
    { key: 'company', header: t('uiLabel.Company') },
    { key: 'payment', header: t('uiLabel.Payment') },
    { key: 'amount', header: t('uiLabel.Amount') },
    { key: 'commission', header: t('uiLabel.Commission') },
  ];
  const paymentCommissionTableData = payments.map((payment) => ({
    ...payment,
    company: payment.company_name || '-',
    payment: payment.payment_status || '-',
    amount: currency(payment.amount, payment.currency || 'BDT'),
    commission: currency(payment.commission_amount, payment.currency || 'BDT'),
  }));
  const commissionPaymentColumns = [
    { key: 'date', header: t('uiLabel.Date') },
    { key: 'reseller', header: t('uiLabel.Reseller') },
    { key: 'method', header: t('uiLabel.Method') },
    { key: 'account', header: t('uiLabel.Account') },
    { key: 'reference', header: t('uiLabel.Reference') },
    { key: 'amount', header: t('uiLabel.Amount') },
  ];
  const commissionPaymentTableData = commissionLedgers.filter((ledger: any) => ledger.ledger_type === 'paid').map((ledger: any) => ({
    ...ledger,
    date: formatDate(ledger.ledger_date || ledger.paid_at),
    reseller: ledger.reseller_name || '-',
    method: paymentMethodLabel(ledger.payment_method),
    account: ledger.paid_to_account || '-',
    reference: ledger.payment_reference || ledger.reference_no || '-',
    amount: currency(ledger.amount, ledger.currency || 'BDT'),
  }));

  const resellerOptions = useMemo(
    () => resellers.map((reseller) => ({ id: String(reseller.id), name: reseller.name })),
    [resellers],
  );

  const unassignedCompanies = useMemo(
    () => companies.filter((company) => !company.reseller_id),
    [companies],
  );

  const paymentReseller = useMemo(
    () => resellers.find((reseller) => String(reseller.id) === paymentForm.reseller_id),
    [paymentForm.reseller_id, resellers],
  );

  useEffect(() => {
    dispatch(fetchResellerAdminData({ commissionLedgerPage: 1, commissionLedgerPerPage: 10 }));

    return () => {
      dispatch(clearResellerFeedback());
    };
  }, [dispatch]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  useEffect(() => {
    if (!successMessage) return;
    toast.success(successMessage);
    dispatch(fetchResellerAdminData({
      commissionLedgerPage: commissionLedgerPagination?.current_page || 1,
      commissionLedgerPerPage: commissionLedgerPagination?.per_page || 10,
    }));
  }, [commissionLedgerPagination?.current_page, commissionLedgerPagination?.per_page, dispatch, successMessage]);

  const handleFormChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handlePaymentChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    setPaymentForm((current) => ({ ...current, [name]: value }));
  };

  const resetForm = () => setForm(emptyForm);
  const resetPaymentForm = () => setPaymentForm(emptyPaymentForm);

  const editReseller = (reseller: Reseller) => {
    setForm({
      id: String(reseller.id),
      name: reseller.name || '',
      business_name: reseller.business_name || '',
      email: reseller.email || '',
      phone: reseller.phone || '',
      address: '',
      commission_type: reseller.commission_type || 'percentage',
      commission_value: String(reseller.commission_value ?? 0),
      password: '',
      status: String(reseller.status ?? 1),
      notes: '',
    });
  };

  const handleSaveReseller = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim()) return toast.error(t('adminUi.reseller.nameRequired'));

    try {
      const payload = {
        name: form.name.trim(),
        business_name: form.business_name || null,
        email: form.email || null,
        phone: form.phone || null,
        address: form.address || null,
        commission_type: form.commission_type,
        commission_value: Number(form.commission_value || 0),
        password: form.password || undefined,
        status: Number(form.status),
        notes: form.notes || null,
      };

      await dispatch(saveResellerAction({ id: form.id ? Number(form.id) : undefined, payload })).unwrap();
      resetForm();
    } catch (error: any) {
      toast.error(error || t('adminUi.reseller.saveFailed'));
    }
  };

  const assignCompany = async () => {
    if (!selectedResellerId) return toast.error(t('adminUi.reseller.selectResellerFirst'));
    if (!selectedCompanyId) return toast.error(t('adminUi.reseller.selectCompanyFirst'));

    try {
      await dispatch(assignCompanyToReseller({
        reseller_id: Number(selectedResellerId),
        company_id: Number(selectedCompanyId),
        status: 1,
      })).unwrap();
      setSelectedCompanyId('');
    } catch (error: any) {
      toast.error(error || t('adminUi.reseller.assignFailed'));
    }
  };

  const unassignCompany = async (companyId: number, resellerId: number) => {
    if (!(await confirmDialog(t('adminUi.reseller.cancelAssignConfirm')))) return;

    try {
      await dispatch(assignCompanyToReseller({
        reseller_id: resellerId,
        company_id: companyId,
        status: 0,
      })).unwrap();
    } catch (error: any) {
      toast.error(error || t('adminUi.reseller.cancelAssignFailed'));
    }
  };

  const handleCommissionPaymentPageChange = (page: number) => {
    dispatch(fetchResellerAdminData({
      commissionLedgerPage: page,
      commissionLedgerPerPage: commissionLedgerPagination?.per_page || 10,
    }));
  };

  const handlePayCommission = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!paymentForm.reseller_id) return toast.error(t('adminUi.reseller.selectResellerFirst'));
    if (Number(paymentForm.amount || 0) <= 0) return toast.error(t('adminUi.reseller.amountRequired'));

    try {
      await dispatch(payResellerCommission({
        reseller_id: Number(paymentForm.reseller_id),
        amount: Number(paymentForm.amount || 0),
        payment_method: paymentForm.payment_method,
        paid_to_account: paymentForm.paid_to_account || null,
        payment_reference: paymentForm.payment_reference || null,
        ledger_date: paymentForm.ledger_date || null,
        notes: paymentForm.notes || null,
      })).unwrap();
      resetPaymentForm();
    } catch (error: any) {
      toast.error(error || t('adminUi.reseller.payFailed'));
    }
  };

  return (
    <div className="space-y-4">
      <HelmetTitle title={t('adminUi.reseller.adminTitle')} />

      <section className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-5 shadow-default">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.reseller.adminTitle')}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-bodydark2">{t('adminUi.reseller.adminIntro')}</p>
          </div>

          <ButtonLoading
            type="button"
            onClick={() => dispatch(fetchResellerAdminData())}
            buttonLoading={loading}
            disabled={loading}
            icon={<FiRefreshCw className="" />}
            label={loading ? t('uiLabel.Refreshing...') : t('uiLabel.Refresh')}
            className="w-34 p-2"
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label={t('adminUi.reseller.resellers')} value={overview?.total_resellers ?? 0} />
        <StatCard label={t('uiLabel.Active')} value={overview?.active_resellers ?? 0} />
        <StatCard label={t('uiLabel.Companies')} value={overview?.assigned_companies ?? 0} />
        <StatCard label={t('uiLabel.Commission')} value={currency(overview?.approved_commission)} />
        <StatCard label={t('uiLabel.Paid')} value={currency(overview?.paid_commission)} />
        <StatCard label={t('uiLabel.Payable')} value={currency(overview?.payable_commission)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <section className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-5 shadow-default">
          <h2 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
            {form.id ? t('adminUi.reseller.editReseller') : t('adminUi.reseller.newReseller')}
          </h2>

          <form onSubmit={handleSaveReseller} className="mt-4 space-y-3">
            <Field label={t('uiLabel.Name')} name="name" value={form.name} onChange={handleFormChange} required />
            <Field label={t('uiLabel.Business Name')} name="business_name" value={form.business_name} onChange={handleFormChange} />
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={t('uiLabel.Phone')} name="phone" value={form.phone} onChange={handleFormChange} />
              <Field label={t('uiLabel.Email')} name="email" type="email" value={form.email} onChange={handleFormChange} />
            </div>
            <Field
              label={t('uiLabel.Login Password')}
              name="password"
              type="password"
              value={form.password}
              onChange={handleFormChange}
              placeholder={form.id ? t('adminUi.reseller.keepPasswordPh') : t('adminUi.reseller.optionalPasswordPh')}
            />
            <div className="grid gap-3 md:grid-cols-2">
              <SelectField
                label={t('uiLabel.Commission')}
                name="commission_type"
                value={form.commission_type}
                onChange={handleFormChange}
                options={[
                  { id: 'percentage', name: t('uiLabel.Percentage') },
                  { id: 'fixed', name: t('adminUi.reseller.fixed') },
                ]}
              />
              <Field
                label={t('uiLabel.Value')}
                name="commission_value"
                type="number"
                value={form.commission_value}
                onChange={handleFormChange}
              />
            </div>
            <SelectField
              label={t('uiLabel.Status')}
              name="status"
              value={form.status}
              onChange={handleFormChange}
              options={[
                { id: '1', name: t('uiLabel.Active') },
                { id: '0', name: t('uiLabel.Inactive') },
              ]}
            />
            <TextareaField label={t('uiLabel.Notes')} name="notes" value={form.notes} onChange={handleFormChange} />

            <div className="flex gap-2">
              <ButtonLoading
                type="submit"
                buttonLoading={saving}
                disabled={saving}
                icon={<FiSave className="" />}
                label={saving ? t('uiLabel.Saving...') : t('uiLabel.Save')}
                className="w-28 p-2"
              />
              {form.id && (
                <Button
                  type="button"
                  onClick={resetForm}
                  className={buttonClass('outline', 'px-4 text-sm')}
                >
                  {t('uiLabel.Cancel')}
                </Button>
              )}
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
          <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
            <h2 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.reseller.resellerList')}</h2>
          </div>
          <Table
            columns={resellerColumns}
            data={resellerTableData || []}
            perPage={10}
            noDataMessage={t('adminUi.reseller.noReseller')}
            {...tableClassNames}
          />
        </section>
      </div>

      <section className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-5 shadow-default">
        <h2 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.reseller.assignCompany')}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <SelectField
            label={t('uiLabel.Reseller')}
            name="selectedResellerId"
            value={selectedResellerId}
            onChange={(event) => setSelectedResellerId(event.target.value)}
            options={[{ id: '', name: t('uiLabel.Select reseller') }, ...resellerOptions]}
          />
          <SelectField
            label={t('uiLabel.Unassigned Company')}
            name="selectedCompanyId"
            value={selectedCompanyId}
            onChange={(event) => setSelectedCompanyId(event.target.value)}
            options={[
              { id: '', name: t('adminUi.reseller.selectCompany') },
              ...unassignedCompanies.map((company) => ({ id: String(company.id), name: company.name })),
            ]}
          />
          <div className="flex items-end">
            <ButtonLoading
              type="button"
              onClick={assignCompany}
              buttonLoading={saving}
              disabled={saving}
              icon={<FiUsers className="" />}
              label={t('uiLabel.Assign')}
              className="w-30 p-2"
            />
          </div>
        </div>
      </section>

      <section className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-5 shadow-default">
        <h2 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.reseller.payCommission')}</h2>
        <form onSubmit={handlePayCommission} className="mt-4 grid gap-3 xl:grid-cols-4">
          <SelectField
            label={t('uiLabel.Reseller')}
            name="reseller_id"
            value={paymentForm.reseller_id}
            onChange={handlePaymentChange}
            options={[{ id: '', name: t('uiLabel.Select reseller') }, ...resellerOptions]}
          />
          <Field
            label={paymentReseller ? t('adminUi.reseller.amountPayable', { amount: currency(paymentReseller.payable_commission) }) : t('uiLabel.Amount')}
            name="amount"
            type="number"
            step="0.01"
            value={paymentForm.amount}
            onChange={handlePaymentChange}
            placeholder={t('uiLabel.Enter Amount')}
          />
          <SelectField
            label={t('uiLabel.Payment Method')}
            name="payment_method"
            value={paymentForm.payment_method}
            onChange={handlePaymentChange}
            options={[
              { id: 'bkash', name: paymentMethodLabel('bkash') },
              { id: 'nagad', name: paymentMethodLabel('nagad') },
              { id: 'bank', name: paymentMethodLabel('bank') },
              { id: 'cash', name: paymentMethodLabel('cash') },
              { id: 'other', name: paymentMethodLabel('other') },
            ]}
          />
          <Field label={t('uiLabel.Payment Date')} name="ledger_date" type="date" value={paymentForm.ledger_date} onChange={handlePaymentChange} />
          <Field label={t('uiLabel.Paid To Account')} name="paid_to_account" value={paymentForm.paid_to_account} onChange={handlePaymentChange} />
          <Field label={t('uiLabel.Reference')} name="payment_reference" value={paymentForm.payment_reference} onChange={handlePaymentChange} />
          <TextareaField label={t('uiLabel.Notes')} name="notes" value={paymentForm.notes} onChange={handlePaymentChange} />
          <div className="flex items-end">
            <ButtonLoading
              type="submit"
              buttonLoading={saving}
              disabled={saving}
              icon={<FiCreditCard className="" />}
              label={saving ? t('uiLabel.Paying...') : t('uiLabel.Pay')}
              className="w-28 p-2"
            />
          </div>
        </form>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <TableSection title={t('uiLabel.Assigned Companies')}>
          <Table
            columns={assignedCompanyColumns}
            data={assignedCompanyTableData || []}
            perPage={10}
            noDataMessage={t('adminUi.reseller.noAssignment')}
            {...tableClassNames}
          />
        </TableSection>
        <TableSection title={t('adminUi.reseller.paymentCommissions')}>
          <Table
            columns={paymentCommissionColumns}
            data={paymentCommissionTableData || []}
            perPage={10}
            noDataMessage={t('adminUi.reseller.noPaymentCommission')}
            {...tableClassNames}
          />
        </TableSection>
        <TableSection title={t('adminUi.reseller.commissionPayments')}>
          <Table
            columns={commissionPaymentColumns}
            data={commissionPaymentTableData || []}
            noDataMessage={t('adminUi.reseller.noResellerPayment')}
            {...tableClassNames}
          />
          {(commissionLedgerPagination?.last_page || 1) > 1 ? (
            <div className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-3 text-sm text-gray-600 dark:text-gray-300">
              {/* <span>
                Showing {(((commissionLedgerPagination?.current_page || 1) - 1) * (commissionLedgerPagination?.per_page || 10)) + 1}
                -{Math.min((commissionLedgerPagination?.current_page || 1) * (commissionLedgerPagination?.per_page || 10), commissionLedgerPagination?.total || 0)}
                {' '}of {commissionLedgerPagination?.total || 0}
              </span> */}
              <Pagination
                currentPage={commissionLedgerPagination?.current_page || 1}
                totalPages={commissionLedgerPagination?.last_page || 1}
                handlePageChange={handleCommissionPaymentPageChange}
              />
            </div>
          ) : (
            ''
          )}
        </TableSection>
      </div>
    </div>
  );
};

const paymentMethodLabel = (method?: string | null) => {
  const labels: Record<string, string> = {
    bkash: i18n.t('adminUi.reseller.bkash'),
    nagad: i18n.t('uiLabel.Nagad'),
    bank: i18n.t('uiLabel.Bank'),
    cash: i18n.t('uiLabel.Cash'),
    other: i18n.t('adminUi.reseller.other'),
  };
  return method ? labels[method] || method : '-';
};

const formatDate = (value?: string | null) => (value ? formatAppDate(new Date(value)) || '-' : '-');

const StatCard = ({ label, value }: { label: string; value: number | string }) => (
  <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-5 shadow-default">
    <p className="text-sm font-medium text-slate-500 dark:text-bodydark2">{label}</p>
    <p className="mt-2 text-title-sm font-bold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{value}</p>
  </div>
);

const Field = ({ label, className = '', ...props }: any) => (
  <InputElement
    {...props}
 label={label}
 className={className}
  />
);

const TextareaField = ({ label, ...props }: any) => (
  <label className="block">
    <span className="mb-1 block text-sm text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{label}</span>
    <Textarea
      {...props}
      rows={3}
      className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
    />
  </label>
);

const SelectField = ({ label, options, ...props }: any) => (
  <DropdownCommon
    {...props}
 label={label}
 data={options}
 className="bg-transparent"
  />
);

const TableSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
    <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
      <h2 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{title}</h2>
    </div>
    {children}
  </section>
);

export default ResellerAdmin;
