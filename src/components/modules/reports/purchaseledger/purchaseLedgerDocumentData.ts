import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import type { PrintBranch } from '../../../utils/utils-functions/printBranch';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { getRelevantCoaName } from '../utils/ledgerNameResolver';
import { ledgerProductLabel } from '../utils/ledgerProductLabel';
import { formatTransportationNumber } from '../../../utils/utils-functions/formatRoleName';
import { purchaseExtraCharges, purchaseInvoiceTotal } from '../utils/purchaseInvoiceTotal';

/**
 * A Purchase Ledger report, in the shape the print designer draws.
 *
 * The twin of salesLedgerDocumentData.ts -- read that one's notes, which hold
 * for this the same way, in particular the one about every per-row figure here
 * mirroring the one PurchaseLedgerPrint.tsx foots. The differences are the
 * supplier's side of the money and nothing else:
 *
 * ⚠️ A purchase's money is on the CREDIT side of its own accounts -- discount
 * coa4_id 40 and payment coa4_id 17, both read from `credit`, where the sales
 * ledger reads the same two accounts from `debit`. Taking the debit here prints
 * a supplier's ledger of zeroes.
 *
 * ⚠️ The `received` key carries what the shop PAID the supplier, because that
 * is the column the renderer knows how to foot. The designer labels it
 * "Payment" on this paper -- see ledgerHeading.
 */
export type PurchaseLedgerDocumentOptions = {
  rows: any[];
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  accountName?: string | null;
  productName?: string | null;
  branch?: PrintBranch | null;
  /** The branch's name for the heading -- see the note on the sales twin. */
  branchName?: string | null;
  showCategory?: boolean;
  /**
   * Branch > Invoice Setup > "Show Product Information in Ledger Details".
   * Undefined/false-y keeps the product lines (the report has always printed
   * them); only an explicit `false` drops them from the cell's block, leaving
   * the account and the note -- and collapses the numeric lines to ONE summary
   * line: quantity and rate read a dash, and the total is the invoice's own
   * total once. The discount is its own column and is never taken off the total.
   */
  showProductDetails?: boolean;
};

const num = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** The first matching transaction, and the first matching line in it -- the
 *  calculator's rule, kept so the printed foot and the screen's agree. */
const postedCredit = (row: any, coa4Id: number) => {
  const masters = Array.isArray(row?.acc_transaction_master)
    ? row.acc_transaction_master
    : [];

  const master = masters.find((entry: any) =>
    entry?.acc_transaction_details?.some((detail: any) => detail?.coa4_id === coa4Id),
  );

  return num(
    master?.acc_transaction_details?.find((detail: any) => detail?.coa4_id === coa4Id)?.credit,
  );
};

const dateText = (value?: Date | string | null) =>
  value ? dayjs(value).format(appDayjsFormat()) : '';

export const toPurchaseLedgerDocumentData = ({
  rows,
  startDate,
  endDate,
  accountName,
  productName,
  branch,
  branchName,
  showCategory,
  showProductDetails,
}: PurchaseLedgerDocumentOptions): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  const from = dateText(startDate);
  const to = dateText(endDate);

  const products = list.map((row) => {
    const details: any[] = Array.isArray(row?.purchase_master?.details)
      ? row.purchase_master.details
      : [];

    const coaName = getRelevantCoaName(row) ?? '';

    const label = (detail: any) => ledgerProductLabel(detail, !!showCategory);

    const perLine = (draw: (detail: any) => string) =>
      details.length ? details.map(draw) : ['-'];

    const discount = postedCredit(row, 40);
    const paid = postedCredit(row, 17);
    // The bill's own total, charges included -- see purchaseInvoiceTotal().
    const amount = purchaseInvoiceTotal(row);

    // The products alone, for the composed column's {products} token -- empty
    // when the branch has switched product information off, so the cell keeps
    // its account and its note and loses only the product lines.
    const productLines = showProductDetails === false ? [] : details.map(label);

    // The cell's block, the bespoke print's own order: the account, then a
    // product per line, then the voucher's note. Blank parts dropped, so an
    // account-less or note-less voucher leaves no empty line box behind.
    // The vehicle, written the way a plate is, under the products.
    const vehicleNo = formatTransportationNumber(row?.purchase_master?.vehicle_no);

    const block = [
      coaName,
      ...productLines,
      vehicleNo ? `Vehicle No: ${vehicleNo}` : '',
      String(row?.purchase_master?.notes ?? '').trim(),
    ].filter(Boolean);

    return {
      id: row?.id ?? row?.mtmid,
      sl: row?.sl_number,
      challan_no: row?.challan_no ?? '',
      challan_date: row?.challan_date ?? '',
      coa_name: coaName,
      vehicle_no: vehicleNo,
      // The purchase order this bill was raised against, where there is one.
      order_number: String(row?.purchase_master?.purchase_order?.order_number ?? ''),
      // That order's own note -- not the bill's (`notes`).
      order_notes: String(row?.purchase_master?.purchase_order?.notes ?? '').trim(),
      // The products alone, for the composed column's {products} token.
      products: productLines,

      // The account, then the products, then the voucher's own note: exactly
      // the block the bespoke print draws in this cell, handed over three ways
      // (LEDGER_LINE_FIELDS) -- as lines, as one line, and as the parts a
      // pattern may arrange.
      product_details_lines: block,
      product_details_flat: block.join(' '),

      // ⚠️ THE OLD NAME, KEPT FILLED. A layout saved before the ledger got its
      // own Product & Details column still points at `product_lines`, whose
      // composed pattern names the invoice's product facts and so composes to
      // nothing on a ledger row. DocumentPrint draws the row's own lines
      // wherever the pattern wrote nothing, so filling this too means such a
      // layout prints its block instead of a blank cell -- migration or no
      // migration. See retargetLedgerProductColumn in printTemplate.ts.
      product_lines: block,

      // With product information off the invoice is ONE summary line: quantity
      // and rate read a dash, and the total is the invoice's own total once.
      // The discount is a column of its own, so it is not taken off the total
      // here -- a saved layout prints the gross total beside the discount it
      // already carries, exactly as the screen does.
      qty_lines: showProductDetails === false
        ? ['-']
        : perLine((detail) => thousandSeparator(num(detail?.quantity))),
      rate_lines: showProductDetails === false
        ? ['-']
        : perLine((detail) =>
            num(detail?.purchase_price) ? thousandSeparator(num(detail.purchase_price)) : '-',
          ),
      amount_lines: showProductDetails === false
        ? [amount ? thousandSeparator(amount) : '-']
        : perLine((detail) =>
            num(detail?.purchase_price)
              ? thousandSeparator(num(detail?.quantity) * num(detail.purchase_price))
              : '-',
          ),

      qty: details.reduce((sum, detail) => sum + num(detail?.quantity), 0),
      amount,
      // Bill charges, read back from the ledger by the API (0 where none).
      service_charge: num(row?.service_charge),
      transportation: num(row?.transportation),
      tds_vat: num(row?.tds_vat),
      discount,
      received: paid,
      // ⚠️ The column the purchase paper has never had. Its foot printed the
      // report's balance as one figure with no column above it that added up to
      // it; here the column exists and the foot sums it, to the same number.
      balance: amount + purchaseExtraCharges(row) - discount - paid,
      notes: row?.purchase_master?.notes ?? '',
    };
  });

  return {
    basic: {
      report_range: from && to ? `${from} to ${to}` : from || to,
      ledger_account: accountName ?? '',
      ledger_product: productName ?? '',
      branch_name: branchName || branch?.name || '',
    },
    products,
    branch: branch ?? null,
  };
};
