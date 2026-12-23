import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import { TABLE_BODY, TABLE_FOOT, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_HEIGHT, FIELD_SELECT, FIELD_SIZE } from '../../../../theme/fieldStyles';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import { toast } from 'react-toastify';
import { FiEdit2, FiHome, FiPlus, FiSave, FiSearch, FiTrash2, FiX } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import InputOnly from '../../../utils/fields/InputOnly';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import RemarkAutocomplete from '../../../utils/fields/RemarkAutocomplete';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import OrderDropdown from '../../../utils/utils-functions/OrderDropdown';
import CategoryDropdown from '../../../utils/utils-functions/CategoryDropdown';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import {
  API_PROJECT_EXPENSE_ACCOUNTS_DDL_URL,
  API_PROJECT_EXPENSE_BUILDINGS_DDL_URL,
  API_PROJECT_EXPENSE_EDIT_URL,
  API_PROJECT_EXPENSE_PROJECTS_DDL_URL,
  API_PROJECT_EXPENSE_REMARKS_SUGGESTIONS_URL,
  API_PROJECT_EXPENSE_STORE_URL,
  API_PROJECT_EXPENSE_UPDATE_URL,
  API_COAL3_ID_BY_L4_URL,
  API_TILES_PREVIOUS_BALANCE_URL,
} from '../../../services/apiRoutes';
import { Select } from '../../../utils/fields/FormControls';

interface Option {
  value: number | string;
  label: string;
}

interface AccountOption extends Option {
  label_2?: string;
  is_expense?: boolean | number;
}

interface ExpenseRow {
  key: string;
  account: number | '';
  accountName: string;
  remarks: string;
  amount: string;
  projectId: number | '';
  projectName: string;
  buildingId: number | '';
  buildingName: string;
  isExpense: boolean;
}

