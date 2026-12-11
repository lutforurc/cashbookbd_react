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
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import InputDatePicker from '../../utils/fields/DatePicker';
import { Select } from '../../utils/fields/FormControls';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { FIELD_SELECT } from '../../../theme/fieldStyles';
import { chartSeries, useIsDark } from '../../../theme/themeColors';
import { getApexTheme } from '../dashboard/chartTheme';
import { ViewBranchProvider, asText, rangeCaption, reportLinks, useViewBranch } from '../dashboard/dashboardRange';
import { reportUrl } from '../../utils/hooks/useReportQuery';
import LogoLoader from '../../../common/Loader/LogoLoader';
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

/**
 * A card holding one chart: the dashboards' own CARD and CARD_HEAD, and the
 * title links to the report behind it the way their cards do (CardTitle).
 */
const ChartBox: React.FC<{ title: string; note?: string; href?: string; children: React.ReactNode; wide?: boolean }> = ({
  title,
  note,
  href,
  children,
  wide,
}) => (
  <div className={`${CARD} ${wide ? 'lg:col-span-2' : ''}`}>
    <div className={CARD_HEAD}>
      <CardTitle href={href}>{title}</CardTitle>
    </div>
    {/* Owner, 11 Dec 2026: nothing on this page but graphs -- `note` is kept
        as the card's hover title only. */}
    <div className="px-4 py-3" title={note}>
      {children}
    </div>
  </div>
);

/** Loading / error / no-data, else the chart. */
const Body: React.FC<{ state: { loading: boolean; error: string }; empty?: boolean; children: React.ReactNode }> = ({
  state,
  empty,
  children,
}) => {
  const { t } = useTranslation();
  // The logo in motion with a running bar under it, in the space the chart
  // will take, so nothing jumps when it lands. The words are for screen
  // readers only.
  if (state.loading)
    return (
      <div className="flex h-[260px] flex-col items-center justify-center gap-3" aria-busy="true">
        <LogoLoader size={44} />
        <div className="h-1 w-40 overflow-hidden rounded-full bg-[rgb(var(--c-border))]">
          <div className="logo-loader-bar h-full w-1/3 rounded-full bg-[rgb(var(--c-loader))]" />
        </div>
        <span className="sr-only">{t('uiLabel.Loading...')}</span>
      </div>
    );
  if (state.error) return <p className="py-10 text-center text-sm text-red-600">{state.error}</p>;
  if (empty) return <p className="py-10 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('insights.noData')}</p>;
  return <>{children}</>;
};

const Section: React.FC<{ title: string; question: string; children: React.ReactNode }> = ({ title, question, children }) => (
  <section className="mb-6">
    <h2 className="mb-3 text-sm font-bold tracking-wide text-slate-700 dark:text-slate-100" title={question}>{title}</h2>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{children}</div>
  </section>
);

const allZero = (values: number[]) => values.every((v) => !Number(v));

