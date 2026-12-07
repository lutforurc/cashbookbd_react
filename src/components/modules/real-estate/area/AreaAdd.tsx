import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiSave, FiRefreshCcw, FiHome, FiPlus, FiEdit2 } from 'react-icons/fi';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputElement from '../../../utils/fields/InputElement';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { useDispatch, useSelector } from 'react-redux';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import Loader from '../../../../common/Loader';
import { status } from '../../../utils/fields/DataConstant';
import { saveArea, editArea, updateArea } from './projectAreaSlice';
import { FaArrowLeft } from 'react-icons/fa6';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { toast } from 'react-toastify';

const AreaAdd = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    latitude: '',
    longitude: '',
    notes: '',
    status: '1',
    created_by: '',
    updated_by: '',
  });
  const [buttonLoading, setButtonLoading] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, []);

  // Load area data when editing
  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const area: any = await dispatch(editArea({ id })).unwrap();
        if (area) {
          setFormData((prev) => ({
            ...prev,
            name: area.name ?? '',
            description: area.description ?? '',
            latitude: area.latitude ?? '',
            longitude: area.longitude ?? '',
            notes: area.notes ?? '',
            status: String(area.status ?? '1'),
            created_by: area.created_by ?? '',
            updated_by: area.updated_by ?? '',
          }));
        }
      } catch (error: any) {
        toast.error(error?.message || t('moduleUi2.reBArea.failedLoad'));
      }
    })();
  }, [id]);

  const handleOnChange = (e: any) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleOnSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };



  const handleAreaSave = async () => {
    if (buttonLoading) return; // already saving: Enter or a second click must not send it twice
    setButtonLoading(true);
    try {
      // Call API to save area
      const response = await dispatch(saveArea(formData)).unwrap();

      const voucherText = response?.message; 
      
      if (voucherText) {
        // Use a stable toastId so it can't render twice for the same save
        toast.success(voucherText, { toastId: `bank-payment-success-${voucherText}` });
        
      }
    } catch (error) {
      toast.info(error?.message || t('trxUi.saveError'), { toastId: `bank-payment-error-${error?.message}` });
    }
    finally {
      handleReset();
      setButtonLoading(false);
    }
  };

  const handleAreaUpdate = async () => {
    if (buttonLoading) return; // already saving: Enter or a second click must not send it twice
    setButtonLoading(true);
    try {
      await dispatch(updateArea({ ...formData, id } as any)).unwrap();
      toast.success(t('moduleUi2.reBArea.updated'));
      navigate('/real-estate/area-list');
    } catch (error: any) {
      toast.info(error?.message || t('moduleUi2.reBArea.updateError'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      name: '',
      description: '',
      latitude: '',
      longitude: '',
      notes: '',
      status: 'active',
      created_by: '',
      updated_by: '',
    });
  };

  const handleBack = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/real-estate/area-list');
  };


  return (
    <div>
      <HelmetTitle title={isEdit ? t('moduleUi2.reBArea.editTitle') : t('moduleUi2.reBArea.addTitle')} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        {branchDdlData.isLoading == true ? <Loader /> : ''}
        <InputElement
          id="name"
          value={formData.name || ''}
          name="name"
          placeholder={t('moduleUi2.reBArea.enterName')}
          label={t('moduleUi2.reBArea.enterName')}
          className=""
          onChange={handleOnChange}
        />

        <InputElement
          id="latitude"
          value={formData.latitude || ''}
          name="latitude"
          placeholder={t('moduleUi2.reBArea.enterLatitude')}
          label={t('moduleUi2.reBArea.enterLatitude')}
          className=""
          onChange={handleOnChange}
        />
        <InputElement
          id="longitude"
          value={formData.longitude || ''}
          name="longitude"
          placeholder={t('moduleUi2.reBArea.enterLongitude')}
          label={t('moduleUi2.reBArea.enterLongitude')}
          className=""
          onChange={handleOnChange}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <InputElement
          id="description"
          value={formData.description || ''}
          name="description"
          placeholder={t('stockUi.unit.enterDescription')}
          label={t('stockUi.unit.enterDescription')}
          className=""
          onChange={handleOnChange}
        />
        <InputElement
          id="notes"
          value={formData.notes || ''}
          name="notes"
          placeholder={t('moduleUi2.reBArea.enterNotes')}
          label={t('moduleUi2.reBArea.enterNotes')}
          className=""
          onChange={handleOnChange}
        />
        <DropdownCommon
 id="status"
 name="status"
 label={t('reUi.selectStatus')}
 onChange={handleOnSelectChange}
 value={formData.status || ''}
 className="bg-transparent mt-1"
 data={status}
        />
      </div>

      <div className="grid grid-cols-3 gap-x-1 gap-y-1">
        {isEdit ? (
          <ButtonLoading
            onClick={handleAreaUpdate}
            buttonLoading={buttonLoading}
            label={t('uiLabel.Update')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiSave className="text-lg mr-2" />}
          />
        ) : (
          <ButtonLoading
            onClick={handleAreaSave}
            buttonLoading={buttonLoading}
            label={t('uiLabel.Save')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiSave className="text-lg mr-2" />}
          />
        )}
        <ButtonLoading
          onClick={handleReset}
          buttonLoading={false}
          label={t('uiLabel.Reset')}
          className="whitespace-nowrap text-center mr-0 p-2"
          icon={<FiRefreshCcw className="text-lg mr-2" />}
        />
        <ButtonLoading
          onClick={handleBack}
          buttonLoading={false}
          label={t('uiLabel.Back')}
          className="whitespace-nowrap text-center mr-0 p-2"
          icon={<FaArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </div>
  );
};

export default AreaAdd;
