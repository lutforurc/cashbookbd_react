import React, { useCallback, useEffect, useMemo, useState } from 'react';
import branchMoney from '../../../utils/utils-functions/branchMoney';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { toast } from 'react-toastify';
import {
  FiEdit2,
  FiHome,
  FiPlus,
  FiRefreshCcw,
  FiSave,
  FiTrash2,
} from 'react-icons/fi';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import InputElement from '../../../utils/fields/InputElement';
import { fieldClass } from '../../../../theme/fieldStyles';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import SelectWeightVariance from '../../../utils/utils-functions/SelectWeightVariance';
import OrderDropdown from '../../../utils/utils-functions/OrderDropdown';
import Loader from '../../../../common/Loader';
import { Button, ButtonLoading, IconButton } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { userCurrentBranch } from '../../branch/branchSlice';
import { getDdlWarehouse } from '../../warehouse/ddlWarehouseSlider';
import QuickCustomerModal from '../sales/QuickCustomerModal';
import SeparateNotesModal from './SeparateNotesModal';
import StockShortageModal, { StockShortage } from '../../../utils/components/StockShortageModal';
import NotesApplyToStrip, { NotesApplyTo } from './NotesApplyToStrip';
import httpService from '../../../services/httpService';
import {
  API_CHART_OF_ACCOUNTS_DDL_L4_URL,
  API_ORDERS_DDL_URL,
  API_ORDERS_EDIT_URL,
  API_TRADING_COMBINED_EDIT_URL,
  API_TRADING_COMBINED_STORE_URL,
  API_TRADING_COMBINED_SUGGESTIONS_URL,
  API_TRADING_COMBINED_UPDATE_URL,
} from '../../../services/apiRoutes';
import {
  handleInputKeyDown,
} from '../../../utils/utils-functions/handleKeyDown';
import useCtrlS from '../../../utils/hooks/useCtrlS';
import TrackedProductField from '../../product-tracking/TrackedProductField';
import { useTrackedProducts } from '../../product-tracking/useTrackedProducts';
import { getDdlProduct } from '../../product/productSlice';
import {
  buildVoucherAutoEditState,
  getCombinedVoucherOpenState,
  getVoucherEditTarget,
} from '../../../utils/utils-functions/voucherEditNavigation';
import { Input } from '../../../utils/fields/FormControls';
import { useTranslation } from 'react-i18next';

/** A rate shown in a table cell: always two decimals, except while it is being typed. */
const rate2 = (value: any) => (value === '' || value === null || value === undefined ? '' : Number(value).toFixed(2));

dayjs.extend(utc);

interface CombinedProduct {
  id: number;
  product: number;
  product_name: string;
  /** Shown in front of the name on the row, blank when the product has no
      code -- same shape the paper prints. */
  product_code?: string;
  unit: string;
  qty: number;
  purchase_price: number;
  sales_price: number;
  bag?: string;
  warehouse: string;
  variance?: string;
  variance_type?: string;
}

type SuggestionField = 'vehicle_no' | 'notes';
type PartyTarget = 'supplier' | 'customer';

const normalizeSuggestionItems = (items: any) =>
  Array.isArray(items)
    ? items
      .map((item: any) => String(item ?? '').trim())
      .filter((item: string, index: number, arr: string[]) => item && arr.indexOf(item) === index)
    : [];

const normalizeLookupText = (value: any) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Whether two orders are for the same product. By id when both orders named
 * one, by name otherwise -- an order is not always resolved down to an id.
 */
const isSameOrderProduct = (
  first: { id: string; name: string },
  second: { id: string; name: string },
) =>
  first.id && second.id
    ? first.id === second.id
    : Boolean(normalizeLookupText(first.name)) &&
    normalizeLookupText(first.name) === normalizeLookupText(second.name);

type OrderProduct = { id: string; name: string };
const ordersHaveCommonProduct = (first: OrderProduct[], second: OrderProduct[]) =>
  first.some((product) => second.some((other) => isSameOrderProduct(product, other)));

const toBooleanFlag = (value: unknown) => value == 1 || value === '1' || value === true;
const hasPositiveAmount = (value: unknown) => {
  const amount = Number(value || 0);
  return Number.isFinite(amount) && amount > 0;
};
const getVarianceAdjustedQty = (row: Pick<CombinedProduct, 'qty' | 'variance' | 'variance_type'>) => {
  const qty = Number(row.qty || 0);
  const variance = Number(row.variance || 0);

  if (!Number.isFinite(qty)) return 0;
  if (!Number.isFinite(variance) || variance <= 0) return qty;
  if (row.variance_type === '+') return qty + variance;
  if (row.variance_type === '-') return qty - variance;

  return qty;
};

const initialProductData = {
  product: '',
  product_name: '',
  unit: '',
  qty: '',
  purchase_price: '',
  sales_price: '',
  bag: '',
  warehouse: '',
  variance: '',
  variance_type: '',
};

const initialFormData = {
  supplierAccount: '',
  supplierName: '',
  customerAccount: '',
  customerName: '',
  purchaseOrderNumber: '',
  purchaseOrderText: '',
  salesOrderNumber: '',
  salesOrderText: '',
  invoice_no: '',
  invoice_date: '',
  amount: '',
  onlySalesPosting: false,
  purchaseDiscountAmt: '',
  salesDiscountAmt: '',
  vehicleNumber: '',
  notes: '',
  // Separate mode: each leg its own words. Empty otherwise.
  purchaseNotes: '',
  salesNotes: '',
  notesApplyTo: 'both' as NotesApplyTo,
  trackedProductId: null as number | null,
  products: [] as CombinedProduct[],
};

