import { useEffect, useMemo, useRef, useState } from "react";
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from "react-to-print";
import { FiCheckSquare, FiFilter, FiRotateCcw } from "react-icons/fi";

import {
  ButtonLoading,
  PrintButton,
} from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import FilterMenuShell from "../../../utils/components/FilterMenuShell";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { clearBalanceSheetState, fetchBalanceSheet } from "./balanceSheetSlice";
import httpService from "../../../services/httpService";
import { API_REPORT_TRIAL_BALANCE_WRITE_OFF_URL } from "../../../services/apiRoutes";
import BalanceSheetPrint, { toBalanceSheetDocumentData } from "./BalanceSheetPrint";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import BalanceSheetStatement from "./BalanceSheetStatement";
import ReportNotes, { NoteRef } from "../../../utils/utils-functions/ReportNotes";
import { buildBalanceSheetNotes } from "./balanceSheetNotes";
import {
  buildSheetLines,
  ColumnTotals,
  formatAmount,
  ReportGroup,
  ReportSection,
  SheetLine,
  SheetSide,
  toNum,
} from "./sheetLines";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { formatDate } from "../../../utils/utils-functions/formatDate";
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { useLanguage } from '../../../../i18n/useLanguage';
import { localizeReport, displayName } from '../../../../i18n/displayName';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import { rl } from '../../../../i18n/reportLabel';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

/**
 * Two ways to lay the one sheet out. The statement is the one that leaves the
 * building -- sections, indents and ruled totals, two columns. The worksheet
 * is the accountant's: Opening, Movement and Closing, each split Dr and Cr,
 * which is what a difference gets hunted down on. Both draw the same lines,
 * so switching is instant and the two can never show different totals.
 */
type SheetView = "statement" | "worksheet";

const SHEET_VIEWS: { id: SheetView; name: string }[] = [
  { id: "statement", name: "Statement" },
  { id: "worksheet", name: "Worksheet" },
];

const sumReportColumns = (groups: ReportGroup[]): ColumnTotals => ({
  opening: groups.reduce((sum, group) => sum + toNum(group.opening), 0),
  movement: groups.reduce((sum, group) => sum + toNum(group.movement), 0),
  closing: groups.reduce((sum, group) => sum + toNum(group.closing || group.total), 0),
});

/**
 * The Difference card's own figure, always at two decimals.
 *
 * ⚠️ NOT formatAmount, and not thousandSeparator either. A column sum is a
 * float64: two sides holding identical money added up in a different order come
 * out -0.0000000037 apart. thousandSeparator collapses anything that rounds to
 * zero to "-", and formatAmount brackets it because the sign bit is negative,
 * so a sheet that balanced printed "(-)" -- a difference in brackets where there
 * was none. Padding of 0.00 is the point here: the figure this card carries is
 * what the reader checks the sheet against, and it has to say nought rather than
 * go quiet.
 */
const formatDifferenceAmount = (amount: number) => {
  const rounded = Math.round(amount * 100) / 100;
  const formatted = Math.abs(rounded).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return rounded < 0 ? `(${formatted})` : formatted;
};

