import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import { TABLE_BODY, TABLE_FOOT, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FIELD_SELECT, FIELD_SIZE } from '../../../../theme/fieldStyles';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiEdit2, FiHome, FiPlus, FiRefreshCw, FiSave, FiSearch, FiTrash2, FiX } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputOnly from '../../../utils/fields/InputOnly';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import LabourDropdown from '../../../utils/utils-functions/LabourDropdown';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import {
  API_PROJECT_EXPENSE_BUILDINGS_DDL_URL,
  API_PROJECT_EXPENSE_PROJECTS_DDL_URL,
  API_PROJECT_LABOUR_EDIT_URL,
  API_PROJECT_LABOUR_STORE_URL,
  API_PROJECT_LABOUR_UPDATE_URL,
} from '../../../services/apiRoutes';
import { Select } from '../../../utils/fields/FormControls';

interface Option {
  value: number | string;
  label: string;
}

interface LabourRow {
  key: string;
  product: number | '';
  productName: string;
  unit: string;
  qty: string;
  price: string;
  projectId: number | '';
  projectName: string;
  buildingId: number | '';
  buildingName: string;
}

/** Cash is an account like any other in this chart; 17 is the one. */
const CASH_COA4_ID = 17;

const payloadOf = (response: any) => response?.data?.data?.data;
const refusedWith = (response: any) =>
  response?.data?.success ? null : response?.data?.message || i18n.t('hotelUi.payment.serverRefused');

const SELECT_CLASS = `${FIELD_SELECT} ${FIELD_SIZE.md} w-full`;

/**
 * Labour worked for a project, and for the buildings within it.
 *
 * The Project Purchase screen with material swapped for labour, and laid out
 * the same on purpose: a clerk who books both should not have to learn two
 * forms. What is said there holds here.
 *
 * Building is chosen PER LINE, not once for the invoice, because a gang's bill
 * covers more than one. The header choice is a default each new line inherits,
 * so a bill for a single building still takes one pick. The ledger then carries
 * one Labour Expense debit per building, which is what lets a building be asked
 * what it has cost.
 */
