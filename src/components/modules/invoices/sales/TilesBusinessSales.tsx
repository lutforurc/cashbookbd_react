import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_TRANSPARENT, fieldClass } from '../../../../theme/fieldStyles';
import React, { useEffect, useRef, useState } from 'react';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import InputElement from '../../../utils/fields/InputElement';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { toast } from 'react-toastify';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { useDispatch, useSelector } from 'react-redux';
import { userCurrentBranch } from '../../branch/branchSlice';
import { useTilesWarehouseField } from '../../../utils/hooks/useTilesWarehouseField';
import { getDdlWarehouse } from '../../warehouse/ddlWarehouseSlider';
import WarehouseDropdown from '../../../utils/utils-functions/WarehouseDropdown';
import dayjs from 'dayjs';
import Loader from '../../../../common/Loader';
import { FiEdit, FiEdit2, FiHome, FiPlus, FiRefreshCcw, FiSave, FiTrash2 } from 'react-icons/fi';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import ProductTotalsRow from '../../../utils/utils-functions/ProductTotalsRow';
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage';
import { validateForm } from '../../../utils/utils-functions/validationUtils';
import { handleInputKeyDown } from '../../../utils/utils-functions/handleKeyDown';
import LineMeasurementCell, {
  measurementFromDetail,
} from '../../../utils/utils-functions/LineMeasurement';
import { hasPermission } from '../../../utils/permissionChecker';
import InputDatePicker from '../../../utils/fields/DatePicker';
import {
  electronicsSalesEdit,
  electronicsSalesStore,
  electronicsSalesUpdate,
} from './electronicsSalesSlice';
import { getServiceList } from '../../settings/settingsSlice';
import { useLanguage } from '../../../../i18n/useLanguage';
import { accountName } from '../../../../i18n/displayName';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { useVoucherPrint } from '../../vouchers';
import QuickCustomerModal from './QuickCustomerModal';
import ReferrerPickerModal from './ReferrerPickerModal';
import ToggleSwitch from '../../../utils/utils-functions/ToggleSwitch';
import FormToggleField from '../../../utils/utils-functions/FormToggleField';
import httpService from '../../../services/httpService';
import {
  API_ORDERS_DDL_URL,
  API_TILES_PREVIOUS_BALANCE_URL,
  API_TRADING_SALES_SUGGESTIONS_URL,
} from '../../../services/apiRoutes';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import { getSalesTypeForVoucher } from '../../../utils/utils-functions/voucherEditNavigation';
import StockShortageModal, {
  StockShortage,
} from '../../../utils/components/StockShortageModal';
import { INVOICE_WORKFLOW_TILES } from '../shared/invoiceWorkflow';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import useQuotationPrefill from '../../quotation/useQuotationPrefill';
import QuotationCustomerConfirm from '../../quotation/QuotationCustomerConfirm';

/**
 * The two dates this screen holds are 'YYYY-MM-DD' strings -- the shape the API
 * and the paper both read -- while the app's date box speaks Date objects.
 * These do the translation in one place, through dayjs rather than new Date(),
 * which reads a bare date as UTC and can hand back yesterday.
 */
const asDate = (value: string) => (value ? dayjs(value).toDate() : null);
const asText = (date: Date | null) => (date ? dayjs(date).format('YYYY-MM-DD') : '');

interface Product {
  id: number;
  product: number;
  product_name: string;
  /** Shown in front of the name on the row -- see rowName(). Blank for a
      product that has no code, and then the row is just the name. */
  product_code?: string;
  serial_no: string;
  unit: string;
  qty: number;
  price: number;
  warehouse: string;
  /** The line's stable identity, carried back on an edit so a delivery that
      already holds the line keeps holding it. Absent on a brand-new line. */
  line_uid?: string;
  measurement?: string | number | null;
  measurement_unit?: string | null;
  package_size?: string | number | null;
  package_unit?: string | null;
  measurement_qty?: string | number | null;
  packaging_text?: string | null;
}

/** One line of the sales order an invoice is raised from. */
interface OrderItem {
  product_id: number;
  product_name: string;
  product_code?: string;
  unit?: string;
  order_rate: number;
  remaining_qty: number;
}

type SalesSuggestionField = 'notes';

const normalizeSuggestionItems = (items: any) =>
  Array.isArray(items)
    ? items
      .map((item: any) => String(item ?? '').trim())
      .filter(
        (item: string, index: number, arr: string[]) =>
          item && arr.indexOf(item) === index,
      )
    : [];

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

