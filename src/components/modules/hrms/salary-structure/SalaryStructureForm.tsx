import { ICON_BUTTON_QUIET, iconButtonQuiet } from '../../../../theme/buttonStyles';
import React, { useEffect, useMemo, useState } from 'react';
import { FiArrowDown, FiArrowUp, FiHome, FiPlus, FiSave, FiX } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useNavigate, useParams } from 'react-router-dom';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ROUTES from '../../../services/appRoutes';
import InputElement from '../../../utils/fields/InputElement';
import BilingualInput from '../../../utils/fields/BilingualInput';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import i18n from '../../../../i18n';
import { useTranslation } from 'react-i18next';
import { payHeadName } from '../payHeadName';
import {
  clearSalaryStructureEditData,
  editSalaryStructure,
  saveSalaryStructure,
  updateSalaryStructure,
  SalaryStructureLine,
} from './salaryStructureSlice';
import { fetchSalaryComponentDdl as fetchComponents } from '../salary-component/salaryComponentSlice';

interface StructureForm {
  id: string | number;
  name: string;
  name_local: string;
  code: string;
  description: string;
  description_local: string;
  is_default: string;
  status: string;
}

const initialFormData: StructureForm = {
  id: '',
  name: '',
  name_local: '',
  code: '',
  description: '',
  description_local: '',
  is_default: '0',
  status: '1',
};

const yesNo = [
  { id: '1', name: 'uiLabel.Yes' },
  { id: '0', name: 'uiLabel.No' },
];

/** One pay head on the structure, as the builder holds it. */
interface LineDraft {
  component_id: number | string;
  code: string;
  name: string;
  short_name?: string | null;
  component_type?: string;
  master_calculation_type?: string;
  calculation_type?: string | null;
  amount: string;
  percent: string;
  prorate: string;
  sort_order: number;
  is_required: string;
}

const toNumberOrEmpty = (value: any) =>
  value === null || value === undefined || value === '' ? '' : String(value);

