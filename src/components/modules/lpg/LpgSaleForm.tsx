import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiPlus, FiPrinter, FiSave, FiTrash2 } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import QuickCustomerModal from '../invoices/sales/QuickCustomerModal';
import { LpgBackButton, qty } from './lpgShared';
import { handleInputKeyDown } from '../../utils/utils-functions/handleKeyDown';
import { FIELD_LABEL } from '../../../theme/fieldStyles';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import LpgTrxItems, { blankItem, itemApiLines, itemsFromSaved, itemsTotal, type LpgItemLine } from './lpgTrxItems';
import httpService from '../../services/httpService';
import {
  LPG_TRX_API,
  LPG_TRX_ROUTES,
  ROW_ICON_CHIP,
  SECTION,
  TD,
  TH,
  acceptedEmpties,
  cylName,
  withBangla,
  CylinderSelect,
  cylOptionsOf,
  failToast,
  lpgList,
  money,
  unwrap,
  useLpgCylinders,
} from './lpgTrxShared';

type Kind = 'refill' | 'package' | 'cylinder_only' | 'empty_in';
type Line = {
  key: number;
  cyl: string;
  kind: Kind;
  qty: string;
  gas_rate: string;
  cylinder_rate: string;
  empty_cyl: string;
  empty_qty: string;
  charge: string;
  /** Edit only: the saved line's size, to pair an empty with its refill. */
  size?: string;
};

let nextKey = 1;
const blankLine = (): Line => ({ key: nextKey++, cyl: '', kind: 'refill', qty: '1', gas_rate: '', cylinder_rate: '', empty_cyl: '', empty_qty: '', charge: '' });
const str = (v: any) => (v === null || v === undefined ? '' : String(v));
const n = (v: any) => Number(v) || 0;
const CASH = 17;

const hasGas = (k: Kind) => k === 'refill' || k === 'package';
const hasCylinder = (k: Kind) => k === 'package' || k === 'cylinder_only';
const hasEmpty = (k: Kind) => k === 'refill' || k === 'empty_in';
const saleLineGas = (l: Line) => (hasGas(l.kind) ? n(l.qty) * n(l.gas_rate) : 0);
const saleLineCylinder = (l: Line) => (hasCylinder(l.kind) ? n(l.qty) * n(l.cylinder_rate) : 0);
/** The exchange charge is per empty; an empty-only line's empties are its qty box. */
const emptyCount = (l: Line) => (l.kind === 'empty_in' ? n(l.qty) : l.kind === 'refill' ? n(l.empty_qty) : 0);
const saleLineCharge = (l: Line) => emptyCount(l) * n(l.charge);

/**
 * Saved lines back into form lines: each empty_in joins the first refill of its
 * size still without an empty; one that finds none stays an "Empty back" line.
 */
const toFormLines = (saved: any[]): Line[] => {
  const form: Line[] = saved
    .filter((l) => l.kind !== 'empty_in' && l.kind !== 'item')
    .map((l) => ({
      ...blankLine(),
      cyl: str(l.lpg_cylinder_id),
      kind: l.kind,
      qty: str(l.qty),
      gas_rate: str(l.gas_rate),
      cylinder_rate: str(l.cylinder_rate),
      size: str(l.pack_size_id ?? l.size_name),
    }));
  saved
    .filter((l) => l.kind === 'empty_in')
    .forEach((e) => {
      const size = str(e.pack_size_id ?? e.size_name);
      const host = form.find((l) => l.kind === 'refill' && !l.empty_cyl && l.size === size);
      if (host) Object.assign(host, { empty_cyl: str(e.lpg_cylinder_id), empty_qty: str(e.qty), charge: n(e.charge) ? str(e.charge) : '' });
      else form.push({ ...blankLine(), cyl: str(e.lpg_cylinder_id), kind: 'empty_in', qty: str(e.qty), charge: n(e.charge) ? str(e.charge) : '' });
    });
  return form.length ? form : [blankLine()];
};

