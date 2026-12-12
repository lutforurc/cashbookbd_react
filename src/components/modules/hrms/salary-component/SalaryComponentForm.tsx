import React, { useEffect, useState } from 'react';
import { FiHome, FiSave } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ROUTES from '../../../services/appRoutes';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import {
  clearSalaryComponentEditData,
  editSalaryComponent,
  saveSalaryComponent,
  updateSalaryComponent,
  SalaryComponentItem,
} from './salaryComponentSlice';
import BilingualInput from '../../../utils/fields/BilingualInput';
import { useLanguage } from '../../../../i18n/useLanguage';

interface SalaryComponentForm {
  id: string | number;
  name: string;
  short_name: string;
  code: string;
  component_type: string;
  category: string;
  calculation_type: string;
  percent_base: string;
  default_amount: string;
  default_percent: string;
  prorate: string;
  rounding: string;
  include_in_gross: string;
  include_in_deduction_base: string;
  is_provident_fund: string;
  salary_sheet_types: string;
  sort_order: string;
}

const initialFormData: SalaryComponentForm = {
  id: '',
  name: '',
  name_local: '',
  short_name: '',
  code: '',
  component_type: 'earning',
  category: 'allowance',
  calculation_type: 'fixed',
  percent_base: 'basic',
  default_amount: '',
  default_percent: '',
  prorate: '1',
  rounding: 'none',
  include_in_gross: '1',
  include_in_deduction_base: '0',
  is_provident_fund: '0',
  salary_sheet_types: 'monthly',
  sort_order: '0',
};

