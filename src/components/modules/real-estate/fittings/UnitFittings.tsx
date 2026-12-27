import { CARD } from '../../../../theme/surfaceStyles';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiCheckCircle, FiEdit2, FiFilter, FiLayers, FiPlus, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import SideDrawer from '../../../utils/components/SideDrawer';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import ToggleSwitch from '../../../utils/fields/ToggleSwitch';
import { Input, Select } from '../../../utils/fields/FormControls';
import { FIELD_BASE, FIELD_LABEL, FIELD_PADDING, FIELD_SELECT } from '../../../../theme/fieldStyles';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import Pagination from '../../../utils/utils-functions/Pagination';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import httpService from '../../../services/httpService';
import {
  API_RE_FITTING_APPLY_URL,
  API_RE_FITTING_BUILDINGS_URL,
  API_RE_FITTING_CLEAR_URL,
  API_RE_FITTING_CATALOGUE_URL,
  API_RE_FITTING_TEMPLATES_URL,
  API_RE_FITTING_UNITS_URL,
  API_RE_FITTING_UNIT_SAVE_URL,
  API_RE_FITTING_UNIT_URL,
} from '../../../services/apiRoutes';
import UnitFittingsPrint from './UnitFittingsPrint';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import { toUnitFittingsData } from '../../../utils/print-designer/papers/realEstatePapers';
import { Brand, BrandsPick, Product, ProductPick } from './FittingPickers';
import { formatAppDate } from '../../../utils/utils-functions/appDate';

/**
 * Real estate step 8, the flat half. A template goes on every flat of a
 * building in one click (flats that already have a list are skipped). Each flat
 * can then be opened: its default lines, and on any line the buyer changes,
 * what they took instead. Only changed lines are charged:
 *
 *   max(0, new rate - default rate) × min(new qty, qty) + max(0, new qty - qty) × new rate
 *
 * The server works the charge out again and posts it to the buyer's ledger.
 */

const payloadOf = (response: any) => response?.data?.data?.data;
const refusedWith = (response: any) =>
  response?.data?.success ? null : response?.data?.message || 'The server refused that.';
const money = (value: any) => thousandSeparator(Number(value) || 0, 2);
/** Units per page in the table (the print sheet keeps its own rows-per-page). */
const LIST_ROWS = 20;
const INPUT = `${FIELD_BASE} ${FIELD_PADDING} w-full`;
const iso = (date: Date | null) =>
  date && !Number.isNaN(date.getTime())
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    : '';
const dmy = (value?: string | null) => (value ? (formatAppDate(String(value).slice(0, 10)) || String(value)) : '');
const num = (value: any): number | null => (value === null || value === undefined || value === '' ? null : Number(value));

/** One colour per template, so two lists on one screen never look alike. */
const TEMPLATE_COLORS = [
  'text-sky-700 dark:text-sky-300',
  'text-violet-700 dark:text-violet-300',
  'text-rose-700 dark:text-rose-300',
  'text-teal-700 dark:text-teal-300',
  'text-indigo-700 dark:text-indigo-300',
  'text-orange-700 dark:text-orange-300',
  'text-fuchsia-700 dark:text-fuchsia-300',
  'text-lime-700 dark:text-lime-300',
];

/** The same rule as the server's UnitFittingController::lineCharge. */
export const lineCharge = (qty: number, rate: number, newQty: number | null, newRate: number | null) => {
  const nq = newQty ?? qty;
  const nr = newRate ?? rate;
  return Math.round((Math.max(0, nr - rate) * Math.min(nq, qty) + Math.max(0, nq - qty) * nr) * 100) / 100;
};

const isChanged = (l: any) =>
  !!l.new_product_id ||
  (num(l.new_qty) !== null && num(l.new_qty) !== Number(l.qty)) ||
  (num(l.new_rate) !== null && num(l.new_rate) !== Number(l.rate));

const chargeOf = (l: any) => (isChanged(l) ? lineCharge(Number(l.qty), Number(l.rate), num(l.new_qty), num(l.new_rate)) : 0);

