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
import { validateForm } from '../../../utils/utils-functions/validationUtils';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage';
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler';
import InputOnly from '../../../utils/fields/InputOnly';
import { hasPermission } from '../../../utils/permissionChecker';
import {
  constructionPurchaseEdit,
  constructionPurchaseStore,
  constructionPurchaseUpdate,
} from './constructionPurchaseSlice.tsx';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon.tsx';
import { voucherTypes } from './../../../utils/fields/DataConstant';
import { handleInputKeyDown } from '../../../utils/utils-functions/handleKeyDown.tsx';
import useCtrlS from '../../../utils/hooks/useCtrlS.ts';
import QuickCustomerModal from '../sales/QuickCustomerModal';
import httpService from '../../../services/httpService';
import { API_TRADING_PURCHASE_SUGGESTIONS_URL } from '../../../services/apiRoutes';
import SalesBalanceSummary, {
  usePreviousBalance,
} from '../../../utils/components/SalesBalanceSummary';
import useVoucherAutoEditSearch from '../../../utils/hooks/useVoucherAutoEditSearch';
import { getPurchaseTypeForVoucher } from '../../../utils/utils-functions/voucherEditNavigation';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { useVoucherPrint } from '../../vouchers';
import { useNavigate } from 'react-router-dom';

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

