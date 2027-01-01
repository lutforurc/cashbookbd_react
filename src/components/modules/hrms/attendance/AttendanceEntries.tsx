import React, { useEffect, useState } from 'react';
import { FiCheck, FiEdit2, FiRefreshCcw, FiSave, FiSearch, FiTrash2, FiUser, FiUsers, FiX } from 'react-icons/fi';
import { TbFaceId, TbPencil } from 'react-icons/tb';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { fetchEmployeeSettings } from '../employee/employeeSlice';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import InputTimePicker from '../../../utils/fields/InputTimePicker';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import SideDrawer from '../../../utils/components/SideDrawer';
import useEscapeClose from '../../../utils/utils-functions/useEscapeClose';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { useTooltip } from '../../../utils/others/useTooltip';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import {
  approveAttendanceEntry,
  bulkClearAttendanceEntries,
  bulkSaveAttendanceEntries,
  deleteAttendanceEntry,
  fetchAttendanceEntries,
  fetchShiftRosters,
  fetchAttendanceShifts,
  saveAttendanceEntry,
} from './attendanceSlice';
import { fetchEmployeeById } from '../employee/employeeSlice';
import { hasPermission } from '../../../utils/permissionChecker';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import { TAB_BAR, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import SingleEmployeeAttendance from './SingleEmployeeAttendance';
import StateIcon from './StateIcon';
import { parseSnapshot, timesText } from './correctionChange';
import { localDate } from '../localDate';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';
import HeldPane from '../../../utils/others/HeldPane';

const today = () => localDate();

const sectionLabelClass = `${FIELD_LABEL} text-sm`;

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
  { id: 'present', name: 'hrmAttReport.status_present' },
  { id: 'absent', name: 'hrmAttReport.status_absent' },
  { id: 'half_day', name: 'hrmAttReport.status_half_day' },
  { id: 'leave', name: 'hrmAttReport.status_leave' },
  { id: 'holiday', name: 'hrmAttReport.status_holiday' },
  { id: 'weekly_holiday', name: 'hrmAttReport.status_weekly_holiday' },
  { id: 'late', name: 'hrmAttReport.status_late' },
  { id: 'early_out', name: 'hrmAttReport.status_early_out' },
  { id: 'pending', name: 'hrmAttReport.status_pending' },
];

const employmentTypeOptions = [
  { id: 'monthly', name: 'hrmSetup.monthlyEmployee' },
  { id: 'daily', name: 'hrmSetup.dailyLabour' },
  { id: 'shifting', name: 'hrmSetup.shiftEmployee' },
];

const initialForm = () => ({
  id: '',
  employee_id: '',
  employee_name: '',
  branch_id: '',
  shift_id: '',
  attendance_date: today(),
  in_time: '',
  out_time: '',
  status: 'present',
  remarks: '',
  employment_type: 'monthly',
  attendance_policy_id: '',
  default_shift_id: '',
  overtime_eligible: '0',
  daily_wage: '',
  ot_rate: '',
  standard_work_minutes: '',
});

