import { confirmDialog } from '../../utils/components/confirmDialog';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { FiEdit2, FiPrinter, FiRotateCcw, FiSearch, FiSlash, FiXCircle } from 'react-icons/fi';

import HelmetTitle from '../../utils/others/HelmetTitle';
import InputElement from '../../utils/fields/InputElement';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { iconButtonQuiet } from '../../../theme/buttonStyles';
import Loader from '../../../common/Loader';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { hasPermission } from '../../utils/permissionChecker';
import httpService from '../../services/httpService';
import {
  API_DELIVERY_CANCEL_REMAINING_PRINT_URL,
  API_DELIVERY_CANCEL_REMAINING_REVERSE_URL,
  API_DELIVERY_CANCEL_REMAINING_URL,
  API_DELIVERY_PRINT_DATA_URL,
} from '../../services/apiRoutes';
import StockShortageModal, { StockShortage } from '../../utils/components/StockShortageModal';
import Pagination from '../../utils/utils-functions/Pagination';
import { formatAppDate } from '../../utils/utils-functions/appDate';

import {
  deliveryCancel,
  deliveryEdit,
  deliveryList,
  deliveryLoadPending,
  deliveryStore,
  deliveryUpdate,
} from './deliverySlice';
import DeliveryPrint from './DeliveryPrint';
import CreditNotePrint from './CreditNotePrint';

const newIdempotencyKey = () =>
  typeof window !== 'undefined' && window.crypto && 'randomUUID' in window.crypto
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

/**
 * A product as "code - name", the way the rest of the app reads one -- the code
 * first, so the same product is found the same way on every screen, the
 * invoices included.
 *
 * ⚠️ THE CODE IS SHOWN ONLY WHEN THERE IS ONE. A product that carries no code
 * prints its name alone rather than a dangling separator in front of it.
 */
const productLabel = (line: any) => {
  const code = String(line?.product_code ?? line?.product?.code ?? line?.code ?? '').trim();
  const name = line?.product_name || line?.product?.name || '';
  return [code, name].filter(Boolean).join(' - ') || String(line?.product_id ?? '') || '-';
};

const emptyHeader = {
  challan_no: '',
  vehicle_no: '',
  driver_name: '',
  driver_mobile: '',
  receiver_name: '',
  receiver_mobile: '',
  notes: '',
};

/**
 * Delivery: the Tiles and Sanitary voucher that takes the stock out when the
 * shop sends the goods, rather than when it bills.
 *
 * Top half -- load an invoice by its number, see what is still pending, enter
 * the quantities going out on this trip, save.
 * Bottom half -- the deliveries already made, each printable and cancellable.
 */
/** Money to two places, the way the server rounds the credit note. */
const round2 = (value: number) => Math.round((Number(value) || 0) * 100) / 100;

/** A date in the branch's chosen date format; whatever came if it cannot be read. */
const showDate = (value: any) => formatAppDate(value) || value || '-';

/** Rows per page of the Recent Deliveries list. */
const LIST_PAGE_SIZE = 15;

/**
 * What is wrong with one typed quantity, said under its box as it is typed
 * ('' = nothing). A negative is said by InputElement itself, so not twice.
 * The server stores two decimals: a figure that rounds to 0.00 is refused.
 */
const qtyProblem = (raw: any, max: number, t: (key: string, opts?: any) => string) => {
  const text = String(raw ?? '').trim();
  if (text === '') return '';
  const qty = Number(text);
  if (!Number.isFinite(qty)) return t('deliveryUi.qtyNotNumber');
  if (qty < 0) return '';
  if (qty > 0 && round2(qty) === 0) return t('deliveryUi.qtyTooSmall');
  if (qty > max + 0.0001) return t('deliveryUi.qtyOverInline', { max });
  return '';
};

/** An approval flag as the API sends one: 1, '1' or true. */
const isYes = (value: any) => value === 1 || value === '1' || value === true;

