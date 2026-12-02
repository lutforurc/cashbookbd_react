import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiCheckCircle, FiEdit2, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import SideDrawer from '../../../utils/components/SideDrawer';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { Input, Select } from '../../../utils/fields/FormControls';
import { FIELD_BASE, FIELD_LABEL, FIELD_PADDING, FIELD_SELECT } from '../../../../theme/fieldStyles';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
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
const INPUT = `${FIELD_BASE} ${FIELD_PADDING} w-full`;
const iso = (date: Date | null) =>
  date && !Number.isNaN(date.getTime())
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    : '';
const dmy = (value?: string | null) => (value ? (formatAppDate(String(value).slice(0, 10)) || String(value)) : '');
const num = (value: any): number | null => (value === null || value === undefined || value === '' ? null : Number(value));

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
  const [size, setSize] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<any>(null); // the flat being edited
  const [date, setDate] = useState<Date | null>(new Date());
  const [clearing, setClearing] = useState(false);
  // Lines per printed sheet (0 = all on one) and the print type size, as on every report.
  const [perPage, setPerPage] = useState<number>(25);
  const [fontSize, setFontSize] = useState<number>(11);
  // What the open flat looked like when loaded, to tell an unsaved edit.
  const [snapshot, setSnapshot] = useState('');
  // A close or a move to another flat, held while an unsaved edit is asked about.
  const [pending, setPending] = useState<null | (() => void)>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('unitFittings.printTitle') });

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
    setSize('');
    loadUnits(buildingId).catch(() => setRows([]));
  }, [buildingId, loadUnits]);

  const sizes = useMemo(
    () => Array.from(new Set(rows.map((r) => Number(r.size_sqft)).filter((s) => s > 0))).sort((a, b) => a - b),
    [rows],
  );
  const withList = rows.filter((r) => r.fitting_id).length;

  const apply = async () => {
    if (!templateId) {
      toast.error(t('unitFittings.pickTemplate'));
      return;
    }
    setBusy('apply');
    try {
      const response = await httpService.post(API_RE_FITTING_APPLY_URL, { building_id: buildingId, template_id: templateId, size_sqft: size || null });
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

  /** Take the list off every flat in view; flats with a buyer's change are kept by the server. */
  const clearAll = async () => {
    setBusy('clear');
    try {
      const response = await httpService.post(API_RE_FITTING_CLEAR_URL, { building_id: buildingId, size_sqft: size || null });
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
    setLine(index, found
      ? { new_product_id: String(found.id), new_product_name: found.name, new_brands: found.brand || '', new_unit_name: found.unit_name || line.unit_name, new_rate: String(Number(found.rate) || 0) }
      : { new_product_id: '', new_product_name: null, new_brands: '', new_unit_name: '', new_qty: '', new_rate: '' });
  };

  const dirty = !!open && JSON.stringify({ lines: open.lines, notes: open.notes }) !== snapshot;
  /** Close now, or hold the close until the unsaved edit is let go. */
  const guard = (action: () => void) => (dirty ? setPending(() => action) : action());

  const total = useMemo(() => (open ? open.lines.reduce((s: number, l: any) => s + chargeOf(l), 0) : 0), [open]);

  const saveUnit = async () => {
    setBusy('save');
    try {
      const response = await httpService.post(API_RE_FITTING_UNIT_SAVE_URL, {
        unit_id: open.unit.id,
        charge_date: iso(date),
        notes: open.notes,
        lines: open.lines.map((l: any) => ({
          product_id: l.product_id,
          brands: l.brands,
          unit_name: l.unit_name,
          qty: l.qty,
          rate: l.rate,
          new_product_id: l.new_product_id || null,
          new_brands: l.new_brands || null,
          new_unit_name: l.new_unit_name || null,
          new_qty: l.new_qty === '' ? null : l.new_qty,
          new_rate: l.new_rate === '' ? null : l.new_rate,
        })),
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
    slNo: t('unitFittings.slNo'),
    item: t('fittings.itemName'),
    qty: t('fittings.qty'),
    defaultRate: t('unitFittings.defaultRate'),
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
        message={t('unitFittings.clearAsk', { count: size ? rows.filter((r) => r.fitting_id && Number(r.size_sqft) === Number(size)).length : withList })}
        loading={busy === 'clear'}
        onConfirm={clearAll}
        onCancel={() => setClearing(false)}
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
            <div className="sm:w-40">
              <label className={`${FIELD_LABEL} text-sm`}>{t('unitFittings.size')}</label>
              <Select className={`${FIELD_SELECT} ${FIELD_PADDING} w-full`} value={size} onChange={(e) => setSize(e.target.value)}>
                <option value="">{t('unitFittings.allSizes')}</option>
                {sizes.map((s) => (
                  <option key={s} value={s}>{s} sft</option>
                ))}
              </Select>
            </div>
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
              disabled={!withList}
              onClick={() => setClearing(true)}
            />
          </>
        )}
      </div>

      {buildingId && (
        <div className="text-sm text-gray-600 dark:text-gray-300">
          {t('unitFittings.counts', { total: rows.length, withList })}
        </div>
      )}

      {buildingId && (
        <div className="overflow-x-auto rounded border border-stroke bg-white dark:border-strokedark dark:bg-boxdark">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stroke text-left dark:border-strokedark">
                <th className="p-2 text-center font-medium">{t('unitFittings.slNo')}</th>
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
              {rows.map((r, index) => (
                <tr key={r.unit_id} className={`border-b border-stroke dark:border-strokedark ${open?.unit?.id === r.unit_id ? 'bg-primary/5' : ''}`}>
                  <td className="p-2 text-center tabular-nums text-[rgb(var(--c-text-muted))]">{index + 1}</td>
                  <td className="p-2 font-medium">{r.unit_no}{r.floor ? <span className="ml-1 text-xs text-[rgb(var(--c-text-muted))]">({r.floor})</span> : null}</td>
                  <td className="p-2 text-right tabular-nums">{Number(r.size_sqft) || '-'}</td>
                  <td className="p-2">{r.customer || <span className="text-[rgb(var(--c-text-muted))]">{t('unitFittings.unsold')}</span>}</td>
                  <td className="p-2">{r.fitting_id ? r.template_name || t('unitFittings.ownList') : <span className="text-[rgb(var(--c-text-muted))]">{t('unitFittings.noList')}</span>}</td>
                  <td className="p-2 text-right tabular-nums">{Number(r.charge_total) > 0 ? money(r.charge_total) : '-'}</td>
                  <td className="p-2">{r.vr_no || '-'}</td>
                  <td className="p-2 text-right">
                    <ButtonLoading
                      label={t('unitFittings.open')}
                      icon={<FiEdit2 className="mr-1" />}
                      size="sm"
                      buttonLoading={busy === `u${r.unit_id}`}
                      onClick={() => openUnit(r.unit_id)}
                    />
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={8} className="p-3 text-center text-[rgb(var(--c-text-muted))]">{t('unitFittings.noUnits')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <SideDrawer
        open={!!open}
        onClose={() => guard(() => setOpen(null))}
        width="max-w-[1400px]"
        title={open ? (
          <span>
            {open.unit.unit_no} {open.unit.floor ? <span className="text-sm font-normal text-[rgb(var(--c-text-muted))]">({open.unit.floor})</span> : null}
            <span className="ml-2 text-base font-normal">— {open.customer || t('unitFittings.unsold')}</span>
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
              <PrintButton label={t('unitFittings.print')} onClick={() => handlePrint()} disabled={!open.lines.length} />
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
                    <tr className="border-b border-stroke text-left dark:border-strokedark">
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
                        <tr key={index} className={`border-b border-stroke align-top dark:border-strokedark ${isChanged(l) ? 'bg-amber-50 dark:bg-amber-500/10' : ''}`}>
                          <td className="p-1">
                            <div className="font-medium">{l.product_name}</div>
                            {l.brands ? <div className="text-xs text-[rgb(var(--c-text-muted))]">{l.brands}</div> : null}
                          </td>
                          <td className="p-1 text-right tabular-nums">{l.qty} {l.unit_name || ''}</td>
                          <td className="p-1 text-right tabular-nums">{money(l.rate)}</td>
                          <td className="min-w-[16rem] p-1">
                            <div className="flex items-start gap-1">
                              <div className="min-w-0 flex-1"><ProductPick id={l.new_product_id} name={l.new_product_name} onChange={(p) => pickNew(index, p)} /></div>
                              {l.new_product_id ? (
                                <button type="button" title={t('unitFittings.noChange')} className="mt-2 text-rose-600" onClick={() => pickNew(index, null)}>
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

            <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t('unitFittings.ruleHint')}</p>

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
