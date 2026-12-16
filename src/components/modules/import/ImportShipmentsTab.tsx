import { confirmDialog } from '../../utils/components/confirmDialog';
import { iconButtonQuiet } from '../../../theme/buttonStyles';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle, FiPlus, FiTrash2 } from 'react-icons/fi';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import { dateFromIso, fmt, isoFromDate } from './importConstants';
import type { ImportFileItem, ImportShipment, ImportShipmentQty } from './importTypes';

interface Props {
  shipments: ImportShipment[];
  setShipments: (updater: (list: ImportShipment[]) => ImportShipment[]) => void;
  items: ImportFileItem[];
  readOnly: boolean;
}

export const newShipment = (): ImportShipment => ({
  id: null,
  key: `s${Date.now()}${Math.random().toString(36).slice(2, 7)}`,
  bl_no: '',
  container_no: '',
  shipping_line: '',
  vessel: '',
  shipment_date: '',
  eta: '',
  arrival_date: '',
  free_time_until: '',
  remarks: '',
  qty: {},
});

const emptyQty: ImportShipmentQty = { shipped_qty: '', received_qty: '', short_qty: '', damaged_qty: '' };

/** Shipped on screen per saved item, across every shipment. */
export const shippedTotals = (shipments: ImportShipment[]) => {
  const totals: Record<string, number> = {};
  shipments.forEach((s) =>
    Object.entries(s.qty).forEach(([itemId, q]) => {
      totals[itemId] = (totals[itemId] || 0) + (Number(q.shipped_qty) || 0);
    }),
  );
  return totals;
};

/** The saved items whose shipped total runs past the ordered qty. */
export const overShipped = (shipments: ImportShipment[], items: ImportFileItem[]) => {
  const totals = shippedTotals(shipments);
  return items.filter((i) => i.id && (totals[String(i.id)] || 0) > (Number(i.qty) || 0) + 0.0005);
};

/**
 * The file's shipments: one card per BL with its dates, and per item what was
 * shipped, received, short and damaged. Only saved items can be shipped.
 */
const ImportShipmentsTab = ({ shipments, setShipments, items, readOnly }: Props) => {
  const { t } = useTranslation('common');
  const savedItems = items.filter((i) => i.id);
  const totals = shippedTotals(shipments);

  const patch = (key: string, changes: Partial<ImportShipment>) =>
    setShipments((list) => list.map((s) => (s.key === key ? { ...s, ...changes } : s)));

  const patchQty = (key: string, itemId: string, field: keyof ImportShipmentQty, value: string) =>
    setShipments((list) =>
      list.map((s) => (s.key === key ? { ...s, qty: { ...s.qty, [itemId]: { ...(s.qty[itemId] || emptyQty), [field]: value } } } : s)),
    );

  const th = 'px-2 py-2 font-medium whitespace-nowrap';
  const td = 'px-2 py-1.5 align-top text-[rgb(var(--c-text))]';

  const text = (s: ImportShipment, field: keyof ImportShipment, label: string) => (
    <InputElement
      id={`${field}-${s.key}`}
      name={String(field)}
      label={label}
      placeholder=""
      value={String(s[field] ?? '')}
      disabled={readOnly}
      onChange={(e) => patch(s.key, { [field]: e.target.value } as any)}
      className="w-full"
    />
  );

  const date = (s: ImportShipment, field: keyof ImportShipment, label: string) => (
    <InputDatePicker
      id={`${field}-${s.key}`}
      name={String(field)}
      label={label}
      selectedDate={dateFromIso(s[field] as string)}
      setSelectedDate={(d) => patch(s.key, { [field]: isoFromDate(d) } as any)}
      setCurrentDate={() => undefined}
      disabled={readOnly}
      isClearable={!readOnly}
      className="w-full"
    />
  );

  const qtyInput = (s: ImportShipment, itemId: string, field: keyof ImportShipmentQty) => (
    <div className="w-24">
      <InputElement
        id={`${field}-${s.key}-${itemId}`}
        name={field}
        type="number"
        step="any"
        placeholder=""
        value={String(s.qty[itemId]?.[field] ?? '')}
        disabled={readOnly}
        onChange={(e) => patchQty(s.key, itemId, field, e.target.value)}
        className="w-full"
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {savedItems.length === 0 && <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.shipmentsNeedItems')}</p>}

      {shipments.map((s, index) => (
        <section key={s.key} className="rounded-md border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[rgb(var(--c-text))]">
              {t('importFile.shipmentNo', { n: index + 1 })}
              {s.bl_no ? ` · ${s.bl_no}` : ''}
            </h3>
            {!readOnly && (
              <button
                type="button"
                onClick={async () => (await confirmDialog(t('importFile.confirmRemoveShipment'))) && setShipments((list) => list.filter((x) => x.key !== s.key))}
                className={iconButtonQuiet('danger', 'rounded')}
                aria-label={t('importFile.removeShipment')}
                title={t('importFile.removeShipment')}
              >
                <FiTrash2 />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            {text(s, 'bl_no', t('importFile.blNo'))}
            {text(s, 'container_no', t('importFile.containerNo'))}
            {text(s, 'shipping_line', t('importFile.shippingLine'))}
            {text(s, 'vessel', t('importFile.vessel'))}
            {date(s, 'shipment_date', t('importFile.shipmentDate'))}
            {date(s, 'eta', t('importFile.eta'))}
            {date(s, 'arrival_date', t('importFile.arrivalDate'))}
            {date(s, 'free_time_until', t('importFile.freeTimeUntil'))}
            <div className="md:col-span-2 lg:col-span-4">{text(s, 'remarks', t('importFile.remarks'))}</div>
          </div>

          {savedItems.length > 0 && (
            <div className="mt-3 overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
                  <tr>
                    <th className={th}>{t('importFile.product')}</th>
                    <th className={`${th} text-right`}>{t('importFile.shippedOfOrdered')}</th>
                    <th className={th}>{t('importFile.shippedQty')}</th>
                    <th className={th}>{t('importFile.receivedQty')}</th>
                    <th className={th}>{t('importFile.shortQty')}</th>
                    <th className={th}>{t('importFile.damagedQty')}</th>
                  </tr>
                </thead>
                <tbody>
                  {savedItems.map((item) => {
                    const itemId = String(item.id);
                    const over = (totals[itemId] || 0) > (Number(item.qty) || 0) + 0.0005;
                    return (
                      <tr key={itemId} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                        <td className={`${td} py-3`}>{item.product_name || item.description || `#${itemId}`}</td>
                        <td className={`${td} py-3 text-right whitespace-nowrap ${over ? 'font-semibold text-[rgb(var(--c-danger))]' : ''}`}>
                          {over && <FiAlertTriangle className="mr-1 inline" aria-label={t('importFile.overShipped')} />}
                          {fmt(totals[itemId] || 0)} / {fmt(item.qty)}
                        </td>
                        <td className={td}>{qtyInput(s, itemId, 'shipped_qty')}</td>
                        <td className={td}>{qtyInput(s, itemId, 'received_qty')}</td>
                        <td className={td}>{qtyInput(s, itemId, 'short_qty')}</td>
                        <td className={td}>{qtyInput(s, itemId, 'damaged_qty')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      {shipments.length === 0 && <p className="py-4 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.noShipments')}</p>}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLoading
            onClick={() => setShipments((list) => [...list, newShipment()])}
            buttonLoading={false}
            label={t('importFile.addShipment')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
          <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.shipmentsHint')}</p>
        </div>
      )}
    </div>
  );
};

export default ImportShipmentsTab;