const BusinessInsightsPage: React.FC = () => {
  const { t } = useTranslation();
  const view = useViewBranch();
  const isDark = useIsDark();
  // `any`: the theme's tooltip.theme is a plain string, Apex's type wants 'light' | 'dark'.
  const baseTheme: any = getApexTheme(isDark ? 'dark' : 'light');
  // Solid fill: the shared gradient (made for area bands) also fades line
  // strokes and bars. Area charts put the gradient back below.
  const theme: any = { ...baseTheme, fill: { type: 'solid', opacity: 1 } };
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
        xaxis: { ...theme.xaxis, categories: months, labels: { ...theme.xaxis.labels, formatter: (v: string) => chartMonth(v, true) } },
        yaxis: moneyAxis,
        tooltip: moneyTip,
        legend: { ...(theme as any).legend, position: 'top' },
        ...extra,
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
  const branches: any[] = compare.data?.branches ?? [];
  const referrers: any[] = compare.data?.referrers ?? [];
  const weekdays: any[] = compare.data?.weekdays ?? [];
  const custMonths: any[] = customers.data?.months ?? [];
  const invMonths: any[] = invoices.data?.months ?? [];

  return (
    <div>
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
        <ChartBox title={t('insights.growth.salesProfit')} href={plLink} wide>
          <Body state={growth} empty={allZero(gMonths.flatMap((m) => [m.net_sales, m.gross_profit, m.net_profit]))}>
            {monthChart(gKeys, 'line', [
              { name: t('insights.netSales'), data: gMonths.map((m) => m.net_sales) },
              { name: t('insights.grossProfit'), data: gMonths.map((m) => m.gross_profit) },
              { name: t('insights.netProfit'), data: gMonths.map((m) => m.net_profit) },
            ])}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.growth.yearOnYear')} href={links.salesLedger}>
          <Body state={growth} empty={allZero(gMonths.flatMap((m) => [m.net_sales, m.last_year_sales]))}>
            {monthChart(gKeys, 'bar', [
              { name: t('insights.lastYear'), data: gMonths.map((m) => m.last_year_sales) },
              { name: t('insights.thisYear'), data: gMonths.map((m) => m.net_sales) },
            ], [colors[3], colors[0]])}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.growth.newCustomers')} note={t('insights.growth.newCustomersNote')} href={routes.supplier_customer_list}>
          <Body state={customers} empty={allZero(custMonths.map((m) => m.new_customers))}>
            {monthChart(custMonths.map((m) => m.month), 'bar', [
              { name: t('insights.newCustomers'), data: custMonths.map((m) => m.new_customers) },
            ], [colors[4]], {
              yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => count(v) } },
              tooltip: { ...theme.tooltip, y: { formatter: (v: number) => count(v) } },
            })}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.growth.bills')} href={links.salesLedger}>
          <Body state={invoices} empty={allZero(invMonths.map((m) => m.bills))}>
            {monthChart(invMonths.map((m) => m.month), 'bar', [
              { name: t('insights.bills'), data: invMonths.map((m) => m.bills) },
            ], [colors[6]], {
              yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => count(v) } },
              tooltip: { ...theme.tooltip, y: { formatter: (v: number) => count(v) } },
            })}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.growth.averageBill')} note={t('insights.growth.averageBillNote')} href={links.salesLedger}>
          <Body state={invoices} empty={allZero(invMonths.map((m) => m.average))}>
            {monthChart(invMonths.map((m) => m.month), 'line', [
              { name: t('insights.averageBill'), data: invMonths.map((m) => m.average) },
            ], [colors[7]])}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.growth.margin')} note={t('insights.growth.marginNote')} href={plLink}>
          <Body state={growth} empty={gMonths.every((m) => m.margin == null)}>
            {monthChart(gKeys, 'line', [{ name: t('insights.margin'), data: gMonths.map((m) => m.margin ?? 0) }], [colors[2]], {
              yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: number) => `${Number(v).toFixed(1)}%` } },
              tooltip: { ...theme.tooltip, y: { formatter: (v: number) => `${Number(v).toFixed(1)}%` } },
            })}
          </Body>
        </ChartBox>
      </Section>

      {/* 2. Where does the money go? */}
      <Section title={t('insights.expenses.title')} question={t('insights.expenses.question')}>
        <ChartBox title={t('insights.expenses.byGroup')} href={reportUrl(routes.expense_report, { from: range.from, to: range.to, branch: branchId })}>
          <Body state={expenses} empty={!groups.length}>
            {rankChart(groups.map((g) => ({ name: g.name, value: g.amount })), colors[1])}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.expenses.incomeVsExpense')} href={plLink}>
          <Body state={growth} empty={allZero(gMonths.flatMap((m) => [m.net_sales, m.expenses, m.cost_of_sales]))}>
            {monthChart(gKeys, 'bar', [
              { name: t('insights.income'), data: gMonths.map((m) => m.net_sales + m.other_income) },
              { name: t('insights.expense'), data: gMonths.map((m) => m.cost_of_sales + m.expenses) },
            ], [colors[0], colors[1]])}
          </Body>
        </ChartBox>
      </Section>

      {/* 3. Is there money in hand? */}
      <Section title={t('insights.cash.title')} question={t('insights.cash.question')}>
        <ChartBox title={t('insights.cash.balances')} note={t('insights.cash.balancesNote')} href={links.cashBook}>
          <Body state={cash} empty={allZero(cMonths.flatMap((m) => [m.cash, m.bank]))}>
            {monthChart(cMonths.map((m) => m.month), 'line', [
              { name: t('insights.cashInHand'), data: cMonths.map((m) => m.cash) },
              { name: t('insights.bank'), data: cMonths.map((m) => m.bank) },
            ])}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.cash.inOut')} note={t('insights.cash.inOutNote')} href={links.cashBook}>
          <Body state={cash} empty={allZero(cMonths.flatMap((m) => [m.money_in, m.money_out]))}>
            {monthChart(cMonths.map((m) => m.month), 'bar', [
              { name: t('insights.moneyIn'), data: cMonths.map((m) => m.money_in) },
              { name: t('insights.moneyOut'), data: cMonths.map((m) => m.money_out) },
            ], [colors[0], colors[1]])}
          </Body>
        </ChartBox>
      </Section>

      {/* 4. Who owes what? */}
      <Section title={t('insights.dues.title')} question={t('insights.dues.question')}>
        <ChartBox
          title={t('insights.dues.ageing')}
          note={t('insights.dues.ageingNote', { receivable: money(dues.data?.receivable?.total), payable: money(dues.data?.payable?.total) })}
          href={links.dueList}
          wide
        >
          <Body state={dues} empty={!dues.data?.receivable?.total && !dues.data?.payable?.total}>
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
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.dues.topReceivable')} href={links.dueList}>
          <Body state={dues} empty={!(dues.data?.top_receivable ?? []).length}>
            {rankChart((dues.data?.top_receivable ?? []).map((r: any) => ({ name: r.name, value: r.amount })), colors[0])}
          </Body>
        </ChartBox>
        <ChartBox title={t('insights.dues.topPayable')} href={links.dueList}>
          <Body state={dues} empty={!(dues.data?.top_payable ?? []).length}>
            {rankChart((dues.data?.top_payable ?? []).map((r: any) => ({ name: r.name, value: r.amount })), colors[1])}
          </Body>
        </ChartBox>
      </Section>

      {/* 5. How is the stock moving? Only where there is stock. */}
      {stock.loading || stock.error || stock.data?.has_stock ? (
        <Section title={t('insights.stock.title')} question={t('insights.stock.question')}>
          <ChartBox title={t('insights.stock.topSales')} href={links.salesLedger}>
            <Body state={stock} empty={!(stock.data?.top_sales ?? []).length}>
              {rankChart((stock.data?.top_sales ?? []).map((r: any) => ({ name: r.name, value: r.sales })), colors[0])}
            </Body>
          </ChartBox>
          <ChartBox title={t('insights.stock.topQty')} href={links.salesLedger}>
            <Body state={stock} empty={!(stock.data?.top_qty ?? []).length}>
              {rankChart((stock.data?.top_qty ?? []).map((r: any) => ({ name: r.name, value: r.qty })), colors[4], (v) => thousandSeparator(v))}
            </Body>
          </ChartBox>
          <ChartBox title={t('insights.stock.topProfit')} note={t('insights.stock.topProfitNote')} href={reportUrl(routes.product_profit_loss, { from: range.from, to: range.to, branch: branchId })}>
            <Body state={stock} empty={!(stock.data?.top_profit ?? []).length}>
              {rankChart((stock.data?.top_profit ?? []).map((r: any) => ({ name: r.name, value: r.profit })), colors[2])}
            </Body>
          </ChartBox>
          <ChartBox title={t('insights.stock.value')}>
            <Body state={stock} empty={allZero((stock.data?.value ?? []).map((v: any) => v.value))}>
              {monthChart((stock.data?.value ?? []).map((v: any) => v.month), 'area', [
                { name: t('insights.stockValue'), data: (stock.data?.value ?? []).map((v: any) => v.value) },
              ], [colors[5]])}
            </Body>
          </ChartBox>
          <ChartBox
            title={t('insights.stock.idle', { days: stock.data?.idle_days ?? 90 })}
            note={t('insights.stock.idleNote', { amount: money(stock.data?.idle_value) })}
            wide
          >
            <Body state={stock} empty={!(stock.data?.idle ?? []).length}>
              {rankChart((stock.data?.idle ?? []).map((r: any) => ({ name: r.name, value: r.value })), colors[6])}
            </Body>
          </ChartBox>
        </Section>
      ) : null}

      {/* 6. Who is doing well? */}
      <Section title={t('insights.compare.title')} question={t('insights.compare.question')}>
        {branches.length ? (
          <ChartBox title={t('insights.compare.branches')} wide>
            <Body state={compare} empty={allZero(branches.flatMap((b) => [b.net_sales, b.net_profit]))}>
              <ApexChart
                type="bar"
                height={300}
                series={[
                  { name: t('insights.netSales'), data: branches.map((b) => b.net_sales) },
                  { name: t('insights.netProfit'), data: branches.map((b) => b.net_profit) },
                ]}
                options={{
                  ...theme,
                  colors: [colors[0], colors[2]],
                  dataLabels: { enabled: false },
                  xaxis: { ...theme.xaxis, categories: branches.map((b) => b.name) },
                  yaxis: moneyAxis,
                  tooltip: moneyTip,
                  legend: { ...(theme as any).legend, position: 'top' },
                }}
              />
            </Body>
          </ChartBox>
        ) : null}
        <ChartBox title={t('insights.compare.weekday')} href={links.salesLedger}>
          <Body state={compare} empty={allZero(weekdays.map((d) => d.amount))}>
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
          </Body>
        </ChartBox>
        {referrers.length ? (
          <ChartBox title={t('insights.compare.referrers')}>
            <Body state={compare}>
              {rankChart(referrers.map((r) => ({ name: r.name, value: r.amount })), colors[3])}
            </Body>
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
