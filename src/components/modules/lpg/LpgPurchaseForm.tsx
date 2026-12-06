import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiPlus, FiSave, FiTrash2 } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { handleInputKeyDown } from '../../utils/utils-functions/handleKeyDown';
import { FIELD_LABEL } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import LpgTrxItems, { blankItem, itemApiLines, itemsFromSaved, itemsTotal, type LpgItemLine } from './lpgTrxItems';
import { LpgBackButton } from './lpgShared';
import { LPG_TRX_API, LPG_TRX_ROUTES, ROW_ICON_CHIP, SECTION, TD, TH, CylinderSelect, cylOptionsOf, failToast, lpgList, money, unwrap, useLpgCylinders } from './lpgTrxShared';

type Line = { key: number; cyl: string; empty_out: string; full_in: string; new_qty: string; gas_rate: string; cylinder_rate: string };

let nextKey = 1;
const blankLine = (): Line => ({ key: nextKey++, cyl: '', empty_out: '', full_in: '', new_qty: '', gas_rate: '', cylinder_rate: '' });
const str = (v: any) => (v === null || v === undefined ? '' : String(v));
const n = (v: any) => Number(v) || 0;
/** Gas on every full that comes in, plus the shell price of new cylinders bought. */
const lineAmount = (l: Line) => (n(l.full_in) + n(l.new_qty)) * n(l.gas_rate) + n(l.new_qty) * n(l.cylinder_rate);

