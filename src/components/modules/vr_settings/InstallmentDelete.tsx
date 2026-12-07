import React, { useEffect, useState } from 'react';
import HelmetTitle from '../../utils/others/HelmetTitle';
import InputElement from '../../utils/fields/InputElement';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { FiHome, FiSave, FiTrash2 } from 'react-icons/fi';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { getSettings } from '../settings/settingsSlice';
import { deleteInstallment, deleteVoucher } from './voucherSettingsSlice';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const InstallmentDelete = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSelector((s) => s.settings);
  const dispatch = useDispatch();

  const [voucherNo, setVoucherNo] = useState('');
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // ================= Sync Settings from localStorage =================
  useEffect(() => {
    if (settings?.data?.trx_dt) {
      localStorage.setItem('settings_updated', Date.now().toString());
    }
  }, [settings?.data?.trx_dt]);

  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key === 'settings_updated') {
        dispatch(getSettings());
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [dispatch]);

  // ================= Handle Confirm Delete =================
  const handleDeleteConfirmed = async () => {
    setSaveButtonLoading(true);

    try {
      const result = await dispatch(deleteInstallment({ voucher_no: voucherNo }));


      const response = result?.payload;

      // ✅ API real success check
      if (response?.success === true) {
        toast.success(response?.message || t('adminUi.vrSettings.installmentDeleted'));
        setVoucherNo("");
      }
      else if (response?.success === false) {
        toast.error(response?.message || t('adminUi.vrSettings.installmentNotFound'));
      }
      else {
        toast.error(t('adminUi.vrSettings.unexpectedResponse'));
      }

    } catch (error) {
      toast.error(t('adminUi.vrSettings.somethingWrong'));
    } finally {
      setSaveButtonLoading(false);
      setShowConfirm(false);
    }
  };


  return (
    <>
      <HelmetTitle title={t('tabLabel.Installment Delete')} />

      <div className="grid grid-cols-1 gap-2 w-full md:w-1/2 xl:w-1/3 mx-auto mt-5">
        {/* Branch Info */}
        <div className="mb-2!">
          <div className='text-gray-800 dark:text-[rgb(var(--c-text))] mb-1'>{t('adminUi.vrSettings.branchToDelete')}:</div>
          <span className="text-gray-800 dark:text-[rgb(var(--c-text))] font-bold">
            {settings?.data?.branch?.name}
          </span>
        </div>

        {/* Installment Number Input */}
        <InputElement
          id="voucher_no"
          value={voucherNo}
          name="voucher_no"
          placeholder={t('uiLabel.Enter Voucher Number')}
          label={t('uiLabel.Enter Voucher Number')}
          className="mb-2"
          onChange={(e) => setVoucherNo(e.target.value)}
        />

        {/* Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <ButtonLoading
            onClick={() => {
              if (!voucherNo) {
                toast.error(t('adminUi.vrSettings.enterVoucherNo'));
                return;
              }
              setShowConfirm(true);
            }}
            buttonLoading={saveButtonLoading}
            label={t('uiLabel.Delete Installment')}
            className="whitespace-nowrap"
            icon={<FiTrash2 className="dark:text-red-700 text-lg mr-2" />}
          />

          <ButtonLoading
            onClick={() => navigate('/dashboard')}
            buttonLoading={false}
            label={t('uiLabel.Home')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiHome className="text-lg mr-2" />}
          />
        </div>
      </div>

      {/* ================= Confirmation Modal ================= */}
      {/* The shared dialog: Escape, focus and the app's own surfaces, where
          this used to be a hand-built gray-900 box. */}
      <ConfirmModal
        show={showConfirm}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <p>
            {t('adminUi.vrSettings.confirmInstallmentDelete')}{' '}
            <span className="font-bold">{voucherNo}?</span>
          </p>
        }
        loading={saveButtonLoading}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirmed}
      />
    </>
  );
};

export default InstallmentDelete;