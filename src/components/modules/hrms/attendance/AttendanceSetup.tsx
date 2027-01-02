import { buttonClass } from '../../../../theme/buttonStyles';
import { employeeNameOf } from '../../../../i18n/displayName';
import React, { useEffect, useState } from 'react';
import { FiClock, FiCreditCard, FiFileText, FiRefreshCcw, FiRepeat, FiSave, FiSun, FiUmbrella, FiUsers } from 'react-icons/fi';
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
import InputTimePicker from '../../../utils/fields/InputTimePicker';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import {
  fetchAttendanceShifts,
  fetchAttendancePolicies,
  fetchAttendanceRules,
  fetchShiftRosters,
  fetchHolidays,
  fetchLeaveTypes,
  fetchWeeklyHolidays,
  saveAttendancePolicy,
  saveAttendanceRules,
  saveAttendanceShift,
  saveShiftRoster,
  saveHoliday,
  saveLeaveType,
  saveWeeklyHoliday,
} from './attendanceSlice';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import { TAB_BAR, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';
import { confirmDialog } from '../../../utils/components/confirmDialog';
import RotationRoster from './RotationRoster';
import httpService from '../../../services/httpService';
import {
  API_ATTENDANCE_HOLIDAY_DELETE_URL,
  API_ATTENDANCE_LEAVE_TYPE_DELETE_URL,
  API_ATTENDANCE_POLICY_DELETE_URL,
  API_ATTENDANCE_SHIFT_DELETE_URL,
  API_ATTENDANCE_SHIFT_ROSTER_DELETE_URL,
  API_ATTENDANCE_WEEKLY_HOLIDAY_DELETE_URL,
} from '../../../services/apiRoutes';
import HeldPane from '../../../utils/others/HeldPane';

// Option lists take t so their words follow the screen's language.
type T = (key: string, options?: any) => string;

const tabsOf = (t: T) => [
  { key: 'shift', label: t('hrmSetup.tabShift'), icon: FiClock },
  { key: 'policy', label: t('hrmSetup.tabPolicy'), icon: FiFileText },
  { key: 'roster', label: t('hrmSetup.tabRoster'), icon: FiUsers },
  { key: 'weekly', label: t('hrmSetup.tabWeekly'), icon: FiRepeat },
  { key: 'holiday', label: t('hrmSetup.tabHoliday'), icon: FiSun },
  { key: 'leave', label: t('hrmSetup.tabLeave'), icon: FiUmbrella },
  { key: 'rules', label: t('hrmSetup.tabRules'), icon: FiCreditCard },
];

const dayOptionsOf = (t: T) => [
  { id: '', name: t('hrmSetup.selectDay') },
  { id: 0, name: t('hrmSetup.sunday') },
  { id: 1, name: t('hrmSetup.monday') },
  { id: 2, name: t('hrmSetup.tuesday') },
  { id: 3, name: t('hrmSetup.wednesday') },
  { id: 4, name: t('hrmSetup.thursday') },
  { id: 5, name: t('hrmSetup.friday') },
  { id: 6, name: t('hrmSetup.saturday') },
];

const holidayTypesOf = (t: T) => [
  { id: 'government', name: t('hrmSetup.typeGovernment') },
  { id: 'festival', name: t('hrmSetup.typeFestival') },
  { id: 'company', name: t('hrmSetup.typeCompany') },
  { id: 'optional', name: t('hrmSetup.optional') },
  { id: 'project', name: t('hrmSetup.typeProject') },
  { id: 'weekly', name: t('hrmSetup.typeWeekly') },
  { id: 'other', name: t('hrmSetup.typeOther') },
  // Not a day off: the office closed early that day, so a half day on this
  // date does not cost anybody the Attendance Bonus.
  { id: 'half_day', name: t('hrmSetup.typeHalfDay') },
  // A weekly holiday worked, and the day later given back for it.
  { id: 'general_duty', name: t('hrmSetup.typeGeneralDuty') },
  { id: 'adjusted', name: t('hrmSetup.typeAdjusted') },
];

const yesNoOf = (t: T) => [
  { id: 1, name: t('common.yes') },
  { id: 0, name: t('common.no') },
];

const employmentTypesOf = (t: T) => [
  { id: 'monthly', name: t('hrmSetup.monthlyEmployee') },
  { id: 'daily', name: t('hrmSetup.dailyLabour') },
  { id: 'shifting', name: t('hrmSetup.shiftEmployee') },
];

const rosterStatusesOf = (t: T) => [
  { id: 'scheduled', name: t('hrmSetup.scheduled') },
  { id: 'completed', name: t('hrmSetup.completed') },
  { id: 'cancelled', name: t('hrmSetup.cancelled') },
];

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

const initialShift = {
  id: '',
  name: '',
  code: '',
  branch_id: '',
  start_time: '09:00',
  end_time: '17:00',
  grace_minutes: '15',
  half_day_minutes: '240',
  minimum_work_minutes: '240',
  early_out_minutes: '60',
  late_deduction_after_count: '3',
  early_out_deduction_after_count: '3',
  is_night_shift: '0',
  night_cutoff_minutes: '',
  break_start: '',
  break_end: '',
  status: '1',
};

// Every default is what the system did before these rules existed, so a branch
// that never opens the tab is paid exactly as before.
const initialRules = {
  branch_id: '',
  ot_basis: 'total',
  ot_count_early_arrival: '1',
  ot_rounding: 'minute',
  ot_round_threshold: '30',
  ot_round_at_threshold: 'up',
  ot_holiday_all: '0',
  ot_holiday_multiplier: '1',
  // OT rate from basic (basic / hours x multiple); 'fixed' = the pay line, as before.
  ot_rate_basis: 'fixed',
  ot_hours_divisor: '208',
  ot_basic_multiple: '2',
  ot_holiday_basic_multiple: '',
  pay_late_deduction: '1',
  pay_absent_deduction: '1',
};

const otBasisOptionsOf = (t: T) => [
  { id: 'total', name: t('hrmSetup.otBasisTotal') },
  { id: 'after_shift_end', name: t('hrmSetup.otBasisAfterEnd') },
];

const roundingOptionsOf = (t: T) => [
  { id: 'minute', name: t('hrmSetup.roundMinute') },
  { id: 'half_hour', name: t('hrmSetup.roundHalfHour') },
  { id: 'hour', name: t('hrmSetup.roundHour') },
];

const roundAtOptionsOf = (t: T) => [
  { id: 'up', name: t('hrmSetup.roundUp') },
  { id: 'down', name: t('hrmSetup.roundDown') },
];

const initialWeekly = {
  id: '',
  branch_id: '',
  branch_type_id: '',
  day_of_week: '',
  is_enabled: '1',
  effective_from: '',
  effective_to: '',
  remarks: '',
};

const initialPolicy = {
  id: '',
  name: '',
  employment_type: 'monthly',
  branch_id: '',
  default_shift_id: '',
  standard_work_minutes: '480',
  minimum_work_minutes: '240',
  half_day_minutes: '240',
  grace_minutes: '15',
  early_out_minutes: '60',
  overtime_enabled: '1',
  overtime_after_minutes: '480',
  late_deduction_after_count: '3',
  early_out_deduction_after_count: '3',
  status: '1',
};

const initialRoster = {
  id: '',
  employee_id: '',
  employee_name: '',
  branch_id: '',
  shift_id: '',
  duty_date: '',
  status: 'scheduled',
  remarks: '',
};

const initialHoliday = {
  id: '',
  branch_id: '',
  branch_type_id: '',
  holiday_date: '',
  holiday_name: '',
  holiday_type: 'company',
  is_paid: '1',
  is_optional: '0',
  remarks: '',
  status: '1',
};

const initialLeaveType = {
  id: '',
  name: '',
  code: '',
  yearly_quota: '0',
  is_paid: '1',
  allow_half_day: '1',
  allow_backdated: '1',
  requires_attachment: '0',
  sort_order: '0',
  status: '1',
};

const AttendanceSetup = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const { t } = useTranslation();
  const tabs = tabsOf(t);
  const dayOptions = dayOptionsOf(t);
  const holidayTypes = holidayTypesOf(t);
  const yesNo = yesNoOf(t);
  const employmentTypes = employmentTypesOf(t);
  const rosterStatuses = rosterStatusesOf(t);
  const otBasisOptions = otBasisOptionsOf(t);
  const roundingOptions = roundingOptionsOf(t);
  const roundAtOptions = roundAtOptionsOf(t);

  const [activeTab, setActiveTab] = useState('shift');
  const [buttonLoading, setButtonLoading] = useState(false);
  const [shiftForm, setShiftForm] = useState<any>(initialShift);
  const [policyForm, setPolicyForm] = useState<any>(initialPolicy);
  const [rosterForm, setRosterForm] = useState<any>(initialRoster);
  const [weeklyForm, setWeeklyForm] = useState<any>(initialWeekly);
  const [holidayForm, setHolidayForm] = useState<any>(initialHoliday);
  const [leaveTypeForm, setLeaveTypeForm] = useState<any>(initialLeaveType);
  const [rulesForm, setRulesForm] = useState<any>(initialRules);

  // The branch list is this screen's own to load; it used to show only what
  // another screen happened to leave in the store ("All Branch" alone otherwise).
  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const branches = branchDdlData?.protectedData?.data || [];
  const branchDropdownData = [{ id: '', name: t('hrmSetup.allBranch') }, ...branches];
  const shifts = Array.isArray(attendance.shifts) ? attendance.shifts : [];
  const policies = Array.isArray(attendance.policies) ? attendance.policies : [];
  const rosters = Array.isArray(attendance.rosters) ? attendance.rosters : [];
  const weeklyHolidays = Array.isArray(attendance.weeklyHolidays) ? attendance.weeklyHolidays : [];
  const holidays = Array.isArray(attendance.holidays) ? attendance.holidays : [];
  const leaveTypes = Array.isArray(attendance.leaveTypes) ? attendance.leaveTypes : [];

  const fetchTabData = (tabKey: string) => {
    if (tabKey === 'shift') {
      dispatch(fetchAttendanceShifts());
      return;
    }

    if (tabKey === 'weekly') {
      dispatch(fetchWeeklyHolidays(weeklyForm.branch_id ? { branch_id: weeklyForm.branch_id } : {}));
      return;
    }

    if (tabKey === 'policy') {
      dispatch(fetchAttendanceShifts());
      dispatch(fetchAttendancePolicies());
      return;
    }

    if (tabKey === 'roster') {
      dispatch(fetchAttendanceShifts());
      dispatch(fetchShiftRosters(rosterForm.duty_date ? { duty_date: rosterForm.duty_date } : {}));
      return;
    }

    if (tabKey === 'holiday') {
      dispatch(fetchHolidays(holidayForm.branch_id ? { branch_id: holidayForm.branch_id } : {}));
      return;
    }

    if (tabKey === 'leave') {
      dispatch(fetchLeaveTypes());
      return;
    }

    if (tabKey === 'rules') {
      loadRules(rulesForm.branch_id);
    }
  };

  const loadRules = async (branchId: any) => {
    try {
      const data = await dispatch(fetchAttendanceRules(branchId ? { branch_id: branchId } : {})).unwrap();
      const next: any = { ...initialRules, branch_id: branchId || '' };
      Object.keys(initialRules).forEach((key) => {
        if (key !== 'branch_id' && data?.[key] !== undefined && data?.[key] !== null) next[key] = String(data[key]);
      });
      // Unset holiday multiple = normal x the old Holiday OT Rate (what the server uses), shown as a number.
      if (next.ot_holiday_basic_multiple === '') {
        next.ot_holiday_basic_multiple = String(Number(next.ot_basic_multiple || 0) * Number(next.ot_holiday_multiplier || 1));
      }
      setRulesForm(next);
    } catch (error: any) {
      toast.error(error || t('hrmSetup.failedLoadRules'));
    }
  };

  const handleChange = (setter: any) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setter((prev: any) => ({ ...prev, [name]: value }));
  };

  const payload = (form: any) =>
    Object.fromEntries(
      Object.entries(form).map(([key, value]) => [key, value === '' ? null : value]),
    );

  const refresh = () => fetchTabData(activeTab);

  const saveAndRefresh = async (action: any, data: any, reset: () => void, success: string) => {
    setButtonLoading(true);
    try {
      const response = await dispatch(action(payload(data))).unwrap();
      toast.success(response?.message || success);
      reset();
      refresh();
    } catch (error: any) {
      toast.error(error || t('hrmSetup.failedSave'));
    } finally {
      setButtonLoading(false);
    }
  };

  // Every tab: a row nothing uses yet (the API's in_use) can be deleted, behind
  // the app's own confirm; the server refuses a row in use all the same
  // (owner, 31 Dec 2026). The form is cleared when it holds the deleted row.
  const deleteRow = async (url: string, row: any, name: string, form: any, clearForm: () => void) => {
    if (!(await confirmDialog(t('hrmSetup.deleteRowQ', { name })))) return;
    setButtonLoading(true);
    try {
      await httpService.post(`${url}/${row.id}`);
      toast.success(t('hrmSetup.rowDeleted'));
      if (String(form?.id) === String(row.id)) clearForm();
      refresh();
    } catch (error: any) {
      toast.error(error?.response?.status === 422 ? t('hrmSetup.rowInUse') : error?.response?.data?.message || t('hrmSetup.failedSave'));
    } finally {
      setButtonLoading(false);
    }
  };

  /** Edit, and Delete only while nothing uses the row. */
  const rowButtons = (onEdit: () => void, row: any, onDelete: () => void) => (
    <RowActions>
      <RowAction kind="edit" onClick={onEdit} />
      {row.in_use === false && <RowAction kind="delete" onClick={onDelete} />}
    </RowActions>
  );

  const branchField = (name: string, value: any, onChange: any) => (
    <div>
      <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('hrmSetup.branch')}</label>
      <BranchDropdown
        defaultValue={value?.toString()}
        onChange={(e: any) => {
          const branchValue = e.target.value;
          const nextValue = branchValue === '' ? '' : Number(branchValue);
          onChange({
            target: {
              name,
              value: nextValue,
            },
          });

          if (activeTab === 'weekly') {
            dispatch(fetchWeeklyHolidays(nextValue ? { branch_id: nextValue } : {}));
          }

          if (activeTab === 'holiday') {
            dispatch(fetchHolidays(nextValue ? { branch_id: nextValue } : {}));
          }

          if (activeTab === 'rules') {
            loadRules(nextValue);
          }
        }}
        className="w-full font-medium text-sm p-1.5"
        branchDdl={branchDropdownData}
      />
    </div>
  );

  const renderActions = (isEdit: boolean, reset: () => void) => (
    // mt-auto: the buttons sit on the panel's bottom edge, level with the tab list.
    <div className="mt-auto flex gap-2">
      <ButtonLoading
        type="submit"
        buttonLoading={buttonLoading}
        label={isEdit ? t('hrmSetup.update') : t('common.save')}
        className={`${commandButtonClass} whitespace-nowrap`}
        icon={<FiSave className="mr-2" />}
      />
      <Button
        type="button"
        onClick={reset}
        className={`inline-flex items-center justify-center ${commandButtonClass}`}
      >
        <FiRefreshCcw className="mr-2" />
        {t('hrmSetup.reset')}
      </Button>
    </div>
  );

  const shiftColumns = [
    { key: 'name', header: t('hrmSetup.shift') },
    { key: 'start_time', header: t('hrmSetup.start') },
    { key: 'end_time', header: t('hrmSetup.end') },
    { key: 'grace_minutes', header: t('hrmSetup.grace') },
    { key: 'half_day_minutes', header: t('hrmSetup.halfDay') },
    {
      key: 'action',
      header: t('hrmSetup.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        rowButtons(
          () => setShiftForm({ ...initialShift, ...row, break_start: String(row.break_start || '').slice(0, 5), break_end: String(row.break_end || '').slice(0, 5) }),
          row,
          () => deleteRow(API_ATTENDANCE_SHIFT_DELETE_URL, row, row.name, shiftForm, () => setShiftForm(initialShift)),
        )
      ),
    },
  ];

  const policyColumns = [
    { key: 'name', header: t('hrmSetup.policy') },
    { key: 'employment_type', header: t('hrmSetup.type'), render: (row: any) => employmentTypes.find((item) => item.id === row.employment_type)?.name || row.employment_type || '-' },
    { key: 'default_shift_id', header: t('hrmSetup.defaultShift'), render: (row: any) => shifts.find((shift: any) => String(shift.id) === String(row.default_shift_id || row.shift_id))?.name || '-' },
    { key: 'standard_work_minutes', header: t('hrmSetup.standardMin') },
    { key: 'overtime_enabled', header: t('hrmSetup.ot'), render: (row: any) => (Number(row.overtime_enabled) ? t('common.yes') : t('common.no')) },
    {
      key: 'action',
      header: t('hrmSetup.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        rowButtons(
          () => setPolicyForm({ ...initialPolicy, ...row, default_shift_id: row.default_shift_id || row.shift_id || '' }),
          row,
          () => deleteRow(API_ATTENDANCE_POLICY_DELETE_URL, row, row.name, policyForm, () => setPolicyForm(initialPolicy)),
        )
      ),
    },
  ];

  const rosterColumns = [
    { key: 'duty_date', header: t('hrmSetup.dutyDate'), render: (row: any) => chartDate(row.duty_date) },
    { key: 'employee_name', header: t('hrmSetup.employee'), render: (row: any) => employeeNameOf(row) || row.employee?.name || '-' },
    { key: 'branch_id', header: t('hrmSetup.branch'), render: (row: any) => branches.find((b: any) => String(b.id) === String(row.branch_id))?.name || '-' },
    { key: 'shift_id', header: t('hrmSetup.shift'), render: (row: any) => row.shift_name || shifts.find((shift: any) => String(shift.id) === String(row.shift_id))?.name || '-' },
    { key: 'status', header: t('hrmSetup.status'), render: (row: any) => rosterStatuses.find((s) => s.id === row.status)?.name || row.status || '-' },
    {
      key: 'action',
      header: t('hrmSetup.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        rowButtons(
          () => setRosterForm({
            ...initialRoster,
            ...row,
            employee_name: row.employee_name || row.employee?.name || '',
            duty_date: String(row.duty_date || '').slice(0, 10),
          }),
          row,
          () => deleteRow(API_ATTENDANCE_SHIFT_ROSTER_DELETE_URL, row, `${employeeNameOf(row) || row.employee_name || ''} - ${chartDate(row.duty_date)}`, rosterForm, () => setRosterForm(initialRoster)),
        )
      ),
    },
  ];

  const weeklyColumns = [
    { key: 'day_of_week', header: t('hrmSetup.day'), render: (row: any) => dayOptions.find((d) => String(d.id) === String(row.day_of_week))?.name || '-' },
    { key: 'branch_id', header: t('hrmSetup.branch'), render: (row: any) => branches.find((b: any) => String(b.id) === String(row.branch_id))?.name || t('hrmSetup.allBranches') },
    { key: 'is_enabled', header: t('hrmSetup.enabled'), render: (row: any) => (Number(row.is_enabled) ? t('common.yes') : t('common.no')) },
    { key: 'remarks', header: t('hrmSetup.remarks') },
    {
      key: 'action',
      header: t('hrmSetup.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        rowButtons(
          () => setWeeklyForm({ ...initialWeekly, ...row }),
          row,
          () => deleteRow(API_ATTENDANCE_WEEKLY_HOLIDAY_DELETE_URL, row, dayOptions.find((d) => String(d.id) === String(row.day_of_week))?.name || '', weeklyForm, () => setWeeklyForm(initialWeekly)),
        )
      ),
    },
  ];

  const holidayColumns = [
    { key: 'holiday_date', header: t('hrmSetup.date'), 
      render: (row: any) => {
        const date = chartDate(row.holiday_date); 
        return date;
      }
     },
    { key: 'holiday_name', header: t('hrmSetup.holiday') },
    { key: 'holiday_type', header: t('hrmSetup.type'), render: (row: any) => holidayTypes.find((h) => h.id === row.holiday_type)?.name || row.holiday_type || '-' },
    { key: 'branch_id', header: t('hrmSetup.branch'), render: (row: any) => branches.find((b: any) => String(b.id) === String(row.branch_id))?.name || t('hrmSetup.allBranches') },
    {
      key: 'action',
      header: t('hrmSetup.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        rowButtons(
          () => setHolidayForm({ ...initialHoliday, ...row }),
          row,
          () => deleteRow(API_ATTENDANCE_HOLIDAY_DELETE_URL, row, row.holiday_name, holidayForm, () => setHolidayForm(initialHoliday)),
        )
      ),
    },
  ];

  const leaveColumns = [
    { key: 'name', header: t('hrmSetup.leaveType') },
    { key: 'code', header: t('hrmSetup.code') },
    { key: 'yearly_quota', header: t('hrmSetup.quota') },
    { key: 'is_paid', header: t('hrmSetup.paid'), render: (row: any) => (Number(row.is_paid) ? t('common.yes') : t('common.no')) },
    {
      key: 'action',
      header: t('hrmSetup.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        rowButtons(
          () => setLeaveTypeForm({ ...initialLeaveType, ...row }),
          row,
          () => deleteRow(API_ATTENDANCE_LEAVE_TYPE_DELETE_URL, row, row.name, leaveTypeForm, () => setLeaveTypeForm(initialLeaveType)),
        )
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('hrmSetup.title')} />

      <div className="flex flex-col">
        <div className={TAB_BAR}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  fetchTabData(tab.key);
                }}
                className={tabPill(activeTab === tab.key)}
              >
                <Icon className="text-base" />
                <TabLabel>{tab.label}</TabLabel>
              </button>
            );
          })}
        </div>

        <HeldPane switchKey={activeTab} className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-sm">

      {activeTab === 'shift' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveAttendanceShift, shiftForm, () => setShiftForm(initialShift), t('hrmSetup.shiftSaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputElement name="name" label={t('hrmSetup.shiftName')} value={shiftForm.name} onChange={handleChange(setShiftForm)} />
            <InputElement name="code" label={t('hrmSetup.code')} value={shiftForm.code} onChange={handleChange(setShiftForm)} />
            <InputTimePicker name="start_time" label={t('hrmSetup.startTime')} value={shiftForm.start_time} onChange={handleChange(setShiftForm)} />
            <InputTimePicker name="end_time" label={t('hrmSetup.endTime')} value={shiftForm.end_time} onChange={handleChange(setShiftForm)} />
            <InputElement name="grace_minutes" label={t('hrmSetup.graceMinutes')} type="number" value={shiftForm.grace_minutes} onChange={handleChange(setShiftForm)} />
            <InputElement name="half_day_minutes" label={t('hrmSetup.halfDayMinutes')} type="number" value={shiftForm.half_day_minutes} onChange={handleChange(setShiftForm)} />
            <InputElement name="early_out_minutes" label={t('hrmSetup.earlyOutMinutes')} type="number" value={shiftForm.early_out_minutes} onChange={handleChange(setShiftForm)} />
            <DropdownCommon id="is_night_shift" name="is_night_shift" label={t('hrmSetup.nightShift')} value={shiftForm.is_night_shift?.toString()} data={yesNo} onChange={handleChange(setShiftForm)} className="" />
            <InputElement name="night_cutoff_minutes" label={t('hrmSetup.nightCutoff')} type="number" placeholder={t('hrmSetup.off')} value={shiftForm.night_cutoff_minutes ?? ''} onChange={handleChange(setShiftForm)} />
            <InputTimePicker name="break_start" label={t('hrmSetup.breakStart')} value={shiftForm.break_start ?? ''} onChange={handleChange(setShiftForm)} />
            <InputTimePicker name="break_end" label={t('hrmSetup.breakEnd')} value={shiftForm.break_end ?? ''} onChange={handleChange(setShiftForm)} />
          </div>
          <p className="mb-3 text-xs text-slate-500">
            {t('hrmSetup.hintCutoff')}
            <br />
            {t('hrmSetup.hintBreak')}
          </p>
          {renderActions(Boolean(shiftForm.id), () => setShiftForm(initialShift))}
        </form>
      )}

      {activeTab === 'policy' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveAttendancePolicy, policyForm, () => setPolicyForm(initialPolicy), t('hrmSetup.policySaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputElement name="name" label={t('hrmSetup.policyName')} value={policyForm.name} onChange={handleChange(setPolicyForm)} />
            <DropdownCommon id="employment_type" name="employment_type" label={t('hrmSetup.employeeType')} value={policyForm.employment_type} data={employmentTypes} onChange={handleChange(setPolicyForm)} className="" />
            {branchField('branch_id', policyForm.branch_id, handleChange(setPolicyForm))}
            <DropdownCommon id="default_shift_id" name="default_shift_id" label={t('hrmSetup.defaultShift')} value={policyForm.default_shift_id?.toString()} data={[{ id: '', name: t('hrmSetup.selectShift') }, ...shifts]} onChange={handleChange(setPolicyForm)} className="" />
            <InputElement name="standard_work_minutes" label={t('hrmSetup.standardWorkMinutes')} type="number" value={policyForm.standard_work_minutes} onChange={handleChange(setPolicyForm)} />
            <InputElement name="minimum_work_minutes" label={t('hrmSetup.minimumWorkMinutes')} type="number" value={policyForm.minimum_work_minutes} onChange={handleChange(setPolicyForm)} />
            <InputElement name="half_day_minutes" label={t('hrmSetup.halfDayMinutes')} type="number" value={policyForm.half_day_minutes} onChange={handleChange(setPolicyForm)} />
            <InputElement name="grace_minutes" label={t('hrmSetup.graceMinutes')} type="number" value={policyForm.grace_minutes} onChange={handleChange(setPolicyForm)} />
            <InputElement name="early_out_minutes" label={t('hrmSetup.earlyOutMinutes')} type="number" value={policyForm.early_out_minutes} onChange={handleChange(setPolicyForm)} />
            <DropdownCommon id="overtime_enabled" name="overtime_enabled" label={t('hrmSetup.overtime')} value={policyForm.overtime_enabled?.toString()} data={yesNo} onChange={handleChange(setPolicyForm)} className="" />
            <InputElement name="overtime_after_minutes" label={t('hrmSetup.otAfterMinutes')} type="number" value={policyForm.overtime_after_minutes} onChange={handleChange(setPolicyForm)} />
            <InputElement name="late_deduction_after_count" label={t('hrmSetup.lateDeductionCount')} type="number" value={policyForm.late_deduction_after_count} onChange={handleChange(setPolicyForm)} />
            <InputElement name="early_out_deduction_after_count" label={t('hrmSetup.earlyOutDeductionCount')} type="number" value={policyForm.early_out_deduction_after_count} onChange={handleChange(setPolicyForm)} />
            <DropdownCommon id="status" name="status" label={t('hrmSetup.status')} value={policyForm.status?.toString()} data={yesNo} onChange={handleChange(setPolicyForm)} className="" />
          </div>
          {renderActions(Boolean(policyForm.id), () => setPolicyForm(initialPolicy))}
        </form>
      )}

      {activeTab === 'roster' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveShiftRoster, rosterForm, () => setRosterForm(initialRoster), t('hrmSetup.rosterSaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            <div>
              <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('hrmSetup.employee')}</label>
              <EmployeeDropdownSearch
                id="roster_employee_id"
                name="employee_id"
                placeholder={t('hrmSetup.searchEmployee')}
                value={rosterForm.employee_id ? { value: rosterForm.employee_id, label: rosterForm.employee_name || t('hrmSetup.employeeNo', { id: rosterForm.employee_id }) } : null}
                onSelect={(option: any) =>
                  setRosterForm((prev: any) => ({
                    ...prev,
                    employee_id: option?.value || '',
                    employee_name: option?.label || '',
                  }))
                }
              />
            </div>
            {branchField('branch_id', rosterForm.branch_id, handleChange(setRosterForm))}
            <DropdownCommon id="shift_id" name="shift_id" label={t('hrmSetup.shift')} value={rosterForm.shift_id?.toString()} data={[{ id: '', name: t('hrmSetup.selectShift') }, ...shifts]} onChange={handleChange(setRosterForm)} className="" />
            <InputDatePicker
              id="duty_date"
              name="duty_date"
              label={t('hrmSetup.dutyDate')}
              selectedDate={dateFromString(rosterForm.duty_date)}
              setSelectedDate={(date) => setRosterForm((prev: any) => ({ ...prev, duty_date: dateToString(date) }))}
              setCurrentDate={(date) => setRosterForm((prev: any) => ({ ...prev, duty_date: dateToString(date) }))}
              className="w-full"
            />
            <DropdownCommon id="roster_status" name="status" label={t('hrmSetup.status')} value={rosterForm.status} data={rosterStatuses} onChange={handleChange(setRosterForm)} className="" />
            <InputElement name="remarks" label={t('hrmSetup.remarks')} value={rosterForm.remarks || ''} onChange={handleChange(setRosterForm)} />
          </div>
          <div className="mt-auto flex flex-wrap justify-between gap-2">
            {renderActions(Boolean(rosterForm.id), () => setRosterForm(initialRoster))}
            <Button type="button" onClick={() => dispatch(fetchShiftRosters(rosterForm.duty_date ? { duty_date: rosterForm.duty_date } : {}))} className={commandButtonClass}>
              {t('hrmSetup.loadRoster')}
            </Button>
          </div>
        </form>
      )}
      {activeTab === 'roster' && <RotationRoster shifts={shifts} branches={branches} onDone={refresh} />}

      {activeTab === 'weekly' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveWeeklyHoliday, weeklyForm, () => setWeeklyForm(initialWeekly), t('hrmSetup.weeklySaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            {branchField('branch_id', weeklyForm.branch_id, handleChange(setWeeklyForm))}
            <InputElement name="branch_type_id" label={t('hrmSetup.branchTypeId')} value={weeklyForm.branch_type_id} onChange={handleChange(setWeeklyForm)} />
            <DropdownCommon id="day_of_week" name="day_of_week" label={t('hrmSetup.day')} value={weeklyForm.day_of_week?.toString()} data={dayOptions} onChange={handleChange(setWeeklyForm)} className="" />
            <DropdownCommon id="is_enabled" name="is_enabled" label={t('hrmSetup.enabled')} value={weeklyForm.is_enabled?.toString()} data={yesNo} onChange={handleChange(setWeeklyForm)} className="" />
            <InputDatePicker
              id="effective_from"
              name="effective_from"
              label={t('hrmSetup.effectiveFrom')}
              selectedDate={dateFromString(weeklyForm.effective_from)}
              setSelectedDate={(date) => setWeeklyForm((prev: any) => ({ ...prev, effective_from: dateToString(date) }))}
              setCurrentDate={(date) => setWeeklyForm((prev: any) => ({ ...prev, effective_from: dateToString(date) }))}
              className="w-full"
            />
            <InputDatePicker
              id="effective_to"
              name="effective_to"
              label={t('hrmSetup.effectiveTo')}
              selectedDate={dateFromString(weeklyForm.effective_to)}
              setSelectedDate={(date) => setWeeklyForm((prev: any) => ({ ...prev, effective_to: dateToString(date) }))}
              setCurrentDate={(date) => setWeeklyForm((prev: any) => ({ ...prev, effective_to: dateToString(date) }))}
              className="w-full"
            />
            <InputElement name="remarks" label={t('hrmSetup.remarks')} value={weeklyForm.remarks || ''} onChange={handleChange(setWeeklyForm)} />
          </div>
          {renderActions(Boolean(weeklyForm.id), () => setWeeklyForm(initialWeekly))}
        </form>
      )}

      {activeTab === 'holiday' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveHoliday, holidayForm, () => setHolidayForm(initialHoliday), t('hrmSetup.holidaySaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            {branchField('branch_id', holidayForm.branch_id, handleChange(setHolidayForm))}
            <InputElement name="branch_type_id" label={t('hrmSetup.branchTypeId')} value={holidayForm.branch_type_id} onChange={handleChange(setHolidayForm)} />
            <InputDatePicker
              id="holiday_date"
              name="holiday_date"
              label={t('hrmSetup.holidayDate')}
              selectedDate={dateFromString(holidayForm.holiday_date)}
              setSelectedDate={(date) => setHolidayForm((prev: any) => ({ ...prev, holiday_date: dateToString(date) }))}
              setCurrentDate={(date) => setHolidayForm((prev: any) => ({ ...prev, holiday_date: dateToString(date) }))}
              className="w-full"
            />
            <InputElement name="holiday_name" label={t('hrmSetup.holidayName')} value={holidayForm.holiday_name} onChange={handleChange(setHolidayForm)} />
            <DropdownCommon id="holiday_type" name="holiday_type" label={t('hrmSetup.holidayType')} value={holidayForm.holiday_type} data={holidayTypes} onChange={handleChange(setHolidayForm)} className="" />
            <DropdownCommon id="is_paid" name="is_paid" label={t('hrmSetup.paid')} value={holidayForm.is_paid?.toString()} data={yesNo} onChange={handleChange(setHolidayForm)} className="" />
            <DropdownCommon id="is_optional" name="is_optional" label={t('hrmSetup.optional')} value={holidayForm.is_optional?.toString()} data={yesNo} onChange={handleChange(setHolidayForm)} className="" />
            <InputElement name="remarks" label={t('hrmSetup.remarks')} value={holidayForm.remarks || ''} onChange={handleChange(setHolidayForm)} />
          </div>
          {renderActions(Boolean(holidayForm.id), () => setHolidayForm(initialHoliday))}
        </form>
      )}

      {activeTab === 'rules' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveAttendanceRules, rulesForm, () => undefined, t('hrmSetup.rulesSaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            {branchField('branch_id', rulesForm.branch_id, handleChange(setRulesForm))}
            <DropdownCommon id="ot_basis" name="ot_basis" label={t('hrmSetup.overtimeCounted')} value={rulesForm.ot_basis} data={otBasisOptions} onChange={handleChange(setRulesForm)} className="" />
            <DropdownCommon id="ot_count_early_arrival" name="ot_count_early_arrival" label={t('hrmSetup.earlyArrivalOt')} value={rulesForm.ot_count_early_arrival} data={yesNo} onChange={handleChange(setRulesForm)} className="" />
            <DropdownCommon id="ot_rounding" name="ot_rounding" label={t('hrmSetup.otRounding')} value={rulesForm.ot_rounding} data={roundingOptions} onChange={handleChange(setRulesForm)} className="" />
            <InputElement name="ot_round_threshold" label={t('hrmSetup.roundUpAfter')} type="number" value={rulesForm.ot_round_threshold} onChange={handleChange(setRulesForm)} />
            <DropdownCommon id="ot_round_at_threshold" name="ot_round_at_threshold" label={t('hrmSetup.exactlyAtThreshold')} value={rulesForm.ot_round_at_threshold} data={roundAtOptions} onChange={handleChange(setRulesForm)} className="" />
            <DropdownCommon id="ot_holiday_all" name="ot_holiday_all" label={t('hrmSetup.holidayAllOt')} value={rulesForm.ot_holiday_all} data={yesNo} onChange={handleChange(setRulesForm)} className="" />
            <DropdownCommon id="ot_rate_basis" name="ot_rate_basis" label={t('hrmSetup.otRateBasis')} value={rulesForm.ot_rate_basis} data={[{ id: 'fixed', name: t('hrmSetup.otRateFixed') }, { id: 'basic', name: t('hrmSetup.otRateBasic') }]} onChange={handleChange(setRulesForm)} className="" />
            {rulesForm.ot_rate_basis === 'basic' ? (
              <>
                <InputElement name="ot_hours_divisor" label={t('hrmSetup.otHoursDivisor')} type="number" value={rulesForm.ot_hours_divisor} onChange={handleChange(setRulesForm)} />
                <InputElement name="ot_basic_multiple" label={t('hrmSetup.otBasicMultiple')} type="number" value={rulesForm.ot_basic_multiple} onChange={handleChange(setRulesForm)} />
                <InputElement name="ot_holiday_basic_multiple" label={t('hrmSetup.otHolidayBasicMultiple')} type="number" value={rulesForm.ot_holiday_basic_multiple} onChange={handleChange(setRulesForm)} />
              </>
            ) : (
              <InputElement name="ot_holiday_multiplier" label={t('hrmSetup.holidayOtRate')} type="number" value={rulesForm.ot_holiday_multiplier} onChange={handleChange(setRulesForm)} />
            )}
            <DropdownCommon id="pay_late_deduction" name="pay_late_deduction" label={t('hrmSetup.deductLate')} value={rulesForm.pay_late_deduction} data={yesNo} onChange={handleChange(setRulesForm)} className="" />
            <DropdownCommon id="pay_absent_deduction" name="pay_absent_deduction" label={t('hrmSetup.deductAbsence')} value={rulesForm.pay_absent_deduction} data={yesNo} onChange={handleChange(setRulesForm)} className="" />
          </div>
          <ul className="mb-3 list-disc pl-5 text-xs text-slate-500">
            <li>{t('hrmSetup.rulesHint1')}</li>
            <li>{t('hrmSetup.rulesHint2')}</li>
            <li>{t('hrmSetup.rulesHint3')}</li>
            {rulesForm.ot_rate_basis === 'basic' && (
              <li>{t('hrmSetup.otBasicHint', {
                divisor: rulesForm.ot_hours_divisor || 0,
                normal: rulesForm.ot_basic_multiple || 0,
                holiday: rulesForm.ot_holiday_basic_multiple || 0,
                hour: (10400 / (Number(rulesForm.ot_hours_divisor) || 1)).toFixed(2),
                normalRate: ((10400 / (Number(rulesForm.ot_hours_divisor) || 1)) * Number(rulesForm.ot_basic_multiple || 0)).toFixed(2),
                holidayRate: ((10400 / (Number(rulesForm.ot_hours_divisor) || 1)) * Number(rulesForm.ot_holiday_basic_multiple || 0)).toFixed(2),
              })}</li>
            )}
          </ul>
          <div className="mt-auto">
            <ButtonLoading
              type="submit"
              buttonLoading={buttonLoading}
              label={t('hrmSetup.saveRules')}
              className={`${commandButtonClass} whitespace-nowrap`}
              icon={<FiSave className="mr-2" />}
            />
          </div>
        </form>
      )}

      {activeTab === 'leave' && (
        <form className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveAndRefresh(saveLeaveType, leaveTypeForm, () => setLeaveTypeForm(initialLeaveType), t('hrmSetup.leaveTypeSaved'));
          }}
        >
          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputElement name="name" label={t('hrmSetup.leaveType')} value={leaveTypeForm.name} onChange={handleChange(setLeaveTypeForm)} />
            <InputElement name="code" label={t('hrmSetup.code')} value={leaveTypeForm.code} onChange={handleChange(setLeaveTypeForm)} />
            <InputElement name="yearly_quota" label={t('hrmSetup.yearlyQuota')} type="number" value={leaveTypeForm.yearly_quota} onChange={handleChange(setLeaveTypeForm)} />
            <InputElement name="sort_order" label={t('hrmSetup.sortOrder')} type="number" value={leaveTypeForm.sort_order} onChange={handleChange(setLeaveTypeForm)} />
            <DropdownCommon id="is_paid" name="is_paid" label={t('hrmSetup.paid')} value={leaveTypeForm.is_paid?.toString()} data={yesNo} onChange={handleChange(setLeaveTypeForm)} className="" />
            <DropdownCommon id="allow_half_day" name="allow_half_day" label={t('hrmSetup.allowHalfDay')} value={leaveTypeForm.allow_half_day?.toString()} data={yesNo} onChange={handleChange(setLeaveTypeForm)} className="" />
            <DropdownCommon id="allow_backdated" name="allow_backdated" label={t('hrmSetup.allowBackdated')} value={leaveTypeForm.allow_backdated?.toString()} data={yesNo} onChange={handleChange(setLeaveTypeForm)} className="" />
            <DropdownCommon id="requires_attachment" name="requires_attachment" label={t('hrmSetup.attachment')} value={leaveTypeForm.requires_attachment?.toString()} data={yesNo} onChange={handleChange(setLeaveTypeForm)} className="" />
          </div>
          {renderActions(Boolean(leaveTypeForm.id), () => setLeaveTypeForm(initialLeaveType))}
        </form>
      )}
        </div>
        </HeldPane>
      </div>

      {/* The list under the form switches with it, held the same way; the
          loader sits inside, so it waits for the list. */}
      <HeldPane switchKey={activeTab} bar={false}>
      {attendance.loading && <Loader />}
      <div className="mt-4 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm">
        {activeTab === 'shift' && <Table columns={shiftColumns} data={shifts} />}
        {activeTab === 'policy' && <Table columns={policyColumns} data={policies} />}
        {activeTab === 'roster' && <Table columns={rosterColumns} data={rosters} />}
        {activeTab === 'weekly' && <Table columns={weeklyColumns} data={weeklyHolidays} />}
        {activeTab === 'holiday' && <Table columns={holidayColumns} data={holidays} />}
        {activeTab === 'leave' && <Table columns={leaveColumns} data={leaveTypes} />}
      </div>
      </HeldPane>
    </div>
  );
};

export default AttendanceSetup;