const TradingCombinedEntry = () => {
  const dispatch = useDispatch<any>();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [stockWarning, setStockWarning] = useState<StockShortage | null>(null);
  const [buttonLoading] = useState(false);
  const [selectedSupplierOption, setSelectedSupplierOption] = useState<any>(null);
  const [selectedCustomerOption, setSelectedCustomerOption] = useState<any>(null);
  const [vehicleSuggestions, setVehicleSuggestions] = useState<string[]>([]);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);
  const [productData, setProductData] = useState<any>(initialProductData);
  const [formData, setFormData] = useState(initialFormData);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [rateFocus, setRateFocus] = useState('');
  const [showPartyModal, setShowPartyModal] = useState(false);
  const [partyTarget, setPartyTarget] = useState<PartyTarget>('supplier');
  const [partyDraftName, setPartyDraftName] = useState('');
  const [editingCombinedNumber, setEditingCombinedNumber] = useState('');
  const [showNotesModal, setShowNotesModal] = useState(false);
  // Where the strip stood before Separate was chosen, for a Cancel that
  // leaves both boxes empty.
  const [notesModeBeforeSeparate, setNotesModeBeforeSeparate] = useState<NotesApplyTo>('both');
  /**
   * Keep every order line: the search label may only describe the first product.
   */
  const [orderProducts, setOrderProducts] = useState<{
    purchase: OrderProduct[] | null;
    sales: OrderProduct[] | null;
  }>({ purchase: null, sales: null });
  const settings = useSelector((state: any) => state.settings);
  const showCombinedInvoiceNote = toBooleanFlag(settings?.data?.branch?.combined_invoice_note);

  useEffect(() => {
    dispatch(userCurrentBranch());
    dispatch(getDdlWarehouse());
  }, [dispatch]);

  useEffect(() => {
    const combinedNumber = String((location.state as any)?.combinedNumber || '').trim();
    const shouldAutoEdit = Boolean((location.state as any)?.combinedAutoEdit && combinedNumber);

    if (!shouldAutoEdit) return;

    const fetchCombinedEntry = async () => {
      try {
        const response = await httpService.post(API_TRADING_COMBINED_EDIT_URL, {
          combined_number: combinedNumber,
        });
        const result = response?.data;
        const editData = result?.data?.data || {};

        if (!result?.success || !editData?.combined_number) {
          toast.error(result?.message || t('invoiceUi.combinedNotFound'));
          return;
        }

        const combinedOpenState = getCombinedVoucherOpenState(editData);
        if (combinedOpenState.hasApprovedVoucher) {
          if (!combinedOpenState.editableVoucherNo) {
            toast.error(t('invoiceUi.approvedCannotOpen'));
            navigate(-1);
            return;
          }

          const editTarget = getVoucherEditTarget(combinedOpenState.editableVoucherNo);
          const editState = buildVoucherAutoEditState(combinedOpenState.editableVoucherNo);

          if (!editTarget || !editState) {
            toast.error(t('invoiceUi.editRouteNotFound'));
            return;
          }

          toast.info(t('invoiceUi.approvedLockedOpeningEditable'));
          navigate(editTarget.route, { state: editState, replace: true });
          return;
        }

        setEditingCombinedNumber(String(editData.combined_number));
        setSelectedSupplierOption({
          value: editData.supplierAccount,
          label: editData.supplierName,
        });
        setSelectedCustomerOption({
          value: editData.customerAccount,
          label: editData.customerName,
        });
        const editAmount = editData.amount ?? '';
        setFormData({
          supplierAccount: String(editData.supplierAccount || ''),
          supplierName: editData.supplierName || '',
          customerAccount: String(editData.customerAccount || ''),
          customerName: editData.customerName || '',
          purchaseOrderNumber: editData.purchaseOrderNumber || '',
          purchaseOrderText: editData.purchaseOrderText || '',
          salesOrderNumber: editData.salesOrderNumber || '',
          salesOrderText: editData.salesOrderText || '',
          invoice_no: editData.invoice_no || '',
          invoice_date: editData.invoice_date || '',
          amount: hasPositiveAmount(editAmount) ? String(editAmount) : '',
          onlySalesPosting: hasPositiveAmount(editAmount) && toBooleanFlag(editData.onlySalesPosting),
          purchaseDiscountAmt: String(editData.purchaseDiscountAmt ?? ''),
          salesDiscountAmt: hasPositiveAmount(editData.salesDiscountAmt) ? String(editData.salesDiscountAmt) : '',
          vehicleNumber: editData.vehicleNumber || '',
          notes: editData.notes || '',
          purchaseNotes: editData.purchaseNotes || '',
          salesNotes: editData.salesNotes || '',
          notesApplyTo: editData.notesApplyTo || editData.notes_apply_to || 'both',
          trackedProductId: editData.trackedProductId ? Number(editData.trackedProductId) : null,
          products: Array.isArray(editData.products) ? editData.products : [],
        });
        resetProductEditor();
      } catch (error: any) {
        toast.error(error?.response?.data?.message || error?.message || t('invoiceUi.combinedLoadFailed'));
      }
    };

    void fetchCombinedEntry();
  }, [location.state, navigate]);

  // Earlier entries' own words for a box, or nothing for an empty query.
  // Shared with the Separate Notes popup, which asks for its two boxes.
  const loadSuggestions = useCallback(async (field: SuggestionField, query: string): Promise<string[]> => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];

    try {
      const response = await httpService.get(API_TRADING_COMBINED_SUGGESTIONS_URL, {
        params: { field, q: trimmedQuery },
      });
      return normalizeSuggestionItems(response?.data?.data?.data);
    } catch (error) {
      return [];
    }
  }, []);
  const loadNoteSuggestions = useCallback(
    (query: string) => loadSuggestions('notes', query),
    [loadSuggestions],
  );

  useEffect(() => {
    const vehicleTimer = window.setTimeout(() => {
      void loadSuggestions('vehicle_no', formData.vehicleNumber).then(setVehicleSuggestions);
    }, 250);

    const notesTimer = window.setTimeout(() => {
      void loadSuggestions('notes', formData.notes).then(setNoteSuggestions);
    }, 250);

    return () => {
      window.clearTimeout(vehicleTimer);
      window.clearTimeout(notesTimer);
    };
  }, [formData.vehicleNumber, formData.notes, loadSuggestions]);

  // One entry, two parties, and tracking is configured per party -- so the
  // dropdown offers both sides' products and the server decides which leg each
  // one belongs to. A product set up for the supplier tags the Purchase
  // voucher, one set up for the customer tags the Sales voucher, one set up for
  // both tags both. Offering only one side's list would hide the other's
  // products for no reason the clerk could see.
  const { products: supplierProducts } = useTrackedProducts(
    'purchase',
    undefined,
    false,
    formData.supplierAccount,
  );
  const { products: customerProducts } = useTrackedProducts(
    'sales',
    undefined,
    false,
    formData.customerAccount,
  );

  const trackedProducts = useMemo(() => {
    const seen = new Set<number>();

    return [...supplierProducts, ...customerProducts].filter((product) => {
      if (seen.has(product.id)) return false;
      seen.add(product.id);
      return true;
    });
  }, [supplierProducts, customerProducts]);

  const purchaseTotal = useMemo(
    () =>
      branchMoney(formData.products.reduce(
        (sum, row) => sum + Number(row.qty || 0) * Number(row.purchase_price || 0),
        0,
      )),
    [formData.products],
  );

  const salesTotal = useMemo(
    () =>
      branchMoney(formData.products.reduce(
        (sum, row) => sum + Number(row.qty || 0) * Number(row.sales_price || 0),
        0,
      )),
    [formData.products],
  );

  const profitSalesTotal = useMemo(
    () =>
      formData.products.reduce(
        (sum, row) => sum + getVarianceAdjustedQty(row) * Number(row.sales_price || 0),
        0,
      ),
    [formData.products],
  );

  const profitAmount = profitSalesTotal - purchaseTotal;
  const purchaseLineTotal =
    (parseFloat(productData.qty || '0') || 0) *
    (parseFloat(productData.purchase_price || '0') || 0);
  const salesLineTotal =
    (parseFloat(productData.qty || '0') || 0) *
    (parseFloat(productData.sales_price || '0') || 0);

  const focusField = (fieldId: string, delay = 100) => {
    window.setTimeout(() => {
      const nextElement = document.getElementById(fieldId);
      if (nextElement instanceof HTMLElement) {
        nextElement.focus();

        if (
          'select' in nextElement &&
          typeof (nextElement as HTMLInputElement).select === 'function'
        ) {
          (nextElement as HTMLInputElement).select();
        }
      }
    }, delay);
  };

  const handleEnterFocus = (
    event: React.KeyboardEvent<HTMLElement>,
    nextFieldId: string,
    delay = 100,
  ) => {
    if (event.key !== 'Enter') return;

    focusField(nextFieldId, delay);
  };

  /**
   * An order has already named the party it belongs to -- the purchase order
   * names the supplier, the sales order the customer -- and this entry has to
   * be booked against that same party, so while an order is in the box the box
   * beside it belongs to the order. Picking another name here would leave the
   * order and the entry disagreeing about who was traded with.
   *
   * The lock lasts only while an order that actually brought a party in is
   * selected: an order whose label carried no name leaves the account empty,
   * and locking an empty box would leave nothing to fill it with.
   *
   * Clearing the order releases the box again -- the two order handlers clear
   * only their own fields, so whoever the order brought in stays put, now
   * editable.
   */
  const refusePartyChange = (target: PartyTarget, nextAccount?: unknown) => {
    const orderNumber =
      target === 'supplier' ? formData.purchaseOrderNumber : formData.salesOrderNumber;
    const account =
      target === 'supplier' ? formData.supplierAccount : formData.customerAccount;
    const name = target === 'supplier' ? formData.supplierName : formData.customerName;

    if (!orderNumber || !account) return false;
    // `nextAccount` left out means a brand-new party is being brought in, which
    // is by definition not the one already there.
    if (nextAccount !== undefined && String(nextAccount ?? '') === String(account)) {
      return false;
    }

    toast.info(
      target === 'supplier'
        ? t('invoiceUi.tradingSupplierFromOrder')
        : t('invoiceUi.tradingCustomerFromOrder'),
    );

    // The dropdown shows whatever was clicked the moment it was clicked, and
    // nothing here re-renders on a refusal -- so without this the box would
    // name one party while the entry saved another. Setting the state it was
    // already on puts the true name back (a fresh object, because the same one
    // would not re-render anyone) and the stale click goes with it.
    if (target === 'supplier') {
      setSelectedSupplierOption({ value: account, label: name });
    } else {
      setSelectedCustomerOption({ value: account, label: name });
    }
    return true;
  };

  const openPartyModal = (target: PartyTarget, typedName = '') => {
    // Adding a new party replaces the one the order brought in, so it is the
    // same change and gets the same refusal -- said at the door rather than
    // after the party has been typed in.
    if (refusePartyChange(target)) return;

    setPartyTarget(target);
    setPartyDraftName(typedName);
    setShowPartyModal(true);
  };

  const closePartyModal = () => {
    setShowPartyModal(false);
  };

  const handlePartySaved = ({ id, name }: { id: string; name: string }) => {
    if (partyTarget === 'supplier') {
      setSelectedSupplierOption({ value: id, label: name });
      setFormData((prev) => ({
        ...prev,
        supplierAccount: id,
        supplierName: name,
      }));
    } else {
      setSelectedCustomerOption({ value: id, label: name });
      setFormData((prev) => ({
        ...prev,
        customerAccount: id,
        customerName: name,
      }));
    }
  };

  const supplierAccountHandler = (option: any) => {
    if (refusePartyChange('supplier', option?.value)) return;

    setSelectedSupplierOption(option || null);
    setFormData((prev) => ({
      ...prev,
      supplierAccount: option?.value || '',
      supplierName: option?.label || '',
    }));
  };

  const customerAccountHandler = (option: any) => {
    if (refusePartyChange('customer', option?.value)) return;

    setSelectedCustomerOption(option || null);
    setFormData((prev) => ({
      ...prev,
      customerAccount: option?.value || '',
      customerName: option?.label || '',
    }));
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'amount' && !hasPositiveAmount(value) ? { onlySalesPosting: false } : {}),
    }));
  };

  const handleOnlySalesPostingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      onlySalesPosting: e.target.checked,
    }));
  };

  const handleNotesApplyToChange = (notesApplyTo: NotesApplyTo) => {
    if (notesApplyTo === 'separate') {
      if (formData.notesApplyTo !== 'separate') setNotesModeBeforeSeparate(formData.notesApplyTo);
      // The single note is the starting point for both boxes, so what was
      // typed is not lost when the two legs part ways.
      setFormData((prev) => ({
        ...prev,
        notesApplyTo: 'separate',
        purchaseNotes: prev.notesApplyTo === 'separate' ? prev.purchaseNotes : prev.notes,
        salesNotes: prev.notesApplyTo === 'separate' ? prev.salesNotes : prev.notes,
      }));
      setShowNotesModal(true);
      return;
    }

    // Back to one box from Separate: one of the two notes has to go.
    if (formData.notesApplyTo === 'separate') {
      const purchase = formData.purchaseNotes.trim();
      const sales = formData.salesNotes.trim();
      if (purchase && sales && purchase !== sales) {
        toast.info(t('invoiceUi.keptPurchaseNote', { sales }));
      }
      setFormData((prev) => ({
        ...prev,
        notesApplyTo,
        notes: purchase || sales,
        purchaseNotes: '',
        salesNotes: '',
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      notesApplyTo,
    }));
  };

  const handleSeparateNotesSave = (purchaseNotes: string, salesNotes: string) => {
    setFormData((prev) => ({ ...prev, purchaseNotes, salesNotes }));
    setShowNotesModal(false);
    focusField('product', 150);
  };

  const handleSeparateNotesCancel = () => {
    setShowNotesModal(false);
    // Nothing written on either leg: Separate was not meant, go back.
    if (!formData.purchaseNotes.trim() && !formData.salesNotes.trim()) {
      setFormData((prev) => ({ ...prev, notesApplyTo: notesModeBeforeSeparate }));
    }
  };

  const handleVehicleNumberKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;

    if (vehicleSuggestions.length > 0) {
      e.preventDefault();
      setFormData((prev) => ({
        ...prev,
        vehicleNumber: vehicleSuggestions[0],
      }));
    }

    focusField('product', 150);
  };

  /**
   * Puts the order's own product into the line editor, the way picking it by
   * hand would -- an order says what is being bought and sold, so the product
   * follows from it, and the rates below are left to the order's rate.
   *
   * The order gives the product by name, so it is looked up in the product
   * dropdown's list for its id and unit -- the same lookup the Purchase Invoice
   * does off its orders. Anything the order does not name is left as it was.
   */
  /**
   * One undelivered product: it goes to the line editor on the right (the
   * caller fills it, with its remaining qty) and the table is left alone. Two
   * or more: they all go to the table and the editor is left alone (owner,
   * 2026-12-10; Sales and Purchase Invoice do the same).
   */
  const loadOrderProducts = async (
    option: any,
    side: 'purchase' | 'sales',
  ): Promise<{ products: OrderProduct[] | null; many: boolean; remaining: number | null }> => {
    try {
      const response = await httpService.get(`${API_ORDERS_EDIT_URL}${option.value}`);
      const order = response?.data?.data?.data;
      if (!response?.data?.success || !order) return { products: null, many: false, remaining: null };
      const items = Array.isArray(order.items) && order.items.length ? order.items : [order];
      const open = items.filter(
        (item: any) => (Number(item.total_order ?? 0) || 0) - (Number(item.delivered_qty ?? 0) || 0) > 0,
      );
      const many = open.length > 1;
      // A saved entry being corrected keeps its lines; only a new one is filled.
      if (many && !editingCombinedNumber) fillLinesFromOrder(open, side);
      const one = open.length === 1 ? open[0] : null;
      const remaining = one ? (Number(one.total_order ?? 0) || 0) - (Number(one.delivered_qty ?? 0) || 0) : null;
      const products = items.map((item: any) => ({
        id: String(item.product_id ?? item.product?.id ?? ''),
        name: String(item.product_name ?? item.product?.name ?? ''),
      })).filter((item: OrderProduct) => item.id || item.name);
      return { products: products.length ? products : null, many, remaining };
    } catch (error) {
      console.error('Failed to load order products:', error);
      // An incomplete search label is not evidence of a product mismatch.
      return { products: null, many: false, remaining: null };
    }
  };

  /**
   * Every undelivered line of the order goes into the table with what is still to deliver
   * and its rate on this order's side. A product already in the table (from the
   * other order) keeps its quantity and only takes this side's rate. Nothing is
   * removed, and quantity may go above or below the order.
   */
  const fillLinesFromOrder = (items: any[], side: 'purchase' | 'sales') => {
    const rateKey = side === 'purchase' ? 'purchase_price' : 'sales_price';
    setFormData((prev) => {
      const products = [...prev.products];
      items.forEach((item: any, index: number) => {
        const productId = Number(item.product_id);
        if (!productId) return;
        const rate = Number(item.order_rate ?? 0) || 0;
        // What is still to deliver, not the whole order (owner, 2026-12-10).
        const remaining = (Number(item.total_order ?? 0) || 0) - (Number(item.delivered_qty ?? 0) || 0);
        const at = products.findIndex((row) => Number(row.product) === productId);
        if (at >= 0) {
          products[at] = { ...products[at], [rateKey]: rate };
          return;
        }
        if (remaining <= 0) return;
        products.push({
          id: Date.now() + index,
          product: productId,
          product_name: String(item.product_name ?? ''),
          product_code: '',
          unit: '',
          qty: remaining,
          purchase_price: side === 'purchase' ? rate : 0,
          sales_price: side === 'sales' ? rate : 0,
          bag: '',
          warehouse: '',
          variance: '',
          variance_type: '',
        });
      });
      return { ...prev, products };
    });
  };

  /** Quantity and both rates are typed straight into the table row. */
  const updateRowField = (id: number, field: 'qty' | 'purchase_price' | 'sales_price', value: string) => {
    setFormData((prev) => ({
      ...prev,
      // Kept as typed so "0." survives while a decimal is being entered; read with Number().
      products: prev.products.map((row) => (row.id === id ? { ...row, [field]: value as any } : row)),
    }));
  };

  const applyOrderProduct = async (orderOption: any) => {
    const productName =
      orderOption?.product_name ??
      orderOption?.item_name ??
      orderOption?.product ??
      orderOption?.label_3 ??
      '';
    const unitName =
      orderOption?.unit ?? orderOption?.unit_name ?? orderOption?.qty_unit ?? '';
    const productId =
      orderOption?.product_id ??
      orderOption?.item_id ??
      orderOption?.stock_item_id ??
      orderOption?.product?.id ??
      '';

    let resolved = { id: String(productId || ''), name: String(productName || ''), code: '', unit: String(unitName || '') };

    if (productName) {
      try {
        const response: any = await dispatch(getDdlProduct(String(productName)));
        const matchedProduct = Array.isArray(response?.payload)
          ? response.payload.find(
            (item: any) =>
              normalizeLookupText(item?.label) === normalizeLookupText(productName),
          )
          : null;

        if (matchedProduct) {
          resolved = {
            id: String(matchedProduct?.value ?? resolved.id),
            name: String(matchedProduct?.label ?? resolved.name),
            code: String(matchedProduct?.code ?? resolved.code),
            unit: String(matchedProduct?.label_5 ?? resolved.unit),
          };
        }
      } catch (error) {
        console.error('Failed to resolve product from order:', error);
      }
    }

    if (!resolved.id && !resolved.name) return null;

    setProductData((prev: any) => ({
      ...prev,
      product: resolved.id,
      product_name: resolved.name,
      product_code: resolved.code,
      unit: resolved.unit,
    }));

    return { id: resolved.id, name: resolved.name };
  };

  const purchaseOrderHandler = async (option: any) => {
    setOrderProducts((prev) => ({ ...prev, purchase: null }));
    if (!option) {
      setFormData((prev) => ({
        ...prev,
        purchaseOrderNumber: '',
        purchaseOrderText: '',
      }));
      return;
    }

    let selectedOrderOption = option;

    if (!option?.label_2 && (option?.label || option?.value)) {
      try {
        const orderResponse = await httpService.get(API_ORDERS_DDL_URL, {
          params: {
            q: String(option?.label || option?.value || ''),
            order_type: '1',
          },
        });
        const orderOptions = orderResponse?.data?.data?.data;
        const matchedOrder = Array.isArray(orderOptions)
          ? orderOptions.find(
            (item: any) =>
              String(item?.value ?? '') === String(option?.value ?? '') ||
              normalizeLookupText(item?.label) === normalizeLookupText(option?.label),
          ) ?? orderOptions[0]
          : null;

        if (matchedOrder) {
          selectedOrderOption = matchedOrder;
        }
      } catch (error) {
        console.error('Failed to resolve selected purchase order details:', error);
      }
    }

    const fallbackSupplierId =
      selectedOrderOption?.supplier_id ??
      selectedOrderOption?.party_id ??
      selectedOrderOption?.order_for_id ??
      selectedOrderOption?.account_id ??
      '';
    const fallbackSupplierName = selectedOrderOption?.label_2 ?? '';

    let resolvedSupplier = {
      id: fallbackSupplierId,
      name: fallbackSupplierName,
    };

    // Only search by name when the order did not name the party by id. The
    // search below matches on substrings and takes the first hit, so "Trade
    // Link" also finds "N S Trade Link" -- running it over a good id would
    // replace the right party with whichever of the two sorts first.
    if (!fallbackSupplierId && fallbackSupplierName) {
      try {
        const response = await httpService.get(API_CHART_OF_ACCOUNTS_DDL_L4_URL, {
          params: {
            searchName: fallbackSupplierName,
            acType: 3,
          },
        });
        const supplierOptions = response?.data?.data?.data;
        const normalizedSupplierName = normalizeLookupText(fallbackSupplierName);
        const matchedSupplier = Array.isArray(supplierOptions)
          ? supplierOptions.find(
            (item: any) =>
              normalizeLookupText(item?.label) === normalizedSupplierName ||
              normalizeLookupText(item?.label).includes(normalizedSupplierName) ||
              normalizedSupplierName.includes(normalizeLookupText(item?.label)),
          ) ?? supplierOptions[0]
          : null;

        if (matchedSupplier) {
          resolvedSupplier = {
            id: matchedSupplier?.value ?? resolvedSupplier.id,
            name: matchedSupplier?.label ?? resolvedSupplier.name,
          };
        }
      } catch (error) {
        console.error('Failed to resolve supplier from purchase order:', error);
      }
    }

    setSelectedSupplierOption(
      resolvedSupplier.name
        ? {
          value: resolvedSupplier.id || resolvedSupplier.name,
          label: resolvedSupplier.name,
        }
        : null,
    );

    setFormData((prev) => ({
      ...prev,
      supplierAccount: resolvedSupplier.id || '',
      supplierName: resolvedSupplier.name || '',
      purchaseOrderNumber: option?.value || '',
      purchaseOrderText: option?.label || '',
    }));

    const loaded = await loadOrderProducts(selectedOrderOption, 'purchase');
    setOrderProducts((prev) => ({ ...prev, purchase: loaded.products }));
    // Several products went to the table; the editor stays as it was.
    if (loaded.many) return;
    await applyOrderProduct(selectedOrderOption);
    if (loaded.remaining !== null) {
      setProductData((prev: any) => ({ ...prev, qty: String(loaded.remaining) }));
    }

    // Prefill Purchase Rate from the selected purchase order's Order Rate (label_5).
    const purchaseOrderRate = selectedOrderOption?.label_5;
    if (purchaseOrderRate !== undefined && purchaseOrderRate !== null && String(purchaseOrderRate) !== '') {
      setProductData((prev: any) => ({ ...prev, purchase_price: String(purchaseOrderRate) }));
    }
  };

  const salesOrderHandler = async (option: any) => {
    setOrderProducts((prev) => ({ ...prev, sales: null }));
    if (!option) {
      setFormData((prev) => ({
        ...prev,
        salesOrderNumber: '',
        salesOrderText: '',
      }));
      return;
    }

    let selectedOrderOption = option;

    if (!option?.label_2 && (option?.label || option?.value)) {
      try {
        const orderResponse = await httpService.get(API_ORDERS_DDL_URL, {
          params: {
            q: String(option?.label || option?.value || ''),
            order_type: '2',
          },
        });
        const orderOptions = orderResponse?.data?.data?.data;
        const matchedOrder = Array.isArray(orderOptions)
          ? orderOptions.find(
            (item: any) =>
              String(item?.value ?? '') === String(option?.value ?? '') ||
              normalizeLookupText(item?.label) === normalizeLookupText(option?.label),
          ) ?? orderOptions[0]
          : null;

        if (matchedOrder) {
          selectedOrderOption = matchedOrder;
        }
      } catch (error) {
        console.error('Failed to resolve selected sales order details:', error);
      }
    }

    const fallbackCustomerId =
      selectedOrderOption?.customer_id ??
      selectedOrderOption?.party_id ??
      selectedOrderOption?.order_for_id ??
      selectedOrderOption?.customer?.id ??
      selectedOrderOption?.account_id ??
      '';
    const fallbackCustomerName = selectedOrderOption?.label_2 ?? '';

    let resolvedCustomer = {
      id: fallbackCustomerId,
      name: fallbackCustomerName,
    };

    // Same as the supplier side: the name search is the fallback, not the
    // first move. With an id in hand it can only do harm.
    if (!fallbackCustomerId && fallbackCustomerName) {
      try {
        const response = await httpService.get(API_CHART_OF_ACCOUNTS_DDL_L4_URL, {
          params: {
            searchName: fallbackCustomerName,
            acType: 3,
          },
        });
        const customerOptions = response?.data?.data?.data;
        const normalizedCustomerName = normalizeLookupText(fallbackCustomerName);
        const matchedCustomer = Array.isArray(customerOptions)
          ? customerOptions.find(
            (item: any) =>
              normalizeLookupText(item?.label) === normalizedCustomerName ||
              normalizeLookupText(item?.label).includes(normalizedCustomerName) ||
              normalizedCustomerName.includes(normalizeLookupText(item?.label)),
          ) ?? customerOptions[0]
          : null;

        if (matchedCustomer) {
          resolvedCustomer = {
            id: matchedCustomer?.value ?? resolvedCustomer.id,
            name: matchedCustomer?.label ?? resolvedCustomer.name,
          };
        }
      } catch (error) {
        console.error('Failed to resolve customer from sales order:', error);
      }
    }

    setSelectedCustomerOption(
      resolvedCustomer.name
        ? {
          value: resolvedCustomer.id || resolvedCustomer.name,
          label: resolvedCustomer.name,
        }
        : null,
    );

    setFormData((prev) => ({
      ...prev,
      customerAccount: resolvedCustomer.id || '',
      customerName: resolvedCustomer.name || '',
      salesOrderNumber: option?.value || '',
      salesOrderText: option?.label || '',
    }));

    const loaded = await loadOrderProducts(selectedOrderOption, 'sales');
    setOrderProducts((prev) => ({ ...prev, sales: loaded.products }));
    // Several products went to the table; the editor stays as it was.
    if (loaded.many) return;
    await applyOrderProduct(selectedOrderOption);
    if (loaded.remaining !== null) {
      setProductData((prev: any) => ({ ...prev, qty: String(loaded.remaining) }));
    }

    // Prefill Sales Rate from the selected sales order's Order Rate (label_5).
    const salesOrderRate = selectedOrderOption?.label_5;
    if (salesOrderRate !== undefined && salesOrderRate !== null && String(salesOrderRate) !== '') {
      setProductData((prev: any) => ({ ...prev, sales_price: String(salesOrderRate) }));
    }
  };

  /**
   * Multi-product orders are compatible when their product lists overlap.
   * handleSave checks the same condition.
   */
  useEffect(() => {
    const { purchase, sales } = orderProducts;
    if (!purchase || !sales) return;

    if (!ordersHaveCommonProduct(purchase, sales)) {
      toast.info(t('invoiceUi.tradingProductMismatch'));
    }
  }, [orderProducts]);

  const productSelectHandler = (option: any) => {
    setProductData((prev: any) => ({
      ...prev,
      product: option?.value || '',
      product_name: option?.label || '',
      // The code the picker carried down with the name, so the row can read
      // "GI-106 - 2 Tangki Nipple" the way the paper does.
      product_code: option?.code || '',
      unit: option?.label_5 || '',
      purchase_price: String(option?.label_3 ?? ''),
      sales_price: String(option?.label_4 ?? ''),
    }));
  };

  const handleVarianceTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextVarianceType = e.target.value;
    setProductData((prev: any) => ({
      ...prev,
      variance_type: nextVarianceType,
      variance:
        nextVarianceType && nextVarianceType !== 'Not Applicable'
          ? prev.variance
          : '',
    }));
  };

  const handleProductChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProductData((prev: any) => ({
      ...prev,
      [name]: value,
    }));
  };

  const resetProductEditor = ({ keepProduct = false } = {}) => {
    setProductData((prev: any) => ({
      ...initialProductData,
      ...(keepProduct
        ? {
          product: prev.product,
          product_name: prev.product_name,
          product_code: prev.product_code,
          unit: prev.unit,
          purchase_price: prev.purchase_price,
          sales_price: prev.sales_price,
        }
        : {}),
    }));
    setEditingProductId(null);
  };

  const addProduct = () => {
    if (!productData.product) {
      toast.info(t('invoiceUi.selectProduct'));
      return;
    }
    if (!(Number(productData.qty) > 0)) {
      toast.info(t('invoiceUi.validQuantity'));
      return;
    }
    if (!(Number(productData.purchase_price) >= 0)) {
      toast.info(t('invoiceUi.validPurchasePrice'));
      return;
    }
    if (!(Number(productData.sales_price) >= 0)) {
      toast.info(t('invoiceUi.validSalesPrice'));
      return;
    }

    const newProduct: CombinedProduct = {
      id: editingProductId ?? Date.now(),
      product: Number(productData.product),
      product_name: productData.product_name || '',
      product_code: productData.product_code || '',
      unit: productData.unit || '',
      qty: Number(productData.qty) || 0,
      purchase_price: Number(productData.purchase_price) || 0,
      sales_price: Number(productData.sales_price) || 0,
      bag: productData.bag || '',
      warehouse: productData.warehouse || '',
      variance: productData.variance || '',
      variance_type: productData.variance_type || '',
    };

    setFormData((prev) => ({
      ...prev,
      products: editingProductId
        ? prev.products.map((item) => (item.id === editingProductId ? newProduct : item))
        : [...prev.products, newProduct],
    }));
    resetProductEditor({ keepProduct: true });
  };

  const handleEdit = (row: CombinedProduct) => {
    setEditingProductId(row.id);
    setProductData({
      product: String(row.product || ''),
      product_name: row.product_name || '',
      product_code: row.product_code || '',
      unit: row.unit || '',
      qty: String(row.qty || ''),
      purchase_price: String(row.purchase_price || ''),
      sales_price: String(row.sales_price || ''),
      bag: row.bag || '',
      warehouse: row.warehouse || '',
      variance: row.variance || '',
      variance_type: row.variance_type || '',
    });
  };

  const handleDelete = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      products: prev.products.filter((item) => item.id !== id),
    }));
    if (editingProductId === id) {
      resetProductEditor();
    }
  };

  const resetForm = ({
    keepParties = false,
    keepProduct = false,
    keepOrders = false,
    keepNotesApplyTo = false,
  } = {}) => {
    setFormData((prev) => ({
      ...initialFormData,
      ...(keepParties
        ? {
          supplierAccount: prev.supplierAccount,
          supplierName: prev.supplierName,
          customerAccount: prev.customerAccount,
          customerName: prev.customerName,
        }
        : {}),
      ...(keepOrders
        ? {
          purchaseOrderNumber: prev.purchaseOrderNumber,
          purchaseOrderText: prev.purchaseOrderText,
          salesOrderNumber: prev.salesOrderNumber,
          salesOrderText: prev.salesOrderText,
        }
        : {}),
      ...(keepNotesApplyTo ? { notesApplyTo: prev.notesApplyTo } : {}),
    }));
    resetProductEditor({ keepProduct });
    if (!keepParties) {
      setSelectedSupplierOption(null);
      setSelectedCustomerOption(null);
    }
    if (!keepOrders) {
      setOrderProducts({ purchase: null, sales: null });
    }
    setVehicleSuggestions([]);
    setNoteSuggestions([]);
    setEditingCombinedNumber('');
  };

  // allowNegative is the operator's "Continue Save" on the stock-shortage
  // question: the same form sent again, with the branch's warning answered.
  const handleSave = async (allowNegative = false) => {
    if (saveButtonLoading) return;
    const amount = Number(formData.amount || 0);

    if (!formData.supplierAccount) {
      toast.info(t('invoiceUi.selectSupplier'));
      focusField('supplierAccount');
      return;
    }
    if (!formData.customerAccount) {
      toast.info(t('invoiceUi.selectCustomer'));
      focusField('customerAccount');
      return;
    }
    // Compare every order line, including products beyond the first line.
    const { purchase: purchaseOrderProduct, sales: salesOrderProduct } = orderProducts;
    if (
      purchaseOrderProduct &&
      salesOrderProduct &&
      !ordersHaveCommonProduct(purchaseOrderProduct, salesOrderProduct)
    ) {
      toast.info(t('invoiceUi.tradingProductMismatch'));
      focusField('purchaseOrderNumber');
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      toast.info(t('invoiceUi.tradingEnterAmount'));
      return;
    }
    if (formData.products.length === 0) {
      toast.info(t('invoiceUi.addSomeProducts'));
      return;
    }

    setSaveButtonLoading(true);

    const notesApplyTo = showCombinedInvoiceNote ? formData.notesApplyTo || 'both' : 'both';
    const legNotes =
      notesApplyTo === 'separate'
        ? { purchaseNotes: formData.purchaseNotes || null, salesNotes: formData.salesNotes || null }
        : {
          purchaseNotes: notesApplyTo !== 'sales' ? formData.notes || null : null,
          salesNotes: notesApplyTo !== 'purchase' ? formData.notes || null : null,
        };

    try {
      const payload = {
        supplierAccount: formData.supplierAccount,
        supplierName: formData.supplierName,
        customerAccount: formData.customerAccount,
        customerName: formData.customerName,
        purchaseOrderNumber: formData.purchaseOrderNumber || null,
        salesOrderNumber: formData.salesOrderNumber || null,
        invoice_no: formData.invoice_no || null,
        invoice_date: formData.invoice_date || null,
        amount,
        onlySalesPosting: hasPositiveAmount(amount) && Boolean(formData.onlySalesPosting),
        purchaseDiscountAmt: 0,
        salesDiscountAmt: Number(formData.salesDiscountAmt || 0),
        vehicleNumber: formData.vehicleNumber || null,
        notes: formData.notes || null,
        notesApplyTo: showCombinedInvoiceNote ? formData.notesApplyTo || 'both' : 'both',
        // Each leg's own note, which is what the server writes; the two
        // lines above are kept for its older reading of one note.
        ...legNotes,
        trackedProductId: formData.trackedProductId,
        products: formData.products,
        ...(editingCombinedNumber ? { combined_number: editingCombinedNumber } : {}),
        ...(allowNegative ? { allow_negative: true } : {}),
      };

      const response = await httpService.post(
        editingCombinedNumber ? API_TRADING_COMBINED_UPDATE_URL : API_TRADING_COMBINED_STORE_URL,
        payload,
      );
      const result = response?.data;

      // Not enough stock: nothing saved, nothing wrong. Put the branch's
      // question (or its refusal) the way the Sales Invoice does.
      if (result?.stock_shortage) {
        setStockWarning({
          rows: Array.isArray(result?.shortage_rows) ? result.shortage_rows : [],
          shortages: Array.isArray(result?.shortages) ? result.shortages : [],
          message: result?.message || t('invoiceUi.notEnoughStock'),
          blocked: Boolean(result?.stock_blocked),
        });
        return;
      }

      if (result?.success) {
        const data = result?.data?.data || {};
        const purchaseVr = data?.purchase_vr_no ? t('invoiceUi.purchaseVrNo', { vrNo: data.purchase_vr_no }) : '';
        const salesVr = data?.sales_vr_no ? t('invoiceUi.salesVrNo', { vrNo: data.sales_vr_no }) : '';
        toast.success([purchaseVr, salesVr].filter(Boolean).join(' | ') || result?.message || t('invoiceUi.savedSuccessfully'));
        resetForm({
          keepParties: true,
          keepProduct: true,
          keepOrders: true,
          keepNotesApplyTo: true,
        });
        focusField('product');
      } else {
        toast.error(result?.message || t('invoiceUi.tradingCombinedSaveFailed'));
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('invoiceUi.tradingCombinedSaveFailed'));
    } finally {
      setSaveButtonLoading(false);
    }
  };

  useCtrlS(() => handleSave());

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={editingCombinedNumber ? 'Edit Combined Invoice' : 'Combined Invoice'} screen="combined-entry.trading"  helpTopic="combined-trading" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-8">
        <div className="min-w-0 self-start md:self-auto">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <label htmlFor="" className='text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>{t('uiLabel.Select Supplier')}</label>
                <DdlMultiline
                  id="supplierAccount"
                  className=""
                  onSelect={supplierAccountHandler}
                  actionOptionLabel={t('invoiceUi.addNewSupplier')}
                  onActionSelect={(typedName: string) => openPartyModal('supplier', typedName)}
                  value={
                    selectedSupplierOption ||
                    (formData.supplierAccount
                      ? { value: formData.supplierAccount, label: formData.supplierName }
                      : null)
                  }
                  onKeyDown={(e) => {
                    handleEnterFocus(e, 'customerAccount', 150);
                  }}
                  acType={'3'}
                />
              </div>
              <div>
                <label htmlFor="" className='text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>{t('uiLabel.Select Customer')}</label>
                <DdlMultiline
                  id="customerAccount"
                  className=""
                  onSelect={customerAccountHandler}
                  actionOptionLabel={t('invoiceUi.addNewCustomer')}
                  onActionSelect={(typedName: string) => openPartyModal('customer', typedName)}
                  value={
                    selectedCustomerOption ||
                    (formData.customerAccount
                      ? { value: formData.customerAccount, label: formData.customerName }
                      : null)
                  }
                  onKeyDown={(e) => {
                    handleEnterFocus(e, 'vehicleNumber', 150);
                  }}
                  acType={'3'}
                />
              </div>

              <div>
                <InputElement
                  id="vehicleNumber"
                  value={formData.vehicleNumber}
                  name="vehicleNumber"
                  placeholder={t('uiLabel.Vehicle Number')}
                  label={t('uiLabel.Vehicle Number')}
                  className="py-1 "
                  list="combined-vehicle-suggestions"
                  autoComplete="off"
                  onChange={handleFormChange}
                  onKeyDown={handleVehicleNumberKeyDown}
                />
                <datalist id="combined-vehicle-suggestions">
                  {vehicleSuggestions.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="relative">
                <div>
                  <label htmlFor="" className='text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>{t('invoiceUi.selectPurchaseOrder')}</label>
                  <OrderDropdown
                    id="purchaseOrderNumber"
                    name="purchaseOrderNumber"
                    onSelect={purchaseOrderHandler}
                    value={
                      formData.purchaseOrderNumber
                        ? { value: formData.purchaseOrderNumber, label: formData.purchaseOrderText }
                        : null
                    }
                    orderType="1"
                    onKeyDown={(e) => handleInputKeyDown(e, 'salesOrderNumber')}
                  />
                </div>
              </div>
              <div className="relative">
                <div>
                  <label htmlFor="" className='text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>{t('invoiceUi.selectSalesOrder')}</label>
                  <OrderDropdown
                    id="salesOrderNumber"
                    name="salesOrderNumber"
                    onSelect={salesOrderHandler}
                    value={
                      formData.salesOrderNumber
                        ? { value: formData.salesOrderNumber, label: formData.salesOrderText }
                        : null
                    }
                    orderType="2"
                    onKeyDown={(e) => handleInputKeyDown(e, 'amount')}
                  />
                </div>
              </div>
            </div>
            {/* items-end: the Amount and Notes headers carry a switch and a
                strip that wrap under the label in a narrow column, and the
                three boxes must stay level whatever the headers do. The Notes
                column is a quarter wider: its strip, icons only, is 114px and
                has to sit beside the word Notes in a third of the form. */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1.25fr] gap-2 items-end">
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <label htmlFor="amount" className='whitespace-nowrap text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>{t('uiLabel.Amount Tk.')}</label>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-200">
                      <span className='font-semibold'> {formData.onlySalesPosting ? t('invoiceUi.sales') : t('uiLabel.Both')}</span>
                    </span>
                    <label
                      htmlFor="onlySalesPosting"
                      className="relative inline-flex cursor-pointer items-center"
                      title={t('invoiceUi.tradingAmountScopeHint')}
                    >
                      <Input
                        id="onlySalesPosting"
                        name="onlySalesPosting"
                        type="checkbox"
                        checked={Boolean(formData.onlySalesPosting)}
                        onChange={handleOnlySalesPostingChange}
                        className="peer sr-only"
                      />
                      <span
                        className={`relative h-5 w-10 rounded-full border border-blue-500/70 transition-colors ${formData.onlySalesPosting ? 'bg-blue-600' : 'bg-slate-700'
                          }`}
                      >
                        <span
                          className={`absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-white transition duration-200 ${formData.onlySalesPosting ? 'translate-x-[18px]' : 'translate-x-0'
                            }`}
                        />
                      </span>
                    </label>
                  </div>
                </div>
                <InputElement
                  id="amount"
                  value={String(formData.amount ?? '')}
                  name="amount"
                  type="number"
                  placeholder="0"
                  label=""
                  className="py-1 text-right"
                  onChange={handleFormChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'salesDiscountAmt')}
                />
              </div>
              <InputElement
                id="salesDiscountAmt"
                value={String(formData.salesDiscountAmt ?? '')}
                name="salesDiscountAmt"
                type="number"
                placeholder="0"
                label={t('uiLabel.Discount Amount')}
                className="py-1 text-right"
                onChange={handleFormChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'notes')}
              />
              <div>
                {/* @container: below 270px the strip shows icons (NotesApplyToStrip),
                    so label and strip share the line in a third of the form. */}
                <div className="@container mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <label htmlFor="notes" className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                    {t('uiLabel.Notes')}
                  </label>

                  {showCombinedInvoiceNote && (
                    <NotesApplyToStrip value={formData.notesApplyTo} onChange={handleNotesApplyToChange} />
                  )}
                </div>
                {formData.notesApplyTo === 'separate' ? (
                  /* Both notes in one line, read here and edited in the popup. */
                  <div className="relative">
                    <Input
                      id="notes"
                      value={`P: ${formData.purchaseNotes || '-'} | S: ${formData.salesNotes || '-'}`}
                      name="notes"
                      readOnly
                      title={`${t('invoiceUi.purchase')}: ${formData.purchaseNotes || '-'}\n${t('invoiceUi.sales')}: ${formData.salesNotes || '-'}`}
                      onFocus={() => setShowNotesModal(true)}
                      onKeyDown={(e) => handleInputKeyDown(e, 'product')}
                      className={fieldClass(undefined, 'w-full cursor-pointer pr-9')}
                    />
                    <IconButton
                      icon={<FiEdit2 className="h-4 w-4" />}
                      title={t('uiLabel.Edit the two notes')}
                      tone="primary"
                      onClick={() => setShowNotesModal(true)}
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                    />
                  </div>
                ) : (
                  <Input
                    id="notes"
                    value={formData.notes}
                    name="notes"
                    placeholder={t('uiLabel.Notes')}
                    list="combined-notes-suggestions"
                    autoComplete="off"
                    onChange={handleFormChange}
                    onKeyDown={(e) => handleInputKeyDown(e, 'product')}
                    className={fieldClass(undefined, 'w-full')}
                  />
                )}
              </div>
              <datalist id="combined-notes-suggestions">
                {noteSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-0">
              <div className="mt-4">
                <p className="text-sm font-bold dark:text-[rgb(var(--c-text))]">
                  {t('invoiceUi.purchaseTk')} {thousandSeparator(purchaseTotal)}
                </p>
              </div>
              <div className="mt-4">
                <p className="text-sm font-bold dark:text-[rgb(var(--c-text))]">
                  {t('invoiceUi.salesTk')} {thousandSeparator(salesTotal)}
                </p>
              </div>

              <div className="mt-4">
                <p className={`text-sm font-bold ${profitAmount >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {profitAmount > 0 ? t('invoiceUi.profitTk') : profitAmount < 0 ? t('invoiceUi.lossTk') : ''} {thousandSeparator(Math.abs(profitAmount))}
                </p>
              </div>
            </div>

            {/* Below the totals rather than among the fields above, as on the
                Purchase Invoice it borrows this from: it is not part of
                entering the invoice, it says what the invoice should be
                counted against afterwards. */}
            <div className="mt-3">
              <TrackedProductField
                id="trackedProductId"
                value={formData.trackedProductId}
                products={trackedProducts}
                helpText=""
                onChange={(productId) =>
                  setFormData((prev) => ({ ...prev, trackedProductId: productId }))
                }
              />
            </div>
          </div>
        </div>
        <div className="min-w-0">
          {warehouse.isLoading ? <Loader /> : null}
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 gap-2">
              <div>
                <label htmlFor="" className='text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>
                  {t('uiLabel.Select Product')}
                </label>
                <ProductDropdown
                  id="product"
                  name="product"
                  className=""
                  onSelect={productSelectHandler}
                  value={
                    productData.product_name && productData.product
                      ? { label: productData.product_name, value: productData.product }
                      : null
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      focusField('bag', 150);
                    }
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="bag"
                value={productData.bag || ''}
                name="bag"
                type="number"
                placeholder={t('uiLabel.Bag Number')}
                label={t('uiLabel.Bag Number')}
                className="py-1"
                onChange={handleProductChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'qty')}
              />
              <InputElement
                id="variance"
                value={productData.variance || ''}
                name="variance"
                type="number"
                placeholder={t('uiLabel.Weight Variance')}
                label={t('uiLabel.Weight Variance')}
                className="py-1"
                disabled={!productData.variance_type || productData.variance_type === 'Not Applicable'}
                onChange={handleProductChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'qty')}
              />
              <div>
                <label htmlFor="" className='text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]'>
                  {t('uiLabel.Variance Type')}
                </label>
                <SelectWeightVariance
                  value={productData.variance_type}
                  onChange={handleVarianceTypeChange}
                  defaultValue={productData?.variance_type || ''}
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div className="relative">
                <InputElement
                  id="qty"
                  value={productData.qty || ''}
                  name="qty"
                  type="number"
                  placeholder={t('uiLabel.Quantity')}
                  label={t('uiLabel.Quantity')}
                  className="py-1"
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'purchase_price')}
                  suffix={productData.unit || ''}
                />
              </div>
              <div className="relative">
                <InputElement
                  id="purchase_price"
                  value={productData.purchase_price || ''}
                  name="purchase_price"
                  type="number"
                  placeholder={t('invoiceUi.enterPurchaseRate')}
                  label={t('uiLabel.Purchase Rate')}
                  className="py-1"
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'sales_price')}
                  suffix={thousandSeparator(purchaseLineTotal)}
                />
              </div>
              <div className="relative">
                <InputElement
                  id="sales_price"
                  value={productData.sales_price || ''}
                  name="sales_price"
                  type="number"
                  placeholder={t('uiLabel.Sales Rate')}
                  label={t('uiLabel.Sales Rate')}
                  className="py-1"
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')}
                  suffix={thousandSeparator(salesLineTotal)}
                />
              </div>
            </div>

            {/* @container: below 42rem of row the four show their icons alone
                (responsiveLabel), the words having been clipped in a half-width
                panel. */}
            <div className="@container grid grid-cols-2 sm:grid-cols-4 gap-x-1 gap-y-1 mt-2">
              <ButtonLoading
                id="addProduct"
                onClick={addProduct}
                buttonLoading={buttonLoading}
                label={editingProductId ? t('uiLabel.Update Item') : t('uiLabel.Add New')}
                responsiveLabel="xl"
                className="whitespace-nowrap text-center mr-0 py-1.5"
                icon={
                  editingProductId ? (
                    <FiEdit2 className="text-white text-lg mr-2" />
                  ) : (
                    <FiPlus className="text-white text-lg mr-2" />
                  )
                }
              />
              <ButtonLoading
                onClick={() => handleSave()}
                buttonLoading={saveButtonLoading}
                label={saveButtonLoading ? t('uiLabel.Saving...') : editingCombinedNumber ? t('uiLabel.Update') : t('uiLabel.Save')}
                responsiveLabel="xl"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiSave className="text-lg mr-2" />}
                disabled={saveButtonLoading}
              />
              <ButtonLoading
                onClick={resetForm}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Reset')}
                responsiveLabel="xl"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiRefreshCcw className="text-lg mr-2" />}
              />
              <ButtonLoading
                onClick={() => navigate('/dashboard')}
                buttonLoading={false}
                label={t('uiLabel.Home')}
                responsiveLabel="xl"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiHome className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>

        {/* col-span-full, not col-span-2. Below md this grid has ONE column,
            and asking to span two made the browser invent a second -- which is
            what squeezed the two panels into slivers and stacked them over each
            other on a narrow screen. */}
        <div className="mt-4 col-span-full overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-xs text-gray-700 uppercase bg-[rgb(var(--c-table-head))] dark:text-gray-200">
              <tr>
                <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
                <th className="px-2 py-2">{t('uiLabel.PRODUCT NAME')}</th>
                <th className="px-2 py-2 text-right">{t('invoiceUi.weightVarianceColumn')}</th>
                <th className="px-2 py-2 text-right">{t('uiLabel.QUANTITY')}</th>
                <th className="px-2 py-2 text-right">{t('uiLabel.PURCHASE RATE')}</th>
                <th className="px-2 py-2 text-right">{t('invoiceUi.purchaseColumn')}</th>
                <th className="px-2 py-2 text-right">{t('uiLabel.SALES RATE')}</th>
                <th className="px-2 py-2 text-right">{t('uiLabel.TOTAL')}</th>
                <th className="px-2 py-2 text-center">{t('uiLabel.ACTION')}</th>
              </tr>
            </thead>
            <tbody>
              {formData.products.map((row, index) => {
                const rowPurchaseTotal = Number(row.qty) * Number(row.purchase_price);
                const rowSalesTotal = Number(row.qty) * Number(row.sales_price);
                return (
                  <tr
                    key={row.id}
                    className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]"
                  >
                    <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      {index + 1}
                    </td>
                    <td className="px-2 py-2 font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      {row.product_code
                        ? `${row.product_code} - ${row.product_name}`
                        : row.product_name}
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      {row.variance && row.variance_type && row.variance_type !== 'Not Applicable'
                        ? `(${row.variance_type || '-'}) ${thousandSeparator(Number(row.variance))}`
                        : '-'}
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      <div className="flex items-center justify-end gap-1">
                      <input
                        type="number"
                        aria-label={t('uiLabel.Quantity')}
                        className={fieldClass('xs', 'w-24 text-right')}
                        value={row.qty || ''}
                        onChange={(e) => updateRowField(row.id, 'qty', e.target.value)}
                      /> {row.unit}
                      </div>
                    </td>

                    <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      <input
                        type="number"
                        aria-label={t('uiLabel.Purchase Rate')}
                        className={fieldClass('xs', 'w-24 text-right')}
                        value={rateFocus === `${row.id}p` ? (row.purchase_price || '') : rate2((row.purchase_price || ''))}
                        onFocus={() => setRateFocus(`${row.id}p`)}
                        onBlur={() => setRateFocus('')}
                        onChange={(e) => updateRowField(row.id, 'purchase_price', e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      {thousandSeparator(rowPurchaseTotal)}
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      <input
                        type="number"
                        aria-label={t('uiLabel.Sales Rate')}
                        className={fieldClass('xs', 'w-24 text-right')}
                        value={rateFocus === `${row.id}s` ? (row.sales_price || '') : rate2((row.sales_price || ''))}
                        onFocus={() => setRateFocus(`${row.id}s`)}
                        onBlur={() => setRateFocus('')}
                        onChange={(e) => updateRowField(row.id, 'sales_price', e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      {thousandSeparator(rowSalesTotal)}
                    </td>
                    <td className="px-2 py-2 text-center font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          onClick={() => handleEdit(row)}
                          className="px-1.5 text-blue-500"
                          type="button"
                          title={t('uiLabel.Edit')}
                        >
                          <FiEdit2 className="h-6 w-6" />
                        </Button>
                        <Button
                          onClick={() => handleDelete(row.id)}
                          className="px-1.5 text-danger"
                          type="button"
                          title={t('uiLabel.Delete')}
                        >
                          <FiTrash2 className="h-6 w-6" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <StockShortageModal
        warning={stockWarning}
        action="sell"
        saving={saveButtonLoading}
        onCancel={() => setStockWarning(null)}
        onContinue={() => {
          setStockWarning(null);
          void handleSave(true);
        }}
      />
      <SeparateNotesModal
        isOpen={showNotesModal}
        purchaseNotes={formData.purchaseNotes}
        salesNotes={formData.salesNotes}
        fetchSuggestions={loadNoteSuggestions}
        onSave={handleSeparateNotesSave}
        onCancel={handleSeparateNotesCancel}
      />
      <QuickCustomerModal
        isOpen={showPartyModal}
        onClose={closePartyModal}
        initialName={partyDraftName}
        entityLabel={partyTarget === 'supplier' ? 'Supplier' : 'Customer'}
        defaultTypeId={partyTarget === 'supplier' ? '2' : undefined}
        onCustomerSaved={handlePartySaved}
      />
    </>
  );
};

export default TradingCombinedEntry;