const ProjectLabour = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<Option[]>([]);
  const [buildings, setBuildings] = useState<Option[]>([]);

  // The invoice itself.
  const [supplier, setSupplier] = useState<{ id: number | ''; name: string }>({ id: '', name: '' });
  const [invoiceNo, setInvoiceNo] = useState('');
  // The date twice over: as the calendar's own Date, and as the yyyy-mm-dd the
  // server is sent. Keeping both saves parsing the one back out of the other on
  // every keystroke, and the two are only ever set together.
  const [invoiceDate, setInvoiceDate] = useState('');
  const [invoiceDateOn, setInvoiceDateOn] = useState<Date | null>(null);
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paid, setPaid] = useState('0');

  // The line being typed, and the lines already added.
  const [draft, setDraft] = useState<Omit<LabourRow, 'key'>>({
    product: '',
    productName: '',
    unit: '',
    qty: '',
    price: '',
    projectId: '',
    projectName: '',
    buildingId: '',
    buildingName: '',
  });
  const [rows, setRows] = useState<LabourRow[]>([]);

  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{ mtmId: string; vrNo: string } | null>(null);
  // Which labour line is open in the form, if any. Distinct from `editing`
  // above, which is about the whole invoice.
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);

  const total = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.qty || 0) * Number(row.price || 0), 0),
    [rows],
  );

  const isCashSupplier = Number(supplier.id) === CASH_COA4_ID;
  const due = Math.max(0, Number((total - Number(discount || 0)).toFixed(2)));

  // A cash supplier is paid in full by definition, so the box says so and stops
  // taking input rather than letting the two disagree.
  useEffect(() => {
    if (isCashSupplier) {
      setPaid(due.toString());
    }
  }, [isCashSupplier, due]);

  useEffect(() => {
    httpService
      .get(API_PROJECT_EXPENSE_PROJECTS_DDL_URL)
      .then((response) => setProjects(payloadOf(response) || []))
      .catch(() => {
        /* the interceptor has already said what went wrong */
      });
  }, []);

  const loadBuildings = useCallback(async (projectId: number | '') => {
    if (!projectId) {
      setBuildings([]);
      return;
    }

    try {
      const response = await httpService.get(API_PROJECT_EXPENSE_BUILDINGS_DDL_URL, {
        params: { project_id: projectId },
      });
      setBuildings(payloadOf(response) || []);
    } catch {
      setBuildings([]);
    }
  }, []);

  useEffect(() => {
    loadBuildings(draft.projectId);
  }, [draft.projectId, loadBuildings]);

  /**
   * Building id -> name, for the projects named. Asked once per project rather
   * than once per line, since an invoice's lines nearly always share one.
   */
  const buildingNamesFor = async (projectIds: number[]) => {
    const names: Record<number, string> = {};

    for (const projectId of Array.from(new Set(projectIds.filter(Boolean)))) {
      try {
        const response = await httpService.get(API_PROJECT_EXPENSE_BUILDINGS_DDL_URL, {
          params: { project_id: projectId },
        });

        for (const option of payloadOf(response) || []) {
          names[Number(option.value)] = option.label;
        }
      } catch {
        // A name that cannot be fetched is left blank rather than blocking the
        // invoice from opening; the id is still what gets saved.
      }
    }

    return names;
  };

  /**
   * Formatted by hand rather than through toISOString(), which converts to UTC
   * first -- east of Greenwich that hands back the day before for any date
   * picked before six in the morning.
   */
  const handleInvoiceDate = (date: Date | null) => {
    if (!date || Number.isNaN(date.getTime())) {
      setInvoiceDate('');
      return;
    }

    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    setInvoiceDate(`${date.getFullYear()}-${month}-${day}`);
  };

  const handleProjectChange = (value: string) => {
    const project = projects.find((p) => Number(p.value) === Number(value));

    setDraft((prev) => ({
      ...prev,
      projectId: value ? Number(value) : '',
      projectName: project?.label || '',
      // The building belonged to the project that just went.
      buildingId: '',
      buildingName: '',
    }));
  };

  const handleBuildingChange = (value: string) => {
    const building = buildings.find((b) => Number(b.value) === Number(value));

    setDraft((prev) => ({
      ...prev,
      buildingId: value ? Number(value) : '',
      buildingName: building?.label || '',
    }));
  };

  const handleAdd = () => {
    if (!draft.projectId) {
      toast.error(t('moduleUi2.reAVoucher.chooseProjectWork'));
      return;
    }

    if (!draft.product) {
      toast.error(t('moduleUi2.reAVoucher.chooseLabourItem'));
      return;
    }

    if (!draft.qty || Number(draft.qty) <= 0) {
      toast.error(t('moduleUi2.reAVoucher.quantityGtZero'));
      return;
    }

    if (editingRowKey) {
      // Back into its own place in the invoice, not onto the end. The lines are
      // read in the order the work was listed on the bill.
      setRows((prev) =>
        prev.map((row) => (row.key === editingRowKey ? { ...draft, key: row.key } : row)),
      );
      setEditingRowKey(null);
    } else {
      setRows((prev) => [...prev, { ...draft, key: `${Date.now()}-${prev.length}` }]);
    }

    // Project and building stay; the labour line does not. Most of an invoice
    // goes to one place, and re-picking it every line is how a form teaches
    // people to stop bothering.
    setDraft((prev) => ({
      ...prev,
      product: '',
      productName: '',
      unit: '',
      qty: '',
      price: '',
    }));
  };

  /** Take a labour line back into the form to be corrected. */
  const handleEditRow = (key: string) => {
    const row = rows.find((r) => r.key === key);

    if (!row) {
      return;
    }

    const { key: _ignored, ...values } = row;

    setDraft(values);
    setEditingRowKey(key);
  };

  const handleCancelRowEdit = () => {
    setEditingRowKey(null);
    setDraft((prev) => ({
      ...prev,
      product: '',
      productName: '',
      unit: '',
      qty: '',
      price: '',
    }));
  };

  const handleRemove = (key: string) => {
    setRows((prev) => prev.filter((row) => row.key !== key));

    if (editingRowKey === key) {
      handleCancelRowEdit();
    }
  };

  const resetAll = () => {
    setSupplier({ id: '', name: '' });
    setInvoiceNo('');
    setInvoiceDate('');
    setInvoiceDateOn(null);
    setNotes('');
    setDiscount('0');
    setPaid('0');
    setRows([]);
    setEditing(null);
    setEditingRowKey(null);
    setDraft({
      product: '',
      productName: '',
      unit: '',
      qty: '',
      price: '',
      projectId: '',
      projectName: '',
      buildingId: '',
      buildingName: '',
    });
  };

  const payload = () => ({
    supplier: supplier.id,
    invoice_no: invoiceNo || null,
    invoice_date: invoiceDate || null,
    notes: notes || null,
    discount: Number(discount || 0),
    paid: Number(paid || 0),
    products: rows.map((row) => ({
      product: row.product,
      qty: row.qty,
      price: row.price,
      project_id: row.projectId,
      building_id: row.buildingId || null,
    })),
  });

  const handleSave = async () => {
    if (saving) return;
    if (!supplier.id) {
      toast.error(t('moduleUi2.reAVoucher.chooseSupplier'));
      return;
    }

    if (rows.length === 0) {
      toast.error(t('moduleUi2.reAVoucher.addLabourItemFirst'));
      return;
    }

    // What is in the form has not been written back to its row yet. Saving now
    // would quietly discard the correction being made.
    if (editingRowKey) {
      toast.error(t('moduleUi2.reAVoucher.finishLineFirst'));
      return;
    }

    setSaving(true);

    try {
      const response = editing
        ? await httpService.post(API_PROJECT_LABOUR_UPDATE_URL, {
            ...payload(),
            mtm_id: editing.mtmId,
          })
        : await httpService.post(API_PROJECT_LABOUR_STORE_URL, payload());

      const refusal = refusedWith(response);

      if (refusal) {
        toast.error(refusal);
        return;
      }

      toast.success(response?.data?.message || t('uiLabel.Saved'));
      resetAll();
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('hotelUi.payment.couldNotSave'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSearch = async () => {
    const vrNo = search.trim();

    if (!vrNo) {
      toast.error(t('moduleUi2.reAVoucher.enterVoucherToLookUp'));
      return;
    }

    setSearching(true);

    try {
      const response = await httpService.post(API_PROJECT_LABOUR_EDIT_URL, { vr_no: vrNo });
      const refusal = refusedWith(response);

      if (refusal) {
        toast.error(refusal);
        return;
      }

      const data = payloadOf(response);

      setSupplier({ id: Number(data.supplier), name: data.supplier_name || '' });
      setInvoiceNo(data.invoice_no || '');
      setInvoiceDate(data.invoice_date || '');
      setInvoiceDateOn(data.invoice_date ? new Date(data.invoice_date) : null);
      setNotes(data.notes || '');
      setDiscount(String(data.discount ?? 0));
      setPaid(String(data.paid ?? 0));

      const loaded = data.products || [];

      // The invoice comes back with building ids, not names. Without looking
      // them up every tagged line would read "Whole project" in the table --
      // a different thing entirely, and the wrong thing to show somebody who
      // is about to correct the line.
      const names = await buildingNamesFor(
        loaded.filter((row: any) => row.building_id).map((row: any) => Number(row.project_id)),
      );

      setRows(
        loaded.map((row: any, index: number) => ({
          key: `${row.product}-${index}`,
          product: row.product,
          productName: row.product_name,
          // The unit is the dropdown's to tell, and nothing was picked from it
          // here; the quantity reads plainly until the line is opened again.
          unit: '',
          qty: String(row.qty),
          price: String(row.price),
          projectId: row.project_id ?? '',
          projectName:
            projects.find((p) => Number(p.value) === Number(row.project_id))?.label || '',
          buildingId: row.building_id ?? '',
          buildingName: row.building_id ? names[Number(row.building_id)] || '' : '',
        })),
      );

      setEditingRowKey(null);
      setEditing({ mtmId: data.mtm_id, vrNo: data.vr_no });
      toast.info(t('moduleUi2.reAVoucher.voucherLoaded', { no: data.vr_no }));
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || t('moduleUi2.reAVoucher.couldNotFindInvoice'));
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <HelmetTitle title={t('tabLabel.Project Labour')} />

      {/* content-start on both columns: the two sides hold a different number
          of rows, and the shorter one is stretched to the taller one's height.
          Left to spread, its rows share out that spare height and open gaps
          between the fields. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* ---------------------------------------------------- the invoice */}
        <div className="grid grid-cols-1 content-start gap-2 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="supplier">{t('uiLabel.Select Supplier')}</label>
            <DdlMultiline
 id="supplier"
 name="supplier"
 acType="3"
 className=""
 value={supplier.id ? { value: supplier.id, label: supplier.name } : null}
 onSelect={(option: any) =>
                setSupplier({ id: Number(option?.value) || '', name: option?.label || '' })
              }
            />
          </div>

          {/* Notes finishes the supplier's row; the bill's own number and date
              then start the next one together, which is the order they are
              read off the paper bill in. */}
          <InputElement
 id="notes"
 name="notes"
 label={t('uiLabel.Notes')}
 placeholder={t('uiLabel.Notes')}
 className=""
 value={notes}
 onChange={(e) => setNotes(e.target.value)}
          />

          <InputElement
 id="invoice_no"
 name="invoice_no"
 label={t('uiLabel.Bill Number')}
 placeholder={t('uiLabel.Bill Number')}
 className=""
 value={invoiceNo}
 onChange={(e) => setInvoiceNo(e.target.value)}
          />

          <div className="text-left flex flex-col">
            <label htmlFor="invoice_date" className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
              {t('uiLabel.Bill Date')}
            </label>
            <InputDatePicker
 id="invoice_date"
 name="invoice_date"
 className="w-full px-3 py-1 "
 selectedDate={invoiceDateOn}
 setSelectedDate={setInvoiceDateOn}
 setCurrentDate={handleInvoiceDate}
            />
          </div>

          <InputElement
 id="discount"
 name="discount"
 type="number"
 label={t('uiLabel.Discount Amount')}
 placeholder="0"
 className=""
 value={discount}
 onChange={(e) => setDiscount(e.target.value)}
          />

          <InputElement
 id="paid"
 name="paid"
 type="number"
 label={t('uiLabel.Payment Amount')}
 placeholder="0"
 className=""
 disabled={isCashSupplier}
 value={paid}
 onChange={(e) => setPaid(e.target.value)}
            description={isCashSupplier ? t('moduleUi2.reAVoucher.cashBillPaidInFull') : undefined}
          />

          <div className="flex flex-col justify-end">
            <span className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Total Tk.')}</span>
            <span className="py-1 text-lg font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
              {thousandSeparator(total)}
            </span>
          </div>

          {/* Its own column beside the total rather than a line beneath it, so
              the two figures read side by side and the row keeps the height of
              the fields next to it. */}
          <div className="flex flex-col justify-end">
            <span className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Due Tk.')}</span>
            <span className="py-1 text-lg font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
              {thousandSeparator(due)}
            </span>
          </div>

          {/* Looking an old bill up belongs with the bill, not with the line
              being typed opposite.

              The label is carried for screen readers only. On show it would
              add its own line, and this row sits across from the buttons,
              which have none -- the two columns would stop level no longer.
              The placeholder and the magnifier say the same thing to the eye. */}
          <div className="sm:col-span-2">
            <label htmlFor="search" className="sr-only">
              {t('invoiceUi.searchInvoice')}
            </label>
            <div className="flex items-end">
              <div className="min-w-0 flex-1">
                <InputOnly
 id="search"
 name="search"
 value={search}
 placeholder={t('uiLabel.Voucher number')}
 label=""
 className="w-full py-1"
 onChange={(e: any) => setSearch(e.target.value)}
                />
              </div>
              {/* No gap, and -ml-px so the two borders sit on one line -- the
                  box and the button it belongs to read as one control. */}
              <ButtonLoading
                onClick={handleSearch}
                buttonLoading={searching}
                label=" "
                title={t('invoiceUi.searchInvoice')}
                className="-ml-px w-12 shrink-0 border border-gray-600 text-center hover:border-blue-500 sm:w-20"
                icon={<FiSearch className="text-lg" />}
              />
            </div>
          </div>
        </div>

        {/* -------------------------------------------------- the labour row */}
        <div className="grid grid-cols-1 content-start gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor="project_id">{t('reportUiA.connectedMember.selectProject')}</label>
            <Select
              id="project_id"
              name="project_id"
              className={SELECT_CLASS}
              value={draft.projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
            >
              <option value="">{t('uiLabel.Select project')}</option>
              {projects.map((project) => (
                <option key={project.value} value={project.value}>
                  {project.label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="building_id">{t('moduleUi2.reAVoucher.selectBuilding')}</label>
            <Select
              id="building_id"
              name="building_id"
              className={SELECT_CLASS}
              value={draft.buildingId}
              disabled={!draft.projectId}
              onChange={(e) => handleBuildingChange(e.target.value)}
            >
              <option value="">{t('uiLabel.Whole project (no single building)')}</option>
              {buildings.map((building) => (
                <option key={building.value} value={building.value}>
                  {building.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="product">{t('invoiceUi.labourSelectItem')}</label>
            <LabourDropdown
 id="product"
 name="product"
 className=""
 value={draft.product ? { value: draft.product, label: draft.productName } : null}
 onSelect={(option: any) =>
                setDraft((prev) => ({
                  ...prev,
                  product: Number(option?.value) || '',
                  productName: option?.label || '',
                  unit: option?.label_3 || '',
                  // The dropdown carries the item's unit rate in label_4; it is
                  // a starting point, not a decision -- the clerk can type over
                  // it, and what is typed is what is booked.
                  price: option?.label_4 ? String(option.label_4) : prev.price,
                }))
              }
            />
          </div>

          <div className="relative">
            <InputElement
 id="qty"
 name="qty"
 type="number"
 label={t('uiLabel.Quantity')}
 placeholder={t('uiLabel.Enter Quantity')}
 className=""
 value={draft.qty}
 onChange={(e) => setDraft((prev) => ({ ...prev, qty: e.target.value }))}
            />
            {/* Anchored to the foot of the field rather than a fixed distance
                from its top, so it stays centred in the box whatever the row
                height settles at. */}
            <span className="pointer-events-none absolute bottom-2 right-3 text-sm text-gray-500 dark:text-gray-400">
              {draft.unit}
            </span>
          </div>

          <InputElement
 id="price"
 name="price"
 type="number"
 label={t('uiLabel.Rate')}
 placeholder="0"
 className=""
 value={draft.price}
 onChange={(e) => setDraft((prev) => ({ ...prev, price: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
          />

          <div className="grid grid-cols-1 gap-1 sm:col-span-2 sm:grid-cols-4">
            {/* One button, two jobs — it has to say which it is about to do,
                or a correction silently becomes a duplicate line. */}
            <ButtonLoading
              onClick={handleAdd}
              label={editingRowKey ? t('uiLabel.Save Line') : t('uiLabel.Add New')}
              className="mr-0 whitespace-nowrap text-center"
              icon={
                editingRowKey ? (
                  <FiEdit2 className="mr-2 h-6 text-lg text-white" />
                ) : (
                  <FiPlus className="mr-2 h-6 text-lg text-white" />
                )
              }
            />
            {editingRowKey ? (
              <ButtonLoading
                onClick={handleCancelRowEdit}
                label={t('uiLabel.Cancel')}
                className="mr-0 whitespace-nowrap text-center"
                icon={<FiX className="mr-2 h-6 text-lg" />}
              />
            ) : (
              <ButtonLoading
                disabled={saving}
                onClick={handleSave}
                buttonLoading={saving}
                label={saving ? t('uiLabel.Saving...') : editing ? t('uiLabel.Update') : t('uiLabel.Save')}
                className="mr-0 whitespace-nowrap text-center"
                icon={<FiSave className="mr-2 h-6 text-lg" />}
              />
            )}
            <ButtonLoading
              onClick={resetAll}
              label={t('uiLabel.Reset')}
              className="mr-0 whitespace-nowrap p-2 text-center"
              icon={<FiRefreshCw className="mr-2 h-6 text-lg" />}
            />
            <ButtonLoading
              onClick={() => navigate('/dashboard')}
              label={t('uiLabel.Home')}
              className="mr-0 whitespace-nowrap p-2 text-center"
              icon={<FiHome className="mr-2 h-6 text-lg" />}
            />
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------ table */}
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-[760px] w-full text-left text-sm text-gray-500 dark:text-gray-400">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-700 dark:text-gray-200">
            <tr>
              <th scope="col" className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
              <th scope="col" className="px-2 py-2">{t('uiLabel.Item Name')}</th>
              <th scope="col" className="px-2 py-2">{t('uiLabel.Project / Building')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Quantity')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Rate')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Total')}</th>
              <th scope="col" className="w-16 px-2 py-2 text-center">{t('uiLabel.Action')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.key}
                className={
                  `border-b ${TABLE_LINE} ` +
                  (editingRowKey === row.key
                    ? 'bg-blue-50 dark:bg-blue-950'
                    : TABLE_BODY)
                }
              >
                <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center text-gray-900 dark:text-[rgb(var(--c-text))]">{index + 1}</td>
                <td className="px-2 py-2 font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {row.productName}
                </td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {row.projectName || '—'}
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {row.buildingName || t('uiLabel.Whole project')}
                  </span>
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {row.qty} {row.unit}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">{row.price}</td>
                <td className="px-2 py-2 text-right font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.qty || 0) * Number(row.price || 0))}
                </td>
                <td className="px-2 py-2">
                  <div className="flex items-center justify-center gap-3">
                    <Button
                      type="button"
                      aria-label={t('uiLabel.Edit line')}
                      title={t('uiLabel.Edit this line')}
                      onClick={() => handleEditRow(row.key)}
                      className={iconButtonQuiet('edit')}
                    >
                      <FiEdit2 />
                    </Button>
                    <Button
                      type="button"
                      aria-label={t('uiLabel.Remove line')}
                      title={t('uiLabel.Remove this line')}
                      onClick={() => handleRemove(row.key)}
                      className={iconButtonQuiet('danger')}
                    >
                      <FiTrash2 />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={TABLE_FOOT}>
              <td className="px-2 py-2" colSpan={5}>
                {t('uiLabel.Invoice Total')}
              </td>
              <td className="px-2 py-2 text-right">{thousandSeparator(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};

export default ProjectLabour;
