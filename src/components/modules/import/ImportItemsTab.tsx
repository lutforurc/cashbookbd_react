import { iconButtonQuiet } from '../../../theme/buttonStyles';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiClipboard, FiPlus, FiTrash2 } from 'react-icons/fi';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import { itemAmounts } from './landedCost';
import type { LandedResult } from './landedCost';
import { fmt } from './importConstants';
import type { ImportFileItem } from './importTypes';
import { suggestHsCode } from './importSlice';
import ImportPasteItems from './ImportPasteItems';

interface Props {
  items: ImportFileItem[];
  setItems: (updater: (items: ImportFileItem[]) => ImportFileItem[]) => void;
  fileFxRate: string | number;
  currency: string;
  landed: LandedResult['rows'];
  readOnly: boolean;
}

export const newItem = (): ImportFileItem => ({
  id: null,
  key: `n${Date.now()}${Math.random().toString(36).slice(2, 7)}`,
  product_id: '',
  product_name: '',
  hs_code: '',
  description: '',
  qty: '',
  unit: '',
  weight_per_unit: '',
  unit_price_foreign: '',
  fx_rate: '',
});

/**
 * The goods on the file. Amounts are worked out here exactly as the server
 * works them out (and the server's are what is saved); the landed unit cost
 * and the suggested sales price follow the costs live.
 */
