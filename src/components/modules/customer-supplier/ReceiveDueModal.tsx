import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { CARD } from '../../../theme/surfaceStyles';
import httpService from '../../services/httpService';
import { API_CASH_RECEIVED_URL } from '../../services/apiRoutes';
import InputElement from '../../utils/fields/InputElement';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { extractVoucherNo } from '../transactions/extractVoucherNo';

/**
 * One party's receipt, taken from the list. It posts the same single line the
 * Cash Received screen would, so the voucher, ledger and cash book are identical.
 */
const ReceiveDueModal = ({ party, onClose, onSaved }: { party: any; onClose: () => void; onSaved: () => void }) => {
  const { t } = useTranslation();
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const due = Number(party?.balance || 0);
  const value = Number(amount);

  // InputElement does not pass autoFocus on.
  useEffect(() => document.getElementById('receive_due_amount')?.focus(), []);

  const save = async () => {
    if (saving) return;
    if (!(value > 0)) {
      toast.error(t('uiLabel.Enter the amount received'));
      return;
    }
    setSaving(true);
    try {
      const { data } = await httpService.post(API_CASH_RECEIVED_URL, [
        { id: Date.now(), mtmId: '', account: party.coa4_id, accountName: party.name, remarks: remarks.trim(), amount: value },
      ]);
      if (!data?.success) {
        toast.error(data?.error?.message || data?.message || t('trxUi.saveError'));
        return;
      }
      const said = data?.data?.data;
      const voucherNo = extractVoucherNo(typeof said === 'string' ? said : data?.message);
      toast.success(voucherNo ? `Voucher No. ${voucherNo}` : 'Saved successfully.');
      onSaved();
      onClose();
    } catch {
      toast.error(t('trxUi.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-3" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className={`w-full max-w-sm rounded-md ${CARD} p-4 shadow-2xl`} role="dialog" aria-modal="true">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[rgb(var(--c-text))]">{party.name}</h3>
            <p className="text-sm text-[rgb(var(--c-text-muted))]">
              {t('uiLabel.Balance')}: <span className="font-semibold">{thousandSeparator(due)}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('uiLabel.Close')}>
            <FiX className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          <InputElement
            id="receive_due_amount"
            name="amount"
            type="number"
            label={t('uiLabel.Amount')}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && document.getElementById('receive_due_remarks')?.focus()}
          />
          {value > due ? <p className="text-xs text-danger">{t('uiLabel.More than the balance; the rest is kept as advance')}</p> : null}
          <InputElement
            id="receive_due_remarks"
            name="remarks"
            label={t('uiLabel.Notes')}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
          />
          <ButtonLoading
            onClick={save}
            buttonLoading={saving}
            disabled={saving}
            label={t('uiLabel.Receive')}
            icon={<FiCheckSquare />}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

export default ReceiveDueModal;
