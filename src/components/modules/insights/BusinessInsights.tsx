import React, { useEffect, useMemo, useState } from 'react';
import ApexChart from 'react-apexcharts';
import { useTranslation } from 'react-i18next';
import { FaSyncAlt } from 'react-icons/fa';

import HelmetTitle from '../../utils/others/HelmetTitle';
import httpService from '../../services/httpService';
import { API_BUSINESS_INSIGHTS_URL } from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { chartMonth } from '../../utils/utils-functions/formatDate';
import { toLocalMonth } from '../../../i18n/mapper';
import { getCurrentLanguage } from '../../../i18n/currentLanguage';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import InputDatePicker from '../../utils/fields/DatePicker';
import { Select } from '../../utils/fields/FormControls';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { FIELD_SELECT } from '../../../theme/fieldStyles';
import { chartSeries, useIsDark } from '../../../theme/themeColors';
import { getApexTheme } from '../dashboard/chartTheme';
import { ViewBranchProvider, asText, rangeCaption, reportLinks, useViewBranch } from '../dashboard/dashboardRange';
import { reportUrl } from '../../utils/hooks/useReportQuery';
import { CARD, CARD_HEAD, CardTitle, count, money } from '../dashboard/dashboardKit';

/**
 * Business Insights: the whole business in graphs, one band per question.
 *
 * Every band is its own call to api/reports/insights/{section}, so a slow band
 * (growth strikes a Profit & Loss Account per month) never holds the rest back.
 * The figures come from the reports themselves -- see BusinessInsightsController
 * -- and each card links to the report its numbers come from.
 */

type Preset = '3' | '6' | '12' | 'custom';
type Range = { from: string; to: string };

const monthsBack = (months: number): Range => {
  const now = new Date();
  return { from: asText(new Date(now.getFullYear(), now.getMonth() - (months - 1), 1)), to: asText(now) };
};

/** One band's data, fetched whenever the range, branch or refresh tick moves. */
const useSection = (section: string, range: Range, branchId: number | undefined, tick: number) => {
  const [state, setState] = useState<{ data: any; loading: boolean; error: string }>({ data: null, loading: true, error: '' });

  useEffect(() => {
    if (!range.from || !range.to || !branchId) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    httpService
      .get(`${API_BUSINESS_INSIGHTS_URL}/${section}`, { params: { from: range.from, to: range.to, branch_id: branchId } })
      .then((response) => {
        const body = response?.data;
        if (!alive) return;
        if (body?.success === false) setState({ data: null, loading: false, error: body?.message || 'error' });
        else setState({ data: body?.data?.data ?? body?.data ?? null, loading: false, error: '' });
      })
      .catch((err) => {
        if (alive) setState({ data: null, loading: false, error: err?.response?.data?.message || err?.message || 'error' });
      });
    return () => {
      alive = false;
    };
  }, [section, range.from, range.to, branchId, tick]);

  return state;
};

type BandState = { loading: boolean; error: string };

/**
 * A card holding one chart: the dashboards' own CARD and CARD_HEAD, and the
 * title links to the report behind it the way their cards do (CardTitle).
 *
 * ⚠️ A CARD WITH NOTHING TO SHOW IS NOT SHOWN (owner, 11 Dec 2026). Once its
 * figures have landed and are all empty the card leaves the page; while they
 * are on their way it stays, loader running, because nobody knows yet.
 */
const ChartBox: React.FC<{
  title: string;
  note?: string;
  href?: string;
  children: React.ReactNode;
  wide?: boolean;
  state: BandState;
  empty?: boolean;
}> = ({ title, note, href, children, wide, state, empty }) =>
  !state.loading && !state.error && empty ? null : (
  <div className={`insights-card ${CARD} ${wide ? 'lg:col-span-2' : ''}`}>
    <div className={CARD_HEAD}>
      <CardTitle href={href}>{title}</CardTitle>
    </div>
    {/* Owner, 11 Dec 2026: nothing on this page but graphs -- `note` is kept
        as the card's hover title only. */}
    <div className="px-4 py-3" title={note}>
      <Body state={state}>{children}</Body>
    </div>
  </div>
);

