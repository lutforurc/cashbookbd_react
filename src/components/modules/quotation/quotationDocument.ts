import type { DocumentData } from '../../utils/print-designer/DocumentPrint';
import numberToWords from '../../utils/utils-functions/numberToWords';

const num = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const STATUS_LABELS: Record<number, string> = {
  1: 'Draft',
  2: 'Sent',
  3: 'Accepted',
  4: 'Rejected',
  5: 'Converted',
  6: 'Superseded',
  7: 'Partly Invoiced',
};

/**
 * GET quotation/show/{id} reshaped into the flat {basic, products} the
 * Quotation paper's catalogue (QUOTATION_FIELD_CATALOG / QUOTATION_LINE_FIELDS
 * in printTemplate.ts) reads by key. Dates stay yyyy-mm-dd strings: the
 * catalogue formats them, and formatDate() returns JSX, not text.
 */
export const toQuotationDocumentData = (payload: any): DocumentData => {
  const q = payload?.quotation ?? payload ?? {};
  const customer = q?.customer ?? payload?.customer ?? null;
  const items: any[] = Array.isArray(q?.items) ? q.items : Array.isArray(payload?.items) ? payload.items : [];

  const products = items.map((item) => {
    const qty = num(item?.qty);
    const price = num(item?.rate);

    return {
      product_name: item?.product_name ?? '',
      product_name_local: item?.product_name_local ?? '',
      code: item?.product_code ?? '',
      description: item?.description ?? '',
      qty,
      unit: item?.unit_name ?? '',
      price,
      // The server's own figure where it sent one; qty x rate otherwise.
      // VAT and discount are one amount each on the whole quote, never on a line.
      amount: item?.line_total != null ? num(item.line_total) : qty * price,
    };
  });

  const total = num(q?.total);
  const revision = num(q?.revision);

  return {
    basic: {
      party_name: customer?.name || q?.customer_name || q?.prospect_name || '',
      party_name_local: customer?.name_local || '',
      mobile: customer?.mobile || q?.prospect_mobile || '',
      manual_address: customer?.address || q?.prospect_address || '',
      quotation_no: q?.quotation_no ?? '',
      // Rev 0 is the quote itself; a blank lets hideIfEmpty drop the line.
      revision: revision > 0 ? String(revision) : '',
      quotation_date: q?.quotation_date ?? '',
      valid_until: q?.valid_until ?? '',
      status_label: q?.status_label || STATUS_LABELS[num(q?.status)] || '',
      terms: q?.terms ?? '',
      notes: q?.notes ?? '',
      created_by: q?.created_by_name ?? '',
      subtotal: num(q?.subtotal),
      discount_amount: num(q?.discount),
      vat_amount: num(q?.vat),
      // "(5%)" for a percent, blank for a Fixed amount: tokens in the totals labels.
      vat_percent_text: q?.vat_percent != null ? `(${num(q.vat_percent)}%)` : '',
      discount_percent_text: q?.discount_percent != null ? `(${num(q.discount_percent)}%)` : '',
      net_amount: total,
      amount_words: total ? numberToWords(total) : '',
    },
    products,
  };
};