const ConstructionBusinessPurchase = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const purchase = useSelector((s: any) => s.constructionPurchase);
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
  const [isInvoiceUpdate, setIsInvoiceUpdate] = useState(false);
  const [permissions, setPermissions] = useState<any>([]);
  const [voucherType, setVoucherType] = useState('');
  const [purchaseType, setPurchaseType] = useState('2'); // Define state with type
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [lineTotal, setLineTotal] = useState<number>(0);
  const [isUpdateButton, setIsUpdateButton] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState('');
  const [isPaymentAmtManuallyEdited, setIsPaymentAmtManuallyEdited] = useState(false);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);

  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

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

  const [formData, setFormData] = useState<FormData>(initialFormData);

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
    setLineTotal(Number(newLineTotal.toFixed(2))); // Keep it as a string for display
  };

  const resetProducts = () => {
    setFormData(initialFormData); // Reset to the initial state
    setIsUpdateButton(false);
    isUpdating && setIsUpdating(false);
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
      constructionPurchaseEdit(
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

  useEffect(() => {
    if (purchase.data.transaction) {
      const products = purchase.data.transaction?.purchase_master.details.map(
        (detail: any) => ({
          id: detail.id,
          product: detail.product.id,
          product_name: detail.product.name,
          product_code: detail.product.code,
          serial_no: detail.serial_no,
          unit: detail.product.unit.name,
          qty: detail.quantity,
          price: detail.purchase_price,
          warehouse: detail.godown_id ? detail.godown_id.toString() : '',
        }),
      );

      // Find accountName
      let accountName = '-';
      if (purchase?.data?.transaction.acc_transaction_master?.length > 0) {
        for (const trxMaster of purchase?.data?.transaction
          .acc_transaction_master) {
          for (const detail of trxMaster.acc_transaction_details) {
            if (
              detail.coa_l4?.id ===
              purchase?.data?.transaction?.purchase_master?.supplier_id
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
        mtmId: purchase.data.mtmId,
        account:
          purchase?.data?.transaction?.purchase_master?.supplier_id.toString() ??
          '',
        accountName,
        vehicleNumber:
          purchase.data.transaction.purchase_master?.vehicle_no || '',
        purchaseOrderNumber:
          purchase.data.transaction.purchase_master?.purchase_order?.id.toString() ||
          '',
        purchaseOrderText:
          purchase.data.transaction.purchase_master?.purchase_order
            ?.order_number,
        invoice_no: purchase.data.transaction.purchase_master?.invoice_no || '',
        invoice_date:
          purchase.data.transaction.purchase_master?.invoice_date || '',
        paymentAmt:
          purchase.data.transaction.purchase_master.netpayment.toString() || '',
        discountAmt:
          parseFloat(purchase.data.transaction.purchase_master.discount) || '',
        notes: purchase.data.transaction.purchase_master.notes || '',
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

  // Process `purchase.data` when it updates
  useEffect(() => {
    if (purchase?.data?.invoice_date) {
      const parsedDate = new Date(purchase.data.invoice_date);
      if (!isNaN(parsedDate.getTime())) {
        setStartDate(parsedDate);
      } else {
        console.warn(
          'Invalid date format in invoice_date:',
          purchase.data.invoice_date,
        );
        setStartDate(null);
      }
    } else {
      setStartDate(null);
    }
    if (purchase?.data?.products) {
      const products: Product[] = purchase.data.products.map(
        (product: any) => ({
          id: product.id,
          product: product.product,
          product_name: product.product_name, // Replace with actual logic if available
          unit: product.unit, // Replace with actual logic if available
          qty: product.quantity,
          price: product.price,
          warehouse: product.warehouse ? product.warehouse.toString() : '',
        }),
      );

      if (products && products.length > 0) {
        setFormData({
          ...purchase.data,
          products,
        });
        toast.success(t('invoiceUi.invoiceFound'));
      } else {
        setFormData({
          ...purchase.data,
          products: [],
        });
        toast.error(t('invoiceUi.somethingWentWrong'));
      }
    }
  }, [purchase?.data]);

  const addProduct = () => {
    if (!validateProductData(productData)) return;

    // Generate a unique ID for the product
    const newProduct: Product = {
      ...productData,
      id: Date.now(), // Use timestamp as a unique ID
      product: productData.product || 0,
      product_name: productData.product_name || '',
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
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: productData.price || '',
      warehouse: productData.warehouse || '',
    };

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

      setLineTotal(Number(newLineTotal.toFixed(2))); // Keep it as a string for display
      return updatedProductData;
    });
  };

  useEffect(() => {
    const voucherNo = purchase?.data?.vr_no || '';
    // isUpdated drops to false the moment the next save starts, with the last
    // voucher still in the slice -- that is not a new voucher, so wait it out.
    if (voucherNo !== '' && !purchase?.isLoading) {
      toast.success(t('invoiceUi.voucherNoIs', { vrNo: voucherNo }));
      setFormData((prevState) => ({
        ...prevState, // Spread the previous state to retain all other properties
        products: [], // Reset only the `products` array
      }));
    }
  }, [purchase?.data?.vr_no, purchase?.isUpdated]);

  useEffect(() => {
    // Only a finished update clears the lines; the flag also drops back to
    // false when the next save starts, and a refused save must keep them.
    if (!purchase.isUpdated) return;
    setFormData((prevState) => ({
      ...prevState, // Spread the previous state to retain all other properties
      products: [], // Reset only the `products` array
    }));
  }, [purchase.isUpdated]);

  /** An untouched amount box is empty on screen; the server is sent a nought. */
  const amountPayload = () => ({
    paymentAmt: formData.paymentAmt || '0',
    discountAmt: formData.discountAmt || 0,
  });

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

    dispatch(
      constructionPurchaseStore({ ...formData, ...amountPayload() }, function (message, success) {
        // A saved invoice announces itself through the voucher number effect
        // below, so only a real failure is worth a toast here.
        if (!success) {
          // Refused: keep every line and figure on screen so it can be fixed.
          if (message) toast.error(message);
          setSaveButtonLoading(false);
          return;
        }
        setTimeout(() => {
          setSaveButtonLoading(false);
          // resetProducts();
          setFormData((prevFormData) => ({
            ...prevFormData,
            paymentAmt: '',
            discountAmt: '',
            notes: '',
            invoice_no: '',
            invoice_date: '',
            vehicleNumber: '',
            products: [],
          }));
          setIsPaymentAmtManuallyEdited(false);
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

    // Save Invoice
    setButtonLoading(true);
    dispatch(
      constructionPurchaseUpdate({ ...formData, ...amountPayload() }, function (message, saved) {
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

  const handleStartDate = (e: any) => {
    const startD = dayjs(e).format('YYYY-MM-DD'); // Adjust format as needed
    const key = 'invoice_date'; // Set the desired key dynamically
    setFormData({ ...formData, [key]: startD });
  };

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

  const handleChangeVoucherType = (e: any) => {
    setPurchaseType(e.target.value);
  };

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

    const isCashSupplier = Number(formData.account) === 17;
    const netTotal = total > 0 ? Math.round((total - discount) * 100) / 100 : 0;
    // Nothing paid leaves the box empty, its placeholder showing the 0.
    const existingNetPayment = Number(purchase.data.transaction?.purchase_master?.netpayment) ? String(purchase.data.transaction?.purchase_master?.netpayment) : '';

    if (isCashSupplier) {
      const cashPaymentAmt = netTotal > 0 ? netTotal.toString() : '';
      if (formData.paymentAmt !== cashPaymentAmt) {
        setFormData((prev) => ({
          ...prev,
          paymentAmt: cashPaymentAmt,
        }));
      }
      if (isPaymentAmtManuallyEdited) {
        setIsPaymentAmtManuallyEdited(false);
      }
    } else if (!isPaymentAmtManuallyEdited) {
      const nextPaymentAmt = formData.mtmId ? existingNetPayment : '';
      if (formData.paymentAmt !== nextPaymentAmt) {
        setFormData((prev) => ({
          ...prev,
          paymentAmt: nextPaymentAmt,
        }));
      }
    }

    setLineTotal(netTotal);
  }, [
    formData.account,
    formData.discountAmt,
    formData.mtmId,
    formData.paymentAmt,
    formData.products,
    isPaymentAmtManuallyEdited,
    purchase.data.transaction,
  ]);

  useCtrlS(isUpdateButton ? () => {} : handlePurchaseInvoiceSave);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Purchase Invoice')} screen="purchase.construction"  helpTopic="purchase-construction" />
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
                      onSelect={supplierAccountHandler}
                      actionOptionLabel="+ Add New Supplier"
                      onActionSelect={openCustomerModal}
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
                              '#notes',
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
                id="notes"
                value={formData.notes}
                name="notes"
                placeholder={t('uiLabel.Notes')}
                label={t('uiLabel.Notes')}
                className={'py-1'}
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
                className={''}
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
                  className="w-full p-1 "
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
                className={''}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')} // Pass the next field's ID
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
                onKeyDown={(e) => handleInputKeyDown(e, 'paymentAmt')} // Dynamically pass the next element's ID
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    // Delay to allow react-select to complete selection
                    setTimeout(() => {
                      const input = document.querySelector(
                        '#product',
                      ) as HTMLInputElement | null;
                      if (input) input.focus();
                    }, 150);
                  }
                }}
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
                  onKeyDown={(e) => handleInputKeyDown(e, 'qty')} // Pass the next field's ID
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
                  label={t('uiLabel.Quantity')}
                  type="number"
                  className={''}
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
                  className={''}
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
              {/* {purchase.isEdit ? (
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
                  label={saveButtonLoading ? t('uiLabel.Saving…') : t('uiLabel.Save')}
                  responsiveLabel
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiSave className="text-lg mr-2" />}
                  disabled={saveButtonLoading}
                />
              )} */}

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
                  label={saveButtonLoading ? t('uiLabel.Saving…') : t('uiLabel.Save')}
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

export default ConstructionBusinessPurchase;
