import { useTranslation } from 'react-i18next';
import { CARD } from '../../../../theme/surfaceStyles';
import React, { useEffect, useRef, useState } from 'react';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import InputElement from '../../../utils/fields/InputElement';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { toast } from 'react-toastify';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { useDispatch, useSelector } from 'react-redux';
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
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage';
import { validateForm } from '../../../utils/utils-functions/validationUtils';
import InputOnly from '../../../utils/fields/InputOnly';
import { handleInputKeyDown } from '../../../utils/utils-functions/handleKeyDown';
import LineMeasurementCell, {
  measurementFromDetail,
} from '../../../utils/utils-functions/LineMeasurement';
import { hasPermission } from '../../../utils/permissionChecker';
import {
  generalSalesEdit,
  generalSalesStore,
  generalSalesUpdate,
} from './generalSalesSlice';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { SalesType } from '../../../../common/dropdownData';
import QuickCustomerModal from './QuickCustomerModal';
import httpService from '../../../services/httpService';
import { API_TRADING_SALES_SUGGESTIONS_URL } from '../../../services/apiRoutes';
import SalesBalanceSummary, {
  usePreviousBalance,
} from '../../../utils/components/SalesBalanceSummary';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import { getSalesTypeForVoucher } from '../../../utils/utils-functions/voucherEditNavigation';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { useVoucherPrint } from '../../vouchers';
import StockShortageModal, {
  StockShortage,
} from '../../../utils/components/StockShortageModal';
import { useNavigate } from 'react-router-dom';

