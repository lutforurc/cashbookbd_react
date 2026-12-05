import React, { useEffect, useMemo, useState } from 'react';
import { TAB_BAR, tabPill } from '../../utils/others/RouteTabs';
import { FIELD_CHECKBOX, FIELD_SELECT } from '../../../theme/fieldStyles';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  buildVoucherAutoEditStateForRow,
  getVoucherEditRouteForRow,
  getVoucherEditTargetForRow,
} from '../../utils/utils-functions/voucherEditNavigation';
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
      toast.error(error?.response?.data?.message || error?.message || 'Approval center data load failed');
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
      toast.info('Please select at least one item');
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
      toast.success(response?.data?.message || 'Approval action completed');
      closeConfirm();
      await loadData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Approval action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const summaryCards = useMemo(() => [
    { label: 'Total Pending', value: data?.counts?.total || 0 },
    { label: 'Attendance', value: data?.counts?.attendance || 0 },
    { label: 'Vouchers', value: data?.counts?.voucher || 0 },
    { label: 'Selected', value: activeSelection.length },
  ], [activeSelection.length, data?.counts]);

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
    { key: 'attendance_date', header: 'Date', render: (row: any) => chartDate(row.attendance_date) },
    {
      key: 'employee_name',
      header: 'Employee',
      render: (row: any) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{row.employee_name || '-'}</div>
          <div className="text-xs text-slate-500">{row.employee_serial || ''}</div>
        </div>
      ),
    },
    { key: 'branch_name', header: 'Branch/Project', render: (row: any) => row.branch_name || '-' },
    { key: 'in_time', header: 'In', render: (row: any) => timeOnly(row.in_time) },
    { key: 'out_time', header: 'Out', render: (row: any) => timeOnly(row.out_time) },
    { key: 'status', header: 'Status', render: (row: any) => statusText(row.status) },
  ];

  // Opens the voucher on its own screen, in this tab, as the General Ledger does.
  const openVoucher = (row: any) => {
    const options = { bank: Boolean(row.is_bank_voucher) };
    const target = getVoucherEditTargetForRow(row, options);
    const state = buildVoucherAutoEditStateForRow(row, options);
    if (!target || !state) return;
    navigate(getVoucherEditRouteForRow(row, target), { state });
  };

  const voucherColumns = [
    selectionColumn('voucher'),
    {
      key: 'vr_no',
      header: 'Voucher No',
      render: (row: any) =>
        getVoucherEditTargetForRow(row, { bank: Boolean(row.is_bank_voucher) }) ? (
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
    { key: 'vr_date', header: 'Date', render: (row: any) => chartDate(row.vr_date) },
    { key: 'branch_name', header: 'Branch/Project', render: (row: any) => row.branch_name || '-' },
    { key: 'transaction_type', header: 'Type', render: (row: any) => row.transaction_type || '-' },
    { key: 'created_by_name', header: 'Created By', render: (row: any) => row.created_by_name || '-' },
    ...(filters.voucher_status === 'approved'
      ? [
          { key: 'approved_by_name', header: 'Approved By', render: (row: any) => row.approved_by_name || '-' },
          { key: 'approved_date', header: 'Approved On', render: (row: any) => (row.approved_date ? chartDate(row.approved_date) : '-') },
        ]
      : []),
  ];

  return (
    <div>
      <HelmetTitle title="Approval Center" />
      {(loading || actionLoading) && <Loader />}

      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4 xl:grid-cols-6">
          <InputDatePicker
            id="date_from"
            name="date_from"
            label="From"
            selectedDate={dateFromString(filters.date_from)}
            setSelectedDate={(date) => setFilters((prev) => ({ ...prev, date_from: dateToString(date) }))}
            setCurrentDate={(date) => setFilters((prev) => ({ ...prev, date_from: dateToString(date) }))}
            className="w-full"
          />
          <InputDatePicker
            id="date_to"
            name="date_to"
            label="To"
            selectedDate={dateFromString(filters.date_to)}
            setSelectedDate={(date) => setFilters((prev) => ({ ...prev, date_to: dateToString(date) }))}
            setCurrentDate={(date) => setFilters((prev) => ({ ...prev, date_to: dateToString(date) }))}
            className="w-full"
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">Branch/Project</label>
            <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={[{ id: '', name: 'All Branches' }, ...branches]}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange}
 className="w-full font-medium text-sm p-2"
            />
          </div>
          <InputElement
            id="search"
            name="search"
            label="Search"
            value={filters.search}
            onChange={handleChange}
            onKeyDown={(event) => {
              if (event.key === 'Enter') loadWithFilters();
            }}
            placeholder="Employee, voucher, branch"
            className=""
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">Per Page</label>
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
              label="Load"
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
              <span className="grid">
                <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Attendance ({data?.counts?.attendance || 0})</span>
                <span className="col-start-1 row-start-1 text-center">Attendance ({data?.counts?.attendance || 0})</span>
              </span>
            </button>
            <button type="button" onClick={() => { setActiveTab('voucher'); setAuditOpen(false); }} className={tabPill(!auditOpen && activeTab === 'voucher')}>
              <span className="grid">
                <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Vouchers ({data?.counts?.voucher || 0})</span>
                <span className="col-start-1 row-start-1 text-center">Vouchers ({data?.counts?.voucher || 0})</span>
              </span>
            </button>
            <button type="button" onClick={() => setAuditOpen(true)} className={tabPill(auditOpen)}>
              <FiClock />
              <span className="grid">
                <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Audit History</span>
                <span className="col-start-1 row-start-1 text-center">Audit History</span>
              </span>
            </button>
            {!auditOpen && activeTab === 'voucher' ? (
              <div className="flex items-center overflow-hidden rounded-sm border border-[rgb(var(--c-border))]">
                <Button
                  type="button"
                  onClick={() => changeVoucherStatus('pending')}
                  className={`px-3 text-xs font-semibold ${filters.voucher_status ==='pending'?'bg-primary text-white':'bg-[rgb(var(--c-surface))] text-slate-700 dark:text-slate-200'}`}
                >
                  Pending
                </Button>
                <Button
                  type="button"
                  onClick={() => changeVoucherStatus('approved')}
                  className={`px-3 text-xs font-semibold ${filters.voucher_status ==='approved'?'bg-primary text-white':'bg-[rgb(var(--c-surface))] text-slate-700 dark:text-slate-200'}`}
                >
                  Approved
                </Button>
              </div>
            ) : null}
          </div>

          <div className={`flex flex-wrap items-center gap-2 ${auditOpen ? 'hidden' : ''}`}>
            <ButtonLoading
              type="button"
              label="Approve"
              disabled={!activeSelection.length || (activeTab === 'voucher' && filters.voucher_status === 'approved')}
              onClick={() => openConfirm({ type: activeTab, action: 'approve' })}
              className="min-w-[110px] whitespace-nowrap px-4"
              icon={<FiCheck className="mr-2" />}
            />
            {activeTab === 'voucher' && filters.voucher_status === 'approved' && canRemoveApproval ? (
              <ButtonLoading
                type="button"
                label="Remove Approval"
                disabled={!selectedVouchers.length}
                onClick={() => openConfirm({ type: 'voucher', action: 'remove' })}
                variant="warning"
                className="min-w-[150px] whitespace-nowrap px-4"
                icon={<FiRotateCcw className="mr-2" />}
              />
            ) : null}
            <ButtonLoading
              type="button"
              label="Reject"
              disabled={activeTab !== 'attendance' || !activeSelection.length}
              onClick={() => openConfirm({ type: 'attendance', action: 'reject' })}
              className="min-w-[105px] whitespace-nowrap px-4"
              icon={<FiX className="mr-2" />}
            />
            <ButtonLoading
              type="button"
              label="Clear"
              disabled={activeTab !== 'attendance' || !activeSelection.length}
              onClick={() => openConfirm({ type: 'attendance', action: 'clear' })}
              className="min-w-[100px] whitespace-nowrap px-4"
              icon={<FiTrash2 className="mr-2" />}
            />
          </div>
        </div>

        {auditOpen ? (
          <div className="p-3">
            <ApprovalAudit user={user} embedded />
          </div>
        ) : (<>
        <Table
          columns={activeTab === 'attendance' ? attendanceColumns : voucherColumns}
          data={activeTab === 'attendance' ? attendanceRows : voucherRows}
          noDataMessage={activeTab === 'voucher' && filters.voucher_status === 'approved' ? 'No approved vouchers found' : 'No pending approvals found'}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 text-sm">
          <div className="font-medium text-slate-600 dark:text-slate-300">
            Page {activePage} of {activeLastPage} | {activeTotal} item(s)
          </div>
          <Pagination
            currentPage={activePage}
            totalPages={activeLastPage}
            handlePageChange={changePage}
          />
        </div>
        </>)}
      </div>

      <ConfirmModal
        show={Boolean(confirmAction)}
        title="Confirm Approval Action"
        message={
          <>
            Are you sure you want to {confirmAction?.action} selected {confirmAction?.type} items
            <span className="mt-1 block font-bold">
              {confirmAction?.type === 'attendance' ? selectedAttendance.length : selectedVouchers.length} item(s) ?
            </span>
            {confirmAction?.type === 'attendance' ? (
              <span className="mt-3 block text-left">
                <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">
                  Remarks {confirmAction?.action === 'approve' ? '(optional)' : '(recommended)'}
                </span>
                <Textarea
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  rows={3}
                  maxLength={255}
                  placeholder={`Reason / note for this ${confirmAction?.action}`}
                  className="block w-full rounded-xs border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-2 text-sm text-gray-900 outline-none dark:text-[rgb(var(--c-text))]"
                />
              </span>
            ) : null}
          </>
        }
        loading={actionLoading}
        onCancel={closeConfirm}
        onConfirm={runAction}
        confirmLabel="Confirm"
        cancelLabel="Cancel"
        className="bg-danger hover:bg-danger/90"
      />

    </div>
  );
};

export default ApprovalCenter;
