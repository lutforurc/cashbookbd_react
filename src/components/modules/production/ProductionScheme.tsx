import { confirmDialog } from '../../utils/components/confirmDialog';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useDispatch } from 'react-redux';
import { FiArrowRight, FiEdit2, FiRefreshCcw, FiSave, FiSlash } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import { CARD, TABLE_BODY, TABLE_HEAD } from '../../../theme/surfaceStyles';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import { toLocalDigits } from '../../../i18n/mapper';

// The Repeat switch in words anyone reads: on, the free goods come again at
// every threshold (30 bought on "10 gets 1" earns 3), not once per invoice.
const repeatLabel = (t: (key: string, options?: any) => string, lang: string, threshold: string, freeQty: string) =>
  Number(threshold) > 0 && Number(freeQty) > 0
    ? t('production.scheme.repeatEvery', {
        threshold: toLocalDigits(String(threshold), lang),
        free: toLocalDigits(String(freeQty), lang),
      })
    : t('production.scheme.repeat');
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import {
  destroyProductionScheme,
  getProductionSchemes,
  storeProductionScheme,
  updateProductionScheme,
} from './productionSlice';

type Pick = { value: string; label: string };

const dateFromIso = (value: string): Date | null => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

const isoFromDate = (date: Date | null): string =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

const emptyForm = {
  id: 0,
  name: '',
  product: '',
  productName: '',
  freeProduct: '',
  freeProductName: '',
  sameProduct: true,
  threshold: '',
  freeQty: '',
  repeatable: false,
  from: '',
  to: '',
  note: '',
};

/**
 * Scheme — the rule that grants free goods on a Production Sales form
 * (v4 খ-৯). "Buy 100, get 2" is a row here; the sales form asks it what a line
 * earns and adds that free row itself.
 *
 * ⚠️ RETIRE, NEVER DELETE. Invoices already written point at the scheme row
 * (production_free_lines.scheme_id), so a retired rule keeps answering for the
 * bills it made and simply stops matching new ones.
 */
