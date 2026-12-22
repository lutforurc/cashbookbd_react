import { useTranslation } from 'react-i18next';
import branchMoney from '../../../utils/utils-functions/branchMoney';
import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_TRANSPARENT, fieldClass } from '../../../../theme/fieldStyles';
import React, { useEffect, useRef, useState } from 'react';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import InputElement from '../../../utils/fields/InputElement';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { toast } from 'react-toastify';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { useDispatch, useSelector } from 'react-redux';
import { userCurrentBranch } from '../../branch/branchSlice';
import { getDdlWarehouse } from '../../warehouse/ddlWarehouseSlider';
import WarehouseDropdown from '../../../utils/utils-functions/WarehouseDropdown';
import Loader from '../../../../common/Loader';
import {
  FiEdit,
  FiEdit2,
  FiHome,
  FiPlus,
  FiPrinter,
  FiRefreshCcw,
  FiSave,
  FiSearch,
  FiTrash2,
} from 'react-icons/fi';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import ProductTotalsRow from '../../../utils/utils-functions/ProductTotalsRow';
import SelectWeightVariance from '../../../utils/utils-functions/SelectWeightVariance';
import {
  tradingSalesEdit,
  tradingSalesStore,
  tradingSalesUpdate,
} from './tradingSalesSlice';
import OrderDropdown from '../../../utils/utils-functions/OrderDropdown';
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage';
import { validateForm } from '../../../utils/utils-functions/validationUtils';
import dayjs from 'dayjs';
import InputOnly from '../../../utils/fields/InputOnly';
import { hasPermission } from '../../../utils/permissionChecker';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { SalesType } from '../../../../common/dropdownData';
import utc from 'dayjs/plugin/utc';
import {
  handleInputKeyDown,
  handleSelectKeyDown,
} from '../../../utils/utils-functions/handleKeyDown';
import LineMeasurementCell, {
  measurementFromDetail,
} from '../../../utils/utils-functions/LineMeasurement';
import QuickCustomerModal from './QuickCustomerModal';
import useCtrlS from '../../../utils/hooks/useCtrlS';
import httpService from '../../../services/httpService';
import {
  API_CHART_OF_ACCOUNTS_DDL_L4_URL,
  API_ORDERS_DDL_URL,
  API_TRADING_SALES_SUGGESTIONS_URL,
} from '../../../services/apiRoutes';
import SalesBalanceSummary, {
  usePreviousBalance,
} from '../../../utils/components/SalesBalanceSummary';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import { getSalesTypeForVoucher } from '../../../utils/utils-functions/voucherEditNavigation';
import { getDdlProduct } from '../../product/productSlice';
import { getToken } from '../../../../features/authReducer';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { useVoucherPrint } from '../../vouchers';
import TrackedProductField from '../../product-tracking/TrackedProductField';
import { useTrackedProducts } from '../../product-tracking/useTrackedProducts';
import StockShortageModal, {
  StockShortage,
} from '../../../utils/components/StockShortageModal';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { INVOICE_WORKFLOW_ORDER } from '../shared/invoiceWorkflow';

/** A rate shown in a table cell: always two decimals, except while it is being typed. */
const rate2 = (value: any) => (value === '' || value === null || value === undefined ? '' : Number(value).toFixed(2));

interface Product {
  id: number;
  product: number;
  product_name: string;
  /** Shown in front of the name on the row, blank when the product has no
      code -- same shape the paper prints. */
  product_code?: string;
  unit: string;
  /** Editable in the table, so it may hold a half-typed figure between keys. */
  qty: number | string;
  price: number | string;
  bag?: string;
  warehouse: string;
  variance?: string;
  variance_type?: string;
  measurement?: string | number | null;
  measurement_unit?: string | null;
  package_size?: string | number | null;
  package_unit?: string | null;
  measurement_qty?: string | number | null;
  packaging_text?: string | null;
}

type SalesSuggestionField = 'vehicle_no' | 'notes';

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

const autofillHighlightClass =
  'border-blue-500 ring-1 ring-blue-500 bg-[rgb(var(--c-strokedark))] dark:bg-[rgb(var(--c-strokedark))]';

const getCashReceivedDebit = (transaction: any): string => {
  const masters = Array.isArray(transaction?.acc_transaction_master)
    ? transaction.acc_transaction_master
    : [];

  const totalDebit = masters.reduce((sum: number, master: any) => {
    const details = Array.isArray(master?.acc_transaction_details)
      ? master.acc_transaction_details
      : [];

    return (
      sum +
      details.reduce((detailSum: number, detail: any) => {
        if (Number(detail?.coa4_id) !== 17) return detailSum;
        return detailSum + (parseFloat(detail?.debit) || 0);
      }, 0)
    );
  }, 0);

  return totalDebit ? String(totalDebit) : '';
};