const timeOnly = (value: any) => {
  if (!value) return '';
  const match = String(value).match(/(\d{1,2}:\d{2})/);
  return match ? match[1] : '';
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

const isLateAttendance = (row: any) => {
  const inMinutes = parseTimeMinutes(row?.in_time);
  const shiftStartMinutes = parseTimeMinutes(row?.shift_start_time || row?.start_time);
  const graceMinutes = Number(row?.grace_minutes || 0);

  return row?.status === 'late' || (
    row?.status === 'present'
    && inMinutes !== null
    && shiftStartMinutes !== null
    && inMinutes > shiftStartMinutes + graceMinutes
  );
};

const displayStatus = (row: any) => (isLateAttendance(row) ? 'late' : row?.status);

const shiftWorkMinutes = (shift: any) => {
  const startMinutes = parseTimeMinutes(shift?.start_time || shift?.shift_start_time);
  const endMinutes = parseTimeMinutes(shift?.end_time || shift?.shift_end_time);
  if (startMinutes === null || endMinutes === null) return 0;
  return endMinutes >= startMinutes ? endMinutes - startMinutes : (24 * 60 - startMinutes) + endMinutes;
};

const workedMinutes = (data: any) => {
  const inMinutes = parseTimeMinutes(data?.in_time);
  const outMinutes = parseTimeMinutes(data?.out_time);
  if (inMinutes === null || outMinutes === null) return 0;
  return outMinutes >= inMinutes ? outMinutes - inMinutes : (24 * 60 - inMinutes) + outMinutes;
};

const attendanceOvertimeMinutes = (data: any, shifts: any[]) => {
  if (data?.employment_type === 'monthly' && !Number(data?.overtime_eligible || 0)) return 0;
  const shift = shifts.find((item: any) => String(item.id) === String(data?.shift_id || data?.default_shift_id));
  const standardMinutes = Number(data?.standard_work_minutes || shiftWorkMinutes(shift) || 0);
  const minutes = workedMinutes(data);
  if (!minutes || !standardMinutes) return 0;
  return Math.max(0, minutes - standardMinutes);
};

const formatOtHours = (minutes: number | string) => (Number(minutes || 0) / 60).toFixed(2);

const attendanceRowKey = (row: any) => {
  if (row?.id) return `id:${row.id}`;
  return `employee:${row?.employee_id || ''}:date:${String(row?.attendance_date || '').slice(0, 10)}`;
};

const selectedShift = (shiftId: any, shifts: any[]) =>
  shifts.find((shift: any) => String(shift.id) === String(shiftId));

const selectedShiftNightFlag = (shiftId: any, shifts: any[]) => {
  const shift = selectedShift(shiftId, shifts);
  if (!shift || shift.is_night_shift === undefined || shift.is_night_shift === null) return null;
  return Number(shift.is_night_shift) ? 1 : 0;
};

const attendanceShiftFilterParams = (shiftId: any, shifts: any[]) => {
  const isNightShift = selectedShiftNightFlag(shiftId, shifts);
  return isNightShift === null ? {} : { is_night_shift: isNightShift };
};

// Source as an icon; the word shows in the app's own bubble (useTooltip), not the browser's `title=`.
const SourceIcon = ({ Icon, label, className, corrected = false, tip }: { Icon: React.ComponentType<any>; label: string; className: string; corrected?: boolean; tip?: React.ReactNode }) => {
  const { anchorProps, tooltip } = useTooltip<HTMLSpanElement>(tip ?? label);
  return (
    <>
      <span {...anchorProps} tabIndex={0} className={`relative inline-flex items-center justify-center rounded-full p-1 ring-1 ${className}`}>
        <Icon className="h-6 w-6" strokeWidth={2.2} aria-hidden />
        {/* A device row someone changed by hand: a pencil on the face. */}
        {corrected && (
          <span aria-hidden className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-white ring-2 ring-[rgb(var(--c-surface))] dark:bg-amber-400 dark:text-black">
            <TbPencil className="h-2.5 w-2.5" strokeWidth={2.6} />
          </span>
        )}
        <span className="sr-only">{label}</span>
      </span>
      {tooltip}
    </>
  );
};

// A centred popup (the entry form, one row's approval). Escape or the X closes it.
const Popup = ({ open, onClose, title, width = 'max-w-3xl', children }: any) => {
  useEscapeClose(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={`max-h-[90vh] w-full ${width} overflow-y-auto rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text))] shadow-2xl dark:bg-graydark`}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-3">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-xl hover:bg-black/5 dark:hover:bg-white/10"><FiX /></button>
        </div>
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
};

const AttendanceEntries = ({ user, entryOnly = false }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const location = useLocation();
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  // Approving is its own permission: whoever enters a day need not approve it.
  const canApprove = hasPermission(settings?.data?.permissions || [], 'hrm.attendance.approve');
  const employeeSettings = useSelector((state: any) => state.employees?.employeeSettings);
  // The list can be narrowed to one department; '' keeps everyone.
  const [departmentId, setDepartmentId] = useState<string>('');
  const [settingsTried, setSettingsTried] = useState(false);
  const departmentOptions = [
    { id: '', name: t('uiLabel.All Department') },
    ...(Array.isArray(employeeSettings?.data?.data?.departments) ? employeeSettings.data.data.departments : []),
  ];
  const branches = branchDdlData?.protectedData?.data || [];
  const shifts = Array.isArray(attendance.shifts) ? attendance.shifts : [];
  const entries = Array.isArray(attendance.entries) ? attendance.entries : [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';

  const [form, setForm] = useState<any>({ ...initialForm(), branch_id: userBranchId });
  const [filters, setFilters] = useState<any>({ date_from: today(), date_to: today(), branch_id: userBranchId });
  const [buttonLoading, setButtonLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkApproveLoading, setBulkApproveLoading] = useState(false);
  const [bulkClearLoading, setBulkClearLoading] = useState(false);
  const [showBulkClearConfirm, setShowBulkClearConfirm] = useState(false);
  const [deleteConfirmRow, setDeleteConfirmRow] = useState<any | null>(null);
  const [deletingAttendanceId, setDeletingAttendanceId] = useState<number | null>(null);
  const [bulkLoadedKey, setBulkLoadedKey] = useState('');
  const [pendingRows, setPendingRows] = useState<Record<string, any>>({});
  const [employeeMeta, setEmployeeMeta] = useState<any>(null);
  const [rosterMessage, setRosterMessage] = useState('');
  // Drafts the API refused with entry_exists: the day already has an entry,
  // and it is only replaced when the clerk says so here.
  const [replaceConfirm, setReplaceConfirm] = useState<{ draft: any; existing: any }[]>([]);
  const [replaceLoading, setReplaceLoading] = useState(false);
  // An approved day the clerk wants to change: asked first, because the change
  // sends it back to pending for re-approval (the API wants confirm_approved).
  const [approvedEditRow, setApprovedEditRow] = useState<any | null>(null);
  // The last day of a range fill. Kept apart from the filters' own date_to:
  // this one is a thing about to be written, not a report window.
  const [rangeTo, setRangeTo] = useState('');
  const [rangeConfirm, setRangeConfirm] = useState(false);
  const [rangeApproveConfirm, setRangeApproveConfirm] = useState(false);
  // The entry form and the range fill live in side drawers; the page itself is
  // the filter and the list.
  const [entryOpen, setEntryOpen] = useState(false);
  // One row's approval popup.
  const [approvalRow, setApprovalRow] = useState<any | null>(null);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  // Register = many employees per day; single = one employee, a month or a day.
  const [tab, setTab] = useState<'register' | 'single'>('register');
  const manualAttendanceEdit = (location.state as any)?.manualAttendanceEdit;
  const displayEntries = entries.map((row: any) => {
    const pendingRow = pendingRows[attendanceRowKey(row)];
    return pendingRow ? { ...row, ...pendingRow, __pending: true } : row;
  });

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(fetchAttendanceShifts());
    // The first list waits for the departments (or their failure): it opens
    // on the smallest department, not on everyone, so it comes back fast.
    Promise.resolve(dispatch(fetchEmployeeSettings())).finally(() => setSettingsTried(true));
  }, [dispatch]);

  useEffect(() => {
    if (!settingsTried) return;
    const departments: any[] = Array.isArray(employeeSettings?.data?.data?.departments) ? employeeSettings.data.data.departments : [];
    const smallest = departments
      .filter((d) => Number(d.employee_count) > 0)
      .sort((a, b) => Number(a.employee_count) - Number(b.employee_count) || Number(a.id) - Number(b.id))[0];
    const firstDepartment = smallest ? String(smallest.id) : '';
    setDepartmentId(firstDepartment);
    const nextFilters = { date_from: today(), date_to: today(), branch_id: userBranchId, department_id: firstDepartment };

    setForm((prev: any) => ({
      ...prev,
      branch_id: prev.branch_id || userBranchId,
    }));
    setFilters((prev: any) => ({
      ...prev,
      branch_id: prev.branch_id || userBranchId,
    }));
    dispatch(fetchAttendanceEntries(nextFilters));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, userBranchId, settingsTried]);

  useEffect(() => {
    if (!manualAttendanceEdit) return;

    const editDate = String(manualAttendanceEdit.attendance_date || today()).slice(0, 10);
    const nextFilters = {
      date_from: editDate,
      date_to: editDate,
      branch_id: manualAttendanceEdit.branch_id || '',
    };

    setFilters(nextFilters);
    dispatch(fetchAttendanceEntries(nextFilters));

    const editRow = { ...manualAttendanceEdit, attendance_date: editDate };
    if (manualAttendanceEdit.approval_status === 'approved') {
      setApprovedEditRow(editRow);
      return;
    }

    openEdit(editRow);
  }, [dispatch, manualAttendanceEdit]);

  const openEdit = (row: any) => {
    setForm({
      ...initialForm(),
      ...row,
      employee_name: row.employee_name,
      in_time: timeOnly(row.in_time),
      out_time: timeOnly(row.out_time),
    });
    setAdvancedOpen(false);
    setEntryOpen(true);
  };

  useEffect(() => {
    if (!form.employee_id || !form.attendance_date || employeeMeta?.employment_type !== 'shifting') return;
    loadRosterShift(form.employee_id, form.attendance_date, employeeMeta);
  }, [form.employee_id, form.attendance_date, employeeMeta?.employment_type]);

  const handleChange = (setter: any) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setter((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleShiftChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { value } = e.target;
    setForm((prev: any) => ({
      ...prev,
      shift_id: value,
      employee_id: '',
      employee_name: '',
    }));
    setEmployeeMeta(null);
    setRosterMessage('');
  };

  const handleEmploymentTypeChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { value } = e.target;
    setForm((prev: any) => ({
      ...prev,
      employment_type: value,
      employee_id: '',
      employee_name: '',
      attendance_policy_id: '',
      default_shift_id: '',
      overtime_eligible: '0',
      daily_wage: '',
      ot_rate: '',
      standard_work_minutes: '',
    }));
    setEmployeeMeta(null);
    setRosterMessage('');
  };

  const applyEmployeeAttendanceDefaults = (employee: any) => {
    const defaultShiftId = employee?.default_shift_id || employee?.attendance_shift_id || employee?.shift_id || '';
    setForm((prev: any) => ({
      ...prev,
      employment_type: employee?.employment_type || 'monthly',
      attendance_policy_id: employee?.attendance_policy_id || '',
      default_shift_id: defaultShiftId,
      shift_id: prev.shift_id || defaultShiftId,
      overtime_eligible: String(employee?.overtime_eligible ?? 0),
      daily_wage: employee?.daily_wage || '',
      ot_rate: employee?.ot_rate || '',
      standard_work_minutes: employee?.standard_work_minutes || '',
    }));
  };

  const loadRosterShift = async (employeeId: any, attendanceDate: any, employee: any = employeeMeta) => {
    if (!employeeId || !attendanceDate) return;
    if ((employee?.employment_type || '') !== 'shifting') {
      setRosterMessage('');
      return;
    }

    try {
      const rosters = await dispatch(fetchShiftRosters({ employee_id: employeeId, duty_date: attendanceDate })).unwrap();
      const roster = Array.isArray(rosters) ? rosters[0] : null;
      if (roster?.shift_id) {
        setForm((prev: any) => ({
          ...prev,
          shift_id: roster.shift_id,
          branch_id: roster.branch_id || prev.branch_id,
        }));
        setRosterMessage(`${t('hrmUi.ae_rosterLoaded')}${roster.shift_name ? `: ${roster.shift_name}` : ''}`);
        return;
      }

      setRosterMessage(t('hrmUi.ae_noRoster'));
    } catch (error: any) {
      setRosterMessage(error || t('hrmUi.ae_rosterLookupFailed'));
    }
  };

  const handleEmployeeSelect = async (option: any) => {
    const employeeId = option?.value || '';
    setForm((prev: any) => ({
      ...prev,
      employee_id: employeeId,
      employee_name: option?.label || '',
    }));
    setRosterMessage('');

    if (!employeeId) {
      setEmployeeMeta(null);
      return;
    }

    try {
      const employee = await dispatch(fetchEmployeeById(Number(employeeId))).unwrap();
      setEmployeeMeta(employee);
      applyEmployeeAttendanceDefaults(employee);
      await loadRosterShift(employeeId, form.attendance_date, employee);
    } catch {
      setEmployeeMeta(null);
    }
  };

  const bulkLoadKey = (data = form) => [
    data.attendance_date || '',
    data.branch_id || '',
    data.employment_type || '',
    data.shift_id || '',
    selectedShiftNightFlag(data.shift_id, shifts) ?? '',
  ].join('|');

  const normalizePayload = (data: any) =>
    Object.fromEntries(
      Object.entries({
        ...data,
        overtime_minutes: attendanceOvertimeMinutes(data, shifts),
      })
        .filter(([key]) => !['employee_name', 'approval_status', '__pending', 'shift_name', 'default_shift_id'].includes(key))
        .map(([key, value]) => [key, value === '' ? null : value]),
    );

  const loadEntries = (params = filters) => {
    setPendingRows({});
    dispatch(fetchAttendanceEntries({
      ...params,
      department_id: params.department_id ?? departmentId,
      employment_type: params.employment_type || form.employment_type,
      ...attendanceShiftFilterParams(params.shift_id, shifts),
    }));
  };

  const pendingRowsList = () => Object.values(pendingRows);

  const commitPendingRows = async () => {
    const drafts = pendingRowsList();
    if (drafts.length === 0) return { saved: 0, failed: 0 };

    const results = await Promise.allSettled(
      // An approved day the clerk confirmed is that very row: no second
      // "already exists, replace?" question for it.
      drafts.map((row: any) =>
        dispatch(saveAttendanceEntry(normalizePayload(row.confirm_approved ? { ...row, update_existing: true } : row))).unwrap(),
      ),
    );

    let saved = 0;
    let failed = 0;
    let firstError = '';
    const conflicts: { draft: any; existing: any }[] = [];
    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        failed++;
        firstError ||= String(result.reason || '');
      } else if (result.value?.code === 'entry_exists') {
        conflicts.push({ draft: drafts[i], existing: result.value?.data?.data?.existing || {} });
      } else if (result.value?.success === false) {
        failed++;
        firstError ||= result.value?.message || '';
      } else {
        saved++;
      }
    });

    // A locked month (salary sheet made) and the like: say why, not just that.
    if (firstError) toast.error(firstError);
    if (conflicts.length) setReplaceConfirm(conflicts);

    return { saved, failed, conflicts: conflicts.length };
  };

  const handleReplaceConfirmed = async () => {
    setReplaceLoading(true);
    try {
      const results = await Promise.allSettled(
        replaceConfirm.map(({ draft, existing }) =>
          dispatch(saveAttendanceEntry({
            ...normalizePayload(draft),
            update_existing: true,
            // The dialog said the day is approved and goes back to pending.
            ...(existing?.approval_status === 'approved' ? { confirm_approved: true } : {}),
          })).unwrap(),
        ),
      );
      const replaced = results.filter((r) => r.status === 'fulfilled' && r.value?.success !== false).length;
      const refused = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      if (refused) toast.error(String(refused.reason || ''));
      if (replaced) toast.success(t('attendanceEntry.replaced', { count: replaced }));
      setReplaceConfirm([]);
      loadEntries();
    } finally {
      setReplaceLoading(false);
    }
  };

  const approvalWord = (status: string) =>
    t(`attendanceEntry.approval_${['approved', 'rejected'].includes(status) ? status : 'pending'}`);

  const loadedListParams = (data = form) => ({
    branch_id: data.branch_id,
    shift_id: data.shift_id,
    employment_type: data.employment_type,
    ...attendanceShiftFilterParams(data.shift_id, shifts),
    date_from: data.attendance_date,
    date_to: data.attendance_date,
    in_time: data.in_time,
    out_time: data.out_time,
    status: data.status,
    remarks: data.remarks,
    include_employee_list: 1,
  });

  const reset = () => {
    setForm({ ...initialForm(), branch_id: userBranchId });
    setBulkLoadedKey('');
    setPendingRows({});
    setEmployeeMeta(null);
    setRosterMessage('');
  };

  const handleBulkLoad = () => {
    if (!form.attendance_date) {
      toast.error(t('hrmUi.ae_selectDate'));
      return;
    }

    const params = loadedListParams();

    setFilters((prev: any) => ({ ...prev, ...params }));
    setBulkLoadedKey(bulkLoadKey());
    loadEntries(params);
    setEntryOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.id && form.approval_status === 'approved' && !form.confirm_approved) {
      setApprovedEditRow(form);
      return;
    }
    if (!form.employee_id) {
      toast.error(t('hrmUi.ae_singleNeedsEmployee'));
      return;
    }
    if (form.employment_type === 'shifting' && !form.shift_id) {
      toast.error(t('hrmUi.ae_shiftNeedsRoster'));
      return;
    }
    setButtonLoading(true);
    try {
      const draftKey = attendanceRowKey(form);
      setPendingRows((prev) => ({
        ...prev,
        [draftKey]: {
          ...form,
          attendance_date: String(form.attendance_date || today()).slice(0, 10),
          in_time: form.in_time,
          out_time: form.out_time,
          __pending: true,
        },
      }));
      toast.success(t('hrmUi.ae_updatedInList'));
      setForm((prev: any) => ({
        ...initialForm(),
        branch_id: prev.branch_id,
        shift_id: prev.shift_id,
        attendance_date: prev.attendance_date,
        in_time: prev.in_time,
        out_time: prev.out_time,
        status: prev.status,
        remarks: prev.remarks,
      }));
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_listUpdateFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handleBulkSubmit = async () => {
    if (!form.attendance_date) {
      toast.error(t('hrmUi.ae_selectDate'));
      return;
    }
    if (bulkLoadedKey !== bulkLoadKey()) {
      toast.error(t('hrmUi.ae_loadBeforeBulk'));
      return;
    }

    setBulkLoading(true);
    try {
      const drafts = pendingRowsList();
      if (drafts.length > 0) {
        const result = await commitPendingRows();
        if (result.saved > 0) {
          toast.success(`${t('hrmUi.ae_pendingSavedUpdated', { count: result.saved })}${result.failed ? t('hrmUi.ae_failedSuffix', { count: result.failed }) : ''}`);
          setPendingRows({});
          loadEntries(filters.include_employee_list ? filters : loadedListParams());
        } else if (!result.conflicts) {
          toast.error(t('hrmUi.ae_pendingSaveFailed'));
        }
        return;
      }

      const response = await dispatch(bulkSaveAttendanceEntries(normalizePayload({
        branch_id: form.branch_id,
        shift_id: form.shift_id,
        employment_type: form.employment_type,
        ...attendanceShiftFilterParams(form.shift_id, shifts),
        attendance_date: form.attendance_date,
        in_time: form.in_time,
        out_time: form.out_time,
        status: form.status,
        remarks: form.remarks,
        update_existing: true,
      }))).unwrap();
      const result = response?.data?.data || response?.data || {};
      toast.success(response?.message || t('hrmUi.ae_bulkSaved', { created: result.created || 0, updated: result.updated || 0, skipped: result.skipped || 0 }));
      setFilters((prev: any) => ({
        ...prev,
        branch_id: form.branch_id || prev.branch_id,
        date_from: form.attendance_date,
        date_to: form.attendance_date,
      }));
      loadEntries(loadedListParams());
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_bulkFailed'));
    } finally {
      setBulkLoading(false);
    }
  };

  // How many days a range covers, counted the same way the API counts them:
  // both ends included.
  const rangeDayCount = (from?: string, to?: string) => {
    const start = dateFromString(from);
    const end = dateFromString(to);
    if (!start || !end || end < start) return 0;
    return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  };

  // The same payload as one day's Bulk Entry, with the range tacked on: the
  // API walks the days itself, so the screen sends what it always sent and
  // says how far to go.
  const handleRangeSubmit = async () => {
    if (!form.attendance_date || !rangeTo) {
      toast.error(t('hrmUi.ae_selectRange'));
      return;
    }
    if (rangeTo < form.attendance_date) {
      toast.error(t('hrmUi.ae_rangeBackwards'));
      return;
    }

    setBulkLoading(true);
    try {
      const response = await dispatch(bulkSaveAttendanceEntries(normalizePayload({
        branch_id: form.branch_id,
        shift_id: form.shift_id,
        employment_type: form.employment_type,
        ...attendanceShiftFilterParams(form.shift_id, shifts),
        attendance_date: form.attendance_date,
        date_to: rangeTo,
        in_time: form.in_time,
        out_time: form.out_time,
        status: form.status,
        remarks: form.remarks,
        // A day that already carries an entry keeps it, approved or not.
        update_existing: false,
      }))).unwrap();
      const result = response?.data?.data || response?.data || {};
      toast.success(response?.message || t('hrmUi.ae_rangeFilled', { created: result.created || 0, skipped: result.skipped || 0 }));
      setRangeConfirm(false);
      loadEntries(loadedListParams());
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_rangeFillFailed'));
    } finally {
      setBulkLoading(false);
    }
  };

  // A range can hold a month of entries, so the approvals go out in small
  // groups instead of all at once -- the same per-entry endpoint, paced.
  const approveEntryRows = async (rows: any[]) => {
    const pickMessage = (value: any) => {
      if (typeof value === 'string') return value;
      const errors = value?.errors ? Object.values(value.errors).flat().join(' ') : '';
      return value?.message || value?.msg || value?.error?.message || errors || '';
    };

    let approved = 0;
    let failed = 0;
    let message = '';
    for (let index = 0; index < rows.length; index += 10) {
      const results = await Promise.allSettled(
        rows.slice(index, index + 10).map((row: any) =>
          dispatch(
            approveAttendanceEntry({
              id: row.id,
              approval_status: 'approved',
              remarks: t('hrmUi.ae_remarkBulkApproved'),
            }),
          ).unwrap(),
        ),
      );
      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          approved += 1;
          if (!message) message = pickMessage(result.value);
        } else {
          failed += 1;
          if (!message) message = String(result.reason ?? '');
        }
      });
    }
    return { approved, failed, message };
  };

  // Every day of the range, one day at a time. The daily load is the path this
  // screen has always used, so the range cannot depend on the list endpoint
  // reading two dates at once.
  const rangeDays = (from?: string, to?: string) => {
    const start = dateFromString(from);
    const end = dateFromString(to);
    const days: string[] = [];
    if (!start || !end || end < start) return days;

    const cursor = new Date(start);
    while (cursor <= end && days.length < 31) {
      days.push(dateToString(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  };

  // One click over the whole range: read the days the Fill Range button wrote
  // and approve what came back still pending.
  const handleRangeApprove = async () => {
    if (!form.attendance_date || !rangeTo) {
      toast.error(t('hrmUi.ae_selectRange'));
      return;
    }
    if (rangeTo < form.attendance_date) {
      toast.error(t('hrmUi.ae_rangeBackwards'));
      return;
    }

    const days = rangeDays(form.attendance_date, rangeTo);
    if (days.length === 0) {
      toast.error(t('hrmUi.ae_selectRange'));
      return;
    }
    if (days.length > 31) {
      toast.error(t('hrmUi.ae_rangeMax31'));
      return;
    }

    setBulkApproveLoading(true);
    try {
      const pendingResult = await commitPendingRows();
      if (pendingResult.failed > 0) {
        toast.error(t('hrmUi.ae_pendingSaveFailedCount', { count: pendingResult.failed }));
        return;
      }

      // Every row of the day, page by page: the list answers 100 at most per
      // page (20 by default), and a day past that left people pending.
      const loadDayEntries = async (day: string) => {
        const perPage = 100;
        const all: any[] = [];
        for (let page = 1; page <= 50; page++) {
          const rows = await dispatch(fetchAttendanceEntries({
            branch_id: form.branch_id,
            department_id: departmentId,
            employment_type: form.employment_type,
            ...attendanceShiftFilterParams(form.shift_id, shifts),
            date_from: day,
            date_to: day,
            per_page: perPage,
            page,
          })).unwrap();
          const list = Array.isArray(rows) ? rows : [];
          all.push(...list);
          if (list.length < perPage) break;
        }
        return all;
      };
      const pendingOnes = (rows: any) =>
        (Array.isArray(rows) ? rows : []).filter(
          (row: any) => row?.id && !row?.is_leave_day && row?.approval_status !== 'approved',
        );

      const approvableEntries: any[] = [];
      for (const day of days) {
        approvableEntries.push(...pendingOnes(await loadDayEntries(day)));
      }

      if (approvableEntries.length === 0) {
        toast.info(t('hrmUi.ae_noPendingInRange'));
        setRangeApproveConfirm(false);
        return;
      }

      const outcome = await approveEntryRows(approvableEntries);

      // The HTTP code only says the request arrived. Reading the days back is
      // what says whether the entries turned approved.
      const touchedDays = Array.from(
        new Set(approvableEntries.map((row: any) => String(row.attendance_date || '').slice(0, 10))),
      ).filter((day) => days.includes(day));
      let stillPending = 0;
      for (const day of touchedDays) {
        stillPending += pendingOnes(await loadDayEntries(day)).length;
      }
      const approvedCount = Math.max(0, approvableEntries.length - stillPending);

      setRangeApproveConfirm(false);

      const reloadParams = {
        branch_id: form.branch_id,
        employment_type: form.employment_type,
        ...attendanceShiftFilterParams(form.shift_id, shifts),
        date_from: form.attendance_date,
        date_to: rangeTo,
      };
      setFilters((prev: any) => ({ ...prev, ...reloadParams }));
      loadEntries(reloadParams);

      const savedText = pendingResult.saved ? ` ${t('hrmUi.ae_savedCount', { count: pendingResult.saved })}` : '';
      if (approvedCount > 0) {
        toast.success(
          `${t('hrmUi.ae_rangeApprovalDone')}${savedText} ${t('hrmUi.ae_approvedCount', { count: approvedCount })}${stillPending ? t('hrmUi.ae_stillPendingSuffix', { count: stillPending }) : ''}`,
        );
      } else {
        toast.error(
          outcome.message || t('hrmUi.ae_noneApproved', { count: approvableEntries.length }),
        );
      }
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_rangeApproveFailed'));
    } finally {
      setBulkApproveLoading(false);
    }
  };

  const handleApproval = async (row: any, approval_status: 'approved' | 'rejected', remarks?: string) => {
    if (row.__pending) {
      toast.info(t('hrmUi.ae_savePendingFirst'));
      return;
    }

    try {
      const response = await dispatch(
        approveAttendanceEntry({
          id: row.id,
          approval_status,
          remarks: remarks || (approval_status === 'approved' ? t('hrmUi.ae_remarkApproved') : t('hrmUi.ae_remarkRejected')),
        }),
      ).unwrap();
      toast.success(response?.message || t('hrmUi.ae_approvalUpdated'));
      loadEntries();
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_approvalFailed'));
    }
  };

  // The list again without dropping the other unsaved rows (loadEntries clears them).
  const reloadKeepingDrafts = () =>
    dispatch(fetchAttendanceEntries({
      ...filters,
      department_id: filters.department_id ?? departmentId,
      employment_type: filters.employment_type || form.employment_type,
      ...attendanceShiftFilterParams(filters.shift_id, shifts),
    }));

  // One unsaved row: save it alone, then approve it when asked.
  const saveSingleRow = async (row: any, approve: boolean) => {
    setApprovalBusy(true);
    try {
      const res = await dispatch(saveAttendanceEntry(normalizePayload(row.confirm_approved ? { ...row, update_existing: true } : row))).unwrap();
      if (res?.code === 'entry_exists') {
        setApprovalRow(null);
        setReplaceConfirm([{ draft: row, existing: res?.data?.data?.existing || {} }]);
        return;
      }
      if (res?.success === false) {
        toast.error(res?.message || t('hrmUi.ae_pendingSaveFailed'));
        return;
      }
      setPendingRows((prev) => {
        const next = { ...prev };
        delete next[attendanceRowKey(row)];
        return next;
      });
      const id = res?.data?.data?.id || row.id;
      if (approve && id) {
        const approved = await dispatch(approveAttendanceEntry({ id, approval_status: 'approved', remarks: t('hrmUi.ae_remarkApproved') })).unwrap();
        toast.success(approved?.message || t('hrmUi.ae_approvalUpdated'));
      } else {
        toast.success(res?.message || t('hrmUi.ae_pendingSavedCount', { count: 1 }));
      }
      setApprovalRow(null);
      reloadKeepingDrafts();
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_approvalFailed'));
    } finally {
      setApprovalBusy(false);
    }
  };

  const decideRow = async (row: any, status: 'approved' | 'rejected', remarks?: string) => {
    setApprovalBusy(true);
    try {
      await handleApproval(row, status, remarks);
      setApprovalRow(null);
    } finally {
      setApprovalBusy(false);
    }
  };

  const handleDelete = (row: any) => {
    if (row.__pending) {
      toast.info(t('hrmUi.ae_pendingRemoveByReset'));
      return;
    }

    if (!row?.id) {
      toast.error(t('hrmUi.ae_rowNotFound'));
      return;
    }

    if (row.approval_status === 'approved') {
      toast.error(t('hrmUi.ae_cancelApprovalFirst'));
      return;
    }

    setDeleteConfirmRow(row);
  };

  const handleDeleteConfirmed = async () => {
    if (!deleteConfirmRow?.id) return;

    setDeletingAttendanceId(deleteConfirmRow.id);
    try {
      const response = await dispatch(deleteAttendanceEntry({ id: deleteConfirmRow.id })).unwrap();
      toast.success(response?.message || t('hrmUi.ae_deleted'));
      setDeleteConfirmRow(null);
      loadEntries();
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_deleteFailed'));
    } finally {
      setDeletingAttendanceId(null);
    }
  };
  const handleBulkApprove = async () => {
    const approvableEntries = displayEntries.filter((row: any) => row?.id && row?.approval_status !== 'approved');

    if (approvableEntries.length === 0 && pendingRowsList().length === 0) {
      toast.info(t('hrmUi.ae_noPendingForApproval'));
      return;
    }

    setBulkApproveLoading(true);
    try {
      const pendingResult = await commitPendingRows();
      if (pendingResult.failed > 0) {
        toast.error(t('hrmUi.ae_pendingSaveFailedCount', { count: pendingResult.failed }));
        return;
      }

      const results = await Promise.allSettled(
        approvableEntries.map((row: any) =>
          dispatch(
            approveAttendanceEntry({
              id: row.id,
              approval_status: 'approved',
              remarks: t('hrmUi.ae_remarkBulkApproved'),
            }),
          ).unwrap(),
        ),
      );

      const approvedCount = results.filter((result) => result.status === 'fulfilled').length;
      const failedCount = results.length - approvedCount;
      const savedText = pendingResult.saved ? ` ${t('hrmUi.ae_savedCount', { count: pendingResult.saved })}` : '';

      if (approvedCount > 0) {
        toast.success(`${t('hrmUi.ae_bulkApprovalDone')}${savedText} ${t('hrmUi.ae_approvedCount', { count: approvedCount })}${failedCount ? t('hrmUi.ae_failedSuffix', { count: failedCount }) : ''}`);
      } else if (pendingResult.saved > 0) {
        toast.success(t('hrmUi.ae_pendingSavedCount', { count: pendingResult.saved }));
      } else {
        toast.error(t('hrmUi.ae_bulkApprovalFailed'));
      }

      setPendingRows({});
      loadEntries();
    } finally {
      setBulkApproveLoading(false);
    }
  };

  const approvedEntriesForClear = displayEntries.filter((row: any) => row?.id && row?.approval_status === 'approved');

  const openBulkClearConfirm = () => {
    if (approvedEntriesForClear.length === 0) {
      toast.info(t('hrmUi.ae_noApprovedToClear'));
      return;
    }

    setShowBulkClearConfirm(true);
  };

  const handleBulkClearApprovedEntries = async () => {
    const approvedEntries = displayEntries.filter((row: any) => row?.id && row?.approval_status === 'approved');

    if (approvedEntries.length === 0) {
      toast.info(t('hrmUi.ae_noApprovedToClear'));
      setShowBulkClearConfirm(false);
      return;
    }

    setBulkClearLoading(true);
    try {
      const response = await dispatch(
        bulkClearAttendanceEntries({
          entry_ids: approvedEntries.map((row: any) => row.id),
          remarks: t('hrmUi.ae_remarkBulkCleared'),
        }),
      ).unwrap();
      const result = response?.data?.data || response?.data || {};
      toast.success(response?.message || t('hrmUi.ae_bulkCleared', { cleared: result.cleared || 0, skipped: result.skipped || 0 }));
      setShowBulkClearConfirm(false);
      loadEntries();
    } catch (error: any) {
      toast.error(error || t('hrmUi.ae_bulkClearFailed'));
    } finally {
      setBulkClearLoading(false);
    }
  };

  const columns = [
    {
      key: 'serial_no',
      header: t('uiLabel.Sl. No.'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => index + 1,
    },
    { key: 'attendance_date', header: t('uiLabel.Date'), width: '120px', render: (row: any) => chartDate(row.attendance_date) },
    { key: 'employee_name', header: t('uiLabel.Employee') },
    { key: 'employment_type', header: t('uiLabel.Type'), width: '84px', render: (row: any) => row.employment_type || '-' },
    { key: 'shift_name', header: t('uiLabel.Shift'), width: '110px', cellClass: 'truncate', render: (row: any) => <span title={row.shift_name || ''}>{row.shift_name || '-'}</span> },
    {
      key: 'attendance_source',
      header: t('uiLabel.Source'),
      // Five narrow columns (owner, 31 Dec 2026): the list fits without a sideways scroll.
      width: '88px',
      /**
       * ⚠️ WHERE THE ROW CAME FROM, not just that there is one. A face terminal
       * files rows here on its own, and a day the office corrected by hand looks
       * identical without this -- which is exactly the question asked when a
       * figure is disputed.
       */
      render: (row: any) => {
        const source = String(row.attendance_source || '').trim();

        // A row the list invented (an employee with no entry that day) has no
        // source at all; calling it "Manual" was a lie the column told.
        if (!source) {
          return <span className="text-slate-400">—</span>;
        }

        const label =
          source === 'biometric'
            ? t('attendanceEntry.sourceFace')
            : source === 'manual'
              ? t('attendanceEntry.sourceManual')
              : source.charAt(0).toUpperCase() + source.slice(1);
        const tone =
          source === 'biometric'
            ? 'bg-primary/10 text-primary'
            : 'bg-slate-500/10 text-slate-600 dark:text-slate-300';

        // Icon for the two known sources; the word stays as tooltip + screen-reader text.
        const Icon = source === 'biometric' ? TbFaceId : source === 'manual' ? TbPencil : null;
        // Light / dark / modern. `modern:` is :where() (no specificity), so `dark:` still wins in modern-dark.
        const iconTone =
          source === 'biometric'
            ? 'bg-emerald-100 text-emerald-600 ring-emerald-300 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/40 modern:bg-teal-50 modern:text-teal-600 modern:ring-teal-300'
            : 'bg-amber-100 text-amber-600 ring-amber-300 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/40 modern:bg-orange-50 modern:text-orange-600 modern:ring-orange-300';
        // A face row with a 'corrected' line: changed by hand after the device filed it.
        const corrected = source === 'biometric' && !!row.corrected_at;
        if (Icon) {
          // A small table, not a sentence: what the terminal recorded, the
          // times now, who changed them and when.
          const machine = parseSnapshot(row.machine_data);
          const when = row.corrected_at
            ? `${chartDate(String(row.corrected_at).slice(0, 10))} ${String(row.corrected_at).slice(11, 16)}`
            : '-';
          const tip = corrected ? (
            <div className="min-w-56 text-left">
              <div className="mb-2 flex items-center gap-1.5 border-b border-slate-600 pb-1.5 text-xs font-semibold text-amber-300 dark:border-slate-300 dark:text-amber-800">
                <TbPencil className="h-3.5 w-3.5" aria-hidden />
                {label} · {t('attendanceEntry.sourceCorrected')}
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                <dt className="text-slate-300 dark:text-slate-600">{t('attendanceEntry.machineTime')}</dt>
                <dd className={machine ? 'font-semibold text-white dark:text-slate-900' : 'italic text-amber-200 dark:text-amber-800'}>
                  {machine ? timesText(machine, t) : t('attendanceEntry.machineUnknown')}
                </dd>
                <dt className="text-slate-300 dark:text-slate-600">{t('attendanceEntry.nowTime')}</dt>
                <dd className="font-semibold text-white dark:text-slate-900">{timesText(row, t)}</dd>
                <dt className="text-slate-300 dark:text-slate-600">{t('attendanceEntry.changedBy')}</dt>
                <dd className="font-semibold text-white dark:text-slate-900">{row.corrected_by_name || '-'}</dd>
                <dt className="text-slate-300 dark:text-slate-600">{t('attendanceEntry.changedAt')}</dt>
                <dd className="font-semibold text-white dark:text-slate-900">{when}</dd>
              </dl>
            </div>
          ) : undefined;
          const fullLabel = corrected
            ? `${label} · ${t('attendanceEntry.sourceCorrected')}: ${t('attendanceEntry.machineTime')} ${machine ? timesText(machine, t) : t('attendanceEntry.machineUnknown')}, ${t('attendanceEntry.nowTime')} ${timesText(row, t)}, ${row.corrected_by_name || '-'}, ${when}`
            : label;
          return <SourceIcon Icon={Icon} label={fullLabel} className={iconTone} corrected={corrected} tip={tip} />;
        }

        return (
          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
        );
      },
    },
    { key: 'in_time', header: t('uiLabel.In'), width: '84px', render: (row: any) => timeOnly(row.in_time) || '-' },
    {
      key: 'out_time',
      header: t('uiLabel.Out'),
      width: '84px',
      // missing_out (from the API): an In, no Out, and the shift long over.
      render: (row: any) => Number(row.missing_out) === 1 ? (
        <span title={t('attendanceEntry.noOutHint')} className="inline-flex whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
          {t('attendanceEntry.noOut')}
        </span>
      ) : (timeOnly(row.out_time) || '-'),
    },
    {
      key: 'overtime_minutes',
      header: t('uiLabel.OT Hr.'),
      width: '72px',
      render: (row: any) => formatOtHours(row.overtime_minutes || attendanceOvertimeMinutes(row, shifts) || 0),
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      width: '64px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        const value = displayStatus(row);
        return (
          <StateIcon
            value={value}
            label={value ? t(`hrmAttReport.status_${value}`, { defaultValue: String(value).replace(/_/g, ' ') }) : ''}
          />
        );
      },
    },
    {
      key: 'approval_status',
      header: t('uiLabel.Approval'),
      width: '88px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        const value = row.__pending ? 'pending save' : row.approval_status;
        const label = row.__pending
          ? t('attendanceEntry.pendingSave')
          : value
            ? t(`hrmAttReport.status_${value}`, { defaultValue: String(value).replace(/_/g, ' ') })
            : '';
        if (row.is_leave_day) return <StateIcon value={value} label={label} />;
        return (
          // Looks pressable: a ring and a hand cursor, and the tooltip says what a click does.
          <button type="button" onClick={() => setApprovalRow(row)} className="cursor-pointer rounded-full p-1 ring-1 ring-[rgb(var(--c-border))] transition hover:bg-primary/10 hover:ring-primary [&_*]:cursor-pointer">
            <StateIcon value={value} label={`${label} — ${t('hrmUi.ae_clickToApprove')}`} />
          </button>
        );
      },
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: rowActionsWidth(5),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        // A leave day has nothing to act on: its note stands where the ⋮ would.
        row.is_leave_day ? (
          <span className="text-xs text-slate-500 dark:text-slate-300">{row.remarks || t('hrmUi.ae_approvedLeave')}</span>
        ) : (
          <RowActions>
              <RowAction kind="edit" title={t('attendanceEntry.edit')} onClick={() => {
                  if (row.approval_status === 'approved') {
                    setApprovedEditRow(row);
                    return;
                  }

                  openEdit(row);
                }} />
              {row.__pending && (
                <RowAction icon={FiCheck} tone="success" title={canApprove ? t('hrmUi.ae_saveApprove') : t('uiLabel.Save')} onClick={() => setApprovalRow(row)} />
              )}
              {canApprove && row.id && row.status === 'rejected' && (
                <RowAction icon={FiRefreshCcw} tone="warning" title={t('uiLabel.Cancel rejected')} onClick={() => handleApproval(row, 'approved', t('hrmUi.ae_remarkRestored'))} />
              )}
              {canApprove && row.id && row.approval_status !== 'approved' && row.status !== 'rejected' && (
                <RowAction icon={FiCheck} tone="success" title={t('uiLabel.Approve')} onClick={() => handleApproval(row, 'approved')} />
              )}
              {canApprove && row.id && row.approval_status !== 'rejected' && (
                <RowAction icon={FiX} tone="danger" title={row.approval_status === 'approved' ? t('hrmUi.ae_cancelApproval') : t('uiLabel.Reject')} onClick={() =>
                    handleApproval(
                      row,
                      'rejected',
                      row.approval_status === 'approved'
                        ? t('hrmUi.ae_remarkApprovalCancelled')
                        : t('hrmUi.ae_remarkRejectedFromList'),
                    )
                  } />
              )}
              {row.id && row.approval_status === 'rejected' && (
                <RowAction kind="delete" title={t('uiLabel.Delete attendance')} onClick={() => handleDelete(row)} />
              )}
          </RowActions>
        )
      ),
    },
  ];

  const overtimeMinutes = attendanceOvertimeMinutes(form, shifts);

  return (
    <div>
      {/* The walkthrough sits beside the heading, as it does on every other
          screen that has one, and only where the branch asked for them. */}
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={entryOnly ? t('uiLabel.Attendance Entry') : t('tabLabel.Attendance Register')} screen="attendance-entry" />
      </div>

      {!entryOnly && <div className={TAB_BAR}>
        {([
          { key: 'register', label: t('attendanceSingle.tabRegister'), icon: <FiUsers /> },
          { key: 'single', label: t('attendanceSingle.tabSingle'), icon: <FiUser /> },
        ] as const).map((item) => (
          <button key={item.key} type="button" onClick={() => setTab(item.key)} className={tabPill(tab === item.key)}>
            {item.icon}
            <TabLabel>{item.label}</TabLabel>
          </button>
        ))}
      </div>}

      <HeldPane switchKey={tab}>
      {tab === 'single' && <SingleEmployeeAttendance user={user} />}

      <div className={tab === 'single' ? 'hidden' : ''}>
      {attendance.loading && <Loader />}

      <Popup open={entryOpen} onClose={() => setEntryOpen(false)} title={t('uiLabel.Attendance Entry')}>
        <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className={sectionLabelClass}>{t('uiLabel.Employee')}</label>
            <EmployeeDropdownSearch
              id="employee_id"
              name="employee_id"
              placeholder={t('hrmSetup.searchEmployee')}
              value={form.employee_id ? { value: form.employee_id, label: form.employee_name || t('hrmUi.ae_employeeNo', { id: form.employee_id }) } : null}
              onSelect={handleEmployeeSelect}
              searchParams={{
                for_manual_attendance: 1,
                branch_id: form.branch_id,
                shift_id: form.shift_id,
                employment_type: form.employment_type,
                attendance_date: form.attendance_date,
                is_night_shift: selectedShiftNightFlag(form.shift_id, shifts),
              }}
            />
          </div>
          <div>
            <label className={sectionLabelClass}>{t('uiLabel.Branch')}</label>
            <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={branches}
 value={form.branch_id?.toString() ?? ''}
 onChange={handleChange(setForm)}
 className="w-full"
            />
          </div>
          <DropdownCommon id="shift_id" name="shift_id" label={t('uiLabel.Shift')} value={form.shift_id?.toString()} data={[{ id: '', name: t('hrmSetup.selectShift') }, ...shifts]} onChange={handleShiftChange} className="" />
          {/* Attendance Type sits with Shift rather than down among the times:
              the two decide each other -- picking a type reloads the shifts --
              and both have to be settled before a time means anything. */}
          <DropdownCommon id="employment_type" name="employment_type" label={t('uiLabel.Attendance Type')} value={form.employment_type} data={employmentTypeOptions.map((o) => ({ ...o, name: t(o.name) }))} onChange={handleEmploymentTypeChange} className="" />

          {/* When. The fields run on from here without a gap -- the grid fills
              itself, so tabbing from one lands on the next. */}
          <InputDatePicker
            id="attendance_date"
            name="attendance_date"
            label={t('uiLabel.Date')}
            selectedDate={dateFromString(form.attendance_date)}
            setSelectedDate={(date) => setForm((prev: any) => ({ ...prev, attendance_date: dateToString(date) }))}
            setCurrentDate={(date) => setForm((prev: any) => ({ ...prev, attendance_date: dateToString(date) }))}
            className="w-full"
          />
          <InputTimePicker name="in_time" label={t('uiLabel.In Time')} value={form.in_time || ''} onChange={handleChange(setForm)} />
          <InputTimePicker name="out_time" label={t('uiLabel.Out Time')} value={form.out_time || ''} onChange={handleChange(setForm)} />

          {/* What came of it. */}
          <DropdownCommon id="status" name="status" label={t('uiLabel.Status')} value={form.status} data={statusOptions.map((o) => ({ ...o, name: t(o.name) }))} onChange={handleChange(setForm)} className="" />
          <InputElement name="remarks" label={t('uiLabel.Remarks')} value={form.remarks || ''} onChange={handleChange(setForm)} />
          <InputElement name="overtime_minutes" label={t('uiLabel.OT Hr.')} type="number" value={formatOtHours(overtimeMinutes)} onChange={() => {}} disabled />
        </div>
        {rosterMessage && (
          <div className={`mt-2 text-sm ${rosterMessage.startsWith(t('hrmUi.ae_rosterLoaded')) ? 'text-emerald-600' : 'text-amber-600'}`}>
            {rosterMessage}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2 border-t border-[rgb(var(--c-border))] pt-3">
          <ButtonLoading
            type="submit"
            buttonLoading={buttonLoading}
            disabled={form.id && form.approval_status === 'approved' && !form.confirm_approved}
            label={form.employee_id ? t('hrmUi.ae_updateSingle') : t('hrmUi.ae_saveSingle')}
            // className={commandButtonClass}
            className =""
            icon={<FiSave className="mr-2" />}
          />
          <ButtonLoading
            type="button"
            onClick={handleBulkSubmit}
            buttonLoading={bulkLoading}
            label={t('uiLabel.Bulk Entry')}
            className =""
            icon={<FiUsers className="mr-2" />}
          />
          <ButtonLoading
            type="button"
            onClick={reset}
            label={t('uiLabel.Reset')}
            className =""
            icon={<FiRefreshCcw className="mr-2" />}
          />
          <ButtonLoading
            type="button"
            onClick={handleBulkLoad}
            label={t('uiLabel.Load')}
            className ="w-30"
            icon={<FiSearch className="mr-2" />}
          />
        </div>
        </form>
      </Popup>

      {/* A whole range in one go. It writes the same entry the Attendance
          Entry drawer holds (type, shift, times, status), so those settings
          come from there; this only says how far that entry should reach. */}
      <SideDrawer open={advancedOpen} onClose={() => setAdvancedOpen(false)} title={t('uiLabel.Advanced')}>
        <h3 className="mb-2 text-base font-semibold">{t('hrmUi.ae_fillDateRange')}</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {/* The same date the day above runs on -- one value in two boxes, so
              the sheet on screen and the first day of the fill cannot differ. */}
          <InputDatePicker
            id="range_from"
            name="range_from"
            label={t('uiLabel.Fill From')}
            selectedDate={dateFromString(form.attendance_date)}
            setSelectedDate={(date) => setForm((prev: any) => ({ ...prev, attendance_date: dateToString(date) }))}
            setCurrentDate={(date) => setForm((prev: any) => ({ ...prev, attendance_date: dateToString(date) }))}
            className="w-full"
          />
          <InputDatePicker
            id="range_to"
            name="range_to"
            label={t('uiLabel.Fill To')}
            selectedDate={dateFromString(rangeTo)}
            setSelectedDate={(date) => setRangeTo(dateToString(date))}
            setCurrentDate={(date) => setRangeTo(dateToString(date))}
            className="w-full"
          />
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
            {/* The confirm box (z-50) cannot show over the drawer, so the
                drawer steps aside before it asks. */}
            <ButtonLoading
              type="button"
              onClick={() => {
                setAdvancedOpen(false);
                setRangeConfirm(true);
              }}
              buttonLoading={bulkLoading}
              label={t('uiLabel.Fill Range')}
              className=""
              icon={<FiCheck className="mr-2" />}
            />
            {canApprove && <ButtonLoading
              type="button"
              onClick={() => {
                setAdvancedOpen(false);
                setRangeApproveConfirm(true);
              }}
              buttonLoading={bulkApproveLoading}
              disabled={bulkApproveLoading || !rangeTo}
              label={t('uiLabel.Approve Range')}
              icon={<FiCheck className="mr-2" />}
            />}
          </div>
          <p className="text-xs text-bodydark2 sm:col-span-2">
            {t('hrmUi.ae_rangeDrawerNote')}
          </p>
        </div>
      </SideDrawer>

      {!entryOnly && <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex items-center gap-3 border-b border-[rgb(var(--c-border))] px-4 py-2.5 sm:px-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-meta-3/10 text-meta-3">
            <FiSearch className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('attendanceEntry.filterTitle')}</h3>
            <p className="text-xs text-bodydark2">{t('attendanceEntry.filterHint')}</p>
          </div>
        </div>
        <div className="p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-2">
        {/* The fields share the width; the buttons sit beside them where there
            is room, else together at the right of the next line. They used to
            be squeezed into one fifth of a grid and stack in a column. */}
        <div className="contents [&>*]:min-w-[min(160px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1">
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
          <label className={sectionLabelClass}>{t('uiLabel.Branch')}</label>
          <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={branches}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange(setFilters)}
 className="w-full"
          />
        </div>
        </div>
        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
          <ButtonLoading
            type="button"
            onClick={() => loadEntries()}
            label={t('uiLabel.Load')}
            className ="min-w-[92px] whitespace-nowrap px-4"
            icon={<FiSearch className="mr-2" />}
          />
        {/* </div>
        <div className="flex items-end"> */}
          {canApprove && <ButtonLoading
            type="button"
            onClick={handleBulkApprove}
            buttonLoading={bulkApproveLoading}
            disabled={bulkApproveLoading || (pendingRowsList().length === 0 && entries.every((row: any) => row?.approval_status === 'approved'))}
            label={t('uiLabel.Bulk Approve')}
            className ="min-w-[135px] whitespace-nowrap px-4"
            icon={<FiCheck className="mr-2" />}
          />}
          <ButtonLoading
            type="button"
            onClick={openBulkClearConfirm}
            buttonLoading={bulkClearLoading}
            disabled={bulkClearLoading || approvedEntriesForClear.length === 0}
            label={t('uiLabel.Bulk Clear')}
            className ="min-w-[120px] whitespace-nowrap px-4"
            icon={<FiTrash2 className="mr-2" />}
          />
        </div>
        </div>
        </div>
      </div>}

      <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
              <FiUsers className="h-5 w-5" />
            </span>
            <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Attendance List')}</h3>
          </div>
          {/* ml-auto: wrapped under the title on a tablet, the controls stay
              at the right, in line with the buttons of the box above. */}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
            <div className="w-40">
              <DropdownCommon
                id="list_department_id"
                name="list_department_id"
                value={departmentId}
                data={departmentOptions}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  setDepartmentId(e.target.value);
                  loadEntries({ ...filters, department_id: e.target.value });
                }}
                className="w-full bg-transparent"
              />
            </div>
            <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {/* Every entry the department and filters match, not this page's rows. */}
              {t('hrmUi.ae_entriesCount', { count: Math.max(Number(attendance.entriesTotal) || 0, displayEntries.length) })}
            </span>
            {/* Only the days with an In and no Out; pressed again, every day. */}
            <button
              type="button"
              aria-pressed={!!filters.missing_out}
              title={t('attendanceEntry.noOutHint')}
              onClick={() => {
                const next = { ...filters, missing_out: filters.missing_out ? undefined : 1 };
                setFilters(next);
                loadEntries(next);
              }}
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-md border px-3 py-1.5 text-sm font-medium transition ${filters.missing_out
                ? 'border-amber-500 bg-amber-500 text-white'
                : 'border-[rgb(var(--c-border))] text-[rgb(var(--c-text))] hover:border-amber-500 hover:text-amber-600'}`}
            >
              {t('attendanceEntry.noOutOnly')}
            </button>
            <ButtonLoading
              type="button"
              onClick={() => {
                setEntryOpen(false);
                setAdvancedOpen(true);
              }}
              label={t('uiLabel.Advanced')}
              className=""
              icon={<FiCheck className="mr-2" />}
            />
            {entryOnly && (
              <ButtonLoading
                type="button"
                onClick={() => {
                  setAdvancedOpen(false);
                  setEntryOpen(true);
                }}
                label={t('uiLabel.Attendance Entry')}
                className=""
                icon={<FiEdit2 className="mr-2" />}
              />
            )}
          </div>
        </div>
        <Table columns={columns} data={displayEntries} />
      </div>

      <Popup open={!!approvalRow} onClose={() => !approvalBusy && setApprovalRow(null)} title={t('uiLabel.Approval')} width="max-w-md">
        {approvalRow && (() => {
          const row = approvalRow;
          const status = displayStatus(row);
          const approval = row.__pending ? 'pending save' : row.approval_status;
          const line = (label: string, value: React.ReactNode) => (
            <div className="flex items-center justify-between gap-3 border-b border-[rgb(var(--c-border))] py-1.5 last:border-0">
              <span className="text-sm text-bodydark2">{label}</span>
              <span className="text-sm font-medium">{value}</span>
            </div>
          );
          return (
            <>
              {line(t('uiLabel.Employee'), row.employee_name || '-')}
              {line(t('uiLabel.Date'), chartDate(row.attendance_date))}
              {line(t('uiLabel.In Time'), timeOnly(row.in_time) || '-')}
              {line(t('uiLabel.Out Time'), timeOnly(row.out_time) || '-')}
              {line(t('uiLabel.Status'), status ? t(`hrmAttReport.status_${status}`, { defaultValue: String(status).replace(/_/g, ' ') }) : '-')}
              {line(t('uiLabel.Approval'), row.__pending ? t('attendanceEntry.pendingSave') : approval ? t(`hrmAttReport.status_${approval}`, { defaultValue: String(approval) }) : '-')}
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                {row.__pending ? (
                  <>
                    <ButtonLoading type="button" variant="outline" disabled={approvalBusy} onClick={() => saveSingleRow(row, false)} label={t('uiLabel.Save')} icon={<FiSave className="mr-2" />} />
                    {canApprove && (
                      <ButtonLoading type="button" buttonLoading={approvalBusy} onClick={() => saveSingleRow(row, true)} label={t('hrmUi.ae_saveApprove')} icon={<FiCheck className="mr-2" />} />
                    )}
                  </>
                ) : !canApprove ? (
                  <p className="text-sm text-bodydark2">{t('hrmUi.ae_noApprovePermission')}</p>
                ) : (
                  <>
                    {row.approval_status !== 'rejected' && (
                      <ButtonLoading type="button" variant="outline" disabled={approvalBusy} onClick={() => decideRow(row, 'rejected', row.approval_status === 'approved' ? t('hrmUi.ae_remarkApprovalCancelled') : t('hrmUi.ae_remarkRejectedFromList'))} label={row.approval_status === 'approved' ? t('hrmUi.ae_cancelApproval') : t('uiLabel.Reject')} icon={<FiX className="mr-2" />} />
                    )}
                    {row.approval_status !== 'approved' && (
                      <ButtonLoading type="button" buttonLoading={approvalBusy} onClick={() => decideRow(row, 'approved')} label={t('uiLabel.Approve')} icon={<FiCheck className="mr-2" />} />
                    )}
                  </>
                )}
              </div>
            </>
          );
        })()}
      </Popup>

      {/* A range writes as many rows as the screen has ever written in a day,
          so it says which days and how many before it starts. */}
      <ConfirmModal
        show={rangeConfirm}
        title={t('uiLabel.Confirm Range Fill')}
        message={
          <>
            {t('hrmUi.ae_fillFor')}
            <span className="mt-1 block font-bold">
              {t('hrmUi.ae_rangeSpan', { from: chartDate(form.attendance_date), to: chartDate(rangeTo), count: rangeDayCount(form.attendance_date, rangeTo) })}
            </span>
            <span className="mt-1 block">
              {t('hrmUi.ae_rangeFillNote')}
            </span>
          </>
        }
        loading={bulkLoading}
        cancelLabel={t('uiLabel.Cancel')}
        confirmLabel={t('uiLabel.Fill Range')}
        onCancel={() => setRangeConfirm(false)}
        onConfirm={handleRangeSubmit}
        className="bg-primary hover:bg-primary/90"
      />

      {/* The same days as the fill above, approved as they stand: pending
          entries in the range, and nothing already approved is touched. */}
      <ConfirmModal
        show={rangeApproveConfirm}
        title={t('uiLabel.Confirm Range Approval')}
        message={
          <>
            {t('hrmUi.ae_approveRangeFrom')}
            <span className="mt-1 block font-bold">
              {t('hrmUi.ae_rangeSpan', { from: chartDate(form.attendance_date), to: chartDate(rangeTo), count: rangeDayCount(form.attendance_date, rangeTo) })}
            </span>
            <span className="mt-1 block">
              {t('hrmUi.ae_rangeApproveNote')}
            </span>
          </>
        }
        loading={bulkApproveLoading}
        cancelLabel={t('uiLabel.Cancel')}
        confirmLabel={t('uiLabel.Approve Range')}
        onCancel={() => setRangeApproveConfirm(false)}
        onConfirm={handleRangeApprove}
        className="bg-primary hover:bg-primary/90"
      />

      <ConfirmModal
        show={showBulkClearConfirm}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <>
            {t('hrmUi.ae_clearConfirm')}
            <span className="mt-1 block font-bold">
              {t('hrmUi.ae_approvedEntriesQ', { count: approvedEntriesForClear.length })}
            </span>
          </>
        }
        loading={bulkClearLoading}
        cancelLabel={t('uiLabel.Cancel')}
        confirmLabel={t('uiLabel.Confirm')}
        onCancel={() => setShowBulkClearConfirm(false)}
        onConfirm={handleBulkClearApprovedEntries}
        className="bg-danger hover:bg-danger/90"
      />
      <ConfirmModal
        show={Boolean(deleteConfirmRow)}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <>
            {t('hrmUi.ae_deleteFor')}
            <span className="mt-1 block font-bold">
              {deleteConfirmRow?.employee_name || t('hrmUi.ae_thisEmployee')}
            </span>
            <span className="mt-1 block">
              {t('hrmUi.ae_onDateQ', { date: deleteConfirmRow?.attendance_date ? chartDate(deleteConfirmRow.attendance_date) : t('hrmUi.ae_thisDate') })}
            </span>
          </>
        }
        loading={deletingAttendanceId === deleteConfirmRow?.id}
        cancelLabel={t('uiLabel.Cancel')}
        confirmLabel={t('uiLabel.Confirm')}
        onCancel={() => setDeleteConfirmRow(null)}
        onConfirm={handleDeleteConfirmed}
        className="bg-danger hover:bg-danger/90"
      />

      {/* An approved day changes only once the clerk knows it goes back to
          pending; the API refuses the edit without confirm_approved. */}
      <ConfirmModal
        show={Boolean(approvedEditRow)}
        title={t('attendanceEntry.approvedEditTitle')}
        message={t('attendanceEntry.approvedEditMessage', {
          name: approvedEditRow?.employee_name || '',
          date: approvedEditRow?.attendance_date ? chartDate(approvedEditRow.attendance_date) : '',
        })}
        cancelLabel={t('attendanceEntry.no')}
        confirmLabel={t('attendanceEntry.approvedEditYes')}
        onCancel={() => setApprovedEditRow(null)}
        onConfirm={() => {
          openEdit({ ...approvedEditRow, confirm_approved: true });
          setApprovedEditRow(null);
        }}
        className="bg-primary hover:bg-primary/90"
      />

      {/* The API never overwrites a day silently: it says what is there. */}
      <ConfirmModal
        show={replaceConfirm.length > 0}
        title={t('attendanceEntry.existsTitle')}
        message={
          <>
            {replaceConfirm.map(({ draft, existing }, i) => (
              <span key={i} className="mt-1 block">
                {t('attendanceEntry.existsMessage', {
                  name: existing.employee_name || draft.employee_name || '',
                  date: chartDate(existing.attendance_date || draft.attendance_date),
                  in: existing.in_time || '—',
                  out: existing.out_time || '—',
                  approval: approvalWord(existing.approval_status),
                })}
                {existing.approval_status === 'approved' && ` ${t('attendanceEntry.existsApprovedNote')}`}
              </span>
            ))}
          </>
        }
        loading={replaceLoading}
        cancelLabel={t('attendanceEntry.no')}
        confirmLabel={t('attendanceEntry.replaceYes')}
        onCancel={() => setReplaceConfirm([])}
        onConfirm={handleReplaceConfirmed}
        className="bg-primary hover:bg-primary/90"
      />
      </div>
      </HeldPane>
    </div>
  );
};

export default AttendanceEntries;
