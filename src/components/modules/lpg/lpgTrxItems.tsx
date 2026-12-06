import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2 } from 'react-icons/fi';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import { handleInputKeyDown } from '../../utils/utils-functions/handleKeyDown';
import { ROW_ICON_CHIP, TD, TH, money, type LpgCylinder } from './lpgTrxShared';

/** An accessory line (burner, stove, regulator...): an ordinary product on an LPG bill. */
export type LpgItemLine = { key: number; product_id: string; product_name: string; unit: string; qty: string; rate: string };

let nextKey = 1;
export const blankItem = (): LpgItemLine => ({ key: nextKey++, product_id: '', product_name: '', unit: '', qty: '1', rate: '' });

const n = (v: any) => Number(v) || 0;
export const itemAmount = (l: LpgItemLine) => n(l.qty) * n(l.rate);
export const itemsTotal = (items: LpgItemLine[]) => items.reduce((s, l) => s + (l.product_id ? itemAmount(l) : 0), 0);

/** API lines (kind 'item') for the filled rows. */
export const itemApiLines = (items: LpgItemLine[]) =>
  items.filter((l) => l.product_id).map((l) => ({ kind: 'item', product_id: Number(l.product_id), qty: n(l.qty), rate: n(l.rate) }));

/** Saved 'item' lines back into form rows. */
export const itemsFromSaved = (lines: any[]): LpgItemLine[] =>
  lines
    .filter((l) => l.kind === 'item')
    .map((l) => ({
      ...blankItem(),
      product_id: String(l.product_id ?? ''),
      product_name: String(l.product_name ?? l.name ?? `#${l.product_id}`),
      unit: String(l.unit_name ?? ''),
      qty: String(l.qty ?? ''),
      rate: String(l.rate ?? l.gas_rate ?? ''),
    }));

/**
 * The Accessories table under the cylinder lines. `price` picks which price
 * fills the rate: the sales price on a sale, the purchase price on a purchase.
 */
const LpgTrxItems = ({
  items,
  setItems,
  price,
  cylinders,
}: {
  items: LpgItemLine[];
  setItems: (fn: (list: LpgItemLine[]) => LpgItemLine[]) => void;
  price: 'sale' | 'purchase';
  cylinders: LpgCylinder[];
}) => {
  const { t } = useTranslation();
  const set = (key: number, patch: Partial<LpgItemLine>) => setItems((list) => list.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  // Cylinder items are sold on the lines above, never here.
  const cylinderItems = new Set(cylinders.flatMap((c: any) => [String(c.full_item_id), String(c.empty_item_id)]));

  return (
    <div className="mb-3 overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
      <div className="bg-[rgb(var(--c-table-head))] px-2 py-1.5 text-sm font-medium">{t('lpgTrx:accessories')}</div>
      {/* Fixed layout: typing a longer number must not push the other columns around. */}
      <table className="w-full min-w-[800px] table-fixed text-left text-sm">
        <colgroup>
          <col className="w-10" />
          <col />
          <col className="w-24" />
          <col className="w-20" />
          <col className="w-32" />
          <col className="w-36" />
          <col className="w-14" />
        </colgroup>
        <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
          <tr>
            <th className={TH}>#</th>
            <th className={TH}>{t('lpgTrx:product')}</th>
            <th className={`${TH} text-right`}>{t('lpgTrx:qty')}</th>
            <th className={TH}>{t('lpgTrx:unit')}</th>
            <th className={`${TH} text-right`}>{t('lpgTrx:rate')}</th>
            <th className={`${TH} text-right`}>{t('lpgTrx:amount')}</th>
            <th className={TH} />
          </tr>
        </thead>
        <tbody>
          {items.map((l, index) => (
            <tr key={l.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
              <td className={`${TD} pt-3`}>{index + 1}</td>
              <td className={TD}>
                <ProductDropdown
                  id={`item-${l.key}`}
                  name="product"
                  value={l.product_id ? { value: l.product_id, label: l.product_name } : null}
                  onKeyDown={(e) => handleInputKeyDown(e, `iqty-${l.key}`)}
                  onSelect={(o: any) => {
                    if (o?.value && cylinderItems.has(String(o.value))) {
                      toast.error(t('lpgTrx:cylinderNotItem'));
                      return;
                    }
                    const p = price === 'sale' ? o?.label_4 : o?.label_3;
                    set(l.key, {
                      product_id: o?.value ? String(o.value) : '',
                      product_name: o?.label || '',
                      unit: o?.label_5 || '',
                      rate: p ? String(Number(p)) : '',
                    });
                  }}
                />
              </td>
              <td className={`${TD} w-24`}>
                <InputElement placeholder="" id={`iqty-${l.key}`} name="qty" type="number" min={0} value={l.qty} className="text-right" onChange={(e) => set(l.key, { qty: e.target.value })} onKeyDown={(e) => handleInputKeyDown(e, `irate-${l.key}`)} />
              </td>
              <td className={`${TD} pt-3 whitespace-nowrap`}>{l.unit || '-'}</td>
              <td className={`${TD} w-28`}>
                <InputElement placeholder="" id={`irate-${l.key}`} name="rate" type="number" min={0} value={l.rate} className="text-right" onChange={(e) => set(l.key, { rate: e.target.value })} onKeyDown={(e) => handleInputKeyDown(e, 'lpg-add-item')} />
              </td>
              <td className={`${TD} pt-3 text-right font-medium whitespace-nowrap`}>{money(itemAmount(l))}</td>
              <td className={TD}>
                <IconButton
                  icon={<FiTrash2 className="h-4 w-4" />}
                  tone="danger"
                  className={ROW_ICON_CHIP}
                  title={t('lpgTrx:removeLine')}
                  onClick={() => setItems((list) => (list.length > 1 ? list.filter((x) => x.key !== l.key) : [blankItem()]))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-[rgb(var(--c-border))] p-2">
        <ButtonLoading
          id="lpg-add-item"
          variant="outline"
          label={t('lpgTrx:addItem')}
          icon={<FiPlus className="text-lg" />}
          onClick={() => {
            const next = blankItem();
            setItems((list) => [...list, next]);
            window.setTimeout(() => document.getElementById(`item-${next.key}`)?.focus(), 100);
          }}
        />
      </div>
    </div>
  );
};

export default LpgTrxItems;