const TradingBusinessSales = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const sales = useSelector((s: any) => s.trasingSales);
  const userPermissions = useSelector((s: any) => s.settings?.data?.permissions || []);
  const dispatch = useDispatch();
  const [buttonLoading, setButtonLoading] = useState(false);
  const [warehouseDdlData, setWarehouseDdlData] = useState<any[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [salesType, setSalesType] = useState('1'); // Define state with type
  const [unit, setUnit] = useState<string | null>(null); // Define state with type
  const [search, setSearch] = useState(''); // State to store the search value
  const [productData, setProductData] = useState<any>({});
  const [selectedCustomerOption, setSelectedCustomerOption] = useState<any>(null);
  const [autofillHighlights, setAutofillHighlights] = useState({
    customer: false,
    product: false,
    qty: false,
    price: false,
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateId, setUpdateId] = useState<any>(null);
  const [isInvoiceUpdate, setIsInvoiceUpdate] = useState(false);
  const [isUpdateButton, setIsUpdateButton] = useState(false);
  const [rateFocus, setRateFocus] = useState('');
  const [isResetOrder, setIsResetOrder] = useState(true); // State to store the search value
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  // The invoice waiting on an answer, held with the question so Continue can
  // send exactly what was refused rather than whatever the form holds by then.
  const [stockWarning, setStockWarning] = useState<(StockShortage & { payload: any }) | null>(null);
  const [lineTotal, setLineTotal] = useState<number>(0);
  /**
   * The order this invoice was opened from (Orders -> "Create sales invoice").
   *
   * Set, the screen sells only that order's products, each capped at what is
   * still undelivered. The order travels in the query (`?order=<id>&order_no=`)
   * so a refresh reopens the same one.
   */
  const [lockedOrder, setLockedOrder] = useState<{
    id: string;
    number: string;
    items: any[];
  } | null>(null);
  const loadedOrderRef = useRef<string | null>(null);
  const [searchParams] = useSearchParams();
  const orderParam = searchParams.get('order');
  const orderNumberParam = searchParams.get('order_no') || '';
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState('');
  const [isReceivedAmtManuallyEdited, setIsReceivedAmtManuallyEdited] = useState(false);
  const [vehicleSuggestions, setVehicleSuggestions] = useState<string[]>([]);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);

  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  dayjs.extend(utc);


  useEffect(() => {
    dispatch(userCurrentBranch());
    dispatch(getDdlWarehouse());
  }, []);

  interface FormData {
    mtmId: string;
    account: string;
    accountName: string;
    receivedAmt: string;
    discountAmt: string | number;
    salesOrderNumber: string;
    salesOrderText: string;
    purchaseOrderNumber: string;
    purchaseOrderText: string;
    vehicleNumber: string;
    notes: string;
    currentProduct: { index?: number } | null; // Initialize `currentProduct` with optional index
    searchInvoice: string;
    /**
     * The one product this whole invoice is against, chosen by hand. It is
     * invoice-level, never per line, so it sits here beside `account` and not
     * inside `products[]`. Nothing legacy reads it -- the API writes it to
     * transaction_product_maps only -- so leaving it null saves exactly what
     * this screen has always saved.
     */
    trackedProductId: number | null;
    products: Product[];
  }

  const initialFormData = {
    mtmId: '',
    account: '',
    accountName: '',
    receivedAmt: '',
    discountAmt: '',
    salesOrderNumber: '',
    salesOrderText: '',
    purchaseOrderNumber: '',
    purchaseOrderText: '',
    vehicleNumber: '',
    notes: '',
    currentProduct: null,
    searchInvoice: '',
    trackedProductId: null,
    products: [],
  };

  const [formData, setFormData] = useState<FormData>(initialFormData);

  /**
   * Open the invoice the Orders list asked for: the order is put on the form,
   * its party becomes the customer, and every line with something still to
   * deliver is written onto the invoice at its ordered rate.
   */
  useEffect(() => {
    if (!orderParam) return;
    if (loadedOrderRef.current === String(orderParam)) return;
    loadedOrderRef.current = String(orderParam);

    let cancelled = false;

    const loadOrder = async () => {
      try {
        const token = getToken();
        const params = new URLSearchParams();
        params.set('q', orderNumberParam || String(orderParam));
        params.set('order_type', '2');

        const response = await fetch(`${API_ORDERS_DDL_URL}?${params.toString()}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const body = await response.json();
        const rows = body?.data?.data ?? body?.data ?? [];
        const order = (Array.isArray(rows) ? rows : []).find(
          (row: any) => String(row.value ?? row.id) === String(orderParam),
        );

        if (!order) {
          loadedOrderRef.current = null;
          toast.error(t('invoiceUi.orderLoadFailed'));
          return;
        }

        if (cancelled) return;

        const items = Array.isArray(order.items) ? order.items : [];
        const products = items
          .filter((item: any) => Number(item.remaining_qty) > 0)
          .map((item: any, index: number) => ({
            id: Date.now() + index,
            product: Number(item.product_id),
            product_name: item.product_name || '',
            unit: '',
            qty: Number(item.remaining_qty),
            price: Number(item.order_rate),
          }));

        setLockedOrder({
          id: String(orderParam),
          number: order.label || orderNumberParam,
          items,
        });
        setSelectedCustomerOption(
          order.party_id ? { value: order.party_id, label: order.label_2 } : null,
        );
        setFormData((prev) => ({
          ...prev,
          salesOrderNumber: String(orderParam),
          salesOrderText: order.label || orderNumberParam,
          account: order.party_id ? String(order.party_id) : prev.account,
          accountName: order.label_2 || prev.accountName,
          products,
        }));
      } catch {
        loadedOrderRef.current = null;
        toast.error(t('invoiceUi.orderLoadFailed'));
      }
    };

    void loadOrder();

    return () => {
      cancelled = true;
    };
  }, [orderParam, orderNumberParam]);

  // Clearing the sales order releases the lock, so an ordinary invoice can be
  // written on this form straight after one taken from an order.
  useEffect(() => {
    if (formData.salesOrderNumber) return;
    setLockedOrder(null);
    loadedOrderRef.current = null;
  }, [formData.salesOrderNumber]);

  /** The order line for a product, when this invoice came from an order. */
  const orderItemFor = (productId: any) =>
    lockedOrder?.items?.find((item: any) => String(item.product_id) === String(productId)) ?? null;

  /**
   * What is still open on the order for one product, or a reason it cannot be
   * sold. Null when this invoice is not tied to an order at all.
   */
  const orderLineError = (productId: any, qty: number): string | null => {
    if (!lockedOrder) return null;

    const item = orderItemFor(productId);

    if (!item) return t('invoiceUi.onlyOrderProducts');

    if (qty > Number(item.remaining_qty) + 0.000001) {
      return t('invoiceUi.onlyLeftOnOrder', { product: item.product_name, qty: item.remaining_qty });
    }

    return null;
  };

  /** Pick one of the order's own products on a locked invoice. */
  const lockedProductChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const item = orderItemFor(event.target.value);

    if (!item) {
      setProductData((prev: any) => ({ ...prev, product: '', product_name: '' }));
      return;
    }

    setProductData((prev: any) => ({
      ...prev,
      product: String(item.product_id),
      product_name: item.product_name,
      product_code: '',
      unit: '',
      qty: String(item.remaining_qty),
      price: String(item.order_rate),
    }));
    setUnit(null);
    setLineTotal(Number(item.remaining_qty) * Number(item.order_rate));
  };

  /** One line's quantity or rate, as it is typed into the table. */
  const updateLineField = (id: number, field: 'qty' | 'price', raw: string) => {
    const value = raw.replace(/[^\d.]/g, '');

    setFormData((prev) => ({
      ...prev,
      products: prev.products.map((line) =>
        line.id === id ? { ...line, [field]: value } : line,
      ),
    }));
  };

  /**
   * Leaving an edited cell: a blank or a negative becomes 0, and on an invoice
   * opened from an order the quantity falls back to what the order still has
   * left, with the reason said out loud.
   */
  const commitLineField = (line: Product, field: 'qty' | 'price', raw: string) => {
    const amount = Number(String(raw).replace(/[^\d.]/g, '')) || 0;

    if (amount < 0) {
      updateLineField(line.id, field, '0');
      return;
    }

    if (field === 'qty' && lockedOrder) {
      const orderError = orderLineError(line.product, amount);

      if (orderError) {
        toast.error(orderError);
        updateLineField(
          line.id,
          'qty',
          String(Number(orderItemFor(line.product)?.remaining_qty) || 0),
        );
        return;
      }
    }

    // The rate on an order's invoice is the rate agreed on the order.
    if (field === 'price' && lockedOrder) {
      updateLineField(
        line.id,
        'price',
        String(Number(orderItemFor(line.product)?.order_rate) || 0),
      );
      return;
    }

    updateLineField(line.id, field, String(amount));
  };

  /**
   * Tracking is configured per party, so the list follows the customer: the
   * products set up for them, plus the ones set up for "all parties". With
   * none configured the list comes back empty and TrackedProductField renders
   * nothing at all, which is why a company not using this sees no change.
   */
  const { products: trackedProducts } = useTrackedProducts(
    'sales',
    undefined,
    false,
    formData.account,
  );

  useEffect(() => {
    const fetchSuggestions = async (
      field: SalesSuggestionField,
      query: string,
      setter: React.Dispatch<React.SetStateAction<string[]>>,
    ) => {
      const trimmedQuery = query.trim();
      if (!trimmedQuery) {
        setter([]);
        return;
      }

      try {
        const response = await httpService.get(API_TRADING_SALES_SUGGESTIONS_URL, {
          params: {
            field,
            q: trimmedQuery,
          },
        });
        setter(normalizeSuggestionItems(response?.data?.data?.data));
      } catch (error) {
        setter([]);
      }
    };

    const vehicleTimer = window.setTimeout(() => {
      void fetchSuggestions('vehicle_no', formData.vehicleNumber, setVehicleSuggestions);
    }, 250);

    const notesTimer = window.setTimeout(() => {
      void fetchSuggestions('notes', formData.notes, setNoteSuggestions);
    }, 250);

    return () => {
      window.clearTimeout(vehicleTimer);
      window.clearTimeout(notesTimer);
    };
  }, [formData.vehicleNumber, formData.notes]);

  useEffect(() => {
    if (warehouse?.data && warehouse?.data.length > 0) {
      setWarehouseDdlData(warehouse?.data);
    }
  }, [warehouse?.data]);

  /**
   * A chosen sales order has already named its customer, and this invoice has
   * to be booked against that same party, so while an order is in the box the
   * customer box belongs to it. Picking another name here would leave the order
   * and the invoice disagreeing about who bought the goods.
   *
   * The lock lasts only while an order that actually brought a party in is
   * selected: an order whose label carried no customer leaves `account` empty,
   * and locking an empty box would leave nothing to fill it with.
   *
   * Clearing the order releases the box again -- salesOrderNumberHandler clears
   * only the order's own fields, so whoever it brought in stays put, now
   * editable.
   */
  const customerLockedByOrder = Boolean(formData.salesOrderNumber && formData.account);

  /**
   * Refuses a customer change made under an order. `nextAccount` is the account
   * about to be set; left out, the caller is bringing in a brand-new party,
   * which is by definition not the one already there.
   */
  const refuseCustomerChange = (nextAccount?: unknown) => {
    if (!customerLockedByOrder) return false;
    if (
      nextAccount !== undefined &&
      String(nextAccount ?? '') === String(formData.account ?? '')
    ) {
      return false;
    }

    toast.info(
      t('invoiceUi.customerFromSalesOrder'),
    );

    // The dropdown shows whatever was clicked the moment it was clicked, and
    // nothing here re-renders on a refusal -- so without this the box would
    // name one party while the invoice saved another. Setting the state it was
    // already on puts the true name back (a fresh object, because the same one
    // would not re-render anyone) and the stale click goes with it.
    setSelectedCustomerOption(
      formData.account
        ? { value: formData.account, label: formData.accountName }
        : null,
    );
    return true;
  };

  const customerAccountHandler = (option: any) => {
    if (refuseCustomerChange(option?.value)) return;

    const key = 'account'; // Set the desired key dynamically
    const accountName = 'accountName'; // Set the desired key dynamically
    const isCashCustomer = Number(option?.value) === 17;
    setSelectedCustomerOption(option || null);
    setAutofillHighlights((prev) => ({ ...prev, customer: false }));
    setIsReceivedAmtManuallyEdited(false);
    setFormData({
      ...formData,
      [key]: option.value,
      [accountName]: option.label,
      receivedAmt: isCashCustomer ? formData.receivedAmt : '',
      // Cleared on ANY change of customer, not only when the new one is cash.
      // Tracking is per party, so the dropdown reloads for whoever was just
      // chosen; a product tracked for the old customer need not be tracked for
      // the new one. Kept, it would sit in state while the field itself hides
      // for want of options -- and the save would then be refused by
      // assertMappable for a product the screen never showed as chosen.
      trackedProductId: null,
    });
  };

  const openCustomerModal = (typedName = '') => {
    // Adding a new customer replaces the one the order brought in, so it is
    // the same change and gets the same refusal -- said at the door rather
    // than after the party has been typed in.
    if (refuseCustomerChange()) return;

    setCustomerDraftName(typedName);
    setShowCustomerModal(true);
  };

  const closeCustomerModal = () => {
    setShowCustomerModal(false);
  };

  const productSelectHandler = (option: any) => {
    const key = 'product'; // Set the desired key dynamically
    const accountName = 'product_name'; // Set the desired key dynamically
    const unit = 'unit'; // Set the desired key dynamically
    const price = 'price'; // Set the desired key dynamically
    setUnit(option.label_5);
    setAutofillHighlights((prev) => ({ ...prev, product: false, price: false }));

    setProductData({
      ...productData,
      [key]: option.value,
      [accountName]: option.label,
      // The code the picker carried down with the name, so the row can read
      // "GI-106 - 2 Tangki Nipple" the way the paper does.
      product_code: option.code || '',
      [unit]: option.label_5,
      [price]: Number(option.label_3),
      // The product's current measurement/package values, shown under the name
      // on a line before it is saved; the API snapshots them when it is.
      measurement: option.measurement ?? null,
      measurement_unit: option.measurement_unit ?? null,
      package_size: option.package_size ?? null,
      package_unit: option.package_unit ?? null,
    });

    // After setting product data, recalculate line total
    const qty = parseFloat(productData.qty) || 0; // Use the latest qty
    const priceValue = Number(option.label_3) || 0; // Use the price from the selected product
    const newLineTotal = qty * priceValue;

    // Update the lineTotal state with the new value
    setLineTotal(Number(newLineTotal.toFixed(0))); // Keep it as a string for display
  };
  const resetProducts = () => {
    setFormData(initialFormData); // Reset to the initial state
    setIsUpdateButton(false);
    isUpdating && setIsUpdating(false);
  };

  const handleSalesType = (e: any) => {
    setSalesType(e.target.value);
  };



  const searchInvoice = (searchValue?: string) => {
    const invoiceNo = typeof searchValue === 'string' ? searchValue.trim() : search.trim();

    if (!invoiceNo) {
      toast.info(t('invoiceUi.pleaseEnterInvoiceNumber'));
      return;
    }

    // A credit sale is numbered 10- and was booked as a journal, so it has to
    // be looked up as one however the box above is set -- opened from the Sales
    // Ledger nobody has touched that box at all.
    const resolvedSalesType = getSalesTypeForVoucher(invoiceNo, salesType);

    if (resolvedSalesType !== salesType) {
      setSalesType(resolvedSalesType);
    }

    dispatch(
      tradingSalesEdit(
        { invoiceNo, salesType: resolvedSalesType },
        (message: string) => {
          if (message) {
            toast.error(message);
          }
        },
      ),
    );
    if (sales.isEdit === true) {
      setIsUpdateButton(true);
    }
    setFormData({ ...formData, searchInvoice: invoiceNo }); // Update the state with the search value
    setIsInvoiceUpdate(true);
  };

  useVoucherAutoEditSearch({
    setSearch,
    triggerSearch: searchInvoice,
  });

  // Process `purchase.data` when it updates
  useEffect(() => {
    if (sales.data.transaction) {
      const products = sales.data.transaction?.sales_master.details.map((detail: any) => ({
        id: detail.id,
        product: detail.product.id,
        product_name: detail.product.name,
        product_code: detail.product.code,
        serial_no: detail.serial_no,
        bag: detail.bag || '',
        unit: detail.product.unit.name,
        qty: detail.quantity,
        price: detail.sales_price,
        variance: detail.weight_variance || '',
        variance_type: detail.variance_type || '',
        warehouse: detail.godown_id ? detail.godown_id.toString() : '',
        ...measurementFromDetail(detail),
      }),
      );

      // Find accountName
      let accountName = '-';
      if (sales?.data?.transaction.acc_transaction_master?.length > 0) {
        for (const trxMaster of sales?.data?.transaction
          .acc_transaction_master) {
          for (const detail of trxMaster.acc_transaction_details) {
            if (
              detail.coa_l4?.id ===
              sales?.data?.transaction?.sales_master?.customer_id
            ) {
              accountName = detail.coa_l4.name;
              break;
            }
          }
          if (accountName !== '-') break;
        }
      }

      // Update formData using previous state to maintain integrity
      const updatedFormData = {
        ...formData,
        mtmId: sales.data.mtmId,
        account:
          sales?.data?.transaction?.sales_master?.customer_id.toString() ?? '',
        accountName,
        receivedAmt: getCashReceivedDebit(sales.data.transaction),
        discountAmt:
          parseFloat(sales.data.transaction.sales_master.discount) || '',
        notes: sales.data.transaction.sales_master.notes || '',
        // Sibling key on the edit envelope, not part of `transaction` -- the
        // API reads it back from the product map, so an untracked invoice
        // simply comes back null and clears whatever was on screen before.
        trackedProductId: sales.data.trackedProductId ?? null,
        products: products || [],
      };

      setFormData(updatedFormData);
      setIsReceivedAmtManuallyEdited(false);
    }
  }, [sales.data.transaction]);

  const totalAmount = branchMoney(formData.products.reduce(
    (sum, row) => sum + Number(row.qty) * Number(row.price),
    0,
  ));

  // A saved bill is part of the party's balance, so a new voucher number
  // refreshes the Previous Balance line.
  const previousBalance = usePreviousBalance(
    formData.account,
    formData.mtmId,
    sales?.data?.vr_no,
  );

  const addProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) {
      // Proceed with form submission or API call
      return;
    }

    const orderError = orderLineError(productData.product, Number(productData.qty) || 0);
    if (orderError) {
      toast.error(orderError);
      return;
    }

    if (
      lockedOrder &&
      formData.products.some((line) => String(line.product) === String(productData.product))
    ) {
      toast.error(t('invoiceUi.productAlreadyOnInvoice'));
      return;
    }

    // Generate a unique ID for the product
    const newProduct: Product = {
      ...productData,
      id: Date.now(), // Use timestamp as a unique ID
      product: productData.product || 0,
      product_name: productData.product_name || '',
      unit: productData.unit || '',
      qty: Number(productData.qty) || 0,
      // An order's own rate, whatever the box happened to hold.
      price: lockedOrder
        ? Number(orderItemFor(productData.product)?.order_rate) || 0
        : Number(productData.price) || 0,
    };

    // Add the product to the formData.products array
    setFormData((prevFormData) => ({
      ...prevFormData,
      products: [...prevFormData.products, newProduct],
    }));
  };

  const editProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) {
      // Proceed with form submission or API call
      return;
    }

    const orderError = orderLineError(productData.product, Number(productData.qty) || 0);
    if (orderError) {
      toast.error(orderError);
      return;
    }

    if (
      lockedOrder &&
      formData.products.some(
        (line, index) =>
          index !== updateId && String(line.product) === String(productData.product),
      )
    ) {
      toast.error(t('invoiceUi.productAlreadyOnInvoice'));
      return;
    }
    // let products = formData.products;
    let newItem: Product = {
      id: Date.now(), // Use timestamp as a unique ID
      product: productData.product || 0,
      product_name: productData.product_name || '',
      product_code: productData.product_code || '',
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: lockedOrder
        ? String(Number(orderItemFor(productData.product)?.order_rate) || 0)
        : productData.price || '',
      bag: productData.bag || '',
      warehouse: productData.warehouse || '',
      variance: productData.variance || '',
      variance_type: productData.variance_type || '',
      measurement: productData.measurement ?? null,
      measurement_unit: productData.measurement_unit ?? null,
      package_size: productData.package_size ?? null,
      package_unit: productData.package_unit ?? null,
      measurement_qty: productData.measurement_qty ?? null,
      packaging_text: productData.packaging_text ?? '',
    };
    // products[updateId] = newItem;
    // Add the product to the formData.products array
    setFormData((prevFormData) => ({
      ...prevFormData,
      products: prevFormData.products.map((item, index) =>
        index === updateId ? newItem : item,
      ),
    }));
    setIsUpdating(false);
    setUpdateId(null);
  };


  // useEffect(() => {
  //   const total = formData.products.reduce((acc, product) => {
  //     const qty = parseFloat(product.qty?.toString() || '0') || 0;
  //     const price = parseFloat(product.price?.toString() || '0') || 0;
  //     return acc + qty * price;
  //   }, 0);

  //   const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
  //   let netTotal = 0;
  //   if( total > 0){
  //     netTotal = total - discount;
  //   }

  //   setFormData((prev) => ({
  //     ...prev,
  //     receivedAmt: netTotal.toFixed(2),
  //   }));
  // }, [formData.products, formData.discountAmt]);

  const handleDelete = (id: number) => {
    // Filter out the product with the matching id
    const updatedProducts = formData.products.filter(
      (product: any) => product.id !== id,
    );

    // Update the state with the new products array
    setFormData((prevFormData) => ({
      ...prevFormData,
      products: updatedProducts,
    }));
  };

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'receivedAmt' && Number(formData.account) !== 17) {
      setIsReceivedAmtManuallyEdited(true);
    }
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleVehicleNumberKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') {
      return;
    }

    if (vehicleSuggestions.length > 0) {
      e.preventDefault();
      const [matchedVehicleNumber] = vehicleSuggestions;
      setFormData((prevState) => ({
        ...prevState,
        vehicleNumber: matchedVehicleNumber,
      }));
    }

    setTimeout(() => {
      handleSelectKeyDown(e, '#purchaseOrderNumber');
    }, 150);
  };

  const handleProductChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const newValue = value ? parseFloat(value) : 0;
    if (name === 'qty' || name === 'price') {
      setAutofillHighlights((prev) => ({
        ...prev,
        qty: name === 'qty' ? false : prev.qty,
        price: name === 'price' ? false : prev.price,
      }));
    }
    setProductData((prevState: any) => ({
      ...prevState,
      [name]: value,
    }));

    // Update product data state
    setProductData((prevState: any) => {
      const updatedProductData = { ...prevState, [name]: newValue };

      // Calculate line total after updating product data
      const qty = parseFloat(updatedProductData.qty) || 0;
      const price = parseFloat(updatedProductData.price) || 0;
      const newLineTotal = qty * price;

      setLineTotal(Number(newLineTotal.toFixed(2))); // Keep it as a string for display
      return updatedProductData;
    });
  };

  // useEffect(() => {
  //   const voucherNo = sales?.data?.vr_no || '';
  //   if (voucherNo !== '') {
  //     toast.success(`Voucher No.: ${voucherNo}`);
  //     setFormData((prevState) => ({
  //       ...prevState, // Spread the previous state to retain all other properties
  //       products: [], // Reset only the `products` array
  //     }));
  //   }
  // }, [sales?.data?.vr_no]);

  useEffect(() => {
    // Only a finished update clears the lines: the flag also drops back to
    // false when the next save starts, and that must not empty the form.
    if (!sales.isUpdated) return;
    setFormData((prevState) => ({
      ...prevState, // Spread the previous state to retain all other properties
      products: [], // Reset only the `products` array
    }));
  }, [sales.isUpdated]);

  const handleInvoiceSave = async () => {
    // Enter can reach this while a save is still on its way.
    if (saveButtonLoading) return;
    setSaveButtonLoading(true);
    const validationMessages = validateForm(formData, invoiceMessage);
    if (validationMessages) {
      toast.info(validationMessages);
      setSaveButtonLoading(false);
      return;
    }
    if (formData.products.length == 0) {
      toast.info(t('invoiceUi.addSomeProducts'));
      setSaveButtonLoading(false);
      return;
    }

    if (lockedOrder) {
      for (const line of formData.products) {
        const orderError = orderLineError(line.product, Number(line.qty) || 0);
        if (orderError) {
          toast.error(orderError);
          setSaveButtonLoading(false);
          return;
        }
      }
    }

    const payload = {
      ...formData,
      receivedAmt: formData.receivedAmt === '' ? '0' : formData.receivedAmt,
      discountAmt: formData.discountAmt === '' ? 0 : Number(formData.discountAmt) || 0,
      // Stored on the voucher so a report's Edit button can reopen this form
      // even when the branch also has the tiles one. The number cannot say it.
      invoice_workflow: INVOICE_WORKFLOW_ORDER,
    };

    sendInvoice(payload);
  };

  /**
   * The save itself, kept apart from the validation so the shortage question
   * can send the very same invoice a second time -- with allow_negative -- once
   * the operator has said to go on.
   */
  const sendInvoice = (payload: any, allowNegative = false) => {
    setSaveButtonLoading(true);
    const finalPayload = allowNegative ? { ...payload, allow_negative: true } : payload;

    try {
      dispatch(
        tradingSalesStore(finalPayload, function (message: string, response?: any) {
          // Not enough stock: nothing saved, nothing wrong. Hold the invoice
          // and put the question.
          if (response?.stock_shortage) {
            setStockWarning({
              rows: Array.isArray(response?.shortage_rows) ? response.shortage_rows : [],
              shortages: Array.isArray(response?.shortages) ? response.shortages : [],
              message: response?.message || t('invoiceUi.notEnoughStock'),
              blocked: Boolean(response?.stock_blocked),
              payload,
            });
            setSaveButtonLoading(false);
            return;
          }

          // Only a save the server confirmed clears the form; a refusal or a
          // lost connection keeps everything entered.
          if (response?.success) {
            if (message) toast.success(message);
            setTimeout(() => {
              setSaveButtonLoading(false);
              setFormData((prevFormData) => ({
                ...prevFormData,
                receivedAmt: '',
                discountAmt: '',
                vehicleNumber: '',
                notes: '',
                invoice_no: '',
                invoice_date: '',
                // This reset names its fields one by one, so the product has
                // to be named too -- otherwise the one chosen on the invoice
                // just saved silently attaches itself to the next one.
                trackedProductId: null,
                // The order is released with the invoice it was opened for; a
                // second delivery is started from Orders again, which also
                // reloads what is still open on it.
                salesOrderNumber: '',
                salesOrderText: '',
                products: [],
              }));
              setSaveButtonLoading(false);
            }, 1000);
          } else {
            toast.error(message || t('invoiceUi.invoiceSaveFailed'));
            setSaveButtonLoading(false);
          }
        }),
      );
    } catch (error) {
      toast.error(t('invoiceUi.invoiceSaveFailed'));
      setSaveButtonLoading(false);
    }
  };


  //   const initialFormData = {
  //   mtmId: '',
  //   account: '',
  //   accountName: '',
  //   receivedAmt: '',
  //   discountAmt: 0,
  //   salesOrderNumber: '',
  //   salesOrderText: '',
  //   purchaseOrderNumber: '',
  //   purchaseOrderText: '',
  //   vehicleNumber: '',
  //   notes: '',
  //   currentProduct: null,
  //   searchInvoice: '',
  //   products: [],
  // };

  /**
   * Prints whichever invoice the screen is currently holding: the one just
   * saved, or the one pulled up through Search Invoice. A save leaves the
   * voucher at the root of the slice, an edit nests it under `transaction`.
   */
  const handleInvoicePrint = () => {
    const voucher = sales?.data?.transaction ?? sales?.data;

    if (!voucher?.id || !voucher?.vr_no) {
      toast.info(t('invoiceUi.saveOrSearchToPrint'));
      return;
    }

    handleVoucherPrint({ ...voucher, mtm_id: voucher.id });
  };

  const handleInvoiceUpdate = async () => {
    if (saveButtonLoading) return;
    // Check Required fields are not empty
    const validationMessages = validateForm(formData, invoiceMessage);
    if (validationMessages) {
      toast.info(validationMessages);
      return;
    }

    if (!formData.account || formData.products.length === 0) {
      toast.error(t('invoiceUi.addProductsInfo'));
      return;
    }

    const payload = {
      ...formData,
      receivedAmt: formData.receivedAmt === '' ? '0' : formData.receivedAmt,
      discountAmt: formData.discountAmt === '' ? 0 : Number(formData.discountAmt) || 0,
      invoice_workflow: INVOICE_WORKFLOW_ORDER,
    };

    // Save Invoice Update
    setSaveButtonLoading(true);
    dispatch(
      tradingSalesUpdate(payload, function (message, saved, ok) {
        setSaveButtonLoading(false);
        // A refused update keeps the edit on screen.
        if (!ok) {
          toast.error(message || t('invoiceUi.updateFailed'));
          return;
        }
        if (message) toast.info(message);
        setFormData((prevState) => ({
          ...prevState,
          discountAmt: '',
          products: [],
        }));
        setIsUpdateButton(false);
        setIsUpdating(false);

        // Settled at last, so the voucher left the credit-sales run for the
        // receipt one and came back under a new number. The box has to follow
        // it, or the next search would look for a number nothing holds.
        if (saved?.vr_no) {
          setSearch(saved.vr_no);
          setFormData((prevState) => ({ ...prevState, searchInvoice: saved.vr_no }));
        }
      }),
    );
  };

  useEffect(() => {
    if (sales.isEdit) {
      setIsUpdateButton(true);
    } else {
      setIsUpdateButton(false);
    }
  }, [sales.isEdit]);

  const handleWarehouseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setProductData({ ...productData, [e.target.name]: e.target.value });
  };

  const editProductItem = (productId: number) => {
    // Find the product by its unique id
    const productIndex = formData.products.findIndex(
      (item) => item.id === productId,
    );

    if (productIndex === -1) {
      return;
    }

    // Retrieve the specific product
    const product = formData.products[productIndex];

    setFormData((prevState) => ({
      ...prevState,
      currentProduct: { ...product, index: productIndex }, // Store index to identify the product during save
    }));

    setProductData(product);
    setIsUpdating(true);
    setUpdateId(productIndex);
  };


  // useEffect(() => {
  //   const total = formData.products.reduce((acc, product) => {
  //     const qty = parseFloat(product.qty.toString()) || 0;
  //     const price = parseFloat(product.price.toString()) || 0;
  //     return acc + qty * price;
  //   }, 0);

  //   const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
  //   const netTotal = total - discount;

  //   setFormData((prev) => ({
  //     ...prev,
  //     receivedAmt: netTotal.toFixed(2),
  //   }));
  // }, [formData.account, formData.products, formData.discountAmt]);

  useEffect(() => {
    if (sales.data.transaction) {
      const products = sales.data.transaction?.sales_master.details.map(
        (detail: any) => ({
          id: detail.id,
          product: detail.product.id,
          product_name: detail.product.name,
          product_code: detail.product.code,
          serial_no: detail.serial_no,
          bag: detail.bag || '',
          unit: detail.product.unit.name,
          qty: detail.quantity,
          price: detail.sales_price,
          variance: detail.weight_variance || '',
          variance_type: detail.variance_type || '',
          warehouse: detail.godown_id ? detail.godown_id.toString() : '',
          ...measurementFromDetail(detail),
        }),
      );

      // Find accountName
      let accountName = '-';
      if (sales?.data?.transaction.acc_transaction_master?.length > 0) {
        for (const trxMaster of sales?.data?.transaction
          .acc_transaction_master) {
          for (const detail of trxMaster.acc_transaction_details) {
            if (
              detail.coa_l4?.id ===
              sales?.data?.transaction?.sales_master?.customer_id
            ) {
              accountName = detail.coa_l4.name;
              break;
            }
          }
          if (accountName !== '-') break;
        }
      }

      // Update formData using previous state to maintain integrity
      const updatedFormData = {
        ...formData,
        mtmId: sales.data.mtmId,
        account: sales?.data?.transaction?.sales_master?.customer_id.toString() ?? '',
        accountName,
        vehicleNumber: sales.data.transaction.sales_master?.vehicle_no || '',
        salesOrderNumber: sales.data.transaction.sales_master?.sales_order?.id.toString() || '',
        salesOrderText: sales.data.transaction.sales_master?.sales_order?.order_number,
        purchaseOrderNumber: sales.data.transaction.sales_master?.purchase_order?.id.toString() || '',
        purchaseOrderText: sales.data.transaction.sales_master?.purchase_order?.order_number,
        receivedAmt: getCashReceivedDebit(sales.data.transaction),
        discountAmt:
          parseFloat(sales.data.transaction.sales_master.discount) || '',
        notes: sales.data.transaction.sales_master.notes || '',
        // This effect is the twin of the one further up and runs after it, so
        // it is the one that decides what the form ends up holding. Missing it
        // here would leave the previous invoice's product on screen.
        trackedProductId: sales.data.trackedProductId ?? null,
        products: products || [],
      };

      setSelectedCustomerOption(
        updatedFormData.account
          ? {
            value: updatedFormData.account,
            label: updatedFormData.accountName,
          }
          : null,
      );
      setFormData(updatedFormData);
    }
  }, [sales.data.transaction]);

  const salesOrderNumberHandler = async (option: any) => {
    if (!option) {
      setFormData((prevState) => ({
        ...prevState,
        salesOrderNumber: '',
        salesOrderText: '',
      }));
      setAutofillHighlights((prev) => ({
        ...prev,
        product: false,
        qty: false,
        price: false,
      }));
      return;
    }

    setSelectedCustomerOption(null);
    const salesOrderNumber = 'salesOrderNumber'; // This is the sales order number
    const salesOrderText = 'salesOrderText'; // This is the sales order Text+
    let selectedOrderOption = option;

    if (!option?.label_2 && (option?.label || option?.value)) {
      try {
        const token = getToken();
        const params = new URLSearchParams();
        params.set('q', String(option?.label || option?.value || ''));
        params.set('order_type', '2');

        const orderResponse = await fetch(`${API_ORDERS_DDL_URL}?${params.toString()}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const orderResponseData = await orderResponse.json();
        const orderOptions = orderResponseData?.data?.data;
        const matchedOrder = Array.isArray(orderOptions)
          ? orderOptions.find(
            (item: any) =>
              String(item?.value ?? '') === String(option?.value ?? '') ||
              String(item?.label ?? '').trim().toLowerCase() ===
              String(option?.label ?? '').trim().toLowerCase(),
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
    const fallbackCustomerName =
      selectedOrderOption?.label_2 ??
      '';
    const fallbackProductId =
      selectedOrderOption?.product_id ??
      selectedOrderOption?.item_id ??
      selectedOrderOption?.stock_item_id ??
      selectedOrderOption?.product?.id ??
      '';
    const fallbackProductName =
      selectedOrderOption?.product_name ??
      selectedOrderOption?.item_name ??
      selectedOrderOption?.product ??
      selectedOrderOption?.label_3 ??
      '';
    const unitName =
      selectedOrderOption?.unit ??
      selectedOrderOption?.unit_name ??
      selectedOrderOption?.qty_unit ??
      '';
    let orderQty = Number(
      selectedOrderOption?.remaining_qty ??
      selectedOrderOption?.remaining_quantity ??
      selectedOrderOption?.label_8 ??
      (
        Number(
          selectedOrderOption?.order_qty ??
          selectedOrderOption?.total_order ??
          selectedOrderOption?.quantity ??
          selectedOrderOption?.qty ??
          selectedOrderOption?.label_7 ??
          0,
        ) -
        Number(
          selectedOrderOption?.trx_quantity ??
          selectedOrderOption?.delivery_qty ??
          selectedOrderOption?.linked_quantity ??
          selectedOrderOption?.base_qty ??
          0,
        )
      ),
    );
    const orderRate = Number(
      selectedOrderOption?.order_rate ??
      selectedOrderOption?.rate ??
      selectedOrderOption?.unit_rate ??
      selectedOrderOption?.unit_price ??
      selectedOrderOption?.price ??
      selectedOrderOption?.label_5 ??
      0,
    );

    let resolvedProduct = {
      id: fallbackProductId,
      name: fallbackProductName,
      code: '',
      unit:
        selectedOrderOption?.unit ??
        selectedOrderOption?.unit_name ??
        selectedOrderOption?.qty_unit ??
        '',
      price: orderRate,
    };
    let resolvedCustomer = {
      id: fallbackCustomerId,
      name: fallbackCustomerName,
    };

    const fallbackCustomerOption = fallbackCustomerName
      ? {
        value: fallbackCustomerId || fallbackCustomerName,
        label: fallbackCustomerName,
      }
      : null;

    if (fallbackCustomerOption) {
      setSelectedCustomerOption(fallbackCustomerOption);
    }

    // Only when the order did not give a party id. The search below matches on
    // substrings and keeps the first hit, so "Trade Link" also finds "N S Trade
    // Link"; running it over a good id would swap the right party for whichever
    // of the two comes back first.
    if (!fallbackCustomerId && fallbackCustomerName) {
      try {
        const token = getToken();
        const response = await fetch(
          `${API_CHART_OF_ACCOUNTS_DDL_L4_URL}?searchName=${encodeURIComponent(fallbackCustomerName)}&acType=3`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          },
        );
        const responseData = await response.json();
        const customerOptions = responseData?.data?.data;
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

    if (fallbackProductName) {
      try {
        const response: any = await dispatch(getDdlProduct(fallbackProductName));
        const matchedProduct = Array.isArray(response?.payload)
          ? response.payload.find(
            (item: any) =>
              String(item?.label || '').trim().toLowerCase() ===
              String(fallbackProductName).trim().toLowerCase(),
          ) ?? response.payload[0]
          : null;

        if (matchedProduct) {
          resolvedProduct = {
            id: matchedProduct?.value ?? resolvedProduct.id,
            name: matchedProduct?.label ?? resolvedProduct.name,
            code: matchedProduct?.code ?? resolvedProduct.code,
            unit: matchedProduct?.label_5 ?? resolvedProduct.unit,
            // Keep the selected sales order rate instead of replacing it with
            // the product dropdown default price.
            price: resolvedProduct.price,
          };
        }
      } catch (error) {
        console.error('Failed to resolve product from sales order:', error);
      }
    }

    const resolvedCustomerOption = resolvedCustomer.name
      ? {
        value: resolvedCustomer.id || resolvedCustomer.name,
        label: resolvedCustomer.name,
      }
      : fallbackCustomerOption;

    setFormData((prevState) => ({
      ...prevState,
      account: resolvedCustomer.id || '',
      accountName: resolvedCustomer.name || fallbackCustomerName,
      [salesOrderNumber]: option.value,
      [salesOrderText]: option.label,
    }));

    setSelectedCustomerOption(resolvedCustomerOption);

    // One product still to deliver: it goes to the line editor and the table
    // is left alone. Two or more: they all go to the table and the editor is
    // left empty (owner, 2026-12-10; Purchase and Combined do the same).
    const orderItems = Array.isArray(selectedOrderOption?.items) ? selectedOrderOption.items : [];
    const openItems = orderItems.filter((item: any) => Number(item.remaining_qty) > 0);
    if (!isUpdateButton && orderItems.length) {
      setLockedOrder({ id: String(option.value), number: option.label, items: orderItems });
      loadedOrderRef.current = String(option.value);
    }
    if (openItems.length > 1) {
      if (!isUpdateButton) {
        setFormData((prev) => ({
          ...prev,
          products: openItems.map((item: any, index: number) => ({
            id: Date.now() + index,
            product: Number(item.product_id),
            product_name: item.product_name || '',
            unit: '',
            qty: Number(item.remaining_qty),
            price: Number(item.order_rate),
          })),
        }));
      }
      setAutofillHighlights({ customer: Boolean(resolvedCustomerOption), product: false, qty: false, price: false });
      setProductData((prev: any) => ({ ...prev, product: '', product_name: '', product_code: '', qty: '', price: '' }));
      setLineTotal(0);
      return;
    }
    if (openItems.length === 1) {
      const only = openItems[0];
      orderQty = Number(only.remaining_qty);
      resolvedProduct = {
        ...resolvedProduct,
        id: String(only.product_id),
        name: only.product_name || resolvedProduct.name,
        price: Number(only.order_rate) || resolvedProduct.price,
      };
    }

    setAutofillHighlights({
      customer: Boolean(resolvedCustomerOption),
      product: Boolean(resolvedProduct.name),
      qty: orderQty > 0,
      price: Number(resolvedProduct.price) > 0,
    });

    setProductData((prevState: any) => ({
      ...prevState,
      product: resolvedProduct.id,
      product_name: resolvedProduct.name,
      product_code: resolvedProduct.code || '',
      qty: orderQty > 0 ? orderQty.toString() : '',
      price: resolvedProduct.price > 0 ? resolvedProduct.price.toString() : '',
      unit: resolvedProduct.unit || unitName,
    }));

    setUnit(resolvedProduct.unit || unitName || null);
    setLineTotal(
      Number(
        (Math.max(orderQty, 0) * Math.max(Number(resolvedProduct.price || 0), 0)).toFixed(0),
      ),
    );

  };


  useEffect(() => {
    if (isUpdateButton || sales.data.transaction) {
      return;
    }

    const total = branchMoney(formData.products.reduce((acc, product) => {
      const qty = parseFloat(product.qty?.toString() || '0') || 0;
      const price = parseFloat(product.price?.toString() || '0') || 0;
      return acc + qty * price;
    }, 0));
    const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
    const isCashCustomer = Number(formData.account) === 17;
    const payable = Math.max(0, total - discount).toFixed(0);
    // Nothing to pay yet: the box stays empty and shows its placeholder.
    const cashReceivedAmt = payable === '0' ? '' : payable;

    if (isCashCustomer) {
      if (formData.receivedAmt !== cashReceivedAmt) {
        setFormData((prev) => ({
          ...prev,
          receivedAmt: cashReceivedAmt,
        }));
      }
      if (isReceivedAmtManuallyEdited) {
        setIsReceivedAmtManuallyEdited(false);
      }
    } else if (formData.account && !isReceivedAmtManuallyEdited && formData.receivedAmt !== '') {
      setFormData((prev) => ({
        ...prev,
        receivedAmt: '',
      }));
    }
  }, [
    formData.account,
    formData.discountAmt,
    formData.products,
    formData.receivedAmt,
    isReceivedAmtManuallyEdited,
    isUpdateButton,
    sales.data.transaction,
  ]);


  const purchaseOrderNumberHandler = (option: any) => {
    const purchaseOrderNumber = 'purchaseOrderNumber'; // Key for sales order number
    const purchaseOrderText = 'purchaseOrderText'; // Key for sales order text

    if (!option) {
      setFormData((prevState) => ({
        ...prevState,
        [purchaseOrderNumber]: '',
        [purchaseOrderText]: '',
      }));
      return;
    }

    setFormData({
      ...formData,
      [purchaseOrderNumber]: option.value,
      [purchaseOrderText]: option.label,
    });
  };

  const weightVarianceType = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextVarianceType = e.target.value;
    setProductData((prevState: any) => ({
      ...prevState,
      variance_type: nextVarianceType,
      variance:
        nextVarianceType && nextVarianceType !== 'Not Applicable'
          ? prevState.variance
          : '',
    }));
  };


  useCtrlS(isUpdateButton ? () => {} : handleInvoiceSave);

  // The invoice on screen, opened or just saved, whose author the footer names.
  // A save leaves it at the slice root, an edit nests it under `transaction`.
  const auditVoucher = sales?.data?.transaction ?? (sales?.data?.vr_no ? sales?.data : null);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Sales Invoice')} screen="sales.trading"  helpTopic="sales-trading" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-8">
        {sales.isLoading ? <Loader /> : null}
        <div className="self-start md:self-auto">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label htmlFor="">{t('uiLabel.Select Customer')}</label>
                <div className="flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <DdlMultiline
                      key={`${selectedCustomerOption?.value || formData.account || 'empty'}-${selectedCustomerOption?.label || formData.accountName || 'empty'}`}
                      className={`${autofillHighlights.customer ? autofillHighlightClass : ''}`}
                      onSelect={customerAccountHandler}
                      actionOptionLabel="+ Add New Customer"
                      onActionSelect={openCustomerModal}
                      value={
                        selectedCustomerOption ||
                        (formData.account
                          ? {
                            value: formData.account,
                            label: formData.accountName,
                          }
                          : null)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setTimeout(() => {
                            const input = document.querySelector(
                              '#vehicleNumber',
                            ) as HTMLInputElement | null;
                            if (input) input.focus();
                          }, 150);
                        }
                      }}
                      acType={'3'}
                    />
                  </div>
                </div>
              </div>
              <InputElement
                id="vehicleNumber"
                value={formData.vehicleNumber}
                name="vehicleNumber"
                placeholder={t('uiLabel.Vehicle Number')}
                label={t('uiLabel.Vehicle Number')}
                className={'py-1.5'}
                list="sales-vehicle-suggestions"
                autoComplete="off"
                onChange={handleOnChange}
                onKeyDown={handleVehicleNumberKeyDown}
              />
              <datalist id="sales-vehicle-suggestions">
                {vehicleSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <div>
                  <label htmlFor="">{t('invoiceUi.selectPurchaseOrder')}</label>
                  <OrderDropdown
                    id="purchaseOrderNumber"
                    name="purchaseOrderNumber"
                    onSelect={purchaseOrderNumberHandler}
                    value={
                      formData.purchaseOrderNumber
                        ? {
                          value: formData.purchaseOrderNumber,
                          label: formData.purchaseOrderText, //productData.accountName
                        }
                        : null
                    }
                    orderType="1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setTimeout(() => {
                          handleSelectKeyDown(e, '#salesOrderNumber');
                        }, 150);
                      }
                    }}
                  />
                </div>
              </div>
              <div>
                <div>
                  <label htmlFor="">{t('invoiceUi.selectSalesOrder')}</label>
                  <OrderDropdown
                    id="salesOrderNumber"
                    name="salesOrderNumber"
                    onSelect={salesOrderNumberHandler}
                    value={
                      formData.salesOrderNumber
                        ? {
                          value: formData.salesOrderNumber,
                          label: formData.salesOrderText,
                        }
                        : null
                    }
                    orderType="2"
                    onKeyDown={(e) => handleInputKeyDown(e, 'receivedAmt')}
                  />
                  {lockedOrder ? (
                    <p className="mt-0.5 text-[11px] leading-tight text-emerald-600 dark:text-emerald-400">
                      {t('invoiceUi.orderLockedNote', { order: lockedOrder.number })}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="receivedAmt"
                value={formData.receivedAmt}
                name="receivedAmt"
                type="number"
                placeholder="0"
                label={t('uiLabel.Received Amount')}
                disabled={Number(formData.account) === 17}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')} // Pass the next field's ID
              />
              <InputElement
                id="discountAmt"
                value={formData.discountAmt?.toString() ?? ''}
                name="discountAmt"
                type="number"
                placeholder="0"
                label={t('uiLabel.Discount Amount')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'notes')} // Pass the next field's ID
              />
              <InputElement
                id="notes"
                value={formData.notes}
                name="notes"
                placeholder={t('uiLabel.Notes')}
                label={t('uiLabel.Notes')}
                className={'py-1'}
                list="sales-notes-suggestions"
                autoComplete="off"
                onChange={handleOnChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    // Delay to allow react-select to complete selection
                    setTimeout(() => {
                      // The tracking field sits between Notes and the line
                      // entry, but only when it renders. With nothing tracked,
                      // or on a cash sale, Enter must still land on the product
                      // dropdown exactly as it always did.
                      const input = (document.querySelector(
                        '#trackedProductId',
                      ) ??
                        document.querySelector(
                          '#products',
                        )) as HTMLInputElement | null;
                      if (input) input.focus();
                      if (input) input.select();
                    }, 150);
                  }
                }}
              // onKeyDown={(e) => {
              //   if (e.key === 'Enter') {
              //     setTimeout(() => {
              //       handleSelectKeyDown(e, '#products');
              //     }, 150);
              //   }
              // }}
              />
              <datalist id="sales-notes-suggestions">
                {noteSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
          </div>
          <SalesBalanceSummary
            previousBalance={previousBalance}
            billAmount={totalAmount}
            discount={Number(formData.discountAmt) || 0}
            received={Number(formData.receivedAmt) || 0}
          />

          {/* One product for the whole invoice, picked by hand. It sits below
              the totals rather than among the fields above because it is not
              part of entering the invoice -- it says what the invoice should be
              counted against afterwards. Hidden for the cash customer, whose
              sale leaves nothing owing to track, and never in the line-entry
              panel opposite, where it would read as a line. */}
          {Number(formData.account) !== 17 && (
            <div className="mt-3">
              <TrackedProductField
                id="trackedProductId"
                value={formData.trackedProductId}
                products={trackedProducts}
                helpText={t('invoiceUi.trackedProductHelp')}
                onChange={(productId) =>
                  setFormData((prev) => ({ ...prev, trackedProductId: productId }))
                }
                onKeyDown={(e) => handleInputKeyDown(e, 'products')}
              />
            </div>
          )}
        </div>
        <div className="">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label htmlFor="">{t('uiLabel.Select Product')}</label>
                {lockedOrder ? (
                  // From an order, the box only ever lists that order's lines:
                  // the product search behind the normal dropdown is what would
                  // let a product outside the order onto the invoice.
                  <DropdownCommon
                    id="products"
                    name="products"
                    value={productData.product ? String(productData.product) : ''}
                    onChange={lockedProductChange}
                    className="bg-transparent"
                    data={[
                      { id: '', name: t('invoiceUi.selectOrderProduct') },
                      ...lockedOrder.items
                        .filter(
                          (item: any) =>
                            Number(item.remaining_qty) > 0 ||
                            String(item.product_id) === String(productData.product),
                        )
                        .map((item: any) => ({
                          id: String(item.product_id),
                          name: `${item.product_name} (${item.remaining_qty} left)`,
                        })),
                    ]}
                  />
                ) : (
                  <ProductDropdown
                    id="products"
                    name="products"
                    className={`${autofillHighlights.product ? autofillHighlightClass : ''}`}
                    onSelect={productSelectHandler}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        // Delay to allow react-select to complete selection
                        setTimeout(() => {
                          const input = document.querySelector(
                            '#bag',
                          ) as HTMLInputElement | null;
                          if (input) input.focus();
                          if (input) input.select();
                        }, 150);
                      }
                    }}
                    value={
                      productData.product_name && productData.product
                        ? {
                          label: productData.product_name,
                          value: productData.product,
                        }
                        : null
                    }
                  />
                )}
              </div>
              <div>
                <label htmlFor="">{t('invoiceUi.selectWarehouse')}</label>
                {warehouse.isLoading == true ? <Loader /> : ''}
                <WarehouseDropdown
                  onChange={handleWarehouseChange}
                  className="w-full font-medium text-sm p-2"
                  warehouseDdl={warehouseDdlData}
                  defaultValue={productData?.warehouse || ''}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="bag"
                value={productData.bag || ''}
                name="bag"
                type="number"
                placeholder={t('invoiceUi.enterBagNumber')}
                label={t('invoiceUi.enterBagNumber')}
                className={'py-1'}
                onChange={handleProductChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'variance')}
              />
              <div className="block relative">
                <InputElement
                  id="variance"
                  value={productData.variance}
                  name="variance"
                  type="number"
                  placeholder={t('uiLabel.Weight Variance')}
                  label={t('uiLabel.Weight Variance')}
                  className={'py-1'}
                  disabled={!productData.variance_type || productData.variance_type === 'Not Applicable'}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'qty')}
                  suffix={unit}
                />
              </div>
              <div>
                <label htmlFor="" className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                  {t('uiLabel.Variance Type')}
                </label>
                <SelectWeightVariance
                  value={productData.variance_type}
                  onChange={weightVarianceType}
                  defaultValue={productData?.variance_type || ''}
                  className="w-full"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="block relative">
                <InputElement
                  id="qty"
                  value={productData.qty}
                  name="qty"
                  placeholder={t('uiLabel.Enter Quantity')}
                  label={t('uiLabel.Enter Quantity')}
                  type="number"
                  className={`py-1 ${autofillHighlights.qty ? autofillHighlightClass : ''}`}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'price')}
                  suffix={unit}
                />
              </div>
              <div className="block relative">
                <InputElement
                  id="price"
                  value={productData.price}
                  name="price"
                  type="number"
                  placeholder={t('uiLabel.Enter Price')}
                  label={t('uiLabel.Enter Price')}
                  disabled={Boolean(lockedOrder)}
                  description={
                    lockedOrder ? t('invoiceUi.rateFixedByOrder') : undefined
                  }
                  className={`py-1 ${autofillHighlights.price ? autofillHighlightClass : ''}`}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')}
                  suffix={lineTotal}
                />
              </div>
            </div>
            <div className="@container grid grid-cols-3 @2xl:grid-cols-5 gap-x-1 gap-y-1">
              {isUpdating ? (
                <ButtonLoading
                  onClick={editProduct}
                  buttonLoading={buttonLoading}
                  label={t('uiLabel.Update')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0 py-1.5"
                  icon={<FiEdit2 className="text-lg mr-2" />}
                />
              ) : (
                <ButtonLoading
                  id="addProduct"
                  onClick={addProduct}
                  buttonLoading={buttonLoading}
                  label={t('uiLabel.Add New')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0 py-1.5"
                  icon={<FiPlus className="text-lg mr-2" />}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addProduct();
                      setTimeout(() => {
                        const product = document.getElementById('product');
                        product?.focus();
                      }, 100);
                    }
                  }}
                />
              )}

              {isUpdateButton ? (
                <ButtonLoading
                  onClick={handleInvoiceUpdate}
                  buttonLoading={saveButtonLoading}
                  label={t('uiLabel.Update')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiEdit className="text-lg mr-2" />}
                />
              ) : (
                <ButtonLoading
                  onClick={handleInvoiceSave}
                  buttonLoading={saveButtonLoading}
                  label={saveButtonLoading ? t('uiLabel.Saving...') : t('uiLabel.Save')}
                  responsiveLabel

                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiSave className="text-lg mr-2" />}
                  disabled={saveButtonLoading}
                />
              )}

              <ButtonLoading
                onClick={resetProducts}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Reset')}
                responsiveLabel
                className="whitespace-nowrap text-center mr-0"
                icon={
                  <FiRefreshCcw className="text-white text-lg mr-2" />
                }
              />

              <ButtonLoading
                onClick={handleInvoicePrint}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Print')}
                responsiveLabel
                className="whitespace-nowrap text-center mr-0"
                icon={<FiPrinter className="text-lg mr-2" />}
              />

              <ButtonLoading
                onClick={() => navigate('/dashboard')}
                buttonLoading={false}
                label={t('uiLabel.Home')}
                responsiveLabel
                className="whitespace-nowrap text-center mr-0"
                icon={<FiHome className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 col-span-full overflow-x-auto ">
        {/* {cashPayment.isLoading ? <Loader /> : null} */}
        <table
          className={`w-full text-sm text-left rtl:text-right text-gray-500 dark:text-gray-400`}
        >
          <thead className="text-xs text-gray-700 uppercase bg-[rgb(var(--c-table-head))] dark:text-gray-200">
            <tr className="bg-black-700">
              <th scope="col" className={`px-2 py-2 text-center `}>
                {' '}
                {t('uiLabel.Sl. No.')}{' '}
              </th>
              <th scope="col" className={`px-2 py-2 `}>
                {' '}
                {t('uiLabel.Product Name')}{' '}
              </th>
              <th scope="col" className={`px-2 py-2 text-right`}>
                {' '}
                {t('uiLabel.Weight Variance')}{' '}
              </th>
              <th scope="col" className={`px-2 py-2 text-right`}>
                {' '}
                {t('uiLabel.Quantity')}{' '}
              </th>
              <th scope="col" className={`px-2 py-2 text-right`}>
                {' '}
                {t('uiLabel.Rate')}{' '}
              </th>
              <th scope="col" className={`px-2 py-2 text-right`}>
                {' '}
                {t('uiLabel.Total')}{' '}
              </th>
              <th scope="col" className={`px-2 py-2 text-center w-20 `}>
                {t('uiLabel.Action')}
              </th>
            </tr>
          </thead>
          <tbody>
            {formData.products.length > 0 &&
              formData.products.map((row, index) => (
                <tr
                  key={index}
                  className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]"
                >
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-center `}
                  >
                    {++index}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] `}
                  >
                    {row.product_code
                      ? `${row.product_code} - ${row.product_name}`
                      : row.product_name}
                    <LineMeasurementCell {...row} />
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {row.variance && row.variance_type && row.variance_type !== 'Not Applicable'
                      ? `(${row.variance_type || '-'}) ${thousandSeparator(Number(row.variance))}`
                      : '-'}
                  </td>
                  <td
                    className={`px-2 py-1 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {/* Editable here as well as in the entry box above: a
                        quantity is the one figure changed most on a delivery,
                        and sending the line back through the form to change it
                        was two clicks for one number. */}
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.qty === '' || row.qty === null || row.qty === undefined ? '' : String(row.qty)}
                      onChange={(event) => updateLineField(row.id, 'qty', event.target.value)}
                      onFocus={(event) => event.currentTarget.select()}
                      onBlur={(event) => commitLineField(row, 'qty', event.target.value)}
                      aria-label={t('invoiceUi.quantityFor', { product: row.product_name })}
                      title={
                        lockedOrder && orderItemFor(row.product)
                          ? t('invoiceUi.upToOnOrder', { qty: orderItemFor(row.product).remaining_qty })
                          : undefined
                      }
                      className={fieldClass('sm', `w-20 px-1! text-right ${FIELD_TRANSPARENT}`)}
                    />
                    {row.unit ? <span className="ml-1 text-xs">{row.unit}</span> : null}
                  </td>
                  <td
                    className={`px-2 py-1 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {lockedOrder ? (
                      // The invoice sells at the rate the order was taken at.
                      <span title={t('uiLabel.Rate fixed by the order')}>{thousandSeparator(Number(row.price))}</span>
                    ) : (
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={rateFocus === `${row.id}p` ? (row.price ?? '') : rate2((row.price ?? ''))}
                        onChange={(event) => updateLineField(row.id, 'price', event.target.value)}
                        onFocus={(event) => { setRateFocus(`${row.id}p`); event.currentTarget.select(); }}
                        onBlur={(event) => { setRateFocus(''); commitLineField(row, 'price', event.target.value); }}
                        aria-label={t('invoiceUi.rateFor', { product: row.product_name })}
                        className={fieldClass('sm', `w-24 px-1! text-right ${FIELD_TRANSPARENT}`)}
                      />
                    )}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {thousandSeparator(
                      parseFloat((Number(row.price) * Number(row.qty)).toFixed(2)))}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-center w-20 `}
                  >
                    <Button
                      onClick={() => handleDelete(row.id)}
                      className="text-danger text-center text-xl"
                    >
                      <FiTrash2 className="cursor-pointer text-center" />
                    </Button>
                    <Button
                      onClick={() => editProductItem(row.id)}
                      className="text-green-500 text-center text-xl ml-4"
                    >
                      <FiEdit2 className="cursor-pointer text-center" />
                    </Button>
                  </td>
                </tr>
              ))}
          </tbody>
          <tfoot>
            <ProductTotalsRow
              products={formData.products}
              columnCount={7}
              qtyColumn={3}
              totalColumn={5}
            />
          </tfoot>
        </table>
      </div>
      {auditVoucher ? (
        <div className={`mt-3 col-span-full rounded-sm ${CARD} px-3 py-2`}>
          <VoucherAudit
            variant="footer"
            createdBy={createdByOf(auditVoucher)}
            createdAt={createdAtOf(auditVoucher)}
            approvedBy={auditVoucher?.approved_user?.name ?? auditVoucher?.approved_by ?? ''}
          />
        </div>
      ) : null}
      <div className="hidden">
        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={12}
          fontSize={12}
        />
      </div>
      <QuickCustomerModal
        isOpen={showCustomerModal}
        onClose={closeCustomerModal}
        initialName={customerDraftName}
        onCustomerSaved={({ id, name }) => {
          const isCashCustomer = Number(id) === 17;
          setIsReceivedAmtManuallyEdited(false);
          setFormData((prev) => ({
            ...prev,
            account: id,
            accountName: name,
            receivedAmt: isCashCustomer ? prev.receivedAmt : '',
          }));
        }}
      />

      <StockShortageModal
        warning={stockWarning}
        action="sell"
        saving={saveButtonLoading}
        onCancel={() => {
          setStockWarning(null);
          setSaveButtonLoading(false);
        }}
        onContinue={() => {
          const pending = stockWarning;
          setStockWarning(null);
          if (pending) sendInvoice(pending.payload, true);
        }}
      />
    </>
  );
};

export default TradingBusinessSales;
