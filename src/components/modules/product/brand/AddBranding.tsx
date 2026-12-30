import React, { useEffect, useState } from 'react';
// import InputElement from '../../utils/fields/InputElement';
// import HelmetTitle from '../../utils/others/HelmetTitle';
// import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
// import Link from '../../utils/others/Link';
// import { useDispatch, useSelector } from 'react-redux';
// import Loader from '../../../common/Loader';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiSave, FiArrowLeft } from 'react-icons/fi';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import InputElement from '../../../utils/fields/InputElement';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { editBrand, saveBrand, updateBrand } from './brandSlice';
import ROUTES from '../../../services/appRoutes';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import BilingualInput from '../../../utils/fields/BilingualInput';


interface Brand {
  id: string | number;
  name: string;
  address: string;
  email: string;
  contacts: string;
  name_local?: string;
}

const AddBranding = () => {
  const brand = useSelector((state: any) => state.brand);
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();

  const initialBrand: Brand = {
    id: '',
    name: '',
    name_local: '',
    address: '',
    email: '',
    contacts: '',
  };

  const [formData, setFormData] = useState<Brand>(initialBrand);
  const [buttonLoading, setButtonLoading] = useState(false);
  const { localCode, localName } = useLanguage();
  const { t } = useTranslation('common');

  // ========== Edit Mode: load data ==========
  useEffect(() => {
    if (id) {
      dispatch(editBrand(id));
    }
  }, [id]);

  useEffect(() => {
    if (brand?.editData) {
      setFormData({
        id: brand.editData?.id ?? '',
        name: brand.editData?.name ?? '',
        name_local: brand.editData?.name_local ?? '',
        address: brand.editData?.address ?? '',
        email: brand.editData?.email ?? '',
        contacts: brand.editData?.contacts ?? '',
      });
    }
  }, [brand?.editData]);

  // ========== Handlers ==========
  const handleOnChange = (e: any) => {
    const { value, name } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const isValidEmail = (email: string) => {
    // simple email validation
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  /**
   * ⚠️ THE NAME IS THE ONLY THING ASKED FOR. Address, email and contact are all
   * optional — a brand is usually written down before anybody has its phone
   * number, and refusing the save lost the entry rather than the field. The
   * columns are nullable, so nothing stands behind this but the rule itself.
   *
   * ⚠️ A FILLED EMAIL IS STILL CHECKED. Optional means "may be left blank", not
   * "accepts anything": an address the mailer cannot read is worse than no
   * address at all, because it looks answered. Same rule the API applies.
   */
  const validate = () => {
    if (!(formData.name || '').trim()) {
      toast.error(t('stockUi.brand.nameRequired'));
      return false;
    }
    // "Enable Bangla" on: the Bangla name is required too.
    if (localCode && !(formData.name_local || '').trim()) {
      toast.error(t('data.localRequired', { field: t('uiLabel.Brand Name'), language: localName }));
      return false;
    }
    const email = (formData.email || '').trim();
    if (email && !isValidEmail(email)) {
      toast.error(t('stockUi.brand.emailInvalid'));
      return false;
    }
    return true;
  };

   const handleSave = async (e: any) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);


    try {
        const response = await dispatch(saveBrand(formData)).unwrap();
          toast.success(response.message || t('stockUi.brand.savedOk'));
        } catch (err: any) {
          toast.error(typeof err === 'string' ? err : err?.message || t('stockUi.brand.saveFailed'));
        } finally {
         setButtonLoading(false);
        }
    
  };

  const handleUpdate = (e: any) => {
    e.preventDefault();
    if (!validate()) return;

    setButtonLoading(true);

    dispatch(
      updateBrand(formData, (d: any) => {
        setButtonLoading(false);

        if (d?.success) {
          toast.success(d?.message || t('stockUi.brand.updatedOk'));
          setTimeout(() => {
            navigate('/product-manufacturer/manufacturer-list'); // ✅ আপনার রাউট অনুযায়ী চেঞ্জ করুন
          }, 700);
        } else {
          toast.error(d?.message || t('stockUi.brand.updateFailed'));
        }
      }),
    );
  };

  return (
    <div>
      <HelmetTitle title={formData?.id ? t('uiLabel.Edit Brand') : t('uiLabel.Add Brand')} />

      {brand?.isLoading === true ? <Loader /> : null}

      <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
        <BilingualInput
          name="name"
          kind="name"
          value={formData.name}
          localValue={formData.name_local || ''}
          placeholder={t('stockUi.brand.enterName')}
          label={t('uiLabel.Brand Name')}
          onChange={handleOnChange}
          onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
        />

        <InputElement
          id="email"
          value={formData.email}
          name="email"
          placeholder={t('stockUi.brand.enterEmail')}
          label={t('uiLabel.Email (Optional)')}
          className=""
          onChange={handleOnChange}
        />

        <InputElement
          id="contacts"
          value={formData.contacts}
          name="contacts"
          placeholder={t('stockUi.brand.enterContact')}
          label={t('uiLabel.Contact (Optional)')}
          className=""
          onChange={handleOnChange}
        />

        <InputElement
          id="address"
          value={formData.address}
          name="address"
          placeholder={t('stockUi.brand.enterAddress')}
          label={t('uiLabel.Address (Optional)')}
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
          onClick={() => navigate(ROUTES.brand_list)}
          buttonLoading={false}
          label={t('uiLabel.Go to back')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </div>
  );
};

export default AddBranding;
