import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiSave } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { getImportSettings, saveImportSettings } from './importSlice';
import { withImportGate } from './ImportGate';

type Row = { setting_key: string; coa4_id: string; head_name: string };

/**
 * Import Settings: which account head each part of an import posts to. The
 * server creates the heads on the first visit; any of them can be pointed at
 * another head of the company.
 */
const ImportSettings = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fail = (message: any) => {
    if (message) toast.error(String(message));
  };

  useEffect(() => {
    setLoading(true);
    dispatch(getImportSettings())
      .unwrap()
      .then((data: any) =>
        setRows(
          (Array.isArray(data) ? data : []).map((r: any) => ({
            setting_key: String(r.setting_key),
            coa4_id: r.coa4_id ? String(r.coa4_id) : '',
            head_name: String(r.head_name ?? ''),
          })),
        ),
      )
      .catch(fail)
      .finally(() => setLoading(false));
  }, [dispatch]);

  const save = () => {
    setSaving(true);
    dispatch(saveImportSettings({ settings: rows.map((r) => ({ setting_key: r.setting_key, coa4_id: r.coa4_id || null })) }))
      .unwrap()
      .then(() => toast.success(t('importFile.settings.saved')))
      .catch(fail)
      .finally(() => setSaving(false));
  };

  const th = 'px-3 py-2 font-medium whitespace-nowrap';
  const td = 'px-3 py-2 align-top text-[rgb(var(--c-text))]';

  return (
    <div className="pb-6">
      <HelmetTitle title={t('importFile.settings.title')} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.settings.hint')}</p>
        <ButtonLoading
          onClick={save}
          buttonLoading={saving}
          disabled={saving || loading || !rows.length}
          label={t('importFile.save')}
          variant="primary"
          className="whitespace-nowrap text-center mr-0"
          icon={<FiSave className="text-lg" />}
        />
      </div>
      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.settings.setting')}</th>
              <th className={th}>{t('importFile.settings.head')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.setting_key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={td}>
                  <p className="font-medium">{t(`importFile.settings.keys.${row.setting_key}.label`, row.setting_key)}</p>
                  <p className="text-xs text-[rgb(var(--c-text-muted))]">{t(`importFile.settings.keys.${row.setting_key}.hint`, '')}</p>
                </td>
                <td className={td}>
                  <div className="min-w-[16rem] max-w-md">
                    <DdlMultiline
                      id={`setting-${row.setting_key}`}
                      name={row.setting_key}
                      acType={''}
                      value={row.coa4_id ? { value: row.coa4_id, label: row.head_name || `#${row.coa4_id}` } : null}
                      onSelect={(option: any) =>
                        setRows((list) =>
                          list.map((r) =>
                            r.setting_key === row.setting_key ? { ...r, coa4_id: option?.value ? String(option.value) : '', head_name: option?.label || '' } : r,
                          ),
                        )
                      }
                    />
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={2} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('importFile.loading') : t('importFile.settings.none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default withImportGate(ImportSettings);
