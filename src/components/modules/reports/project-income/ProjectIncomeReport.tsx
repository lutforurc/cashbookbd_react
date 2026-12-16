import { useEffect, useMemo, useRef, useState } from 'react';
import { tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FiCheckSquare, FiEdit2, FiRotateCcw } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import FilterMenuShell from '../../../utils/components/FilterMenuShell';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import {
  API_REPORT_PROJECT_INCOME_DETAIL_URL,
  API_REPORT_PROJECT_INCOME_SUMMARY_URL,
  API_REPORT_PROJECT_INCOME_UNTAGGED_URL,
  API_REPORT_UNIT_PROFIT_URL,
} from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import ProjectIncomeReportPrint from './ProjectIncomeReportPrint';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import {
  PROJECT_INCOME_SECTIONS,
  layoutFitsSection,
  toProjectIncomeDocumentData,
} from '../../../utils/print-designer/papers/projectReportPapers';
import i18n from '../../../../i18n';

type Section = 'summary' | 'detail' | 'untagged' | 'profit';

const SECTIONS: { key: Section; title: string; blurb: string }[] = [
  {
    key: 'summary',
    get title() {
      return i18n.t('tabLabel.Project Summary');
    },
    get blurb() { return i18n.t('reportUiB.incomeSummaryBlurb'); },
  },
  {
    key: 'detail',
    get title() {
      return i18n.t('reportUiB.incomeDetail');
    },
    get blurb() { return i18n.t('reportUiB.incomeDetailBlurb'); },
  },
  {
    key: 'profit',
    get title() {
      return i18n.t('reportUiB.unitProfit');
    },
    get blurb() { return i18n.t('reportUiB.incomeProfitBlurb'); },
  },
  {
    key: 'untagged',
    get title() {
      return i18n.t('reportUiB.incomeWithoutProject');
    },
    get blurb() { return i18n.t('reportUiB.incomeUntaggedBlurb'); },
  },
];

const URL_FOR: Record<Section, string> = {
  summary: API_REPORT_PROJECT_INCOME_SUMMARY_URL,
  detail: API_REPORT_PROJECT_INCOME_DETAIL_URL,
  untagged: API_REPORT_PROJECT_INCOME_UNTAGGED_URL,
  profit: API_REPORT_UNIT_PROFIT_URL,
};

/** foundData() double-wraps, so the payload sits at data.data.data. */
const payloadOf = (response: any) => response?.data?.data?.data;

const amount = (value: any) => (Number(value) === 0 ? '0.00' : thousandSeparator(Number(value)));

/**
 * What each project has earned.
 *
 * A report of its own rather than columns on the cost one. That report answers
 * cost per square foot and every figure on it is something spent; hanging
 * earnings off the same rows would leave nobody sure which of the two a given
 * number belonged to.
 *
 * Income reaches it from two places. Unit sales tag themselves -- the sale
 * screen works the project and building out from the unit -- so a flat sold
 * appears here without a second entry. The Project Income screen covers the
 * rest: rent on unsold space, scrap and surplus material, forfeited booking
 * money, service charges recovered from buyers.
 *
 * It follows the SALE, not the cash. A unit sale books its whole contract value
 * as income on the day the flat is sold, while the money arrives over months of
 * installments, so what a project shows here is what it has sold rather than
 * what it has collected. For the collected figure, read the installment and due
 * reports -- that is their question.
 */
