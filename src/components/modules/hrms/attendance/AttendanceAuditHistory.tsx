import { changeText, parseSnapshot } from './correctionChange';
import { buttonClass } from '../../../../theme/buttonStyles';
import { employeeNameOf } from '../../../../i18n/displayName';
import React, { useEffect, useMemo, useState } from 'react';
import { FiRefreshCcw, FiSearch } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import { fetchAttendanceAuditHistory } from './attendanceSlice';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { localDate } from '../localDate';

const today = () => localDate();
const commandButtonClass = buttonClass('default', 'min-w-25 px-5 text-sm');

const actionOptionsOf = (t: (key: string) => string) => [
  { id: '', name: t('hrmAudit.allActions') },
  { id: 'submitted', name: t('hrmAudit.submitted') },
  { id: 'corrected', name: t('hrmAudit.corrected') },
  { id: 'approved', name: t('hrmAudit.approved') },
  { id: 'rejected', name: t('hrmAudit.rejected') },
  { id: 'cancelled', name: t('hrmAudit.clearedCancelled') },
];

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

const normalizeLabel = (value?: string) =>
  String(value || '-')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const actionBadgeClass = (action?: string) => {
  const map: Record<string, string> = {
    submitted: 'bg-primary/10 text-primary',
    corrected: 'bg-warning/10 text-warning',
    approved: 'bg-success/10 text-success',
    rejected: 'bg-danger/10 text-danger',
    cancelled: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  };

  return map[String(action || '')] || 'bg-bodydark2/10 text-bodydark2';
};