/** Loading or error, else the chart (an empty card is not drawn at all -- see ChartBox). */
const Body: React.FC<{ state: BandState; children: React.ReactNode }> = ({ state, children }) => {
  const { t } = useTranslation();
  // A 3D bar in the logo's colours (css/style.css), in the space the chart
  // will take, so nothing jumps when it lands. The words are for screen
  // readers only.
  if (state.loading)
    return (
      <div className="flex h-[260px] flex-col items-center justify-center" aria-busy="true">
        <div className="logo-loader-track">
          <div className="logo-loader-bar" />
        </div>
        <span className="sr-only">{t('uiLabel.Loading...')}</span>
      </div>
    );
  if (state.error) return <p className="py-10 text-center text-sm text-red-600">{state.error}</p>;
  return <>{children}</>;
};

const Section: React.FC<{ title: string; question: string; children: React.ReactNode }> = ({ title, question, children }) => (
  // insights-section: hidden by CSS once none of its cards is left (style.css).
  <section className="insights-section mb-6">
    <h2 className="mb-3 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100" title={question}>{title}</h2>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{children}</div>
  </section>
);

const allZero = (values: number[]) => values.every((v) => !Number(v));

/** The page's one font, cards and graphs alike (owner, 11 Dec 2026). */
const INSIGHTS_FONT = "'NikoshBAN', sans-serif";

/**
 * '2026-07' as the reader's month: "Jul 2026" in English, and in another
 * language the mapper's own month name and digits ("জুলাই ২০২৬").
 */
const monthLabel = (value: string, short = false) => {
  const lang = getCurrentLanguage();
  return lang && lang !== 'en' ? toLocalMonth(value, lang) : chartMonth(value, short);
};

