import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAssetTabActive, useAssetTabLoaded } from './assetTabActive';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiEdit2, FiPlus, FiX } from 'react-icons/fi';

import Table from '../../utils/others/Table';
import Loader from '../../../common/Loader';
import InputElement from '../../utils/fields/InputElement';
import SearchInput from '../../utils/fields/SearchInput';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { matchesWords } from '../../utils/utils-functions/searchText';

import httpService from '../../services/httpService';
import { API_ASSET_ITEM_URL } from '../../services/apiRoutes';
import { fetchProductUnitDdl } from '../product/unit/unitSlice';

/**
 * The short list a purchase is picked from -- chairs, beds, laptops, a van.
 *
 * ⚠️ AN ITEM IS NEITHER STOCK NOR AN ASSET. Stock lives under products, with
 * quantities and FIFO layers; an asset is one physical thing and gets its own
 * register row the day it is bought. This screen maintains only what a clerk
 * searches for, and the one thing it must get right is the CATEGORY: the
 * category nominates the ledger head (`asset_coa4_id`) that a purchase line
 * debits, so an item without one cannot be bought.
 *
 * ⚠️ OR AN EXPENSE ITEM -- meat, oil, soap. It names an Expense head (Food
 * Management, Washing & Cleaning) instead of a category; buying it charges that
 * head the same day, and it is never stock and never on the register.
 *
 * ⚠️ THE LAST RATE IS A MEMORY, NOT A PRICE. It is what was paid the last time
 * this item was bought, offered as a starting figure on the purchase screen.
 * Nothing values anything from it, and leaving it at nought is honest for an
 * item nobody has bought yet.
 *
 * ⚠️ REMOVING SWITCHES THE ITEM OFF. Old register rows and purchase lines
 * already carry its name, so nothing breaks -- but a catalogue that accumulates
 * deleted rows teaches nobody anything, and a switched-off row simply stops
 * being offered.
 */

const blank = () => ({
  id: null as number | null,
  name: '',
  kind: 'asset',
  category_id: '',
  expense_coa4_id: '',
  code: '',
  unit_id: '',
  last_rate: '',
  status: '1',
});

const draftOf = (row: any) => ({
  id: row.id,
  name: row.name,
  kind: row.kind ?? 'asset',
  category_id: String(row.category_id ?? ''),
  expense_coa4_id: row.expense_coa4_id ? String(row.expense_coa4_id) : '',
  code: row.code ?? '',
  unit_id: row.unit_id ? String(row.unit_id) : '',
  last_rate: String(row.last_rate ?? ''),
  status: String(row.status ?? 1),
});

