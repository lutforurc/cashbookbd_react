import { buttonClass, ICON_BUTTON_QUIET, rowActionClass } from '../../../../theme/buttonStyles';
import { employeeNameOf } from '../../../../i18n/displayName';
import { TAB_BAR, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FiActivity,
  FiArrowLeft,
  FiCheck,
  FiClock,
  FiCopy,
  FiDownload,
  FiEdit2,
  FiLink,
  FiPlus,
  FiRefreshCcw,
  FiSave,
  FiSlash,
  FiTrash2,
  FiUpload,
  FiUserPlus,
  FiUsers,
  FiUserX,
  FiWifi,
  FiX,
  FiCheckCircle as FiStatusBoth,
  FiAlertTriangle as FiStatusNoCode,
  FiCpu as FiStatusDevice,
  FiUserMinus as FiStatusLeft,
  FiLoader as FiStatusRemoving,
} from 'react-icons/fi';
import { FaUser } from 'react-icons/fa';

/** One icon per member status, shared by the status column and its filter tab. */
const STATUS_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  both: FiStatusBoth,
  software: FiUpload,
  device: FiStatusDevice,
  nocode: FiStatusNoCode,
  left: FiStatusLeft,
  removing: FiStatusRemoving,
};
/** The icon's colour on a filter tab: whole class names, so Tailwind keeps them. */
const STATUS_ICON_TEXT: Record<string, string> = {
  both: 'text-emerald-500',
  software: 'text-amber-500',
  device: 'text-rose-500',
  nocode: 'text-slate-400',
  left: 'text-red-700',
  removing: 'text-slate-400',
};

const EMPTY_MEMBER_COUNTS: Record<string, number> = { all: 0, both: 0, software: 0, device: 0, nocode: 0, left: 0, removing: 0, face: 0, noface: 0 };
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FIELD_HEIGHT, FIELD_TRANSPARENT, fieldClass } from '../../../../theme/fieldStyles';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import FormToggleField from '../../../utils/utils-functions/FormToggleField';
import InputElement from '../../../utils/fields/InputElement';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import AttendanceDeviceAnalytics from './AttendanceDeviceAnalytics';
import Table from '../../../utils/others/Table';
import { RowAction, RowActions, RowMenuItem, rowActionsWidth } from '../../../utils/fields/RowActions';
import httpService from '../../../services/httpService';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import {
  API_HRMS_ATTENDANCE_DEVICES_URL,
  API_HRMS_ATTENDANCE_DEVICE_COMMANDS_URL,
  API_HRMS_ATTENDANCE_DEVICE_COMMAND_URL,
  API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL,
  API_HRMS_ATTENDANCE_DEVICE_PUNCHES_URL,
  API_HRMS_ATTENDANCE_DEVICE_STATUS_URL,
  API_HRMS_ATTENDANCE_DEVICE_STORE_URL,
  API_HRMS_ATTENDANCE_DEVICE_UPDATE_URL,
  API_HRMS_ATTENDANCE_MAPPING_DELETE_URL,
  API_HRMS_ATTENDANCE_MAPPING_UPDATE_URL,
  API_HRMS_ATTENDANCE_MAPPING_COPY_URL,
  API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL,
  API_HRMS_ATTENDANCE_MAPPING_URL,
  API_HRMS_ATTENDANCE_PUNCHES_REBUILD_URL,
} from '../../../services/apiRoutes';
import { localDate } from '../localDate';
import HeldPane from '../../../utils/others/HeldPane';

/** 13312 minutes → "9d 12h 25m"; parts that are zero are left out. */
const offlineDuration = (minutes: number, t: any) => {
  const total = Math.max(0, Math.floor(minutes));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  return [
    d ? t('hrmDevices.durDays', { n: d }) : '',
    h ? t('hrmDevices.durHours', { n: h }) : '',
    m || (!d && !h) ? t('hrmDevices.durMinutes', { n: m }) : '',
  ]
    .filter(Boolean)
    .join(' ');
};

/**
 * The face terminals, and who is enrolled on each of them.
 *
 * ⚠️ THE SERIAL NUMBER IS WHAT THE TERMINAL PROVES ITSELF WITH. It is the only
 * thing a device sends that identifies it, so the box says so in plain words:
 * a serial typed with a character wrong is a terminal whose punches are refused
 * and whose absence is only noticed at the end of the month.
 *
 * ⚠️ Mapping a code is retroactive. The office usually enrols the faces before
 * it gets round to matching them here, and the server keeps those early punches
 * precisely so this screen can claim them -- the count comes back with the
 * mapping so the person who did it can see that yesterday was recovered too.
 */

const deviceTypes = [
  { id: 'biometric', name: 'Biometric / Face' },
  { id: 'mobile', name: 'Mobile' },
  { id: 'web', name: 'Web' },
  { id: 'gps', name: 'GPS' },
  { id: 'other', name: 'Other' },
];

const emptyForm = {
  id: '',
  device_name: '',
  serial_no: '',
  device_code: '',
  device_type: 'biometric',
  branch_id: '',
  ip_address: '',
  comm_key: '',
  allowed_ips: '',
  status: 1,
};

const listFrom = (response: any) => {
  const value = response?.data;
  if (Array.isArray(value?.data?.data)) return value.data.data;
  if (Array.isArray(value?.data)) return value.data.data ?? value.data;
  if (Array.isArray(value)) return value;
  return [];
};

const itemFrom = (response: any) => response?.data?.data?.data ?? response?.data?.data ?? null;

/**
 * How far the terminal's clock has drifted, in words.
 *
 * ⚠️ MEASURED ON THE LAST RECORD IT SENT: the device stamps the punch, we stamp
 * when it arrived. Two minutes apart is a healthy push and says nothing; hours
 * mean every attendance time from that terminal is wrong by that much, and no
 * amount of correcting rows will fix tomorrow.
 */
const clockSkewLabel = (seconds?: number | null) => {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return '';
  const abs = Math.abs(Number(seconds));
  if (abs < 120) return '';

  const value =
    abs >= 3600
      ? i18n.t('hrmAttReport.workTimeHm', { h: Math.floor(abs / 3600), m: Math.round((abs % 3600) / 60) })
      : i18n.t('hrmAttReport.workTimeM', { m: Math.round(abs / 60) });

  return i18n.t(Number(seconds) > 0 ? 'hrmDevices.skewBehind' : 'hrmDevices.skewAhead', { value });
};

