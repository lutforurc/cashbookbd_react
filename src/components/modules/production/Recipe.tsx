import { useEffect, useState } from 'react';
import { TAB_BAR, tabPill } from '../../utils/others/RouteTabs';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiBookOpen,
  FiClock,
  FiCopy,
  FiEdit2,
  FiList,
  FiPlus,
  FiRefreshCcw,
  FiSave,
  FiTrash2,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { formatDayMonthYear } from '../../utils/utils-functions/formatDate';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { hasPermission } from '../../utils/permissionChecker';
import {
  destroyProductionRecipe,
  getProductionRecipe,
  getProductionRecipes,
  newProductionRecipeVersion,
  saveProductionRecipe,
} from './productionRecipeSlice';
import { branchTodayIso } from './branchDate';
import { useOnTrxDateChange } from '../../utils/hooks/useTrxDateSync';

type Option = { value: string; label: string; label_5?: string };
type LineType = 'material' | 'packaging';

type Line = {
  id: number;
  productId: string;
  productName: string;
  unit: string;
  qty: string;
  lineType: LineType;
  note: string;
};

// The shared picker works in Date objects; the form and the API keep the ISO
// string, parsed in local time so a timezone west of UTC never shifts the day.
const dateFromIso = (value: string | null | undefined): Date | null => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

