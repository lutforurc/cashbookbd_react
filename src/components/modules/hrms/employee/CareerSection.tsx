import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiAward, FiCheckCircle, FiClock, FiMapPin, FiPlus, FiRotateCcw, FiTrendingUp, FiX } from 'react-icons/fi';

import InputDatePicker from '../../../utils/fields/DatePicker';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_SETTINGS_URL, API_HRMS_EMPLOYEE_CAREER_URL } from '../../../services/apiRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Employee Profile -> Career history (owner, 30 Dec 2026): promotions,
 * increments, transfers, redesignations, probation and confirmation as one
 * timeline, with a form to add the next one. A change applies to the employee
 * as it is saved; the latest entry can be undone, putting back what it changed.
 */

export const CAREER_TYPES = ['promotion', 'increment', 'transfer', 'redesignation', 'probation', 'confirmation'] as const;
type CareerType = (typeof CAREER_TYPES)[number];

const TYPE_LOOK: Record<CareerType, { icon: React.ComponentType<{ className?: string }>; dot: string }> = {
  promotion: { icon: FiAward, dot: 'bg-emerald-500' },
  increment: { icon: FiTrendingUp, dot: 'bg-blue-500' },
  transfer: { icon: FiMapPin, dot: 'bg-violet-500' },
  redesignation: { icon: FiAward, dot: 'bg-slate-500' },
  probation: { icon: FiClock, dot: 'bg-amber-500' },
  confirmation: { icon: FiCheckCircle, dot: 'bg-teal-500' },
};

/** Which fields each kind of event offers. */
const FIELDS_FOR: Record<CareerType, string[]> = {
  promotion: ['designation', 'grade_id', 'basic_salary'],
  increment: ['basic_salary', 'grade_id'],
  transfer: ['branch_id', 'department_id'],
  redesignation: ['designation', 'department_id', 'grade_id'],
  probation: [],
  confirmation: [],
};

