import { SURFACE } from '../../../theme/surfaceStyles';
import React, { useState } from "react";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import { ButtonLoading } from "../../../pages/UiElements/CustomButtons";
import { FiCheckSquare, FiX } from "react-icons/fi";
import { FIELD_BASE, FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { Input, Textarea } from '../../utils/fields/FormControls';

interface InstallmentModalProps {
  open: boolean;
  onClose: () => void;
  /** Resolves true when the server took it; the caller closes the modal then. */
  onSave: () => Promise<unknown> | void;
  amount: number | string;
  setAmount: (value: string) => void;
  remarks: string;
  setRemarks: (value: string) => void;
}

const InstallmentModal: React.FC<InstallmentModalProps> = ({
  open,
  onClose,
  onSave,
  amount,
  setAmount,
  remarks,
  setRemarks,
}) => {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  if (!open) return null;

  const handleSave = async () => {
    if (saving) return;
    if (!(Number(amount) > 0)) {
      toast.error(t('stockUi.installment.amountRequired'));
      return;
    }
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex justify-center items-center z-50 border">
      <div className={`${SURFACE} p-6 rounded shadow-md w-96 max-w-full text-gray-900 dark:text-gray-100 border-2 border-gray-900 dark:border-gray-400`}>
        <h2 className="text-lg font-bold mb-4">{t('stockUi.installment.receivedTitle')}</h2>

        <div className="mb-3">
          <label className="block text-sm mb-1">{t('uiLabel.Amount')}</label>
          <Input
            type="number"
            className={`${FIELD_BASE} w-full p-2`}
            value={amount}
            // Kept as typed, so the box can be cleared; checked at Save.
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm mb-1">{t('uiLabel.Remarks')}</label>
          <Textarea
            className={`${FIELD_TEXTAREA} w-full p-2`}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2">
          <ButtonLoading
            onClick={handleSave}
            buttonLoading={saving}
            label={t('uiLabel.Save')}
            className="mt-0 md:mt-6 pt-[0.45rem] pb-[0.45rem] w-full"
            icon={<FiCheckSquare size={18} />}
          />
          <ButtonLoading
            onClick={onClose}
            label={t('uiLabel.Cancel')}
            className="mt-0 md:mt-6 pt-[0.45rem] pb-[0.45rem] w-full"
            icon={<FiX size={18} />}
          />
        </div>
      </div>
    </div>
  );
};

export default InstallmentModal;
