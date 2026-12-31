import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiRepeat } from 'react-icons/fi';

import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { CARD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { FIELD_CHECKBOX } from '../../../../theme/fieldStyles';
import { displayName } from '../../../../i18n/displayName';
import { toLocalDigits } from '../../../../i18n/mapper';
import httpService from '../../../services/httpService';
import { API_ATTENDANCE_SHIFT_ROSTER_ROTATION_URL, API_EMPLOYEE_SETTINGS_URL } from '../../../services/apiRoutes';
import { confirmDialog } from '../../../utils/components/confirmDialog';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';

const dateFromString = (value?: string) => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};
const dateToString = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/**
 * ROTATION ROSTER (owner, 31 Dec 2026): a section's rosters for weeks at a
 * time, the shifts taken in turn -- 10 days 08-16, 10 days 16-24, 10 days
 * 00-08, then round again. With "split", the employees are dealt into one
 * group per shift, each group starting on its own shift, so every hour is
 * covered. One day still changes in the roster form above.
 */
const RotationRoster = ({ shifts, branches, onDone }: { shifts: any[]; branches: any[]; onDone: () => void }) => {
  const { t, i18n } = useTranslation();
  const [departments, setDepartments] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<any>({
    branch_id: '',
    department_id: '',
    shift_1: '',
    shift_2: '',
    shift_3: '',
    days_per_shift: 10,
    date_from: '',
    date_to: '',
    start: 'split',
    overwrite: false,
  });

  useEffect(() => {
    httpService
      .get(API_EMPLOYEE_SETTINGS_URL)
      .then((res: any) => {
        const payload = res?.data?.data?.data ?? res?.data?.data;
        setDepartments(Array.isArray(payload?.departments) ? payload.departments : []);
      })
      .catch(() => setDepartments([]));
  }, []);

  const set = (name: string, value: any) => setForm((prev: any) => ({ ...prev, [name]: value }));
  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(e.target.name, e.target.value);

  const shiftIds = [form.shift_1, form.shift_2, form.shift_3].filter(Boolean).map(Number);
  const shiftOptions = [{ id: '', name: t('hrmSetup.selectShift') }, ...shifts];
  const startOptions = [
    { id: 'split', name: t('rotationRoster.startSplit') },
    ...shiftIds.map((id, index) => ({
      id: String(index),
      name: t('rotationRoster.startOn', { shift: shifts.find((s: any) => Number(s.id) === id)?.name || '' }),
    })),
  ];

  const submit = async () => {
    if (!shiftIds.length) return toast.error(t('rotationRoster.needShift'));
    if (!form.date_from || !form.date_to) return toast.error(t('rotationRoster.needDates'));
    if (!form.branch_id && !form.department_id) return toast.error(t('rotationRoster.needWho'));
    if (!(await confirmDialog(t('rotationRoster.confirm'), { confirmLabel: t('rotationRoster.make'), className: buttonClass('default') }))) return;

    setBusy(true);
    try {
      const res = await httpService.post(API_ATTENDANCE_SHIFT_ROSTER_ROTATION_URL, {
        shift_ids: shiftIds,
        days_per_shift: Number(form.days_per_shift) || 1,
        date_from: form.date_from,
        date_to: form.date_to,
        branch_id: form.branch_id || undefined,
        department_id: form.department_id || undefined,
        split: form.start === 'split' ? 1 : 0,
        start_index: form.start === 'split' ? 0 : Number(form.start),
        overwrite: form.overwrite ? 1 : 0,
      });
      const done = res?.data?.data?.data ?? res?.data?.data ?? {};
      toast.success(
        toLocalDigits(
          t('rotationRoster.done', { employees: done.employees ?? 0, saved: done.saved ?? 0, kept: done.kept ?? 0, locked: done.locked ?? 0 }),
          i18n.language,
        ),
      );
      onDone();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmSetup.failedSave'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${CARD} mt-3 p-3`}>
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-[rgb(var(--c-text))]">
        <FiRepeat /> {t('rotationRoster.title')}
      </h3>
      <p className="mb-3 text-xs text-[rgb(var(--c-text-muted))]">{t('rotationRoster.help')}</p>
      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-4">
        <div>
          <label className="text-[rgb(var(--c-text))]">{t('hrmSetup.branch')}</label>
          <BranchDropdown
            name="branch_id"
            branchDdl={[{ id: '', name: t('uiLabel.All Branches') }, ...branches]}
            value={String(form.branch_id ?? '')}
            onChange={onChange}
            className="w-full p-1.5 text-sm font-medium"
          />
        </div>
        <DropdownCommon
          id="rotation_department_id"
          name="department_id"
          label={t('uiLabel.Department')}
          value={String(form.department_id)}
          data={[{ id: '', name: t('rotationRoster.allDepartments') }, ...departments.map((d) => ({ id: d.id, name: displayName(d, 'name', i18n.language) }))]}
          onChange={onChange}
          className=""
        />
        <InputElement name="days_per_shift" type="number" label={t('rotationRoster.daysPerShift')} value={form.days_per_shift} onChange={onChange} />
        <DropdownCommon id="rotation_start" name="start" label={t('rotationRoster.start')} value={form.start} data={startOptions} onChange={onChange} className="" />
        <DropdownCommon id="rotation_shift_1" name="shift_1" label={t('rotationRoster.shiftN', { n: toLocalDigits('1', i18n.language) })} value={String(form.shift_1)} data={shiftOptions} onChange={onChange} className="" />
        <DropdownCommon id="rotation_shift_2" name="shift_2" label={t('rotationRoster.shiftN', { n: toLocalDigits('2', i18n.language) })} value={String(form.shift_2)} data={shiftOptions} onChange={onChange} className="" />
        <DropdownCommon id="rotation_shift_3" name="shift_3" label={t('rotationRoster.shiftN', { n: toLocalDigits('3', i18n.language) })} value={String(form.shift_3)} data={shiftOptions} onChange={onChange} className="" />
        <div />
        <InputDatePicker
          id="rotation_date_from"
          name="date_from"
          label={t('uiLabel.Start Date')}
          selectedDate={dateFromString(form.date_from)}
          setSelectedDate={(date) => set('date_from', dateToString(date))}
          setCurrentDate={(date) => set('date_from', dateToString(date))}
          className="w-full"
        />
        <InputDatePicker
          id="rotation_date_to"
          name="date_to"
          label={t('uiLabel.End Date')}
          selectedDate={dateFromString(form.date_to)}
          setSelectedDate={(date) => set('date_to', dateToString(date))}
          setCurrentDate={(date) => set('date_to', dateToString(date))}
          className="w-full"
        />
        <label className="flex items-end gap-2 pb-2 text-sm text-[rgb(var(--c-text))] md:col-span-2">
          <input type="checkbox" className={FIELD_CHECKBOX} checked={form.overwrite} onChange={(e) => set('overwrite', e.target.checked)} />
          {t('rotationRoster.overwrite')}
        </label>
      </div>
      <ButtonLoading
        type="button"
        onClick={submit}
        buttonLoading={busy}
        label={t('rotationRoster.make')}
        icon={<FiRepeat className="mr-2" />}
        className="min-w-25 px-5 text-sm"
      />
    </div>
  );
};

export default RotationRoster;
