import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiSave } from 'react-icons/fi';

import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import InputElement from '../../../utils/fields/InputElement';
import { FIELD_FILE, FIELD_TEXTAREA } from '../../../../theme/fieldStyles';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_ID_CARD_SETTINGS_URL } from '../../../services/apiRoutes';
import { resolveAssetUrl } from '../../../services/resolveAssetUrl';

/**
 * A branch's ID card wording and the authority's signature, edited in Branch
 * Settings and only read by the print dialog. Saved by its own button: it is
 * not part of the branch form's payload.
 */
const EmployeeIdCardSettings = ({ branchId }: { branchId: number | string }) => {
  const { t } = useTranslation('common');
  const env = useSelector((state: any) => state.settings?.data?.env);
  const [form, setForm] = useState({ validity_years: '5', rules_bn: '', rules_en: '' });
  const [signaturePath, setSignaturePath] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [removeSignature, setRemoveSignature] = useState(false);
  const [saving, setSaving] = useState(false);

  const apply = (data: any) => {
    setForm({
      validity_years: String(data?.validity_years ?? 5),
      rules_bn: data?.rules_bn ?? '',
      rules_en: data?.rules_en ?? '',
    });
    setSignaturePath(data?.signature_path || null);
    setFile(null);
    setRemoveSignature(false);
  };

  useEffect(() => {
    if (!branchId) return;
    httpService
      .get(API_EMPLOYEE_ID_CARD_SETTINGS_URL, { params: { branch_id: branchId } })
      .then((res: any) => apply(res?.data?.data?.data ?? res?.data?.data))
      .catch(() => toast.error(t('idCard.settingsLoadFailed')));
  }, [branchId]);

  const fileUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  const preview = fileUrl || (removeSignature ? '' : resolveAssetUrl(signaturePath || '', env));

  const save = async () => {
    const body = new FormData();
    body.append('branch_id', String(branchId));
    body.append('validity_years', form.validity_years || '5');
    body.append('rules_bn', form.rules_bn);
    body.append('rules_en', form.rules_en);
    if (file) body.append('signature', file);
    if (removeSignature && !file) body.append('remove_signature', '1');
    setSaving(true);
    try {
      const res: any = await httpService.post(API_EMPLOYEE_ID_CARD_SETTINGS_URL, body);
      if (res?.data?.success === false) {
        toast.error(res?.data?.message || t('idCard.settingsSaveFailed'));
        return;
      }
      apply(res?.data?.data?.data ?? res?.data?.data);
      toast.success(res?.data?.message || t('idCard.settingsSaved'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('idCard.settingsSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4">
      <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {t('idCard.settingsHeading')}
      </h4>
      <p className="mt-0.5 mb-2 text-xs leading-snug text-gray-500">{t('idCard.settingsIntro')}</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <InputElement
          id="id_card_validity_years"
          name="validity_years"
          type="number"
          min={1}
          label={t('idCard.validityYears')}
          value={form.validity_years}
          onChange={(e) => setForm({ ...form, validity_years: e.target.value })}
        />
        <div className="md:col-span-2">
          <label className="mb-1 block text-sm">{t('idCard.signature')}</label>
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept="image/*"
              className={FIELD_FILE}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            {preview ? (
              <>
                <img src={preview} alt="" className="h-10 max-w-40 border border-[rgb(var(--c-border))] bg-white object-contain" />
                <button
                  type="button"
                  className="text-sm text-red-600 underline"
                  onClick={() => {
                    setFile(null);
                    setRemoveSignature(true);
                  }}
                >
                  {t('idCard.removeSignature')}
                </button>
              </>
            ) : null}
          </div>
        </div>
        <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-sm">{t('idCard.rulesBn')}</label>
            <textarea
              rows={5}
              className={`${FIELD_TEXTAREA} block w-full p-2 text-sm`}
              value={form.rules_bn}
              onChange={(e) => setForm({ ...form, rules_bn: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('idCard.rulesEn')}</label>
            <textarea
              rows={5}
              className={`${FIELD_TEXTAREA} block w-full p-2 text-sm`}
              value={form.rules_en}
              onChange={(e) => setForm({ ...form, rules_en: e.target.value })}
            />
          </div>
          <p className="md:col-span-2 text-xs text-gray-500">{t('idCard.rulesHint')}</p>
        </div>
      </div>
      <ButtonLoading
        onClick={save}
        buttonLoading={saving}
        disabled={saving}
        label={t('idCard.saveSettings')}
        icon={<FiSave className="mr-2 text-lg" />}
        className="mt-2 whitespace-nowrap"
      />
    </div>
  );
};

export default EmployeeIdCardSettings;
