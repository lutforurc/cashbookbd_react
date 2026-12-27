import React, { useEffect, useRef, useState } from 'react';
import { FIELD_SELECT } from '../../../theme/fieldStyles';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { FiEdit2, FiPlus, FiRefreshCcw, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import WarehouseDropdown from '../../utils/utils-functions/WarehouseDropdown';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import { API_PROJECT_DDL_LIST_URL } from '../../services/apiRoutes';
import ROUTES from '../../services/appRoutes';
import { getDdlWarehouse } from '../warehouse/ddlWarehouseSlider';
import { getMaterialIssueDetails, storeMaterialIssue } from './materialIssueSlice';
import { Select } from '../../utils/fields/FormControls';

type ProductOption = {
  value: string;
  label: string;
  label_5?: string;
};

type ProjectOption = {
  value: string;
  label: string;
};

type IssueItem = {
  id: number;
  productId: string;
  productName: string;
  unit: string;
  quantity: string;
  building: string;
  workItem: string;
  note: string;
};

const emptyLine = {
  productId: '',
  productName: '',
  unit: '',
  quantity: '',
  building: '',
  workItem: '',
  note: '',
};

// One token per submission, kept across retries of it. The server uses it to
// answer a repeated save with the issue it already wrote instead of deducting
// the same stock a second time.
const newIdempotencyKey = () =>
  typeof window !== 'undefined' && window.crypto && 'randomUUID' in window.crypto
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const MaterialIssue = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const location = useLocation();
  const warehouseState = useSelector((s: any) => s.activeWarehouse);
  const warehouseOptions = Array.isArray(warehouseState?.data) ? warehouseState.data : [];

  // The Issue List sends the challan here to be corrected.
  const editIssueId = (location.state as any)?.editIssueId ?? null;
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [editingIssueNo, setEditingIssueNo] = useState('');
  const [loadingVoucher, setLoadingVoucher] = useState(false);

  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => newIdempotencyKey());
  // A ref, not the state above: two clicks inside one render both see the old
  // state, and the second would post the same issue again.
  const savingRef = useRef(false);
  const [issueDate, setIssueDate] = useState<Date | null>(dayjs().toDate());
  const [isUpdatingLine, setIsUpdatingLine] = useState(false);
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [projectOptions, setProjectOptions] = useState<ProjectOption[]>([]);
  const [lineItem, setLineItem] = useState({ ...emptyLine });
  const [formData, setFormData] = useState({
    issueDate: dayjs().format('YYYY-MM-DD'),
    warehouseId: '',
    projectId: '',
    receivedBy: '',
    note: '',
    items: [] as IssueItem[],
  });

  useEffect(() => {
    dispatch(getDdlWarehouse());

    // Preload the company's projects so the dropdown shows the full list on open
    // (a construction firm has few projects — no need to type-to-search). With
    // no `q`, the endpoint returns all projects for the current company.
    httpService
      .get(API_PROJECT_DDL_LIST_URL)
      .then((res: any) => {
        const root = res?.data?.data?.data ?? res?.data?.data ?? [];
        const list = Array.isArray(root) ? root : Array.isArray(root?.data) ? root.data : [];
        setProjectOptions(
          list.map((p: any) => ({ value: String(p.value ?? p.id), label: p.label ?? p.name })),
        );
      })
      .catch(() => setProjectOptions([]));
  }, [dispatch]);

  // The challan the Issue List named, read back into the form.
  useEffect(() => {
    if (!editIssueId) return;

    setLoadingVoucher(true);
    dispatch(
      getMaterialIssueDetails(editIssueId, (response: any) => {
        if (!response?.success) {
          toast.error(response?.message || t('stockUi.materialIssue.loadFailed'));
          setLoadingVoucher(false);
          return;
        }

        const master = response.data?.master ?? {};
        const details = Array.isArray(response.data?.details) ? response.data.details : [];
        const iso = master?.issue_date ? dayjs(master.issue_date).format('YYYY-MM-DD') : '';

        setFormData({
          issueDate: iso,
          warehouseId: String(master?.from_warehouse_id ?? master?.warehouse_id ?? ''),
          projectId: String(master?.project_id ?? ''),
          receivedBy: master?.received_by ?? '',
          note: master?.note ?? '',
          items: details.map((row: any, index: number) => ({
            id: index + 1,
            productId: String(row?.product_id ?? ''),
            productName: row?.product_name ?? '',
            unit: row?.unit_name ?? '',
            quantity: String(Number(row?.quantity ?? 0)),
            building: row?.building ?? '',
            workItem: row?.work_item ?? '',
            note: row?.note ?? '',
          })),
        });
        setIssueDate(iso ? dayjs(iso).toDate() : null);
        setEditingId(editIssueId);
        setEditingIssueNo(master?.issue_no || '');
        setLoadingVoucher(false);
      }),
    );
    // Loaded once, for the issue the list named.
  }, [dispatch, editIssueId]);

  const handleFormInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleWarehouseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData((prev) => ({ ...prev, warehouseId: e.target.value }));
  };

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData((prev) => ({ ...prev, projectId: e.target.value }));
  };

  const handleLineItemChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLineItem((prev) => ({ ...prev, [name]: value }));
  };

  const handleIssueDateChange = (date: Date | null) => {
    setIssueDate(date);
    setFormData((prev) => ({
      ...prev,
      issueDate: date ? dayjs(date).format('YYYY-MM-DD') : '',
    }));
  };

  const handleProductSelect = (option: ProductOption | null) => {
    if (!option) {
      setLineItem((prev) => ({ ...prev, productId: '', productName: '', unit: '' }));
      return;
    }
    setLineItem((prev) => ({
      ...prev,
      productId: option.value || '',
      productName: option.label || '',
      unit: option.label_5 || '',
    }));
  };

  const clearLineForm = () => {
    setLineItem({ ...emptyLine });
    setIsUpdatingLine(false);
    setEditingLineId(null);
  };

  const resetForm = () => {
    const today = dayjs();
    setFormData({
      issueDate: today.format('YYYY-MM-DD'),
      warehouseId: '',
      projectId: '',
      receivedBy: '',
      note: '',
      items: [],
    });
    setIssueDate(today.toDate());
    clearLineForm();
    // A reset leaves the voucher being corrected: what is typed next is a new
    // issue, not a second rewrite of the same one.
    setEditingId(null);
    setEditingIssueNo('');
    // A reset starts a new submission: its own token, so a later save is not
    // mistaken for a retry of the one just finished.
    setIdempotencyKey(newIdempotencyKey());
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
    return true;
  };

  const handleAddProduct = () => {
    if (!validateLineItem()) return;
    const newItem: IssueItem = {
      id: Date.now(),
      productId: lineItem.productId,
      productName: lineItem.productName,
      unit: lineItem.unit,
      quantity: lineItem.quantity,
      building: lineItem.building,
      workItem: lineItem.workItem,
      note: lineItem.note,
    };
    setFormData((prev) => ({ ...prev, items: [...prev.items, newItem] }));
    clearLineForm();
  };

  const handleEditProduct = (lineId: number) => {
    const found = formData.items.find((item) => item.id === lineId);
    if (!found) return;
    setLineItem({
      productId: found.productId,
      productName: found.productName,
      unit: found.unit,
      quantity: found.quantity,
      building: found.building,
      workItem: found.workItem,
      note: found.note,
    });
    setIsUpdatingLine(true);
    setEditingLineId(lineId);
  };

  const handleUpdateProduct = () => {
    if (!validateLineItem() || editingLineId === null) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === editingLineId
          ? {
            ...item,
            productId: lineItem.productId,
            productName: lineItem.productName,
            unit: lineItem.unit,
            quantity: lineItem.quantity,
            building: lineItem.building,
            workItem: lineItem.workItem,
            note: lineItem.note,
          }
          : item,
      ),
    }));
    clearLineForm();
  };

  const handleDeleteProduct = (lineId: number) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== lineId),
    }));
    if (editingLineId === lineId) {
      clearLineForm();
    }
  };

  const handleSave = () => {
    if (savingRef.current) return;
    if (!formData.projectId) {
      toast.error(t('stockUi.materialIssue.selectProject'));
      return;
    }
    if (!formData.items.length) {
      toast.error(t('stockUi.branchTransfer.addOneProduct'));
      return;
    }

    const payload = {
      // The same token is kept until this save succeeds, so a retried
      // submission cannot deduct the same stock twice.
      idempotency_key: idempotencyKey,
      issue_date: formData.issueDate || null,
      from_warehouse_id: formData.warehouseId ? Number(formData.warehouseId) : null,
      project_id: Number(formData.projectId),
      received_by: formData.receivedBy || null,
      note: formData.note || null,
      items: formData.items.map((item) => ({
        product_id: Number(item.productId),
        quantity: Number(item.quantity),
        building: item.building || null,
        work_item: item.workItem || null,
        note: item.note || null,
      })),
    };

    savingRef.current = true;
    setSaveButtonLoading(true);
    dispatch(
      storeMaterialIssue(
        payload,
        (response: any) => {
          if (response?.success) {
            toast.success(
              response?.message ||
              (editingId ? t('stockUi.materialIssue.updated') : t('stockUi.materialIssue.saved')),
            );
            if (editingId) {
              // Back to the list, which reloads: the corrected row is the proof
              // the update landed.
              navigate(ROUTES.material_issue_list);
            } else {
              resetForm();
            }
          } else {
            toast.error(
              response?.message ||
              (editingId ? t('stockUi.materialIssue.updateFailed') : t('stockUi.materialIssue.saveFailed')),
            );
          }
          savingRef.current = false;
          setSaveButtonLoading(false);
        },
        editingId ?? undefined,
      ),
    );
  };

  return (
    <div>
      <HelmetTitle title={editingId ? t('stockUi.materialIssue.editTitle') : t('stockUi.materialIssue.title')} />

      {/* Says which challan is on the screen, and offers the way out of it. A
          form that looks exactly like a blank one but saves over an existing
          issue is how the wrong voucher gets rewritten. */}
      {editingId ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 dark:border-amber-900/50 dark:bg-amber-900/20">
          <span className="text-sm font-medium text-amber-800 dark:text-amber-100">
            {t('stockUi.branchTransfer.editingIssue', { no: editingIssueNo || `#${editingId}` })}
            {loadingVoucher ? ` — ${t('stockUi.branchTransfer.loading')}` : ''}
          </span>
          <Button
            type="button"
            onClick={() => navigate(ROUTES.material_issue_list)}
            className="inline-flex items-center gap-1 rounded-sm border border-amber-400 px-2 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100 dark:text-amber-100 dark:hover:bg-amber-900/40"
          >
            <FiX className="h-3.5 w-3.5" />
            {t('uiLabel.Cancel')}
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-2 mb-4">
        <InputDatePicker
          id="issueDate"
          name="issueDate"
          label={t('uiLabel.Issue Date')}
          selectedDate={issueDate}
          setSelectedDate={setIssueDate}
          setCurrentDate={handleIssueDateChange}
          className="w-full "
        />
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.From Warehouse')}</label>
          <WarehouseDropdown
            id="warehouseId"
            name="warehouseId"
            className="p-2"
            warehouseDdl={warehouseOptions}
            onChange={handleWarehouseChange}
            defaultValue={formData.warehouseId}
          />
        </div>
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Project / Site')}</label>
          <Select
            id="projectId"
            name="projectId"
            value={formData.projectId}
            onChange={handleProjectChange}
            className={`${FIELD_SELECT} block w-full p-2 text-sm`}
          >
            <option value="">{t('uiLabel.Select a project')}</option>
            {projectOptions.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </div>
        <InputElement
          id="receivedBy"
          name="receivedBy"
          label={t('uiLabel.Received By')}
          placeholder={t('uiLabel.Site engineer / receiver')}
          value={formData.receivedBy}
          onChange={handleFormInput}
          className="w-full "
        />
        <InputElement
          id="note"
          name="note"
          label={t('uiLabel.Note')}
          placeholder={t('uiLabel.Issue note')}
          value={formData.note}
          onChange={handleFormInput}
          className="w-full "
        />

        <div className="md:col-span-2 mt-2 border-t border-[rgb(var(--c-border))] pt-3">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-2 items-end">
            <div className="col-span-2 md:col-span-4">
              <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Select Product')}</label>
              <ProductDropdown
                id="issueProduct"
                name="issueProduct"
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
                className=""
                type="number"
                label={`${t('uiLabel.Quantity')} ${lineItem.unit ? `(${lineItem.unit})` : ''}`}
                value={lineItem.quantity}
                placeholder="0"
                onChange={handleLineItemChange}
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
                id="building"
                name="building"
                className=""
                label={t('uiLabel.Building / Floor')}
                value={lineItem.building}
                placeholder={t('stockUi.materialIssue.phBuilding')}
                onChange={handleLineItemChange}
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
                id="workItem"
                name="workItem"
                className=""
                label={t('uiLabel.Work Item')}
                value={lineItem.workItem}
                placeholder={t('stockUi.materialIssue.phWorkItem')}
                onChange={handleLineItemChange}
              />
            </div>
            <div className="md:col-span-2">
              <InputElement
                id="lineNote"
                name="note"
                className=""
                label={t('uiLabel.Line Note')}
                value={lineItem.note}
                placeholder={t('uiLabel.Optional')}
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
            className="whitespace-nowrap text-center mr-0 py-2"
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
          disabled={saveButtonLoading}
          label={
            saveButtonLoading ? t('uiLabel.Saving...') : editingId ? t('uiLabel.Update') : t('uiLabel.Save')
          }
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
              <th className="pl-8 pr-2 py-2">{t('uiLabel.Building / Floor')}</th>
              <th className="px-2 py-2">{t('uiLabel.Work Item')}</th>
              <th className="px-2 py-2">{t('uiLabel.Note')}</th>
              <th className="px-2 py-2 text-center w-20">{t('uiLabel.Action')}</th>
            </tr>
          </thead>
          <tbody>
            {formData.items.map((row, index) => (
              <tr key={row.id} className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center text-gray-900 dark:text-[rgb(var(--c-text))]">{index + 1}</td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">{row.productName}</td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.quantity))} {row.unit}
                </td>
                <td className="pl-8 pr-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">{row.building || '-'}</td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">{row.workItem || '-'}</td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">{row.note || '-'}</td>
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
            {formData.items.length === 0 && (
              <tr className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td colSpan={7} className="px-2 py-3 text-center text-gray-500 dark:text-gray-300">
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

export default MaterialIssue;
