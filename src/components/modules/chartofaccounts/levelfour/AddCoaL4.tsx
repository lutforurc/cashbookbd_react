import React, { useEffect, useState } from 'react';
import { FiArrowLeft, FiCheckSquare } from 'react-icons/fi';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import BilingualInput from '../../../utils/fields/BilingualInput';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import httpService from '../../../services/httpService';
import {
  API_CHART_OF_ACCOUNTS_BY_ID_L4_URL,
  API_CHART_OF_ACCOUNTS_L4_STORE_URL,
  API_CHART_OF_ACCOUNTS_L4_URL,
  API_CHART_OF_ACCOUNTS_L4_UPDATE_URL,
} from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import ChartOfAccountsL3 from '../../../utils/utils-functions/ChartOfAccountsL3';
import { useSelector } from 'react-redux';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import Loader from '../../../../common/Loader';

type SelectOption = {
  value: string | number;
  label: string;
  name_local?: string;
};

const fieldLabelClass = 'mb-2 text-[12px] font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]';
const DEFAULT_REPORTING_TO_ID = '3';

const AddCoaL4 = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [isEditLoading, setIsEditLoading] = useState(false);
  const coal4 = useSelector((state: any) => state.coal4);
  const [reportToOptions, setReportToOptions] = useState<{ id: string | number; name: string }[]>([]);
  const { localCode, localName } = useLanguage();
  const { t } = useTranslation('common');
  const [formData, setFormData] = useState({
    coal3_id: '',
    coal3_label: '',
    coal3_label_local: '',
    reporting_to: DEFAULT_REPORTING_TO_ID,
    reporting_to_label: '',
    name: '',
    name_local: '',
  });

  useEffect(() => {
    const loadReportToOptions = async () => {
      try {
        const res = await httpService.get(`${API_CHART_OF_ACCOUNTS_L4_URL}?page=1&per_page=1&search=`);
        const data = res?.data?.data?.data || res?.data?.data;
        const reporttos = data?.reporttos || [];

        if (Array.isArray(reporttos)) {
          setReportToOptions(reporttos);
        }
      } catch (error) {
        setReportToOptions([]);
      }
    };

    loadReportToOptions();
  }, []);

  useEffect(() => {
    if (!id) {
      return;
    }

    const loadCoal4 = async () => {
      try {
        setIsEditLoading(true);
        const res = await httpService.get(`${API_CHART_OF_ACCOUNTS_BY_ID_L4_URL}${id}`);
        const data = res?.data?.data?.data || res?.data?.data;

        if (!res?.data?.success || !data) {
          toast.error(res?.data?.message || t('stockUi.coa.l4NotFound'));
          navigate(routes.coal4_list);
          return;
        }

        // The list greys the edit button out on a shared head, but the route is
        // still typeable; the save would be refused server-side anyway, so say
        // why here rather than after a filled-in form.
        if (data?.is_global || !data?.company_id) {
          toast.info(t('stockUi.coa.sharedCannotEdit'));
          navigate(routes.coal4_list);
          return;
        }

        setFormData({
          coal3_id: data?.acc_coa_level3_id ? String(data.acc_coa_level3_id) : '',
          coal3_label: data?.coa3s?.name || data?.l3_name || '',
          coal3_label_local: data?.coa3s?.name_local || data?.l3_name_local || '',
          reporting_to: data?.acc_reporting_to_id
            ? String(data.acc_reporting_to_id)
            : DEFAULT_REPORTING_TO_ID,
          reporting_to_label: data?.reporting_to?.name || '',
          name: data?.name || '',
          name_local: data?.name_local || '',
        });
      } catch (error: any) {
        toast.error(error?.response?.data?.message || error?.message || t('stockUi.coa.l4LoadFailed'));
        navigate(routes.coal4_list);
      } finally {
        setIsEditLoading(false);
      }
    };

    loadCoal4();
  }, [id, navigate]);

  useEffect(() => {
    const reportingToData = reportToOptions.length > 0 ? reportToOptions : coal4?.data?.reporttos || [];
    const selectedItem = reportingToData.find(
      (item: { id: string | number; name: string }) => String(item.id) === formData.reporting_to,
    );

    if (!selectedItem) {
      return;
    }

    setFormData((prev) => {
      if (
        prev.reporting_to === DEFAULT_REPORTING_TO_ID &&
        prev.reporting_to_label === selectedItem.name
      ) {
        return prev;
      }

      return {
        ...prev,
        reporting_to: prev.reporting_to || DEFAULT_REPORTING_TO_ID,
        reporting_to_label: selectedItem.name,
      };
    });
  }, [coal4?.data?.reporttos, formData.reporting_to, reportToOptions]);

  const handleSelect =
    (
      field: 'coal3_id' | 'reporting_to',
      labelField: 'coal3_label' | 'reporting_to_label',
      localLabelField?: 'coal3_label_local',
    ) =>
      (option: SelectOption | null) => {
        setFormData((prev) => ({
          ...prev,
          [field]: option?.value ? String(option.value) : '',
          [labelField]: option?.label ?? '',
          ...(localLabelField ? { [localLabelField]: option?.name_local ?? '' } : {}),
        }));
      };

  const handleOnSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.target;
    const reportingToData = reportToOptions.length > 0 ? reportToOptions : coal4?.data?.reporttos || [];
    const selectedItem = reportingToData.find(
      (item: { id: string | number; name: string }) => String(item.id) === value,
    );

    setFormData((prev) => ({
      ...prev,
      reporting_to: value,
      reporting_to_label: selectedItem?.name ?? '',
    }));
  };

  const handleInputChange = (field: 'name' | 'name_local') => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.coal3_id) {
      toast.error(t('stockUi.coa.groupHeadRequired'));
      return;
    }

    if (!formData.reporting_to) {
      toast.error(t('stockUi.coa.reportingToRequired'));
      return;
    }

    if (!formData.name.trim()) {
      toast.error(t('stockUi.coa.accountsHeadRequired'));
      return;
    }
    // "Enable Bangla" on: the Bangla name is required too.
    if (localCode && !formData.name_local.trim()) {
      toast.error(t('data.localRequired', { field: t('uiLabel.Accounts Head Name'), language: localName }));
      return;
    }

    const normalizedCode = formData.name.trim();

    const payload = {
      coal3_id: formData.coal3_id,
      l3_id: formData.coal3_id,
      reporting_to: formData.reporting_to || null,  
      code: normalizedCode,
      name: formData.name.trim(),
      name_local: formData.name_local.trim() || null,
    };

    try {
      setButtonLoading(true);
      const res = await httpService.post(
        isEditMode ? `${API_CHART_OF_ACCOUNTS_L4_UPDATE_URL}/${id}` : API_CHART_OF_ACCOUNTS_L4_STORE_URL,
        payload,
      );
      const data = res?.data;

      if (data?.success) {
        toast.success(data?.message || t(isEditMode ? 'stockUi.coa.l4Updated' : 'stockUi.coa.l4Created'));
        navigate(routes.coal4_list);
        return;
      }

      toast.info(data?.message || data?.error?.message || t('stockUi.coa.l4SaveFailed'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('stockUi.coa.saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  return (
    <div>
      <HelmetTitle title={isEditMode ? t('stockUi.coa.editAccountsHead') : t('stockUi.coa.newAccountsHead')} />

      <div className="mx-auto max-w-4xl rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-sm">
        <h1 className="mb-4 text-sm font-medium text-gray-700 dark:text-gray-100">
          {isEditMode ? t('stockUi.coa.editAccountsHead') : t('stockUi.coa.newAccountsHead')}
        </h1>

        {isEditLoading ? <Loader /> : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={fieldLabelClass}>
              {t('uiLabel.Accounts Group Head')}
              <span className="text-red-500">*</span>
            </label>
            <ChartOfAccountsL3
              id="coal3_id"
              name="coal3_id"
              acType="L3"
              placeholder={t('uiLabel.Search for a Reference')}
              value={
                formData.coal3_id
                  ? {
                      value: formData.coal3_id,
                      label: formData.coal3_label || formData.coal3_id,
                      name_local: formData.coal3_label_local,
                    }
                  : null
              }
              onSelect={handleSelect('coal3_id', 'coal3_label', 'coal3_label_local')}
              className="text-sm"
            />
          </div>
          <div>
            <DropdownCommon
 id="reporting_to"
 name={'reporting_to'}
 label={t('uiLabel.Reporting To')}
 onChange={handleOnSelectChange}
 value={formData?.reporting_to || ''}
 className="bg-transparent"
 data={reportToOptions.length > 0 ? reportToOptions : coal4?.data?.reporttos || []}
            />
          </div>
          <BilingualInput
            name="name"
            kind="name"
            label={
              <span className={fieldLabelClass}>
                {t('uiLabel.Accounts Head Name')} <span className="text-red-500">*</span>
              </span>
            }
            value={formData.name}
            localValue={formData.name_local}
            onChange={handleInputChange('name')}
            onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
            placeholder={t('uiLabel.Accounts Head')}
          />

          <div className="flex items-center gap-1 pt-2">
            <ButtonLoading
              type="submit"
              label={isEditMode ? t('uiLabel.Update') : t('uiLabel.Save')}
              buttonLoading={buttonLoading}
              className="px-4 min-w-30"
              icon={<FiCheckSquare />}
            />
            <ButtonLoading
              type="button"
              label={t('uiLabel.Back')}
              onClick={() => navigate(-1)}
              className="px-4 min-w-30"
              icon={<FiArrowLeft className="text-sm" />}
            />

          </div>
        </form>
      </div>
    </div>
  );
};

export default AddCoaL4;
