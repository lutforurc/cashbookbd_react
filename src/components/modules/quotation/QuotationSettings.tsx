import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiSave } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import { Textarea } from '../../utils/fields/FormControls';
import { FIELD_TEXTAREA, FIELD_LABEL } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import { API_QUOTATION_SETTINGS_URL } from '../../services/apiRoutes';
import { failToast, unwrap } from './quotationShared';

/** Quotation Settings: how long a new quotation stays valid, and the terms it starts with. Per branch. */
const QuotationSettings = () => {
  const { t } = useTranslation('common');
  const [days, setDays] = useState('15');
  const [terms, setTerms] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    httpService
      .get(API_QUOTATION_SETTINGS_URL)
      .then((res) => {
        const s = unwrap(res);
        setDays(String(s?.validity_days ?? 15));
        setTerms(s?.terms ?? '');
      })
      .catch((error) => failToast(error, t('quotation.loadFailed')))
      .finally(() => setLoading(false));
  }, [t]);

  const save = async () => {
    if (saving) return;
    const value = Number(days);
    if (!Number.isInteger(value) || value < 1 || value > 365) {
      toast.error(t('quotation.settings.daysRange'));
      return;
    }
    setSaving(true);
    try {
      unwrap(await httpService.post(API_QUOTATION_SETTINGS_URL, { validity_days: value, terms }));
      toast.success(t('quotation.settings.saved'));
    } catch (error) {
      failToast(error, t('quotation.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl pb-6">
      <HelmetTitle title={t('quotation.settings.title')} />
      <p className="mb-3 text-sm text-[rgb(var(--c-text-muted))]">{t('quotation.settings.hint')}</p>
      <div className="grid grid-cols-1 gap-3 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="w-full md:w-56">
          <InputElement
            id="validityDays"
            name="validity_days"
            type="number"
            min={1}
            max={365}
            label={t('quotation.settings.validityDays')}
            value={days}
            disabled={loading}
            onChange={(e) => setDays(e.target.value)}
          />
        </div>
        <div>
          <label className={`${FIELD_LABEL} mb-1 block text-sm`} htmlFor="quotationDefaultTerms">
            {t('quotation.settings.terms')}
          </label>
          <Textarea
            id="quotationDefaultTerms"
            rows={8}
            className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
            value={terms}
            disabled={loading}
            onChange={(e) => setTerms(e.target.value)}
          />
        </div>
        <div>
          <ButtonLoading
            onClick={() => void save()}
            buttonLoading={saving}
            disabled={saving || loading}
            label={t('quotation.save')}
            variant="primary"
            className="whitespace-nowrap mr-0"
            icon={<FiSave className="text-lg" />}
          />
        </div>
      </div>
    </div>
  );
};

export default QuotationSettings;