const isoFromDate = (date: Date | null): string => {
  if (!date) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const productOption = (id: string, name: string): Option | null =>
  id ? { value: id, label: name || id } : null;

const emptyForm = {
  id: null as number | null,
  name: '',
  outputProductId: '',
  outputProductName: '',
  unit: '',
  yieldQty: '',
  lossBasis: 'kg',
  lossTolerance: '',
  suggestedCost: '',
  version: '',
  effectiveDate: '',
  note: '',
};

const emptyLine = {
  productId: '',
  productName: '',
  unit: '',
  qty: '',
  lineType: 'material' as LineType,
  note: '',
};

/**
 * Recipes — the standard materials for one output product.
 *
 * A version is dated and copied forward rather than edited in place when the
 * change is material ("New version"); a correction may be saved on the version
 * itself. Either way a batch that already saved against a version keeps its own
 * snapshot, so nothing here restates a batch already costed.
 *
 * ⚠️ ONE OUTPUT PER RECIPE. A joint batch adds its other outputs by hand on
 * Production Entry; this screen describes the product it names and its
 * materials only.
 */
const Recipe = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const productionRecipe = useSelector((s: any) => s.productionRecipe);
  const productionRecipePermissions = useSelector(
    (s: any) => s.settings?.data?.permissions ?? [],
  );
  // Writing a recipe is production.create; the screen is readable with
  // production.view, so a reader sees the list and the form but cannot save.
  const canCreate = hasPermission(productionRecipePermissions, 'production.create');
  const recipes: any[] = Array.isArray(productionRecipe?.recipes) ? productionRecipe.recipes : [];
  const trxDt = useSelector((s: any) => s.settings?.data?.trx_dt);
  const today = () => branchTodayIso(trxDt);

  const [form, setForm] = useState({ ...emptyForm, effectiveDate: today() });
  const [lines, setLines] = useState<Line[]>([]);
  const [line, setLine] = useState({ ...emptyLine });
  const [editingLineId, setEditingLineId] = useState<number | null>(null);

  // Day Close moves a new recipe's effective date along; an opened recipe or a
  // date the user changed stays.
  useOnTrxDateChange((before, after) => {
    setForm((p) =>
      !p.id && p.effectiveDate === branchTodayIso(before) ? { ...p, effectiveDate: branchTodayIso(after) } : p,
    );
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  // Writing a recipe and looking back through the versions already saved are
  // two different jobs, so they get a tab each. The list used to sit under the
  // form, where only a scroll to the bottom of a long recipe found it.
  const [tab, setTab] = useState<'recipe' | 'versions'>('recipe');

  useEffect(() => {
    dispatch(getProductionRecipes());
  }, [dispatch]);

  const setField = (key: string, value: any) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const clearForm = () => {
    setForm({ ...emptyForm, effectiveDate: today() });
    setLines([]);
    setLine({ ...emptyLine });
    setEditingLineId(null);
  };

  const openRecipe = (id: number) => {
    setLoading(true);
    dispatch(
      getProductionRecipe({
        id,
        callback: (response: any) => {
          setLoading(false);

          if (!response?.success) {
            toast.error(response?.message || t('production.recipe.couldNotOpen'));
            return;
          }

          const recipe = response.data?.recipe ?? {};
          const recipeLines: any[] = Array.isArray(response.data?.lines) ? response.data.lines : [];

          setForm({
            id: Number(recipe.id),
            name: recipe.name || '',
            outputProductId: recipe.output_product_id ? String(recipe.output_product_id) : '',
            outputProductName: recipe.output_product_name || recipe.output_product || '',
            unit: recipe.unit || '',
            yieldQty: recipe.yield_qty != null ? String(Number(recipe.yield_qty)) : '',
            lossBasis: recipe.loss_basis || 'kg',
            lossTolerance:
              recipe.loss_tolerance_pct != null ? String(Number(recipe.loss_tolerance_pct)) : '',
            suggestedCost:
              recipe.suggested_cost != null ? String(Number(recipe.suggested_cost)) : '',
            version: recipe.version != null ? String(recipe.version) : '',
            effectiveDate: recipe.effective_date ? String(recipe.effective_date).slice(0, 10) : today(),
            note: recipe.note || '',
          });

          setLines(
            recipeLines.map((row: any, index: number) => ({
              id: Date.now() + index,
              productId: String(row.product_id),
              productName: row.product_name || '',
              unit: row.unit || '',
              qty: String(Number(row.base_qty)),
              lineType: row.line_type === 'packaging' ? 'packaging' : 'material',
              note: row.note || '',
            })),
          );

          setLine({ ...emptyLine });
          setEditingLineId(null);
          // Opening a version is a request to work on it, so the form comes to
          // the front rather than leaving the reader on the list.
          setTab('recipe');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      }) as any,
    );
  };

  const handleOutputProduct = (option: Option | null) => {
    setForm((previous) => ({
      ...previous,
      outputProductId: option?.value || '',
      outputProductName: option?.label || '',
      unit: option?.label_5 || previous.unit,
    }));
  };

  const handleLineProduct = (option: Option | null) => {
    setLine((previous) => ({
      ...previous,
      productId: option?.value || '',
      productName: option?.label || '',
      unit: option?.label_5 || '',
    }));
  };

  const duplicateLine = (productId: string, ignoreId: number | null) =>
    lines.some((row) => row.productId === productId && row.id !== ignoreId);

  const addLine = () => {
    if (!line.productId) return toast.error(t('production.recipe.chooseMaterial'));
    if (!(Number(line.qty) > 0)) return toast.error(t('production.recipe.materialNeedsQty'));
    if (line.productId === form.outputProductId)
      return toast.error(t('production.recipe.outputNotMaterial'));
    if (duplicateLine(line.productId, null)) return toast.error(t('production.recipe.materialListed'));

    setLines((previous) => [...previous, { ...line, id: Date.now() }]);
    setLine({ ...emptyLine });
  };

  const updateLine = () => {
    if (editingLineId === null) return;
    if (!line.productId) return toast.error(t('production.recipe.chooseMaterial'));
    if (!(Number(line.qty) > 0)) return toast.error(t('production.recipe.materialNeedsQty'));
    if (line.productId === form.outputProductId)
      return toast.error(t('production.recipe.outputNotMaterial'));
    if (duplicateLine(line.productId, editingLineId)) return toast.error(t('production.recipe.materialListed'));

    setLines((previous) =>
      previous.map((row) => (row.id === editingLineId ? { ...line, id: editingLineId } : row)),
    );
    setLine({ ...emptyLine });
    setEditingLineId(null);
  };

  const editLine = (row: Line) => {
    setLine({
      productId: row.productId,
      productName: row.productName,
      unit: row.unit,
      qty: row.qty,
      lineType: row.lineType,
      note: row.note,
    });
    setEditingLineId(row.id);
  };

  const removeLine = (id: number) => {
    setLines((previous) => previous.filter((row) => row.id !== id));
    if (editingLineId === id) {
      setLine({ ...emptyLine });
      setEditingLineId(null);
    }
  };

  const save = () => {
    if (!form.name.trim()) return toast.error(t('production.recipe.giveName'));
    if (!form.outputProductId) return toast.error(t('production.recipe.chooseOutput'));
    if (!(Number(form.yieldQty) > 0)) return toast.error(t('production.recipe.yieldPositive'));
    if (!form.effectiveDate) return toast.error(t('production.recipe.chooseEffectiveDate'));
    if (!lines.length) return toast.error(t('production.recipe.addMaterial'));

    setSaving(true);
    dispatch(
      saveProductionRecipe(
        form.id,
        {
          name: form.name.trim(),
          output_product_id: Number(form.outputProductId),
          yield_qty: Number(form.yieldQty),
          loss_basis: form.lossBasis || null,
          loss_tolerance_pct: Number(form.lossTolerance) || 0,
          suggested_cost: form.suggestedCost === '' ? null : Number(form.suggestedCost),
          effective_date: form.effectiveDate,
          note: form.note || null,
          lines: lines.map((row) => ({
            product_id: Number(row.productId),
            base_qty: Number(row.qty),
            line_type: row.lineType,
            note: row.note || null,
          })),
        },
        (response: any) => {
          if (response?.success) {
            toast.success(response?.message || t('production.recipe.saved'));
            clearForm();
            dispatch(getProductionRecipes());
          } else {
            toast.error(response?.message || t('production.recipe.saveFailed'));
          }
          setSaving(false);
        },
      ) as any,
    );
  };

  // The app's own dialog rather than window.confirm: this one can say what the
  // copy will and will not carry, and it stays on screen while the API answers.
  const [confirmNewVersion, setConfirmNewVersion] = useState(false);
  const [creatingVersion, setCreatingVersion] = useState(false);

  const saveAsNewVersion = () => {
    if (!form.id) return toast.error(t('production.recipe.openVersionFirst'));
    setConfirmNewVersion(true);
  };

  const createNewVersion = () => {
    if (!form.id) return;

    setCreatingVersion(true);
    dispatch(
      newProductionRecipeVersion(form.id, form.effectiveDate || null, (response: any) => {
        if (response?.success) {
          toast.success(response?.message || t('production.recipe.newVersionSaved'));
          dispatch(getProductionRecipes());
          const newId = response?.data?.data?.id ?? response?.data?.id;
          if (newId) openRecipe(Number(newId));
        } else {
          toast.error(response?.message || t('production.recipe.couldNotCopy'));
        }
        setCreatingVersion(false);
        setConfirmNewVersion(false);
      }) as any,
    );
  };

  const [removeRow, setRemoveRow] = useState<any | null>(null);
  const [removing, setRemoving] = useState(false);

  const removeRecipe = () => {
    if (!removeRow) return;

    setRemoving(true);
    dispatch(
      destroyProductionRecipe(removeRow.id, (response: any) => {
        if (response?.success) {
          toast.success(response?.message || t('production.recipe.removed'));
          if (form.id === Number(removeRow.id)) clearForm();
          dispatch(getProductionRecipes());
        } else {
          toast.error(response?.message || t('production.recipe.removeFailed'));
        }
        setRemoving(false);
        setRemoveRow(null);
      }) as any,
    );
  };

  const th = 'px-3 py-2 font-medium';
  const td = 'px-3 py-2 text-[rgb(var(--c-text))]';
  const rowCls = 'border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]';
  const headCls = 'bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]';
  const iconBtn =
    'rounded p-1.5 transition hover:bg-[rgb(var(--c-page))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--c-primary))]';

  return (
    <div className="pb-6">
      <HelmetTitle title={t('production.recipe.title')} />
      <div className='md:mt-2'></div>

      {/* One heading line: what the screen is and which version is open, with
          the actions at its right. Save used to sit under the materials table,
          where a long recipe had to be scrolled to the end to reach it. */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold text-[rgb(var(--c-text))]">{t('production.recipe.title')}</h1>
          {form.id ? (
            <span className="flex flex-wrap items-center gap-2 rounded-full bg-[rgb(var(--c-warning)/0.15)] px-3 py-1 text-sm text-[rgb(var(--c-text))]">
              {t('production.recipe.editing')} <strong className="truncate">{form.name || `#${form.id}`}</strong>
              {form.version ? <span>{t('production.recipe.versionN', { version: form.version })}</span> : null}
              <button type="button" onClick={clearForm} className="font-medium text-[rgb(var(--c-primary))] underline">
                {t('production.recipe.cancel')}
              </button>
            </span>
          ) : (
            <span className="rounded-full bg-[rgb(var(--c-primary)/0.1)] px-3 py-1 text-sm font-medium text-[rgb(var(--c-primary))]">
              {t('production.recipe.newRecipe')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <ButtonLoading
            onClick={save}
            buttonLoading={saving}
            disabled={!canCreate}
            title={!canCreate ? t('production.recipe.noPermission') : undefined}
            label={form.id ? t('production.recipe.update') : t('production.recipe.save')}
            className="whitespace-nowrap"
            icon={<FiSave className="text-lg" />}
          />
          <ButtonLoading
            onClick={saveAsNewVersion}
            buttonLoading={false}
            disabled={!canCreate}
            title={!canCreate ? t('production.recipe.noPermission') : undefined}
            label={t('production.recipe.newVersion')}
            className="whitespace-nowrap"
            icon={<FiCopy className="text-lg" />}
          />
          <ButtonLoading
            onClick={clearForm}
            buttonLoading={false}
            label={t('production.recipe.clear')}
            className="whitespace-nowrap"
            icon={<FiRefreshCcw className="text-lg" />}
          />
        </div>
      </div>

      {/* Two tabs, because the screen holds two jobs: writing this version, and
          reading back the versions already saved. The list used to sit under
          the form, found only by scrolling past a recipe's every material. */}
      <div className={TAB_BAR} role="group" aria-label={t('production.recipe.title')}>
        {[
          { key: 'recipe' as const, label: t('production.recipe.title'), icon: <FiEdit2 /> },
          {
            key: 'versions' as const,
            label: `${t('production.recipe.recipeList')}${recipes.length ? ` (${recipes.length})` : ''}`,
            icon: <FiList />,
          },
        ].map((one) => (
          <button key={one.key} type="button" aria-pressed={tab === one.key} onClick={() => setTab(one.key)} className={tabPill(tab === one.key)}>
            {one.icon}
            <span className="grid">
              <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">{one.label}</span>
              <span className="col-start-1 row-start-1 text-center">{one.label}</span>
            </span>
          </button>
        ))}
      </div>

      {tab === 'recipe' ? (
        <>
          <section className="mb-4 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
            <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">{t('production.recipe.recipeDetails')}</h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <InputElement
            id="recipeName"
            name="recipeName"
            label={t('production.recipe.recipeName')}
            placeholder={t('production.recipe.recipeNamePlaceholder')}
            value={form.name}
            onChange={(event: any) => setField('name', event.target.value)}
            className="w-full"
          />
          <div>
            <label className="text-sm text-[rgb(var(--c-text))]">{t('production.recipe.productItMakes')}</label>
            <ProductDropdown
              id="outputProduct"
              name="outputProduct"
              onSelect={handleOutputProduct}
              defaultValue={productOption(form.outputProductId, form.outputProductName)}
              value={productOption(form.outputProductId, form.outputProductName)}
            />
          </div>
          <InputElement
            id="yieldQty"
            name="yieldQty"
            type="number"
            step="0.01"
            label={`${t('production.recipe.yield')}${form.unit ? ` (${form.unit})` : ''}`}
            placeholder={t('production.recipe.yieldPlaceholder')}
            value={form.yieldQty}
            onChange={(event: any) => setField('yieldQty', event.target.value)}
            className="w-full"
          />
          <InputDatePicker
            id="effectiveDate"
            name="effectiveDate"
            label={t('production.recipe.effectiveFrom')}
            selectedDate={dateFromIso(form.effectiveDate)}
            setSelectedDate={(date) => setField('effectiveDate', isoFromDate(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
          <InputElement
            id="lossTolerance"
            name="lossTolerance"
            type="number"
            step="0.01"
            label={t('production.recipe.normalLoss')}
            placeholder={t('production.recipe.lossPlaceholder')}
            value={form.lossTolerance}
            onChange={(event: any) => setField('lossTolerance', event.target.value)}
            className="w-full"
          />
          <InputElement
            id="lossBasis"
            name="lossBasis"
            label={t('production.recipe.lossMeasuredIn')}
            placeholder={t('production.recipe.lossBasisPlaceholder')}
            value={form.lossBasis}
            onChange={(event: any) => setField('lossBasis', event.target.value)}
            className="w-full"
          />
          <InputElement
            id="suggestedCost"
            name="suggestedCost"
            type="number"
            step="0.01"
            label={t('production.recipe.suggestedCost')}
            placeholder={t('production.recipe.suggestedCostPlaceholder')}
            value={form.suggestedCost}
            onChange={(event: any) => setField('suggestedCost', event.target.value)}
            className="w-full"
          />
          <InputElement
            id="version"
            name="version"
            label={t('production.recipe.version')}
            value={form.version}
            onChange={() => undefined}
            disabled
            className="w-full"
          />
          <div className="md:col-span-4">
            <InputElement
              id="recipeNote"
              name="recipeNote"
              label={t('production.recipe.note')}
              placeholder={t('production.recipe.notePlaceholder')}
              value={form.note}
              onChange={(event: any) => setField('note', event.target.value)}
              className="w-full"
            />
          </div>
        </div>
      </section>

      <section className="mb-4 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
        <h2 className="text-base font-semibold text-[rgb(var(--c-text))]">{t('production.recipe.materials')}</h2>
        {/* <p className="mb-3 mt-0.5 text-sm text-[rgb(var(--c-text-muted))]">
          Per batch of the yield above. Empty packets, labels and cartons are materials too — mark
          them as packaging so the count stays visible.
        </p> */}

        <div className="mb-4 grid grid-cols-1 items-end gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="text-sm text-[rgb(var(--c-text))]">{t('production.recipe.material')}</label>
            <ProductDropdown
              id="recipeLineProduct"
              name="recipeLineProduct"
              onSelect={handleLineProduct}
              defaultValue={productOption(line.productId, line.productName)}
              value={productOption(line.productId, line.productName)}
            />
          </div>
          <div className="md:col-span-2">
            <InputElement
              id="lineQty"
              name="lineQty"
              type="number"
              step="0.01"
              label={`${t('production.recipe.quantity')}${line.unit ? ` (${line.unit})` : ''}`}
              value={line.qty}
              onChange={(event: any) => setLine((p) => ({ ...p, qty: event.target.value }))}
              className="w-full"
            />
          </div>
          <div className="md:col-span-2">
            <DropdownCommon
              id="lineType"
              name="lineType"
              label={t('production.recipe.kind')}
              value={line.lineType}
              onChange={(event) =>
                setLine((p) => ({ ...p, lineType: event.target.value as LineType }))
              }
              data={[
                { id: 'material', name: t('production.recipe.material') },
                { id: 'packaging', name: t('production.recipe.packaging') },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <InputElement
              id="lineNote"
              name="lineNote"
              label={t('production.recipe.note')}
              placeholder={t('production.recipe.optional')}
              value={line.note}
              onChange={(event: any) => setLine((p) => ({ ...p, note: event.target.value }))}
              className="w-full"
            />
          </div>
          <div className="md:col-span-1">
            <ButtonLoading
              onClick={editingLineId === null ? addLine : updateLine}
              buttonLoading={false}
              label={editingLineId === null ? t('production.recipe.add') : t('production.recipe.update')}
              className="w-full whitespace-nowrap text-center"
              icon={
                editingLineId === null ? (
                  <FiPlus className="text-lg" />
                ) : (
                  <FiEdit2 className="text-lg" />
                )
              }
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={headCls}>
              <tr>
                <th className={th}>{t('production.recipe.sl')}</th>
                <th className={th}>{t('production.recipe.material')}</th>
                <th className={`${th} text-right`}>{t('production.recipe.qtyPerBatch')}</th>
                <th className={th}>{t('production.recipe.kind')}</th>
                <th className={th}>{t('production.recipe.note')}</th>
                <th className={`${th} text-right`}>{t('production.recipe.action')}</th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr className={rowCls}>
                  <td colSpan={6} className="px-3 py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">
                    {t('production.recipe.noMaterial')}
                  </td>
                </tr>
              ) : (
                lines.map((row, index) => (
                  <tr key={row.id} className={rowCls}>
                    <td className={td}>{index + 1}</td>
                    <td className={td}>{row.productName || '-'}</td>
                    <td className={`${td} text-right tabular-nums`}>
                      {thousandSeparator(Number(row.qty))} {row.unit}
                    </td>
                    <td className={td}>{row.lineType === 'packaging' ? t('production.recipe.packaging') : t('production.recipe.material')}</td>
                    <td className={td}>{row.note || '-'}</td>
                    <td className={`${td} text-right`}>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => editLine(row)}
                          className={`${iconBtn} text-[rgb(var(--c-primary))]`}
                          aria-label={t('production.recipe.editMaterial')}
                          title={t('production.recipe.edit')}
                        >
                          <FiEdit2 />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLine(row.id)}
                          className={`${iconBtn} text-[rgb(var(--c-danger))]`}
                          aria-label={t('production.recipe.removeMaterial')}
                          title={t('production.recipe.remove')}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
        </>
      ) : (
        <section className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
          <h2 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">
            {t('production.recipe.recipeList')} {loading ? <span className="text-sm font-normal">{t('production.recipe.opening')}</span> : null}
          </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={headCls}>
              <tr>
                <th className={th}>{t('production.recipe.name')}</th>
                <th className={th}>{t('production.recipe.makes')}</th>
                <th className={`${th} text-right`}>{t('production.recipe.yield')}</th>
                <th className={`${th} text-right`}>{t('production.recipe.normalLoss')}</th>
                <th className={th}>{t('production.recipe.version')}</th>
                <th className={th}>{t('production.recipe.effective')}</th>
                <th className={th}>{t('production.recipe.status')}</th>
                <th className={`${th} text-right`}>{t('production.recipe.action')}</th>
              </tr>
            </thead>
            <tbody>
              {recipes.length === 0 ? (
                <tr className={rowCls}>
                  <td colSpan={8} className="px-3 py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">
                    {t('production.recipe.noRecipe')}
                  </td>
                </tr>
              ) : (
                recipes.map((row) => (
                  <tr key={row.id} className={rowCls}>
                    <td className={td}>{row.name || '-'}</td>
                    <td className={td}>{row.output_product || '#' + row.output_product_id}</td>
                    <td className={`${td} text-right tabular-nums`}>
                      {thousandSeparator(Number(row.yield_qty))} {row.unit || ''}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>
                      {Number(row.loss_tolerance_pct)}% {row.loss_basis ? t('production.recipe.lossOf', { basis: row.loss_basis }) : ''}
                    </td>
                    <td className={td}>{row.version}</td>
                    <td className={td}>{row.effective_date ? String(row.effective_date).slice(0, 10) : '-'}</td>
                    <td className={td}>{row.status === 'retired' ? t('production.recipe.retired') : t('production.recipe.active')}</td>
                    <td className={`${td} text-right`}>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openRecipe(Number(row.id))}
                          className={`${iconBtn} text-[rgb(var(--c-primary))]`}
                          aria-label={t('production.recipe.editRecipe')}
                          title={t('production.recipe.edit')}
                        >
                          <FiEdit2 />
                        </button>
                        {canCreate ? (
                          <button
                            type="button"
                            onClick={() => setRemoveRow(row)}
                            className={`${iconBtn} text-[rgb(var(--c-danger))]`}
                            aria-label={t('production.recipe.removeRecipe')}
                            title={t('production.recipe.remove')}
                          >
                            <FiTrash2 />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      )}

      <ConfirmModal
        show={confirmNewVersion}
        title={t('production.recipe.newVersion')}
        message={
          <>
            <Trans
              t={t}
              i18nKey="production.recipe.confirmCopy"
              values={{
                name: form.name || `#${form.id}`,
                version: form.version ? t('production.recipe.versionSuffix', { version: form.version }) : '',
                date: form.effectiveDate ? formatDayMonthYear(form.effectiveDate) : t('production.recipe.today'),
              }}
              components={{ b: <span className="font-bold" /> }}
            />
            <span className="mt-2 block text-sm text-gray-500 dark:text-gray-400">
              {t('production.recipe.confirmCopyNote')}
            </span>
          </>
        }
        confirmLabel={t('production.recipe.newVersion')}
        loading={creatingVersion}
        onCancel={() => setConfirmNewVersion(false)}
        onConfirm={createNewVersion}
        className="bg-primary hover:bg-primary/90"
      />

      <ConfirmModal
        show={removeRow !== null}
        title={t('production.recipe.removeRecipe')}
        message={
          <>
            <Trans
              t={t}
              i18nKey="production.recipe.confirmRemove"
              values={{ name: removeRow?.name ?? '', version: removeRow?.version ?? '' }}
              components={{ b: <span className="font-bold" /> }}
            />
            <span className="mt-2 block text-sm text-gray-500 dark:text-gray-400">
              {t('production.recipe.confirmRemoveNote')}
            </span>
          </>
        }
        confirmLabel={t('production.recipe.remove')}
        loading={removing}
        onCancel={() => setRemoveRow(null)}
        onConfirm={removeRecipe}
        className="bg-red-600 hover:bg-red-700"
      />
    </div>
  );
};

export default Recipe;
