import { CARD } from '../../../../theme/surfaceStyles';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiEdit2, FiPlus, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { Input } from '../../../utils/fields/FormControls';
import { FIELD_BASE, FIELD_LABEL, FIELD_PADDING } from '../../../../theme/fieldStyles';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import {
  API_RE_FITTING_CATALOGUE_URL,
  API_RE_FITTING_TEMPLATES_URL,
  API_RE_FITTING_TEMPLATE_DELETE_URL,
  API_RE_FITTING_TEMPLATE_SAVE_URL,
} from '../../../services/apiRoutes';
import { Brand, BrandsPick, Product, ProductPick } from './FittingPickers';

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

const FittingsSetup = () => {
  const { t } = useTranslation('common');
  const [brands, setBrands] = useState<Brand[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [template, setTemplate] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState<{ id: number; name: string } | null>(null);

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

  /** Picking a product fills its unit, rate and brand; each stays editable. */
  const pickProduct = (index: number, product: Product | null) =>
    setLine(index, product
      ? {
          product_id: String(product.id),
          product_name: product.name,
          unit_name: product.unit_name || '',
          rate: String(Number(product.rate) || 0),
          brands: template.lines[index].brands || product.brand || '',
        }
      : { product_id: '', product_name: '' });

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
    if (await post('template', API_RE_FITTING_TEMPLATE_SAVE_URL, { id: template.id || null, name: template.name, notes: template.notes, lines })) {
      setTemplate(null);
    }
  };

  const doDelete = async () => {
    if (!confirm) return;
    await post(`del${confirm.id}`, API_RE_FITTING_TEMPLATE_DELETE_URL, { id: confirm.id });
    setConfirm(null);
  };

  const templateTotal = (lines: any[]) => lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);

  return (
    <div className="space-y-3">
      <HelmetTitle title={t('fittings.title')} />

      <section className={`rounded ${CARD} p-3`}>
        <div className="mb-2 flex items-center max-sm:flex-wrap max-sm:gap-2">
          <h2 className="text-base font-semibold">{t('fittings.templatesHeading')}</h2>
          {!template && (
            <div className="ml-auto max-sm:w-full max-sm:[&>button]:w-full">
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
                    <th className="w-6 p-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {template.lines.map((l: Line, index: number) => (
                    <tr key={index} className="align-top">
                      <td className="min-w-[16rem] p-1"><ProductPick id={l.product_id} name={l.product_name} onChange={(p) => pickProduct(index, p)} /></td>
                      <td className="min-w-[12rem] p-1"><BrandsPick brands={brands} value={l.brands} placeholder={t('fittings.pickBrands')} onChange={(text) => setLine(index, { brands: text })} /></td>
                      <td className="p-1"><Input className={INPUT} value={l.unit_name} onChange={(e) => setLine(index, { unit_name: e.target.value })} /></td>
                      <td className="p-1"><Input className={`${INPUT} text-right`} type="number" min="0" value={l.qty} onChange={(e) => setLine(index, { qty: e.target.value })} /></td>
                      <td className="p-1"><Input className={`${INPUT} text-right`} type="number" min="0" value={l.rate} onChange={(e) => setLine(index, { rate: e.target.value })} /></td>
                      <td className="p-1 pt-2 text-center">
                        <button
                          type="button"
                          title={t('fittings.removeLine')}
                          className="text-danger"
                          onClick={() => setTemplate({ ...template, lines: template.lines.filter((_: Line, i: number) => i !== index) })}
                        >
                          <FiX />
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
                <div className="flex items-center">
                  <span className="font-medium">{tp.name}</span>
                  <span className="ml-2 text-xs text-[rgb(var(--c-text-muted))]">
                    {t('fittings.lineCount', { count: tp.lines.length })} · {money(templateTotal(tp.lines))}
                  </span>
                  <div className="ml-auto whitespace-nowrap">
                    <button type="button" title={t('fittings.edit')} className="mr-2" onClick={() => editTemplate(tp)}><FiEdit2 /></button>
                    <button type="button" title={t('fittings.delete')} className="text-danger" onClick={() => setConfirm({ id: tp.id, name: tp.name })}><FiTrash2 /></button>
                  </div>
                </div>
                <div className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                  {tp.lines.map((l: any) => `${l.product_name}${l.brands ? ` (${l.brands})` : ''} — ${Number(l.qty)} ${l.unit_name || ''}`).join(' · ')}
                </div>
              </div>
            ))}
            {!templates.length && <div className="p-3 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('fittings.noTemplates')}</div>}
          </div>
        )}
      </section>

      <ConfirmModal
        show={!!confirm}
        title={t('fittings.deleteTitle')}
        message={confirm ? t('fittings.deleteAsk', { name: confirm.name }) : ''}
        onConfirm={doDelete}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
};

export default FittingsSetup;