const toDate = (ymd?: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
const fromDate = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
const addMonths = (ymd: string, months: number) => {
  const d = toDate(ymd) ?? new Date();
  d.setMonth(d.getMonth() + months);
  return fromDate(d);
};

interface Props {
  employeeId: number;
  joiningDate?: string | null;
  probation?: { on_probation: boolean; ends: string | null; confirmed_on: string | null };
  onChanged: () => void;
}

const CareerSection: React.FC<Props> = ({ employeeId, joiningDate, probation, onChanged }) => {
  const { t, i18n } = useTranslation();
  const local = i18n.language !== 'en';
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const pick = (en?: string | null, bn?: string | null) => (local && bn) || en || '';
  const dmy = (ymd?: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
    return m ? n(`${m[3]}/${m[2]}/${m[1]}`) : '—';
  };

  const [events, setEvents] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [lists, setLists] = useState<any>({});
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const [form, setForm] = useState<any>({ type: 'promotion', effective_date: fromDate(new Date()), note: '' });

  const load = () =>
    httpService
      .get(`${API_HRMS_EMPLOYEE_CAREER_URL}/${employeeId}`)
      .then((res) => {
        setEvents((res?.data?.data?.data ?? res?.data?.data)?.events ?? []);
        setMessage('');
      })
      .catch((e) => setMessage(e?.response?.data?.message || t('hrmCareer.loadFailed')));

  useEffect(() => {
    load();
  }, [employeeId]);

  useEffect(() => {
    if (!open || lists.designation) return;
    httpService.get(API_EMPLOYEE_SETTINGS_URL).then((res) => setLists(res?.data?.data?.data ?? res?.data?.data ?? {}));
  }, [open]);

  const startEvent = (type: CareerType) => {
    // Probation's date is its END: six months from joining is the Act's usual period (s.4).
    const date = type === 'probation' ? addMonths(joiningDate || fromDate(new Date()), 6) : fromDate(new Date());
    setForm({ type, effective_date: date, note: '' });
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body: any = { type: form.type, effective_date: form.effective_date, note: form.note || null };
      for (const field of FIELDS_FOR[form.type as CareerType]) {
        if (form[field] !== undefined && form[field] !== '') body[field] = form[field];
      }
      const res = await httpService.post(`${API_HRMS_EMPLOYEE_CAREER_URL}/${employeeId}`, body);
      toast.success(res?.data?.message || t('hrmCareer.saved'));
      setOpen(false);
      await load();
      onChanged();
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmCareer.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    try {
      const res = await httpService.post(`${API_HRMS_EMPLOYEE_CAREER_URL}/${employeeId}/undo`);
      toast.success(res?.data?.message || t('hrmCareer.undone'));
      setUndoOpen(false);
      await load();
      onChanged();
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmCareer.saveFailed'));
    }
  };

  const option = (rows: any[] = []) => [{ id: '', name: t('hrmCareer.noChange') }, ...rows.map((r) => ({ id: r.id, name: pick(r.name, r.name_local) }))];
  const describe = (values: Record<string, any>) =>
    Object.entries(values || {}).map(([field, v]: [string, any]) =>
      field === 'basic_salary' ? n(Number(v.value || 0).toLocaleString('en-IN')) : pick(v.name, v.name_local),
    );

  const fieldInput = (field: string) => {
    if (field === 'basic_salary') {
      return (
        <div key={field}>
          <label htmlFor="career_basic" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmCareer.f_basic_salary')}</label>
          <input
            id="career_basic"
            type="number"
            min={0}
            value={form.basic_salary ?? ''}
            onChange={(e) => setForm((f: any) => ({ ...f, basic_salary: e.target.value }))}
            className="h-10 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 text-sm"
          />
        </div>
      );
    }
    const data = { designation: lists.designation, department_id: lists.departments, grade_id: lists.grades, branch_id: lists.branchs }[field] as any[];
    return (
      <DropdownCommon
        key={field}
        id={`career_${field}`}
        name={field}
        label={t(`hrmCareer.f_${field}`)}
        value={form[field] ?? ''}
        data={option(data)}
        onChange={(e) => setForm((f: any) => ({ ...f, [field]: e.target.value }))}
      />
    );
  };

  return (
    <section className={`${CARD} mb-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-2">
        <h3 className="text-sm font-semibold">{t('hrmCareer.title')}</h3>
        <div className="flex flex-wrap gap-2">
          {probation?.on_probation ? (
            <button type="button" onClick={() => startEvent('confirmation')} className={`${buttonClass('primary', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
              <FiCheckCircle /> {t('hrmCareer.confirm')}
            </button>
          ) : (
            !probation?.confirmed_on && (
              <button type="button" onClick={() => startEvent('probation')} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
                <FiClock /> {t('hrmCareer.setProbation')}
              </button>
            )
          )}
          <button type="button" onClick={() => startEvent('promotion')} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
            <FiPlus /> {t('hrmCareer.add')}
          </button>
          {events.length > 0 && (
            <button type="button" onClick={() => setUndoOpen(true)} className={`${buttonClass('default', 'h-8 px-3 text-xs')} inline-flex items-center gap-1`}>
              <FiRotateCcw /> {t('hrmCareer.undoLast')}
            </button>
          )}
        </div>
      </div>

      {probation?.on_probation && (
        <div className="border-b border-[rgb(var(--c-border))] bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {t('hrmCareer.onProbation', { date: dmy(probation.ends) })}
        </div>
      )}

      {open && (
        <div className="border-b border-[rgb(var(--c-border))] bg-slate-50 p-3 dark:bg-slate-700/20">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">{t('hrmCareer.newEntry')}</span>
            <button type="button" onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-800" title={t('hrmCareer.close')}>
              <FiX />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <DropdownCommon
              id="career_type"
              name="type"
              label={t('hrmCareer.type')}
              value={form.type}
              data={CAREER_TYPES.map((type) => ({ id: type, name: t(`hrmCareer.type_${type}`) }))}
              onChange={(e) => startEvent(e.target.value as CareerType)}
            />
            <InputDatePicker
              id="career_date"
              name="career_date"
              label={form.type === 'probation' ? t('hrmCareer.probationEnds') : t('hrmCareer.effectiveDate')}
              selectedDate={toDate(form.effective_date)}
              setSelectedDate={(d) => setForm((f: any) => ({ ...f, effective_date: fromDate(d) }))}
              setCurrentDate={(d) => setForm((f: any) => ({ ...f, effective_date: fromDate(d) }))}
              className="w-full"
            />
            {FIELDS_FOR[form.type as CareerType].map(fieldInput)}
            <div className="md:col-span-2 xl:col-span-4">
              <label htmlFor="career_note" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmCareer.note')}</label>
              <input
                id="career_note"
                value={form.note}
                onChange={(e) => setForm((f: any) => ({ ...f, note: e.target.value }))}
                className="h-10 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 text-sm"
              />
            </div>
          </div>
          {form.type === 'probation' && <p className="mt-2 text-xs text-slate-500">{t('hrmCareer.probationHint')}</p>}
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={save} disabled={saving} className={`${buttonClass('primary', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
              <FiCheckCircle /> {t('hrmCareer.save')}
            </button>
          </div>
        </div>
      )}

      {message ? (
        <p className="p-4 text-sm text-danger">{message}</p>
      ) : events.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">{t('hrmCareer.empty')}</p>
      ) : (
        <ol className="relative mx-3 my-3 border-l-2 border-[rgb(var(--c-border))]">
          {[...events].reverse().map((ev) => {
            const look = TYPE_LOOK[ev.type as CareerType] ?? TYPE_LOOK.redesignation;
            const Icon = look.icon;
            const from = describe(ev.from);
            const to = describe(ev.to);
            return (
              <li key={ev.id} className="mb-3 ml-5">
                <span className={`absolute -left-[9px] mt-1 flex h-4 w-4 items-center justify-center rounded-full ${look.dot} ring-4 ring-[rgb(var(--c-surface))]`} />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Icon className="h-4 w-4 text-slate-500" />
                  <strong>{t(`hrmCareer.type_${ev.type}`)}</strong>
                  <span className="text-xs text-slate-500">{dmy(ev.effective_date)}</span>
                </div>
                {to.length > 0 && (
                  <div className="mt-0.5 text-sm">
                    {from.length > 0 && <span className="text-slate-500 line-through">{from.join(' · ')}</span>}
                    {from.length > 0 && ' → '}
                    <span className="font-medium">{to.join(' · ')}</span>
                  </div>
                )}
                {ev.type === 'probation' && <div className="text-xs text-slate-500">{t('hrmCareer.probationUntil', { date: dmy(ev.effective_date) })}</div>}
                {ev.note && <div className="text-xs text-slate-500">{ev.note}</div>}
              </li>
            );
          })}
        </ol>
      )}

      <ConfirmModal
        show={undoOpen}
        title={t('hrmCareer.undoLast')}
        message={t('hrmCareer.undoMessage')}
        confirmLabel={t('hrmCareer.undoLast')}
        onCancel={() => setUndoOpen(false)}
        onConfirm={undo}
      />
    </section>
  );
};

export default CareerSection;