/** LPG Sale: refill (gas against an empty), package (gas + new cylinder) or cylinder only. */
const LpgSaleForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);
  const { cylinders, byId } = useLpgCylinders(t('lpgTrx:loadFailed'));

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<'' | 'save' | 'print'>('');
  const [party, setParty] = useState<{ value: any; label: string } | null>(null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [owed, setOwed] = useState<any[]>([]);
  const [lines, setLines] = useState<Line[]>([blankLine()]);
  const [items, setItems] = useState<LpgItemLine[]>([blankItem()]);
  const [discount, setDiscount] = useState('');
  const [paid, setPaid] = useState('');
  const [note, setNote] = useState('');
  // Edit: this voucher's own owed effect by size, already inside the party's owed count.
  const [ownEffect, setOwnEffect] = useState<Record<string, number>>({});
  // A branch that warns (not blocks) on short stock asks before selling anyway.
  const [shortage, setShortage] = useState<{ message: string; mode: 'save' | 'print' } | null>(null);

  useEffect(() => {
    if (!editing) return;
    setLoading(true);
    httpService
      .get(LPG_TRX_API.voucher(id))
      .then((res) => {
        const v = unwrap(res);
        if (v?.party_coa4_id) setParty({ value: v.party_coa4_id, label: v.party_name || `#${v.party_coa4_id}` });
        setDiscount(n(v?.discount) ? str(v.discount) : '');
        setPaid(str(v?.paid));
        setNote(str(v?.note));
        const saved = lpgList(v?.lines);
        setLines(toFormLines(saved));
        const savedItems = itemsFromSaved(saved);
        setItems(savedItems.length ? savedItems : [blankItem()]);
        const effect: Record<string, number> = {};
        saved.forEach((l: any) => {
          const sign = l.kind === 'refill' ? 1 : l.kind === 'empty_in' ? -1 : 0;
          if (sign) effect[str(l.size_name)] = (effect[str(l.size_name)] || 0) + sign * n(l.qty);
        });
        setOwnEffect(effect);
      })
      .catch((error) => failToast(error, t('lpgTrx:loadFailed')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // The customer's cylinders still out with them, by size.
  useEffect(() => {
    setOwed([]);
    if (!party?.value || Number(party.value) === CASH) return;
    httpService
      .get(LPG_TRX_API.partyOwed, { params: { party: party.value } })
      .then((res) => setOwed(lpgList(unwrap(res)?.rows)))
      .catch(() => setOwed([]));
  }, [party?.value]);

  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((list) =>
      list.map((line) => {
        if (line.key !== key) return line;
        const next = { ...line, ...patch };
        // A new cylinder fills its prices; typed prices stay until the cylinder changes.
        if (patch.cyl !== undefined) {
          const c = byId(patch.cyl);
          next.gas_rate = c ? str(n(c.gas_sale_price)) : '';
          next.cylinder_rate = c ? str(n(c.cylinder_sale_price)) : '';
          next.empty_cyl = patch.cyl;
          next.empty_qty = next.kind === 'refill' ? next.qty : '';
        }
        if (patch.kind !== undefined) next.empty_qty = patch.kind === 'refill' ? next.qty : '';
        // The exchange charge (per empty) refills from the rule when the empty brand changes.
        if (patch.cyl !== undefined || patch.empty_cyl !== undefined || patch.kind !== undefined) {
          const rule = acceptedEmpties(byId(next.cyl), cylinders).find((e) => Number(e.cyl.id) === Number(next.empty_cyl));
          next.charge = next.kind === 'refill' && rule?.charge ? str(rule.charge) : '';
        }
        return next;
      }),
    );

  const gas = lines.reduce((s, l) => s + saleLineGas(l), 0);
  const cylinderAmt = lines.reduce((s, l) => s + saleLineCylinder(l), 0);
  const charge = lines.reduce((s, l) => s + saleLineCharge(l), 0);
  const itemAmt = itemsTotal(items);
  const total = gas + cylinderAmt + charge + itemAmt - n(discount);
  const isCash = Number(party?.value) === CASH;
  const paidAmount = isCash ? total : n(paid);

  // Owed after this bill, by size: what is out now plus refills sold without an empty back.
  const owedAfter = (() => {
    const bySize: Record<string, number> = {};
    owed.forEach((o) => {
      const size = str(o.size_name);
      bySize[size] = (bySize[size] || 0) + n(o.owed);
    });
    Object.entries(ownEffect).forEach(([size, q]) => {
      bySize[size] = (bySize[size] || 0) - q;
    });
    lines.forEach((l) => {
      const c = byId(l.cyl);
      if (!c || !hasEmpty(l.kind)) return;
      const out = l.kind === 'refill' ? n(l.qty) : 0;
      // The empty may be another brand, but owed counts by size, which both share.
      bySize[c.size_name] = (bySize[c.size_name] || 0) + out - emptyCount(l);
    });
    return Object.entries(bySize).filter(([, q]) => q !== 0);
  })();

  const save = async (mode: 'save' | 'print', allowNegative = false) => {
    const cylLines = lines.filter((l) => l.cyl);
    if (!party) return toast.error(t('lpgTrx:needCustomer'));
    const accessories = itemApiLines(items);
    if ((!cylLines.length && !accessories.length) || cylLines.some((l) => !(n(l.qty) > 0)) || accessories.some((l) => !(l.qty > 0)))
      return toast.error(t('lpgTrx:needLines'));
    if (cylLines.some((l) => l.kind === 'refill' && n(l.empty_qty) > 0 && !l.empty_cyl)) return toast.error(t('lpgTrx:needEmptyBrand'));

    // The API takes one flat list: each refill's empties ride as their own empty_in line.
    const apiLines: any[] = [];
    cylLines.forEach((l) => {
      if (l.kind === 'empty_in') {
        apiLines.push({ lpg_cylinder_id: Number(l.cyl), kind: 'empty_in', qty: n(l.qty), charge: n(l.charge) });
        return;
      }
      apiLines.push({
        lpg_cylinder_id: Number(l.cyl),
        kind: l.kind,
        qty: n(l.qty),
        gas_rate: hasGas(l.kind) ? n(l.gas_rate) : null,
        cylinder_rate: hasCylinder(l.kind) ? n(l.cylinder_rate) : null,
      });
      if (l.kind === 'refill' && n(l.empty_qty) > 0) {
        apiLines.push({ lpg_cylinder_id: Number(l.empty_cyl), kind: 'empty_in', qty: n(l.empty_qty), charge: n(l.charge) });
      }
    });
    const body = {
      party: Number(party.value),
      discount: n(discount),
      paid: paidAmount,
      notes: note.trim() || null,
      lines: [...apiLines, ...accessories],
      ...(allowNegative ? { allow_negative: 1 } : {}),
    };

    setSaving(mode);
    try {
      const res = await httpService.post(LPG_TRX_API.save('sale', id), body);
      if (res?.data?.stock_shortage && !res.data.stock_blocked) {
        setShortage({ message: res.data.message, mode });
        return;
      }
      const saved = unwrap(res);
      toast.success(t('lpgTrx:saved', { no: saved?.vr_no ?? '' }));
      const target = saved?.id ?? id;
      if (target) navigate(`${LPG_TRX_ROUTES.view(target)}${mode === 'print' ? '?print=1' : ''}`);
    } catch (error) {
      failToast(error, t('lpgTrx:saveFailed'));
    } finally {
      setSaving('');
    }
  };


  return (
    <div className="pb-6">
      <HelmetTitle title={editing ? t('lpgTrx:titles.saleEdit') : t('lpgTrx:titles.sale')} />
      <div className="mb-3"><LpgBackButton /></div>
      {loading ? <Loader /> : null}

      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className={`${SECTION} lg:col-span-2`}>
          <label className={`${FIELD_LABEL} mb-1 block text-sm`}>{t('lpgTrx:customer')}</label>
          <DdlMultiline
            id="lpgParty"
            name="party"
            acType={'3'}
            placeholder={t('lpgTrx:pickCustomer')}
            value={party}
            onSelect={(o: any) => setParty(o?.value ? { value: o.value, label: o.label } : null)}
            onKeyDown={(e) => handleInputKeyDown(e, `cyl-${lines[0]?.key}`)}
            actionOptionLabel={t('lpgTrx:addNewCustomer')}
            onActionSelect={(typed: string = '') => {
              setNewCustomerName(typed);
              setShowNewCustomer(true);
            }}
          />
          {/* The sales invoice's own quick-add popup: the new customer is picked as soon as it is saved. */}
          <QuickCustomerModal
            isOpen={showNewCustomer}
            onClose={() => setShowNewCustomer(false)}
            initialName={newCustomerName}
            onCustomerSaved={({ id, name }) => setParty({ value: id, label: name })}
          />
          {party && !isCash ? (
            <p className="mt-2 text-sm">
              <span className="text-[rgb(var(--c-text-muted))]">{t('lpgTrx:owedNow')}: </span>
              {owed.length
                ? owed.map((o, i) => (
                    <span key={i} className="mr-3 font-medium">
                      {o.size_name}: {qty(o.owed)}
                    </span>
                  ))
                : t('lpgTrx:owedNone')}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mb-3 overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        {/* Fixed layout: typing a longer number must not push the other columns around. */}
        <table className="w-full min-w-[1200px] table-fixed text-left text-sm">
          <colgroup>
            <col className="w-10" />
            <col />
            <col className="w-24" />
            <col className="w-16" />
            <col className="w-24" />
            <col className="w-24" />
            <col className="w-32" />
            <col className="w-16" />
            <col className="w-24" />
            <col className="w-28" />
            <col className="w-12" />
          </colgroup>
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={TH}>#</th>
              <th className={TH}>{t('lpgTrx:cylinder')}</th>
              <th className={TH}>{t('lpgTrx:kind')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:qty')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:gasRate')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:cylinderRate')}</th>
              <th className={TH}>{t('lpgTrx:emptyBrand')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:emptyQty')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:chargePerEmpty')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:amount')}</th>
              <th className={TH} />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, index) => {
              const refill = l.kind === 'refill';
              const emptyOnly = l.kind === 'empty_in';
              const empties = acceptedEmpties(byId(l.cyl), cylinders);
              return (
                <tr key={l.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                  <td className={`${TD} pt-3`}>{index + 1}</td>
                  <td className={TD}>
                    <CylinderSelect
                      id={`cyl-${l.key}`}
                      name="cylinder"
                      value={l.cyl}
                      onChange={(e) => setLine(l.key, { cyl: e.target.value })}
                      onKeyDown={(e) => handleInputKeyDown(e, `kind-${l.key}`)}
                      data={[{ id: '', name: t('lpgTrx:pickCylinder') }, ...cylOptionsOf(cylinders, t, l.cyl, !emptyOnly)]}
                    />
                  </td>
                  <td className={TD}>
                    <DropdownCommon
                      id={`kind-${l.key}`}
                      name="kind"
                      value={l.kind}
                      onChange={(e) => setLine(l.key, { kind: e.target.value as Kind })}
                      onKeyDown={(e) => handleInputKeyDown(e, `qty-${l.key}`)}
                      data={[
                        { id: 'refill', name: t('lpgTrx:kinds.refill') },
                        { id: 'package', name: t('lpgTrx:kinds.package') },
                        { id: 'cylinder_only', name: t('lpgTrx:kinds.cylinder_only') },
                        { id: 'empty_in', name: t('lpgTrx:kinds.empty_back') },
                      ]}
                    />
                  </td>
                  <td className={`${TD} w-20`}>
                    <InputElement placeholder=""
                      id={`qty-${l.key}`}
                      name="qty"
                      type="number"
                      min={0}
                      value={l.qty}
                      className="text-right"
                      onChange={(e) => setLine(l.key, refill && l.empty_qty === l.qty ? { qty: e.target.value, empty_qty: e.target.value } : { qty: e.target.value })}
                      onKeyDown={(e) => handleInputKeyDown(e, emptyOnly ? `charge-${l.key}` : l.kind === 'cylinder_only' ? `crate-${l.key}` : `grate-${l.key}`)}
                    />
                  </td>
                  <td className={`${TD} w-28`}>
                    <InputElement placeholder={!hasGas(l.kind) ? '—' : ''}
                      id={`grate-${l.key}`}
                      name="gas_rate"
                      type="number"
                      min={0}
                      value={hasGas(l.kind) ? l.gas_rate : ''}
                      disabled={!hasGas(l.kind)}
                      className="text-right"
                      onChange={(e) => setLine(l.key, { gas_rate: e.target.value })}
                      onKeyDown={(e) => handleInputKeyDown(e, refill ? `ecyl-${l.key}` : `crate-${l.key}`)}
                    />
                  </td>
                  <td className={`${TD} w-28`}>
                    <InputElement placeholder={!hasCylinder(l.kind) ? '—' : ''}
                      id={`crate-${l.key}`}
                      name="cylinder_rate"
                      type="number"
                      min={0}
                      value={hasCylinder(l.kind) ? l.cylinder_rate : ''}
                      disabled={!hasCylinder(l.kind)}
                      className="text-right"
                      onChange={(e) => setLine(l.key, { cylinder_rate: e.target.value })}
                      onKeyDown={(e) => handleInputKeyDown(e, 'lpg-add-line')}
                    />
                  </td>
                  <td className={TD}>
                    {refill ? (
                      <DropdownCommon
                        id={`ecyl-${l.key}`}
                        name="empty_cylinder"
                        value={l.empty_cyl}
                        onChange={(e) => setLine(l.key, { empty_cyl: e.target.value })}
                        onKeyDown={(e) => handleInputKeyDown(e, `eqty-${l.key}`)}
                        data={[
                          { id: '', name: t('lpgTrx:pickEmpty') },
                          ...empties.map((e) => ({
                            id: String(e.cyl.id),
                            name: e.charge ? t('lpgTrx:emptyWithCharge', { name: withBangla(cylName(e.cyl), e.cyl), charge: money(e.charge) }) : withBangla(cylName(e.cyl), e.cyl),
                          })),
                        ]}
                      />
                    ) : (
                      <span className="text-[rgb(var(--c-text-muted))]">-</span>
                    )}
                  </td>
                  <td className={`${TD} w-20`}>
                    {refill ? (
                      <InputElement placeholder=""
                        id={`eqty-${l.key}`}
                        name="empty_qty"
                        type="number"
                        min={0}
                        value={l.empty_qty}
                        className="text-right"
                        onChange={(e) => setLine(l.key, { empty_qty: e.target.value })}
                        onKeyDown={(e) => handleInputKeyDown(e, `charge-${l.key}`)}
                      />
                    ) : null}
                  </td>
                  <td className={`${TD} w-28`}>
                    {refill || emptyOnly ? (
                      <InputElement placeholder=""
                        id={`charge-${l.key}`}
                        name="charge"
                        type="number"
                        min={0}
                        value={l.charge}
                        className="text-right"
                        onChange={(e) => setLine(l.key, { charge: e.target.value } as Partial<Line>)}
                        onKeyDown={(e) => handleInputKeyDown(e, 'lpg-add-line')}
                      />
                    ) : null}
                  </td>
                  <td className={`${TD} pt-3 text-right font-medium whitespace-nowrap`}>{money(saleLineGas(l) + saleLineCylinder(l) + saleLineCharge(l))}</td>
                  <td className={TD}>
                    <IconButton
                      icon={<FiTrash2 className="h-4 w-4" />}
                      tone="danger"
                      className={ROW_ICON_CHIP}
                      title={t('lpgTrx:removeLine')}
                      onClick={() => setLines((list) => (list.length > 1 ? list.filter((x) => x.key !== l.key) : [blankLine()]))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="border-t border-[rgb(var(--c-border))] p-2">
          <ButtonLoading
            id="lpg-add-line"
            variant="outline"
            label={t('lpgTrx:addLine')}
            icon={<FiPlus className="text-lg" />}
            onClick={() => {
              const next = blankLine();
              setLines((list) => [...list, next]);
              window.setTimeout(() => document.getElementById(`cyl-${next.key}`)?.focus(), 100);
            }}
          />
        </div>
      </div>

      <LpgTrxItems items={items} setItems={setItems} price="sale" cylinders={cylinders} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className={`${SECTION} grid grid-cols-1 gap-2 content-start`}>
          <InputElement placeholder="" id="lpgNote" name="note" label={t('lpgTrx:note')} value={note} onChange={(e) => setNote(e.target.value)} />
          {party && !isCash ? (
            <div className="rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
              {t('lpgTrx:owedAfter')}:{' '}
              {owedAfter.length ? owedAfter.map(([size, q]) => <span key={size} className="mr-3 font-semibold">{size}: {q}</span>) : t('lpgTrx:owedNone')}
            </div>
          ) : null}
        </div>

        <div className={`${SECTION} text-sm`}>
          {[
            ['gasTotal', gas],
            ['cylinderTotal', cylinderAmt],
            ['exchangeTotal', charge],
            ['itemsTotal', itemAmt],
          ].map(([key, value]) => (
            <div key={key as string} className="flex justify-between py-1">
              <span>{t(`lpgTrx:${key}`)}</span>
              <span>{money(value)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between gap-2 py-1">
            <span>{t('lpgTrx:discount')}</span>
            <div className="w-36">
              <InputElement placeholder="" id="lpgDiscount" name="discount" type="number" min={0} value={discount} className="text-right" onChange={(e) => setDiscount(e.target.value)} onKeyDown={(e) => handleInputKeyDown(e, isCash ? 'lpgSave' : 'lpgPaid')} />
            </div>
          </div>
          <div className="mt-1 flex justify-between border-t border-[rgb(var(--c-border))] pt-2 text-base font-semibold">
            <span>{t('lpgTrx:total')}</span>
            <span>{money(total)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1">
            <span>{t('lpgTrx:paid')}</span>
            <div className="w-36">
              {/* A cash customer settles the whole bill on the spot. */}
              <InputElement placeholder="" id="lpgPaid" name="paid" type="number" min={0} value={isCash ? str(total) : paid} disabled={isCash} className="text-right" onChange={(e) => setPaid(e.target.value)} onKeyDown={(e) => handleInputKeyDown(e, 'lpgSave')} />
            </div>
          </div>
          <div className="flex justify-between py-1 text-[rgb(var(--c-text-muted))]">
            <span>{t('lpgTrx:due')}</span>
            <span>{money(total - paidAmount)}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <ButtonLoading id="lpgSave" onClick={() => void save('save')} buttonLoading={saving === 'save'} disabled={Boolean(saving) || loading} label={t('lpgTrx:save')} icon={<FiSave className="text-base" />} />
            <ButtonLoading onClick={() => void save('print')} buttonLoading={saving === 'print'} disabled={Boolean(saving) || loading} label={t('lpgTrx:savePrint')} variant="primary" icon={<FiPrinter className="text-base" />} />
          </div>
        </div>
      </div>
      <ConfirmModal
        show={Boolean(shortage)}
        title={t('lpgTrx:shortageTitle')}
        message={shortage?.message ?? ''}
        confirmLabel={t('lpgTrx:sellAnyway')}
        cancelLabel={t('lpgTrx:cancel')}
        onCancel={() => setShortage(null)}
        onConfirm={() => {
          const mode = shortage?.mode ?? 'save';
          setShortage(null);
          void save(mode, true);
        }}
      />
    </div>
  );
};

export default LpgSaleForm;
