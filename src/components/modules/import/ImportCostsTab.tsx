import { iconButtonQuiet } from '../../../theme/buttonStyles';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle, FiPlus, FiTrash2, FiZap } from 'react-icons/fi';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { costBdt, isLanded, round2 } from './landedCost';
import { IMPORT_ALLOCATIONS, IMPORT_COST_TYPES, dateFromIso, fmt, isoFromDate } from './importConstants';
import type { ImportCost, ImportFileItem } from './importTypes';

interface Props {
  costs: ImportCost[];
  setCosts: (updater: (costs: ImportCost[]) => ImportCost[]) => void;
  items: ImportFileItem[];
  currency: string;
  fileFxRate: string | number;
  readOnly: boolean;
  /** Phase 2: the duty estimate from HS codes; absent until the file is saved. */
  onEstimateDuty?: () => void;
  estimating?: boolean;
  skippedItems?: { id: number | string; product_name?: string; reason?: string }[];
}

const DUTY_TYPES = ['customs_duty', 'regulatory_duty', 'supplementary_duty', 'import_vat', 'ait', 'advance_tax'];

export const newCost = (): ImportCost => ({
  id: null,
  key: `c${Date.now()}${Math.random().toString(36).slice(2, 7)}`,
  import_file_item_id: '',
  cost_type: 'freight',
  kind: 'estimate',
  currency: 'BDT',
  amount_foreign: '',
  fx_rate: '1',
  allocation: 'value',
  credit_coa4_id: '',
  credit_head_name: '',
  note: '',
  cost_date: '',
});

/**
 * The file's costs, each an estimate or an actual. Per cost type, once an
 * actual is entered the estimates of that type stop counting, but stay here
 * for the comparison underneath.
 */