const BalanceSheet = (user: any) => {
  const dispatch = useDispatch();
  const { t } = useTranslation();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const balanceSheetState: any = useSelector((state: any) => state.balanceSheet);
  const settings: any = useSelector((state: any) => state.settings);
  const { code: languageCode } = useLanguage();
  const digitsRef = useRef<HTMLDivElement>(null);
  // Bangla digits too when the screen is in Bangla.
  useLocalDigits(digitsRef, languageCode !== 'en');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sheetView, setSheetView] = useState<SheetView>("statement");
  const [selectedGroup, setSelectedGroup] = useState<{
    title: string;
    group: ReportGroup;
  } | null>(null);
  /**
   * Note 9's two figures and the scope they were read over. `amount` is the
   * write-off and `received` the goods taken in without a purchase; each is
   * null while its read is in flight or when it could not be read -- null
   * writes no note and is never treated as a confirmed zero. `key` is the
   * branch and period both amounts belong to, so they can only be shown against
   * the sheet they were read for. One key for both, because one request read
   * both and neither may land on a sheet the other does not belong to.
   */
  const [writeOff, setWriteOff] = useState<{
    key: string;
    amount: number | null;
    received: number | null;
    loading: boolean;
  }>({ key: "", amount: null, received: null, loading: false });
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

  // The dates the screen opens on: 1 January of the working date's year, to
  // the working date. Reset puts them back here too.
  const applyDefaultDates = (trxDate?: string) => {
    if (!trxDate) return;
    try {
      const [day, month, year] = trxDate
        .split("/")
        .map((str: string) => Number(str.trim()));

      if (!year || year < 1900 || year > 2100) return;

      setStartDate(new Date(year, 0, 1));
      setEndDate(new Date(year, month - 1, day));
    } catch (error) {
      console.warn("Failed to parse transactionDate:", trxDate, error);
    }
  };

  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;
    if (!protectedData) return;

    const { data: ddl, transactionDate: trxDate } = protectedData;

    if (ddl) {
      setDropdownData(ddl);
    }

    applyDefaultDates(trxDate);
  }, [
    branchDdlData?.protectedData?.data,
    branchDdlData?.protectedData?.transactionDate,
  ]);

  const apiData = useMemo(() => {
    const raw = balanceSheetState?.data;

    const data = raw?.data?.data?.assets
      ? raw.data.data
      : raw?.data?.assets
        ? raw.data
        : raw?.assets
          ? raw
          : null;

    // Head names in Bangla when the screen is in Bangla.
    return localizeReport(data, languageCode);
  }, [balanceSheetState?.data, languageCode]);

  /**
   * The sectioned shape, where the server sends one.
   *
   * ⚠️ Falls back to the flat arrays below, so a screen pointed at a server
   * that has not been updated still draws a balance sheet rather than an empty
   * page — the old one, without the Current/Fixed split.
   */
  const sections = useMemo(
    () => ({
      assets: (apiData?.sections?.assets ?? []) as ReportSection[],
      liabilities: (apiData?.sections?.liabilities ?? []) as ReportSection[],
      equity: (apiData?.sections?.equity ?? []) as ReportSection[],
    }),
    [apiData?.sections],
  );

  const hasSections =
    sections.assets.length > 0 || sections.liabilities.length > 0 || sections.equity.length > 0;

  const assets: ReportGroup[] = Array.isArray(apiData?.assets) ? apiData.assets : [];
  const liabilities: ReportGroup[] = Array.isArray(apiData?.liabilities)
    ? apiData.liabilities
    : [];
  const rawEquity: ReportGroup[] = Array.isArray(apiData?.equity) ? apiData.equity : [];

  /**
   * ⚠️ THE EQUITY SIDE IS SHOWN AS THE SERVER SENDS IT, AND NOTHING IS ADDED TO
   * IT. This used to add the opening Difference to equity as a Net Profit group
   * (or fold it into the one already there), which made the Difference card
   * read 0.00 on a sheet that did not balance. A Difference is the one figure a
   * reader checks the sheet against; padding it away is worse than showing it,
   * and the padding also moved the Closing column, which is the column the
   * statement view prints.
   *
   * The server no longer produces that difference -- its profit line is the
   * ledger's own leftover, so all three columns balance on any date range --
   * and where a difference does appear it is real: a voucher whose debits do
   * not equal its credits, or a head the chart cannot place. Both are listed on
   * VR Settings → Report Mismatch, and the Difference card and its debug panel
   * below say so.
   */
  const equity: ReportGroup[] = rawEquity;

  const totals = useMemo(() => {
    const assetsColumns = sumReportColumns(assets);
    const liabilitiesColumns = sumReportColumns(liabilities);
    const equityColumns = sumReportColumns(equity);
    const liabilitiesAndEquityColumns = {
      opening: liabilitiesColumns.opening + equityColumns.opening,
      movement: liabilitiesColumns.movement + equityColumns.movement,
      closing: liabilitiesColumns.closing + equityColumns.closing,
    };
    const differenceColumns = {
      opening: assetsColumns.opening - liabilitiesAndEquityColumns.opening,
      movement: assetsColumns.movement - liabilitiesAndEquityColumns.movement,
      closing: assetsColumns.closing - liabilitiesAndEquityColumns.closing,
    };

    return {
      assets: assetsColumns.closing,
      liabilities: liabilitiesColumns.closing,
      equity: equityColumns.closing,
      liabilitiesAndEquity: liabilitiesAndEquityColumns.closing,
      difference: differenceColumns.closing,
      assetsColumns,
      liabilitiesColumns,
      equityColumns,
      differenceColumns,
    };
  }, [assets, equity, liabilities]);

  const hasReportData =
    assets.length > 0 || liabilities.length > 0 || equity.length > 0;
  const hasBalanceSheetResponse = Boolean(apiData);

  const netProfitDebug = useMemo(() => {
    const filters = apiData?.debug?.filters || {};
    const profitLoss = apiData?.debug?.profit_loss || {};
    const openingProfitLoss = apiData?.debug?.opening_profit_loss || {};
    const netProfit = apiData?.debug?.net_profit || {};
    const stock = apiData?.debug?.stock || {};

    return {
      filters: {
        branchId: toNum(filters.branch_id || apiData?.branch_id || branchId),
        startDate:
          filters.start_date ||
          apiData?.report_date?.start_date ||
          (startDate ? dayjs(startDate).format("YYYY-MM-DD") : ""),
        endDate:
          filters.end_date ||
          apiData?.report_date?.end_date ||
          (endDate ? dayjs(endDate).format("YYYY-MM-DD") : ""),
      },
      hasApiDebug: Boolean(apiData?.debug),
      netProfit: {
        opening: toNum(netProfit.opening),
        movement: toNum(netProfit.movement),
        closing: toNum(netProfit.closing),
      },
      openingProfitLoss: {
        periodStart: openingProfitLoss.period_start || "",
        periodEnd: openingProfitLoss.period_end || "",
        netProfitLoss: toNum(openingProfitLoss.net_profit_loss),
      },
      stock: {
        opening: toNum(stock.opening),
        movement: toNum(stock.movement),
        closing: toNum(stock.closing),
      },
      profitLoss: {
        openingStock: toNum(profitLoss.opening_stock),
        closingStock: toNum(profitLoss.closing_stock),
        netPurchase: toNum(profitLoss.net_purchase),
        netSales: toNum(profitLoss.net_sales),
        grossProfitLoss: toNum(profitLoss.gross_profit_loss),
        otherIncome: toNum(profitLoss.other_income),
        expense: toNum(profitLoss.expense),
        netProfitLoss: toNum(profitLoss.net_profit_loss),
        formula: profitLoss.formula || "",
      },
    };
  }, [apiData, branchId, endDate, startDate]);

  /**
   * The branch and period the sheet's own current-period result was worked out
   * over — read off the report's debug filters, not the date pickers. The
   * pickers can show a period the applied report does not use, and note 9's
   * figure has to be read over the same branch and dates as the result it
   * explains.
   */
  const currentScope = useMemo(
    () => ({
      branchId: toNum(netProfitDebug.filters.branchId),
      startDate: netProfitDebug.filters.startDate,
      endDate: netProfitDebug.filters.endDate,
    }),
    [
      netProfitDebug.filters.branchId,
      netProfitDebug.filters.startDate,
      netProfitDebug.filters.endDate,
    ],
  );

  const currentScopeKey = `${currentScope.branchId}|${currentScope.startDate}|${currentScope.endDate}`;
  const writeOffScopeReady = Boolean(
    currentScope.branchId && currentScope.startDate && currentScope.endDate,
  );

  /**
   * Note 9's figure: the write-offs of the same period at cost, read from the
   * existing read-only endpoint the Trial Balance already uses.
   *
   * ⚠️ A FAILURE IS NOT A ZERO. A read that fails leaves the amount null, so the
   * note is simply left out; the sheet keeps its own figures and is not failed
   * or cleared, and a print is not held back by a read that will not come.
   *
   * ⚠️ THE AMOUNT BELONGS TO ONE REPORT. The request is abandoned the moment the
   * displayed sheet's scope changes, so an older response cannot land on newer
   * filters; and the figure is trusted only while its own scope key still
   * matches the sheet on screen.
   */
  useEffect(() => {
    if (!hasBalanceSheetResponse || !writeOffScopeReady) {
      setWriteOff({ key: "", amount: null, received: null, loading: false });
      return;
    }

    let cancelled = false;
    setWriteOff({ key: currentScopeKey, amount: null, received: null, loading: true });

    (async () => {
      try {
        const res = await httpService.get(API_REPORT_TRIAL_BALANCE_WRITE_OFF_URL, {
          params: {
            branch_id: currentScope.branchId,
            start_date: currentScope.startDate,
            end_date: currentScope.endDate,
          },
        });

        if (cancelled) return;
        setWriteOff({
          key: currentScopeKey,
          amount: Number(res?.data?.data?.data?.product_out) || 0,
          received: Number(res?.data?.data?.data?.product_in) || 0,
          loading: false,
        });
      } catch {
        if (cancelled) return;
        setWriteOff({ key: currentScopeKey, amount: null, received: null, loading: false });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentScope, currentScopeKey, hasBalanceSheetResponse, writeOffScopeReady]);

  /**
   * The figure as it stands for the sheet on screen: null unless it belongs to
   * exactly this scope. Null writes no note.
   */
  const writeOffAmount = writeOff.key === currentScopeKey ? writeOff.amount : null;
  /** The receipts of the same scope, on the same terms. Never netted against it. */
  const stockInAmount = writeOff.key === currentScopeKey ? writeOff.received : null;

  /**
   * True while note 9's figure for the sheet on screen is still unknown — the
   * read is in flight, or has not run for this scope yet. The sheet is not
   * printed in that state, so a printed report never loses the note to a read
   * that was still running.
   */
  const writeOffPending =
    hasReportData && writeOffScopeReady && (writeOff.loading || writeOff.key !== currentScopeKey);

  // Built once, here, and handed to whichever view is showing. It needs the
  // stock figures because the Closing Stock row carries the stock-movement
  // note's number, and that note exists only in a period that moved stock.
  const sheetLines = useMemo(
    () =>
      buildSheetLines({
        assets,
        liabilities,
        equity,
        sections,
        hasSections,
        totals,
        productOut: writeOffAmount,
        productIn: stockInAmount,
      }),
    [assets, equity, hasSections, liabilities, sections, totals, writeOffAmount, stockInAmount],
  );

  // The notes are built from the same sections the sheet is drawn from, so a
  // note's amount is the row above it and never a figure of its own. Note 9 is
  // added only when the period's figures were read and one of them is above
  // zero -- a period that only took stock in has the note too.
  const balanceSheetNotes = useMemo(
    () =>
      buildBalanceSheetNotes(sections, {
        asOn: apiData?.report_date?.as_on_date
          ? dayjs(apiData.report_date.as_on_date).format(appDayjsFormat())
          : endDate
            ? dayjs(endDate).format(appDayjsFormat())
            : undefined,
        productOut: writeOffAmount,
        productIn: stockInAmount,
      }),
    [sections, apiData?.report_date?.as_on_date, endDate, writeOffAmount, stockInAmount],
  );

  const showDifferenceDebug = useMemo(() => {
    return (
      Math.abs(totals.difference) > 0.009 ||
      Math.abs(totals.differenceColumns.opening) > 0.009 ||
      Math.abs(totals.differenceColumns.movement) > 0.009 ||
      Math.abs(totals.differenceColumns.closing) > 0.009
    );
  }, [totals]);

  const branchName = useMemo(() => {
    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );
    return selected ? displayName(selected, 'name', languageCode) : t('reportUiA.balanceSheet.selectedBranch');
  }, [dropdownData, branchId, languageCode, t]);

  const appliedBranchName = useMemo(() => {
    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(netProfitDebug.filters.branchId),
    );
    return selected ? displayName(selected, 'name', languageCode) : branchName;
  }, [branchName, dropdownData, netProfitDebug.filters.branchId, languageCode]);

  const reportDates = useMemo(() => {
    return {
      start:
        apiData?.report_date?.start_date ||
        (startDate ? dayjs(startDate).format("YYYY-MM-DD") : ""),
      end:
        apiData?.report_date?.end_date ||
        (endDate ? dayjs(endDate).format("YYYY-MM-DD") : ""),
      asOn:
        apiData?.report_date?.as_on_date ||
        (endDate ? dayjs(endDate).format("YYYY-MM-DD") : ""),
    };
  }, [apiData, startDate, endDate]);

  const handleBranchChange = (e: any) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  const handleActionButtonClick = async () => {
    if (!branchId) return void toast.info(t('reportUiA.balanceSheet.selectBranch'));
    if (!startDate || !endDate) return void toast.info(t('reportUiA.balanceSheet.selectDates'));

    setButtonLoading(true);

    const balanceSheetAction = await dispatch(
      fetchBalanceSheet({
        branchId: Number(branchId),
        startDate: dayjs(startDate).format("YYYY-MM-DD"),
        endDate: dayjs(endDate).format("YYYY-MM-DD"),
      }) as any,
    );

    setButtonLoading(false);

    if (balanceSheetAction?.meta?.requestStatus !== "fulfilled") {
      const payload = balanceSheetAction?.payload;
      toast.error(
        typeof payload === "string" && payload
          ? payload
          : payload?.message || t('reportUiA.balanceSheet.loadFailed'),
      );
      return;
    }

    setFilterOpen(false);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: rl("Balance Sheet"),
  });

  // The branch's own layout from Paper Layout, when one is saved; none = the old print above.
  const designed = useDesignedPrint('balance_sheet', rl("Balance Sheet"));
  const printDesigned = () => designed.print(toBalanceSheetDocumentData({ view: sheetView, branchName, startDate: reportDates.start ? dayjs(reportDates.start).format(appDayjsFormat()) : "-", endDate: reportDates.end ? dayjs(reportDates.end).format(appDayjsFormat()) : "-", assets: assets.map(normalizeGroup), liabilities: liabilities.map(normalizeGroup), equity: equity.map(normalizeGroup), sections, totals, productOut: writeOffAmount, productIn: stockInAmount }), () => handlePrint(), { rowsPerPage: Number(perPage), fontSize: Number(fontSize) });

  // Back to what the screen opens with: own branch, the working year to the
  // working date, the statement view, and the print settings' starting values.
  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    applyDefaultDates(branchDdlData?.protectedData?.transactionDate);
    setSheetView("statement");
    setPerPage(0);
    setFontSize(12);
    setSelectedGroup(null);
    dispatch(clearBalanceSheetState());
    setFilterOpen(false);
  };

  return (
    <div ref={digitsRef} className="contents">
      <HelmetTitle title={rl("Balance Sheet")} />
      <div className="mx-auto space-y-2 ">
        {/* `@container`: the filter row follows the panel's own width, not the
            screen's -- inside the tab page the panel is far narrower than the
            viewport, and keyed to the screen Report Type wrapped alone with the
            buttons pushed to a line of their own. */}
        <div className="@container pl-0 pr-1 py-3">
          <div className="flex flex-wrap items-end gap-3">
            <FilterMenuShell
              enabled={useFilterMenuEnabled}
              isOpen={filterOpen}
              onToggle={() => setFilterOpen((prev) => !prev)}
              menuWidthClassName="w-[min(92vw,340px)]"
              inlineClassName="grid w-full grid-cols-1 items-end gap-3 @xl:grid-cols-2 @3xl:grid-cols-3 @7xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {rl("Select Branch")}
                </label>
                <BranchDropdown
                  branchDdl={dropdownData}
                  onChange={handleBranchChange}
                  defaultValue={branchId ? String(branchId) : ""}
                  value={branchId ? String(branchId) : ""}
                  className="px-3"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {rl("Start Date")}
                </label>
                <InputDatePicker
                  selectedDate={startDate}
                  setSelectedDate={setStartDate}
                  setCurrentDate={setStartDate}
                  className="w-full "
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {rl("End Date")}
                </label>
                <InputDatePicker
                  selectedDate={endDate}
                  setSelectedDate={setEndDate}
                  setCurrentDate={setEndDate}
                  className="w-full "
                />
              </div>

              {/* Switches the layout of what Apply already fetched -- no
                  reload, and the print follows whichever is showing. */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {rl("Report Type")}
                </label>
                <DropdownCommon
                  id="bs-sheet-view"
                  name="bs-sheet-view"
                  className=""
                  value={sheetView}
                  data={SHEET_VIEWS.map((view) => ({ ...view, name: rl(view.name) }))}
                  onChange={(e: any) => setSheetView(e.target.value as SheetView)}
                />
              </div>

              <div className={`flex gap-2 pt-1 ${useFilterMenuEnabled ? "justify-end md:col-span-2 xl:col-span-4" : "hidden"}`}>
                <ButtonLoading
                  label={t('uiLabel.Apply')}
                  onClick={handleActionButtonClick}
                  buttonLoading={buttonLoading}
                  className="px-6"
                  icon={<FiCheckSquare />}
                />
                <ButtonLoading
                  label={t('uiLabel.Reset')}
                  onClick={handleResetFilters}
                  buttonLoading={false}
                  className="px-4"
                  icon={<FiRotateCcw />}
                />
              </div>
              {/* Apply/Print sit in the grid. The two groups need about 500px
                  together, so the cell is sized by the panel's width:
                  - two columns (@xl): a full row of its own under the fields;
                  - three columns (@3xl, 768px+): beside Report Type, spanning the
                    two cells it leaves, which are wide enough from there on;
                  - very wide (@7xl): the fifth column of a single row.
                  Each group stays on one line; only on a phone, narrower than
                  both together, does Print drop under Apply. */}
              {!useFilterMenuEnabled && (
              <div className="flex flex-wrap items-end justify-between gap-2 @xl:col-span-2 @7xl:col-span-1">
                <div className="flex flex-nowrap items-end gap-2">
                  <ButtonLoading
                    label={t('uiLabel.Apply')}
                    onClick={handleActionButtonClick}
                    buttonLoading={buttonLoading}
                    className="px-6"
                    icon={<FiCheckSquare />}
                  />
                  <ButtonLoading
                    label={t('uiLabel.Reset')}
                    onClick={handleResetFilters}
                    buttonLoading={false}
                    className="px-4"
                    icon={<FiRotateCcw />}
                  />

                </div>
                <div className="flex flex-nowrap items-end justify-start gap-2">
                  <PrintRowsInput
                    type="number"
                    id="bs-per-page"
                    label=""
                    value={perPage}
                    onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                    className="w-20! text-center"
                  />
                  <PrintFontInput
                    type="number"
                    id="bs-font-size"
                    label=""
                    value={fontSize}
                    onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                    className="w-20! text-center"
                  />
                  <PrintButton
                    label={t('uiLabel.Print')}
                    onClick={printDesigned}
                    className="px-6"
                    disabled={!hasReportData || writeOffPending}
                  />
                </div>
              </div>
              )}
            </FilterMenuShell>

            <div className={`${useFilterMenuEnabled ? "hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300" : "hidden"}`}>
              {t('uiLabel.Use the filter')}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex items-end gap-2">
                <PrintRowsInput
                  type="number"
                  id="bs-per-page"
                  label=""
                  value={perPage}
                  onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                  className="w-20! text-center"
                />
                <PrintFontInput
                  type="number"
                  id="bs-font-size"
                  label=""
                  value={fontSize}
                  onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                  className="w-20! text-center"
                />
                <PrintButton
                  label={t('uiLabel.Print')}
                  onClick={printDesigned}
                  className="px-6"
                  disabled={!hasReportData || writeOffPending}
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* ⚠️ The sheet is NOT unmounted while loading. Profit & Loss lays the
            spinner over what is already there and swaps the numbers when they
            arrive; this screen used to drop the whole report first, so an Apply
            looked like the page had been emptied until the data landed. */}
        {balanceSheetState?.loading && <Loader />}

        {!hasReportData && (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-[rgb(var(--c-text))]">
              {balanceSheetState?.loading
                ? rl("Balance sheet loading...")
                : rl("No balance sheet loaded yet")}
            </h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {rl("Select a branch, date range, then click Load Report.")}
            </p>
          </div>
        )}

        {hasBalanceSheetResponse && !hasReportData && (
          <NetProfitDebugPanel
            branchName={appliedBranchName}
            values={netProfitDebug}
          />
        )}

        {hasReportData && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <SummaryCard title={rl("Total Assets")} value={totals.assets} tone="emerald" />
              <SummaryCard
                title={rl("Liabilities + Equity")}
                value={totals.liabilitiesAndEquity}
                tone="blue"
              />
              <SummaryCard
                title={rl("Difference")}
                value={totals.difference}
                tone={Math.abs(totals.difference) > 0.009 ? "amber" : "slate"}
                formatted={formatDifferenceAmount(totals.difference)}
              />
            </div>

            {/* Diagnostics belong with a problem, not with every clean sheet.
                They show themselves when the two sides do not agree. */}
            {showDifferenceDebug && (
              <NetProfitDebugPanel
                branchName={appliedBranchName}
                values={netProfitDebug}
              />
            )}

            {showDifferenceDebug && (
              <div className="rounded-sm border border-amber-200 bg-amber-50 shadow-default dark:border-amber-500/20 dark:bg-amber-500/10">
                <div className="border-b border-amber-200 px-5 py-4 dark:border-amber-500/20">
                  <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-100">
                    {t('reportUiA.balanceSheet.differenceDebug')}
                  </h3>
                  <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
                    {t('reportUiA.balanceSheet.differenceDebugHint')}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 px-5 py-5 lg:grid-cols-4">
                  <DebugCard title={rl("Assets")} values={totals.assetsColumns} />
                  <DebugCard title={rl("Liabilities")} values={totals.liabilitiesColumns} />
                  <DebugCard title={rl("Equity")} values={totals.equityColumns} />
                  <DebugCard title={rl("Difference")} values={totals.differenceColumns} highlight />
                </div>
              </div>
            )}

            <div className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
              <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                      {rl("Balance Sheet")}
                      {/* Note 1 is the basis of the whole sheet, so it hangs on the
                          sheet's own title -- every other note is pointed at by the
                          group row it explains (see balanceSheetNotes). Same place
                          the P&L and the Trial Balance put theirs. */}
                      <NoteRef n={1} />
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {branchName}, {reportDates.start ? dayjs(reportDates.start).format(appDayjsFormat()) : "-"} {rl("to")}{" "}
                      {reportDates.end ? dayjs(reportDates.end).format(appDayjsFormat()) : "-"}
                    </p>
                  </div>
                  <div className="rounded-sm bg-[rgb(var(--c-page))] px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-200">
                    {rl("As at")} {reportDates.asOn ? dayjs(reportDates.asOn).format(appDayjsFormat()) : "-"}
                  </div>
                </div>
              </div>

              <div className="p-5">
                {sheetView === "statement" ? (
                  <BalanceSheetStatement
                    lines={sheetLines}
                    openingDate={reportDates.start ? dayjs(reportDates.start).format(appDayjsFormat()) : "-"}
                    closingDate={reportDates.asOn ? dayjs(reportDates.asOn).format(appDayjsFormat()) : "-"}
                    fontSize={fontSize}
                    onGroupClick={(title, group) => setSelectedGroup({ title, group })}
                  />
                ) : (
                  <BalanceSheetTable
                    lines={sheetLines}
                    totals={totals}
                    fontSize={fontSize}
                    onGroupClick={(title, group) => setSelectedGroup({ title, group })}
                  />
                )}
              </div>

              {Math.abs(totals.difference) > 0.009 && (
                <div className="mx-5 mb-5 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-600/40 dark:bg-amber-500/10 dark:text-amber-200">
                  {t('reportUiA.balanceSheet.differenceDetected', { amount: formatAmount(totals.difference) })}
                </div>
              )}
            </div>

            {/* The notes sit under the sheet, on screen and on paper, and the
                sheet's own rows point at their numbers. */}
            <ReportNotes
              title={rl("Notes to the Balance Sheet")}
              notes={balanceSheetNotes}
            />
          </>
        )}
      </div>

      {designed.node}
      <div className="hidden">
        <div ref={printRef}>
          <BalanceSheetPrint
            view={sheetView}
            branchName={branchName}
            startDate={reportDates.start ? dayjs(reportDates.start).format(appDayjsFormat()) : "-"}
            endDate={reportDates.end ? dayjs(reportDates.end).format(appDayjsFormat()) : "-"}
            rowsPerPage={Number(perPage)}
            fontSize={Number(fontSize)}
            assets={assets.map(normalizeGroup)}
            liabilities={liabilities.map(normalizeGroup)}
            equity={equity.map(normalizeGroup)}
            sections={sections}
            totals={totals}
            productOut={writeOffAmount}
            productIn={stockInAmount}
          />
        </div>
      </div>

      <GroupDetailsModal
        open={Boolean(selectedGroup)}
        title={selectedGroup?.title || ""}
        group={selectedGroup?.group || null}
        onClose={() => setSelectedGroup(null)}
      />
    </div>
  );
};