const BusinessInsightsPage: React.FC = () => {
  const { t } = useTranslation();
  const view = useViewBranch();
  const isDark = useIsDark();
  // `any`: the theme's tooltip.theme is a plain string, Apex's type wants 'light' | 'dark'.
  const baseTheme: any = getApexTheme(isDark ? 'dark' : 'light');
  // Solid fill: the shared gradient (made for area bands) also fades line
  // strokes and bars. Area charts put the gradient back below.
  // NikoshBAN for every letter on the graphs (owner, 11 Dec 2026). Apex draws
  // its text in its own font unless told, so the page's font alone is not enough.
  const theme: any = {
    ...baseTheme,
    fill: { type: 'solid', opacity: 1 },
    chart: { ...baseTheme.chart, fontFamily: INSIGHTS_FONT },
    tooltip: { ...baseTheme.tooltip, style: { ...baseTheme.tooltip?.style, fontFamily: INSIGHTS_FONT } },
  };
  const colors = useMemo(() => chartSeries(8), [isDark]);

  const [preset, setPreset] = useState<Preset>('6');
  const [custom, setCustom] = useState<Range>({ from: '', to: '' });
  const [tick, setTick] = useState(0);

  const range: Range = preset === 'custom' ? (custom.from && custom.to ? custom : monthsBack(6)) : monthsBack(Number(preset));
  const branchId = view.viewBranchId;

  // Each band shows the moment its own answer lands; none waits for another.
  // Quick reads are sent first: a browser runs six requests to one server at
  // a time, and the Profit & Loss bands (growth, expenses, compare) are slow.
  const customers = useSection('customers', range, branchId, tick);
  const invoices = useSection('invoices', range, branchId, tick);
  const salesMix = useSection('salesmix', range, branchId, tick);
  const cash = useSection('cash', range, branchId, tick);
  const dues = useSection('dues', range, branchId, tick);
  const stock = useSection('stock', range, branchId, tick);
  const expenses = useSection('expenses', range, branchId, tick);
  const growth = useSection('growth', range, branchId, tick);
  const compare = useSection('compare', range, branchId, tick);

  const links = reportLinks(branchId, range.from, range.to);
  const plLink = reportUrl(routes.profit_loss, { from: range.from, to: range.to, branch: branchId });

  const moneyAxis = { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => money(v) } };
  const moneyTip = { ...theme.tooltip, y: { formatter: (v: number) => money(v) } };

  /** A chart over months: the API's 'YYYY-MM' keys, spelt out on the axis. */
  const monthChart = (months: string[], type: 'line' | 'bar' | 'area', series: { name: string; data: number[] }[], palette = colors, extra: any = {}) => (
    <ApexChart
      type={type}
      height={280}
      series={series}
      options={{
        ...theme,
        colors: palette,
        stroke: type === 'bar' ? { show: false } : { curve: 'smooth', width: 2 },
        fill: type === 'area' ? baseTheme.fill : theme.fill,
        dataLabels: { enabled: false },
        xaxis: { ...theme.xaxis, categories: months, labels: { ...theme.xaxis.labels, formatter: (v: string) => monthLabel(v, true) } },
        yaxis: moneyAxis,
        legend: { ...(theme as any).legend, position: 'top' },
        ...extra,
        // After `extra`, so a chart with its own number format still names
        // the month the reader's way in the hover box.
        tooltip: {
          ...moneyTip,
          ...(extra.tooltip ?? {}),
          x: { formatter: (_: any, opts?: any) => monthLabel(months[opts?.dataPointIndex] ?? '') },
        },
      }}
    />
  );

  /** Ranked list as horizontal bars: name down the side, longest on top. */
  const rankChart = (rows: { name: string; value: number }[], color: string, format: (v: number) => string = money) => (
    <ApexChart
      type="bar"
      height={Math.max(160, rows.length * 32 + 40)}
      series={[{ name: '', data: rows.map((r) => r.value) }]}
      options={{
        ...theme,
        colors: [color],
        plotOptions: { bar: { horizontal: true, borderRadius: 3, barHeight: '70%' } },
        dataLabels: { enabled: false },
        // Few, flat ticks: long amounts side by side otherwise run into each other.
        xaxis: { ...theme.xaxis, tickAmount: 3, categories: rows.map((r) => r.name), labels: { ...theme.xaxis.labels, rotate: 0, hideOverlappingLabels: true, formatter: (v: any) => format(Number(v)) } },
        yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, maxWidth: 180 } },
        tooltip: { ...theme.tooltip, y: { formatter: (v: number) => format(v), title: { formatter: () => '' } } },
      }}
    />
  );

  // ---- derived rows -------------------------------------------------------
  const gMonths: any[] = growth.data?.months ?? [];
  const gKeys = gMonths.map((m) => m.month);
  const cMonths: any[] = cash.data?.months ?? [];
  const groups: any[] = expenses.data?.groups ?? [];
  const bucketLabels: string[] = (dues.data?.receivable?.buckets ?? []).map((b: any) => b.label);
  const weekdayNames = [0, 1, 2, 3, 4, 5, 6].map((d) => t(`insights.weekday.${d}`));
  const referrers: any[] = compare.data?.referrers ?? [];
  const weekdays: any[] = compare.data?.weekdays ?? [];
  const custMonths: any[] = customers.data?.months ?? [];
  const invMonths: any[] = invoices.data?.months ?? [];
  const mixMonths: any[] = salesMix.data?.months ?? [];
  const mixCash = mixMonths.reduce((total, m) => total + Number(m.cash || 0), 0);
  const mixCredit = mixMonths.reduce((total, m) => total + Number(m.credit || 0), 0);

  return (
    <div style={{ fontFamily: INSIGHTS_FONT }}>
      <HelmetTitle title={t('insights.title')} />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-[rgb(var(--c-text-muted))]">
            {view.viewBranchName} · {rangeCaption(range.from, range.to)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view.isHeadOffice && view.branches.length ? (
            <div className="w-44">
              <BranchDropdown
                branchDdl={view.branches}
                value={view.viewBranchId == null ? '' : String(view.viewBranchId)}
                onChange={(event: any) => view.setChosen(event.target.value)}
                className="px-2 text-xs font-medium"
              />
            </div>
          ) : null}
          <Select value={preset} onChange={(event: any) => setPreset(event.target.value as Preset)} className={`${FIELD_SELECT} px-2 text-xs font-medium`}>
            <option value="3">{t('insights.last3')}</option>
            <option value="6">{t('insights.last6')}</option>
            <option value="12">{t('insights.last12')}</option>
            <option value="custom">{t('uiLabel.Custom')}</option>
          </Select>
          {preset === 'custom' ? (
            <>
              <div className="w-36">
                <InputDatePicker
                  selectedDate={custom.from ? new Date(`${custom.from}T00:00:00`) : null}
                  setSelectedDate={(date: Date | null) => setCustom((c) => ({ ...c, from: date ? asText(date) : '' }))}
                  setCurrentDate={() => undefined}
                  placeholder={t('uiLabel.From')}
                  className="text-xs"
                />
              </div>
              <div className="w-36">
                <InputDatePicker
                  selectedDate={custom.to ? new Date(`${custom.to}T00:00:00`) : null}
                  setSelectedDate={(date: Date | null) => setCustom((c) => ({ ...c, to: date ? asText(date) : '' }))}
                  setCurrentDate={() => undefined}
                  placeholder={t('uiLabel.To')}
                  className="text-xs"
                />
              </div>
            </>
          ) : null}
          <Button type="button" title={t('uiLabel.Refresh now')} onClick={() => setTick((n) => n + 1)} variant="outline" className="rounded p-2">
            <FaSyncAlt className="text-[11px]" />
          </Button>
        </div>
      </div>


      {/* 1. Is the business growing? */}
      <Section title={t('insights.growth.title')} question={t('insights.growth.question')}>
        <ChartBox title={t('insights.growth.salesProfit')} href={plLink} wide state={growth} empty={allZero(gMonths.flatMap((m) => [m.net_sales, m.gross_profit, m.net_profit]))}>
          
            {monthChart(gKeys, 'line', [
              { name: t('insights.netSales'), data: gMonths.map((m) => m.net_sales) },
              { name: t('insights.grossProfit'), data: gMonths.map((m) => m.gross_profit) },
              { name: t('insights.netProfit'), data: gMonths.map((m) => m.net_profit) },
            ])}
                  </ChartBox>
        <ChartBox title={t('insights.growth.yearOnYear')} href={links.salesLedger} state={growth} empty={allZero(gMonths.flatMap((m) => [m.net_sales, m.last_year_sales]))}>
          
            {monthChart(gKeys, 'bar', [
              { name: t('insights.lastYear'), data: gMonths.map((m) => m.last_year_sales) },
              { name: t('insights.thisYear'), data: gMonths.map((m) => m.net_sales) },
            ], [colors[3], colors[0]])}
                  </ChartBox>
        <ChartBox title={t('insights.growth.newCustomers')} note={t('insights.growth.newCustomersNote')} href={routes.supplier_customer_list} state={customers} empty={allZero(custMonths.map((m) => m.new_customers))}>
          
            {monthChart(custMonths.map((m) => m.month), 'bar', [
              { name: t('insights.newCustomers'), data: custMonths.map((m) => m.new_customers) },
            ], [colors[4]], {
              yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => (Number.isInteger(v) ? count(v) : '') } },
              tooltip: { ...theme.tooltip, y: { formatter: (v: number) => count(v) } },
            })}
                  </ChartBox>
        <ChartBox title={t('insights.growth.bills')} href={links.salesLedger} state={invoices} empty={allZero(invMonths.map((m) => m.bills))}>
          
            {monthChart(invMonths.map((m) => m.month), 'bar', [
              { name: t('insights.bills'), data: invMonths.map((m) => m.bills) },
            ], [colors[6]], {
              yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => (Number.isInteger(v) ? count(v) : '') } },
              tooltip: { ...theme.tooltip, y: { formatter: (v: number) => count(v) } },
            })}
                  </ChartBox>
        <ChartBox title={t('insights.growth.averageBill')} note={t('insights.growth.averageBillNote')} href={links.salesLedger} state={invoices} empty={allZero(invMonths.map((m) => m.average))}>
          
            {monthChart(invMonths.map((m) => m.month), 'line', [
              { name: t('insights.averageBill'), data: invMonths.map((m) => m.average) },
            ], [colors[7]])}
                  </ChartBox>
        <ChartBox title={t('insights.growth.cashCredit')} note={t('insights.growth.cashCreditNote')} href={links.salesLedger} state={salesMix} empty={allZero(mixMonths.flatMap((m) => [m.cash, m.credit]))}>
          
            {monthChart(mixMonths.map((m) => m.month), 'bar', [
              { name: t('insights.cashSales'), data: mixMonths.map((m) => m.cash) },
              { name: t('insights.creditSales'), data: mixMonths.map((m) => m.credit) },
            ], [colors[0], colors[1]], { chart: { ...theme.chart, stacked: true } })}
                  </ChartBox>
        <ChartBox title={t('insights.growth.cashCreditShare')} href={links.salesLedger} state={salesMix} empty={!mixCash && !mixCredit}>
          
            <ApexChart
              type="donut"
              height={280}
              series={[mixCash, mixCredit]}
              options={{
                ...theme,
                labels: [t('insights.cashSales'), t('insights.creditSales')],
                colors: [colors[0], colors[1]],
                legend: { ...theme.legend, position: 'bottom' },
                stroke: { colors: ['rgb(var(--c-surface))'] },
                dataLabels: { enabled: true, formatter: (pct: number) => `${Number(pct).toFixed(1)}%` },
                tooltip: { ...theme.tooltip, y: { formatter: (v: number) => money(v) } },
              }}
            />
                  </ChartBox>
        <ChartBox title={t('insights.growth.margin')} note={t('insights.growth.marginNote')} href={plLink} state={growth} empty={gMonths.every((m) => m.margin == null)}>
          
            {monthChart(gKeys, 'line', [{ name: t('insights.margin'), data: gMonths.map((m) => m.margin ?? 0) }], [colors[2]], {
              yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => `${Number(v).toFixed(1)}%` } },
              tooltip: { ...theme.tooltip, y: { formatter: (v: number) => `${Number(v).toFixed(1)}%` } },
            })}
                  </ChartBox>
      </Section>

      {/* 2. Where does the money go? */}
      <Section title={t('insights.expenses.title')} question={t('insights.expenses.question')}>
        <ChartBox title={t('insights.expenses.byGroup')} href={reportUrl(routes.expense_report, { from: range.from, to: range.to, branch: branchId })} state={expenses} empty={!groups.length}>
          
            {rankChart(groups.map((g) => ({ name: g.name, value: g.amount })), colors[1])}
                  </ChartBox>
        <ChartBox title={t('insights.expenses.incomeVsExpense')} href={plLink} state={growth} empty={allZero(gMonths.flatMap((m) => [m.net_sales, m.expenses, m.cost_of_sales]))}>
          
            {monthChart(gKeys, 'bar', [
              { name: t('insights.income'), data: gMonths.map((m) => m.net_sales + m.other_income) },
              { name: t('insights.expense'), data: gMonths.map((m) => m.cost_of_sales + m.expenses) },
            ], [colors[0], colors[1]])}
                  </ChartBox>
      </Section>

      {/* 3. Is there money in hand? */}
      <Section title={t('insights.cash.title')} question={t('insights.cash.question')}>
        <ChartBox title={t('insights.cash.balances')} note={t('insights.cash.balancesNote')} href={links.cashBook} state={cash} empty={allZero(cMonths.flatMap((m) => [m.cash, m.bank]))}>
          
            {monthChart(cMonths.map((m) => m.month), 'line', [
              { name: t('insights.cashInHand'), data: cMonths.map((m) => m.cash) },
              { name: t('insights.bank'), data: cMonths.map((m) => m.bank) },
            ])}
                  </ChartBox>
        <ChartBox title={t('insights.cash.inOut')} note={t('insights.cash.inOutNote')} href={links.cashBook} state={cash} empty={allZero(cMonths.flatMap((m) => [m.money_in, m.money_out]))}>
          
            {monthChart(cMonths.map((m) => m.month), 'bar', [
              { name: t('insights.moneyIn'), data: cMonths.map((m) => m.money_in) },
              { name: t('insights.moneyOut'), data: cMonths.map((m) => m.money_out) },
            ], [colors[0], colors[1]])}
                  </ChartBox>
      </Section>

      {/* 4. Who owes what? */}
      <Section title={t('insights.dues.title')} question={t('insights.dues.question')}>
        <ChartBox
          title={t('insights.dues.ageing')}
          note={t('insights.dues.ageingNote', { receivable: money(dues.data?.receivable?.total), payable: money(dues.data?.payable?.total) })}
          href={links.dueList}
          wide
         state={dues} empty={!dues.data?.receivable?.total && !dues.data?.payable?.total}>
          
            <ApexChart
              type="bar"
              height={260}
              series={[
                { name: t('insights.receivable'), data: (dues.data?.receivable?.buckets ?? []).map((b: any) => b.amount) },
                { name: t('insights.payable'), data: (dues.data?.payable?.buckets ?? []).map((b: any) => b.amount) },
              ]}
              options={{
                ...theme,
                colors: [colors[0], colors[1]],
                dataLabels: { enabled: false },
                xaxis: { ...theme.xaxis, categories: bucketLabels.map((l) => t('insights.days', { range: l })) },
                yaxis: moneyAxis,
                tooltip: moneyTip,
                legend: { ...(theme as any).legend, position: 'top' },
              }}
            />
                  </ChartBox>
        <ChartBox title={t('insights.dues.topReceivable')} href={links.dueList} state={dues} empty={!(dues.data?.top_receivable ?? []).length}>
          
            {rankChart((dues.data?.top_receivable ?? []).map((r: any) => ({ name: r.name, value: r.amount })), colors[0])}
                  </ChartBox>
        <ChartBox title={t('insights.dues.topPayable')} href={links.dueList} state={dues} empty={!(dues.data?.top_payable ?? []).length}>
          
            {rankChart((dues.data?.top_payable ?? []).map((r: any) => ({ name: r.name, value: r.amount })), colors[1])}
                  </ChartBox>
      </Section>

      {/* 5. How is the stock moving? Only where there is stock. */}
      {stock.loading || stock.error || stock.data?.has_stock ? (
        <Section title={t('insights.stock.title')} question={t('insights.stock.question')}>
          <ChartBox title={t('insights.stock.topSales')} href={links.salesLedger} state={stock} empty={!(stock.data?.top_sales ?? []).length}>
            
              {rankChart((stock.data?.top_sales ?? []).map((r: any) => ({ name: r.name, value: r.sales })), colors[0])}
                      </ChartBox>
          <ChartBox title={t('insights.stock.topQty')} href={links.salesLedger} state={stock} empty={!(stock.data?.top_qty ?? []).length}>
            
              {rankChart((stock.data?.top_qty ?? []).map((r: any) => ({ name: r.name, value: r.qty })), colors[4], (v) => thousandSeparator(v))}
                      </ChartBox>
          <ChartBox title={t('insights.stock.topProfit')} note={t('insights.stock.topProfitNote')} href={reportUrl(routes.product_profit_loss, { from: range.from, to: range.to, branch: branchId })} state={stock} empty={!(stock.data?.top_profit ?? []).length}>
            
              {rankChart((stock.data?.top_profit ?? []).map((r: any) => ({ name: r.name, value: r.profit })), colors[2])}
                      </ChartBox>
          <ChartBox title={t('insights.stock.value')} state={stock} empty={allZero((stock.data?.value ?? []).map((v: any) => v.value))}>
            
              {monthChart((stock.data?.value ?? []).map((v: any) => v.month), 'line', [
                { name: t('insights.stockValue'), data: (stock.data?.value ?? []).map((v: any) => v.value) },
              ], [colors[5]])}
                      </ChartBox>
          <ChartBox
            title={t('insights.stock.idle', { days: stock.data?.idle_days ?? 90 })}
            note={t('insights.stock.idleNote', { amount: money(stock.data?.idle_value) })}
            wide
           state={stock} empty={!(stock.data?.idle ?? []).length}>
            
              {rankChart((stock.data?.idle ?? []).map((r: any) => ({ name: r.name, value: r.value })), colors[6])}
                      </ChartBox>
        </Section>
      ) : null}

      {/* 6. Who is doing well? */}
      <Section title={t('insights.compare.title')} question={t('insights.compare.question')}>
        <ChartBox title={t('insights.compare.weekday')} href={links.salesLedger} state={compare} empty={allZero(weekdays.map((d) => d.amount))}>
          
            <ApexChart
              type="bar"
              height={260}
              series={[{ name: t('insights.netSales'), data: weekdays.map((d) => d.amount) }]}
              options={{
                ...theme,
                colors: [colors[0]],
                dataLabels: { enabled: false },
                xaxis: { ...theme.xaxis, categories: weekdays.map((d) => weekdayNames[d.day - 1]) },
                yaxis: moneyAxis,
                tooltip: moneyTip,
              }}
            />
                  </ChartBox>
        {referrers.length ? (
          <ChartBox title={t('insights.compare.referrers')} state={compare}>
            
              {rankChart(referrers.map((r) => ({ name: r.name, value: r.amount })), colors[3])}
                      </ChartBox>
        ) : null}
      </Section>
    </div>
  );
};

/** The head office's branch picker comes from the dashboard's own provider. */
const BusinessInsights: React.FC = () => (
  <ViewBranchProvider>
    <BusinessInsightsPage />
  </ViewBranchProvider>
);

export default BusinessInsights;