const ProductionScheme = () => {
  const { t, i18n } = useTranslation('common');
  const dispatch = useDispatch<any>();

  const [form, setForm] = useState({ ...emptyForm });
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const setField = (name: string, value: any) => setForm((p) => ({ ...p, [name]: value }));

  const load = () => {
    setLoading(true);
    dispatch(
      getProductionSchemes({}, (response: any) => {
        setLoading(false);
        if (!response?.success) return toast.error(response?.message || t('production.scheme.couldNotLoad'));
        const data = response?.data?.data;
        setRows(Array.isArray(data) ? data : []);
      }) as any,
    );
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleProduct = (field: 'product' | 'productName', option: any) =>
    setForm((p) => ({
      ...p,
      product: option?.value || '',
      productName: option?.label || '',
      // The free product starts as the same one; picking a paid product never
      // silently overwrites a different free product already chosen.
      freeProduct: field === 'product' && p.sameProduct ? option?.value || '' : p.freeProduct,
      freeProductName: field === 'product' && p.sameProduct ? option?.label || '' : p.freeProductName,
    }));

  const resetForm = () => setForm({ ...emptyForm });

  const editRow = (row: any) => {
    setForm({
      id: Number(row.id),
      name: row.name || '',
      product: String(row.product_id),
      productName: row.product_name || '',
      freeProduct: row.free_product_id ? String(row.free_product_id) : String(row.product_id),
      freeProductName: row.free_product_name || row.product_name || '',
      sameProduct: !row.free_product_id,
      threshold: String(Number(row.threshold_qty)),
      freeQty: String(Number(row.free_qty)),
      repeatable: Number(row.repeatable) === 1,
      from: row.from_date ? String(row.from_date).slice(0, 10) : '',
      to: row.to_date ? String(row.to_date).slice(0, 10) : '',
      note: row.note || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = () => {
    if (!form.name.trim()) return toast.error(t('production.scheme.giveName'));
    if (!form.product) return toast.error(t('production.scheme.pickProduct'));
    if (!(Number(form.threshold) > 0) || !(Number(form.freeQty) > 0)) {
      return toast.error(t('production.scheme.qtyAboveZero'));
    }

    const payload: any = {
      name: form.name.trim(),
      product_id: Number(form.product),
      free_product_id: form.sameProduct || !form.freeProduct ? null : Number(form.freeProduct),
      threshold_qty: Number(form.threshold),
      free_qty: Number(form.freeQty),
      repeatable: form.repeatable ? 1 : 0,
      from_date: form.from || null,
      to_date: form.to || null,
      note: form.note || null,
    };

    if (form.id) payload.id = form.id;

    setSaving(true);
    dispatch(
      (form.id ? updateProductionScheme : storeProductionScheme)(payload, (response: any) => {
        setSaving(false);
        if (!response?.success) return toast.error(response?.message || t('production.scheme.couldNotSave'));
        toast.success(response?.message || t('production.scheme.saved'));
        resetForm();
        load();
      }) as any,
    );
  };

  const retire = async (row: any) => {
    if (!(await confirmDialog(t('production.scheme.retireConfirm', { name: row.name })))) return;

    dispatch(
      destroyProductionScheme({ id: row.id }, (response: any) => {
        if (!response?.success) return toast.error(response?.message || t('production.scheme.couldNotRetire'));
        toast.success(t('production.scheme.retired'));
        load();
      }) as any,
    );
  };

  // The rule in one line, read back from what the boxes hold. Display only: it
  // decides nothing and is shown once both quantities are above zero -- the
  // same test Save applies.
  const digits = (text: string) => toLocalDigits(String(text), i18n.language);
  const hasRule = Number(form.threshold) > 0 && Number(form.freeQty) > 0;
  const freeName = form.sameProduct ? form.productName : form.freeProductName;
  const validity =
    form.from || form.to
      ? `${form.from ? digits(form.from) : '…'} → ${form.to ? digits(form.to) : '…'}`
      : t('production.scheme.summaryOpenEnded');

  return (
    // A container, so the columns answer to the room this screen really has --
    // the sidebar takes 290px the viewport breakpoints know nothing about.
    <div className="@container">
      {/* Breathing room under the title (owner); HelmetTitle is shared, so it is
          spaced here rather than in it. */}
      <div className="mb-4">
        <HelmetTitle title={t('production.scheme.title')} />
      </div>

      {/* Three short cards, read left to right: what the scheme is on, the rule
          itself, and how long it runs. */}
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
        <Step n={1} title={t('production.scheme.secProduct')}>
          <Field label={t('production.scheme.schemeName')}>
            <InputElement
              id="schemeName"
              name="name"
              label=""
              placeholder={t('production.scheme.schemeNamePlaceholder')}
              value={form.name}
              onChange={(e: any) => setField('name', e.target.value)}
              className="text-sm"
            />
          </Field>
          <Field label={t('production.scheme.product')} className="mt-3">
            <ProductDropdown
              id="schemeProduct"
              name="schemeProduct"
              onSelect={(option: any) => handleProduct('product', option)}
              defaultValue={form.product ? { value: form.product, label: form.productName } : null}
              value={form.product ? { value: form.product, label: form.productName } : null}
            />
          </Field>
        </Step>

        <Step n={2} title={t('production.scheme.secRule')}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('production.scheme.buyQuantity')}>
              <InputElement
                id="schemeThreshold"
                name="threshold"
                type="number"
                step="0.01"
                label=""
                placeholder="0"
                value={form.threshold}
                onChange={(e: any) => setField('threshold', e.target.value)}
                className="text-right text-sm font-semibold"
              />
            </Field>
            <Field label={t('production.scheme.freeQuantity')}>
              <InputElement
                id="schemeFreeQty"
                name="freeQty"
                type="number"
                step="0.01"
                label=""
                placeholder="0"
                value={form.freeQty}
                onChange={(e: any) => setField('freeQty', e.target.value)}
                className="text-right text-sm font-semibold"
              />
            </Field>
          </div>

          <div className="mt-3 min-w-0">
            {/* The switch rides on the label's line, above the box it governs.
                On: the free item is the product bought. Off: pick another
                product to hand out free (buy biscuits, get a cup). */}
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className={LABEL_TEXT}>{t('production.scheme.freeItem')}</label>
              <ToggleSwitch
                label={t('production.scheme.sameProductFree')}
                checked={form.sameProduct}
                onChange={(checked) =>
                  setForm((p) => ({
                    ...p,
                    sameProduct: checked,
                    freeProduct: checked ? p.product : p.freeProduct,
                    freeProductName: checked ? p.productName : p.freeProductName,
                  }))
                }
              />
            </div>

            {form.sameProduct ? (
              <InputElement
                id="schemeFreeProductSame"
                name="schemeFreeProductSame"
                label=""
                placeholder={t('production.scheme.sameAsProduct')}
                value={form.productName}
                onChange={() => undefined}
                disabled
                className="text-sm"
              />
            ) : (
              <ProductDropdown
                id="schemeFreeProduct"
                name="schemeFreeProduct"
                onSelect={(option: any) =>
                  setForm((p) => ({
                    ...p,
                    freeProduct: option?.value || '',
                    freeProductName: option?.label || '',
                  }))
                }
                defaultValue={form.freeProduct ? { value: form.freeProduct, label: form.freeProductName } : null}
                value={form.freeProduct ? { value: form.freeProduct, label: form.freeProductName } : null}
              />
            )}
          </div>

          <div className="mt-3">
            <ToggleSwitch
              label={repeatLabel(t, i18n.language, form.threshold, form.freeQty)}
              checked={form.repeatable}
              onChange={(checked) => setField('repeatable', checked)}
            />
          </div>
        </Step>

        <Step n={3} title={t('production.scheme.secValidity')} aside={t('production.scheme.optional')}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('production.scheme.from')}>
              <InputDatePicker
                id="schemeFrom"
                name="from"
                selectedDate={dateFromIso(form.from)}
                setSelectedDate={(date) => setField('from', isoFromDate(date))}
                setCurrentDate={() => undefined}
                className="w-full text-sm"
              />
            </Field>
            <Field label={t('production.scheme.to')}>
              <InputDatePicker
                id="schemeTo"
                name="to"
                selectedDate={dateFromIso(form.to)}
                setSelectedDate={(date) => setField('to', isoFromDate(date))}
                setCurrentDate={() => undefined}
                className="w-full text-sm"
              />
            </Field>
          </div>
          <Field label={t('production.scheme.note')} className="mt-3">
            <InputElement
              id="schemeNote"
              name="note"
              label=""
              placeholder={t('production.scheme.optional')}
              value={form.note}
              onChange={(e: any) => setField('note', e.target.value)}
              className="text-sm"
            />
          </Field>
          <p className="mt-3 text-xs leading-4 text-[rgb(var(--c-text-muted))]">{t('production.scheme.datesHint')}</p>
        </Step>
      </div>

      {/* The rule read back as it will work, then the button that commits it. */}
      <section className={`mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 shadow-xs ${CARD}`}>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5">
          {hasRule ? (
            <>
              <RuleChip
                tone="bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"
                figure={t('production.scheme.summaryBuy', { qty: digits(form.threshold) })}
                name={form.productName || t('production.scheme.product')}
              />
              <FiArrowRight className="shrink-0 text-[rgb(var(--c-text-muted))]" />
              <RuleChip
                tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                figure={t('production.scheme.summaryGet', { qty: digits(form.freeQty) })}
                name={freeName || t('production.scheme.freeItem')}
              />
              <span className="text-xs text-[rgb(var(--c-text-muted))]">
                {form.repeatable ? t('production.scheme.repeat') : t('production.scheme.summaryOnce')} · {validity}
              </span>
            </>
          ) : (
            <span className="text-sm text-[rgb(var(--c-text-muted))]">{t('production.scheme.summaryEmpty')}</span>
          )}
        </div>

        <div className="flex gap-2">
          <ButtonLoading
            onClick={save}
            buttonLoading={saving}
            label={saving ? t('production.scheme.saving') : form.id ? t('production.scheme.update') : t('production.scheme.save')}
            className="whitespace-nowrap"
            icon={<FiSave className="text-lg" />}
          />
          <ButtonLoading
            onClick={resetForm}
            buttonLoading={false}
            label={t('production.scheme.reset')}
            variant="outline"
            className="whitespace-nowrap"
            icon={<FiRefreshCcw className="text-lg" />}
          />
        </div>
      </section>

      <div className={`mt-4 overflow-hidden shadow-xs ${CARD}`}>
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm text-[rgb(var(--c-text))] ${TABLE_BODY}`}>
            <thead className={TABLE_HEAD}>
              <tr className="text-[13px]">
                <th className="px-3 py-2 font-semibold">{t('production.scheme.name')}</th>
                <th className="px-3 py-2 font-semibold">{t('production.scheme.product')}</th>
                <th className="px-3 py-2 text-right font-semibold">{t('production.scheme.buy')}</th>
                <th className="px-3 py-2 text-right font-semibold">{t('production.scheme.free')}</th>
                <th className="px-3 py-2 font-semibold">{t('production.scheme.freeItem')}</th>
                <th className="px-3 py-2 font-semibold">{t('production.scheme.dates')}</th>
                <th className="px-3 py-2 text-center font-semibold">{t('production.scheme.repeatColumn')}</th>
                <th className="px-3 py-2 text-center font-semibold">{t('production.scheme.status')}</th>
                <th className="w-24 px-3 py-2 text-center font-semibold">{t('production.scheme.action')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[rgb(var(--c-border))]">
                  <td className="px-3 py-2 font-medium">{row.name}</td>
                  <td className="px-3 py-2">
                    {row.product_name || ''} {row.product_code ? `(${row.product_code})` : ''}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{thousandSeparator(Number(row.threshold_qty))}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {thousandSeparator(Number(row.free_qty))}
                  </td>
                  <td className="px-3 py-2">{row.free_product_name || row.product_name || ''}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {String(row.from_date || '').slice(0, 10) || '-'} → {String(row.to_date || '').slice(0, 10) || '-'}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {Number(row.repeatable) === 1 ? t('production.scheme.yes') : t('production.scheme.no')}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        row.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : 'bg-[rgb(var(--c-page))] text-[rgb(var(--c-text-muted))]'
                      }`}
                    >
                      {row.status === 'active'
                        ? t('production.scheme.active')
                        : row.status === 'retired'
                          ? t('production.scheme.retiredStatus')
                          : row.status}
                    </span>
                  </td>
                  <td className="px-3 py-1">
                    <div className="flex items-center justify-center gap-1">
                      <IconButton
                        icon={<FiEdit2 />}
                        title={t('uiLabel.Edit')}
                        tone="primary"
                        className={ROW_ICON}
                        onClick={() => editRow(row)}
                      />
                      {row.status === 'active' && (
                        <IconButton
                          icon={<FiSlash />}
                          title={t('production.scheme.retire')}
                          tone="danger"
                          className={ROW_ICON}
                          onClick={() => retire(row)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={9} className="px-4 py-7 text-center text-[rgb(var(--c-text-muted))]">
                    {loading ? t('production.scheme.loading') : t('production.scheme.noScheme')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ================= LAYOUT PIECES =================
   The card style the owner approved on Unit Sales (UnitSalePage): square
   corners, a numbered heading, a quiet label over each control. */

const LABEL_TEXT = 'block text-[13px] font-medium leading-4 text-[rgb(var(--c-text-muted))]';

/** The pressable area round a row's icon. */
const ROW_ICON = 'rounded p-1.5 text-base hover:bg-[rgb(var(--c-page))]';

/** One numbered part of the scheme, as a card of its own. */
const Step = ({
  n,
  title,
  aside,
  children,
}: {
  n: number;
  title: string;
  aside?: string;
  children: ReactNode;
}) => (
  <section className={`p-4 shadow-xs ${CARD}`}>
    <div className="mb-3 flex items-center gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold leading-none text-primary dark:bg-white/10 dark:text-[rgb(var(--c-text))]">
        {n}
      </span>
      <h2 className="text-sm font-semibold leading-5 text-[rgb(var(--c-text))]">{title}</h2>
      {aside ? <span className="ml-auto text-xs text-[rgb(var(--c-text-muted))]">{aside}</span> : null}
    </div>
    {children}
  </section>
);

/** A label and the control under it. */
const Field = ({
  label,
  className = '',
  children,
}: {
  label: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <div className={`min-w-0 ${className}`}>
    <label className={`mb-1 ${LABEL_TEXT}`}>{label}</label>
    {children}
  </div>
);

/** One half of the rule read back: the figure, and the product it is about. */
const RuleChip = ({ tone, figure, name }: { tone: string; figure: string; name: string }) => (
  <span className={`flex min-w-0 items-baseline gap-2 px-3 py-1.5 ${tone}`}>
    <span className="whitespace-nowrap text-base font-bold leading-6 tabular-nums">{figure}</span>
    <span className="max-w-48 truncate text-xs">{name}</span>
  </span>
);

export default ProductionScheme;
