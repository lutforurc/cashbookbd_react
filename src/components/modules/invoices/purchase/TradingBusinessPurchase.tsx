import { CARD } from '../../../../theme/surfaceStyles';
import branchMoney from '../../../utils/utils-functions/branchMoney';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import InputDatePicker from '../../../utils/fields/DatePicker';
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
import dayjs from 'dayjs';
import SelectWeightVariance from '../../../utils/utils-functions/SelectWeightVariance';
import {
  purchaseStore,
  purchaseUpdate,
  tradingPurchaseEdit,
} from './tradingPurchaseSlice';
import { INVOICE_WORKFLOW_ORDER } from '../shared/invoiceWorkflow';
import OrderDropdown from '../../../utils/utils-functions/OrderDropdown';
import { validateForm } from '../../../utils/utils-functions/validationUtils';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage';
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler';
import InputOnly from '../../../utils/fields/InputOnly';

import { hasPermission } from '../../../utils/permissionChecker';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon'; 
import { PurchaseType } from '../../../../common/dropdownData';
import useCtrlS from '../../../utils/hooks/useCtrlS';
import {
  handleInputKeyDown,
  handleSelectKeyDown,
} from '../../../utils/utils-functions/handleKeyDown';
import utc from 'dayjs/plugin/utc';
import QuickCustomerModal from '../sales/QuickCustomerModal';
import httpService from '../../../services/httpService';
import {
  API_CHART_OF_ACCOUNTS_DDL_L4_URL,
  API_TRADING_PURCHASE_SUGGESTIONS_URL,
} from '../../../services/apiRoutes';
import SalesBalanceSummary, {
  usePreviousBalance,
} from '../../../utils/components/SalesBalanceSummary';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import { getPurchaseTypeForVoucher } from '../../../utils/utils-functions/voucherEditNavigation';
import { getDdlProduct } from '../../product/productSlice';
import { getToken } from '../../../../features/authReducer';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { useVoucherPrint } from '../../vouchers';
import TrackedProductField from '../../product-tracking/TrackedProductField';
import { useTrackedProducts } from '../../product-tracking/useTrackedProducts';
import { useNavigate } from 'react-router-dom';
import { branchLabel } from '../../../utils/userFeatureSettings';
import { getServiceList } from '../../settings/settingsSlice';
import { useLanguage } from '../../../../i18n/useLanguage';
import { accountName } from '../../../../i18n/displayName';
import { FIELD_TRANSPARENT, fieldClass } from '../../../../theme/fieldStyles';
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
  qty: string;
  price: string;
  bag: string;
  warehouse: string;
  variance?: string;
  variance_type?: string;
}

type PurchaseSuggestionField = 'vehicle_no' | 'notes';

// The two handwritten dates are held as text, the way the server sends them;
// these are the pair the tiles sales screen uses for the same four figures.
const asDate = (value: string) => (value ? dayjs(value).toDate() : null);
const asText = (date: Date | null) => (date ? dayjs(date).format('YYYY-MM-DD') : '');

const autofillHighlightClass =
  'border-blue-500 ring-1 ring-blue-500 bg-[rgb(var(--c-strokedark))] dark:bg-[rgb(var(--c-strokedark))]';

const normalizeSuggestionItems = (items: any) =>
  Array.isArray(items)
    ? items
      .map((item: any) => String(item ?? '').trim())
      .filter((item: string, index: number, arr: string[]) => item && arr.indexOf(item) === index)
    : [];

/**
 * What a voucher posted to one chart-of-accounts row, read off its ledger
 * details -- either side, as on the Elegant screen. Carriage in is coa4 197,
 * or 198 on an older chart.
 */
const findCoaAmount = (items: any[], ...targets: number[]) => {
  for (const target of targets) {
    const found = items.find((item) => Number(item?.coa4_id) === target);
    if (found) return Number(found.debit) || Number(found.credit) || 0;
  }
  return 0;
};

