import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass, iconButtonQuiet } from '../../../theme/buttonStyles';
import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiCopy, FiEdit2, FiPlus, FiRefreshCw, FiSave, FiSearch, FiX } from 'react-icons/fi';

import HelmetTitle from '../../utils/others/HelmetTitle';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { Textarea } from '../../utils/fields/FormControls';
import { FIELD_LABEL, fieldClass } from '../../../theme/fieldStyles';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import { tabPill, TabLabel } from '../../utils/others/RouteTabs';
import httpService from '../../services/httpService';
import { API_APP_VERSION_URL } from '../../services/apiRoutes';

/**
 * Admin → Platform → App Versions, and Server Management → App Versions on the
 * owner's admin site. Both show the one list the phones read: on the admin site
 * the API opens my.cashbookbd.com's database for it.
 *
 * The mobile app's release list. The app asks `app-version/check` at start-up;
 * the answer is built from the `released` rows here. A version is never
 * deleted -- it is retired by setting it to `deprecated`.
 *
 * ⚠️ PLATFORM ADMINS ONLY. The server enforces it with `platform.admin`.
 */

type Row = {
  id: number;
  platform: string;
  version_code: number;
  version_name: string;
  update_type: 'optional' | 'mandatory';
  status: 'draft' | 'released' | 'deprecated';
  release_date: string | null;
  notes_bn: string | null;
  notes_en: string | null;
  store_url: string | null;
  created_by_name?: string | null;
};

type Form = {
  id: number;
  platform: string;
  version_code: string;
  version_name: string;
  update_type: string;
  status: string;
  release_date: string;
  notes_bn: string;
  notes_en: string;
  store_url: string;
};

const emptyForm: Form = {
  id: 0,
  platform: 'android',
  version_code: '',
  version_name: '',
  update_type: 'optional',
  status: 'draft',
  release_date: '',
  notes_bn: '',
  notes_en: '',
  store_url: '',
};

/** The envelope is data.data; a 200 with success=false is a refusal too. */
const call = async (request: Promise<any>) => {
  try {
    const response = await request;
    if (response?.data?.success === false) throw new Error(response.data.message);
    return response?.data?.data?.data;
  } catch (err: any) {
    // The interceptor already put 401/403/network on screen.
    if (err?.toastReported) throw err;
    throw new Error(err?.response?.data?.message || err.message);
  }
};

const fetchVersions = (): Promise<Row[]> => call(httpService.get(`${API_APP_VERSION_URL}/list`));
const saveVersion = (form: Form) => {
  const { id, ...body } = form;
  const payload = { ...body, version_code: Number(form.version_code), release_date: form.release_date || null };
  return call(httpService.post(id ? `${API_APP_VERSION_URL}/update/${id}` : `${API_APP_VERSION_URL}/store`, payload));
};
const previewVersion = (platform: string, versionCode: string) =>
  call(httpService.get(`${API_APP_VERSION_URL}/preview`, { params: { platform, version_code: versionCode } }));

// Calendar days from local parts, never toISOString().
const ymd = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
const asDate = (value?: string | null) => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
};

const CHIP = 'inline-block rounded-full px-2.5 py-0.5 text-xs font-bold';
// The list's dot badges (a dot, then Mandatory / Released ...).
const DOT_CHIP = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium';
const DOT: Record<string, string> = {
  mandatory: 'bg-rose-500',
  optional: 'bg-slate-600 dark:bg-slate-300',
  released: 'bg-emerald-500',
  draft: 'bg-amber-500',
  deprecated: 'bg-slate-400',
};
const LIST_TYPE_CHIP: Record<string, string> = {
  mandatory: 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300',
  optional: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
};
const TYPE_CHIP: Record<string, string> = {
  mandatory: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  optional: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
};
const STATUS_CHIP: Record<string, string> = {
  released: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  draft: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  deprecated: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};
const WARNING = 'rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200';