const ImportCostsTab = ({ costs, setCosts, items, currency, fileFxRate, readOnly, onEstimateDuty, estimating = false, skippedItems = [] }: Props) => {
  const { t } = useTranslation('common');

  const patch = (key: string, changes: Partial<ImportCost>) =>
    setCosts((list) => list.map((c) => (c.key === key ? { ...c, ...changes } : c)));

  // A duty with both a hand estimate and an HS estimate counts twice until an actual arrives.
  const doubled = new Set(
    DUTY_TYPES.filter((type) => {
      const estimates = costs.filter((c) => c.cost_type === type && c.kind === 'estimate');
      return estimates.some((c) => c.source === 'hs_estimate') && estimates.some((c) => c.source !== 'hs_estimate');
    }),
  );

  // A direct cost can only point at a saved item: the server needs its id.
  const savedItems = items.filter((i) => i.id);

  const th = 'px-1.5 py-2 font-medium whitespace-nowrap';
  const td = 'px-1.5 py-1.5 align-top text-[rgb(var(--c-text))]';

  const types = Array.from(new Set(costs.map((c) => c.cost_type)));
  const compare = types.map((type) => {
    const ofType = costs.filter((c) => c.cost_type === type);
    const estimate = round2(ofType.filter((c) => c.kind === 'estimate').reduce((s, c) => s + costBdt(c), 0));
    const actual = round2(ofType.filter((c) => c.kind === 'actual').reduce((s, c) => s + costBdt(c), 0));
    const hasActual = ofType.some((c) => c.kind === 'actual');
    const hasEstimate = ofType.some((c) => c.kind === 'estimate');
    // A difference needs both sides; with one missing it is '-', not the whole amount.
    return { type, estimate, actual, hasActual, hasEstimate, diff: hasActual && hasEstimate ? round2(actual - estimate) : null };
  });

  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.costType')}</th>
              <th className={th}>{t('importFile.kindLabel')}</th>
              <th className={th}>{t('importFile.currency')}</th>
              <th className={th}>{t('importFile.amount')}</th>
              <th className={th}>{t('importFile.fxRate')}</th>
              <th className={`${th} text-right`}>{t('importFile.amountBdt')}</th>
              <th className={th}>{t('importFile.allocationLabel')}</th>
              <th className={th}>{t('importFile.item')}</th>
              <th className={th}>{t('importFile.creditHead')}</th>
              <th className={th}>{t('importFile.note')}</th>
              <th className={th}>{t('importFile.costDate')}</th>
              {!readOnly && <th className={th} />}
            </tr>
          </thead>
          <tbody>
            {costs.map((cost) => (
              <tr key={cost.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={td}>
                  <div className="flex w-40 items-start gap-1">
                    {cost.source === 'hs_estimate' && (
                      <span
                        className="mt-2 shrink-0 rounded bg-[rgb(var(--c-primary)/0.12)] px-1.5 py-0.5 text-[10px] font-semibold text-[rgb(var(--c-primary))]"
                        title={t('importFile.hsBadgeHint')}
                      >
                        HS
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                    <DropdownCommon
                      name="cost_type"
                      value={cost.cost_type}
                      disabled={readOnly}
                      onChange={(e) => patch(cost.key, { cost_type: e.target.value })}
                      data={IMPORT_COST_TYPES.map((type) => ({
                        id: type,
                        name: `${t(`importFile.costTypes.${type}`)}${isLanded(type) ? '' : ` (${t('importFile.notLanded')})`}`,
                      }))}
                    />
                    </div>
                  </div>
                  {cost.kind === 'estimate' && doubled.has(cost.cost_type) && (
                    <p role="alert" className="mt-1 flex w-40 items-start gap-1 rounded bg-[rgb(var(--c-warning)/0.15)] px-1.5 py-1 text-xs text-[rgb(var(--c-text))]">
                      <FiAlertTriangle className="mt-0.5 shrink-0 text-[rgb(var(--c-warning))]" />
                      {t('importFile.dutyCountedTwice')}
                    </p>
                  )}
                </td>
                <td className={`${td} py-2.5`}>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => patch(cost.key, { kind: cost.kind === 'actual' ? 'estimate' : 'actual' })}
                    title={t('importFile.kindToggle')}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed ${
                      cost.kind === 'actual'
                        ? 'bg-[rgb(var(--c-success)/0.15)] text-[rgb(var(--c-success))] dark:bg-green-500/25 dark:text-green-200'
                        : 'bg-[rgb(var(--c-warning)/0.15)] text-[rgb(var(--c-text))]'
                    }`}
                  >
                    {t(`importFile.kinds.${cost.kind}`)}
                  </button>
                </td>
                <td className={td}>
                  <div className="w-20">
                    <DropdownCommon
                      name="currency"
                      value={cost.currency}
                      disabled={readOnly}
                      onChange={(e) =>
                        patch(cost.key, {
                          currency: e.target.value,
                          fx_rate: e.target.value === 'BDT' ? '1' : String(fileFxRate || ''),
                        })
                      }
                      data={[{ id: 'BDT', name: 'BDT' }, ...(currency ? [{ id: currency, name: currency }] : [])]}
                    />
                  </div>
                </td>
                <td className={td}>
                  <div className="w-24">
                    <InputElement
                      id={`amount-${cost.key}`}
                      name="amount_foreign"
                      type="number"
                      step="any"
                      placeholder=""
                      value={cost.amount_foreign}
                      disabled={readOnly}
                      onChange={(e) => patch(cost.key, { amount_foreign: e.target.value })}
                      className="w-full"
                    />
                  </div>
                </td>
                <td className={td}>
                  <div className="w-20">
                    <InputElement
                      id={`fx-${cost.key}`}
                      name="fx_rate"
                      type="number"
                      step="any"
                      placeholder=""
                      value={cost.currency === 'BDT' ? '1' : cost.fx_rate}
                      disabled={readOnly || cost.currency === 'BDT'}
                      onChange={(e) => patch(cost.key, { fx_rate: e.target.value })}
                      className="w-full"
                    />
                  </div>
                </td>
                <td className={`${td} py-3.5 text-right whitespace-nowrap`}>{fmt(costBdt(cost))}</td>
                <td className={td}>
                  <div className="w-24">
                    <DropdownCommon
                      name="allocation"
                      value={cost.allocation}
                      disabled={readOnly}
                      onChange={(e) => patch(cost.key, { allocation: e.target.value, import_file_item_id: '' })}
                      data={IMPORT_ALLOCATIONS.map((a) => ({ id: a, name: t(`importFile.allocations.${a}`) }))}
                    />
                  </div>
                </td>
                <td className={td}>
                  {cost.allocation === 'direct' ? (
                    <div className="w-36">
                      <DropdownCommon
                        name="import_file_item_id"
                        value={String(cost.import_file_item_id || '')}
                        disabled={readOnly}
                        onChange={(e) => patch(cost.key, { import_file_item_id: e.target.value })}
                        data={[
                          { id: '', name: t('importFile.pickItem') },
                          ...savedItems.map((i) => ({ id: String(i.id), name: i.product_name || i.description || `#${i.id}` })),
                        ]}
                      />
                    </div>
                  ) : (
                    <span className="block py-2 text-[rgb(var(--c-text-muted))]">-</span>
                  )}
                </td>
                <td className={td}>
                  <div className="w-48">
                    <DdlMultiline
                      id={`credit-${cost.key}`}
                      name="credit_coa4_id"
                      acType={''}
                      isDisabled={readOnly}
                      value={cost.credit_coa4_id ? { value: cost.credit_coa4_id, label: cost.credit_head_name || `#${cost.credit_coa4_id}` } : null}
                      onSelect={(option: any) =>
                        patch(cost.key, { credit_coa4_id: option?.value ? String(option.value) : '', credit_head_name: option?.label || '' })
                      }
                    />
                  </div>
                </td>
                <td className={td}>
                  <div className="w-32">
                    <InputElement
                      id={`note-${cost.key}`}
                      name="note"
                      placeholder=""
                      value={cost.note ?? ''}
                      disabled={readOnly}
                      onChange={(e) => patch(cost.key, { note: e.target.value })}
                      className="w-full"
                    />
                  </div>
                </td>
                <td className={td}>
                  <div className="w-32">
                    <InputDatePicker
                      id={`date-${cost.key}`}
                      name="cost_date"
                      selectedDate={dateFromIso(cost.cost_date)}
                      setSelectedDate={(d) => patch(cost.key, { cost_date: isoFromDate(d) })}
                      setCurrentDate={() => undefined}
                      disabled={readOnly}
                      isClearable={!readOnly}
                      className="w-full"
                    />
                  </div>
                </td>
                {!readOnly && (
                  <td className={`${td} py-3`}>
                    <button
                      type="button"
                      onClick={() => setCosts((list) => list.filter((c) => c.key !== cost.key))}
                      className={iconButtonQuiet('danger', 'rounded')}
                      aria-label={t('importFile.removeRow')}
                      title={t('importFile.removeRow')}
                    >
                      <FiTrash2 />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {costs.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={12} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {t('importFile.noCosts')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!readOnly && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <ButtonLoading
            onClick={() => setCosts((list) => [...list, newCost()])}
            buttonLoading={false}
            label={t('importFile.addCost')}
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
          {onEstimateDuty && (
            <ButtonLoading
              onClick={onEstimateDuty}
              buttonLoading={estimating}
              disabled={estimating}
              label={t('importFile.estimateDuty')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiZap className="text-lg" />}
            />
          )}
          <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.directHint')}</p>
        </div>
      )}

      {skippedItems.length > 0 && (
        <div role="status" className="mt-3 rounded bg-[rgb(var(--c-warning)/0.15)] px-3 py-2 text-sm text-[rgb(var(--c-text))]">
          <p className="font-medium">{t('importFile.dutySkipped')}</p>
          <ul className="mt-1 list-disc pl-5">
            {skippedItems.map((s) => (
              <li key={String(s.id)}>
                {s.product_name || `#${s.id}`}
                {s.reason ? <span className="text-[rgb(var(--c-text-muted))]"> · {t(`importFile.dutySkipReasons.${s.reason}`, s.reason)}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {compare.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.estimateVsActual')}</h3>
          <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
                <tr>
                  <th className={th}>{t('importFile.costType')}</th>
                  <th className={`${th} text-right`}>{t('importFile.kinds.estimate')}</th>
                  <th className={`${th} text-right`}>{t('importFile.kinds.actual')}</th>
                  <th className={`${th} text-right`}>{t('importFile.difference')}</th>
                  <th className={th}>{t('importFile.counts')}</th>
                </tr>
              </thead>
              <tbody>
                {compare.map((row) => (
                  <tr key={row.type} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                    <td className={`${td} py-2`}>
                      {t(`importFile.costTypes.${row.type}`)}
                      {!isLanded(row.type) && <span className="ml-1 text-xs text-[rgb(var(--c-text-muted))]">({t('importFile.notLanded')})</span>}
                    </td>
                    <td className={`${td} py-2 text-right`}>{row.hasEstimate ? fmt(row.estimate) : '-'}</td>
                    <td className={`${td} py-2 text-right`}>{row.hasActual ? fmt(row.actual) : '-'}</td>
                    <td
                      className={`${td} py-2 text-right ${
                        row.diff !== null && row.diff > 0 ? 'text-[rgb(var(--c-danger))]' : row.diff !== null && row.diff < 0 ? 'text-[rgb(var(--c-success))]' : ''
                      }`}
                    >
                      {row.diff === null ? '-' : fmt(row.diff)}
                    </td>
                    <td className={`${td} py-2`}>{t(`importFile.kinds.${row.hasActual ? 'actual' : 'estimate'}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

export default ImportCostsTab;