const TradingBusinessPurchase = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const purchase = useSelector((s: any) => s.tradingPurchase);
  const settings = useSelector((s: any) => s.settings);
  // The shop's own four figures below belong to the Tiles and Sanitary trade --
  // the same branch flag that picks the tiles sales screen. Every other trade
  // gets the form it has always had.
  const currentBranch = useSelector((s: any) => s.branchList.currentBranch);
  const isTilesBranch = Boolean(currentBranch?.is_tiles_and_sanitary);
  const fieldLabel = (key: string, fallback: string) =>
    branchLabel(settings, key, fallback);
  // The name a chart-of-accounts row carries on this branch's setup, in the
  // screen's language -- the same local name the CoA list shows.
  const { code } = useLanguage();
  const serviceList = (id: number, list: any[] = []) => {
    const item = list.find((entry) => entry.id === id);
    return accountName(item, code);
  };
  const dispatch = useDispatch<any>();
  const [buttonLoading, setButtonLoading] = useState(false);
  const [warehouseDdlData, setWarehouseDdlData] = useState<any[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [purchaseType, setPurchaseType] = useState('2'); // Define state with type
  const [unit, setUnit] = useState<string | null>(null); // Define state with type
  const [search, setSearch] = useState(''); // State to store the search value
  const [productData, setProductData] = useState<any>({});
  const [selectedSupplierOption, setSelectedSupplierOption] = useState<any>(null);
  const [autofillHighlights, setAutofillHighlights] = useState({
    supplier: false,
    product: false,
    qty: false,
    price: false,
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateId, setUpdateId] = useState<any>(null);
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);

  const [isUpdateButton, setIsUpdateButton] = useState(false);
  const [rateFocus, setRateFocus] = useState('');
  const [isInvoiceUpdate, setIsInvoiceUpdate] = useState(false);
  const [isResetOrder, setIsResetOrder] = useState(true); // State to store the search value
  const [permissions, setPermissions] = useState<any>([]);
  const [lineTotal, setLineTotal] = useState<number>(0);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [isPaymentAmtManuallyEdited, setIsPaymentAmtManuallyEdited] = useState(false);
  const [vehicleSuggestions, setVehicleSuggestions] = useState<string[]>([]);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);

  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

  dayjs.extend(utc); 
      
  useEffect(() => {
    dispatch(userCurrentBranch());
    dispatch(getDdlWarehouse());
    // Names the three charge boxes after the chart-of-accounts rows they post
    // to, as the Elegant (tiles) purchase screen does.
    dispatch(getServiceList());
    setPermissions(settings.data.permissions);
  }, []);

  interface FormData {
    mtmId: string;
    account: string;
    accountName: string;
    paymentAmt: string;
    discountAmt: string | number;
    // The three charges the Elegant purchase screen carries, posted by the
    // same TransactionService: Carrying Inward (coa4 197), TDS / VAT (41) and
    // Service Charge (42). Each is part of what the supplier is owed.
    carryingInwardAmt: string;
    tdsAmount: string;
    serviceCharge: string;
    purchaseOrderNumber: string;
    purchaseOrderText: string;
    invoice_no: string;
    invoice_date: string;
    vehicleNumber: string;
    notes: string;
    // The supplier's own memo number and date, and the delivery challan's pair
    // -- the four figures a Tiles and Sanitary shop writes by hand on the
    // paper, named on Branch Setup. The tiles sales screen carries the same
    // four; the Ledger prints them in brackets after a row's name, so a
    // purchase reads the way the sale beside it does.
    manual_voucher_no: string;
    manual_voucher_date: string;
    manual_challan_no: string;
    manual_challan_date: string;
    currentProduct: { index?: number } | null; // Initialize `currentProduct` with optional index
    searchInvoice: string;
    // The one product this whole invoice is against, chosen by hand. It is not
    // one of the `products` lines below and it never reaches a legacy table --
    // it only writes a row beside the invoice for the Product reports. Left
    // null, the invoice saves exactly what it saved before this field existed.
    trackedProductId: number | null;
    products: Product[];
  }

  const initialFormData = {
    mtmId: '',
    account: '',
    accountName: '',
    paymentAmt: '',
    discountAmt: '',
    carryingInwardAmt: '',
    tdsAmount: '',
    serviceCharge: '',
    purchaseOrderNumber: '',
    purchaseOrderText: '',
    invoice_no: '',
    invoice_date: '',
    vehicleNumber: '',
    notes: '',
    manual_voucher_no: '',
    manual_voucher_date: '',
    manual_challan_no: '',
    manual_challan_date: '',
    currentProduct: null, // Initialize `currentProduct` as null
    searchInvoice: '',
    trackedProductId: null,
    products: [],
  };

  const [formData, setFormData] = useState<FormData>(initialFormData);

  // Tracking is set per party, so the list follows the supplier: the products
  // configured for that supplier plus the ones set for "all parties". With none
  // configured the list comes back empty and the field renders nothing.
  const { products: trackedProducts } = useTrackedProducts(
    'purchase',
    undefined,
    false,
    formData.account,
  );

  // Cash purchases are excluded: account 17 is the counter, not a supplier, so
  // there is no payable to report against. The field component also hides
  // itself on an empty list, but the Enter chain below needs to know too.
  const showTrackedProductField =
    trackedProducts.length > 0 && Number(formData.account) !== 17;

  useEffect(() => {
    const fetchSuggestions = async (
      field: PurchaseSuggestionField,
      query: string,
      setter: React.Dispatch<React.SetStateAction<string[]>>,
    ) => {
      const trimmedQuery = query.trim();
      if (!trimmedQuery) {
        setter([]);
        return;
      }

      try {
        const response = await httpService.get(API_TRADING_PURCHASE_SUGGESTIONS_URL, {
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
   * A chosen purchase order has already named its supplier, and this invoice has
   * to be booked against that same party, so while an order is in the box the
   * supplier box belongs to it. Picking another name here would leave the order
   * and the invoice disagreeing about who was paid.
   *
   * The lock lasts only while an order that actually brought a party in is
   * selected: an order whose label carried no supplier leaves `account` empty,
   * and locking an empty box would leave nothing to fill it with.
   *
   * Clearing the order releases the box again -- orderHandler clears only the
   * order's own fields, so whoever it brought in stays put, now editable.
   */
  const supplierLockedByOrder = Boolean(
    formData.purchaseOrderNumber && formData.account,
  );

  /**
   * Refuses a supplier change made under an order. `nextAccount` is the account
   * about to be set; left out, the caller is bringing in a brand-new party,
   * which is by definition not the one already there.
   */
  const refuseSupplierChange = (nextAccount?: unknown) => {
    if (!supplierLockedByOrder) return false;
    if (
      nextAccount !== undefined &&
      String(nextAccount ?? '') === String(formData.account ?? '')
    ) {
      return false;
    }

    toast.info(
      'Supplier comes from the selected Purchase Order. Change or clear the Purchase Order to use another name.',
    );

    // The dropdown shows whatever was clicked the moment it was clicked, and
    // nothing here re-renders on a refusal -- so without this the box would
    // name one party while the invoice saved another. Setting the state it was
    // already on puts the true name back (a fresh object, because the same one
    // would not re-render anyone) and the stale click goes with it.
    setSelectedSupplierOption(
      formData.account
        ? { value: formData.account, label: formData.accountName }
        : null,
    );
    return true;
  };

  const supplierAccountHandler = (option: any) => {
    if (refuseSupplierChange(option?.value)) return;

    const key = 'account'; // Set the desired key dynamically
    const accountName = 'accountName'; // Set the desired key dynamically
    const isCashSupplier = Number(option?.value) === 17;
    setSelectedSupplierOption(option || null);
    setAutofillHighlights((prev) => ({ ...prev, supplier: false }));
    setIsPaymentAmtManuallyEdited(false);
    setFormData({
      ...formData,
      [key]: option.value,
      [accountName]: option.label,
      paymentAmt: isCashSupplier ? formData.paymentAmt : '',
      // Cleared on ANY change of supplier, not only when the new one is cash.
      // Tracking is per party, so the dropdown reloads for whoever was just
      // chosen; a product tracked for the old supplier need not be tracked for
      // the new one. Kept, it would sit in state while the field itself hides
      // for want of options -- and the save would then be refused by
      // assertMappable for a product the screen never showed as chosen.
      trackedProductId: null,
    });
  };

  const openCustomerModal = () => {
    // Adding a new supplier replaces the one the order brought in, so it is
    // the same change and gets the same refusal -- said at the door rather
    // than after the party has been typed in.
    if (refuseSupplierChange()) return;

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
    });

    // After setting product data, recalculate line total
    const qty = parseFloat(productData.qty) || 0; // Use the latest qty
    const priceValue = Number(option.label_3) || 0; // Use the price from the selected product
    const newLineTotal = qty * priceValue;

    // Update the lineTotal state with the new value
    setLineTotal(Number(newLineTotal.toFixed(0))); // Keep it as a string for display
  };

  // Move this method
  const orderHandler = async (option: any) => {
    const key = 'purchaseOrderNumber'; // Set the desired key dynamically
    const purchaseOrderText = 'purchaseOrderText'; // Set the desired key dynamically

    if (!option) {
      setFormData((prevState) => ({
        ...prevState,
        [key]: '',
        [purchaseOrderText]: '',
      }));
      return;
    }

    const fallbackSupplierId =
      option?.supplier_id ??
      option?.party_id ??
      option?.order_for_id ??
      option?.account_id ??
      '';
    const fallbackSupplierName =
      option?.label_2 ??
      '';
    const fallbackProductId =
      option?.product_id ??
      option?.item_id ??
      option?.stock_item_id ??
      option?.product?.id ??
      '';
    const fallbackProductName =
      option?.product_name ??
      option?.item_name ??
      option?.product ??
      option?.label_3 ??
      '';
    const unitName =
      option?.unit ??
      option?.unit_name ??
      option?.qty_unit ??
      '';
    let orderQty = Number(
      option?.remaining_qty ??
      option?.remaining_quantity ??
      option?.label_8 ??
      (
        Number(
          option?.order_qty ??
          option?.total_order ??
          option?.quantity ??
          option?.qty ??
          option?.label_7 ??
          0,
        ) -
        Number(
          option?.trx_quantity ??
          option?.delivery_qty ??
          option?.linked_quantity ??
          option?.base_qty ??
          0,
        )
      ),
    );
    const orderRate = Number(
      option?.order_rate ??
      option?.rate ??
      option?.unit_rate ??
      option?.unit_price ??
      option?.price ??
      option?.label_5 ??
      0,
    );

    let resolvedProduct = {
      id: fallbackProductId,
      name: fallbackProductName,
      code: '',
      unit: unitName,
      price: orderRate,
    };
    let resolvedSupplier = {
      id: fallbackSupplierId,
      name: fallbackSupplierName,
    };

    const fallbackSupplierOption = fallbackSupplierName
      ? {
          value: fallbackSupplierId || fallbackSupplierName,
          label: fallbackSupplierName,
        }
      : null;

    if (fallbackSupplierOption) {
      setSelectedSupplierOption(fallbackSupplierOption);
    }

    // Only when the order did not give a party id. The search below matches on
    // substrings and keeps the first hit, so "Trade Link" also finds "N S Trade
    // Link"; running it over a good id would swap the right party for whichever
    // of the two comes back first.
    if (!fallbackSupplierId && fallbackSupplierName) {
      try {
        const token = getToken();
        const response = await fetch(
          `${API_CHART_OF_ACCOUNTS_DDL_L4_URL}?searchName=${encodeURIComponent(fallbackSupplierName)}&acType=3`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          },
        );
        const responseData = await response.json();
        const supplierOptions = responseData?.data?.data;
        const matchedSupplier = Array.isArray(supplierOptions)
          ? supplierOptions.find(
              (item: any) =>
                String(item?.label || '').trim().toLowerCase() ===
                String(fallbackSupplierName).trim().toLowerCase(),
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
            price: resolvedProduct.price,
          };
        }
      } catch (error) {
        console.error('Failed to resolve product from purchase order:', error);
      }
    }

    setFormData((prevState) => ({
      ...prevState,
      account: resolvedSupplier.id || '',
      accountName: resolvedSupplier.name || fallbackSupplierName,
      [key]: option.value,
      [purchaseOrderText]: option.label,
    }));

    setSelectedSupplierOption(
      resolvedSupplier.name
        ? {
            value: resolvedSupplier.id || resolvedSupplier.name,
            label: resolvedSupplier.name,
          }
        : fallbackSupplierOption,
    );

    // One product still to receive: it goes to the line editor and the table
    // is left alone. Two or more: they all go to the table and the editor is
    // left empty (owner, 2026-12-10; Sales and Combined do the same).
    const left = (item: any) =>
      Number(item.remaining_qty ?? (Number(item.total_order ?? 0) - Number(item.delivered_qty ?? 0))) || 0;
    const orderItems = Array.isArray(option?.items) ? option.items : [];
    const openItems = orderItems.filter((item: any) => left(item) > 0);
    if (openItems.length > 1) {
      if (!isUpdateButton) {
        setFormData((prev) => ({
          ...prev,
          products: openItems.map((item: any, index: number) => ({
            id: Date.now() + index,
            product: Number(item.product_id),
            product_name: item.product_name || '',
            unit: '',
            qty: String(left(item)),
            price: String(item.order_rate ?? 0),
            bag: '',
            warehouse: '',
            variance: '',
            variance_type: '',
          })),
        }));
      }
      setProductData((prev: any) => ({ ...prev, product: '', product_name: '', product_code: '', qty: '', price: '' }));
      setAutofillHighlights({
        supplier: Boolean(resolvedSupplier.name || fallbackSupplierName),
        product: false,
        qty: false,
        price: false,
      });
      setLineTotal(0);
      return;
    }
    if (openItems.length === 1) {
      const only = openItems[0];
      orderQty = left(only);
      resolvedProduct = {
        ...resolvedProduct,
        id: String(only.product_id),
        name: only.product_name || resolvedProduct.name,
        price: Number(only.order_rate) || resolvedProduct.price,
      };
    }

    setProductData((prevState: any) => ({
      ...prevState,
      product: resolvedProduct.id,
      product_name: resolvedProduct.name,
      product_code: resolvedProduct.code || '',
      qty: orderQty > 0 ? orderQty.toString() : '',
      price: resolvedProduct.price > 0 ? resolvedProduct.price.toString() : '',
      unit: resolvedProduct.unit || unitName,
    }));
    setAutofillHighlights({
      supplier: Boolean(resolvedSupplier.name || fallbackSupplierName),
      product: Boolean(resolvedProduct.name),
      qty: orderQty > 0,
      price: Number(resolvedProduct.price) > 0,
    });

    setUnit(resolvedProduct.unit || unitName || null);
    setLineTotal(
      Number(
        (Math.max(orderQty, 0) * Math.max(Number(resolvedProduct.price || 0), 0)).toFixed(0),
      ),
    );
  };

  /** Quantity or rate typed straight into a table row. */
  const updateLineField = (id: number, field: 'qty' | 'price', raw: string) => {
    const value = raw.replace(/[^\d.]/g, '');
    setFormData((prev) => ({
      ...prev,
      products: prev.products.map((line) => (line.id === id ? { ...line, [field]: value } : line)),
    }));
  };

  const resetProducts = () => {
    setFormData(initialFormData); // Reset to the initial state
    setIsUpdateButton(false);
    isUpdating && setIsUpdating(false);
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

  const searchInvoice = (searchValue?: string) => {
    const invoiceNo = typeof searchValue === 'string' ? searchValue.trim() : search.trim();

    if (!invoiceNo) {
      toast.info(t('invoiceUi.enterAnInvoiceNumber'));
      return;
    }

    // A credit purchase is numbered 9- and was booked as a journal, so it has
    // to be looked up as a due purchase however the box above is set -- opened
    // from the Purchase Ledger nobody has touched that box at all.
    const resolvedPurchaseType = getPurchaseTypeForVoucher(invoiceNo, purchaseType);

    if (resolvedPurchaseType !== purchaseType) {
      setPurchaseType(resolvedPurchaseType);
    }

    dispatch(
      tradingPurchaseEdit(
        { invoiceNo, purchaseType: resolvedPurchaseType },
        (message: string) => {
          if (message) {
            toast.error(message);
          }
        },
      ),
    );
    if (purchase.isEdit === true) {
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
  // useEffect(() => {
  //   if (purchase?.data?.invoice_date) {
  //     const parsedDate = new Date(purchase.data.invoice_date);
  //     if (!isNaN(parsedDate.getTime())) {
  //       setStartDate(parsedDate);
  //     } else {
  //       console.warn(
  //         'Invalid date format in invoice_date:',
  //         purchase.data.invoice_date,
  //       );
  //       setStartDate(null);
  //     }
  //   } else {
  //     setStartDate(null);
  //   }
  //   if (purchase?.data?.products) {
  //     const products: Product[] = purchase.data.products.map(
  //       (product: any) => ({
  //         id: product.id,
  //         product: product.product,
  //         product_name: product.product_name, // Replace with actual logic if available
  //         unit: product.unit, // Replace with actual logic if available
  //         qty: product.quantity,
  //         price: product.price,
  //         bag: product.bag,
  //         warehouse: product.warehouse ? product.warehouse.toString() : '',
  //         variance: product.weight_variance,
  //         variance_type: product.variance_type,
  //       }),
  //     );

  //     if (products && products.length > 0) {
  //       setFormData({
  //         ...purchase.data,
  //         products,
  //       });
  //       toast.success(t('invoiceUi.invoiceFound'));
  //     } else {
  //       setFormData({
  //         ...purchase.data,
  //         products: [],
  //       });
  //       toast.success(t('invoiceUi.somethingWentWrong'));
  //     }
  //   }
  // }, [purchase?.data]);


	    useEffect(() => {
	      if (purchase.data.transaction) {
	        const products = purchase.data.transaction?.purchase_master.details.map((detail: any) => ({
	            id: detail.id,
	            product: detail.product.id,
	            product_name: detail.product.name,
	            product_code: detail.product.code,
	            serial_no: detail.serial_no,
	            bag: detail.bag || '',
	            unit: detail.product.unit.name,
	            qty: detail.quantity,
	            price: detail.purchase_price,
	            variance: detail.weight_variance || '',
	            variance_type: detail.variance_type || '',
	            warehouse: detail.godown_id ? detail.godown_id.toString() : '',
	          }),
	        );
  
        // Find accountName
        let accountName = '-';
        if (purchase?.data?.transaction.acc_transaction_master?.length > 0) {
          for (const trxMaster of purchase?.data?.transaction.acc_transaction_master) {
            for (const detail of trxMaster.acc_transaction_details) {
              if (detail.coa_l4?.id === purchase?.data?.transaction?.purchase_master?.supplier_id) {
                accountName = detail.coa_l4.name;
                break;
              }
            }
            if (accountName !== '-') break;
          }
        }
  
        const trxDetails =
          purchase?.data?.transaction?.acc_transaction_master?.flatMap(
            (trxMaster: any) => trxMaster.acc_transaction_details ?? [],
          ) ?? [];

        // Update formData using previous state to maintain integrity
        const updatedFormData = {
          ...formData,
          mtmId: purchase.data.mtmId,
          account: purchase?.data?.transaction?.purchase_master?.supplier_id.toString() ?? '', accountName,
          vehicleNumber: purchase.data.transaction.purchase_master?.vehicle_no || '',
          purchaseOrderNumber: purchase.data.transaction.purchase_master?.purchase_order?.id.toString() || '',
          purchaseOrderText: purchase.data.transaction.purchase_master?.purchase_order?.order_number,
          invoice_no: purchase.data.transaction.purchase_master?.invoice_no || '',
          invoice_date: purchase.data.transaction.purchase_master?.invoice_date || '',
          paymentAmt: purchase.data.transaction.purchase_master.netpayment.toString() || '',
          discountAmt: parseFloat(purchase.data.transaction.purchase_master.discount) || 0,
          // An invoice saved before these boxes existed has no such line and
          // opens at nought.
          carryingInwardAmt: findCoaAmount(trxDetails, 197, 198) || '',
          tdsAmount: findCoaAmount(trxDetails, 41) || '',
          serviceCharge: findCoaAmount(trxDetails, 42) || '',
          notes: purchase.data.transaction.purchase_master.notes || '',
          // On the voucher itself, not on the purchase master: the edit query
          // returns the row whole, so they ride along. Absent on a database the
          // patch has not reached, which reads as blank.
          manual_voucher_no: purchase.data.transaction.manual_voucher_no || '',
          manual_voucher_date: purchase.data.transaction.manual_voucher_date || '',
          manual_challan_no: purchase.data.transaction.manual_challan_no || '',
          manual_challan_date: purchase.data.transaction.manual_challan_date || '',
          // Sits beside mtmId on the edit response, not inside `transaction` --
          // it comes from the mapping table, not from the invoice itself. The
          // fallback matters: without it an untracked invoice pulled up after a
          // tracked one would inherit the previous invoice's product.
          trackedProductId: purchase.data.trackedProductId ?? null,
          products: products || [],
        };
  
        setFormData(updatedFormData);
        setIsPaymentAmtManuallyEdited(false);
      }
    }, [purchase.data.transaction]);



  
  const totalAmount = branchMoney(formData.products.reduce(
    (sum, row) => sum + Number(row.qty) * Number(row.price),
    0,
  ));

  // A saved bill is part of the supplier's balance, so a new voucher number
  // refreshes the Previous Balance line.
  const previousBalance = usePreviousBalance(
    formData.account,
    formData.mtmId,
    purchase?.data?.vr_no,
  );


  const addProduct = () => {
 if (!validateProductData(productData)) return;

    // Generate a unique ID for the product
    const newProduct: Product = {
      ...productData,
      id: Date.now(), // Use timestamp as a unique ID
      product: productData.product || 0,
      product_name: productData.product_name || '',
      unit: productData.unit || '',
      qty: Number(productData.qty) || 0,
      price: Number(productData.price) || 0,
    };

    // Add the product to the formData.products array
    setFormData((prevFormData) => ({
      ...prevFormData,
      products: [...prevFormData.products, newProduct],
    }));

    setTimeout(() => {
      const nextElement = document.getElementById('product');
      if (nextElement instanceof HTMLElement) {
        nextElement.focus();
      }
    }, 100);
  };

  const editProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) return;

    // let products = formData.products;
    let newItem: Product = {
      id: Date.now(), // Use timestamp as a unique ID
      product: productData.product || 0,
      product_name: productData.product_name || '',
      product_code: productData.product_code || '',
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: productData.price || '',
      bag: productData.bag || '',
      warehouse: productData.warehouse || '',
      variance: productData.variance || '',
      variance_type: productData.variance_type || '',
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
    if (name === 'paymentAmt' && Number(formData.account) !== 17) {
      setIsPaymentAmtManuallyEdited(true);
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

    handleInputKeyDown(e, 'serviceCharge');
  };

  /**
   * Notes hands Enter to the optional invoice product when that field is on
   * screen, and otherwise falls through to the original jump straight to the
   * line-product dropdown -- kept here character for character, because with
   * tracking off this screen has to behave exactly as it always did.
   *
   * The line dropdown here is `#product` (singular). Trading Sales calls its
   * one `#products`, so this cannot be copied across without changing it: a
   * wrong id fails silently and just leaves focus where it was.
   */
  const handleNotesKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') {
      return;
    }

    if (showTrackedProductField) {
      handleInputKeyDown(e, 'trackedProductId');
      return;
    }

    setTimeout(() => {
      const productInput = document.querySelector('#product');
      if (productInput instanceof HTMLElement) {
        productInput.focus();
      } else {
        console.warn('Product input not found');
      }
    }, 100);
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
  //   const voucherNo = purchase?.data?.vr_no || '';
  //   if (voucherNo !== '') {
  //     toast.success(`Voucher No.: ${voucherNo}`);
  //     setFormData((prevState) => ({
  //       ...prevState, // Spread the previous state to retain all other properties
  //       products: [], // Reset only the `products` array
  //     }));
  //   }
  // }, [purchase?.data?.vr_no, purchase?.isUpdated]);

  useEffect(() => {
    // Only a finished update clears the lines; the flag also drops back to
    // false when the next save starts, and a refused save must keep them.
    if (!purchase.isUpdated) return;
    setFormData((prevState) => ({
      ...prevState, // Spread the previous state to retain all other properties
      products: [], // Reset only the `products` array
    }));
  }, [purchase.isUpdated]);

  const handlePurchaseInvoiceSave = async () => {
    // Enter and Ctrl+S reach this too, so a save in flight is refused here.
    if (saveButtonLoading) return;
    setSaveButtonLoading(true);
    const validationMessages = validateForm(formData, invoiceMessage);
    if (validationMessages) {
      toast.info(validationMessages);
      setSaveButtonLoading(false);
      return;
    }

    if (!formData.account || formData.products.length === 0) {
      toast.error(t('invoiceUi.addProductsInfo'));
      setSaveButtonLoading(false);
      return;
    }

    const payload = {
      ...formData,
      paymentAmt: formData.paymentAmt === '' ? '0' : formData.paymentAmt,
      discountAmt: formData.discountAmt === '' ? 0 : Number(formData.discountAmt) || 0,
      // Stored on the voucher so a report's Edit button can reopen this form
      // even when the branch also has the tiles one. The number cannot say it.
      invoice_workflow: INVOICE_WORKFLOW_ORDER,
    };

    dispatch(
      purchaseStore(payload, function (message, success) {
 
        if (!success) {
          // Refused: keep every line and figure on screen so it can be fixed.
          if (message) toast.error(message);
          setSaveButtonLoading(false);
          return;
        }
        if (message) toast.success(message);
        setTimeout(() => {
          setFormData((prevFormData) => ({
            ...prevFormData,
            paymentAmt: '',
            discountAmt: '',
            carryingInwardAmt: '',
            tdsAmount: '',
            serviceCharge: '',
            notes: '',
            invoice_no: '',
            invoice_date: '',
            vehicleNumber: '',
            // The four belong to the voucher just saved as much as its invoice
            // number does, so the next supplier's paper starts clean.
            manual_voucher_no: '',
            manual_voucher_date: '',
            manual_challan_no: '',
            manual_challan_date: '',
            // This reset lists its fields by hand rather than going through
            // initialFormData, so the product has to be named here too or the
            // one picked on this invoice silently rides along to the next.
            trackedProductId: null,
            products: [],
          }));
          setStartDate(null); // <-- UI DatePicker reset
          setIsPaymentAmtManuallyEdited(false);
          setSaveButtonLoading(false);
        }, 1000);
      }),
    );
  };

  /**
   * Prints whichever invoice the screen is currently holding: the one just
   * saved, or the one pulled up through Search Invoice. A save leaves the
   * voucher at the root of the slice, an edit nests it under `transaction`.
   */
  const handleInvoicePrint = () => {
    const voucher = purchase?.data?.transaction ?? purchase?.data;

    if (!voucher?.id || !voucher?.vr_no) {
      toast.info(t('invoiceUi.saveOrSearchToPrint'));
      return;
    }

    handleVoucherPrint({ ...voucher, mtm_id: voucher.id });
  };

  const handleInvoiceUpdate = async () => {
    if (buttonLoading) return;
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
      paymentAmt: formData.paymentAmt === '' ? '0' : formData.paymentAmt,
      discountAmt: formData.discountAmt === '' ? 0 : Number(formData.discountAmt) || 0,
      invoice_workflow: INVOICE_WORKFLOW_ORDER,
    };

    // Save Invoice
    setButtonLoading(true);
    dispatch(
      purchaseUpdate(payload, function (message, _success, saved) {
        setButtonLoading(false);
        if (message) {
          toast.info(message);
        }

        // Paid off at last, so the voucher left the credit-purchase run for the
        // purchase one and came back under a new number. The box has to follow
        // it, or the next search would look for a number nothing holds.
        if (saved?.vr_no) {
          setSearch(saved.vr_no);
          setFormData((prev) => ({ ...prev, searchInvoice: saved.vr_no }));
        }
      }),
    );
    setIsUpdateButton(false);
    setIsUpdating(false);
  };

  useEffect(() => {
    if (purchase.isEdit) {
      setIsUpdateButton(true);
    } else {
      setIsUpdateButton(false);
    }
  }, [purchase.isEdit]);

  const handleWarehouseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setProductData({ ...productData, [e.target.name]: e.target.value });
  };

  const editProductItem = (productId: number) => {
    // Find the product by its unique id
    const productIndex = formData.products.findIndex(
      (item) => item.id === productId,
    );

    if (productIndex === -1) {
      // console.error("Product not found");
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

  const handleStartDate = (e: any) => {
    const startD = dayjs(e).format('YYYY-MM-DD'); // Adjust format as needed
    const key = 'invoice_date'; // Set the desired key dynamically
    setFormData({ ...formData, [key]: startD });
  };


  const handlePurchaseType = (e: any) => {
    setPurchaseType(e.target.value);
  };

  useCtrlS(isUpdateButton ? () => {} : handlePurchaseInvoiceSave);

  // The purchase on screen, opened or just saved, whose author the footer names.
  // A save leaves it at the slice root, an edit nests it under `transaction`.
  const auditVoucher = purchase?.data?.transaction ?? (purchase?.data?.vr_no ? purchase?.data : null);

  // const handleChangeVoucherType = (e: any) => {
  //   setVoucherType(e.target.value);
  // };

  // useEffect(() => {
  //   if (formData.account == '17') {
  //     setFormData((prevState) => ({
  //       ...prevState,
  //       paymentAmt: 
  //         totalAmount > 0
  //           ? (totalAmount - prevState.discountAmt).toString()
  //           : '0',
  //     }));
  //   } else {
  //     setFormData((prevState) => ({
  //       ...prevState,
  //       paymentAmt: '',
  //     }));
  //   }
  // }, [formData.account]);


  
  useEffect(() => {
    const total = branchMoney(formData.products.reduce((acc, product) => {
      const qty = parseFloat(product.qty?.toString() || '0') || 0;
      const price = parseFloat(product.price?.toString() || '0') || 0;
      return acc + qty * price;
    }, 0));
    const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
    const charges =
      (parseFloat(formData.carryingInwardAmt?.toString() || '0') || 0) +
      (parseFloat(formData.tdsAmount?.toString() || '0') || 0) +
      (parseFloat(formData.serviceCharge?.toString() || '0') || 0);
    const isCashSupplier = Number(formData.account) === 17;
    const cashPaymentAmt = Math.max(0, total + charges - discount).toFixed(0);
    const existingNetPayment =
      purchase.data.transaction?.purchase_master?.netpayment?.toString() || '0';

    if (isCashSupplier) {
      if (formData.paymentAmt !== cashPaymentAmt) {
        setFormData((prev) => ({
          ...prev,
          paymentAmt: cashPaymentAmt,
        }));
      }
      if (isPaymentAmtManuallyEdited) {
        setIsPaymentAmtManuallyEdited(false);
      }
    } else if (formData.account && !isPaymentAmtManuallyEdited) {
      const nextPaymentAmt = formData.mtmId ? existingNetPayment : '';
      if (formData.paymentAmt !== nextPaymentAmt) {
        setFormData((prev) => ({
          ...prev,
          paymentAmt: nextPaymentAmt,
        }));
      }
    }
  }, [
    formData.account,
    formData.discountAmt,
    formData.carryingInwardAmt,
    formData.tdsAmount,
    formData.serviceCharge,
    formData.mtmId,
    formData.paymentAmt,
    formData.products,
    isPaymentAmtManuallyEdited,
    purchase.data.transaction,
  ]);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Purchase Invoice')} screen="purchase.trading"  helpTopic="purchase-trading" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-8">
        {purchase.isLoading ? <Loader /> : null}
        <div className="self-start md:self-auto">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('uiLabel.Select Supplier')}
                </label>
                <div className="flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <DdlMultiline
                      id="account"
                      name="account"
                      className={`${autofillHighlights.supplier ? autofillHighlightClass : ''}`}
                      onSelect={supplierAccountHandler}
                      actionOptionLabel="+ Add New Supplier"
                      onActionSelect={openCustomerModal}
                      value={
                        selectedSupplierOption ?? (
                        formData.account
                          ? {
                              value: formData.account,
                              label: formData.accountName,
                            }
                          : null
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setTimeout(() => {
                            handleSelectKeyDown(e, '#purchaseOrderNumber');
                          }, 150);
                        }
                      }}
                      acType={'3'}
                    />
                  </div>
                </div>
              </div>
	              <div>
	                <div>
	                  <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
	                    {t('invoiceUi.selectPurchaseOrder')}
                  </label>
                  <OrderDropdown
                    id="purchaseOrderNumber"
                    name="purchaseOrderNumber"
                    onSelect={orderHandler}
                    value={
                      formData.purchaseOrderNumber
                        ? {
                            value: formData.purchaseOrderNumber,
                            label: formData.purchaseOrderText, //productData.accountName
                          }
                        : null
                    }
	                    orderType="1"
	                    // The invoice row is the next box on every other trade; on
	                    // this shop it is not on the screen, and the memo is.
	                    onKeyDown={(e) => handleInputKeyDown(e, isTilesBranch ? 'manual_voucher_no' : 'invoice_no')}
	                  />
	                </div>
	              </div>
            </div>
            {/* ⚠️ THE SUPPLIER'S OWN PAPER, WHICH THIS SHOP DOES NOT KEEP. The
                tiles and sanitary shop's four figures below take this row's
                place: what the supplier's paper says is written as the memo and
                the challan, and the vehicle is not asked for. Every other trade
                still types the three -- the same branch flag that picks the
                tiles sales screen decides.

                The fields stay in the form's state and in the payload, so a
                voucher pulled up for edit keeps whatever it already carries;
                only the boxes are gone. */}
            {!isTilesBranch && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <InputElement
                id="invoice_no"
                value={formData.invoice_no}
                name="invoice_no"
                placeholder={t('invoiceUi.enterInvoiceNumber')}
                label={t('uiLabel.Invoice Number')}
                className={'py-1 '}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'invoice_date')} // Pass the next field's ID
              />
              </div>
              <div className="w-full">
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('uiLabel.Invoice Date')}
                </label>
                <InputDatePicker
                  id="invoice_date"
                  name="invoice_date"
                  setCurrentDate={handleStartDate}
                  className="w-full p-1"
                  selectedDate={startDate}
                  setSelectedDate={setStartDate}
                  onKeyDown={(e) => handleInputKeyDown(e, 'vehicleNumber')} // Pass the next field's ID
                />
              </div>
              <InputElement
                id="vehicleNumber"
                value={formData.vehicleNumber}
                name="vehicleNumber"
                placeholder={t('uiLabel.Vehicle Number')}
                label={t('uiLabel.Vehicle Number')}
                className={'py-1'}
                list="purchase-vehicle-suggestions"
                autoComplete="off"
                onChange={handleOnChange}
                onKeyDown={handleVehicleNumberKeyDown}
              />
              <datalist id="purchase-vehicle-suggestions">
                {vehicleSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            )}

            {/* The shop's own four figures, in one line: the supplier's memo
                and the delivery challan that came with the goods, the pair the
                supplier's paper carries. The branch names them on its Invoice
                Setup; a name left blank falls back to the standard one. None of
                the four reaches the posting -- the voucher still posts on
                vr_date under vr_no -- and all four are optional.

                ⚠️ Tiles and Sanitary only, by the same branch flag that picks
                the tiles sales screen: every other trade gets the form it has
                always had.

                Four to a row is tight, so the row is bottom-aligned -- a name
                long enough to wrap would otherwise lift its own box out of line
                with the other three. */}
            {isTilesBranch && (
              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-2 items-end">
                <InputElement
                  id="manual_voucher_no"
                  value={formData.manual_voucher_no ?? ""}
                  name="manual_voucher_no"
                  placeholder={fieldLabel('manual_voucher_no_label', 'Memo No.')}
                  label={fieldLabel('manual_voucher_no_label', 'Memo No.')}
                  className="py-1 w-full"
                  onChange={handleOnChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'manual_voucher_date')}
                />
                <InputDatePicker
                  id="manual_voucher_date"
                  name="manual_voucher_date"
                  label={fieldLabel('manual_voucher_date_label', 'Memo Date')}
                  className="font-medium text-sm w-full"
                  selectedDate={asDate(formData.manual_voucher_date)}
                  setSelectedDate={(date: Date | null) =>
                    setFormData((prev) => ({ ...prev, manual_voucher_date: asText(date) }))
                  }
                  setCurrentDate={() => undefined}
                />
                <InputElement
                  id="manual_challan_no"
                  value={formData.manual_challan_no ?? ""}
                  name="manual_challan_no"
                  placeholder={fieldLabel('manual_challan_no_label', 'Challan No')}
                  label={fieldLabel('manual_challan_no_label', 'Challan No')}
                  className="py-1 w-full"
                  onChange={handleOnChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'manual_challan_date')}
                />
                <InputDatePicker
                  id="manual_challan_date"
                  name="manual_challan_date"
                  label={fieldLabel('manual_challan_date_label', 'Challan Date')}
                  className="font-medium text-sm w-full"
                  selectedDate={asDate(formData.manual_challan_date)}
                  setSelectedDate={(date: Date | null) =>
                    setFormData((prev) => ({ ...prev, manual_challan_date: asText(date) }))
                  }
                  setCurrentDate={() => undefined}
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {/* Named by the account each posts to, as on the Elegant screen. */}
              <InputElement
                id="serviceCharge"
                value={formData.serviceCharge ?? ''}
                name="serviceCharge"
                type="number"
                placeholder={serviceList(42, settings?.serviceList) || 'Service Charge'}
                label={serviceList(42, settings?.serviceList) || 'Service Charge'}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'carryingInwardAmt')}
              />
              <InputElement
                id="carryingInwardAmt"
                value={formData.carryingInwardAmt ?? ''}
                name="carryingInwardAmt"
                type="number"
                placeholder={serviceList(197, settings?.serviceList) || 'Carrying Inward'}
                label={serviceList(197, settings?.serviceList) || 'Carrying Inward'}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'tdsAmount')}
              />
              <InputElement
                id="tdsAmount"
                value={formData.tdsAmount ?? ''}
                name="tdsAmount"
                type="number"
                placeholder={serviceList(41, settings?.serviceList) || 'TDS / VAT'}
                label={serviceList(41, settings?.serviceList) || 'TDS / VAT'}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')}
              />
              <InputElement
                id="discountAmt"
                value={formData.discountAmt?.toString() ?? ''}
                name="discountAmt"
                type="number"
                placeholder={t('uiLabel.Discount Amount')}
                label={t('uiLabel.Discount Amount')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'paymentAmt')} // Dynamically pass the next element's ID
              />
              <InputElement
                id="paymentAmt"
                value={formData.paymentAmt}
                name="paymentAmt"
                type="number"
                placeholder={t('uiLabel.Payment Amount')}
                label={t('uiLabel.Payment Amount')}
                disabled={Number(formData.account) === 17}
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
                list="purchase-notes-suggestions"
                autoComplete="off"
                onChange={handleOnChange}
                onKeyDown={handleNotesKeyDown}
              />
              <datalist id="purchase-notes-suggestions">
                {noteSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-0">
              <div className="col-span-full">
                <SalesBalanceSummary
                  kind="purchase"
                  previousBalance={previousBalance}
                  billAmount={
                    totalAmount +
                    (Number(formData.carryingInwardAmt) || 0) +
                    (Number(formData.tdsAmount) || 0) +
                    (Number(formData.serviceCharge) || 0)
                  }
                  discount={Number(formData.discountAmt) || 0}
                  received={Number(formData.paymentAmt) || 0}
                />
              </div>
            </div>

            {/* One product for the whole invoice, picked by hand. It sits below
                the totals rather than among the fields above because it is not
                part of entering the invoice -- it says what the invoice should
                be counted against afterwards. It never belongs in the
                line-entry panel opposite, where it would read as a line. */}
            {Number(formData.account) !== 17 && (
              <div className="mt-3">
                <TrackedProductField
                  id="trackedProductId"
                  value={formData.trackedProductId}
                  products={trackedProducts}
                  helpText="Which product this invoice is against. Left empty, the figures stay as they were."
                  onChange={(productId) =>
                    setFormData((prev) => ({ ...prev, trackedProductId: productId }))
                  }
                  onKeyDown={(e) => handleInputKeyDown(e, 'product')}
                />
              </div>
            )}
          </div>
        </div>
        <div className="">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('uiLabel.Select Product')}
                </label>
                <ProductDropdown
                  id="product"
                  name="product"
                  className={`${autofillHighlights.product ? autofillHighlightClass : ''}`}
                  onSelect={productSelectHandler}
                  // defaultValue={
                  //   productData.product_name && productData.product
                  //     ? {
                  //         label: productData.product_name,
                  //         value: productData.product,
                  //       }
                  //     : null
                  // }
                  value={
                    productData.product_name && productData.product
                      ? {
                          label: productData.product_name,
                          value: productData.product,
                        }
                      : null
                  }
                  // onKeyDown={(e) => handleInputKeyDown(e, 'warehouse')} // Pass the next field's ID
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const nextElement = document.getElementById('warehouse');
                      if (nextElement) {
                        nextElement.focus();
                      }
                    }
                  }}
                />
              </div>
              <div>
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('invoiceUi.selectWarehouse')}
                </label>
                {warehouse.isLoading == true ? <Loader /> : ''}
                <WarehouseDropdown
                  id="warehouse"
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
                value={productData.bag}
                name="bag"
                type="number"
                placeholder={t('invoiceUi.enterBagNumber')}
                label={t('uiLabel.Bag Number')}
                className={'py-1'}
                onChange={handleProductChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'variance')} // Pass the next field's ID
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
                  onKeyDown={(e) => handleInputKeyDown(e, 'qty')} // Pass the next field's ID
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-2">
              <div className="block relative">
                <InputElement
                  id="qty"
                  value={productData.qty}
                  name="qty"
                  placeholder={t('uiLabel.Enter Quantity')}
                  type="number"
                  label={t('uiLabel.Quantity')}
                  className={`py-1 ${autofillHighlights.qty ? autofillHighlightClass : ''}`}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'price')} // Pass the next field's ID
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
                  label={t('uiLabel.Price')}
                  className={`py-1 ${autofillHighlights.price ? autofillHighlightClass : ''}`}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')} // Pass the next field's ID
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
                  name="addProduct"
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
                  buttonLoading={buttonLoading}
                  label={t('uiLabel.Update')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiEdit className="text-lg mr-2" />}
                />
              ) : (
                <ButtonLoading
                  onClick={handlePurchaseInvoiceSave}
                  buttonLoading={saveButtonLoading}
                  label={t('uiLabel.Save')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiSave className="text-lg mr-2" />}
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
      <div className="mt-6 col-span-full overflow-x-auto ">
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
	                  </td>
	                  <td
	                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
	                  >
	                    {row.variance && row.variance_type && row.variance_type !== 'Not Applicable'
	                      ? `(${row.variance_type || '-'}) ${thousandSeparator(Number(row.variance))}`
	                      : '-'}
	                  </td>
	                  <td
	                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
	                  >
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.qty ?? ''}
                      onChange={(event) => updateLineField(row.id, 'qty', event.target.value)}
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label={t('uiLabel.Quantity')}
                      className={fieldClass('sm', `w-24 px-1! text-right ${FIELD_TRANSPARENT}`)}
                    />
                    {row.unit ? <span className="ml-1 text-xs">{row.unit}</span> : null}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={rateFocus === `${row.id}p` ? (row.price ?? '') : rate2((row.price ?? ''))}
                      onChange={(event) => updateLineField(row.id, 'price', event.target.value)}
                      onFocus={(event) => { setRateFocus(`${row.id}p`); event.currentTarget.select(); }}
                      onBlur={() => setRateFocus('')}
                      aria-label={t('uiLabel.Price')}
                      className={fieldClass('sm', `w-24 px-1! text-right ${FIELD_TRANSPARENT}`)}
                    />
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {thousandSeparator(Number(row.price) * Number(row.qty))}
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
        entityLabel="Supplier"
        defaultTypeId="2"
        onCustomerSaved={({ id, name }) => {
          const isCashSupplier = Number(id) === 17;
          setIsPaymentAmtManuallyEdited(false);
          setFormData((prev) => ({
            ...prev,
            account: id,
            accountName: name,
            paymentAmt: isCashSupplier ? prev.paymentAmt : '',
          }));
        }}
      />
    </>
  );
};

export default TradingBusinessPurchase;
