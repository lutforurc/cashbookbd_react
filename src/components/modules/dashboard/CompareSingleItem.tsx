import React, { useEffect, useState } from 'react';
import ApexChart from '../../utils/interop/ApexChart';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { getCompare } from './chartSlice';
import useLocalStorage from '../../../hooks/useLocalStorage';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { readToken, chartSeries } from '../../../theme/themeColors';

const CompareSingleItem = ({
  branchId,
  ledgerId,
  startDate1,
  endDate1,
  startDate2,
  endDate2,
  run,
}) => {
  const charts = useSelector((state) => state.charts);
  const dispatch = useDispatch();
  const { t } = useTranslation();

  const [colorMode] = useLocalStorage('color-theme', 'light');
  const titleColor = readToken('chart-text');

  const [chartData, setChartData] = useState({
    labels: [],
    series: [],
  });

  /* ===============================
   ✅ Dynamic API Call (SAFE)
  ================================= */
  useEffect(() => {
    if (!branchId || !startDate1 || !endDate1) return;

    dispatch(
      getCompare({
        branch_id: branchId,
        coal4_id: ledgerId,

        period1_start: startDate1
          ? startDate1.toISOString().split('T')[0]
          : null,

        period1_end: endDate1 ? endDate1.toISOString().split('T')[0] : null,

        period2_start: startDate2
          ? startDate2.toISOString().split('T')[0]
          : null,

        period2_end: endDate2 ? endDate2.toISOString().split('T')[0] : null,
      }),
    );
  }, [
    run,
    branchId,
    ledgerId,
    startDate1,
    endDate1,
    startDate2,
    endDate2,
    dispatch,
  ]);

  /* ===============================
   ✅ Chart Data Mapping (SAFE)
  ================================= */
  useEffect(() => {
    const compare = charts?.compareData?.data?.period1;

    if (!compare || !compare.labels || !compare.series) return;

    setChartData({
      labels: compare.labels,
      series: compare.series,
    });
  }, [charts]);

  /* ===============================
   ✅ Chart Options
  ================================= */

  const allValues = chartData.series.flatMap((s) => s.data);
  const maxValue = Math.max(...allValues, 0);

  const options = {
    chart: {
      type: 'line',
      height: 250,
      toolbar: { show: false },
      zoom: { enabled: false },
    },

    dataLabels: { enabled: false },

    stroke: { curve: 'smooth', width: 3 },

    xaxis: {
      categories: chartData.labels,
    },

    yaxis: {
      min: 0, // নিচের সর্বনিম্ন ভ্যালু
      max: maxValue, // উপরের সর্বোচ্চ ভ্যালু ✅ (আপনার ডাটা অনুযায়ী সেট করবেন)
      tickAmount: 10, // ✅ মোট 5টা স্টেপ হবে (gap control)

      labels: {
        // formatter: (value) => thousandSeparator(value),
        formatter: (value) => {
          const rounded = Math.round(value / 100) * 100; // ✅ 495 → 500
          return thousandSeparator(rounded);
        },
      },
    },

    title: {
      text: t('uiLabel.Item Comparison'),
      align: 'center',
      style: { color: titleColor },
    },

    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: (value, { dataPointIndex }) => {
          const label = chartData.labels[dataPointIndex] || '';
          return `${label} → ${thousandSeparator(value)}`;
        },
      },
    },

    colors: chartSeries(2),
    legend: { show: true },
  };

  return chartData.series.length ? (
    <ApexChart
      options={options}
      series={chartData.series}
      type="line"
      height={500}
    />
  ) : null;
};

export default CompareSingleItem;