const UnitFittings = () => {
  const { t } = useTranslation('common');
  const [buildings, setBuildings] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [buildingId, setBuildingId] = useState('');
  const [templateId, setTemplateId] = useState('');
  // The filter the table is actually showing (and the scope bulk actions use),
  // kept apart from the draft in the panel until "Show" is pressed.
  const [appliedSize, setAppliedSize] = useState('');
  const [appliedList, setAppliedList] = useState<'all' | 'with' | 'without'>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftSize, setDraftSize] = useState('');
  const [draftList, setDraftList] = useState<'all' | 'with' | 'without'>('all');
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<any>(null); // the flat being edited
  const [date, setDate] = useState<Date | null>(new Date());
  const [clearing, setClearing] = useState(false);
  // The one member whose list is being taken off, asked about on its own.
  const [unitClear, setUnitClear] = useState<any | null>(null);
  const [listPage, setListPage] = useState(1);
  // Bulk apply skips flats that already have a list. Ticking this clears the
  // lists in view first, so the chosen template replaces them -- the case of a
  // block set to the 1150 type that later needs its 1350 flats put right.
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [replaceAsk, setReplaceAsk] = useState(false);
  // A flat whose existing list would be replaced by "set this template on it".
  const [unitApply, setUnitApply] = useState<any>(null);
  // Lines per printed sheet (0 = all on one) and the print type size, as on every report.
  const [perPage, setPerPage] = useState<number>(25);
  const [fontSize, setFontSize] = useState<number>(11);
  // What the open flat looked like when loaded, to tell an unsaved edit.
  const [snapshot, setSnapshot] = useState('');
  // A close or a move to another flat, held while an unsaved edit is asked about.
  const [pending, setPending] = useState<null | (() => void)>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('unitFittings.printTitle') });
  // The branch's own Paper Layout (its two tables) when it has one, else the sheet below.
  const { printPaper, paper } = useSavedPaper('unit_fittings', t('unitFittings.printTitle'));

  useEffect(() => {
    Promise.all([
      httpService.get(API_RE_FITTING_BUILDINGS_URL),
      httpService.get(API_RE_FITTING_TEMPLATES_URL),
      httpService.get(API_RE_FITTING_CATALOGUE_URL),
    ])
      .then(([b, tp, i]) => {
        setBuildings(payloadOf(b) || []);
        setTemplates(payloadOf(tp) || []);
        setBrands(payloadOf(i)?.brands || []);
      })
      .catch(() => undefined);
  }, []);

  const loadUnits = useCallback(async (id: string) => {
    if (!id) {
      setRows([]);
      return;
    }
    const response = await httpService.get(API_RE_FITTING_UNITS_URL, { params: { building_id: id } });
    setRows(payloadOf(response) || []);
  }, []);

  useEffect(() => {
    setOpen(null);
    setAppliedSize('');
    setAppliedList('all');
    setDraftSize('');
    setDraftList('all');
    setFilterOpen(false);
    loadUnits(buildingId).catch(() => setRows([]));
  }, [buildingId, loadUnits]);

  const sizes = useMemo(
    () => Array.from(new Set(rows.map((r) => Number(r.size_sqft)).filter((s) => s > 0))).sort((a, b) => a - b),
    [rows],
  );
  // Colour follows the template's place among the building's templates, so the
  // same list keeps its colour while the table is filtered by size or status.
  const templateColors = useMemo(() => {
    const names = Array.from(
      new Set(rows.map((r) => (r.fitting_id ? String(r.template_name || '') : '')).filter(Boolean)),
    ).sort();
    const map: Record<string, string> = {};
    names.forEach((name, index) => {
      map[name] = TEMPLATE_COLORS[index % TEMPLATE_COLORS.length];
    });
    return map;
  }, [rows]);
  const filtersOn = !!appliedSize || appliedList !== 'all';
  // The flats the table shows, and the scope every bulk action works on.
  const inView = rows.filter((r) => {
    if (appliedSize && Number(r.size_sqft) !== Number(appliedSize)) return false;
    if (appliedList === 'with') return !!r.fitting_id;
    if (appliedList === 'without') return !r.fitting_id;
    return true;
  });
  const inViewWithList = inView.filter((r) => r.fitting_id).length;
  const pageCount = Math.max(1, Math.ceil(inView.length / LIST_ROWS));
  const pageRows = inView.slice((listPage - 1) * LIST_ROWS, listPage * LIST_ROWS);

  // A new building, size or list filter starts again at the first page; a
  // cleared/removed page falls back to the last one that still has rows.
  useEffect(() => {
    setListPage(1);
  }, [buildingId, appliedSize, appliedList]);

  useEffect(() => {
    setListPage((page) => Math.min(page, pageCount));
  }, [pageCount]);
  // Clearing works by size (or the whole building), not by the list-status
  // filter, so the question counts what the server will actually touch. Units
  // with a charge voucher are removed one at a time from their own row.
  const clearable = (r: any) => !!r.fitting_id && !r.vr_no && !Number(r.handed_over);
  const inViewClearable = inView.filter(clearable).length;
  const allClearable = rows.filter(clearable).length;
  const clearableCount = appliedSize ? inViewClearable : allClearable;

  const applyNow = async (replaceFirst: boolean) => {
    setBusy('apply');
    try {
      let cleared = 0;
      let kept = 0;

      if (replaceFirst) {
        const clearResponse = await httpService.post(API_RE_FITTING_CLEAR_URL, {
          building_id: buildingId,
          size_sqft: appliedSize || null,
        });
        const refusedClear = refusedWith(clearResponse);
        if (refusedClear) {
          toast.error(refusedClear);
          return;
        }
        const clearedData = payloadOf(clearResponse) || {};
        cleared = clearedData.cleared ?? 0;
        kept = clearedData.kept ?? 0;
      }

      const response = await httpService.post(API_RE_FITTING_APPLY_URL, { building_id: buildingId, template_id: templateId, size_sqft: appliedSize || null });
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return;
      }
      const d = payloadOf(response) || {};
      toast.success(
        replaceFirst
          ? t('unitFittings.replaced', { cleared, applied: d.applied ?? 0, skipped: d.skipped ?? 0, kept })
          : t('unitFittings.applied', { applied: d.applied ?? 0, skipped: d.skipped ?? 0 }),
      );
      await loadUnits(buildingId);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
    } finally {
      setBusy('');
    }
  };

  const apply = async () => {
    if (!templateId) {
      toast.error(t('unitFittings.pickTemplate'));
      return;
    }
    // Replacing is a destructive step, so it is asked about rather than done
    // on one click. With nothing to replace it behaves exactly as before.
    if (replaceExisting && inViewWithList > 0) {
      setReplaceAsk(true);
      return;
    }
    await applyNow(false);
  };

  /**
   * Put the template chosen in the toolbar on ONE flat. A flat that already has
   * a list is asked about first and, on yes, cleared for that unit only -- a
   * handed-over unit keeps it, and the apply then skips it.
   */
  const applyToUnit = async (row: any, replace: boolean) => {
    if (!templateId) {
      toast.error(t('unitFittings.pickTemplate'));
      return;
    }
    setBusy(`a${row.unit_id}`);
    try {
      if (replace) {
        const cleared = await httpService.post(API_RE_FITTING_CLEAR_URL, {
          building_id: buildingId,
          unit_id: row.unit_id,
        });
        const refusedClear = refusedWith(cleared);
        if (refusedClear) {
          toast.error(refusedClear);
          return;
        }
      }

      const response = await httpService.post(API_RE_FITTING_APPLY_URL, {
        building_id: buildingId,
        template_id: templateId,
        unit_id: row.unit_id,
      });
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return;
      }
      const d = payloadOf(response) || {};
      toast.success(t('unitFittings.applied', { applied: d.applied ?? 0, skipped: d.skipped ?? 0 }));
      await loadUnits(buildingId);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
    } finally {
      setBusy('');
    }
  };

  /** Take the list off every unit in view; handed-over units are kept by the server. */
  const clearAll = async () => {
    setBusy('clear');
    try {
      const response = await httpService.post(API_RE_FITTING_CLEAR_URL, { building_id: buildingId, size_sqft: appliedSize || null });
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return;
      }
      const d = payloadOf(response) || {};
      toast.success(t('unitFittings.cleared', { cleared: d.cleared ?? 0, kept: d.kept ?? 0 }));
      setOpen(null);
      await loadUnits(buildingId);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
    } finally {
      setBusy('');
      setClearing(false);
    }
  };

  /** One unit's list taken off on its own; its charge voucher, if any, is voided. */
  const deleteUnit = async () => {
    const row = unitClear;
    if (!row) return;
    setBusy(`d${row.unit_id}`);
    try {
      const response = await httpService.post(API_RE_FITTING_CLEAR_URL, {
        building_id: buildingId,
        unit_id: row.unit_id,
      });
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return;
      }
      const d = payloadOf(response) || {};
      if (Number(d.cleared) === 0) {
        toast.info(t('unitFittings.clearKept'));
      } else {
        toast.success(t('unitFittings.unitCleared', { unit: row.unit_no }));
      }
      setUnitClear(null);
      if (open?.unit?.id === row.unit_id) setOpen(null);
      await loadUnits(buildingId);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
    } finally {
      setBusy('');
    }
  };

  const openUnit = async (unitId: number) => {
    setBusy(`u${unitId}`);
    try {
      const response = await httpService.get(API_RE_FITTING_UNIT_URL, { params: { unit_id: unitId } });
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return;
      }
      const d = payloadOf(response);
      const next = {
        ...d,
        notes: d.fitting?.notes || '',
        lines: (d.lines || []).map((l: any) => ({
          ...l,
          qty: String(Number(l.qty)),
          rate: String(Number(l.rate)),
          new_product_id: l.new_product_id ? String(l.new_product_id) : '',
          new_brands: l.new_brands || '',
          new_qty: l.new_qty === null ? '' : String(Number(l.new_qty)),
          new_rate: l.new_rate === null ? '' : String(Number(l.new_rate)),
        })),
      };
      setOpen(next);
      setSnapshot(JSON.stringify({ lines: next.lines, notes: next.notes }));
      setPending(null);
      setDate(d.fitting?.charge_date ? new Date(`${d.fitting.charge_date}T00:00:00`) : new Date());
    } finally {
      setBusy('');
    }
  };

  const setLine = (index: number, patch: any) =>
    setOpen((o: any) => ({ ...o, lines: o.lines.map((l: any, i: number) => (i === index ? { ...l, ...patch } : l)) }));

  /** Picking what the buyer took fills its unit, brand and rate from the Product List. */
  const pickNew = (index: number, found: Product | null) => {
    const line = open.lines[index];
    // An extra item has no default quantity, so a picked product starts at one
    // of it -- otherwise its charge (new rate x quantity) would be zero.
    const extra = Number(line.qty) === 0;
    setLine(index, found
      ? {
          new_product_id: String(found.id),
          new_product_name: found.name,
          new_brands: found.brand || '',
          new_unit_name: found.unit_name || line.unit_name,
          new_rate: String(Number(found.rate) || 0),
          ...(extra && !line.new_qty ? { new_qty: '1' } : {}),
        }
      : { new_product_id: '', new_product_name: null, new_brands: '', new_unit_name: '', new_qty: '', new_rate: '' });
  };

  /** One item the buyer takes that the default list never had. */
  const addExtraItem = () =>
    setOpen((o: any) => ({
      ...o,
      lines: [
        ...o.lines,
        {
          product_id: '', product_name: '', brands: '', unit_name: '',
          qty: '0', rate: '0',
          new_product_id: '', new_product_name: null, new_brands: '', new_unit_name: '',
          new_qty: '', new_rate: '',
        },
      ],
    }));

  const removeExtraItem = (index: number) =>
    setOpen((o: any) => ({ ...o, lines: o.lines.filter((_: any, i: number) => i !== index) }));

  const dirty = !!open && JSON.stringify({ lines: open.lines, notes: open.notes }) !== snapshot;
  /** Close now, or hold the close until the unsaved edit is let go. */
  const guard = (action: () => void) => (dirty ? setPending(() => action) : action());

  const total = useMemo(() => (open ? open.lines.reduce((s: number, l: any) => s + chargeOf(l), 0) : 0), [open]);

  const saveUnit = async () => {
    // An extra item exists only on the taken side; without a product there is
    // nothing to charge and the server has no line to store.
    if (open.lines.some((l: any) => Number(l.qty) === 0 && !l.new_product_id)) {
      toast.error(t('unitFittings.extraNeedsProduct'));
      return;
    }

    setBusy('save');
    try {
      const response = await httpService.post(API_RE_FITTING_UNIT_SAVE_URL, {
        unit_id: open.unit.id,
        charge_date: iso(date),
        notes: open.notes,
        lines: open.lines.map((l: any) => {
          // An extra line carries the picked product as its base too, with a
          // zero default quantity and rate -- that is what makes the charge the
          // full new value rather than only a difference.
          const extra = Number(l.qty) === 0;
          return {
            product_id: extra ? l.new_product_id : l.product_id,
            brands: extra ? (l.new_brands || null) : l.brands,
            unit_name: extra ? (l.new_unit_name || null) : l.unit_name,
            qty: extra ? 0 : l.qty,
            rate: extra ? 0 : l.rate,
            new_product_id: l.new_product_id || null,
            new_brands: l.new_brands || null,
            new_unit_name: l.new_unit_name || null,
            new_qty: l.new_qty === '' ? null : l.new_qty,
            new_rate: l.new_rate === '' ? null : l.new_rate,
          };
        }),
      });
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return;
      }
      toast.success(response?.data?.message || t('fittings.saved'));
      await Promise.all([openUnit(open.unit.id), loadUnits(buildingId)]);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
    } finally {
      setBusy('');
    }
  };

  const printLabels = {
    printTitle: t('unitFittings.printTitle'),
    project: t('unitFittings.project'),
    building: t('unitFittings.building'),
    unit: t('unitFittings.unit'),
    size: t('unitFittings.size'),
    customer: t('unitFittings.customer'),
    date: t('unitFittings.date'),
    defaultHeading: t('unitFittings.defaultHeading'),
    changesHeading: t('unitFittings.changesHeading'),
    slNo: '#',
    item: t('fittings.itemName'),
    qty: t('fittings.qty'),
    rate: t('fittings.rate'),
    lineTotal: t('unitFittings.lineTotal'),
    taken: t('unitFittings.taken'),
    newRate: t('unitFittings.newRate'),
    charge: t('unitFittings.charge'),
    total: t('unitFittings.total'),
    voucher: t('unitFittings.voucher'),
    buyerSign: t('unitFittings.buyerSign'),
    companySign: t('unitFittings.companySign'),
    notes: t('fittings.notes'),
  };

  return (
    <div className="space-y-3">
      <HelmetTitle title={t('unitFittings.title')} />
      <ConfirmModal
        show={clearing}
        title={t('unitFittings.clearAll')}
        message={t('unitFittings.clearAsk', { count: clearableCount })}
        loading={busy === 'clear'}
        disabled={!clearableCount}
        onConfirm={clearAll}
        onCancel={() => setClearing(false)}
      />

      <ConfirmModal
        show={Boolean(unitClear)}
        title={t('unitFittings.deleteUnit')}
        message={
          unitClear?.vr_no
            ? t('unitFittings.deleteUnitAskVoucher', { unit: unitClear.unit_no, voucher: unitClear.vr_no })
            : t('unitFittings.deleteUnitAsk', { unit: unitClear?.unit_no || '' })
        }
        loading={busy === `d${unitClear?.unit_id}`}
        onConfirm={deleteUnit}
        onCancel={() => setUnitClear(null)}
      />

      <ConfirmModal
        show={replaceAsk}
        title={t('unitFittings.replaceExisting')}
        message={t('unitFittings.replaceAsk', { count: inViewWithList })}
        loading={busy === 'apply'}
        onConfirm={() => {
          setReplaceAsk(false);
          void applyNow(true);
        }}
        onCancel={() => setReplaceAsk(false)}
      />

      <ConfirmModal
        show={Boolean(unitApply)}
        title={t('unitFittings.applyToUnit')}
        message={t('unitFittings.applyToUnitAsk', { unit: unitApply?.unit_no || '' })}
        loading={busy === `a${unitApply?.unit_id}`}
        onConfirm={() => {
          const row = unitApply;
          setUnitApply(null);
          if (row) void applyToUnit(row, true);
        }}
        onCancel={() => setUnitApply(null)}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0 sm:min-w-[16rem] sm:flex-1">
          <label className={`${FIELD_LABEL} text-sm`}>{t('unitFittings.building')}</label>
          <Select className={`${FIELD_SELECT} ${FIELD_PADDING} w-full`} value={buildingId} onChange={(e) => setBuildingId(e.target.value)}>
            <option value="">{t('unitFittings.selectBuilding')}</option>
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>{b.project_name} — {b.name}</option>
            ))}
          </Select>
        </div>
        {buildingId && (
          <>
            <div className="sm:w-56">
              <label className={`${FIELD_LABEL} text-sm`}>{t('unitFittings.template')}</label>
              <Select className={`${FIELD_SELECT} ${FIELD_PADDING} w-full`} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">{t('unitFittings.pickTemplate')}</option>
                {templates.map((tp) => (
                  <option key={tp.id} value={tp.id}>{tp.name}</option>
                ))}
              </Select>
            </div>
            <ButtonLoading
              label={t('unitFittings.filter')}
              icon={<FiFilter className="mr-1" />}
              buttonLoading={false}
              onClick={() => {
                setDraftSize(appliedSize);
                setDraftList(appliedList);
                setFilterOpen((current) => !current);
              }}
            />
            <span className="pb-2" title={t('unitFittings.replaceExistingHint')}>
              <ToggleSwitch
                id="fittings-replace-existing"
                name="replaceExisting"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                label={t('unitFittings.replaceExisting')}
                labelClassName="text-sm text-[rgb(var(--c-text))]"
              />
            </span>
            <ButtonLoading
              label={t('unitFittings.applyAll')}
              icon={<FiCheckCircle className="mr-1" />}
              buttonLoading={busy === 'apply'}
              onClick={apply}
            />
            <ButtonLoading
              label={t('unitFittings.clearAll')}
              icon={<FiTrash2 className="mr-1" />}
              buttonLoading={busy === 'clear'}
              disabled={!clearableCount}
              onClick={() => setClearing(true)}
            />
          </>
        )}
      </div>

      {buildingId && filterOpen && (
        <div className={`rounded ${CARD} p-3`}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,16rem)_minmax(0,16rem)_auto] sm:items-end">
            <div>
              <label className={`${FIELD_LABEL} text-sm`}>{t('unitFittings.unitType')}</label>
              <Select className={`${FIELD_SELECT} ${FIELD_PADDING} w-full`} value={draftSize} onChange={(e) => setDraftSize(e.target.value)}>
                <option value="">{t('unitFittings.allSizes')}</option>
                {sizes.map((s) => (
                  <option key={s} value={s}>{s} sft</option>
                ))}
              </Select>
            </div>
            <div>
              <label className={`${FIELD_LABEL} text-sm`}>{t('unitFittings.listStatus')}</label>
              <Select className={`${FIELD_SELECT} ${FIELD_PADDING} w-full`} value={draftList} onChange={(e) => setDraftList(e.target.value as 'all' | 'with' | 'without')}>
                <option value="all">{t('unitFittings.allLists')}</option>
                <option value="with">{t('unitFittings.withListFilter')}</option>
                <option value="without">{t('unitFittings.withoutListFilter')}</option>
              </Select>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLoading
                label={t('unitFittings.show')}
                icon={<FiFilter className="mr-1" />}
                buttonLoading={false}
                onClick={() => {
                  setAppliedSize(draftSize);
                  setAppliedList(draftList);
                  setFilterOpen(false);
                }}
              />
              <ButtonLoading
                label={t('uiLabel.Reset')}
                buttonLoading={false}
                onClick={() => {
                  setDraftSize('');
                  setDraftList('all');
                  setAppliedSize('');
                  setAppliedList('all');
                }}
              />
            </div>
          </div>
        </div>
      )}

      {buildingId && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <span>{t('unitFittings.counts', { total: inView.length, withList: inViewWithList })}</span>
          {filtersOn && (
            <button
              type="button"
              className="text-primary underline underline-offset-2 dark:text-blue-400"
              onClick={() => {
                setDraftSize('');
                setDraftList('all');
                setAppliedSize('');
                setAppliedList('all');
              }}
            >
              {t('unitFittings.clearFilter')}
            </button>
          )}
        </div>
      )}

      {buildingId && (
        <div className={`overflow-x-auto rounded ${CARD}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[rgb(var(--c-border))] text-left">
                <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center font-medium">#</th>
                <th className="p-2 font-medium">{t('unitFittings.unit')}</th>
                <th className="p-2 text-right font-medium">{t('unitFittings.size')}</th>
                <th className="p-2 font-medium">{t('unitFittings.customer')}</th>
                <th className="p-2 font-medium">{t('unitFittings.template')}</th>
                <th className="p-2 text-right font-medium">{t('unitFittings.charge')}</th>
                <th className="p-2 font-medium">{t('unitFittings.voucher')}</th>
                <th className="p-2"></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r, index) => (
                <tr key={r.unit_id} className={`border-b border-[rgb(var(--c-border))] ${open?.unit?.id === r.unit_id ? 'bg-primary/5' : ''}`}>
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center tabular-nums text-[rgb(var(--c-text-muted))]">{(listPage - 1) * LIST_ROWS + index + 1}</td>
                  <td className="p-2 font-medium">{r.unit_no}{r.floor ? <span className="ml-1 text-xs text-[rgb(var(--c-text-muted))]">({r.floor})</span> : null}</td>
                  <td className="p-2 text-right tabular-nums">{Number(r.size_sqft) || '-'}</td>
                  <td className="p-2">
                    {r.customer ? (
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">{r.customer}</span>
                    ) : (
                      <span className="font-medium text-amber-600 dark:text-amber-400">{t('unitFittings.unsold')}</span>
                    )}
                  </td>
                  <td className="p-2">
                    {r.fitting_id && r.template_name ? (
                      <span className={`font-medium ${templateColors[r.template_name] || ''}`}>{r.template_name}</span>
                    ) : r.fitting_id ? (
                      <span className="text-[rgb(var(--c-text-muted))]">{t('unitFittings.ownList')}</span>
                    ) : (
                      <span className="text-[rgb(var(--c-text-muted))]">{t('unitFittings.noList')}</span>
                    )}
                  </td>
                  <td className="p-2 text-right tabular-nums">{Number(r.charge_total) > 0 ? money(r.charge_total) : '-'}</td>
                  <td className="p-2">{r.vr_no || '-'}</td>
                  <td className="p-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {r.fitting_id ? (
                        <button
                          type="button"
                          title={Number(r.handed_over) === 1 ? t('unitFittings.handedOverHint') : t('unitFittings.deleteUnit')}
                          aria-label={Number(r.handed_over) === 1 ? t('unitFittings.handedOverHint') : t('unitFittings.deleteUnit')}
                          disabled={Number(r.handed_over) === 1 || busy === `d${r.unit_id}`}
                          onClick={() => setUnitClear(r)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent dark:disabled:text-slate-600"
                        >
                          <FiTrash2 className="h-[18px] w-[18px]" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        title={t('unitFittings.applyToUnit')}
                        aria-label={t('unitFittings.applyToUnit')}
                        disabled={busy === `a${r.unit_id}`}
                        onClick={() => (r.fitting_id ? setUnitApply(r) : applyToUnit(r, false))}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-primary transition hover:bg-primary/10 disabled:opacity-40 dark:text-blue-400"
                      >
                        <FiLayers className="h-[18px] w-[18px]" />
                      </button>
                      <ButtonLoading
                        label={t('unitFittings.editUnit')}
                        icon={<FiEdit2 className="mr-1" />}
                        size="sm"
                        buttonLoading={busy === `u${r.unit_id}`}
                        onClick={() => openUnit(r.unit_id)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {!inView.length && (
                <tr><td colSpan={8} className="p-3 text-center text-[rgb(var(--c-text-muted))]">{t('unitFittings.noUnits')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {buildingId && inView.length > LIST_ROWS && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-[rgb(var(--c-text-muted))]">
            {t('unitFittings.showing', {
              from: (listPage - 1) * LIST_ROWS + 1,
              to: Math.min(listPage * LIST_ROWS, inView.length),
              total: inView.length,
            })}
          </span>
          <Pagination currentPage={listPage} totalPages={pageCount} handlePageChange={setListPage} />
        </div>
      )}

      <SideDrawer
        open={!!open}
        onClose={() => guard(() => setOpen(null))}
        width="max-w-[1400px]"
        title={open ? (
          <span>
            {open.unit.unit_no} {open.unit.floor ? <span className="text-sm font-normal text-[rgb(var(--c-text-muted))]">({open.unit.floor})</span> : null}
            <span className="ml-2 text-base font-normal">
              —{' '}
              {open.customer ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-300">{open.customer}</span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">{t('unitFittings.unsold')}</span>
              )}
            </span>
          </span>
        ) : ''}
        footer={open ? (
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
            <div className="sm:w-44">
              <InputDatePicker
                id="charge_date"
                name="charge_date"
                label={t('unitFittings.date')}
                className="w-full px-3 py-1"
                selectedDate={date}
                setSelectedDate={setDate}
                setCurrentDate={setDate}
                disabled={!!open.fitting?.vr_no}
              />
            </div>
            <div className="min-w-0 sm:flex-1">
              <label className={`${FIELD_LABEL} text-sm`}>{t('fittings.notes')}</label>
              <Input className={INPUT} value={open.notes} onChange={(e) => setOpen({ ...open, notes: e.target.value })} />
            </div>
            <div className="flex flex-nowrap items-end gap-2">
              <PrintRowsInput
                type="number"
                id="fittings-per-page"
                label=""
                value={perPage}
                onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                className="w-20! text-center"
              />
              <PrintFontInput
                type="number"
                id="fittings-font-size"
                label=""
                value={fontSize}
                onChange={(e: any) => setFontSize(Number(e.target.value) || 11)}
                className="w-20! text-center"
              />
              <PrintButton label={t('unitFittings.print')} onClick={() =>
                  void printPaper({
                    build: () =>
                      toUnitFittingsData({
                        unit: open.unit,
                        customer: open.customer,
                        lines: open.lines.map((l: any) => ({ ...l, charge: chargeOf(l) })),
                        total,
                        date: dmy(open.fitting?.charge_date) || dmy(iso(date)),
                        vrNo: open.fitting?.vr_no,
                        notes: open.notes,
                      }),
                    fallback: () => handlePrint(),
                    rowsPerPage: perPage,
                    fontSize,
                  })
                }
                disabled={!open.lines.length} />
              <ButtonLoading
                label={t('fittings.save')}
                icon={<FiSave className="mr-1" />}
                buttonLoading={busy === 'save'}
                disabled={!open.lines.length || !!open.fitting?.approved}
                onClick={saveUnit}
              />
            </div>
          </div>
        ) : null}
      >
        {open && (
          <>
            {open.fitting?.vr_no && (
              <div className="mb-3 text-xs text-[rgb(var(--c-text-muted))]">{t('unitFittings.voucher')}: {open.fitting.vr_no} · {dmy(open.fitting.charge_date)}</div>
            )}

            {pending && (
              <div className="mb-3 flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-100">
                <span className="flex-1">{t('unitFittings.unsavedAsk')}</span>
                <ButtonLoading label={t('unitFittings.keepEditing')} size="sm" onClick={() => setPending(null)} />
                <ButtonLoading
                  label={t('unitFittings.discard')}
                  size="sm"
                  onClick={() => {
                    const action = pending;
                    setPending(null);
                    setSnapshot(JSON.stringify({ lines: open.lines, notes: open.notes }));
                    action();
                  }}
                />
              </div>
            )}

            {!open.lines.length && <div className="mb-2 text-sm text-[rgb(var(--c-text-muted))]">{t('unitFittings.emptyList')}</div>}

            {open.lines.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[rgb(var(--c-border))] text-left">
                      <th className="min-w-[11rem] p-1 font-medium">{t('unitFittings.defaultItem')}</th>
                      <th className="w-20 p-1 text-right font-medium">{t('fittings.qty')}</th>
                      <th className="w-24 p-1 text-right font-medium">{t('unitFittings.defaultRate')}</th>
                      <th className="p-1 font-medium">{t('unitFittings.taken')}</th>
                      <th className="p-1 font-medium">{t('fittings.brands')}</th>
                      <th className="w-24 min-w-[6rem] p-1 text-right font-medium">{t('unitFittings.newQty')}</th>
                      <th className="w-28 min-w-[7rem] p-1 text-right font-medium">{t('unitFittings.newRate')}</th>
                      <th className="w-28 p-1 text-right font-medium">{t('unitFittings.charge')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {open.lines.map((l: any, index: number) => {
                      const charge = chargeOf(l);
                      return (
                        <tr key={index} className={`border-b border-[rgb(var(--c-border))] align-top ${isChanged(l) ? 'bg-amber-50 dark:bg-amber-500/10' : ''}`}>
                          <td className="p-1">
                            {Number(l.qty) === 0 ? (
                              <div className="flex items-start gap-1">
                                <span className="text-xs font-medium text-teal-700 dark:text-teal-300">{t('unitFittings.extraItem')}</span>
                                <button
                                  type="button"
                                  title={t('unitFittings.removeItem')}
                                  aria-label={t('unitFittings.removeItem')}
                                  className="text-danger"
                                  onClick={() => removeExtraItem(index)}
                                >
                                  <FiX />
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="font-medium">{l.product_name}</div>
                                {l.brands ? <div className="text-xs text-[rgb(var(--c-text-muted))]">{l.brands}</div> : null}
                              </>
                            )}
                          </td>
                          <td className="p-1 text-right tabular-nums">{Number(l.qty) === 0 ? '-' : `${l.qty} ${l.unit_name || ''}`}</td>
                          <td className="p-1 text-right tabular-nums">{Number(l.qty) === 0 ? '-' : money(l.rate)}</td>
                          <td className="min-w-[16rem] p-1">
                            <div className="flex items-start gap-1">
                              <div className="min-w-0 flex-1"><ProductPick id={l.new_product_id} name={l.new_product_name} onChange={(p) => pickNew(index, p)} /></div>
                              {l.new_product_id ? (
                                <button type="button" title={t('unitFittings.noChange')} className="mt-2 text-danger" onClick={() => pickNew(index, null)}>
                                  <FiX />
                                </button>
                              ) : null}
                            </div>
                            {!l.new_product_id && <div className="mt-0.5 text-xs text-[rgb(var(--c-text-muted))]">{t('unitFittings.noChange')}</div>}
                          </td>
                          <td className="min-w-[11rem] p-1"><BrandsPick brands={brands} value={l.new_brands} placeholder={t('fittings.pickBrands')} onChange={(text) => setLine(index, { new_brands: text })} /></td>
                          <td className="p-1"><Input className={`${INPUT} text-right`} type="number" min="0" placeholder={l.qty} value={l.new_qty} onChange={(e) => setLine(index, { new_qty: e.target.value })} /></td>
                          <td className="p-1"><Input className={`${INPUT} text-right`} type="number" min="0" placeholder={l.rate} value={l.new_rate} onChange={(e) => setLine(index, { new_rate: e.target.value })} /></td>
                          <td className={`p-1 text-right tabular-nums ${charge > 0 ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-[rgb(var(--c-text-muted))]'}`}>{money(charge)}</td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="p-2 text-right font-semibold" colSpan={7}>{t('unitFittings.total')}</td>
                      <td className="p-2 text-right font-semibold tabular-nums">{money(total)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-2">
              <ButtonLoading
                label={t('unitFittings.addItem')}
                icon={<FiPlus className="mr-1" />}
                size="sm"
                buttonLoading={false}
                onClick={addExtraItem}
              />
            </div>

            <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t('unitFittings.ruleHint')}</p>

            {paper}
            <div className="hidden">
              <UnitFittingsPrint
                ref={printRef}
                unit={open.unit}
                customer={open.customer}
                lines={open.lines.map((l: any) => ({ ...l, charge: chargeOf(l) }))}
                total={total}
                date={dmy(open.fitting?.charge_date) || dmy(iso(date))}
                vrNo={open.fitting?.vr_no}
                notes={open.notes}
                labels={printLabels}
                rowsPerPage={perPage}
                fontSize={fontSize}
              />
            </div>
          </>
        )}
      </SideDrawer>
    </div>
  );
};

export default UnitFittings;
