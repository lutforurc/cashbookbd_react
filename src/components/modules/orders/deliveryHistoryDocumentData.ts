import type { DocumentData } from '../../utils/print-designer/DocumentPrint';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import type { DeliveryHistory } from './OrdersDeliveryHistory';

const num = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** The old print's way: a dash for zero, thousands separated, unit after. */
const qtyText = (value: any, unit: string) => {
  const figure = num(value);
  if (figure === 0) return '-';
  return `${thousandSeparator(figure)}${unit ? ` ${unit}` : ''}`;
};

/**
 * The screen's DeliveryHistory as a `delivery_history` paper's data. Rows are
 * copied, never re-derived; the Delivery Qty, Amount and Freight totals are
 * left to the renderer, which sums the same columns. Dates are written in the
 * branch's date format (formatAppDate); a date it cannot read prints as sent.
 */
export const toDeliveryHistoryDocumentData = (
  history: DeliveryHistory | null,
  t: (key: string, options?: any) => string,
): DocumentData => {
  const lines = history && Array.isArray(history.lines) ? history.lines : [];
  const unit = String(history?.unit ?? '');
  const date = (value: any) => (value ? formatAppDate(value) || String(value) : '');

  return {
    basic: {
      order_number: history?.orderNumber ?? '',
      order_date: date(history?.orderDate),
      order_for: history?.orderFor ?? '',
      order_type_label: history?.orderType ?? '',
      product_name: history?.productName ?? '',
      unit,
      history_order_qty: qtyText(history?.orderQty, unit),
      history_contract_qty: history?.contractQty == null ? '-' : qtyText(history.contractQty, ''),
      history_delivered_qty: qtyText(history?.deliveredQty, unit),
      history_remaining_qty: qtyText(history?.remainingQty, unit),
      history_deliveries: String(lines.length),
      history_deliveries_text:
        lines.length === 1 ? t('deliveryUi.oneDelivery') : t('deliveryUi.nDeliveries', { n: lines.length }),
    },
    products: lines.map((line) => ({
      challan_no: line?.vr_no ?? '',
      challan_date: date(line?.date),
      vehicle_no: line?.vehicle_no ?? '',
      remarks: line?.remarks ?? '',
      qty: num(line?.qty),
      unit: line?.unit ?? '',
      price: num(line?.rate),
      amount: num(line?.amount),
      freight: num(line?.freight),
      delivery_due: num(line?.due),
    })),
  };
};
