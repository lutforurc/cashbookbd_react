import React, { useEffect, useMemo, useRef, useState } from 'react';
import { branchNameOf, employeeNameOf } from '../../../../i18n/displayName';
import { TABLE_FOOT, TABLE_HEAD, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { FiRefreshCcw } from 'react-icons/fi';
import { RiFileExcel2Line } from 'react-icons/ri';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { excelFileSlug, exportExcel } from '../../../utils/utils-functions/exportExcel';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputDatePicker from '../../../utils/fields/DatePicker';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { fetchEmployees } from '../employee/employeeSlice';
import { fetchAttendanceReport, fetchAttendanceShifts, fetchLeaveApplications } from './attendanceSlice';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import OvertimeReportMatrix from './OvertimeReportMatrix';
import StateIcon from './StateIcon';
import OvertimeReportPrint from './OvertimeReportPrint';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { localDate } from '../localDate';
import i18n from '../../../../i18n';

const today = () => localDate();
const commandButtonClass = buttonClass('default', 'min-w-25 px-5 text-sm');
const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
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

const statusOptions = [
  { id: '', name: 'All Status' },
  { id: 'present', name: 'Present' },
  { id: 'absent', name: 'Absent' },
  { id: 'half_day', name: 'Half Day' },
  { id: 'leave', name: 'Leave' },
  { id: 'holiday', name: 'Holiday' },
  { id: 'weekly_holiday', name: 'Weekly Holiday' },
  { id: 'late', name: 'Late' },
  { id: 'early_out', name: 'Early Out' },
  { id: 'pending', name: 'Pending' },
];

const approvalOptions = [
  { id: '', name: 'All Approval' },
  { id: 'pending', name: 'Pending' },
  { id: 'approved', name: 'Approved' },
  { id: 'rejected', name: 'Rejected' },
];

const timeOnly = (value: any) => (value ? String(value).slice(11, 16) : '-');
const normalizeStatus = (value?: string) => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || '-';
const safeRows = (value: any) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.data?.data)) return value.data.data;
  if (Array.isArray(value?.data?.data?.data)) return value.data.data.data;
  return [];
};

