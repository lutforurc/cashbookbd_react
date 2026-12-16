import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiEdit2, FiX, FiCheck, FiTrash2 } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import FormToggleField from '../../utils/utils-functions/FormToggleField';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import Pagination from '../../utils/utils-functions/Pagination';
import SelectOption from '../../utils/utils-functions/SelectOption';
import { getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import {
  SettingPayload,
  TrackingSetting,
  useAvailableProducts,
  useProductTrackingSettings,
} from './productTrackingSettingsSlice';
import { Input } from '../../utils/fields/FormControls';

const emptyForm: SettingPayload = {
  product_id: 0,
  branch_id: 0,
  coa4_id: 0,
  track_sales_bill: true,
  track_purchase_bill: true,
  track_cash_received: true,
  track_cash_payment: true,
  is_active: true,
};

/**
 * Where it is decided which products have their bills, receipts and payments
 * counted separately.
 *
 * Until a product is added here it does not appear on the Cash Received and
 * Cash Payment forms -- that is the opt-in rule, so money is never posted
 * against a product nobody meant to track.
 *
 * Deactivating stops new mappings but leaves the figures and reports already
 * recorded untouched. Delete is for a row added by mistake and is refused by
 * the server once anything has been recorded against it -- removing such a
 * setting would drop the product out of the Product-wise Receivable / Payable
 * list while its money stayed in the ledger.
 */
const ProductTrackingSettings = () => {
  const { t } = useTranslation();
  const {
    settings,
    loading,
    saving,
    error,
    search,
    setSearch,
    page,
    setPage,
    perPage,
    setPerPage,
    total,
    lastPage,
    create,
    update,
    toggle,
    remove,
  } = useProductTrackingSettings();

  const dispatch = useDispatch();
  const branchDdl = useSelector((state: any) => state.branchDdl);

  const [form, setForm] = useState<SettingPayload>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [partyName, setPartyName] = useState('');
  // The row the Delete box is asking about; null while it is closed.
  const [pendingDelete, setPendingDelete] = useState<TrackingSetting | null>(null);
  const { products: availableProducts } = useAvailableProducts(form.branch_id, form.coa4_id);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
  }, [dispatch]);

  // "All Branch" is a real choice here (id = 0), not the absence of one, so it
  // sits at the very top of the list.
  const branchOptions = useMemo(
    () => [
      { id: '0', name: t('uiLabel.All Branch') },
      ...((branchDdl?.protectedData?.data ?? []) as Array<{ id: any; name: string; name_local?: string }>).map((b) => ({
        ...b,
        id: String(b.id),
        name: b.name,
      })),
    ],
    [branchDdl?.protectedData?.data, t],
  );

  // While editing, the product being edited is itself absent from the list (it
  // is already configured), so it has to be put back by hand -- otherwise the
  // dropdown would show empty.
  const productOptions = useMemo(() => {
    const options = availableProducts.map((p) => ({ id: p.id, name: p.name }));

    if (editingId) {
      const current = settings.find((s) => s.id === editingId);
      if (current && !options.some((o) => o.id === current.product_id)) {
        options.unshift({ id: current.product_id, name: current.product_name ?? '' });
      }
    }

    return [{ id: 0, name: t('stockUi.tracking.selectProductOption') }, ...options];
  }, [availableProducts, editingId, settings, t]);

  const startEdit = (row: TrackingSetting) => {
    setEditingId(row.id);
    setPartyName(row.party_name ?? '');
    setForm({
      product_id: row.product_id,
      branch_id: row.branch_id,
      coa4_id: row.coa4_id,
      track_sales_bill: row.track_sales_bill,
      track_purchase_bill: row.track_purchase_bill,
      track_cash_received: row.track_cash_received,
      track_cash_payment: row.track_cash_payment,
      is_active: row.is_active,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setPartyName('');
    setForm(emptyForm);
  };

  const submit = async () => {
    if (!form.product_id) {
      toast.error(t('stockUi.tracking.selectAProduct'));
      return;
    }

    const result = editingId ? await update(editingId, form) : await create(form);

    if (result.ok) {
      toast.success(result.message || t('stockUi.tracking.saved'));
      cancelEdit();
    } else {
      toast.error(result.message);
    }
  };

  const flip = async (row: TrackingSetting) => {
    const result = await toggle(row.id, !row.is_active);
    if (!result.ok) toast.error(result.message);
  };

  const drop = async () => {
    const row = pendingDelete;

    if (!row) return;

    const result = await remove(row.id);
    setPendingDelete(null);

    if (result.ok) {
      toast.success(result.message || t('stockUi.tracking.deleted'));
      // The form still holds the row that no longer exists; saving from it
      // would ask the server to update a setting it has just dropped.
      if (editingId === row.id) cancelEdit();
    } else {
      // Refused because transactions already sit behind this setting. The
      // server's own words say what to do instead, so they are passed on.
      toast.error(result.message);
    }
  };

  /** Which party and branch the setting being deleted covers. */
  const scopeOf = (row: TrackingSetting) =>
    [
      row.coa4_id === 0 ? t('uiLabel.All parties') : row.party_name ?? t('stockUi.tracking.partyN', { id: row.coa4_id }),
      row.branch_id === 0 ? t('uiLabel.All Branch') : row.branch_name ?? t('stockUi.tracking.branchN', { id: row.branch_id }),
    ].join(' • ');

  /**
   * A tick or a cross for one of the five switches on a row.
   *
   * Five columns of the word "Yes" read as a wall of text, and the eye has to
   * spell each one out to find the row where something is off. A mark is read
   * at a glance, and the odd one out shows itself.
   *
   * The word stays in the title and for a screen reader: a tick alone tells
   * somebody who cannot see the colour nothing, and red-green is the pair
   * colour blindness takes first -- so the two marks differ in shape as well.
   */
  const flag = (on: boolean) => (
    <span
      className={`inline-flex ${on ? 'text-green-600' : 'text-gray-400'}`}
      title={on ? t('uiLabel.Yes') : t('uiLabel.No')}
      aria-label={on ? t('uiLabel.Yes') : t('uiLabel.No')}
      role="img"
    >
      {on ? <FiCheck size={16} strokeWidth={3} /> : <FiX size={16} strokeWidth={3} />}
    </span>
  );

  return (
    <div className="p-2">
      <HelmetTitle title={t('menuLabel.Product Tracking')} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ------------------ Add / Edit ------------------ */}
        <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-default">
          <h3 className="mb-3 text-lg font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
            {editingId ? t('stockUi.tracking.editSetting') : t('stockUi.tracking.addSetting')}
          </h3>

          <div className="grid grid-cols-1 gap-3">
            <DropdownCommon
 id="product_id"
 name="product_id"
 label={t('uiLabel.Product')}
 className=""
 value={String(form.product_id)}
 data={productOptions}
 onChange={(e) => setForm({ ...form, product_id: Number(e.target.value) })}
              description={t('stockUi.tracking.productHint')}
            />

            <div>
              <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900" htmlFor="coa4_id">
                {t('uiLabel.Customer / Supplier')}
              </label>
              {/* This one is a react-select, and its own styles paint the box a
                  darker grey than the native selects above and below it. The
                  classes land on the control (DdlMultiline forwards className
                  there), and the ! is what beats the library's own colour, so
                  all three boxes on this form read as one set. */}
              <DdlMultiline
 id="coa4_id"
 name="coa4_id"
 className="bg-[rgb(var(--c-surface))]! ! border-[rgb(var(--c-border))]! !"
 placeholder={t('uiLabel.For all parties')}
 value={form.coa4_id ? { value: String(form.coa4_id), label: partyName } : null}
 onSelect={(selected) => {
                  setForm({ ...form, coa4_id: selected ? Number(selected.value) : 0 });
                  setPartyName(selected?.label ?? '');
                }}
              />
              <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-gray-400">
                {t('stockUi.tracking.partyHint')}
              </p>
            </div>

            <div>
              <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900" htmlFor="branch_id">
                {t('uiLabel.Branch')}
              </label>
              <BranchDropdown
 id="branch_id"
 name="branch_id"
 className="w-full p-1 text-sm "
 branchDdl={branchOptions}
 value={String(form.branch_id)}
 onChange={(e) => setForm({ ...form, branch_id: Number(e.target.value) })}
              />
              <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-gray-400">
                {t('stockUi.tracking.branchHint')}
              </p>
            </div>

            {[
              ['track_sales_bill', t('uiLabel.Sales Bill'), t('stockUi.tracking.salesBillHint')],
              ['track_purchase_bill', t('uiLabel.Purchase Bill'), t('stockUi.tracking.purchaseBillHint')],
              ['track_cash_received', t('uiLabel.Cash Received'), t('stockUi.tracking.cashReceivedHint')],
              ['track_cash_payment', t('uiLabel.Cash Payment'), t('stockUi.tracking.cashPaymentHint')],
              ['is_active', t('uiLabel.Active'), t('stockUi.tracking.activeHint')],
            ].map(([key, label, hint]) => (
              // The same switch the branch setup screen uses for its settings,
              // so a setting reads the same wherever it is met. No bottom margin
              // of its own -- the grid above already spaces these rows.
              <FormToggleField
                key={key}
                label={label}
                description={hint}
                className=""
                checked={Boolean((form as any)[key])}
                onChange={(checked) => setForm({ ...form, [key]: checked })}
              />
            ))}

            {/* Left as ButtonLoading's own shape -- no height class, and the icon
                carries no margins of its own, because the button already spaces
                it. This is the Add Branch button, and these two should not be
                two different buttons. */}
            <div className="flex gap-2">
              <ButtonLoading
                onClick={submit}
                buttonLoading={saving}
                label={editingId ? t('uiLabel.Update') : t('uiLabel.Add')}
                icon={editingId ? <FiEdit2 size={15} /> : <FiPlus size={15} />}
              />
              {editingId ? (
                <ButtonLoading
                  onClick={cancelEdit}
                  buttonLoading={false}
                  label={t('uiLabel.Cancel')}
                  icon={<FiX size={15} />}
                />
              ) : null}
            </div>
          </div>
        </div>

        {/* ------------------ List ------------------ */}
        <div className="lg:col-span-2 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-default">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
              {/* The whole count, not this page's. It answers "how many are
                  set up", which does not change as the pages turn. */}
              {t('stockUi.tracking.trackedProducts', { n: total })}
            </h3>
            <div className="flex items-center gap-2 max-sm:w-full">
              {/* "All" sends an empty per_page; the endpoint then falls back to
                  its own default rather than returning everything, which is the
                  safer reading of a blank. */}
              <SelectOption
                onChange={(e) => setPerPage(Number(e.target.value) || 10)}
                className="w-20"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('uiLabel.Search product')}
                className="w-56 max-sm:w-auto max-sm:min-w-0 max-sm:flex-1 rounded-xs border border-[rgb(var(--c-border))] p-1 text-sm outline-none dark:text-[rgb(var(--c-text))]"
              />
            </div>
          </div>

          {error ? (
            <p className="rounded-sm bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
              {error}
            </p>
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && !error && settings.length === 0 ? (
            <p className="p-4 text-sm text-gray-500 dark:text-gray-400">
              {t('stockUi.tracking.emptyState')}
            </p>
          ) : null}

          {settings.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-500 dark:text-gray-400">
                <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-700 dark:text-gray-200">
                  <tr>
                    <th className="px-2 py-2">{t('uiLabel.Customer / Supplier')}</th>
                    <th className="px-2 py-2">{t('uiLabel.Product')}</th>
                    <th className="px-2 py-2 text-center">{t('uiLabel.Sales Bill')}</th>
                    <th className="px-2 py-2 text-center">{t('uiLabel.Purchase Bill')}</th>
                    <th className="px-2 py-2 text-center">{t('uiLabel.Received')}</th>
                    <th className="px-2 py-2 text-center">{t('uiLabel.Payment')}</th>
                    <th className="px-2 py-2 text-center">{t('uiLabel.Active')}</th>
                    <th className="px-2 py-2 text-center w-28">{t('uiLabel.Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]"
                    >
                      <td className="px-2 py-2">
                        {row.coa4_id === 0 ? (
                          <span className="text-gray-400">{t('uiLabel.All parties')}</span>
                        ) : (
                          row.party_name ?? row.coa4_id
                        )}
                      </td>
                      <td className="px-2 py-2 font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                        {row.product_name}
                      </td>
                      <td className="px-2 py-2 text-center">{flag(row.track_sales_bill)}</td>
                      <td className="px-2 py-2 text-center">{flag(row.track_purchase_bill)}</td>
                      <td className="px-2 py-2 text-center">{flag(row.track_cash_received)}</td>
                      <td className="px-2 py-2 text-center">{flag(row.track_cash_payment)}</td>
                      <td className="px-2 py-2 text-center">{flag(row.is_active)}</td>
                      <td className="px-2 py-2 text-center">
                        <Button
                          onClick={() => startEdit(row)}
                          className="mr-2 text-blue-600"
                          title={t('uiLabel.Edit')}
                        >
                          <FiEdit2 />
                        </Button>
                        <Button
                          onClick={() => flip(row)}
                          className={row.is_active ? 'mr-2 text-red-500' : 'mr-2 text-green-600'}
                          title={row.is_active ? t('stockUi.tracking.deactivate') : t('stockUi.tracking.activate')}
                        >
                          {row.is_active ? <FiX /> : <FiCheck />}
                        </Button>
                        <Button
                          onClick={() => setPendingDelete(row)}
                          disabled={saving}
                          className="text-red-600 disabled:opacity-40"
                          title={t('uiLabel.Delete')}
                        >
                          <FiTrash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* Only once there is more than a page of them. A single page of
              settings gets no page buttons to read past. */}
          {!error && lastPage > 1 ? (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <Pagination
                currentPage={page}
                totalPages={lastPage}
                handlePageChange={setPage}
              />
            </div>
          ) : null}
        </div>
      </div>

      {/* ================= Confirmation Modal ================= */}
      <ConfirmModal
        show={pendingDelete !== null}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <>
            {t('stockUi.tracking.deleteAsk')}
            <span className="block font-bold mt-1">{pendingDelete?.product_name} ?</span>
            <span className="block text-sm mt-1 text-gray-500 dark:text-gray-400">
              {pendingDelete ? scopeOf(pendingDelete) : ''}
            </span>
          </>
        }
        loading={saving}
        onCancel={() => setPendingDelete(null)}
        onConfirm={drop}
        className="bg-danger hover:bg-danger/90"
      />
    </div>
  );
};

export default ProductTrackingSettings;
