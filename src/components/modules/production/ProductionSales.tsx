import { useRef, useState, type ReactNode } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiEdit2, FiPlus, FiPrinter, FiRefreshCcw, FiSave, FiSearch, FiTrash2, FiXCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import useVoucherAutoEditSearch from '../../utils/hooks/useVoucherAutoEditSearch';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import { CARD, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../theme/surfaceStyles';
import InputElement from '../../utils/fields/InputElement';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import StockShortageModal, { StockShortage } from '../../utils/components/StockShortageModal';
import {
  getProductionSaleForEdit,
  matchProductionScheme,
  storeProductionSale,
  updateProductionSale,
} from './productionSlice';
import { branchTodayIso } from './branchDate';
import { useOnTrxDateChange } from '../../utils/hooks/useTrxDateSync';
import { VoucherPrintRegistry } from '../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../vouchers';

type Option = { value: string; label: string; label_4?: string; label_5?: string };

type SaleLine = {
  id: number;
  code: string;
  name: string;
  unit: string;
  qty: string;
  price: string;
  free: boolean;
  schemeId: number | null;
};

const emptyLine = { code: '', name: '', unit: '', qty: '', price: '', free: false };

/**
 * A sale on a Production branch, with free goods (v4 খ-৯, Phase 3).
 *
 * ⚠️ A FREE LINE IS ITS OWN ROW, PRICE 0 (owner, 4 Nov 2026) -- never a
 * discount on the paid row. The old Sales Invoice refuses such a line, which is
 * why this form exists at all. The server writes both rows as ordinary invoice
 * lines; the "ফ্রি" mark is kept beside them and the paper reads it.
 *
 * A matched scheme adds its free row on its own, so the clerk never has to work
 * out 100-for-2 by hand; the free row can also be ticked in by hand for a gift
 * no scheme covers.
 */
const ProductionSales = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const trxDt = useSelector((s: any) => s.settings?.data?.trx_dt);
  const today = () => branchTodayIso(trxDt);

  const [form, setForm] = useState({
    account: '',
    accountName: '',
    invoiceDate: today(),
    discountAmt: '',
    receivedAmt: '',
    notes: '',
    lines: [] as SaleLine[],
  });
  const [line, setLine] = useState({ ...emptyLine });
  const [editingLineId, setEditingLineId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchNo, setSearchNo] = useState('');
  // Opened from a report's Edit button: the sale is found as if its number
  // had been typed in the Find box.
  useVoucherAutoEditSearch({ setSearch: setSearchNo, triggerSearch: (no) => loadForEdit(no) });
  const [searching, setSearching] = useState(false);
  const [editing, setEditing] = useState<{ mtmId: string; vrNo: string; printId?: number } | null>(null);
  // The invoice Print prints when nothing is open: the one saved last. It is
  // printed by its id -- a Vr. No. alone repeats across branches.
  const [lastSaved, setLastSaved] = useState<{ id: number; vrNo: string } | null>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  // Not enough stock: the invoice is held here while the seller is asked.
  const [stockWarning, setStockWarning] = useState<(StockShortage & { payload: any }) | null>(null);

  // A line added here has no server id yet; negative numbers keep them apart
  // from the ids an existing invoice brings back (always positive), so a
  // scheme's free row can never share a key with its own paid row.
  const lineSeq = useRef(0);
  const newLineId = () => -(++lineSeq.current);

  const setField = (name: string, value: any) => setForm((p) => ({ ...p, [name]: value }));

  // Day Close (here, another tab or another PC) moves a new entry's date along;
  // a date the user changed, or a saved entry being edited, stays as it is.
  useOnTrxDateChange((before, after) => {
    if (editing) return;
    setForm((p) => (p.invoiceDate === branchTodayIso(before) ? { ...p, invoiceDate: branchTodayIso(after) } : p));
  });

  const total = form.lines.reduce((sum, r) => sum + Number(r.qty) * Number(r.price), 0);
  const net = Math.max(0, total - (Number(form.discountAmt) || 0));

  // A cash customer pays the whole bill and the box is locked; anyone else
  // starts at 0 and may pay part -- the ordinary sale's rule.
  const isCashCustomer = Number(form.account) === 17;
  const received = isCashCustomer ? (net > 0 ? net.toFixed(2) : '') : form.receivedAmt;

  const handleCustomer = (option: any) =>
    setForm((p) => ({ ...p, account: option?.value || '', accountName: option?.label || '', receivedAmt: '' }));

  const handleLineProduct = (option: Option | null) =>
    setLine((p) => ({
      ...p,
      code: option?.value || '',
      name: option?.label || '',
      unit: option?.label_5 || '',
      // The dropdown carries the product's sales price (label_4), as on the
      // ordinary Sales Invoice; the seller may still change it.
      price: p.free ? '0' : String(Number(option?.label_4) || ''),
    }));

  // Ask the scheme master what this product and quantity earn, and add that
  // row straight away. A refusal from the server is not worth a toast here --
  // the paid line is saved either way, just without a gift.
  const addSchemeFreeRow = (productCode: string, productName: string, unit: string, qty: string) => {
    dispatch(
      matchProductionScheme({ product_id: productCode, qty, date: form.invoiceDate }, (response: any) => {
        const match = response?.success ? response?.data?.data : null;
        if (!match?.scheme_id || !(Number(match.free_qty) > 0)) return;

        // ⚠️ Compare as strings: the dropdown hands back the id as a number
        // while the match returns it as a number too -- but `===` across the
        // two typed forms is how a "same product" rule came out as "Product #831".
        const freeProduct = String(match.free_product_id || productCode);
        const sameProduct = freeProduct === String(productCode);
        const freeName = sameProduct ? productName : t('production.sales.productNumber', { id: freeProduct });
        const freeUnit = sameProduct ? unit : '';

        setForm((p) => ({
          ...p,
          lines: [
            ...p.lines,
            {
              id: newLineId(),
              code: freeProduct,
              name: freeName,
              unit: freeUnit,
              qty: String(Number(match.free_qty)),
              price: '0',
              free: true,
              schemeId: Number(match.scheme_id),
            },
          ],
        }));
        toast.success(t('production.sales.schemeFreeAdded', { name: match.name, qty: match.free_qty }));
      }) as any,
    );
  };

  const addLine = () => {
    if (!line.code) return toast.error(t('production.sales.pickProduct'));
    if (!line.qty || Number(line.qty) <= 0) return toast.error(t('production.sales.enterQuantity'));
    if (!line.free && (line.price === '' || Number(line.price) <= 0)) {
      return toast.error(t('production.sales.enterPriceOrFree'));
    }

    const added: SaleLine = {
      id: newLineId(),
      code: line.code,
      name: line.name,
      unit: line.unit,
      qty: line.qty,
      price: line.free ? '0' : line.price,
      free: line.free,
      schemeId: null,
    };

    setForm((p) => ({ ...p, lines: [...p.lines, added] }));
    setLine({ ...emptyLine });
    setEditingLineId(null);

    if (!added.free) addSchemeFreeRow(added.code, added.name, added.unit, added.qty);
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
      invoiceDate: today(),
      discountAmt: '',
      receivedAmt: '',
      notes: '',
      lines: [],
    });
    setLine({ ...emptyLine });
    setEditingLineId(null);
    setEditing(null);
    setSearchNo('');
  };

  // Find a posted production sale by its Vr. No. The server looks it up by
  // production mark, so a number from another screen is simply not found.
  // `given` is the number a report's Edit button sent; the Find box sends none.
  const loadForEdit = (given?: string) => {
    const invoiceNo = (given ?? searchNo).trim();
    if (!invoiceNo) return toast.error(t('production.sales.enterVrNo'));

    setSearching(true);
    dispatch(
      getProductionSaleForEdit({ invoiceNo }, (response: any) => {
        setSearching(false);
        if (!response?.success) return toast.error(response?.message || t('production.sales.couldNotLoad'));

        const found = response?.data?.data;
        if (!found?.mtmId) return toast.error(response?.message || t('production.sales.notFound'));

        const lines: SaleLine[] = (found.products || []).map((r: any) => ({
          id: Number(r.id),
          code: String(r.product),
          name: r.product_name || '',
          unit: r.unit || '',
          qty: String(Number(r.qty)),
          price: String(Number(r.price)),
          free: Number(r.is_free) === 1,
          schemeId: r.scheme_id ? Number(r.scheme_id) : null,
        }));

        setForm({
          account: String(found.account ?? ''),
          accountName: found.accountName || '',
          invoiceDate: found.invoice_date ? String(found.invoice_date).slice(0, 10) : today(),
          discountAmt: Number(found.discount) > 0 ? String(Number(found.discount)) : '',
          receivedAmt: String(Number(found.netpayment) || ''),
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
        toast.success(t('production.sales.editingVr', { vrNo: found.vr_no || invoiceNo }));
      }) as any,
    );
  };

  const save = () => {
    if (!form.account) return toast.error(t('production.sales.selectCustomer'));
    if (!form.lines.length) return toast.error(t('production.sales.addAtLeastOneItem'));
    if (!form.lines.some((r) => !r.free)) return toast.error(t('production.sales.freeNeedsPaid'));
    if (Number(received) < 0) return toast.error(t('production.sales.enterReceived'));
    if (Number(received) > net) return toast.error(t('production.sales.receivedOverNet'));

    setSaving(true);
    const payload: any = {
      account: form.account,
      accountName: form.accountName,
      discountAmt: Number(form.discountAmt) || 0,
      receivedAmt: Number(received) || 0,
      notes: form.notes || null,
      table_data: form.lines.map((r) => ({
        product: Number(r.code),
        qty: Number(r.qty),
        price: Number(r.price),
        godown: null,
        free: r.free,
        scheme_id: r.schemeId,
      })),
    };

    if (editing) payload.mtmId = editing.mtmId;

    send(payload);
  };

  // `allowNegative` is the seller's answer to the stock question, on the
  // second submission of the same invoice.
  const send = (payload: any, allowNegative = false) => {
    setSaving(true);
    dispatch(
      (editing ? updateProductionSale : storeProductionSale)(
        allowNegative ? { ...payload, allow_negative: true } : payload,
        (response: any) => {
        setSaving(false);
        // Nothing saved and nothing wrong: the branch asked to be asked.
        if (response?.stock_shortage) {
          setStockWarning({
            rows: Array.isArray(response?.shortage_rows) ? response.shortage_rows : [],
            shortages: Array.isArray(response?.shortages) ? response.shortages : [],
            message: response?.message || t('production.sales.notEnoughStock'),
            blocked: Boolean(response?.stock_blocked),
            payload,
          });
          return;
        }
        if (response?.success) {
          toast.success(
            editing
              ? t('production.sales.updated', { vrNo: editing.vrNo })
              : t('production.sales.saved', { vrNo: response?.data?.data?.vr_no || '' }).trim(),
          );
          const savedId = editing ? editing.printId : Number(response?.data?.data?.id);
          const savedNo = editing ? editing.vrNo : response?.data?.data?.vr_no;
          setLastSaved(savedId && savedNo ? { id: savedId, vrNo: savedNo } : null);
          resetForm();
        } else {
          toast.error(response?.message || t('production.sales.couldNotSave'));
        }
      }) as any,
    );
  };

  // The open invoice if one was found, else the one saved last. The paper is
  // the ordinary Sales Invoice; a free row prints with its free mark.
  const printInvoice = () => {
    const target = editing?.printId
      ? { id: editing.printId, vrNo: editing.vrNo }
      : lastSaved;
    if (!target) return toast.info(t('production.sales.printNothing'));
    handleVoucherPrint({ vr_no: target.vrNo, mtm_id: target.id });
  };

  // What the summary card reads out. Display only: what is saved is still
  // `total`, `net` and `received` above.
  const money = (value: number) =>
    value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const due = Math.max(0, net - (Number(received) || 0));

  // The Due band says how the sale stands at a glance: money still owed, a
  // sale paid in full, or nothing priced yet.
  const dueTone =
    due > 0
      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
      : net > 0
        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
        : 'bg-[rgb(var(--c-page))] text-[rgb(var(--c-text))]';

  return (
    // A container, so the columns answer to the room this screen really has --
    // the sidebar takes width the viewport breakpoints know nothing about.
    <div className="@container">
      {/* Breathing room under the title; HelmetTitle is shared, so it is spaced
          here rather than in it. No heading line of its own: the bar above
          already names the screen (owner). */}
      <div className="mb-4">
        <HelmetTitle title={t('production.sales.title')}>
          {/* A saved sale is open: say which one, and how to let go of it. It
              rides beside the title, so an edit costs the screen no line. */}
          {editing && (
            <>
              <span className="inline-flex h-7 items-center gap-1.5 border border-primary/30 bg-primary/10 px-2.5 text-xs font-semibold tabular-nums text-primary dark:border-white/15 dark:bg-white/10 dark:text-[rgb(var(--c-text))]">
                <FiEdit2 className="shrink-0" />
                {t('production.sales.editingVr', { vrNo: editing.vrNo })}
              </span>
              <ButtonLoading
                onClick={() => {
                  resetForm();
                  toast.info(t('production.sales.backToNew'));
                }}
                buttonLoading={false}
                label={t('production.sales.cancelEdit')}
                variant="outline"
                size="sm"
                className="h-7! whitespace-nowrap px-3!"
                icon={<FiXCircle className="text-base" />}
              />
            </>
          )}
        </HelmetTitle>
      </div>

      {/* Two zones. Left: who is buying and what -- the lines sit right under
          the row that adds them. Right: the money -- what is taken now, what it
          all comes to, and Save beside the figures it commits. */}
      <div className="grid grid-cols-1 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <Step
            n={1}
            title={t('production.sales.secInvoice')}
            aside={
              // Finding a saved sale is the rarer job, so it rides in the card's
              // heading instead of taking a card of its own.
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="productionSaleSearch" className="text-xs text-[rgb(var(--c-text-muted))]">
                  {t('production.sales.searchLabel')}
                </label>
                <div className="w-40">
                  <InputElement
                    id="productionSaleSearch"
                    name="searchNo"
                    label=""
                    placeholder={t('production.sales.searchPlaceholder')}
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
                  label={searching ? t('production.sales.finding') : t('production.sales.find')}
                  variant="outline"
                  className="whitespace-nowrap px-3!"
                  icon={<FiSearch className="text-base" />}
                />
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
              <Field label={t('production.sales.customer')}>
                <DdlMultiline
                  onSelect={handleCustomer}
                  value={form.account ? { value: form.account, label: form.accountName } : null}
                  acType={'3'}
                  placeholder={t('production.sales.selectCustomer')}
                />
              </Field>
              <Field htmlFor="productionSaleNotes" label={t('production.sales.note')}>
                <InputElement
                  id="productionSaleNotes"
                  name="notes"
                  label=""
                  placeholder={t('production.sales.optional')}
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
              <StepHead n={2} title={t('production.sales.secItems')} />

              {/* One line where there is room. Short of it, the switch and the
                  button drop under the boxes together -- never one alone. */}
              <div className="flex flex-wrap items-end gap-2">
                <Field label={t('production.sales.product')} className="min-w-52 flex-[1_1_13rem]">
                  <ProductDropdown
                    id="productionSaleProduct"
                    name="productionSaleProduct"
                    onSelect={handleLineProduct}
                    defaultValue={line.code ? { value: line.code, label: line.name } : null}
                    value={line.code ? { value: line.code, label: line.name } : null}
                  />
                </Field>
                <Field
                  htmlFor="productionSaleQty"
                  label={t('production.sales.quantity', { unit: line.unit ? `(${line.unit})` : '' })}
                  className="w-24"
                >
                  <InputElement
                    id="productionSaleQty"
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
                <Field htmlFor="productionSalePrice" label={t('production.sales.price')} className="w-24">
                  <InputElement
                    id="productionSalePrice"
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
                      label={t('production.sales.free')}
                      checked={line.free}
                      onChange={(checked) => setLine((p) => ({ ...p, free: checked, price: checked ? '0' : p.price }))}
                    />
                  </div>
                  <ButtonLoading
                    onClick={editingLineId === null ? addLine : updateLine}
                    buttonLoading={false}
                    label={editingLineId === null ? t('production.sales.addItem') : t('production.sales.updateItem')}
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
                    <th className="px-3 py-2 text-left font-semibold">{t('production.sales.product')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.sales.qty')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.sales.price')}</th>
                    <th className="px-3 py-2 text-right font-semibold">{t('production.sales.amount')}</th>
                    <th className="w-24 px-3 py-2 text-center font-semibold">{t('production.sales.action')}</th>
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
                            {t('production.sales.freeMark')}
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
                            title={t('production.sales.editItem')}
                            tone="primary"
                            className={ROW_ICON}
                            onClick={() => editLine(row.id)}
                          />
                          <IconButton
                            icon={<FiTrash2 />}
                            title={t('production.sales.deleteItem')}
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
                        {t('production.sales.noItemAdded')}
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
                        {t('production.sales.total')}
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
          <Step n={3} title={t('production.sales.secPayment')}>
            <div className="grid grid-cols-2 gap-3">
              <Field htmlFor="productionSaleDiscount" label={t('production.sales.discount')}>
                <InputElement
                  id="productionSaleDiscount"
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
              <Field htmlFor="productionSaleReceived" label={t('production.sales.received')}>
                <InputElement
                  id="productionSaleReceived"
                  name="receivedAmt"
                  type="number"
                  step="0.01"
                  label=""
                  placeholder="0"
                  value={received}
                  onChange={(e: any) => setField('receivedAmt', e.target.value)}
                  disabled={isCashCustomer}
                  className="text-right text-sm font-semibold"
                />
              </Field>
            </div>
          </Step>

          {/* The sum, read top to bottom like a receipt: what the lines come
              to, what comes off, what has come in and what is left -- then the
              buttons that commit it. */}
          <section className={`p-4 shadow-xs ${CARD}`}>
            <div className="space-y-1.5">
              <SummaryRow label={t('production.sales.total')} value={money(total)} dot="bg-sky-500" />
              <SummaryRow
                label={t('production.sales.discount')}
                value={money(Number(form.discountAmt) || 0)}
                dot="bg-amber-500"
              />
              <div className="border-t border-[rgb(var(--c-border))] pt-1.5">
                <SummaryRow label={t('production.sales.net')} value={money(net)} dot="bg-indigo-500" strong />
              </div>
              <SummaryRow
                label={t('production.sales.received')}
                value={money(Number(received) || 0)}
                dot="bg-emerald-500"
              />
            </div>

            <div className={`mt-3 flex items-center justify-between gap-3 px-3 py-2.5 ${dueTone}`}>
              <span className="text-sm font-semibold">{t('production.sales.due')}</span>
              <span className="text-2xl font-bold leading-8 tabular-nums">{money(due)}</span>
            </div>

            <div className="mt-3 flex gap-2">
              <ButtonLoading
                onClick={save}
                buttonLoading={saving}
                label={saving ? t('production.sales.saving') : editing ? t('production.sales.update') : t('production.sales.save')}
                className="flex-1 whitespace-nowrap"
                icon={<FiSave className="text-lg" />}
              />
              <ButtonLoading
                onClick={resetForm}
                buttonLoading={false}
                label={t('production.sales.reset')}
                variant="outline"
                className="whitespace-nowrap px-4!"
                icon={<FiRefreshCcw className="text-base" />}
              />
            </div>
            {/* A line to itself: the label carries the Vr. No. it will print. */}
            <ButtonLoading
              onClick={printInvoice}
              buttonLoading={false}
              label={editing ? t('production.sales.printVr', { vrNo: editing.vrNo }) : lastSaved ? t('production.sales.printVr', { vrNo: lastSaved.vrNo }) : t('production.sales.print')}
              variant="outline"
              className="mt-2 w-full whitespace-nowrap"
              icon={<FiPrinter className="text-base" />}
            />
          </section>
        </div>
      </div>

      {/* <p className="text-xs text-gray-500 dark:text-gray-400">
        ফ্রি মাল নিজের সারিতে, দাম ০ — স্কিম মিললে ফ্রি সারি নিজে থেকেই যোগ হয়। ফ্রি সারির মালও স্টক থেকে বের হয়,
        তাই তার খরচ বিক্রিত মালের খরচেই ধরা থাকে।
      </p> */}

      <StockShortageModal
        warning={stockWarning}
        action="sell"
        saving={saving}
        onCancel={() => setStockWarning(null)}
        onContinue={() => {
          const pending = stockWarning;
          setStockWarning(null);
          if (pending) send(pending.payload, true);
        }}
      />
      <div className="hidden">
        <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={12} fontSize={12} />
      </div>
    </div>
  );
};

/* ================= LAYOUT PIECES ================= */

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

/** One numbered step of the sale, as a square-cornered card of its own. */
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

export default ProductionSales;