interface Product {
  id: number;
  product: number;
  product_name: string;
  /** Shown in front of the name on the row, blank when the product has no
      code -- same shape the paper prints. */
  product_code?: string;
  unit: string;
  qty: number;
  price: number;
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

const GeneralBusinessSales = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const sales = useSelector((s: any) => s.generalSales);
  const settings = useSelector((s: any) => s.settings);
  const dispatch = useDispatch();
  const [buttonLoading, setButtonLoading] = useState(false);
  // A save or update on its way: the button locks and Enter is ignored.
  const [saving, setSaving] = useState(false);
  // The invoice waiting on an answer, held with the question so Continue can
  // send exactly what was refused rather than whatever the form holds by then.
  const [stockWarning, setStockWarning] = useState<(StockShortage & { payload: any }) | null>(null);
  const [warehouseDdlData, setWarehouseDdlData] = useState<any[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [unit, setUnit] = useState<string | null>(null); // Define state with type
  const [search, setSearch] = useState(''); // State to store the search value
  const [productData, setProductData] = useState<any>({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateId, setUpdateId] = useState<any>(null);
  const [isInvoiceUpdate, setIsInvoiceUpdate] = useState(false);
  const [isUpdateButton, setIsUpdateButton] = useState(false);
  const [salesType, setSalesType] = useState('1');
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState('');
  const [isReceivedAmtManuallyEdited, setIsReceivedAmtManuallyEdited] = useState(false);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);

  const [permissions, setPermissions] = useState<any>([]);

  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

  useEffect(() => {
    // dispatch(userCurrentBranch());
    dispatch(getDdlWarehouse());
    setPermissions(settings.data.permissions);
  }, []);

  interface FormData {
    mtmId: string;
    account: string;
    accountName: string;
    receivedAmt: string;
    discountAmt: string | number;
    vehicleNumber: string;
    notes: string;
    currentProduct: { index?: number } | null; // Initialize `currentProduct` with optional index
    searchInvoice: string;
    products: Product[];
  }

  const initialFormData = {
    mtmId: '',
    account: '',
    accountName: '',
    receivedAmt: '',
    discountAmt: '',
    vehicleNumber: '',
    notes: '',
    currentProduct: null, // Initialize `currentProduct` as null
    searchInvoice: '',
    products: [],
  };

  const [formData, setFormData] = useState<FormData>(initialFormData);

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

  const customerAccountHandler = (option: any) => {
    const key = 'account'; // Set the desired key dynamically
    const accountName = 'accountName'; // Set the desired key dynamically
    const isCashCustomer = Number(option?.value) === 17;
    setIsReceivedAmtManuallyEdited(false);
    setFormData({
      ...formData,
      [key]: option.value,
      [accountName]: option.label,
      receivedAmt: isCashCustomer ? formData.receivedAmt : '',
    });
  };

  const openCustomerModal = (typedName = '') => {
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

    setProductData({
      ...productData,
      [key]: option.value,
      [accountName]: option.label,
      // The code the picker carried down with the name, so the row can read
      // "GI-106 - 2 Tangki Nipple" the way the paper does.
      product_code: option.code || '',
      [unit]: option.label_5,
      // The dropdown carries the sales price (label_4) beside the name, as the
      // other sales invoices read it. `|| ''` because Number(null) is 0, and a
      // product with no price yet should leave the box empty, not read 0.
      [price]: Number(option?.label_4) || '',
      // The product's current measurement/package values, shown under the name
      // on a line before it is saved; the API snapshots them when it is.
      measurement: option.measurement ?? null,
      measurement_unit: option.measurement_unit ?? null,
      package_size: option.package_size ?? null,
      package_unit: option.package_unit ?? null,
    });
  };

  const resetProducts = () => {
    setFormData(initialFormData); // Reset to the initial state
    setIsUpdateButton(false);
    setIsReceivedAmtManuallyEdited(false);
    isUpdating && setIsUpdating(false);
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
      generalSalesEdit({ invoiceNo, salesType: resolvedSalesType }, (message: string) => {
        if (message) {
          toast.error(message);
        }
      }),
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

  const totalAmount = formData.products.reduce(
    (sum, row) => sum + Number(row.qty) * Number(row.price),
    0,
  );



  console.log('====================================');
  console.log("sales", sales);
  console.log('====================================');


  useEffect(() => {
    if (!sales?.data?.transaction) {
      setStartDate(null);
      return;
    }

    const transaction = sales.data.transaction;
    const salesMaster = transaction.sales_master;

    if (salesMaster?.transact_date) {
      const parsedDate = new Date(salesMaster.transact_date);
      setStartDate(!isNaN(parsedDate.getTime()) ? parsedDate : null);
    } else {
      setStartDate(null);
    }

    const products: Product[] =
      salesMaster?.details?.map((detail: any) => ({
        id: detail.id,
        product: detail.product?.id || detail.product_id || 0,
        product_name: detail.product?.name || '',
        product_code: detail.product?.code || '',
        unit: detail.product?.unit?.name || '',
        qty: Number(detail.quantity) || 0,
        price: Number(detail.sales_price) || 0,
        bag: detail.bag || '',
        warehouse: detail.godown_id ? detail.godown_id.toString() : '',
        variance: detail.weight_variance || '',
        variance_type: detail.variance_type || '',
        ...measurementFromDetail(detail),
      })) || [];

    let accountName = '-';
    if (transaction?.acc_transaction_master?.length > 0) {
      for (const trxMaster of transaction.acc_transaction_master) {
        for (const detail of trxMaster.acc_transaction_details || []) {
          if (detail.coa_l4?.id === salesMaster?.customer_id) {
            accountName = detail.coa_l4.name;
            break;
          }
        }
        if (accountName !== '-') break;
      }
    }

    setFormData((prevState) => ({
      ...prevState,
      mtmId: sales.data.mtmId || '',
      account: salesMaster?.customer_id?.toString() || '',
      accountName,
      receivedAmt: Number(salesMaster?.netpayment) ? String(salesMaster.netpayment) : '',
      discountAmt: parseFloat(salesMaster?.discount || '0') || '',
      vehicleNumber: salesMaster?.vehicle_no || '',
      notes: salesMaster?.notes || '',
      products,
    }));
    setIsReceivedAmtManuallyEdited(false);
  }, [sales?.data?.transaction, sales?.data?.mtmId]);

  // A saved bill is part of the party's balance, so a new voucher number
  // refreshes the Previous Balance line.
  const previousBalance = usePreviousBalance(
    formData.account,
    formData.mtmId,
    sales?.data?.vr_no,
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
  };

  const editProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) return;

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
      measurement: productData.measurement ?? null,
      measurement_unit: productData.measurement_unit ?? null,
      package_size: productData.package_size ?? null,
      package_unit: productData.package_unit ?? null,
      measurement_qty: productData.measurement_qty ?? null,
      packaging_text: productData.packaging_text ?? '',
    };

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
    setProductData((prevState: any) => ({
      ...prevState,
      [name]: value,
    }));
  };

  useEffect(() => {
    const voucherNo = sales?.data?.vr_no || '';
    if (voucherNo !== '') {
      toast.success(t('invoiceUi.voucherNo', { voucherNo }));
      setFormData((prevState) => ({
        ...prevState, // Spread the previous state to retain all other properties
        products: [], // Reset only the `products` array
      }));
    }
  }, [sales?.data?.vr_no]);

  useEffect(() => {
    // Only a finished update clears the lines: the flag also drops back to
    // false when the next save starts, and that must not empty the form.
    if (!sales.isUpdated) return;
    setFormData((prevState) => ({
      ...prevState, // Spread the previous state to retain all other properties
      products: [], // Reset only the `products` array
    }));
  }, [sales.isUpdated]);

  /** An untouched amount box is empty on screen; the server is sent a nought. */
  const amountPayload = () => ({
    receivedAmt: formData.receivedAmt || '0',
    discountAmt: formData.discountAmt || 0,
  });

  const handleSalesInvoiceSave = async () => {
    if (saving) return;
    const validationMessages = validateForm(formData, invoiceMessage);
    if (validationMessages) {
      toast.info(validationMessages);
      return;
    }
    if (formData.products.length == 0) {
      toast.info(t('invoiceUi.addSomeProducts'));
      return;
    }

    sendInvoice({ ...formData, ...amountPayload() });
  };

  /**
   * The save itself, kept apart from the validation so the shortage question
   * can send the very same invoice a second time -- with allow_negative -- once
   * the operator has said to go on.
   */
  const sendInvoice = (payload: any, allowNegative = false) => {
    const finalPayload = allowNegative ? { ...payload, allow_negative: true } : payload;
    setSaving(true);

    try {
      dispatch(
        generalSalesStore(finalPayload, function (message: string, success: boolean, response?: any) {
          setSaving(false);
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
            return;
          }

          // A saved invoice announces itself through the voucher number effect
          // below, so only a real failure is worth a toast here.
          if (message && !success) {
            toast.error(message);
          }
        }),
      );
    } catch (error) {
      toast.error(t('invoiceUi.invoiceSaveFailed'));
      setSaving(false);
    }
  };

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
    if (saving) return;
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

    // Save Invoice Update
    setSaving(true);
    dispatch(
      generalSalesUpdate({ ...formData, ...amountPayload() }, function (message, ok) {
        setSaving(false);
        // A refused update keeps the edit, and the Update button, on screen.
        if (!ok) {
          toast.error(message || t('invoiceUi.updateFailed'));
          return;
        }
        if (message) {
          toast.info(message);
        }
        setIsUpdateButton(false);
        setIsUpdating(false);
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

    // Populate the form with product details for editing
    setFormData((prevState) => ({
      ...prevState,
      currentProduct: { ...product, index: productIndex }, // Store index to identify the product during save
    }));

    //setWarehouseDdlData(productData.warehouse);
    setProductData(product);
    setIsUpdating(true);
    setUpdateId(productIndex);
  };

  const handlePurchaseOrderReset = () => {
    setFormData((prevState) => ({
      ...prevState,
      purchaseOrderNumber: '', // Clear this field
      purchaseOrderText: '', // Clear this field
    }));
  };
  const handleSalesOrderReset = () => {
    setFormData((prevState) => ({
      ...prevState,
      salesOrderNumber: '', // Clear this field
      salesOrderText: '', // Clear this field
    }));
  };

  useEffect(() => {
    const total = formData.products.reduce((acc, product) => {
      const qty = parseFloat(product.qty?.toString() || '0') || 0;
      const price = parseFloat(product.price?.toString() || '0') || 0;
      return acc + qty * price;
    }, 0);

    const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
    const isCashCustomer = Number(formData.account) === 17;
    // Nothing to pay yet: the box stays empty and shows its placeholder.
    const cashReceivedAmt = total > discount ? (total - discount).toFixed(2) : '';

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
    }
  }, [
    formData.account,
    formData.products,
    formData.discountAmt,
    formData.receivedAmt,
    isReceivedAmtManuallyEdited,
  ]);

  const handleSalesType = (e: any) => {
    setSalesType(e.target.value);
  };

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Sales Invoice')} screen="sales.general"  helpTopic="sales-general" />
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
                      onSelect={customerAccountHandler}
                      actionOptionLabel="+ Add New Customer"
                      onActionSelect={openCustomerModal}
                      defaultValue={
                        formData.account
                          ? {
                            value: formData.account,
                            label: formData.accountName,
                          }
                          : null
                      }
                      value={
                        formData.account
                          ? {
                            value: formData.account,
                            label: formData.accountName,
                          }
                          : null
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setTimeout(() => {
                            const input = document.querySelector(
                              '#vehicleNumber',
                            ) as HTMLInputElement | null;
                            if (input) input.focus();
                            if (input) input.select();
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
                className={'py-1.5 '}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'receivedAmt')}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="receivedAmt"
                value={formData.receivedAmt}
                name="receivedAmt"
                placeholder="0"
                disabled={Number(formData.account) === 17}
                label={t('uiLabel.Received Amount')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')} // Pass the next field's ID
              />
              <InputElement
                id="discountAmt"
                value={formData.discountAmt.toString()}
                name="discountAmt"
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
          </div>
          <SalesBalanceSummary
            previousBalance={previousBalance}
            billAmount={totalAmount}
            discount={Number(formData.discountAmt) || 0}
            received={Number(formData.receivedAmt) || 0}
          />
        </div>
        <div className="">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label htmlFor="">{t('uiLabel.Select Product')}</label>
                <ProductDropdown
                  id="product"
                  name="product"
                  onSelect={productSelectHandler}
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
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      // Delay to allow react-select to complete selection
                      setTimeout(() => {
                        const input = document.querySelector(
                          '#qty',
                        ) as HTMLInputElement | null;
                        if (input) input.focus();
                        if (input) input.select();
                      }, 150);
                    }
                  }}
                />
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="block relative">
                <InputElement
                  id="qty"
                  value={productData.qty}
                  name="qty"
                  placeholder={t('uiLabel.Enter Quantity')}
                  label={t('uiLabel.Enter Quantity')}
                  type="number"
                  className={'py-1 '}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'price')}
                  suffix={unit}
                />
              </div>
              <InputElement
                id="price"
                value={productData.price}
                name="price"
                type="number"
                placeholder={t('uiLabel.Enter Price')}
                label={t('uiLabel.Enter Price')}
                className={'py-1'}
                onChange={handleProductChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')}
              />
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
                  className="whitespace-nowrap text-center mr-0"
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
                  buttonLoading={saving}
                  label={t('uiLabel.Update')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiEdit className="text-lg mr-2 h-8" />}
                />
              ) : (
                <ButtonLoading
                  onClick={handleSalesInvoiceSave}
                  buttonLoading={saving}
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
                  <FiRefreshCcw className="text-white text-lg mr-2  h-8" />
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
                    {thousandSeparator(row.qty)} {row.unit}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {thousandSeparator(row.price)}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {thousandSeparator(row.price * row.qty)}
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
        onCancel={() => setStockWarning(null)}
        onContinue={() => {
          const pending = stockWarning;
          setStockWarning(null);
          if (pending) sendInvoice(pending.payload, true);
        }}
      />
    </>
  );
};

export default GeneralBusinessSales;
