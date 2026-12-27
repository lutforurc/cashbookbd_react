import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiEdit2, FiPlus, FiTrash2, FiX } from 'react-icons/fi';

import Loader from '../../../../common/Loader';
import { ButtonLoading, IconButton } from '../../../../pages/UiElements/CustomButtons';
import { CARD, SURFACE, TABLE_BODY, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { FIELD_LABEL, fieldClass } from '../../../../theme/fieldStyles';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import SearchInput from '../../../utils/fields/SearchInput';
import { Input, Select } from '../../../utils/fields/FormControls';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import httpService from '../../../services/httpService';
import {
  API_SOMITY_AREA_ADDRESS_DDL_URL,
  API_SOMITY_AREA_DELETE_URL,
  API_SOMITY_AREA_LIST_URL,
  API_SOMITY_AREA_STORE_URL,
  API_SOMITY_AREA_UPDATE_URL,
} from '../../../services/apiRoutes';
import { AreaRow, money, pickName, readList } from './areaShared';

type Option = { id: number | string; name: string; name_local?: string | null; division_id?: number | string; district_id?: number | string };
type Ddl = { divisions: Option[]; districts: Option[]; thanas: Option[]; employees: Option[] };

const EMPTY_FORM = { division_id: '', district_id: '', thana_id: '', somity_code: '', officer_id: '', name: '', bangla: '', collection_date: '' };

const AreaInformation = () => {
  const { t, i18n } = useTranslation();
  const nm = (o: Option) => pickName(i18n.language, o.name, o.name_local);
  const [rows, setRows] = useState<AreaRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [ddl, setDdl] = useState<Ddl>({ divisions: [], districts: [], thanas: [], employees: [] });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AreaRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await httpService.get(API_SOMITY_AREA_LIST_URL);
      setRows(readList(data));
    } catch (error: any) {
      setRows([]);
      toast.error(error?.response?.data?.message || t('areaInfo.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    httpService
      .get(API_SOMITY_AREA_ADDRESS_DDL_URL)
      .then(({ data }) => {
        const d = data?.data?.data ?? data?.data ?? {};
        setDdl({
          divisions: d.divisions ?? [],
          districts: d.districts ?? [],
          thanas: d.thanas ?? [],
          employees: d.employees ?? [],
        });
      })
      .catch(() => toast.error(t('areaInfo.ddlFailed')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.name, r.bangla, r.somity_id, r.officer_name, r.thana_name, r.district_name, r.thana_name_local, r.district_name_local]
        .some((v) => String(v ?? '').toLowerCase().includes(q)),
    );
  }, [rows, search]);

  const districts = ddl.districts.filter((d) => String(d.division_id) === form.division_id);
  const thanas = ddl.thanas.filter((d) => String(d.district_id) === form.district_id);

  const set = (key: keyof typeof EMPTY_FORM, value: string) =>
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'division_id') { next.district_id = ''; next.thana_id = ''; }
      if (key === 'district_id') next.thana_id = '';
      return next;
    });

  const openAdd = () => { setForm(EMPTY_FORM); setEditId(null); setShowForm(true); };
  const openEdit = (r: AreaRow) => {
    setForm({
      division_id: String(r.division_id ?? ''),
      district_id: String(r.district_id ?? ''),
      thana_id: String(r.thana_id ?? ''),
      somity_code: String(r.somity_id ?? ''),
      officer_id: r.officer_id ? String(r.officer_id) : '',
      name: r.name ?? '',
      bangla: r.bangla ?? '',
      collection_date: r.collection_date ? String(r.collection_date) : '',
    });
    setEditId(r.id);
    setShowForm(true);
  };

  const save = async () => {
    const day = Number(form.collection_date);
    if (!form.thana_id) return toast.info(t('areaInfo.needUpazila'));
    if (!form.somity_code.trim()) return toast.info(t('areaInfo.needCode'));
    if (!form.name.trim()) return toast.info(t('areaInfo.needName'));
    if (!form.bangla.trim()) return toast.info(t('areaInfo.needBangla'));
    if (!Number.isInteger(day) || day < 1 || day > 28) return toast.info(t('areaInfo.needDay'));

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        bangla: form.bangla.trim(),
        somity_code: form.somity_code.trim(),
        officer_id: form.officer_id || null,
        collection_date: day,
        thana_id: form.thana_id,
      };
      const url = editId ? `${API_SOMITY_AREA_UPDATE_URL}/${editId}` : API_SOMITY_AREA_STORE_URL;
      const { data } = await httpService.post(url, payload);
      if (data?.success === false) {
        toast.error(data?.message || t('areaInfo.saveFailed'));
        return;
      }
      toast.success(data?.message || t('areaInfo.saved'));
      setShowForm(false);
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('areaInfo.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const { data } = await httpService.post(`${API_SOMITY_AREA_DELETE_URL}/${deleting.id}`);
      if (data?.success === false) {
        toast.error(data?.message || t('areaInfo.deleteFailed'));
        return;
      }
      toast.success(data?.message || t('areaInfo.deleted'));
      setDeleting(null);
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('areaInfo.deleteFailed'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const req = <span className="text-red-500"> *</span>;
  const selectClass = fieldClass(undefined, 'w-full');

  return (
    <div>
      <HelmetTitle title={t('areaInfo.title')} />
      <div className="flex flex-wrap items-end gap-3 py-3">
        <SearchInput search={search} setSearchValue={setSearch} className="w-full sm:w-72" placeholder={t('areaInfo.searchPlaceholder')} />
        <ButtonLoading onClick={openAdd} buttonLoading={false} label={t('areaInfo.add')} icon={<FiPlus className="mr-2" />} className="ml-auto px-4" />
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-12"><Loader /></div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className={`${TABLE_HEAD} text-sm font-bold`}>
                <th className="w-[1%] whitespace-nowrap px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('areaInfo.somityName')}</th>
                <th className="px-3 py-3 text-center">{t('areaInfo.somityNo')}</th>
                <th className="px-3 py-3 text-center">{t('areaInfo.collectionDay')}</th>
                <th className="px-3 py-3 text-left">{t('areaInfo.fieldOfficer')}</th>
                <th className="px-3 py-3 text-left">{t('areaInfo.upazila')}</th>
                <th className="px-3 py-3 text-center">{t('areaInfo.members')}</th>
                <th className="px-3 py-3 text-right">{t('areaInfo.dr')}</th>
                <th className="px-3 py-3 text-right">{t('areaInfo.cr')}</th>
                <th className="px-3 py-3 text-center">{t('areaInfo.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {filtered.length ? filtered.map((r, i) => (
                <tr key={r.id} className={TABLE_BODY}>
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{i + 1}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{r.name}</div>
                    {r.bangla ? <div className="font-['NikoshBAN'] text-sm text-[rgb(var(--c-text-muted))]">{r.bangla}</div> : null}
                  </td>
                  <td className="px-3 py-2 text-center">{r.somity_id}</td>
                  <td className="px-3 py-2 text-center">{r.collection_date}</td>
                  <td className="px-3 py-2">{r.officer_name || '-'}</td>
                  <td className="px-3 py-2">{pickName(i18n.language, r.thana_name, r.thana_name_local) || '-'}</td>
                  <td className="px-3 py-2 text-center">{r.members ?? 0}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.debit_bal)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.credit_bal)}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center gap-1">
                      <IconButton title={t('areaInfo.edit')} onClick={() => openEdit(r)} tone="primary" icon={<FiEdit2 />} />
                      <IconButton title={t('areaInfo.delete')} onClick={() => setDeleting(r)} tone="danger" icon={<FiTrash2 />} />
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={10} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('areaInfo.noData')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm ? createPortal(
        <div className="fixed inset-0 z-[10000] flex items-start justify-center bg-black/70 px-3 py-10 backdrop-blur-sm" onClick={() => !saving && setShowForm(false)}>
          <div className={`max-h-[calc(100dvh-5rem)] w-full max-w-2xl overflow-y-auto rounded-lg ${CARD} shadow-xl`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
              <h3 className="text-sm font-semibold uppercase">{editId ? t('areaInfo.editTitle') : t('areaInfo.addTitle')}</h3>
              <IconButton title={t('areaInfo.close')} onClick={() => setShowForm(false)} icon={<FiX />} />
            </div>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
              <div>
                <label className={FIELD_LABEL}>{t('areaInfo.division')}{req}</label>
                <Select className={selectClass} value={form.division_id} onChange={(e) => set('division_id', e.target.value)}>
                  <option value="">{t('areaInfo.select')}</option>
                  {ddl.divisions.map((o) => <option key={o.id} value={o.id}>{nm(o)}</option>)}
                </Select>
              </div>
              <div>
                <label className={FIELD_LABEL}>{t('areaInfo.district')}{req}</label>
                <Select className={selectClass} value={form.district_id} onChange={(e) => set('district_id', e.target.value)} disabled={!form.division_id}>
                  <option value="">{t('areaInfo.select')}</option>
                  {districts.map((o) => <option key={o.id} value={o.id}>{nm(o)}</option>)}
                </Select>
              </div>
              <div>
                <label className={FIELD_LABEL}>{t('areaInfo.upazila')}{req}</label>
                <Select className={selectClass} value={form.thana_id} onChange={(e) => set('thana_id', e.target.value)} disabled={!form.district_id}>
                  <option value="">{t('areaInfo.select')}</option>
                  {thanas.map((o) => <option key={o.id} value={o.id}>{nm(o)}</option>)}
                </Select>
              </div>
              <div>
                <label className={FIELD_LABEL}>{t('areaInfo.somityCode')}{req}</label>
                <Input className={selectClass} value={form.somity_code} onChange={(e) => set('somity_code', e.target.value)} />
              </div>
              <div>
                <label className={FIELD_LABEL}>{t('areaInfo.fieldOfficer')}</label>
                <Select className={selectClass} value={form.officer_id} onChange={(e) => set('officer_id', e.target.value)}>
                  <option value="">{t('areaInfo.select')}</option>
                  {ddl.employees.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </Select>
              </div>
              <div>
                <label className={FIELD_LABEL}>{t('areaInfo.collectionDay')}{req}</label>
                <Input className={selectClass} type="number" min={1} max={28} value={form.collection_date} onChange={(e) => set('collection_date', e.target.value)} placeholder="1 - 28" />
              </div>
              <div className="sm:col-span-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={FIELD_LABEL}>{t('areaInfo.nameEnglish')}{req}</label>
                  <Input className={selectClass} value={form.name} onChange={(e) => set('name', e.target.value)} />
                </div>
                <div>
                  <label className={FIELD_LABEL}>{t('areaInfo.nameBangla')}{req}</label>
                  <Input className={`${selectClass} font-['NikoshBAN'] text-base`} value={form.bangla} onChange={(e) => set('bangla', e.target.value)} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3">
              <ButtonLoading onClick={() => setShowForm(false)} buttonLoading={false} label={t('areaInfo.cancel')} variant="outline" disabled={saving} />
              <ButtonLoading onClick={save} buttonLoading={saving} label={t('areaInfo.save')} className="px-6" />
            </div>
          </div>
        </div>
      , document.body) : null}

      <ConfirmModal
        show={!!deleting}
        title={t('areaInfo.deleteTitle')}
        message={t('areaInfo.deleteMessage', { name: deleting?.name ?? '' })}
        loading={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};

export default AreaInformation;
