import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import { TABLE_BODY, TABLE_FOOT, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_HEIGHT, FIELD_SELECT, FIELD_SIZE } from '../../../../theme/fieldStyles';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiEdit2, FiHome, FiPlus, FiSave, FiSearch, FiTrash2, FiX } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import InputOnly from '../../../utils/fields/InputOnly';
import RemarkAutocomplete from '../../../utils/fields/RemarkAutocomplete';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import {
  API_PROJECT_INCOME_ACCOUNTS_DDL_URL,
  API_PROJECT_INCOME_BUILDINGS_DDL_URL,
  API_PROJECT_INCOME_EDIT_URL,
  API_PROJECT_INCOME_PROJECTS_DDL_URL,
  API_PROJECT_INCOME_REMARKS_SUGGESTIONS_URL,
  API_PROJECT_INCOME_STORE_URL,
  API_PROJECT_INCOME_UPDATE_URL,
} from '../../../services/apiRoutes';
import { Select as FormSelect } from '../../../utils/fields/FormControls';

interface Option {
  value: number | string;
  label: string;
}

/**
 * Not an `Option`. DdlMultiline types its option values as strings, so an
 * account id is a string from the moment it leaves the API -- see
 * loadAccountOptions. The plain <FormSelect> dropdowns above take `Option`, which
 * keeps the number.
 */
interface AccountOption {
  value: string;
  label: string;
  label_2?: string;
  is_income?: boolean | number;
}

interface IncomeRow {
  key: string;
  account: number | '';
  accountName: string;
  remarks: string;
  amount: string;
  projectId: number | '';
  projectName: string;
  buildingId: number | '';
  buildingName: string;
  isIncome: boolean;
}

const emptyRow = (): Omit<IncomeRow, 'key'> => ({
  account: '',
  accountName: '',
  remarks: '',
  amount: '',
  projectId: '',
  projectName: '',
  buildingId: '',
  buildingName: '',
  isIncome: false,
});

/**
 * The API answers with HTTP 201 and `success: false` when it refuses something,
 * so a refusal never reaches axios as an error. Every call has to look at the
 * body itself.
 */
const payloadOf = (response: any) => response?.data?.data?.data;
const refusedWith = (response: any) =>
  response?.data?.success ? null : response?.data?.message || i18n.t('hotelUi.payment.serverRefused');

/** Cash is an account like any other in this chart; 17 is the one. */
const CASH_COA4_ID = 17;

const SELECT_CLASS = `${FIELD_SELECT} ${FIELD_SIZE.md} w-full`;

/** The same 38px, for the text boxes that sit between the dropdowns. */

const focusField = (id: string) => {
  window.setTimeout(() => document.getElementById(id)?.focus(), 0);
};

/**
 * Cash received against a project -- the mirror of the Project Expense screen.
 *
 * Every row is an ordinary cash-receipt line. Income rows may additionally
 * carry a project and building; without a project they remain branch income,
 * while non-income rows are saved without project tracking.
 *
 * A screen of its own under Real Estate rather than a variant of Cash Received.
 * Project Expense sits behind the Cash Payment menu because a real-estate
 * branch pays for almost nothing that is not a project cost; receipts are not
 * like that -- most of what a branch takes in is a unit sale, which has its own
 * screens and does not belong here.
 *
 * WHAT BELONGS HERE -- rent on unsold space, scrap and surplus material sold
 * off site, forfeited booking money, service charges recovered from buyers.
 *
 * NOT a flat or unit sale. Not because a sale is not project income, but
 * because it is already recorded as such: the Unit Sales screen tags its own
 * income line with the project and building of the unit being sold, so a sale
 * reaches the project income report on its own. Entering one here as well
 * would count the same money twice.
 *
 * Building is deliberately optional. Income the whole project earns -- ground
 * rent, a hoarding on the boundary wall -- belongs to no single building, and
 * the report keeps it in a column of its own rather than inventing a split.
 */
