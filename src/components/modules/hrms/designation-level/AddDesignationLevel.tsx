import React, { useEffect, useState } from 'react';
import { FiHome, FiSave } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ROUTES from '../../../services/appRoutes';
import BilingualInput from '../../../utils/fields/BilingualInput';
import { useLanguage } from '../../../../i18n/useLanguage';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import {
  clearDesignationLevelEditData,
  editDesignationLevel,
  saveDesignationLevel,
  updateDesignationLevel,
} from './designationLevelSlice';

interface DesignationLevelForm {
  id: string | number;
  name: string;
  description: string;
  name_local?: string;
  description_local?: string;
}

const AddDesignationLevel = () => {
  const { t } = useTranslation();
  const k = (key: string) => t(`hrmDesigLevel.${key}`);
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();
  const designationLevelState = useSelector((state: any) => state.designationLevel);
  const { localCode, localName } = useLanguage();

  const initialFormData: DesignationLevelForm = {
    id: '',
    name: '',
    description: '',
    name_local: '',
    description_local: '',
  };

  const [formData, setFormData] = useState<DesignationLevelForm>(initialFormData);
  const [buttonLoading, setButtonLoading] = useState(false);

  useEffect(() => {
    if (id) {
      dispatch(editDesignationLevel(id));
      return;
    }

    dispatch(clearDesignationLevelEditData());
    setFormData(initialFormData);
  }, [dispatch, id]);

  useEffect(() => {
    if (!designationLevelState?.editData) return;

    setFormData({
      id: designationLevelState.editData?.id ?? '',
      name: designationLevelState.editData?.name ?? '',
      description: designationLevelState.editData?.description ?? '',
      name_local: designationLevelState.editData?.name_local ?? '',
      description_local: designationLevelState.editData?.description_local ?? '',
    });
  }, [designationLevelState?.editData]);

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validate = () => {
    if (!(formData.name || '').trim()) {
      toast.error(k('nameRequired'));
      return false;
    }
    // "Enable Bangla" on: the Bangla name is required too, as on Designation.
    if (localCode && !(formData.name_local || '').trim()) {
      toast.error(t('data.localRequired', { field: k('levelName'), language: localName }));
      return false;
    }

    return true;
  };

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(saveDesignationLevel(formData)).unwrap();
      toast.success(response?.message || k('saved'));
      setTimeout(() => navigate(ROUTES.hrms_designation_level_list), 500);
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
      const response = await dispatch(updateDesignationLevel(formData)).unwrap();
      toast.success(response?.message || k('updated'));
      setTimeout(() => navigate(ROUTES.hrms_designation_level_list), 500);
    } catch (err: any) {
      toast.error(err || k('updateFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  return (
    <>
      <HelmetTitle title={formData?.id ? k('editTitle') : k('addTitle')} />

      <div className="mx-auto mt-10 mb-10 w-full items-center md:w-4/5 lg:w-3/5 xl:w-2/5">
        <div className="grid">
          {designationLevelState?.isLoading === true ? <Loader /> : null}

          <div className="w-full">
            <div className="mb-2">
              <BilingualInput
                name="name"
                kind="name"
                value={formData.name}
                localValue={formData.name_local || ''}
                placeholder={k('namePh')}
                label={k('levelName')}
                onChange={handleOnChange}
                onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
              />
            </div>

            <BilingualInput
              name="description"
              kind="description"
              value={formData.description}
              localValue={formData.description_local || ''}
              placeholder={k('descriptionPh')}
              label={k('description')}
              onChange={handleOnChange}
              onLocalChange={(value) => setFormData((prev) => ({ ...prev, description_local: value }))}
            />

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
                onClick={() => navigate(ROUTES.hrms_designation_level_list)}
                buttonLoading={false}
                label={k('back')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiHome className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AddDesignationLevel;
