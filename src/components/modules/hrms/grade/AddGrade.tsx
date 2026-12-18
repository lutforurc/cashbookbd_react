import React, { useEffect, useState } from 'react';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiHome, FiSave, FiUsers } from 'react-icons/fi';

import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import httpService from '../../../services/httpService';
import {
  API_HRMS_GRADE_EDIT_URL,
  API_HRMS_GRADE_STORE_URL,
  API_HRMS_GRADE_UPDATE_URL,
  API_HRMS_GRADE_APPLY_STRUCTURE_URL,
  API_HRMS_SALARY_STRUCTURE_DDL_URL,
} from '../../../services/apiRoutes';
import ROUTES from '../../../services/appRoutes';
import BilingualInput from '../../../utils/fields/BilingualInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { FIELD_SELECT, fieldClass } from '../../../../theme/fieldStyles';
import { localDate } from '../localDate';

const EMPTY = { id: '', name: '', name_local: '', description: '', description_local: '', status: 1, structure_id: '' };

/** New or edit a grade. A grade people are in is closed by setting it Inactive. */
const AddGrade = () => {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const { id } = useParams();
  const [form, setForm] = useState<typeof EMPTY>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [structures, setStructures] = useState<any[]>([]);
  // The month a grade-wide salary change starts (always the 1st).
  const [applyMonth, setApplyMonth] = useState(() => localDate().slice(0, 7));
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    httpService
      .get(API_HRMS_SALARY_STRUCTURE_DDL_URL)
      .then((res) => {
        const rows = res.data?.data?.data ?? res.data?.data;
        setStructures(Array.isArray(rows) ? rows : []);
      })
      .catch(() => setStructures([]));
  }, []);

  useEffect(() => {
    if (!id) {
      setForm(EMPTY);
      return;
    }
    httpService.get(`${API_HRMS_GRADE_EDIT_URL}/${id}`).then((res) => {
      const row = res.data?.data?.data ?? res.data?.data;
      if (row?.id) {
        setForm({
          id: row.id,
          name: row.name || '',
          name_local: row.name_local || '',
          description: row.description || '',
          description_local: row.description_local || '',
          status: Number(row.status ?? 1),
          structure_id: row.structure_id ? String(row.structure_id) : '',
        });
      }
    });
  }, [id]);

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error(t('grade.nameRequired'));
      return;
    }
    setSaving(true);
    try {
      const res = await httpService.post(form.id ? API_HRMS_GRADE_UPDATE_URL : API_HRMS_GRADE_STORE_URL, form);
      if (res.data?.success === false) {
        toast.error(res.data?.message || t('grade.saveFailed'));
        return;
      }
      toast.success(t('grade.saved'));
      navigate(ROUTES.hrms_grade_list);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('grade.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <HelmetTitle title={form.id ? t('grade.editTitle') : t('grade.addTitle')} />

      <div className="mx-auto mt-10 mb-10 w-full md:w-4/5 lg:w-3/5 xl:w-2/5">
        <div className="mb-2">
          <BilingualInput
            name="name"
            kind="name"
            label={t('grade.name', { lng: 'en' })}
            placeholder={t('grade.namePlaceholder', { lng: 'en' })}
            value={form.name}
            localValue={form.name_local}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            onLocalChange={(value) => setForm((f) => ({ ...f, name_local: value }))}
          />
        </div>

        <div className="mb-2">
          <BilingualInput
            name="description"
            kind="description"
            label={t('grade.description', { lng: 'en' })}
            placeholder={t('grade.descriptionPlaceholder', { lng: 'en' })}
            value={form.description}
            localValue={form.description_local}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            onLocalChange={(value) => setForm((f) => ({ ...f, description_local: value }))}
          />
        </div>

        {/* The grade's salary structure: its pay heads (and any default amounts) go
            to every employee put in this grade. */}
        <div className="mb-2">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('grade.structure')}</label>
          <select
            value={form.structure_id}
            onChange={(e) => setForm((f) => ({ ...f, structure_id: e.target.value }))}
            className={`${FIELD_SELECT} w-full px-2 text-sm`}
          >
            <option value="">{t('grade.noStructure')}</option>
            {structures.map((s: any) => (
              <option key={s.id} value={String(s.id)}>
                {(i18n.language !== 'en' && s.name_local) || s.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('grade.structureHint')}</p>
        </div>

        {form.id ? (
          <label className="mt-2 flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.status === 1}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.checked ? 1 : 0 }))}
            />
            {t('grade.active')}
          </label>
        ) : null}

        {/* Put everyone already in this grade on its structure, from a month. */}
        {form.id && form.structure_id ? (
          <div className="mt-3 border border-[rgb(var(--c-border))] p-3">
            <div className="text-sm font-semibold">{t('grade.applyTitle')}</div>
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">{t('grade.applyHint')}</p>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <InputDatePicker
              id="grade_apply_month"
              label={t('grade.applyFrom')}
              month
              fullMonth
              selectedDate={new Date(Number(applyMonth.slice(0, 4)), Number(applyMonth.slice(5, 7)) - 1, 1)}
              setSelectedDate={(date) => date && setApplyMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)}
              setCurrentDate={() => undefined}
            />
              </div>
              <ButtonLoading
                onClick={async (e: React.MouseEvent<HTMLButtonElement>) => {
                  e.preventDefault();
                  setApplying(true);
                  try {
                    const res = await httpService.post(`${API_HRMS_GRADE_APPLY_STRUCTURE_URL}/${form.id}/apply-structure`, {
                      effective_from: `${applyMonth}-01`,
                    });
                    if (res.data?.success === false) {
                      toast.error(res.data?.message || t('grade.applyFailed'));
                      return;
                    }
                    toast.success(res.data?.message);
                  } catch (err: any) {
                    toast.error(err?.response?.data?.message || t('grade.applyFailed'));
                  } finally {
                    setApplying(false);
                  }
                }}
                buttonLoading={applying}
                disabled={applying}
                label={t('grade.applyButton')}
                icon={<FiUsers className="mr-2 text-lg" />}
                className="whitespace-nowrap px-4"
              />
            </div>
          </div>
        ) : null}

        <div className="mt-3 grid grid-cols-2 gap-1">
          <ButtonLoading
            onClick={handleSave}
            buttonLoading={saving}
            label={form.id ? t('grade.update', { lng: 'en' }) : t('common.save', { lng: 'en' })}
            className="mr-0 whitespace-nowrap p-2 text-center"
            icon={<FiSave className="mr-2 text-lg" />}
          />
          <ButtonLoading
            onClick={() => navigate(ROUTES.hrms_grade_list)}
            buttonLoading={false}
            label={t('grade.back', { lng: 'en' })}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiHome className="text-lg mr-2" />}
          />
        </div>
      </div>
    </>
  );
};

export default AddGrade;
