import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { FiArrowLeft, FiPrinter } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getProductionCosting } from './productionSlice';
import { toBatchCostingDocumentData } from '../../utils/print-designer/papers/batchCostingPapers';
import { useDesignedPrint } from '../quotation/reports/quotationReportPrint';
import routes from '../../services/appRoutes';
import { useTranslation } from 'react-i18next';

type TFn = (key: string, options?: any) => string;

// The ways a batch can stand above its recipe, in the same words the register
// uses, so the red case reads the same on both screens.
const varianceNotes = (variance: any, t: TFn): string[] => {
  if (!variance) return [];

  const notes: string[] = [];

  if (Number(variance.inputs_over) > 0) {
    notes.push(
      t(Number(variance.inputs_over) === 1 ? 'production.costing.materialAbove' : 'production.costing.materialsAbove', {
        count: variance.inputs_over,
      }),
    );
  }

  if (variance.output_short) notes.push(t('production.costing.outputShort'));
  if (variance.loss_over) notes.push(t('production.costing.lossOver'));

  return notes;
};

/**
 * Batch Costing: everything one batch consists of, traced to its sources.
 *
 * The inputs and the exact purchase layers they were taken from, the expense
 * lines the batch was costed from, and the output layers it was written as. A
 * batch whose source has since moved is shown flagged, for the same reason the
 * register flags it -- the snapshot no longer matches what the batch was costed
 * against.
 */
