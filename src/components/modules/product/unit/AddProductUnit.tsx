import React, { useEffect, useState } from 'react';
import { FiSave, FiArrowLeft } from 'react-icons/fi';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import InputElement from '../../../utils/fields/InputElement';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import ROUTES from '../../../services/appRoutes';
import {
  clearProductUnitEditData,
  editProductUnit,
  saveProductUnit,
  updateProductUnit,
} from './unitSlice';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import BilingualInput from '../../../utils/fields/BilingualInput';

interface ProductUnitForm {
  id: string | number;
  name: string;
  short_name: string;
  description: string;
  name_local?: string;
}

const AddProductUnit = () => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();
  const productUnit = useSelector((state: any) => state.productUnit);

  const initialFormData: ProductUnitForm = {
    id: '',
    name: '',
    name_local: '',
    short_name: '',
    description: '',
  };

  const [formData, setFormData] = useState<ProductUnitForm>(initialFormData);
  const [buttonLoading, setButtonLoading] = useState(false);
  const { localCode, localName } = useLanguage();
  const { t } = useTranslation('common');

  useEffect(() => {
    if (id) {
      dispatch(editProductUnit(id));
      return;
    }

    dispatch(clearProductUnitEditData());
    setFormData(initialFormData);
  }, [dispatch, id]);

  useEffect(() => {
    if (!productUnit?.editData) return;

    setFormData({
      id: productUnit.editData?.id ?? '',
      name: productUnit.editData?.name ?? '',
      name_local: productUnit.editData?.name_local ?? '',
      short_name: productUnit.editData?.short_name ?? '',
      description: productUnit.editData?.description ?? '',
    });
  }, [productUnit?.editData]);

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validate = () => {
    if (!(formData.name || '').trim()) {
      toast.error(t('stockUi.unit.nameRequired'));
      return false;
    }
    // "Enable Bangla" on: the Bangla name is required too.
    if (localCode && !(formData.name_local || '').trim()) {
      toast.error(t('data.localRequired', { field: t('uiLabel.Unit Name'), language: localName }));
      return false;
    }

    if (!(formData.short_name || '').trim()) {
      toast.error(t('stockUi.unit.shortNameRequired'));
      return false;
    }

    if (!(formData.description || '').trim()) {
      toast.error(t('stockUi.product.descriptionRequired'));
      return false;
    }

    return true;
  };

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(saveProductUnit(formData)).unwrap();
      toast.success(response?.message || t('stockUi.unit.savedOk'));
      setTimeout(() => {
        navigate(ROUTES.product_unit_list);
      }, 500);
    } catch (err: any) {
      toast.error(err || t('stockUi.unit.saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handleUpdate = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);
    try {
      const response = await dispatch(updateProductUnit(formData)).unwrap();
      toast.success(response?.message || t('stockUi.unit.updatedOk'));
      setTimeout(() => {
        navigate(ROUTES.product_unit_list);
      }, 500);
    } catch (err: any) {
      toast.error(err || t('stockUi.unit.updateFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  return (
    <div>
      <HelmetTitle title={formData?.id ? t('uiLabel.Edit Product Unit') : t('uiLabel.Add Product Unit')} />

      {productUnit?.isLoading === true ? <Loader /> : null}

      <div className="grid grid-cols-1 md:grid-cols-1 gap-4 md:w-[500px] text-center mx-auto">
        <BilingualInput
          name="name"
          kind="name"
          value={formData.name}
          localValue={formData.name_local || ''}
          placeholder={t('uiLabel.Enter Unit Name')}
          label={t('uiLabel.Unit Name')}
          onChange={handleOnChange}
          onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
        />

        <InputElement
          id="short_name"
          value={formData.short_name}
          name="short_name"
          placeholder={t('stockUi.unit.enterShortName')}
          label={t('uiLabel.Short Name')}
          onChange={handleOnChange}
        />

        <InputElement
          id="description"
          value={formData.description}
          name="description"
          placeholder={t('stockUi.unit.enterDescription')}
          label={t('uiLabel.Description')}
          className="md:col-span-2"
          onChange={handleOnChange}
        />
      </div>

      <div className="flex mt-4 justify-center items-center">
        {formData?.id ? (
          <ButtonLoading
            onClick={handleUpdate}
            buttonLoading={buttonLoading}
            label={t('uiLabel.Update')}
            className="whitespace-nowrap mr-2 py-1.5"
          />
        ) : (
          <ButtonLoading
            onClick={handleSave}
            buttonLoading={buttonLoading}
            label={t('uiLabel.Save')}
            className="whitespace-nowrap text-center mr-2 p-1.5"
            icon={<FiSave className="text-lg mr-2" />}
          />
        )}

        <ButtonLoading
          onClick={() => navigate(ROUTES.product_unit_list)}
          buttonLoading={false}
          label={t('uiLabel.Go to back')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </div>
  );
};

export default AddProductUnit;