const emptyRow = (): Omit<ExpenseRow, 'key'> => ({
  account: '',
  accountName: '',
  remarks: '',
  amount: '',
  projectId: '',
  projectName: '',
  buildingId: '',
  buildingName: '',
  isExpense: false,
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
 * The cash-payment screen used by real-estate branches.
 *
 * Every row is an ordinary cash-payment line. Expense rows may additionally
 * carry a project and building; without a project they remain branch expenses,
 * while non-expense rows are saved without project tracking.
 *
 * Building is deliberately optional. A cost the whole project carries -- land,
 * the boundary wall, approval fees -- belongs to no single building, and the
 * reports spread those across the buildings rather than pretending they were
 * one building's.
 */
/**
 * `bank`: the Bank Expense tab -- the same form, paid out of a bank picked at
 * the top, saved as a Bank Payment. The Cash Expense tab has no bank box.
 */
const ProjectExpense = ({ bank = false }: { bank?: boolean }) => {
  const navigate = useNavigate();
  const { t } = useTranslation('common');
  // Bank accounts (level-3 id 2), the list Bank Payment offers. Empty = cash.
  const [banks, setBanks] = useState<{ id: number; name: string }[]>([]);
  useEffect(() => {
    httpService
      .get(`${API_COAL3_ID_BY_L4_URL}2`)
      .then((res) => {
        // The list itself, as the coal3 slice stores it for Bank Payment.
        const list = res?.data?.data?.data;
        setBanks(Array.isArray(list) ? list : []);
      })
      .catch(() => setBanks([]));
  }, []);
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState<Option[]>([]);
  const [projectsAsked, setProjectsAsked] = useState(false);
  const [buildings, setBuildings] = useState<Option[]>([]);

  const [form, setForm] = useState(emptyRow());
  const [rows, setRows] = useState<ExpenseRow[]>([]);

  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  // Set once a voucher has been pulled up for editing; cleared on save.
  const [editing, setEditing] = useState<{ mtmId: string; vrNo: string } | null>(null);
  // What the voucher was paid out of. A voucher raised here is always cash,
  // but one opened from the untagged-expense report may have come from a bank,
  // and saving must not quietly turn it into a cash payment.
  const [paidFrom, setPaidFrom] = useState<{ id: number | null; name: string }>({
    id: null,
    name: '',
  });
  const isBank = Boolean(paidFrom.id) && banks.some((b) => Number(b.id) === Number(paidFrom.id));
  // Which line of the table is currently open in the form, if any. Distinct
  // from `editing` above, which is about the whole voucher.
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [note, setNote] = useState('');
  // Branch Setup -> "Cash Payment Discount?": shows the party's Previous Balance.
  const showPartyBalance = Boolean(
    useSelector((state: any) => state.settings?.data?.branch?.cash_payment_discount)
  );
  const [previousBalance, setPreviousBalance] = useState(0);
  const [discount, setDiscount] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Option | null>(null);

  const total = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0),
    [rows],
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const projectRes = await httpService.get(API_PROJECT_EXPENSE_PROJECTS_DDL_URL);

      if (cancelled) return;

      setProjects(payloadOf(projectRes) || []);
    };

    load()
      .catch(() => {
        // The interceptor has already said what went wrong.
      })
      .finally(() => {
        if (!cancelled) setProjectsAsked(true);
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
      const response = await httpService.get(API_PROJECT_EXPENSE_BUILDINGS_DDL_URL, {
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
   * Opened from the untagged-expense report with a voucher to fix.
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
        const response = await httpService.get(API_PROJECT_EXPENSE_BUILDINGS_DDL_URL, {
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
    const response = await httpService.get(API_PROJECT_EXPENSE_ACCOUNTS_DDL_URL, {
      params: { search: inputValue },
    });

    return payloadOf(response) || [];
  };

  const fetchRemarkSuggestions = useCallback(async (query: string): Promise<string[]> => {
    const response = await httpService.get(API_PROJECT_EXPENSE_REMARKS_SUGGESTIONS_URL, {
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
    const isExpense = Boolean(Number(selected?.is_expense || 0));

    setForm((prev) => ({
      ...prev,
      account: selected ? Number(selected.value) : '',
      accountName: selected?.label || '',
      isExpense,
      // Project and building stay picked even for a non-expense line, so the
      // next expense line still has them; handleAdd drops them from the row.
    }));

    setPreviousBalance(0);
    if (selected && showPartyBalance) {
      // Signed as the ledger signs it: a party we owe reads negative.
      httpService
        .get(API_TILES_PREVIOUS_BALANCE_URL, { params: { account: selected.value, allow_negative: 1 } })
        .then((res) => setPreviousBalance(Number(res?.data?.data?.data?.balance ?? 0)))
        .catch(() => setPreviousBalance(0));
    }

    if (selected) {
      focusField(isExpense ? 'project_id' : 'remarks');
    }
  };

  const handleOrderSelect = (selected: Option | null) => {
    setSelectedOrder(selected);

    if (selected) {
      focusField('account');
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

    // A non-expense line is never project-tracked, whatever the form still shows.
    const line = form.isExpense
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
      isExpense: false,
      remarks: '',
      amount: '',
    }));

    document.getElementById('account')?.focus();
  };

  /**
   * Take a line back into the form to be corrected.
   *
   * The row stays in the table while it is being edited, greyed, so the voucher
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
      isExpense: false,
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
    setDiscount('');
    setPreviousBalance(0);
    setSelectedOrder(null);
    // The bank tab keeps its bank for the next voucher, as it keeps the site.
    if (!bank) setPaidFrom({ id: null, name: '' });
    // Project and building outlive the voucher, as they outlive each line: the
    // next voucher is nearly always for the same site.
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
    purchaseOrderNumber: selectedOrder?.value || null,
    // Sent back exactly as it came, so a bank payment stays a bank payment.
    paid_from: paidFrom.id,
    // Voucher-level; the server refuses it unless the branch has it switched on.
    // Tagged to the site picked on the form so the project cost report nets it.
    discount: showPartyBalance ? Number(discount) || 0 : 0,
    discount_project_id: Number(form.projectId) || null,
    discount_building_id: Number(form.buildingId) || null,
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
    if (bank && !isBank) {
      toast.error(t('projectExpense.pickBank'));
      return;
    }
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
        ? await httpService.post(API_PROJECT_EXPENSE_UPDATE_URL, {
            ...payload(),
            mtm_id: editing.mtmId,
          })
        : await httpService.post(API_PROJECT_EXPENSE_STORE_URL, payload());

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
      const response = await httpService.post(API_PROJECT_EXPENSE_EDIT_URL, { vr_no: vrNo });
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
          isExpense: Boolean(row.is_expense),
        })),
      );

      setEditingRowKey(null);
      setNote(data?.note || '');
      setDiscount(Number(data?.discount) > 0 ? String(data.discount) : '');
      setSelectedOrder(
        data?.purchase_order_number
          ? {
              value: data.purchase_order_number,
              label: data.purchase_order_text || String(data.purchase_order_number),
            }
          : null,
      );
      setPaidFrom({ id: data?.paid_from ?? null, name: data?.paid_from_name || '' });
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

  // Opened by a report's Edit. Waits for the projects, as above, for their names.
  useVoucherAutoEditSearch({
    setSearch,
    triggerSearch: handleSearch,
    enabled: projectsAsked,
  });

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={bank ? t('uiLabel.Bank Payment') : t('uiLabel.Cash Payment')} screen="cash-payment.project-expense" />
      </div>



      {/* Worth saying out loud, because the form has no field for it and the
          voucher would otherwise look like a cash payment on screen. */}
      {!bank && editing && paidFrom.id && paidFrom.id !== CASH_COA4_ID ? (
        <p className="mb-3 text-center text-sm text-amber-600 dark:text-amber-400">
          {t('moduleUi2.reAVoucher.paidFromNotCash', { name: paidFrom.name })}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-2">
        <div className="col-span-1">
          <div className="grid grid-cols-1 gap-y-1">
            {/* Bank Expense only. On Cash Payment a report's Edit opens the voucher. */}
            {bank && (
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
                        search.trim() ? handleSearch() : focusField('purchaseOrderNumber');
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
            )}

            {bank && (<div>
              <label htmlFor="paid_from">{t('projectExpense.paidFrom')}</label>
              {/* The same dropdown and list Bank Payment shows. */}
              <CategoryDropdown
                ariaLabel={t('projectExpense.paidFrom')}
                className="w-full font-medium text-sm"
                categoryDdl={[{ id: '', name: t('projectExpense.pickBank') }, ...banks]}
                value={paidFrom.id && paidFrom.id !== CASH_COA4_ID ? String(paidFrom.id) : null}
                onChange={(option: any) =>
                  setPaidFrom({ id: Number(option?.value) || null, name: option?.label || '' })
                }
              />
            </div>)}

            <div>
              <label htmlFor="purchaseOrderNumber">{t('uiLabel.Select Order (Optional)')}</label>
              <OrderDropdown
                id="purchaseOrderNumber"
                name="purchaseOrderNumber"
                onSelect={handleOrderSelect}
                value={selectedOrder}
                defaultValue={selectedOrder}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    focusField('account');
                  }
                }}
              />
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
              {showPartyBalance && previousBalance !== 0 ? (
                <div className="mt-1 flex items-center justify-between border border-[rgb(var(--c-border-strong))] px-2 py-1 text-sm">
                  <span>{t('uiLabel.Previous Balance')}</span>
                  <span className="font-semibold">{thousandSeparator(previousBalance)}</span>
                </div>
              ) : null}
            </div>

            <div>
              <label htmlFor="project_id">{t('moduleUi2.reAVoucher.selectProjectOptional')}</label>
              <Select
                id="project_id"
                name="project_id"
                className={SELECT_CLASS}
                value={form.projectId}
                // Open while no account is picked, so the site carried over from
                // the last voucher can be changed before the next line.
                disabled={Boolean(form.account) && !form.isExpense}
                onChange={(e) => handleProjectChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    focusField(form.projectId ? 'building_id' : 'remarks');
                  }
                }}
              >
                <option value="">{t('uiLabel.Branch expense (no project)')}</option>
                {projects.map((project) => (
                  <option key={project.value} value={project.value}>
                    {project.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="building_id">{t('moduleUi2.reAVoucher.selectBuilding')}</label>
              <Select
                id="building_id"
                name="building_id"
                className={SELECT_CLASS}
                value={form.buildingId}
                disabled={(Boolean(form.account) && !form.isExpense) || !form.projectId}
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
              </Select>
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

            {showPartyBalance ? (
              <>
                <InputElement
                  id="discount"
                  name="discount"
                  label={t('uiLabel.Discount (Tk.)')}
                  placeholder={t('trxUi.enterDiscount')}
                  className={FIELD_HEIGHT}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
                {previousBalance !== 0 ? (
                  <div className="text-xs">
                    {t('invoiceUi2.currentBalancePlus')}{' '}
                    {thousandSeparator(previousBalance)} + {thousandSeparator(total)} +{' '}
                    {thousandSeparator(Number(discount) || 0)} ={' '}
                    <span className="font-semibold">
                      {thousandSeparator(previousBalance + total + (Number(discount) || 0))}
                    </span>
                  </div>
                ) : null}
              </>
            ) : (
              <InputElement
                id="note"
                name="note"
                label={t('uiLabel.Voucher Note')}
                placeholder={t('moduleUi2.reAVoucher.optionalVoucherNote')}
                className={FIELD_HEIGHT}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}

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
                    {row.isExpense ? row.projectName || t('moduleUi2.reAVoucher.branchExpense') : t('moduleUi2.reAVoucher.notTracked')}
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {row.isExpense && row.projectId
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
                  {t('uiLabel.Payment Total')}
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

export default ProjectExpense;