const SalaryStructureForm = () => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();
  const structureState = useSelector((state: any) => state.salaryStructure);
  const componentState = useSelector((state: any) => state.salaryComponent);

  const [formData, setFormData] = useState<StructureForm>(initialFormData);
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const { t, i18n } = useTranslation('common');

  useEffect(() => {
    dispatch(fetchComponents({}));
  }, [dispatch]);

  useEffect(() => {
    if (id) {
      dispatch(editSalaryStructure(id));
      return;
    }

    dispatch(clearSalaryStructureEditData());
    setFormData(initialFormData);
    setLines([]);
  }, [dispatch, id]);

  useEffect(() => {
    const loaded = structureState?.editData;

    if (!loaded || (id && String(loaded.id) !== String(id))) return;

    setFormData({
      id: loaded.id ?? '',
      name: loaded.name ?? '',
      name_local: loaded.name_local ?? '',
      code: loaded.code ?? '',
      description: loaded.description ?? '',
      description_local: loaded.description_local ?? '',
      is_default: String(loaded.is_default ?? '0'),
      status: String(loaded.status ?? '1'),
    });

    setLines(
      (loaded.components || []).map((line: SalaryStructureLine, index: number) => ({
        component_id: line.component_id,
        code: line.code ?? '',
        name: line.name ?? '',
        short_name: line.short_name ?? '',
        component_type: line.component_type,
        master_calculation_type: line.master_calculation_type,
        calculation_type: line.calculation_type,
        amount: toNumberOrEmpty(line.amount),
        percent: toNumberOrEmpty(line.percent),
        prorate:
          line.prorate === null || line.prorate === undefined
            ? String(line.master_prorate ?? '0')
            : String(line.prorate),
        sort_order: Number(line.sort_order) || (index + 1) * 10,
        is_required: String(line.is_required ?? '0'),
      })),
    );
  }, [structureState?.editData, id]);

  /** Pay heads that are not already on the structure. */
  const availableComponents = useMemo(() => {
    const chosen = new Set(lines.map((line) => String(line.component_id)));

    return (componentState?.ddl || []).filter(
      (component: any) =>
        Number(component.status) !== 0 && !chosen.has(String(component.id)),
    );
  }, [componentState?.ddl, lines]);

  const renumber = (drafts: LineDraft[]) =>
    drafts.map((line, index) => ({ ...line, sort_order: (index + 1) * 10 }));

  const addLine = (component: any) => {
    setLines((prev) =>
      renumber([
        ...prev,
        {
          component_id: component.id,
          code: component.code,
          name: component.name,
          short_name: component.short_name,
          component_type: component.component_type,
          master_calculation_type: component.calculation_type,
          calculation_type: null,
          amount: toNumberOrEmpty(component.default_amount),
          percent: toNumberOrEmpty(component.default_percent),
          prorate: String(component.prorate ?? '0'),
          sort_order: (prev.length + 1) * 10,
          is_required: '0',
        },
      ]),
    );
  };

  const removeLine = (componentId: number | string) => {
    setLines((prev) => renumber(prev.filter((line) => String(line.component_id) !== String(componentId))));
  };

  const moveLine = (index: number, direction: -1 | 1) => {
    const target = index + direction;

    if (target < 0 || target >= lines.length) return;

    setLines((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return renumber(next);
    });
  };

  const updateLine = (componentId: number | string, patch: Partial<LineDraft>) => {
    setLines((prev) =>
      prev.map((line) =>
        String(line.component_id) === String(componentId) ? { ...line, ...patch } : line,
      ),
    );
  };

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    if (!formData.name.trim()) {
      toast.error(t('hrmUi.ss_nameRequired'));
      return false;
    }

    if (!formData.id) {
      if (!formData.code.trim()) {
        toast.error(t('hrmSalaryComp.codeRequired'));
        return false;
      }

      if (!/^[a-z0-9_]+$/.test(formData.code.trim())) {
        toast.error(t('hrmSalaryComp.codeInvalid'));
        return false;
      }
    }

    if (lines.length === 0) {
      toast.error(t('hrmUi.ss_needPayHead'));
      return false;
    }

    return true;
  };

  const payload = () => ({
    ...formData,
    code: formData.code.trim().toLowerCase(),
    is_default: Number(formData.is_default) ? 1 : 0,
    status: Number(formData.status) ? 1 : 0,
    components: lines.map((line) => ({
      component_id: line.component_id,
      amount: line.amount === '' ? null : line.amount,
      percent: line.percent === '' ? null : line.percent,
      prorate: Number(line.prorate) ? 1 : 0,
      sort_order: line.sort_order,
      is_required: Number(line.is_required) ? 1 : 0,
    })),
  });

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(saveSalaryStructure(payload())).unwrap();
      toast.success(response?.message || t('hrmUi.ss_saved'));
      setTimeout(() => navigate(ROUTES.hrms_salary_structure_list), 400);
    } catch (err: any) {
      toast.error(err || t('hrmUi.ss_saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handleUpdate = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(updateSalaryStructure(payload() as any)).unwrap();
      toast.success(response?.message || t('hrmUi.ss_updated'));
      setTimeout(() => navigate(ROUTES.hrms_salary_structure_list), 400);
    } catch (err: any) {
      toast.error(err || t('hrmUi.ss_updateFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const codeLocked = Boolean(formData.id) && formData.code === 'default';

  return (
    <>
      <HelmetTitle title={formData?.id ? t('hrmUi.ss_editTitle') : t('hrmUi.ss_addTitle')} />

      {/* `@container`: the layout follows the form's own width, not the
          window's -- inside a tab page the form is far narrower, and the
          two columns used to run off its right edge. */}
      <div className="@container mt-6 mb-10 w-full">
        {structureState?.isLoading && <Loader />}

        <div className="grid grid-cols-1 gap-x-2 gap-y-2 @2xl:grid-cols-2 @5xl:grid-cols-4">
          <BilingualInput
            name="name"
            kind="name"
            label={t('uiLabel.Structure Name')}
            placeholder={t('hrmUi.ss_namePh')}
            value={formData.name}
            localValue={formData.name_local}
            onChange={handleOnChange}
            onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
          />
          <InputElement
            id="code"
            name="code"
            value={formData.code}
            label={t('uiLabel.Code')}
            placeholder={t('hrmUi.ss_codePh')}
            disabled={codeLocked || Boolean(formData.id)}
            description={
              codeLocked || formData.id ? t('hrmSalaryComp.codeFixedHint') : t('hrmSalaryComp.codeHint')
            }
            onChange={handleOnChange}
          />
          <BilingualInput
            name="description"
            kind="description"
            label={t('uiLabel.Description')}
            placeholder={t('uiLabel.Optional')}
            value={formData.description}
            localValue={formData.description_local}
            onChange={handleOnChange}
            onLocalChange={(value) => setFormData((prev) => ({ ...prev, description_local: value }))}
          />
          <div className="grid grid-cols-2 gap-x-2">
            <DropdownCommon
              id="is_default"
              name="is_default"
              label={t('uiLabel.Default')}
              value={formData.is_default}
              data={yesNo.map((o) => ({ ...o, name: t(o.name) }))}
              onChange={handleSelectChange}
              className="bg-transparent"
            />
            <DropdownCommon
              id="status"
              name="status"
              label={t('uiLabel.Status')}
              value={formData.status}
              data={[
                { id: '1', name: t('uiLabel.Active') },
                { id: '0', name: t('uiLabel.Inactive') },
              ]}
              onChange={handleSelectChange}
              className="bg-transparent"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 @4xl:grid-cols-12">
          {/* Available pay heads */}
          <div className="min-w-0 @4xl:col-span-4">
            <div className="mb-1 text-sm font-semibold">{t('hrmUi.ss_available')}</div>
            <div className="max-h-120 overflow-y-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
              {availableComponents.length === 0 ? (
                <p className="p-3 text-sm text-[rgb(var(--c-text-muted))]">
                  {t('hrmUi.ss_allOnStructure')}
                </p>
              ) : (
                <ul>
                  {availableComponents.map((component: any) => (
                    <li
                      key={component.id}
                      className="flex items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-2 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{payHeadName(component, i18n.language)}</div>
                        <div className="truncate text-xs text-[rgb(var(--c-text-muted))]">
                          {component.code} · {component.component_type}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addLine(component)}
                        title={t('hrmUi.ss_addHead', { name: payHeadName(component, i18n.language) })}
                        className={iconButtonQuiet('edit', 'rounded-sm')}
                      >
                        <FiPlus />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Selected pay heads */}
          <div className="min-w-0 @4xl:col-span-8">
            <div className="mb-1 text-sm font-semibold">{t('hrmUi.ss_onStructure')}</div>
            <div className="overflow-x-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
              {lines.length === 0 ? (
                <p className="p-3 text-sm text-[rgb(var(--c-text-muted))]">
                  {t('hrmUi.ss_pickHint')}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[rgb(var(--c-border))] text-left">
                      <th className="px-2 py-2">{t('uiLabel.Pay Head')}</th>
                      <th className="px-2 py-2 text-right">{t('uiLabel.Amount / %')}</th>
                      <th className="w-20 px-2 py-2 text-center">{t('uiLabel.Prorate')}</th>
                      <th className="w-20 px-2 py-2 text-center">{t('uiLabel.Required')}</th>
                      <th className="w-20 px-2 py-2 text-center">{t('uiLabel.Order')}</th>
                      <th className="w-8 px-1 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => (
                      <tr key={String(line.component_id)} className="border-b border-[rgb(var(--c-border))] last:border-b-0">
                        <td className="px-2 py-2">
                          <div className="font-medium">{payHeadName(line, i18n.language)}</div>
                          <div className="text-xs text-[rgb(var(--c-text-muted))]">
                            {line.code}
                            {line.component_type === 'deduction' ? ` · ${t('hrmSalaryComp.typeDeduction')}` : ''}
                            {line.code === 'overtime' ? ` · ${i18n.t('uiLabel.OT rate per hour')}` : ''}
                          </div>
                        </td>
                        <td className="w-32 px-2 py-2">
                          <InputElement
                            id={`amount_${line.component_id}`}
                            name={`amount_${line.component_id}`}
                            inputMode="numeric"
                            value={line.amount}
                            placeholder="0"
                            onChange={(e) =>
                              updateLine(line.component_id, {
                                amount: e.target.value.replace(/[^\d.]/g, ''),
                              })
                            }
                            className="text-right"
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={Number(line.prorate) === 1}
                            onChange={(e) =>
                              updateLine(line.component_id, { prorate: e.target.checked ? '1' : '0' })
                            }
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={Number(line.is_required) === 1}
                            onChange={(e) =>
                              updateLine(line.component_id, { is_required: e.target.checked ? '1' : '0' })
                            }
                          />
                        </td>
                        <td className="px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveLine(index, -1)}
                              disabled={index === 0}
                              title={t('uiLabel.Move up')}
                              className={`${ICON_BUTTON_QUIET} rounded-sm`}
                            >
                              <FiArrowUp />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLine(index, 1)}
                              disabled={index === lines.length - 1}
                              title={t('uiLabel.Move down')}
                              className={`${ICON_BUTTON_QUIET} rounded-sm`}
                            >
                              <FiArrowDown />
                            </button>
                          </div>
                        </td>
                        <td className="w-8 px-1 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeLine(line.component_id)}
                            title={t('hrmUi.ss_removeHead', { name: payHeadName(line, i18n.language) })}
                            className={iconButtonQuiet('danger', 'rounded-sm')}
                          >
                            <FiX />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">
              {t('hrmUi.ss_amountHint')}
            </p>
          </div>
        </div>

        {/* Same 12-column grid as the lists above, so the buttons end where the
            Available pay heads list ends. */}
        <div className="mt-4 grid grid-cols-1 gap-3 @4xl:grid-cols-12">
        <div className="grid grid-cols-2 gap-x-1 gap-y-1 @4xl:col-span-4">
          {formData?.id ? (
            <ButtonLoading
              onClick={handleUpdate}
              buttonLoading={buttonLoading}
              label={buttonLoading ? t('hrmSalaryComp.updating') : t('uiLabel.Update')}
              className="mr-0 whitespace-nowrap p-2 text-center"
              icon={<FiSave className="mr-2 text-lg" />}
            />
          ) : (
            <ButtonLoading
              onClick={handleSave}
              buttonLoading={buttonLoading}
              label={buttonLoading ? t('uiLabel.Saving...') : t('uiLabel.Save')}
              className="mr-0 whitespace-nowrap p-2 text-center"
              icon={<FiSave className="mr-2 text-lg" />}
            />
          )}

          <ButtonLoading
            onClick={() => navigate(ROUTES.hrms_salary_structure_list)}
            buttonLoading={false}
            label={t('uiLabel.Back')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiHome className="text-lg mr-2" />}
          />
        </div>
        </div>
      </div>
    </>
  );
};

export default SalaryStructureForm;
