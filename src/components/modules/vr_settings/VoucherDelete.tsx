import { buttonClass } from '../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import HelmetTitle from '../../utils/others/HelmetTitle';
import InputElement from '../../utils/fields/InputElement';
import { Button, ButtonLoading, DeleteButton } from '../../../pages/UiElements/CustomButtons';
import { FiHome, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { getSettings } from '../settings/settingsSlice';
import { deleteVoucher } from './voucherSettingsSlice';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useEscapeClose from '../../utils/utils-functions/useEscapeClose';

const VoucherDelete = () => {
  const navigate = useNavigate();
  const settings = useSelector((s) => s.settings);
  const dispatch = useDispatch();

  const [voucherNo, setVoucherNo] = useState('');
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [alreadyDeletedMsg, setAlreadyDeletedMsg] = useState('');
  const [forceLoading, setForceLoading] = useState(false);
  const { t } = useTranslation();

  // Escape is Cancel on the already-deleted question, unless it is running.
  useEscapeClose(Boolean(alreadyDeletedMsg), () => {
    if (!forceLoading) setAlreadyDeletedMsg('');
  });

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
      const result = await dispatch(deleteVoucher({ voucher_no: voucherNo }));

      // success match
      if (deleteVoucher.fulfilled.match(result)) {

        const response = result.payload as any;

        // ❗ API success flag check
        if (response?.success === true) {
          toast.success(t('adminUi.vrSettings.voucherDeleted'));
          setVoucherNo("");
        } else if (response?.requires_confirmation) {
          // Already deleted earlier — ask the user to confirm instead of erroring.
          setShowConfirm(false);
          setAlreadyDeletedMsg(response?.error?.message || t('adminUi.vrSettings.alreadyDeletedEarlier', { voucher: voucherNo }));
          return;
        } else {
          // API error message safely read; notFound() puts it at the top level.
          toast.error(response?.error?.message || response?.message || t('adminUi.vrSettings.deleteVoucherFailed'));
        }

      } else {
        toast.error(t('adminUi.vrSettings.deleteVoucherFailed'));
      }

    } catch (error) {
      toast.error(t('adminUi.vrSettings.somethingWrong'));
    } finally {
      setSaveButtonLoading(false);
      setShowConfirm(false);
    }
  };

  // ================= Handle Force Delete (already-deleted confirmation) =================
  const handleForceDelete = async () => {
    setForceLoading(true);

    try {
      const result = await dispatch(deleteVoucher({ voucher_no: voucherNo, confirm: true }));

      if (deleteVoucher.fulfilled.match(result) && (result.payload as any)?.success === true) {
        toast.success((result.payload as any)?.error?.message || t('adminUi.vrSettings.voucherNoDeleted', { voucher: voucherNo }));
        setVoucherNo("");
      } else {
        toast.error((result.payload as any)?.error?.message || (result.payload as any)?.message || t('adminUi.vrSettings.deleteVoucherFailed'));
      }
    } catch (error) {
      toast.error(t('adminUi.vrSettings.somethingWrong'));
    } finally {
      setForceLoading(false);
      setAlreadyDeletedMsg("");
    }
  };


  return (
    <>
      <HelmetTitle title={t('tabLabel.Voucher Delete')} />

      <div className="mx-auto mt-6 w-full max-w-md">
        <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-[rgb(var(--c-border))] px-5 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-red-500/10 text-red-500">
              <FiTrash2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('tabLabel.Voucher Delete')}</h3>
              <p className="text-xs text-slate-500 dark:text-bodydark2">{t('adminUi.vrSettings.voucherDeleteSub')}</p>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {/* Branch Info */}
            <div className="border-l-4 border-amber-400 bg-amber-50 px-4 py-3 dark:bg-amber-500/10">
              <div className="text-[11px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                {t('adminUi.vrSettings.branchToDelete')}
              </div>
              <div className="mt-0.5 text-base font-bold text-slate-800 dark:text-[rgb(var(--c-text))]">
                {settings?.data?.branch?.name || '-'}
              </div>
            </div>

            {/* Voucher Number Input */}
            <InputElement
              id="voucher_no"
              value={voucherNo}
              name="voucher_no"
              placeholder={t('uiLabel.Enter Voucher Number')}
              label={t('uiLabel.Enter Voucher Number')}
              className="mb-0"
              onChange={(e) => setVoucherNo(e.target.value)}
            />

            {/* Buttons */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ButtonLoading
                onClick={() => {
                  if (!voucherNo) {
                    toast.error(t('adminUi.vrSettings.enterVoucherNo'));
                    return;
                  }
                  setShowConfirm(true);
                }}
                buttonLoading={saveButtonLoading}
                label={t('uiLabel.Delete Voucher')}
                className="whitespace-nowrap"
                icon={<FiTrash2 className="mr-2 text-lg text-red-400" />}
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
        </div>
      </div>

      {/* ================= Confirmation Modal ================= */}
      <ConfirmModal
        show={showConfirm}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <>
            {t('adminUi.vrSettings.confirmVoucherDelete')}
            <span className="block font-bold mt-1">
              {voucherNo} ?
            </span>
          </>
        }
        loading={saveButtonLoading}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirmed}
        className="bg-danger hover:bg-danger/90"
      />

      {/* ========== Already-Deleted Confirmation (continue anyway) ========== */}
      {alreadyDeletedMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('shellUi.voucherAlreadyDeleted')}
            className="w-full max-w-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl"
          >
            <div className="border-b border-amber-300 bg-amber-50 px-5 py-3 dark:border-amber-700/50 dark:bg-amber-500/10">
              <h3 className="text-base font-semibold text-amber-700 dark:text-amber-400">{t('shellUi.voucherAlreadyDeleted')}</h3>
              <p className="mt-0.5 text-sm text-amber-700/90 dark:text-amber-400/90">{alreadyDeletedMsg}</p>
            </div>

            <div className="px-5 py-4 text-sm text-slate-600 dark:text-[rgb(var(--c-text-muted))]">
              {t('shellUi.voucherDeleteAgain')}
              <div className="mt-2 border border-[rgb(var(--c-border))] px-3 py-2">
                <div className="font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('reportMismatch.voucher')}: {voucherNo}</div>
                <div className="text-xs text-slate-400">{settings?.data?.branch?.name}</div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <Button
                type="button"
                onClick={() => setAlreadyDeletedMsg('')}
                className={buttonClass('outline', 'px-4 text-sm')}
              >
                {t('common.cancel')}
              </Button>
              <ButtonLoading
                type="button"
                onClick={handleForceDelete}
                buttonLoading={forceLoading}
                disabled={forceLoading}
                label={t('uiLabel.Continue')}
                icon={<FiSave className="mr-2 text-lg" />}
                className="px-6"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default VoucherDelete;
