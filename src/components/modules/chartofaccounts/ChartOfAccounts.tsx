import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiChevronDown, FiChevronRight, FiEdit2, FiPlus, FiSave, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import Loader from '../../../common/Loader';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { CARD } from '../../../theme/surfaceStyles';
import { useLanguage } from '../../../i18n/useLanguage';
import { displayName } from '../../../i18n/displayName';
import httpService from '../../services/httpService';
import { API_COAL4_CHART_URL, API_COAL4_STORE_URL_V, API_COAL4_UPDATE_URL_V } from '../../services/apiRoutes';
import BilingualInput from '../../utils/fields/BilingualInput';
import InputElement from '../../utils/fields/InputElement';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { TabLabel, tabPill } from '../../utils/others/RouteTabs';
import AccountCategoryTree from './AccountCategoryTree';

type Group = { id: number; name: string; l2_name: string; l1_id: number; l1_name: string } & Record<string, any>;
type Account = { id: number; name: string; acc_coa_level3_id: number } & Record<string, any>;
type Form = { id: number | null; name: string; name_local: string; coal3_id: string; reporting_to: number | null };

/** A group this long starts closed, so one busy group does not bury the rest. */
const OPEN_UP_TO = 12;

/** Level 1 as tabs, level 3 as sections, level 4 as rows -- the chart on one page. */
const ChartOfAccounts = () => {
  const { t } = useTranslation();
  const { code, localCode, localName } = useLanguage();
  const [groups, setGroups] = useState<Group[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tab, setTab] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  // The name in the language on screen, English where none was written.
  const show = (name: string, local?: string | null) => displayName({ name, name_local: local }, 'name', code);

  const load = async () => {
    try {
      const { data } = await httpService.get(API_COAL4_CHART_URL);
      setGroups(data?.data?.data?.groups ?? []);
      setAccounts(data?.data?.data?.accounts ?? []);
    } catch {
      toast.error(t('uiLabel.Could not load the chart'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const tabs = Array.from(new Map(groups.map((g) => [g.l1_id, g])).values());
  const current = tab ?? tabs[0]?.l1_id ?? null;
  const needle = search.trim().toLowerCase();
  const matches = (name: string, local?: string | null) => `${name} ${local ?? ''}`.toLowerCase().includes(needle);
  const under = (groupId: number) => accounts.filter((a) => a.acc_coa_level3_id === groupId);

  // A search looks across every tab; otherwise the chosen one.
  const shown = groups
    .map((group) => {
      const all = under(group.id);
      const whole = needle && matches(group.name, group.name_local);
      return { group, rows: needle && !whole ? all.filter((a) => matches(a.name, a.name_local)) : all, whole };
    })
    .filter((entry) => (needle ? entry.whole || entry.rows.length : entry.group.l1_id === current));

  const save = async () => {
    if (!form || saving) return;
    if (!form.name.trim() || !form.coal3_id) {
      toast.error(t(form.name.trim() ? 'uiLabel.Select Account Category' : 'uiLabel.Name is required'));
      return;
    }
    // As on Add Customers: where the company has a local language, both names.
    if (localCode && !form.name_local.trim()) {
      toast.error(t('data.localRequired', { field: t('uiLabel.Account Name'), language: localName }));
      return;
    }
    setSaving(true);
    try {
      const body = { name: form.name, name_local: form.name_local, coal3_id: form.coal3_id, reporting_to: form.reporting_to };
      const { data } = await httpService.post(form.id ? `${API_COAL4_UPDATE_URL_V}${form.id}` : API_COAL4_STORE_URL_V, body);
      if (!data?.success) {
        toast.error(data?.error?.message || data?.message);
        return;
      }
      toast.success(t('uiLabel.Account saved'));
      setToggled((all) => ({ ...all, [Number(form.coal3_id)]: true }));
      setForm(null);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message);
    } finally {
      setSaving(false);
    }
  };

  const blank: Form = { id: null, name: '', name_local: '', coal3_id: '', reporting_to: null };

  return (
    <div>
      <div className="mb-2 flex justify-center">
        <HelmetTitle title={t('uiLabel.Chart of Accounts')} screen="chart-of-accounts" />
      </div>

      <div className="mb-2 flex justify-end">
        <Button
          type="button"
          onClick={() => setForm(blank)}
          className="inline-flex items-center gap-1 rounded-full border border-blue-500 px-4 py-1.5 text-sm font-medium text-blue-500 hover:bg-blue-500/10"
        >
          <FiPlus /> {t('uiLabel.Add New Account')}
        </Button>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {tabs.map((g) => {
            const count = accounts.filter((a) => groups.some((x) => x.id === a.acc_coa_level3_id && x.l1_id === g.l1_id)).length;
            return (
              <button key={g.l1_id} type="button" className={tabPill(!needle && current === g.l1_id)} onClick={() => { setTab(g.l1_id); setSearch(''); }}>
                <TabLabel>{show(g.l1_name, g.l1_name_local)}</TabLabel>
                <span className="rounded bg-slate-500/15 px-1.5 text-xs">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="w-full sm:w-64">
          <InputElement id="coa-search" name="coa-search" placeholder={t('uiLabel.Search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? <Loader /> : null}

      {shown.map(({ group, rows }, index) => {
        const open = needle ? true : (toggled[group.id] ?? rows.length <= OPEN_UP_TO);
        const newHeading = index === 0 || shown[index - 1].group.l2_name !== group.l2_name;
        return (
          <div key={group.id}>
            {newHeading ? (
              <h3 className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-[rgb(var(--c-text-muted))]">
                {show(group.l2_name, group.l2_name_local)}
              </h3>
            ) : null}
            <div className="mb-1 flex items-center justify-between gap-2 rounded bg-[rgb(var(--c-table-head))] px-3 py-2">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold"
                onClick={() => setToggled((all) => ({ ...all, [group.id]: !open }))}
                aria-expanded={open}
              >
                {open ? <FiChevronDown /> : <FiChevronRight />}
                {show(group.name, group.name_local)} ({rows.length})
              </button>
              <Button
                type="button"
                onClick={() => setForm(blank)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-500/50 px-3 py-0.5 text-xs text-blue-500 hover:bg-blue-500/10"
              >
                <FiPlus /> {t('uiLabel.Add New')}
              </Button>
            </div>
            {open ? (
              <ul className="divide-y divide-[rgb(var(--c-border))]">
                {rows.length === 0 ? <li className="px-9 py-2 text-sm text-[rgb(var(--c-text-muted))]">{t('uiLabel.No account yet')}</li> : null}
                {rows.map((account) => (
                  <li key={account.id} className="flex items-center justify-between gap-2 px-9 py-1.5 text-sm">
                    <span>{show(account.name, account.name_local)}</span>
                    {/* A system head, or one shared by every company, is not ours to rename. */}
                    {String(account.is_editable) === '1' && account.company_id ? (
                      <button
                        type="button"
                        title={t('uiLabel.Edit')}
                        aria-label={t('uiLabel.Edit')}
                        className="text-blue-500"
                        onClick={() =>
                          setForm({
                            id: account.id,
                            name: account.name,
                            name_local: account.name_local ?? '',
                            coal3_id: String(account.acc_coa_level3_id),
                            reporting_to: account.acc_reporting_to_id ?? null,
                          })
                        }
                      >
                        <FiEdit2 />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}

      {form ? (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-3" onKeyDown={(e) => e.key === 'Escape' && setForm(null)}>
          <div className={`flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-xl ${CARD} shadow-2xl`} role="dialog" aria-modal="true">
            <div className="flex items-center gap-3 border-b border-[rgb(var(--c-border))] px-5 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                <FiBookOpen className="h-5 w-5" />
              </span>
              <h3 className="flex-1 text-base font-semibold text-[rgb(var(--c-text))]">
                {t(form.id ? 'uiLabel.Edit Account' : 'uiLabel.Add an Account')}
              </h3>
              <button type="button" onClick={() => setForm(null)} aria-label={t('uiLabel.Cancel')} className="rounded p-1 text-[rgb(var(--c-text-muted))] hover:bg-slate-500/10">
                <FiX className="h-5 w-5" />
              </button>
            </div>
            {/* Room below the fields for the category tree to open into. */}
            <div className="space-y-3 overflow-y-auto px-5 py-4">
              {/* One box, with the EN | local switch only where the company has one. */}
              <BilingualInput
                name="name"
                kind="name"
                label={t('uiLabel.Account Name')}
                value={form.name}
                localValue={form.name_local}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                onLocalChange={(name_local) => setForm({ ...form, name_local })}
                onKeyDown={(e) => e.key === 'Enter' && void save()}
              />
              <AccountCategoryTree
                value={form.coal3_id}
                onChange={(coal3_id) => setForm({ ...form, coal3_id })}
                groups={groups.map((g) => ({ id: g.id, top: show(g.l1_name, g.l1_name_local), name: show(g.name, g.name_local) }))}
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <ButtonLoading onClick={() => setForm(null)} buttonLoading={false} label={t('uiLabel.Cancel')} icon={<FiX />} className="px-5" />
              <ButtonLoading onClick={save} buttonLoading={saving} disabled={saving} label={t('uiLabel.Save')} icon={<FiSave />} className="px-6" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ChartOfAccounts;
