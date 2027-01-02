import React, { useEffect, useRef, useState } from 'react';
import ApexChart from 'react-apexcharts';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiSearch } from 'react-icons/fi';
import { RiFileExcel2Line } from 'react-icons/ri';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_DAILY_COST_VS_PRODUCTION_URL, API_EMPLOYEE_SETTINGS_URL } from '../../../services/apiRoutes';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import { excelFileSlug, exportExcel } from '../../../utils/utils-functions/exportExcel';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import { displayName } from '../../../../i18n/displayName';
import { rl } from '../../../../i18n/reportLabel';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import { getApexTheme } from '../../dashboard/chartTheme';
import { useIsDark, useThemeTokens } from '../../../../theme/themeColors';

type Day = {
  date: string;
  present: number;
  absent: number;
  leave: number;
  holiday: boolean;
  salary: number;
  overtime: number;
  absence_cut: number;
  labour_cost: number;
  batches: number;
  material_cost: number;
  allocated_cost: number;
  production_cost: number;
  total_cost: number;
  output_qty: number | null;
  labour_pct: number | null;
  unit_cost: number | null;
  labour_per_unit: number | null;
};

type Detail = {
  date: string;
  employees: { employee_id: number; name: string; card_no: string | null; department: string | null; status: string; salary: number; overtime: number; absence_cut: number; cost: number }[];
  batches: { id: number; batch_ref: string | null; product: string | null; qty: number; material_cost: number; allocated_cost: number; cost: number }[];
};

