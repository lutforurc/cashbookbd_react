import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { FiEdit2, FiPlus, FiRefreshCcw, FiSave, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import RequisitionItemsDropdown from '../../utils/utils-functions/RequisitionItemsDropdown';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getDdlAllBranch, getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import { storeBranchReceived } from './warehouseReceivedSlice';
import { getBranchTransferDetails } from '../warehouse-transfer/warehouseTransferSlice';
import InputDatePicker from '../../utils/fields/DatePicker';

type ProductOption = {
  value: string;
  label: string;
  label_3?: string;
  label_4?: string;
};

// "Self" means the stock did not come from another branch — an opening balance
// or a purchase entered straight at the receiving branch. It posts with
// from_branch_id null, which the receive API already accepts.
const SELF_FROM_BRANCH = '';

type TransferItem = {
  id: number;
  productId: string;
  productName: string;
  unit: string;
  quantity: string;
  damagedQty: string;
  shortQty: string;
  rate: string;
};

const WarehouseReceived = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const location = useLocation();
  const branchDdl = useSelector((s: any) => s.branchDdl);

  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  // Set when arriving from the Transfer List "Receive" button: the receive is
  // posted against this issue transfer so the backend can link and close it.
  const [sourceTransferId, setSourceTransferId] = useState<number | null>(null);
  const [receiveDate, setReceiveDate] = useState<Date | null>(dayjs().toDate());
  const [isUpdatingLine, setIsUpdatingLine] = useState(false);
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [lineItem, setLineItem] = useState({
    productId: '',
    productName: '',
    unit: '',
    quantity: '',
    damagedQty: '',
    shortQty: '',
    rate: '',
  });
  const [formData, setFormData] = useState({
    transferDate: dayjs().format('YYYY-MM-DD'),
    fromBranch: '',
    toBranch: '',
    challanNumber: '',
    receiverName: '',
    receiverMobileNumber: '',
    driverName: '',
    driverMobile: '',
    note: '',
    products: [] as TransferItem[],
  });

  const toBranchOptions = useMemo(
    () => {
      if (Array.isArray(branchDdl?.protectedData)) {
        return branchDdl.protectedData;
      }
      if (Array.isArray(branchDdl?.protectedData?.data)) {
        return branchDdl.protectedData.data;
      }
      return [];
    },
    [branchDdl?.protectedData],
  );

  const fromBranchOptions = useMemo(() => {
    if (Array.isArray(branchDdl?.data)) {
      return branchDdl.data;
    }
    if (Array.isArray(branchDdl?.data?.data)) {
      return branchDdl.data.data;
    }
    return [];
  }, [branchDdl?.data]);

  // Self sits on top of the real branches in the dropdown only — the auto-select
  // below still defaults to a real branch, so a plain transfer is unaffected.
  const fromBranchSelectOptions = useMemo(
    () => [{ id: SELF_FROM_BRANCH, name: t('stockUi.whReceive.selfBranch') }, ...fromBranchOptions],
    [fromBranchOptions, t],
  );

  const isSelfReceive = formData.fromBranch === SELF_FROM_BRANCH;

  useEffect(() => {
    // Own company only, same as the issue form.
    dispatch(getDdlProtectedBranch(true));
    dispatch(getDdlAllBranch(true));
  }, [dispatch]);

  // Arriving from a transfer's "Receive" button: pull that issue's items and
  // pre-fill the form so the receiver only adjusts quantities before saving.
  useEffect(() => {
    const srcId = (location.state as any)?.sourceTransferId;
    if (!srcId) return;

    setSourceTransferId(Number(srcId));
    dispatch(getBranchTransferDetails(srcId))
      .unwrap()
      .then((res: any) => {
        const master = res?.master;
        const details = Array.isArray(res?.details) ? res.details : [];
        if (!master) return;

        setFormData((prev) => ({
          ...prev,
          fromBranch: master.from_branch ? String(master.from_branch) : prev.fromBranch,
          toBranch: master.to_branch ? String(master.to_branch) : prev.toBranch,
          challanNumber: master.challan_number || '',
          receiverName: master.receiver_name || '',
          receiverMobileNumber: master.receiver_mobile_number || '',
          // Carried over from the issue: the same lorry usually arrives, and a
          // challan raised before the split has its driver in `reference`.
          driverName: master.driver_name || master.reference || '',
          driverMobile: master.driver_mobile || '',
          note: master.notes || '',
          products: details.map((d: any, i: number) => ({
            id: Date.now() + i,
            productId: String(d.product_id ?? ''),
            productName: d.product_name || '',
            unit: '',
            // Default to the issued quantity; the receiver trims it for any
            // damage or shortage before saving.
            quantity: String(d.issued_qty ?? d.stock_out ?? 0),
            damagedQty: '0',
            shortQty: '0',
            // Rate is irrelevant to a receive (not sent to the API), but the
            // line editor validates it, so seed 0 to keep quantity edits valid.
            rate: '0',
          })),
        }));
      })
      .catch(() => {
        toast.error(t('stockUi.whReceive.loadTransferFailed'));
      });
    // Runs once for the transfer we navigated in with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  useEffect(() => {
    if (!toBranchOptions.length) return;

    const firstBranchId = String(toBranchOptions[0]?.id || '');
    if (!firstBranchId) return;

    setFormData((prev) => ({
      ...prev,
      toBranch: prev.toBranch || firstBranchId,
    }));
  }, [toBranchOptions]);

  useEffect(() => {
    if (!fromBranchOptions.length || !formData.toBranch) return;

    const preferredFromBranch = fromBranchOptions.find(
      (branch: any) => String(branch?.id) !== String(formData.toBranch),
    );

    if (!preferredFromBranch) return;

    setFormData((prev) => ({
      ...prev,
      fromBranch:
        prev.fromBranch && String(prev.fromBranch) !== String(prev.toBranch)
          ? prev.fromBranch
          : String(preferredFromBranch.id),
    }));
  }, [fromBranchOptions, formData.toBranch]);

  const handleBranchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    // Switching the source to Self detaches the form from any issue transfer it
    // was pre-filled from; there is nothing left to receive against.
    if (name === 'fromBranch' && value === SELF_FROM_BRANCH) {
      setSourceTransferId(null);
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFormInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLineItemChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLineItem((prev) => ({ ...prev, [name]: value }));
  };

  const handleTransferDateChange = (date: Date | null) => {
    setReceiveDate(date);
    setFormData((prev) => ({
      ...prev,
      transferDate: date ? dayjs(date).format('YYYY-MM-DD') : '',
    }));
  };

  const handleProductSelect = (option: ProductOption | null) => {
    if (!option) {
      setLineItem((prev) => ({
        ...prev,
        productId: '',
        productName: '',
        unit: '',
        damagedQty: '',
        shortQty: '',
        rate: '',
      }));
      return;
    }
    setLineItem((prev) => ({
      ...prev,
      productId: option.value || '',
      productName: option.label || '',
      unit: option.label_3 || '',
      rate: option.label_4 || prev.rate,
    }));
  };

  const clearLineForm = () => {
    setLineItem({
      productId: '',
      productName: '',
      unit: '',
      quantity: '',
      damagedQty: '',
      shortQty: '',
      rate: '',
    });
    setIsUpdatingLine(false);
    setEditingLineId(null);
  };

  const resetForm = () => {
    const today = dayjs();
    setFormData({
      transferDate: today.format('YYYY-MM-DD'),
      fromBranch: '',
      toBranch: '',
      challanNumber: '',
      receiverName: '',
      receiverMobileNumber: '',
      driverName: '',
      driverMobile: '',
      note: '',
      products: [],
    });
    setReceiveDate(today.toDate());
    setSourceTransferId(null);
    clearLineForm();
  };

  const validateLineItem = () => {
    if (!lineItem.productId) {
      toast.error(t('stockUi.branchTransfer.selectProduct'));
      return false;
    }
    if (!lineItem.quantity || Number(lineItem.quantity) <= 0) {
      toast.error(t('stockUi.branchTransfer.enterValidQty'));
      return false;
    }
    if (lineItem.rate === '' || Number(lineItem.rate) < 0) {
      toast.error(t('stockUi.whReceive.enterValidRate'));
      return false;
    }
    if (lineItem.damagedQty !== '' && Number(lineItem.damagedQty) < 0) {
      toast.error(t('stockUi.branchTransfer.damagedNegative'));
      return false;
    }
    if (lineItem.shortQty !== '' && Number(lineItem.shortQty) < 0) {
      toast.error(t('stockUi.branchTransfer.shortNegative'));
      return false;
    }
    return true;
  };

  const handleAddProduct = () => {
    if (!validateLineItem()) return;

    const newItem: TransferItem = {
      id: Date.now(),
      productId: lineItem.productId,
      productName: lineItem.productName,
      unit: lineItem.unit,
      quantity: lineItem.quantity,
      damagedQty: lineItem.damagedQty || '0',
      shortQty: lineItem.shortQty || '0',
      rate: lineItem.rate,
    };

    setFormData((prev) => ({
      ...prev,
      products: [...prev.products, newItem],
    }));
    clearLineForm();
  };

  const handleEditProduct = (lineId: number) => {
    const found = formData.products.find((item) => item.id === lineId);
    if (!found) return;
    setLineItem({
      productId: found.productId,
      productName: found.productName,
      unit: found.unit,
      quantity: found.quantity,
      damagedQty: found.damagedQty || '0',
      shortQty: found.shortQty || '0',
      rate: found.rate,
    });
    setIsUpdatingLine(true);
    setEditingLineId(lineId);
  };

  const handleUpdateProduct = () => {
    if (!validateLineItem() || editingLineId === null) return;

    setFormData((prev) => ({
      ...prev,
      products: prev.products.map((item) =>
        item.id === editingLineId
          ? {
              ...item,
              productId: lineItem.productId,
              productName: lineItem.productName,
              unit: lineItem.unit,
              quantity: lineItem.quantity,
              damagedQty: lineItem.damagedQty || '0',
              shortQty: lineItem.shortQty || '0',
              rate: lineItem.rate,
            }
          : item,
      ),
    }));
    clearLineForm();
  };

  const handleDeleteProduct = (lineId: number) => {
    setFormData((prev) => ({
      ...prev,
      products: prev.products.filter((item) => item.id !== lineId),
    }));
    if (editingLineId === lineId) {
      clearLineForm();
    }
  };

  const handleSave = () => {
    if (!formData.toBranch) {
      toast.error(t('stockUi.whReceive.receiveBranchRequired'));
      return;
    }
    // A Self receive has no counterpart branch, so none of the two-branch rules
    // below apply to it.
    if (!isSelfReceive) {
      if (fromBranchOptions.length < 2) {
        toast.error(t('stockUi.whReceive.twoBranchesRequired'));
        return;
      }
      if (!formData.fromBranch) {
        toast.error(t('stockUi.branchTransfer.fromToRequired'));
        return;
      }
      if (formData.fromBranch === formData.toBranch) {
        toast.error(t('stockUi.branchTransfer.fromToSame'));
        return;
      }
    }
    const receiverMobile = formData.receiverMobileNumber.trim();
    if (receiverMobile && !/^\d+$/.test(receiverMobile)) {
      toast.error(t('stockUi.branchTransfer.mobileDigitsOnly'));
      return;
    }
    if (receiverMobile && (receiverMobile.length < 6 || receiverMobile.length > 32)) {
      toast.error(t('stockUi.branchTransfer.mobileLength'));
      return;
    }
    if (!formData.products.length) {
      toast.error(t('stockUi.branchTransfer.addOneProduct'));
      return;
    }

    const payload: any = {
      to_branch_id: Number(formData.toBranch),
      from_branch_id:
        isSelfReceive || !formData.fromBranch ? null : Number(formData.fromBranch),
      challan_number: formData.challanNumber || null,
      challan_date: formData.transferDate || null,
      receiver_name: formData.receiverName || null,
      receiver_mobile_number: receiverMobile || null,
      note: formData.note || null,
      driver_name: formData.driverName || null,
      driver_mobile: formData.driverMobile || null,
      table_data: formData.products.map((item) => ({
        code: Number(item.productId),
        qty: Number(item.quantity),
        damaged_qty: Number(item.damagedQty || 0),
        short_qty: Number(item.shortQty || 0),
      })),
    };

    // Links the receive to its issue transfer so the backend validates against
    // the issued quantities and marks the transfer received.
    if (sourceTransferId) {
      payload.source_transfer_id = sourceTransferId;
    }

    setSaveButtonLoading(true);
    dispatch(
      storeBranchReceived(payload, (response: any) => {
        if (response?.success) {
          toast.success(response?.message || t('stockUi.whReceive.saved'));
          resetForm();
        } else {
          toast.error(response?.message || t('stockUi.whReceive.saveFailed'));
        }
        setSaveButtonLoading(false);
      }),
    );
  };
  return (
    <div>
      <HelmetTitle title={t('stockUi.whReceive.title')} />

      {/* Same spacing as the transfer form it mirrors. */}
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 mb-4 md:grid-cols-2">
        {/* First, as on the transfer form: which way the stock moved is what the
            rest of the entry hangs off. */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.From Branch')}</label>
            <BranchDropdown
              id="fromBranch"
              name="fromBranch"
              className="p-2"
              branchDdl={fromBranchSelectOptions}
              onChange={handleBranchChange}
              defaultValue={formData.fromBranch}
              value={formData.fromBranch}
            />
          </div>
          <div>
            <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Receive Branch')}</label>
            <BranchDropdown
              id="toBranch"
              name="toBranch"
              className="p-2"
              branchDdl={toBranchOptions}
              onChange={handleBranchChange}
              defaultValue={formData.toBranch}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <InputDatePicker
 id="transferDate"
 name="transferDate"
 label={t('uiLabel.Receive Date')}
 selectedDate={receiveDate}
 setSelectedDate={setReceiveDate}
 setCurrentDate={handleTransferDateChange}
 className="w-full "
          />
          <InputElement
            id="challanNumber"
            name="challanNumber"
            label={t('uiLabel.Challan Number')}
            placeholder={t('stockUi.branchTransfer.phChallanNo')}
            value={formData.challanNumber}
            onChange={handleFormInput}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <InputElement
            id="receiverName"
            name="receiverName"
            label={t('uiLabel.Receiver Name')}
            placeholder={t('stockUi.branchTransfer.phReceiverName')}
            value={formData.receiverName}
            onChange={handleFormInput}
          />
          <InputElement
            id="receiverMobileNumber"
            name="receiverMobileNumber"
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            label={t('uiLabel.Receiver Mobile')}
            placeholder={t('stockUi.branchTransfer.phMobile')}
            value={formData.receiverMobileNumber}
            onChange={handleFormInput}
          />
        </div>
        {/* Split from the old single Transport box, so the driver who brought
            the consignment can be reached about it. Sharing one column: together
            they are one thing, and the transfer form pairs them the same way. */}
        <div className="grid grid-cols-2 gap-2">
          <InputElement
            id="driverName"
            name="driverName"
            label={t('uiLabel.Driver Name')}
            placeholder={t('stockUi.branchTransfer.phDriverName')}
            value={formData.driverName}
            onChange={handleFormInput}
          />
          <InputElement
            id="driverMobile"
            name="driverMobile"
            label={t('uiLabel.Driver Mobile')}
            placeholder={t('stockUi.branchTransfer.phDriverMobile')}
            value={formData.driverMobile}
            onChange={handleFormInput}
          />
        </div>
        {/* Spans both columns, same as the transfer form. */}
        <div className="md:col-span-2">
          <InputElement
            id="note"
            name="note"
            label={t('uiLabel.Note')}
            placeholder={t('uiLabel.Receive note')}
            value={formData.note}
            onChange={handleFormInput}
          />
        </div>

        <div className="md:col-span-2 mt-2 border-t border-[rgb(var(--c-border))] pt-3">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-2 items-end">
            <div className="col-span-2 md:col-span-4">
              <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Select Product')}</label>
              <RequisitionItemsDropdown
 id="receiveProduct"
 name="receiveProduct"
                // className=''
 onSelect={handleProductSelect}
 defaultValue={
 lineItem.productId
                    ? { value: lineItem.productId, label: lineItem.productName }
                    : null
                }
 value={
 lineItem.productId
                    ? { value: lineItem.productId, label: lineItem.productName }
                    : null
                }
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
 id="quantity"
 name="quantity"
 className=''
 type="number"
 label={`${t('uiLabel.Quantity')} ${lineItem.unit ? `(${lineItem.unit})` : ''}`}
 value={lineItem.quantity}
 placeholder="0"
 onChange={handleLineItemChange}
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
 id="damagedQty"
 name="damagedQty"
 className=''
 type="number"
 label={t('uiLabel.Damaged Qty')}
 value={lineItem.damagedQty}
 placeholder="0"
 onChange={handleLineItemChange}
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
 id="shortQty"
 name="shortQty"
 className=''
 type="number"
 label={t('uiLabel.Short Qty')}
 value={lineItem.shortQty}
 placeholder="0"
 onChange={handleLineItemChange}
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
 id="rate"
 name="rate"
 className=''
 type="number"
 label={t('uiLabel.Rate')}
 value={lineItem.rate}
 placeholder="0"
 onChange={handleLineItemChange}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 mb-3">
        {isUpdatingLine ? (
          <ButtonLoading
            onClick={handleUpdateProduct}
            buttonLoading={false}
            label={t('uiLabel.Update Item')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiEdit2 className="text-lg mr-2" />}
          />
        ) : (
          <ButtonLoading
            onClick={handleAddProduct}
            buttonLoading={false}
            label={t('uiLabel.Add Item')}
            className="whitespace-nowrap text-center mr-0 py-2"
            icon={<FiPlus className="text-lg mr-2" />}
          />
        )}
        <ButtonLoading
          onClick={clearLineForm}
          buttonLoading={false}
          label={t('uiLabel.Clear Item')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiRefreshCcw className="text-lg mr-2" />}
        />
        <ButtonLoading
          onClick={handleSave}
          buttonLoading={saveButtonLoading}
          label={saveButtonLoading ? t('uiLabel.Saving...') : t('uiLabel.Save')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiSave className="text-lg mr-2" />}
        />
        <ButtonLoading
          onClick={resetForm}
          buttonLoading={false}
          label={t('uiLabel.Reset All')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiRefreshCcw className="text-lg mr-2" />}
        />
      </div>

      <div className="mt-3 overflow-x-auto mb-5">
        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
          <thead className="text-xs text-gray-700 uppercase bg-[rgb(var(--c-table-head))] dark:text-gray-200">
            <tr>
              <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
              <th className="px-2 py-2">{t('uiLabel.Product')}</th>
              <th className="px-2 py-2 text-right">{t('uiLabel.Qty')}</th>
              <th className="px-2 py-2 text-right">{t('uiLabel.Damaged Qty')}</th>
              <th className="px-2 py-2 text-right">{t('uiLabel.Short Qty')}</th>
              <th className="px-2 py-2 text-right">{t('uiLabel.Rate')}</th>
              <th className="px-2 py-2 text-right">{t('uiLabel.Amount')}</th>
              <th className="px-2 py-2 text-center w-20">{t('uiLabel.Action')}</th>
            </tr>
          </thead>
          <tbody>
            {formData.products.map((row, index) => (
              <tr key={row.id} className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center text-gray-900 dark:text-[rgb(var(--c-text))]">{index + 1}</td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">{row.productName}</td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.quantity))} {row.unit}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.damagedQty || 0))}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.shortQty || 0))}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.rate))}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.quantity) * Number(row.rate))}
                </td>
                <td className="px-2 py-2 text-center text-gray-900 dark:text-[rgb(var(--c-text))]">
                  <Button
                    onClick={() => handleDeleteProduct(row.id)}
                    className="text-red-500 text-center text-xl"
                  >
                    <FiTrash2 className="cursor-pointer text-center" />
                  </Button>
                  <Button
                    onClick={() => handleEditProduct(row.id)}
                    className="text-green-500 text-center text-xl ml-4"
                  >
                    <FiEdit2 className="cursor-pointer text-center" />
                  </Button>
                </td>
              </tr>
            ))}
            {formData.products.length === 0 && (
              <tr className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td colSpan={8} className="px-2 py-3 text-center text-gray-500 dark:text-gray-300">
                  {t('uiLabel.No product added')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
};

export default WarehouseReceived;
