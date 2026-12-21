import { useEffect, useMemo, useRef, useState } from 'react';
import { tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from 'react-to-print';
import { useNavigate } from 'react-router-dom';
import { FiAlertTriangle, FiCheckSquare, FiEdit2, FiLock, FiRotateCcw } from 'react-icons/fi';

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
  API_REPORT_PROJECT_BUILDING_DETAIL_URL,
  API_REPORT_PROJECT_SUMMARY_URL,
  API_REPORT_PROJECT_UNTAGGED_URL,
} from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import ProjectCostReportPrint from './ProjectCostReportPrint';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import {
  PROJECT_COST_SECTIONS,
  layoutFitsSection,
  toProjectCostDocumentData,
} from '../../../utils/print-designer/papers/projectReportPapers';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';

type Section = 'summary' | 'building' | 'untagged';

const SECTIONS: { key: Section; title: string; blurb: string }[] = [
  {
    key: 'summary',
    get title() {
      return i18n.t('tabLabel.Project Summary');
    },
    get blurb() { return i18n.t('reportUiB.costSummaryBlurb'); },
  },
  {
    key: 'building',
    get title() {
      return i18n.t('reportUiB.buildingDetail');
    },
    get blurb() { return i18n.t('reportUiB.costBuildingBlurb'); },
  },
  {
    key: 'untagged',
    get title() {
      return i18n.t('reportUiB.expensesWithoutProject');
    },
    get blurb() { return i18n.t('reportUiB.costUntaggedBlurb'); },
  },
];

const URL_FOR: Record<Section, string> = {
  summary: API_REPORT_PROJECT_SUMMARY_URL,
  building: API_REPORT_PROJECT_BUILDING_DETAIL_URL,
  untagged: API_REPORT_PROJECT_UNTAGGED_URL,
};

/** foundData() double-wraps, so the payload sits at data.data.data. */
const payloadOf = (response: any) => response?.data?.data?.data;

const amount = (value: any) => (Number(value) === 0 ? '0.00' : thousandSeparator(Number(value)));

/**
 * What each project and each building has cost.
 *
 * Three reports on one screen because they answer one question between them and
 * share a branch and a date range. Reading them apart is what lets a project
 * look cheap: the summary is only true to the extent that expenses were tagged,
 * and the third tab is the count of what was not.
 */