const ImportItemsTab = ({ items, setItems, fileFxRate, currency, landed, readOnly }: Props) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [pasting, setPasting] = useState(false);

  // The HS code this company last used for the product, filled only into an empty box.
  const suggestHs = (key: string, productId: string) => {
    if (!productId) return;
    dispatch(suggestHsCode(productId))
      .unwrap()
      .then((data: any) => {
        const code = String(data?.hs_code ?? '').trim();
        if (code) setItems((list) => list.map((i) => (i.key === key && i.product_id === productId && !String(i.hs_code || '').trim() ? { ...i, hs_code: code } : i)));
      })
      .catch(() => undefined);
  };

  const setField = (key: string, field: keyof ImportFileItem, value: any) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, [field]: value } : i)));

  const th = 'px-2 py-2 font-medium whitespace-nowrap';
  const td = 'px-2 py-1.5 align-top text-[rgb(var(--c-text))]';

  const num = (item: ImportFileItem, field: keyof ImportFileItem, width = 'w-24', placeholder = '') => (
    <div className={width}>
      <InputElement
        id={`${field}-${item.key}`}
        name={String(field)}
        type="number"
        step="any"
        placeholder={placeholder}
        value={item[field] as any}
        disabled={readOnly}
        onChange={(e) => setField(item.key, field, e.target.value)}
        className="w-full"
      />
    </div>
  );

  const text = (item: ImportFileItem, field: keyof ImportFileItem, width = 'w-28') => (
    <div className={width}>
      <InputElement
        id={`${field}-${item.key}`}
        name={String(field)}
        placeholder=""
        value={(item[field] as any) ?? ''}
        disabled={readOnly}
        onChange={(e) => setField(item.key, field, e.target.value)}
        className="w-full"
      />
    </div>
  );

  return (
    <div>
      {pasting && !readOnly && <ImportPasteItems onAdd={(rows) => {
            setItems((list) => [...list, ...rows]);
            rows.filter((r) => !String(r.hs_code || '').trim()).forEach((r) => suggestHs(r.key, r.product_id));
          }} onClose={() => setPasting(false)} />}
      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.product')}</th>
              <th className={th}>{t('importFile.hsCode')}</th>
              <th className={th}>{t('importFile.description')}</th>
              <th className={th}>{t('importFile.qty')}</th>
              <th className={th}>{t('importFile.unit')}</th>
              <th className={th}>{t('importFile.weightPerUnit')}</th>
              <th className={th}>{t('importFile.unitPriceForeign', { currency })}</th>
              <th className={th}>{t('importFile.fxRate')}</th>
              <th className={`${th} text-right`}>{t('importFile.amountForeign')}</th>
              <th className={`${th} text-right`}>{t('importFile.amountBdt')}</th>
              <th className={`${th} text-right`}>{t('importFile.landedUnitCost')}</th>
              <th className={`${th} text-right`}>{t('importFile.suggestedPrice')}</th>
              {!readOnly && <th className={th} />}
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              // One rate per file: every item is priced at the file's rate.
              const amounts = itemAmounts({ ...item, fx_rate: '' }, fileFxRate);
              return (
                <tr key={item.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                  <td className={td}>
                    {readOnly ? (
                      <span className="block min-w-[12rem] py-2">{item.product_name || '-'}</span>
                    ) : (
                      <div className="min-w-[14rem]">
                        <ProductDropdown
                          id={`product-${item.key}`}
                          name="product"
                          value={item.product_id ? { value: item.product_id, label: item.product_name } : null}
                          defaultValue={item.product_id ? { value: item.product_id, label: item.product_name } : null}
                          onSelect={(option: any) => {
                            setItems((list) =>
                              list.map((i) =>
                                i.key === item.key
                                  ? {
                                      ...i,
                                      product_id: option?.value ? String(option.value) : '',
                                      product_name: option?.label || '',
                                      unit: i.unit || option?.label_5 || '',
                                    }
                                  : i,
                              ),
                            );
                            if (!String(item.hs_code || '').trim()) suggestHs(item.key, option?.value ? String(option.value) : '');
                          }}
                        />
                      </div>
                    )}
                  </td>
                  <td className={td}>{text(item, 'hs_code', 'w-28')}</td>
                  <td className={td}>{text(item, 'description', 'w-40')}</td>
                  <td className={td}>{num(item, 'qty')}</td>
                  <td className={td}>{text(item, 'unit', 'w-20')}</td>
                  <td className={td}>{num(item, 'weight_per_unit')}</td>
                  <td className={td}>{num(item, 'unit_price_foreign', 'w-28')}</td>
                  <td className={`${td} py-3.5 whitespace-nowrap text-[rgb(var(--c-text-muted))]`}>{fileFxRate || '-'}</td>
                  <td className={`${td} py-3.5 text-right whitespace-nowrap`}>{fmt(amounts.amount_foreign)}</td>
                  <td className={`${td} py-3.5 text-right whitespace-nowrap`}>{fmt(amounts.amount_bdt)}</td>
                  <td className={`${td} py-3.5 text-right whitespace-nowrap font-semibold`}>{fmt(item.landed_unit_cost_bdt !== undefined && item.landed_unit_cost_bdt !== '' ? item.landed_unit_cost_bdt : landed[index]?.landed_unit_cost)}</td>
                  <td className={`${td} py-3.5 text-right whitespace-nowrap`}>{fmt(item.landed_unit_cost_bdt !== undefined && item.landed_unit_cost_bdt !== '' ? item.suggested_sales_price : landed[index]?.suggested_sales_price)}</td>
                  {!readOnly && (
                    <td className={`${td} py-3`}>
                      <button
                        type="button"
                        onClick={() => setItems((list) => list.filter((i) => i.key !== item.key))}
                        className={iconButtonQuiet('danger', 'rounded')}
                        aria-label={t('importFile.removeRow')}
                        title={t('importFile.removeRow')}
                      >
                        <FiTrash2 />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={13} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {t('importFile.noItems')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!readOnly && (
        <div className="mt-3 flex flex-wrap gap-2">
          <ButtonLoading
            onClick={() => setItems((list) => [...list, newItem()])}
            buttonLoading={false}
            label={t('importFile.addItem')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
          <ButtonLoading
            onClick={() => setPasting(true)}
            buttonLoading={false}
            disabled={pasting}
            label={t('importFile.pasteFromExcel')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiClipboard className="text-lg" />}
          />
        </div>
      )}
    </div>
  );
};

export default ImportItemsTab;
