import { useRef, useState, type ReactNode } from 'react';
import { useDispatch } from 'react-redux';
import { FiEdit2, FiPlus, FiPrinter, FiRefreshCcw, FiSave, FiSearch, FiTrash2, FiXCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import useVoucherAutoEditSearch from '../../utils/hooks/useVoucherAutoEditSearch';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import { CARD, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../theme/surfaceStyles';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import {
  getProductionPurchaseForEdit,
  storeProductionPurchase,
  updateProductionPurchase,
} from './productionSlice';
import { VoucherPrintRegistry } from '../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../vouchers';

type Option = { value: string; label: string; label_3?: string; label_5?: string };

type PurchaseLine = {
  id: number;
  code: string;
  name: string;
  unit: string;
  qty: string;
  price: string;
  free: boolean;
};

const emptyLine = { code: '', name: '', unit: '', qty: '', price: '', free: false };

const dateFromIso = (value: string | null | undefined): Date | null => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

const isoFromDate = (date: Date | null): string =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/**
 * A purchase on a Production branch, with the supplier's free line (v4 খ-৯,
 * Phase 4).
 *
 * ⚠️ A FREE LINE IS ITS OWN ROW, PRICE 0 -- never a discount on the paid row.
 * The supplier's gift enters stock as a layer of its own at 0, beside the paid
 * layer at the price (see ProductionPurchasePosting). The old Purchase Invoice
 * drops a price-0 line, which is why this form exists at all.
 *
 * There is no scheme here: a sale earns free goods, a purchase is simply given
 * them, so the line is ticked in by hand.
 */
const ProductionPurchase = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();

  // `invoiceDate` is the SUPPLIER'S BILL DATE, beside its Bill No. The voucher
  // itself is dated by the server on the system's transaction date, as the
  // ordinary purchase is, and a correction never moves it.
  const [form, setForm] = useState({
    account: '',
    accountName: '',
    invoiceDate: '',
    invoiceNo: '',
    discountAmt: '',
    paidAmt: '',
    notes: '',
    lines: [] as PurchaseLine[],
  });
  const [line, setLine] = useState({ ...emptyLine });
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchNo, setSearchNo] = useState('');
  // Opened from a report's Edit button: the purchase is found as if its number
  // had been typed in the Find box.
  useVoucherAutoEditSearch({ setSearch: setSearchNo, triggerSearch: (no) => loadForEdit(no) });
  const [searching, setSearching] = useState(false);
  const [editing, setEditing] = useState<{ mtmId: string; vrNo: string; printId?: number } | null>(null);
  // The purchase Print prints when nothing is open: the one saved last. It is
  // printed by its id -- a Vr. No. alone repeats across branches.
  const [lastSaved, setLastSaved] = useState<{ id: number; vrNo: string } | null>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

  const lineSeq = useRef(0);
  const newLineId = () => -(++lineSeq.current);

  const setField = (name: string, value: any) => setForm((p) => ({ ...p, [name]: value }));

  const total = form.lines.reduce((sum, r) => sum + Number(r.qty) * Number(r.price), 0);
  const net = Math.max(0, total - (Number(form.discountAmt) || 0));

  // A cash supplier is always paid in full and the box is locked; anyone else
  // starts at 0 and may pay part -- the ordinary purchase's rule.
  const isCashSupplier = Number(form.account) === 17;
  const paid = isCashSupplier ? net.toFixed(2) : form.paidAmt;

  const handleSupplier = (option: any) =>
    setForm((p) => ({ ...p, account: option?.value || '', accountName: option?.label || '', paidAmt: '0' }));

  const handleLineProduct = (option: Option | null) =>
    setLine((p) => ({
      ...p,
      code: option?.value || '',
      name: option?.label || '',
      unit: option?.label_5 || '',
      // The dropdown carries the product's purchase price (label_3), as on the
      // ordinary Purchase Invoice; it may still be changed.
      price: p.free ? '0' : String(Number(option?.label_3) || ''),
    }));

  const addLine = () => {
    if (!line.code) return toast.error(t('production.purchase.pickProduct'));
    if (!line.qty || Number(line.qty) <= 0) return toast.error(t('production.purchase.enterQuantity'));
    if (!line.free && (line.price === '' || Number(line.price) <= 0)) {
      return toast.error(t('production.purchase.enterPriceOrFree'));
    }

    setForm((p) => ({
      ...p,
      lines: [
        ...p.lines,
        {
          id: newLineId(),
          code: line.code,
          name: line.name,
          unit: line.unit,
          qty: line.qty,
          price: line.free ? '0' : line.price,
          free: line.free,
        },
      ],
    }));
    setLine({ ...emptyLine });
    setEditingLineId(null);
  };

  const editLine = (id: number) => {
    const found = form.lines.find((r) => r.id === id);
    if (!found) return;
    setLine({
      code: found.code,
      name: found.name,
      unit: found.unit,
      qty: found.qty,
      price: found.price,
      free: found.free,
    });
    setEditingLineId(id);
  };

  const updateLine = () => {
    if (editingLineId === null) return;
    setForm((p) => ({
      ...p,
      lines: p.lines.map((r) =>
        r.id === editingLineId
          ? { ...r, qty: line.qty, price: line.free ? '0' : line.price, free: line.free }
          : r,
      ),
    }));
    setLine({ ...emptyLine });
    setEditingLineId(null);
  };

  const deleteLine = (id: number) => {
    setForm((p) => ({ ...p, lines: p.lines.filter((r) => r.id !== id) }));
    if (editingLineId === id) {
      setLine({ ...emptyLine });
      setEditingLineId(null);
    }
  };

  const resetForm = () => {
    setForm({
      account: '',
      accountName: '',
      invoiceDate: '',
      invoiceNo: '',
      discountAmt: '',
      paidAmt: '',
      notes: '',
      lines: [],
    });
    setLine({ ...emptyLine });
    setEditingLineId(null);
    setEditing(null);
    setSearchNo('');
  };

  // `given` is the number a report's Edit button sent; the Find box sends none.
  const loadForEdit = (given?: string) => {
    const invoiceNo = (given ?? searchNo).trim();
    if (!invoiceNo) return toast.error(t('production.purchase.enterVrNo'));

    setSearching(true);
    dispatch(
      getProductionPurchaseForEdit({ invoiceNo }, (response: any) => {
        setSearching(false);
        if (!response?.success) return toast.error(response?.message || t('production.purchase.couldNotLoad'));

        const found = response?.data?.data;
        if (!found?.mtmId) return toast.error(response?.message || t('production.purchase.notFound'));

        const lines: PurchaseLine[] = (found.products || []).map((r: any) => ({
          id: Number(r.id),
          code: String(r.product),
          name: r.product_name || '',
          unit: r.unit || '',
          qty: String(Number(r.qty)),
          price: String(Number(r.price)),
          free: Number(r.is_free) === 1,
        }));

        setForm({
          account: String(found.account ?? ''),
          accountName: found.accountName || '',
          invoiceDate: found.invoice_date ? String(found.invoice_date).slice(0, 10) : '',
          invoiceNo: found.invoice_no || '',
          discountAmt: Number(found.discount) > 0 ? String(Number(found.discount)) : '',
          paidAmt: String(Number(found.netpayment ?? 0)),
          notes: found.notes || '',
          lines,
        });
        setLine({ ...emptyLine });
        setEditingLineId(null);
        setEditing({
          mtmId: String(found.mtmId),
          vrNo: found.vr_no || invoiceNo,
          printId: Number(found.print_id) || undefined,
        });
        toast.success(t('production.purchase.editingVr', { vrNo: found.vr_no || invoiceNo }));
      }) as any,
    );
  };

  const save = () => {
    if (!form.account) return toast.error(t('production.purchase.selectSupplier'));
    if (!form.lines.length) return toast.error(t('production.purchase.addAtLeastOneItem'));
    if (!form.lines.some((r) => !r.free)) return toast.error(t('production.purchase.freeNeedsPaid'));
    if (paid === '' || Number(paid) < 0) return toast.error(t('production.purchase.enterPaid'));
    if (Number(paid) > net) return toast.error(t('production.purchase.paidOverNet'));

    setSaving(true);
    const payload: any = {
      account: form.account,
      accountName: form.accountName,
      invoice_date: form.invoiceDate || null,
      invoice_no: form.invoiceNo || null,
      discountAmt: Number(form.discountAmt) || 0,
      paymentAmt: Number(paid) || 0,
      notes: form.notes || null,
      table_data: form.lines.map((r) => ({
        product: Number(r.code),
        qty: Number(r.qty),
        price: Number(r.price),
        godown: null,
        free: r.free,
      })),
    };

    if (editing) payload.mtmId = editing.mtmId;

    dispatch(
      (editing ? updateProductionPurchase : storeProductionPurchase)(payload, (response: any) => {
        setSaving(false);
        if (response?.success) {
          toast.success(
            editing
              ? t('production.purchase.updated', { vrNo: editing.vrNo })
              : t('production.purchase.saved', { vrNo: response?.data?.data?.vr_no || '' }).trim(),
          );
          const savedId = editing ? editing.printId : Number(response?.data?.data?.id);
          const savedNo = editing ? editing.vrNo : response?.data?.data?.vr_no;
          setLastSaved(savedId && savedNo ? { id: savedId, vrNo: savedNo } : null);
          resetForm();
        } else {
          toast.error(response?.message || t('production.purchase.couldNotSave'));
        }
      }) as any,
    );
  };

  // The open purchase if one was found, else the one saved last. The paper is
  // the ordinary Purchase Invoice; a free row prints with its free mark.
  const printInvoice = () => {
    const target = editing?.printId
      ? { id: editing.printId, vrNo: editing.vrNo }
      : lastSaved;
    if (!target) return toast.info(t('production.purchase.printNothing'));
    handleVoucherPrint({ vr_no: target.vrNo, mtm_id: target.id });
  };

  // What the summary card reads out. Display only: what is saved is still
  // `total`, `net` and `paid` above.
  const money = (value: number) =>
    value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const due = Math.max(0, net - (Number(paid) || 0));

  // The Due band says how the purchase stands at a glance: money still owed to
  // the supplier, a bill paid in full, or nothing priced yet.
  const dueTone =
    due > 0
      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
      : net > 0
        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
        : 'bg-[rgb(var(--c-page))] text-[rgb(var(--c-text))]';

  return (
    // A container, so the columns answer to the room this screen really has --
    // the sidebar takes 290px the viewport breakpoints know nothing about.
    <div className="@container">
      {/* Breathing room under the title; HelmetTitle is shared, so it is spaced
          here rather than in it. No heading line of its own: the bar above
          already names the screen (owner). */}
      <div className="mb-4">
        <HelmetTitle title={t('production.purchase.title')} />
      </div>

      {/* A saved purchase is open: say which one, and how to let go of it. */}
      {editing && (
        <div
          className={`mb-3 flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-primary px-3 py-1.5 ${CARD}`}
        >
          <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-[rgb(var(--c-text))]">
            <FiEdit2 className="shrink-0 text-primary dark:text-[rgb(var(--c-text))]" />
            {t('production.purchase.editingVr', { vrNo: editing.vrNo })}
          </span>
          <ButtonLoading
            onClick={() => {
              resetForm();
              toast.info(t('production.purchase.backToNew'));
            }}
            buttonLoading={false}
            label={t('production.purchase.cancelEdit')}
            variant="outline"
            size="sm"
            className="h-7! whitespace-nowrap px-3!"
            icon={<FiXCircle className="text-base" />}
          />
        </div>
      )}

      {/* Two zones, as Production Sales. Left: whose bill it is and what was
          bought -- the lines sit right under the row that adds them. Right: the
          money -- what is paid now, what it all comes to, and Save beside the
          figures it commits. */}
      <div className="grid grid-cols-1 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <Step
            n={1}
            title={t('production.purchase.secBill')}
            aside={
              // Finding a saved purchase is the rarer job, so it rides in the
              // card's heading instead of taking a card of its own.
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="productionPurchaseSearch" className="text-xs text-[rgb(var(--c-text-muted))]">
                  {t('production.purchase.searchLabel')}
                </label>
                <div className="w-40">
                  <InputElement
                    id="productionPurchaseSearch"
                    name="searchNo"
                    label=""
                    placeholder={t('production.purchase.searchPlaceholder')}
                    value={searchNo}
                    onChange={(e: any) => setSearchNo(e.target.value)}
                    onKeyDown={(e: any) => {
                      if (e.key === 'Enter') loadForEdit();
                    }}
                    className="text-sm"
                  />
                </div>
                <ButtonLoading
                  onClick={() => loadForEdit()}
                  buttonLoading={searching}
                  label={searching ? t('production.purchase.finding') : t('production.purchase.find')}
                  variant="outline"
                  className="whitespace-nowrap px-3!"
                  icon={<FiSearch className="text-base" />}
                />
              </div>
            }
          >
            {/* Two and two on a narrow screen; one line beside the money column,
                so the bill fits a 1366px screen without scrolling. */}
            <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,3fr)_minmax(0,4fr)]">
              <Field label={t('production.purchase.supplier')}>
                <DdlMultiline
                  onSelect={handleSupplier}
                  value={form.account ? { value: form.account, label: form.accountName } : null}
                  acType={'3'}
                  placeholder={t('production.purchase.selectSupplier')}
                />
              </Field>
              <Field htmlFor="productionPurchaseBillNo" label={t('production.purchase.billNo')}>
                <InputElement
                  id="productionPurchaseBillNo"
                  name="invoiceNo"
                  label=""
                  placeholder={t('production.purchase.billNoPlaceholder')}
                  value={form.invoiceNo}
                  onChange={(e: any) => setField('invoiceNo', e.target.value)}
                  className="text-sm"
                />
              </Field>
              <Field htmlFor="productionPurchaseBillDate" label={t('production.purchase.billDate')}>
                <InputDatePicker
                  id="productionPurchaseBillDate"
                  name="invoiceDate"
                  selectedDate={dateFromIso(form.invoiceDate)}
                  setSelectedDate={(date) => setField('invoiceDate', isoFromDate(date))}
                  setCurrentDate={() => undefined}
                  className="text-sm"
                />
              </Field>
              <Field htmlFor="productionPurchaseNotes" label={t('production.purchase.note')}>
                <InputElement
                  id="productionPurchaseNotes"
                  name="notes"
                  label=""
                  placeholder={t('production.purchase.optional')}
                  value={form.notes}
                  onChange={(e: any) => setField('notes', e.target.value)}
                  className="text-sm"
                />
              </Field>
            </div>
          </Step>

          {/* The entry row and the lines it makes are one card: what is typed
              above lands in the table directly below. */}
          <section className={`shadow-xs ${CARD}`}>
            <div className="p-4">
              <StepHead n={2} title={t('production.purchase.secItems')} />

              {/* One line where there is room. Short of it, the switch and the
                  button drop under the boxes together -- never one alone. */}
              <div className="flex flex-wrap items-end gap-2">
                <Field label={t('production.purchase.product')} className="min-w-52 flex-[1_1_13rem]">
                  <ProductDropdown
                    id="productionPurchaseProduct"
                    name="productionPurchaseProduct"
                    onSelect={handleLineProduct}
                    defaultValue={line.code ? { value: line.code, label: line.name } : null}
                    value={line.code ? { value: line.code, label: line.name } : null}
                  />
                </Field>
                <Field
                  htmlFor="productionPurchaseQty"
                  label={t('production.purchase.quantity', { unit: line.unit ? `(${line.unit})` : '' })}
                  className="w-24"
                >
                  <InputElement
                    id="productionPurchaseQty"
                    name="qty"
                    type="number"
                    step="0.01"
                    label=""
                    placeholder="0"
                    value={line.qty}
                    onChange={(e: any) => setLine((p) => ({ ...p, qty: e.target.value }))}
                    className="text-right text-sm"
                  />
                </Field>
                <Field htmlFor="productionPurchasePrice" label={t('production.purchase.price')} className="w-24">
                  <InputElement
                    id="productionPurchasePrice"
                    name="price"
                    type="number"
                    step="0.01"
                    label=""
                    placeholder="0"
                    value={line.free ? '0' : line.price}
                    onChange={(e: any) => setLine((p) => ({ ...p, price: e.target.value }))}
                    disabled={line.free}
                    className="text-right text-sm"
                  />
                </Field>
                <div className="ml-auto flex items-center gap-3">
                  {/* As tall as the boxes, so the switch sits on their centre line. */}
                  <div className="flex h-[var(--control-height)] items-center">
                    <ToggleSwitch
                      label={t('production.purchase.free')}
                      checked={line.free}
                      onChange={(checked) => setLine((p) => ({ ...p, free: checked, price: checked ? '0' : p.price }))}
                    />
                  </div>
                  <ButtonLoading
                    onClick={editingLineId === null ? addLine : updateLine}
                    buttonLoading={false}
                    label={editingLineId === null ? t('production.purchase.addItem') : t('production.purchase.updateItem')}
                    className="whitespace-nowrap px-3!"
                    icon={editingLineId === null ? <FiPlus className="text-lg" /> : <FiEdit2 className="text-base" />}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border-t border-[rgb(var(--c-border))]">
              <table className={`w-full text-sm text-[rgb(var(--c-text))] ${TABLE_BODY}`}>
                <thead className={TABLE_HEAD}>
                  <tr className="text-[13px]">
                    <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center font-semibold">#</th>
                    <th className="px-3 py-2 text-left font-semibold">{t('production.purchase.product')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.purchase.qty')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.purchase.price')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.purchase.amount')}</th>
                    <th className="w-24 px-3 py-2 text-center font-semibold">{t('production.purchase.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {/* The tinted line is the one whose figures are up in the entry row. */}
                  {form.lines.map((row, index) => (
                    <tr
                      key={row.id}
                      className={`border-t border-[rgb(var(--c-border))] ${editingLineId === row.id ? 'bg-primary/5 dark:bg-white/5' : ''}`}
                    >
                      <td className="w-[1%] whitespace-nowrap px-2 py-1.5 text-center text-[rgb(var(--c-text-muted))]">{index + 1}</td>
                      <td className="px-3 py-1.5 font-medium">
                        {row.name}
                        {row.free && (
                          <span className="ml-2 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                            {t('production.purchase.freeMark')}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {thousandSeparator(Number(row.qty))}{' '}
                        <span className="text-xs text-[rgb(var(--c-text-muted))]">{row.unit}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {row.free ? '0' : thousandSeparator(Number(row.price))}
                      </td>
                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                        {row.free ? '0' : thousandSeparator(Number(row.qty) * Number(row.price))}
                      </td>
                      <td className="px-3 py-0.5">
                        <div className="flex items-center justify-center gap-1">
                          <IconButton
                            icon={<FiEdit2 />}
                            title={t('uiLabel.Edit')}
                            tone="primary"
                            className={ROW_ICON}
                            onClick={() => editLine(row.id)}
                          />
                          <IconButton
                            icon={<FiTrash2 />}
                            title={t('uiLabel.Delete')}
                            tone="danger"
                            className={ROW_ICON}
                            onClick={() => deleteLine(row.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                  {form.lines.length === 0 && (
                    <tr className="border-t border-[rgb(var(--c-border))]">
                      <td colSpan={6} className="px-4 py-6 text-center text-[rgb(var(--c-text-muted))]">
                        {t('production.purchase.noItemAdded')}
                      </td>
                    </tr>
                  )}
                </tbody>

                {/* The total under the lines it adds up -- on a narrow screen,
                    where the summary is a scroll away. Beside the table it
                    would only say the same figure twice. */}
                {form.lines.length > 0 && (
                  <tfoot className={`${TABLE_FOOT} @4xl:hidden`}>
                    <tr className="border-t border-[rgb(var(--c-border))]">
                      <td className="px-3 py-2" colSpan={4}>
                        {t('production.purchase.total')}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <Step n={3} title={t('production.purchase.secPayment')}>
            <div className="grid grid-cols-2 gap-3">
              <Field htmlFor="productionPurchaseDiscount" label={t('production.purchase.discount')}>
                <InputElement
                  id="productionPurchaseDiscount"
                  name="discountAmt"
                  type="number"
                  step="0.01"
                  label=""
                  placeholder="0"
                  value={form.discountAmt}
                  onChange={(e: any) => setField('discountAmt', e.target.value)}
                  className="text-right text-sm"
                />
              </Field>
              <Field htmlFor="productionPurchasePaid" label={t('production.purchase.paid')}>
                <InputElement
                  id="productionPurchasePaid"
                  name="paidAmt"
                  type="number"
                  step="0.01"
                  label=""
                  placeholder="0"
                  value={paid}
                  onChange={(e: any) => setField('paidAmt', e.target.value)}
                  disabled={isCashSupplier}
                  className="text-right text-sm font-semibold"
                />
              </Field>
            </div>
          </Step>

          {/* The sum, read top to bottom like a bill: what the lines come to,
              what comes off, what has been paid and what is left -- then the
              buttons that commit it. */}
          <section className={`p-4 shadow-xs ${CARD}`}>
            <div className="space-y-1.5">
              <SummaryRow label={t('production.purchase.total')} value={money(total)} dot="bg-sky-500" />
              <SummaryRow
                label={t('production.purchase.discount')}
                value={money(Number(form.discountAmt) || 0)}
                dot="bg-amber-500"
              />
              <div className="border-t border-[rgb(var(--c-border))] pt-1.5">
                <SummaryRow label={t('production.purchase.net')} value={money(net)} dot="bg-indigo-500" strong />
              </div>
              <SummaryRow label={t('production.purchase.paid')} value={money(Number(paid) || 0)} dot="bg-emerald-500" />
            </div>

            <div className={`mt-3 flex items-center justify-between gap-3 px-3 py-2.5 ${dueTone}`}>
              <span className="text-sm font-semibold">{t('production.purchase.due')}</span>
              <span className="text-2xl font-bold leading-8 tabular-nums">{money(due)}</span>
            </div>

            <div className="mt-3 flex gap-2">
              <ButtonLoading
                onClick={save}
                buttonLoading={saving}
                label={saving ? t('production.purchase.saving') : editing ? t('production.purchase.update') : t('production.purchase.save')}
                className="flex-1 whitespace-nowrap"
                icon={<FiSave className="text-lg" />}
              />
              <ButtonLoading
                onClick={resetForm}
                buttonLoading={false}
                label={t('production.purchase.reset')}
                variant="outline"
                className="whitespace-nowrap px-4!"
                icon={<FiRefreshCcw className="text-base" />}
              />
            </div>
            {/* A line to itself: the label carries the Vr. No. it will print. */}
            <ButtonLoading
              onClick={printInvoice}
              buttonLoading={false}
              label={editing ? t('production.purchase.printVr', { vrNo: editing.vrNo }) : lastSaved ? t('production.purchase.printVr', { vrNo: lastSaved.vrNo }) : t('production.purchase.print')}
              variant="outline"
              className="mt-2 w-full whitespace-nowrap"
              icon={<FiPrinter className="text-base" />}
            />
          </section>
        </div>
      </div>

      {/* <p className="text-xs text-gray-500 dark:text-gray-400">
        ফ্রি মাল নিজের সারিতে, দাম ০ — সরবরাহকারী যে মাল বিনামূল্যে দিয়েছেন, সেটি আলাদা সারিতে Free সুইচ চালু করে লিখুন। ফ্রি
        সারির মালও স্টকে ঢোকে (দাম ০-এর স্তরে), তাই স্টকের পরিমাণ ঠিক থাকে; মোট স্টক মূল্যও ঠিক থাকে।
      </p> */}
      <div className="hidden">
        <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={12} fontSize={12} />
      </div>
    </div>
  );
};

/* ================= LAYOUT PIECES ================= */
// ponytail: the same pieces as ProductionSales.tsx, copied; lift them into one
// shared file when a third screen takes this layout.

const LABEL = 'mb-1 block text-[13px] font-medium leading-4 text-[rgb(var(--c-text-muted))]';

/** The pressable area round a row's icon. */
const ROW_ICON = 'p-1.5 text-base hover:bg-[rgb(var(--c-page))]';

/** A card's heading: its number, its name, and anything that rides at the far end. */
const StepHead = ({ n, title, aside }: { n: number; title: string; aside?: ReactNode }) => (
  <div className="mb-3 flex flex-wrap items-center gap-2">
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold leading-none text-primary dark:bg-white/10 dark:text-[rgb(var(--c-text))]">
      {n}
    </span>
    <h2 className="text-sm font-semibold leading-5 text-[rgb(var(--c-text))]">{title}</h2>
    {aside ? <div className="ml-auto">{aside}</div> : null}
  </div>
);

/** One numbered step of the purchase, as a square-cornered card of its own. */
const Step = ({
  n,
  title,
  aside,
  children,
}: {
  n: number;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) => (
  <section className={`p-4 shadow-xs ${CARD}`}>
    <StepHead n={n} title={title} aside={aside} />
    {children}
  </section>
);

/** A label and the control under it. */
const Field = ({
  label,
  htmlFor,
  className = '',
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) => (
  <div className={`min-w-0 ${className}`}>
    <label htmlFor={htmlFor} className={LABEL}>
      {label}
    </label>
    {children}
  </div>
);

/** One line of the sum above the Due band. */
const SummaryRow = ({
  label,
  value,
  dot,
  strong = false,
}: {
  label: string;
  value: string;
  dot: string;
  strong?: boolean;
}) => (
  <div className="flex items-center justify-between gap-3">
    <span
      className={`flex items-center gap-2 text-sm ${strong ? 'font-semibold text-[rgb(var(--c-text))]' : 'text-[rgb(var(--c-text-muted))]'}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      {label}
    </span>
    <span className={`tabular-nums text-[rgb(var(--c-text))] ${strong ? 'text-lg font-bold' : 'text-base font-semibold'}`}>
      {value}
    </span>
  </div>
);

export default ProductionPurchase;