const ProjectCostReport = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const [section, setSection] = useState<Section>('summary');
  const [rows, setRows] = useState<Record<Section, any[]>>({
    summary: [],
    building: [],
    untagged: [],
  });
  const [integrity, setIntegrity] = useState<any[]>([]);
  const [loaded, setLoaded] = useState<Record<Section, boolean>>({
    summary: false,
    building: false,
    untagged: false,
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

      // Only the two cost reports carry it; the untagged one has no tags to
      // find fault with.
      if (data?.integrity) {
        setIntegrity(data.integrity);
      }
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
    setLoaded({ summary: false, building: false, untagged: false });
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

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('reportUiB.projectCostReport'),
  });

  // The branch's saved Project Cost paper, when it fits this tab; else the old print.
  const { printPaper, paper } = useSavedPaper('project_cost', t('reportUiB.projectCostReport'));

  const current = rows[section];
  const hasData = current.length > 0;

  const totals = useMemo(() => {
    if (section === 'summary') {
      return {
        direct: current.reduce((s, r) => s + Number(r.direct_cost || 0), 0),
        allocated: current.reduce((s, r) => s + Number(r.common_cost || 0), 0),
        total: current.reduce((s, r) => s + Number(r.total_cost || 0), 0),
      };
    }

    if (section === 'building') {
      return {
        direct: current.reduce((s, r) => s + Number(r.direct_cost || 0), 0),
        allocated: current.reduce((s, r) => s + Number(r.allocated_cost || 0), 0),
        total: current.reduce((s, r) => s + Number(r.total_cost || 0), 0),
      };
    }

    return {
      direct: 0,
      allocated: 0,
      total: current.reduce((s, r) => s + Number(r.amount || 0), 0),
    };
  }, [current, section]);

  const summaryColumns = [
    {
      key: 'project_name',
      header: t('uiLabel.Project'),
      cellClass: 'w-64',
      render: (row: any) => <div className="whitespace-normal">{row.project_name}</div>,
    },
    {
      key: 'total_sqft',
      header: t('reportUiB.areaSqft'),
      headerClass: 'text-right',
      cellClass: 'text-right w-32',
      render: (row: any) => (
        <div>{Number(row.total_sqft) > 0 ? amount(row.total_sqft) : 'not recorded'}</div>
      ),
    },
    {
      key: 'direct_cost',
      header: t('reportUiB.direct'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36',
      render: (row: any) => <div>{amount(row.direct_cost)}</div>,
    },
    {
      key: 'common_cost',
      header: t('reportUiB.projectWide'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36',
      render: (row: any) => <div>{amount(row.common_cost)}</div>,
    },
    {
      key: 'total_cost',
      header: t('uiLabel.Total'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36 font-semibold',
      render: (row: any) => <div>{amount(row.total_cost)}</div>,
    },
    {
      key: 'cost_per_sqft',
      header: t('reportUiB.perSqft'),
      headerClass: 'text-right',
      cellClass: 'text-right w-28',
      // Zero cost and no area recorded are different answers, and
      // thousandSeparator renders both as a dash.
      render: (row: any) => (
        <div>{row.cost_per_sqft === null ? 'no area' : amount(row.cost_per_sqft)}</div>
      ),
    },
  ];

  const buildingColumns = [
    {
      key: 'project_name',
      header: t('uiLabel.Project'),
      cellClass: 'w-44',
      render: (row: any) => <div className="whitespace-normal">{row.project_name}</div>,
    },
    {
      key: 'building_name',
      header: t('uiLabel.Building'),
      cellClass: 'w-52',
      render: (row: any) => (
        <div className="whitespace-normal">
          {row.building_name}
          {Number(row.building_sqft) > 0 ? (
            <span className="block text-xs text-[rgb(var(--c-text-muted))]">
              {amount(row.building_sqft)} sqft · {row.sqft_pct}%
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'head',
      header: t('uiLabel.Head'),
      cellClass: 'w-64',
      render: (row: any) => <div className="whitespace-normal">{row.head}</div>,
    },
    {
      key: 'direct_cost',
      header: t('reportUiB.direct'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36',
      render: (row: any) => <div>{amount(row.direct_cost)}</div>,
    },
    {
      key: 'allocated_cost',
      header: t('uiLabel.Allocated'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36',
      render: (row: any) => <div>{amount(row.allocated_cost)}</div>,
    },
    {
      key: 'total_cost',
      header: t('uiLabel.Total'),
      headerClass: 'text-right',
      cellClass: 'text-right w-36 font-semibold',
      render: (row: any) => <div>{amount(row.total_cost)}</div>,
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
      key: 'head',
      header: t('uiLabel.Head'),
      cellClass: 'w-64',
      render: (row: any) => <div className="whitespace-normal">{row.head}</div>,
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
      // The point of this report is to empty it, so the row carries the way to
      // do that: open the voucher on the expense screen and give it a project.
      // An approved voucher cannot be opened at all, so it gets a lock instead
      // of a button that would only lead to a refusal.
      render: (row: any) =>
        Number(row.is_approved) === 1 ? (
          <span
            title={t('reportUiB.approvedVoucherCannotTag')}
            className="cursor-help text-amber-600 dark:text-amber-400"
          >
            <FiLock className="mx-auto" />
            <span className="sr-only">{t('uiLabel.Approved — locked for editing')}</span>
          </span>
        ) : (
          <Button
            type="button"
            aria-label={`Tag voucher ${row.vr_no}`}
            title={t('uiLabel.Open this voucher and give it a project')}
            onClick={() =>
              navigate(
                `${routes.real_estate_project_expense}?vr_no=${encodeURIComponent(row.vr_no)}`,
              )
            }
            className={iconButtonQuiet('edit')}
          >
            <FiEdit2 className="mx-auto" />
          </Button>
        ),
    },
  ];

  const columns =
    section === 'summary' ? summaryColumns : section === 'building' ? buildingColumns : untaggedColumns;

  const footerRows =
    hasData && section !== 'untagged'
      ? [
          [
            { label: t('uiLabel.Total'), colSpan: section === 'summary' ? 2 : 3, className: 'text-left font-semibold' },
            { label: amount(totals.direct), className: 'text-right font-semibold' },
            { label: amount(totals.allocated), className: 'text-right font-semibold' },
            { label: amount(totals.total), className: 'text-right font-semibold' },
            ...(section === 'summary' ? [{ label: '', className: '' }] : []),
          ],
        ]
      : hasData
        ? [
            [
              { label: t('uiLabel.Total'), colSpan: 4, className: 'text-left font-semibold' },
              { label: amount(totals.total), className: 'text-right font-semibold' },
              // The action column takes no total, but the row still has to
              // reach the end of the table.
              { label: '', className: '' },
            ],
          ]
        : undefined;

  const active = SECTIONS.find((s) => s.key === section)!;

  const printStart = startDate ? dayjs(startDate).format(appDayjsFormat()) : '';
  const printEnd = endDate ? dayjs(endDate).format(appDayjsFormat()) : '';
  const onPrint = () =>
    printPaper({
      branchId,
      rowsPerPage: Number(perPage),
      fontSize: Number(fontSize),
      accept: (template) => layoutFitsSection(template, PROJECT_COST_SECTIONS[section]),
      fallback: handlePrint,
      build: () =>
        toProjectCostDocumentData(section, current, active.title, printStart || printEnd ? `${printStart} to ${printEnd}` : ''),
    });

  return (
    <>
      <HelmetTitle title={t('tabLabel.Project Cost')} />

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

        {/* Three reports, one question. Kept together because reading the
            summary without the third tab is how a project comes to look
            cheaper than it was. */}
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
                <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">
                  {rows.untagged.length}
                </span>
              ) : null}
            </Button>
          ))}
        </div>

        <p className="px-1 text-sm text-[rgb(var(--c-text-muted))]">{active.blurb}</p>

        {integrity.length > 0 ? (
          // A summary line only; the list opens on click.
          <details className="group mx-1 rounded-sm border border-amber-400 bg-amber-50 px-4 py-3 dark:border-amber-600 dark:bg-amber-950">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-amber-800 dark:text-amber-200">
              <FiAlertTriangle />
              {integrity.length} recorded cost{integrity.length > 1 ? 's' : ''} the reports above cannot
              show
              <span className="ml-auto text-xs font-normal underline group-open:hidden">Show details</span>
              <span className="ml-auto hidden text-xs font-normal underline group-open:inline">Hide details</span>
            </summary>
            <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
              This money was tagged to a project, then the project or building it named was deleted or
              moved. It is missing from every figure on this page.
            </p>
            <ul className="mt-2 max-h-72 space-y-1 overflow-auto text-sm text-amber-900 dark:text-amber-100">
              {integrity.map((p: any) => (
                <li key={p.detail_id}>
                  {p.vr_no} · {p.head} · {amount(p.amount)} — {p.problem}
                </li>
              ))}
            </ul>
          </details>
        ) : null}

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
                  ? t('reportUiB.costAllTagged')
                  : t('reportUiB.costNoneTagged')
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
        <ProjectCostReportPrint
          ref={printRef}
          title={active.title}
          section={section}
          rows={current}
          totals={totals}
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

export default ProjectCostReport;