const TilesBusinessSales = () => {
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const sales = useSelector((s: any) => s.electronicsSales);
  const settings = useSelector((s: any) => s.settings);
  const { showWarehouse, defaultWarehouseId, branchWarehouseIds } = useTilesWarehouseField();
  const dispatch = useDispatch();

  /**
   * What this branch calls its four handwritten figures -- set on the branch's
   * Invoice Setup and read here. ⚠️ THE FALLBACK LIVES HERE AND NOWHERE ELSE:
   * the server stores only what the branch typed, so a blank setting means the
   * standard name, and clearing one in the branch form gets you back to it.
   */
  const fieldLabel = (key: string, fallback: string) =>
    settings?.data?.branch?.[key] || fallback;

  // Branch Setup -> Invoice Setup -> "Show Reference in Sales Invoice?". Hiding
  // it touches nothing saved: an edited invoice still sends its reference back.
  const showReference =
    Boolean(settings?.data?.branch) && Number(settings.data.branch.show_sales_reference ?? 1) !== 0;

  const [buttonLoading, setButtonLoading] = useState(false);
  const [updateButtonLoading, setUpdateButtonLoading] = useState(false);
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  // The invoice waiting on an answer, held with the question so Continue can
  // send exactly what was refused rather than whatever the form holds by then.
  const [stockWarning, setStockWarning] = useState<(StockShortage & { payload: any; isUpdate?: boolean }) | null>(null);
  const [warehouseDdlData, setWarehouseDdlData] = useState<any[]>([]);
  const [salesType, setSalesType] = useState('1');
  const [unit, setUnit] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [productData, setProductData] = useState<any>({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateId, setUpdateId] = useState<any>(null);
  const [isUpdateButton, setIsUpdateButton] = useState(false);
  const [permissions, setPermissions] = useState<any>([]);
  const [lineTotal, setLineTotal] = useState<number>(0);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showReferrerModal, setShowReferrerModal] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState('');
  const [isReceivedAmtManuallyEdited, setIsReceivedAmtManuallyEdited] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);
  // What the chosen party already owed this branch before the bill being
  // written. Zero means nothing owing, or a cash sale -- see loadPreviousBalance.
  const [previousBalance, setPreviousBalance] = useState(0);

  // A quotation being turned into this invoice (?quotation=<id>). The customer
  // has to be confirmed before the save goes through -- see handleInvoiceSave.
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const quotation = useQuotationPrefill();
  const quotationAppliedRef = useRef<number | null>(null);
  const [quotationCustomerOk, setQuotationCustomerOk] = useState(false);
  const [showQuotationCustomer, setShowQuotationCustomer] = useState(false);
  const [customerDraftContact, setCustomerDraftContact] = useState({ mobile: '', address: '' });
  const [savedQuotationId, setSavedQuotationId] = useState('');

  // The sales order this invoice is raised from (?order=<id> from the Order
  // List, or the one a saved invoice names). While set, only its products can
  // be sold, at its rate, up to what is left on it; the server holds the same.
  const [searchParams] = useSearchParams();
  const orderParam = searchParams.get('order');
  const orderNumberParam = searchParams.get('order_no') || '';
  const [lockedOrder, setLockedOrder] = useState<{
    id: string;
    number: string;
    items: OrderItem[];
  } | null>(null);
  // An order line's quantity as it stood when its cell was entered.
  const qtyBeforeRef = useRef(0);

  useEffect(() => {
    dispatch(userCurrentBranch());
    dispatch(getServiceList());
    dispatch(getDdlWarehouse());
    setPermissions(settings.data.permissions);
  }, []);


  useEffect(() => {
    if (productData.qty) {
      const qty = parseFloat(productData.qty) || 0;
      const price = parseFloat(productData.price) || 0;
      setLineTotal(qty * price);
    }
  }, [productData.qty]);



  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setPerPage(value);
    } else {
      setPerPage(0); // cleared box = All
    }
  };
  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);

    if (!isNaN(value)) {
      setFontSize(value);
    } else {
      setFontSize(10); // Reset if input is invalid
    }
  };

  interface FormData {
    mtmId: string;
    account: string;
    accountName: string;
    receivedAmt: string;
    // The four charges are held as typed, so an untouched box is empty rather
    // than showing a nought the desk has to delete before writing a figure.
    discountAmt: string | number;
    notes: string;
    serviceCharge: string | number;
    tdsAmount: string | number;
    transportationAmt: string | number;
    currentProduct: { index?: number } | null;
    searchInvoice: string;
    products: Product[];
    // The four figures the shop writes by hand. Dates travel as 'YYYY-MM-DD',
    // which is what the API stores and what the paper formats.
    manual_voucher_no: string;
    manual_voucher_date: string;
    manual_challan_no: string;
    manual_challan_date: string;
    // '1' = this invoice takes the stock (the historical behaviour); '0' = a
    // delivery will. The branch setting only decides where the switch STARTS.
    invoice_deducts_stock: string;
    // Set on an edit when a delivery has already gone out: the switch and the
    // delivered lines stop being editable, and the server refuses the change.
    delivery_locked: boolean;
    // Who recommended this sale -- the id alone. ⚠️ The name is deliberately
    // never held in the form: the customer reads this screen, and the owner
    // asked for the reference to be kept from them. It shows in the popup and
    // nowhere else.
    referrer_id: string;
    // The quotation this invoice converts, '' when none. Sent only when set.
    quotation_id: string;
    // The sales order this invoice is raised from, '' when none.
    salesOrderNumber: string;
  }

  const initialFormData = {
    mtmId: '',
    account: '',
    accountName: '',
    receivedAmt: '',
    discountAmt: '',
    notes: '',
    serviceCharge: '',
    tdsAmount: '',
    transportationAmt: '',
    currentProduct: null,
    searchInvoice: '',
    products: [],
    manual_voucher_no: '',
    manual_voucher_date: '',
    manual_challan_no: '',
    manual_challan_date: '',
    invoice_deducts_stock: '1',
    delivery_locked: false,
    referrer_id: '',
    quotation_id: '',
    salesOrderNumber: '',
  };

  const [formData, setFormData] = useState<FormData>(initialFormData);

  /**
   * The branch switch decides whether this invoice OFFERS "Deduct stock on
   * delivery", not where it starts. It never switches an invoice on by itself:
   * a new invoice always opens taking the stock at once, and the seller ticks
   * the box when this is a bill that will be delivered.
   *
   * When the branch switch is off the choice is not available at all, so any
   * unsaved tick is cleared here -- the moment the branch changes, the screen
   * matches the branch it is now on.
   *
   * ⚠️ AN EDIT NEVER CONSULTS THIS. It shows the stamp the invoice was SAVED
   * with (read in the edit effect below), so opening an old invoice cannot
   * quietly change where its stock came from.
   */
  useEffect(() => {
    if (sales.data.transaction) return;

    if (Number(settings?.data?.branch?.deduct_stock_on_delivery) !== 1) {
      setFormData((prev) =>
        prev.invoice_deducts_stock === '1' ? prev : { ...prev, invoice_deducts_stock: '1' },
      );
    }
  }, [settings?.data?.branch?.deduct_stock_on_delivery]);

  const getInvoicePayableAmount = (data: FormData = formData) => {
    const productsTotal = data.products.reduce((acc, product) => {
      const qty = parseFloat(product.qty?.toString() || '0') || 0;
      const price = parseFloat(product.price?.toString() || '0') || 0;
      return acc + qty * price;
    }, 0);

    const payable = Math.max(
      0,
      productsTotal +
      (Number(data.serviceCharge) || 0) +
      (Number(data.tdsAmount) || 0) +
      (Number(data.transportationAmt) || 0) -
      (Number(data.discountAmt) || 0),
    ).toFixed(0);
    // Nothing to pay yet: the box stays empty and shows its placeholder.
    return payable === '0' ? '' : payable;
  };

  /**
   * What the party owed this branch before this bill -- the figure the invoice
   * shows above Total Tk. It is the party's own debit minus credit as at the
   * branch's transaction date, so a bill already saved sits inside it; on an
   * edit the bill's own id goes along, and the server leaves that one out, or
   * the bill would count itself and its amount would show up twice.
   *
   * ⚠️ THE CASH HEAD IS NOT A PARTY. Account 17's balance is the drawer, not a
   * due, so a cash sale asks for nothing and carries nothing into the total.
   *
   * ⚠️ `allow_negative` -- the party's balance WITH its sign. The server floors
   * it at zero for the receipt box, where a credit is not an amount to collect;
   * here the figure is a term of the bill's own total, and a floored credit
   * made that total wrong by exactly the advance.
   */
  const loadPreviousBalance = (account: string | number, excludeMtmId = '') => {
    if (!account || Number(account) === 17) {
      setPreviousBalance(0);
      return;
    }

    httpService
      .get(API_TILES_PREVIOUS_BALANCE_URL, {
        params: { account, exclude_mtm_id: excludeMtmId, allow_negative: 1 },
      })
      .then((response: any) =>
        setPreviousBalance(Number(response?.data?.data?.data?.balance ?? 0)),
      )
      // A figure that could not be read is not a figure to total up. Zero here
      // is honest: the bill then shows only what this screen knows about.
      .catch(() => setPreviousBalance(0));
  };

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
        const response = await httpService.get(
          API_TRADING_SALES_SUGGESTIONS_URL,
          {
            params: {
              field,
              q: trimmedQuery,
            },
          },
        );
        setter(normalizeSuggestionItems(response?.data?.data?.data));
      } catch (error) {
        setter([]);
      }
    };

    const notesTimer = window.setTimeout(() => {
      void fetchSuggestions('notes', formData.notes, setNoteSuggestions);
    }, 250);

    return () => {
      window.clearTimeout(notesTimer);
    };
  }, [formData.notes]);

  useEffect(() => {
    if (warehouse?.data && warehouse?.data.length > 0) {
      setWarehouseDdlData(warehouse?.data);
    }
  }, [warehouse?.data]);

  /**
   * With the picker hidden a line still has to say which store it moved, and on
   * a single-warehouse tiles branch that store is the branch's own godown. A
   * line already holding one of this branch's godowns is left alone, so an
   * edited bill keeps the store it was written against rather than being moved.
   */
  useEffect(() => {
    if (showWarehouse || !defaultWarehouseId) return;

    setProductData((prev: any) =>
      prev?.warehouse && branchWarehouseIds.has(String(prev.warehouse))
        ? prev
        : { ...(prev ?? {}), warehouse: defaultWarehouseId },
    );
  }, [showWarehouse, defaultWarehouseId, branchWarehouseIds]);

  const orderItemFor = (productId: any) =>
    lockedOrder?.items.find((item) => String(item.product_id) === String(productId)) ?? null;

  /** Why this quantity cannot be sold on the order, or null when it can. */
  const orderLineError = (productId: any, qty: number): string | null => {
    if (!lockedOrder) return null;

    const item = orderItemFor(productId);
    if (!item) return t('invoiceUi.onlyOrderProducts');

    return qty > Number(item.remaining_qty) + 0.000001
      ? t('invoiceUi.onlyLeftOnOrder', { product: item.product_name, qty: item.remaining_qty })
      : null;
  };

  /**
   * The customer belongs to the order that brought them in. The dropdown shows
   * a click at once, so a refusal has to re-render to put the true name back.
   */
  const refuseCustomerChange = (nextAccount?: unknown) => {
    if (!lockedOrder || !formData.account) return false;
    if (nextAccount !== undefined && String(nextAccount) === String(formData.account)) return false;

    toast.info(t('invoiceUi.customerFromSalesOrder'));
    setFormData((prev) => ({ ...prev }));
    return true;
  };

  /** Pick one of the order's own products: its open quantity, at its rate. */
  const orderProductChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const item = orderItemFor(e.target.value);

    if (!item) {
      clearProductEntry();
      return;
    }

    setUnit(item.unit || null);
    setLineTotal(Number(item.remaining_qty) * Number(item.order_rate));
    setProductData((prev: any) => ({
      warehouse: prev?.warehouse,
      // Kept while a saved line is being edited, so it stays the same line.
      line_uid: prev?.line_uid,
      product: item.product_id,
      product_name: item.product_name,
      product_code: item.product_code || '',
      unit: item.unit || '',
      qty: String(item.remaining_qty),
      price: String(item.order_rate),
    }));
  };

  /** An order line's quantity, typed straight into the table. */
  const setLineQty = (id: number, qty: any) =>
    setFormData((prev) => ({
      ...prev,
      products: prev.products.map((line) => (line.id === id ? { ...line, qty } : line)),
    }));

  /** Leaving the cell: blank, nought or too much goes back to what it was. */
  const commitLineQty = (line: Product) => {
    const qty = Number(line.qty) || 0;
    if (qty === qtyBeforeRef.current) return;

    const error = orderLineError(line.product, qty);
    if (error) toast.error(error);
    setLineQty(line.id, error || qty <= 0 ? qtyBeforeRef.current : qty);
  };

  /**
   * The order named by the Order List's button: its party becomes the customer
   * and every line still open lands on the table at the ordered rate.
   */
  useEffect(() => {
    if (!orderParam) return;
    let cancelled = false;

    httpService
      .get(API_ORDERS_DDL_URL, { params: { q: orderNumberParam || orderParam, order_type: 2 } })
      .then((response: any) => {
        if (cancelled) return;
        const rows = response?.data?.data?.data ?? response?.data?.data ?? [];
        const order = (Array.isArray(rows) ? rows : []).find(
          (row: any) => String(row.value) === String(orderParam),
        );

        if (!order) {
          toast.error(t('invoiceUi.orderLoadFailed'));
          return;
        }

        const items: OrderItem[] = Array.isArray(order.items) ? order.items : [];
        const account = order.party_id ? String(order.party_id) : '';

        // A new bill, whatever edit the store still holds from the last visit.
        setIsUpdateButton(false);
        setLockedOrder({ id: String(orderParam), number: order.label || orderNumberParam, items });
        setFormData({
          ...initialFormData,
          account,
          accountName: order.label_2 || '',
          salesOrderNumber: String(orderParam),
          products: items
            .filter((item) => Number(item.remaining_qty) > 0)
            .map((item, index) => ({
              id: Date.now() + index,
              product: Number(item.product_id),
              product_name: item.product_name || '',
              product_code: item.product_code || '',
              serial_no: '',
              unit: item.unit || '',
              qty: Number(item.remaining_qty),
              price: Number(item.order_rate),
              warehouse: '',
            })),
        });
        void loadPreviousBalance(account);
      })
      .catch(() => {
        if (!cancelled) toast.error(t('invoiceUi.orderLoadFailed'));
      });

    return () => {
      cancelled = true;
    };
  }, [orderParam, orderNumberParam]);

  // The order's lines leave the branch's own godown, once it is known. A saved
  // invoice keeps the stores it was written against.
  useEffect(() => {
    if (!lockedOrder || !defaultWarehouseId) return;
    setFormData((prev) =>
      prev.mtmId || prev.products.every((line) => line.warehouse)
        ? prev
        : {
          ...prev,
          products: prev.products.map((line) =>
            line.warehouse ? line : { ...line, warehouse: defaultWarehouseId },
          ),
        },
    );
  }, [lockedOrder, defaultWarehouseId]);

  const customerAccountHandler = (option: any) => {
    if (refuseCustomerChange(option?.value)) return;

    const key = 'account';
    const accountName = 'accountName';
    const isCashCustomer = Number(option?.value) === 17;

    setIsReceivedAmtManuallyEdited(false);
    // Picking a customer on purpose is the confirmation a quotation asks for.
    setQuotationCustomerOk(true);
    setFormData({
      ...formData,
      [key]: option.value,
      [accountName]: option.label,
      // Kept for a cash customer -- the effect below then forces it onto the
      // payable. Cleared for anyone else, because a credit sale has received
      // nothing yet and the last customer's figure is not this one's. Trading
      // and General do it exactly this way.
      receivedAmt: isCashCustomer ? formData.receivedAmt : '',
    });

    // A new bill has no id yet, so nothing is left out of the sum.
    void loadPreviousBalance(option.value);
  };

  const productSelectHandler = (option: any) => {
    const key = 'product';
    const accountName = 'product_name';
    const unit = 'unit';
    const price = 'price'; // Set the desired key dynamically
    setUnit(option.label_5);
    setProductData({
      ...productData,
      [key]: option.value,
      [accountName]: option.label,
      // The code the picker carried down with the name, so the stored line can
      // read "GI-106 - 2 Tangki Nipple" the way the paper does.
      product_code: option.code || '',
      [unit]: option.label_5,
      [price]: Number(option.label_4),
      // The cost, kept beside the rate: the line may not be sold under it.
      purchase_price: Number(option.label_3) || 0,
      // The product's current measurement/package values, shown under the name
      // on a line before it is saved; the API snapshots them when it is.
      measurement: option.measurement ?? null,
      measurement_unit: option.measurement_unit ?? null,
      package_size: option.package_size ?? null,
      package_unit: option.package_unit ?? null,
    });

    // After setting product data, recalculate line total
    const qty = parseFloat(productData.qty) || 0;
    // The same figure the box was just filled with -- the sales price (label_4),
    // not the cost sitting beside it in the dropdown.
    const priceValue = Number(option.label_4) || 0;
    const newLineTotal = qty * priceValue;

    // Update the lineTotal state with the new value
    setLineTotal(newLineTotal);
  };

  const resetProducts = () => {
    setIsUpdateButton(false);
    isUpdating && setIsUpdating(false);
    setIsReceivedAmtManuallyEdited(false);
    // initialFormData carries the four manual figures as '', so they clear too.
    setFormData(initialFormData);
    // An ordinary invoice can follow on this screen: the order goes too.
    setLockedOrder(null);

    // ⚠️ THE PREVIOUS BALANCE BELONGS TO THE CUSTOMER THIS RESET JUST DROPPED.
    // It is the last party's own ledger figure, and nothing on the empty form
    // answers to it any more -- left standing it would be counted into the next
    // bill's Total Tk. as though the new customer owed it. The receipt screen
    // clears its own the same way when a voucher is stored.
    setPreviousBalance(0);

    // And the line the desk had half-typed goes with it, for the same reason:
    // it is a draft of a bill that is no longer on screen. The warehouse stays
    // -- one store all day -- exactly as it does between two lines of one bill.
    clearProductEntry();
  };

  const openCustomerModal = (typedName = '') => {
    if (refuseCustomerChange()) return;
    setCustomerDraftName(typedName);
    setCustomerDraftContact({ mobile: '', address: '' });
    setShowCustomerModal(true);
  };

  const closeCustomerModal = () => {
    setShowCustomerModal(false);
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
      electronicsSalesEdit(
        { invoiceNo, salesType: resolvedSalesType },
        (message: string) => {
          if (message) {
            toast.error(message);
          } else {
            toast.success(t('invoiceUi.invoiceLoaded'));
          }
        },
      ),
    );
  };

  useVoucherAutoEditSearch({
    setSearch,
    triggerSearch: searchInvoice,
  });


  function findCoaCredit(items: any[], target = 41, fallback = 23) {
    const found =
      items.find(item => item.coa4_id === target) ||
      items.find(item => item.coa4_id === fallback);

    if (!found) return null;
    return Number(found.credit);
  }


  useEffect(() => {
    if (sales.data.transaction) {
      const products = sales.data.transaction?.sales_master.details.map((detail: any) => ({
        id: detail.id,
        // Carried back so a save preserves the line's identity -- a delivery
        // that already holds this line keeps holding it through the edit.
        line_uid: detail.line_uid,
        product: detail.product.id,
        product_name: detail.product.name,
        product_code: detail.product.code,
        serial_no: detail.serial_no,
        unit: detail.product.unit.name,
        qty: detail.quantity,
        price: detail.sales_price,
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

      const details = sales?.data?.transaction?.acc_transaction_master?.[0]?.acc_transaction_details || [];


      // Update formData using previous state to maintain integrity
      const updatedFormData = {
        ...formData,
        mtmId: sales.data.mtmId,
        account: sales?.data?.transaction?.sales_master?.customer_id.toString() ?? '',
        accountName,
        receivedAmt: getCashReceivedDebit(sales.data.transaction),
        discountAmt: parseFloat(sales.data.transaction.sales_master.discount) || '',
        notes: sales.data.transaction.sales_master.notes || '',
        tdsAmount: findCoaCredit(details, 41) || '',
        serviceCharge: findCoaCredit(details, 42) || '',
        transportationAmt: findCoaCredit(details, 198) || '',
        products: products || [],
        // The model hands a DATE column back as a raw 'YYYY-MM-DD', so these go
        // straight in -- asDate() reads them correctly on the way to the box.
        manual_voucher_no: sales.data.transaction.manual_voucher_no || '',
        manual_voucher_date: sales.data.transaction.manual_voucher_date || '',
        manual_challan_no: sales.data.transaction.manual_challan_no || '',
        manual_challan_date: sales.data.transaction.manual_challan_date || '',
        // The stamp this invoice was saved with, and whether a delivery has
        // already gone out. Both come from the server's own read.
        invoice_deducts_stock: String(
          sales.data.transaction?.sales_master?.invoice_deducts_stock ?? 1,
        ),
        delivery_locked: Boolean(sales.data.delivery_locked),
        // Read from the response's own key, not from the voucher model: the
        // link lives on its own table, so nothing about it is on the voucher.
        referrer_id: sales.data.referrer_id ? String(sales.data.referrer_id) : '',
        // Kept on an update, so the quotation link survives the edit.
        quotation_id: String(
          sales.data.quotation_id ?? sales.data.transaction?.sales_master?.quotation_id ?? '',
        ),
        salesOrderNumber: sales.data.sales_order ? String(sales.data.sales_order.id) : '',
      };
      setFormData(updatedFormData);
      setLockedOrder(
        sales.data.sales_order
          ? { ...sales.data.sales_order, id: String(sales.data.sales_order.id) }
          : null,
      );
      setIsReceivedAmtManuallyEdited(false);
      // The bill's own id rides along: it is already in the ledger, and what it
      // posted is not part of what the party owed before it.
      void loadPreviousBalance(updatedFormData.account, sales.data.mtmId || '');
    }
  }, [sales.data.transaction]);

  /**
   * A screen opened fresh starts with no charges on it.
   *
   * The four below are the last invoice's own figures, and the edit payload the
   * store still holds would otherwise carry them onto this blank bill. Wiping
   * them here -- after the hydration effect above has had its turn on mount --
   * leaves them at nought; a real edit fills them back in when its response
   * lands, because that response re-runs the hydration.
   */
  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      discountAmt: '',
      serviceCharge: '',
      tdsAmount: '',
      transportationAmt: '',
    }));
  }, []);

  /**
   * The quotation's remaining lines land on the table as if typed: same row
   * shape as addProduct, the branch's own godown on each line. Like this
   * invoice, the quote has no per-line discount: its one discount amount and
   * its one VAT amount land on Discount and TDS / VAT (the server sends both
   * only before the first invoice), so the invoice total matches the quote.
   */
  useEffect(() => {
    const q = quotation.data;
    if (!q || quotationAppliedRef.current === q.quotation_id) return;
    // ponytail: waits for the branch godown; a branch with none never fills.
    if (!defaultWarehouseId) return;
    quotationAppliedRef.current = q.quotation_id;

    const products: Product[] = (q.items || []).map((item, index) => {
      const qty = Number(item.qty) || 0;
      const rate = Number(item.rate) || 0;
      return {
        id: Date.now() + index,
        product: Number(item.product_id),
        product_name: item.product_name || '',
        product_code: item.product_code || '',
        serial_no: '',
        unit: item.unit_name || '',
        qty,
        price: rate,
        warehouse: defaultWarehouseId,
      };
    });
    const totalDiscount = Number(q.discount) || 0;
    const quoteVat = Number(q.vat) || 0;

    setFormData((prev) => ({
      ...prev,
      quotation_id: String(q.quotation_id),
      products,
      discountAmt: totalDiscount || '',
      ...(quoteVat > 0 ? { tdsAmount: quoteVat } : {}),
      notes: q.notes || prev.notes,
    }));
    setQuotationCustomerOk(false);
    setShowQuotationCustomer(true);
  }, [quotation.data, defaultWarehouseId]);



  const totalAmount = formData.products.reduce(
    (sum, row) => sum + Number(row.qty) * Number(row.price),
    0,
  );

  // The invoice's own Total Tk., kept as its four separate terms so the screen
  // can show the arithmetic it is doing:
  //   Total Tk. = Previous Balance + Current Invoice − Discount − Received Amount
  // The bill here is the one before the discount -- discount is a term of the
  // sum, not something already taken out of it.
  const billAmount =
    totalAmount +
    (Number(formData.serviceCharge) || 0) +
    (Number(formData.tdsAmount) || 0) +
    (Number(formData.transportationAmt) || 0);
  const discountAmount = Number(formData.discountAmt) || 0;
  const receivedAmount = Number(formData.receivedAmt) || 0;
  const totalTkAmount =
    previousBalance + billAmount - discountAmount - receivedAmount;

  // thousandSeparator draws a nought as '-', which inside the formula below
  // reads as a minus sign -- so the one place that shows its working spells a
  // nought out. Everywhere else keeps the dash it has always had.
  const money = (value: number) => {
    const shown = thousandSeparator(value);
    return shown === '-' ? '0' : shown;
  };

  /**
   * Clears the three boxes the desk fills for one line -- product, quantity,
   * price -- together with the two things that belonged to the line just
   * stored: the unit shown in the quantity box and the running line total.
   *
   * The warehouse is deliberately kept. A bill is written against one store, so
   * asking for it again on every line would be busywork, and the dropdown would
   * have to be re-picked for no decision anybody actually makes per line.
   */
  const clearProductEntry = () => {
    setProductData((prevState: any) => ({ warehouse: prevState.warehouse }));
    setUnit(null);
    setLineTotal(0);
  };

  /**
   * One line per product. A second line of the same product is a typing slip at
   * the counter, not a second sale, and the desk cannot tell the two apart by
   * eye once the rows are printed.
   *
   * Keyed on the product's own id, so the same tiles at a second rate are
   * refused too -- the rate is not what makes it a different line.
   */
  const isProductAlreadyAdded = (skipIndex: number | null = null) =>
    formData.products.some(
      (row: any, index: number) =>
        index !== skipIndex && Number(row.product) === Number(productData.product),
    );

  /**
   * ⚠️ NOTHING GOES OUT UNDER WHAT IT COST -- UNLESS THE BRANCH HAS SAID SO.
   *
   * The dropdown carries each product's purchase price beside its name
   * (label_3) and that figure rides along in productData while the line is
   * being written, so the rate the desk types can be measured against it.
   * Haggling the rate down is the desk's business; selling at a loss is not,
   * unless this branch has switched that rule off on Branch Setup -> Invoice
   * Setup -> "Block Sales Below Purchase Price?" (block_below_cost_sale). The
   * setting is read from the session's branch figures, the same place
   * deduct_stock_on_delivery comes from. An answer we do not have -- a session
   * loaded before this switch existed, or a branch that has never been asked --
   * blocks, which keeps the historical refusal.
   *
   * A purchase price we do not have is not a refusal -- a line pulled back out
   * of a saved invoice brings no cost with it, and a rule that cannot be
   * checked must not stop the desk.
   */
  const belowCostSaleBlocked = () => {
    const flag = settings?.data?.branch?.block_below_cost_sale;
    // Nothing on file -- an older session, or a branch never asked -- blocks.
    if (flag === undefined || flag === null || flag === '') return true;

    return Number(flag) === 1;
  };

  const refuseBelowPurchasePrice = () => {
    if (!belowCostSaleBlocked()) return false;

    const cost = Number(productData.purchase_price) || 0;
    if (cost <= 0 || Number(productData.price) >= cost) return false;

    toast.info(t('invoiceUi.priceBelowCost', { cost }));
    return true;
  };

  const addProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) return;

    if (isProductAlreadyAdded()) {
      toast.info(t('invoiceUi.productAlreadyAdded'));
      return;
    }

    if (refuseBelowPurchasePrice()) return;

    const orderError = orderLineError(productData.product, Number(productData.qty) || 0);
    if (orderError) {
      toast.error(orderError);
      return;
    }

    const newProduct: Product = {
      ...productData,
      id: Date.now(),
      product: productData.product || 0,
      product_name: productData.product_name || '',
      serial_no: productData.serial_no || '',
      unit: productData.unit || '',
      qty: Number(productData.qty) || 0,
      price: Number(productData.price) || 0,
    };
    setFormData((prevFormData) => ({
      ...prevFormData,
      products: [...prevFormData.products, newProduct],
    }));
    clearProductEntry();
    const product = document.getElementById('product');
    product?.focus();
  };

  const editProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) return;

    // The same rule as adding, with the line being edited left out of the count
    // -- otherwise changing only its rate would refuse itself.
    if (isProductAlreadyAdded(updateId)) {
      toast.info(t('invoiceUi.productAlreadyAdded'));
      return;
    }

    if (refuseBelowPurchasePrice()) return;

    const orderError = orderLineError(productData.product, Number(productData.qty) || 0);
    if (orderError) {
      toast.error(orderError);
      return;
    }

    const newItem: Product = {
      id: Date.now(),
      // The row keeps the identity it was loaded with, so editing its rate or
      // quantity does not hand it a new one on the way back.
      line_uid: productData.line_uid,
      product: productData.product || 0,
      product_name: productData.product_name || '',
      product_code: productData.product_code || '',
      serial_no: productData.serial_no || '',
      unit: productData.unit || '',
      qty: Number(productData.qty) || 0,
      price: Number(productData.price) || 0,
      warehouse: productData.warehouse || '',
      measurement: productData.measurement ?? null,
      measurement_unit: productData.measurement_unit ?? null,
      package_size: productData.package_size ?? null,
      package_unit: productData.package_unit ?? null,
      measurement_qty: productData.measurement_qty ?? null,
      packaging_text: productData.packaging_text ?? '',
    };

    setFormData((prevFormData) => ({
      ...prevFormData,
      products: prevFormData.products.map((item, index) =>
        index === updateId ? newItem : item,
      ),
    }));

    setIsUpdating(false);
    setUpdateId(null);
    clearProductEntry();
  };

  const handleDelete = (id: number) => {
    setFormData((prevFormData) => ({
      ...prevFormData,
      products: prevFormData.products.filter(
        (product: any) => product.id !== id,
      ),
    }));
  };

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    // Only a typed figure on a credit sale is the desk's own. For a cash
    // customer the box is shut and the payable is the answer, so nothing the
    // box could carry is allowed to look like a decision.
    if (name === 'receivedAmt' && Number(formData.account) !== 17) {
      setIsReceivedAmtManuallyEdited(true);
    }
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleProductChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    // The box keeps exactly what was typed. Parsing here is what stopped a
    // decimal from ever being entered: the dot of a half-typed "26." reads back
    // as 26, the box re-renders without it, and 26.22 can never be reached.
    // Every reader of these two figures parses them itself -- the line total
    // below, and addProduct / editProduct before the row is stored.
    setProductData((prevState: any) => {
      const updatedProductData = { ...prevState, [name]: value };

      const qty = parseFloat(updatedProductData.qty) || 0;
      const price = parseFloat(updatedProductData.price) || 0;
      setLineTotal(qty * price);
      return updatedProductData;
    });
  };

  useEffect(() => {
    const voucherNo = sales?.data?.vr_no || '';
    if (voucherNo !== '') {
      toast.success(t('invoiceUi.voucherNo', { voucherNo }));
      setFormData((prevState) => ({
        ...prevState,
        products: [],
      }));
    }
  }, [sales?.data?.vr_no]);

  useEffect(() => {
    // Only a finished update clears the lines: the flag also drops back to
    // false when the next save starts, and that must not empty the form.
    if (!sales.isUpdated) return;
    setFormData((prevState) => ({
      ...prevState,
      products: [],
    }));
  }, [sales.isUpdated]);



  /**
   * The four charges as the server wants them. The screen holds them as typed,
   * so an untouched box is empty -- but '' would reach the API as null, and the
   * ledger needs a nought.
   */
  const chargePayload = () => ({
    discountAmt: Number(formData.discountAmt) || 0,
    serviceCharge: Number(formData.serviceCharge) || 0,
    tdsAmount: Number(formData.tdsAmount) || 0,
    transportationAmt: Number(formData.transportationAmt) || 0,
  });

  const handleInvoiceSave = async () => {
    // Enter can reach this while a save is still on its way.
    if (saveButtonLoading) return;
    if (formData.quotation_id && !quotationCustomerOk) {
      toast.info(t('quotationConvert.confirmFirst'));
      setShowQuotationCustomer(true);
      return;
    }
    setSaveButtonLoading(true);
    const validationMessages = validateForm(formData, invoiceMessage);
    if (validationMessages) {
      toast.info(validationMessages);
      setSaveButtonLoading(false);
      return;
    }
    if (formData.products.length === 0) {
      toast.info(t('invoiceUi.addSomeProducts'));
      setSaveButtonLoading(false);
      return;
    }

    // A whole invoice on credit is normal in this trade, so an untouched
    // received box saves as 0 rather than blocking the sale. The server reads
    // the key either way, and '' would only reach it as null.
    const payload = {
      ...formData,
      ...chargePayload(),
      receivedAmt: formData.receivedAmt === '' ? '0' : formData.receivedAmt,
      // undefined drops the key: no quotation, nothing sent.
      quotation_id: formData.quotation_id || undefined,
      // Stored on the voucher so a report's Edit button can reopen this form
      // even when the branch also has the order-driven one. The number cannot
      // say it: both workflows print "3-".
      invoice_workflow: INVOICE_WORKFLOW_TILES,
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
        electronicsSalesStore(finalPayload, (message: string, response?: any) => {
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

          // Only a real failure is worth a toast; a saved invoice announces
          // itself through the voucher number.
          if (message && !(response?.success ?? false)) {
            toast.error(message);
          }

          if (response?.success && payload.quotation_id) {
            setSavedQuotationId(String(payload.quotation_id));
          }

          // A refused save keeps everything the operator entered.
          if (!response?.success) {
            setSaveButtonLoading(false);
            return;
          }

          setTimeout(() => {
            setSaveButtonLoading(false);
            resetProducts();
          }, 2000);
        }),
      );
    } catch (error) {
      toast.error(t('invoiceUi.invoiceSaveFailed'));
      setSaveButtonLoading(false);
    }
  };

  const handleInvoiceUpdate = async () => {
    if (updateButtonLoading) return;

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
      ...chargePayload(),
      receivedAmt: formData.receivedAmt === '' ? '0' : formData.receivedAmt,
      // Absent = the server keeps whatever link the invoice already has.
      quotation_id: formData.quotation_id || undefined,
      invoice_workflow: INVOICE_WORKFLOW_TILES,
    };
    sendUpdate(payload);
  };

  /**
   * The update itself, apart from the validation so the shortage question can
   * send the same edit again with allow_negative, as the save does.
   */
  const sendUpdate = (payload: any, allowNegative = false) => {
    const finalPayload = allowNegative ? { ...payload, allow_negative: true } : payload;
    setUpdateButtonLoading(true);

    dispatch(
      electronicsSalesUpdate(finalPayload, (message, saved, refused, ok) => {
        // Not enough stock: nothing saved. Hold the invoice on screen and put
        // the question instead of clearing the form.
        if (refused?.stock_shortage) {
          setUpdateButtonLoading(false);
          setStockWarning({
            rows: Array.isArray(refused?.shortage_rows) ? refused.shortage_rows : [],
            shortages: Array.isArray(refused?.shortages) ? refused.shortages : [],
            message: refused?.message || t('invoiceUi.notEnoughStock'),
            blocked: Boolean(refused?.stock_blocked),
            payload,
            isUpdate: true,
          });
          return;
        }

        // A refused update keeps the edit on screen.
        if (!ok) {
          toast.error(message || t('invoiceUi.updateFailed'));
          setUpdateButtonLoading(false);
          return;
        }

        if (message) {
          toast.info(message);
        }

        // Settled at last, so the voucher left the credit-sales run for the
        // receipt one and came back under a new number. The box has to follow
        // it, or the next search would look for a number nothing holds.
        if (saved?.vr_no) {
          setSearch(saved.vr_no);
          setFormData((prevState: any) => ({ ...prevState, searchInvoice: saved.vr_no }));
        }

        setTimeout(() => {
          resetProducts();
          setUpdateButtonLoading(false);
          setIsUpdateButton(false);
        }, 2000);
      }),
    );

    setIsUpdating(false);
  };

  useEffect(() => {
    if (sales.isEdit) setIsUpdateButton(true);
    else setIsUpdateButton(false);
  }, [sales.isEdit]);

  const handleWarehouseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setProductData({ ...productData, [e.target.name]: e.target.value });
  };

  const editProductItem = (productId: number) => {
    const productIndex = formData.products.findIndex(
      (item) => item.id === productId,
    );
    if (productIndex === -1) return;
    const product = formData.products[productIndex];
    setFormData((prevState) => ({
      ...prevState,
      currentProduct: { ...product, index: productIndex },
    }));
    setProductData(product);
    setIsUpdating(true);
    setUpdateId(productIndex);
  };

  useEffect(() => {
    // ⚠️ NEVER WHILE EDITING, and that guard is the whole point of this line.
    // This rule decides what the customer is paying today, on a bill being
    // written. A saved bill's figure is history -- it was read off the ledger
    // when the invoice was opened, and running the rule over it again declared a
    // bill that had been paid on the spot to have received nothing, blanking the
    // box on screen before anything was touched. Trading has always skipped its
    // own copy during an edit; this screen was copied without that guard.
    if (isUpdateButton || sales.data.transaction) {
      return;
    }

    const isCashCustomer = Number(formData.account) === 17;
    const cashReceivedAmt = getInvoicePayableAmount();

    if (isCashCustomer) {
      // Forced, not merely filled: a cash sale is settled in full, so a figure
      // typed before the customer was chosen does not survive the choice, and
      // no later edit can win either -- the flag is cleared on the way past.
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
      // A credit sale has received nothing, and carrying the figure over from
      // whichever customer was chosen before would post money the shop never
      // took. The desk can type one in; that is what the flag above records.
      setFormData((prev) => ({
        ...prev,
        receivedAmt: '',
      }));
    }
  }, [
    formData.account,
    formData.discountAmt,
    formData.serviceCharge,
    formData.tdsAmount,
    formData.transportationAmt,
    formData.products,
    formData.receivedAmt,
    isReceivedAmtManuallyEdited,
    // Both are what the guard at the top reads, so the effect has to see them
    // change: the edit's own data arrives a tick after the screen mounts.
    isUpdateButton,
    sales.data.transaction,
  ]);


  const { code } = useLanguage();
  const serviceList = (id: number, list: any[]) => {
    const item = list.find((entry) => entry.id === id);
    return accountName(item, code);
  };


  // const handlePrint = useReactToPrint({
  //   content: () => {
  //     if (!printRef.current) {
  //       toast.info(t('invoiceUi.invoiceDataNotReady'));
  //       return null;
  //     }
  //     return printRef.current;
  //   },

  //   documentTitle: `Invoice-${sales?.data?.vr_no ?? ''}`,
  // });






  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Sales Invoice')} screen="sales.tiles"  helpTopic="sales-tiles" />
      </div>
      {quotation.quotationId &&
      (quotation.loading ||
        quotation.error ||
        (quotation.data && formData.quotation_id === String(quotation.data.quotation_id))) ? (
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border border-[rgb(var(--c-border))] px-3 py-2 text-sm">
          {quotation.loading ? (
            <span>{t('quotationConvert.loading')}</span>
          ) : quotation.error ? (
            <span className="text-danger">
              {t('quotationConvert.loadFailed')} {quotation.error}
            </span>
          ) : (
            <>
              <span className="font-semibold">
                {t('quotationConvert.fromQuotation', {
                  no: quotation.data?.quotation_no,
                  rev: quotation.data?.revision,
                })}
              </span>
              {quotation.data?.is_expired ? (
                <span className="font-semibold text-danger">
                  {t('quotationConvert.expired', {
                    date: quotation.data?.valid_until
                      ? dayjs(quotation.data.valid_until).format('DD/MM/YYYY')
                      : '',
                  })}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setShowQuotationCustomer(true)}
                className="ml-auto text-xs font-medium text-[rgb(var(--c-primary))] hover:underline"
              >
                {quotationCustomerOk
                  ? t('quotationConvert.changeCustomer')
                  : t('quotationConvert.confirmCustomer')}
              </button>
            </>
          )}
        </div>
      ) : null}
      {lockedOrder ? (
        <div className="mb-2 rounded-sm border border-success bg-[rgb(var(--c-success)/0.07)] px-3 py-2 text-base font-bold text-success dark:border-emerald-400 dark:text-emerald-400">
          {t('invoiceUi.orderLockedNote', { order: lockedOrder.number })}
        </div>
      ) : null}
      {savedQuotationId ? (
        <div className="mb-2 flex flex-wrap items-center gap-3 rounded-sm border border-[rgb(var(--c-border))] px-3 py-2 text-sm">
          <span>{t('quotationConvert.saved')}</span>
          <Button
            type="button"
            variant="default"
            onClick={() => navigate(`/quotation/view/${savedQuotationId}`)}
            className="rounded-sm px-3 py-1 text-sm"
          >
            {t('quotationConvert.backToQuotation')}
          </Button>
        </div>
      ) : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-8">
        {sales.isLoading ? <Loader /> : null}
        <div className="self-start md:self-auto">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-end">
              <div>
                <label htmlFor="">{t('uiLabel.Select Customer')}</label>
                <div className="mt-1 flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <DdlMultiline
                      onSelect={customerAccountHandler}
                      placeholder={t('uiLabel.Select Customer')}
                      actionOptionLabel="+ Add New Customer"
                      onActionSelect={openCustomerModal}
                      defaultValue={
                        formData.account
                          ? { value: formData.account, label: formData.accountName }
                          : null
                      }
                      value={
                        formData.account
                          ? { value: formData.account, label: formData.accountName }
                          : null
                      }
                      acType={'3'}
                    />
                  </div>
                </div>
              </div>

              {/* Who recommended this sale, in the empty half beside the customer
                  box -- the customer never sees this screen, but whoever does is
                  standing at the counter with them, so it is read alongside the
                  name it belongs to.

                  ⚠️ NOTHING BUT THE SWITCH SHOWS: the referrer's name lives in
                  the popup and nowhere else on this screen, and the switch is
                  left uncaptioned too (owner's word) -- any word beside it would
                  give the thing away to whoever is reading over the shoulder.
                  It keeps a name for screen readers, which say nothing aloud.

                  ⚠️ IT ALWAYS OPENS THE POPUP, on or off. Flipping a switch to
                  take a reference off would erase last week's account with one
                  careless click and leave no sign it had gone. Taking one off is
                  a choice inside the popup, where it is said out loud.

                  ⚠️ Boxed to the theme's control height so it centres on the
                  customer box beside it -- the height is a theme setting, so no
                  fixed padding would line the two up on every theme. */}
              {showReference ? (
                <div className="flex h-[var(--control-height)] items-center">
                  <ToggleSwitch
                    label=""
                    ariaLabel="Reference"
                    checked={!!formData.referrer_id}
                    onChange={() => setShowReferrerModal(true)}
                  />
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="serviceCharge"
                value={formData.serviceCharge ?? ""}

                name="serviceCharge"
                placeholder="0"
                label={serviceList(42, settings?.serviceList)}
                className="py-1 text-right w-full"
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'tdsAmount')}
              />
              <InputElement
                id="tdsAmount"
                value={formData.tdsAmount ?? ""}
                name="tdsAmount"
                placeholder="0"
                label={serviceList(41, settings?.serviceList)}
                className="py-1 text-right w-full"
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'transportationAmt')}
              />
              <InputElement
                id="transportationAmt"
                value={formData.transportationAmt ?? ""}
                name="transportationAmt"
                placeholder="0"
                label={serviceList(198, settings?.serviceList)}
                className="py-1 text-right w-full"
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')}
              />

            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="discountAmt"
                value={formData.discountAmt ?? ""}
                name="discountAmt"
                placeholder="0"
                label={t('uiLabel.Discount Amount')}
                className="py-1 text-right w-full"
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'receivedAmt')}
              />
              <InputElement
                id="receivedAmt"
                value={formData.receivedAmt ?? ""}
                name="receivedAmt"
                placeholder="0"
                label={t('uiLabel.Received Amount')}
                // 17 is the Cash head. A cash sale is settled in full by
                // definition, so the box is shut and the effect above keeps it
                // on the payable. Trading and General disable theirs the same
                // way; Electronics, which this screen was copied from, does
                // not -- and that is the only reason it was missing here.
                disabled={Number(formData.account) === 17}
                className="py-1 text-right w-full"
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'notes')}
              />
              <InputElement
                id="notes"
                value={formData.notes ?? ""}
                name="notes"
                placeholder={t('uiLabel.Notes')}
                label={t('uiLabel.Notes')}
                className="py-1 w-full"
                list="sales-notes-suggestions"
                autoComplete="off"
                onChange={handleOnChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setTimeout(() => {
                      // `#products` -- the box is `product`, so this has been
                      // finding nothing and leaving the cursor in Notes.
                      const input = document.querySelector(
                        '#product',
                      ) as HTMLInputElement | null;
                      if (input) input.focus();
                      if (input) input.select();
                    }, 150);
                  }
                }}
              />
              <datalist id="sales-notes-suggestions">
                {noteSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            {/* The shop's own four figures, in one line at the lower left --
                read together, because they are the two papers the goods went
                out on and the counter's own two. The branch names them on its
                Invoice Setup; a name left blank falls back to the standard one.
                Neither reaches the ledger: the voucher posts on vr_date under
                vr_no as it always did. All four are optional -- Tiles and
                Sanitary's whole reason for this screen.

                ⚠️ Four to a row inside a half-width column is tight, so the row
                is bottom-aligned -- a name long enough to wrap would otherwise
                lift its own box out of line with the other three. */}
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

            {/* Where the stock leaves: on this invoice, or on a delivery.

                ⚠️ SHOWN ONLY WHEN THE BRANCH OFFERS IT. The branch's "Enable
                Deduct Stock on Delivery" switch gates the option; a disabled
                branch never sees it, and the invoice takes the stock at once as
                it always has. An invoice that was SAVED in delivery mode keeps
                its switch on view even if the branch was later turned off, so
                its mode is represented rather than silently cleared.

                ⚠️ LOCKED once a delivery has gone out. The invoice's stock mode
                is what the delivery's deduction rests on, so the toggle is shut
                here and the server refuses a change to it either way. */}
            {(Number(settings?.data?.branch?.deduct_stock_on_delivery) === 1 ||
              formData.invoice_deducts_stock === '0') && (
              <div className="mt-2">
                <FormToggleField
                  label={t('delivery.toggle.label')}
                  description={
                    formData.delivery_locked
                      ? t('delivery.toggle.locked')
                      : t('delivery.toggle.description')
                  }
                  checked={formData.invoice_deducts_stock === '0'}
                  disabled={formData.delivery_locked}
                  onChange={(checked) =>
                    setFormData((prev) => ({
                      ...prev,
                      invoice_deducts_stock: checked ? '0' : '1',
                    }))
                  }
                />
              </div>
            )}

          </div>

        </div>
        <div className="">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className={showWarehouse ? undefined : 'md:col-span-2'}>
                <label htmlFor="">{t('uiLabel.Select Product')}</label>
                {lockedOrder ? (
                <DropdownCommon
                  id="product"
                  name="product"
                  value={productData.product ? String(productData.product) : ''}
                  onChange={orderProductChange}
                  className="bg-transparent"
                  data={[
                    { id: '', name: t('invoiceUi.selectOrderProduct') },
                    ...lockedOrder.items
                      .filter(
                        (item) =>
                          Number(item.remaining_qty) > 0 ||
                          String(item.product_id) === String(productData.product),
                      )
                      .map((item) => ({
                        id: String(item.product_id),
                        name: `${item.product_name} (${item.remaining_qty} ${item.unit || ''})`,
                      })),
                  ]}
                />
                ) : (
                <ProductDropdown
                  id="product"
                  name="product"
                  onSelect={productSelectHandler}
                  // With the warehouse box hidden the next stop is Quantity.
                  onKeyDown={(e) => handleInputKeyDown(e, showWarehouse ? 'warehouse' : 'qty')}
                  defaultValue={
                    productData.product_name && productData.product
                      ? {
                        label: productData.product_name,
                        value: productData.product,
                      }
                      : null
                  }
                  value={
                    productData.product_name && productData.product
                      ? {
                        label: productData.product_name,
                        value: productData.product,
                      }
                      : null
                  }
                  className=''
                />
                )}
              </div>
              {showWarehouse ? (
                <div>
                  <label htmlFor="">{t('invoiceUi.selectWarehouse')}</label>
                  {warehouse.isLoading === true ? <Loader /> : ''}
                  <WarehouseDropdown
                    id="warehouse"
                    onChange={handleWarehouseChange}
                    className="w-full font-medium text-sm p-2"
                    warehouseDdl={warehouseDdlData}
                    defaultValue={productData?.warehouse || ''}
                  />
                </div>
              ) : null}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="block relative">
                <InputElement
                  id="qty"
                  value={productData.qty}
                  name="qty"
                  placeholder={t('uiLabel.Enter Quantity')}
                  label={t('uiLabel.Quantity')}
                  type="number"
                  className="py-1 w-full"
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
                  placeholder={t('uiLabel.Enter Price')}
                  label={t('uiLabel.Enter Price')}
                  disabled={Boolean(lockedOrder)}
                  description={lockedOrder ? t('invoiceUi.rateFixedByOrder') : undefined}
                  className="py-1 w-full"
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')}
                  suffix={lineTotal}
                />
              </div>
            </div>
            <div className="@container flex flex-wrap gap-x-1 gap-y-1">
              {isUpdating ? (
                <ButtonLoading
                  onClick={editProduct}
                  buttonLoading={buttonLoading}
                  label={t('uiLabel.Update')}
                  responsiveLabel="xl"
                  className="whitespace-nowrap text-center mr-0 py-1.5"
                  icon={<FiEdit2 className="text-lg mr-2" />}
                />
              ) : (
                <ButtonLoading
                  id="addProduct"
                  onClick={addProduct}
                  buttonLoading={buttonLoading}
                  label={t('uiLabel.Add New')}
                  responsiveLabel="xl"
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
                  buttonLoading={updateButtonLoading}
                  label={updateButtonLoading ? t('invoiceUi.updating') : t('uiLabel.Update')}
                  responsiveLabel="xl"
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiEdit className="text-lg mr-2" />}
                  disabled={updateButtonLoading}
                />
              ) : (
                <ButtonLoading
                  onClick={handleInvoiceSave}
                  buttonLoading={saveButtonLoading}
                  label={saveButtonLoading ? t('uiLabel.Saving...') : t('uiLabel.Save')}
                  responsiveLabel="xl"
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiSave className="text-lg mr-2" />}
                  disabled={saveButtonLoading}
                />
              )}

              <ButtonLoading
                onClick={resetProducts}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Reset')}
                responsiveLabel="xl"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiRefreshCcw className="text-lg mr-2" />}
              />
              <div className="flex shrink-0 ml-auto">
                <div className="mr-2">
                  <PrintRowsInput
                    id="perPage"
                    name="perPage"
                    // label={t('uiLabel.Rows')}
                    title={t('uiLabel.Rows per page')}
                    value={perPage.toString()}
                    onChange={handlePerPageChange}
                    type='text'
                    className="font-medium text-sm w-12!"
                  />
                </div>
                <div className="mr-2">
                  <PrintFontInput
                    id="fontSize"
                    name="fontSize"
                    // label={t('uiLabel.Font')}
                    title={t('uiLabel.Font Size')}
                    value={fontSize.toString()}
                    onChange={handleFontSizeChange}
                    type='text'
                    className="font-medium text-sm w-12!"
                  />
                </div>

                <PrintButton
                  onClick={() =>
                    handleVoucherPrint({
                      ...sales.data,
                      mtm_id: sales.data.id,
                    })
                  }
                  label={t('uiLabel.Print')}
                  responsiveLabel="xl"
                />
              </div>
            </div>

            {/* Read while the bill is being written, so it stands under the
                buttons rather than up beside the customer box.

                One term to a line, the answer under a rule:
                  Total Tk. = Previous Balance + Current Invoice − Discount −
                              Received Amount
                Written this way the sum can be followed term by term, which a
                single worked-out figure cannot be -- and a total that cannot be
                followed cannot be checked.

                ⚠️ EVERY TERM SHOWS, nought included. A line that comes and goes
                with its amount leaves the block a different height each time,
                and a term that has vanished is the one the desk most wants to
                see was counted.

                The answer is the running figure, not the bill's own: what the
                party owes once this bill and whatever was taken are counted in.
                A cash sale carries nothing in -- the cash head is not a party --
                so its received box is the whole bill and this lands on nought. */}
            <div className="ml-auto w-full max-w-xs text-sm font-semibold text-gray-800 dark:text-[rgb(var(--c-text))]">
              {(
                [
                  ['Previous Balance', previousBalance],
                  ['Current Invoice', billAmount],
                  ['Discount', discountAmount],
                  ['Received Amount', receivedAmount],
                ] as [string, number][]
              ).map(([label, amount]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span>{label}</span>
                  <span>{money(amount)}</span>
                </div>
              ))}
              <div className="my-1 border-t border-gray-400" />
              <div className="flex justify-between gap-4 text-base font-bold">
                <span>{t('uiLabel.Total Tk.')}</span>
                <span>{money(totalTkAmount)}</span>
              </div>
            </div>

          </div>
        </div>
      </div>
      <div className="mt-4 col-span-full overflow-x-auto">
        <table className="w-full text-sm text-left rtl:text-right text-gray-500 dark:text-gray-400">
          <thead className="text-xs text-gray-700 uppercase bg-[rgb(var(--c-table-head))] dark:text-gray-200">
            <tr className="bg-black-700">
              <th scope="col" className="px-2 py-2 text-center">
                {t('uiLabel.Sl. No.')}
              </th>
              <th scope="col" className="px-2 py-2">
                {t('uiLabel.Product Name')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('uiLabel.Quantity')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('uiLabel.Rate')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('uiLabel.Total')}
              </th>
              <th scope="col" className="px-2 py-2 text-center w-20">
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
                  <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-center">
                    {++index}
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))]">
                    {/* "CODE - NAME" when the product has a code, the bare name
                        when it has none -- the same shape the paper prints. */}
                    {row.product_code
                      ? `${row.product_code} - ${row.product_name}`
                      : row.product_name}
                    <LineMeasurementCell {...row} />
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right">
                    {lockedOrder && !formData.delivery_locked ? (
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.qty}
                        onChange={(e) => setLineQty(row.id, e.target.value)}
                        onFocus={(e) => {
                          qtyBeforeRef.current = Number(row.qty) || 0;
                          e.currentTarget.select();
                        }}
                        onBlur={() => commitLineQty(row)}
                        aria-label={t('invoiceUi.quantityFor', { product: row.product_name })}
                        title={t('invoiceUi.upToOnOrder', {
                          qty: orderItemFor(row.product)?.remaining_qty ?? 0,
                        })}
                        className={fieldClass('sm', `w-20 px-1! text-right ${FIELD_TRANSPARENT}`)}
                      />
                    ) : (
                      row.qty
                    )}{' '}
                    {row.unit}
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right">
                    {row.price}
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right">
                    {thousandSeparator(
                      parseFloat((row.price * row.qty).toFixed(2)))}
                  </td>
                  <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-center w-20">
                    <Button
                      onClick={() => {
                        if (formData.delivery_locked) {
                          toast.info(t('delivery.toggle.lineLocked'));
                          return;
                        }
                        handleDelete(row.id);
                      }}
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
              columnCount={6}
              qtyColumn={2}
              totalColumn={4}
            />
          </tfoot>
        </table>
      </div>

      {(sales?.data?.transaction || sales?.data?.vr_no) ? (
        <div className={`mt-3 col-span-full rounded-sm ${CARD} px-3 py-2`}>
          <VoucherAudit
            variant="footer"
            createdBy={createdByOf(sales?.data?.transaction ?? sales?.data)}
            createdAt={createdAtOf(sales?.data?.transaction ?? sales?.data)}
            approvedBy={(sales?.data?.transaction ?? sales?.data)?.approved_user?.name ?? (sales?.data?.transaction ?? sales?.data)?.approved_by ?? ''}
          />
        </div>
      ) : null}
      <div className="hidden">
        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
        />
      </div>
      <QuickCustomerModal
        isOpen={showCustomerModal}
        onClose={closeCustomerModal}
        initialName={customerDraftName}
        initialMobile={customerDraftContact.mobile}
        initialAddress={customerDraftContact.address}
        onCustomerSaved={({ id, name }) => {
          const isCashCustomer = Number(id) === 17;

          setQuotationCustomerOk(true);
          setShowQuotationCustomer(false);

          setIsReceivedAmtManuallyEdited(false);
          setFormData((prev) => ({
            ...prev,
            account: id,
            accountName: name,
            // Same rule as picking a customer from the dropdown: kept for
            // cash (the effect forces it), cleared for anyone else.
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
          if (pending?.isUpdate) sendUpdate(pending.payload, true);
          else if (pending) sendInvoice(pending.payload, true);
        }}
      />


      
      {quotation.data ? (
        <QuotationCustomerConfirm
          isOpen={showQuotationCustomer}
          quotation={quotation.data}
          onClose={() => setShowQuotationCustomer(false)}
          onPick={(customer) => {
            customerAccountHandler({ value: customer.id, label: customer.name });
            setShowQuotationCustomer(false);
          }}
          onAddNew={() => {
            const prospect = quotation.data?.prospect;
            setCustomerDraftName(prospect?.name || '');
            setCustomerDraftContact({
              mobile: prospect?.mobile || '',
              address: prospect?.address || '',
            });
            setShowCustomerModal(true);
          }}
        />
      ) : null}

      <ReferrerPickerModal
        isOpen={showReferrerModal}
        onClose={() => setShowReferrerModal(false)}
        selectedId={formData.referrer_id}
        onPick={(referrerId) => setFormData((prev) => ({ ...prev, referrer_id: referrerId }))}
      />
    </>
  );
};
export default TilesBusinessSales;
