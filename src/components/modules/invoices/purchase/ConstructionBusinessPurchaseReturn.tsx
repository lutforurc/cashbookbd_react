import { CARD } from '../../../../theme/surfaceStyles';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { FiEdit2, FiHome, FiPlus, FiRefreshCcw, FiSave, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import Loader from '../../../../common/Loader';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { getDdlWarehouse } from '../../warehouse/ddlWarehouseSlider';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import InputElement from '../../../utils/fields/InputElement';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import WarehouseDropdown from '../../../utils/utils-functions/WarehouseDropdown';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { handleInputKeyDown } from '../../../utils/utils-functions/handleKeyDown';
import { validateForm } from '../../../utils/utils-functions/validationUtils';
import { invoiceMessage } from '../../../utils/utils-functions/invoiceMessage';
import { validateProductData } from '../../../utils/utils-functions/productValidationHandler';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import ProductTotalsRow from '../../../utils/utils-functions/ProductTotalsRow';
import useCtrlS from '../../../utils/hooks/useCtrlS';
import QuickCustomerModal from '../sales/QuickCustomerModal';
import httpService from '../../../services/httpService';
import {
  API_TRADING_PURCHASE_SUGGESTIONS_URL,
  API_PURCHASE_RETURN_STORE_URL,
} from '../../../services/apiRoutes';
import { useNavigate } from 'react-router-dom';
import { userCurrentBranch } from '../../branch/branchSlice';
import TilesBusinessPurchaseReturn from './TilesBusinessPurchaseReturn';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import { useVoucherPrint } from '../../vouchers';
import { branchInvoiceVariant } from '../../../utils/userFeatureSettings';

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

interface FormData {
  account: string;
  accountName: string;
  invoice_no: string;
  invoice_date: string;
  paymentAmt: string;
  discountAmt: number;
  vehicleNumber: string;
  notes: string;
  products: Product[];
}

const normalizeSuggestionItems = (items: any) =>
  Array.isArray(items)
    ? items
        .map((item: any) => String(item ?? '').trim())
        .filter((item: string, index: number, arr: string[]) => item && arr.indexOf(item) === index)
    : [];

const initialFormData: FormData = {
  account: '',
  accountName: '',
  invoice_no: '',
  invoice_date: '',
  paymentAmt: '',
  discountAmt: 0,
  vehicleNumber: '',
  notes: '',
  products: [],
};

const ConstructionBusinessPurchaseReturn = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const warehouse = useSelector((s: any) => s.activeWarehouse);
  const currentBranch = useSelector((state: any) => state.branchList.currentBranch);
  const settings = useSelector((state: any) => state.settings);
  const [warehouseDdlData, setWarehouseDdlData] = useState<any[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [lineTotal, setLineTotal] = useState<number>(0);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [productData, setProductData] = useState<any>({});
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateId, setUpdateId] = useState<number | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState('');
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);
  const [isPaymentAmtManuallyEdited, setIsPaymentAmtManuallyEdited] = useState(false);

  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

  /**
   * The number of the return just saved, kept apart from the form.
   *
   * ⚠️ Held here because the reset rubs the form out -- leaving Print with
   * nothing to print at the exact moment the desk has a sheet in hand. Same
   * shape as TilesBusinessPurchaseReturn's; the invoice does not need it
   * because its voucher lives on in the redux store.
   */
  const [lastVrNo, setLastVrNo] = useState('');
  // The saved return itself, for the author footer. lastVrNo is only the
  // number; the audit block needs the whole voucher.
  const [savedVoucher, setSavedVoucher] = useState<any>(null);

  useEffect(() => {
    dispatch(getDdlWarehouse());
    // A Tiles branch needs this before it can tell it is one -- see the return
    // below.
    dispatch(userCurrentBranch());
  }, [dispatch]);

  useEffect(() => {
    if (warehouse?.data && warehouse.data.length > 0) {
      setWarehouseDdlData(warehouse.data);
    }
  }, [warehouse?.data]);

  useEffect(() => {
    const fetchSuggestions = async () => {
      const trimmedQuery = formData.notes.trim();
      if (!trimmedQuery) {
        setNoteSuggestions([]);
        return;
      }

      try {
        const response = await httpService.get(API_TRADING_PURCHASE_SUGGESTIONS_URL, {
          params: { field: 'notes', q: trimmedQuery },
        });
        setNoteSuggestions(normalizeSuggestionItems(response?.data?.data?.data));
      } catch (error) {
        setNoteSuggestions([]);
      }
    };

    const timer = window.setTimeout(() => {
      void fetchSuggestions();
    }, 250);

    return () => window.clearTimeout(timer);
  }, [formData.notes]);

  useEffect(() => {
    const total = formData.products.reduce((acc, product) => {
      const qty = parseFloat(product.qty || '0') || 0;
      const price = parseFloat(product.price || '0') || 0;
      return acc + qty * price;
    }, 0);

    const discount = parseFloat(formData.discountAmt?.toString() || '0') || 0;
    const nextPaymentAmt = Math.max(0, total - discount).toString();
    const isCashSupplier = Number(formData.account) === 17;

    if (isCashSupplier || !isPaymentAmtManuallyEdited) {
      setFormData((prev) =>
        prev.paymentAmt === nextPaymentAmt ? prev : { ...prev, paymentAmt: nextPaymentAmt },
      );
    }
  }, [formData.account, formData.discountAmt, formData.products, isPaymentAmtManuallyEdited]);

  const supplierAccountHandler = (option: any) => {
    const isCashSupplier = Number(option?.value) === 17;
    setIsPaymentAmtManuallyEdited(false);
    setFormData((prev) => ({
      ...prev,
      account: option?.value || '',
      accountName: option?.label || '',
      paymentAmt: isCashSupplier ? prev.paymentAmt : '0',
    }));
  };

  const productSelectHandler = (option: any) => {
    const price = Number(option?.label_3 || 0);
    const qty = parseFloat(productData.qty || '0') || 0;
    setUnit(option?.label_5 || null);
    setProductData((prev: any) => ({
      ...prev,
      product: option?.value || 0,
      product_name: option?.label || '',
      // The code the picker carried down with the name, so the row can read
      // "GI-106 - 2 Tangki Nipple" the way the paper does.
      product_code: option?.code || '',
      unit: option?.label_5 || '',
      price: price.toString(),
    }));
    setLineTotal(Number((qty * price).toFixed(2)));
  };

  const handleStartDate = (date: Date | null) => {
    setStartDate(date);
    setFormData((prev) => ({
      ...prev,
      invoice_date: date ? dayjs(date).format('YYYY-MM-DD') : '',
    }));
  };

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'paymentAmt' && Number(formData.account) !== 17) {
      setIsPaymentAmtManuallyEdited(true);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'discountAmt' ? (isNaN(parseFloat(value)) ? 0 : parseFloat(value)) : value,
    }));
  };

  const handleProductChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProductData((prev: any) => {
      const next = { ...prev, [name]: value };
      const qty = parseFloat(next.qty || '0') || 0;
      const price = parseFloat(next.price || '0') || 0;
      setLineTotal(Number((qty * price).toFixed(2)));
      return next;
    });
  };

  const handleWarehouseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setProductData((prev: any) => ({ ...prev, warehouse: e.target.value }));
  };

  const addProduct = () => {
    if (!validateProductData(productData)) return;

    const newProduct: Product = {
      id: Date.now(),
      product: productData.product || 0,
      product_name: productData.product_name || '',
      product_code: productData.product_code || '',
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: productData.price || '',
      warehouse: productData.warehouse || '',
    };

    setFormData((prev) => ({ ...prev, products: [...prev.products, newProduct] }));
    setProductData({});
    setUnit(null);
    setLineTotal(0);
  };

  const editProduct = () => {
    if (!validateProductData(productData) || updateId === null) return;

    const updatedProduct: Product = {
      id: formData.products[updateId]?.id ?? Date.now(),
      product: productData.product || 0,
      product_name: productData.product_name || '',
      product_code: productData.product_code || '',
      unit: productData.unit || '',
      qty: productData.qty || '',
      price: productData.price || '',
      warehouse: productData.warehouse || '',
    };

    setFormData((prev) => ({
      ...prev,
      products: prev.products.map((item, index) => (index === updateId ? updatedProduct : item)),
    }));
    setProductData({});
    setUnit(null);
    setLineTotal(0);
    setUpdateId(null);
    setIsUpdating(false);
  };

  const editProductItem = (productId: number) => {
    const productIndex = formData.products.findIndex((item) => item.id === productId);
    if (productIndex === -1) return;

    const product = formData.products[productIndex];
    setProductData(product);
    setUnit(product.unit);
    setLineTotal(Number(product.qty) * Number(product.price));
    setUpdateId(productIndex);
    setIsUpdating(true);
  };

  const handleDelete = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      products: prev.products.filter((product) => product.id !== id),
    }));
  };

  const resetForm = () => {
    setFormData(initialFormData);
    setProductData({});
    setStartDate(null);
    setUnit(null);
    setLineTotal(0);
    setUpdateId(null);
    setIsUpdating(false);
    setIsPaymentAmtManuallyEdited(false);
  };

  const handleSave = async () => {
    // Enter and Ctrl+S reach this too, so a save in flight is refused here.
    if (buttonLoading) return;
    const validationMessages = validateForm(formData, invoiceMessage);
    if (validationMessages) {
      toast.info(validationMessages);
      return;
    }
    if (!formData.paymentAmt) {
      toast.info(t('invoiceUi.enterPaymentAmount'));
      return;
    }
    if (formData.products.length === 0) {
      toast.info(t('invoiceUi.addSomeProducts'));
      return;
    }

    const payload = {
      supplier_id: formData.account,
      purchase_invoice_number: formData.invoice_no,
      purchase_invoice_date: formData.invoice_date,
      total: formData.products.reduce((sum, row) => sum + Number(row.qty) * Number(row.price), 0),
      discount: formData.discountAmt,
      netpayment: formData.paymentAmt,
      notes: formData.notes,
      vehicle_no: formData.vehicleNumber,
      table_data: formData.products.map((row) => ({
        code: row.product,
        qty: row.qty,
        price: row.price,
        godown: row.warehouse || '',
      })),
    };

    setButtonLoading(true);
    try {
      const response = await httpService.post(API_PURCHASE_RETURN_STORE_URL, payload);
      if (response?.data?.success) {
        toast.success(response?.data?.message || t('invoiceUi.purchaseReturnSaved'));
        // Kept before the reset rubs the form out -- the sheet in hand is still
        // printable afterwards.
        setLastVrNo(response?.data?.data?.data?.vr_no || '');
        setSavedVoucher(response?.data?.data?.data ?? null);
        resetForm();
      } else {
        toast.error(response?.data?.message || t('invoiceUi.purchaseReturnSaveFailed'));
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('invoiceUi.purchaseReturnSaveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  useCtrlS(handleSave);

  const totalAmount = formData.products.reduce(
    (sum, row) => sum + Number(row.qty) * Number(row.price),
    0,
  );

  // Branch Setup -> Invoice Setup: an explicit choice opens its own form and
  // wins over the branch flag. An empty preference is Automatic, which keeps
  // the flag deciding.
  const preferred = branchInvoiceVariant(settings, 'invoice_variant_purchase_return');

  // ⚠️ Before the screen is drawn, and by the branch flag rather than the
  // system id: a Tiles and Sanitary branch runs inventory_system_id 4, which is
  // Trading's row, so it reaches this file today and would go on doing so.
  if (preferred === 'tiles' || (preferred === '' && currentBranch?.is_tiles_and_sanitary)) {
    return <TilesBusinessPurchaseReturn />;
  }

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('uiLabel.Purchase Return')} screen="purchase-return.construction"  helpTopic="purchase-return-construction" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-8">
        {buttonLoading ? <Loader /> : null}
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
                      onActionSelect={(typedName?: string) => {
                        setCustomerDraftName(typedName || '');
                        setShowCustomerModal(true);
                      }}
                      value={
                        formData.account
                          ? { value: formData.account, label: formData.accountName }
                          : null
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setTimeout(() => {
                            const input = document.querySelector('#notes') as HTMLInputElement | null;
                            input?.focus();
                            input?.select();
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
                list="purchase-return-notes-suggestions"
                autoComplete="off"
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'invoice_no')}
              />
              <datalist id="purchase-return-notes-suggestions">
                {noteSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            {/* items-end: two of the three labels wrap in a narrow column, and
                the boxes stay level whatever the labels do. */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-end">
              <InputElement
                id="invoice_no"
                value={formData.invoice_no}
                name="invoice_no"
                placeholder={t('uiLabel.Purchase Invoice Number')}
                label={t('uiLabel.Purchase Invoice Number')}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'invoice_date')}
              />
              <div className="w-full">
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('uiLabel.Purchase Invoice Date')}
                </label>
                <InputDatePicker
                  id="invoice_date"
                  name="invoice_date"
                  setCurrentDate={handleStartDate}
                  className="w-full p-1 "
                  selectedDate={startDate}
                  setSelectedDate={setStartDate}
                  onKeyDown={(e) => handleInputKeyDown(e, 'vehicleNumber')}
                />
              </div>
              <InputElement
                id="vehicleNumber"
                value={formData.vehicleNumber}
                name="vehicleNumber"
                placeholder={t('uiLabel.Vehicle Number')}
                label={t('uiLabel.Vehicle Number')}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'discountAmt')}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <InputElement
                id="discountAmt"
                value={formData.discountAmt.toString()}
                name="discountAmt"
                placeholder={t('uiLabel.Discount Amount')}
                label={t('uiLabel.Discount Amount')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'paymentAmt')}
              />
              <InputElement
                id="paymentAmt"
                value={formData.paymentAmt}
                name="paymentAmt"
                placeholder={t('uiLabel.Cash Received')}
                disabled={Number(formData.account) === 17}
                label={t('uiLabel.Cash Received')}
                className={'py-1 text-right'}
                onChange={handleOnChange}
                onKeyDown={(e) => handleInputKeyDown(e, 'product')}
              />
              <div className="grid grid-cols-1 md:gap-x-1 -mb-1">
                <span>{t('uiLabel.Total Tk.')}</span>
                <span className="text-xs font-bold dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(totalAmount)}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div>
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
                      ? { label: productData.product_name, value: productData.product }
                      : null
                  }
                  value={
                    productData.product_name && productData.product
                      ? { label: productData.product_name, value: productData.product }
                      : null
                  }
                />
              </div>
              <div>
                <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" htmlFor="">
                  {t('invoiceUi.selectWarehouse')}
                </label>
                {warehouse.isLoading === true ? <Loader /> : ''}
                <WarehouseDropdown
                  id="warehouse"
                  onChange={handleWarehouseChange}
                  className="w-full font-medium text-sm p-2"
                  warehouseDdl={warehouseDdlData}
                  defaultValue={productData?.warehouse || ''}
                  onKeyDown={(e) => handleInputKeyDown(e, 'qty')}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="block relative">
                <InputElement
                  id="qty"
                  value={productData.qty || ''}
                  name="qty"
                  placeholder={t('uiLabel.Enter Quantity')}
                  label={t('uiLabel.Quantity')}
                  type="number"
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'price')}
                  suffix={unit}
                />
              </div>
              <div className="block relative">
                <InputElement
                  id="price"
                  value={productData.price || ''}
                  name="price"
                  type="number"
                  placeholder={t('uiLabel.Enter Price')}
                  label={t('uiLabel.Price')}
                  onChange={handleProductChange}
                  onKeyDown={(e) => handleInputKeyDown(e, 'addProduct')}
                  suffix={lineTotal}
                />
              </div>
            </div>
            {/* @container: below 42rem of row the buttons show their icons alone
                (responsiveLabel), the words having been clipped in a half-width
                panel. */}
            {/* ⚠️ FIVE columns now, not four -- Print joined the row. A grid of
                four puts the fifth button alone on a second line. */}
            <div className="@container grid grid-cols-3 @2xl:grid-cols-5 gap-x-1 gap-y-1">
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
                />
              )}
              <ButtonLoading
                onClick={handleSave}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Save')}
                responsiveLabel="xl"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiSave className="text-lg mr-2" />}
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

              {/* The registry resolves the paper from the Vr. No.'s own prefix,
                  so all this has to hand over is the number. */}
              <PrintButton
                onClick={() => handleVoucherPrint({ vr_no: lastVrNo })}
                label={t('uiLabel.Print')}
                responsiveLabel="xl"
                disabled={!lastVrNo}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-6 col-span-full overflow-x-auto ">
        <table className="w-full text-sm text-left rtl:text-right text-gray-500 dark:text-gray-400">
          <thead className="text-xs text-gray-700 uppercase bg-[rgb(var(--c-table-head))] dark:text-gray-200">
            <tr className="bg-black-700">
              <th scope="col" className="px-2 py-2 text-center">{t('uiLabel.Sl. No.')}</th>
              <th scope="col" className="px-2 py-2">{t('uiLabel.Product Name')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Quantity')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Rate')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Total')}</th>
              <th scope="col" className="px-2 py-2 text-center w-20">{t('uiLabel.Action')}</th>
            </tr>
          </thead>
          <tbody>
            {formData.products.map((row, index) => (
              <tr key={row.id} className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-center">
                  {index + 1}
                </td>
                <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))]">
                  {row.product_code
                      ? `${row.product_code} - ${row.product_name}`
                      : row.product_name}
                </td>
                <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right">
                  {thousandSeparator(Number(row.qty))} {row.unit}
                </td>
                <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right">
                  {thousandSeparator(Number(row.price))}
                </td>
                <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-right">
                  {thousandSeparator(Number(row.price) * Number(row.qty))}
                </td>
                <td className="px-2 py-2 font-medium text-gray-900 whitespace-nowrap dark:text-[rgb(var(--c-text))] text-center w-20">
                  <Button onClick={() => handleDelete(row.id)} className="text-danger text-center text-xl">
                    <FiTrash2 className="cursor-pointer text-center" />
                  </Button>
                  <Button onClick={() => editProductItem(row.id)} className="text-green-500 text-center text-xl ml-4">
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
      {savedVoucher ? (
        <div className={`mt-3 col-span-full rounded-sm ${CARD} px-3 py-2`}>
          <VoucherAudit
            variant="footer"
            createdBy={createdByOf(savedVoucher)}
            createdAt={createdAtOf(savedVoucher)}
            approvedBy={savedVoucher?.approved_user?.name ?? savedVoucher?.approved_by ?? ''}
          />
        </div>
      ) : null}
      <QuickCustomerModal
        isOpen={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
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
            paymentAmt: isCashSupplier ? prev.paymentAmt : '0',
          }));
        }}
      />

      {/* Hidden, and one of the four papers is drawn from it on demand. */}
      <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={0} fontSize={12} />
    </>
  );
};

export default ConstructionBusinessPurchaseReturn;
