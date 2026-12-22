import { CARD } from '../../../../theme/surfaceStyles';
import branchMoney from '../../../utils/utils-functions/branchMoney';
import { FIELD_TEXTAREA } from '../../../../theme/fieldStyles';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle.tsx';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline.tsx';
import InputElement from '../../../utils/fields/InputElement.tsx';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons.tsx';
import { toast } from 'react-toastify';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown.tsx';
import { useDispatch, useSelector } from 'react-redux';
import { userCurrentBranch } from '../../branch/branchSlice.tsx';
import { getDdlWarehouse } from '../../warehouse/ddlWarehouseSlider.tsx';
import WarehouseDropdown from '../../../utils/utils-functions/WarehouseDropdown.tsx';
import Loader from '../../../../common/Loader/index.tsx';
import InputDatePicker from '../../../utils/fields/DatePicker.tsx';
import {
  FiEdit,
  FiEdit2,
  FiHome,
  FiPlus,
  FiRefreshCcw,
  FiSave,
  FiSearch,
  FiTrash2,
} from 'react-icons/fi';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator.tsx';
import ProductTotalsRow from '../../../utils/utils-functions/ProductTotalsRow';
import dayjs from 'dayjs';
import { validateForm } from '../../../utils/utils-functions/validationUtils.ts';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage.ts';
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler.ts';
import InputOnly from '../../../utils/fields/InputOnly.tsx';
import { handleInputKeyDown } from '../../../utils/utils-functions/handleKeyDown.tsx';
import { hasPermission } from '../../../utils/permissionChecker.tsx';
import { electronicsPurchaseEdit, electronicsPurchaseStore, electronicsPurchaseUpdate } from './electronicsPurchaseSlice.tsx';
import useCtrlS from '../../../utils/hooks/useCtrlS.ts';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon.tsx';
import { PurchaseType } from '../../../../common/dropdownData.tsx';
import QuickCustomerModal from '../sales/QuickCustomerModal';
import httpService from '../../../services/httpService';
import { API_TRADING_PURCHASE_SUGGESTIONS_URL } from '../../../services/apiRoutes';
import SalesBalanceSummary, {
  usePreviousBalance,
} from '../../../utils/components/SalesBalanceSummary';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import { getPurchaseTypeForVoucher } from '../../../utils/utils-functions/voucherEditNavigation';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { Textarea } from '../../../utils/fields/FormControls';
import { useNavigate } from 'react-router-dom';

interface Product {
  id: number;
  product: number;
  product_name: string;
  /** Shown in front of the name on the row, blank when the product has no
      code -- same shape the paper prints. */
  product_code?: string;
  serial_no: string;
  unit: string;
  qty: string;
  price: string;
  warehouse: string;
}

type PurchaseSuggestionField = 'notes';

const normalizeSuggestionItems = (items: any) =>
  Array.isArray(items)
    ? items
      .map((item: any) => String(item ?? '').trim())
      .filter(
        (item: string, index: number, arr: string[]) =>
          item && arr.indexOf(item) === index,
      )
    : [];

