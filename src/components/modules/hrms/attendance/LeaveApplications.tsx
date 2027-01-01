import { buttonClass } from '../../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import { FiCheck, FiRefreshCcw, FiSave, FiX } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { formatDateUsdToBd } from '../../../utils/utils-functions/formatDate';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { hasPermission } from '../../../utils/permissionChecker';
import {
  approveLeaveApplication,
  fetchLeaveApplications,
  fetchLeaveTypes,
  saveLeaveApplication,
} from './attendanceSlice';
import { localDate } from '../localDate';
import StateIcon from './StateIcon';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

const today = () => localDate();

const commandButtonClass = buttonClass('default', 'min-w-25 px-5 text-sm');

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

const initialForm = () => ({
  employee_id: '',
  employee_name: '',
  branch_id: '',
  leave_type_id: '',
  from_date: today(),
  to_date: today(),
  reason: '',
});

const LeaveApplications = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const canApprove = hasPermission(settings?.data?.permissions || [], 'hrm.leave.approve');
  const branches = branchDdlData?.protectedData?.data || [];
  const leaveTypes = Array.isArray(attendance.leaveTypes) ? attendance.leaveTypes : [];
  const leaveApplications = Array.isArray(attendance.leaveApplications) ? attendance.leaveApplications : [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';
  const { t } = useTranslation();

  const [form, setForm] = useState<any>({ ...initialForm(), branch_id: userBranchId });
  const [filters, setFilters] = useState<any>({ date_from: today(), date_to: today(), branch_id: userBranchId });
  const [buttonLoading, setButtonLoading] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(fetchLeaveTypes());
    dispatch(fetchLeaveApplications({ date_from: today(), date_to: today(), branch_id: userBranchId }));
  }, [dispatch, userBranchId]);

  const handleChange = (setter: any) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setter((prev: any) => ({ ...prev, [name]: value }));
  };

  const payload = (data: any) =>
    Object.fromEntries(
      Object.entries(data)
        .filter(([key]) => key !== 'employee_name')
        .map(([key, value]) => [key, value === '' ? null : value]),
    );

  const loadApplications = (params = filters) => {
    dispatch(fetchLeaveApplications(params));
  };

  const reset = () => setForm({ ...initialForm(), branch_id: userBranchId });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employee_id || !form.leave_type_id) {
      toast.error(t('hrmLeaveApp.selectEmployeeAndType'));
      return;
    }
    if (form.from_date && form.to_date && form.from_date > form.to_date) {
      toast.error(t('hrmLeaveApp.toAfterFrom'));
      return;
    }
    setButtonLoading(true);
    try {
      const response = await dispatch(saveLeaveApplication(payload(form))).unwrap();
      toast.success(response?.message || t('hrmLeaveApp.saved'));
      reset();
      loadApplications();
    } catch (error: any) {
      toast.error(error || t('hrmLeaveApp.saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handleApproval = async (row: any, approval_status: 'approved' | 'rejected') => {
    try {
      const response = await dispatch(
        approveLeaveApplication({
          id: row.id,
          approval_status,
          remarks: approval_status === 'approved' ? 'Approved from leave list' : 'Rejected from leave list',
        }),
      ).unwrap();
      toast.success(response?.message || t('hrmLeaveApp.approvalUpdated'));
      loadApplications();
    } catch (error: any) {
      toast.error(error || t('hrmLeaveApp.approvalFailed'));
    }
  };

  const columns = [
    // The API answers in YYYY-MM-DD; the office reads dates the other way round,
    // the same way the pickers above this table show them.
    { key: 'from_date', header: t('hrmLeaveApp.from'), render: (row: any) => formatDateUsdToBd(row.from_date) },
    { key: 'to_date', header: t('hrmLeaveApp.to'), render: (row: any) => formatDateUsdToBd(row.to_date) },
    { key: 'employee_name', header: t('hrmLeaveApp.employee') },
    { key: 'leave_type_name', header: t('hrmLeaveApp.leaveType') },
    { key: 'requested_days', header: t('hrmLeaveApp.days') },
    { key: 'approved_paid_days', header: t('hrmLeaveApp.paid') },
    { key: 'approved_unpaid_days', header: t('hrmLeaveApp.unpaid') },
    {
      key: 'approval_status',
      header: t('hrmLeaveApp.approval'),
      width: '88px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        if (!row.approval_status) return '-';
        const value = ['approved', 'rejected'].includes(row.approval_status) ? row.approval_status : 'pending';
        return <StateIcon value={value} label={t(`attendanceEntry.approval_${value}`)} />;
      },
    },
    { key: 'reason', header: t('hrmLeaveApp.reason') },
    {
      key: 'action',
      header: t('hrmLeaveApp.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <RowActions>
          {canApprove && row.approval_status !== 'approved' && (
            <RowAction icon={FiCheck} tone="success" title={t('hrmLeaveApp.approve')} onClick={() => handleApproval(row, 'approved')} />
          )}
          {canApprove && row.approval_status !== 'rejected' && (
            <RowAction icon={FiX} tone="danger" title={t('hrmLeaveApp.reject')} onClick={() => handleApproval(row, 'rejected')} />
          )}
        </RowActions>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('hrmLeaveApp.title')} />
      {attendance.loading && <Loader />}

      <form onSubmit={handleSubmit} className="mb-4">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <div>
            <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('hrmLeaveApp.employee')}</label>
            <EmployeeDropdownSearch
              id="leave_employee_id"
              name="employee_id"
              placeholder={t('hrmLeaveApp.searchEmployee')}
              value={form.employee_id ? { value: form.employee_id, label: form.employee_name || t('hrmLeaveApp.employeeNo', { id: form.employee_id }) } : null}
              onSelect={(option: any) =>
                setForm((prev: any) => ({
                  ...prev,
                  employee_id: option?.value || '',
                  employee_name: option?.label || '',
                }))
              }
            />
          </div>
          <div>
            <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('hrmLeaveApp.branch')}</label>
            <BranchDropdown
 name="branch_id"
 branchDdl={[{ id: '', name: t('hrmLeaveApp.selectBranch') }, ...branches]}
 value={form.branch_id?.toString() ?? ''}
 onChange={handleChange(setForm)}
 className="w-full font-medium text-sm p-1.5"
            />
          </div>
          <DropdownCommon id="leave_type_id" name="leave_type_id" label={t('hrmLeaveApp.leaveType')} value={form.leave_type_id?.toString()} data={[{ id: '', name: t('hrmLeaveApp.selectLeaveType') }, ...leaveTypes]} onChange={handleChange(setForm)} className="" />
          <InputDatePicker
            id="from_date"
            name="from_date"
            label={t('hrmLeaveApp.fromDate')}
            selectedDate={dateFromString(form.from_date)}
            setSelectedDate={(date) => setForm((prev: any) => ({ ...prev, from_date: dateToString(date) }))}
            setCurrentDate={(date) => setForm((prev: any) => ({ ...prev, from_date: dateToString(date) }))}
            className="w-full"
          />
          <InputDatePicker
            id="to_date"
            name="to_date"
            label={t('hrmLeaveApp.toDate')}
            selectedDate={dateFromString(form.to_date)}
            setSelectedDate={(date) => setForm((prev: any) => ({ ...prev, to_date: dateToString(date) }))}
            setCurrentDate={(date) => setForm((prev: any) => ({ ...prev, to_date: dateToString(date) }))}
            className="w-full"
          />
          <InputElement name="reason" label={t('hrmLeaveApp.reason')} value={form.reason || ''} onChange={handleChange(setForm)} />
          {/* Three columns, so From and To share a line with Reason; the
              buttons start the next one, bottom-aligned with the fields. */}
          <div className="mt-1 flex gap-2 md:mt-0 md:self-end">
            <ButtonLoading type="submit" buttonLoading={buttonLoading} label={t('hrmLeaveApp.apply')} className={commandButtonClass} icon={<FiSave className="mr-2" />} />
            <Button type="button" onClick={reset} className={`inline-flex items-center justify-center ${commandButtonClass}`}>
              <FiRefreshCcw className="mr-2" />
              {t('hrmLeaveApp.reset')}
            </Button>
          </div>
        </div>
      </form>

      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-5">
        <InputDatePicker
          onRange={(from, to) => {
            ((date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) })))(from);
            ((date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) })))(to);
          }}
          id="date_from"
          name="date_from"
          label={t('hrmLeaveApp.from')}
          selectedDate={dateFromString(filters.date_from)}
          setSelectedDate={(date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) }))}
          setCurrentDate={(date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) }))}
          className="w-full"
        />
        <InputDatePicker
          id="date_to"
          name="date_to"
          label={t('hrmLeaveApp.to')}
          selectedDate={dateFromString(filters.date_to)}
          setSelectedDate={(date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) }))}
          setCurrentDate={(date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) }))}
          className="w-full"
        />
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('hrmLeaveApp.branch')}</label>
          <BranchDropdown
 name="branch_id"
 branchDdl={[{ id: '', name: t('hrmLeaveApp.allBranches') }, ...branches]}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange(setFilters)}
 className="w-full font-medium text-sm p-1.5"
          />
        </div>
        <div className="flex items-end">
          <Button type="button" onClick={() => loadApplications()} className={commandButtonClass}>
            {t('hrmLeaveApp.load')}
          </Button>
        </div>
      </div>

      <Table columns={columns} data={leaveApplications} />
    </div>
  );
};

export default LeaveApplications;