/** Refill Purchase from the LPG company: empties sent, fulls received, new cylinders bought. */
const LpgPurchaseForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);
  const { cylinders, byId } = useLpgCylinders(t('lpgTrx:loadFailed'));

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [party, setParty] = useState<{ value: any; label: string } | null>(null);
  const [lines, setLines] = useState<Line[]>([blankLine()]);
  const [items, setItems] = useState<LpgItemLine[]>([blankItem()]);
  const [paid, setPaid] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!editing) return;
    setLoading(true);
    httpService
      .get(LPG_TRX_API.voucher(id))
      .then((res) => {
        const v = unwrap(res);
        if (v?.party_coa4_id) setParty({ value: v.party_coa4_id, label: v.party_name || `#${v.party_coa4_id}` });
        setPaid(str(v?.paid));
        setNote(str(v?.note));
        // Saved lines (empty_out / refill / package) fold back into one form line per cylinder.
        const byCyl = new Map<string, Line>();
        const saved = lpgList(v?.lines);
        const savedItems = itemsFromSaved(saved);
        setItems(savedItems.length ? savedItems : [blankItem()]);
        saved.filter((l: any) => l.kind !== 'item').forEach((l: any) => {
          const key = str(l.lpg_cylinder_id);
          const line = byCyl.get(key) ?? { ...blankLine(), cyl: key };
          if (l.kind === 'empty_out') line.empty_out = str(n(line.empty_out) + n(l.qty));
          if (l.kind === 'refill') line.full_in = str(n(line.full_in) + n(l.qty));
          if (l.kind === 'package') {
            line.new_qty = str(n(line.new_qty) + n(l.qty));
            line.cylinder_rate = str(l.cylinder_rate);
          }
          if (l.kind !== 'empty_out') line.gas_rate = str(l.gas_rate);
          byCyl.set(key, line);
        });
        setLines(byCyl.size ? [...byCyl.values()] : [blankLine()]);
      })
      .catch((error) => failToast(error, t('lpgTrx:loadFailed')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((list) =>
      list.map((l) => {
        if (l.key !== key) return l;
        const next = { ...l, ...patch };
        if (patch.cyl !== undefined) {
          const c = byId(patch.cyl);
          next.gas_rate = c ? str(n(c.gas_purchase_price)) : '';
          next.cylinder_rate = c ? str(n(c.cylinder_cost)) : '';
        }
        return next;
      }),
    );

  const cylinderTotal = lines.reduce((s, l) => s + lineAmount(l), 0);
  const itemAmt = itemsTotal(items);
  const total = cylinderTotal + itemAmt;

  const save = async () => {
    const cylLines = lines.filter((l) => l.cyl);
    const accessories = itemApiLines(items);
    if (!party) return toast.error(t('lpgTrx:needSupplier'));
    if ((!cylLines.length && !accessories.length) || cylLines.some((l) => !(n(l.empty_out) + n(l.full_in) + n(l.new_qty) > 0)) || accessories.some((l) => !(l.qty > 0)))
      return toast.error(t('lpgTrx:needLines'));

    setSaving(true);
    try {
      const saved = unwrap(
        await httpService.post(LPG_TRX_API.save('purchase', id), {
          party: Number(party.value),
          paid: n(paid),
          notes: note.trim() || null,
          // One form line is up to three API lines: empties sent, fulls for refill, new cylinders.
          lines: cylLines.flatMap((l) => {
            const cyl = Number(l.cyl);
            return [
              n(l.empty_out) > 0 && { lpg_cylinder_id: cyl, kind: 'empty_out', qty: n(l.empty_out) },
              n(l.full_in) > 0 && { lpg_cylinder_id: cyl, kind: 'refill', qty: n(l.full_in), gas_rate: n(l.gas_rate) },
              n(l.new_qty) > 0 && { lpg_cylinder_id: cyl, kind: 'package', qty: n(l.new_qty), gas_rate: n(l.gas_rate), cylinder_rate: n(l.cylinder_rate) },
            ].filter(Boolean);
          }).concat(accessories as any[]),
        }),
      );
      toast.success(t('lpgTrx:saved', { no: saved?.vr_no ?? '' }));
      const target = saved?.id ?? id;
      if (target) navigate(LPG_TRX_ROUTES.view(target));
    } catch (error) {
      failToast(error, t('lpgTrx:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const num = (l: Line, field: keyof Line, next: string) => (
    <InputElement placeholder=""
      id={`${field}-${l.key}`}
      name={field}
      type="number"
      min={0}
      value={l[field] as string}
      className="text-right"
      onChange={(e) => setLine(l.key, { [field]: e.target.value } as Partial<Line>)}
      onKeyDown={(e) => handleInputKeyDown(e, next)}
    />
  );

  return (
    <div className="pb-6">
      <HelmetTitle title={editing ? t('lpgTrx:titles.purchaseEdit') : t('lpgTrx:titles.purchase')} />
      <div className="mb-3"><LpgBackButton /></div>
      {loading ? <Loader /> : null}

      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className={`${SECTION} lg:col-span-2`}>
          <label className={`${FIELD_LABEL} mb-1 block text-sm`}>{t('lpgTrx:supplier')}</label>
          <DdlMultiline
            id="lpgParty"
            name="party"
            acType={'3'}
            placeholder={t('lpgTrx:pickSupplier')}
            value={party}
            onSelect={(o: any) => setParty(o?.value ? { value: o.value, label: o.label } : null)}
            onKeyDown={(e) => handleInputKeyDown(e, `cyl-${lines[0]?.key}`)}
          />
        </div>
      </div>

      <div className="mb-3 overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        {/* Fixed layout: typing a longer number must not push the other columns around. */}
        <table className="w-full min-w-[950px] table-fixed text-left text-sm">
          <colgroup>
            <col className="w-10" />
            <col />
            <col className="w-28" />
            <col className="w-28" />
            <col className="w-28" />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-36" />
            <col className="w-14" />
          </colgroup>
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={TH}>#</th>
              <th className={TH}>{t('lpgTrx:cylinder')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:emptiesSent')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:fullsReceived')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:newBought')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:gasPrice')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:cylinderPrice')}</th>
              <th className={`${TH} text-right`}>{t('lpgTrx:amount')}</th>
              <th className={TH} />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, index) => (
              <tr key={l.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={`${TD} pt-3`}>{index + 1}</td>
                <td className={TD}>
                  <CylinderSelect
                    id={`cyl-${l.key}`}
                    name="cylinder"
                    value={l.cyl}
                    onChange={(e) => setLine(l.key, { cyl: e.target.value })}
                    onKeyDown={(e) => handleInputKeyDown(e, `empty_out-${l.key}`)}
                    data={[
                      { id: '', name: t('lpgTrx:pickCylinder') },
                      ...cylOptionsOf(cylinders, t, l.cyl, true),
                    ]}
                  />
                </td>
                <td className={`${TD} w-24`}>{num(l, 'empty_out', `full_in-${l.key}`)}</td>
                <td className={`${TD} w-24`}>{num(l, 'full_in', `new_qty-${l.key}`)}</td>
                <td className={`${TD} w-24`}>{num(l, 'new_qty', `gas_rate-${l.key}`)}</td>
                <td className={`${TD} w-28`}>{num(l, 'gas_rate', `cylinder_rate-${l.key}`)}</td>
                <td className={`${TD} w-28`}>{num(l, 'cylinder_rate', 'lpg-add-line')}</td>
                <td className={`${TD} pt-3 text-right font-medium whitespace-nowrap`}>{money(lineAmount(l))}</td>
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
            ))}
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

      <LpgTrxItems items={items} setItems={setItems} price="purchase" cylinders={cylinders} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className={`${SECTION} content-start`}>
          <InputElement placeholder="" id="lpgNote" name="note" label={t('lpgTrx:note')} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className={`${SECTION} text-sm`}>
          <div className="flex justify-between py-1">
            <span>{t('lpgTrx:cylinderLinesTotal')}</span>
            <span>{money(cylinderTotal)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span>{t('lpgTrx:itemsTotal')}</span>
            <span>{money(itemAmt)}</span>
          </div>
          <div className="flex justify-between border-b border-[rgb(var(--c-border))] pb-2 text-base font-semibold">
            <span>{t('lpgTrx:total')}</span>
            <span>{money(total)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1">
            <span>{t('lpgTrx:paid')}</span>
            <div className="w-36">
              <InputElement placeholder="" id="lpgPaid" name="paid" type="number" min={0} value={paid} className="text-right" onChange={(e) => setPaid(e.target.value)} onKeyDown={(e) => handleInputKeyDown(e, 'lpgSave')} />
            </div>
          </div>
          <div className="flex justify-between py-1 text-[rgb(var(--c-text-muted))]">
            <span>{t('lpgTrx:due')}</span>
            <span>{money(total - n(paid))}</span>
          </div>
          <div className="mt-3">
            <ButtonLoading id="lpgSave" onClick={() => void save()} buttonLoading={saving} disabled={saving || loading} label={t('lpgTrx:save')} icon={<FiSave className="text-base" />} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default LpgPurchaseForm;
