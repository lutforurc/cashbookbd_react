import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TAB_BAR, tabPill, TabLabel } from '../../utils/others/RouteTabs';
import { FIELD_CHECKBOX, FIELD_SELECT } from '../../../theme/fieldStyles';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VoucherPrintRegistry } from '../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../vouchers';
import { FiCheck, FiClock, FiRefreshCcw, FiRotateCcw, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';

import Loader from '../../../common/Loader';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_APPROVAL_CENTER_ACTION_URL, API_APPROVAL_CENTER_SUMMARY_URL } from '../../services/apiRoutes';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import InputDatePicker from '../../utils/fields/DatePicker';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Table from '../../utils/others/Table';
import Pagination from '../../utils/utils-functions/Pagination';
import InputElement from '../../utils/fields/InputElement';
import { getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import { useDispatch, useSelector } from 'react-redux';
import { chartDate } from '../../utils/utils-functions/formatDate';
import { hasPermission } from '../../utils/permissionChecker';
import { Input, Select, Textarea } from '../../utils/fields/FormControls';
import ApprovalAudit from './ApprovalAudit';
import HeldPane from '../../utils/others/HeldPane';

const dateFromString = (value?: string | null) => {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const dateToString = (date: Date | null) => {
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const timeOnly = (value: any) => {
  if (!value) return '-';
  const match = String(value).match(/(\d{1,2}:\d{2})/);
  return match ? match[1] : '-';
};

// Known status/action codes and their translation keys; anything else shows humanised.
export const APPROVAL_STATUS_KEYS: Record<string, string> = {
  pending: 'uiLabel.Pending',
  approved: 'uiLabel.Approved',
  rejected: 'uiLabel.Rejected',
  cancelled: 'uiLabel.Cancelled',
};

const statusText = (value?: string) => String(value || '-').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const ApprovalCenter = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { t } = useTranslation('common');
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';
  const settings = useSelector((state: any) => state.settings);
  const permissions = settings?.data?.permissions || [];
  const canRemoveApproval = hasPermission(permissions, 'remove.approval');

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'voucher' ? 'voucher' : 'attendance';

  const [activeTab, setActiveTab] = useState<'attendance' | 'voucher'>(initialTab);
  // The audit opens over this screen rather than navigating to another page:
  // leaving the centre to read the log loses the filters and the selection
  // behind it.
  const [auditOpen, setAuditOpen] = useState(false);

  // Escape closes the audit panel, the way every other overlay on this app does.
  useEffect(() => {
    if (!auditOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAuditOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [auditOpen]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [data, setData] = useState<any>({ counts: {}, attendance: [], vouchers: [] });
  const [selectedAttendance, setSelectedAttendance] = useState<number[]>([]);
  const [selectedVouchers, setSelectedVouchers] = useState<number[]>([]);
  const [confirmAction, setConfirmAction] = useState<null | { type: 'attendance' | 'voucher'; action: 'approve' | 'reject' | 'clear' | 'remove' }>(null);
  const [remarks, setRemarks] = useState('');
  const [filters, setFilters] = useState({
    date_from: '',
    date_to: '',
    branch_id: '',
    search: '',
    per_page: 25,
    attendance_page: 1,
    voucher_page: 1,
    voucher_status: 'pending' as 'pending' | 'approved',
  });

  const attendanceRows = Array.isArray(data.attendance) ? data.attendance : [];
  const voucherRows = Array.isArray(data.vouchers) ? data.vouchers : [];
  const activeSelection = activeTab === 'attendance' ? selectedAttendance : selectedVouchers;
  const activeRows = activeTab === 'attendance' ? attendanceRows : voucherRows;
  const meta = data?.meta || {};
  const activePage = activeTab === 'attendance' ? Number(meta.attendance_page || filters.attendance_page || 1) : Number(meta.voucher_page || filters.voucher_page || 1);
  const activeLastPage = activeTab === 'attendance' ? Number(meta.attendance_last_page || 1) : Number(meta.voucher_last_page || 1);
  const activeTotal = activeTab === 'attendance' ? Number(data?.counts?.attendance || 0) : Number(data?.counts?.voucher || 0);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const loadData = async (currentFilters = filters) => {
    setLoading(true);
    try {
      const response = await httpService.get(API_APPROVAL_CENTER_SUMMARY_URL, { params: currentFilters });
      const payload = response?.data?.data?.data || response?.data?.data || {};
      setData(payload);
      setSelectedAttendance([]);
      setSelectedVouchers([]);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('adminUi.approval.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(filters);
  }, [userBranchId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: value,
      attendance_page: 1,
      voucher_page: 1,
    }));
  };

  const loadWithFilters = () => {
    const nextFilters = {
      ...filters,
      attendance_page: 1,
      voucher_page: 1,
    };
    setFilters(nextFilters);
    loadData(nextFilters);
  };

  const changePage = (nextPage: number) => {
    const boundedPage = Math.min(Math.max(nextPage, 1), activeLastPage);
    const nextFilters = {
      ...filters,
      [activeTab === 'attendance' ? 'attendance_page' : 'voucher_page']: boundedPage,
    };
    setFilters(nextFilters);
    loadData(nextFilters);
  };

  const changeVoucherStatus = (status: 'pending' | 'approved') => {
    if (filters.voucher_status === status) return;
    const nextFilters = { ...filters, voucher_status: status, voucher_page: 1 };
    setFilters(nextFilters);
    loadData(nextFilters);
  };

  const toggleSelected = (type: 'attendance' | 'voucher', id: number) => {
    const setter = type === 'attendance' ? setSelectedAttendance : setSelectedVouchers;
    setter((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  };

  const toggleAll = () => {
    const ids = activeRows.map((row: any) => Number(row.id)).filter(Boolean);
    if (activeTab === 'attendance') {
      setSelectedAttendance(selectedAttendance.length === ids.length ? [] : ids);
      return;
    }
    setSelectedVouchers(selectedVouchers.length === ids.length ? [] : ids);
  };

  const openConfirm = (payload: { type: 'attendance' | 'voucher'; action: 'approve' | 'reject' | 'clear' }) => {
    setRemarks('');
    setConfirmAction(payload);
  };

  const closeConfirm = () => {
    setConfirmAction(null);
    setRemarks('');
  };

  const runAction = async () => {
    if (!confirmAction) return;
    const ids = confirmAction.type === 'attendance' ? selectedAttendance : selectedVouchers;
    if (!ids.length) {
      toast.info(t('adminUi.approval.selectAtLeastOne'));
      closeConfirm();
      return;
    }

    const trimmedRemarks = remarks.trim();
    setActionLoading(true);
    try {
      const response = await httpService.post(API_APPROVAL_CENTER_ACTION_URL, {
        ...confirmAction,
        ids,
        remarks: trimmedRemarks || `${statusText(confirmAction.action)} from Approval Center`,
      });
      toast.success(response?.data?.message || t('adminUi.approval.actionCompleted'));
      closeConfirm();
      await loadData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('adminUi.approval.actionFailed'));
    } finally {
      setActionLoading(false);
    }
  };

  const summaryCards = useMemo(() => [
    { label: t('uiLabel.Total Pending'), value: data?.counts?.total || 0 },
    { label: t('menuLabel.Attendance'), value: data?.counts?.attendance || 0 },
    { label: t('uiLabel.Vouchers'), value: data?.counts?.voucher || 0 },
    { label: t('adminUi.approval.selected'), value: activeSelection.length },
  ], [activeSelection.length, data?.counts, t]);

  const selectionColumn = (type: 'attendance' | 'voucher') => ({
    key: 'select',
    header: (
      <Input
        type="checkbox"
        checked={activeRows.length > 0 && activeSelection.length === activeRows.length}
        onChange={toggleAll}
        className={FIELD_CHECKBOX}
      />
    ),
    headerClass: 'text-center',
    cellClass: 'text-center',
    render: (row: any) => {
      const selected = type === 'attendance' ? selectedAttendance : selectedVouchers;
      return (
        <Input
          type="checkbox"
          checked={selected.includes(Number(row.id))}
          onChange={() => toggleSelected(type, Number(row.id))}
          className={FIELD_CHECKBOX}
        />
      );
    },
  });

  const attendanceColumns = [
    selectionColumn('attendance'),
    { key: 'attendance_date', header: t('uiLabel.Date'), render: (row: any) => chartDate(row.attendance_date) },
    {
      key: 'employee_name',
      header: t('uiLabel.Employee'),
      render: (row: any) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{row.employee_name || '-'}</div>
          <div className="text-xs text-slate-500">{row.employee_serial || ''}</div>
        </div>
      ),
    },
    { key: 'branch_name', header: 'Branch/Project', render: (row: any) => row.branch_name || '-' },
    { key: 'in_time', header: t('uiLabel.In'), render: (row: any) => timeOnly(row.in_time) },
    { key: 'out_time', header: t('uiLabel.Out'), render: (row: any) => timeOnly(row.out_time) },
    { key: 'status', header: t('uiLabel.Status'), render: (row: any) => (APPROVAL_STATUS_KEYS[row.status] ? t(APPROVAL_STATUS_KEYS[row.status]) : statusText(row.status)) },
  ];

  // Shows the voucher on paper (print preview), never its edit form: an
  // approver reads what is being approved, and must not land in a form that
  // can change it (owner's rule, 2026-12-07). `id` is the voucher's own id.
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const openVoucher = (row: any) => handleVoucherPrint({ ...row, mtm_id: row.id });

  const voucherColumns = [
    selectionColumn('voucher'),
    {
      key: 'vr_no',
      header: t('uiLabel.Voucher No'),
      render: (row: any) =>
        row.vr_no ? (
          <button
            type="button"
            onClick={() => openVoucher(row)}
            className="font-semibold text-left text-blue-600 underline-offset-2 hover:underline dark:text-blue-300"
            title={t('uiLabel.Open this voucher')}
          >
            {row.vr_no}
          </button>
        ) : (
          <span className="font-semibold">{row.vr_no}</span>
        ),
    },
    { key: 'vr_date', header: t('uiLabel.Date'), render: (row: any) => chartDate(row.vr_date) },
    { key: 'branch_name', header: 'Branch/Project', render: (row: any) => row.branch_name || '-' },
    { key: 'transaction_type', header: t('uiLabel.Type'), render: (row: any) => row.transaction_type || '-' },
    { key: 'created_by_name', header: t('adminUi.approval.createdBy'), render: (row: any) => row.created_by_name || '-' },
    ...(filters.voucher_status === 'approved'
      ? [
          { key: 'approved_by_name', header: t('reportLabel.Approved By'), render: (row: any) => row.approved_by_name || '-' },
          { key: 'approved_date', header: t('adminUi.approval.approvedOn'), render: (row: any) => (row.approved_date ? chartDate(row.approved_date) : '-') },
        ]
      : []),
  ];

  return (
    <div>
      <HelmetTitle title={t('tabLabel.Approval Center')} />
      {(loading || actionLoading) && <Loader />}

      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4 xl:grid-cols-3 2xl:grid-cols-6">
          <InputDatePicker
            onRange={(from, to) => {
              ((date) => setFilters((prev) => ({ ...prev, date_from: dateToString(date) })))(from);
              ((date) => setFilters((prev) => ({ ...prev, date_to: dateToString(date) })))(to);
            }}
            id="date_from"
            name="date_from"
            label={t('uiLabel.From')}
            selectedDate={dateFromString(filters.date_from)}
            setSelectedDate={(date) => setFilters((prev) => ({ ...prev, date_from: dateToString(date) }))}
            setCurrentDate={(date) => setFilters((prev) => ({ ...prev, date_from: dateToString(date) }))}
            className="w-full"
          />
          <InputDatePicker
            id="date_to"
            name="date_to"
            label={t('uiLabel.To')}
            selectedDate={dateFromString(filters.date_to)}
            setSelectedDate={(date) => setFilters((prev) => ({ ...prev, date_to: dateToString(date) }))}
            setCurrentDate={(date) => setFilters((prev) => ({ ...prev, date_to: dateToString(date) }))}
            className="w-full"
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Branch/Project')}</label>
            <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={[{ id: '', name: t('uiLabel.All Branches') }, ...branches]}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange}
 className="w-full font-medium text-sm p-2"
            />
          </div>
          <InputElement
            id="search"
            name="search"
            label={t('uiLabel.Search')}
            value={filters.search}
            onChange={handleChange}
            onKeyDown={(event) => {
              if (event.key === 'Enter') loadWithFilters();
            }}
            placeholder={t('adminUi.approval.searchPlaceholder')}
            className=""
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Per Page')}</label>
            <Select
 name="per_page"
 value={filters.per_page}
 onChange={handleChange}
 className={`${FIELD_SELECT} block w-full p-2 text-sm`}
            >
              {[10, 25, 50, 100, 200].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <ButtonLoading
              type="button"
              label={t('uiLabel.Load')}
              onClick={loadWithFilters}
              className="min-w-[110px] whitespace-nowrap px-5"
              icon={<FiRefreshCcw className="mr-2" />}
            />
          </div>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3">
            <div className="text-xs font-semibold uppercase text-slate-500">{card.label}</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-[rgb(var(--c-text))]">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3">
          <div className="flex min-h-10 flex-wrap items-center gap-2">
            <button type="button" onClick={() => { setActiveTab('attendance'); setAuditOpen(false); }} className={tabPill(!auditOpen && activeTab === 'attendance')}>
              <TabLabel>{t('menuLabel.Attendance')} ({data?.counts?.attendance || 0})</TabLabel>
            </button>
            <button type="button" onClick={() => { setActiveTab('voucher'); setAuditOpen(false); }} className={tabPill(!auditOpen && activeTab === 'voucher')}>
              <TabLabel>{t('uiLabel.Vouchers')} ({data?.counts?.voucher || 0})</TabLabel>
            </button>
            <button type="button" onClick={() => setAuditOpen(true)} className={tabPill(auditOpen)}>
              <FiClock />
              <TabLabel>{t('tabLabel.Audit History')}</TabLabel>
            </button>
            {!auditOpen && activeTab === 'voucher' ? (
              <div className="flex items-center overflow-hidden rounded-sm border border-[rgb(var(--c-border))]">
                <Button
                  type="button"
                  onClick={() => changeVoucherStatus('pending')}
                  className={`px-3 text-xs font-semibold ${filters.voucher_status ==='pending'?'bg-primary text-white':'bg-[rgb(var(--c-surface))] text-slate-700 dark:text-slate-200'}`}
                >
                  {t('uiLabel.Pending')}
                </Button>
                <Button
                  type="button"
                  onClick={() => changeVoucherStatus('approved')}
                  className={`px-3 text-xs font-semibold ${filters.voucher_status ==='approved'?'bg-primary text-white':'bg-[rgb(var(--c-surface))] text-slate-700 dark:text-slate-200'}`}
                >
                  {t('uiLabel.Approved')}
                </Button>
              </div>
            ) : null}
          </div>

          <div className={`ml-auto flex flex-wrap items-center justify-end gap-2 ${auditOpen ? 'hidden' : ''}`}>
            <ButtonLoading
              type="button"
              label={t('uiLabel.Approve')}
              disabled={!activeSelection.length || (activeTab === 'voucher' && filters.voucher_status === 'approved')}
              onClick={() => openConfirm({ type: activeTab, action: 'approve' })}
              className="min-w-[110px] whitespace-nowrap px-4"
              icon={<FiCheck className="mr-2" />}
            />
            {activeTab === 'voucher' && filters.voucher_status === 'approved' && canRemoveApproval ? (
              <ButtonLoading
                type="button"
                label={t('uiLabel.Remove Approval')}
                disabled={!selectedVouchers.length}
                onClick={() => openConfirm({ type: 'voucher', action: 'remove' })}
                variant="warning"
                className="min-w-[150px] whitespace-nowrap px-4"
                icon={<FiRotateCcw className="mr-2" />}
              />
            ) : null}
            <ButtonLoading
              type="button"
              label={t('uiLabel.Reject')}
              disabled={activeTab !== 'attendance' || !activeSelection.length}
              onClick={() => openConfirm({ type: 'attendance', action: 'reject' })}
              className="min-w-[105px] whitespace-nowrap px-4"
              icon={<FiX className="mr-2" />}
            />
            <ButtonLoading
              type="button"
              label={t('uiLabel.Clear')}
              disabled={activeTab !== 'attendance' || !activeSelection.length}
              onClick={() => openConfirm({ type: 'attendance', action: 'clear' })}
              className="min-w-[100px] whitespace-nowrap px-4"
              icon={<FiTrash2 className="mr-2" />}
            />
          </div>
        </div>

        <HeldPane switchKey={auditOpen ? 'audit' : activeTab}>
        {auditOpen ? (
          <div className="p-3">
            <ApprovalAudit user={user} embedded />
          </div>
        ) : (<>
        <Table
          columns={activeTab === 'attendance' ? attendanceColumns : voucherColumns}
          data={activeTab === 'attendance' ? attendanceRows : voucherRows}
          noDataMessage={activeTab === 'voucher' && filters.voucher_status === 'approved' ? t('adminUi.approval.noApprovedVouchers') : t('adminUi.approval.noPendingApprovals')}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 text-sm">
          <div className="font-medium text-slate-600 dark:text-slate-300">
            {t('adminUi.approval.pageItems', { page: activePage, last: activeLastPage, total: activeTotal })}
          </div>
          <Pagination
            currentPage={activePage}
            totalPages={activeLastPage}
            handlePageChange={changePage}
          />
        </div>
        </>)}
        </HeldPane>
      </div>

      <ConfirmModal
        show={Boolean(confirmAction)}
        title={t('uiLabel.Confirm Approval Action')}
        message={
          <>
            {confirmAction
              ? t(`adminUi.approval.confirm_${confirmAction.action}`, {
                  type: confirmAction.type === 'attendance' ? t('menuLabel.Attendance') : t('uiLabel.Voucher'),
                })
              : null}
            <span className="mt-1 block font-bold">
              {t('adminUi.approval.itemsCount', { n: confirmAction?.type === 'attendance' ? selectedAttendance.length : selectedVouchers.length })} ?
            </span>
            {confirmAction?.type === 'attendance' ? (
              <span className="mt-3 block text-left">
                <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">
                  {t('uiLabel.Remarks')} ({confirmAction?.action === 'approve' ? t('adminUi.approval.optional') : t('adminUi.approval.recommended')})
                </span>
                <Textarea
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  rows={3}
                  maxLength={255}
                  placeholder={t('adminUi.approval.remarksPlaceholder')}
                  className="block w-full rounded-xs border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-2 text-sm text-gray-900 outline-none dark:text-[rgb(var(--c-text))]"
                />
              </span>
            ) : null}
          </>
        }
        loading={actionLoading}
        onCancel={closeConfirm}
        onConfirm={runAction}
        confirmLabel={t('uiLabel.Confirm')}
        cancelLabel={t('uiLabel.Cancel')}
        className="bg-danger hover:bg-danger/90"
      />

      <div className="hidden">
        <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={12} fontSize={12} />
      </div>
    </div>
  );
};

export default ApprovalCenter;
