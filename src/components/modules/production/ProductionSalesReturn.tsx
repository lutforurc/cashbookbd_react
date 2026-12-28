import { useState, type ReactNode } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiEdit2, FiPlus, FiRefreshCcw, FiSave, FiSearch, FiTrash2, FiXCircle } from 'react-icons/fi';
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
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import {
  getProductionSalesReturnForEdit,
  storeProductionSalesReturn,
  updateProductionSalesReturn,
} from './productionSlice';
import { branchTodayIso } from './branchDate';
import { useOnTrxDateChange } from '../../utils/hooks/useTrxDateSync';

type Option = { value: string; label: string; label_3?: string; label_5?: string };

type ReturnLine = {
  id: number;
  code: string;
  name: string;
  unit: string;
  qty: string;
  price: string;
};

const emptyLine = { code: '', name: '', unit: '', qty: '', price: '' };

// The shared picker works in Date objects; the form and the API keep ISO,
// parsed in local time so the day never shifts.
const dateFromIso = (value: string | null | undefined): Date | null => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

const isoFromDate = (date: Date | null): string =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/**
 * A sales return raised against a Production branch's sale.
 *
 * ⚠️ THE ORIGINAL SALE INVOICE IS REQUIRED. The returned goods go back into
 * stock at what they cost when they were sold (owner's decision #13), and that
 * cost is read from the named invoice's own FIFO layers -- not from the price
 * being refunded, which is what the ordinary Sales Return does (doc গ-৪). The
 * ledger rows are the ordinary return's, to the head.
 */
