import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiRefreshCw, FiSave, FiX } from 'react-icons/fi';

import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANTS_URL } from '../../services/apiRoutes';

type Tenant = {
  id: number;
  domain: string;
  db_name: string;
  is_active: number;
  note: string | null;
};

const emptyForm = { id: 0, domain: '', db_name: '', note: '' };
const labelClass = 'mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200';
const cardClass =
  'rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default';

const errorText = (error: any, fallback: string) => error?.response?.data?.message || fallback;

/**
 * The owner's list of which address opens which client database. The server
 * decides who may see it. There is no delete: a client is switched off.
 */
const Tenants = () => {
  const [rows, setRows] = useState<Tenant[]>([]);
  const [adminHost, setAdminHost] = useState('');
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const isEditing = form.id > 0;

  const load = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(API_ADMIN_TENANTS_URL);
      const data = response?.data?.data?.data;
      setRows(Array.isArray(data?.tenants) ? data.tenants : []);
      setAdminHost(data?.admin_host ?? '');
    } catch (error: any) {
      setRows([]);
      toast.error(errorText(error, 'Could not load tenants.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form.domain.trim() || !form.db_name.trim()) {
      toast.info('Please enter the domain and the database name.');
      return;
    }
    setSaving(true);
    try {
      const response = await httpService.post(API_ADMIN_TENANTS_URL, form);
      toast.success(response?.data?.message || 'Saved.');
      setForm({ ...emptyForm });
      load();
    } catch (error: any) {
      toast.error(errorText(error, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (row: Tenant) => {
    const next = Number(row.is_active) ? 0 : 1;
    if (!next && !window.confirm(`Switch off ${row.domain}? Its users will not be able to sign in.`)) {
      return;
    }
    try {
      await httpService.patch(`${API_ADMIN_TENANTS_URL}/${row.id}/toggle`, { is_active: next });
      load();
    } catch (error: any) {
      toast.error(errorText(error, 'Could not change it.'));
    }
  };

  const field = (name: 'domain' | 'db_name' | 'note', label: string, placeholder: string) => (
    <div>
      <label className={labelClass} htmlFor={`tenant-${name}`}>
        {label}
      </label>
      <InputElement
        id={`tenant-${name}`}
        name={name}
        label=""
        value={form[name]}
        placeholder={placeholder}
        className="w-full!"
        onChange={(e: any) => setForm((f) => ({ ...f, [name]: e.target.value }))}
      />
    </div>
  );

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title="Tenants" />

      <div className={`mb-6 p-4 sm:p-6 ${cardClass}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{isEditing ? 'Edit Tenant' : 'Add Tenant'}</h2>
          {isEditing && (
            <Button
              type="button"
              onClick={() => setForm({ ...emptyForm })}
              className={buttonClass('outline', 'gap-1 px-3 text-sm')}
            >
              <FiX /> Cancel
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {field('domain', 'Domain', 'accounts-abc.cashbookbd.com')}
          {field('db_name', 'Database name', 'abctenant')}
          {field('note', 'Note', 'Client name')}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Create the database first. DNS, nginx and SSL are not set up here.
        </p>
        <div className="mt-4 flex justify-end">
          <ButtonLoading
            onClick={save}
            buttonLoading={saving}
            label={saving ? 'Saving...' : isEditing ? 'Update' : 'Add'}
            icon={isEditing ? <FiSave /> : <FiPlus />}
            className="px-6"
          />
        </div>
      </div>

      <div className={cardClass}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h2 className="text-lg font-bold">Tenants</h2>
          <Button
            type="button"
            onClick={load}
            className={buttonClass('outline', 'w-8 shrink-0')}
            aria-label="Refresh list"
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
              <tr>
                <th className="px-4 py-3 text-center">#</th>
                <th className="px-4 py-3 text-left">Domain</th>
                <th className="px-4 py-3 text-left">Database</th>
                <th className="px-4 py-3 text-left">Note</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    {loading ? 'Loading...' : 'No tenants.'}
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2 text-center">{index + 1}</td>
                    <td className="px-4 py-2">{row.domain}</td>
                    <td className="px-4 py-2">{row.db_name}</td>
                    <td className="px-4 py-2">{row.note || '-'}</td>
                    <td className="px-4 py-2 text-center">{Number(row.is_active) ? 'On' : 'Off'}</td>
                    <td className="px-4 py-2">
                      <div className="flex justify-center gap-2">
                        <Button
                          type="button"
                          onClick={() =>
                            setForm({ id: row.id, domain: row.domain, db_name: row.db_name, note: row.note ?? '' })
                          }
                          className={buttonClass('outline', 'px-3 text-sm')}
                        >
                          Edit
                        </Button>
                        {row.domain !== adminHost && (
                          <Button type="button" onClick={() => toggle(row)} className={buttonClass('outline', 'px-3 text-sm')}>
                            {Number(row.is_active) ? 'Switch off' : 'Switch on'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Tenants;
