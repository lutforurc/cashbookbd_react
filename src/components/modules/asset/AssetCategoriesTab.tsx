import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
import { useCallback, useEffect, useState } from 'react';
import { useAssetTabActive, useAssetTabLoaded } from './assetTabActive';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiArrowLeft, FiPlus, FiTrash2 } from 'react-icons/fi';

import ActionButtons from '../../utils/fields/ActionButton';
import Table from '../../utils/others/Table';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import { API_ASSET_CATEGORY_URL } from '../../services/apiRoutes';
import AssetCategoryForm from './AssetCategoryForm';

/**
 * What kinds of thing this company owns, how fast each wears out, and where its
 * money lives.
 *
 * ⚠️ THE RATE BELONGS TO THE CLASS, not to the thing. "Vehicles at 20%" is one
 * decision applied to every lorry; typed onto each lorry it would be typed
 * wrongly on one of them, and nobody would find out until the year-end schedule
 * failed to foot.
 *
 * ⚠️ THE FOUR HEADS ARE PICKED FROM THIS COMPANY'S OWN CHART, and each list is
 * filtered to the half of the accounts it belongs in — the cost and the
 * accumulated depreciation to the balance sheet, the yearly charge to the profit
 * and loss. "Depreciation" is a word that appears in both halves, and the two
 * pointed the wrong way round would run the books backwards with nothing on
 * screen looking odd.
 *
 * ⚠️ A HEAD LEFT UNPICKED IS MADE BY THE SERVER ON SAVE, so a new category can be
 * nothing but a name and a rate. The row still reports a missing head, because
 * making one can fail (a same-named head on the other side) — and that is better
 * discovered here than in June when the run refuses.
 *
 * The boxes themselves are in AssetCategoryForm — this reads the list, saves a
 * category and removes one, and holds the draft while it is being typed. The
 * same split AssetRegisterTab already makes with AssetCarePanel.
 */

const blank = () => ({
  name: '',
  code: '',
  rate: '',
  residual_value: 1,
  asset_coa4_id: '',
  accum_dep_coa4_id: '',
  dep_expense_coa4_id: '',
  disposal_coa4_id: '',
  notes: '',
  sort_order: 50,
});

const percent = (value: any) => `${Number(value ?? 0)}%`;

/** A saved row as a draft. One place, so opening an edit cannot drift. */
const draftOf = (one: any) => ({
  id: one.id,
  name: one.name,
  code: one.code ?? '',
  rate: one.rate,
  residual_value: one.residual_value,
  asset_coa4_id: one.asset_coa4_id ?? '',
  accum_dep_coa4_id: one.accum_dep_coa4_id ?? '',
  dep_expense_coa4_id: one.dep_expense_coa4_id ?? '',
  disposal_coa4_id: one.disposal_coa4_id ?? '',
  notes: one.notes ?? '',
  sort_order: one.sort_order,
});

