import { confirmDialog } from '../../utils/components/confirmDialog';
import { FIELD_SELECT, FIELD_TRANSPARENT, fieldClass } from '../../../theme/fieldStyles';
import { rowActionClass } from '../../../theme/buttonStyles';
import { CARD, TABLE_HEAD } from '../../../theme/surfaceStyles';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiCheck, FiCheckCircle, FiEdit2, FiList, FiPlus, FiRefreshCcw, FiRotateCcw, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import WarehouseDropdown from '../../utils/utils-functions/WarehouseDropdown';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import { API_PRODUCTION_INPUT_UNITS_URL, API_PRODUCTION_STOCK_URL } from '../../services/apiRoutes';
import { getDdlWarehouse } from '../warehouse/ddlWarehouseSlider';
import {
  destroyProduction,
  getProductionAllocatable,
  getProductionBatches,
  getProductionDetails,
  postProduction,
  reverseProduction,
  storeProduction,
  updateProduction,
} from './productionSlice';
import { getProductionRecipe, getProductionRecipes } from './productionRecipeSlice';
import { branchTodayIso } from './branchDate';
import { useOnTrxDateChange } from '../../utils/hooks/useTrxDateSync';
import { useTranslation } from 'react-i18next';

type Option = { value: string; label: string; label_2?: string; label_3?: string; label_5?: string };

type InputLine = {
  id: number;
  productId: string;
  productName: string;
  unit: string;
  godownId: string;
  // Always in the product's own stock unit -- what leaves the shelf.
  qty: string;
  // Set only when the line was typed in the product's package ("2 Bag"); the
  // server multiplies it out again and its figure is the one that posts.
  packUnitId?: string;
  packUnit?: string;
  packQty?: string;
};

// A product's package, where it names one: 1 `unit` = `size` stock units.
type Pack = { unitId: string; unit: string; size: number };

const emptyInput: Omit<InputLine, 'id'> = {
  productId: '',
  productName: '',
  unit: '',
  godownId: '',
  qty: '',
  packUnitId: '',
  packUnit: '',
  packQty: '',
};

// One product the batch makes. `price` is the product's sales price, which the
// batch cost is split by; `share` is a typed override ('' = work it out).
type OutputLine = InputLine & { price: string; share: string; expiry: string };

const emptyOutput = { ...emptyInput, price: '', share: '', expiry: '' };

// What the chosen recipe expects, kept apart from the typed rows: the clerk may
// change or delete an input line, and the comparison must still say what the
// recipe wanted. baseQty is per the recipe's own yield; the target scales it.
type RecipeLineLocal = {
  productId: string;
  productName: string;
  unit: string;
  baseQty: number;
};

type RecipeCheck = {
  id: string;
  name: string;
  version: string;
  yieldQty: number;
  outputProductId: string;
  outputProductName: string;
  unit: string;
  salesPrice: string;
  lossBasis: string;
  lossTolerancePct: number;
  // The make quantity the inputs were last filled for. A changed Make has to be
  // applied with Fill, or the server would snapshot a target the rows do not
  // match.
  filledQty: number;
  lines: RecipeLineLocal[];
};

type Tab = 'output' | 'inputs' | 'costs' | 'batches';

// The shared picker works in Date objects; the form and the API keep the
// ISO yyyy-mm-dd string. Parse/build in local time so a timezone west of UTC
// never turns 2026-11-06 into the 5th.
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

// The row keeps ISO for the payload; the table reads it the way every other
// date in the app reads.
const displayDate = (value: string | null | undefined): string => {
  const date = dateFromIso(value);
  if (!date) return '—';
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
};

/**
 * Production Entry: a batch of raw materials turned into one or more finished
 * products. With several, the batch cost is split by sales value (qty x sales
 * price) unless the shares are typed (owner, 5 Nov 2026).
 *
 * A DRAFT moves nothing; POST is the act that takes the inputs off the shelf,
 * puts the output on it and freezes what it cost. There is no ledger entry --
 * the larger closing stock carries the cost, and the P&L reads the allocated
 * part as a direct acquisition cost (owner's decision #12, option "গ").
 *
 * The form is split into tabs; every field lives in the one `form` state, so
 * switching tabs never loses what was typed.
 *
 * Costs are worked out by the server (FIFO layers, allocated expense) and are
 * never typed except as the choice of which expense line to spend.
 */
