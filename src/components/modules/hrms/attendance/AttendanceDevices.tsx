import React, { useEffect, useMemo, useState } from 'react';
import {
  FiActivity,
  FiArrowLeft,
  FiCheck,
  FiMoreHorizontal,
  FiClock,
  FiDownload,
  FiEdit2,
  FiPlus,
  FiRefreshCcw,
  FiSave,
  FiUpload,
  FiUserPlus,
  FiUsers,
  FiWifi,
  FiX,
} from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import InputElement from '../../../utils/fields/InputElement';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import AttendanceDeviceAnalytics from './AttendanceDeviceAnalytics';
import Table from '../../../utils/others/Table';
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
      ? `${Math.floor(abs / 3600)}h ${Math.round((abs % 3600) / 60)}m`
      : `${Math.round(abs / 60)}m`;

  return Number(seconds) > 0 ? `${value} behind` : `${value} ahead`;
};

const formatDateTime = (value?: string | null) => {
  if (!value) return 'Never';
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
  const [mappings, setMappings] = useState<any[]>([]);
  const [deviceUsers, setDeviceUsers] = useState<any[]>([]);
  const [unmapped, setUnmapped] = useState<any[]>([]);
  const [rowCodes, setRowCodes] = useState<Record<string, string>>({});
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'both' | 'software' | 'device' | 'nocode' | 'left' | 'removing' | 'noface'>('all');

  /**
   * ONE ROW PER DEVICE CODE: the software's mapping and the terminal's own
   * user side by side. With thousands of staff, two separate lists cannot be
   * compared by eye; this one says per row whether the code is on both, only
   * in the software (not yet sent), or only on the device (not yet mapped).
   */
  const members = useMemo(() => {
    const byCode = new Map<string, any>();
    for (const m of mappings) byCode.set(String(m.device_employee_code), { code: String(m.device_employee_code), mapping: m });
    for (const u of deviceUsers) {
      const code = String(u.device_employee_code);
      byCode.set(code, { ...(byCode.get(code) || { code }), user: u });
    }
    const coded = Array.from(byCode.values())
      .map((r) => {
        if (!(r.mapping && Number(r.mapping.employee_status) !== 1)) return r;
        // Someone who has left. A removal waiting for the device -> "removing";
        // removed (or the fetched list no longer has them) -> out of the list;
        // otherwise still to remove -- also when the device's list was never fetched.
        const ds = r.mapping.delete_status;
        if (ds === 'pending' || ds === 'sent') return { ...r, leftState: 'removing' };
        if (ds === 'done' && !r.user) return null;
        if (!r.user && deviceUsers.length > 0) return null;
        return { ...r, leftState: 'left' };
      })
      .filter(Boolean)
      .map((r: any) => ({
        ...r,
        status:
          r.leftState
            ? r.leftState
            : r.mapping && r.user
              ? 'both'
              : r.mapping
                ? 'software'
                : 'device',
      }))
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
    // Branch employees without a code on this device yet, after the coded ones.
    const noCode = unmapped.map((e) => ({ code: String(e.suggested_code ?? ''), pending: e, status: 'nocode' }));
    return [...coded, ...noCode];
  }, [mappings, deviceUsers, unmapped]);

  const memberCounts = useMemo(
    () => ({
      all: members.length,
      both: members.filter((r) => r.status === 'both').length,
      software: members.filter((r) => r.status === 'software').length,
      device: members.filter((r) => r.status === 'device').length,
      nocode: members.filter((r) => r.status === 'nocode').length,
      left: members.filter((r) => r.status === 'left').length,
      removing: members.filter((r) => r.status === 'removing').length,
      // On the device but no face enrolled yet (known only after the device answered).
      noface: members.filter((r) => r.status === 'both' && Number(r.mapping?.employee_status) === 1 && r.user?.has_face === 0).length,
    }),
    [members],
  );

  const visibleMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter(
      (r) =>
        (memberFilter === 'all' ||
          (memberFilter === 'noface' ? r.status === 'both' && r.user?.has_face === 0 : r.status === memberFilter)) &&
        (!q ||
          [r.code, r.mapping?.employee_name, r.user?.name, r.mapping?.employee_serial, r.pending?.employee_name, r.pending?.employee_serial]
            .some((v) => String(v ?? '').toLowerCase().includes(q))),
    );
  }, [members, memberSearch, memberFilter]);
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
  const [openRowMenu, setOpenRowMenu] = useState('');
  const [bulkSaving, setBulkSaving] = useState('');
  const [bulkResult, setBulkResult] = useState<any[]>([]);
  const [punches, setPunches] = useState<any[]>([]);
  const [punchLoading, setPunchLoading] = useState(false);
  const [punchFrom, setPunchFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date.toISOString().slice(0, 10);
  });
  const [punchTo, setPunchTo] = useState(() => new Date().toISOString().slice(0, 10));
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
      toast.error(error?.response?.data?.message || 'Could not load the devices');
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
      toast.error('Device name is required');
      return;
    }
    if (!form.serial_no.trim()) {
      toast.error('Serial number is required');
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
        status: Number(form.status) === 1 ? 1 : 0,
      };

      const response = form.id
        ? await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_UPDATE_URL}${form.id}`, payload)
        : await httpService.post(API_HRMS_ATTENDANCE_DEVICE_STORE_URL, payload);

      if (response?.data?.success === false) {
        toast.error(response.data.message || 'The device could not be saved');
        return;
      }

      toast.success(response?.data?.message || 'Device saved');
      setFormOpen(false);
      setForm({ ...emptyForm, branch_id: branchId || userBranchId });
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The device could not be saved');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (device: any) => {
    try {
      const next = Number(device.status) === 1 ? 0 : 1;
      await httpService.post(`${API_HRMS_ATTENDANCE_DEVICE_STATUS_URL}${device.id}`, { status: next });
      toast.success(next === 1 ? 'Device switched on' : 'Device switched off');
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not change the device');
    }
  };

  const openMappings = async (device: any) => {
    setPunchDevice(null);
    setMappingDevice(device);
    setShowManual(false);
    setMappings([]);
    setMappingCode('');
    setMappingEmployee(null);
    setEditingMapping(null);
    await loadMappings(device.id);
    await loadDeviceUsers(device.id);
  };

  // The terminal's own user list, as it last reported it.
  const loadDeviceUsers = async (deviceId: number | string) => {
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}${deviceId}/users`);
      setDeviceUsers(listFrom(response));
    } catch {
      setDeviceUsers([]);
    }
  };

  const loadMappings = async (deviceId: number | string) => {
    setMappingLoading(true);
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}${deviceId}/employees`);
      setMappings(listFrom(response));
      // Branch employees with no code here yet, each with Auto Code's suggestion.
      const unmappedResponse = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL}${deviceId}/unmapped`);
      setUnmapped(listFrom(unmappedResponse));
      setRowCodes({});
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load the employees on this device');
    } finally {
      setMappingLoading(false);
    }
  };

  /** Map one "No code" row with the code typed (or suggested) on that row. */
  const mapRow = async (row: any) => {
    if (!mappingDevice) return;
    const code = String(rowCodes[row.employee_id] ?? row.suggested_code ?? '').trim();
    if (!code) {
      toast.error('The device code for this employee is required');
      return;
    }
    setCommandSaving(`map_${row.employee_id}`);
    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_URL}${mappingDevice.id}/map`, {
        device_employee_code: code,
        employee_id: row.employee_id,
      });
      if (response?.data?.success === false) {
        toast.error(response.data.message || 'The code could not be mapped');
        return;
      }
      toast.success('Mapped');
      await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The code could not be mapped');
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
        toast.error(response.data.message || 'Could not map');
        return;
      }
      toast.success(response?.data?.message);
      await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not map');
    } finally {
      setCommandSaving('');
    }
  };

  const addMapping = async () => {
    if (!mappingDevice) return;
    if (!mappingCode.trim()) {
      toast.error('The device code for this employee is required');
      return;
    }
    if (!mappingEmployee?.value) {
      toast.error('Choose the employee this code belongs to');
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
        toast.error(response.data.message || 'The code could not be mapped');
        return;
      }

      const rebuilt = response?.data?.data?.data?.days_rebuilt;
      toast.success(
        editingMapping
          ? 'Mapping updated. The punches this code already sent now belong to the employee named here, and their days were rebuilt.'
          : rebuilt
            ? `Mapped. ${rebuilt} earlier day${rebuilt === 1 ? '' : 's'} rebuilt from the punches already on file.`
            : 'Mapped',
      );
      setMappingCode('');
      setMappingEmployee(null);
      setEditingMapping(null);
      await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The code could not be mapped');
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
      toast.success('Mapping removed');
      if (mappingDevice) await loadMappings(mappingDevice.id);
      loadDevices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not remove the mapping');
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
      toast.error(error?.response?.data?.message || 'Could not load the device settings');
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
        retention_days: Number(settings.retention_days || 0),
        commands_per_call: Math.min(100, Math.max(1, Number(settings.commands_per_call || 10))),
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || 'The settings could not be saved');
        return;
      }

      toast.success('Device settings saved');
      const value = itemFrom(response);
      if (value) setSettings((prev: any) => ({ ...prev, ...value }));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The settings could not be saved');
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
      toast.info('No other device is registered yet');
      return;
    }

    try {
      const response = await httpService.post(`${API_HRMS_ATTENDANCE_MAPPING_COPY_URL}${mapping.id}`, {
        device_ids: others,
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || 'The code could not be copied');
        return;
      }

      toast.success(response?.data?.message || 'Copied');
      await loadMappings(mappingDevice.id);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The code could not be copied');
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

  const openPunches = async (device: any) => {
    setMappingDevice(null);
    setPunchDevice(device);
    setPunches([]);
    setCommands([]);
    await Promise.all([loadPunches(device.id), loadCommands(device.id)]);
  };

  const loadPunches = async (deviceId: number | string) => {
    setPunchLoading(true);
    try {
      const response = await httpService.get(`${API_HRMS_ATTENDANCE_DEVICE_PUNCHES_URL}${deviceId}/punches`, {
        params: { date_from: punchFrom, date_to: punchTo },
      });
      setPunches(listFrom(response));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load the punches');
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
        toast.error(response.data.message || 'The command could not be queued');
        return;
      }

      toast.success(
        action === 'send_user' || action === 'send_all' || action === 'send_missing' || action === 'delete_left'
          ? response?.data?.message
          : action === 'pull_users'
            ? t('attendanceDevice.fetchQueued')
          : action === 'pull'
          ? 'Queued. The terminal will send its records the next time it calls in.'
          : action === 'sync_clock'
            ? 'Queued. The clock is set the next time the terminal calls in.'
            : action === 'delete_user'
              ? `Queued. Code ${deviceEmployeeCode} is removed from the terminal on its next call — the attendance already recorded stays.`
              : 'Queued. The terminal answers on its next call.',
      );
      if (punchDevice) {
        await loadCommands(punchDevice.id);
      }
      // A removal changes the row to "removing…" -- show it at once.
      if (mappingDevice && (action === 'delete_user' || action === 'delete_left')) {
        await loadMappings(mappingDevice.id);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The command could not be queued');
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
        toast.error(response.data.message || 'The days could not be rebuilt');
        return;
      }

      toast.success(response?.data?.message || 'Days rebuilt');
      await loadPunches(punchDevice.id);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'The days could not be rebuilt');
    } finally {
      setCommandSaving('');
    }
  };

  const summary = useMemo(
    () => [
      { label: 'Devices', value: rows.length },
      { label: 'Online Now', value: rows.filter((row) => Number(row.status) === 1).length },
      { label: 'Employees Enrolled', value: rows.reduce((sum, row) => sum + Number(row.mapped_employees || 0), 0) },
      { label: 'Punches Kept', value: rows.reduce((sum, row) => sum + Number(row.punch_total || 0), 0) },
    ],
    [rows],
  );

  const columns = [
    {
      key: 'serial_no',
      header: 'Sl. No.',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => index + 1,
    },
    {
      key: 'device_name',
      header: 'Device',
      render: (row: any) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">{row.device_name || '-'}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{row.device_code || 'No device code'}</div>
        </div>
      ),
    },
    {
      key: 'serial_no',
      header: 'Serial No.',
      render: (row: any) => <span className="font-mono text-xs">{row.serial_no || '-'}</span>,
    },
    {
      key: 'device_type',
      header: 'Type',
      render: (row: any) =>
        deviceTypes.find((type) => type.id === row.device_type)?.name || row.device_type || '-',
    },
    { key: 'branch_name', header: 'Branch', render: (row: any) => row.branch_name || '-' },
    {
      key: 'mapped_employees',
      header: 'Employees',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => Number(row.mapped_employees || 0),
    },
    {
      key: 'punch_total',
      header: 'Punches',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => Number(row.punch_total || 0),
    },
    {
      key: 'last_seen_at',
      header: 'Last Contact',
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
                title="The terminal has not called in for more than 15 minutes"
              >
                {row.minutes_since_seen === null ? 'Never called in' : `Offline ${row.minutes_since_seen}m`}
              </div>
            ) : null}
            {skew ? (
              <div className="text-xs font-semibold text-danger" title="The device clock does not agree with the server">
                Clock {skew}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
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
          {Number(row.status) === 1 ? 'On' : 'Off'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => openPunches(row)}
            title="Punches and commands"
            className="inline-flex h-8 w-8 items-center justify-center rounded bg-slate-500 text-white hover:bg-slate-400"
          >
            <FiActivity size={14} />
          </button>
          <button
            type="button"
            onClick={() => startEdit(row)}
            title="Edit device"
            className="inline-flex h-8 w-8 items-center justify-center rounded bg-slate-700 text-white hover:bg-slate-600"
          >
            <FiEdit2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => openMappings(row)}
            title="Employees on this device"
            className="inline-flex h-8 w-8 items-center justify-center rounded bg-primary text-white hover:opacity-90"
          >
            <FiUsers size={14} />
          </button>
          <button
            type="button"
            onClick={() => toggleStatus(row)}
            title={Number(row.status) === 1 ? 'Switch off' : 'Switch on'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded text-white ${
              Number(row.status) === 1 ? 'bg-danger hover:opacity-90' : 'bg-success hover:opacity-90'
            }`}
          >
            <FiWifi size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title="Attendance Devices" />
      {loading && <Loader />}

      <div className="mb-3 flex gap-1 border-b border-[rgb(var(--c-border))]">
        {[
          { key: 'devices', label: 'Devices' },
          { key: 'analytics', label: t('attendanceDevice.an_tab') },
          { key: 'settings', label: 'Device Settings' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as 'devices' | 'settings' | 'analytics')}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
              tab === item.key
                ? 'border-primary text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <AttendanceDeviceAnalytics
          branchId={branchId}
          onOpenDevice={(deviceId) => {
            const device = rows.find((d: any) => Number(d.id) === Number(deviceId));
            setTab('devices');
            if (device) openMappings(device);
          }}
          onGoDevices={() => {
            closeDevice();
            setTab('devices');
          }}
        />
      )}

      {tab === 'settings' && (
        <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">Device Settings</h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            These apply to the branch chosen above. Leave the branch on “All Branches” to set them for the whole
            company; a branch with no answer of its own follows the company.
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
                    label="Auto-approve device punches"
                    value={settings.auto_approve ? '1' : '0'}
                    data={[
                      { id: '1', name: 'Yes — approve as they land' },
                      { id: '0', name: 'No — wait for an admin' },
                    ]}
                    onChange={(event: any) =>
                      setSettings((prev: any) => ({ ...prev, auto_approve: event.target.value === '1' }))
                    }
                    className="font-medium"
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    On: a punch is approved the moment the terminal sends it, carrying its real status (present /
                    late / half day). Off: every device row waits in the Attendance Register for an admin, as it does now.
                  </p>
                </div>

                <div className="border border-[rgb(var(--c-border))] p-3">
                  <InputElement
                    id="retention_days"
                    name="retention_days"
                    label="Keep punches for (days)"
                    type="number"
                    value={String(settings.retention_days ?? 0)}
                    onChange={(event: any) =>
                      setSettings((prev: any) => ({ ...prev, retention_days: event.target.value }))
                    }
                    className="w-full md:w-40"
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    0 = keep every punch forever. The attendance rows are never deleted — only the raw log expires,
                    in a nightly job. A punch log is the evidence behind a day’s pay; set this only when the branch
                    has decided how long it is worth keeping.
                  </p>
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
                  label="Save Settings"
                  icon={<FiSave />}
                  className="px-5"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="border border-[rgb(var(--c-border))] p-3">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Enrollment from the server
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Not built, on purpose. Faces are enrolled on the terminal itself, and no face template or photo
                    is ever stored on this server — when Fetch Users asks which users have a face, only that
                    yes/no is kept and the rest is discarded. Pushing templates from here would change that, and
                    the law on biometric data.
                  </p>
                </div>
                <div className="border border-[rgb(var(--c-border))] p-3">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    The same employee on several terminals
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    A code and its employee can be copied to the branch’s other devices from the employee list
                    (Copy on each row). Each terminal still has to enrol the face itself — templates are never moved
                    between devices through this server.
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
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">Branch</label>
            <BranchDropdown
              name="branch_id"
              branchDdl={[{ id: '', name: 'All Branches' }, ...branches]}
              value={branchId}
              onChange={(event: any) => setBranchId(event.target.value)}
              className="w-full p-2 text-sm font-medium"
            />
          </div>
          <div className="flex items-end gap-2 md:col-span-2">
            <Button
              type="button"
              onClick={() => loadDevices()}
              className="inline-flex items-center justify-center bg-slate-700 px-5 text-sm font-medium text-white hover:bg-slate-600"
            >
              <FiRefreshCcw className="mr-2" /> Refresh
            </Button>
            <Button
              type="button"
              onClick={startNew}
              className="inline-flex items-center justify-center bg-primary px-5 text-sm font-medium text-white hover:opacity-90"
            >
              <FiPlus className="mr-2" /> Register Device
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
              {form.id ? 'Edit Device' : 'Register a Device'}
            </h3>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-500 hover:text-slate-700">
              <FiX />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <InputElement
              id="device_name"
              name="device_name"
              label="Device Name"
              value={form.device_name}
              onChange={handleChange}
              placeholder="Main gate SenseFace 7B"
              className="w-full"
            />
            <InputElement
              id="serial_no"
              name="serial_no"
              label="Serial Number (on the device)"
              value={form.serial_no}
              onChange={handleChange}
              placeholder="e.g. SF7B-2401-00231"
              className="w-full"
            />
            <InputElement
              id="device_code"
              name="device_code"
              label="Device Code (optional)"
              value={form.device_code}
              onChange={handleChange}
              placeholder="GATE-1"
              className="w-full"
            />
            <DropdownCommon
              id="device_type"
              name="device_type"
              label="Type"
              value={form.device_type}
              data={deviceTypes}
              onChange={handleChange}
              className="font-medium"
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">Branch</label>
              <BranchDropdown
                name="branch_id"
                branchDdl={[{ id: '', name: 'Select Branch' }, ...branches]}
                value={form.branch_id}
                onChange={handleChange}
                className="w-full p-2 text-sm font-medium"
              />
            </div>
            <InputElement
              id="ip_address"
              name="ip_address"
              label="Local IP (optional)"
              value={form.ip_address}
              onChange={handleChange}
              placeholder="192.168.1.201"
              className="w-full"
            />
            <InputElement
              id="comm_key"
              name="comm_key"
              label="Comm Key (optional)"
              value={form.comm_key}
              onChange={handleChange}
              placeholder="Only if the device has one"
              className="w-full"
            />
            <DropdownCommon
              id="status"
              name="status"
              label="Status"
              value={String(form.status)}
              data={[
                { id: '1', name: 'On' },
                { id: '0', name: 'Off' },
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
              label="Save Device"
              icon={<FiSave />}
              className="px-5"
            />
            <Button
              type="button"
              onClick={() => setFormOpen(false)}
              className="inline-flex items-center justify-center bg-slate-500 px-5 text-sm font-medium text-white hover:bg-slate-600"
            >
              Cancel
            </Button>
          </div>

          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            On the terminal: Menu → Comm → Cloud Server / ADMS. Server address is this office's own API
            host, and the serial number above must match the one under Menu → About.
          </p>
        </div>
      )}

      {/* The device list first: it is short, and it is where a device is chosen. */}
      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">Attendance Devices</h3>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {rows.length} devices
          </span>
        </div>
        <Table
          columns={columns}
          data={rows}
          perPage={20}
          noDataMessage="No attendance device is registered yet"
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
          <div className="flex gap-1 px-3">
            {(['employees', 'punches'] as const).map((key) => {
              const active = key === 'employees' ? !!mappingDevice : !!punchDevice;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => switchDeviceTab(key)}
                  className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
                    active
                      ? 'border-primary text-primary'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
                >
                  {t(`attendanceDevice.tab_${key}`)}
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
                className="bg-red-700 px-4 text-white hover:opacity-90"
              />
            </div>
          )}

          {/* The three steps, in order. The step still to do is lit; a finished one shows a tick. */}
          {(() => {
            const fetched = deviceUsers.length > 0;
            const steps = [
              {
                no: 1,
                title: t('attendanceDevice.step1Title'),
                hint: t('attendanceDevice.step1Hint', { count: deviceUsers.length }),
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
                      className="inline-flex items-center justify-center bg-slate-700 px-3 text-white hover:bg-slate-600"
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
                label="Device Code"
                value={mappingCode}
                onChange={(event: any) => setMappingCode(event.target.value)}
                placeholder="The id typed on the terminal"
                className="w-full md:w-52"
              />
              <div className="w-full md:w-72">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">Employee</label>
                <EmployeeDropdownSearch
                  name="employee_id"
                  value={mappingEmployee}
                  placeholder="Search employee"
                  onSelect={(option: any) => setMappingEmployee(option)}
                  className=""
                />
              </div>
              <ButtonLoading
                onClick={addMapping}
                buttonLoading={mappingSaving}
                disabled={mappingSaving}
                label={editingMapping ? 'Update' : 'Map'}
                icon={editingMapping ? <FiSave /> : <FiUserPlus />}
                className="px-4"
              />
              <Button
                type="button"
                onClick={() => {
                  cancelEditMapping();
                  setShowManual(false);
                }}
                className="inline-flex items-center justify-center bg-slate-500 px-4 text-sm font-medium text-white hover:bg-slate-600"
              >
                Cancel
              </Button>
            </div>
          )}

          {editingMapping && (
            <p className="mb-2 text-xs font-medium text-warning">
              Editing code <span className="font-mono">{editingMapping.device_employee_code}</span> — the punches it
              already sent will move to the employee chosen above, and their days will be rebuilt.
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
              {(['all', 'nocode', 'software', 'both', 'device', ...(memberCounts.left > 0 ? (['left'] as const) : []), ...(memberCounts.removing > 0 ? (['removing'] as const) : []), ...(memberCounts.noface > 0 ? (['noface'] as const) : [])] as const).map((key) => {
                const active = memberFilter === key;
                const tone = {
                  all: { dot: 'bg-blue-500', on: 'bg-blue-50 text-blue-700 border-blue-500 dark:bg-blue-500/15 dark:text-blue-300', pill: 'bg-blue-500 text-white' },
                  nocode: { dot: 'bg-slate-400', on: 'bg-slate-100 text-slate-800 border-slate-500 dark:bg-slate-500/20 dark:text-slate-100', pill: 'bg-slate-500 text-white' },
                  software: { dot: 'bg-amber-500', on: 'bg-amber-50 text-amber-800 border-amber-500 dark:bg-amber-500/15 dark:text-amber-300', pill: 'bg-amber-500 text-white' },
                  both: { dot: 'bg-emerald-500', on: 'bg-emerald-50 text-emerald-800 border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-300', pill: 'bg-emerald-500 text-white' },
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
                    <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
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
              {
                key: 'code',
                header: t('attendanceDevice.deviceCode'),
                render: (r: any) =>
                  r.status === 'nocode' ? (
                    <input
                      value={rowCodes[r.pending.employee_id] ?? r.code}
                      onChange={(e) => setRowCodes((prev) => ({ ...prev, [r.pending.employee_id]: e.target.value }))}
                      className="w-24 border border-[rgb(var(--c-border))] bg-transparent px-2 py-1 text-sm"
                      title={t('attendanceDevice.suggestedCodeTitle')}
                    />
                  ) : (
                    r.code
                  ),
              },
              {
                key: 'employee',
                header: t('attendanceDevice.employee'),
                render: (r: any) => r.mapping?.employee_name || r.pending?.employee_name || '—',
              },
              { key: 'device_name', header: t('attendanceDevice.nameOnDevice'), headerClass: 'hidden md:table-cell', cellClass: 'hidden md:table-cell', render: (r: any) => r.user?.name || '—' },
              {
                key: 'face',
                header: t('attendanceDevice.face'),
                headerClass: 'text-center',
                cellClass: 'text-center',
                render: (r: any) =>
                  !r.user ? (
                    ''
                  ) : r.user.has_face === 1 ? (
                    <FiCheck className="inline text-success" title={t('attendanceDevice.faceYes')} />
                  ) : r.user.has_face === 0 ? (
                    <span className="text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-400">{t('attendanceDevice.faceNo')}</span>
                  ) : (
                    <span className="text-slate-400" title={t('attendanceDevice.faceUnknown')}>?</span>
                  ),
              },
              { key: 'card', header: t('attendanceDevice.card'), headerClass: 'hidden lg:table-cell', cellClass: 'hidden lg:table-cell', render: (r: any) => r.user?.card_no || '' },
              {
                key: 'status',
                header: t('attendanceDevice.status'),
                render: (r: any) => (
                  <span
                    className={`text-xs font-semibold ${
                      r.status === 'both'
                        ? 'text-success'
                        : r.status === 'software'
                          ? 'text-warning'
                          : r.status === 'nocode'
                            ? 'text-slate-500 dark:text-slate-400'
                            : r.status === 'left'
                              ? 'text-red-700 dark:text-red-400'
                              : r.status === 'removing'
                                ? 'italic text-slate-500 dark:text-slate-400'
                              : 'text-danger'
                    }`}
                  >
                    {r.status === 'nocode' && Number(r.pending?.kept_off) === 1
                      ? t('attendanceDevice.keptOff')
                      : t(`attendanceDevice.filter_${r.status}`)}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'Action',
                headerClass: 'text-center',
                cellClass: 'text-center',
                render: (r: any) => {
                  // ONE primary action per row, chosen by status; the rest sit behind ⋯ and open
                  // inline in the cell (a floating menu would be clipped by the table's scroll box).
                  const key = r.mapping ? `m${r.code}` : r.pending ? `e${r.pending.employee_id}` : `d${r.code}`;
                  const open = openRowMenu === key;
                  const small =
                    'inline-flex items-center rounded px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50';
                  const primary =
                    r.status === 'removing' ? (
                      <span className="text-xs italic text-slate-500 dark:text-slate-400" title={t('attendanceDevice.removingTitle')}>
                        {t('attendanceDevice.removingWait')}
                      </span>
                    ) : r.status === 'left' ? (
                      <button
                        type="button"
                        onClick={() => queueCommand('delete_user', r.code)}
                        disabled={commandSaving === 'delete_user'}
                        className={`${small} bg-red-700 hover:opacity-90`}
                        title={t('attendanceDevice.removeLeftTitle')}
                      >
                        {t('attendanceDevice.remove')}
                      </button>
                    ) : r.status === 'nocode' ? (
                      <button
                        type="button"
                        onClick={() => mapRow(r.pending)}
                        disabled={commandSaving === `map_${r.pending.employee_id}`}
                        className={`${small} bg-primary hover:opacity-90`}
                        title={t('attendanceDevice.mapRowTitle')}
                      >
                        {t('attendanceDevice.useCode')}
                      </button>
                    ) : r.status === 'software' ? (
                      <button
                        type="button"
                        onClick={() => queueCommand('send_user', r.code)}
                        disabled={commandSaving === 'send_user'}
                        className={`${small} bg-success hover:opacity-90`}
                        title={t('attendanceDevice.sendTitle')}
                      >
                        {t('attendanceDevice.send')}
                      </button>
                    ) : r.status === 'device' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMappingCode(r.code);
                          setShowManual(true);
                        }}
                        className={`${small} bg-primary hover:opacity-90`}
                        title={t('attendanceDevice.useCodeTitle')}
                      >
                        {t('attendanceDevice.useCode')}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                        <FiCheck /> {t('attendanceDevice.ready')}
                      </span>
                    );

                  const more: React.ReactNode[] = [];
                  if (r.mapping) {
                    more.push(
                      <button key="edit" type="button" onClick={() => { startEditMapping(r.mapping); setShowManual(true); }}
                        className={`${small} bg-slate-700 hover:bg-slate-600`} title="Correct this mapping — code or employee">Edit</button>,
                      <button key="copy" type="button" onClick={() => copyMapping(r.mapping)}
                        className={`${small} bg-primary hover:opacity-90`} title="Copy this code and employee to the branch's other devices — each still enrols the face itself">Copy</button>,
                    );
                    if (r.status === 'both') {
                      more.push(
                        <button key="resend" type="button" onClick={() => queueCommand('send_user', r.code)} disabled={commandSaving === 'send_user'}
                          className={`${small} bg-success hover:opacity-90`} title={t('attendanceDevice.sendTitle')}>{t('attendanceDevice.sendAgain')}</button>,
                      );
                    }
                    more.push(
                      <button key="unmap" type="button" onClick={() => removeMapping(r.mapping)}
                        className={`${small} bg-danger hover:opacity-90`} title="Remove the mapping in the software; the device keeps the face">Unmap</button>,
                    );
                  }
                  if (r.status === 'both' || r.status === 'device') {
                    more.push(
                      <button key="del" type="button" onClick={() => queueCommand('delete_user', r.code)} disabled={commandSaving === 'delete_user'}
                        className={`${small} bg-slate-700 hover:bg-slate-600`} title="Delete the face from the terminal itself — attendance already recorded stays">Delete on Device</button>,
                    );
                  }

                  return (
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      {primary}
                      {more.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setOpenRowMenu(open ? '' : key)}
                          className="inline-flex h-6 w-7 items-center justify-center rounded border border-[rgb(var(--c-border))] text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700/40"
                          title={t('attendanceDevice.more')}
                        >
                          <FiMoreHorizontal />
                        </button>
                      )}
                      {open && more}
                    </div>
                  );
                },
              },
            ]}
            data={visibleMembers}
            perPage={20}
            noDataMessage={t('attendanceDevice.noMembers')}
          />
        </div>
      )}

      {punchDevice && (
        <div id="device-panel" className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">

          <div className="mb-3 flex flex-wrap items-end gap-2">
            <InputElement
              id="punch_from"
              name="punch_from"
              label="From"
              type="date"
              value={punchFrom}
              onChange={(event: any) => setPunchFrom(event.target.value)}
              className="w-full md:w-44"
            />
            <InputElement
              id="punch_to"
              name="punch_to"
              label="To"
              type="date"
              value={punchTo}
              onChange={(event: any) => setPunchTo(event.target.value)}
              className="w-full md:w-44"
            />
            <Button
              type="button"
              onClick={() => loadPunches(punchDevice.id)}
              className="inline-flex items-center justify-center bg-slate-700 px-4 text-sm font-medium text-white hover:bg-slate-600"
            >
              <FiRefreshCcw className="mr-2" /> Load
            </Button>
            <ButtonLoading
              onClick={() => queueCommand('sync_clock')}
              buttonLoading={commandSaving === 'sync_clock'}
              disabled={commandSaving === 'sync_clock'}
              label="Sync Clock"
              icon={<FiClock />}
              className="px-4"
            />
            <ButtonLoading
              onClick={() => queueCommand('pull')}
              buttonLoading={commandSaving === 'pull'}
              disabled={commandSaving === 'pull'}
              label="Pull Punches"
              icon={<FiDownload />}
              className="px-4"
            />
            <ButtonLoading
              onClick={rebuildDays}
              buttonLoading={commandSaving === 'rebuild'}
              disabled={commandSaving === 'rebuild'}
              label="Rebuild Days"
              icon={<FiRefreshCcw />}
              className="px-4"
            />
          </div>

          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            The terminal cannot be reached directly — a command waits here until it next calls in, then takes effect.
            Pull Punches asks it to re-send the records it is holding for the dates above.
          </p>

          {punchLoading && <Loader />}

          <Table
            columns={[
              {
                key: 'serial_no',
                header: 'Sl. No.',
                headerClass: 'text-center',
                cellClass: 'text-center',
                render: (_row: any, index: number) => index + 1,
              },
              { key: 'device_employee_code', header: 'Device Code' },
              {
                key: 'employee_name',
                header: 'Employee',
                render: (row: any) => row.employee_name || <span className="text-danger">Unmatched</span>,
              },
              { key: 'punch_at', header: 'Device Time', render: (row: any) => formatDateTime(row.punch_at) },
              { key: 'received_at', header: 'Received', render: (row: any) => formatDateTime(row.received_at) },
              { key: 'verify_mode', header: 'Verify', headerClass: 'text-center', cellClass: 'text-center' },
            ]}
            data={punches}
            perPage={20}
            noDataMessage="No punches from this device in that range"
          />

          <div className="mt-3">
            <div className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Command History</div>
            <Table
              columns={[
                {
                  key: 'action',
                  header: 'Command',
                  render: (row: any) => (
                    <div>
                      <div className="font-semibold">{row.action}</div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">{row.command}</div>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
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
                      {row.status}
                    </span>
                  ),
                },
                { key: 'sent_at', header: 'Sent', render: (row: any) => formatDateTime(row.sent_at) },
                { key: 'acked_at', header: 'Answered', render: (row: any) => formatDateTime(row.acked_at) },
              ]}
              data={commands}
              perPage={5}
              noDataMessage="Nothing has been asked of this device yet"
            />
          </div>
        </div>
      )}

      </div>
    </div>
  );
};

export default AttendanceDevices;