const normalizeGroup = (group: ReportGroup) => ({
  group_name: group.group_name || "",
  // The printed sheet carries all three columns, so all three travel with it.
  opening: toNum(group.opening),
  movement: toNum(group.movement),
  closing: toNum(group.closing || group.total),
  total: toNum(group.closing || group.total),
  items: (group.items || []).map((item) => ({
    name: item.name || "",
    balance: toNum(item.closing || item.balance),
  })),
});

const DebugCard = ({
  title,
  values,
  highlight = false,
}: {
  title: string;
  values: ColumnTotals;
  highlight?: boolean;
}) => {
  const toneClass = highlight ? "text-amber-700 dark:text-amber-200" : "";

  return (
    <div className="rounded-sm border border-amber-200 bg-[rgb(var(--c-surface))] p-4 dark:border-amber-500/20">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {rl(title)}
      </p>
      <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
        <div className="flex items-center justify-between gap-3">
          <span>{rl("Opening")}</span>
          <span className={`font-semibold ${toneClass}`}>{formatAmount(values.opening)}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>{rl("Movement")}</span>
          <span className={`font-semibold ${toneClass}`}>{formatAmount(values.movement)}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>{rl("Closing")}</span>
          <span className={`font-semibold ${toneClass}`}>{formatAmount(values.closing)}</span>
        </div>
      </div>
    </div>
  );
};