const AssetCategoriesTab = () => {
  const { t } = useTranslation();
  // False while this tab sits behind another one -- see assetTabActive.
  const active = useAssetTabActive();

  const [rows, setRows] = useState<any[]>([]);
  const [balanceSheetHeads, setBalanceSheetHeads] = useState<any[]>([]);
  const [expenseHeads, setExpenseHeads] = useState<any[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  // Tells the screen this tab has something to show -- see assetTabActive.
  useAssetTabLoaded(loading);
  // ⚠️ THE FULL-PAGE SPINNER IS FOR THE FIRST READ ONLY. It used to come up
  // whenever a read was running over an EMPTY list -- so a tab with nothing
  // in it threw its whole page away for a spinner on every return, and the
  // fade-in played over a page that then vanished and came back.
  const [firstRead, setFirstRead] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<any>(null);

  /**
   * ⚠️ THE FORM IS A PAGE OF ITS OWN, and the address says which. `?form=new`
   * is a new category, `?form=12` is that one being edited, and nothing at all
   * is the list. The two are never on screen together: a form and the rows it
   * is about, stacked, is a screen where somebody edits one row while looking
   * at another.
   *
   * In the address rather than in a piece of state for the reason AssetSetup
   * already puts its tab there — a reload comes back to the same place, the
   * browser's Back button means what it looks like it means, and a link can be
   * sent to somebody.
   */
  const [params, setParams] = useSearchParams();
  const asked = active ? params.get('form') : null;

  const openForm = (id?: any) => {
    const at = new URLSearchParams(params);
    at.set('form', id ? String(id) : 'new');
    // Pushed, so Back from the form returns to the list.
    setParams(at);
  };

  const closeForm = () => {
    const at = new URLSearchParams(params);
    at.delete('form');
    // Replaced, so pressing Back after closing does not reopen the form.
    setParams(at, { replace: true });
  };

  /**
   * The draft follows the address.
   *
   * ⚠️ It reads the rows, so it reruns when they reload — and it must not
   * throw away what somebody is typing when that happens. Hence the guards:
   * a draft already open for this id, or a new one already started, is left
   * exactly as it is.
   */
  useEffect(() => {
    if (!asked) {
      setForm(null);
      return;
    }

    if (asked === 'new') {
      setForm((current: any) => (current && !current.id ? current : blank()));
      return;
    }

    setForm((current: any) => {
      if (current && String(current.id) === asked) return current;

      const one = rows.find((row: any) => String(row.id) === asked);

      return one ? draftOf(one) : current;
    });
  }, [asked, rows]);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_ASSET_CATEGORY_URL);
      const data = res?.data?.data?.data ?? res?.data?.data ?? {};

      setRows(data.rows ?? []);
      setBalanceSheetHeads(data.balance_sheet_heads ?? []);
      setExpenseHeads(data.expense_heads ?? []);
      setNote(data.note ?? '');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetCategory.readFailed'));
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

  const save = async () => {
    if (!form?.name?.trim()) {
      toast.error(t('stockUi.assetCategory.needsName'));
      return;
    }

    if (form?.rate === '' || form?.rate === null) {
      toast.error(t('stockUi.assetCategory.needsRate'));
      return;
    }

    setSaving(true);

    try {
      const res = await httpService.post(`${API_ASSET_CATEGORY_URL}/store`, {
        id: form.id ?? null,
        name: form.name,
        code: form.code || null,
        rate: form.rate,
        residual_value: form.residual_value === '' ? 1 : form.residual_value,
        asset_coa4_id: form.asset_coa4_id || null,
        accum_dep_coa4_id: form.accum_dep_coa4_id || null,
        dep_expense_coa4_id: form.dep_expense_coa4_id || null,
        disposal_coa4_id: form.disposal_coa4_id || null,
        notes: form.notes || null,
        sort_order: form.sort_order,
      });

      // Shown for longer than the usual toast: where years have already been
      // charged the server says so in a sentence, and that sentence is the
      // answer to the question somebody editing a rate is really asking.
      toast.success(res?.data?.message || t('uiLabel.Saved'), { autoClose: 6000 });
      // Back to the list, which is also what clears the draft — the effect
      // above follows the address rather than the other way round.
      closeForm();
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetCategory.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: any) => {
    setSaving(true);

    try {
      const res = await httpService.post(`${API_ASSET_CATEGORY_URL}/delete/${row.id}`, {});
      toast.success(res?.data?.message || t('stockUi.assetCategory.removed'));
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetCategory.removeFailed'));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: t('uiLabel.Category'),
      render: (row: any) => (
        <div>
          <div className="text-[rgb(var(--c-text))]">{row.name}</div>
          {row.notes ? (
            <div className="text-xs text-gray-500 dark:text-gray-400">{row.notes}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      // Reducing balance: a percentage of what the thing is still worth, said
      // beside the figure so nobody reads it as a share of the cost.
      render: (row: any) => (
        <div>
          <div className="text-[rgb(var(--c-text))]">{percent(row.rate)}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">{t('stockUi.assetCategory.ofWorth')}</div>
        </div>
      ),
    },
    {
      key: 'residual_value',
      header: t('stockUi.assetCategory.colStopsAt'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => Number(row.residual_value ?? 0).toFixed(2),
    },
    {
      key: 'asset_head_name',
      header: t('stockUi.assetCategory.colHeads'),
      render: (row: any) =>
        row.ready_to_post ? (
          <div className="text-xs leading-snug">
            <div className="text-[rgb(var(--c-text))]">{row.asset_head_name}</div>
            <div className="text-gray-500 dark:text-gray-400">
              {t('stockUi.assetCategory.less', { name: row.accum_dep_head_name })}
            </div>
            <div className="text-gray-500 dark:text-gray-400">
              {t('stockUi.assetCategory.chargedTo', { name: row.expense_head_name })}
            </div>
            {/* ⚠️ The fourth head is only needed to SELL, so its absence is
                said quietly rather than as a fault: a category that cannot be
                disposed of is perfectly able to be depreciated, and confusing
                the two sends somebody hunting for a problem that is not there. */}
            {row.ready_to_dispose ? (
              <div className="text-gray-500 dark:text-gray-400">
                {t('stockUi.assetCategory.soldThrough', { name: row.disposal_head_name })}
              </div>
            ) : (
              <div className="text-amber-700 dark:text-amber-300">
                {t('stockUi.assetCategory.noDisposalHead')}
              </div>
            )}
          </div>
        ) : (
          // ⚠️ Said here rather than left for June. A category with no heads
          // cannot be depreciated, and finding that out on the day the year is
          // being closed is finding out too late.
          <span
            className="text-xs text-amber-700 dark:text-amber-300"
            title={t('stockUi.assetCategory.notSetTip')}
          >
            {t('stockUi.assetCategory.notSet')}
          </span>
        ),
    },
    {
      key: 'asset_count',
      header: t('stockUi.assetCategory.colAssets'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => row.asset_count ?? 0,
    },
    {
      key: 'actions',
      header: t('uiLabel.Action'),
      headerClass: 'w-28 text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-2">
          <ActionButtons
            row={row}
            showEdit
            handleEdit={(one: any) => openForm(one.id)}
          />

          {/* Only where nothing is filed under it. A category holding assets
              is switched off, not removed -- the rate its schedule was worked
              out from lives here. */}
          {!row.asset_count ? (
            <button
              type="button"
              onClick={() => remove(row)}
              aria-label={t('stockUi.assetCategory.removeAria')}
              title={t('stockUi.assetCategory.removeTip')}
              className={`${ICON_BUTTON_QUIET} h-5 w-5 cursor-pointer p-0!`}
            >
              <FiTrash2 className="text-lg text-red-600" />
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  if (loading && firstRead) return <Loader />;

  /*
   * THE FORM PAGE. One thing on it, and a way back.
   *
   * ⚠️ An id that is not in the list reaches here as a mislaid link — a
   * category somebody has since removed, or a number typed by hand. It is said
   * plainly rather than opening a blank form, which would look like a new
   * category and save as one.
   */
  if (asked) {
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[rgb(var(--c-text))]">
            {asked === 'new' ? t('stockUi.assetCategory.newTitle') : t('stockUi.assetCategory.editingTitle', { name: form?.name || t('stockUi.assetCategory.aCategory') })}
          </h3>
          <ButtonLoading onClick={closeForm} label={t('stockUi.assetCategory.backToList')} icon={<FiArrowLeft size={16} />} />
        </div>

        {note ? (
          <p className="mb-3 rounded border border-[rgb(var(--c-border))] p-2.5 text-xs leading-snug text-gray-600 dark:text-gray-300">
            {note}
          </p>
        ) : null}

        {form ? (
          <AssetCategoryForm
            form={form}
            onChange={setForm}
            onSave={save}
            saving={saving}
            balanceSheetHeads={balanceSheetHeads}
            expenseHeads={expenseHeads}
          />
        ) : (
          <p className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
            {t('stockUi.assetCategory.notFound')}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      {note ? (
        <p className="mb-3 rounded border border-[rgb(var(--c-border))] p-2.5 text-xs leading-snug text-gray-600 dark:text-gray-300">
          {note}
        </p>
      ) : null}

      <div className="mb-2">
        <ButtonLoading
          onClick={() => openForm()}
          label={t('stockUi.assetCategory.addCategory')}
          icon={<FiPlus size={16} />}
        />
      </div>

      <Table
        columns={columns}
        data={rows}
        noDataMessage={t('stockUi.assetCategory.empty')}
      />
    </div>
  );
};

export default AssetCategoriesTab;