const parseLocalDate = (value?: string | null) => {
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const dateRange = (from?: string, to?: string) => {
  const start = parseLocalDate(from);
  const end = parseLocalDate(to);
  if (!start || !end || start > end) return [];

  const dates = [];
  const current = new Date(start);
  while (current <= end && dates.length < 62) {
    dates.push(formatLocalDate(current));
    current.setDate(current.getDate() + 1);
  }

  return dates;
};

const getEmployeeId = (row: any) => String(row?.employee_id || row?.id || row?.employee_serial || row?.employee_name || row?.name || '');
// The employee list sends employee_id as a hashed string and the real number
// as id, while attendance and leave rows carry the number as employee_id. Read
// a list entry by id first, or it never matches anyone's attendance.
const employeeListId = (employee: any) => String(employee?.id || getEmployeeId(employee));
// An employee's own shift, as the API falls back to it for a day with no entry.
const employeeShiftId = (employee: any) => String(employee?.default_shift_id || employee?.attendance_shift_id || '');

type GroupBy = '' | 'shift' | 'employment_type';

const emptyGroup = () => ({
  employees: new Set<string>(),
  present: 0,
  late: 0,
  early_out: 0,
  half_day: 0,
  absent: 0,
  leave: 0,
  holiday: 0,
  overtime_minutes: 0,
});
const isActiveEmployee = (row: any) => {
  const status = String(row?.status ?? row?.employee_status ?? row?.status_name ?? '').toLowerCase();
  return status === '' || status === '1' || status === 'active';
};
const branchNameFromId = (branches: any[], branchId: any) => branches.find((branch) => String(branch.id) === String(branchId))?.name || '-';
const formatOtHours = (minutes: number | string) => (Number(minutes || 0) / 60).toFixed(2);
// 505 -> "8h 25m" / "8 ঘ 25 মি" in the screen's language; blank or non-numeric stays "-".
const formatWorkTime = (minutes: any) => {
  const total = Math.round(Number(minutes));
  if (!minutes || !Number.isFinite(total) || total <= 0) return '-';
  return i18n.t('hrmAttReport.workTimeHm', { h: Math.floor(total / 60), m: total % 60 });
};

const cardTone = (label: string) => {
  const map: Record<string, { bar: string; value: string; dot: string }> = {
    'Active Employee': { bar: 'bg-indigo-500', value: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-500' },
    'Attendance Entry': { bar: 'bg-sky-500', value: 'text-sky-600 dark:text-sky-400', dot: 'bg-sky-500' },
    'Absent/Missing': { bar: 'bg-rose-500', value: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500' },
    Present: { bar: 'bg-emerald-500', value: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
    'Half Day': { bar: 'bg-blue-500', value: 'text-blue-600 dark:text-blue-400', dot: 'bg-blue-500' },
    Leave: { bar: 'bg-violet-500', value: 'text-violet-600 dark:text-violet-400', dot: 'bg-violet-500' },
    Late: { bar: 'bg-amber-500', value: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
    'Late Deduction Days': { bar: 'bg-amber-500', value: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
    'Early Out': { bar: 'bg-orange-500', value: 'text-orange-600 dark:text-orange-400', dot: 'bg-orange-500' },
    'Early Out Deduction Days': { bar: 'bg-orange-500', value: 'text-orange-600 dark:text-orange-400', dot: 'bg-orange-500' },
    'OT Hr.': { bar: 'bg-teal-500', value: 'text-teal-600 dark:text-teal-400', dot: 'bg-teal-500' },
    'OT Amount': { bar: 'bg-teal-500', value: 'text-teal-600 dark:text-teal-400', dot: 'bg-teal-500' },
    'Pending Approval': { bar: 'bg-amber-500', value: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
    Approved: { bar: 'bg-emerald-500', value: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Rejected: { bar: 'bg-rose-500', value: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500' },
  };
  return map[label] || { bar: 'bg-slate-400', value: 'text-slate-900 dark:text-[rgb(var(--c-text))]', dot: 'bg-slate-400' };
};

type AttendanceReportProps = {
  user: any;
  reportTitle?: string;
  defaultStatus?: string;
  reportType?: 'daily' | 'absent' | 'late' | 'early_out' | 'overtime';
  // Off when a wrapper (Attendance Alerts) already draws the title.
  showTitle?: boolean;
};

const AttendanceReport = ({
  user,
  reportTitle: reportTitleProp,
  defaultStatus = '',
  reportType = 'daily',
  showTitle = true,
}: AttendanceReportProps) => {
  const { t } = useTranslation();
  // English titles handed in by the routes are shown in the screen's language.
  const titleKeys: Record<string, string> = {
    'Daily Attendance Report': 'hrmAttReport.dailyTitle',
    'Overtime Report': 'hrmAttReport.overtimeTitle',
  };
  const reportTitle = reportTitleProp
    ? (titleKeys[reportTitleProp] ? t(titleKeys[reportTitleProp]) : reportTitleProp)
    : t('hrmAttReport.dailyTitle');
  // A stored status (present, half_day...) as words in the screen's language.
  const statusText = (value?: string) =>
    value ? t(`hrmAttReport.status_${value}`, { defaultValue: normalizeStatus(value) }) : '-';
  const dispatch = useDispatch<any>();
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const employeeState = useSelector((state: any) => state.employees);
  const overtimePrintRef = useRef<HTMLDivElement>(null);
  const branches = branchDdlData?.protectedData?.data || [];
  const report = attendance.report || {};
  const rows = Array.isArray(report.rows) ? report.rows : [];
  const leaveApplications = Array.isArray(attendance.leaveApplications) ? attendance.leaveApplications : [];
  const employees = safeRows(employeeState?.employees?.data || employeeState?.employees);
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';
  const isDaily = reportType === 'daily';
  const shifts = safeRows(attendance.shifts);

  const [filters, setFilters] = useState<any>({
    date_from: today(),
    date_to: today(),
    branch_id: userBranchId,
    status: defaultStatus,
    approval_status: '',
    shift_id: '',
    employment_type: '',
  });
  const [groupBy, setGroupBy] = useState<GroupBy>('');

  const shiftOptions = useMemo(
    () => [
      { id: '', name: t('attendanceReport.allShifts') },
      ...shifts.map((shift: any) => ({ id: String(shift.id), name: shift.name || `#${shift.id}` })),
    ],
    [shifts, t],
  );
  const typeLabel = (type?: string) => {
    if (type === 'monthly') return t('attendanceReport.monthly');
    if (type === 'daily') return t('attendanceReport.daily');
    if (type === 'shifting') return t('attendanceReport.shifting');
    return t('attendanceReport.notSet');
  };
  const employmentTypeOptions = [
    { id: '', name: t('attendanceReport.allTypes') },
    { id: 'monthly', name: typeLabel('monthly') },
    { id: 'daily', name: typeLabel('daily') },
    { id: 'shifting', name: typeLabel('shifting') },
  ];
  const groupByOptions = [
    { id: '', name: t('attendanceReport.groupNone') },
    { id: 'shift', name: t('attendanceReport.shift') },
    { id: 'employment_type', name: t('attendanceReport.employeeType') },
  ];
  const shiftNameFromId = (shiftId: any) =>
    shifts.find((shift: any) => String(shift.id) === String(shiftId))?.name || '';
  const [overtimeRowsPerPage, setOvertimeRowsPerPage] = useState('0');
  const [overtimePrintFontSize, setOvertimePrintFontSize] = useState('12');

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    if (isDaily) dispatch(fetchAttendanceShifts({ per_page: 500 }));
  }, [dispatch, isDaily]);

  // The status filter is applied on the screen (displayRows), never sent: the
  // "absent" rows are made up for every employee-day with no row, so the screen
  // must see every real row. Asking the API for status=absent alone turned
  // everybody who was present into a made-up absent row.
  const reportParams = ({ status: _status, ...rest }: any) => ({
    ...rest,
    ...(reportType === 'overtime' ? { overtime_eligible: 1, overtime_only: 1 } : {}),
  });

  const fetchSupportingData = (currentFilters: any) => {
    dispatch(fetchEmployees({
      page: 1,
      per_page: 1000,
      branch_id: currentFilters.branch_id ? Number(currentFilters.branch_id) : undefined,
    }));
    dispatch(fetchLeaveApplications({
      branch_id: currentFilters.branch_id,
      date_from: currentFilters.date_from,
      date_to: currentFilters.date_to,
      approval_status: 'approved',
    }));
  };

  useEffect(() => {
    const nextFilters = {
      date_from: today(),
      date_to: today(),
      branch_id: userBranchId,
      status: defaultStatus,
      approval_status: '',
      shift_id: '',
      employment_type: '',
    };

    setFilters((prev: any) => ({
      ...prev,
      branch_id: prev.branch_id || userBranchId,
    }));
    dispatch(fetchAttendanceReport(reportParams(nextFilters)));
    fetchSupportingData(nextFilters);
  }, [defaultStatus, dispatch, userBranchId]);

  const handleChange = (setter: any) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setter((prev: any) => ({ ...prev, [name]: value }));
  };

  const loadReport = () => {
    dispatch(fetchAttendanceReport(reportParams(filters)));
    fetchSupportingData(filters);
  };

  const displayRows = useMemo(() => {
    const dates = dateRange(filters.date_from, filters.date_to);
    const attendanceKeySet = new Set(
      rows.map((row: any) => `${getEmployeeId(row)}-${String(row.attendance_date || '').slice(0, 10)}`),
    );

    // No made-up absence on a day nobody works or could have worked: a
    // holiday, a weekly holiday in force that date, a day not yet lived, or a
    // day before the employee joined.
    const holidayDates = new Set(Object.keys(report.holidays?.dates || {}));
    const weeklyDates = Array.isArray(report.holidays?.weekly_dates) ? new Set<string>(report.holidays.weekly_dates) : null;
    const weeklyDays: number[] = Array.isArray(report.holidays?.weekly_days) ? report.holidays.weekly_days.map(Number) : [];
    const isWeeklyHoliday = (date: string) => (weeklyDates
      ? weeklyDates.has(date)
      : weeklyDays.includes(parseLocalDate(date)?.getDay() ?? -1));
    const localToday = formatLocalDate(new Date());
    const workDates = dates.filter((date) => date <= localToday && !holidayDates.has(date) && !isWeeklyHoliday(date));

    const approvedLeaves = leaveApplications.filter((leave: any) => leave.approval_status === 'approved');
    const generatedRows = employees
      .filter(isActiveEmployee)
      .filter((employee: any) => !filters.branch_id || String(employee.project_id ?? employee.branch_id) === String(filters.branch_id))
      // The API already narrowed the real rows; the made-up "absent" rows have
      // to be narrowed the same way, or a Daily Labour report fills up with
      // monthly staff marked absent.
      .filter((employee: any) => !filters.employment_type || String(employee.employment_type || 'monthly') === filters.employment_type)
      .filter((employee: any) => !filters.shift_id || employeeShiftId(employee) === String(filters.shift_id))
      .flatMap((employee: any) => workDates.map((attendanceDate) => {
        const employeeId = employeeListId(employee);
        if (!employeeId || attendanceKeySet.has(`${employeeId}-${attendanceDate}`)) return null;
        // joning_dt is Y-m-d on some databases and DD/MM/YYYY on others: compare as Y-m-d.
        const rawJoined = String(employee.joning_dt || '').slice(0, 10);
        const dmy = rawJoined.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
        const joined = dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(rawJoined) ? rawJoined : '';
        if (joined && attendanceDate < joined) return null;

        const leave = approvedLeaves.find((item: any) => {
          const leaveEmployeeId = getEmployeeId(item);
          const fromDate = String(item.from_date || '').slice(0, 10);
          const toDate = String(item.to_date || '').slice(0, 10);
          return leaveEmployeeId === employeeId && fromDate <= attendanceDate && toDate >= attendanceDate;
        });

        return {
          id: `generated-${employeeId}-${attendanceDate}`,
          attendance_date: attendanceDate,
          employee_id: employee.id || employee.employee_id,
          employee_serial: employee.employee_serial || employee.serial_no || employee.id,
          employee_name: employee.employee_name || employee.name,
          // A made-up absent row is built from the employee list, so its Bangla
          // name comes from there too (owner, 31 Dec 2026).
          employee_name_local: employee.employee_name_local || employee.name_local || employee.bangla || null,
          branch_id: employee.project_id ?? employee.branch_id,
          branch_name: employee.branch_name || branchNameFromId(branches, employee.project_id ?? employee.branch_id),
          branch_name_local: employee.branch_name_local || employee.branch?.name_local
            || branches.find((branch: any) => String(branch.id) === String(employee.project_id ?? employee.branch_id))?.name_local || null,
          employment_type: employee.employment_type || 'monthly',
          shift_id: employeeShiftId(employee) || null,
          shift_name: employee.shift_name || shiftNameFromId(employeeShiftId(employee)) || '-',
          in_time: null,
          out_time: null,
          work_minutes: '-',
          status: leave ? 'leave' : 'absent',
          approval_status: leave ? 'approved' : '-',
          remarks: leave?.reason || '',
          generated_status: true,
        };
      }))
      .filter(Boolean);

    return [...rows, ...(reportType === 'overtime' ? [] : generatedRows)]
      .filter((row: any) => !filters.status || row.status === filters.status)
      .filter((row: any) => !filters.approval_status || row.approval_status === filters.approval_status)
      .sort((a: any, b: any) => {
        const dateCompare = String(a.attendance_date || '').localeCompare(String(b.attendance_date || ''));
        if (dateCompare !== 0) return dateCompare;
        const serialA = Number(a.employee_serial);
        const serialB = Number(b.employee_serial);
        if (!Number.isNaN(serialA) && !Number.isNaN(serialB)) return serialA - serialB;
        return String(a.employee_name || '').localeCompare(String(b.employee_name || ''));
      });
  }, [branches, employees, filters.approval_status, filters.branch_id, filters.date_from, filters.date_to, filters.employment_type, filters.shift_id, filters.status, leaveApplications, report.holidays, reportType, rows, shifts]);

  // §31.2: the list's own rows added up per shift or per employment type --
  // the same rows the table shows, so the two can never disagree.
  const groupTotals = useMemo(() => {
    if (!isDaily || !groupBy) return [];

    const groups = new Map<string, { key: string; label: string; totals: ReturnType<typeof emptyGroup> }>();

    displayRows.forEach((row: any) => {
      const key = groupBy === 'shift'
        ? String(row.shift_id || '')
        : String(row.employment_type || '');
      const label = groupBy === 'shift'
        ? (key ? shiftNameFromId(key) || row.shift_name || `#${key}` : t('attendanceReport.noShift'))
        : typeLabel(row.employment_type);

      if (!groups.has(key)) groups.set(key, { key, label, totals: emptyGroup() });
      const totals = groups.get(key)!.totals;

      totals.employees.add(String(row.employee_id || row.employee_name || ''));
      const status = String(row.status || '');
      if (status === 'present' || status === 'pending') totals.present += 1;
      else if (status === 'late') totals.late += 1;
      else if (status === 'early_out') totals.early_out += 1;
      else if (status === 'half_day') totals.half_day += 1;
      else if (status === 'absent') totals.absent += 1;
      else if (status === 'leave') totals.leave += 1;
      else if (status === 'holiday' || status === 'weekly_holiday') totals.holiday += 1;
      totals.overtime_minutes += Number(row.overtime_minutes || 0);
    });

    // Named groups first in name order; "no shift" / "not set" last.
    return Array.from(groups.values()).sort((a, b) => {
      if (!a.key !== !b.key) return a.key ? -1 : 1;
      return a.label.localeCompare(b.label);
    });
  }, [displayRows, groupBy, isDaily, shifts, t]);

  const groupTotalRow = useMemo(() => groupTotals.reduce((sum, group) => {
    group.totals.employees.forEach((id) => sum.employees.add(id));
    (['present', 'late', 'early_out', 'half_day', 'absent', 'leave', 'holiday', 'overtime_minutes'] as const)
      .forEach((field) => { sum[field] += group.totals[field]; });
    return sum;
  }, emptyGroup()), [groupTotals]);

  const groupColumnHeaders = [
    groupBy === 'shift' ? t('attendanceReport.shift') : t('attendanceReport.employeeType'),
    t('attendanceReport.employees'),
    t('attendanceReport.present'),
    t('attendanceReport.late'),
    t('attendanceReport.earlyOut'),
    t('attendanceReport.halfDay'),
    t('attendanceReport.absent'),
    t('attendanceReport.leave'),
    t('attendanceReport.holiday'),
    t('attendanceReport.otHours'),
  ];
  const groupCells = (totals: ReturnType<typeof emptyGroup>) => [
    totals.employees.size,
    totals.present,
    totals.late,
    totals.early_out,
    totals.half_day,
    totals.absent,
    totals.leave,
    totals.holiday,
    Number(formatOtHours(totals.overtime_minutes)),
  ];

  const summary = useMemo(() => displayRows.reduce((total: any, row: any) => {
    const status = row.status || 'unknown';
    total.total_entries += row.generated_status ? 0 : 1;
    total[status] = (total[status] || 0) + 1;
    if (row.approval_status === 'pending') total.pending_approval += 1;
    if (row.approval_status === 'approved') total.approved += 1;
    if (row.approval_status === 'rejected') total.rejected += 1;
    total.overtime_minutes += Number(row.overtime_minutes || 0);
    total.overtime_amount += Number(row.overtime_amount || 0);
    return total;
  }, {
    active_employees: employees.filter(isActiveEmployee).length || report.summary?.active_employees || 0,
    total_entries: 0,
    present: 0,
    absent: 0,
    half_day: 0,
    leave: 0,
    late: 0,
    pending_approval: 0,
    approved: 0,
    rejected: 0,
    overtime_minutes: 0,
	    overtime_amount: 0,
	  }), [displayRows, employees, report.summary?.active_employees]);

  const overtimeDates = useMemo(
    () => dateRange(filters.date_from, filters.date_to),
    [filters.date_from, filters.date_to],
  );

  const overtimeMatrixRows = useMemo(() => {
    const employeeMap = new Map<string, any>();

    displayRows.forEach((row: any) => {
      const employeeId = getEmployeeId(row);
      if (!employeeId) return;

      if (!employeeMap.has(employeeId)) {
        employeeMap.set(employeeId, {
          employee_id: employeeId,
          employee_serial: row.employee_serial,
          employee_name: row.employee_name || row.name || '-',
          dates: {},
        });
      }

      const attendanceDate = String(row.attendance_date || '').slice(0, 10);
      if (!attendanceDate) return;

      const currentHours = Number(employeeMap.get(employeeId).dates[attendanceDate] || 0);
      employeeMap.get(employeeId).dates[attendanceDate] = currentHours + (Number(row.overtime_minutes || 0) / 60);
    });

    return Array.from(employeeMap.values()).sort((a, b) => {
      const serialA = Number(a.employee_serial);
      const serialB = Number(b.employee_serial);
      if (!Number.isNaN(serialA) && !Number.isNaN(serialB)) return serialA - serialB;
      return String(a.employee_name || '').localeCompare(String(b.employee_name || ''));
    });
  }, [displayRows]);

  const overtimeDayTotals = useMemo(
    () => overtimeDates.map((date) =>
      overtimeMatrixRows.reduce((total, employee) => total + Number(employee.dates[date] || 0), 0),
    ),
    [overtimeDates, overtimeMatrixRows],
  );

  const overtimeGrandTotal = useMemo(
    () => overtimeDayTotals.reduce((total, dayTotal) => total + dayTotal, 0),
    [overtimeDayTotals],
  );

  const overtimeMatrixTitle = useMemo(() => {
    const start = parseLocalDate(filters.date_from);
    const end = parseLocalDate(filters.date_to);
    if (!start || !end) return t('hrmAttReport.overtimeTitle');

    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      return t('hrmAttReport.overtimeMonth', { month: t(`uiLabel.${monthNames[start.getMonth()]}`), year: start.getFullYear() });
    }

    return t('hrmAttReport.overtimeRange', { from: filters.date_from, to: filters.date_to });
  }, [filters.date_from, filters.date_to, t]);

  const handleOvertimePrint = useReactToPrint({
    contentRef: overtimePrintRef,
    documentTitle: overtimeMatrixTitle,
  });

  const cards = [
    { label: 'Active Employee', text: t('hrmAttReport.activeEmployee'), value: summary.active_employees || 0 },
    { label: 'Attendance Entry', text: t('uiLabel.Attendance Entry'), value: summary.total_entries || 0 },
    { label: 'Absent/Missing', text: t('hrmAttReport.absentMissing'), value: summary.absent || 0 },
    { label: 'Present', text: t('attendanceReport.present'), value: summary.present || 0 },
    { label: 'Half Day', text: t('attendanceReport.halfDay'), value: summary.half_day || 0 },
    { label: 'Leave', text: t('attendanceReport.leave'), value: summary.leave || 0 },
    { label: 'Late', text: t('attendanceReport.late'), value: summary.late || 0 },
    ...(reportType === 'late'
      ? [{ label: 'Late Deduction Days', text: t('hrmAttReport.lateDeductionDays'), value: Math.floor(Number(summary.late || 0) / 3) }]
      : []),
    { label: 'Early Out', text: t('attendanceReport.earlyOut'), value: summary.early_out || 0 },
    ...(reportType === 'early_out'
      ? [{ label: 'Early Out Deduction Days', text: t('hrmAttReport.earlyOutDeductionDays'), value: Math.floor(Number(summary.early_out || 0) / 3) }]
      : []),
    ...(reportType === 'overtime'
      ? [
          { label: 'OT Hr.', text: t('attendanceReport.otHours'), value: formatOtHours(summary.overtime_minutes || 0) },
          { label: 'OT Amount', text: t('uiLabel.OT Amount'), value: Number(summary.overtime_amount || 0).toLocaleString() },
        ]
      : []),
    { label: 'Pending Approval', text: t('hrmAttReport.pendingApproval'), value: summary.pending_approval || 0 },
    { label: 'Approved', text: t('uiLabel.Approved'), value: summary.approved || 0 },
    { label: 'Rejected', text: t('uiLabel.Rejected'), value: summary.rejected || 0 },
  ];

  const columns = [
    {
      key: 'serial_no',
      header: t('hrmAttReport.slNo'),
      // Number-only columns narrow; names take the rest (owner, 31 Dec 2026).
      width: 56,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => index + 1,
    },
    { key: 'attendance_date', header: t('uiLabel.Date'), width: 115, render: (row: any) => chartDate(row.attendance_date) },
    { key: 'employee_serial', header: t('uiLabel.ID'), width: 70, headerClass: 'text-center', cellClass: 'text-center' },
    { key: 'employee_name', header: t('uiLabel.Employee'), render: (row: any) => employeeNameOf(row) || '-' },
    { key: 'branch_name', header: t('uiLabel.Branch'), render: (row: any) => branchNameOf(row) || '-' },
    { key: 'shift_name', header: t('attendanceReport.shift'), render: (row: any) => row.shift_name || '-' },
    { key: 'in_time', header: t('hrmAttReport.in'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => timeOnly(row.in_time) },
    { key: 'out_time', header: t('hrmAttReport.out'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => timeOnly(row.out_time) },
    { key: 'work_minutes', header: t('hrmAttReport.hour'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => formatWorkTime(row.work_minutes) },
    ...(reportType === 'overtime'
      ? [
          { key: 'overtime_minutes', header: t('attendanceReport.otHours'), width: 90, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => formatOtHours(row.overtime_minutes || 0) },
          { key: 'overtime_amount', header: t('uiLabel.OT Amount'), width: 110, headerClass: 'text-right', cellClass: 'text-right', render: (row: any) => Number(row.overtime_amount || 0).toLocaleString() },
        ]
      : []),
    { key: 'status', header: t('uiLabel.Status'), width: 64, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => <StateIcon value={row.status} label={statusText(row.status)} /> },
    { key: 'approval_status', header: t('uiLabel.Approval'), width: 88, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => <StateIcon value={row.approval_status} label={statusText(row.approval_status)} /> },
  ];

  const branchLabel = filters.branch_id ? branchNameFromId(branches, filters.branch_id) : t('uiLabel.All Branches');
  const periodLabel = t('hrmAttReport.periodRange', { from: filters.date_from || '', to: filters.date_to || '' });

  const handleExcel = () => {
    if (reportType === 'overtime') {
      const dayHeaders = overtimeDates.map((date) => String(Number(date.slice(8, 10))));
      exportExcel(`overtime-${filters.date_from}-${filters.date_to}`, {
        titleLines: [overtimeMatrixTitle, `${t('uiLabel.Branch')}: ${branchLabel}`],
        headers: ['#', t('uiLabel.Name'), ...dayHeaders, t('uiLabel.Total')],
        rows: overtimeMatrixRows.map((employee, index) => {
          const hours = overtimeDates.map((date) => Number(Number(employee.dates[date] || 0).toFixed(2)));
          const total = hours.reduce((sum, value) => sum + value, 0);
          return [index + 1, employeeNameOf(employee) || '-', ...hours, Number(total.toFixed(2))];
        }),
        footer: overtimeMatrixRows.length
          ? ['', t('uiLabel.Total'), ...overtimeDayTotals.map((value) => Number(value.toFixed(2))), Number(overtimeGrandTotal.toFixed(2))]
          : undefined,
        sheetName: t('hrmAttReport.overtimeSheet'),
      });
      return;
    }

    const filterLines = isDaily
      ? [
          filters.shift_id ? `${t('attendanceReport.shift')}: ${shiftNameFromId(filters.shift_id) || filters.shift_id}` : '',
          filters.employment_type ? `${t('attendanceReport.employeeType')}: ${typeLabel(filters.employment_type)}` : '',
        ]
      : [];
    const groupSheet = isDaily && groupBy && groupTotals.length
      ? [{
          titleLines: [
            groupBy === 'shift' ? t('attendanceReport.groupTitleShift') : t('attendanceReport.groupTitleType'),
            `${t('uiLabel.Branch')}: ${branchLabel}`,
            `${t('hrmAttReport.period')}: ${periodLabel}`,
          ],
          headers: groupColumnHeaders,
          rows: groupTotals.map((group) => [group.label, ...groupCells(group.totals)]),
          footer: [t('attendanceReport.total'), ...groupCells(groupTotalRow)],
          sheetName: groupBy === 'shift' ? t('attendanceReport.groupTitleShift') : t('attendanceReport.groupTitleType'),
        }]
      : [];

    exportExcel(`${excelFileSlug(reportTitle)}-${filters.date_from}-${filters.date_to}`, {
      titleLines: [reportTitle, `${t('uiLabel.Branch')}: ${branchLabel}`, `${t('hrmAttReport.period')}: ${periodLabel}`, ...filterLines],
      headers: columns.map((column) => column.header),
      rows: displayRows.map((row: any, index: number) => [
        index + 1,
        String(row.attendance_date || '').slice(0, 10),
        row.employee_serial ?? '',
        employeeNameOf(row),
        branchNameOf(row) || '-',
        row.shift_name || '-',
        timeOnly(row.in_time),
        timeOnly(row.out_time),
        formatWorkTime(row.work_minutes),
        statusText(row.status),
        statusText(row.approval_status),
      ]),
      sheetName: reportTitle,
    }, groupSheet);
  };

  const excelButton = (
    <ButtonLoading
      label={t('uiLabel.Excel')}
      onClick={handleExcel}
      icon={<RiFileExcel2Line className="h-5 w-5" />}
      disabled={attendance.loading || employeeState.loading || (reportType === 'overtime' ? overtimeMatrixRows.length === 0 : displayRows.length === 0)}
      className="disabled:cursor-not-allowed disabled:opacity-50"
    />
  );

  return (
    <div>
      {showTitle && <HelmetTitle title={reportTitle} />}
      {(attendance.loading || employeeState.loading) && <Loader />}

      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
      {/* Six across only from xl: at tablet width a sixth was ~110px, too
          narrow for a date box, and the Load + Excel pair ran off the card. */}
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-end xl:[&>*]:min-w-[140px] xl:[&>*]:flex-1 xl:[&>:last-child]:flex-none">
        <InputDatePicker
          onRange={(from, to) => {
            ((date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) })))(from);
            ((date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) })))(to);
          }}
          id="date_from"
          name="date_from"
          label={t('uiLabel.From')}
          selectedDate={dateFromString(filters.date_from)}
          setSelectedDate={(date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) }))}
          setCurrentDate={(date) => setFilters((prev: any) => ({ ...prev, date_from: dateToString(date) }))}
          className="w-full"
        />
        <InputDatePicker
          id="date_to"
          name="date_to"
          label={t('uiLabel.To')}
          selectedDate={dateFromString(filters.date_to)}
          setSelectedDate={(date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) }))}
          setCurrentDate={(date) => setFilters((prev: any) => ({ ...prev, date_to: dateToString(date) }))}
          className="w-full"
        />
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Branch')}</label>
          <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={branches}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange(setFilters)}
 className="w-full font-medium text-sm p-1.5"
          />
        </div>
        <DropdownCommon id="status" name="status" label={t('uiLabel.Status')} value={filters.status} data={statusOptions.map((o) => ({ ...o, name: o.id ? statusText(o.id) : t('hrmAttReport.allStatus') }))} onChange={handleChange(setFilters)} className="" />
        <DropdownCommon id="approval_status" name="approval_status" label={t('uiLabel.Approval')} value={filters.approval_status} data={approvalOptions.map((o) => ({ ...o, name: o.id ? statusText(o.id) : t('hrmAttReport.allApproval') }))} onChange={handleChange(setFilters)} className="" />
        {isDaily && (
          <>
            <DropdownCommon id="shift_id" name="shift_id" label={t('attendanceReport.shift')} value={filters.shift_id} data={shiftOptions} onChange={handleChange(setFilters)} className="" />
            <DropdownCommon id="employment_type" name="employment_type" label={t('attendanceReport.employeeType')} value={filters.employment_type} data={employmentTypeOptions} onChange={handleChange(setFilters)} className="" />
            <DropdownCommon
              id="group_by"
              name="group_by"
              label={t('attendanceReport.groupBy')}
              value={groupBy}
              data={groupByOptions}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setGroupBy(e.target.value as GroupBy)}
              className=""
            />
          </>
        )}
        <div className="flex items-end gap-2 [&>button]:min-w-0 [&>button]:flex-1 xl:[&>button]:flex-none">
          <Button type="button" onClick={loadReport} className={`inline-flex items-center justify-center ${commandButtonClass}`}>
            <FiRefreshCcw className="mr-2" />
            {t('uiLabel.Load')}
          </Button>
          {reportType !== 'overtime' && excelButton}
        </div>
      </div>
      </div>

      {report.truncated && (
        <div className="mb-3 border border-amber-400 bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          {t('attendanceReport.truncatedWarning')}
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6">
        {cards.map((card) => {
          const tone = cardTone(card.label);
          return (
            <div key={card.label} className="relative overflow-hidden border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 pl-4">
              <span className={`absolute inset-y-0 left-0 w-1 ${tone.bar}`} />
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300">
                <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
                {card.text}
              </div>
              <div className={`mt-1 text-xl font-bold ${tone.value}`}>{card.value}</div>
            </div>
          );
        })}
        {reportType === 'overtime' && (
          <div className="col-span-2 flex flex-wrap items-end gap-2 max-sm:[&>*]:basis-[calc(50%-0.25rem)] max-sm:[&>*]:flex-1">
            <PrintRowsInput
              id="overtime_rows"
              name="overtime_rows"
              label={t('uiLabel.Rows')}
              type="text"
              value={overtimeRowsPerPage}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                if (/^\d*$/.test(e.target.value)) setOvertimeRowsPerPage(e.target.value);
              }}
              className="font-medium text-sm w-16!"
            />
            <PrintFontInput
              id="overtime_font"
              name="overtime_font"
              label={t('uiLabel.Font')}
              type="text"
              value={overtimePrintFontSize}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                if (/^\d*$/.test(e.target.value)) setOvertimePrintFontSize(e.target.value);
              }}
              onBlur={() => setOvertimePrintFontSize(String(Math.max(6, Number(overtimePrintFontSize) || 12)))}
              className="font-medium text-sm w-16!"
            />
            <PrintButton
              label={t('uiLabel.Print')}
              onClick={handleOvertimePrint}
              className="px-5"
              disabled={attendance.loading || employeeState.loading}
            />
            {excelButton}
          </div>
        )}
      </div>

      {reportType === 'overtime' ? (
        <>
          <OvertimeReportMatrix
            title={overtimeMatrixTitle}
            dates={overtimeDates}
            rows={overtimeMatrixRows}
            dayTotals={overtimeDayTotals}
            grandTotal={overtimeGrandTotal}
          />
          <div className="fixed left-[-10000px] top-0">
            <OvertimeReportPrint
              ref={overtimePrintRef}
              title={overtimeMatrixTitle}
              dates={overtimeDates}
              rows={overtimeMatrixRows}
              dayTotals={overtimeDayTotals}
              grandTotal={overtimeGrandTotal}
              rowsPerPage={Number(overtimeRowsPerPage) || 0}
              fontSize={Number(overtimePrintFontSize) || 12}
            />
          </div>
        </>
      ) : (
        <>
          {groupTotals.length > 0 && (
            <div className="mb-3 overflow-x-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
              <div className="border-b border-[rgb(var(--c-border))] bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-100">
                {groupBy === 'shift' ? t('attendanceReport.groupTitleShift') : t('attendanceReport.groupTitleType')}
              </div>
              <table className="min-w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {groupColumnHeaders.map((header, index) => (
                      <th
                        key={header}
                        className={`border ${TABLE_LINE} ${TABLE_HEAD} px-2 py-1.5 font-semibold ${index === 0 ? 'text-left' : 'text-right'}`}
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groupTotals.map((group) => (
                    <tr key={group.key || 'none'} className="text-slate-700 dark:text-slate-200">
                      <td className="border border-[rgb(var(--c-border))] px-2 py-1 font-medium">{group.label}</td>
                      {groupCells(group.totals).map((value, index) => (
                        <td key={index} className="border border-[rgb(var(--c-border))] px-2 py-1 text-right tabular-nums">
                          {value || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={TABLE_FOOT}>
                    <td className="border border-[rgb(var(--c-border))] px-2 py-1">{t('attendanceReport.total')}</td>
                    {groupCells(groupTotalRow).map((value, index) => (
                      <td key={index} className="border border-[rgb(var(--c-border))] px-2 py-1 text-right tabular-nums">
                        {value || '-'}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            {/* Paged in the browser, 20/50/100 a page; the serial runs on across pages (owner, 31 Dec 2026). */}
            <Table columns={columns} data={displayRows} perPage={20} perPageOptions={[20, 50, 100]} pagerOnTop />
          </div>
        </>
      )}
    </div>
  );
};

export default AttendanceReport;