const ProjectIncomeReport = ({ user }: any) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const unitSaleState = useSelector((state: any) => state.unitSale);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const [section, setSection] = useState<Section>('summary');
  const [rows, setRows] = useState<Record<Section, any[]>>({
    summary: [],
    detail: [],
    untagged: [],
    profit: [],
  });
  const [loaded, setLoaded] = useState<Record<Section, boolean>>({
    summary: false,
    detail: false,
    untagged: false,
    profit: false,
  });

  const [loading, setLoading] = useState(false);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [filterOpen, setFilterOpen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.branch_id) || null);
  }, []);

  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;

    if (protectedData?.data) {
      setDropdownData(protectedData.data);
    }

    // The branch list carries the branch's working date, which is the sensible
    // end of the range — the books do not run past it.
    if (protectedData?.transactionDate && !endDate) {
      const parsed = dayjs(protectedData.transactionDate, 'DD/MM/YYYY');

      if (parsed.isValid()) {
        setEndDate(parsed.toDate());
        setStartDate(parsed.startOf('year').toDate());
      }
    }
  }, [branchDdlData?.protectedData?.data, branchDdlData?.protectedData?.transactionDate]);

  // Invalidate and reload all sections when a unit sale is updated, since updating
  // a sale affects summary, detail (moving it to a project), and untagged sections.
  useEffect(() => {
    if (unitSaleState?.reportInvalidationTimestamp > 0 && branchId && loaded[section]) {
      // Mark all sections as stale
      setLoaded((prev) => ({ ...prev, summary: false, detail: false, untagged: false }));
      // Trigger reload of current section
      (async () => {
        try {
          const response = await httpService.get(URL_FOR[section], { params: params() });
          if (response?.data?.success) {
            const data = payloadOf(response);
            setRows((prev) => ({ ...prev, [section]: data?.rows || [] }));
            setLoaded((prev) => ({ ...prev, [section]: true }));
          }
        } catch (error) {
          // Error already logged by httpService
        }
      })();
    }
  }, [unitSaleState?.reportInvalidationTimestamp]);

  const params = () => ({
    branch_id: Number(branchId),
    start_date: startDate ? dayjs(startDate).format('YYYY-MM-DD') : '',
    end_date: endDate ? dayjs(endDate).format('YYYY-MM-DD') : '',
  });

  const load = async (which: Section) => {
    if (!branchId) {
      toast.error(t('reportUiB.selectBranch'));
      return;
    }

    setLoading(true);

    try {
      const response = await httpService.get(URL_FOR[which], { params: params() });

      if (!response?.data?.success) {
        toast.error(response?.data?.message || t('reportUiB.reportLoadFailed'));
        return;
      }

      const data = payloadOf(response);

      setRows((prev) => ({ ...prev, [which]: data?.rows || [] }));
      setLoaded((prev) => ({ ...prev, [which]: true }));
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || t('reportUiB.reportLoadFailed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    setButtonLoading(true);
    // Applying re-asks for the section on screen and marks the others stale, so
    // switching tabs after changing a filter cannot show yesterday's numbers.
    setLoaded({ summary: false, detail: false, untagged: false });
    await load(section);
    setButtonLoading(false);
    setFilterOpen(false);
  };

  const handleSection = (next: Section) => {
    setSection(next);

    if (!loaded[next] && branchId) {
      load(next);
    }
  };

  const handleReset = () => setFilterOpen(false);

  const { t } = useTranslation('common');
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Project Income Report'),
  });

  // The branch's saved Project Income paper, when it fits this tab; else the old print.
  const { printPaper, paper } = useSavedPaper('project_income', t('tabLabel.Project Income Report'));

  const current = rows[section];
  const hasData = current.length > 0;

  const totals = useMemo(() => {
    if (section === 'summary') {
      return {
        direct: current.reduce((s, r) => s + Number(r.direct_income || 0), 0),
        common: current.reduce((s, r) => s + Number(r.common_income || 0), 0),
        total: current.reduce((s, r) => s + Number(r.total_income || 0), 0),
        booked: current.reduce((s, r) => s + Number(r.booked || 0), 0),
        handover: current.reduce((s, r) => s + Number(r.handover_revenue || 0), 0),
        advance: current.reduce((s, r) => s + Number(r.advance_unearned || 0), 0),
      };
    }

    if (section === 'profit') {
      return {
        direct: 0,
        common: 0,
        total: 0,
        booked: 0,
        handover: 0,
        advance: 0,
        revenue: current.reduce((s, r) => s + Number(r.revenue || 0), 0),
        cost: current.reduce((s, r) => s + Number(r.cost || 0), 0),
        profit: current.reduce((s, r) => s + Number(r.profit || 0), 0),
      };
    }

    return {
      direct: 0,
      common: 0,
      total: current.reduce((s, r) => s + Number(r.amount || 0), 0),
      booked: 0,
      handover: 0,
      advance: 0,
    };
  }, [current, section]);

  /** Profit as a share of the price, one decimal; nothing when there is no price. */
  const margin = (profit: any, revenue: any) =>
    Number(revenue) > 0 ? `${((Number(profit) / Number(revenue)) * 100).toFixed(1)}%` : '-';

  const profitColumns = [
    { key: 'project_name', header: t('uiLabel.Project'), render: (row: any) => <div>{row.project_name}</div> },
    { key: 'building_name', header: t('uiLabel.Building'), render: (row: any) => <div>{row.building_name}</div> },
    {
      key: 'unit_no',
      header: t('unitProfit.unit'),
      render: (row: any) => <div>{row.unit_no}{row.parking_no ? ` + ${row.parking_no}` : ''}</div>,
    },
    { key: 'customer', header: t('unitProfit.customer'), render: (row: any) => <div className="whitespace-normal">{row.customer}</div> },
    {
      key: 'handover_date',
      header: t('unitProfit.handoverDate'),
      render: (row: any) => <div>{row.handover_date ? dayjs(row.handover_date).format(appDayjsFormat()) : ''}</div>,
    },
    { key: 'vr_no', header: t('uiLabel.Voucher'), render: (row: any) => <div>{row.vr_no}</div> },
    { key: 'revenue', header: t('unitProfit.revenue'), headerClass: 'text-right', cellClass: 'text-right', render: (row: any) => <div>{amount(row.revenue)}</div> },
    { key: 'cost', header: t('unitProfit.cost'), headerClass: 'text-right', cellClass: 'text-right', render: (row: any) => <div>{amount(row.cost)}</div> },
    { key: 'profit', header: t('unitProfit.profit'), headerClass: 'text-right', cellClass: 'text-right font-semibold', render: (row: any) => <div>{amount(row.profit)}</div> },
    { key: 'margin', header: t('unitProfit.margin'), headerClass: 'text-right', cellClass: 'text-right', render: (row: any) => <div>{margin(row.profit, row.revenue)}</div> },
  ];

  const summaryColumns = [
    {
      key: 'project_name',
      header: t('uiLabel.Project'),
      cellClass: 'w-72',
      render: (row: any) => <div className="whitespace-normal">{row.project_name}</div>,
    },
    // What was sold in the window -- the contract value, earned or not yet.
    {
      key: 'booked',
      header: t('projectIncome.booked'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40',
      render: (row: any) => <div>{amount(row.booked)}</div>,
    },
    {
      key: 'direct_income',
      header: t('uiLabel.Building'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40',
      render: (row: any) => <div>{amount(row.direct_income)}</div>,
    },
    {
      key: 'common_income',
      header: t('reportUiB.projectWide'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40',
      render: (row: any) => <div>{amount(row.common_income)}</div>,
    },
    {
      key: 'total_income',
      header: t('uiLabel.Total'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40 font-semibold',
      render: (row: any) => <div>{amount(row.total_income)}</div>,
    },
    // Of the total, what handovers recognised (a reversal nets it out).
    {
      key: 'handover_revenue',
      header: t('projectIncome.atHandover'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40',
      render: (row: any) => <div>{amount(row.handover_revenue)}</div>,
    },
    // Sold, price held in Advance, not handed over by the end date.
    {
      key: 'advance_unearned',
      header: t('projectIncome.advance'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40',
      render: (row: any) => <div>{amount(row.advance_unearned)}</div>,
    },
  ];

  const detailColumns = [
    {
      key: 'project_name',
      header: t('uiLabel.Project'),
      cellClass: 'w-52',
      render: (row: any) => <div className="whitespace-normal">{row.project_name}</div>,
    },
    {
      key: 'building_name',
      header: t('uiLabel.Building'),
      cellClass: 'w-52',
      // A row with no building is income the whole project earned, which is a
      // different thing from a missing name and has to read that way.
      render: (row: any) => (
        <div className="whitespace-normal">
          {row.building_name || (
            <span className="text-[rgb(var(--c-text-muted))]">{t('uiLabel.Whole project')}</span>
          )}
        </div>
      ),
    },
    {
      key: 'head_name',
      header: t('uiLabel.Head'),
      cellClass: 'w-64',
      render: (row: any) => <div className="whitespace-normal">{row.head_name}</div>,
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      headerClass: 'text-right',
      cellClass: 'text-right w-40 font-semibold',
      render: (row: any) => <div>{amount(row.amount)}</div>,
    },
  ];

  const untaggedColumns = [
    {
      key: 'vr_date',
      header: t('uiLabel.Date'),
      cellClass: 'w-32',
      render: (row: any) => <div>{row.vr_date ? dayjs(row.vr_date).format(appDayjsFormat()) : ''}</div>,
    },
    {
      key: 'vr_no',
      header: t('uiLabel.Voucher'),
      cellClass: 'w-36',
      render: (row: any) => <div>{row.vr_no}</div>,
    },
    {
      key: 'head_name',
      header: t('uiLabel.Head'),
      cellClass: 'w-64',
      render: (row: any) => <div className="whitespace-normal">{row.head_name}</div>,
    },
    {
      key: 'remarks',
      header: t('uiLabel.Remarks'),
      cellClass: 'w-80',
      render: (row: any) => <div className="whitespace-normal">{row.remarks}</div>,
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36',
      render: (row: any) => <div>{amount(row.amount)}</div>,
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      headerClass: 'text-center',
      cellClass: 'text-center w-20',
      // Opens the voucher on the income screen so a project can be given to it.
      // Only receipts raised there can be corrected this way; a unit sale
      // receipt will be refused by the API, which is the right answer -- it is
      // not this screen's voucher to edit.
      render: (row: any) => (
        <Button
          type="button"
          aria-label={`Tag voucher ${row.vr_no}`}
          title={t('uiLabel.Open this voucher and give it a project')}
          onClick={() =>
            navigate(`${routes.real_estate_project_income}?vr_no=${encodeURIComponent(row.vr_no)}`)
          }
          className={iconButtonQuiet('edit')}
        >
          <FiEdit2 className="mx-auto" />
        </Button>
      ),
    },
  ];

  const columns =
    section === 'summary'
      ? summaryColumns
      : section === 'detail'
        ? detailColumns
        : section === 'profit'
          ? profitColumns
          : untaggedColumns;

  const footerRows = !hasData
    ? undefined
    : section === 'summary'
      ? [
          [
            { label: t('uiLabel.Total'), className: 'text-left font-semibold' },
            { label: amount(totals.booked), className: 'text-right font-semibold' },
            { label: amount(totals.direct), className: 'text-right font-semibold' },
            { label: amount(totals.common), className: 'text-right font-semibold' },
            { label: amount(totals.total), className: 'text-right font-semibold' },
            { label: amount(totals.handover), className: 'text-right font-semibold' },
            { label: amount(totals.advance), className: 'text-right font-semibold' },
          ],
        ]
      : section === 'profit'
        ? [
            [
              { label: t('uiLabel.Total'), colSpan: 6, className: 'text-left font-semibold' },
              { label: amount((totals as any).revenue), className: 'text-right font-semibold' },
              { label: amount((totals as any).cost), className: 'text-right font-semibold' },
              { label: amount((totals as any).profit), className: 'text-right font-semibold' },
              { label: margin((totals as any).profit, (totals as any).revenue), className: 'text-right font-semibold' },
            ],
          ]
      : section === 'detail'
        ? [
            [
              { label: t('uiLabel.Total'), colSpan: 3, className: 'text-left font-semibold' },
              { label: amount(totals.total), className: 'text-right font-semibold' },
            ],
          ]
        : [
            [
              { label: t('uiLabel.Total'), colSpan: 4, className: 'text-left font-semibold' },
              { label: amount(totals.total), className: 'text-right font-semibold' },
              // The action column takes no total, but the row still has to
              // reach the end of the table.
              { label: '', className: '' },
            ],
          ];

  const active = SECTIONS.find((s) => s.key === section)!;

  const printStart = startDate ? dayjs(startDate).format(appDayjsFormat()) : '';
  const printEnd = endDate ? dayjs(endDate).format(appDayjsFormat()) : '';
  const onPrint = () =>
    printPaper({
      branchId,
      rowsPerPage: Number(perPage),
      fontSize: Number(fontSize),
      accept: (template) => layoutFitsSection(template, PROJECT_INCOME_SECTIONS[section]),
      fallback: handlePrint,
      build: () =>
        toProjectIncomeDocumentData(
          section,
          current,
          active.title,
          printStart || printEnd ? `${printStart} to ${printEnd}` : '',
          t('uiLabel.Whole project'),
          (raw) => formatAppDate(String(raw).slice(0, 10)) || String(raw),
        ),
    });

  return (
    <>
      <HelmetTitle title={t('tabLabel.Project Income Report')} />

      <div className="mx-auto space-y-2">
        <div className="py-3 pl-0 pr-1">
          <div className="flex flex-wrap items-end gap-3">
            <FilterMenuShell
              enabled={useFilterMenuEnabled}
              isOpen={filterOpen}
              onToggle={() => setFilterOpen((p) => !p)}
              menuWidthClassName="w-[min(92vw,340px)]"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                  {t('uiLabel.Select Branch')}
                </label>
                <BranchDropdown
                  branchDdl={dropdownData}
                  onChange={(e) => setBranchId(Number(e.target.value) || null)}
                  defaultValue={String(branchId ?? '')}
                  value={String(branchId ?? '')}
                  className="w-full p-2 text-sm font-medium"
                />
              </div>
              {/* The two dates are one cell, so a full line never splits them. */}
              <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                    {t('uiLabel.Start Date')}
                  </label>
                  <InputDatePicker
                    onRange={(from, to) => {
                      setStartDate(from);
                      setEndDate(to);
                    }}
   selectedDate={startDate}
   setSelectedDate={setStartDate}
   setCurrentDate={setStartDate}
   className="w-full text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                    {t('uiLabel.End Date')}
                  </label>
                  <InputDatePicker
   selectedDate={endDate}
   setSelectedDate={setEndDate}
   setCurrentDate={setEndDate}
   className="w-full text-sm font-medium"
                  />
                </div>
              </div>
            </FilterMenuShell>

            {/* Apply and Reset share a line on a phone; the print settings and
                Print the next. A grid held them to one row and scrolled. */}
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2 max-sm:w-full">
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
              <ButtonLoading
                label={t('uiLabel.Apply')}
                onClick={handleApply}
                buttonLoading={buttonLoading}
                className="px-6"
                icon={<FiCheckSquare />}
              />
              <ButtonLoading
                label={t('uiLabel.Reset')}
                onClick={handleReset}
                buttonLoading={false}
                className="px-4"
                icon={<FiRotateCcw />}
              />
              </div>
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
              <PrintRowsInput
   type="number"
   label=""
   placeholder={t('uiLabel.Rows')}
   className="w-20! text-center"
   value={perPage}
   onChange={(e) => setPerPage(Number(e.target.value) || 0)}
              />
              <PrintFontInput
   type="number"
   label=""
   placeholder={t('uiLabel.Font')}
   className="w-20! text-center"
   value={fontSize}
   onChange={(e) => setFontSize(Number(e.target.value) || 12)}
              />
              <PrintButton label={t('uiLabel.Print')} onClick={onPrint} className="px-6" disabled={!hasData} />
              </div>
            </div>
          </div>
        </div>

        <div className="keep-size flex flex-wrap gap-2 px-1 max-sm:[&>button]:flex-auto">
          {SECTIONS.map((s) => (
            <Button
              key={s.key}
              type="button"
              onClick={() => handleSection(s.key)}
              className={tabPill(section === s.key)}
            >
              <TabLabel>{s.title}</TabLabel>
              {s.key === 'untagged' && rows.untagged.length > 0 ? (
                <span className="ml-2 rounded-full bg-slate-600 px-2 py-0.5 text-xs text-white">
                  {rows.untagged.length}
                </span>
              ) : null}
            </Button>
          ))}
        </div>

        <p className="px-1 text-sm text-[rgb(var(--c-text-muted))]">{active.blurb}</p>
        {section === 'summary' && (
          <p className="px-1 text-sm text-[rgb(var(--c-text-muted))]">{t('projectIncome.columnsHint')}</p>
        )}

        {loading ? (
          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
            <Loader />
          </div>
        ) : null}

        {!loading && !hasData ? (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
              {loaded[section] ? t('reportUiB.nothingToShow') : t('reportUiB.noReportLoaded')}
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">
              {loaded[section]
                ? section === 'untagged'
                  ? t('reportUiB.incomeAllTagged')
                  : t('reportUiB.incomeNoneTagged')
                : t('reportUiB.selectBranchDatesApply')}
            </p>
          </div>
        ) : null}

        {!loading && hasData ? (
          <div className="space-y-3 px-1 py-2" style={{ fontSize: `${fontSize}px` }}>
            <Table
              columns={columns}
              data={current}
              perPage={perPage}
              footerRows={footerRows}
              noDataMessage={t('uiLabel.No data found')}
            />
          </div>
        ) : null}
      </div>

      <div className="hidden">
        <ProjectIncomeReportPrint
          ref={printRef}
          title={active.title}
          section={section}
          rows={current}
          totals={totals}
          labels={{ booked: t('projectIncome.booked'), atHandover: t('projectIncome.atHandover'), advance: t('projectIncome.advance'), unit: t('unitProfit.unit'), customer: t('unitProfit.customer'), handoverDate: t('unitProfit.handoverDate'), revenue: t('unitProfit.revenue'), cost: t('unitProfit.cost'), profit: t('unitProfit.profit'), margin: t('unitProfit.margin') }}
          startDate={printStart}
          endDate={printEnd}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
        />
      </div>
      {paper}
    </>
  );
};

export default ProjectIncomeReport;