const Delivery = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch();
  const settings = useSelector((s: any) => s.settings);
  const permissions = settings?.data?.permissions ?? [];

  // The invoice the dashboard sent the dispatcher here for, off the address.
  const [searchParams] = useSearchParams();
  const invoiceParam = searchParams.get('invoice_no') || '';

  const [searchInvoice, setSearchInvoice] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [lines, setLines] = useState<any[]>([]);
  const [returned, setReturned] = useState(0);
  // 0 = the invoice expects a delivery; 1 = it took its own stock, so there is
  // nothing to deliver (the form is hidden and said so, rather than failing on
  // save). null until an invoice is loaded.
  const [deductsOnInvoice, setDeductsOnInvoice] = useState<number | null>(null);
  const [header, setHeader] = useState<any>({ ...emptyHeader });
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  // The Load button's own spinner: the slice's isLoading is shared with the
  // list below, so a list refresh used to spin Load too (and the reverse).
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  // The invoice is not approved yet: shown, never delivered (the server refuses).
  const [notApproved, setNotApproved] = useState(false);
  // Every line already went out: shown as a note, not as a form to fill.
  const [nothingPending, setNothingPending] = useState(false);
  // A delivery held back for want of stock, with the question put about it.
  const [stockWarning, setStockWarning] = useState<(StockShortage & { payload: any }) | null>(null);
  // The delivery being edited: its handle, number and date. null = a new one.
  const [editing, setEditing] = useState<{ id: string; vr_no: string; date: string } | null>(null);
  const [list, setList] = useState<any[]>([]);
  const [listPage, setListPage] = useState(1);
  const [printData, setPrintData] = useState<any>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // Cancel Undelivered Quantity: what the loaded invoice says about it, the
  // dialog's own lines (null = closed) and the credit note being printed.
  const [discountRatio, setDiscountRatio] = useState(0);
  const [cashCustomer, setCashCustomer] = useState(false);
  const [cancellations, setCancellations] = useState<any[]>([]);
  const [cancelLines, setCancelLines] = useState<any[] | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelKey, setCancelKey] = useState('');
  const [cancelSaving, setCancelSaving] = useState(false);
  const [creditPrintData, setCreditPrintData] = useState<any>(null);
  const creditPrintRef = useRef<HTMLDivElement>(null);

  const canCreate = hasPermission(permissions, 'delivery.create');
  const canCancel = hasPermission(permissions, 'delivery.cancel');
  const canEdit = hasPermission(permissions, 'delivery.edit');
  const canCancelRemaining = hasPermission(permissions, 'delivery.cancel_remaining');

  const totalPending = useMemo(
    () => lines.reduce((sum, line) => sum + (Number(line.qty) || 0), 0),
    [lines],
  );

  // The list shows the branch the user is working in: a delivery is posted from
  // the invoice's own branch, so a head office reaching several branches would
  // otherwise see them all mixed together.
  const currentBranchId = useSelector(
    (s: any) => s.branchList?.currentBranch?.id ?? s.settings?.data?.branch?.id,
  );

  const loadList = () => {
    setLoadingList(true);
    dispatch(
      deliveryList(currentBranchId ? { branch_id: currentBranchId } : {}, (message: string, rows: any) => {
        setLoadingList(false);
        if (message) toast.error(message);
        else {
          setList(Array.isArray(rows) ? rows : []);
          setListPage(1);
        }
      }),
    );
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBranchId]);

  /** Forget the loaded invoice entirely -- never half of it. */
  const clearInvoice = () => {
    setInvoiceId('');
    setLines([]);
    setReturned(0);
    setDeductsOnInvoice(null);
    setNotApproved(false);
    setNothingPending(false);
    setIdempotencyKey('');
    setDiscountRatio(0);
    setCashCustomer(false);
    setCancellations([]);
  };

  /**
   * Open a saved delivery in the form above. Each line's box holds what this
   * delivery carries; "pending" becomes the most it may carry -- the invoice
   * line less what the other deliveries took.
   */
  const startEdit = (row: any) => {
    dispatch(
      deliveryEdit({ id: row.id_hashed }, (message: string, delivery: any) => {
        if (message || !delivery) {
          toast.error(message || t('delivery.editLoadFailed'));
          return;
        }
        const editLines = Array.isArray(delivery.edit_lines) ? delivery.edit_lines : [];
        clearInvoice();
        setInvoiceId(delivery.id_hashed || row.id_hashed);
        setDeductsOnInvoice(0);
        setSearchInvoice(delivery.invoice_no || '');
        setLines(
          editLines.map((line: any) => ({
            ...line,
            delivered: line.others,
            pending: line.max,
            qty: Number(line.quantity) > 0 ? Number(line.quantity) : '',
          })),
        );
        setHeader(
          Object.fromEntries(
            Object.keys(emptyHeader).map((key) => [key, delivery[key] ?? '']),
          ),
        );
        setEditing({
          id: delivery.id_hashed || row.id_hashed,
          vr_no: delivery.vr_no || row.main_transaction?.vr_no || '',
          date: delivery.delivery_date || row.delivery_date || '',
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }),
    );
  };

  /** Leave the edit without saving: the form goes back to a new delivery. */
  const stopEdit = () => {
    setEditing(null);
    setSearchInvoice('');
    clearInvoice();
    setHeader({ ...emptyHeader });
  };

  const loadInvoice = (invoiceNo: string) => {
    setLoadingInvoice(true);
    dispatch(
      deliveryLoadPending({ invoice_no: invoiceNo }, (message: string, data: any) => {
        setLoadingInvoice(false);
        if (message) {
          toast.error(message);
          // All of it, so a save cannot go out against the invoice loaded
          // before this failed one.
          clearInvoice();
          return;
        }

        const loadedLines = Array.isArray(data?.lines) ? data.lines : [];
        // An older API sends neither flag: treat it as approved, and work
        // "nothing pending" out of the lines themselves.
        const approved = data?.is_approved === undefined || data?.is_approved === null || isYes(data.is_approved);
        const allSent =
          isYes(data?.nothing_pending) ||
          (loadedLines.length > 0 && loadedLines.every((line: any) => Number(line.pending) <= 0));

        setInvoiceId(data?.mtmId || '');
        setReturned(Number(data?.returned) || 0);
        setDeductsOnInvoice(Number(data?.deducts_on_invoice));
        setNotApproved(!approved);
        setNothingPending(allSent);
        setLines(
          loadedLines.map((line: any) => ({
            ...line,
            qty: Number(line.pending) > 0 ? Number(line.pending) : 0,
          })),
        );
        setIdempotencyKey(newIdempotencyKey());
        setDiscountRatio(Number(data?.discount_ratio) || 0);
        setCashCustomer(isYes(data?.cash_customer));
        setCancellations(Array.isArray(data?.cancellations) ? data.cancellations : []);
        // The toast says what the box on the page says: an invoice that took
        // its own stock, or has nothing left, has nothing to approve for.
        if (Number(data?.deducts_on_invoice) === 1)
          toast.info(t('delivery.stockOnInvoice', { toggle: t('delivery.toggle.label') }));
        else if (allSent) toast.info(t('delivery.nothingPending'));
        else if (!approved) toast.warning(t('delivery.notApproved'));
        else toast.success(t('delivery.invoiceLoaded'));
      }),
    );
  };

  const handleLoadInvoice = () => {
    const invoiceNo = searchInvoice.trim();
    if (!invoiceNo) {
      toast.info(t('delivery.enterInvoiceNo'));
      return;
    }

    loadInvoice(invoiceNo);
  };

  // Opened from the Delivery dashboard with an invoice on the query string:
  // load it, so the pending lines are already on the screen when the dispatcher
  // arrives. A ref keeps it to once per invoice rather than on every render.
  const autoLoadedInvoice = useRef('');
  useEffect(() => {
    const invoiceNo = invoiceParam.trim();
    if (!invoiceNo || autoLoadedInvoice.current === invoiceNo) return;
    autoLoadedInvoice.current = invoiceNo;
    setSearchInvoice(invoiceNo);
    loadInvoice(invoiceNo);
  }, [invoiceParam]);

  const handleQtyChange = (salesLineUid: string, value: string) => {
    setLines((prev) =>
      prev.map((line) =>
        line.sales_line_uid === salesLineUid ? { ...line, qty: value } : line,
      ),
    );
  };

  const handleSave = () => {
    if (!invoiceId) {
      toast.info(t('delivery.loadFirst'));
      return;
    }

    if (!editing && nothingPending) {
      toast.info(t('delivery.nothingPending'));
      return;
    }

    if (!editing && notApproved) {
      toast.warning(t('delivery.notApproved'));
      return;
    }

    // Every line is checked before anything is sent: a blank box is 0, but a
    // negative or non-numeric figure, or more than is still pending, is named
    // back to the dispatcher instead of being dropped or sent.
    for (const line of lines) {
      const raw = String(line.qty ?? '').trim();
      if (raw === '') continue;
      const qty = Number(raw);
      if (!Number.isFinite(qty) || qty < 0) {
        toast.error(t('delivery.qtyInvalid', { product: productLabel(line) }));
        return;
      }
      if (qty > 0 && round2(qty) === 0) {
        toast.error(t('deliveryUi.qtyTooSmallFor', { product: productLabel(line) }));
        return;
      }
      if (qty > Number(line.pending || 0) + 0.0001) {
        toast.error(
          editing
            ? t('delivery.qtyOverMax', { product: productLabel(line), max: line.pending, qty })
            : t('delivery.qtyOverPending', { product: productLabel(line), pending: line.pending, qty }),
        );
        return;
      }
    }

    const payloadLines = lines
      .filter((line) => Number(line.qty) > 0)
      .map((line) => ({
        sales_line_uid: line.sales_line_uid,
        quantity: Number(line.qty),
      }));

    if (payloadLines.length === 0) {
      toast.info(editing ? t('delivery.editAllZero') : t('delivery.enterQty'));
      return;
    }

    if (editing) {
      sendDelivery({ id: editing.id, ...header, lines: payloadLines });
      return;
    }

    sendDelivery({
      mtmId: invoiceId,
      idempotency_key: idempotencyKey,
      ...header,
      lines: payloadLines,
    });
  };

  /**
   * The save itself, kept apart so the shortage question can send the very
   * same delivery again -- with allow_negative -- once the dispatcher has said
   * to go on. The same shape the sales invoice uses.
   */
  const sendDelivery = (payload: any, allowNegative = false) => {
    setSaving(true);
    const save = editing ? deliveryUpdate : deliveryStore;
    dispatch(
      save(
        allowNegative ? { ...payload, allow_negative: true } : payload,
        (message: string, saved?: any, response?: any) => {
          setSaving(false);

          // Not enough stock on the book: nothing saved, nothing wrong. Hold
          // the delivery and put the question -- or, where the branch blocks,
          // say so with the figures.
          if (response?.stock_shortage) {
            setStockWarning({
              rows: Array.isArray(response?.shortage_rows) ? response.shortage_rows : [],
              shortages: Array.isArray(response?.shortages) ? response.shortages : [],
              message: response?.message || t('delivery.notEnoughStock'),
              blocked: Boolean(response?.stock_blocked),
              payload,
            });
            return;
          }

          // ⚠️ Judged by what came back, not by whether a message did: a save
          // carries one too ("Delivery saved. Vr. No. …"), and testing the
          // message showed every successful delivery as a red error and left
          // the form full.
          if (!saved) {
            toast.error(message || t('delivery.saveFailed'));
            return;
          }
          toast.success(message || t('delivery.saved'));
          setEditing(null);
          setSearchInvoice('');
          clearInvoice();
          setHeader({ ...emptyHeader });
          loadList();
        },
      ),
    );
  };

  const handleCancel = async (row: any) => {
    if (!(await confirmDialog(t('delivery.cancelConfirm')))) return;

    dispatch(
      deliveryCancel({ id: row.id_hashed }, (message: string) => {
        if (message) toast.error(message);
        else {
          toast.success(t('delivery.cancelled'));
          loadList();
        }
      }),
    );
  };

  const printDelivery = (row: any) => {
    httpService
      .post(API_DELIVERY_PRINT_DATA_URL, { id: row.id_hashed })
      .then((response) => {
        const data = response?.data?.data?.data;
        if (data) setPrintData(data);
        else toast.error(t('delivery.printNotFound'));
      })
      .catch(() => toast.error(t('delivery.printLoadFailed')));
  };

  const print = useReactToPrint({ contentRef: printRef });

  /** Open the dialog with every pending line, each defaulting to all of it. */
  const openCancelDialog = () => {
    setCancelLines(
      lines
        .filter((line) => Number(line.pending) > 0)
        .map((line) => ({ ...line, cancelQty: Number(line.pending) })),
    );
    setCancelReason('');
    setCancelKey(newIdempotencyKey());
  };

  /** A cancel line's amount, or null while its figure is wrong (over pending, negative...). */
  const cancelAmount = (line: any) => {
    const qty = Number(line.cancelQty) || 0;
    if (qty < 0 || qtyProblem(line.cancelQty, Number(line.pending) || 0, t)) return null;
    return round2(qty * (Number(line.net_rate) || 0));
  };
  const cancelGoods = round2(
    (cancelLines || []).reduce((sum, line) => sum + (cancelAmount(line) ?? 0), 0),
  );

  // Esc closes the cancel dialog, like the app's other dialogs.
  const cancelOpen = cancelLines !== null;
  useEffect(() => {
    if (!cancelOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cancelSaving) setCancelLines(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancelOpen, cancelSaving]);
  const cancelShare = round2(cancelGoods * discountRatio);

  const handleCancelRemaining = () => {
    if (!cancelLines) return;
    for (const line of cancelLines) {
      const raw = String(line.cancelQty ?? '').trim();
      if (raw === '') continue;
      const qty = Number(raw);
      if (!Number.isFinite(qty) || qty < 0) {
        toast.error(t('delivery.cancelRemaining.qtyInvalid', { product: productLabel(line) }));
        return;
      }
      if (qty > 0 && round2(qty) === 0) {
        toast.error(t('deliveryUi.qtyTooSmallFor', { product: productLabel(line) }));
        return;
      }
      if (qty > Number(line.pending || 0) + 0.0001) {
        toast.error(
          t('delivery.cancelRemaining.qtyOver', { product: productLabel(line), pending: line.pending, qty }),
        );
        return;
      }
    }
    const payloadLines = cancelLines
      .filter((line) => Number(line.cancelQty) > 0)
      .map((line) => ({ sales_line_uid: line.sales_line_uid, quantity: Number(line.cancelQty) }));
    if (payloadLines.length === 0) {
      toast.info(t('delivery.cancelRemaining.enterQty'));
      return;
    }
    if (!cancelReason.trim()) {
      toast.error(t('delivery.cancelRemaining.reasonRequired'));
      return;
    }

    setCancelSaving(true);
    httpService
      .post(API_DELIVERY_CANCEL_REMAINING_URL, {
        mtmId: invoiceId,
        reason: cancelReason.trim(),
        idempotency_key: cancelKey,
        lines: payloadLines,
      })
      .then((response) => {
        const res = response?.data;
        if (!res?.success) {
          toast.error(res?.message || t('delivery.cancelRemaining.failed'));
          return;
        }
        toast.success(res?.message || t('delivery.cancelRemaining.done'));
        setCancelLines(null);
        loadInvoice(searchInvoice.trim());
      })
      .catch(() => toast.error(t('delivery.cancelRemaining.failed')))
      .finally(() => setCancelSaving(false));
  };

  const reverseCancellation = async (row: any) => {
    if (!(await confirmDialog(t('delivery.cancelRemaining.reverseConfirm')))) return;
    httpService
      .post(API_DELIVERY_CANCEL_REMAINING_REVERSE_URL, { id: row.id_hashed })
      .then((response) => {
        const res = response?.data;
        if (!res?.success) {
          toast.error(res?.message || t('delivery.cancelRemaining.failed'));
          return;
        }
        toast.success(res?.message || t('delivery.cancelRemaining.reversed'));
        loadInvoice(searchInvoice.trim());
      })
      .catch(() => toast.error(t('delivery.cancelRemaining.failed')));
  };

  const printCreditNote = (row: any) => {
    httpService
      .post(API_DELIVERY_CANCEL_REMAINING_PRINT_URL, { id: row.id_hashed })
      .then((response) => {
        const data = response?.data?.data?.data;
        if (data) setCreditPrintData(data);
        else toast.error(t('delivery.cancelRemaining.printNotFound'));
      })
      .catch(() => toast.error(t('delivery.printLoadFailed')));
  };

  const printCredit = useReactToPrint({ contentRef: creditPrintRef });

  useEffect(() => {
    if (!creditPrintData) return;
    const timer = window.setTimeout(() => printCredit(), 60);
    return () => window.clearTimeout(timer);
  }, [creditPrintData]);

  const showCancelRemaining =
    !editing &&
    deductsOnInvoice !== 1 &&
    !notApproved &&
    canCancelRemaining &&
    lines.some((line) => Number(line.pending) > 0);

  useEffect(() => {
    if (!printData) return;
    const timer = window.setTimeout(() => print(), 60);
    return () => window.clearTimeout(timer);
  }, [printData]);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('delivery.title')} screen="delivery" helpTopic="delivery" />
      </div>

      {(canCreate || editing) && (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          {editing ? (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded border border-sky-300 bg-sky-50 p-3 text-sm text-sky-800 dark:bg-sky-900/20 dark:text-sky-200">
              <span>
                {t('delivery.editingNote', { vrNo: editing.vr_no, invoiceNo: searchInvoice || '-' })}
              </span>
              <ButtonLoading
                onClick={stopEdit}
                buttonLoading={false}
                label={t('delivery.cancelEdit')}
                className="whitespace-nowrap"
                disabled={saving}
              />
            </div>
          ) : (
          <div className="mb-2 flex flex-wrap items-end gap-2">
            <div className="w-64">
              <InputElement
                id="invoiceNo"
                name="invoiceNo"
                label={t('delivery.invoiceNo')}
                placeholder={t('delivery.searchInvoice')}
                value={searchInvoice}
                className="py-1 w-full"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setSearchInvoice(e.target.value)
                }
                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                  if (e.key === 'Enter') handleLoadInvoice();
                }}
              />
            </div>
            <ButtonLoading
              onClick={handleLoadInvoice}
              buttonLoading={loadingInvoice}
              label={t('delivery.load')}
              responsiveLabel="xl"
              className="whitespace-nowrap"
              icon={<FiSearch className="text-lg mr-2" />}
            />
          </div>
          )}

          {lines.length > 0 && deductsOnInvoice === 1 && (
            <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20">
              {t('delivery.stockOnInvoice', { toggle: t('delivery.toggle.label') })}
            </div>
          )}

          {lines.length > 0 && deductsOnInvoice !== 1 && notApproved && !nothingPending && (
            <div className="mb-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20">
              {t('delivery.notApproved')}
            </div>
          )}

          {lines.length > 0 && deductsOnInvoice !== 1 && nothingPending && (
            <div className="mb-2 rounded border border-slate-300 bg-[rgb(var(--c-page))] p-3 text-sm text-slate-700 dark:text-slate-200">
              {t('delivery.nothingPending')}
            </div>
          )}

          {lines.length > 0 && deductsOnInvoice !== 1 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-[rgb(var(--c-table-head))]">
                    <tr>
                      <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
                      <th className="px-2 py-2">{t('delivery.col.product')}</th>
                      <th className="px-2 py-2 text-right">{t('delivery.col.ordered')}</th>
                      <th className="px-2 py-2 text-right">
                        {editing ? t('delivery.col.otherDeliveries') : t('delivery.col.delivered')}
                      </th>
                      {!editing && (
                        <th className="px-2 py-2 text-right">{t('delivery.col.cancelled')}</th>
                      )}
                      <th className="px-2 py-2 text-right">
                        {editing ? t('delivery.col.maxOnThis') : t('delivery.col.pending')}
                      </th>
                      <th className="sticky right-0 px-2 py-2 text-right w-32 bg-[rgb(var(--c-table-head))]">
                        {editing ? t('delivery.col.thisDelivery') : t('delivery.col.deliverNow')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => (
                      <tr
                        key={line.sales_line_uid}
                        className="border-b bg-[rgb(var(--c-table-body))]"
                      >
                        <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{index + 1}</td>
                        <td className="px-2 py-2 min-w-40">
                          {productLabel(line)}
                        </td>
                        <td className="px-2 py-2 text-right">{line.ordered}</td>
                        <td className="px-2 py-2 text-right">{line.delivered}</td>
                        {!editing && (
                          <td className="px-2 py-2 text-right">{Number(line.cancelled) || 0}</td>
                        )}
                        <td className="px-2 py-2 text-right">{line.pending}</td>
                        {/* Pinned to the right edge: on a phone the table scrolls
                            sideways and the box being typed in stays in view. */}
                        <td className="sticky right-0 px-2 py-2 text-right min-w-28 bg-[rgb(var(--c-table-body))]">
                          <InputElement
                            id={`qty-${line.sales_line_uid}`}
                            name={`qty-${line.sales_line_uid}`}
                            type="number"
                            min={0}
                            max={Number(line.pending) || 0}
                            step="any"
                            disabled={!editing && (notApproved || Number(line.pending) <= 0)}
                            value={line.qty}
                            className="py-1 w-full text-right"
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                              handleQtyChange(line.sales_line_uid, e.target.value)
                            }
                          />
                          {qtyProblem(line.qty, Number(line.pending) || 0, t) && (
                            <p role="alert" className="mt-1 text-xs text-danger">
                              {qtyProblem(line.qty, Number(line.pending) || 0, t)}
                            </p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {returned > 0 && (
                <div className="mt-1 text-xs text-gray-500">
                  {t('delivery.returned', { qty: returned })}
                </div>
              )}

              {!editing && cancellations.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <h4 className="mb-1 text-sm font-semibold uppercase tracking-wide text-gray-500">
                    {t('delivery.cancelRemaining.history')}
                  </h4>
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase bg-[rgb(var(--c-table-head))]">
                      <tr>
                        <th className="px-2 py-2">{t('delivery.cancelRemaining.creditNote')}</th>
                        <th className="px-2 py-2">{t('delivery.cancelRemaining.date')}</th>
                        <th className="px-2 py-2">{t('delivery.col.product')}</th>
                        <th className="px-2 py-2 text-right">{t('delivery.cancelRemaining.net')}</th>
                        <th className="px-2 py-2">{t('delivery.cancelRemaining.reason')}</th>
                        <th className="px-2 py-2">{t('delivery.cancelRemaining.by')}</th>
                        <th className="px-2 py-2 text-center">{t('delivery.col.status')}</th>
                        <th className="px-2 py-2 text-center w-28">{t('delivery.col.action')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cancellations.map((row: any) => {
                        const live = Number(row.status) === 1;
                        return (
                          <tr
                            key={row.id_hashed || row.vr_no}
                            className={`border-b bg-[rgb(var(--c-table-body))] ${live ? '' : 'opacity-60'}`}
                          >
                            <td className="px-2 py-2 whitespace-nowrap">{row.vr_no || '-'}</td>
                            <td className="px-2 py-2 whitespace-nowrap">{showDate(row.cancel_date)}</td>
                            <td className="px-2 py-2">
                              {(row.lines || []).map((line: any, i: number) => (
                                <div key={i}>
                                  {productLabel(line)} × {line.quantity}
                                </div>
                              ))}
                            </td>
                            <td className="px-2 py-2 text-right">{thousandSeparator(Number(row.net) || 0)}</td>
                            <td className="px-2 py-2">{row.reason || '-'}</td>
                            <td className="px-2 py-2">{row.created_by || '-'}</td>
                            <td className="px-2 py-2 text-center">
                              {live ? t('delivery.status.active') : t('delivery.cancelRemaining.reversedLabel')}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <div className="flex items-center justify-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => printCreditNote(row)}
                                  title={t('delivery.cancelRemaining.print')}
                                  aria-label={t('delivery.cancelRemaining.print')}
                                  className={iconButtonQuiet('edit', 'rounded')}
                                >
                                  <FiPrinter className="text-xl" />
                                </button>
                                {live && canCancelRemaining ? (
                                  <button
                                    type="button"
                                    onClick={() => reverseCancellation(row)}
                                    title={t('delivery.cancelRemaining.reverse')}
                                    aria-label={t('delivery.cancelRemaining.reverse')}
                                    className={iconButtonQuiet('danger', 'rounded')}
                                  >
                                    <FiRotateCcw className="text-xl" />
                                  </button>
                                ) : canCancelRemaining ? (
                                  // Holds the reverse icon's place, so a reversed row's print icon lines up.
                                  <span aria-hidden="true" className={`${iconButtonQuiet('danger', 'rounded')} invisible`}>
                                    <FiRotateCcw className="text-xl" />
                                  </span>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                {/* ⚠️ Shown, not chosen. A delivery is always dated on the
                    branch's transaction date -- the server reads it itself and
                    ignores any date sent (owner, 2026-10-21). */}
                <InputElement
                  id="delivery_date"
                  name="delivery_date"
                  label={t('delivery.field.deliveryDate')}
                  value={showDate(editing ? editing.date : settings?.data?.trx_dt || '')}
                  className="py-1 w-full"
                  disabled
                  onChange={() => undefined}
                />
                <InputElement
                  id="challan_no"
                  name="challan_no"
                  label={t('delivery.field.challanNo')}
                  value={header.challan_no}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, challan_no: e.target.value }))
                  }
                />
                <InputElement
                  id="vehicle_no"
                  name="vehicle_no"
                  label={t('delivery.field.vehicleNo')}
                  value={header.vehicle_no}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, vehicle_no: e.target.value }))
                  }
                />
                <InputElement
                  id="driver_name"
                  name="driver_name"
                  label={t('delivery.field.driverName')}
                  value={header.driver_name}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, driver_name: e.target.value }))
                  }
                />
                <InputElement
                  id="driver_mobile"
                  name="driver_mobile"
                  label={t('delivery.field.driverMobile')}
                  value={header.driver_mobile}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, driver_mobile: e.target.value }))
                  }
                />
                <InputElement
                  id="receiver_name"
                  name="receiver_name"
                  label={t('delivery.field.receiverName')}
                  value={header.receiver_name}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, receiver_name: e.target.value }))
                  }
                />
                <InputElement
                  id="receiver_mobile"
                  name="receiver_mobile"
                  label={t('delivery.field.receiverMobile')}
                  value={header.receiver_mobile}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, receiver_mobile: e.target.value }))
                  }
                />
                <InputElement
                  id="notes"
                  name="notes"
                  label={t('delivery.field.notes')}
                  value={header.notes}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setHeader((prev: any) => ({ ...prev, notes: e.target.value }))
                  }
                />
              </div>

              <div className="mt-3 flex items-center justify-between">
                <div className="text-sm font-semibold">
                  {t('delivery.totalGoingOut', { qty: thousandSeparator(totalPending) })}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {showCancelRemaining && cashCustomer && (
                    <span className="text-xs text-gray-500">{t('delivery.cancelRemaining.cashCustomer')}</span>
                  )}
                  {showCancelRemaining && !cashCustomer && (
                    <Button
                      type="button"
                      onClick={openCancelDialog}
                      variant="outline"
                      className="inline-flex items-center whitespace-nowrap rounded-sm px-4 text-sm font-medium"
                      disabled={saving}
                    >
                      <FiSlash className="mr-2 text-lg" />
                      {t('delivery.cancelRemaining.button')}
                    </Button>
                  )}
                  <ButtonLoading
                    onClick={handleSave}
                    buttonLoading={saving}
                    label={saving ? t('delivery.saving') : editing ? t('delivery.update') : t('delivery.save')}
                    className="whitespace-nowrap"
                    disabled={saving || (!editing && (notApproved || nothingPending))}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <div>
        <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
          {t('delivery.recent')}
        </h4>
        {loadingList && list.length === 0 ? (
          <Loader />
        ) : (
          <>
          {/* Scrolls inside its own box so the heading row stays in view. */}
          <div className="max-h-[70vh] overflow-auto">
          <table className="w-full text-sm text-left">
            <thead className="sticky top-0 z-10 text-xs uppercase bg-[rgb(var(--c-table-head))]">
              <tr>
                <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
                <th className="px-2 py-2">{t('delivery.col.vrNo')}</th>
                <th className="px-2 py-2">{t('delivery.col.date')}</th>
                <th className="px-2 py-2">{t('delivery.col.customer')}</th>
                <th className="px-2 py-2">{t('delivery.col.challan')}</th>
                <th className="px-2 py-2">{t('delivery.col.vehicle')}</th>
                <th className="px-2 py-2 text-center">{t('delivery.col.status')}</th>
                <th className="px-2 py-2 text-center w-36">{t('delivery.col.action')}</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-2 py-4 text-center text-gray-500">
                    {t('delivery.noDeliveries')}
                  </td>
                </tr>
              )}
              {list.slice((listPage - 1) * LIST_PAGE_SIZE, listPage * LIST_PAGE_SIZE).map((row, index) => (
                <tr key={row.id} className="border-b bg-[rgb(var(--c-table-body))]">
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{(listPage - 1) * LIST_PAGE_SIZE + index + 1}</td>
                  <td className="px-2 py-2 whitespace-nowrap">{row.main_transaction?.vr_no || '-'}</td>
                  <td className="px-2 py-2 whitespace-nowrap">{showDate(row.delivery_date)}</td>
                  <td className="px-2 py-2">{row.customer?.name || '-'}</td>
                  <td className="px-2 py-2">{row.challan_no || '-'}</td>
                  <td className="px-2 py-2">{row.vehicle_no || '-'}</td>
                  <td className="px-2 py-2 text-center">
                    {Number(row.status) === 1 ? t('delivery.status.active') : t('delivery.status.cancelled')}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => printDelivery(row)}
                        title={t('delivery.actions.print')}
                        aria-label={t('delivery.actions.print')}
                        className={iconButtonQuiet('edit', 'rounded')}
                      >
                        <FiPrinter className="text-xl" />
                      </button>
                      {canEdit && Number(row.status) !== 1 && (
                        <span aria-hidden="true" className={`${iconButtonQuiet('edit', 'rounded')} invisible`}>
                          <FiEdit2 className="text-xl" />
                        </span>
                      )}
                      {canEdit && Number(row.status) === 1 && (
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          title={t('delivery.actions.edit')}
                          aria-label={t('delivery.actions.edit')}
                          className={iconButtonQuiet('edit', 'rounded')}
                        >
                          <FiEdit2 className="text-xl" />
                        </button>
                      )}
                      {canCancel && Number(row.status) !== 1 && (
                        <span aria-hidden="true" className={`${iconButtonQuiet('danger', 'rounded')} invisible`}>
                          <FiXCircle className="text-xl" />
                        </span>
                      )}
                      {canCancel && Number(row.status) === 1 && (
                        <button
                          type="button"
                          onClick={() => handleCancel(row)}
                          title={t('delivery.actions.cancel')}
                          aria-label={t('delivery.actions.cancel')}
                          className={iconButtonQuiet('danger', 'rounded')}
                        >
                          <FiXCircle className="text-xl" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {list.length > LIST_PAGE_SIZE && (
            <Pagination
              currentPage={listPage}
              totalPages={Math.ceil(list.length / LIST_PAGE_SIZE)}
              handlePageChange={setListPage}
            />
          )}
          </>
        )}
      </div>

      <div className="hidden">
        <DeliveryPrint ref={printRef} data={printData} />
        <CreditNotePrint ref={creditPrintRef} data={creditPrintData} />
      </div>

      {cancelLines && (
        <div className="fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-3 py-6">
          <div className="max-h-full w-full max-w-3xl overflow-y-auto rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl">
            <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/50 dark:bg-amber-900/20">
              <FiSlash className="h-5 w-5 shrink-0 text-amber-500" />
              <h3 className="text-base font-semibold text-amber-800 dark:text-amber-100">
                {t('delivery.cancelRemaining.title')}
              </h3>
            </div>

            <div className="px-4 py-4 text-sm text-[rgb(var(--c-text))]">
              <p className="mb-3">{t('delivery.cancelRemaining.intro')}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-[rgb(var(--c-table-head))]">
                    <tr>
                      {/* On a phone Pending sits under the product and Rate is
                          left out, so the box and the Amount both fit. */}
                      <th className="px-2 py-2">{t('delivery.col.product')}</th>
                      <th className="hidden sm:table-cell px-2 py-2 text-right">{t('delivery.col.pending')}</th>
                      <th className="px-2 py-2 text-right w-32">{t('delivery.cancelRemaining.cancelQty')}</th>
                      <th className="hidden sm:table-cell px-2 py-2 text-right">{t('delivery.cancelRemaining.rate')}</th>
                      <th className="px-2 py-2 text-right">{t('delivery.cancelRemaining.amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cancelLines.map((line) => (
                      <tr key={line.sales_line_uid} className="border-b bg-[rgb(var(--c-table-body))]">
                        <td className="px-2 py-2">
                          {productLabel(line)}
                          <div className="sm:hidden text-xs text-gray-500">
                            {t('delivery.col.pending')}: {line.pending}
                          </div>
                        </td>
                        <td className="hidden sm:table-cell px-2 py-2 text-right">{line.pending}</td>
                        <td className="px-2 py-2 text-right min-w-24">
                          <InputElement
                            id={`cancel-${line.sales_line_uid}`}
                            name={`cancel-${line.sales_line_uid}`}
                            type="number"
                            min={0}
                            max={Number(line.pending) || 0}
                            step="any"
                            value={line.cancelQty}
                            className="py-1 w-full text-right"
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                              const value = e.target.value;
                              setCancelLines((prev) =>
                                (prev || []).map((l) =>
                                  l.sales_line_uid === line.sales_line_uid ? { ...l, cancelQty: value } : l,
                                ),
                              );
                            }}
                          />
                          {qtyProblem(line.cancelQty, Number(line.pending) || 0, t) && (
                            <p role="alert" className="mt-1 text-xs text-danger">
                              {qtyProblem(line.cancelQty, Number(line.pending) || 0, t)}
                            </p>
                          )}
                        </td>
                        <td className="hidden sm:table-cell px-2 py-2 text-right">{thousandSeparator(Number(line.net_rate) || 0)}</td>
                        <td className="px-2 py-2 text-right">
                          {cancelAmount(line) === null ? '-' : thousandSeparator(cancelAmount(line) as number)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3">
                <InputElement
                  id="cancel_reason"
                  name="cancel_reason"
                  label={t('delivery.cancelRemaining.reason')}
                  placeholder={t('delivery.cancelRemaining.reasonPlaceholder')}
                  value={cancelReason}
                  className="py-1 w-full"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCancelReason(e.target.value)}
                />
              </div>

              <div className="mt-3 ml-auto max-w-xs space-y-1">
                <div className="flex justify-between">
                  <span>{t('delivery.cancelRemaining.total')}</span>
                  <span>{thousandSeparator(cancelGoods)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('delivery.cancelRemaining.discountShare')}</span>
                  <span>{thousandSeparator(cancelShare)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>{t('delivery.cancelRemaining.net')}</span>
                  <span>{thousandSeparator(round2(cancelGoods - cancelShare))}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                onClick={() => setCancelLines(null)}
                variant="outline"
                className="rounded-sm px-4 text-sm font-medium"
                disabled={cancelSaving}
              >
                {t('delivery.cancelRemaining.close')}
              </Button>
              <ButtonLoading
                type="button"
                onClick={handleCancelRemaining}
                buttonLoading={cancelSaving}
                label={cancelSaving ? t('delivery.cancelRemaining.saving') : t('delivery.cancelRemaining.confirm')}
                className="whitespace-nowrap px-4 py-2"
                disabled={cancelSaving}
              />
            </div>
          </div>
        </div>
      )}

      <StockShortageModal
        warning={stockWarning}
        action="deliver"
        blockedAction="delivering"
        saving={saving}
        onCancel={() => setStockWarning(null)}
        onContinue={() => {
          const pending = stockWarning;
          setStockWarning(null);
          if (pending) sendDelivery(pending.payload, true);
        }}
      />
    </>
  );
};

export default Delivery;