const ProductionSalesReturn = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const trxDt = useSelector((s: any) => s.settings?.data?.trx_dt);
  const today = () => branchTodayIso(trxDt);

  const [form, setForm] = useState({
    account: '',
    accountName: '',
    invoiceNo: '',
    invoiceDate: today(),
    discountAmt: '',
    receivedAmt: '',
    notes: '',
    products: [] as ReturnLine[],
  });
  const [line, setLine] = useState({ ...emptyLine });
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  // The voucher being corrected, found by its Vr. No. Null means this screen is
  // writing a new return.
  const [searchNo, setSearchNo] = useState('');
  // Opened from a report's Edit button: the return is found as if its number
  // had been typed in the Find box.
  useVoucherAutoEditSearch({ setSearch: setSearchNo, triggerSearch: (no) => loadForEdit(no) });
  const [searching, setSearching] = useState(false);
  const [editing, setEditing] = useState<{ mtmId: string; vrNo: string } | null>(null);

  const setField = (name: string, value: any) => setForm((p) => ({ ...p, [name]: value }));

  // Day Close (here, another tab or another PC) moves a new entry's date along;
  // a date the user changed, or a saved entry being edited, stays as it is.
  useOnTrxDateChange((before, after) => {
    if (editing) return;
    setForm((p) => (p.invoiceDate === branchTodayIso(before) ? { ...p, invoiceDate: branchTodayIso(after) } : p));
  });

  const total = form.products.reduce((sum, r) => sum + Number(r.qty) * Number(r.price), 0);
  const refundTotal = Math.max(0, total - (Number(form.discountAmt) || 0));

  // "Cash Payment" is the cash actually handed back, and it is what the server
  // reads as netpayment -- as on the ordinary Sales Return. The cash customer
  // (account 17) is paid the whole refund and the box is locked; any other
  // customer starts empty, meaning 0 (the return only reduces what they owe) and may be
  // paid part or all of it in cash.
  const isCashCustomer = Number(form.account) === 17;
  const cashPayment = isCashCustomer ? (refundTotal > 0 ? refundTotal.toFixed(2) : '') : form.receivedAmt;

  const handleCustomer = (option: any) =>
    setForm((p) => ({ ...p, account: option?.value || '', accountName: option?.label || '', receivedAmt: '' }));

  const handleLineProduct = (option: Option | null) =>
    setLine((p) => ({ ...p, code: option?.value || '', name: option?.label || '', unit: option?.label_5 || '' }));

  const addLine = () => {
    if (!line.code) return toast.error(t('production.salesReturn.pickProduct'));
    if (!line.qty || Number(line.qty) <= 0) return toast.error(t('production.salesReturn.enterQuantity'));
    if (line.price === '' || Number(line.price) < 0) return toast.error(t('production.salesReturn.enterRefundPrice'));
    setForm((p) => ({
      ...p,
      products: [
        ...p.products,
        { id: Date.now(), code: line.code, name: line.name, unit: line.unit, qty: line.qty, price: line.price },
      ],
    }));
    setLine({ ...emptyLine });
    setEditingLineId(null);
  };

  const editLine = (id: number) => {
    const found = form.products.find((r) => r.id === id);
    if (!found) return;
    setLine({ code: found.code, name: found.name, unit: found.unit, qty: found.qty, price: found.price });
    setEditingLineId(id);
  };

  const updateLine = () => {
    if (editingLineId === null) return;
    setForm((p) => ({
      ...p,
      products: p.products.map((r) =>
        r.id === editingLineId ? { ...r, code: line.code, name: line.name, unit: line.unit, qty: line.qty, price: line.price } : r,
      ),
    }));
    setLine({ ...emptyLine });
    setEditingLineId(null);
  };

  const deleteLine = (id: number) => {
    setForm((p) => ({ ...p, products: p.products.filter((r) => r.id !== id) }));
    if (editingLineId === id) {
      setLine({ ...emptyLine });
      setEditingLineId(null);
    }
  };

  const resetForm = () => {
    setForm({
      account: '',
      accountName: '',
      invoiceNo: '',
      invoiceDate: today(),
      discountAmt: '',
      receivedAmt: '',
      notes: '',
      products: [],
    });
    setLine({ ...emptyLine });
    setEditingLineId(null);
    setEditing(null);
    setSearchNo('');
  };

  // Find a posted return by its Vr. No. and fill the form from it. The server
  // answers by voucher_type, by name, so a number from another type is simply
  // not found rather than read as a sale return.
  // `given` is the number a report's Edit button sent; the Find box sends none.
  const loadForEdit = (given?: string) => {
    const invoiceNo = (given ?? searchNo).trim();
    if (!invoiceNo) return toast.error(t('production.salesReturn.enterVrNo'));

    setSearching(true);
    dispatch(
      getProductionSalesReturnForEdit(invoiceNo, (response: any) => {
        setSearching(false);
        if (!response?.success) return toast.error(response?.message || t('production.salesReturn.couldNotLoad'));

        const found = response?.data?.data;
        if (!found?.mtmId) return toast.error(response?.message || t('production.salesReturn.notFound'));

        const products: ReturnLine[] = (found.products || []).map((r: any) => ({
          id: Number(r.id),
          code: String(r.product),
          name: r.product_name || '',
          unit: r.unit || '',
          qty: String(Number(r.qty)),
          price: String(Number(r.price)),
        }));

        setForm({
          account: String(found.account ?? ''),
          accountName: found.accountName || '',
          invoiceNo: found.invoice_no || '',
          // The server sends the original sale's own date when the stored one is
          // empty, so this never silently becomes today.
          invoiceDate: found.invoice_date ? String(found.invoice_date).slice(0, 10) : today(),
          discountAmt: Number(found.discount) > 0 ? String(Number(found.discount)) : '',
          // The real cash paid, not the refund total. A reloaded credit return
          // with a part refund must show that part.
          receivedAmt: String(Number(found.cash_payment ?? found.netpayment) || ''),
          notes: found.notes || '',
          products,
        });
        setLine({ ...emptyLine });
        setEditingLineId(null);
        setEditing({ mtmId: String(found.mtmId), vrNo: found.vr_no || invoiceNo });
        toast.success(t('production.salesReturn.editingVr', { vrNo: found.vr_no || invoiceNo }));
      }) as any,
    );
  };

  const cancelEdit = () => {
    resetForm();
    toast.info(t('production.salesReturn.backToNew'));
  };

  const save = () => {
    if (!form.account) return toast.error(t('production.salesReturn.selectCustomer'));
    if (!form.invoiceNo) return toast.error(t('production.salesReturn.originalInvoiceRequired'));
    if (!form.products.length) return toast.error(t('production.salesReturn.addAtLeastOneItem'));
    if (Number(cashPayment) < 0) return toast.error(t('production.salesReturn.enterCashPayment'));
    if (Number(cashPayment) > refundTotal) return toast.error(t('production.salesReturn.cashPaymentOverRefund'));

    setSaving(true);
    const payload: any = {
      supplier_id: form.account,
      sales_invoice_number: form.invoiceNo,
      sales_invoice_date: form.invoiceDate,
      total,
      discount: Number(form.discountAmt) || 0,
      netpayment: Number(cashPayment) || 0,
      notes: form.notes || null,
      table_data: form.products.map((r) => ({
        code: Number(r.code),
        qty: Number(r.qty),
        price: Number(r.price),
      })),
    };

    // The edit endpoint corrects the voucher under its own number; the number
    // is what the server hashes into `mtmId`, so it must travel back unchanged.
    if (editing) payload.mtmId = editing.mtmId;

    const action = editing
      ? updateProductionSalesReturn(payload, (response: any) => {
          setSaving(false);
          if (response?.success) {
            toast.success(t('production.salesReturn.updated', { vrNo: editing.vrNo }).trim());
            resetForm();
          } else {
            toast.error(response?.message || t('production.salesReturn.couldNotUpdate'));
          }
        })
      : storeProductionSalesReturn(payload, (response: any) => {
          setSaving(false);
          if (response?.success) {
            toast.success(t('production.salesReturn.saved', { vrNo: response?.data?.data?.vr_no || '' }).trim());
            resetForm();
          } else {
            toast.error(response?.message || t('production.salesReturn.couldNotSave'));
          }
        });

    dispatch(action as any);
  };

  // What the summary card reads out. Display only: what is saved is still
  // `total`, the discount and `cashPayment` above.
  const money = (value: number) =>
    value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    // A container, so the columns answer to the room this screen really has --
    // the sidebar takes width the viewport breakpoints know nothing about.
    <div className="@container">
      {/* Breathing room under the title; HelmetTitle is shared, so it is spaced
          here rather than in it. No heading line of its own: the bar above
          already names the screen (owner). */}
      <div className="mb-4">
        <HelmetTitle title={t('production.salesReturn.title')} />
      </div>

      {/* A saved return is open: say which one, and how to let go of it. */}
      {editing && (
        <div
          className={`mb-3 flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-primary px-3 py-1.5 ${CARD}`}
        >
          <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-[rgb(var(--c-text))]">
            <FiEdit2 className="shrink-0 text-primary dark:text-[rgb(var(--c-text))]" />
            {t('production.salesReturn.editingVr', { vrNo: editing.vrNo })}
          </span>
          <ButtonLoading
            onClick={cancelEdit}
            buttonLoading={false}
            label={t('production.salesReturn.cancelEdit')}
            variant="outline"
            size="sm"
            className="h-7! whitespace-nowrap px-3!"
            icon={<FiXCircle className="text-base" />}
          />
        </div>
      )}

      {/* Two zones, as on Production Sales. Left: who is returning, against
          which sale, and what -- the lines sit right under the row that adds
          them. Right: the money -- what comes off, what is handed back, the
          refund it comes to, and Save beside the figures it commits. */}
      <div className="grid grid-cols-1 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <Step
            n={1}
            title={t('production.salesReturn.secSale')}
            aside={
              // Correct an existing return under its own number. The server looks
              // it up by its production mark, so a number from another screen is
              // refused. The rarer job, so it rides in the card's heading
              // instead of taking a card of its own.
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="productionReturnSearch" className="text-xs text-[rgb(var(--c-text-muted))]">
                  {t('production.salesReturn.searchLabel')}
                </label>
                <div className="w-40">
                  <InputElement
                    id="productionReturnSearch"
                    name="searchNo"
                    label=""
                    placeholder={t('production.salesReturn.searchPlaceholder')}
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
                  label={searching ? t('production.salesReturn.finding') : t('production.salesReturn.find')}
                  variant="outline"
                  className="whitespace-nowrap px-3!"
                  icon={<FiSearch className="text-base" />}
                />
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
              <Field label={t('production.salesReturn.customer')}>
                <DdlMultiline
                  onSelect={handleCustomer}
                  value={form.account ? { value: form.account, label: form.accountName } : null}
                  acType={'3'}
                  placeholder={t('production.salesReturn.selectCustomer')}
                />
              </Field>
              <Field htmlFor="productionReturnInvoiceNo" label={t('production.salesReturn.originalInvoiceNo')}>
                <InputElement
                  id="productionReturnInvoiceNo"
                  name="invoiceNo"
                  label=""
                  placeholder={t('production.salesReturn.originalInvoicePlaceholder')}
                  value={form.invoiceNo}
                  onChange={(e: any) => setField('invoiceNo', e.target.value)}
                  className="text-sm"
                />
              </Field>
              <Field htmlFor="productionReturnInvoiceDate" label={t('production.salesReturn.originalSaleDate')}>
                <InputDatePicker
                  id="productionReturnInvoiceDate"
                  name="invoiceDate"
                  selectedDate={dateFromIso(form.invoiceDate)}
                  setSelectedDate={(date) => setField('invoiceDate', isoFromDate(date))}
                  setCurrentDate={() => undefined}
                  className="w-full text-sm"
                />
              </Field>
              <Field htmlFor="returnNotes" label={t('production.salesReturn.note')}>
                <InputElement
                  id="returnNotes"
                  name="notes"
                  label=""
                  placeholder={t('production.salesReturn.optional')}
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
              <StepHead n={2} title={t('production.salesReturn.secItems')} />

              {/* One line where there is room; short of it the button drops
                  under the boxes. */}
              <div className="flex flex-wrap items-end gap-2">
                <Field label={t('production.salesReturn.returnedProduct')} className="min-w-52 flex-[1_1_13rem]">
                  <ProductDropdown
                    id="returnProduct"
                    name="returnProduct"
                    onSelect={handleLineProduct}
                    defaultValue={line.code ? { value: line.code, label: line.name } : null}
                    value={line.code ? { value: line.code, label: line.name } : null}
                  />
                </Field>
                {/* ⚠️ The width goes on the Field WRAPPER, never on InputElement's
                    own className: that one lands on the <input>. */}
                <Field
                  htmlFor="returnQty"
                  label={t('production.salesReturn.quantity', { unit: line.unit ? `(${line.unit})` : '' })}
                  className="w-24"
                >
                  <InputElement
                    id="returnQty"
                    name="returnQty"
                    type="number"
                    step="0.01"
                    label=""
                    placeholder="0"
                    value={line.qty}
                    onChange={(e: any) => setLine((p) => ({ ...p, qty: e.target.value }))}
                    className="text-right text-sm"
                  />
                </Field>
                <Field htmlFor="returnPrice" label={t('production.salesReturn.refundPrice')} className="w-28">
                  <InputElement
                    id="returnPrice"
                    name="returnPrice"
                    type="number"
                    step="0.01"
                    label=""
                    placeholder="0"
                    value={line.price}
                    onChange={(e: any) => setLine((p) => ({ ...p, price: e.target.value }))}
                    className="text-right text-sm"
                  />
                </Field>
                <div className="ml-auto">
                  <ButtonLoading
                    onClick={editingLineId === null ? addLine : updateLine}
                    buttonLoading={false}
                    label={editingLineId === null ? t('production.salesReturn.addItem') : t('production.salesReturn.updateItem')}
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
                    <th className="px-3 py-2 text-left font-semibold">{t('production.salesReturn.product')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.salesReturn.qty')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.salesReturn.refundPrice')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.salesReturn.amount')}</th>
                    <th className="w-24 px-3 py-2 text-center font-semibold">{t('production.salesReturn.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {/* The tinted line is the one whose figures are up in the entry row. */}
                  {form.products.map((row, index) => (
                    <tr
                      key={row.id}
                      className={`border-t border-[rgb(var(--c-border))] ${editingLineId === row.id ? 'bg-primary/5 dark:bg-white/5' : ''}`}
                    >
                      <td className="w-[1%] whitespace-nowrap px-2 py-1.5 text-center text-[rgb(var(--c-text-muted))]">{index + 1}</td>
                      <td className="px-3 py-1.5 font-medium">
                        {row.name}
                        {/* Price 0 IS the free row -- the server reads it the same
                            way (return_price = 0), so no extra flag is carried. */}
                        {Number(row.price) === 0 && (
                          <span className="ml-2 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                            {t('production.salesReturn.freeMark')}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {thousandSeparator(Number(row.qty))}{' '}
                        <span className="text-xs text-[rgb(var(--c-text-muted))]">{row.unit}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{thousandSeparator(Number(row.price))}</td>
                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                        {thousandSeparator(Number(row.qty) * Number(row.price))}
                      </td>
                      <td className="px-3 py-0.5">
                        <div className="flex items-center justify-center gap-1">
                          <IconButton
                            icon={<FiEdit2 />}
                            title={t('production.salesReturn.editItem')}
                            tone="primary"
                            className={ROW_ICON}
                            onClick={() => editLine(row.id)}
                          />
                          <IconButton
                            icon={<FiTrash2 />}
                            title={t('production.salesReturn.deleteItem')}
                            tone="danger"
                            className={ROW_ICON}
                            onClick={() => deleteLine(row.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                  {form.products.length === 0 && (
                    <tr className="border-t border-[rgb(var(--c-border))]">
                      <td colSpan={6} className="px-4 py-6 text-center text-[rgb(var(--c-text-muted))]">
                        {t('production.salesReturn.noItemAdded')}
                      </td>
                    </tr>
                  )}
                </tbody>

                {/* The total under the lines it adds up -- on a narrow screen,
                    where the summary is a scroll away. Beside the table it
                    would only say the same figure twice. */}
                {form.products.length > 0 && (
                  <tfoot className={`${TABLE_FOOT} @4xl:hidden`}>
                    <tr className="border-t border-[rgb(var(--c-border))]">
                      <td className="px-3 py-2" colSpan={4}>
                        {t('production.salesReturn.total')}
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
          <Step n={3} title={t('production.salesReturn.secRefund')}>
            <div className="grid grid-cols-2 gap-3">
              <Field htmlFor="returnDiscount" label={t('production.salesReturn.discount')}>
                <InputElement
                  id="returnDiscount"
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
              <Field htmlFor="returnReceived" label={t('production.salesReturn.cashPayment')}>
                <InputElement
                  id="returnReceived"
                  name="receivedAmt"
                  type="number"
                  step="0.01"
                  label=""
                  placeholder="0"
                  value={cashPayment}
                  onChange={(e: any) => setField('receivedAmt', e.target.value)}
                  disabled={isCashCustomer}
                  className="text-right text-sm font-semibold"
                />
              </Field>
            </div>
          </Step>

          {/* The sum, read top to bottom like a receipt: what the lines come
              to, what comes off, the refund that leaves -- the figure this
              screen is for, so it is the big one -- and how much of it is paid
              in cash. Then the buttons that commit it. */}
          <section className={`p-4 shadow-xs ${CARD}`}>
            <div className="space-y-1.5">
              <SummaryRow label={t('production.salesReturn.total')} value={money(total)} dot="bg-sky-500" />
              <SummaryRow
                label={t('production.salesReturn.discount')}
                value={money(Number(form.discountAmt) || 0)}
                dot="bg-amber-500"
              />
            </div>

            <div
              className={`mt-3 flex items-center justify-between gap-3 px-3 py-2.5 ${
                refundTotal > 0
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
                  : 'bg-[rgb(var(--c-page))] text-[rgb(var(--c-text))]'
              }`}
            >
              <span className="text-sm font-semibold">{t('production.salesReturn.refundTotal')}</span>
              <span className="text-2xl font-bold leading-8 tabular-nums">{money(refundTotal)}</span>
            </div>

            <div className="mt-3">
              <SummaryRow
                label={t('production.salesReturn.cashPayment')}
                value={money(Number(cashPayment) || 0)}
                dot="bg-emerald-500"
              />
            </div>

            <div className="mt-3 flex gap-2">
              <ButtonLoading
                onClick={save}
                buttonLoading={saving}
                label={saving ? t('production.salesReturn.saving') : editing ? t('production.salesReturn.update') : t('production.salesReturn.save')}
                className="flex-1 whitespace-nowrap"
                icon={<FiSave className="text-lg" />}
              />
              <ButtonLoading
                onClick={resetForm}
                buttonLoading={false}
                label={t('production.salesReturn.reset')}
                variant="outline"
                className="whitespace-nowrap px-4!"
                icon={<FiRefreshCcw className="text-base" />}
              />
            </div>
          </section>
        </div>
      </div>

      {/* <p className="text-xs text-gray-500 dark:text-gray-400">
        The refund is on the paid quantity. The returned goods re-enter stock at the original sale's FIFO
        cost, so the profit the sale showed is not inflated by the return. A free row (price 0) comes back
        with the paid quantity it was earned on -- the server works out how many, and the last return
        settles what is left over.
      </p> */}
    </div>
  );
};

/* ================= LAYOUT PIECES =================
   The same pieces Production Sales draws itself with, so the two screens read
   as one design. */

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

/** One numbered step of the return, as a square-cornered card of its own. */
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

/** One line of the sum round the refund band. */
const SummaryRow = ({ label, value, dot }: { label: string; value: string; dot: string }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="flex items-center gap-2 text-sm text-[rgb(var(--c-text-muted))]">
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      {label}
    </span>
    <span className="text-base font-semibold tabular-nums text-[rgb(var(--c-text))]">{value}</span>
  </div>
);

export default ProductionSalesReturn;
