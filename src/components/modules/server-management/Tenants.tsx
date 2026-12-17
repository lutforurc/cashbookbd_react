import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiDatabase, FiExternalLink, FiGlobe, FiShield, FiSmartphone, FiCreditCard, FiEdit2, FiPlus, FiPower, FiRefreshCw, FiSave, FiX } from 'react-icons/fi';

import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass, ICON_BUTTON_QUIET, rowActionClass } from '../../../theme/buttonStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANTS_URL } from '../../services/apiRoutes';

import TenantPlanModal from './TenantPlanModal';
import { hue, Pill, TONE } from './tenantKit';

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

/** `accounts-kbr...` is the web screen, `kbr...` the address the mobile app uses. */
const kindOf = (domain: string, adminHost: string) =>
  domain === adminHost
    ? { label: 'Admin', icon: FiShield, tone: TONE.warn }
    : domain.startsWith('accounts')
      ? { label: 'Web', icon: FiGlobe, tone: TONE.info }
      : { label: 'Mobile API', icon: FiSmartphone, tone: TONE.good };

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
  const [open, setOpen] = useState(false);
  const [planFor, setPlanFor] = useState<Tenant | null>(null);
  const [switchingOff, setSwitchingOff] = useState<Tenant | null>(null);
  const isEditing = form.id > 0;

  const openDrawer = (next = emptyForm) => {
    setForm({ ...next });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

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
      setOpen(false);
      load();
    } catch (error: any) {
      toast.error(errorText(error, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (row: Tenant) => {
    const next = Number(row.is_active) ? 0 : 1;
    setSwitchingOff(null);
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

      <div className={cardClass}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h2 className="text-lg font-bold">Tenants</h2>
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={load}
              className={buttonClass('outline', 'w-8 shrink-0')}
              aria-label="Refresh list"
            >
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
            <Button type="button" onClick={() => openDrawer()} className={buttonClass('default', 'gap-1 px-3 text-sm')}>
              <FiPlus /> Add Tenant
            </Button>
          </div>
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
                rows.map((row, index) => {
                  const kind = kindOf(row.domain, adminHost);
                  const Icon = kind.icon;
                  // Both addresses of a client share its colour.
                  const colour = hue(row.db_name);
                  const on = Boolean(Number(row.is_active));
                  return (
                  <tr key={row.id} className={`transition-colors hover:bg-[rgb(var(--c-page))] ${on ? '' : 'opacity-60'}`}>
                    <td className="px-4 py-3 text-center text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${colour}`}>
                          <Icon />
                        </span>
                        <span>
                          <a
                            href={`https://${row.domain}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 font-semibold hover:text-primary hover:underline"
                          >
                            {row.domain} <FiExternalLink className="text-xs text-slate-400" />
                          </a>
                          <span className="mt-0.5 block">
                            <Pill text={kind.label} tone={kind.tone} />
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${colour}`}>
                        <FiDatabase /> {row.db_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">{row.note || <span className="text-slate-400">-</span>}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${on ? TONE.good : TONE.bad}`}>
                        <span className={`h-2 w-2 rounded-full ${on ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        {on ? 'On' : 'Off'}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-center gap-2">
                        <Button
                          type="button"
                          onClick={() =>
                            openDrawer({ id: row.id, domain: row.domain, db_name: row.db_name, note: row.note ?? '' })
                          }
                          className={rowActionClass('default', 'gap-1')}
                        >
                          <FiEdit2 /> Edit
                        </Button>
                        {/* The admin host's own plans are on the Subscription page. */}
                        {row.domain !== adminHost && (
                          <Button type="button" onClick={() => setPlanFor(row)} className={rowActionClass('default', 'gap-1')}>
                            <FiCreditCard /> Plan
                          </Button>
                        )}
                        {row.domain !== adminHost && (
                          <Button
                            type="button"
                            onClick={() => (Number(row.is_active) ? setSwitchingOff(row) : toggle(row))}
                            className={rowActionClass(Number(row.is_active) ? 'danger' : 'success', 'w-24 gap-1')}
                          >
                            <FiPower /> {Number(row.is_active) ? 'Switch off' : 'Switch on'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {planFor && <TenantPlanModal tenant={planFor} onClose={() => setPlanFor(null)} />}

      <ConfirmModal
        show={switchingOff !== null}
        title="Switch off tenant"
        message={`Switch off ${switchingOff?.domain}? Its users will not be able to sign in.`}
        confirmLabel="Switch off"
        onConfirm={() => switchingOff && toggle(switchingOff)}
        onCancel={() => setSwitchingOff(null)}
      />

      {open && (
        // z-10000: above the sidebar.
        <div className="fixed inset-0 z-10000 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            className="flex max-h-full w-full max-w-md flex-col rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-3">
              <h2 className="text-lg font-bold">{isEditing ? 'Edit Tenant' : 'Add Tenant'}</h2>
              <button type="button" onClick={() => setOpen(false)} className={ICON_BUTTON_QUIET} aria-label="Close">
                <FiX size={20} />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {field('domain', 'Domain', 'accounts-abc.cashbookbd.com')}
              {field('db_name', 'Database name', 'abctenant')}
              {field('note', 'Note', 'Client name')}
              <p className="text-xs text-slate-400">Create the database first. DNS, nginx and SSL are not set up here.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <Button type="button" onClick={() => setOpen(false)} className={buttonClass('outline', 'px-4 text-sm')}>
                Cancel
              </Button>
              <ButtonLoading
                onClick={save}
                buttonLoading={saving}
                label={saving ? 'Saving...' : isEditing ? 'Update' : 'Add'}
                icon={isEditing ? <FiSave /> : <FiPlus />}
                className="px-6"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tenants;
