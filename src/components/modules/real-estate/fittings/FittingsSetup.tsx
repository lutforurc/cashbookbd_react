import { CARD } from '../../../../theme/surfaceStyles';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiEdit2, FiPlus, FiPrinter, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { Input } from '../../../utils/fields/FormControls';
import { FIELD_BASE, FIELD_LABEL, FIELD_PADDING } from '../../../../theme/fieldStyles';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import { FiStar } from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import { getDdlProduct } from '../../product/productSlice';
import { productListFromResponse } from '../../product/productListPayload';
import {
  API_PRODUCT_LIST_URL,
  API_RE_FITTING_CATALOGUE_URL,
  API_RE_FITTING_TEMPLATES_URL,
  API_RE_FITTING_TEMPLATE_DELETE_URL,
  API_RE_FITTING_TEMPLATE_SAVE_URL,
} from '../../../services/apiRoutes';
import { Brand, BrandsPick, Product, ProductPick } from './FittingPickers';
import FittingTemplatePrint from './FittingTemplatePrint';

/**
 * Real estate step 8, the setup half: fitting templates ("1200 sft type").
 * A line's item comes from the Product List and its brands from the Brand list
 * (owner, 2026-11-30: reuse what is there); picking a product fills its unit
 * and rate, both editable. Unit Fittings then puts a template on every flat.
 */

const payloadOf = (response: any) => response?.data?.data?.data;
const refusedWith = (response: any) =>
  response?.data?.success ? null : response?.data?.message || 'The server refused that.';
const money = (value: any) => thousandSeparator(Number(value) || 0, 2);
const INPUT = `${FIELD_BASE} ${FIELD_PADDING} w-full`;

type Line = { product_id: string; product_name: string; brands: string; unit_name: string; qty: string; rate: string };
const emptyLine: Line = { product_id: '', product_name: '', brands: '', unit_name: '', qty: '', rate: '' };

/**
 * Three starting templates, built from whatever the tenant's Product List
 * carries. Each line names a few search words; the first product that turns up
 * for any of them is used, so a shop that calls it "LED Light" and one that
 * calls it "Bulb" both get a line. A line with no match is left out, and a
 * template that loses all its lines is skipped rather than saved empty.
 */
const SAMPLE_SPECS: { name: string; notes: string; lines: { words: string[]; qty: number }[] }[] = [
  {
    name: 'Sample 1200 sft Type',
    notes: 'Sample template. Edit the items, quantities and rates, or delete it.',
    lines: [
      { words: ['ceiling fan', 'fan'], qty: 2 },
      { words: ['light', 'bulb', 'led'], qty: 12 },
      { words: ['switch', 'socket'], qty: 10 },
      { words: ['geyser', 'water heater'], qty: 1 },
      { words: ['kitchen cabinet', 'cabinet'], qty: 1 },
      { words: ['door lock', 'lock'], qty: 3 },
    ],
  },
  {
    name: 'Sample 1500 sft Type',
    notes: 'Sample template. Edit the items, quantities and rates, or delete it.',
    lines: [
      { words: ['ceiling fan', 'fan'], qty: 4 },
      { words: ['light', 'bulb', 'led'], qty: 20 },
      { words: ['switch', 'socket'], qty: 16 },
      { words: ['geyser', 'water heater'], qty: 2 },
      { words: ['kitchen cabinet', 'cabinet'], qty: 1 },
      { words: ['wardrobe'], qty: 2 },
      { words: ['door lock', 'lock'], qty: 4 },
    ],
  },
  {
    name: 'Sample 900 sft Type',
    notes: 'Sample template. Edit the items, quantities and rates, or delete it.',
    lines: [
      { words: ['ceiling fan', 'fan'], qty: 2 },
      { words: ['light', 'bulb', 'led'], qty: 8 },
      { words: ['switch', 'socket'], qty: 6 },
      { words: ['geyser', 'water heater'], qty: 1 },
      { words: ['door lock', 'lock'], qty: 2 },
    ],
  },
];

/**
 * A Product List row as a sample line. The API validates these as numbers
 * (`lines.*.product_id` must be an integer); the form's Line keeps strings
 * because it is bound to inputs, but a sample goes straight to the endpoint, so
 * it is typed and sent as numbers from the start.
 */