const NetProfitDebugPanel = ({
  branchName,
  values,
}: {
  branchName: string;
  values: {
    filters: {
      branchId: number;
      startDate: string;
      endDate: string;
    };
    hasApiDebug: boolean;
    netProfit: {
      opening: number;
      movement: number;
      closing: number;
    };
    openingProfitLoss: {
      periodStart: string;
      periodEnd: string;
      netProfitLoss: number;
    };
    stock: {
      opening: number;
      movement: number;
      closing: number;
    };
    profitLoss: {
      openingStock: number;
      closingStock: number;
      netPurchase: number;
      netSales: number;
      grossProfitLoss: number;
      otherIncome: number;
      expense: number;
      netProfitLoss: number;
      formula: string;
    };
  };
}) => {
  const { t } = useTranslation();
  const rows = [
    ["Opening Stock", values.profitLoss.openingStock],
    ["Closing Stock", values.profitLoss.closingStock],
    ["Net Purchase", values.profitLoss.netPurchase],
    ["Net Sales", values.profitLoss.netSales],
    ["Gross Profit/Loss", values.profitLoss.grossProfitLoss],
    ["Other Income", values.profitLoss.otherIncome],
    ["Expense", values.profitLoss.expense],
    ["Net Profit/Loss", values.profitLoss.netProfitLoss],
  ];

  return (
    <div className="rounded-sm border border-sky-200 bg-sky-50 shadow-default dark:border-sky-500/20 dark:bg-sky-500/10">
      <div className="border-b border-sky-200 px-5 py-4 dark:border-sky-500/20">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-sky-900 dark:text-sky-100">
              {t('reportUiA.balanceSheet.netProfitDebug')}
            </h3>
            <p className="mt-1 text-sm text-sky-800 dark:text-sky-200">
              {branchName} | {formatDate(values.filters.startDate) || "-"} {rl("to")} {formatDate(values.filters.endDate) || "-"}
            </p>
          </div>
          <p className="text-sm font-semibold text-sky-900 dark:text-sky-100">
            {values.hasApiDebug
              ? t('reportUiA.balanceSheet.formula', { formula: values.profitLoss.formula || t('reportUiA.balanceSheet.profitLossFormula') })
              : t('reportUiA.balanceSheet.apiDebugNotFound')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 px-5 py-5 xl:grid-cols-3">
        <div className="rounded-sm border border-sky-200 bg-[rgb(var(--c-surface))] p-4 dark:border-sky-500/20">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {rl("Balance Sheet Stock")}
          </p>
          <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
            <DebugLine label="Opening" value={values.stock.opening} />
            <DebugLine label="Movement" value={values.stock.movement} />
            <DebugLine label="Closing" value={values.stock.closing} />
          </div>
        </div>

        <div className="rounded-sm border border-sky-200 bg-[rgb(var(--c-surface))] p-4 dark:border-sky-500/20">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {t('reportUiA.balanceSheet.netProfitPosting')}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t('reportUiA.balanceSheet.openingPeriod', { start: values.openingProfitLoss.periodStart || "-", end: values.openingProfitLoss.periodEnd || "-" })}
          </p>
          <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
            <DebugLine label="Opening" value={values.netProfit.opening} />
            <DebugLine label="Movement" value={values.netProfit.movement} />
            <DebugLine label="Closing" value={values.netProfit.closing} />
          </div>
        </div>

        <div className="rounded-sm border border-sky-200 bg-[rgb(var(--c-surface))] p-4 dark:border-sky-500/20 xl:col-span-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {t('reportUiA.balanceSheet.profitLossComponents')}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 text-sm text-slate-700 sm:grid-cols-2 dark:text-slate-200">
            {rows.map(([label, value]) => (
              <DebugLine key={label} label={String(label)} value={Number(value)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const DebugLine = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-center justify-between gap-3">
    <span>{rl(label)}</span>
    <span className="font-semibold">{formatAmount(value)}</span>
  </div>
);

const SummaryCard = ({
  title,
  value,
  tone,
  formatted,
}: {
  title: string;
  value: number;
  tone: "emerald" | "blue" | "amber" | "slate";
  /** Overrides the shared money format — see formatDifferenceAmount. */
  formatted?: string;
}) => {
  const toneMap: Record<string, string> = {
    emerald:
      `${CARD} text-[rgb(var(--c-text))]`,
    blue:
      `${CARD} text-[rgb(var(--c-text))]`,
    amber:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100",
    slate:
      `${CARD} text-[rgb(var(--c-text))]`,
  };

  return (
    <div className={`rounded border px-4 py-4 shadow-sm ${toneMap[tone]}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
        {rl(title)}
      </p>
      <p className="mt-3 text-2xl font-semibold">{formatted ?? formatAmount(value)}</p>
    </div>
  );
};

/**
 * The sheet as one running worksheet: the sections announce themselves in a
 * band, their accounts follow numbered straight through, and each section
 * closes on its own total. Six money columns -- Opening, Movement and Closing,
 * each Dr and Cr -- so a difference can be run to ground column by column.
 * A row still opens its accounts.
 */
const BalanceSheetTable = ({
  lines,
  totals,
  fontSize,
  onGroupClick,
}: {
  lines: SheetLine[];
  totals: {
    assetsColumns: ColumnTotals;
    liabilitiesColumns: ColumnTotals;
    equityColumns: ColumnTotals;
  };
  fontSize: number;
  onGroupClick: (title: string, group: ReportGroup) => void;
}) => {
  const { t } = useTranslation();
  const cell = "border border-[rgb(var(--c-border))] px-3 py-2";
  // The Dr and Cr columns hold one figure each and nothing else, so they are
  // kept narrow -- the description takes the width they give back.
  const moneyCell =
    "border border-[rgb(var(--c-border))] w-24 px-1 py-2 text-right whitespace-nowrap";
  const headCell = `${cell} font-semibold text-slate-700 dark:text-slate-200`;
  const moneyHeadCell = `${moneyCell} text-center font-semibold text-slate-700 dark:text-slate-200`;

  /** The six money cells of one row: Opening, Movement and Closing, Dr then Cr. */
  const amountCells = (side: SheetSide, columns: ColumnTotals, bold: boolean) => {
    const cellClass = `${moneyCell} ${bold
        ? "font-bold text-slate-900 dark:text-[rgb(var(--c-text))]"
        : "text-slate-900 dark:text-[rgb(var(--c-text))]"
      }`;

    return (["opening", "movement", "closing"] as const).flatMap((column) => [
      <td key={`${column}-dr`} className={cellClass}>
        {side === "debit" ? formatAmount(columns[column]) : "-"}
      </td>,
      <td key={`${column}-cr`} className={cellClass}>
        {side === "credit" ? formatAmount(columns[column]) : "-"}
      </td>,
    ]);
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse" style={{ fontSize: `${fontSize}px` }}>
        <thead>
          <tr className={TABLE_HEAD}>
            <th rowSpan={2} className={`${headCell} w-16 text-center`}>
              {rl("Serial")}
            </th>
            <th rowSpan={2} className={`${headCell} text-left`}>
              {rl("Description")}
            </th>
            <th colSpan={2} className={`${headCell} px-1 text-center`}>
              {rl("Opening")}
            </th>
            <th colSpan={2} className={`${headCell} px-1 text-center`}>
              {rl("Movement")}
            </th>
            <th colSpan={2} className={`${headCell} px-1 text-center`}>
              {rl("Closing")}
            </th>
          </tr>
          <tr className={TABLE_HEAD}>
            {["Dr", "Cr", "Dr", "Cr", "Dr", "Cr"].map((label, index) => (
              <th key={`${label}-${index}`} className={moneyHeadCell}>
                {rl(label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => {
            if (line.kind === "section") {
              return (
                <tr key={`${rl(line.label)}-${index}`} className={TABLE_HEAD}>
                  <td
                    colSpan={8}
                    className={`${cell} font-semibold uppercase tracking-wide`}
                  >
                    {rl(line.label)}
                  </td>
                </tr>
              );
            }

            if (line.kind === "subsection") {
              return (
                <tr key={`${rl(line.label)}-${index}`} className="bg-[rgb(var(--c-page))]">
                  {/* ⚠️ No indent in the worksheet: the serial is the
                      hierarchy here, so every name starts at the cell's own
                      padding and the eye reads straight down the column. The
                      statement keeps its stair -- see BalanceSheetStatement. */}
                  <td colSpan={8} className={`${cell} font-medium text-slate-600 dark:text-slate-300`}>
                    {rl(line.label)}
                  </td>
                </tr>
              );
            }

            /* A level-2 subtotal, and the "Less:" line above it. Unindented,
               like every other row of this table; the bold is what tells it
               apart from the groups it sums. */
            if (line.kind === "subtotal") {
              return (
                <tr key={`${rl(line.label)}-${index}`}>
                  <td className={cell} />
                  <td className={`${cell}${line.indent ? "" : " font-semibold"} text-slate-700 dark:text-slate-200`}>
                    {rl(line.label)}
                  </td>
                  {(["opening", "movement", "closing"] as const).flatMap((column) => [
                    <td key={`${rl(line.label)}-${column}-dr`} className={moneyCell}>
                      {line.side === "debit" ? formatAmount(line.columns[column]) : "-"}
                    </td>,
                    <td key={`${rl(line.label)}-${column}-cr`} className={moneyCell}>
                      {line.side === "credit" ? formatAmount(line.columns[column]) : "-"}
                    </td>,
                  ])}
                </tr>
              );
            }

            if (line.kind === "total") {
              return (
                <tr
                  key={`${rl(line.label)}-${index}`}
                  className={line.strong ? TABLE_FOOT : ""}
                >
                  <td
                    colSpan={2}
                    className={`${cell} text-right font-bold text-slate-900 dark:text-[rgb(var(--c-text))]`}
                  >
                    {rl(line.label)}
                  </td>
                  {amountCells(line.side, line.columns, true)}
                </tr>
              );
            }

            return (
              <tr
                key={line.key}
                onClick={() => onGroupClick(line.section, line.group)}
                className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <td className={`${cell} text-center text-slate-700 dark:text-slate-200`}>
                  {line.serial}
                </td>
                <td className={`${cell} text-slate-800 dark:text-slate-100`}>
                  <div className="flex items-center justify-between gap-3">
                    <span>{rl(line.label)}</span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t('reportUiA.balanceSheet.itemCount', { count: line.itemCount })}
                    </span>
                  </div>
                </td>
                {amountCells(line.side, line.columns, false)}
              </tr>
            );
          })}

          {lines.length === 0 && (
            <tr>
              <td colSpan={8} className={`${cell} py-6 text-center text-slate-500`}>
                {rl("No balance sheet data found")}
              </td>
            </tr>
          )}
        </tbody>
        {lines.length > 0 && (
          <tfoot>
            <tr className={TABLE_FOOT}>
              <td
                colSpan={2}
                className={`${cell} text-right font-bold text-slate-900 dark:text-[rgb(var(--c-text))]`}
              >
                {rl("Grand Total")}
              </td>
              {(["opening", "movement", "closing"] as const).flatMap((column) => [
                <td
                  key={`grand-${column}-dr`}
                  className={`${moneyCell} font-bold text-slate-900 dark:text-[rgb(var(--c-text))]`}
                >
                  {formatAmount(totals.assetsColumns[column])}
                </td>,
                <td
                  key={`grand-${column}-cr`}
                  className={`${moneyCell} font-bold text-slate-900 dark:text-[rgb(var(--c-text))]`}
                >
                  {formatAmount(
                    totals.liabilitiesColumns[column] + totals.equityColumns[column],
                  )}
                </td>,
              ])}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

const GroupDetailsModal = ({
  open,
  title,
  group,
  onClose,
}: {
  open: boolean;
  title: string;
  group: ReportGroup | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  if (!open || !group) return null;

  const items = group.items || [];

  return (
    <div
      // Above the sidebar (z-9999) and the header (z-99999) -- at z-999 the
      // sidebar was drawn over the dialog and swallowed its left edge.
      className="fixed inset-0 z-100000 overflow-y-auto bg-slate-950/50 px-4 py-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-3xl items-start justify-center sm:items-center">
        <div className="my-2 flex max-h-[88vh] w-full flex-col overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3 sm:px-5 sm:py-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {rl(title)}: {group.group_name || t('uiLabel.Details')}
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {rl("Clicked summary details are shown here.")}
              </p>
            </div>
            <Button
              type="button"
              onClick={onClose}
              className={buttonClass('outline', 'rounded-sm px-3 text-sm')}
            >
              {rl("Close")}
            </Button>
          </div>

          <div className="shrink-0 border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-4 py-3 sm:px-5 sm:py-4">
            <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
              <ModalStat label={rl("Opening")} value={toNum(group.opening)} />
              <ModalStat label={rl("Movement")} value={toNum(group.movement)} />
              <ModalStat label={rl("Closing")} value={toNum(group.closing || group.total)} />
              <ModalStat label={rl("Items")} value={items.length} isCount />
            </div>
          </div>

          <div className="flex-1 overflow-x-auto overflow-y-auto px-4 pb-4 sm:px-5 sm:pb-5">
            <table className="min-w-full">
              <thead>
                <tr className="sticky top-0 z-20 border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-sm">
                  <th className="px-2 py-2 text-left text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {rl("Particular")}
                  </th>
                  <th className="w-28 px-2 py-2 text-right text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200">
                    {rl("Opening")}
                  </th>
                  <th className="w-28 px-2 py-2 text-right text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200">
                    {rl("Movement")}
                  </th>
                  <th className="w-28 px-2 py-2 text-right text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200">
                    {rl("Closing")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.length > 0 ? (
                  items.map((item, index) => (
                    <tr
                      key={`${item.coa4_id || index}-${item.name || "item"}`}
                      className="border-b border-[rgb(var(--c-border))] last:border-b-0"
                    >
                      <td className="px-2 py-2 text-slate-800 dark:text-slate-100">
                        {item.name || "-"}
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap text-slate-700 dark:text-slate-200">
                        {formatAmount(toNum(item.opening))}
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap text-slate-700 dark:text-slate-200">
                        {formatAmount(toNum(item.movement))}
                      </td>
                      <td className="px-2 py-2 text-right font-medium whitespace-nowrap text-slate-900 dark:text-[rgb(var(--c-text))]">
                        {formatAmount(toNum(item.closing || item.balance))}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      {rl("No detailed items found for this summary.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

const ModalStat = ({
  label,
  value,
  isCount = false,
}: {
  label: string;
  value: number;
  isCount?: boolean;
}) => (
  <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
      {label}
    </p>
    <p className="mt-1 text-base font-bold whitespace-nowrap text-slate-900 dark:text-[rgb(var(--c-text))]">
      {isCount ? value : formatAmount(value)}
    </p>
  </div>
);

export default BalanceSheet;
