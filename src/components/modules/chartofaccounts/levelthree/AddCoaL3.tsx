import React, { useEffect, useState } from 'react';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { FiArrowLeft } from 'react-icons/fi';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import BilingualInput from '../../../utils/fields/BilingualInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import { displayName } from '../../../../i18n/displayName';
import httpService from '../../../services/httpService';
import {
  API_CHART_OF_ACCOUNTS_BY_ID_L3_URL,
  API_CHART_OF_ACCOUNTS_L2_URL,
  API_CHART_OF_ACCOUNTS_L3_STORE_URL,
  API_CHART_OF_ACCOUNTS_L3_UPDATE_URL,
  API_CHART_OF_ACCOUNTS_L3_URL,
} from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { Select } from '../../../utils/fields/FormControls';

type DdlOption = {
  id: string | number;
  name: string;
};

const fieldLabelClass = 'mb-2 text-[12px] font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]';

const normalizePayloadData = (response: any) => response?.data?.data?.data || response?.data?.data || {};

const AddCoaL3 = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { code, localCode, localName } = useLanguage();
  const { t } = useTranslation('common');
  const isEditMode = Boolean(id);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [coaL2Options, setCoaL2Options] = useState<DdlOption[]>([]);
  const [sourceOptions, setSourceOptions] = useState<DdlOption[]>([]);
  const [formData, setFormData] = useState({
    coal2_id: '',
    source_id: '',
    name: '',
    name_local: '',
  });

  useEffect(() => {
    const loadFormOptions = async () => {
      try {
        const [l2Res, l3Res] = await Promise.all([
          httpService.get(`${API_CHART_OF_ACCOUNTS_L2_URL}?page=1&per_page=500&search=`),
          httpService.get(`${API_CHART_OF_ACCOUNTS_L3_URL}?page=1&per_page=1&search=`),
        ]);
        const l2Data = normalizePayloadData(l2Res);
        const l3Data = normalizePayloadData(l3Res);
        const l2List = Array.isArray(l2Data?.data) ? l2Data.data : [];
        const sources = l3Data?.sources || l3Data?.source || l3Data?.sources_data || [];

        setCoaL2Options(l2List);
        setSourceOptions(Array.isArray(sources) ? sources : []);
      } catch (error) {
        setCoaL2Options([]);
        setSourceOptions([]);
      }
    };

    loadFormOptions();
  }, []);

  useEffect(() => {
    if (!id) {
      return;
    }

    const loadCoal3 = async () => {
      try {
        setIsEditLoading(true);
        const res = await httpService.get(`${API_CHART_OF_ACCOUNTS_BY_ID_L3_URL}${id}`);
        const data = normalizePayloadData(res);

        if (!res?.data?.success || !data) {
          toast.error(res?.data?.message || t('stockUi.coa.l3NotFound'));
          navigate(routes.coal3_list);
          return;
        }

        // The list greys the edit button out on a shared head, but the route is
        // still typeable; the save would be refused server-side anyway, so say
        // why here rather than after a filled-in form.
        if (data?.is_global || !data?.company_id) {
          toast.info(t('stockUi.coa.sharedCannotEdit'));
          navigate(routes.coal3_list);
          return;
        }

        setFormData({
          coal2_id: data?.acc_coa_level2_id ? String(data.acc_coa_level2_id) : '',
          source_id: data?.acc_source_id ? String(data.acc_source_id) : '',
          name: data?.name || '',
          name_local: data?.name_local || '',
        });
      } catch (error: any) {
        toast.error(error?.response?.data?.message || error?.message || t('stockUi.coa.l3LoadFailed'));
        navigate(routes.coal3_list);
      } finally {
        setIsEditLoading(false);
      }
    };

    loadCoal3();
  }, [id, navigate]);

  useEffect(() => {
    if (!formData.source_id && sourceOptions.length > 0) {
      setFormData((prev) => ({
        ...prev,
        source_id: String(sourceOptions[0].id),
      }));
    }
  }, [formData.source_id, sourceOptions]);

  const handleInputChange = (field: 'name' | 'name_local') => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  const handleSelectChange =
    (field: 'coal2_id' | 'source_id') => (e: React.ChangeEvent<HTMLSelectElement>) => {
      setFormData((prev) => ({
        ...prev,
        [field]: e.target.value,
      }));
    };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.coal2_id) {
      toast.error(t('stockUi.coa.l2Required'));
      return;
    }

    if (!formData.name.trim()) {
      toast.error(t('stockUi.coa.groupHeadNameRequired'));
      return;
    }
    // "Enable Bangla" on: the Bangla name is required too.
    if (localCode && !formData.name_local.trim()) {
      toast.error(t('data.localRequired', { field: t('uiLabel.Accounts Group Head'), language: localName }));
      return;
    }

    const normalizedName = formData.name.trim();
    const payload = {
      coal2_id: formData.coal2_id,
      l2_id: formData.coal2_id,
      source_id: formData.source_id || null,
      acc_source_id: formData.source_id || null,
      code: normalizedName,
      name: normalizedName,
      name_local: formData.name_local.trim() || null,
    };

    try {
      setButtonLoading(true);
      const res = await httpService.post(
        isEditMode ? `${API_CHART_OF_ACCOUNTS_L3_UPDATE_URL}/${id}` : API_CHART_OF_ACCOUNTS_L3_STORE_URL,
        payload,
      );
      const data = res?.data;

      if (data?.success) {
        toast.success(data?.message || t(isEditMode ? 'stockUi.coa.l3Updated' : 'stockUi.coa.l3Created'));
        navigate(routes.coal3_list);
        return;
      }

      toast.info(data?.message || data?.error?.message || t('stockUi.coa.l3SaveFailed'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('stockUi.coa.saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  return (
    <div>
      <HelmetTitle title={isEditMode ? t('stockUi.coa.editL3') : t('stockUi.coa.newL3')} />

      <div className="mx-auto max-w-4xl rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-sm">
        <h1 className="mb-4 text-sm font-medium text-gray-700 dark:text-gray-100">
          {isEditMode ? t('stockUi.coa.editL3') : t('stockUi.coa.newL3')}
        </h1>

        {isEditLoading ? <Loader /> : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="coal2_id" className={fieldLabelClass}>
              {t('stockUi.coa.l2Label')}<span className="text-red-500">*</span>
            </label>
            <Select
              id="coal2_id"
              name="coal2_id"
              value={formData.coal2_id}
              onChange={handleSelectChange('coal2_id')}
              className={`${FIELD_SELECT} w-full p-1 text-sm`}
            >
              <option value="">{t('stockUi.coa.selectCoaL2')}</option>
              {coaL2Options.map((item) => (
                <option key={item.id} value={item.id}>
                  {displayName(item, 'name', code)}
                </option>
              ))}
            </Select>
          </div>

          {sourceOptions.length > 0 ? (
            <div>
              <label htmlFor="source_id" className={fieldLabelClass}>
                {t('uiLabel.Source')}
              </label>
              <Select
                id="source_id"
                name="source_id"
                value={formData.source_id}
                onChange={handleSelectChange('source_id')}
                className={`${FIELD_SELECT} w-full p-1 text-sm`}
              >
                {sourceOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <BilingualInput
            name="name"
            kind="name"
            label={
              <span className={fieldLabelClass}>
                {t('uiLabel.Accounts Group Head')}
                <span className="text-red-500">*</span>
              </span>
            }
            value={formData.name}
            localValue={formData.name_local}
            onChange={handleInputChange('name')}
            onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
            placeholder={t('uiLabel.Accounts Group Head')}
          />

          <div className="flex items-center gap-1 pt-2">
            <ButtonLoading
              type="submit"
              label={isEditMode ? t('uiLabel.Update') : t('uiLabel.Save')}
              buttonLoading={buttonLoading}
              className="min-w-30 px-4"
            />
            <ButtonLoading
              type="button"
              label={t('uiLabel.Back')}
              onClick={() => navigate(-1)}
              className="min-w-30 px-4"
              icon={<FiArrowLeft className="text-sm" />}
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddCoaL3;