const ymd = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
const fromYmd = (value: string) => {
  const [y, m, d] = value.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
// Counts read "-" at zero (Present, Absent, Batches), so a busy day stands out.
const count = (v: number | null | undefined) => (v === null || v === undefined ? '' : Number(v) === 0 ? '-' : String(v));
const money = (v: number | null | undefined) => (v === null || v === undefined ? '' : thousandSeparator(Number(v)));

/**
 * Daily Cost vs Production (HRM > Salary Reports): each day's payroll cost,
 * accrued from attendance, beside what that day's posted Production Entry
 * batches made and cost. A rough report for analysis; the Wage Sheet stays
 * the sheet salary is paid from.
 */
const DailyCostVsProduction: React.FC<{ user?: any }> = ({ user }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdl = useSelector((state: any) => state.branchDdl);
  const { code: languageCode } = useLanguage();
  const digitsRef = useRef<HTMLDivElement>(null);
  useLocalDigits(digitsRef, languageCode !== 'en');
  const isDark = useIsDark();
  const { 'chart-1': labourColor, 'chart-2': productionColor } = useThemeTokens(['chart-1', 'chart-2']);

  const today = new Date();
  const [filters, setFilters] = useState({
    branch_id: String(user?.branch_id ?? ''),
    from_date: ymd(new Date(today.getFullYear(), today.getMonth(), 1)),
    to_date: ymd(today),
    department_id: '',
  });
  const [product, setProduct] = useState<{ value: string; label: string } | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [report, setReport] = useState<any>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const title = rl('Daily Cost vs Production');
  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: title });

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    httpService
      .get(API_EMPLOYEE_SETTINGS_URL)
      .then((res: any) => {
        const payload = res?.data?.data?.data ?? res?.data?.data;
        setDepartments(Array.isArray(payload?.departments) ? payload.departments : []);
      })
      .catch(() => setDepartments([]));
  }, [dispatch]);

  const departmentOptions = [
    { id: '', name: t('uiLabel.All Department') },
    ...departments.map((d: any) => ({ id: String(d.id), name: displayName(d, 'name', i18n.language) })),
  ];

  const params = () => ({ ...filters, product_id: product?.value || '' });

  const search = async () => {
    setLoading(true);
    setDetail(null);
    try {
      const res = await httpService.get(API_DAILY_COST_VS_PRODUCTION_URL, { params: params() });
      if (res?.data?.success === false) {
        toast.error(res?.data?.message);
        setReport(null);
        return;
      }
      setReport(res?.data?.data ?? null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message);
    } finally {
      setLoading(false);
    }
  };

  const openDay = async (date: string) => {
    try {
      const res = await httpService.get(API_DAILY_COST_VS_PRODUCTION_URL, { params: { ...params(), detail_date: date } });
      setDetail(res?.data?.data ?? null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message);
    }
  };

  const days: Day[] = report?.days ?? [];
  const totals = report?.totals ?? {};
  const byProduct = Boolean(report?.product_id);

  const data = days.length
    ? [...days.map((d) => ({ ...d, __day: true })), { ...totals, date: rl('Grand Total'), __total: true }]
    : [];

  const num = (key: keyof Day, header: string, format: (v: any) => string = money) => ({
    key,
    header: rl(header),
    width: '110px',
    headerClass: 'text-right whitespace-normal!',
    cellClass: 'text-right',
    render: (row: any) => <span className={row.__total ? 'font-bold' : ''}>{format(row[key])}</span>,
  });

  const columns = [
    {
      key: 'date',
      header: rl('Date'),
      width: '120px',
      render: (row: any) =>
        row.__day ? (
          <button type="button" className="text-left underline decoration-dotted" onClick={() => openDay(row.date)}>
            {chartDate(row.date)}
            {row.holiday ? ` · ${rl('Holiday')}` : ''}
          </button>
        ) : (
          <span className="font-bold">{row.date}</span>
        ),
    },
    num('present', 'Present', count),
    num('absent', 'Absent', count),
    num('salary', 'Salary'),
    num('overtime', 'Overtime'),
    num('absence_cut', 'Absence Cut'),
    num('labour_cost', 'Labour Cost'),
    num('batches', 'Batches', count),
    num('material_cost', 'Material'),
    num('allocated_cost', 'Other (allocated)'),
    num('total_cost', 'Total Cost'),
    ...(byProduct ? [num('output_qty', 'Produced'), num('unit_cost', 'Cost per Unit'), num('labour_per_unit', 'Labour per Unit')] : []),
    num('labour_pct', 'Labour %', (v) => (v === null || v === undefined ? '' : `${v}%`)),
  ];

  const excel = () => {
    const headers = columns.map((c) => c.header as string);
    const keys = columns.map((c) => c.key as string);
    exportExcel(excelFileSlug(title), {
      titleLines: [title, `${report?.branch_name ?? ''} · ${chartDate(report?.from_date)} – ${chartDate(report?.to_date)}`],
      headers,
      rows: days.map((d: any) => keys.map((k) => (k === 'date' ? chartDate(d.date) : d[k] ?? null))),
      footer: keys.map((k) => (k === 'date' ? rl('Grand Total') : (totals as any)[k] ?? null)),
    });
  };

  const theme = getApexTheme(isDark ? 'dark' : 'light');
  // A thin line per series, like a usage graph: a month of days reads as a
  // trend, where 31 bars read as a fence. A handful of dates on the axis,
  // level; the tooltip gives the whole date.
  const chartOptions: any = {
    ...theme,
    chart: { ...theme.chart, toolbar: { show: false }, zoom: { enabled: false } },
    colors: [labourColor, productionColor],
    stroke: { width: 2, curve: 'straight' },
    markers: { size: days.length === 1 ? 4 : 0, hover: { size: 4 } },
    fill: { type: 'solid', opacity: 1 },
    grid: { ...theme.grid, xaxis: { lines: { show: false } }, yaxis: { lines: { show: true } } },
    legend: { ...theme.legend, position: 'top', horizontalAlign: 'right' },
    xaxis: {
      ...theme.xaxis,
      categories: days.map((d) => chartDate(d.date)),
      tickAmount: Math.min(days.length, 6),
      labels: { ...theme.xaxis?.labels, rotate: 0, hideOverlappingLabels: true, formatter: (v: string) => (v ? String(v).slice(0, 5) : v) },
      tooltip: { enabled: false },
    },
    yaxis: { ...theme.yaxis, min: 0, forceNiceScale: true, labels: { ...theme.yaxis?.labels, formatter: (v: number) => thousandSeparator(Math.round(v)) } },
    tooltip: { ...theme.tooltip, shared: true, intersect: false, x: { formatter: (_: any, o: any) => chartDate(days[o?.dataPointIndex]?.date) }, y: { formatter: (v: number) => thousandSeparator(v) } },
    dataLabels: { enabled: false },
  };
  const chartSeries = [
    { name: rl('Labour Cost'), data: days.map((d) => d.labour_cost) },
    { name: rl('Production Cost'), data: days.map((d) => d.production_cost) },
  ];

  return (
    <div ref={digitsRef}>
      <HelmetTitle title={title} />
      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-end xl:[&>*]:min-w-[150px] xl:[&>*]:flex-1 xl:[&>:last-child]:flex-none">
          <InputDatePicker
            id="from_date"
            name="from_date"
            label={t('uiLabel.From')}
            onRange={(from, to) => setFilters((p) => ({ ...p, from_date: ymd(from), to_date: ymd(to) }))}
            selectedDate={fromYmd(filters.from_date)}
            setSelectedDate={(d) => setFilters((p) => ({ ...p, from_date: ymd(d) }))}
            setCurrentDate={(d) => setFilters((p) => ({ ...p, from_date: ymd(d) }))}
            className="w-full"
          />
          <InputDatePicker
            id="to_date"
            name="to_date"
            label={t('uiLabel.To')}
            selectedDate={fromYmd(filters.to_date)}
            setSelectedDate={(d) => setFilters((p) => ({ ...p, to_date: ymd(d) }))}
            setCurrentDate={(d) => setFilters((p) => ({ ...p, to_date: ymd(d) }))}
            className="w-full"
          />
          <div>
            <label className="text-[rgb(var(--c-text))]">{t('uiLabel.Branch')}</label>
            <BranchDropdown
              defaultValue={filters.branch_id}
              onChange={(e: any) => setFilters((p) => ({ ...p, branch_id: e.target.value }))}
              className="w-full p-2 text-sm font-medium"
              branchDdl={branchDdl?.protectedData?.data || []}
            />
          </div>
          <DropdownCommon
            id="department_id"
            name="department_id"
            label={t('uiLabel.Department')}
            value={filters.department_id}
            data={departmentOptions}
            onChange={(e: any) => setFilters((p) => ({ ...p, department_id: e.target.value }))}
            className="font-medium"
          />
          <div>
            <label className="text-[rgb(var(--c-text))]">{rl('Product (optional)')}</label>
            <ProductDropdown id="product_id" name="product_id" onSelect={(o) => setProduct(o ? { value: o.value, label: o.label } : null)} value={product} />
          </div>
          <div className="flex items-end gap-2">
            <ButtonLoading onClick={search} buttonLoading={loading} disabled={loading} label={t('uiLabel.Search')} icon={<FiSearch className="mr-2" />} className="whitespace-nowrap" />
            {days.length > 0 && (
              <>
                <ButtonLoading onClick={excel} label="Excel" icon={<RiFileExcel2Line className="mr-2" />} className="whitespace-nowrap" />
                <PrintButton onClick={() => handlePrint()} label={t('uiLabel.Print')} className="whitespace-nowrap" />
              </>
            )}
          </div>
        </div>
      </div>

      {report && (
        <p className="mb-2 text-sm text-[rgb(var(--c-text-muted))]">
          {rl('Labour cost is accrued from attendance: monthly salary shared over the days of the month, less absence, plus overtime. Production cost is what posted batches were costed at (materials and allocated costs). If payroll is also allocated to batches, it is counted twice.')}
          {report.attendance_through ? ` ${rl('Attendance entered through')} ${chartDate(report.attendance_through)}.` : ''}
          {!report.department_id ? ` ${rl('All departments are included.')}` : ''}
        </p>
      )}

      {days.length > 0 && (
        <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-2">
          <ApexChart options={chartOptions} series={chartSeries} type="line" height={280} />
        </div>
      )}

      <Table columns={columns} data={data} />

      {detail && (
        <div className="mt-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-bold">{chartDate(detail.date)}</h3>
            <button type="button" className="text-sm underline" onClick={() => setDetail(null)}>
              {t('uiLabel.Close')}
            </button>
          </div>
          <Table
            columns={[
              { key: 'name', header: rl('Employee'), width: '200px', render: (r: any) => `${r.name}${r.card_no ? ` (${r.card_no})` : ''}` },
              { key: 'department', header: rl('Department'), width: '140px' },
              { key: 'status', header: rl('Status'), width: '100px', render: (r: any) => rl(r.status.replace('_', ' ').replace(/^\w/, (c: string) => c.toUpperCase())) },
              ...(['salary', 'overtime', 'absence_cut', 'cost'] as const).map((k) => ({
                key: k,
                header: rl({ salary: 'Salary', overtime: 'Overtime', absence_cut: 'Absence Cut', cost: 'Labour Cost' }[k]),
                width: '110px',
                headerClass: 'text-right',
                cellClass: 'text-right',
                render: (r: any) => money(r[k]),
              })),
            ]}
            data={detail.employees}
          />
          {detail.batches.length > 0 && (
            <div className="mt-3">
              <Table
                columns={[
                  { key: 'batch_ref', header: rl('Batch'), width: '140px' },
                  { key: 'product', header: rl('Product'), width: '220px' },
                  ...(['qty', 'material_cost', 'allocated_cost', 'cost'] as const).map((k) => ({
                    key: k,
                    header: rl({ qty: 'Produced', material_cost: 'Material', allocated_cost: 'Other (allocated)', cost: 'Production Cost' }[k]),
                    width: '120px',
                    headerClass: 'text-right',
                    cellClass: 'text-right',
                    render: (r: any) => (k === 'qty' ? String(r.qty) : money(r[k])),
                  })),
                ]}
                data={detail.batches}
              />
            </div>
          )}
        </div>
      )}

      <div className="hidden">
        <div ref={printRef} className="p-4 text-gray-900">
          <PadPrinting />
          <h2 className="my-2 text-center text-lg font-bold">{title}</h2>
          <p className="mb-2 text-center text-sm">
            {report?.branch_name} · {chartDate(report?.from_date)} – {chartDate(report?.to_date)}
            {product ? ` · ${product.label}` : ''}
          </p>
          <Table columns={columns} data={data} />
        </div>
      </div>
    </div>
  );
};

export default DailyCostVsProduction;
