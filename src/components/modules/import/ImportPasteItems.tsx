import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
import { useState } from 'react';
import * as XLSX from 'xlsx';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiSearch, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { Textarea } from '../../utils/fields/FormControls';
import { FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { searchProducts } from './importSlice';
import { fmt } from './importConstants';
import type { ImportFileItem } from './importTypes';
import { newItem } from './ImportItemsTab';

interface Row {
  line: number;
  key: string;
  qty: string;
  price: string;
  hs_code: string;
  weight: string;
  product?: { id: string; name: string; code: string; unit: string };
  reason?: string;
}

const isNum = (v: string) => v !== '' && Number.isFinite(Number(v));
const clean = (v: unknown) => String(v ?? '').trim();
const same = (a: unknown, b: unknown) => clean(a).toLowerCase() === clean(b).toLowerCase();

/** Sheet text to cells. XLSX reads Excel's quoting (12" X 12") and keeps 00123 as typed. */
export const pastedCells = (text: string): string[][] => {
  const book = XLSX.read(text, { type: 'string', raw: true });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) return [];
  return (XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' }) as any[][])
    .map((cells) => cells.map(clean))
    .filter((cells) => cells.some(Boolean));
};

/**
 * The product a pasted word means, by the rule the Excel import screens use:
 * a product whose code is the word; failing that, the one product whose name
 * is the word exactly. Two products of that name is no match: the sheet must
 * give the code.
 */
export const matchProduct = (word: string, options: any[]) => {
  const byCode = options.filter((o) => clean(o.code) && same(o.code, word));
  if (byCode.length === 1) return { option: byCode[0] };
  const byName = options.filter((o) => same(o.label, word));
  if (byName.length === 1) return { option: byName[0] };
  return { reason: byCode.length > 1 || byName.length > 1 ? 'ambiguous' : 'notFound' };
};

/**
 * Paste from Excel, in two steps: Check shows what each row matched, and only
 * then Add puts the matched rows on the grid (still unsaved until Save).
 * Columns: product code or name, qty, unit price, HS code (optional), weight (optional).
 */
const ImportPasteItems = ({ onAdd, onClose }: { onAdd: (items: ImportFileItem[]) => void; onClose: () => void }) => {
  const { t } = useTranslation('common');
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    const cells = pastedCells(text);
    // A heading row has words where the figures go.
    const figure = (v = '') => isNum(v.replace(/,/g, ''));
    if (cells.length && !figure(cells[0][1]) && !figure(cells[0][2])) cells.shift();
    if (!cells.length) {
      toast.info(t('importFile.pasteEmpty'));
      return;
    }
    setBusy(true);
    try {
      const words = Array.from(new Set(cells.map((c) => c[0]).filter(Boolean)));
      const found: Record<string, any[]> = {};
      // ponytail: five searches at a time; a matching endpoint if sheets grow to hundreds of rows.
      for (let i = 0; i < words.length; i += 5) {
        const batch = words.slice(i, i + 5);
        const results = await Promise.all(batch.map((w) => searchProducts(w)));
        batch.forEach((w, j) => (found[w] = results[j]));
      }
      setRows(
        cells.map((c, index) => {
          const [key = '', rawQty = '', rawPrice = '', hs_code = '', rawWeight = ''] = c;
          // Excel's thousands commas (1,200) are not part of the figure.
          const [qty, price, weight] = [rawQty, rawPrice, rawWeight].map((v) => v.replace(/,/g, ''));
          const row: Row = { line: index + 1, key, qty, price, hs_code, weight };
          if (!key) return { ...row, reason: 'noProduct' };
          if (!isNum(qty) || Number(qty) <= 0) return { ...row, reason: 'badQty' };
          if (!isNum(price) || Number(price) < 0) return { ...row, reason: 'badPrice' };
          if (weight && !isNum(weight)) return { ...row, reason: 'badWeight' };
          const match = matchProduct(key, found[key] || []);
          if (!match.option) return { ...row, reason: match.reason };
          const o = match.option;
          return { ...row, product: { id: String(o.value), name: clean(o.label), code: clean(o.code), unit: clean(o.label_5) } };
        }),
      );
    } catch (error: any) {
      if (!error?.toastReported) toast.error(error?.response?.data?.message || error?.message || t('importFile.pasteFailed'));
    } finally {
      setBusy(false);
    }
  };

  const matched = (rows || []).filter((r) => r.product);

  const add = () => {
    onAdd(
      matched.map((r) => ({
        ...newItem(),
        product_id: r.product!.id,
        product_name: r.product!.name,
        product_code: r.product!.code,
        unit: r.product!.unit,
        qty: r.qty,
        unit_price_foreign: r.price,
        hs_code: r.hs_code,
        weight_per_unit: r.weight,
      })),
    );
    toast.success(t('importFile.pasteAdded', { count: matched.length }));
    onClose();
  };

  const th = 'px-2 py-2 font-medium whitespace-nowrap';
  const td = 'px-2 py-1.5 text-[rgb(var(--c-text))]';

  return (
    <section className="mb-3 rounded-md border border-[rgb(var(--c-border))] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.pasteTitle')}</h3>
        <button type="button" onClick={onClose} className={`${ICON_BUTTON_QUIET} rounded`} aria-label={t('importFile.close')} title={t('importFile.close')}>
          <FiX />
        </button>
      </div>
      <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.pasteHint')}</p>
      <Textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setRows(null);
        }}
        placeholder={t('importFile.pastePlaceholder')}
        className={`${FIELD_TEXTAREA} h-32 w-full p-3 text-sm`}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <ButtonLoading onClick={check} buttonLoading={busy} disabled={busy || !text.trim()} label={t('importFile.pasteCheck')} className="whitespace-nowrap text-center mr-0" icon={<FiSearch className="text-lg" />} />
        {rows && (
          <ButtonLoading
            onClick={add}
            buttonLoading={false}
            disabled={!matched.length}
            label={t('importFile.pasteAdd', { count: matched.length })}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
        )}
      </div>

      {rows && (
        <div className="mt-3 max-h-80 overflow-auto rounded-md border border-[rgb(var(--c-border))]">
          <table className="w-full text-sm text-left">
            <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
              <tr>
                <th className={th}>#</th>
                <th className={th}>{t('importFile.pasteCodeOrName')}</th>
                <th className={th}>{t('importFile.pasteMatch')}</th>
                <th className={`${th} text-right`}>{t('importFile.qty')}</th>
                <th className={`${th} text-right`}>{t('importFile.pastePrice')}</th>
                <th className={th}>{t('importFile.hsCode')}</th>
                <th className={`${th} text-right`}>{t('importFile.weightPerUnit')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.line} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                  <td className={td}>{r.line}</td>
                  <td className={td}>{r.key || '-'}</td>
                  <td className={`${td} ${r.product ? 'text-[rgb(var(--c-success))]' : 'text-[rgb(var(--c-danger))]'}`}>
                    {r.product ? `${r.product.code ? `${r.product.code} - ` : ''}${r.product.name}` : t(`importFile.pasteReasons.${r.reason}`)}
                  </td>
                  <td className={`${td} text-right`}>{isNum(r.qty) ? fmt(r.qty) : r.qty || '-'}</td>
                  <td className={`${td} text-right`}>{isNum(r.price) ? fmt(r.price) : r.price || '-'}</td>
                  <td className={td}>{r.hs_code || '-'}</td>
                  <td className={`${td} text-right`}>{r.weight || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default ImportPasteItems;
