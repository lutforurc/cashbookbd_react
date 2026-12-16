import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FiPrinter, FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getProductionRegister } from './productionSlice';
import { toProductionRegisterDocumentData } from '../../utils/print-designer/papers/productionRegisterPapers';
import { useDesignedPrint } from '../quotation/reports/quotationReportPrint';
import { branchTodayIso, monthStartIso } from './branchDate';
import { useOnTrxDateChange } from '../../utils/hooks/useTrxDateSync';
import routes from '../../services/appRoutes';
import { useTranslation } from 'react-i18next';

type TFn = (key: string, options?: any) => string;

// The shared picker works in Date objects; the API keeps ISO, parsed locally.
const dateFromIso = (value: string): Date | null => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

const isoFromDate = (date: Date | null): string =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

// The voucher number in brackets only when the batch ref says something else;
// a blank ref is saved as the voucher number, which then read twice.
const vrNoSuffix = (row: any) => (row.vr_no && row.vr_no !== row.batch_ref ? row.vr_no : '');

// A batch may make several products: then each output is one line in the
// cell, and the master's qty and unit cost (the first product's) are not used.
const perOutput = (row: any, single: React.ReactNode, pick: (o: any) => React.ReactNode) =>
  Array.isArray(row.outputs) && row.outputs.length > 1
    ? row.outputs.map((o: any, i: number) => <div key={i}>{pick(o)}</div>)
    : single;

// Expiry is per output; a single-output batch still reads it off that output.
const expiryOf = (row: any) =>
  perOutput(
    row,
    row.outputs?.[0]?.expiry_date || '',
    (o: any) => o.expiry_date || '',
  );

// How the batch stands against the recipe it was saved with. Anything above the
// recipe -- more material, less output, more loss -- is the red case.
const varianceText = (row: any, t: TFn): string => {
  const variance = row.variance;

  if (!variance) return '-';

  const parts: string[] = [];

  if (Number(variance.inputs_over) > 0) {
    parts.push(
      t(Number(variance.inputs_over) === 1 ? 'production.register.materialOver' : 'production.register.materialsOver', {
        count: variance.inputs_over,
      }),
    );
  }

  if (variance.output_short) parts.push(t('production.register.outputShort'));
  if (variance.loss_over) parts.push(t('production.register.lossOver'));

  return parts.length ? parts.join(', ') : t('production.register.onRecipe');
};

/**
 * Production Register: one row per batch, with what it cost and the TRUE gross
 * profit for the period.
 *
 * The true gross profit, batch by batch. The P&L shows the same allocated
 * labour as a direct acquisition cost for the period as a whole (owner's
 * decision #12, option "গ"); this is where it is broken down by batch.
 *
 * A batch whose source voucher has since been edited or deleted is flagged red.
 */
