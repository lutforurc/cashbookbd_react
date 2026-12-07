import React, { useEffect, useState } from "react";
import ApexChart from "react-apexcharts";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from 'react-i18next';
import { getMonthlyPurchaseSales } from "./chartSlice";
import thousandSeparator from "../../utils/utils-functions/thousandSeparator";
import ChartCard from "./ChartCard";
import { getApexTheme } from "./chartTheme";
import { chartDate, formatDate } from "../../utils/utils-functions/formatDate";
import { useIsDark, useThemeTokens } from '../../../theme/themeColors';

const DailyPurchaseChart = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { purchaseSales, loading } = useSelector((state) => state.charts);

  // Taken from the document, so switching the theme redraws the chart.
  const isDark = useIsDark();
  const mode = isDark ? "dark" : "light";
  const { 'chart-2': purchaseColor } = useThemeTokens(['chart-2']);

  const [chartData, setChartData] = useState({
    labels: [],
    series: [{ name: "Purchase", data: [] }],
  });

  // useEffect(() => {
  //   dispatch(getMonthlyPurchaseSales());
  // }, []);

  useEffect(() => {
    if (purchaseSales?.data?.data) {
      const purchase = purchaseSales.data.data.purchase1M;

      setChartData({
        // labels: formatDate(Object.keys(purchase)),
        labels: Object.keys(purchase).map(date => chartDate(date)),
        series: [{ name: "Purchase", data: Object.values(purchase).map(Number) }],
      });
    }
  }, [purchaseSales]);

  const theme = getApexTheme(mode);

  // Every section spreads its counterpart from the theme, so the shared type
  // sizes and colours survive -- see the note on the Purchase & Sales chart.
  const options = {
    ...theme, // include theme colors, grid, labels
    colors: [purchaseColor], // purchase line
    tooltip: {
      ...theme.tooltip,
      y: { formatter: (v) => thousandSeparator(v) },
    },
    xaxis: {
      ...theme.xaxis,
      categories: chartData.labels,
    },
    yaxis: {
      ...theme.yaxis,
      title: {
        ...theme.yaxis.title,
        text: t('stockUi.dash.seriesPurchase'),
      },
      labels: {
        ...theme.yaxis.labels,
        formatter: function (value: number) {
          return thousandSeparator(value);
        }
      }
    },
  };

  // Titled by the window the server drew, when it says which; see DailySalesChart.
  const { dailyFrom, dailyTo } = purchaseSales?.data?.data ?? {};
  const title =
    dailyFrom && dailyTo
      ? t('stockUi.dash.dailyPurchaseRange', { from: chartDate(dailyFrom), to: chartDate(dailyTo) })
      : t('stockUi.dash.dailyPurchaseLastMonth');

  return (
    <ChartCard title={title}>
      <ApexChart options={options} series={chartData.series.map((s) => ({ ...s, name: t(`stockUi.dash.series${s.name}`) }))} type="area" height={260} />
    </ChartCard>
  );
};

export default DailyPurchaseChart;