type SampleLine = { product_id: number; product_name: string; brands: string; unit_name: string; qty: number; rate: number };

const productIdOf = (row: any): number => {
  // `||` not `??`: a blank product_id is as useless as a missing one, and the
  // row's own id is the same product.
  const id = Number(row?.product_id) || Number(row?.id);
  return Number.isInteger(id) && id > 0 ? id : 0;
};

/**
 * A ProductDropdown option as a sample line. ⚠️ The option's id is the one the
 * fitting save endpoint accepts: the picker is the same source a manual line
 * comes from, and the server checks each product against THIS branch's list.
 */
const lineOfOption = (option: any, qty: number, fallback: any): SampleLine => ({
  product_id: Number(option?.value) || productIdOf(fallback),
  product_name: option?.label || fallback?.name || '',
  brands: option?.brand || fallback?.brand || '',
  unit_name: option?.label_5 || fallback?.unit || '',
  qty: Number(qty) || 1,
  rate: Number(option?.label_4) > 0 ? Number(option.label_4) : Number(option?.label_3 ?? fallback?.rate) || 0,
});

const FittingsSetup = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [template, setTemplate] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState<{ id: number; name: string } | null>(null);
  const [sampleConfirm, setSampleConfirm] = useState(false);
  // The saved template whose sheet is on its way to the printer.
  const [printTp, setPrintTp] = useState<any | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: printTp?.name ? `Fittings-${printTp.name}` : 'Fitting Template',
    onAfterPrint: () => setPrintTp(null),
  });

  const load = useCallback(async () => {
    const response = await httpService.get(API_RE_FITTING_TEMPLATES_URL);
    setTemplates(payloadOf(response) || []);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
    httpService
      .get(API_RE_FITTING_CATALOGUE_URL)
      .then((response) => {
        const d = payloadOf(response) || {};
        setBrands(d.brands || []);
      })
      .catch(() => undefined);
  }, [load]);

  const post = async (key: string, url: string, body: any) => {
    setBusy(key);
    try {
      const response = await httpService.post(url, body);
      const refused = refusedWith(response);
      if (refused) {
        toast.error(refused);
        return false;
      }
      toast.success(response?.data?.message || t('fittings.saved'));
      await load();
      return true;
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
      return false;
    } finally {
      setBusy('');
    }
  };

  const setLine = (index: number, patch: Partial<Line>) =>
    setTemplate((tp: any) => ({ ...tp, lines: tp.lines.map((l: Line, i: number) => (i === index ? { ...l, ...patch } : l)) }));

  /**
   * Picking a product fills its unit and rate. The unit BELONGS to the product
   * and is never edited here; only the rate may be changed on the line.
   */
  const pickProduct = (index: number, product: Product | null) =>
    setLine(index, product
      ? {
          product_id: String(product.id),
          product_name: product.name,
          unit_name: product.unit_name || '',
          rate: String(Number(product.rate) || 0),
          brands: template.lines[index].brands || product.brand || '',
        }
      : { product_id: '', product_name: '', unit_name: '', rate: '' });

  const editTemplate = (tp: any) =>
    setTemplate({
      id: tp.id,
      name: tp.name,
      notes: tp.notes || '',
      lines: tp.lines.map((l: any) => ({
        product_id: String(l.product_id),
        product_name: l.product_name || '',
        brands: l.brands || '',
        unit_name: l.unit_name || '',
        qty: String(Number(l.qty)),
        rate: String(Number(l.rate)),
      })),
    });

  const saveTemplate = async () => {
    const lines = template.lines.filter((l: Line) => l.product_id);
    if (!template.name.trim() || !lines.length || lines.some((l: Line) => !(Number(l.qty) > 0) || l.rate === '')) {
      toast.error(t('fittings.templateIncomplete'));
      return;
    }
    if (await post('template', API_RE_FITTING_TEMPLATE_SAVE_URL, {
      id: template.id || null,
      name: template.name,
      notes: template.notes,
      // The form binds numbers to text inputs; the endpoint validates them as
      // numbers (lines.*.product_id is an integer), so they are converted here.
      lines: lines.map((l: Line) => ({
        product_id: Number(l.product_id),
        product_name: l.product_name,
        brands: l.brands,
        unit_name: l.unit_name,
        qty: Number(l.qty),
        rate: Number(l.rate),
      })),
    })) {
      setTemplate(null);
    }
  };

  const doDelete = async () => {
    if (!confirm) return;
    await post(`del${confirm.id}`, API_RE_FITTING_TEMPLATE_DELETE_URL, { id: confirm.id });
    setConfirm(null);
  };

  /**
   * The three starting templates, built from the products this tenant actually
   * has. The list is read directly (`per_page=0` is the API's own "show all"),
   * not guessed at by name: the sample words only decide which products go on
   * which sheet, and a branch whose product names are Bangla or spelled
   * differently still gets three complete samples from the rest of its list.
   * A template whose name already exists is left alone, so clicking twice does
   * not duplicate the samples.
   */
  const createSamples = async () => {
    setSampleConfirm(false);
    setBusy('samples');

    try {
      const response = await httpService.get(
        `${API_PRODUCT_LIST_URL}?page=1&per_page=0&category_id=&brand_id=&group_id=&search=`,
      );
      const products = productListFromResponse(response?.data).filter(
        (row: any) => productIdOf(row) > 0 && row?.name,
      );

      if (!products.length) {
        toast.info(t('fittings.samplesNone'));
        return;
      }

      const lower = (row: any) =>
        `${row?.name || ''} ${row?.brand || ''} ${row?.category || ''}`.toLowerCase();

      /**
       * The Product List is company-wide; the fitting endpoint validates every
       * line against THIS branch's list. The product picker's own search is the
       * branch-scoped source, so each candidate is resolved through it and only
       * the ids it returns are used. Without this, a sample can name a product
       * the branch does not carry and the whole template is refused.
       */
      const ddlCache: Record<string, any[]> = {};
      const branchOptionFor = async (row: any) => {
        const query = String(row?.name || '').trim();
        if (query.length < 3) return null;
        if (!ddlCache[query]) {
          const found: any = await dispatch(getDdlProduct(query) as any);
          ddlCache[query] = Array.isArray(found?.payload) ? found.payload : [];
        }
        const target = query.toLowerCase();
        return ddlCache[query].find((option: any) => String(option?.label || '').trim().toLowerCase() === target) || null;
      };

      const taken = new Set(templates.map((tp: any) => String(tp.name || '').toLowerCase()));
      let created = 0;
      let skipped = 0;
      let refusal = '';

      for (const spec of SAMPLE_SPECS) {
        if (taken.has(spec.name.toLowerCase())) {
          skipped += 1;
          continue;
        }

        const usedHere = new Set<number>();
        // ⚠️ A shared catalogue can hold the SAME product name in two branches,
        // with two ids and often two prices (5,40 and 5,60). One template must
        // still name it once, so the name is a key too, not only the id.
        const usedNames = new Set<string>();
        const nameOf = (row: any) => String(row?.name || '').trim().toLowerCase();
        const lines: SampleLine[] = [];

        for (const wanted of spec.lines) {
          const found = products.find(
            (row: any) =>
              !usedHere.has(productIdOf(row)) &&
              !usedNames.has(nameOf(row)) &&
              wanted.words.some((word) => lower(row).includes(word)),
          );
          if (!found) continue;

          const option = await branchOptionFor(found);
          if (!option) continue;

          usedHere.add(productIdOf(found));
          usedNames.add(nameOf(found));
          lines.push(lineOfOption(option, wanted.qty, found));
        }

        // A keyword that matched nothing (a Bangla-named catalogue, a shop that
        // files fans under "Electrical") still gets a usable sheet: top it up
        // with branch products it has not used yet.
        let tried = 0;
        for (const row of products) {
          if (lines.length >= 4 || tried >= 12) break;
          tried += 1;
          const id = productIdOf(row);
          if (!id || usedHere.has(id) || usedNames.has(nameOf(row))) continue;
          const option = await branchOptionFor(row);
          if (!option) continue;
          usedHere.add(id);
          usedNames.add(nameOf(row));
          lines.push(lineOfOption(option, 1, row));
        }

        if (!lines.length) continue;

        const saved = await httpService.post(API_RE_FITTING_TEMPLATE_SAVE_URL, {
          id: null,
          name: spec.name,
          notes: spec.notes,
          lines,
        });

        const refused = refusedWith(saved);
        if (refused) {
          refusal = refused;
          continue;
        }
        created += 1;
      }

      await load();
      if (created) toast.success(t('fittings.samplesDone', { created, skipped }));
      else if (refusal) toast.error(refusal);
      else if (skipped) toast.info(t('fittings.samplesDone', { created: 0, skipped }));
      else toast.info(t('fittings.samplesNone'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('fittings.failed'));
    } finally {
      setBusy('');
    }
  };

  useEffect(() => {
    if (!printTp) return undefined;
    // The short wait is for the letterhead image PadPrinting loads.
    const timer = window.setTimeout(() => handlePrint(), 250);
    return () => window.clearTimeout(timer);
    // One print per chosen template: react-to-print builds a new handle on
    // every render, so depending on it here would re-open the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printTp]);

  const templateTotal = (lines: any[]) => lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);

  return (
    <div className="space-y-3">
      <HelmetTitle title={t('fittings.title')} />

      <section className={`rounded ${CARD} p-3`}>
        <div className="mb-2 flex items-center max-sm:flex-wrap max-sm:gap-2">
          <h2 className="text-base font-semibold">{t('fittings.templatesHeading')}</h2>
          {!template && (
            <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>button]:w-full">
              <ButtonLoading
                label={t('fittings.samples')}
                icon={<FiStar className="mr-1" />}
                buttonLoading={busy === 'samples'}
                onClick={() => setSampleConfirm(true)}
              />
              <ButtonLoading
                label={t('fittings.newTemplate')}
                icon={<FiPlus className="mr-1" />}
                onClick={() => setTemplate({ id: 0, name: '', notes: '', lines: [{ ...emptyLine }] })}
              />
            </div>
          )}
        </div>
        <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('fittings.sourceHint')}</p>

        {template ? (
          <div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className={`${FIELD_LABEL} text-sm`}>{t('fittings.templateName')}</label>
                <Input className={INPUT} value={template.name} placeholder={t('fittings.templateNamePh')} onChange={(e) => setTemplate({ ...template, name: e.target.value })} />
              </div>
              <div>
                <label className={`${FIELD_LABEL} text-sm`}>{t('fittings.notes')}</label>
                <Input className={INPUT} value={template.notes} onChange={(e) => setTemplate({ ...template, notes: e.target.value })} />
              </div>
            </div>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[rgb(var(--c-border))] text-left">
                    <th className="p-1 font-medium">{t('fittings.itemName')}</th>
                    <th className="p-1 font-medium">{t('fittings.brands')}</th>
                    <th className="w-24 p-1 font-medium">{t('fittings.unitName')}</th>
                    <th className="w-24 p-1 text-right font-medium">{t('fittings.qty')}</th>
                    <th className="w-28 p-1 text-right font-medium">{t('fittings.rate')}</th>
                    <th className="w-14 p-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {template.lines.map((l: Line, index: number) => (
                    <tr key={index} className="align-top">
                      <td className="min-w-[16rem] p-1"><ProductPick id={l.product_id} name={l.product_name} onChange={(p) => pickProduct(index, p)} /></td>
                      <td className="min-w-[12rem] p-1"><BrandsPick brands={brands} value={l.brands} placeholder={t('fittings.pickBrands')} onChange={(text) => setLine(index, { brands: text })} /></td>
                      <td className="p-1">
                        <div
                          className="flex min-h-9 items-center px-2 text-sm tabular-nums text-[rgb(var(--c-text-muted))]"
                          title={t('fittings.unitFromProduct')}
                        >
                          {l.unit_name || '-'}
                        </div>
                      </td>
                      <td className="p-1"><Input className={`${INPUT} text-right`} type="number" min="0" value={l.qty} onChange={(e) => setLine(index, { qty: e.target.value })} /></td>
                      <td className="p-1"><Input className={`${INPUT} text-right`} type="number" min="0" value={l.rate} onChange={(e) => setLine(index, { rate: e.target.value })} /></td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          title={t('fittings.removeLine')}
                          aria-label={t('fittings.removeLine')}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[rgb(var(--c-border))] text-danger transition hover:border-danger/40 hover:bg-danger/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
                          onClick={() => setTemplate({ ...template, lines: template.lines.filter((_: Line, i: number) => i !== index) })}
                        >
                          <FiTrash2 className="h-[18px] w-[18px]" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ButtonLoading label={t('fittings.addLine')} icon={<FiPlus className="mr-1" />} onClick={() => setTemplate({ ...template, lines: [...template.lines, { ...emptyLine }] })} />
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {t('fittings.templateValue')}: <span className="font-medium tabular-nums">{money(templateTotal(template.lines))}</span>
              </span>
              <div className="ml-auto flex gap-2">
                <ButtonLoading label={t('fittings.cancel')} icon={<FiX className="mr-1" />} onClick={() => setTemplate(null)} />
                <ButtonLoading label={t('fittings.save')} icon={<FiSave className="mr-1" />} buttonLoading={busy === 'template'} onClick={saveTemplate} />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {templates.map((tp) => (
              <div key={tp.id} className="rounded border border-[rgb(var(--c-border))] p-2">
                <div className="flex flex-wrap items-center gap-y-1">
                  <span className="font-medium">{tp.name}</span>
                  <span className="ml-2 text-xs text-[rgb(var(--c-text-muted))]">
                    {t('fittings.lineCount', { count: tp.lines.length })} · {money(templateTotal(tp.lines))}
                  </span>
                  {Number(tp.units_in_use) > 0 && (
                    <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                      {t('fittings.templateInUse', { count: Number(tp.units_in_use) })}
                    </span>
                  )}
                  <div className="ml-auto flex items-center gap-1 whitespace-nowrap">
                    <button
                      type="button"
                      title={t('fittings.print')}
                      aria-label={t('fittings.print')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-600 transition hover:bg-black/5 dark:text-gray-300 dark:hover:bg-white/10"
                      onClick={() => setPrintTp(tp)}
                    >
                      <FiPrinter className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      title={t('fittings.edit')}
                      aria-label={t('fittings.edit')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-primary transition hover:bg-primary/10 dark:text-blue-400"
                      onClick={() => editTemplate(tp)}
                    >
                      <FiEdit2 className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      title={Number(tp.units_in_use) > 0
                        ? t('fittings.templateInUseHint', { count: Number(tp.units_in_use) })
                        : t('fittings.delete')}
                      aria-label={Number(tp.units_in_use) > 0
                        ? t('fittings.templateInUseHint', { count: Number(tp.units_in_use) })
                        : t('fittings.delete')}
                      disabled={Number(tp.units_in_use) > 0}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent dark:disabled:text-slate-600"
                      onClick={() => setConfirm({ id: tp.id, name: tp.name })}
                    >
                      <FiTrash2 className="h-[19px] w-[19px]" />
                    </button>
                  </div>
                </div>
                {tp.notes?.trim() ? (
                  <div className="mt-1 text-xs text-gray-600 dark:text-gray-300">{tp.notes}</div>
                ) : null}
              </div>
            ))}
            {!templates.length && <div className="p-3 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('fittings.noTemplates')}</div>}
          </div>
        )}
      </section>

      <div className="hidden">
        {printTp ? (
          <FittingTemplatePrint
            ref={printRef}
            template={printTp}
            labels={{
              printTitle: t('fittings.printTitle'),
              itemName: t('fittings.itemName'),
              brands: t('fittings.brands'),
              qty: t('fittings.qty'),
              rate: t('fittings.rate'),
              amount: t('fittings.amount'),
              total: t('fittings.total'),
              notes: t('fittings.notes'),
              slNo: t('fittings.slNo'),
              customerSign: t('fittings.customerSign'),
              companySign: t('fittings.companySign'),
            }}
          />
        ) : null}
      </div>

      <ConfirmModal
        show={!!confirm}
        title={t('fittings.deleteTitle')}
        message={confirm ? t('fittings.deleteAsk', { name: confirm.name }) : ''}
        onConfirm={doDelete}
        onCancel={() => setConfirm(null)}
      />

      <ConfirmModal
        show={sampleConfirm}
        title={t('fittings.samples')}
        message={t('fittings.samplesAsk')}
        onConfirm={createSamples}
        onCancel={() => setSampleConfirm(false)}
      />
    </div>
  );
};

export default FittingsSetup;