const BatchCosting = () => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();
  const { t } = useTranslation('common');

  const [detail, setDetail] = useState<any>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const branchName = useSelector((state: any) => state.settings?.data?.branch?.name);

  // Built before the early return below, so the hook order never changes.
  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('production.costing.title'),
  });

  // The branch's saved `production_costing` layout where there is one; none
  // saved prints the sheet below as before.
  const designed = useDesignedPrint('production_costing', t('production.costing.title'));

  useEffect(() => {
    if (!id) return;
    dispatch(
      getProductionCosting(id, (response: any) => {
        if (response?.success) setDetail(response.data);
        else toast.error(response?.message || t('production.costing.loadFailed'));
      }) as any,
    );
  }, [dispatch, id]);

  if (!detail) {
    return (
      <div>
        <HelmetTitle title={t('production.costing.title')} />
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('production.costing.loading')}</p>
      </div>
    );
  }

  const m = detail.master ?? {};
  const inputs: any[] = detail.inputs ?? [];
  const layers: any[] = detail.layers ?? [];
  const allocations: any[] = detail.allocations ?? [];
  const outputs: any[] = detail.outputs ?? [];
  // What the recipe expected, frozen when the draft was saved.
  const recipe = detail.recipe ?? null;
  const recipeLines: any[] = detail.recipe_lines ?? [];
  const variance = detail.variance ?? null;
  // A batch may make several products; then the master's qty and unit cost
  // are only the first one's, and the output table carries each.
  const severalOutputs = new Set(outputs.map((r) => r.product_name)).size > 1;

  const handlePrint = () => {
    designed.print(
      toBatchCostingDocumentData({
        detail,
        headings: {
          recipe: t('production.costing.fact.recipe'),
          inputs: t('production.costing.inputs'),
          layers: t('production.costing.consumedLayers'),
          allocations: t('production.costing.allocatedLines'),
          outputs: t('production.costing.outputLayers'),
        },
        varianceNotes: varianceNotes(variance, t),
        residualLabel: t('production.costing.yes'),
        sourceChangedLabel: t('production.costing.sourceChanged'),
        reversedLabel: t('production.costing.reversed'),
        branchName,
      }),
      printOld,
    );
  };

  // The output table is drawn twice -- on the screen and on the paper -- so its
  // columns live in one place. Expiry is optional and rides on every rounded
  // row of the output.
  const outputCols = [
    t('production.costing.col.product'),
    t('production.costing.col.costShare'),
    t('production.costing.col.qty'),
    t('production.costing.col.unitCost'),
    t('production.costing.col.batch'),
    t('production.costing.col.expiry'),
    t('production.costing.col.roundingRow'),
  ];
  const outputRows = outputs.map((r) => [
    r.product_name,
    r.cost_share_pct != null ? Number(r.cost_share_pct).toFixed(2) : '',
    thousandSeparator(Number(r.qty)),
    thousandSeparator(Number(r.unit_cost)),
    r.batch_no,
    r.expiry_date || '',
    Number(r.is_residual) === 1 ? t('production.costing.yes') : '',
  ]);

  return (
    <div>
      <HelmetTitle title={t('production.costing.title')} />
      <div className="mb-3 flex flex-wrap gap-2">
        <ButtonLoading
          onClick={() => navigate(routes.production_register)}
          buttonLoading={false}
          label={t('production.costing.backToRegister')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
        <ButtonLoading
          onClick={() => handlePrint()}
          buttonLoading={false}
          label={t('production.costing.print')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiPrinter className="text-lg mr-2" />}
        />
      </div>

      {m.flag && (
        <div className="mb-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700/50 dark:bg-red-500/10 dark:text-red-300">
          <strong>{t('production.costing.sourceChanged')}</strong> {m.flag.message}
        </div>
      )}

      {m.status === 'reversed' && (
        <div className="mb-3 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700/50 dark:bg-amber-500/10 dark:text-amber-300">
          <strong>{t('production.costing.reversed')}</strong> {t('production.costing.reversedBody')}
          {m.reversed_at
            ? m.reversed_by
              ? t('production.costing.reversedAtBy', { at: m.reversed_at, by: m.reversed_by })
              : t('production.costing.reversedAt', { at: m.reversed_at })
            : ''}
          .
        </div>
      )}

      {variance?.over && (
        <div className="mb-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700/50 dark:bg-red-500/10 dark:text-red-300">
          <strong>{t('production.costing.aboveRecipe')}</strong> {varianceNotes(variance, t).join('; ')}.
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Fact label={t('production.costing.fact.batch')} value={m.batch_ref || `#${m.id}`} />
        <Fact label={t('production.costing.fact.date')} value={m.date} />
        <Fact label={t('production.costing.fact.status')} value={m.status} />
        {!severalOutputs && <Fact label={t('production.costing.fact.outputQty')} value={thousandSeparator(Number(m.output_qty))} />}
        <Fact label={t('production.costing.fact.materialCost')} value={thousandSeparator(Number(m.material_cost))} />
        <Fact label={t('production.costing.fact.allocatedCost')} value={thousandSeparator(Number(m.allocated_cost))} />
        <Fact label={t('production.costing.fact.trueCost')} value={thousandSeparator(Number(m.true_cost))} />
        {!severalOutputs && <Fact label={t('production.costing.fact.unitCost')} value={thousandSeparator(Number(m.unit_cost))} />}
        <Fact label={t('production.costing.fact.normalLoss')} value={thousandSeparator(Number(m.loss_normal))} />
        <Fact label={t('production.costing.fact.abnormalLoss')} value={thousandSeparator(Number(m.loss_abnormal))} />
        <Fact label={t('production.costing.fact.abnormalCost')} value={thousandSeparator(Number(m.abnormal_loss_cost))} />
        <Fact label={t('production.costing.fact.totalCost')} value={thousandSeparator(Number(m.total_cost))} />
        {recipe ? (
          <Fact label={t('production.costing.fact.recipe')} value={`${recipe.name}${recipe.version ? ` v${recipe.version}` : ''}`} />
        ) : null}
        {variance ? (
          <Fact
            label={t('production.costing.fact.lossAllowed')}
            value={
              <span className={variance.loss_over ? 'text-red-600 dark:text-red-400' : ''}>
                {thousandSeparator(Number(variance.loss_allowed))}
              </span>
            }
          />
        ) : null}
      </div>

      {recipe ? (
        <Section title={t('production.costing.recipeTitle', { name: `${recipe.name}${recipe.version ? ` v${recipe.version}` : ''}` })}>
          <p className="mb-2 text-sm text-gray-600 dark:text-gray-400">
            {t('production.costing.savedOn', {
              date: recipe.effective_date || '-',
              qty: thousandSeparator(Number(recipe.target_qty)),
            })}{' '}
            {variance ? (
              <span className={variance.output_short ? 'font-semibold text-red-600 dark:text-red-400' : ''}>
                {t('production.costing.batchMade', { qty: thousandSeparator(Number(variance.output_actual)) })}
                {variance.output_short ? t('production.costing.shortOfRecipe') : ''}.
              </span>
            ) : null}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
              <thead className="text-xs text-[rgb(var(--c-text))] uppercase bg-[rgb(var(--c-table-head))]">
                <tr>
                  <th className="px-2 py-2">{t('production.costing.col.material')}</th>
                  <th className="px-2 py-2 text-right">{t('production.costing.col.recipeSays')}</th>
                  <th className="px-2 py-2 text-right">{t('production.costing.col.actuallyUsed')}</th>
                  <th className="px-2 py-2 text-right">{t('production.costing.col.difference')}</th>
                </tr>
              </thead>
              <tbody>
                {recipeLines.map((row, index) => {
                  const difference = Number(row.difference) || 0;
                  // `over` comes from the server: an input outside the recipe is
                  // only red on a single-output batch, where it can belong to no
                  // other product.
                  const over = Boolean(row.over);

                  return (
                    <tr key={index} className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                      <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">
                        {row.product_name || '-'}
                        {row.line_type === 'packaging' ? (
                          <span className="ml-1 text-xs text-gray-500">({t('production.costing.packaging')})</span>
                        ) : null}
                        {row.not_in_recipe ? (
                          <span className="ml-1 text-xs text-gray-500">({t('production.costing.notInRecipe')})</span>
                        ) : null}
                      </td>
                      <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                        {thousandSeparator(Number(row.expected_qty))} {row.unit}
                      </td>
                      <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                        {thousandSeparator(Number(row.actual_qty))} {row.unit}
                      </td>
                      <td
                        className={`px-2 py-2 text-right ${
                          over
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : 'text-gray-900 dark:text-[rgb(var(--c-text))]'
                        }`}
                      >
                        {difference > 0 ? '+' : ''}
                        {difference === 0 ? '0' : thousandSeparator(difference)} {row.unit}
                        {over ? ` ${t('production.costing.over')}` : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      <Section title={t('production.costing.inputs')}>
        <Table
          cols={[t('production.costing.col.product'), t('production.costing.col.baseQty'), t('production.costing.col.fifoCost')]}
          rows={inputs.map((r) => [r.product_name, thousandSeparator(Number(r.base_qty)), thousandSeparator(Number(r.fifo_cost))])}
        />
      </Section>

      <Section title={t('production.costing.consumedLayersTrace')}>
        <Table
          cols={[t('production.costing.col.product'), t('production.costing.col.voucher'), t('production.costing.col.date'), t('production.costing.col.qty'), t('production.costing.col.rate')]}
          rows={layers.map((r) => [
            r.product_name,
            r.source_voucher_no,
            r.layer_vr_date,
            thousandSeparator(Number(r.layer_qty)),
            thousandSeparator(Number(r.layer_rate)),
          ])}
        />
      </Section>

      <Section title={t('production.costing.allocatedLines')}>
        <Table
          cols={[t('production.costing.col.voucher'), t('production.costing.col.head'), t('production.costing.col.date'), t('production.costing.col.amount')]}
          rows={allocations.map((r) => [
            r.source_voucher_no,
            r.head_name,
            r.source_date,
            thousandSeparator(Number(r.allocated_amount)),
          ])}
        />
      </Section>

      <Section title={t('production.costing.outputLayers')}>
        <Table cols={outputCols} rows={outputRows} />
      </Section>

      {/* Print paper -- the whole sheet in solid black, never grey. */}
      {designed.node}
      <div style={{ display: 'none' }}>
        <div ref={printRef} className="batch-costing-print" style={{ color: '#000', background: '#fff' }}>
          <style>{`
            .batch-costing-print, .batch-costing-print * { color: #000 !important; background: transparent !important; border-color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .batch-costing-print table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
            .batch-costing-print th, .batch-costing-print td { border: 1px solid #000; padding: 4px 6px; font-size: 11px; text-align: left; }
            .batch-costing-print h3 { margin: 10px 0 4px; font-size: 12px; text-transform: uppercase; }
          `}</style>

          <PadPrinting />
          <h2 style={{ textAlign: 'center', fontWeight: 700 }}>{t('production.costing.title')}</h2>
          <p style={{ textAlign: 'center', fontSize: 12 }}>
            {m.batch_ref || `#${m.id}`} | {m.date} | {m.status}
          </p>
          {m.flag && <p style={{ fontSize: 12 }}>{t('production.costing.sourceChanged')} {m.flag.message}</p>}

          <table>
            <tbody>
              <tr>
                <td>{t('production.costing.fact.materialCost')}</td><td>{thousandSeparator(Number(m.material_cost))}</td>
                <td>{t('production.costing.fact.allocatedCost')}</td><td>{thousandSeparator(Number(m.allocated_cost))}</td>
              </tr>
              <tr>
                <td>{t('production.costing.fact.trueCost')}</td><td>{thousandSeparator(Number(m.true_cost))}</td>
                <td>{t('production.costing.fact.totalCost')}</td><td>{thousandSeparator(Number(m.total_cost))}</td>
              </tr>
              <tr>
                <td>{t('production.costing.fact.normalLoss')}</td><td>{thousandSeparator(Number(m.loss_normal))}</td>
                <td>{t('production.costing.fact.abnormalLoss')}</td><td>{thousandSeparator(Number(m.loss_abnormal))}</td>
              </tr>
              <tr>
                <td>{t('production.costing.fact.abnormalCost')}</td><td>{thousandSeparator(Number(m.abnormal_loss_cost))}</td>
                <td>{t('production.costing.fact.unitCost')}</td><td>{severalOutputs ? '' : thousandSeparator(Number(m.unit_cost))}</td>
              </tr>
            </tbody>
          </table>

          {recipe ? (
            <>
              <h3>
                {t('production.costing.recipeTitle', { name: `${recipe.name}${recipe.version ? ` v${recipe.version}` : ''}` })}
              </h3>
              <p style={{ fontSize: 12 }}>
                {t('production.costing.printSavedOn', { date: recipe.effective_date || '-', qty: recipe.target_qty })}
                {variance
                  ? ` ${t('production.costing.printMade', { qty: variance.output_actual })}${variance.output_short ? t('production.costing.printShort') : ''}.`
                  : ''}
              </p>
              <table>
                <thead><tr><th>{t('production.costing.col.material')}</th><th>{t('production.costing.col.recipeSays')}</th><th>{t('production.costing.col.actuallyUsed')}</th><th>{t('production.costing.col.difference')}</th></tr></thead>
                <tbody>
                  {recipeLines.map((r, i) => (
                    <tr key={i}>
                      <td>{r.product_name}{r.not_in_recipe ? ` (${t('production.costing.notInRecipe')})` : ''}</td>
                      <td>{thousandSeparator(Number(r.expected_qty))} {r.unit}</td>
                      <td>{thousandSeparator(Number(r.actual_qty))} {r.unit}</td>
                      <td>
                        {Number(r.difference) === 0
                          ? '0'
                          : `${Number(r.difference) > 0 ? '+' : ''}${thousandSeparator(Number(r.difference))}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : null}

          <h3>{t('production.costing.inputs')}</h3>
          <table>
            <thead><tr><th>{t('production.costing.col.product')}</th><th>{t('production.costing.col.baseQty')}</th><th>{t('production.costing.col.fifoCost')}</th></tr></thead>
            <tbody>
              {inputs.map((r, i) => (
                <tr key={i}>
                  <td>{r.product_name}</td>
                  <td>{thousandSeparator(Number(r.base_qty))}</td>
                  <td>{thousandSeparator(Number(r.fifo_cost))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>{t('production.costing.consumedLayers')}</h3>
          <table>
            <thead><tr><th>{t('production.costing.col.product')}</th><th>{t('production.costing.col.voucher')}</th><th>{t('production.costing.col.date')}</th><th>{t('production.costing.col.qty')}</th><th>{t('production.costing.col.rate')}</th></tr></thead>
            <tbody>
              {layers.map((r, i) => (
                <tr key={i}>
                  <td>{r.product_name}</td>
                  <td>{r.source_voucher_no}</td>
                  <td>{r.layer_vr_date}</td>
                  <td>{thousandSeparator(Number(r.layer_qty))}</td>
                  <td>{thousandSeparator(Number(r.layer_rate))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>{t('production.costing.allocatedLines')}</h3>
          <table>
            <thead><tr><th>{t('production.costing.col.voucher')}</th><th>{t('production.costing.col.head')}</th><th>{t('production.costing.col.date')}</th><th>{t('production.costing.col.amount')}</th></tr></thead>
            <tbody>
              {allocations.map((r, i) => (
                <tr key={i}>
                  <td>{r.source_voucher_no}</td>
                  <td>{r.head_name}</td>
                  <td>{r.source_date}</td>
                  <td>{thousandSeparator(Number(r.allocated_amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>{t('production.costing.outputLayers')}</h3>
          <table>
            <thead>
              <tr>{outputCols.map((c) => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {outputRows.map((row, i) => (
                <tr key={i}>{row.map((cell, ci) => <td key={ci}>{cell ?? ''}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const Fact = ({ label, value }: { label: string; value: any }) => (
  <div className="rounded border border-[rgb(var(--c-border))] p-2">
    <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</p>
    <p className="text-sm font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">{value ?? '-'}</p>
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mb-4">
    <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{title}</h4>
    {children}
  </div>
);

const Table = ({ cols, rows }: { cols: string[]; rows: any[][] }) => {
  const { t } = useTranslation('common');

  return (
  <div className="overflow-x-auto">
    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
      <thead className="text-xs text-[rgb(var(--c-text))] uppercase bg-[rgb(var(--c-table-head))]">
        <tr>
          {cols.map((c) => (
            <th key={c} className="px-2 py-2">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
            {row.map((cell, ci) => (
              <td key={ci} className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">
                {cell ?? '-'}
              </td>
            ))}
          </tr>
        ))}
        {rows.length === 0 && (
          <tr className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
            <td colSpan={cols.length} className="px-2 py-3 text-center text-gray-500 dark:text-gray-300">
              {t('production.costing.none')}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
  );
};

export default BatchCosting;
