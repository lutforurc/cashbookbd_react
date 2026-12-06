import ApexChart from 'react-apexcharts';
import { useTranslation } from 'react-i18next';

import { getApexTheme } from '../dashboard/chartTheme';
import { useIsDark, useThemeTokens } from '../../../theme/themeColors';
import { chartDate } from '../../utils/utils-functions/formatDate';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { SECTION } from './lpgShared';

// thousandSeparator draws 0 as '-'; an axis needs the 0.
const fmt = (v: any) => (Number(v) ? thousandSeparator(Number(v)) : '0');
const list = (v: any) => (Array.isArray(v) ? v : []);

/** One card: title on top, the chart, and a quiet line when there is nothing to draw. */
const Card = ({ title, empty, children, wide }: { title: string; empty: boolean; children: any; wide?: boolean }) => {
  const { t } = useTranslation();
  return (
    <div className={`${SECTION} ${wide ? 'xl:col-span-2' : ''}`}>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {empty ? <div className="flex h-[240px] items-center justify-center text-sm text-gray-500">{t('lpg:noData')}</div> : children}
    </div>
  );
};

/**
 * The LPG dashboard's charts (owner, 6 Dec 2026), from GET lpg/dashboard's
 * `charts`. Colours are the theme's chart tokens in their fixed order, so a
 * series keeps its colour in both modes.
 */
export default function LpgDashboardCharts({ charts }: { charts: any }) {
  const { t } = useTranslation();
  const isDark = useIsDark();
  const theme: any = getApexTheme(isDark ? 'dark' : 'light');
  const c = useThemeTokens(['chart-1', 'chart-2', 'chart-3']);
  const [c1, c2, c3] = [c['chart-1'], c['chart-2'], c['chart-3']];

  const daily = list(charts?.daily);
  const todayBrand = list(charts?.today_by_brand);
  const bySize = list(charts?.month_by_size);
  const stock = list(charts?.stock_by_brand).slice(0, 10);
  const mix = charts?.month_mix ?? {};
  const mixParts = [
    { label: t('lpg:dash.charts.gas'), value: Number(mix.gas) || 0 },
    { label: t('lpg:dash.charts.cylinder'), value: Number(mix.cylinder) || 0 },
    { label: t('lpg:dash.charts.charge'), value: Number(mix.charge) || 0 },
  ];

  const base = (extra: any = {}) => ({
    ...theme,
    ...extra,
    chart: { ...theme.chart, fontFamily: 'inherit', animations: { enabled: true, speed: 500, dynamicAnimation: { enabled: true, speed: 500 } }, ...(extra.chart ?? {}) },
    tooltip: { ...theme.tooltip, y: { formatter: fmt }, ...(extra.tooltip ?? {}) },
  });
  const bar = (categories: string[], extra: any = {}) =>
    base({
      ...extra,
      stroke: { width: 2, colors: ['transparent'] },
      fill: { opacity: 1 },
      plotOptions: { bar: { borderRadius: 4, borderRadiusApplication: 'end', columnWidth: '55%', barHeight: '60%', ...(extra.horizontal ? { horizontal: true } : {}) } },
      xaxis: { ...theme.xaxis, categories, labels: { ...theme.xaxis.labels, rotate: 0, hideOverlappingLabels: true } },
      yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: (v: any) => (extra.horizontal ? v : fmt(v)) } },
    });

  return (
    <div className="mb-5 grid grid-cols-1 gap-3 xl:grid-cols-2">
      <Card title={t('lpg:dash.charts.daily')} empty={!daily.some((d: any) => d.total)} wide>
        <ApexChart
          type="area"
          height={260}
          series={[{ name: t('lpg:dash.charts.sales'), data: daily.map((d: any) => Number(d.total) || 0) }]}
          options={base({
            colors: [c1],
            stroke: { curve: 'smooth', width: 2 },
            markers: { size: 0, hover: { size: 5 } },
            xaxis: { ...theme.xaxis, categories: daily.map((d: any) => chartDate(d.date)), tickAmount: 10, labels: { ...theme.xaxis.labels, rotate: 0, hideOverlappingLabels: true } },
            yaxis: { ...theme.yaxis, labels: { ...theme.yaxis.labels, formatter: fmt } },
          })}
        />
      </Card>

      <Card title={t('lpg:dash.charts.todayBrand')} empty={!todayBrand.length}>
        <ApexChart
          type="bar"
          height={260}
          series={[{ name: t('lpg:dash.charts.cylinders'), data: todayBrand.map((r: any) => Number(r.qty) || 0) }]}
          options={bar(todayBrand.map((r: any) => r.brand), {
            colors: [c1],
            tooltip: { ...theme.tooltip, y: { formatter: (v: any, o: any) => `${fmt(v)} · ${fmt(todayBrand[o?.dataPointIndex]?.amount)}` } },
          })}
        />
      </Card>

      <Card title={t('lpg:dash.charts.mix')} empty={!mixParts.some((p) => p.value)}>
        <ApexChart
          type="donut"
          height={260}
          series={mixParts.map((p) => p.value)}
          options={base({
            labels: mixParts.map((p) => p.label),
            colors: [c1, c2, c3],
            fill: { type: 'solid', opacity: 1 },
            stroke: { width: 2, colors: [isDark ? '#1f2937' : '#ffffff'] },
            legend: { ...theme.legend, position: 'bottom' },
            dataLabels: { enabled: false },
            plotOptions: {
              pie: {
                donut: {
                  size: '68%',
                  labels: { show: true, value: { formatter: fmt }, total: { show: true, label: t('lpg:dash.charts.total'), formatter: (w: any) => fmt(w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0)) } },
                },
              },
            },
          })}
        />
      </Card>

      <Card title={t('lpg:dash.charts.stock')} empty={!stock.length}>
        <ApexChart
          type="bar"
          height={Math.max(260, stock.length * 34)}
          series={[
            { name: t('lpg:col.full'), data: stock.map((r: any) => Number(r.full) || 0) },
            { name: t('lpg:col.empty'), data: stock.map((r: any) => Number(r.empty) || 0) },
          ]}
          options={bar(stock.map((r: any) => r.brand), { colors: [c1, c2], horizontal: true })}
        />
      </Card>

      <Card title={t('lpg:dash.charts.bySize')} empty={!bySize.length}>
        <ApexChart
          type="bar"
          height={260}
          series={[
            { name: t('lpg:dash.charts.refill'), data: bySize.map((r: any) => Number(r.refill) || 0) },
            { name: t('lpg:dash.charts.package'), data: bySize.map((r: any) => Number(r.package) || 0) },
          ]}
          options={bar(bySize.map((r: any) => r.size), { colors: [c1, c2], chart: { stacked: true } })}
        />
      </Card>
    </div>
  );
}