const ProductionRegister = () => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { t } = useTranslation('common');

  const trxDt = useSelector((s: any) => s.settings?.data?.trx_dt);
  const branchName = useSelector((s: any) => s.settings?.data?.branch?.name);
  const [to, setTo] = useState(() => branchTodayIso(trxDt));
  const [from, setFrom] = useState(() => monthStartIso(to));

  // Day Close moves the range along unless the user picked other dates.
  useOnTrxDateChange((before, after) => {
    const oldTo = branchTodayIso(before);
    const newTo = branchTodayIso(after);
    if (to !== oldTo) return;
    setTo(newTo);
    if (from === monthStartIso(oldTo)) setFrom(monthStartIso(newTo));
  });
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<any>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const rows: any[] = Array.isArray(report?.rows) ? report.rows : [];
  const summary = report?.summary ?? {};

  const run = () => {
    setLoading(true);
    dispatch(
      getProductionRegister({ from_date: from, to_date: to }, (response: any) => {
        setLoading(false);
        if (response?.success) setReport(response.data);
        else toast.error(response?.message || t('production.register.loadFailed'));
      }) as any,
    );
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('production.register.title'),
  });

  // The branch's saved `production_register` layout where there is one; none
  // saved prints the register's own sheet as before.
  const designed = useDesignedPrint('production_register', t('production.register.title'));

  const handlePrint = () => {
    designed.print(
      toProductionRegisterDocumentData({
        report,
        period: t('production.register.dateRange', { from, to }),
        branchName,
        varianceText: (row) => varianceText(row, t),
        statusText: (row) => (row.flag ? t('production.register.sourceChanged') : row.status),
      }),
      printOld,
    );
  };

  return (
    <div>
      <HelmetTitle title={t('production.register.title')} />

      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-full md:w-44">
          <InputDatePicker
            onRange={(from, to) => {
              ((date) => setFrom(isoFromDate(date)))(from);
              ((date) => setTo(isoFromDate(date)))(to);
            }}
            id="prodRegFrom"
            name="from"
            label={t('production.register.from')}
            selectedDate={dateFromIso(from)}
            setSelectedDate={(date) => setFrom(isoFromDate(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
        </div>
        <div className="w-full md:w-44">
          <InputDatePicker
            id="prodRegTo"
            name="to"
            label={t('production.register.to')}
            selectedDate={dateFromIso(to)}
            setSelectedDate={(date) => setTo(isoFromDate(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
        </div>
        <ButtonLoading
          onClick={run}
          buttonLoading={loading}
          label={t('production.register.search')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiSearch className="text-lg" />}
        />
        <ButtonLoading
          onClick={() => handlePrint()}
          buttonLoading={false}
          label={t('production.register.print')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiPrinter className="text-lg" />}
        />
      </div>

      {/* Summary -- the figures the P&L cannot show together. */}
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label={t('production.register.netSales')} value={summary.net_sales} />
        <SummaryCard label={t('production.register.costOfGoods')} value={summary.cost_of_goods} />
        <SummaryCard label={t('production.register.trueGrossProfit')} value={summary.true_gross_profit} highlight />
        <SummaryCard label={t('production.register.abnormalLoss')} value={summary.abnormal_loss_total} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
          <thead className="text-xs text-[rgb(var(--c-text))] uppercase bg-[rgb(var(--c-table-head))]">
            <tr>
              <th className="px-2 py-2">{t('production.register.col.batch')}</th>
              <th className="px-2 py-2">{t('production.register.col.date')}</th>
              <th className="px-2 py-2">{t('production.register.col.output')}</th>
              <th className="px-2 py-2 text-right">{t('production.register.col.qty')}</th>
              <th className="px-2 py-2">{t('production.register.col.expiry')}</th>
              <th className="px-2 py-2 text-right">{t('production.register.col.material')}</th>
              <th className="px-2 py-2 text-right">{t('production.register.col.allocated')}</th>
              <th className="px-2 py-2 text-right">{t('production.register.col.trueCost')}</th>
              <th className="px-2 py-2 text-right">{t('production.register.col.unitCost')}</th>
              <th className="px-2 py-2">{t('production.register.col.loss')}</th>
              <th className="px-2 py-2">{t('production.register.col.recipe')}</th>
              <th className="px-2 py-2">{t('production.register.col.variance')}</th>
              <th className="px-2 py-2">{t('production.register.col.status')}</th>
              <th className="px-2 py-2 text-center">{t('production.register.col.detail')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={`border-b border-[rgb(var(--c-border))] ${
                  row.flag || row.variance?.over
                    ? 'bg-red-50 dark:bg-red-500/10'
                    : 'bg-[rgb(var(--c-table-body))]'
                }`}
              >
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {row.batch_ref || `#${row.id}`}
                  {vrNoSuffix(row) ? <span className="ml-1 text-xs text-gray-400">({vrNoSuffix(row)})</span> : null}
                </td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">{row.date}</td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {perOutput(row, row.output_product, (o) => o.product_name)}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {perOutput(row, thousandSeparator(Number(row.output_qty)), (o) => thousandSeparator(Number(o.qty)))}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {expiryOf(row)}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.material_cost))}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.allocated_cost))}
                </td>
                <td className="px-2 py-2 text-right font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.true_cost))}
                </td>
                <td className="px-2 py-2 text-right text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {perOutput(row, thousandSeparator(Number(row.unit_cost)), (o) => thousandSeparator(Number(o.unit_cost)))}
                </td>
                <td className="px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {thousandSeparator(Number(row.loss_actual))}
                  {Number(row.loss_abnormal) > 0 ? (
                    <span className="ml-1 text-xs text-red-600 dark:text-red-400">
                      ({t('production.register.abnormalNote', { amount: thousandSeparator(Number(row.loss_abnormal)) })})
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-gray-900 dark:text-[rgb(var(--c-text))]">
                  {row.recipe
                    ? `${row.recipe.name}${row.recipe.version ? ` v${row.recipe.version}` : ''}`
                    : '-'}
                </td>
                <td
                  className={`px-2 py-2 whitespace-nowrap ${
                    row.variance?.over
                      ? 'font-semibold text-red-600 dark:text-red-400'
                      : 'text-gray-900 dark:text-[rgb(var(--c-text))]'
                  }`}
                >
                  {varianceText(row, t)}
                  {row.variance?.loss_over ? (
                    <div className="text-xs">
                      {t('production.register.lossOverBy', {
                        actual: thousandSeparator(Number(row.variance.loss_actual)),
                        allowed: thousandSeparator(Number(row.variance.loss_allowed)),
                      })}
                    </div>
                  ) : null}
                </td>
                <td className="px-2 py-2">
                  {row.flag ? (
                    <span
                      title={row.flag.message}
                      className="inline-block rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-500/20 dark:text-red-300"
                    >
                      {t('production.register.sourceChanged')}
                    </span>
                  ) : (
                    <span className="inline-block rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-700/40 dark:text-gray-300">
                      {row.status}
                    </span>
                  )}
                </td>
                <td className="px-2 py-2 text-center">
                  <Button
                    onClick={() => navigate(routes.production_costing.replace(':id', String(row.id)))}
                    className="text-blue-600 text-center"
                    title={t('production.register.batchCosting')}
                  >
                    <FiSearch className="cursor-pointer text-center" />
                  </Button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td colSpan={14} className="px-2 py-3 text-center text-gray-500 dark:text-gray-300">
                  {t('production.register.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* A flagged batch, spelled out under the table so the message is readable. */}
      {rows.some((r) => r.flag) && (
        <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700/50 dark:bg-red-500/10 dark:text-red-300">
          <p className="mb-1 font-semibold">{t('production.register.flaggedHeading')}</p>
          <ul className="list-disc pl-5">
            {rows
              .filter((r) => r.flag)
              .map((r) => (
                <li key={r.id}>
                  {r.batch_ref || `#${r.id}`}: {r.flag.message}
                </li>
              ))}
          </ul>
        </div>
      )}

      {/* Print paper -- solid black, no fills, the whole filtered set. */}
      {designed.node}
      <div style={{ display: 'none' }}>
        <div ref={printRef} className="production-register-print" style={{ color: '#000', background: '#fff' }}>
          <style>{`
            .production-register-print, .production-register-print * { color: #000 !important; background: transparent !important; border-color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .production-register-print table { width: 100%; border-collapse: collapse; }
            .production-register-print th, .production-register-print td { border: 1px solid #000; padding: 4px 6px; font-size: 11px; text-align: left; }
            .production-register-print .num { text-align: right; }
          `}</style>
          <PadPrinting />
          <h2 style={{ textAlign: 'center', fontWeight: 700 }}>{t('production.register.title')}</h2>
          <p style={{ textAlign: 'center', fontSize: 12 }}>
            {t('production.register.dateRange', { from, to })}
          </p>
          <p style={{ fontSize: 12 }}>
            {t('production.register.netSales')} {thousandSeparator(Number(summary.net_sales))} |{' '}
            {t('production.register.printCost')} {thousandSeparator(Number(summary.cost_of_goods))} |{' '}
            {t('production.register.trueGrossProfit')} {thousandSeparator(Number(summary.true_gross_profit))} |{' '}
            {t('production.register.abnormalLoss')} {thousandSeparator(Number(summary.abnormal_loss_total))}
          </p>
          <table>
            <thead>
              <tr>
                <th>{t('production.register.col.batch')}</th>
                <th>{t('production.register.col.date')}</th>
                <th>{t('production.register.col.output')}</th>
                <th className="num">{t('production.register.col.qty')}</th>
                <th>{t('production.register.col.expiry')}</th>
                <th className="num">{t('production.register.col.material')}</th>
                <th className="num">{t('production.register.col.allocated')}</th>
                <th className="num">{t('production.register.col.trueCost')}</th>
                <th className="num">{t('production.register.col.unitCost')}</th>
                <th>{t('production.register.col.recipe')}</th>
                <th>{t('production.register.col.variance')}</th>
                <th>{t('production.register.col.status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.batch_ref || `#${row.id}`}</td>
                  <td>{row.date}</td>
                  <td>{perOutput(row, row.output_product, (o) => o.product_name)}</td>
                  <td className="num">
                    {perOutput(row, thousandSeparator(Number(row.output_qty)), (o) => thousandSeparator(Number(o.qty)))}
                  </td>
                  <td>{expiryOf(row)}</td>
                  <td className="num">{thousandSeparator(Number(row.material_cost))}</td>
                  <td className="num">{thousandSeparator(Number(row.allocated_cost))}</td>
                  <td className="num">{thousandSeparator(Number(row.true_cost))}</td>
                  <td className="num">
                    {perOutput(row, thousandSeparator(Number(row.unit_cost)), (o) => thousandSeparator(Number(o.unit_cost)))}
                  </td>
                  <td>
                    {row.recipe
                      ? `${row.recipe.name}${row.recipe.version ? ` v${row.recipe.version}` : ''}`
                      : '-'}
                  </td>
                  <td>{varianceText(row, t)}</td>
                  <td>{row.flag ? t('production.register.sourceChanged') : row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const SummaryCard = ({ label, value, highlight }: { label: string; value: any; highlight?: boolean }) => (
  <div
    className={`rounded border p-3 ${
      highlight
        ? 'border-green-300 bg-green-50 dark:border-green-700/50 dark:bg-green-500/10'
        : 'border-[rgb(var(--c-border))]'
    }`}
  >
    <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</p>
    <p className="mt-1 text-lg font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
      {thousandSeparator(Number(value || 0))}
    </p>
  </div>
);

export default ProductionRegister;