const formatDateTime = (value?: string | null) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const AttendanceAuditHistory = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const auditHistory = attendance.auditHistory || {};
  const rows = Array.isArray(auditHistory?.data) ? auditHistory.data : [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';
  const { t } = useTranslation();
  const actionOptions = actionOptionsOf(t);
  // Stored words (present, half_day...) shown in the screen's language.
  const statusWord = (value?: string) => t(`hrmAudit.status_${value || 'none'}`, { defaultValue: normalizeLabel(value) });

  const [employeeOption, setEmployeeOption] = useState<any>(null);
  const [filters, setFilters] = useState<any>({
    date_from: today(),
    date_to: today(),
    branch_id: userBranchId,
    employee_id: '',
    action: '',
    search: '',
    per_page: 100,
  });

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const loadHistory = (currentFilters = filters) => {
    dispatch(fetchAttendanceAuditHistory(currentFilters));
  };

  useEffect(() => {
    const nextFilters = {
      ...filters,
      branch_id: filters.branch_id || userBranchId,
    };

    setFilters((prev: any) => ({
      ...prev,
      branch_id: prev.branch_id || userBranchId,
    }));
    loadHistory(nextFilters);
  }, [dispatch, userBranchId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev: any) => ({ ...prev, [name]: value }));
  };

  const summary = useMemo(() => {
    const counts = rows.reduce((acc: Record<string, number>, row: any) => {
      const action = String(row.action || 'unknown');
      acc[action] = (acc[action] || 0) + 1;
      return acc;
    }, {});

    return [
      { label: t('hrmAudit.total'), value: auditHistory?.total || rows.length },
      { label: t('hrmAudit.approved'), value: counts.approved || 0 },
      { label: t('hrmAudit.rejected'), value: counts.rejected || 0 },
      { label: t('hrmAudit.cleared'), value: counts.cancelled || 0 },
    ];
  }, [auditHistory?.total, rows, t]);

  const columns = [
    {
      key: 'serial_no',
      header: t('hrmAudit.slNo'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => index + 1,
    },
    { key: 'attendance_entry_id', header: t('hrmAudit.entryId'), render: (row: any) => row.attendance_entry_id || '-' },
    {
      key: 'action',
      header: t('hrmAudit.action'),
      render: (row: any) => (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${actionBadgeClass(row.action)}`}>
          {row.action === 'cancelled' ? t('hrmAudit.cleared') : actionOptions.find((o) => o.id === row.action)?.name || normalizeLabel(row.action)}
        </span>
      ),
    },
    {
      key: 'employee_name',
      header: t('hrmAudit.employee'),
      render: (row: any) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{employeeNameOf(row) || '-'}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{row.employee_serial || ''}</div>
        </div>
      ),
    },
    { key: 'branch_name', header: t('hrmAudit.branchProject'), render: (row: any) => row.branch_name || '-' },
    { key: 'attendance_date', header: t('hrmAudit.attendanceDate'), render: (row: any) => (row.attendance_date ? chartDate(row.attendance_date) : '-') },
    {
      // What a correction changed: "In 08:12 → 08:00 · Out …" (older lines kept no before/after).
      key: 'change',
      header: t('hrmAudit.change'),
      render: (row: any) => (
        <span className="whitespace-normal wrap-break-word">
          {changeText(parseSnapshot(row.previous_data), parseSnapshot(row.new_data), t, statusWord) || '-'}
        </span>
      ),
    },
    { key: 'attendance_status', header: t('hrmAudit.status'), render: (row: any) => statusWord(row.attendance_status || row.approval_status) },
    { key: 'action_by_name', header: t('hrmAudit.actionBy'), render: (row: any) => row.action_by_name || row.action_by || '-' },
    { key: 'action_at', header: t('hrmAudit.actionTime'), render: (row: any) => formatDateTime(row.action_at) },
    {
      key: 'remarks',
      header: t('hrmAudit.remarks'),
      render: (row: any) => <span className="whitespace-normal wrap-break-word">{row.remarks || '-'}</span>,
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('hrmAudit.title')} />
      {attendance.loading && <Loader />}

      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3 xl:grid-cols-6">
          <InputDatePicker
            onRange={(from, to) => {
              ((date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) })))(from);
              ((date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) })))(to);
            }}
            id="date_from"
            name="date_from"
            label={t('hrmAudit.from')}
            selectedDate={dateFromString(filters.date_from)}
            setSelectedDate={(date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) }))}
            setCurrentDate={(date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) }))}
            className="w-full"
          />
          <InputDatePicker
            id="date_to"
            name="date_to"
            label={t('hrmAudit.to')}
            selectedDate={dateFromString(filters.date_to)}
            setSelectedDate={(date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) }))}
            setCurrentDate={(date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) }))}
            className="w-full"
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmAudit.branchProject')}</label>
            <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={[{ id: '', name: t('hrmAudit.allBranches') }, ...branches]}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange}
 className="w-full font-medium text-sm p-2"
            />
          </div>
          <DropdownCommon id="action" name="action" label={t('hrmAudit.action')} value={filters.action} data={actionOptions} onChange={handleChange} className="font-medium" />
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmAudit.employee')}</label>
            <EmployeeDropdownSearch
              name="employee_id"
              value={employeeOption}
              placeholder={t('hrmAudit.searchEmployee')}
              searchParams={{ branch_id: filters.branch_id || undefined }}
              onSelect={(option: any) => {
                setEmployeeOption(option);
                setFilters((prev: any) => ({ ...prev, employee_id: option?.value || '' }));
              }}
              className=""
            />
          </div>
          <InputElement
 id="search"
 name="search"
 label={t('hrmAudit.search')}
 value={filters.search}
 onChange={handleChange}
 placeholder={t('hrmAudit.searchPh')}
 className=""
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 max-sm:[&>button]:min-w-0 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-2 max-sm:[&>a]:basis-full max-sm:[&>a]:justify-center">
          <Button type="button" onClick={() => loadHistory()} className={`inline-flex items-center justify-center ${commandButtonClass}`}>
            <FiRefreshCcw className="mr-2" />
            {t('hrmAudit.load')}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEmployeeOption(null);
              const resetFilters = {
                date_from: today(),
                date_to: today(),
                branch_id: userBranchId,
                employee_id: '',
                action: '',
                search: '',
                per_page: 100,
              };
              setFilters(resetFilters);
              loadHistory(resetFilters);
            }}
            className={buttonClass('outline', 'px-5 text-sm')}
          >
            <FiSearch className="mr-2" />
            {t('hrmAudit.reset')}
          </Button>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {summary.map((item) => (
          <div key={item.label} className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3">
            <div className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-[rgb(var(--c-text))]">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{t('hrmAudit.heading')}</h3>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {t('hrmAudit.records', { count: auditHistory?.total || rows.length })}
          </span>
        </div>
        <Table columns={columns} data={rows} perPage={20} noDataMessage={t('hrmAudit.noData')} />
      </div>
    </div>
  );
};

export default AttendanceAuditHistory;