const ElectronicsBusinessPurchase = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const purchase = useSelector((s: any) => s.electronicsPurchase);
  const settings = useSelector((s: any) => s.settings);
  const dispatch = useDispatch<any>();
  const [buttonLoading, setButtonLoading] = useState(false);
  const [warehouseDdlData, setWarehouseDdlData] = useState<any[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [unit, setUnit] = useState<string | null>(null); // Define state with type
  const [search, setSearch] = useState(''); // State to store the search value
  const [productData, setProductData] = useState<any>({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateId, setUpdateId] = useState<any>(null);
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [isUpdateButton, setIsUpdateButton] = useState(false);
  const [isInvoiceUpdate, setIsInvoiceUpdate] = useState(false);
  const [isResetOrder, setIsResetOrder] = useState(true); // State to store the search value
  const [permissions, setPermissions] = useState<any>([]);
  const [lineTotal, setLineTotal] = useState<number>(0);
  const [purchaseType, setPurchaseType] = useState('2'); // Define state with type
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState('');
  const [isPaymentAmtManuallyEdited, setIsPaymentAmtManuallyEdited] = useState(false);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);

  useEffect(() => {
    dispatch(userCurrentBranch());
    dispatch(getDdlWarehouse());
    setPermissions(settings.data.permissions);
  }, []);

  interface FormData {
    mtmId: string;
    account: string;
    accountName: string;
    invoice_no: string;
    invoice_date: string;
    paymentAmt: string;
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
    invoice_no: '',
    invoice_date: '',
    paymentAmt: '',
    discountAmt: '',
    vehicleNumber: '',
    notes: '',
    currentProduct: null, // Initialize `currentProduct` as null
    searchInvoice: '',
    products: [],
  };

  const [formData, setFormData] = useState<FormData>({
    mtmId: '',
    account: '',
    accountName: '',
    invoice_no: '',
    invoice_date: '',
    paymentAmt: '',
    discountAmt: '',
    vehicleNumber: '',
    notes: '',
    currentProduct: null, // Initialize `currentProduct` as null
    searchInvoice: '',
    products: [],
  });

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
        const response = await httpService.get(
          API_TRADING_PURCHASE_SUGGESTIONS_URL,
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

  const supplierAccountHandler = (option: any) => {
    const key = 'account'; // Set the desired key dynamically
    const accountName = 'accountName'; // Set the desired key dynamically
    const isCashSupplier = Number(option?.value) === 17;
    setIsPaymentAmtManuallyEdited(false);
    setFormData({
      ...formData,
      [key]: option.value,
      [accountName]: option.label,
      paymentAmt: isCashSupplier ? formData.paymentAmt : '',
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
      product_code: option.code || '',
      [unit]: option.label_5,
      [price]: Number(option.label_3),
    });

    // After setting product data, recalculate line total
    const qty = parseFloat(productData.qty) || 0;
    const priceValue = Number(option.label_3) || 0;
    const newLineTotal = qty * priceValue;

    // Update the lineTotal state with the new value
    setLineTotal(newLineTotal);
  };

  const resetProducts = () => {
    setFormData(initialFormData); // Reset to the initial state
  };

  // const searchInvoice = () => {
  //   if (!search) {
  //     toast.info(t('invoiceUi.enterAnInvoiceNumber'));
  //     return;
  //   }
  //   dispatch(
  //     electronicsPurchaseEdit({ invoiceNo: search, purchaseType: purchaseType }, (message: string) => {
  //       if (message) {
  //         toast.error(message);
  //       }
  //     }),
  //   );
  //   setFormData({ ...formData, searchInvoice: search }); // Update the state with the search value
  //   setIsInvoiceUpdate(true);
  // };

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
      electronicsPurchaseEdit(
        { invoiceNo, purchaseType: resolvedPurchaseType },
        (message: string) => {
          if (message) {
            toast.info(message);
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
  useEffect(() => {
    const trx = purchase?.data?.transaction;
    if (!trx) {
      setFormData(initialFormData);
      return;
    }

    // 1) products mapping (Electronics fields)
    const products = (trx.purchase_master?.details || []).map((detail: any) => ({
      id: detail.id,
      product: detail.product?.id,
      product_name: detail.product?.name,
      product_code: detail.product?.code || '',
      serial_no: detail.serial_no || '',
      unit: detail.product?.unit?.name || '',
      qty: detail.quantity ?? 0,
      price: detail.purchase_price ?? 0,
      warehouse: detail.godown_id ? detail.godown_id.toString() : '',
    }));

    // 2) accountName বের করা (supplier name)
    let accountName = '-';
    const supplierId = trx.purchase_master?.supplier_id;

    if (trx.acc_transaction_master?.length) {
      for (const m of trx.acc_transaction_master) {
        for (const d of m.acc_transaction_details || []) {
          if (d.coa_l4?.id === supplierId) {
            accountName = d.coa_l4?.name;
            break;
          }
        }
        if (accountName !== '-') break;
      }
    }

    // 3) invoice date => DatePicker state
    const invDate = trx.purchase_master?.invoice_date;
    if (invDate) {
      const parsed = new Date(invDate);
      setStartDate(!isNaN(parsed.getTime()) ? parsed : null);
    } else {
      setStartDate(null);
    }

    // 4) formData fill
    setFormData((prev) => ({
      ...prev,
      mtmId: purchase?.data?.mtmId?.toString() || '',
      account: supplierId ? supplierId.toString() : '',
      accountName: accountName,
      vehicleNumber: trx.purchase_master?.vehicle_no || '',
      invoice_no: trx.purchase_master?.invoice_no || '',
      invoice_date: trx.purchase_master?.invoice_date || '',
      paymentAmt: trx.purchase_master?.netpayment?.toString() || '',
      discountAmt: Number(trx.purchase_master?.discount) || '',
      notes: trx.purchase_master?.notes || '',
      products: products,
    }));
    setIsPaymentAmtManuallyEdited(false);

    toast.success(t('invoiceUi.invoiceLoaded'));
  }, [purchase?.data?.transaction]);


  const addProduct = () => {
    const isValid = validateProductData(productData);
    if (!isValid) return;

    // Generate a unique ID for the product
    const newProduct: Product = {
      ...productData,
      id: Date.now(), // Use timestamp as a unique ID
      product: productData.product || 0,
      product_name: productData.product_name || '',
      serial_no: productData.serial_no || '',
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: productData.price || '',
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
      serial_no: productData.serial_no || '',
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: productData.price || '',
      warehouse: productData.warehouse || '',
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

  useEffect(() => {
    const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
    const isCashSupplier = Number(formData.account) === 17;
    const cashPaymentAmt = totalAmount > discount ? (totalAmount - discount).toFixed(2) : '';
    // Nothing paid leaves the box empty, its placeholder showing the 0.
    const existingNetPayment = Number(purchase?.data?.transaction?.purchase_master?.netpayment) ? String(purchase?.data?.transaction?.purchase_master?.netpayment) : '';

    if (isCashSupplier) {
      if (formData.paymentAmt !== cashPaymentAmt) {
        setFormData((prevState) => ({
          ...prevState,
          paymentAmt: cashPaymentAmt,
        }));
      }
      if (isPaymentAmtManuallyEdited) {
        setIsPaymentAmtManuallyEdited(false);
      }
    } else if (!isPaymentAmtManuallyEdited) {
      const nextPaymentAmt = formData.mtmId ? existingNetPayment : '';
      if (formData.paymentAmt !== nextPaymentAmt) {
        setFormData((prevState) => ({
          ...prevState,
          paymentAmt: nextPaymentAmt,
        }));
      }
    }
  }, [
    formData.account,
    formData.discountAmt,
    formData.mtmId,
    formData.paymentAmt,
    totalAmount,
    isPaymentAmtManuallyEdited,
    purchase?.data?.transaction,
  ]);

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

  const handleProductSerialNumberChange = (e) => {
    const { name, value } = e.target;
    const updatedProduct = { ...productData, [name]: value };

    if (name === 'serial_no') {
      const barcodes = value.trim().split(/\s+/).filter(Boolean);
      updatedProduct.qty = barcodes.length;
    }

    setProductData(updatedProduct);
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

  const handleProductChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const newValue = value ? parseFloat(value) : 0;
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
      setLineTotal(newLineTotal); // Update lineTotal state here
      return updatedProductData;
    });
  };

  useEffect(() => {
    const voucherNo = purchase?.data?.vr_no || '';
    // isUpdated drops to false the moment the next save starts, with the last
    // voucher still in the slice -- that is not a new voucher, so wait it out.
    if (voucherNo !== '' && !purchase?.isLoading) {
      // toast.success(`Voucher No.: ${voucherNo}`);
      setFormData((prevState) => ({
        ...prevState, // Spread the previous state to retain all other properties
        products: [], // Reset only the `products` array
      }));
    }
  }, [purchase?.data?.vr_no, purchase?.isUpdated]);

  // useEffect(() => {
  //   setFormData((prevState) => ({
  //     ...prevState, // Spread the previous state to retain all other properties
  //     products: [], // Reset only the `products` array
  //   }));
  // }, [purchase.isUpdated]);

  /** An untouched amount box is empty on screen; the server is sent a nought. */
  const amountPayload = () => ({
    paymentAmt: formData.paymentAmt || '0',
    discountAmt: formData.discountAmt || 0,
  });

  const handlePurchaseInvoiceSave = async () => {
    // Enter and Ctrl+S reach this too, so a save in flight is refused here.
    if (saveButtonLoading) return;
    setSaveButtonLoading(true);
    // Check Required fields are not empty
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

    dispatch(
      electronicsPurchaseStore({ ...formData, ...amountPayload() }, function (message, success) {
        // A refusal keeps the whole invoice on screen; only the toast differs.
        if (message) {
          if (success) toast.success(message);
          else toast.error(message);
        }
        setSaveButtonLoading(false);
      }),
    );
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

    // Save Invoice
    setButtonLoading(true);
    dispatch(
      electronicsPurchaseUpdate({ ...formData, ...amountPayload() }, function (message, saved) {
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
    setIsUpdating(false);
  };

  const handleStartDate = (e: any) => {
    const startD = dayjs(e).format('YYYY-MM-DD'); // Adjust format as needed
    const key = 'invoice_date'; // Set the desired key dynamically
    setFormData({ ...formData, [key]: startD });
  };

  const handleWarehouseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setProductData((prev: any) => ({ ...prev, warehouse: e.target.value }));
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

  useEffect(() => {
    if (productData.qty) {
      const qty = parseFloat(productData.qty) || 0;
      const price = parseFloat(productData.price) || 0;
      setLineTotal(qty * price);
    }
  }, [productData.qty]);

  const handlePurchaseType = (e: any) => {
    setPurchaseType(e.target.value);
  };

  useCtrlS(purchase.isEdit ? () => {} : handlePurchaseInvoiceSave);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Purchase Invoice')} screen="purchase.electronics"  helpTopic="purchase-electronics" />
      </div>
      <div className="text-center font-bold">
        {/* <span className="block text-red-500">(Not Ready)</span> */}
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
                <div className="min-w-0">
                  <DdlMultiline
                    onSelect={supplierAccountHandler}
                    placeholder={t('uiLabel.Select Supplier')}
                    actionOptionLabel="+ Add New Supplier"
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
                    onKeyDown={(e) =>
                      handleInputKeyDown(e, 'purchaseOrderNumber')
                    }
                    acType={'3'}
                  />
                </div>
              </div>
              <InputElement
 id="notes"
 value={formData.notes}
 name="notes"
 placeholder={t('uiLabel.Notes')}
 label={t('uiLabel.Notes')}
 className={'py-1 '}
 list="purchase-notes-suggestions"
 autoComplete="off"
 onChange={handleOnChange}
 onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setTimeout(() => {
                      const productInput = document.querySelector('#product');
                      if (productInput instanceof HTMLElement) {
                        productInput.focus();
                      } else {
                        console.warn('Product input not found');
                      }
                    }, 100);
                  }
                }}
              />
              <datalist id="purchase-notes-suggestions">
                {noteSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="invoice_no"
                value={formData.invoice_no}
                name="invoice_no"
                placeholder={t('uiLabel.Invoice Number')}
                label={t('uiLabel.Invoice Number')}
                className={'py-1'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'invoice_date')} // Pass the next field's ID
              />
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
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'paymentAmt')} // Pass the next field's ID
              />
              
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="discountAmt"
                value={formData.discountAmt?.toString() ?? ''}
                name="discountAmt"
                placeholder="0"
                label={t('uiLabel.Discount Amount')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'notes')} // Dynamically pass the next element's ID
              />
              <InputElement
                id="paymentAmt"
                value={formData.paymentAmt}
                name="paymentAmt"
                placeholder="0"
                disabled={Number(formData.account) === 17}
                label={t('uiLabel.Payment Amount')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')} // Pass the next field's ID
              />
              <div className="col-span-full">
                <SalesBalanceSummary
                  kind="purchase"
                  previousBalance={previousBalance}
                  billAmount={totalAmount}
                  discount={Number(formData.discountAmt) || 0}
                  received={Number(formData.paymentAmt) || 0}
                />
              </div>
            </div>
          </div>
        </div>
        <div className="">
          <div className="grid grid-cols-1 gap-y-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('uiLabel.Select Product')}
                </label>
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
                  onKeyDown={(e) => handleInputKeyDown(e, 'warehouse')} // Pass the next field's ID
                  className=''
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
            <div className="grid grid-cols-1">
              <div className="block relative">
                <label
                  htmlFor="serial_no"
                  className="block text-sm font-medium text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] mb-1"
                >
                  {t('uiLabel.Enter Serial Number')}
                </label>
                <Textarea
 id="serial_no"
 name="serial_no"
 placeholder={t('uiLabel.Enter Serial Number')}
 className={`w-full px-3 py-1 ${FIELD_TEXTAREA}`}
 value={productData.serial_no}
 onChange={handleProductSerialNumberChange}
 rows={1}
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="block relative">
              <InputElement
                id="qty"
                value={productData.qty}
                name="qty"
                placeholder={t('uiLabel.Enter Quantity')}
                label={t('uiLabel.Quantity')}
                className={'py-1'}
                type="number"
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
                placeholder={t('uiLabel.Enter Price')}
                label={t('uiLabel.Price')}
                className={'py-1'}
                type="number"
                onChange={handleProductChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')} // Pass the next field's ID
                suffix={lineTotal}
              />
            </div>
            <div></div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-1 gap-y-1">
            {isUpdating ? (
              <ButtonLoading
                onClick={editProduct}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Update')}
                className="whitespace-nowrap text-center mr-0 py-1.5"
                icon={<FiEdit2 className="text-lg mr-2" />}
              />
            ) : (
              <ButtonLoading
                id="addProduct"
                onClick={addProduct}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Add New')}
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
            {purchase.isEdit ? (
              <ButtonLoading
                onClick={handleInvoiceUpdate}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Update')}
                className="whitespace-nowrap text-center mr-0 py-1.5"
                icon={<FiEdit className="text-lg mr-2" />}
              />
            ) : (
              <ButtonLoading
                onClick={handlePurchaseInvoiceSave}
                buttonLoading={saveButtonLoading}
                label={t('uiLabel.Save')}
                className="whitespace-nowrap text-center mr-0 py-1.5"
                icon={<FiSave className="text-lg mr-2" />}
                disabled={saveButtonLoading}
              />
            )}

            <ButtonLoading
              onClick={resetProducts}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Reset')}
              className="whitespace-nowrap text-center mr-0 py-1.5"
              icon={<FiRefreshCcw className="text-lg mr-2" />}
            />
            <ButtonLoading
              onClick={() => navigate('/dashboard')}
              buttonLoading={false}
              label={t('uiLabel.Home')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiHome className="text-lg mr-2" />}
            />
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
                    {thousandSeparator(Number(row.qty))} {row.unit}
                  </td>
                  <td
                    className={`px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right `}
                  >
                    {thousandSeparator(Number(row.price))}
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
              columnCount={6}
              qtyColumn={2}
              totalColumn={4}
            />
          </tfoot>
        </table>
      </div>
      {(purchase?.data?.transaction || purchase?.data?.vr_no) ? (
        <div className={`mt-3 col-span-full rounded-sm ${CARD} px-3 py-2`}>
          <VoucherAudit
            variant="footer"
            createdBy={createdByOf(purchase?.data?.transaction ?? purchase?.data)}
            createdAt={createdAtOf(purchase?.data?.transaction ?? purchase?.data)}
            approvedBy={(purchase?.data?.transaction ?? purchase?.data)?.approved_user?.name ?? (purchase?.data?.transaction ?? purchase?.data)?.approved_by ?? ''}
          />
        </div>
      ) : null}
      <QuickCustomerModal
        isOpen={showCustomerModal}
        onClose={closeCustomerModal}
        entityLabel="Supplier"
        defaultTypeId="2"
        initialName={customerDraftName}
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

export default ElectronicsBusinessPurchase;