const AssetItemsTab = () => {
  const { t } = useTranslation();
  // False while this tab sits behind another one -- see assetTabActive.
  const active = useAssetTabActive();

  const dispatch = useDispatch<any>();
  // The same unit list a product is measured in -- a chair measured in "pcs"
  // and a pencil measured in "pcs" should be the same row, not two words.
  const unitDdl = useSelector((state: any) => state.productUnit?.unitDdl) || [];

  const unitOptions = useMemo(
    () => [
      { id: '', name: t('stockUi.assetItems.selectUnit') },
      ...(Array.isArray(unitDdl)
        ? unitDdl.map((u: any) => ({ id: u.id ?? u.value, name: u.name ?? u.label }))
        : []),
    ],
    [unitDdl, t],
  );

  const [rows, setRows] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [expenseHeads, setExpenseHeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // Tells the screen this tab has something to show -- see assetTabActive.
  useAssetTabLoaded(loading);
  // ⚠️ THE FULL-PAGE SPINNER IS FOR THE FIRST READ ONLY. It used to come up
  // whenever a read was running over an EMPTY list -- so a tab with nothing
  // in it threw its whole page away for a spinner on every return, and the
  // fade-in played over a page that then vanished and came back.
  const [firstRead, setFirstRead] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ReturnType<typeof blank> | null>(null);

  // Filters work on the list already loaded -- the catalogue is a few dozen
  // rows, and a round trip per keystroke would buy nothing.
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [headFilter, setHeadFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Only the heads some item of the chosen kind actually lands on.
  const headOptions = useMemo(
    () => [
      { id: '', name: t('stockUi.assetItems.allHeads') },
      ...Array.from(
        new Set(
          rows
            .filter((row) => !kindFilter || (row.kind ?? 'asset') === kindFilter)
            .map((row) => row.head_name)
            .filter(Boolean),
        ),
      )
        .sort()
        .map((name) => ({ id: name, name })),
    ],
    [rows, kindFilter, t],
  );

  const filteredRows = useMemo(() => {
    return rows.filter(
      (row) =>
        matchesWords(`${row.name ?? ''} ${row.code ?? ''}`, search) &&
        (!kindFilter || (row.kind ?? 'asset') === kindFilter) &&
        (!headFilter || row.head_name === headFilter) &&
        (statusFilter === '' || String(row.status) === statusFilter),
    );
  }, [rows, search, kindFilter, headFilter, statusFilter]);

  const filtering = Boolean(search.trim() || kindFilter || headFilter || statusFilter);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_ASSET_ITEM_URL);
      const data = res?.data?.data?.data ?? res?.data?.data ?? {};

      setRows(data.rows ?? []);
      setCategories(data.categories ?? []);
      setExpenseHeads(data.expense_heads ?? []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetItems.loadFailed'));
    } finally {
      setLoading(false);
      setFirstRead(false);
    }
  }, [t]);

  useEffect(() => {
    // Not while hidden, and again on every return to the front: the tab
    // stays mounted, and another tab may have changed what it shows.
    if (active) load();
  }, [load, active]);

  useEffect(() => {
    dispatch(fetchProductUnitDdl(''));
  }, [dispatch]);

  const save = async () => {
    if (!form?.name?.trim()) {
      toast.error(t('stockUi.assetItems.nameRequired'));
      return;
    }

    const isExpense = form.kind === 'expense';

    if (!isExpense && !form?.category_id) {
      toast.error(t('stockUi.assetItems.categoryRequired'));
      return;
    }

    if (isExpense && !form?.expense_coa4_id) {
      toast.error(t('stockUi.assetItems.expenseHeadRequired'));
      return;
    }

    setSaving(true);

    try {
      const res = await httpService.post(`${API_ASSET_ITEM_URL}/store`, {
        id: form.id ?? null,
        name: form.name,
        kind: form.kind,
        category_id: isExpense ? null : Number(form.category_id),
        expense_coa4_id: isExpense ? Number(form.expense_coa4_id) : null,
        code: form.code || null,
        unit_id: form.unit_id ? Number(form.unit_id) : null,
        last_rate: form.last_rate === '' ? 0 : Number(form.last_rate),
        status: Number(form.status),
      });

      toast.success(res?.data?.message || t('uiLabel.Saved'));
      setForm(null);
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetItems.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const switchOff = async (row: any) => {
    setSaving(true);

    try {
      const res = await httpService.post(`${API_ASSET_ITEM_URL}/delete/${row.id}`, {});
      toast.success(res?.data?.message || t('stockUi.assetItems.switchedOff'));
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetItems.switchOffFailed'));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: t('uiLabel.Item'),
      render: (row: any) => (
        <div>
          <div className="text-[rgb(var(--c-text))]">{row.name}</div>
          {row.code ? (
            <div className="text-xs text-gray-500 dark:text-gray-400">{row.code}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'category_name',
      header: t('uiLabel.Category'),
      // ⚠️ The head is not decoration: it is the account a purchase of this
      // item will debit, and seeing it here is how a mis-filed category gets
      // noticed before the voucher is written.
      render: (row: any) => (
        <div>
          <div className="text-[rgb(var(--c-text))]">
            {row.kind === 'expense' ? t('uiLabel.Expense') : (row.category_name ?? '—')}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {row.head_name ?? t('stockUi.assetItems.noHeadNominated')}
          </div>
        </div>
      ),
    },
    {
      key: 'unit',
      header: t('uiLabel.Unit'),
      render: (row: any) => row.unit || '—',
    },
    {
      key: 'last_rate',
      header: t('stockUi.assetItems.lastRate'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) =>
        Number(row.last_rate) > 0 ? thousandSeparator(Number(row.last_rate)) : '—',
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) =>
        Number(row.status) === 1 ? (
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {t('stockUi.assetItems.inUse')}
          </span>
        ) : (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {t('stockUi.assetItems.switchedOff')}
          </span>
        ),
    },
    {
      key: 'actions',
      header: t('uiLabel.Action'),
      headerClass: 'w-28 text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label={t('stockUi.assetItems.editItem')}
            title={t('stockUi.assetItems.changeThisItem')}
            onClick={() => setForm(draftOf(row))}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            <FiEdit2 size={15} />
          </button>

          {Number(row.status) === 1 ? (
            <button
              type="button"
              aria-label={t('stockUi.assetItems.switchItemOff')}
              title={t('stockUi.assetItems.switchOffHint')}
              onClick={() => switchOff(row)}
              className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              <FiX size={16} />
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  if (loading && firstRead) return <Loader />;

  return (
    <div>
      {form ? (
        <div className="mb-3 rounded border border-[rgb(var(--c-border))] p-3">
          <h3 className="mb-2 text-base font-semibold text-[rgb(var(--c-text))]">
            {form.id
              ? t('stockUi.assetItems.editingName', { name: form.name || t('stockUi.assetItems.anItem') })
              : t('stockUi.assetItems.newItem')}
          </h3>

          <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
            <div className="md:col-span-3">
              <InputElement
                id="itemName"
                name="itemName"
                label={`${t('uiLabel.Item Name')} *`}
                placeholder={t('stockUi.assetItems.itemNamePh')}
                value={form.name}
                onChange={(e: any) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <DropdownCommon
                id="itemKind"
                name="itemKind"
                label={`${t('uiLabel.Kind')} *`}
                data={[
                  { id: 'asset', name: t('uiLabel.Asset') },
                  { id: 'expense', name: t('uiLabel.Expense') },
                ]}
                value={form.kind}
                onChange={(e: any) => setForm({ ...form, kind: e.target.value })}
                description=""
              />
            </div>

            <div className="md:col-span-3">
              {form.kind === 'expense' ? (
                <DropdownCommon
                  id="itemExpenseHead"
                  name="itemExpenseHead"
                  label={`${t('stockUi.assetItems.expenseHead')} *`}
                  data={[
                    { id: '', name: t('stockUi.assetItems.selectExpenseHead') },
                    ...expenseHeads.map((one: any) => ({ id: one.id, name: one.name })),
                  ]}
                  value={form.expense_coa4_id}
                  onChange={(e: any) => setForm({ ...form, expense_coa4_id: e.target.value })}
                  description=""
                />
              ) : (
                <DropdownCommon
                  id="itemCategory"
                  name="itemCategory"
                  label={`${t('uiLabel.Category')} *`}
                  data={[
                    { id: '', name: t('stockUi.assetItems.selectCategory') },
                    ...categories.map((one: any) => ({ id: one.id, name: one.name })),
                  ]}
                  value={form.category_id}
                  onChange={(e: any) => setForm({ ...form, category_id: e.target.value })}
                  description=""
                />
              )}
            </div>

            <div className="md:col-span-2">
              <InputElement
                id="itemCode"
                name="itemCode"
                label={t('uiLabel.Code')}
                placeholder="CHR-01"
                value={form.code}
                onChange={(e: any) => setForm({ ...form, code: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <DropdownCommon
                id="itemUnit"
                name="itemUnit"
                label={t('uiLabel.Unit')}
                data={unitOptions}
                value={form.unit_id}
                onChange={(e: any) => setForm({ ...form, unit_id: e.target.value })}
                description=""
              />
            </div>

            <div className="md:col-span-2">
              <InputElement
                id="itemLastRate"
                name="itemLastRate"
                type="number"
                min={0}
                label={t('stockUi.assetItems.lastRateTk')}
                placeholder="0.00"
                value={form.last_rate}
                onChange={(e: any) => setForm({ ...form, last_rate: e.target.value })}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div className="w-40">
              <DropdownCommon
                id="itemStatus"
                name="itemStatus"
                label={t('uiLabel.Status')}
                data={[
                  { id: '1', name: t('stockUi.assetItems.inUse') },
                  { id: '0', name: t('stockUi.assetItems.switchedOff') },
                ]}
                value={form.status}
                onChange={(e: any) => setForm({ ...form, status: e.target.value })}
              />
            </div>

            <ButtonLoading
              onClick={save}
              buttonLoading={saving}
              label={form.id ? t('stockUi.assetItems.saveItem') : t('stockUi.assetItems.addItem')}
              icon={<FiPlus size={16} />}
            />
            <ButtonLoading
              onClick={() => setForm(null)}
              label={t('uiLabel.Cancel')}
              variant="ghost"
              className="border border-[rgb(var(--c-border))] px-3"
              icon={<FiX size={16} />}
            />
          </div>
        </div>
      ) : (
        <div className="mb-2">
          <ButtonLoading
            onClick={() => setForm(blank())}
            label={t('stockUi.assetItems.addAnItem')}
            icon={<FiPlus size={16} />}
          />
        </div>
      )}

      <div className="mb-2 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SearchInput
            id="itemSearch"
            label={t('uiLabel.Search')}
            placeholder={t('stockUi.assetItems.searchPh')}
            search={search}
            setSearchValue={setSearch}
            className="w-full"
          />
        </div>

        <div className="lg:col-span-2">
          <DropdownCommon
            id="itemKindFilter"
            name="itemKindFilter"
            label={t('uiLabel.Kind')}
            data={[
              { id: '', name: t('stockUi.assetItems.allKinds') },
              { id: 'asset', name: t('uiLabel.Asset') },
              { id: 'expense', name: t('uiLabel.Expense') },
            ]}
            value={kindFilter}
            onChange={(e: any) => {
              setKindFilter(e.target.value);
              // A head of the other kind would leave the list empty for no
              // reason the reader can see.
              setHeadFilter('');
            }}
            description=""
          />
        </div>

        <div className="lg:col-span-3">
          <DropdownCommon
            id="itemHeadFilter"
            name="itemHeadFilter"
            label={t('uiLabel.Head')}
            data={headOptions}
            value={headFilter}
            onChange={(e: any) => setHeadFilter(e.target.value)}
            description=""
          />
        </div>

        <div className="lg:col-span-2">
          <DropdownCommon
            id="itemStatusFilter"
            name="itemStatusFilter"
            label={t('uiLabel.Status')}
            data={[
              { id: '', name: t('uiLabel.All') },
              { id: '1', name: t('stockUi.assetItems.inUse') },
              { id: '0', name: t('stockUi.assetItems.switchedOff') },
            ]}
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value)}
            description=""
          />
        </div>

        <div className="text-sm text-gray-600 dark:text-gray-400 lg:col-span-1 lg:pb-2 lg:text-right">
          {filteredRows.length} / {rows.length}
        </div>
      </div>

      <Table
        columns={columns}
        data={filteredRows}
        perPage={10}
        noDataMessage={
          filtering
            ? t('stockUi.assetItems.noMatch')
            : t('stockUi.assetItems.noItemsYet')
        }
      />
    </div>
  );
};

export default AssetItemsTab;
