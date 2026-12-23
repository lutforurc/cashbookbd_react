/**
 * What the supplier billed for one purchase voucher.
 *
 * ⚠️ THE INVOICE'S OWN TOTAL, NOT THE SUM OF ITS PRODUCT LINES. A Tiles bill can
 * add carriage, the tax head and service charge on top of the goods; they are
 * posted to the ledger and stored in purchase_master.total, which is the bill's
 * own figure. Summing the details instead leaves the report short by those
 * charges -- a bill paid in full then reads a negative balance (-1,800 on the
 * first bill that carried them), which is what the desk reported.
 *
 * The details stay as the fallback: a payload without a master, or a bill from a
 * screen that stores goods only (production, electronics, labour), reads exactly
 * as it did.
 */
export const purchaseInvoiceTotal = (row: any): number => {
  const masterTotal = Number(row?.purchase_master?.total);
  if (Number.isFinite(masterTotal) && masterTotal !== 0) {
    return masterTotal;
  }

  const details = Array.isArray(row?.purchase_master?.details)
    ? row.purchase_master.details
    : [];

  return details.reduce(
    (sum: number, detail: any) =>
      sum + (Number(detail?.quantity) || 0) * (Number(detail?.purchase_price) || 0),
    0,
  );
};
/**
 * Bill charges (service charge, transportation, TDS / VAT) that are NOT already
 * inside the bill's stored total.
 *
 * A Project Purchase stores the goods alone in purchase_master.total and posts
 * the charges beside it, so the supplier owes total + charges - discount. A
 * Tiles bill stores its charges INSIDE the total, so adding them again would
 * double count. Told apart by the row itself: the total equals the goods only
 * when the charges are outside it.
 */
export const purchaseExtraCharges = (row: any): number => {
  const charges =
    (Number(row?.service_charge) || 0) +
    (Number(row?.transportation) || 0) +
    (Number(row?.tds_vat) || 0);
  if (charges <= 0) return 0;

  const details = Array.isArray(row?.purchase_master?.details) ? row.purchase_master.details : [];
  const goods = details.reduce(
    (sum: number, d: any) => sum + (Number(d?.quantity) || 0) * (Number(d?.purchase_price) || 0),
    0,
  );
  const total = Number(row?.purchase_master?.total) || 0;

  return Math.abs(total - goods) < 0.5 ? charges : 0;
};