const SalaryComponentForm = () => {
  const { t } = useTranslation();
  const k = (key: string) => t(`hrmSalaryComp.${key}`);

  const typeOptions = [
    { id: 'earning', name: k('typeEarning') },
    { id: 'deduction', name: k('typeDeduction') },
  ];

  const categoryOptions = [
    { id: 'basic', name: k('baseBasic') },
    { id: 'allowance', name: k('catAllowance') },
    { id: 'bonus', name: k('catBonus') },
    { id: 'benefit', name: k('catBenefit') },
    { id: 'overtime', name: k('catOvertime') },
    { id: 'statutory', name: k('catStatutory') },
    { id: 'loan', name: k('catLoan') },
    { id: 'other', name: k('catOther') },
  ];

  const calculationOptions = [
    { id: 'fixed', name: k('calcFixedAmount') },
    { id: 'percent', name: k('calcPercentOption') },
    { id: 'per_day', name: k('calcPerDayOption') },
  ];

  const percentBaseOptions = [
    { id: 'basic', name: k('baseBasic') },
    { id: 'gross', name: k('baseGross') },
  ];

  const roundingOptions = [
    { id: 'none', name: k('roundNone') },
    { id: 'nearest_1', name: k('roundNearest1') },
    { id: 'nearest_10', name: k('roundNearest10') },
    { id: 'up_10', name: k('roundUp10') },
  ];

  const sheetTypeOptions = [
    { id: 'monthly', name: k('sheetMonthly') },
    { id: 'monthly,overtime', name: k('sheetMonthlyOvertime') },
    { id: 'overtime', name: k('catOvertime') },
  ];

  const yesNo = [
    { id: '1', name: k('yes') },
    { id: '0', name: k('no') },
  ];

  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();
  const componentState = useSelector((state: any) => state.salaryComponent);

  const [formData, setFormData] = useState<SalaryComponentForm>(initialFormData);
  const { localCode } = useLanguage();
  const [buttonLoading, setButtonLoading] = useState(false);

  const isSystemLocked = Boolean(componentState?.editData?.system_locked);

  useEffect(() => {
    if (id) {
      dispatch(editSalaryComponent(id));
      return;
    }

    dispatch(clearSalaryComponentEditData());
    setFormData(initialFormData);
  }, [dispatch, id]);

  useEffect(() => {
    const loaded = componentState?.editData;

    if (!loaded || (id && String(loaded.id) !== String(id))) return;

    setFormData({
      id: loaded?.id ?? '',
      name: loaded?.name ?? '',
      name_local: loaded?.name_local ?? '',
      short_name: loaded?.short_name ?? '',
      code: loaded?.code ?? '',
      component_type: loaded?.component_type ?? 'earning',
      category: loaded?.category ?? 'allowance',
      calculation_type: loaded?.calculation_type ?? 'fixed',
      percent_base: loaded?.percent_base ?? 'basic',
      default_amount: loaded?.default_amount != null ? String(loaded.default_amount) : '',
      default_percent: loaded?.default_percent != null ? String(loaded.default_percent) : '',
      prorate: String(loaded?.prorate ?? '0'),
      rounding: loaded?.rounding ?? 'none',
      include_in_gross: String(loaded?.include_in_gross ?? '1'),
      include_in_deduction_base: String(loaded?.include_in_deduction_base ?? '0'),
      is_provident_fund: String((loaded as any)?.is_provident_fund ?? '0'),
      salary_sheet_types: loaded?.salary_sheet_types || 'monthly',
      sort_order: String(loaded?.sort_order ?? '0'),
    });
  }, [componentState?.editData, id]);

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
      toast.error(k('nameRequired'));
      return false;
    }

    if (!formData.id && !formData.code.trim()) {
      toast.error(k('codeRequired'));
      return false;
    }

    if (!formData.id && !/^[a-z0-9_]+$/.test(formData.code.trim())) {
      toast.error(k('codeInvalid'));
      return false;
    }

    if (formData.calculation_type === 'percent' && !formData.default_percent) {
      toast.error(k('percentRequired'));
      return false;
    }

    if (formData.calculation_type === 'per_day' && !(Number(formData.default_amount) > 0)) {
      toast.error(k('perDayRequired'));
      return false;
    }

    return true;
  };

  const payload = (): Partial<SalaryComponentItem> => ({
    ...formData,
    // The Bangla name goes only where the company has a local language, so an
    // untouched blank never clears one written while Bangla was on.
    name_local: localCode ? (formData as any).name_local : undefined,
    component_type: formData.component_type as SalaryComponentItem['component_type'],
    code: formData.code.trim().toLowerCase(),
    default_amount: formData.default_amount === '' ? null : formData.default_amount,
    default_percent: formData.default_percent === '' ? null : formData.default_percent,
    prorate: Number(formData.prorate) ? 1 : 0,
    include_in_gross: Number(formData.include_in_gross) ? 1 : 0,
    include_in_deduction_base: Number(formData.include_in_deduction_base) ? 1 : 0,
    is_provident_fund: formData.component_type === 'deduction' && Number(formData.is_provident_fund) ? 1 : 0,
    sort_order: Number(formData.sort_order) || 0,
  });

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(saveSalaryComponent(payload())).unwrap();
      toast.success(response?.message || k('saved'));
      setTimeout(() => navigate(ROUTES.hrms_salary_component_list), 400);
    } catch (err: any) {
      toast.error(err || k('saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handleUpdate = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(updateSalaryComponent(payload() as any)).unwrap();
      toast.success(response?.message || k('updated'));
      setTimeout(() => navigate(ROUTES.hrms_salary_component_list), 400);
    } catch (err: any) {
      toast.error(err || k('updateFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  return (
    <>
      <HelmetTitle title={formData?.id ? k('editTitle') : k('addTitle')} />

      <div className="mx-auto mt-10 mb-10 w-full items-center md:w-11/12 lg:w-4/5 xl:w-3/5">
        <div className="grid">
          {componentState?.isLoading === true ? <Loader /> : null}

          <div className="grid grid-cols-1 gap-x-2 gap-y-2 md:grid-cols-2">
            <BilingualInput
              name="name"
              kind="name"
              value={formData.name}
              localValue={(formData as any).name_local || ''}
              label={k('payHeadName')}
              placeholder={k('payHeadNamePh')}
              onChange={handleOnChange}
              onLocalChange={(value) => setFormData((prev: any) => ({ ...prev, name_local: value }))}
            />

            <InputElement
              id="short_name"
              name="short_name"
              value={formData.short_name}
              label={k('shortName')}
              placeholder={k('shortNamePh')}
              onChange={handleOnChange}
            />

            <InputElement
              id="code"
              name="code"
              value={formData.code}
              label={k('code')}
              placeholder={k('codePh')}
              disabled={isSystemLocked || Boolean(formData.id)}
              description={
                isSystemLocked || formData.id
                  ? k('codeFixedHint')
                  : k('codeHint')
              }
              onChange={handleOnChange}
            />

            <DropdownCommon
              id="component_type"
              name="component_type"
              label={k('type')}
              value={formData.component_type}
              data={typeOptions}
              disabled={isSystemLocked}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            <DropdownCommon
              id="category"
              name="category"
              label={k('category')}
              value={formData.category}
              data={categoryOptions}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            <DropdownCommon
              id="calculation_type"
              name="calculation_type"
              label={k('calculation')}
              value={formData.calculation_type}
              data={calculationOptions}
              disabled={isSystemLocked}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            {formData.calculation_type === 'percent' ? (
              <>
                <DropdownCommon
                  id="percent_base"
                  name="percent_base"
                  label={k('percentOf')}
                  value={formData.percent_base}
                  data={percentBaseOptions}
                  onChange={handleSelectChange}
                  className="bg-transparent"
                />
                <InputElement
                  id="default_percent"
                  name="default_percent"
                  value={formData.default_percent}
                  label={k('percentage')}
                  placeholder={k('percentPh')}
                  inputMode="decimal"
                  onChange={handleOnChange}
                />
              </>
            ) : (
              <InputElement
                id="default_amount"
                name="default_amount"
                value={formData.default_amount}
                label={formData.calculation_type === 'per_day' ? k('perDayRate') : k('defaultAmount')}
                placeholder={formData.calculation_type === 'per_day' ? k('perDayPh') : k('optional')}
                inputMode="numeric"
                description={
                  formData.calculation_type === 'per_day'
                    ? k('perDayHint')
                    : k('defaultAmountHint')
                }
                onChange={handleOnChange}
              />
            )}

            <DropdownCommon
              id="rounding"
              name="rounding"
              label={k('rounding')}
              value={formData.rounding}
              data={roundingOptions}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            <DropdownCommon
              id="prorate"
              name="prorate"
              label={k('prorateLabel')}
              value={formData.prorate}
              data={yesNo}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            <DropdownCommon
              id="include_in_gross"
              name="include_in_gross"
              label={k('includeInGross')}
              value={formData.include_in_gross}
              data={yesNo}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            <DropdownCommon
              id="include_in_deduction_base"
              name="include_in_deduction_base"
              label={k('inDeductionBase')}
              value={formData.include_in_deduction_base}
              data={yesNo}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            {/* A company's own PF head: priced into the PF column and posted to
              PF Payable instead of Staff Loan. Deductions only. */}
            {formData.component_type === 'deduction' ? (
              <DropdownCommon
                id="is_provident_fund"
                name="is_provident_fund"
                label={k('isProvidentFund')}
                value={formData.is_provident_fund}
                data={yesNo}
                onChange={handleSelectChange}
                className="bg-transparent"
              />
            ) : null}

            <DropdownCommon
              id="salary_sheet_types"
              name="salary_sheet_types"
              label={k('appearsOn')}
              value={formData.salary_sheet_types}
              data={sheetTypeOptions}
              onChange={handleSelectChange}
              className="bg-transparent"
            />

            <InputElement
              id="sort_order"
              name="sort_order"
              value={formData.sort_order}
              label={k('order')}
              placeholder="10"
              inputMode="numeric"
              onChange={handleOnChange}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-1 gap-y-1">
            {formData?.id ? (
              <ButtonLoading
                onClick={handleUpdate}
                buttonLoading={buttonLoading}
                label={buttonLoading ? k('updating') : k('update')}
                className="mr-0 whitespace-nowrap p-2 text-center"
                icon={<FiSave className="mr-2 text-lg" />}
              />
            ) : (
              <ButtonLoading
                onClick={handleSave}
                buttonLoading={buttonLoading}
                label={buttonLoading ? k('saving') : k('save')}
                className="mr-0 whitespace-nowrap p-2 text-center"
                icon={<FiSave className="mr-2 text-lg" />}
              />
            )}

            <ButtonLoading
              onClick={() => navigate(ROUTES.hrms_salary_component_list)}
              buttonLoading={false}
              label={k('back')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiHome className="text-lg mr-2" />}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default SalaryComponentForm;
