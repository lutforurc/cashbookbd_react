import React, { useState } from 'react';
import { FiCheck, FiEdit2, FiRefreshCcw, FiSave, FiSearch, FiUserX } from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { ButtonLoading, IconButton } from '../../../../pages/UiElements/CustomButtons';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import InputTimePicker from '../../../utils/fields/InputTimePicker';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import Table from '../../../utils/others/Table';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import httpService from '../../../services/httpService';
import { API_ATTENDANCE_ENTRY_LIST_URL } from '../../../services/apiRoutes';
import { saveAttendanceEntry } from './attendanceSlice';

/**
 * One employee at a time: a whole month, or one day.
 *
 * Reads the days from /entries/employee-days (what each day already holds and
 * what it is) and saves each changed day through the same store endpoint the
 * register uses, so joining date, approved-day confirm, the salary-sheet month
 * lock and overtime all stay the server's own rules.
 */

const STATUSES = ['present', 'absent', 'half_day', 'leave', 'holiday', 'weekly_holiday', 'late', 'early_out', 'pending'];
const NO_TIME_STATUSES = ['absent', 'leave', 'holiday', 'weekly_holiday'];

const pad = (n: number) => String(n).padStart(2, '0');
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dateFromString = (value?: string) => {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
const dateToString = (date: Date | null) =>
  date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : '';
const monthRange = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return { from: `${month}-01`, to: `${month}-${pad(new Date(y, m, 0).getDate())}` };
};

type Row = {
  date: string;
  day_type: string;
  holiday_name: string | null;
  leave: string | null;
  before_joining: boolean;
  future: boolean;
  locked: boolean;
  shift_start_time: string | null;
  shift_end_time: string | null;
  entry: any | null;
  status: string;
  in_time: string;
  out_time: string;
  remarks: string;
  confirm_approved?: boolean;
  error?: string;
};

const startValues = (day: any) => ({
  status: day.entry?.status || (['holiday', 'weekly_holiday'].includes(day.day_type) ? day.day_type : ''),
  in_time: day.entry?.in_time || '',
  out_time: day.entry?.out_time || '',
  remarks: day.entry?.remarks || '',
});

const isApproved = (row: Row) => row.entry?.approval_status === 'approved';
const blockReason = (row: Row) =>
  row.before_joining ? 'beforeJoining' : row.future ? 'future' : row.locked ? 'locked' : row.leave ? 'onLeave' : '';
const isEditable = (row: Row) => !blockReason(row) && (!isApproved(row) || !!row.confirm_approved);
const isChanged = (row: Row) => {
  const start = row.entry
    ? { status: row.entry.status || '', in_time: row.entry.in_time || '', out_time: row.entry.out_time || '', remarks: row.entry.remarks || '' }
    : { status: '', in_time: '', out_time: '', remarks: '' };
  return (['status', 'in_time', 'out_time', 'remarks'] as const).some((k) => (row[k] || '') !== start[k]);
};

