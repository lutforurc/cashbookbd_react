import { parseSnapshot, timesText } from './correctionChange';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TAB_BAR, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import { FiCalendar, FiCheck, FiCheckSquare, FiClock, FiEdit3, FiGrid, FiSun, FiX } from 'react-icons/fi';
import { RiFileExcel2Line } from 'react-icons/ri';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import routes from '../../../services/appRoutes';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table, { Column, TableFooterCell } from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { fetchAttendanceReport, fetchLeaveApplications, fetchMonthlyAttendanceSummary } from './attendanceSlice';
import AttendanceMonthlyMatrixPrint from './AttendanceMonthlyMatrixPrint';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { exportExcel } from '../../../utils/utils-functions/exportExcel';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { toLocalDigits } from '../../../../i18n/mapper';
import { displayName } from '../../../../i18n/displayName';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_SETTINGS_URL } from '../../../services/apiRoutes';
import { useTooltip } from '../../../utils/others/useTooltip';
import { useCashBankPaper } from '../../reports/cashbook/useCashBankPaper';
import { toAttendanceMonthlyData } from '../../../utils/print-designer/papers/hrmsPapers';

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

const pad = (value: number) => String(value).padStart(2, '0');
const toDateString = (year: number, monthIndex: number, day: number) => `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
const parseLocalDate = (value?: string | null) => {
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const parseTimeMinutes = (value?: string | null) => {
  if (!value) return null;
  const match = String(value).match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
};

const statusCode = (status?: string, approvalStatus?: string) => {
  if (approvalStatus === 'rejected' || status === 'rejected') return '✕';

  switch (status) {
    case 'present':
    case 'early_out':
      return '✓';
    case 'late':
      return '!';
    case 'absent':
      return '✕';
    case 'leave':
      return 'L';
    case 'holiday':
      return 'H';
    case 'weekly_holiday':
      return 'W';
    case 'half_day':
      return '½';
    case 'pending':
      return '✓';
    default:
      return '';
  }
};

const attendanceStatusCode = (row: any) => {
  if (row?.approval_status === 'rejected' || row?.status === 'rejected') {
    return statusCode(row?.status, row?.approval_status);
  }

  const inMinutes = parseTimeMinutes(row?.in_time);
  const shiftStartMinutes = parseTimeMinutes(row?.shift_start_time || row?.start_time);
  const graceMinutes = Number(row?.grace_minutes || 0);
  const isLate = row?.status === 'late' || (
    row?.status === 'present'
    && inMinutes !== null
    && shiftStartMinutes !== null
    && inMinutes > shiftStartMinutes + graceMinutes
  );

  if (isLate) return '!';
  return statusCode(row?.status, row?.approval_status);
};

/**
 * What a cell adds to the day and month totals.
 *
 * A holiday counts nothing. It used to count one, but only ever appeared when
 * somebody had recorded attendance on a holiday, which nobody does -- so in
 * practice holidays were never in these totals. Now that every holiday in the
 * month is marked, counting them would move a number the reader has been
 * reading for months. The totals stay what they have always been: days worked
 * and days on leave.
 */
const statusTotalValue = (code?: string) => {
  if (code === '✓' || code === '!' || code === 'L') return 1;
  if (code === '½') return 0.5;
  return 0;
};

const formatTotal = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
/**
 * A dash where there is nothing.
 *
 * Most of this table is zeros -- nobody late, nobody absent, no deduction --
 * and a wall of them buries the two or three figures that actually say
 * something. A dash reads as "nothing here" and lets the eye find what does.
 */
const summaryNumber = (value: any) => {
  const numericValue = Number(value || 0);

  if (!numericValue) {
    return '-';
  }

  return Number.isInteger(numericValue) ? String(numericValue) : numericValue.toFixed(1);
};

const statusClassName = (code?: string) => {
  switch (code) {
    case '✓':
      return 'status-cell status-present';
    case '!':
      return 'status-cell status-late';
    case '✕':
      return 'status-cell status-absent';
    case 'W':
      return 'status-cell status-weekly';
    case 'H':
    case '○':
      return 'status-cell status-holiday';
    case 'L':
      return 'status-cell status-leave';
    case '½':
      return 'status-cell status-half-day';
    default:
      return 'status-cell status-empty';
  }
};

/**
 * The branch a day was marked at, when that is not the branch reading the
 * sheet — otherwise nothing. Staff lent to another site keep drawing their pay
 * here, so their days there belong on this sheet; naming the site is what
 * stops the reader taking them for days worked at home.
 */
/** The API's "Y-m-d H:i:s" as a dayjs, or null. */
const entryWhen = (value?: string | null) => {
  if (!value) return null;
  const when = dayjs(String(value).replace(' ', 'T'));
  return when.isValid() ? when : null;
};

/** dd/mm/yyyy hh:mm AM (the app's date format); only the time when `sameDayAs` is the same day. */
const entryTime = (value?: string | null, sameDayAs?: string | null): string => {
  const when = entryWhen(value);
  if (!when) return value ? String(value) : '';
  const other = entryWhen(sameDayAs);
  return other && other.isSame(when, 'day') ? when.format('hh:mm A') : `${when.format(appDayjsFormat())} ${when.format('hh:mm A')}`;
};

type ManualPart = { label: string; name: string; time: string };

/**
 * One day cell's hover bubble: the app's own tooltip (useTooltip), not the
 * browser's grey `title` box (owner, 31 Dec 2026). A manual day leads with who
 * entered it and when, then who last changed it; the cell's usual hint sits
 * under a rule. The anchor is a span round the button, so a disabled cell (a
 * holiday) still answers the pointer -- a disabled button fires no mouse events.
 */
const DayCellTip = ({
  manualHeading,
  parts,
  hint,
  children,
}: {
  manualHeading?: string;
  parts: ManualPart[];
  hint: string;
  children: React.ReactNode;
}) => {
  // A two-step timeline: a dot per step on a thin line, the step and its time
  // in small muted type, the person under it in bold. Sentence case: the names
  // are often in capitals already, and capital labels over them shouted.
  const content = parts.length || hint ? (
    <div className="min-w-52 text-left">
      {parts.length ? (
        <>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-sky-300 dark:text-sky-700">
            <FiEdit3 className="h-3.5 w-3.5" aria-hidden />
            {manualHeading}
          </div>
          <ol className="relative ml-1 space-y-2.5 border-l border-slate-600 pl-3.5 dark:border-slate-300">
            {parts.map((part, index) => (
              <li key={part.label} className="relative">
                <span
                  aria-hidden
                  className={`absolute -left-[18.5px] top-1 h-2 w-2 rounded-full ring-2 ring-slate-800 dark:ring-slate-50 ${
                    index === 0 ? 'bg-sky-400 dark:bg-sky-600' : 'bg-amber-400 dark:bg-amber-600'
                  }`}
                />
                <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-slate-300 dark:text-slate-600">
                  <span>{part.label}</span>
                  {part.time ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <FiClock className="h-3 w-3" aria-hidden />
                      {part.time}
                    </span>
                  ) : null}
                </div>
                <div className="font-semibold leading-tight text-white dark:text-slate-900">{part.name}</div>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {hint ? (
        <div className={parts.length ? 'mt-2.5 border-t border-slate-600 pt-2 text-xs text-slate-300 dark:border-slate-300 dark:text-slate-600' : ''}>{hint}</div>
      ) : null}
    </div>
  ) : null;
  const { anchorProps, tooltip } = useTooltip<HTMLSpanElement>(content);

  return (
    <>
      <span {...anchorProps} className="block">
        {children}
      </span>
      {tooltip}
    </>
  );
};

const elsewhereBranchName = (entry: any, fallback: string): string => {
  if (!entry?.is_other_branch) return '';
  return entry.attendance_branch_name || entry.branch_name || fallback;
};

const statusGlyph = (code?: string): React.ReactNode => {
  switch (code) {
    case '✓':
      return <FiCheck className="h-3.5 w-3.5" strokeWidth={3} />;
    case '✕':
      return <FiX className="h-3.5 w-3.5" strokeWidth={3} />;
    case '!':
      return <FiClock className="h-3.5 w-3.5" strokeWidth={2.5} />;
    case '○':
      return <FiSun className="h-3.5 w-3.5" strokeWidth={2.5} />;
    default:
      return code || null;
  }
};

const cellTintClass = (code?: string) => {
  switch (code) {
    case '✓':
      return 'cell-tint cell-tint-present';
    case '!':
      return 'cell-tint cell-tint-late';
    case '✕':
      return 'cell-tint cell-tint-absent';
    case 'W':
      return 'cell-tint cell-tint-weekly';
    case 'H':
    case '○':
      return 'cell-tint cell-tint-holiday';
    case 'L':
      return 'cell-tint cell-tint-leave';
    case '½':
      return 'cell-tint cell-tint-half';
    default:
      return '';
  }
};

const AttendanceMonthlyMatrixReport = ({ user }: any) => {
  const { t, i18n } = useTranslation();
  // The employee's Bangla name on a Bangla screen, the English one otherwise (owner, 31 Dec 2026).
  const nameOf = (row: any) =>
    (i18n.language !== 'en' && row?.employee_name_local) || row?.employee_name || '-';
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const printRef = useRef<HTMLDivElement>(null);
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const rows = Array.isArray(attendance.report?.rows) ? attendance.report.rows : [];
  const summaryRows = Array.isArray(attendance.monthlySummary?.rows) ? attendance.monthlySummary.rows : [];

  // The payable days the server worked out, keyed by employee, so the Total
  // column can report it rather than guess at it from the cells.
  const payableDaysByEmployee = useMemo(() => {
    const map: Record<string, number> = {};

    summaryRows.forEach((row: any) => {
      if (row?.employee_id !== undefined && row?.employee_id !== null) {
        map[String(row.employee_id)] = Number(row.payable_days || 0);
      }
    });

    return map;
  }, [summaryRows]);
  const summaryTotals = attendance.monthlySummary?.totals || {};
  const leaveApplications = Array.isArray(attendance.leaveApplications) ? attendance.leaveApplications : [];

  // Which days of the month are holidays. Nobody records attendance on one, so
  // without this the cell is blank and reads as a day somebody forgot.
  const holidayDates = attendance.report?.holidays?.dates || {};
  // Per date when the API says so (a weekly rule can start or end mid-month);
  // an older API only sends the weekdays.
  const weeklyHolidayDates: string[] | null = Array.isArray(attendance.report?.holidays?.weekly_dates)
    ? attendance.report.holidays.weekly_dates
    : null;
  const weeklyHolidayWeekdays = useMemo(
    () => (Array.isArray(attendance.report?.holidays?.weekly_days)
      ? attendance.report.holidays.weekly_days.map(Number)
      : []),
    [attendance.report?.holidays?.weekly_days],
  );
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';

  const now = new Date();
  const [filters, setFilters] = useState({
    branch_id: userBranchId,
    // One department at a time, for a branch with many employees (owner, 31 Dec 2026).
    department_id: '',
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
  });
  const [activeTab, setActiveTab] = useState<'summary' | 'matrix'>('matrix');

  const monthIndex = Math.max(0, Number(filters.month || 1) - 1);
  const year = Number(filters.year || now.getFullYear());
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);

  const monthOptions = monthNames.map((name, index) => ({ id: String(index + 1), name: t(`uiLabel.${name}`) }));
  const monthName = t(`uiLabel.${monthNames[monthIndex]}`);
  const yearOptions = Array.from({ length: 5 }, (_, index) => {
    const optionYear = now.getFullYear() - index;
    return { id: String(optionYear), name: String(optionYear) };
  });

  const reportRows = useMemo(() => {
    const employeeMap = new Map<string, any>();
    const monthStart = new Date(year, monthIndex, 1);
    const monthEnd = new Date(year, monthIndex, daysInMonth);

    rows.forEach((row: any) => {
      const employeeId = String(row.employee_id || row.employee_serial || row.employee_name || '');
      if (!employeeId) return;

      if (!employeeMap.has(employeeId)) {
        employeeMap.set(employeeId, {
          employee_id: row.employee_id,
          employee_serial: row.employee_serial,
          employee_name: row.employee_name,
          employee_name_local: row.employee_name_local,
          dates: {},
          dateRows: {},
          holidayNames: {},
        });
      }

      const attendanceDate = String(row.attendance_date || '').slice(0, 10);
      employeeMap.get(employeeId).dates[attendanceDate] = attendanceStatusCode(row);
      employeeMap.get(employeeId).dateRows[attendanceDate] = row;
    });

    leaveApplications.forEach((leave: any) => {
      if (leave.approval_status !== 'approved') return;

      const employeeId = String(leave.employee_id || leave.employee_serial || leave.employee_name || '');
      if (!employeeId) return;

      if (!employeeMap.has(employeeId)) {
        employeeMap.set(employeeId, {
          employee_id: leave.employee_id,
          employee_serial: leave.employee_serial,
          employee_name: leave.employee_name,
          employee_name_local: leave.employee_name_local,
          dates: {},
          dateRows: {},
          holidayNames: {},
        });
      }

      const fromDate = parseLocalDate(leave.from_date);
      const toDate = parseLocalDate(leave.to_date);
      if (!fromDate || !toDate) return;

      const current = new Date(Math.max(fromDate.getTime(), monthStart.getTime()));
      const last = new Date(Math.min(toDate.getTime(), monthEnd.getTime()));

      while (current <= last) {
        employeeMap.get(employeeId).dates[toDateString(current.getFullYear(), current.getMonth(), current.getDate())] = 'L';
        current.setDate(current.getDate() + 1);
      }
    });

    // Holidays last, and only where nothing else was recorded. A day somebody
    // actually worked, or took leave on, keeps what it was; the rest of the
    // holiday is marked rather than left looking like a day nobody entered.
    employeeMap.forEach((employee) => {
      for (let day = 1; day <= daysInMonth; day += 1) {
        const dateKey = toDateString(year, monthIndex, day);

        if (employee.dates[dateKey]) continue;

        if (holidayDates[dateKey]) {
          employee.dates[dateKey] = 'H';
          employee.holidayNames[dateKey] = holidayDates[dateKey];
        } else if (weeklyHolidayDates
          ? weeklyHolidayDates.includes(dateKey)
          : weeklyHolidayWeekdays.includes(new Date(year, monthIndex, day).getDay())) {
          employee.dates[dateKey] = 'W';
          employee.holidayNames[dateKey] = t('hrmAttReport.status_weekly_holiday');
        }
      }
    });

    return Array.from(employeeMap.values()).sort((a, b) => {
      const serialA = Number(a.employee_serial);
      const serialB = Number(b.employee_serial);
      if (!Number.isNaN(serialA) && !Number.isNaN(serialB)) return serialA - serialB;
      return String(a.employee_name || '').localeCompare(String(b.employee_name || ''));
    });
  }, [daysInMonth, holidayDates, leaveApplications, monthIndex, rows, weeklyHolidayDates, weeklyHolidayWeekdays, year, t]);

  const dayTotals = useMemo(
    () =>
      days.map((day) => {
        const dateKey = toDateString(year, monthIndex, day);
        return reportRows.reduce((total, employee) => total + statusTotalValue(employee.dates[dateKey]), 0);
      }),
    [days, monthIndex, reportRows, year],
  );

  // The corner figure has to be the sum of the column above it, so it comes
  // from the same server numbers the Total column shows rather than from the
  // per-day counts, which are a different question: how many people worked
  // that day.
  const grandTotal = useMemo(
    () => reportRows.reduce((total, employee) => {
      const payable = payableDaysByEmployee[String(employee.employee_id)];

      if (payable !== undefined) {
        return total + Number(payable);
      }

      return total + days.reduce((sum, day) => (
        sum + statusTotalValue(employee.dates[toDateString(year, monthIndex, day)])
      ), 0);
    }, 0),
    [days, monthIndex, payableDaysByEmployee, reportRows, year],
  );

  const summaryColumns: Column[] = useMemo(() => [
    { key: 'sl', header: t('uiLabel.Sl.'), width: 48, headerClass: 'text-center', cellClass: 'text-center', render: (_row, index) => index + 1 },
    { key: 'employee_name', header: t('uiLabel.Employee'),  render: (row) => nameOf(row) },
    { key: 'present_days', header: t('hrmAttReport.status_present'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.present_days) },
    { key: 'paid_leave_days', header: t('hrmAttReport.paidLeave'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.paid_leave_days) },
    { key: 'unpaid_leave_days', header: t('hrmAttReport.unpaidLeave'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.unpaid_leave_days) },
    { key: 'absent_days', header: t('hrmAttReport.status_absent'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.absent_days) },
    { key: 'late_count', header: t('hrmAttReport.status_late'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.late_count) },
    { key: 'early_out_count', header: t('hrmAttReport.status_early_out'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.early_out_count) },
    { key: 'half_days', header: t('hrmAttReport.status_half_day'), width: 80, headerClass: 'text-center', cellClass: 'text-center', render: (row) => summaryNumber(row.half_days) },
    { key: 'payable_days', header: t('uiLabel.Payable'), width: 80, headerClass: 'text-center', cellClass: 'text-center font-semibold', render: (row) => summaryNumber(row.payable_days) },
    // Red is for a deduction that exists. Painting the dash red too would make
    // a column of nothing look like a column of trouble.
    {
      key: 'deduction_days',
      header: t('hrmAttReport.deduction'),
      width: 80,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row) => (
        <span
          className={
            Number(row.deduction_days || 0)
              ? 'font-bold text-red-700 dark:text-red-400'
              : ''
          }
        >
          {summaryNumber(row.deduction_days)}
        </span>
      ),
    },
  ], [t]);

  const summaryFooterRows: TableFooterCell[][] = useMemo(() => (
    summaryRows.length > 0
      ? [[
        { label: t('uiLabel.Total'), colSpan: 2, className: 'text-center' },
        { label: summaryNumber(summaryTotals.present_days), className: 'text-center' },
        { label: summaryNumber(summaryTotals.paid_leave_days), className: 'text-center' },
        { label: summaryNumber(summaryTotals.unpaid_leave_days), className: 'text-center' },
        { label: summaryNumber(summaryTotals.absent_days), className: 'text-center' },
        { label: summaryNumber(summaryTotals.late_count), className: 'text-center' },
        { label: summaryNumber(summaryTotals.early_out_count), className: 'text-center' },
        { label: summaryNumber(summaryTotals.half_days), className: 'text-center' },
        { label: summaryNumber(summaryTotals.payable_days), className: 'text-center' },
        {
          label: summaryNumber(summaryTotals.deduction_days),
          className: `text-center${Number(summaryTotals.deduction_days || 0) ? ' font-bold text-red-700 dark:text-red-400' : ''}`,
        },
      ]]
      : []
  ), [summaryRows.length, summaryTotals, t]);

  // ponytail: width from a character count, not measured text; ~8px a character at text-sm.
  const serialWidth = String(Math.max(reportRows.length, 1)).length * 9 + 16;
  const nameWidth = Math.min(280, Math.max(80, ...reportRows.map((row: any) => String(nameOf(row)).length * 8 + 28)));

  const matrixColumns: Column[] = useMemo(() => [
    // # and Name only as wide as what they hold (owner, 31 Dec 2026). Not the
    // Table's own serial key: that one is a fixed five digits wide.
    { key: 'row_no', header: '#', width: serialWidth, headerClass: 'serial-cell whitespace-nowrap px-1! text-center', cellClass: 'serial-cell whitespace-nowrap px-1! text-center', render: (_row, index) => index + 1 },
    { key: 'employee_name', header: t('uiLabel.Name'), width: nameWidth, headerClass: 'name-cell whitespace-nowrap text-left', cellClass: 'name-cell whitespace-nowrap text-left', render: (employee) => nameOf(employee) },
    ...days.map((day) => ({
      key: `day_${day}`,
      header: day,
      width: 34,
      headerClass: 'day-cell w-8 text-center',
      cellClass: 'day-cell w-8 px-0! py-0! text-center',
      render: (employee: any) => {
        const dateKey = toDateString(year, monthIndex, day);
        const code = employee.dates[dateKey] || '';
        const entry = employee.dateRows?.[dateKey];
        const isEditable = !!entry && entry.approval_status !== 'approved';
        // Marked at another site. The day counts here all the same — this
        // branch pays for it — so it is flagged rather than hidden.
        const elsewhere = elsewhereBranchName(entry, t('hrmUi.amr_anotherBranch'));

        // A holiday nobody worked has no attendance behind it, so there is
        // nothing to open -- the mark is there to be read, not clicked.
        const isMarkedHoliday = !entry && (code === 'W' || code === 'H');
        const holidayName = employee.holidayNames?.[dateKey];

        // A manual day says who entered it and when, and who last changed it
        // when that was someone else or later (owner, 31 Dec 2026).
        const isManual = !!entry && (Number(entry.is_manual) === 1 || entry.attendance_source === 'manual');
        const digits = (text: string) => toLocalDigits(text, i18n.language);
        const manualParts: ManualPart[] = isManual
          ? [
              { label: t('hrmUi.amr_enteredBy'), name: entry.entered_by_name || '-', time: digits(entryTime(entry.entered_at)) },
              // Left out when it only repeats the line above: the same person
              // within the same minute (saving a day often touches it twice).
              ...(entry.changed_by_name && entry.changed_at && !(
                entry.changed_by_name === entry.entered_by_name
                && String(entry.changed_at).slice(0, 16) === String(entry.entered_at || '').slice(0, 16)
              )
                ? [{ label: t('hrmUi.amr_changedBy'), name: entry.changed_by_name, time: digits(entryTime(entry.changed_at, entry.entered_at)) }]
                : []),
            ]
          : [];
        // A face day someone changed by hand: a pencil on the cell, and who/when in the tip.
        const isCorrected = !!entry && !isManual && entry.attendance_source === 'biometric' && !!entry.corrected_at;
        const machine = isCorrected ? parseSnapshot(entry.machine_data) : null;
        const tipParts: ManualPart[] = isCorrected
          ? [
              // The terminal's own times first, then who changed them, and to what.
              { label: t('attendanceEntry.machineTime'), name: digits(machine ? timesText(machine, t) : t('attendanceEntry.machineUnknown')), time: '' },
              { label: t('hrmUi.amr_changedBy'), name: entry.corrected_by_name || '-', time: digits(entryTime(entry.corrected_at)) },
              { label: t('attendanceEntry.nowTime'), name: digits(timesText(entry, t)), time: '' },
            ]
          : manualParts;
        const cellHint =
          isMarkedHoliday
            ? holidayName || t('uiLabel.Holiday')
            : elsewhere
            ? t('hrmUi.amr_givenAt', { branch: elsewhere })
            : entry?.approval_status === 'approved'
            ? t('hrmUi.amr_approvedLocked')
            : code
            ? t('hrmUi.amr_clickToUpdate')
            : '';

        return (
          <DayCellTip manualHeading={isCorrected ? t('hrmUi.amr_faceCorrected') : t('hrmUi.amr_manualEntry')} parts={tipParts} hint={cellHint}>
          <Button
            type="button"
            onClick={() => openManualAttendance(employee, dateKey, code)}
            disabled={!code || isMarkedHoliday}
            className={`group relative flex min-h-9 w-full items-center justify-center px-1 py-1 text-center ${code ? cellTintClass(code) : ''} ${isEditable ? 'cursor-pointer hover:brightness-95 dark:hover:brightness-125' : 'cursor-default'}`}
          >
            {code ? (
              <span
                className={`attendance-mark ${statusClassName(code)}${elsewhere ? ' mark-other-branch' : ''}`}
              >
                {statusGlyph(code)}
              </span>
            ) : null}
            {isCorrected && (
              <span aria-hidden className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 text-white dark:bg-amber-400 dark:text-black">
                <FiEdit3 className="h-2 w-2" />
              </span>
            )}
          </Button>
          </DayCellTip>
        );
      },
    })),
    {
      key: 'total',
      header: t('uiLabel.Total'),
      width: 56,
      headerClass: 'w-16 text-center',
      cellClass: 'w-16 text-center font-semibold text-slate-800 dark:text-slate-100',
      // The server's own figure, not a sum of what happens to be on screen.
      // It is the same number the salary sheet pays on: days worked, days on
      // paid leave, and the holidays inside the part of the month that has
      // been entered -- so a Friday already passed counts, one still to come
      // does not, and a Friday somebody was absent either side of does not
      // either. Adding the cells up here could never have known any of that.
      render: (employee) => {
        const payable = payableDaysByEmployee[String(employee.employee_id)];

        if (payable !== undefined) {
          return formatTotal(Number(payable));
        }

        // Nobody the summary knows about -- an inactive employee, say. Fall
        // back to counting the cells rather than showing nothing.
        return formatTotal(days.reduce((total, day) => {
          const dateKey = toDateString(year, monthIndex, day);
          return total + statusTotalValue(employee.dates[dateKey]);
        }, 0));
      },
    },
  ], [days, monthIndex, payableDaysByEmployee, year, t, serialWidth, nameWidth, i18n.language]);

  const matrixFooterRows: TableFooterCell[][] = useMemo(() => (
    reportRows.length > 0
      ? [[
        { label: t('uiLabel.Total'), colSpan: 2, className: 'text-center font-semibold' },
        ...dayTotals.map((dayTotal) => ({ label: formatTotal(dayTotal), className: 'day-cell text-center font-semibold' })),
        { label: formatTotal(grandTotal), className: 'text-center font-semibold' },
      ]]
      : []
  ), [dayTotals, grandTotal, reportRows.length, t]);

  const loadReport = (currentFilters = filters) => {
    const currentMonthIndex = Math.max(0, Number(currentFilters.month || 1) - 1);
    const currentYear = Number(currentFilters.year || now.getFullYear());
    const lastDay = new Date(currentYear, currentMonthIndex + 1, 0).getDate();

    const params = {
      branch_id: currentFilters.branch_id,
      department_id: currentFilters.department_id || undefined,
      date_from: toDateString(currentYear, currentMonthIndex, 1),
      date_to: toDateString(currentYear, currentMonthIndex, lastDay),
    };

    dispatch(fetchAttendanceReport({
      ...params,
      approval_status: '',
      status: '',
      // No per_page: the report has no pages, and a month comes back whole.
    }));
    dispatch(fetchLeaveApplications(params));
    dispatch(fetchMonthlyAttendanceSummary({
      branch_id: currentFilters.branch_id,
      department_id: currentFilters.department_id || undefined,
      month: currentFilters.month,
      year: currentFilters.year,
    }));
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const [departments, setDepartments] = useState<any[]>([]);
  const departmentOptions = [
    { id: '', name: t('uiLabel.All Department') },
    ...departments.map((d: any) => ({ id: String(d.id), name: displayName(d, 'name', i18n.language) })),
  ];

  // Opens on the department with the lowest id, not on everyone: a big
  // branch's whole month is slow to read (owner, 31 Dec 2026). The report
  // waits for the list, so it loads once, already filtered.
  useEffect(() => {
    let live = true;
    httpService
      .get(API_EMPLOYEE_SETTINGS_URL)
      .then((res: any) => {
        const payload = res?.data?.data?.data ?? res?.data?.data;
        return Array.isArray(payload?.departments) ? payload.departments : [];
      })
      .catch(() => [])
      .then((list: any[]) => {
        if (!live) return;
        setDepartments(list);
        const first = list.reduce((min: any, d: any) => (min === null || Number(d.id) < Number(min.id) ? d : min), null);
        const nextFilters = {
          branch_id: userBranchId,
          department_id: first ? String(first.id) : '',
          month: String(now.getMonth() + 1),
          year: String(now.getFullYear()),
        };
        setFilters((prev) => ({
          ...prev,
          branch_id: prev.branch_id || userBranchId,
          department_id: nextFilters.department_id,
        }));
        loadReport(nextFilters);
      });
    return () => {
      live = false;
    };
  }, [dispatch, userBranchId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('hrmUi.amr_printTitle', { month: monthName, year }),
  });
  // On the Summary tab the branch's saved attendance_monthly Paper Layout
  // prints the summary rows; with none saved -- and always on the Matrix tab --
  // Print prints the matrix, as before.
  const paper = useCashBankPaper('attendance_monthly', t('uiLabel.Monthly Attendance Summary'));
  const printWithPaper = () => {
    if (activeTab !== 'summary') {
      handlePrint();
      return;
    }
    const day = (d: number) => dayjs(toDateString(year, monthIndex, d)).format(appDayjsFormat());
    void paper.print(
      () =>
        toAttendanceMonthlyData({
          rows: summaryRows,
          monthLabel: `${monthName} ${year}`,
          period: `${day(1)} ${t('reportLabel.to')} ${day(daysInMonth)}`,
        }),
      () => handlePrint(),
      { rowsPerPage: 0, fontSize: 0 },
    );
  };

  // The tab on screen is the one downloaded: the summary as its numbers, the
  // matrix as the same marks the cells show, with a legend for them.
  const handleExcel = () => {
    const departmentName = filters.department_id
      ? departmentOptions.find((d) => d.id === String(filters.department_id))?.name || ''
      : '';
    const branchName = (filters.branch_id
      ? branches.find((branch: any) => String(branch.id) === String(filters.branch_id))?.name || '-'
      : t('uiLabel.All Branches')) + (departmentName ? ` · ${departmentName}` : '');
    const period = `${monthName} ${year}`;
    const num = (value: any) => Number(value || 0);

    if (activeTab === 'summary') {
      exportExcel(`monthly-attendance-summary-${year}-${pad(monthIndex + 1)}`, {
        titleLines: [`${t('uiLabel.Monthly Attendance Summary')} — ${period}`, t('hrmUi.amr_branchLine', { branch: branchName })],
        headers: summaryColumns.map((column) => String(column.header)),
        rows: summaryRows.map((row: any, index: number) => [
          index + 1,
          nameOf(row),
          num(row.present_days),
          num(row.paid_leave_days),
          num(row.unpaid_leave_days),
          num(row.absent_days),
          num(row.late_count),
          num(row.early_out_count),
          num(row.half_days),
          num(row.payable_days),
          num(row.deduction_days),
        ]),
        footer: summaryRows.length
          ? ['', t('uiLabel.Total'), num(summaryTotals.present_days), num(summaryTotals.paid_leave_days), num(summaryTotals.unpaid_leave_days),
            num(summaryTotals.absent_days), num(summaryTotals.late_count), num(summaryTotals.early_out_count),
            num(summaryTotals.half_days), num(summaryTotals.payable_days), num(summaryTotals.deduction_days)]
          : undefined,
        sheetName: t('uiLabel.Summary'),
      });
      return;
    }

    exportExcel(`monthly-attendance-matrix-${year}-${pad(monthIndex + 1)}`, {
      titleLines: [
        t('hrmUi.amr_excelTitle', { period }),
        t('hrmUi.amr_branchLine', { branch: branchName }),
        t('hrmUi.amr_excelLegend'),
      ],
      headers: [t('uiLabel.Sl. No.'), t('uiLabel.Name'), ...days.map(String), t('uiLabel.Total')],
      rows: reportRows.map((employee, index) => {
        const payable = payableDaysByEmployee[String(employee.employee_id)];
        const total = payable !== undefined
          ? Number(payable)
          : days.reduce((sum, day) => sum + statusTotalValue(employee.dates[toDateString(year, monthIndex, day)]), 0);
        return [
          index + 1,
          nameOf(employee),
          ...days.map((day) => employee.dates[toDateString(year, monthIndex, day)] || ''),
          total,
        ];
      }),
      footer: reportRows.length ? ['', t('uiLabel.Total'), ...dayTotals, grandTotal] : undefined,
      sheetName: t('hrmUi.amr_matrixSheet'),
    });
  };

  const excelDisabled = attendance.loading || (activeTab === 'summary' ? summaryRows.length === 0 : reportRows.length === 0);

  const openManualAttendance = (employee: any, dateKey: string, code: string) => {
    if (!code) return;

    const entry = employee?.dateRows?.[dateKey];
    if (!entry) {
      toast.info(t('hrmUi.amr_entryNotFound'));
      return;
    }

    if (entry.approval_status === 'approved') {
      toast.error(t('hrmUi.amr_approvedLocked'));
      return;
    }

    navigate(routes.hrms_attendance_entries, {
      state: {
        manualAttendanceEdit: {
          ...entry,
          employee_id: entry.employee_id || employee.employee_id,
          employee_name: entry.employee_name || employee.employee_name,
          attendance_date: dateKey,
        },
      },
    });
  };

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Monthly Attendance Report')} />
      {attendance.loading && <Loader />}

      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
      <div className="flex flex-wrap items-end gap-3">
        {/* The three fields share the width; the buttons sit at the right. */}
        <div className="contents [&>*]:min-w-[min(160px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1">
        {/* Branch wide, month and year narrow (owner, 31 Dec 2026). */}
        <div className="grow-[2]!">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Select Branch')}</label>
          <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={branches}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange}
 className="w-full font-medium text-sm p-2"
          />
        </div>
        <div>
          <DropdownCommon id="department_id" name="department_id" label={t('uiLabel.Department')} value={filters.department_id} data={departmentOptions} onChange={handleChange} className="font-medium" />
        </div>
        <div className="sm:w-36 sm:min-w-0! sm:flex-none!">
          <DropdownCommon id="month" name="month" label={t('uiLabel.Month')} value={filters.month} data={monthOptions} onChange={handleChange} className="font-medium" />
        </div>
        <div className="sm:w-28 sm:min-w-0! sm:flex-none!">
          <DropdownCommon id="year" name="year" label={t('uiLabel.Year')} value={filters.year} data={yearOptions} onChange={handleChange} className="font-medium" />
        </div>
        </div>
        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
          <ButtonLoading
            onClick={() => loadReport()}
            buttonLoading={attendance.loading}
            label={t('uiLabel.Load')}
            icon={<FiCheckSquare />}
            className="px-6"
          />
          <PrintButton label={t('uiLabel.Print')} onClick={printWithPaper} className="px-6" disabled={attendance.loading} />
          <ButtonLoading
            label={t('uiLabel.Excel')}
            onClick={handleExcel}
            icon={<RiFileExcel2Line className="h-5 w-5" />}
            disabled={excelDisabled}
            className="px-6 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </div>
      </div>

      {/* Tabs */}
      <div>
        <div className={TAB_BAR}>
          <button type="button" onClick={() => setActiveTab('matrix')} className={tabPill(activeTab === 'matrix')}>
            <FiCalendar className="h-4 w-4" />
            {/* The full heading would wrap on a phone; there the tab says just the month. */}
            <TabLabel>
              <span className="sm:hidden">{t('hrmUi.amr_monthTab', { month: monthName, year })}</span>
              <span className="max-sm:hidden">{t('hrmUi.amr_monthHeading', { month: monthName, year })}</span>
            </TabLabel>
          </button>
          <button type="button" onClick={() => setActiveTab('summary')} className={tabPill(activeTab === 'summary')}>
            <FiGrid className="h-4 w-4" />
            <TabLabel>
              <span className="sm:hidden">{t('uiLabel.Summary')}</span>
              <span className="max-sm:hidden">{t('uiLabel.Monthly Attendance Summary')}</span>
            </TabLabel>
          </button>
        </div>
      </div>

      <div className={`mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm ${activeTab === 'summary' ? '' : 'hidden'}`}>
        <Table
          // The heading in the table's own toolbar row, no band of its own (owner, 31 Dec 2026).
          toolbarLeft={<span className="text-sm font-semibold text-slate-700 dark:text-slate-100">{t('uiLabel.Monthly Attendance Summary')}</span>}
          columns={summaryColumns}
          data={summaryRows}
          noDataMessage={t('hrmUi.amr_noSummary')}
          footerRows={summaryFooterRows}
          getRowKey={(row: any) => row.employee_id || row.employee_name}
          className="shadow-none"
          tableClassName="text-xs"
        />
      </div>

      <div className={`attendance-monthly-screen border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm ${activeTab === 'matrix' ? '' : 'hidden'}`}>
        <PrintStyles />
        <style>
          {`
            .attendance-monthly-screen .status-cell {
              font-weight: 700;
            }

            .attendance-monthly-screen .attendance-mark {
              display: inline-flex;
              min-width: 24px;
              height: 24px;
              align-items: center;
              justify-content: center;
              border-radius: 9999px;
              color: rgb(var(--c-white));
              font-size: 13px;
              font-weight: 800;
              line-height: 1;
              box-shadow: 0 1px 3px rgb(var(--c-slate-900) / 0.3);
              transition: transform 0.12s ease;
            }

            .attendance-monthly-screen .group:hover .attendance-mark {
              transform: scale(1.12);
            }

            .attendance-monthly-screen .status-present { background: rgb(var(--c-green-600)); color: rgb(var(--c-white)); }
            /* Pink, not amber: amber and the yellow below are the same colour at
               the size these marks are drawn, so a late day and a leave day were
               telling the reader apart by their glyph alone. Pink is the one
               hue this legend has not already spent -- green, red, grey, violet
               and yellow are all taken, and sky is the other-branch ring. */
            .attendance-monthly-screen .status-late { background: rgb(var(--c-pink-600)); color: rgb(var(--c-white)); }
            .attendance-monthly-screen .status-absent { background: rgb(var(--c-red-600)); color: rgb(var(--c-white)); }
            /* A weekly day off is routine, so it reads as quiet grey; a
               calendar holiday is an event, so it gets a colour of its own.
               Neither may borrow green, red or amber -- those already mean
               worked, absent and on leave. */
            .attendance-monthly-screen .status-weekly { background: rgb(var(--c-body)); color: rgb(var(--c-white)); }
            .attendance-monthly-screen .status-holiday { background: rgb(var(--c-violet-600)); color: rgb(var(--c-white)); }
            .attendance-monthly-screen .status-leave { background: rgb(var(--c-yellow-600)); color: rgb(var(--c-white)); }
            .attendance-monthly-screen .status-half-day { background: rgb(var(--c-violet-600)); color: rgb(var(--c-white)); }

            /* Marked at another branch. The status colour still says what the
               day was; the ring says where it was given. */
            .attendance-monthly-screen .mark-other-branch {
              box-shadow: 0 0 0 2px rgb(var(--c-white)), 0 0 0 4px rgb(var(--c-sky-500));
            }

            .dark .attendance-monthly-screen .mark-other-branch {
              box-shadow: 0 0 0 2px rgb(var(--c-slate-800)), 0 0 0 4px rgb(var(--c-sky-400));
            }

            .dark .attendance-monthly-screen .status-present { background: rgb(var(--c-green-500)); }
            .dark .attendance-monthly-screen .status-late { background: rgb(var(--c-pink-500)); }
            .dark .attendance-monthly-screen .status-absent { background: rgb(var(--c-red-500)); }
            .dark .attendance-monthly-screen .status-weekly { background: rgb(var(--c-slate-400)); color: rgb(var(--c-slate-900)); }
            .dark .attendance-monthly-screen .status-holiday { background: rgb(var(--c-violet-400)); color: rgb(var(--c-indigo-950)); }
            .dark .attendance-monthly-screen .status-leave { background: rgb(var(--c-yellow-500)); }
            .dark .attendance-monthly-screen .status-half-day { background: rgb(var(--c-violet-500)); }

            .attendance-monthly-screen .cell-tint {
              transition: filter 0.12s ease;
            }
            .attendance-monthly-screen .cell-tint-present { background: rgb(var(--c-green-100)); }
            .attendance-monthly-screen .cell-tint-late { background: rgb(var(--c-pink-100)); }
            .attendance-monthly-screen .cell-tint-absent { background: rgb(var(--c-red-100)); }
            .attendance-monthly-screen .cell-tint-weekly { background: rgb(var(--c-whiten)); }
            .attendance-monthly-screen .cell-tint-holiday { background: rgb(var(--c-violet-100)); }
            .attendance-monthly-screen .cell-tint-leave { background: rgb(var(--c-yellow-100)); }
            .attendance-monthly-screen .cell-tint-half { background: rgb(var(--c-purple-100)); }

            .dark .attendance-monthly-screen .cell-tint-present { background: rgb(var(--c-green-500) / 0.20); }
            .dark .attendance-monthly-screen .cell-tint-late { background: rgb(var(--c-pink-500) / 0.20); }
            .dark .attendance-monthly-screen .cell-tint-absent { background: rgb(var(--c-red-500) / 0.22); }
            .dark .attendance-monthly-screen .cell-tint-weekly { background: rgb(var(--c-slate-400) / 0.16); }
            .dark .attendance-monthly-screen .cell-tint-holiday { background: rgb(var(--c-violet-400) / 0.20); }
            .dark .attendance-monthly-screen .cell-tint-leave { background: rgb(var(--c-yellow-500) / 0.20); }
            .dark .attendance-monthly-screen .cell-tint-half { background: rgb(var(--c-violet-500) / 0.22); }

            .attendance-monthly-screen .legend-chip {
              display: inline-flex;
              align-items: center;
              gap: 5px;
              margin-right: 14px;
              margin-bottom: 4px;
            }

            .attendance-monthly-screen .legend-mark {
              display: inline-flex;
              min-width: 20px;
              height: 20px;
              align-items: center;
              justify-content: center;
              border-radius: 9999px;
              color: rgb(var(--c-white));
              font-size: 11px;
              font-weight: 800;
            }

            .attendance-monthly-screen .legend-total {
              background: rgb(var(--c-body));
              color: rgb(var(--c-white));
            }

            .dark .attendance-monthly-screen .legend-total {
              background: rgb(var(--c-slate-400));
              color: rgb(var(--c-slate-900));
            }

            @media print {

              html,
              body {
                background: rgb(var(--c-white)) !important;
              }

              .attendance-monthly-print {
                width: 100% !important;
                overflow: visible !important;
                color: rgb(var(--c-black-2)) !important;
                background: rgb(var(--c-white)) !important;
                font-family: Arial, Helvetica, sans-serif !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }

              .attendance-monthly-print .attendance-print-pad {
                display: block !important;
              }

              .attendance-monthly-print table {
                width: 100% !important;
                min-width: 0 !important;
                table-layout: fixed !important;
                border-collapse: collapse !important;
                font-size: 8px !important;
                line-height: 1.15 !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print th,
              .attendance-monthly-print td {
                border: 1px solid rgb(var(--c-black-2)) !important;
                padding: 2px 1px !important;
                overflow: hidden !important;
              }

              .attendance-monthly-print .matrix-header-cell {
                background: rgb(var(--c-gray-200)) !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .serial-cell {
                width: 34px !important;
              }

              .attendance-monthly-print .name-cell {
                width: 128px !important;
                white-space: nowrap !important;
                text-overflow: ellipsis !important;
              }

              .attendance-monthly-print .day-cell {
                width: 18px !important;
                text-align: center !important;
              }

              .attendance-monthly-print .total-cell {
                width: 28px !important;
                text-align: center !important;
                font-weight: 700 !important;
                background: rgb(var(--c-gray-100)) !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .status-present {
                background: #eaf7ea !important;
                color: rgb(var(--c-black-2)) !important;
              }

              /* On paper the two were worse than on screen: #fff0bf against the
                 leave chip's #fff1c7 is a difference of six in one channel. */
              .attendance-monthly-print .status-late {
                background: #fbd5e6 !important;
                color: rgb(var(--c-black-2)) !important;
                box-shadow: inset 0 0 0 1px rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .status-absent {
                background: #ffdede !important;
                color: rgb(var(--c-black-2)) !important;
                box-shadow: inset 0 0 0 1px rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .status-holiday {
                background: #e8eef8 !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .status-leave {
                background: #fff1c7 !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .status-half-day {
                background: #eee3f8 !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .report-heading {
                display: flex !important;
                justify-content: center !important;
                gap: 12px !important;
                margin-bottom: 3px !important;
                font-size: 10px !important;
                font-weight: 400 !important;
                text-align: center !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .print-legend {
                margin-top: 4px !important;
                font-size: 8px !important;
                color: rgb(var(--c-black-2)) !important;
              }

              .attendance-monthly-print .legend-mark {
                height: 14px !important;
                min-width: 14px !important;
                font-size: 8px !important;
              }
            }
          `}
        </style>
        {/* The heading sits in the table's own toolbar row, centred, beside the
            Columns button -- no band of its own (owner, 31 Dec 2026). On a
            phone it stays above, in the flow. */}
        <div className="relative">
        <div className="report-heading pointer-events-none flex flex-col items-center justify-center gap-0.5 px-3 pt-2 text-center text-sm font-semibold text-slate-700 sm:absolute sm:inset-x-0 sm:top-2 dark:text-slate-100">
          <div>{t('hrmUi.amr_monthHeading', { month: monthName, year })}</div>
        </div>
        <Table
          columns={matrixColumns}
          data={reportRows}
          noDataMessage={t('uiLabel.No attendance data found')}
          footerRows={matrixFooterRows}
          getRowKey={(row: any) => row.employee_id || row.employee_name}
          className="shadow-none"
          tableClassName="text-sm"
        />
        </div>

        <div className="print-legend flex flex-wrap items-center border-t border-[rgb(var(--c-border))] bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          <span className="legend-chip"><span className="legend-mark status-present">{statusGlyph('✓')}</span> {t('hrmAttReport.status_present')}</span>
          <span className="legend-chip"><span className="legend-mark status-late">{statusGlyph('!')}</span> {t('hrmAttReport.status_late')}</span>
          <span className="legend-chip"><span className="legend-mark status-weekly">W</span> {t('hrmAttReport.status_weekly_holiday')}</span>
          <span className="legend-chip"><span className="legend-mark status-holiday">H</span> {t('hrmAttReport.status_holiday')}</span>
          <span className="legend-chip"><span className="legend-mark status-absent">{statusGlyph('✕')}</span> {t('hrmAttReport.status_absent')}</span>
          <span className="legend-chip"><span className="legend-mark status-leave">L</span> {t('hrmAttReport.status_leave')}</span>
          <span className="legend-chip"><span className="legend-mark status-half-day">½</span> {t('hrmAttReport.status_half_day')}</span>
          <span className="legend-chip"><span className="legend-mark legend-total">T</span> {t('uiLabel.Present Days')}</span>
          <span className="legend-chip">
            <span className="legend-mark status-present mark-other-branch">{statusGlyph('✓')}</span>
            {t('hrmUi.amr_anotherBranchLegend')}
          </span>
        </div>
      </div>

      <div className="fixed left-[-10000px] top-0">
        <AttendanceMonthlyMatrixPrint
          ref={printRef}
          monthName={monthName}
          year={year}
          monthIndex={monthIndex}
          days={days}
          daysInMonth={daysInMonth}
          reportRows={reportRows}
          dayTotals={dayTotals}
          grandTotal={grandTotal}
        />
      </div>
      {paper.node}
    </div>
  );
};

export default AttendanceMonthlyMatrixReport;
