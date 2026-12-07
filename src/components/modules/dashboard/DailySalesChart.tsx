import React, { useEffect, useState } from "react";
import ApexChart from "react-apexcharts";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from 'react-i18next';
import { getMonthlyPurchaseSales } from "./chartSlice";
import thousandSeparator from "../../utils/utils-functions/thousandSeparator";
import ChartCard from "./ChartCard";
import { getApexTheme } from "./chartTheme";
import { chartDate } from "../../utils/utils-functions/formatDate";
import { useIsDark, useThemeTokens } from '../../../theme/themeColors';

const DailySalesChart = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { purchaseSales, loading } = useSelector((state) => state.charts);

  // Taken from the document, so switching the theme redraws the chart.
  const isDark = useIsDark();
  const mode = isDark ? "dark" : "light";
  const { 'chart-5': salesColor } = useThemeTokens(['chart-5']);

  const [chartData, setChartData] = useState({
    labels: [],
    series: [{ name: "Sales", data: [] }],
  });

//   useEffect(() => {
//     dispatch(getMonthlyPurchaseSales());
//   }, []);

  useEffect(() => {
    if (purchaseSales?.data?.data) {
      const sales = purchaseSales.data.data.sales1M;
      setChartData({
        // labels: Object.keys(sales),
        labels: Object.keys(sales).map(date => chartDate(date)),
        series: [{ name: "Sales", data: Object.values(sales).map(Number) }],
      });
    }
  }, [purchaseSales]);

  const theme = getApexTheme(mode);

  // Every section spreads its counterpart from the theme, so the shared type
  // sizes and colours survive. The y-axis title also read "Purchase" here,
  // carried over from the chart this one was copied from.
  const options = {
    ...theme,
    colors: [salesColor],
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
        text: t('stockUi.dash.seriesSales'),
      },
      labels: {
        ...theme.yaxis.labels,
        formatter: function (value: number) {
          return thousandSeparator(value);
        }
      }
    },
  };

  // Titled by the window the server drew, when it says which -- the dashboard
  // can ask for a range now -- and by the old wording when it does not.
  const { dailyFrom, dailyTo } = purchaseSales?.data?.data ?? {};
  const title =
    dailyFrom && dailyTo
      ? t('stockUi.dash.dailySalesRange', { from: chartDate(dailyFrom), to: chartDate(dailyTo) })
      : t('stockUi.dash.dailySalesLastMonth');

  return (
    <ChartCard title={title}>
      <ApexChart options={options} series={chartData.series.map((s) => ({ ...s, name: t(`stockUi.dash.series${s.name}`) }))} type="area" height={260} />
    </ChartCard>
  );
};

export default DailySalesChart;