const AppVersions = () => {
  const { t } = useTranslation('common');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewCode, setPreviewCode] = useState('');
  const [previewPlatform, setPreviewPlatform] = useState('android');
  const [preview, setPreview] = useState<any>(null);
  const [previewing, setPreviewing] = useState(false);
  // The list's platform pill ('' = All) and its search box.
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');

  const fail = (err: any) => {
    if (!err?.toastReported) toast.error(err?.message || t('appVersion.failed'));
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchVersions();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const platforms = [
    { id: 'android', name: t('appVersion.android') },
    { id: 'ios', name: t('appVersion.ios') },
  ];
  const types = [
    { id: 'optional', name: t('appVersion.optional') },
    { id: 'mandatory', name: t('appVersion.mandatory') },
  ];
  const statuses = [
    { id: 'draft', name: t('appVersion.draft') },
    { id: 'released', name: t('appVersion.released') },
    { id: 'deprecated', name: t('appVersion.deprecated') },
  ];

  const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const edit = (row: Row) =>
    setForm({
      id: row.id,
      platform: row.platform,
      version_code: String(row.version_code),
      version_name: row.version_name,
      update_type: row.update_type,
      status: row.status,
      release_date: row.release_date || '',
      notes_bn: row.notes_bn || '',
      notes_en: row.notes_en || '',
      store_url: row.store_url || '',
    });

  /*
   * Copy: a NEW row from this one -- its platform, type, notes and store link,
   * the next free code and name, and Draft, so nothing reaches a phone until
   * it is released on purpose. Editing an old row into a new version is what
   * this saves people from (it drops the old row from the list).
   */
  const copy = (row: Row) => {
    const same = rows.filter((r) => r.platform === row.platform);
    const top = same.reduce((a, r) => (Number(r.version_code) > Number(a.version_code) ? r : a), row);
    const bump = (name: string) => name.replace(/(\d+)(?!.*\d)/, (n) => String(Number(n) + 1));
    setForm({
      ...emptyForm,
      platform: row.platform,
      version_code: String(Number(top.version_code) + 1),
      version_name: bump(top.version_name || ''),
      update_type: row.update_type,
      notes_bn: row.notes_bn || '',
      notes_en: row.notes_en || '',
      store_url: row.store_url || '',
    });
    toast.info(t('appVersion.copied', { name: row.version_name }));
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      await saveVersion(form);
      toast.success(t('appVersion.saved'));
      setForm(null);
      load();
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  };

  const runPreview = async () => {
    if (!(Number(previewCode) > 0)) {
      toast.info(t('appVersion.previewNeedCode'));
      return;
    }
    setPreviewing(true);
    try {
      setPreview(await previewVersion(previewPlatform, previewCode));
    } catch (err) {
      setPreview(null);
      fail(err);
    } finally {
      setPreviewing(false);
    }
  };

  // The highest released code on the form's platform, the row being edited aside.
  const latestReleased = form
    ? Math.max(0, ...rows.filter((r) => r.platform === form.platform && r.status === 'released' && r.id !== form.id).map((r) => Number(r.version_code)))
    : 0;
  const belowLatest = !!form && form.version_code !== '' && Number(form.version_code) < latestReleased;
  const mandatoryRelease = !!form && form.update_type === 'mandatory' && form.status === 'released';

  const label = (key: string) => t(`appVersion.${key}`);

  const needle = search.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!tab || r.platform === tab) &&
      (!needle || `${r.version_name} ${r.version_code}`.toLowerCase().includes(needle)),
  );
  const textareaClass = fieldClass(undefined, 'w-full h-auto! py-2 text-sm');

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title={t('appVersion.title')} />

      {form && (
        <div className="mb-6 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-default sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-[rgb(var(--c-text))]">
            {form.id ? t('appVersion.editHeading') : t('appVersion.newHeading')}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DropdownCommon id="av_platform" name="platform" label={label('platform')} value={form.platform} data={platforms} onChange={(e) => set({ platform: e.target.value })} />
            <InputElement
              id="av_code"
              name="version_code"
              type="number"
              min={1}
              max={2100000000}
              label={label('versionCode')}
              placeholder={t('appVersion.versionCodePh')}
              value={form.version_code}
              onChange={(e) => set({ version_code: e.target.value })}
            />
            <InputElement
              id="av_name"
              name="version_name"
              label={label('versionName')}
              placeholder={t('appVersion.versionNamePh')}
              value={form.version_name}
              onChange={(e) => set({ version_name: e.target.value.slice(0, 30) })}
            />
            <DropdownCommon id="av_type" name="update_type" label={label('updateType')} value={form.update_type} data={types} onChange={(e) => set({ update_type: e.target.value })} />
            <DropdownCommon id="av_status" name="status" label={label('status')} value={form.status} data={statuses} onChange={(e) => set({ status: e.target.value })} />
            <InputDatePicker
              id="av_release_date"
              name="release_date"
              label={label('releaseDate')}
              placeholder={t('appVersion.releaseDatePh')}
              selectedDate={asDate(form.release_date)}
              setSelectedDate={(date) => set({ release_date: ymd(date) })}
              setCurrentDate={() => undefined}
              isClearable
              className="w-full"
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <InputElement
                id="av_store_url"
                name="store_url"
                label={label('storeUrl')}
                placeholder="https://play.google.com/store/apps/details?id=…"
                value={form.store_url}
                onChange={(e) => set({ store_url: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="av_notes_bn" className={`${FIELD_LABEL} text-sm`}>{label('notesBn')}</label>
                <Textarea id="av_notes_bn" rows={4} className={textareaClass} value={form.notes_bn} onChange={(e) => set({ notes_bn: e.target.value })} />
              </div>
              <div>
                <label htmlFor="av_notes_en" className={`${FIELD_LABEL} text-sm`}>{label('notesEn')}</label>
                <Textarea id="av_notes_en" rows={4} className={textareaClass} value={form.notes_en} onChange={(e) => set({ notes_en: e.target.value })} />
              </div>
            </div>
          </div>

          {(mandatoryRelease || belowLatest) && (
            <div className="mt-4 space-y-2">
              {mandatoryRelease && <div className={WARNING}>{t('appVersion.warnMandatory')}</div>}
              {belowLatest && <div className={WARNING}>{t('appVersion.warnBelowLatest', { latest: latestReleased })}</div>}
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <ButtonLoading label={t('appVersion.cancel')} icon={<FiX className="mr-1" />} onClick={() => setForm(null)} />
            <ButtonLoading label={form.id ? t('appVersion.update') : t('appVersion.save')} icon={<FiSave className="mr-1" />} buttonLoading={saving} onClick={save} />
          </div>
        </div>
      )}

      <div className="mb-6 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-default sm:p-6">
        <h2 className="mb-1 text-lg font-bold text-[rgb(var(--c-text))]">{t('appVersion.previewHeading')}</h2>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{t('appVersion.previewHint')}</p>
        <div className="flex flex-wrap items-end gap-3 max-sm:[&>button]:w-full">
          {/* The two fields share the width, so on a phone they are full
              width rather than two short boxes; the button sits beside them,
              and on a phone, where it drops to a line of its own, spans it. */}
          <div className="min-w-[min(160px,100%)] flex-1 sm:max-w-60">
            <DropdownCommon id="av_preview_platform" name="preview_platform" label={label('platform')} value={previewPlatform} data={platforms} onChange={(e) => setPreviewPlatform(e.target.value)} />
          </div>
          <div className="min-w-[min(160px,100%)] flex-1 sm:max-w-60">
            <InputElement
              id="av_preview_code"
              name="preview_code"
              type="number"
              min={1}
              label={label('versionCode')}
              placeholder={t('appVersion.versionCodePh')}
              value={previewCode}
              onChange={(e) => {
                setPreviewCode(e.target.value);
                setPreview(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && runPreview()}
            />
          </div>
          <ButtonLoading label={t('appVersion.previewButton')} icon={<FiSearch className="mr-1" />} buttonLoading={previewing} onClick={runPreview} />
          {preview && (
            <div className="flex items-center gap-2 text-sm">
              {preview.update_available ? (
                <>
                  <span className={`${CHIP} ${TYPE_CHIP[preview.update_type] || ''}`}>{t(`appVersion.${preview.update_type}`)}</span>
                  <span>{t('appVersion.previewUpdateTo', { name: preview.latest_version_name, code: preview.latest_version_code })}</span>
                </>
              ) : (
                <span className={`${CHIP} ${STATUS_CHIP.deprecated}`}>{t('appVersion.noUpdate')}</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3">
          <h2 className="text-lg font-bold text-[rgb(var(--c-text))]">
            {tab ? t('appVersion.platformVersions', { platform: t(`appVersion.${tab}`) }) : t('appVersion.listHeading')}
          </h2>
          <div className="flex flex-1 items-center justify-end gap-2 sm:flex-none">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <FiSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('appVersion.searchPh')}
                className={fieldClass(undefined, 'w-full pl-8 pr-2 text-sm')}
              />
            </div>
            {!form && <ButtonLoading label={t('appVersion.newVersion')} icon={<FiPlus className="mr-1" />} onClick={() => setForm({ ...emptyForm })} />}
            <button
              type="button"
              onClick={load}
              className={buttonClass('outline', 'h-8! w-8 shrink-0')}
              aria-label={t('appVersion.refresh')}
              title={t('appVersion.refresh')}
            >
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[rgb(var(--c-border))] px-4 pb-3">
          {[{ id: '', name: t('appVersion.all') }, ...platforms].map((p) => (
            <button key={p.id || 'all'} type="button" onClick={() => setTab(p.id)} className={tabPill(tab === p.id)}>
              <TabLabel>{p.name}</TabLabel>
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
              <tr>
                <th className="w-20 px-4 py-3 text-center">{label('slNo')}</th>
                <th className="px-4 py-3 text-left">{label('versionCode')}</th>
                <th className="px-4 py-3 text-left">{label('versionName')}</th>
                <th className="px-4 py-3 text-left">{label('updateType')}</th>
                <th className="px-4 py-3 text-left">{label('releaseDate')}</th>
                <th className="px-4 py-3 text-left">{label('platform')}</th>
                <th className="px-4 py-3 text-left">{label('status')}</th>
                <th className="px-4 py-3 text-left">{label('createdBy')}</th>
                <th className="px-4 py-3 text-center">{label('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
              {loading && rows.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-slate-500">{t('appVersion.loading')}</td></tr>
              ) : shown.length > 0 ? (
                shown.map((row, index) => (
                  <tr key={row.id} className="text-slate-700 dark:text-slate-200">
                    <td className="px-4 py-3 text-center tabular-nums">{index + 1}</td>
                    <td className="px-4 py-3 tabular-nums">{row.version_code}</td>
                    <td className="px-4 py-3 font-semibold text-[rgb(var(--c-text))]">{row.version_name}</td>
                    <td className="px-4 py-3">
                      <span className={`${DOT_CHIP} ${LIST_TYPE_CHIP[row.update_type] || ''}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${DOT[row.update_type] || ''}`} />
                        {t(`appVersion.${row.update_type}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{row.release_date ? formatAppDate(row.release_date) : '—'}</td>
                    <td className="px-4 py-3">{t(`appVersion.${row.platform}`, { defaultValue: row.platform })}</td>
                    <td className="px-4 py-3">
                      <span className={`${DOT_CHIP} ${STATUS_CHIP[row.status] || ''}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${DOT[row.status] || ''}`} />
                        {t(`appVersion.${row.status}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3">{row.created_by_name || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          edit(row);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        title={t('appVersion.edit')}
                        aria-label={t('appVersion.edit')}
                        className={iconButtonQuiet('success')}
                      >
                        <FiEdit2 />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          copy(row);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        title={t('appVersion.copy')}
                        aria-label={t('appVersion.copy')}
                        className={iconButtonQuiet('edit')}
                      >
                        <FiCopy />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-slate-500">{t(rows.length ? 'appVersion.noMatch' : 'appVersion.empty')}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="border-t border-[rgb(var(--c-border))] px-4 py-3 text-xs leading-snug text-slate-500 dark:text-slate-400">
          {t('appVersion.footnote')}
        </p>
      </div>
    </div>
  );
};

export default AppVersions;