const ProductionEntry = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const production = useSelector((s: any) => s.production);
  const warehouseState = useSelector((s: any) => s.activeWarehouse);
  const warehouseOptions = Array.isArray(warehouseState?.data) ? warehouseState.data : [];
  const batches: any[] = Array.isArray(production?.data) ? production.data : [];
  const trxDt = useSelector((s: any) => s.settings?.data?.trx_dt);
  const today = () => branchTodayIso(trxDt);

  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<Tab>('inputs');
  const [line, setLine] = useState({ ...emptyInput });
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [outLine, setOutLine] = useState({ ...emptyOutput });
  const [editingOutId, setEditingOutId] = useState<number | null>(null);
  const [allocatable, setAllocatable] = useState<any[]>([]);
  const [stock, setStock] = useState<Record<string, number>>({});
  const [recipes, setRecipes] = useState<any[]>([]);
  const [recipeCheck, setRecipeCheck] = useState<RecipeCheck | null>(null);

  const [form, setForm] = useState({
    productionDate: today(),
    batchRef: '',
    notes: '',
    outputs: [] as OutputLine[],
    inputs: [] as InputLine[],
    lossActual: '',
    lossTolerance: '',
    lossBasis: 'kg',
    lossReason: '',
    allocations: {} as Record<string, string>,
    recipeId: '',
    recipeQty: '',
    recipeName: '',
    recipeVersion: '',
  });
  const [editing, setEditing] = useState<{ id: number; batchRef: string } | null>(null);

  // A fresh key per new batch, so a double-click or a retried save lands once.
  const idempotencyKey = useRef<string>('');
  const newKey = () => {
    idempotencyKey.current =
      (window.crypto?.randomUUID && window.crypto.randomUUID()) || String(Date.now());
  };

  useEffect(() => {
    dispatch(getDdlWarehouse());
    dispatch(getProductionBatches({}));
  }, [dispatch]);

  // The expense lines a batch dated this day may be costed from. Re-read when
  // the date changes, because the server only offers the batch's own month.
  useEffect(() => {
    // The thunk takes no callback -- its rows come back as the action payload.
    dispatch(getProductionAllocatable({ date: form.productionDate })).then((action: any) =>
      setAllocatable(Array.isArray(action?.payload) ? action.payload : []),
    );
  }, [dispatch, form.productionDate]);

  // The recipe versions in force on the batch date. Re-read with the date, the
  // same way the expense picker is: a version dated later is not offered.
  useEffect(() => {
    dispatch(getProductionRecipes({ date: form.productionDate })).then((action: any) =>
      setRecipes(Array.isArray(action?.payload) ? action.payload : []),
    );
  }, [dispatch, form.productionDate]);

  // What the branch holds of each input, at the batch date. The recipe's own
  // materials are included even before their lines are applied, so the check
  // table can name a shortage the clerk has not added yet.
  const inputProductIds = [
    ...new Set([
      ...form.inputs.map((i) => i.productId).filter(Boolean),
      ...(recipeCheck?.lines.map((l) => l.productId) ?? []),
    ]),
  ].join(',');
  useEffect(() => {
    if (!inputProductIds) {
      setStock({});
      return;
    }
    httpService
      .get(API_PRODUCTION_STOCK_URL, { params: { product_ids: inputProductIds, date: form.productionDate } })
      .then((res: any) => setStock(res?.data?.data?.data ?? res?.data?.data ?? {}))
      .catch(() => setStock({}));
  }, [inputProductIds, form.productionDate]);

  const setField = (name: string, value: any) => setForm((p) => ({ ...p, [name]: value }));

  // Day Close (here, another tab or another PC) moves a new entry's date along;
  // a date the user changed, or a saved entry being edited, stays as it is.
  useOnTrxDateChange((before, after) => {
    if (editing) return;
    setForm((p) => (p.productionDate === branchTodayIso(before) ? { ...p, productionDate: branchTodayIso(after) } : p));
  });

  const resetForm = () => {
    setForm({
      productionDate: today(),
      batchRef: '',
      notes: '',
      outputs: [],
      inputs: [],
      lossActual: '',
      lossTolerance: '',
      lossBasis: 'kg',
      lossReason: '',
      allocations: {},
      recipeId: '',
      recipeQty: '',
      recipeName: '',
      recipeVersion: '',
    });
    setLine({ ...emptyInput });
    setLinePack(null);
    setEditingLineId(null);
    setOutLine({ ...emptyOutput });
    setEditingOutId(null);
    setRecipeCheck(null);
    setEditing(null);
    newKey();
  };

  const productOption = (id: string, label: string): Option | null =>
    id ? { value: id, label } : null;

  // The package the material in hand may be typed in, if its product names one.
  const [linePack, setLinePack] = useState<Pack | null>(null);

  const loadLinePack = (productId: string) => {
    setLinePack(null);
    if (!productId) return;
    httpService
      .get(API_PRODUCTION_INPUT_UNITS_URL, { params: { product_ids: productId } })
      .then((res: any) => {
        const units = (res?.data?.data?.data ?? res?.data?.data ?? {})[productId];
        if (units?.package_unit_id && Number(units.package_size) > 0) {
          setLinePack({
            unitId: String(units.package_unit_id),
            unit: units.package_unit || t('production.entry.package'),
            size: Number(units.package_size),
          });
        }
      })
      .catch(() => setLinePack(null));
  };

  const handleLineProduct = (option: Option | null) => {
    setLine((p) => ({
      ...p,
      productId: option?.value || '',
      productName: option?.label || '',
      unit: option?.label_5 || '',
      packUnitId: '',
      packUnit: '',
      packQty: '',
    }));
    loadLinePack(option?.value || '');
  };

  // The line in hand, ready to store: a quantity typed in packages is turned
  // into the stock unit here for the screen, and again by the server for real.
  const lineForSave = () => {
    const inPack = !!line.packUnitId && !!linePack;
    return {
      productId: line.productId,
      productName: line.productName,
      unit: line.unit,
      godownId: line.godownId,
      qty: inPack ? String(round2(Number(line.packQty) * linePack!.size)) : line.qty,
      packUnitId: inPack ? line.packUnitId : '',
      packUnit: inPack ? line.packUnit : '',
      packQty: inPack ? line.packQty : '',
    };
  };

  const round2 = (value: number) => Math.round(value * 100) / 100;

  // Fill the batch from a recipe. The inputs are replaced (a recipe is the
  // material set), the recipe's own output row is added or updated at the target,
  // and the tolerance comes across. Every row stays editable, and any other
  // output the batch makes is left alone.
  const applyRecipe = (meta: any, lines: any[], targetQty: number) => {
    const yieldQty = Number(meta.yield_qty) || 0;

    if (yieldQty <= 0) {
      toast.error(t('production.entry.recipeNoYield'));
      return;
    }

    const target = Number(targetQty) > 0 ? round2(Number(targetQty)) : round2(yieldQty);
    const factor = target / yieldQty;
    const now = Date.now();
    const recipeProductId = String(meta.output_product_id || '');

    setForm((prev) => {
      const existing = prev.outputs.find((o) => o.productId === recipeProductId);
      const outputs: OutputLine[] = existing
        ? prev.outputs.map((o) => (o.productId === recipeProductId ? { ...o, qty: String(target) } : o))
        : [
            ...prev.outputs,
            {
              ...emptyOutput,
              id: now + 500,
              productId: recipeProductId,
              productName: meta.output_product_name || '',
              unit: meta.unit || '',
              godownId: prev.outputs[0]?.godownId || '',
              qty: String(target),
              price: meta.sales_price != null ? String(Number(meta.sales_price)) : '',
            },
          ];

      const godownId = outputs[0]?.godownId || '';

      return {
        ...prev,
        recipeId: String(meta.id),
        recipeQty: String(target),
        recipeName: meta.name || '',
        recipeVersion: meta.version != null ? String(meta.version) : '',
        lossTolerance: String(Number(meta.loss_tolerance_pct) || 0),
        lossBasis: meta.loss_basis || prev.lossBasis,
        inputs: lines.map((row, index) => ({
          id: now + index,
          productId: String(row.product_id),
          productName: row.product_name || '',
          unit: row.unit || '',
          godownId,
          qty: String(round2(Number(row.base_qty) * factor)),
        })),
        outputs,
      };
    });

    setRecipeCheck({
      id: String(meta.id),
      name: meta.name || '',
      version: meta.version != null ? String(meta.version) : '',
      yieldQty,
      outputProductId: recipeProductId,
      outputProductName: meta.output_product_name || '',
      unit: meta.unit || '',
      salesPrice: meta.sales_price != null ? String(Number(meta.sales_price)) : '',
      lossBasis: meta.loss_basis || '',
      lossTolerancePct: Number(meta.loss_tolerance_pct) || 0,
      filledQty: target,
      lines: lines.map((row) => ({
        productId: String(row.product_id),
        productName: row.product_name || '',
        unit: row.unit || '',
        baseQty: Number(row.base_qty),
      })),
    });
  };

  const chooseRecipe = (id: string) => {
    if (!id) {
      setRecipeCheck(null);
      setForm((p) => ({ ...p, recipeId: '', recipeQty: '', recipeName: '', recipeVersion: '' }));
      return;
    }

    dispatch(
      getProductionRecipe({
        id,
        callback: (response: any) => {
          if (!response?.success) {
            toast.error(response?.message || t('production.entry.couldNotOpenRecipe'));
            return;
          }

          const recipe = response.data?.recipe ?? {};
          const lines: any[] = Array.isArray(response.data?.lines) ? response.data.lines : [];

          applyRecipe(recipe, lines, Number(recipe.yield_qty));
          toast.success(t('production.entry.filledToast', { name: recipe.name, version: recipe.version }));
        },
      }) as any,
    );
  };

  // Re-apply the same recipe at the make quantity on the form. Uses what was
  // filled, not the recipe as it stands now -- a saved batch keeps its snapshot.
  const refillRecipe = () => {
    if (!recipeCheck) {
      toast.error(t('production.entry.chooseRecipeFirst'));
      return;
    }

    applyRecipe(
      {
        id: recipeCheck.id,
        name: recipeCheck.name,
        version: recipeCheck.version,
        yield_qty: recipeCheck.yieldQty,
        output_product_id: recipeCheck.outputProductId,
        output_product_name: recipeCheck.outputProductName,
        unit: recipeCheck.unit,
        sales_price: recipeCheck.salesPrice,
        loss_basis: recipeCheck.lossBasis,
        loss_tolerance_pct: recipeCheck.lossTolerancePct,
      },
      recipeCheck.lines.map((row) => ({
        product_id: row.productId,
        product_name: row.productName,
        unit: row.unit,
        base_qty: row.baseQty,
      })),
      Number(form.recipeQty),
    );
  };

  const addLine = () => {
    if (!line.productId) return toast.error(t('production.entry.pickProduct'));
    const ready = lineForSave();
    if (!ready.qty || Number(ready.qty) <= 0) return toast.error(t('production.entry.enterQuantity'));
    setForm((p) => ({
      ...p,
      inputs: [
        ...p.inputs,
        {
          ...ready,
          id: Date.now(),
          godownId: ready.godownId || p.outputs[0]?.godownId || '',
        },
      ],
    }));
    setLine({ ...emptyInput });
    setLinePack(null);
    setEditingLineId(null);
  };

  const editLine = (id: number) => {
    const found = form.inputs.find((i) => i.id === id);
    if (!found) return;
    setLine({
      productId: found.productId,
      productName: found.productName,
      unit: found.unit,
      godownId: found.godownId,
      qty: found.qty,
      packUnitId: found.packUnitId || '',
      packUnit: found.packUnit || '',
      packQty: found.packQty || '',
    });
    loadLinePack(found.productId);
    setEditingLineId(id);
  };

  const updateLine = () => {
    if (editingLineId === null) return;
    const ready = lineForSave();
    if (!ready.qty || Number(ready.qty) <= 0) return toast.error(t('production.entry.enterQuantity'));
    setForm((p) => ({
      ...p,
      inputs: p.inputs.map((i) => (i.id === editingLineId ? { ...i, ...ready } : i)),
    }));
    setLine({ ...emptyInput });
    setLinePack(null);
    setEditingLineId(null);
  };

  const deleteLine = (id: number) => {
    setForm((p) => ({ ...p, inputs: p.inputs.filter((i) => i.id !== id) }));
    if (editingLineId === id) {
      setLine({ ...emptyInput });
      setLinePack(null);
      setEditingLineId(null);
    }
  };

  // ---- Outputs: the products the batch makes ----

  const handleOutProduct = (option: any) =>
    setOutLine((p) => ({
      ...p,
      productId: option?.value || '',
      productName: option?.label || '',
      unit: option?.label_5 || '',
      price: option?.label_4 != null ? String(option.label_4) : '',
    }));

  const saveOut = () => {
    if (!outLine.productId) return toast.error(t('production.entry.pickProductMade'));
    if (!outLine.qty || Number(outLine.qty) <= 0) return toast.error(t('production.entry.enterGoodOutputQty'));
    if (outLine.expiry && form.productionDate && outLine.expiry < form.productionDate)
      return toast.error(t('production.entry.expiryBeforeProductionDate'));
    if (form.outputs.some((o) => o.productId === outLine.productId && o.id !== editingOutId))
      return toast.error(t('production.entry.alreadyOutput'));
    setForm((p) => ({
      ...p,
      outputs:
        editingOutId === null
          ? [...p.outputs, { ...outLine, id: Date.now() }]
          : p.outputs.map((o) => (o.id === editingOutId ? { ...outLine, id: o.id } : o)),
    }));
    setOutLine({ ...emptyOutput });
    setEditingOutId(null);
  };

  const editOut = (id: number) => {
    const found = form.outputs.find((o) => o.id === id);
    if (!found) return;
    setOutLine({ ...found });
    setEditingOutId(id);
  };

  const deleteOut = (id: number) => {
    setForm((p) => ({ ...p, outputs: p.outputs.filter((o) => o.id !== id) }));
    if (editingOutId === id) {
      setOutLine({ ...emptyOutput });
      setEditingOutId(null);
    }
  };

  // The batch cost is split by sales value: qty x sales price (owner, 5 Nov
  // 2026). This is the share the server will work out; a typed share replaces
  // it, and once one is typed every output carries one, adding to 100.
  const autoShares = useMemo(() => {
    const weights = form.outputs.map((o) => Number(o.qty) * Number(o.price) || 0);
    const sum = weights.reduce((s, w) => s + w, 0);
    return weights.map((w) => (sum > 0 ? (w / sum) * 100 : 0));
  }, [form.outputs]);
  const sharesTyped = form.outputs.some((o) => o.share !== '');
  const shareTotal = sharesTyped ? form.outputs.reduce((s, o) => s + (Number(o.share) || 0), 0) : 100;

  const setShare = (id: number, value: string) =>
    setForm((p) => ({
      ...p,
      outputs: p.outputs.map((o, i) =>
        o.id === id ? { ...o, share: value } : { ...o, share: o.share !== '' ? o.share : autoShares[i].toFixed(2) },
      ),
    }));

  const clearShares = () => setForm((p) => ({ ...p, outputs: p.outputs.map((o) => ({ ...o, share: '' })) }));

  const allocationTotal = useMemo(
    () =>
      Object.values(form.allocations).reduce((sum, v) => sum + (Number(v) || 0), 0),
    [form.allocations],
  );

  const buildPayload = () => ({
    id: editing?.id ?? null,
    idempotency_key: idempotencyKey.current,
    production_date: form.productionDate,
    batch_ref: form.batchRef || null,
    // The recipe the batch was filled from, and the make quantity. The server
    // freezes both in its own snapshot; a batch entered by hand sends null.
    recipe_id: form.recipeId ? Number(form.recipeId) : null,
    recipe_qty: form.recipeQty ? Number(form.recipeQty) : null,
    outputs: form.outputs.map((o) => ({
      product_id: Number(o.productId),
      godown_id: o.godownId ? Number(o.godownId) : null,
      qty: Number(o.qty),
      share_pct: sharesTyped && form.outputs.length > 1 ? Number(o.share) || 0 : null,
      expiry_date: o.expiry || null,
    })),
    inputs: form.inputs.map((i) => ({
      product_id: Number(i.productId),
      godown_id: i.godownId ? Number(i.godownId) : null,
      base_qty: Number(i.qty),
      // Only a line typed in packages names a unit; the server works the
      // stock quantity out from these two and ignores base_qty for it.
      ...(i.packUnitId ? { entered_unit_id: Number(i.packUnitId), entered_qty: Number(i.packQty) } : {}),
    })),
    loss: {
      basis: form.lossBasis,
      actual: Number(form.lossActual) || 0,
      tolerance_pct: Number(form.lossTolerance) || 0,
      reason: form.lossReason || null,
    },
    allocations: Object.entries(form.allocations)
      .filter(([, amount]) => amount !== '' && Number(amount) > 0)
      .map(([sourceId, amount]) => ({ source_acc_detail_id: Number(sourceId), amount: Number(amount) })),
  });

  // Each problem names the tab its field is on, so a save refused for a field
  // on a hidden tab opens that tab instead of leaving the clerk to hunt for it.
  const validate = (): { message: string; tab: Tab } | null => {
    if (!form.productionDate) return { message: t('production.entry.productionDateRequired'), tab };
    if (!form.outputs.length) return { message: t('production.entry.addOutputProduct'), tab: 'output' };
    if (form.outputs.length > 1 && sharesTyped && Math.abs(shareTotal - 100) > 0.01)
      return { message: t('production.entry.sharesNot100', { total: shareTotal.toFixed(2) }), tab: 'output' };
    if (form.outputs.length > 1 && !sharesTyped && form.outputs.some((o) => !(Number(o.price) > 0)))
      return { message: t('production.entry.outputNoPrice'), tab: 'output' };
    if (form.productionDate && form.outputs.some((o) => o.expiry && o.expiry < form.productionDate))
      return { message: t('production.entry.outputExpiryBefore'), tab: 'output' };
    if (!form.inputs.length) return { message: t('production.entry.addInput'), tab: 'inputs' };
    return null;
  };

  const save = () => {
    if (recipeQtyChanged) {
      setTab('inputs');
      return toast.error(t('production.entry.makeQtyChangedToast'));
    }

    const problem = validate();
    if (problem) {
      setTab(problem.tab);
      return toast.error(problem.message);
    }
    setSaving(true);
    const payload = buildPayload();
    const done = (response: any) => {
      setSaving(false);
      if (response?.success) {
        toast.success(response?.message || t('production.entry.saved'));
        const newId = response?.data?.data?.id ?? response?.data?.id;
        resetForm();
        if (!editing && newId) {
          toast.info(t('production.entry.savedAsDraft'));
        }
        dispatch(getProductionBatches({}));
      } else {
        toast.error(response?.message || t('production.entry.couldNotSave'));
      }
    };
    dispatch((editing ? updateProduction(payload, done) : storeProduction(payload, done)) as any);
  };

  const openBatch = (id: number) => {
    dispatch(
      getProductionDetails({ id, callback: (response: any) => {
        if (!response?.success) return toast.error(response?.message || t('production.entry.couldNotOpenBatch'));
        const m = response.data?.master ?? {};
        const inputs: any[] = response.data?.inputs ?? [];
        const outputs: any[] = response.data?.outputs ?? [];
        const allocations: any[] = response.data?.allocations ?? [];
        const snapshot = response.data?.recipe ?? null;
        const typed = outputs.length > 1 && outputs.every((o) => o.cost_share_pct != null);
        const allocMap: Record<string, string> = {};
        allocations.forEach((a) => {
          allocMap[String(a.source_acc_detail_id)] = String(Number(a.allocated_amount));
        });
        setForm({
          productionDate: m.production_date || today(),
          batchRef: m.batch_ref || '',
          notes: m.notes || '',
          outputs: outputs.map((o, index) => ({
            id: Date.now() + 1000 + index,
            productId: String(o.product_id),
            productName: o.product_name || '',
            unit: o.unit || '',
            godownId: o.godown_id ? String(o.godown_id) : '',
            qty: String(Number(o.qty)),
            price: o.sales_price != null ? String(Number(o.sales_price)) : '',
            share: typed ? String(Number(o.cost_share_pct)) : '',
            expiry: o.expiry_date ? String(o.expiry_date).slice(0, 10) : '',
          })),
          inputs: inputs.map((i, index) => ({
            id: Date.now() + index,
            productId: String(i.product_id),
            productName: i.product_name || '',
            unit: i.unit || '',
            godownId: i.godown_id ? String(i.godown_id) : '',
            qty: String(Number(i.base_qty)),
            // A line saved in packages comes back with the unit it was typed in.
            packUnitId: i.entered_unit ? String(i.entered_unit_id) : '',
            packUnit: i.entered_unit || '',
            packQty: i.entered_unit ? String(Number(i.entered_qty)) : '',
          })),
          lossActual: m.loss_actual ? String(Number(m.loss_actual)) : '',
          lossTolerance: m.normal_tolerance_pct ? String(Number(m.normal_tolerance_pct)) : '',
          lossBasis: m.loss_basis || 'kg',
          lossReason: m.loss_reason || '',
          allocations: allocMap,
          recipeId: snapshot?.recipe_id ? String(snapshot.recipe_id) : m.recipe_id ? String(m.recipe_id) : '',
          recipeQty: m.recipe_qty != null ? String(Number(m.recipe_qty)) : snapshot?.target_qty ? String(Number(snapshot.target_qty)) : '',
          recipeName: snapshot?.name || '',
          recipeVersion: snapshot?.version != null ? String(snapshot.version) : '',
        });

        // The check table comes from the frozen snapshot, not the recipe as it
        // stands today -- that is what the batch was saved against.
        if (snapshot) {
          const factor = Number(snapshot.factor) || 1;
          const output = outputs.find((o) => String(o.product_id) === String(snapshot.output_product_id));

          setRecipeCheck({
            id: String(snapshot.recipe_id),
            name: snapshot.name || '',
            version: snapshot.version != null ? String(snapshot.version) : '',
            yieldQty: Number(snapshot.yield_qty) || 0,
            outputProductId: snapshot.output_product_id ? String(snapshot.output_product_id) : '',
            outputProductName: output?.product_name || '',
            unit: output?.unit || '',
            salesPrice: output?.sales_price != null ? String(Number(output.sales_price)) : '',
            lossBasis: snapshot.loss_basis || '',
            lossTolerancePct: Number(snapshot.loss_tolerance_pct) || 0,
            // A reopened draft is filled for the quantity it was saved with, so
            // it is not stale on open.
            filledQty: Number(m.recipe_qty ?? snapshot.target_qty ?? 0),
            lines: (snapshot.lines ?? []).map((row: any) => ({
              productId: String(row.product_id),
              productName: row.product_name || '',
              unit: row.unit || '',
              // expected_qty is at the snapshot's target; divide out the factor
              // so a re-fill at another target scales from the per-yield figure.
              baseQty: factor > 0 ? Number(row.expected_qty) / factor : Number(row.expected_qty),
            })),
          });
        } else {
          setRecipeCheck(null);
        }

        setEditing({ id: Number(m.id), batchRef: m.batch_ref || '' });
        setTab('inputs');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } }) as any,
    );
  };

  const post = (id: number) => {
    dispatch(
      postProduction(id, {}, (response: any) => {
        if (response?.success) {
          toast.success(t('production.entry.posted', { vrNo: response?.data?.data?.vr_no || '' }).trim());
          dispatch(getProductionBatches({}));
        } else {
          toast.error(response?.message || t('production.entry.couldNotPost'));
        }
      }) as any,
    );
  };

  const reverse = async (id: number) => {
    if (!(await confirmDialog(t('production.entry.confirmReverse')))) return;
    dispatch(
      reverseProduction(id, {}, (response: any) => {
        if (response?.success) {
          toast.success(t('production.entry.reversed'));
          dispatch(getProductionBatches({}));
        } else {
          toast.error(response?.message || t('production.entry.couldNotReverse'));
        }
      }) as any,
    );
  };

  const removeDraft = async (id: number) => {
    if (!(await confirmDialog(t('production.entry.confirmDeleteDraft')))) return;
    dispatch(destroyProduction(id, {}, (response: any) => {
      if (response?.success) {
        toast.success(t('production.entry.draftDeleted'));
        dispatch(getProductionBatches({}));
      } else {
        toast.error(response?.message || t('production.entry.couldNotDeleteDraft'));
      }
    }) as any);
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-700 dark:bg-gray-700/40 dark:text-gray-300',
      posted: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400',
      reversed: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400',
    };
    return `inline-block rounded px-2 py-0.5 text-xs font-medium ${map[status] || ''}`;
  };

  const allocationCount = Object.values(form.allocations).filter((v) => Number(v) > 0).length;

  // The batch reads as the work does: materials go in, some is lost and labour
  // is spent, products come out. The three steps are that sequence; each one
  // carries a running summary so the whole batch can be read without opening
  // them. The register is the fourth card of the same row -- the list, not a
  // step, so it carries no number.
  const steps: { key: Tab; title: string; summary: string; filled: boolean }[] = [
    {
      key: 'inputs',
      title: t('production.entry.materialsIn'),
      summary: form.inputs.length ? t(form.inputs.length === 1 ? 'production.entry.materialOne' : 'production.entry.materialMany', { count: form.inputs.length }) : t('production.entry.nothingAddedYet'),
      filled: form.inputs.length > 0,
    },
    {
      key: 'costs',
      title: t('production.entry.wasteAndLabour'),
      summary:
        [
          allocationTotal > 0 ? t('production.entry.expenseSummary', { amount: thousandSeparator(allocationTotal) }) : '',
          Number(form.lossActual) > 0 ? t('production.entry.lostSummary', { qty: form.lossActual, basis: form.lossBasis }) : '',
        ]
          .filter(Boolean)
          .join(', ') || t('production.entry.noExpenseOrLoss'),
      filled: allocationCount > 0 || Number(form.lossActual) > 0,
    },
    {
      key: 'output',
      title: t('production.entry.productsOut'),
      summary: form.outputs.length ? t(form.outputs.length === 1 ? 'production.entry.productOne' : 'production.entry.productMany', { count: form.outputs.length }) : t('production.entry.nothingAddedYet'),
      filled: form.outputs.length > 0,
    },
  ];

  const th = 'px-3 py-2 font-semibold';
  const td = 'px-3 py-1.5 text-[rgb(var(--c-text))]';
  const rowCls = 'border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]';
  const headCls = `text-[13px] ${TABLE_HEAD}`;
  const tableWrap = 'overflow-x-auto border border-[rgb(var(--c-border))]';
  const hintCls = 'text-[13px] leading-5 text-[rgb(var(--c-text-muted))]';
  const iconBtn = 'rounded p-1.5 transition hover:bg-[rgb(var(--c-page))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--c-primary))]';

  // One card of the row across the top: a step of the batch, or the register.
  // All four are the same card, so the row reads as one strip; the open one
  // takes the primary edge, and a step that holds something shows a tick.
  const stepCard = (key: Tab, mark: React.ReactNode, title: string, summary: string, filled = false) => {
    const active = tab === key;
    return (
      <button
        key={key}
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => setTab(key)}
        className={`flex min-w-0 items-center gap-3 border px-4 py-2 text-left shadow-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--c-primary))] ${
          active
            ? 'border-[rgb(var(--c-primary))] bg-[rgb(var(--c-primary)/0.08)]'
            : 'border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] hover:border-[rgb(var(--c-primary)/0.5)]'
        }`}
      >
        <span
          aria-hidden
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold leading-none ${
            filled
              ? 'bg-[rgb(var(--c-success)/0.15)] text-sm text-[rgb(var(--c-success))]'
              : 'bg-primary/10 text-xs text-primary dark:bg-white/10 dark:text-[rgb(var(--c-text))]'
          }`}
        >
          {filled ? <FiCheck /> : mark}
        </span>
        <span className="min-w-0">
          <span className={`block truncate text-sm font-semibold leading-5 ${active ? 'text-[rgb(var(--c-primary))]' : 'text-[rgb(var(--c-text))]'}`}>
            {title}
          </span>
          <span className="block truncate text-xs leading-4 text-[rgb(var(--c-text-muted))]">{summary}</span>
        </span>
      </button>
    );
  };

  const emptyRow = (cols: number, text: string) => (
    <tr className={rowCls}>
      <td colSpan={cols} className="px-3 py-3 text-center text-sm text-[rgb(var(--c-text-muted))]">
        {text}
      </td>
    </tr>
  );

  const rowActions = (onEdit: () => void, onDelete: () => void) => (
    <div className="flex justify-end gap-1">
      <button type="button" onClick={onEdit} className={`${iconBtn} text-[rgb(var(--c-primary))]`} aria-label={t('production.entry.editRow')} title={t('production.entry.edit')}>
        <FiEdit2 />
      </button>
      <button type="button" onClick={onDelete} className={`${iconBtn} text-[rgb(var(--c-danger))]`} aria-label={t('production.entry.removeRow')} title={t('production.entry.remove')}>
        <FiTrash2 />
      </button>
    </div>
  );

  const addButton = (onClick: () => void, editingRow: boolean) => (
    <ButtonLoading
      onClick={onClick}
      buttonLoading={false}
      label={editingRow ? t('production.entry.update') : t('production.entry.add')}
      className="w-full whitespace-nowrap mr-0"
      icon={editingRow ? <FiEdit2 className="text-lg" /> : <FiPlus className="text-lg" />}
    />
  );

  // A reopened draft may name a recipe the picker no longer offers (retired, or
  // no longer in force on the date). Keep it visible rather than silently drop.
  const recipeOptions = [...recipes];

  if (form.recipeId && !recipeOptions.some((r) => String(r.id) === form.recipeId)) {
    recipeOptions.unshift({
      id: form.recipeId,
      name: form.recipeName || t('production.entry.recipeNumber', { id: form.recipeId }),
      version: form.recipeVersion,
      output_product: '',
    });
  }

  // What the recipe needs at the make quantity on the form.
  const recipeFactor =
    recipeCheck && recipeCheck.yieldQty > 0
      ? (Number(form.recipeQty) > 0 ? Number(form.recipeQty) : recipeCheck.yieldQty) / recipeCheck.yieldQty
      : 0;

  // The Make box no longer matches the quantity the rows were filled for. The
  // save is held back until Fill applies it -- otherwise the server would freeze
  // a target the inputs were never scaled to.
  const recipeQtyChanged =
    !!recipeCheck &&
    Math.abs(
      (Number(form.recipeQty) > 0 ? Number(form.recipeQty) : recipeCheck.yieldQty) - recipeCheck.filledQty,
    ) > 0.005;

  return (
    // A container, so the columns answer to the room this screen really has --
    // the sidebar takes width the viewport breakpoints know nothing about.
    <div className="@container mx-auto max-w-[85rem]">
      {/* Breathing room under the title; HelmetTitle is shared, so it is spaced
          here rather than in it. The bar already names the screen, so no card
          repeats the heading -- and the pill that says which batch this is
          rides beside the title, where it costs no line of its own. */}
      <div className="mb-4">
        <HelmetTitle title={t('production.entry.title')}>
          {editing ? (
            <span className="flex items-center gap-2 rounded-full bg-[rgb(var(--c-warning)/0.15)] px-2.5 py-0.5 text-xs text-[rgb(var(--c-text))]">
              {t('production.entry.editingDraft')} <strong className="tabular-nums">{editing.batchRef || `#${editing.id}`}</strong>
              <button type="button" onClick={resetForm} className="font-medium text-[rgb(var(--c-primary))] underline">
                {t('production.entry.cancel')}
              </button>
            </span>
          ) : (
            <span className="rounded-full bg-[rgb(var(--c-primary)/0.1)] px-2.5 py-0.5 text-xs font-medium text-[rgb(var(--c-primary))]">
              {t('production.entry.newBatch')}
            </span>
          )}
        </HelmetTitle>
      </div>

      {/* ---- The batch, and the recipe that may fill it. The spacing on this
          screen is kept tight on purpose: with a short list the whole batch,
          Save included, sits on a 1366x768 screen without scrolling. ---- */}
      <div className="mb-3 grid grid-cols-1 gap-3 @3xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
        <section className={`px-4 py-3 shadow-xs ${CARD}`}>
          <div className="grid grid-cols-2 gap-3 @min-[60rem]:grid-cols-[8.5rem_minmax(0,2fr)_minmax(0,3fr)]">
            <Field label={t('production.entry.productionDate')} htmlFor="productionDate">
              <InputDatePicker
                id="productionDate"
                name="productionDate"
                selectedDate={dateFromIso(form.productionDate)}
                setSelectedDate={(date) => setField('productionDate', isoFromDate(date))}
                setCurrentDate={() => undefined}
                className="w-full"
              />
            </Field>
            <Field label={t('production.entry.batchRef')} htmlFor="batchRef">
              <InputElement
                id="batchRef"
                name="batchRef"
                label=""
                placeholder={t('production.entry.batchRefPlaceholder')}
                value={form.batchRef}
                onChange={(e: any) => setField('batchRef', e.target.value)}
                className="w-full"
              />
            </Field>
            <Field label={t('production.entry.note')} htmlFor="notes" className="col-span-2 @min-[60rem]:col-span-1">
              <InputElement
                id="notes"
                name="notes"
                label=""
                placeholder={t('production.entry.notePlaceholder')}
                value={form.notes}
                onChange={(e: any) => setField('notes', e.target.value)}
                className="w-full"
              />
            </Field>
          </div>
        </section>

        {/* A recipe fills the batch: materials, tolerance and its own output.
            Everything stays editable, and other outputs are left alone. */}
        <section className={`px-4 py-3 shadow-xs ${CARD}`}>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('production.entry.recipeOptional')} htmlFor="recipeId" className="min-w-40 flex-1">
              <select
                id="recipeId"
                name="recipeId"
                value={form.recipeId}
                onChange={(event) => chooseRecipe(event.target.value)}
                className={`${FIELD_SELECT} w-full px-2 text-sm`}
              >
                <option value="">{t('production.entry.enterByHand')}</option>
                {recipeOptions.map((recipe: any) => (
                  <option key={String(recipe.id)} value={String(recipe.id)}>
                    {recipe.name}
                    {recipe.version ? ` v${recipe.version}` : ''}
                    {recipe.output_product ? ` — ${recipe.output_product}` : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('production.entry.make')} htmlFor="recipeQty" className="w-40 max-sm:min-w-40 max-sm:flex-1">
              <InputElement
                id="recipeQty"
                name="recipeQty"
                type="number"
                step="0.01"
                label=""
                placeholder={t('production.entry.recipeOwnYield')}
                value={form.recipeQty}
                onChange={(e: any) => setField('recipeQty', e.target.value)}
                className="w-full"
              />
            </Field>
            <div className="flex gap-2">
              <ButtonLoading
                onClick={refillRecipe}
                buttonLoading={false}
                label={t('production.entry.fill')}
                className="whitespace-nowrap mr-0"
                icon={<FiRefreshCcw className="text-lg" />}
              />
              {/* The cross alone, so the row never wraps at a laptop's width;
                  its word is the tooltip. */}
              {form.recipeId ? (
                <ButtonLoading
                  onClick={() => chooseRecipe('')}
                  buttonLoading={false}
                  label=""
                  title={t('production.entry.clear')}
                  variant="outline"
                  className="mr-0 px-4!"
                  icon={<FiX className="text-lg" />}
                />
              ) : null}
            </div>
          </div>
          {recipeCheck ? (
            <p className={`mt-2 ${hintCls}`}>
              {t('production.entry.filledFrom')}{' '}
              <strong className="text-[rgb(var(--c-text))]">{recipeCheck.name}</strong>
              {recipeCheck.version ? ` v${recipeCheck.version}` : ''} {t('production.entry.stillYours')}
            </p>
          ) : null}
          {recipeQtyChanged ? (
            <p role="alert" className="mt-2 text-[13px] font-medium leading-5 text-[rgb(var(--c-danger))]">
              {t('production.entry.makeQtyChangedBefore')} <strong>{t('production.entry.fill')}</strong> {t('production.entry.makeQtyChangedAfter')}
            </p>
          ) : null}
        </section>
      </div>

      {/* ---- The flow: materials in, waste and labour, products out -- and,
          as the fourth card, the register of batches already saved ---- */}
      <nav role="tablist" aria-label={t('production.entry.batchSteps')} className="mb-3 grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        {steps.map((s, i) => stepCard(s.key, i + 1, s.title, s.summary, s.filled))}
        {stepCard(
          'batches',
          <FiList className="text-sm" />,
          t('production.entry.recentBatches'),
          t(batches.length === 1 ? 'production.entry.batchOne' : 'production.entry.batchMany', { count: batches.length }),
        )}
      </nav>

      {/* ---- The open step: its body, and under it the draft's own buttons ---- */}
      <section className={`shadow-xs ${CARD}`}>
        <div className="px-4 pb-4 pt-3">
          {/* ---- Materials in ---- */}
          {tab === 'inputs' && (
            <>
              <p className={`mb-2 ${hintCls}`}>{t('production.entry.materialsInHint')}</p>
              <div className="grid grid-cols-2 items-end gap-3 @xl:grid-cols-12">
                <Field label={t('production.entry.material')} className={`col-span-2 ${linePack ? '@xl:col-span-3' : '@xl:col-span-5'}`}>
                  <ProductDropdown
                    id="inputProduct"
                    name="inputProduct"
                    onSelect={handleLineProduct}
                    defaultValue={productOption(line.productId, line.productName)}
                    value={productOption(line.productId, line.productName)}
                  />
                </Field>
                <Field label={t('production.entry.warehouse')} htmlFor="lineGodown" className="@xl:col-span-3">
                  <WarehouseDropdown
                    id="lineGodown"
                    name="lineGodown"
                    className="p-2"
                    warehouseDdl={warehouseOptions}
                    onChange={(e: any) => setLine((p) => ({ ...p, godownId: e.target.value }))}
                    defaultValue={line.godownId}
                  />
                </Field>
                {linePack && (
                  <Field label={t('production.entry.unit')} htmlFor="lineUnit" className="@xl:col-span-2">
                    <select
                      id="lineUnit"
                      name="lineUnit"
                      value={line.packUnitId ? 'pack' : 'base'}
                      onChange={(event) =>
                        setLine((p) =>
                          event.target.value === 'pack'
                            ? { ...p, packUnitId: linePack.unitId, packUnit: linePack.unit, packQty: '', qty: '' }
                            : { ...p, packUnitId: '', packUnit: '', packQty: '', qty: '' },
                        )
                      }
                      className={`${FIELD_SELECT} w-full px-2 text-sm`}
                    >
                      <option value="base">{line.unit || t('production.entry.stockUnit')}</option>
                      <option value="pack">
                        {linePack.unit} (= {linePack.size} {line.unit})
                      </option>
                    </select>
                  </Field>
                )}
                {/* What a quantity typed in packages comes to rides on the
                    label's line, so the row of fields keeps one baseline. */}
                <Field
                  label={
                    <span className="flex justify-between gap-2">
                      <span>{`${t('production.entry.quantity')}${line.packUnitId ? ` (${line.packUnit})` : line.unit ? ` (${line.unit})` : ''}`}</span>
                      {line.packUnitId && linePack && Number(line.packQty) > 0 && (
                        <span className="whitespace-nowrap tabular-nums">
                          = {round2(Number(line.packQty) * linePack.size)} {line.unit}
                        </span>
                      )}
                    </span>
                  }
                  htmlFor="lineQty"
                  className="@xl:col-span-2"
                >
                  <InputElement
                    id="lineQty"
                    name="lineQty"
                    type="number"
                    step="0.01"
                    label=""
                    placeholder="0"
                    value={line.packUnitId ? line.packQty || '' : line.qty}
                    onChange={(e: any) =>
                      setLine((p) => (p.packUnitId ? { ...p, packQty: e.target.value } : { ...p, qty: e.target.value }))
                    }
                    className="w-full"
                  />
                </Field>
                <div className="col-span-2 @xl:col-span-2">{addButton(editingLineId === null ? addLine : updateLine, editingLineId !== null)}</div>
              </div>

              <div className={`mt-3 ${tableWrap}`}>
                <table className="w-full text-left text-sm">
                  <thead className={headCls}>
                    <tr>
                      <th className={`${th} w-12`}>#</th>
                      <th className={th}>{t('production.entry.material')}</th>
                      <th className={`${th} text-right`}>{t('production.entry.quantity')}</th>
                      <th className={`${th} text-right`}>{t('production.entry.inStockOnDate')}</th>
                      <th className={`${th} w-24`} />
                    </tr>
                  </thead>
                  <tbody>
                    {form.inputs.map((row, index) => {
                      const onHand = stock[row.productId];
                      const short = onHand !== undefined && Number(row.qty) > Number(onHand);
                      return (
                        <tr key={row.id} className={rowCls}>
                          <td className={`${td} text-[rgb(var(--c-text-muted))]`}>{index + 1}</td>
                          <td className={td}>{row.productName}</td>
                          <td className={`${td} text-right tabular-nums`}>
                            {thousandSeparator(Number(row.qty))} {row.unit}
                            {row.packUnitId && (
                              <span className="ml-1 text-xs text-[rgb(var(--c-text-muted))]">
                                ({thousandSeparator(Number(row.packQty))} {row.packUnit})
                              </span>
                            )}
                          </td>
                          <td className={`${td} text-right tabular-nums ${short ? 'font-semibold !text-[rgb(var(--c-danger))]' : ''}`}>
                            {onHand === undefined ? '-' : thousandSeparator(Number(onHand))}
                            {short && <span className="ml-2 text-xs">{t('production.entry.short')}</span>}
                          </td>
                          <td className={td}>{rowActions(() => editLine(row.id), () => deleteLine(row.id))}</td>
                        </tr>
                      );
                    })}
                    {form.inputs.length === 0 && emptyRow(5, t('production.entry.noMaterialRow'))}
                  </tbody>
                </table>
              </div>

              {/* Required against what the branch holds, for the recipe as
                  chosen -- so a shortage is named even if the clerk has not
                  added that material yet. */}
              {recipeCheck ? (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold leading-5 text-[rgb(var(--c-text))]">
                    {t('production.entry.recipeNeedsAt', { qty: thousandSeparator(Number(form.recipeQty) || recipeCheck.yieldQty), unit: recipeCheck.unit })}
                  </h3>
                  <p className={`mb-2 ${hintCls}`}>
                    {t('production.entry.requiredBy', { name: recipeCheck.name, version: recipeCheck.version ? ` v${recipeCheck.version}` : '', date: form.productionDate })}
                  </p>
                  <div className={tableWrap}>
                    <table className="w-full text-left text-sm">
                      <thead className={headCls}>
                        <tr>
                          <th className={th}>{t('production.entry.material')}</th>
                          <th className={`${th} text-right`}>{t('production.entry.recipeNeeds')}</th>
                          <th className={`${th} text-right`}>{t('production.entry.inStockOnDate')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recipeCheck.lines.map((row) => {
                          const required = round2(row.baseQty * recipeFactor);
                          const onHand = stock[row.productId];
                          const short = onHand !== undefined && required > Number(onHand);

                          return (
                            <tr key={row.productId} className={rowCls}>
                              <td className={td}>{row.productName || '-'}</td>
                              <td className={`${td} text-right tabular-nums`}>
                                {thousandSeparator(required)} {row.unit}
                              </td>
                              <td className={`${td} text-right tabular-nums ${short ? 'font-semibold !text-[rgb(var(--c-danger))]' : ''}`}>
                                {onHand === undefined ? '-' : thousandSeparator(Number(onHand))}
                                {short && <span className="ml-2 text-xs">{t('production.entry.short')}</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}

          {/* ---- Waste and labour: two halves of one step, a line between ---- */}
          {tab === 'costs' && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 @3xl:grid-cols-5">
              <div className="@3xl:col-span-2">
                <h3 className="text-sm font-semibold leading-5 text-[rgb(var(--c-text))]">{t('production.entry.waste')}</h3>
                <p className={`mb-3 mt-0.5 ${hintCls}`}>{t('production.entry.wasteHint')}</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('production.entry.lostInBatch')} htmlFor="lossActual">
                    <InputElement
                      id="lossActual"
                      name="lossActual"
                      type="number"
                      step="0.001"
                      label=""
                      placeholder="0"
                      value={form.lossActual}
                      onChange={(e: any) => setField('lossActual', e.target.value)}
                      className="w-full"
                    />
                  </Field>
                  <Field label={t('production.entry.measuredIn')} htmlFor="lossBasis">
                    <InputElement
                      id="lossBasis"
                      name="lossBasis"
                      label=""
                      placeholder="kg"
                      value={form.lossBasis}
                      onChange={(e: any) => setField('lossBasis', e.target.value)}
                      className="w-full"
                    />
                  </Field>
                  <Field label={t('production.entry.normalTolerance')} htmlFor="lossTolerance">
                    <InputElement
                      id="lossTolerance"
                      name="lossTolerance"
                      type="number"
                      step="0.01"
                      min="0"
                      label=""
                      placeholder="0"
                      value={form.lossTolerance}
                      onChange={(e: any) => setField('lossTolerance', e.target.value)}
                      className="w-full"
                    />
                  </Field>
                  <Field label={t('production.entry.reasonIfAbnormal')} htmlFor="lossReason">
                    <InputElement
                      id="lossReason"
                      name="lossReason"
                      label=""
                      placeholder={t('production.entry.reasonPlaceholder')}
                      value={form.lossReason}
                      onChange={(e: any) => setField('lossReason', e.target.value)}
                      className="w-full"
                    />
                  </Field>
                </div>
              </div>

              <div className="@3xl:col-span-3 @3xl:border-l @3xl:border-[rgb(var(--c-border))] @3xl:pl-6">
                <h3 className="text-sm font-semibold leading-5 text-[rgb(var(--c-text))]">{t('production.entry.labourExpense')}</h3>
                <p className={`mb-3 mt-0.5 ${hintCls}`}>{t('production.entry.labourExpenseHint')}</p>
                <div className={`max-h-72 overflow-y-auto ${tableWrap}`}>
                  <table className="w-full text-left text-sm">
                    <thead className={`${headCls} sticky top-0`}>
                      <tr>
                        <th className={th}>{t('production.entry.voucher')}</th>
                        <th className={th}>{t('production.entry.expense')}</th>
                        <th className={`${th} text-right`}>{t('production.entry.stillFree')}</th>
                        <th className={`${th} w-32 text-right`}>{t('production.entry.spendOnBatch')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocatable.map((a) => (
                        <tr key={a.source_acc_detail_id} className={rowCls}>
                          <td className={td}>{a.voucher_no}</td>
                          <td className={td}>{a.head_name}</td>
                          <td className={`${td} text-right tabular-nums`}>{thousandSeparator(Number(a.remaining))}</td>
                          <td className={`${td} text-right`}>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={Number(a.remaining)}
                              placeholder="0"
                              aria-label={t('production.entry.spendFrom', { voucher: a.voucher_no })}
                              value={form.allocations[a.source_acc_detail_id] ?? ''}
                              onChange={(e) =>
                                setField('allocations', { ...form.allocations, [a.source_acc_detail_id]: e.target.value })
                              }
                              className={fieldClass('sm', `w-28 text-right tabular-nums ${FIELD_TRANSPARENT}`)}
                            />
                          </td>
                        </tr>
                      ))}
                      {allocatable.length === 0 &&
                        emptyRow(
                          4,
                          t('production.entry.noExpenseRow'),
                        )}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-right text-sm text-[rgb(var(--c-text))]">
                  {t('production.entry.spentOnBatch')} <strong className="ml-2 tabular-nums">{thousandSeparator(allocationTotal)}</strong>
                </p>
              </div>
            </div>
          )}

          {/* ---- Products out ---- */}
          {tab === 'output' && (
            <>
              <p className={`mb-2 ${hintCls}`}>{t('production.entry.productsOutHint')}</p>
              <div className="grid grid-cols-2 items-end gap-3 @xl:grid-cols-12">
                <Field label={t('production.entry.productMade')} className="col-span-2 @xl:col-span-4">
                  <ProductDropdown
                    id="outputProduct"
                    name="outputProduct"
                    onSelect={handleOutProduct}
                    defaultValue={productOption(outLine.productId, outLine.productName)}
                    value={productOption(outLine.productId, outLine.productName)}
                  />
                </Field>
                <Field label={t('production.entry.warehouse')} htmlFor="outputGodownId" className="@xl:col-span-2">
                  <WarehouseDropdown
                    id="outputGodownId"
                    name="outputGodownId"
                    className="p-2"
                    warehouseDdl={warehouseOptions}
                    onChange={(e: any) => setOutLine((p) => ({ ...p, godownId: e.target.value }))}
                    defaultValue={outLine.godownId}
                  />
                </Field>
                <Field
                  label={`${t('production.entry.goodQuantity')}${outLine.unit ? ` (${outLine.unit})` : ''}`}
                  htmlFor="outputQty"
                  className="@xl:col-span-2"
                >
                  <InputElement
                    id="outputQty"
                    name="outputQty"
                    type="number"
                    step="0.01"
                    label=""
                    placeholder="0"
                    value={outLine.qty}
                    onChange={(e: any) => setOutLine((p) => ({ ...p, qty: e.target.value }))}
                    className="w-full"
                  />
                </Field>
                <Field label={t('production.entry.expiryOptional')} htmlFor="outputExpiry" className="@xl:col-span-2">
                  <InputDatePicker
                    id="outputExpiry"
                    name="outputExpiry"
                    selectedDate={dateFromIso(outLine.expiry)}
                    setSelectedDate={(date) => setOutLine((p) => ({ ...p, expiry: isoFromDate(date) }))}
                    setCurrentDate={() => undefined}
                    minDate={dateFromIso(form.productionDate)}
                    isClearable
                    className="w-full"
                  />
                </Field>
                <div className="col-span-2 @xl:col-span-2">{addButton(saveOut, editingOutId !== null)}</div>
              </div>

              <div className={`mt-3 ${tableWrap}`}>
                <table className="w-full text-left text-sm">
                  <thead className={headCls}>
                    <tr>
                      <th className={`${th} w-12`}>#</th>
                      <th className={th}>{t('production.entry.product')}</th>
                      <th className={`${th} text-right`}>{t('production.entry.goodQuantity')}</th>
                      <th className={`${th}`}>{t('production.entry.expiry')}</th>
                      <th className={`${th} text-right`}>{t('production.entry.salesPrice')}</th>
                      <th className={`${th} w-36 text-right`}>{t('production.entry.shareOfCost')}</th>
                      <th className={`${th} w-24`} />
                    </tr>
                  </thead>
                  <tbody>
                    {form.outputs.map((row, index) => (
                      <tr key={row.id} className={rowCls}>
                        <td className={`${td} text-[rgb(var(--c-text-muted))]`}>{index + 1}</td>
                        <td className={td}>{row.productName}</td>
                        <td className={`${td} text-right tabular-nums`}>
                          {thousandSeparator(Number(row.qty))} {row.unit}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          {row.expiry ? displayDate(row.expiry) : <span className="text-[rgb(var(--c-text-muted))]">—</span>}
                        </td>
                        <td className={`${td} text-right tabular-nums`}>
                          {Number(row.price) > 0 ? (
                            thousandSeparator(Number(row.price))
                          ) : (
                            <span className="text-[rgb(var(--c-danger))]">{t('production.entry.notSet')}</span>
                          )}
                        </td>
                        <td className={`${td} text-right`}>
                          {form.outputs.length === 1 ? (
                            <span className="tabular-nums">100.00</span>
                          ) : (
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              aria-label={t('production.entry.shareOfCostFor', { name: row.productName })}
                              value={row.share !== '' ? row.share : autoShares[index].toFixed(2)}
                              onChange={(e) => setShare(row.id, e.target.value)}
                              className={fieldClass(
                                'sm',
                                `w-24 text-right tabular-nums ${FIELD_TRANSPARENT} ${
                                  row.share !== ''
                                    ? 'border-[rgb(var(--c-primary))]! font-semibold text-[rgb(var(--c-primary))]!'
                                    : ''
                                }`,
                              )}
                            />
                          )}
                        </td>
                        <td className={td}>{rowActions(() => editOut(row.id), () => deleteOut(row.id))}</td>
                      </tr>
                    ))}
                    {form.outputs.length === 0 && emptyRow(7, t('production.entry.noOutputRow'))}
                  </tbody>
                </table>
              </div>

              {form.outputs.length > 1 && (
                <div className="mt-3 flex flex-wrap items-center justify-end gap-4 text-sm text-[rgb(var(--c-text))]">
                  <span className={Math.abs(shareTotal - 100) > 0.01 ? 'font-semibold text-[rgb(var(--c-danger))]' : ''}>
                    {t('production.entry.sharesAddUpTo')} <strong className="tabular-nums">{shareTotal.toFixed(2)}%</strong>
                    <span className="ml-1 text-[rgb(var(--c-text-muted))]">{sharesTyped ? t('production.entry.typed') : t('production.entry.bySalesValue')}</span>
                  </span>
                  {sharesTyped && (
                    <button type="button" onClick={clearShares} className="font-medium text-[rgb(var(--c-primary))] underline">
                      {t('production.entry.shareBySalesValueAgain')}
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* ---- The register ---- */}
          {tab === 'batches' && (
            <>
              <p className={`mb-2 ${hintCls}`}>{t('production.entry.recentBatchesHint')}</p>
              <div className={tableWrap}>
                <table className="w-full text-left text-sm">
                  <thead className={headCls}>
                    <tr>
                      <th className={th}>{t('production.entry.batch')}</th>
                      <th className={th}>{t('production.entry.date')}</th>
                      <th className={th}>{t('production.entry.products')}</th>
                      <th className={th}>{t('production.entry.expiry')}</th>
                      <th className={`${th} text-right`}>{t('production.entry.unitCost')}</th>
                      <th className={th}>{t('production.entry.status')}</th>
                      <th className={`${th} text-right`} />
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((row) => {
                      const made: any[] = Array.isArray(row.outputs) ? row.outputs : [];
                      return (
                        <tr key={row.id} className={rowCls}>
                          <td className={td}>
                            <span className="font-medium">{row.batch_ref || `#${row.id}`}</span>
                            {row.vr_no && row.vr_no !== row.batch_ref && <span className="block text-xs text-[rgb(var(--c-text-muted))]">{row.vr_no}</span>}
                          </td>
                          <td className={`${td} whitespace-nowrap`}>{row.production_date}</td>
                          <td className={td}>
                            {made.length
                              ? made.map((o) => (
                                  <div key={o.product_id}>
                                    {o.product_name}
                                    <span className="ml-2 text-[rgb(var(--c-text-muted))] tabular-nums">{thousandSeparator(Number(o.qty))}</span>
                                  </div>
                                ))
                              : row.output_product}
                          </td>
                          <td className={`${td} whitespace-nowrap`}>
                            {made.length
                              ? made.map((o) => <div key={o.product_id}>{displayDate(o.expiry_date)}</div>)
                              : '—'}
                          </td>
                          <td className={`${td} text-right tabular-nums`}>
                            {made.length > 1
                              ? made.map((o) => <div key={o.product_id}>{thousandSeparator(Number(o.unit_cost))}</div>)
                              : thousandSeparator(Number(row.unit_cost))}
                          </td>
                          <td className={td}>
                            <span className={statusBadge(row.status)}>{({ draft: t('production.entry.statusDraft'), posted: t('production.entry.statusPosted'), reversed: t('production.entry.statusReversed') } as Record<string, string>)[row.status] ?? row.status}</span>
                          </td>
                          <td className={td}>
                            <div className="flex items-center justify-end gap-1">
                              {row.status === 'draft' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => post(row.id)}
                                    className={rowActionClass('success', 'mr-1 gap-1.5 rounded')}
                                  >
                                    <FiCheckCircle /> {t('production.entry.post')}
                                  </button>
                                  {rowActions(() => openBatch(row.id), () => removeDraft(row.id))}
                                </>
                              )}
                              {row.status === 'posted' && (
                                <button
                                  type="button"
                                  onClick={() => reverse(row.id)}
                                  className={rowActionClass('outline', 'gap-1.5 rounded')}
                                >
                                  <FiRotateCcw /> {t('production.entry.reverse')}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {batches.length === 0 && emptyRow(7, t('production.entry.noBatchRow'))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* The draft's buttons close the card, whichever step is open, so a
            batch can be saved from any of them; the register has nothing of
            its own to save. Held to the foot of the window, so a long list
            never pushes Save out of reach. */}
        {tab !== 'batches' && (
          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-2">
            <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('production.entry.draftMovesNoStock')}</p>
            <div className="ml-auto flex items-center gap-2">
              <ButtonLoading
                onClick={resetForm}
                buttonLoading={false}
                label={t('production.entry.startOver')}
                variant="outline"
                className="whitespace-nowrap mr-0"
                icon={<FiRefreshCcw className="text-lg" />}
              />
              <ButtonLoading
                onClick={save}
                buttonLoading={saving}
                label={editing ? t('production.entry.updateDraft') : t('production.entry.saveDraft')}
                className="whitespace-nowrap mr-0"
                icon={<FiSave className="text-lg" />}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

/* ================= LAYOUT PIECES ================= */

/** A label and the control under it. */
const Field = ({
  label,
  htmlFor,
  className = '',
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <div className={`min-w-0 ${className}`}>
    <label htmlFor={htmlFor} className="mb-1 block text-[13px] font-medium leading-4 text-[rgb(var(--c-text-muted))]">
      {label}
    </label>
    {children}
  </div>
);

export default ProductionEntry;
