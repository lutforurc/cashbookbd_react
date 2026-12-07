import React, {
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { isModuleOn } from '../branch/branchModules';
import { LPG_TRX_ROUTES, LPG_VOUCHER_PREFIXES, lpgVoucherIdFor } from '../lpg/lpgTrxShared';

import { electronicsSalesPrint } from '../invoices/sales/electronicsSalesSlice';
import httpService from '../../services/httpService';
import {
  API_PRODUCT_IN_DETAILS_URL,
  API_PRODUCT_OUT_DETAILS_URL,
  API_PRODUCTION_VOUCHER_TYPES_URL,
  API_VOUCHER_TYPE_URL,
  API_DELIVERY_LIST_URL,
  API_DELIVERY_PRINT_DATA_URL,
  API_DELIVERY_CANCEL_REMAINING_PRINT_URL,
} from '../../services/apiRoutes';

/**
 * Which production voucher a number prefix is, if it is one.
 *
 * ⚠️ FOR THE TYPES WHOSE NUMBER IS NOT FIXED. The production vouchers are
 * created by name, and each database gives them its own next free id -- 27 and
 * 28 on one, something else on the next -- so they cannot be cases in the
 * switch below. The two ids are read once and kept for the session.
 */
let productionTypeIds: Record<string, string> | null = null;

const productionVoucherKind = async (prefix: string): Promise<string | undefined> => {
  if (!productionTypeIds) {
    const res = await httpService.get(API_PRODUCTION_VOUCHER_TYPES_URL);
    const ids = res?.data?.data?.data ?? res?.data?.data ?? {};
    productionTypeIds = Object.fromEntries(
      Object.entries(ids)
        .filter(([, id]) => id != null)
        .map(([kind, id]) => [String(id), kind]),
    );
  }
  return productionTypeIds[prefix];
};

/**
 * Which voucher type NAME a number prefix is -- for the Delivery and the
 * Credit Note vouchers.
 *
 * ⚠️ SAME REASON AS THE PRODUCTION TYPES ABOVE. The "Delivery" and "Credit
 * Note" acc_vr_type rows are created by name by the patch command, so their ids
 * differ per database (Delivery 24 and Credit Note 31 on one). The voucher-type
 * list is read once per session and the prefix answered by name.
 */
let voucherTypeNames: Record<string, string> | null = null;

const voucherTypeName = async (prefix: string): Promise<string> => {
  if (voucherTypeNames === null) {
    const res = await httpService.post(API_VOUCHER_TYPE_URL, {});
    const types = res?.data?.data?.data ?? res?.data?.data ?? [];
    voucherTypeNames = Object.fromEntries(
      (Array.isArray(types) ? types : [])
        .filter((type: any) => type?.id != null)
        .map((type: any) => [String(type.id), String(type?.name ?? '').trim().toLowerCase()]),
    );
  }
  return voucherTypeNames[prefix] ?? '';
};

import ElectronicsSalesInvoicePrint from '../invoices/sales/ElectronicsSalesInvoicePrint';
import PurchaseInvoicePrint from './print_items/PurchaseInvoicePrint';
import CashPaymentPrint from './print_items/CashPaymentPrint';
import CashReceivedPrint from './print_items/CashReceivedPrint';
import ReturnPrint from './print_items/ReturnPrint';
import JournalVoucherPrint from './print_items/JournalVoucherPrint';
import ItemPurchasePrint from './print_items/ItemPurchasePrint';
import ProductInSlipPrint from '../product-in/ProductInSlipPrint';
import ProductOutSlipPrint from '../product-out/ProductOutSlipPrint';
import DeliveryPrint from '../delivery/DeliveryPrint';
import CreditNotePrint from '../delivery/CreditNotePrint';

type Props = {
  rowsPerPage: number;
  fontSize: number;
};

type PrintPayload = {
  mt?: number | null;
  voucher_no?: string;
  status?: number;
  include_deleted?: boolean;
  recycle_bin?: boolean;
};

const isValidMtmId = (value: any) =>
  Number.isFinite(Number(value)) && Number(value) > 0;

const getPrintMtmId = (row: any) => {
  const directId = [
    row?.mtm_id,
    row?.smtm_id,
    row?.main_trx_id,
    row?.main_transaction_id,
    row?.main_trx_master_id,
    row?.main_transaction_master_id,
    row?.main_trx_master?.id,
    row?.main_transaction_master?.id,
    row?.main_transaction?.id,
    row?.main_transaction?.main_trx_id,
    row?.transaction?.main_trx_id,
    row?.transaction?.mtm_id,
    row?.transaction?.id,
    row?.voucher_id,
    row?.trx_id,
    row?.transaction_id,
    row?.main_id,
    row?.mt_id,
    row?.mtmid,
    row?.mtmId,
    row?.mid,
  ].find(isValidMtmId);

  if (directId) return directId;

  if (Number(row?.status) === 0 || row?.fromRecycleBin) {
    return null;
  }

  return isValidMtmId(row?.id) ? row.id : null;
};

const buildPrintPayload = (mtmId: any, row: any): PrintPayload => {
  const isRecycleBinVoucher = Number(row?.status) === 0 || row?.fromRecycleBin;
  const payload: PrintPayload = { mt: null };

  if (isValidMtmId(mtmId)) {
    payload.mt = Number(mtmId);
  }

  if (isRecycleBinVoucher) {
    payload.status = 0;
    payload.include_deleted = true;
    payload.recycle_bin = true;
  }

  if (row?.vr_no && !payload.mt) {
    payload.voucher_no = String(row.vr_no);
  }

  return payload;
};

export const VoucherPrintRegistry = forwardRef(
  ({ rowsPerPage, fontSize }: Props, ref: any) => {
    const dispatch = useDispatch();
    const { t } = useTranslation('common');
    const navigate = useNavigate();
    const lpgOn = useSelector((s: any) => isModuleOn(s.settings?.data?.branch, 'lpg'));

    /* ================= STORE DATA ================= */
    const voucherData = useSelector(
      (s: any) => s.electronicsSales.data
    );

    /* ================= PRINT REFS ================= */
    const salesRef = useRef<HTMLDivElement | null>(null);
    const cashPaymentRef = useRef<HTMLDivElement | null>(null);
    const cashReceivedRef = useRef<HTMLDivElement | null>(null);
    const purchaseRef = useRef<HTMLDivElement | null>(null);
    const salesReturnRef = useRef<HTMLDivElement | null>(null);
    const purchaseReturnRef = useRef<HTMLDivElement | null>(null);
    const journalRef = useRef<HTMLDivElement | null>(null);
    const itemPurchaseRef = useRef<HTMLDivElement | null>(null);

    // The store's latest voucher, for a choice that can only be made once the
    // fetch has landed -- see the purchase case below. The closure's
    // `voucherData` is the render before the click.
    const voucherDataRef = useRef<any>(null);
    voucherDataRef.current = voucherData;

    /* 👉 WHICH PRINT COMPONENT WAS ASKED FOR (KEY FIX)
     *
     * ⚠️ THE REF, NOT THE NODE IT HAPPENED TO BE SHOWING. This held the DOM
     * node the click found, and that is why the first print of a sale came out
     * reading "No invoice data" while the second was perfect. These components
     * stand a placeholder div on the page until their payload arrives and then
     * render the real paper in its place -- two different element types, so
     * React throws the placeholder away and mounts a new node. react-to-print
     * clones what it is handed, and it was being handed the throwaway: the
     * sale's data arrived and went into the store, and the paper still showed
     * the node it had replaced. By the second press the placeholder was long
     * gone, the node the click found was the real one, and it stayed.
     *
     * Reading the ref's .current when the print actually starts gets the node
     * on the page at that moment. All four types share the one variable
     * because only one of them is ever being printed -- the switch says which.
     */
    const activeRef = useRef<React.RefObject<HTMLDivElement | null> | null>(null);

    /* ================= THE TWO STOCK SLIPS ================= */
    /**
     * ⚠️ THESE TWO DO NOT GO THROUGH `electronicsSalesPrint` LIKE THE OTHERS.
     * That call answers with a sale's or a purchase's shape, and everything it
     * loads -- salesMaster, purchaseMaster, both returns -- is null on a
     * write-off or a receipt. The two slips have their own detail endpoints, so
     * they fetch their own paper and hold it here.
     *
     * ⚠️ AND THEY ARE ASKED FOR `?by=trx`. A ledger row carries the VOUCHER id
     * (`main_trx_master.id`) and nothing else -- it is a ledger of vouchers, not
     * of slips -- so the endpoints are told to answer by that instead of by the
     * slip's own id, which is what every other caller passes.
     */
    const inSlipRef = useRef<HTMLDivElement | null>(null);
    const outSlipRef = useRef<HTMLDivElement | null>(null);
    const [stockSlip, setStockSlip] = useState<{ kind: 'in' | 'out'; data: any } | null>(null);

    const printStockSlip = async (kind: 'in' | 'out', mtmId: any) => {
      if (!isValidMtmId(mtmId)) {
        toast.error(t('trxUi.invalidVoucherData'));
        return;
      }

      const url = kind === 'in' ? API_PRODUCT_IN_DETAILS_URL : API_PRODUCT_OUT_DETAILS_URL;

      try {
        const res = await httpService.get(`${url}/${Number(mtmId)}`, { params: { by: 'trx' } });
        const payload = res?.data?.data?.data ?? res?.data?.data ?? null;

        if (!payload?.master) {
          toast.error(t('trxUi.voucherNotFound'));
          return;
        }

        setStockSlip({ kind, data: payload });
        // The ref is read when the print runs, not now -- see the note on
        // activeRef. The slip stands an empty div on the page until its payload
        // renders, so the node found here is not the node that will be printed.
        activeRef.current = kind === 'in' ? inSlipRef : outSlipRef;
        setTimeout(printActive, 300);
      } catch (error: any) {
        toast.error(error?.response?.data?.message || t('trxUi.voucherLoadFailed'));
      }
    };

    /* ================= THE DELIVERY CHALLAN ================= */
    /**
     * A delivery prints its own challan (DeliveryPrint). A ledger row carries
     * the voucher's own id, and print-data finds the delivery by it directly,
     * however old. A row without a usable id falls back to looking the number
     * up in the delivery list (narrowed to the row's date when it has one).
     */
    const deliveryRef = useRef<HTMLDivElement | null>(null);
    const [deliverySlip, setDeliverySlip] = useState<any>(null);

    const findDeliveryHash = async (row: any) => {
      const dateText = String(row?.vr_date ?? row?.trx_date ?? row?.date ?? '');
      const day = /^\d{4}-\d{2}-\d{2}/.test(dateText) ? dateText.slice(0, 10) : '';
      const listRes = await httpService.post(API_DELIVERY_LIST_URL, day ? { from: day, to: day } : {});
      const rows = listRes?.data?.data?.data;
      const match = (Array.isArray(rows) ? rows : []).find(
        (delivery: any) => String(delivery?.main_transaction?.vr_no ?? '') === String(row?.vr_no ?? ''),
      );
      return match?.id_hashed || null;
    };

    const printDeliverySlip = async (row: any, mtmId: any) => {
      try {
        let payload: any = isValidMtmId(mtmId) ? { main_trx_id: Number(mtmId) } : null;
        if (!payload) {
          const hash = await findDeliveryHash(row);
          if (!hash) {
            toast.error(t('delivery.registry.notFound'));
            return;
          }
          payload = { id: hash };
        }

        const res = await httpService.post(API_DELIVERY_PRINT_DATA_URL, payload);
        const data = res?.data?.data?.data;
        if (!data) {
          toast.error(res?.data?.message || t('delivery.printNotFound'));
          return;
        }

        setDeliverySlip(data);
        activeRef.current = deliveryRef;
        setTimeout(printActive, 300);
      } catch (error: any) {
        toast.error(error?.response?.data?.message || t('delivery.printLoadFailed'));
      }
    };

    /* ================= THE CREDIT NOTE ================= */
    /**
     * A Credit Note (Cancel Undelivered Quantity) prints its own paper. Its
     * print-data is found by the voucher's own id -- every ledger row that
     * shows the number carries it.
     */
    const creditNoteRef = useRef<HTMLDivElement | null>(null);
    const [creditNote, setCreditNote] = useState<any>(null);

    const printCreditNote = async (mtmId: any) => {
      if (!isValidMtmId(mtmId)) {
        toast.error(t('delivery.cancelRemaining.printNotFound'));
        return;
      }
      try {
        const res = await httpService.post(API_DELIVERY_CANCEL_REMAINING_PRINT_URL, { main_trx_id: Number(mtmId) });
        const data = res?.data?.data?.data;
        if (!data) {
          toast.error(res?.data?.message || t('delivery.cancelRemaining.printNotFound'));
          return;
        }
        setCreditNote(data);
        activeRef.current = creditNoteRef;
        setTimeout(printActive, 300);
      } catch (error: any) {
        toast.error(error?.response?.data?.message || t('delivery.cancelRemaining.printNotFound'));
      }
    };

    /* ================= PRINT HANDLER ================= */
    /**
     * ⚠️ No `contentRef`, deliberately. It is read when the hook is built and
     * would hand back the node captured at click time; the callback form is
     * read when the print runs. Same reason as activeRef above.
     */
    const printVoucherDoc = useReactToPrint({
      documentTitle: 'Voucher Print',
    });

    const printActive = () =>
      printVoucherDoc(() => activeRef.current?.current ?? null);

    /* ================= PUBLIC METHOD ================= */
    useImperativeHandle(ref, () => {
      const api = {
      printVoucher(row: any, skipLpg = false) {
        const mtmId = getPrintMtmId(row);
        if (!row?.vr_no) {
          toast.error(t('trxUi.invalidVoucherData'));
          return;
        }

        /**
         * ⚠️ A MATERIAL ISSUE IS NOT A PURCHASE, THOUGH THEY SHARE "4-".
         * A material issue's own number is MI-... — the ledger shows that, not
         * the shared voucher number — because the switch below would otherwise
         * read the "4-" prefix and pull up a purchase invoice that is not this
         * document. Its challan prints from the Material Issue screen. Same
         * shape as the production-batch answer further down.
         */
        if (/^MI-/i.test(String(row.vr_no))) {
          toast(`${row.vr_no} is a material issue. Open Inventory → Material Issue to print its challan.`);
          return;
        }

        const printPayload = buildPrintPayload(mtmId, row);

        if (!printPayload.mt && !printPayload.voucher_no) {
          toast.error(t('trxUi.invalidVoucherData'));
          return;
        }

        const rawVoucherType = String(row.vr_no).split('-')[0]?.trim();
        const parsedVoucherType = Number.parseInt(rawVoucherType, 10);
        const voucherType = Number.isNaN(parsedVoucherType)
          ? rawVoucherType
          : String(parsedVoucherType);

        /**
         * An LPG voucher (invoice_workflow 'lpg') has its own paper: the LPG
         * voucher view, printed there. Its numbers share the sales, purchase,
         * cash and Product Out series, plus 14- (Cylinder Transaction), so on an
         * LPG branch the number is looked up first; not found falls through.
         */
        if (!skipLpg && lpgOn && LPG_VOUCHER_PREFIXES.includes(voucherType)) {
          void lpgVoucherIdFor(String(row.vr_no)).then((lpgId) => {
            if (lpgId) navigate(`${LPG_TRX_ROUTES.view(lpgId)}?print=1`);
            else api.printVoucher(row, true);
          });
          return;
        }

        /**
         * Fetch the voucher, then print whichever paper the switch named.
         *
         * One function rather than the same twelve lines under every case: the
         * only thing that ever differed between them was the ref, and six
         * copies of a 300ms delay is six places to forget to change it.
         */
        const printAs = (
          target: React.RefObject<HTMLDivElement | null>,
          // A paper that depends on what came back rather than on the number.
          pick?: (data: any) => React.RefObject<HTMLDivElement | null>,
        ) => {
          activeRef.current = target;

          dispatch(
            electronicsSalesPrint(printPayload, (message?: string) => {
              if (message) {
                toast.error(message);
              } else {
                // The delay is the store write landing; the paper is drawn
                // from what the reducer put there a tick from now.
                setTimeout(() => {
                  if (pick) activeRef.current = pick(voucherDataRef.current);
                  printActive();
                }, 300);
              }
            })
          );
        };

        switch (voucherType) {
          /* ================= ISSUE CHALLAN (MATERIAL ISSUE) ================= */
          // New challans are numbered 7- (acc_vr_type 7, Issue Challan). Same
          // answer as the MI- number above: the challan prints from its screen.
          case '7':
            toast(`${row.vr_no} is a material issue. Open Inventory → Material Issue to print its challan.`);
            break;

          /* ================= CASH RECEIVED ================= */
          case '1':
            printAs(cashReceivedRef);
            break;

          /* ================= CASH PAYMENT ================= */
          case '2':
            printAs(cashPaymentRef);
            break;

          /* ================= SALES ================= */
          /**
           * Both sale numbers, because they are one paper.
           *
           * The prefix says how a sale was PAID FOR, not what it is: 3 is a
           * cash sale and 10 a credit one, and the invoice that goes to the
           * customer is the same document either way. This knew only 3, so a
           * credit sale fell to the default below and answered "Unknown voucher
           * type: 10" -- the ledger listed the invoice, and clicking it printed
           * nothing.
           *
           * The same mistake the quantity columns on Ledger Details made, and
           * for the same reason: 9 and 10 were added as prefixes of their own
           * after this switch was written, and nothing went back to teach the
           * places that were reading the number to decide what a voucher was.
           */
          case '3':
          case '10':
            printAs(salesRef);
            break;

          /* ================= PURCHASE ================= */
          /**
           * 4 is a cash purchase, 9 a credit one -- one paper, as above.
           *
           * ⚠️ UNLESS THE HOTEL'S ACCOUNTS TRANSACTION SCREEN WROTE IT. That
           * screen numbers in the same two series but keeps no purchase master,
           * so the Purchase Invoice came out empty; the server sends its lines
           * as `item_purchase_lines`, and their presence picks the other paper.
           */
          case '4':
          case '9':
            printAs(purchaseRef, (data) =>
              Array.isArray(data?.item_purchase_lines) && data.item_purchase_lines.length
                ? itemPurchaseRef
                : purchaseRef,
            );
            break;

          /* ================= THE TWO RETURNS ================= */
          /**
           * 13 is a sales return, 12 a purchase return -- one paper each, and
           * each its own rather than its invoice's. A return is a different
           * document from the bill it reverses (see the doc comment on
           * ReturnPrint), so the layout the branch saved for its Sales Invoice
           * must not be the one its returns come out on.
           *
           * ⚠️ These were the prefix that made this switch answer "Unknown
           * voucher type" on a voucher the ledgers had just listed. Both
           * vouchers travel the SAME `electronics/sales/invoice-print` call as
           * the invoices -- it resolves a voucher by its number and never asks
           * what type it is.
           */
          case '13':
            printAs(salesReturnRef);
            break;

          case '12':
            printAs(purchaseReturnRef);
            break;

          /* ================= THE JOURNAL ================= */
          /**
           * ⚠️ THE ONE TYPE WITH NO PAPER ANYWHERE ELSE IN THE APP. Every other
           * case above draws a layout some screen had already built; a journal
           * voucher had none, so a `5-` number in the Daily Account Book -- where
           * three whole sections are journals -- was clickable and answered
           * "Unknown voucher type: 5".
           *
           * It travels the ordinary fetch, because `salesPrintData()` loads a
           * voucher's accounting legs on every call whatever its type. See the
           * note on JournalVoucherPrint: the LAYOUT is new and is expected to be
           * adjusted once the owner has seen a sheet.
           */
          case '5':
            printAs(journalRef);
            break;

          /* ================= THE TWO STOCK DOCUMENTS ================= */
          /**
           * 25 is a receipt, 26 a write-off. Each has a paper of its own -- a
           * Stock In Slip and a Damage / Loss Slip -- and neither is an invoice,
           * so neither travels the sales call above. See printStockSlip().
           *
           * ⚠️ THIS SWITCH SIMPLY DID NOT KNOW THESE TWO NUMBERS. 26 was added
           * when Product Out shipped and 25 when Product In did, and neither
           * came back here -- so the Product In Out ledger listed a write-off,
           * the number was clickable, and the click answered "Unknown voucher
           * type: 26". Exactly the mistake the sales case above records for 10,
           * made again by a feature that read the number somewhere new.
           */
          case '25':
            printStockSlip('in', getPrintMtmId(row));
            break;

          case '26':
            printStockSlip('out', getPrintMtmId(row));
            break;

          /* ================= BY NAME: THE PRODUCTION VOUCHERS ================= */
          /**
           * A Production Sale writes the ordinary sales tables and travels the
           * ordinary sales print, so it prints on the Sales Invoice paper. A
           * Production Sales Return writes the ordinary return tables, so it
           * prints on the Sales Return paper through the same fetch as 13. A
           * Production batch has no paper; its sheet is Batch Costing.
           */
          default:
            Promise.all([
              productionVoucherKind(voucherType).catch(() => undefined),
              voucherTypeName(voucherType).catch(() => ''),
            ])
              .then(([kind, typeName]) => {
                if (typeName === 'credit note') {
                  // The Credit Note voucher: per-database id, matched by name.
                  printCreditNote(mtmId);
                } else if (typeName === 'delivery') {
                  // The Delivery voucher: its id is per database, so it is
                  // matched by name here rather than as a case above.
                  printDeliverySlip(row, mtmId);
                } else if (kind === 'production_sales') {
                  printAs(salesRef);
                } else if (kind === 'production_sales_return') {
                  printAs(salesReturnRef);
                } else if (kind === 'production_purchase') {
                  // The purchase's own paper: Production Purchase writes the
                  // ordinary purchase tables, so the server's purchase print
                  // call fills it.
                  printAs(purchaseRef);
                } else if (kind === 'production') {
                  toast(`${row.vr_no} is a production batch. Open it from Production Register to see its costing.`);
                } else {
                  toast.error(t('trxUi.unknownVoucherType', { type: rawVoucherType || 'N/A' }));
                }
              })
              .catch(() => toast.error(t('trxUi.unknownVoucherType', { type: rawVoucherType || 'N/A' })));
        }
      },
      };
      return api;
    });

    /* ================= HIDDEN PRINT COMPONENTS ================= */
    return (
      <div className="hidden">
        {/* SALES */}
        <ElectronicsSalesInvoicePrint
          ref={salesRef}
          data={voucherData}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />

        {/* CASH RECEIVED */}
        <CashReceivedPrint
          ref={cashReceivedRef}
          data={voucherData}
          fontSize={fontSize}
        />

        {/* CASH PAYMENT */}
        <CashPaymentPrint
          ref={cashPaymentRef}
          data={voucherData}
          fontSize={fontSize}
        />

        {/* PURCHASE */}
        <PurchaseInvoicePrint
          ref={purchaseRef}
          data={voucherData}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />

        {/* SALES RETURN */}
        <ReturnPrint
          ref={salesReturnRef}
          kind="sales_return"
          data={voucherData}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />

        {/* PURCHASE RETURN */}
        <ReturnPrint
          ref={purchaseReturnRef}
          kind="purchase_return"
          data={voucherData}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />

        {/* JOURNAL */}
        <JournalVoucherPrint ref={journalRef} data={voucherData} fontSize={fontSize} />

        {/* THE HOTEL ACCOUNTS TRANSACTION BILL */}
        <ItemPurchasePrint ref={itemPurchaseRef} data={voucherData} fontSize={fontSize} />

        {/* THE TWO STOCK SLIPS -- mounted only while one is being printed, so
            they fetch nothing and cost nothing the rest of the time. */}
        {stockSlip?.kind === 'in' && <ProductInSlipPrint ref={inSlipRef} data={stockSlip.data} />}
        {stockSlip?.kind === 'out' && <ProductOutSlipPrint ref={outSlipRef} data={stockSlip.data} />}

        {/* THE DELIVERY CHALLAN -- mounted only once one has been asked for. */}
        {deliverySlip && <DeliveryPrint ref={deliveryRef} data={deliverySlip} />}

        {/* THE CREDIT NOTE -- mounted only once one has been asked for. */}
        {creditNote && <CreditNotePrint ref={creditNoteRef} data={creditNote} />}
      </div>
    );
  }
);

VoucherPrintRegistry.displayName = 'VoucherPrintRegistry';