const SingleEmployeeAttendance = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const { t, i18n } = useTranslation();
  const [employee, setEmployee] = useState<{ value: string; label: string } | null>(null);
  const [mode, setMode] = useState<'month' | 'day'>('month');
  const [month, setMonth] = useState(localToday().slice(0, 7));
  const [day, setDay] = useState(localToday());
  const [rows, setRows] = useState<Row[]>([]);
  const [info, setInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approvedAsk, setApprovedAsk] = useState<Row | null>(null);

  const statusData = STATUSES.map((id) => ({ id, name: t(`hrmAttReport.status_${id}`) }));
  const weekday = (date: string) =>
    dateFromString(date)?.toLocaleDateString(i18n.language === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short' }) || '';

  const load = async () => {
    if (!employee?.value) {
      toast.error(t('attendanceSingle.pickEmployee'));
      return;
    }
    const range = mode === 'month' ? monthRange(month) : { from: day, to: day };
    if (!range.from || !range.to) return;
    setLoading(true);
    try {
      const response = await httpService.get(`${API_ATTENDANCE_ENTRY_LIST_URL}/employee-days`, {
        params: { employee_id: employee.value, date_from: range.from, date_to: range.to },
      });
      const data = response?.data?.data?.data ?? response?.data?.data ?? {};
      setInfo(data);
      setRows((data.days || []).map((d: any) => ({ ...d, ...startValues(d) })));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('attendanceSingle.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const setRow = (date: string, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.date === date ? { ...r, ...patch, error: '' } : r)));

  // Fills only working days that have no saved entry yet: a day already
  // entered is changed by hand, never by a quick button.
  const markBlank = (status: 'present' | 'absent') => {
    const target = (r: Row) => isEditable(r) && !r.entry && r.day_type === 'working';
    toast.info(t('attendanceSingle.marked', { count: rows.filter(target).length }));
    setRows((prev) =>
      prev.map((r) => {
        if (!target(r)) return r;
        return status === 'present'
          ? { ...r, status, in_time: r.shift_start_time || '', out_time: r.shift_end_time || '', error: '' }
          : { ...r, status, in_time: '', out_time: '', error: '' };
      }),
    );
  };

  const toSave = rows.filter((r) => isEditable(r) && r.status && isChanged(r));

  const save = async () => {
    if (toSave.length === 0) {
      toast.info(t('attendanceSingle.nothingToSave'));
      return;
    }
    setSaving(true);
    const errors: Record<string, string> = {};
    let saved = 0;
    try {
      for (let i = 0; i < toSave.length; i += 10) {
        const chunk = toSave.slice(i, i + 10);
        const results = await Promise.allSettled(
          chunk.map((r) =>
            dispatch(
              saveAttendanceEntry({
                employee_id: Number(employee?.value),
                branch_id: info?.employee?.branch_id || user?.branch_id || null,
                attendance_date: r.date,
                status: r.status,
                in_time: NO_TIME_STATUSES.includes(r.status) ? null : r.in_time || null,
                out_time: NO_TIME_STATUSES.includes(r.status) ? null : r.out_time || null,
                remarks: r.remarks || null,
                update_existing: r.entry ? true : false,
                ...(r.confirm_approved ? { confirm_approved: true } : {}),
              }),
            ).unwrap(),
          ),
        );
        results.forEach((result, j) => {
          if (result.status === 'rejected') errors[chunk[j].date] = String(result.reason || t('attendanceSingle.saveFailed'));
          else if (result.value?.success === false) errors[chunk[j].date] = result.value?.message || t('attendanceSingle.saveFailed');
          else saved++;
        });
      }
      if (saved) toast.success(t('attendanceSingle.saved', { count: saved }));
      const failed = Object.keys(errors).length;
      if (failed) toast.error(t('attendanceSingle.someFailed', { count: failed }));
      await load();
      if (failed) setRows((prev) => prev.map((r) => (errors[r.date] ? { ...r, error: errors[r.date] } : r)));
    } finally {
      setSaving(false);
    }
  };

  const reasonText = (row: Row) => {
    const reason = blockReason(row);
    if (reason === 'onLeave') return t('attendanceSingle.onLeave', { name: row.leave });
    if (reason) return t(`attendanceSingle.${reason}`);
    if (isApproved(row)) return row.confirm_approved ? t('attendanceSingle.approvedEditing') : t('attendanceSingle.approved');
    if (row.entry) return t(`attendanceEntry.approval_${row.entry.approval_status === 'rejected' ? 'rejected' : 'pending'}`);
    return row.holiday_name || '';
  };

  const columns = [
    {
      key: 'date',
      header: t('attendanceSingle.date'),
      render: (row: Row) => (
        <div className="whitespace-nowrap">
          <div>{chartDate(row.date)}</div>
          <div className="text-xs text-bodydark2">{weekday(row.date)}</div>
        </div>
      ),
    },
    {
      key: 'day_type',
      header: t('attendanceSingle.dayType'),
      render: (row: Row) =>
        row.day_type === 'working' ? t('attendanceSingle.workingDay') : t(`hrmAttReport.status_${row.day_type}`),
    },
    {
      key: 'status',
      header: t('attendanceSingle.status'),
      render: (row: Row) => (
        <div className="min-w-[140px]">
          <DropdownCommon
            id={`status_${row.date}`}
            name="status"
            value={row.status}
            disabled={!isEditable(row)}
            data={[{ id: '', name: t('attendanceSingle.notEntered') }, ...statusData]}
            onChange={(e) => setRow(row.date, { status: e.target.value })}
          />
        </div>
      ),
    },
    {
      key: 'in_time',
      header: t('attendanceSingle.inTime'),
      render: (row: Row) => (
        <InputTimePicker
          name="in_time"
          value={row.in_time}
          disabled={!isEditable(row) || NO_TIME_STATUSES.includes(row.status)}
          onChange={(e) => setRow(row.date, { in_time: e.target.value })}
        />
      ),
    },
    {
      key: 'out_time',
      header: t('attendanceSingle.outTime'),
      render: (row: Row) => (
        <InputTimePicker
          name="out_time"
          value={row.out_time}
          disabled={!isEditable(row) || NO_TIME_STATUSES.includes(row.status)}
          onChange={(e) => setRow(row.date, { out_time: e.target.value })}
        />
      ),
    },
    {
      key: 'remarks',
      header: t('attendanceSingle.remarks'),
      render: (row: Row) => (
        <InputElement
          name="remarks"
          value={row.remarks}
          disabled={!isEditable(row)}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRow(row.date, { remarks: e.target.value })}
        />
      ),
    },
    {
      key: 'note',
      header: t('attendanceSingle.note'),
      render: (row: Row) => (
        <div className="flex items-center gap-2">
          {isApproved(row) && !row.confirm_approved && !blockReason(row) && (
            <IconButton icon={<FiEdit2 />} tone="primary" title={t('attendanceEntry.edit')} onClick={() => setApprovedAsk(row)} />
          )}
          <span className={`text-xs ${row.error ? 'text-danger' : 'text-bodydark2'}`}>
            {row.error || reasonText(row)}
            {!row.error && isEditable(row) && row.status && isChanged(row) && (
              <span className="ml-1 font-semibold text-primary">{t('attendanceSingle.unsaved')}</span>
            )}
          </span>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 shadow-default sm:p-4">
        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-4">
          <div>
            <label className={`${FIELD_LABEL} text-sm`}>{t('attendanceSingle.employee')}</label>
            <EmployeeDropdownSearch
              id="single_employee_id"
              name="single_employee_id"
              placeholder={t('attendanceSingle.searchEmployee')}
              value={employee}
              onSelect={(option) => {
                setEmployee(option ? { value: option.value, label: option.label } : null);
                setRows([]);
                setInfo(null);
              }}
              searchParams={{ for_manual_attendance: 1 }}
            />
          </div>
          <DropdownCommon
            id="single_mode"
            name="single_mode"
            label={t('attendanceSingle.entryFor')}
            value={mode}
            data={[
              { id: 'month', name: t('attendanceSingle.wholeMonth') },
              { id: 'day', name: t('attendanceSingle.oneDay') },
            ]}
            onChange={(e) => {
              setMode(e.target.value as 'month' | 'day');
              setRows([]);
            }}
          />
          {mode === 'month' ? (
            <InputDatePicker
              id="single_month"
              label={t('attendanceSingle.month')}
              month
              fullMonth
              selectedDate={new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1)}
              setSelectedDate={(date) => date && setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)}
              setCurrentDate={() => undefined}
            />
          ) : (
            <InputDatePicker
              id="single_day"
              name="single_day"
              label={t('attendanceSingle.date')}
              selectedDate={dateFromString(day)}
              setSelectedDate={(date) => setDay(dateToString(date))}
              setCurrentDate={(date) => setDay(dateToString(date))}
              className="w-full"
            />
          )}
          <div>
            <ButtonLoading
              type="button"
              onClick={load}
              buttonLoading={loading}
              label={t('attendanceSingle.load')}
              icon={<FiSearch className="mr-2" />}
            />
          </div>
        </div>
      </div>

      {info && (
        <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-2.5 sm:px-6">
            <div>
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))]">{info.employee?.name}</h3>
              <p className="text-xs text-bodydark2">
                {info.employee?.joining_date
                  ? t('attendanceSingle.joined', { date: chartDate(info.employee.joining_date) })
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLoading
                type="button"
                onClick={() => markBlank('present')}
                label={t('attendanceSingle.markPresent')}
                icon={<FiCheck className="mr-2" />}
              />
              <ButtonLoading
                type="button"
                onClick={() => markBlank('absent')}
                label={t('attendanceSingle.markAbsent')}
                icon={<FiUserX className="mr-2" />}
              />
              <ButtonLoading type="button" onClick={load} label={t('attendanceSingle.reset')} icon={<FiRefreshCcw className="mr-2" />} />
              <ButtonLoading
                type="button"
                variant="primary"
                onClick={save}
                buttonLoading={saving}
                disabled={saving || toSave.length === 0}
                label={t('attendanceSingle.save', { count: toSave.length })}
                icon={<FiSave className="mr-2" />}
              />
            </div>
          </div>
          {info.lock_message && (
            <div className="border-b border-[rgb(var(--c-border))] bg-warning/10 px-4 py-2 text-sm text-warning sm:px-6">
              {t('attendanceSingle.lockedBanner')} {info.lock_message}
            </div>
          )}
          <Table
            columns={columns}
            data={rows}
            getRowKey={(row: Row) => row.date}
            rowClassName={(row: Row) => (isEditable(row) ? '' : 'opacity-70')}
          />
          <p className="px-4 py-2 text-xs text-bodydark2 sm:px-6">{t('attendanceSingle.hint')}</p>
        </div>
      )}

      <ConfirmModal
        show={Boolean(approvedAsk)}
        title={t('attendanceEntry.approvedEditTitle')}
        message={t('attendanceEntry.approvedEditMessage', {
          name: info?.employee?.name || '',
          date: approvedAsk ? chartDate(approvedAsk.date) : '',
        })}
        cancelLabel={t('attendanceEntry.no')}
        confirmLabel={t('attendanceEntry.approvedEditYes')}
        onCancel={() => setApprovedAsk(null)}
        onConfirm={() => {
          if (approvedAsk) setRow(approvedAsk.date, { confirm_approved: true });
          setApprovedAsk(null);
        }}
        className="bg-primary hover:bg-primary/90"
      />
    </div>
  );
};

export default SingleEmployeeAttendance;