const ProjectIncome = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState<Option[]>([]);
  const [buildings, setBuildings] = useState<Option[]>([]);

  const [form, setForm] = useState(emptyRow());
  const [rows, setRows] = useState<IncomeRow[]>([]);

  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  // Set once a voucher has been pulled up for editing; cleared on save.
  const [editing, setEditing] = useState<{ mtmId: string; vrNo: string } | null>(null);
  // Where the voucher was received into. A voucher raised here is always cash,
  // but one opened from the untagged-income report may have been banked, and
  // saving must not quietly turn it into a cash receipt.
  const [receivedIn, setReceivedIn] = useState<{ id: number | null; name: string }>({
    id: null,
    name: '',
  });
  // Which line of the table is currently open in the form, if any. Distinct
  // from `editing` above, which is about the whole voucher.
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const total = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0),
    [rows],
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const projectRes = await httpService.get(API_PROJECT_INCOME_PROJECTS_DDL_URL);

      if (cancelled) return;

      setProjects(payloadOf(projectRes) || []);
    };

    load().catch(() => {
      // The interceptor has already said what went wrong.
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Buildings are asked for by project rather than listed whole, so the two
  // dropdowns cannot end up pointing at different projects.
  const loadBuildings = useCallback(async (projectId: number | '') => {
    if (!projectId) {
      setBuildings([]);
      return;
    }

    try {
      const response = await httpService.get(API_PROJECT_INCOME_BUILDINGS_DDL_URL, {
        params: { project_id: projectId },
      });
      setBuildings(payloadOf(response) || []);
    } catch {
      setBuildings([]);
    }
  }, []);

  useEffect(() => {
    loadBuildings(form.projectId);
  }, [form.projectId, loadBuildings]);

  /**
   * Opened from the untagged-income report with a voucher to fix.
   *
   * Waits for the project list, because the rows are labelled from it and a
   * voucher loaded before it arrives shows blank project names. Guarded by a
   * ref so re-renders do not fetch the voucher again and throw away whatever
   * has been typed since.
   */
  const autoLoadedRef = useRef(false);

  useEffect(() => {
    const requested = searchParams.get('vr_no');

    if (!requested || autoLoadedRef.current || projects.length === 0) {
      return;
    }

    autoLoadedRef.current = true;
    setSearch(requested);
    handleSearch(requested);
  }, [searchParams, projects.length]);

  /**
   * Building id -> name, for the projects named. Asked once per project rather
   * than once per line, since a voucher's lines nearly always share one.
   */
  const buildingNamesFor = async (projectIds: number[]) => {
    const names: Record<number, string> = {};

    for (const projectId of Array.from(new Set(projectIds.filter(Boolean)))) {
      try {
        const response = await httpService.get(API_PROJECT_INCOME_BUILDINGS_DDL_URL, {
          params: { project_id: projectId },
        });

        for (const option of payloadOf(response) || []) {
          names[Number(option.value)] = option.label;
        }
      } catch {
        // A name that cannot be fetched is left blank rather than blocking the
        // voucher from opening; the id is still what gets saved.
      }
    }

    return names;
  };

  const loadAccountOptions = async (inputValue: string): Promise<AccountOption[]> => {
    const response = await httpService.get(API_PROJECT_INCOME_ACCOUNTS_DDL_URL, {
      params: { search: inputValue },
    });

    // The API answers with numeric ids and the dropdown wants strings.
    // Converted here, at the edge, rather than declaring a type that says
    // string and handing it a number.
    return (payloadOf(response) || []).map((option: any) => ({
      ...option,
      value: String(option.value),
    }));
  };

  const fetchRemarkSuggestions = useCallback(async (query: string): Promise<string[]> => {
    const response = await httpService.get(API_PROJECT_INCOME_REMARKS_SUGGESTIONS_URL, {
      params: { q: query },
    });

    return payloadOf(response) || [];
  }, []);

  const handleProjectChange = (value: string) => {
    const id = value ? Number(value) : '';
    const project = projects.find((p) => Number(p.value) === Number(value));

    setForm((prev) => ({
      ...prev,
      projectId: id,
      projectName: project?.label || '',
      // The building belonged to the project that just went; keeping it would
      // leave the two out of step.
      buildingId: '',
      buildingName: '',
    }));
  };

  const handleBuildingChange = (value: string) => {
    const building = buildings.find((b) => Number(b.value) === Number(value));

    setForm((prev) => ({
      ...prev,
      buildingId: value ? Number(value) : '',
      buildingName: building?.label || '',
    }));
  };

  const handleAccountSelect = (selected: AccountOption | null) => {
    const isIncome = Boolean(Number(selected?.is_income || 0));

    setForm((prev) => ({
      ...prev,
      account: selected ? Number(selected.value) : '',
      accountName: selected?.label || '',
      isIncome,
      // Project and building stay picked even for a non-income line, so the
      // next income line still has them; handleAdd drops them from the row.
    }));

    if (selected) {
      focusField(isIncome ? 'project_id' : 'remarks');
    }
  };

  const handleAdd = () => {
    if (!form.account) {
      toast.error(t('moduleUi2.reAVoucher.chooseAccount'));
      return;
    }

    if (!form.amount || Number(form.amount) <= 0) {
      toast.error(t('stockUi.installment.amountRequired'));
      return;
    }

    // A non-income line is never project-tracked, whatever the form still shows.
    const line = form.isIncome
      ? form
      : { ...form, projectId: '' as const, projectName: '', buildingId: '' as const, buildingName: '' };

    if (editingRowKey) {
      // Put it back where it was rather than on the end. A voucher is read in
      // the order it was entered, and a corrected line jumping to the bottom
      // makes the reader hunt for what changed.
      setRows((prev) =>
        prev.map((row) => (row.key === editingRowKey ? { ...line, key: row.key } : row)),
      );
      setEditingRowKey(null);
    } else {
      setRows((prev) => [
        ...prev,
        { ...line, key: `${Date.now()}-${prev.length}` },
      ]);
    }

    // Project and building stay put. Most lines of one voucher belong to the
    // same place, and re-picking them for every line is the surest way to have
    // somebody stop bothering.
    setForm((prev) => ({
      ...prev,
      account: '',
      accountName: '',
      isIncome: false,
      remarks: '',
      amount: '',
    }));

    document.getElementById('account')?.focus();
  };

  /**
   * Take a line back into the form to be corrected.
   *
   * The row stays in the table while it is being edited, marked, so the voucher
   * on screen still shows every line and its total. Removing it and adding it
   * back would lose its place and make the total jump about mid-correction.
   */
  const handleEditRow = (key: string) => {
    const row = rows.find((r) => r.key === key);

    if (!row) {
      return;
    }

    const { key: _ignored, ...values } = row;

    setForm(values);
    setEditingRowKey(key);
    document.getElementById('account')?.focus();
  };

  const handleCancelRowEdit = () => {
    setEditingRowKey(null);
    setForm((prev) => ({
      ...prev,
      account: '',
      accountName: '',
      isIncome: false,
      remarks: '',
      amount: '',
    }));
  };

  const handleRemove = (key: string) => {
    setRows((prev) => prev.filter((row) => row.key !== key));

    if (editingRowKey === key) {
      handleCancelRowEdit();
    }
  };

  const resetVoucher = () => {
    setRows([]);
    setEditing(null);
    setEditingRowKey(null);
    setNote('');
    setReceivedIn({ id: null, name: '' });
    // Project and building outlive the voucher, as they outlive each line.
    setForm((prev) => ({
      ...emptyRow(),
      projectId: prev.projectId,
      projectName: prev.projectName,
      buildingId: prev.buildingId,
      buildingName: prev.buildingName,
    }));
  };

  const payload = () => ({
    note,
    // Sent back exactly as it came, so a banked receipt stays a banked receipt.
    received_in: receivedIn.id,
    rows: rows.map((row) => ({
      account: row.account,
      remarks: row.remarks,
      amount: row.amount,
      project_id: row.projectId,
      building_id: row.buildingId || null,
    })),
  });

  const handleSave = async () => {
    if (saving) return;
    if (rows.length === 0) {
      toast.error(t('hotelUi.assetPurchase.addLine'));
      return;
    }

    // What is in the form has not been written back to its row yet. Saving now
    // would quietly discard the correction being made.
    if (editingRowKey) {
      toast.error(t('moduleUi2.reAVoucher.finishLineFirst'));
      return;
    }

    setSaving(true);

    try {
      const response = editing
        ? await httpService.post(API_PROJECT_INCOME_UPDATE_URL, {
            ...payload(),
            mtm_id: editing.mtmId,
          })
        : await httpService.post(API_PROJECT_INCOME_STORE_URL, payload());

      const refusal = refusedWith(response);

      if (refusal) {
        toast.error(refusal);
        return;
      }

      toast.success(response?.data?.message || t('uiLabel.Saved'));
      resetVoucher();
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('hotelUi.payment.couldNotSave'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSearch = async (voucherNumber?: string) => {
    const vrNo = (voucherNumber ?? search).trim();

    if (!vrNo) {
      toast.error(t('moduleUi2.reAVoucher.enterVoucherToLookUp'));
      return;
    }

    setSearching(true);

    try {
      const response = await httpService.post(API_PROJECT_INCOME_EDIT_URL, { vr_no: vrNo });
      const refusal = refusedWith(response);

      if (refusal) {
        toast.error(refusal);
        return;
      }

      const data = payloadOf(response);
      const loaded = data?.rows || [];

      // The voucher comes back with building ids, not names. Without looking
      // them up every tagged line would read "Whole project" in the table --
      // which is a different thing entirely, and the wrong thing to hand
      // somebody who is about to correct the line.
      const names = await buildingNamesFor(
        loaded
          .filter((row: any) => row.building_id)
          .map((row: any) => Number(row.project_id)),
      );

      setRows(
        loaded.map((row: any, index: number) => ({
          key: `${row.id}-${index}`,
          account: row.account,
          accountName: row.account_name,
          remarks: row.remarks || '',
          amount: String(row.amount),
          projectId: row.project_id ?? '',
          projectName: projects.find((p) => Number(p.value) === Number(row.project_id))?.label || '',
          buildingId: row.building_id ?? '',
          buildingName: row.building_id ? names[Number(row.building_id)] || '' : '',
          isIncome: Boolean(row.is_income),
        })),
      );

      setEditingRowKey(null);
      setNote(data?.note || '');
      setReceivedIn({ id: data?.received_in ?? null, name: data?.received_in_name || '' });
      setEditing({ mtmId: data?.mtm_id, vrNo: data?.vr_no });
      toast.info(t('moduleUi2.reAVoucher.voucherLoaded', { no: data?.vr_no }));
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || t('moduleUi2.reAVoucher.couldNotFindVoucher'));
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('tabLabel.Project Income')} />
      </div>

      {/* Worth saying out loud, because the form has no field for it and the
          voucher would otherwise look like a cash receipt on screen. */}
      {editing && receivedIn.id && receivedIn.id !== CASH_COA4_ID ? (
        <p className="mb-3 text-center text-sm text-amber-600 dark:text-amber-400">
          {t('moduleUi2.reAVoucher.receivedIntoNotCash', { name: receivedIn.name })}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-2">
        <div className="col-span-1">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="w-full">
              <div className="flex w-full items-end">
                <div className="min-w-0 flex-1">
                  <label htmlFor="search">{t('moduleUi2.reAVoucher.searchVoucher')}</label>
                  <InputOnly
                    id="search"
                    name="search"
                    value={search}
                    placeholder={t('uiLabel.Voucher number')}
                    label=""
                    className={`w-full py-1`}
                    onChange={(e: any) => setSearch(e.target.value)}
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        search.trim() ? handleSearch() : focusField('account');
                      }
                    }}
                  />
                </div>
                {/* No gap, and -ml-px so the two borders sit on one line --
                    the box and the button it belongs to read as one control. */}
                <ButtonLoading
                  onClick={() => handleSearch()}
                  buttonLoading={searching}
                  label=" "
                  className={`-ml-px w-12 shrink-0 whitespace-nowrap border border-gray-600 text-center hover:border-blue-500 sm:w-20`}
                  icon={<FiSearch className="text-lg" />}
                />
              </div>
            </div>

            <div>
              <label htmlFor="account">{t('trxUi.selectAccount')}</label>
              <DdlMultiline
                id="account"
                name="account"
                className={FIELD_HEIGHT}
                placeholder={t('moduleUi2.reAVoucher.selectAnAccount')}
                fetchOptions={loadAccountOptions}
                minChars={3}
                value={
                  form.account
                    ? { value: String(form.account), label: form.accountName }
                    : null
                }
                onSelect={handleAccountSelect}
              />
            </div>

            <div>
              <label htmlFor="project_id">{t('moduleUi2.reAVoucher.selectProjectOptional')}</label>
              <FormSelect
                id="project_id"
                name="project_id"
                className={SELECT_CLASS}
                value={form.projectId}
                // Open while no account is picked, so the carried-over site can
                // be changed before the next line.
                disabled={Boolean(form.account) && !form.isIncome}
                onChange={(e) => handleProjectChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    focusField(form.projectId ? 'building_id' : 'remarks');
                  }
                }}
              >
                <option value="">{t('uiLabel.Branch income (no project)')}</option>
                {projects.map((project) => (
                  <option key={project.value} value={project.value}>
                    {project.label}
                  </option>
                ))}
              </FormSelect>
            </div>

            <div>
              <label htmlFor="building_id">{t('moduleUi2.reAVoucher.selectBuilding')}</label>
              <FormSelect
                id="building_id"
                name="building_id"
                className={SELECT_CLASS}
                value={form.buildingId}
                disabled={(Boolean(form.account) && !form.isIncome) || !form.projectId}
                onChange={(e) => handleBuildingChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    focusField('remarks');
                  }
                }}
              >
                <option value="">{t('uiLabel.Whole project (no single building)')}</option>
                {buildings.map((building) => (
                  <option key={building.value} value={building.value}>
                    {building.label}
                  </option>
                ))}
              </FormSelect>
            </div>

            <RemarkAutocomplete
              id="remarks"
              name="remarks"
              label={t('trxUi.enterRemarks')}
              placeholder={t('trxUi.enterRemarks')}
              className={FIELD_HEIGHT}
              value={form.remarks}
              onChange={(value) => setForm((prev) => ({ ...prev, remarks: value }))}
              onEnter={() => focusField('amount')}
              fetchSuggestions={fetchRemarkSuggestions}
            />

            <InputElement
              id="amount"
              name="amount"
              type="number"
              label={t('uiLabel.Amount (Tk.)')}
              placeholder={t('uiLabel.Enter Amount')}
              className={FIELD_HEIGHT}
              value={form.amount}
              onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
            />

            <InputElement
              id="note"
              name="note"
              label={t('uiLabel.Voucher Note')}
              placeholder={t('moduleUi2.reAVoucher.optionalVoucherNote')}
              className={FIELD_HEIGHT}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
              {/* One button, two jobs — it has to say which it is about to do,
                  or a correction silently becomes a duplicate line. */}
              <ButtonLoading
                id="add_new_button"
                name="add_new_button"
                onClick={handleAdd}
                label={editingRowKey ? t('uiLabel.Save Line') : t('uiLabel.Add New')}
                className="mr-0 whitespace-nowrap text-center"
                icon={
                  editingRowKey ? (
                    <FiEdit2 className="mr-2 h-6 text-lg text-white" />
                  ) : (
                    <FiPlus className="mr-2 h-6 text-lg text-white" />
                  )
                }
              />
              {editingRowKey ? (
                <ButtonLoading
                  onClick={handleCancelRowEdit}
                  label={t('uiLabel.Cancel')}
                  className="mr-0 whitespace-nowrap text-center"
                  icon={<FiX className="mr-2 h-6 text-lg" />}
                />
              ) : (
                <ButtonLoading
                  disabled={saving}
                  onClick={handleSave}
                  buttonLoading={saving}
                  label={saving ? t('uiLabel.Saving...') : editing ? t('uiLabel.Update') : t('uiLabel.Save')}
                  className="mr-0 whitespace-nowrap text-center"
                  icon={<FiSave className="mr-2 h-6 text-lg" />}
                />
              )}
              <ButtonLoading
                onClick={() => navigate('/dashboard')}
                label={t('uiLabel.Home')}
                className="mr-0 whitespace-nowrap p-2 text-center"
                icon={<FiHome className="mr-2 text-lg h-6" />}
              />
            </div>
          </div>
        </div>

        {/* The two columns only exist from lg up. Spanning two of them below
            that makes the grid invent a second column, and the table comes out
            wider than the form it belongs to. */}
        <div className="overflow-x-auto lg:col-span-2 lg:mt-6">
          <table className="min-w-[680px] w-full text-left text-sm text-gray-500 rtl:text-right dark:text-gray-400">
            <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-700 dark:text-gray-200">
              <tr>
                <th scope="col" className="px-2 py-2">{t('uiLabel.Description')}</th>
                <th scope="col" className="px-2 py-2">{t('uiLabel.Remarks')}</th>
                <th scope="col" className="px-2 py-2">{t('uiLabel.Project / Building')}</th>
                <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Amount')}</th>
                <th scope="col" className="w-16 px-2 py-2 text-center">{t('uiLabel.Action')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.key}
                  // The line being corrected stays in place and is marked, so
                  // the voucher on screen is still the whole voucher.
                  className={
                    `border-b ${TABLE_LINE} ` +
                    (editingRowKey === row.key
                      ? 'bg-blue-50 dark:bg-blue-950'
                      : TABLE_BODY)
                  }
                >
                  <td className="px-2 py-2 font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                    {row.accountName}
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                    {row.remarks}
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                    {row.isIncome ? row.projectName || t('moduleUi2.reAVoucher.branchIncome') : t('moduleUi2.reAVoucher.notTracked')}
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {row.isIncome && row.projectId
                        ? row.buildingName || t('uiLabel.Whole project')
                        : ''}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                    {thousandSeparator(Number(row.amount))}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center justify-center gap-3">
                      <Button
                        type="button"
                        aria-label={t('uiLabel.Edit line')}
                        title={t('uiLabel.Edit this line')}
                        onClick={() => handleEditRow(row.key)}
                        className={iconButtonQuiet('edit')}
                      >
                        <FiEdit2 />
                      </Button>
                      <Button
                        type="button"
                        aria-label={t('uiLabel.Remove line')}
                        title={t('uiLabel.Remove this line')}
                        onClick={() => handleRemove(row.key)}
                        className={iconButtonQuiet('danger')}
                      >
                        <FiTrash2 />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={TABLE_FOOT}>
                <td className="px-2 py-2" colSpan={3}>
                  {t('uiLabel.Receipt Total')}
                </td>
                <td className="px-2 py-2 text-right">{thousandSeparator(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
};

export default ProjectIncome;