const formatDateTime = (value?: string | null) => {
  if (!value) return i18n.t('hrmDevices.never');
  const date = new Date(String(value).replace(' ', 'T'));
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

const AttendanceDevices = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [branchId, setBranchId] = useState(userBranchId);
  const [form, setForm] = useState<any>({ ...emptyForm, branch_id: userBranchId });
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // The mapping panel: which terminal is open, who is on it, and what is being
  // added to it.
  const [mappingDevice, setMappingDevice] = useState<any>(null);
  // ONE PAGE AT A TIME FROM THE SERVER (owner, 31 Dec 2026): with 5,000 staff the
  // browser must not hold the whole list. The server merges the mappings, the
  // terminal's own users and the staff with no code (devices/{id}/members), counts
  // every status for the filter tabs, filters and searches, and sends one page.
  const [memberRows, setMemberRows] = useState<any[]>([]);
  const [memberTotal, setMemberTotal] = useState(0);
  const [memberPage, setMemberPage] = useState(1);
  const [memberPerPage, setMemberPerPage] = useState(10);
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>(EMPTY_MEMBER_COUNTS);
  const [deviceUsersCount, setDeviceUsersCount] = useState(0);
  const [rowCodes, setRowCodes] = useState<Record<string, string>>({});
  const [memberSearch, setMemberSearch] = useState('');
  // What was typed, once typing has paused: one request per search, not per key.
  const [memberQuery, setMemberQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'both' | 'software' | 'device' | 'nocode' | 'left' | 'removing' | 'face' | 'noface'>('all');
  useEffect(() => {
    const timer = setTimeout(() => setMemberQuery(memberSearch.trim()), 300);
    return () => clearTimeout(timer);
  }, [memberSearch]);
  // A new filter, search or page size starts again at page 1.
  useEffect(() => {
    setMemberPage(1);
  }, [memberFilter, memberQuery, memberPerPage]);
  const [mappingLoading, setMappingLoading] = useState(false);
  const [mappingCode, setMappingCode] = useState('');
  const [mappingEmployee, setMappingEmployee] = useState<any>(null);
  const [mappingSaving, setMappingSaving] = useState(false);
  // The row being corrected, if any. Editing reuses the form above, so a code
  // does not have to be unmapped and re-added just to fix a typo.
  const [editingMapping, setEditingMapping] = useState<any>(null);

  /**
   * Two tabs, because the screen answers two questions: which terminals are
   * registered, and what the branch wants done with what they send.
   */
  const [tab, setTab] = useState<'devices' | 'settings' | 'analytics'>(() => {
    const asked = new URLSearchParams(window.location.search).get('tab');
    return asked === 'analytics' || asked === 'settings' ? asked : 'devices';
  });
  const [settings, setSettings] = useState<any>({
    auto_approve: false,
    missing_out_approval: false,
    retention_days: 0,
    commands_per_call: 10,
    server_enrollment: false,
    multi_device_template: false,
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  /**
   * The punch panel: the raw records the terminal sent, and what has been asked
   * of it. This is the screen for the morning after a device was installed --
   * device time beside received time is the only way to tell a wrong clock from
   * a lost record from a code nobody owns.
   */
  const [punchDevice, setPunchDevice] = useState<any>(null);

  // A device's own page replaces the list; start it at the top.
  const activeDevice = mappingDevice ?? punchDevice;
  useEffect(() => {
    if (activeDevice) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeDevice?.id]);
  const [showManual, setShowManual] = useState(false);
  const [bulkSaving, setBulkSaving] = useState('');
  const [bulkResult, setBulkResult] = useState<any[]>([]);
  const [punches, setPunches] = useState<any[]>([]);
  const [punchLoading, setPunchLoading] = useState(false);
  const [punchFrom, setPunchFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return localDate(date);
  });
  const [punchTo, setPunchTo] = useState(() => localDate());
  const [commands, setCommands] = useState<any[]>([]);
  const [commandSaving, setCommandSaving] = useState('');

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const loadDevices = async (branch = branchId) => {
    setLoading(true);
    try {
      const response = await httpService.get(API_HRMS_ATTENDANCE_DEVICES_URL, {
        params: branch ? { branch_id: branch } : {},
      });
      setRows(listFrom(response));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDevices(branchId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  const startNew = () => {
    setForm({ ...emptyForm, branch_id: branchId || userBranchId });
    setFormOpen(true);
  };

  const startEdit = (device: any) => {
    setForm({
      id: device.id,
      device_name: device.device_name || '',
      serial_no: device.serial_no || '',
      device_code: device.device_code || '',
      device_type: device.device_type || 'biometric',
      branch_id: device.branch_id ?? '',
      ip_address: device.ip_address || '',
      comm_key: device.comm_key || '',
      allowed_ips: device.allowed_ips || '',
      status: Number(device.status) === 1 ? 1 : 0,
    });
    setFormOpen(true);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((prev: any) => ({ ...prev, [name]: value }));
  };

  const saveDevice = async () => {
    if (!form.device_name.trim()) {
      toast.error(t('hrmDevices.nameRequired'));
      return;
    }
    if (!form.serial_no.trim()) {
      toast.error(t('hrmDevices.serialRequired'));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        device_name: form.device_name.trim(),
        serial_no: form.serial_no.trim(),
        device_code: form.device_code || null,
        device_type: form.device_type || 'biometric',
        branch_id: form.branch_id || null,
        ip_address: form.ip_address || null,
        comm_key: form.comm_key || null,
        allowed_ips: form.allowed_ips || null,
        status: Number(form.status) === 1 ? 1 : 0,
      };

      const response = form.id
        ? await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_UPDATE_URL}${form.id}`, payload)
        : await httpService.post(API_HRMS_ATTENDANCE_DEVICE_STORE_URL, payload);

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.saveFailed'));
        return;
      }

      toast.success(response?.data?.message || t('hrmDevices.saved'));
      setFormOpen(false);
      setForm({ ...emptyForm, branch_id: branchId || userBranchId });
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (device: any) => {
    try {
      const next = Number(device.status) === 1 ? 0 : 1;
      await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_STATUS_URL}${device.id}`, { status: next });
      toast.success(next === 1 ? t('hrmDevices.switchedOn') : t('hrmDevices.switchedOff'));
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.changeFailed'));
    }
  };

  const openMappings = async (device: any) => {
    setPunchDevice(null);
    setMappingDevice(device);
    setShowManual(false);
    setMemberRows([]);
    setMemberPage(1);
    setMappingCode('');
    setMappingEmployee(null);
    setEditingMapping(null);
    // The page itself is fetched by the effect below, now that the device is set.
  };

  // Guards against an older page answering after a newer one was asked for.
  const memberRequest = React.useRef(0);

  /** The current page of the device's people, with the counts for the filter tabs. */
  const loadMembers = async (deviceId: number | string) => {
    const ticket = ++memberRequest.current;
    setMappingLoading(true);
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}${deviceId}/members`, {
        params: { page: memberPage, per_page: memberPerPage, filter: memberFilter, search: memberQuery },
      });
      if (ticket !== memberRequest.current) return;
      const data = response?.data?.data?.data ?? response?.data?.data ?? {};
      setMemberRows(Array.isArray(data.rows) ? data.rows : []);
      setMemberTotal(Number(data.total || 0));
      setMemberCounts({ ...EMPTY_MEMBER_COUNTS, ...(data.counts || {}) });
      setDeviceUsersCount(Number(data.device_users || 0));
      if (data.page && Number(data.page) !== memberPage) setMemberPage(Number(data.page));
      setRowCodes({});
    } catch (error: any) {
      if (ticket === memberRequest.current && !error?.toastReported) {
        toast.error(error?.response?.data?.message || t('hrmDevices.employeesLoadFailed'));
      }
    } finally {
      if (ticket === memberRequest.current) setMappingLoading(false);
    }
  };

  // Kept by name: every action that changes a mapping or the terminal reloads the page in view.
  const loadDeviceUsers = (deviceId: number | string) => loadMembers(deviceId);
  const loadMappings = (deviceId: number | string) => loadMembers(deviceId);

  useEffect(() => {
    if (mappingDevice?.id) loadMembers(mappingDevice.id);
  }, [mappingDevice?.id, memberPage, memberPerPage, memberFilter, memberQuery]);

  /** Map one "No code" row with the code typed (or suggested) on that row. */
  const mapRow = async (row: any) => {
    if (!mappingDevice) return;
    const code = String(rowCodes[row.employee_id] ?? row.suggested_code ?? '').trim();
    if (!code) {
      toast.error(t('hrmDevices.codeRequired'));
      return;
    }
    setCommandSaving(`map_${row.employee_id}`);
    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_URL}${mappingDevice.id}/map`, {
        device_employee_code: code,
        employee_id: row.employee_id,
      });
      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.mapFailed'));
        return;
      }
      toast.success(t('hrmDevices.mapped'));
      await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.mapFailed'));
    } finally {
      setCommandSaving('');
    }
  };

  /** Give every "No code" employee a code at once (own code, else next free number). */
  const autoMapAll = async () => {
    if (!mappingDevice) return;
    setCommandSaving('auto_map');
    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}${mappingDevice.id}/auto-map`);
      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.mapFailedShort'));
        return;
      }
      toast.success(response?.data?.message);
      await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.mapFailedShort'));
    } finally {
      setCommandSaving('');
    }
  };

  const addMapping = async () => {
    if (!mappingDevice) return;
    if (!mappingCode.trim()) {
      toast.error(t('hrmDevices.codeRequired'));
      return;
    }
    if (!mappingEmployee?.value) {
      toast.error(t('hrmDevices.chooseEmployee'));
      return;
    }

    setMappingSaving(true);
    try {
      const response = editingMapping
        ? await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_UPDATE_URL}${editingMapping.id}`, {
            device_employee_code: mappingCode.trim(),
            employee_id: mappingEmployee.value,
          })
        : await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_URL}${mappingDevice.id}/map`, {
            device_employee_code: mappingCode.trim(),
            employee_id: mappingEmployee.value,
          });

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.mapFailed'));
        return;
      }

      const rebuilt = response?.data?.data?.data?.days_rebuilt;
      toast.success(
        editingMapping
          ? t('hrmDevices.mappingUpdated')
          : rebuilt
            ? t('hrmDevices.mappedRebuilt', { count: rebuilt })
            : t('hrmDevices.mapped'),
      );
      setMappingCode('');
      setMappingEmployee(null);
      setEditingMapping(null);
      await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.mapFailed'));
    } finally {
      setMappingSaving(false);
    }
  };

  /** Load an existing mapping into the form above, for a correction. */
  const startEditMapping = (mapping: any) => {
    setEditingMapping(mapping);
    setMappingCode(mapping.device_employee_code || '');
    setMappingEmployee(
      mapping.employee_id
        ? { value: mapping.employee_id, label: mapping.employee_name || `Employee ${mapping.employee_id}` }
        : null,
    );
  };

  const cancelEditMapping = () => {
    setEditingMapping(null);
    setMappingCode('');
    setMappingEmployee(null);
  };

  const removeMapping = async (mapping: any) => {
    try {
      await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_DELETE_URL}${mapping.id}`);
      toast.success(t('hrmDevices.mappingRemoved'));
      if (mappingDevice) await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.unmapFailed'));
    }
  };

  // -------------------------------------------------------- device settings

  const loadSettings = async () => {
    setSettingsLoading(true);
    try {
      const response = await httpService.get(API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL, {
        params: branchId ? { branch_id: branchId } : {},
      });
      const value = itemFrom(response);
      if (value) setSettings(value);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.settingsLoadFailed'));
    } finally {
      setSettingsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'settings') loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, branchId]);

  const saveSettings = async () => {
    setSettingsSaving(true);
    try {
      const response = await httpService.post(API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL, {
        branch_id: branchId || null,
        auto_approve: settings.auto_approve ? 1 : 0,
        // A day with an In and no Out waits for approval once its shift is over.
        missing_out_approval: settings.missing_out_approval ? 1 : 0,
        retention_days: Number(settings.retention_days || 0),
        commands_per_call: Math.min(100, Math.max(1, Number(settings.commands_per_call || 10))),
        // A terminal gone quiet: the bell notice always; an SMS to these numbers when on.
        offline_alert_sms: settings.offline_alert_sms ? 1 : 0,
        offline_alert_mobile: String(settings.offline_alert_mobile || ''),
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.settingsSaveFailed'));
        return;
      }

      toast.success(t('hrmDevices.settingsSaved'));
      const value = itemFrom(response);
      if (value) setSettings((prev: any) => ({ ...prev, ...value }));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.settingsSaveFailed'));
    } finally {
      setSettingsSaving(false);
    }
  };

  /**
   * Put this code and employee on the branch's other terminals.
   *
   * ⚠️ THE FACE IS NOT COPIED. Each terminal still enrols the person itself;
   * what travels is the code and the name, so a punch from any device lands on
   * the same employee.
   */
  const copyMapping = async (mapping: any) => {
    if (!mappingDevice) return;

    const others = rows.filter((device) => Number(device.id) !== Number(mappingDevice.id)).map((device) => Number(device.id));

    if (!others.length) {
      toast.info(t('hrmDevices.noOtherDevice'));
      return;
    }

    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_COPY_URL}${mapping.id}`, {
        device_ids: others,
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.copyFailed'));
        return;
      }

      toast.success(response?.data?.message || t('hrmDevices.copied'));
      await loadMappings(mappingDevice.id);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.copyFailed'));
    }
  };

  // ----------------------------------------------------------- punch panel

  /**
   * Every switched-on device of the chosen branch at once: "fetch" asks each for
   * its user list; "send" (a minute later) gives codes and sends whoever is missing.
   */
  const bulkSync = async (step: 'fetch' | 'send') => {
    setBulkSaving(step);
    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}bulk-sync`, {
        step,
        branch_id: branchId || undefined,
      });
      if (response?.data?.success === false) {
        toast.error(response.data.message || t('attendanceDevice.bulkFailed'));
        return;
      }
      toast.success(step === 'fetch' ? t('attendanceDevice.bulkFetched') : response?.data?.message);
      setBulkResult(step === 'send' ? listFrom(response) : []);
      if (step === 'send') loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('attendanceDevice.bulkFailed'));
    } finally {
      setBulkSaving('');
    }
  };

  const closeDevice = () => {
    setMappingDevice(null);
    setPunchDevice(null);
  };

  /** The two tabs of a device's page share one device; only one panel is open. */
  const switchDeviceTab = (key: 'employees' | 'punches') => {
    const device = activeDevice;
    if (!device) return;
    if (key === 'employees') {
      setPunchDevice(null);
      if (!mappingDevice) openMappings(device);
    } else {
      setMappingDevice(null);
      if (!punchDevice) openPunches(device);
    }
  };

  /** `range` opens the punches of those dates (the analytics "today" count), and the date boxes follow. */
  const openPunches = async (device: any, range?: { from: string; to: string }) => {
    setMappingDevice(null);
    setPunchDevice(device);
    setPunches([]);
    setCommands([]);
    if (range) {
      setPunchFrom(range.from);
      setPunchTo(range.to);
    }
    await Promise.all([loadPunches(device.id, range), loadCommands(device.id)]);
  };

  const loadPunches = async (deviceId: number | string, range?: { from: string; to: string }) => {
    setPunchLoading(true);
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_PUNCHES_URL}${deviceId}/punches`, {
        params: { date_from: range?.from ?? punchFrom, date_to: range?.to ?? punchTo },
      });
      setPunches(listFrom(response));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.punchesLoadFailed'));
    } finally {
      setPunchLoading(false);
    }
  };

  const loadCommands = async (deviceId: number | string) => {
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_COMMANDS_URL}${deviceId}/commands`);
      setCommands(listFrom(response));
    } catch {
      // A site a patch behind has no command queue; the panel still shows
      // punches, and the two buttons will say what happened on their own.
      setCommands([]);
    }
  };

  const queueCommand = async (
    action: 'sync_clock' | 'pull' | 'check' | 'delete_user' | 'send_user' | 'send_all' | 'send_missing' | 'pull_users' | 'delete_left',
    deviceEmployeeCode?: string,
  ) => {
    // Either panel can raise a command: the punch panel, or the employee list
    // when a face is being taken off the terminal.
    const device = punchDevice ?? mappingDevice;
    if (!device) return;

    setCommandSaving(action);
    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_COMMAND_URL}${device.id}/command`, {
        action,
        date_from: action === 'pull' ? punchFrom : undefined,
        date_to: action === 'pull' ? punchTo : undefined,
        device_employee_code: action === 'delete_user' || action === 'send_user' ? deviceEmployeeCode : undefined,
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.queueFailed'));
        return;
      }

      toast.success(
        action === 'send_user' || action === 'send_all' || action === 'send_missing' || action === 'delete_left'
          ? response?.data?.message
          : action === 'pull_users'
            ? t('attendanceDevice.fetchQueued')
          : action === 'pull'
          ? t('hrmDevices.queuedPull')
          : action === 'sync_clock'
            ? t('hrmDevices.queuedClock')
            : action === 'delete_user'
              ? t('hrmDevices.queuedDelete', { code: deviceEmployeeCode })
              : t('hrmDevices.queuedOther'),
      );
      if (punchDevice) {
        await loadCommands(punchDevice.id);
      }
      // A removal changes the row to "removing…" -- show it at once.
      if (mappingDevice && (action === 'delete_user' || action === 'delete_left')) {
        await loadMappings(mappingDevice.id);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.queueFailed'));
    } finally {
      setCommandSaving('');
    }
  };

  /**
   * Rewrite the day rows for the chosen dates from the punches on file.
   *
   * ⚠️ NOTHING IS ASKED OF THE DEVICE. The evidence is already in hand; this
   * only makes the stored days agree with it again -- the way back from a late
   * mapping, an offline week, or a rule that turned out wrong.
   */
  const rebuildDays = async () => {
    if (!punchDevice) return;

    setCommandSaving('rebuild');
    try {
      const response = await httpService.post(API_HRMS_ATTENDANCE_PUNCHES_REBUILD_URL, {
        date_from: punchFrom,
        date_to: punchTo,
        device_id: punchDevice.id,
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('hrmDevices.rebuildFailed'));
        return;
      }

      toast.success(response?.data?.message || t('hrmDevices.rebuilt'));
      await loadPunches(punchDevice.id);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmDevices.rebuildFailed'));
    } finally {
      setCommandSaving('');
    }
  };

  const summary = useMemo(
    () => [
      { label: t('hrmDevices.devices'), value: rows.length },
      { label: t('hrmDevices.onlineNow'), value: rows.filter((row) => Number(row.status) === 1).length },
      { label: t('hrmDevices.enrolled'), value: rows.reduce((sum, row) => sum + Number(row.mapped_employees || 0), 0) },
      { label: t('hrmDevices.punchesKept'), value: rows.reduce((sum, row) => sum + Number(row.punch_total || 0), 0) },
    ],
    [rows],
  );

  // ⚠️ NO COLUMN IS CUT (owner, 29 Dec 2026): Table draws every cell with `truncate`,
  // so each one here is told to wrap -- a long name, branch or date takes more lines
  // instead of ending in "...". The serial and Action columns hold nothing that wraps.
  const wrapCell = (column: any) =>
    column.key === 'sl_no' || column.key === 'actions'
      ? column
      : { ...column, cellClass: `whitespace-normal! break-words ${column.cellClass || ''}`.trim() };

  const columns = [
    {
      // Not 'serial_no': the device's Serial No. column below has that key.
      key: 'sl_no',
      header: t('hrmDevices.slNo'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => index + 1,
    },
    {
      key: 'device_name',
      header: t('hrmDevices.device'),
      // No width: the columns beside it are sized, so the name gets the room left over.
      render: (row: any) => (
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{row.device_name || '-'}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{row.device_code || t('hrmDevices.noDeviceCode')}</div>
        </div>
      ),
    },
    {
      // Not 'serial_no': Table treats that key as the row-number column and squeezes it to 56px.
      key: 'device_serial',
      header: t('hrmDevices.serialNo'),
      width: '150px',
      // One unbroken code: break it anywhere rather than let it run out of the cell.
      cellClass: 'break-all',
      render: (row: any) => <span className="font-mono text-xs">{row.serial_no || '-'}</span>,
    },
    {
      key: 'device_type',
      header: t('hrmDevices.type'),
      width: '110px',
      render: (row: any) =>
        (row.device_type ? t(`hrmDevices.type_${row.device_type}`, { defaultValue: row.device_type }) : '-'),
    },
    {
      key: 'branch_name',
      header: t('hrmDevices.branch'),
      width: '150px',
      render: (row: any) => <span title={row.branch_name || undefined}>{row.branch_name || '-'}</span>,
    },
    {
      key: 'mapped_employees',
      header: t('hrmDevices.employees'),
      width: '110px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => Number(row.mapped_employees || 0),
    },
    {
      key: 'punch_total',
      header: t('hrmDevices.punches'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => Number(row.punch_total || 0),
    },
    {
      key: 'last_seen_at',
      header: t('hrmDevices.lastContact'),
      width: '210px',
      render: (row: any) => {
        const skew = clockSkewLabel(row.clock_skew_seconds);

        return (
          <div>
            <span className={row.last_seen_at ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'}>
              {formatDateTime(row.last_seen_at)}
            </span>
            {row.is_offline ? (
              <div
                className="text-xs font-semibold text-danger"
                title={t('hrmDevices.offlineTitle')}
              >
                {row.minutes_since_seen === null ? t('hrmDevices.neverCalled') : t('hrmDevices.offlineFor', { n: offlineDuration(row.minutes_since_seen, t) })}
              </div>
            ) : null}
            {skew ? (
              <div className="text-xs font-semibold text-danger" title={t('hrmDevices.clockTitle')}>
                {t('hrmDevices.clockSkew', { skew })}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: t('hrmDevices.status'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            Number(row.status) === 1
              ? 'bg-success/10 text-success'
              : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
          }`}
        >
          {Number(row.status) === 1 ? t('hrmDevices.on') : t('hrmDevices.off')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('hrmDevices.actions'),
      width: rowActionsWidth(4),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <RowActions>
          <RowAction icon={FiActivity} tone="primary" title={t('hrmDevices.punchesTitle')} onClick={() => openPunches(row)} />
          <RowAction icon={FiEdit2} tone="warning" title={t('hrmDevices.editDevice')} onClick={() => startEdit(row)} />
          <RowAction icon={FiUsers} tone="primary" title={t('hrmDevices.employeesTitle')} onClick={() => openMappings(row)} />
          <RowAction
            icon={FiWifi}
            tone={Number(row.status) === 1 ? 'danger' : 'success'}
            title={Number(row.status) === 1 ? t('hrmDevices.switchOff') : t('hrmDevices.switchOn')}
            onClick={() => toggleStatus(row)}
          />
        </RowActions>
      ),
    },
  ].map(wrapCell);

  // The member list's page controls: one set above the table, the buttons again under it.
  // memberPerPage 0 = All (the same 10 / 20 / 30 / 50 / 100 / All box as every other list).
  const memberLastPage = memberPerPage > 0 ? Math.max(1, Math.ceil(memberTotal / memberPerPage)) : 1;
  const memberPagerButtons = (className?: string) => memberPerPage > 0 && memberTotal > memberPerPage ? (
    <Pagination className={className} currentPage={memberPage} totalPages={memberLastPage} handlePageChange={(next: number) => setMemberPage(Math.min(Math.max(next, 1), memberLastPage))} />
  ) : null;
  const memberPager = (
    <div className="flex flex-wrap items-center gap-3">
      <SelectOption
        value={memberPerPage > 0 ? String(memberPerPage) : ''}
        onChange={(event) => setMemberPerPage(Number(event.target.value) || 0)}
        className="shrink-0"
      />
      {memberPagerButtons('mt-0')}
    </div>
  );

  return (
    <div>
      <HelmetTitle title={t('hrmDevices.title')} />

      <div className={TAB_BAR}>
        {[
          { key: 'devices', label: t('hrmDevices.devices') },
          { key: 'analytics', label: t('attendanceDevice.an_tab') },
          { key: 'settings', label: t('hrmDevices.settings') },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as 'devices' | 'settings' | 'analytics')}
            className={tabPill(tab === item.key)}
          >
            <TabLabel>{item.label}</TabLabel>
          </button>
        ))}
      </div>
      <HeldPane switchKey={tab}>
      {/* Inside the held pane: a tab change waits for it. */}
      {loading && <Loader />}

      {tab === 'analytics' && (
        <AttendanceDeviceAnalytics
          branchId={branchId}
          onOpenDevice={(deviceId, view = 'all') => {
            const device = rows.find((d: any) => Number(d.id) === Number(deviceId));
            setTab('devices');
            if (!device) return;
            // A count opens just the people (or punches) it counted, not the whole device.
            if (view === 'today') {
              const today = localDate();
              openPunches(device, { from: today, to: today });
            } else if (view === 'punches') {
              openPunches(device);
            } else {
              setMemberSearch('');
              setMemberFilter(view);
              openMappings(device);
            }
          }}
          onGoDevices={() => {
            closeDevice();
            setTab('devices');
          }}
        />
      )}

      {tab === 'settings' && (
        <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{t('hrmDevices.settings')}</h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            {t('hrmDevices.settingsHint')}
          </p>

          {settingsLoading ? (
            <Loader />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="border border-[rgb(var(--c-border))] p-3">
                  <DropdownCommon
                    id="auto_approve"
                    name="auto_approve"
                    label={t('hrmDevices.autoApprove')}
                    value={settings.auto_approve ? '1' : '0'}
                    data={[
                      { id: '1', name: t('hrmDevices.autoApproveYes') },
                      { id: '0', name: t('hrmDevices.autoApproveNo') },
                    ]}
                    onChange={(event: any) =>
                      setSettings((prev: any) => ({ ...prev, auto_approve: event.target.value === '1' }))
                    }
                    className="font-medium"
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {t('hrmDevices.autoApproveHint')}
                  </p>
                </div>

                <div className="border border-[rgb(var(--c-border))] p-3">
                  <FormToggleField
                    label={t('hrmDevices.missingOutApproval')}
                    checked={Boolean(settings.missing_out_approval)}
                    onChange={(checked) => setSettings((prev: any) => ({ ...prev, missing_out_approval: checked }))}
                    className=""
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('hrmDevices.missingOutApprovalHint')}</p>
                </div>

                <div className="border border-[rgb(var(--c-border))] p-3">
                  <InputElement
                    id="retention_days"
                    name="retention_days"
                    label={t('hrmDevices.retention')}
                    type="number"
                    value={String(settings.retention_days ?? 0)}
                    onChange={(event: any) =>
                      setSettings((prev: any) => ({ ...prev, retention_days: event.target.value }))
                    }
                    className="w-full md:w-40"
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {t('hrmDevices.retentionHint')}
                  </p>
                </div>

                <div className="border border-[rgb(var(--c-border))] p-3">
                  <FormToggleField
                    label={t('hrmDevices.offlineAlertSms')}
                    checked={Boolean(settings.offline_alert_sms)}
                    onChange={(checked) => setSettings((prev: any) => ({ ...prev, offline_alert_sms: checked }))}
                    className=""
                  />
                  <div className="mt-2">
                    <InputElement
                      id="offline_alert_mobile"
                      name="offline_alert_mobile"
                      label={t('hrmDevices.offlineAlertMobile')}
                      type="text"
                      placeholder="01712345678, 01911111111"
                      value={String(settings.offline_alert_mobile ?? '')}
                      onChange={(event: any) => setSettings((prev: any) => ({ ...prev, offline_alert_mobile: event.target.value }))}
                      className="w-full"
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('hrmDevices.offlineAlertHint')}</p>
                </div>

                <div className="border border-[rgb(var(--c-border))] p-3">
                  <InputElement
                    id="commands_per_call"
                    name="commands_per_call"
                    label={t('attendanceDevice.perCall')}
                    type="number"
                    value={String(settings.commands_per_call ?? 10)}
                    onChange={(event: any) =>
                      setSettings((prev: any) => ({ ...prev, commands_per_call: event.target.value }))
                    }
                    className="w-full md:w-40"
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('attendanceDevice.perCallHint')}</p>
                </div>
              </div>

              <div className="mt-3">
                <ButtonLoading
                  onClick={saveSettings}
                  buttonLoading={settingsSaving}
                  disabled={settingsSaving}
                  label={t('hrmDevices.saveSettings')}
                  icon={<FiSave />}
                  className="px-5"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="border border-[rgb(var(--c-border))] p-3">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {t('hrmDevices.enrollTitle')}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t('hrmDevices.enrollHint')}
                  </p>
                </div>
                <div className="border border-[rgb(var(--c-border))] p-3">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {t('hrmDevices.sameEmployeeTitle')}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t('hrmDevices.sameEmployeeHint')}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <div className={tab === 'devices' ? '' : 'hidden'}>
      {!activeDevice && (<>
      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmDevices.branch')}</label>
            <BranchDropdown
              name="branch_id"
              branchDdl={[{ id: '', name: t('hrmDevices.allBranches') }, ...branches]}
              value={branchId}
              onChange={(event: any) => setBranchId(event.target.value)}
              className="w-full p-2 text-sm font-medium"
            />
          </div>
          <div className="flex items-end gap-2 md:col-span-2">
            <Button
              type="button"
              onClick={() => loadDevices()}
              className={buttonClass('default', 'px-5 text-sm')}
            >
              <FiRefreshCcw className="mr-2" /> {t('attendanceDevice.refresh')}
            </Button>
            <Button
              type="button"
              onClick={startNew}
              className={buttonClass('primary', 'px-5 text-sm')}
            >
              <FiPlus className="mr-2" /> {t('hrmDevices.registerDevice')}
            </Button>
          </div>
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

      {/* All devices at once: two buttons in order, then what each device got. */}
      {rows.length > 0 && (
        <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
          <div className="mb-2">
            <div className="text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
              {t('attendanceDevice.bulkTitle')}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t('attendanceDevice.bulkHint')}</div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <ButtonLoading
              onClick={() => bulkSync('fetch')}
              buttonLoading={bulkSaving === 'fetch'}
              disabled={!!bulkSaving}
              label={`1. ${t('attendanceDevice.bulkFetch')}`}
              icon={<FiDownload />}
              className="px-4"
            />
            <ButtonLoading
              onClick={() => bulkSync('send')}
              buttonLoading={bulkSaving === 'send'}
              disabled={!!bulkSaving}
              label={`2. ${t('attendanceDevice.bulkSend')}`}
              icon={<FiUpload />}
              className="px-4"
            />
          </div>
          {bulkResult.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {bulkResult.map((r: any) => (
                <li key={r.device_id} className="flex flex-wrap items-center gap-x-2 text-slate-700 dark:text-slate-200">
                  <FiCheck className="text-success" />
                  <span className="font-semibold">{r.device_name}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {t('attendanceDevice.bulkLine', { mapped: r.mapped, queued: r.queued })}
                    {r.removed > 0 && `, ${t('attendanceDevice.bulkRemoved', { removed: r.removed })}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {formOpen && (
        <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
              {form.id ? t('hrmDevices.editDeviceHeading') : t('hrmDevices.registerHeading')}
            </h3>
            <button type="button" onClick={() => setFormOpen(false)} className={ICON_BUTTON_QUIET}>
              <FiX />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <InputElement
              id="device_name"
              name="device_name"
              label={t('hrmDevices.deviceName')}
              value={form.device_name}
              onChange={handleChange}
              placeholder={t('hrmDevices.namePh')}
              className="w-full"
            />
            <InputElement
              id="serial_no"
              name="serial_no"
              label={t('hrmDevices.serialNumber')}
              value={form.serial_no}
              onChange={handleChange}
              placeholder={t('hrmDevices.serialPh')}
              className="w-full"
            />
            <InputElement
              id="device_code"
              name="device_code"
              label={t('hrmDevices.deviceCodeOptional')}
              value={form.device_code}
              onChange={handleChange}
              placeholder="GATE-1"
              className="w-full"
            />
            <DropdownCommon
              id="device_type"
              name="device_type"
              label={t('hrmDevices.type')}
              value={form.device_type}
              data={deviceTypes.map((type) => ({ ...type, name: t(`hrmDevices.type_${type.id}`) }))}
              onChange={handleChange}
              className="font-medium"
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmDevices.branch')}</label>
              <BranchDropdown
                name="branch_id"
                branchDdl={[{ id: '', name: t('hrmDevices.selectBranch') }, ...branches]}
                value={form.branch_id}
                onChange={handleChange}
                className="w-full p-2 text-sm font-medium"
              />
            </div>
            <InputElement
              id="ip_address"
              name="ip_address"
              label={t('hrmDevices.localIp')}
              value={form.ip_address}
              onChange={handleChange}
              placeholder="192.168.1.201"
              className="w-full"
            />
            <InputElement
              id="comm_key"
              name="comm_key"
              label={t('hrmDevices.commKey')}
              value={form.comm_key}
              onChange={handleChange}
              placeholder={t('hrmDevices.commKeyPh')}
              className="w-full"
            />
            {/* The office's public IP(s) the terminal calls from; the serial alone is printed on the device. */}
            <InputElement
              id="allowed_ips"
              name="allowed_ips"
              label={t('hrmDevices.allowedIps')}
              value={form.allowed_ips}
              onChange={handleChange}
              placeholder={t('hrmDevices.allowedIpsPh')}
              className="w-full"
            />
            <DropdownCommon
              id="status"
              name="status"
              label={t('hrmDevices.status')}
              value={String(form.status)}
              data={[
                { id: '1', name: t('hrmDevices.on') },
                { id: '0', name: t('hrmDevices.off') },
              ]}
              onChange={handleChange}
              className="font-medium"
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <ButtonLoading
              onClick={saveDevice}
              buttonLoading={saving}
              disabled={saving}
              label={t('hrmDevices.saveDevice')}
              icon={<FiSave />}
              className="px-5"
            />
            <Button
              type="button"
              onClick={() => setFormOpen(false)}
              className={buttonClass('outline', 'px-5 text-sm')}
            >
              {t('hrmDevices.cancel')}
            </Button>
          </div>

          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t('hrmDevices.terminalHint')}
          </p>
        </div>
      )}

      {/* The device list first: it is short, and it is where a device is chosen. */}
      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{t('hrmDevices.title')}</h3>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {t('hrmDevices.deviceCount', { count: rows.length })}
          </span>
        </div>
        <Table
          columns={columns}
          data={rows}
          perPage={20}
          noDataMessage={t('hrmDevices.noDevices')}
          rowClassName={(row: any) =>
            Number(row.id) === Number((mappingDevice ?? punchDevice)?.id) ? 'bg-blue-50 dark:bg-slate-700/60' : ''
          }
        />
      </div>
      </>)}

      {/* One device's own page: back to the list, and two tabs -- one job in view at a time. */}
      {activeDevice && (
        <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
          <div className="flex flex-wrap items-center gap-3 border-b border-[rgb(var(--c-border))] px-3 py-2">
            <button
              type="button"
              onClick={closeDevice}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              <FiArrowLeft /> {t('attendanceDevice.allDevices')}
            </button>
            <div className="min-w-0">
              <div className="truncate text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {activeDevice.device_name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {activeDevice.serial_no} · {activeDevice.branch_name || '—'}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 px-3 pb-2 pt-1">
            {(['employees', 'punches'] as const).map((key) => {
              const active = key === 'employees' ? !!mappingDevice : !!punchDevice;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => switchDeviceTab(key)}
                  className={tabPill(active)}
                >
                  <TabLabel>{t(`attendanceDevice.tab_${key}`)}</TabLabel>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mappingDevice && (
        <div id="device-panel" className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
          {/* Someone who left is still on the terminal and can still punch: say so loudly, one click to fix. */}
          {memberCounts.left > 0 && (
            <div className="mb-3 flex flex-col gap-2 border border-red-300 bg-red-50 p-3 sm:flex-row sm:items-center dark:border-red-700/60 dark:bg-red-900/20">
              <div className="flex-1 text-sm text-red-800 dark:text-red-300">
                <span className="font-semibold">{t('attendanceDevice.leftAlert', { count: memberCounts.left })}</span>{' '}
                {t('attendanceDevice.leftAlertHint')}
              </div>
              <ButtonLoading
                onClick={() => queueCommand('delete_left')}
                buttonLoading={commandSaving === 'delete_left'}
                disabled={commandSaving === 'delete_left'}
                label={`${t('attendanceDevice.removeLeft')} (${memberCounts.left})`}
                icon={<FiX />}
                variant="danger"
                className="px-4"
              />
            </div>
          )}

          {/* The three steps, in order. The step still to do is lit; a finished one shows a tick. */}
          {(() => {
            const fetched = deviceUsersCount > 0;
            const steps = [
              {
                no: 1,
                title: t('attendanceDevice.step1Title'),
                hint: t('attendanceDevice.step1Hint', { count: deviceUsersCount }),
                done: fetched,
                action: (
                  <div className="flex gap-2">
                    <ButtonLoading
                      onClick={() => queueCommand('pull_users')}
                      buttonLoading={commandSaving === 'pull_users'}
                      disabled={commandSaving === 'pull_users'}
                      label={t('attendanceDevice.fetchUsers')}
                      icon={<FiDownload />}
                      className="flex-1 px-3"
                      title={t('attendanceDevice.fetchUsersTitle')}
                    />
                    <Button
                      type="button"
                      onClick={() => loadDeviceUsers(mappingDevice.id)}
                      title={t('attendanceDevice.refresh')}
                      className={buttonClass('default', 'px-3')}
                    >
                      <FiRefreshCcw />
                    </Button>
                  </div>
                ),
              },
              {
                no: 2,
                title: t('attendanceDevice.step2Title'),
                hint: t('attendanceDevice.step2Hint', { count: memberCounts.nocode }),
                done: memberCounts.nocode === 0,
                action: (
                  <ButtonLoading
                    onClick={autoMapAll}
                    buttonLoading={commandSaving === 'auto_map'}
                    disabled={commandSaving === 'auto_map' || memberCounts.nocode === 0}
                    label={`${t('attendanceDevice.autoCode')} (${memberCounts.nocode})`}
                    icon={<FiUserPlus />}
                    className="w-full whitespace-nowrap px-3"
                    title={t('attendanceDevice.autoCodeTitle')}
                  />
                ),
              },
              {
                no: 3,
                title: t('attendanceDevice.step3Title'),
                hint: t('attendanceDevice.step3Hint', { count: memberCounts.software }),
                done: fetched && memberCounts.software === 0,
                action: (
                  <ButtonLoading
                    onClick={() => queueCommand('send_missing')}
                    buttonLoading={commandSaving === 'send_missing'}
                    disabled={commandSaving === 'send_missing' || memberCounts.software === 0}
                    label={`${t('attendanceDevice.send')} (${memberCounts.software})`}
                    icon={<FiUpload />}
                    className="w-full whitespace-nowrap px-3"
                    title={t('attendanceDevice.sendMissingTitle')}
                  />
                ),
              },
            ];
            const current = steps.find((s) => !s.done)?.no;
            return (
              <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-3">
                {steps.map((s) => (
                  <div
                    key={s.no}
                    className={`flex flex-col gap-2 border p-3 ${
                      s.no === current
                        ? 'border-primary bg-primary/5'
                        : 'border-[rgb(var(--c-border))] opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          s.done ? 'bg-success text-white' : s.no === current ? 'bg-primary text-white' : 'bg-slate-500 text-white'
                        }`}
                      >
                        {s.done ? <FiCheck /> : s.no}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{s.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{s.hint}</div>
                      </div>
                    </div>
                    <div className="mt-auto">{s.action}</div>
                  </div>
                ))}
              </div>
            );
          })()}

          {/* Mapping one employee by hand is the exception now -- rows map themselves; kept one click away. */}
          {!(showManual || editingMapping) ? (
            <button
              type="button"
              onClick={() => setShowManual(true)}
              className="mb-3 text-sm font-medium text-primary hover:underline"
            >
              + {t('attendanceDevice.manualMap')}
            </button>
          ) : (
            <div className="mb-3 flex flex-wrap items-end gap-2 border border-dashed border-[rgb(var(--c-border))] p-3">
              <InputElement
                id="device_employee_code"
                name="device_employee_code"
                label={t('hrmDevices.deviceCode')}
                value={mappingCode}
                onChange={(event: any) => setMappingCode(event.target.value)}
                placeholder={t('hrmDevices.codePh')}
                className="w-full md:w-52"
              />
              <div className="w-full md:w-72">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmDevices.employee')}</label>
                <EmployeeDropdownSearch
                  name="employee_id"
                  value={mappingEmployee}
                  placeholder={t('hrmDevices.searchEmployee')}
                  onSelect={(option: any) => setMappingEmployee(option)}
                  className=""
                />
              </div>
              <ButtonLoading
                onClick={addMapping}
                buttonLoading={mappingSaving}
                disabled={mappingSaving}
                label={editingMapping ? t('hrmDevices.update') : t('attendanceDevice.useCode')}
                icon={editingMapping ? <FiSave /> : <FiUserPlus />}
                className="px-4"
              />
              <Button
                type="button"
                onClick={() => {
                  cancelEditMapping();
                  setShowManual(false);
                }}
                className={buttonClass('outline', 'px-4 text-sm')}
              >
                {t('hrmDevices.cancel')}
              </Button>
            </div>
          )}

          {editingMapping && (
            <p className="mb-2 text-xs font-medium text-warning">
              {t('hrmDevices.editingCode', { code: editingMapping.device_employee_code })}
            </p>
          )}

          {mappingLoading && <Loader />}

          {/* Search on the left, status tabs filling the rest of the row. */}
          <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-end">
            <InputElement
              id="member_search"
              name="member_search"
              label={t('attendanceDevice.search')}
              value={memberSearch}
              onChange={(event: any) => setMemberSearch(event.target.value)}
              placeholder={t('attendanceDevice.searchPlaceholder')}
              className="w-full lg:w-80 lg:shrink-0"
            />
            {/* Status tabs: each status keeps its own colour (dot, count, and the active tint with an
                underline), so the eye finds "what is left to do" without reading. Same height as the fields. */}
            <div className="flex min-w-0 flex-1 flex-wrap gap-px overflow-hidden rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-border))]">
              {(['all', 'both', ...(memberCounts.face > 0 || memberCounts.noface > 0 ? (['face'] as const) : []), ...(memberCounts.noface > 0 ? (['noface'] as const) : []), 'device', 'software', 'nocode', ...(memberCounts.left > 0 ? (['left'] as const) : []), ...(memberCounts.removing > 0 ? (['removing'] as const) : [])] as const).map((key) => {
                const active = memberFilter === key;
                const tone = {
                  all: { dot: 'bg-blue-500', on: 'bg-blue-50 text-blue-700 border-blue-500 dark:bg-blue-500/15 dark:text-blue-300', pill: 'bg-blue-500 text-white' },
                  nocode: { dot: 'bg-slate-400', on: 'bg-slate-100 text-slate-800 border-slate-500 dark:bg-slate-500/20 dark:text-slate-100', pill: 'bg-slate-500 text-white' },
                  software: { dot: 'bg-amber-500', on: 'bg-amber-50 text-amber-800 border-amber-500 dark:bg-amber-500/15 dark:text-amber-300', pill: 'bg-amber-500 text-white' },
                  both: { dot: 'bg-emerald-500', on: 'bg-emerald-50 text-emerald-800 border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-300', pill: 'bg-emerald-500 text-white' },
                  face: { dot: 'bg-teal-500', on: 'bg-teal-50 text-teal-800 border-teal-500 dark:bg-teal-500/15 dark:text-teal-300', pill: 'bg-teal-500 text-white' },
                  noface: { dot: 'bg-fuchsia-500', on: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-500 dark:bg-fuchsia-500/15 dark:text-fuchsia-300', pill: 'bg-fuchsia-500 text-white' },
                  removing: { dot: 'bg-slate-400 animate-pulse', on: 'bg-slate-100 text-slate-700 border-slate-400 dark:bg-slate-500/20 dark:text-slate-200', pill: 'bg-slate-400 text-white' },
                  left: { dot: 'bg-red-700', on: 'bg-red-50 text-red-800 border-red-700 dark:bg-red-700/20 dark:text-red-300', pill: 'bg-red-700 text-white' },
                  device: { dot: 'bg-rose-500', on: 'bg-rose-50 text-rose-800 border-rose-500 dark:bg-rose-500/15 dark:text-rose-300', pill: 'bg-rose-500 text-white' },
                }[key];
                const count = memberCounts[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMemberFilter(key)}
                    className={`${FIELD_HEIGHT} inline-flex flex-1 basis-[45%] items-center justify-center gap-2 whitespace-nowrap border-b-[3px] px-3 text-sm transition sm:basis-[30%] lg:basis-0 ${
                      active
                        ? `${tone.on} font-semibold`
                        : 'border-transparent bg-[rgb(var(--c-surface))] font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    {STATUS_ICON[key] ? (
                      React.createElement(STATUS_ICON[key], { className: `h-4 w-4 shrink-0 ${STATUS_ICON_TEXT[key]}`, 'aria-hidden': true })
                    ) : (
                      <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
                    )}
                    {t(`attendanceDevice.filter_${key}`)}
                    <span
                      className={`min-w-[1.5rem] rounded-full px-1.5 text-center text-xs font-bold leading-5 ${
                        count > 0 || active ? tone.pill : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Table
            columns={[
              // A running number left of the code (owner, 31 Dec 2026). Not the
              // Table's own serial key: that one is headed "#", this one "সিরিয়াল".
              {
                key: 'row_no',
                header: t('attendanceDevice.serial'),
                width: 70,
                headerClass: 'text-center',
                cellClass: 'text-center',
                render: (_r: any, index: number) => (memberPage - 1) * memberPerPage + index + 1,
              },
              {
                key: 'code',
                header: t('attendanceDevice.deviceCode'),
                // Room for a five-digit code and the w-24 box a missing one is typed in, a little spare.
                width: 130,
                render: (r: any) =>
                  r.status === 'nocode' ? (
                    <input
                      value={rowCodes[r.pending.employee_id] ?? r.code}
                      onChange={(e) => setRowCodes((prev) => ({ ...prev, [r.pending.employee_id]: e.target.value }))}
                      className={fieldClass('sm', `w-24 ${FIELD_TRANSPARENT}`)}
                      title={t('attendanceDevice.suggestedCodeTitle')}
                    />
                  ) : (
                    r.code
                  ),
              },
              {
                key: 'employee',
                header: t('attendanceDevice.employee'),
                // No width: Employee and Name on Device share what is left, equally (owner, 31 Dec 2026).
                render: (r: any) => (r.mapping && employeeNameOf(r.mapping)) || (r.pending && employeeNameOf(r.pending)) || '—',
              },
              { key: 'device_name', header: t('attendanceDevice.nameOnDevice'), headerClass: 'hidden md:table-cell', cellClass: 'hidden md:table-cell', render: (r: any) => r.user?.name || '—' },
              {
                key: 'face',
                header: t('attendanceDevice.face'),
                width: 80,
                headerClass: 'text-center',
                cellClass: 'text-center',
                render: (r: any) =>
                  !r.user ? (
                    ''
                  ) : r.user.has_face === 1 ? (
                    // A person, as the terminal itself marks a user whose face it holds (owner, 30 Dec 2026).
                    <FaUser className="inline text-success" role="img" aria-label={t('attendanceDevice.faceYes')} title={t('attendanceDevice.faceYes')} />
                  ) : r.user.has_face === 0 ? (
                    <span className="text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-400">{t('attendanceDevice.faceNo')}</span>
                  ) : (
                    <span className="text-slate-400" title={t('attendanceDevice.faceUnknown')}>?</span>
                  ),
              },
              { key: 'card', header: t('attendanceDevice.card'), width: 100, headerClass: 'hidden lg:table-cell', cellClass: 'hidden lg:table-cell', render: (r: any) => r.user?.card_no || '' },
              {
                key: 'status',
                header: t('attendanceDevice.status'),
                width: 70,
                headerClass: 'text-center',
                cellClass: 'text-center',
                // An icon only (owner, 31 Dec 2026), in its filter tab's colour; the words
                // show on hover and are read out, and the tabs above carry the same icon.
                render: (r: any) => {
                  const tone: Record<string, { badge: string; dot: string }> = {
                    both: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300', dot: 'bg-emerald-500' },
                    software: { badge: 'bg-amber-50 text-amber-800 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300', dot: 'bg-amber-500' },
                    nocode: { badge: 'bg-slate-100 text-slate-700 ring-slate-400/40 dark:bg-slate-500/20 dark:text-slate-200', dot: 'bg-slate-400' },
                    device: { badge: 'bg-rose-50 text-rose-700 ring-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300', dot: 'bg-rose-500' },
                    left: { badge: 'bg-red-50 text-red-800 ring-red-700/30 dark:bg-red-700/20 dark:text-red-300', dot: 'bg-red-700' },
                    removing: { badge: 'bg-slate-100 text-slate-600 italic ring-slate-400/40 dark:bg-slate-500/20 dark:text-slate-300', dot: 'bg-slate-400 animate-pulse' },
                  };
                  const look = tone[r.status] ?? tone.nocode;
                  const keptOff = r.status === 'nocode' && Number(r.pending?.kept_off) === 1;
                  const Icon = keptOff ? FiSlash : STATUS_ICON[r.status] ?? FiStatusNoCode;
                  const label = keptOff ? t('attendanceDevice.keptOff') : t(`attendanceDevice.filter_${r.status}`);
                  return (
                    <span
                      role="img"
                      aria-label={label}
                      title={label}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full ring-1 ring-inset ${look.badge}`}
                    >
                      <Icon className={`h-4 w-4 ${r.status === 'removing' ? 'animate-spin' : ''}`} />
                    </span>
                  );
                },
              },
              {
                key: 'actions',
                header: t('hrmDevices.action'),
                headerClass: 'text-center',
                cellClass: 'text-center',
                // The widest a row gets: one worded button and the ⋯ chip.
                width: 150,
                render: (r: any) => {
                  // ONE worded button when the row needs something done, chosen by status;
                  // a row that is ready shows none (Status already says "On both").
                  // Everything else is in the shared ⋯ list, which floats over the table
                  // instead of opening inside the row, so the rows never jump (owner, 30 Dec 2026).
                  const doButton = (tone: 'primary' | 'success' | 'danger', Icon: React.ComponentType<{ className?: string }>, label: string, title: string, onClick: () => void, busy = false) => (
                    <button
                      type="button"
                      onClick={onClick}
                      disabled={busy}
                      className={`${rowActionClass(tone, 'rounded')} inline-flex h-8 items-center gap-1.5 whitespace-nowrap`}
                      title={title}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {label}
                    </button>
                  );
                  const primary =
                    r.status === 'removing' ? (
                      <span className="text-xs italic text-slate-500 dark:text-slate-400" title={t('attendanceDevice.removingTitle')}>
                        {t('attendanceDevice.removingWait')}
                      </span>
                    ) : r.status === 'left' ? (
                      doButton('danger', FiUserX, t('attendanceDevice.remove'), t('attendanceDevice.removeLeftTitle'), () => queueCommand('delete_user', r.code), commandSaving === 'delete_user')
                    ) : r.status === 'nocode' ? (
                      doButton('primary', FiLink, t('attendanceDevice.useCode'), t('attendanceDevice.mapRowTitle'), () => mapRow(r.pending), commandSaving === `map_${r.pending.employee_id}`)
                    ) : r.status === 'software' ? (
                      doButton('success', FiUpload, t('attendanceDevice.send'), t('attendanceDevice.sendTitle'), () => queueCommand('send_user', r.code), commandSaving === 'send_user')
                    ) : r.status === 'device' ? (
                      doButton('primary', FiLink, t('attendanceDevice.useCode'), t('attendanceDevice.useCodeTitle'), () => {
                        setMappingCode(r.code);
                        setShowManual(true);
                      })
                    ) : null;

                  const more: React.ReactNode[] = [];
                  if (r.mapping) {
                    more.push(
                      <RowMenuItem key="edit" icon={FiEdit2} tone="warning" label={t('hrmDevices.edit')} title={t('hrmDevices.editMappingTitle')}
                        onClick={() => { startEditMapping(r.mapping); setShowManual(true); }} />,
                      <RowMenuItem key="copy" icon={FiCopy} tone="primary" label={t('hrmDevices.copy')} title={t('hrmDevices.copyTitle')}
                        onClick={() => copyMapping(r.mapping)} />,
                    );
                    if (r.status === 'both') {
                      more.push(
                        <RowMenuItem key="resend" icon={FiUpload} tone="success" label={t('attendanceDevice.sendAgain')} title={t('attendanceDevice.sendTitle')}
                          disabled={commandSaving === 'send_user'} onClick={() => queueCommand('send_user', r.code)} />,
                      );
                    }
                    more.push(
                      <RowMenuItem key="unmap" icon={FiSlash} tone="danger" label={t('hrmDevices.unmap')} title={t('hrmDevices.unmapTitle')}
                        onClick={() => removeMapping(r.mapping)} />,
                    );
                  }
                  if (r.status === 'both' || r.status === 'device') {
                    more.push(
                      <RowMenuItem key="del" icon={FiTrash2} tone="danger" label={t('hrmDevices.deleteOnDevice')} title={t('hrmDevices.deleteOnDeviceTitle')}
                        disabled={commandSaving === 'delete_user'} onClick={() => queueCommand('delete_user', r.code)} />,
                    );
                  }

                  return (
                    <div className="flex flex-nowrap items-center justify-center gap-2">
                      {primary}
                      <RowActions>{more}</RowActions>
                    </div>
                  );
                },
              },
            ]}
            data={memberRows}
            toolbarLeft={memberPager}
            noDataMessage={mappingLoading ? t('attendanceDevice.loading', { defaultValue: '…' }) : t('attendanceDevice.noMembers')}
          />
          <div className="flex justify-end px-2 py-2">{memberPagerButtons('mt-0')}</div>
        </div>
      )}

      {punchDevice && (
        <div id="device-panel" className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">

          {/* The date picker's own box is w-full, so each date is boxed to
              md:w-44 here -- unboxed, From and To each took a whole line. */}
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <div className="w-full md:w-44">
              <InputElement
                id="punch_from"
                name="punch_from"
                label={t('uiLabel.From')}
                type="date"
                value={punchFrom}
                onChange={(event: any) => setPunchFrom(event.target.value)}
              />
            </div>
            <div className="w-full md:w-44">
              <InputElement
                id="punch_to"
                name="punch_to"
                label={t('uiLabel.To')}
                type="date"
                value={punchTo}
                onChange={(event: any) => setPunchTo(event.target.value)}
              />
            </div>
            <Button
              type="button"
              onClick={() => loadPunches(punchDevice.id)}
              className={buttonClass('default', 'px-4 text-sm')}
            >
              <FiRefreshCcw className="mr-2" /> {t('uiLabel.Load')}
            </Button>
            <ButtonLoading
              onClick={() => queueCommand('sync_clock')}
              buttonLoading={commandSaving === 'sync_clock'}
              disabled={commandSaving === 'sync_clock'}
              label={t('hrmDevices.syncClock')}
              icon={<FiClock />}
              className="px-4"
            />
            <ButtonLoading
              onClick={() => queueCommand('pull')}
              buttonLoading={commandSaving === 'pull'}
              disabled={commandSaving === 'pull'}
              label={t('hrmDevices.pullPunches')}
              icon={<FiDownload />}
              className="px-4"
            />
            <ButtonLoading
              onClick={rebuildDays}
              buttonLoading={commandSaving === 'rebuild'}
              disabled={commandSaving === 'rebuild'}
              label={t('hrmDevices.rebuildDays')}
              icon={<FiRefreshCcw />}
              className="px-4"
            />
          </div>

          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            {t('hrmDevices.commandHint')}
          </p>

          {punchLoading && <Loader />}

          <Table
            columns={[
              {
                key: 'serial_no',
                header: t('hrmDevices.slNo'),
                headerClass: 'text-center',
                cellClass: 'text-center',
                render: (_row: any, index: number) => index + 1,
              },
              { key: 'device_employee_code', header: t('hrmDevices.deviceCode') },
              {
                key: 'employee_name',
                header: t('hrmDevices.employee'),
                render: (row: any) => employeeNameOf(row) || <span className="text-danger">{t('hrmDevices.unmatched')}</span>,
              },
              { key: 'punch_at', header: t('hrmDevices.deviceTime'), render: (row: any) => formatDateTime(row.punch_at) },
              { key: 'received_at', header: t('hrmDevices.received'), render: (row: any) => formatDateTime(row.received_at) },
              { key: 'verify_mode', header: t('hrmDevices.verify'), headerClass: 'text-center', cellClass: 'text-center' },
            ]}
            data={punches}
            perPage={20}
            noDataMessage={t('hrmDevices.noPunches')}
          />

          <div className="mt-3">
            <div className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('hrmDevices.commandHistory')}</div>
            <Table
              columns={[
                {
                  key: 'action',
                  header: t('hrmDevices.command'),
                  render: (row: any) => (
                    <div>
                      <div className="font-semibold">{row.action}</div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">{row.command}</div>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: t('hrmDevices.status'),
                  render: (row: any) => (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.status === 'done'
                          ? 'bg-success/10 text-success'
                          : row.status === 'failed'
                            ? 'bg-danger/10 text-danger'
                            : row.status === 'sent'
                              ? 'bg-warning/10 text-warning'
                              : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t(`hrmDevices.cmd_${row.status}`, { defaultValue: row.status })}
                    </span>
                  ),
                },
                { key: 'sent_at', header: t('hrmDevices.sent'), render: (row: any) => formatDateTime(row.sent_at) },
                { key: 'acked_at', header: t('hrmDevices.answered'), render: (row: any) => formatDateTime(row.acked_at) },
              ]}
              data={commands}
              perPage={5}
              noDataMessage={t('hrmDevices.noCommands')}
            />
          </div>
        </div>
      )}

      </div>
      </HeldPane>
    </div>
  );
};

export default AttendanceDevices;
