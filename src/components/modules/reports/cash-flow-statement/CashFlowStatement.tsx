import { CARD, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from "react-to-print";
import { FiCheckSquare, FiFilter, FiRotateCcw } from "react-icons/fi";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";

import {
  Button,
  ButtonLoading,
  PrintButton,
} from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import PrintFontInput from "../../../utils/fields/PrintFontInput";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { clearCashFlowStatementState, fetchCashFlowStatement } from "./cashFlowStatementSlice";
import { cashFlowRows } from "./cashFlowStatementRows";
import CashFlowStatementPrint, { toCashFlowStatementDocumentData } from "./CashFlowStatementPrint";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";

const amountText = (value: number | null) => {
  if (value === null) return "";
  const text = thousandSeparator(Math.abs(Number(value) || 0));
  return Number(value) < 0 ? `(${text})` : text;
};

const CashFlowStatement = (user: any) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const cashFlowState: any = useSelector((state: any) => state.cashFlowStatement);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, "use_filter_parameter");

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [fontSize, setFontSize] = useState<number>(10);
  const [filterOpen, setFilterOpen] = useState(false);
  const [appliedPeriod, setAppliedPeriod] = useState<{ start: string; end: string } | null>(null);

  const printRef = useRef<HTMLDivElement>(null);

  // The year to the branch's transaction date: what the screen opens on.
  const applyDefaultDates = (trxDate?: string) => {
    if (!trxDate) return;
    const [day, month, year] = String(trxDate)
      .split("/")
      .map((str: string) => Number(str.trim()));

    if (!year || year < 1900 || year > 2100) return;

    setStartDate(new Date(year, 0, 1));
    setEndDate(new Date(year, month - 1, day));
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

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

  const data = cashFlowState?.data;

  // The labels are worded in the screen's language, so a language switch
  // words them again.
  const rows = useMemo(() => cashFlowRows(data), [data, i18n.language]);

  const hasReportData = Boolean(data) && rows.length > 0;

  const branchName = useMemo(() => {
    if (data?.branch?.name) return data.branch.name;

    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );

    return selected?.name || t('reportUiA.cashFlowStatement.selectedBranch');
  }, [data?.branch?.name, dropdownData, branchId]);

  const periodText = useMemo(() => {
    if (appliedPeriod) {
      return t('reportUiA.cashFlowStatement.periodRange', {
        start: dayjs(appliedPeriod.start).format(appDayjsFormat()),
        end: dayjs(appliedPeriod.end).format(appDayjsFormat()),
      });
    }

    if (data?.period) {
      return t('reportUiA.cashFlowStatement.periodRange', {
        start: dayjs(data.period.start_date).format(appDayjsFormat()),
        end: dayjs(data.period.end_date).format(appDayjsFormat()),
      });
    }

    return "-";
  }, [appliedPeriod, data?.period, t]);

  const handleBranchChange = (e: any) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  const handleActionButtonClick = async () => {
    if (!branchId) {
      toast.info(t('reportUiA.cashFlowStatement.selectBranch'));
      return;
    }
    if (!startDate || !endDate) {
      toast.info(t('reportUiA.cashFlowStatement.selectDates'));
      return;
    }

    const start = dayjs(startDate).format("YYYY-MM-DD");
    const end = dayjs(endDate).format("YYYY-MM-DD");

    setButtonLoading(true);

    const action = await dispatch(
      fetchCashFlowStatement({
        branch_id: Number(branchId),
        start_date: start,
        end_date: end,
      }) as any,
    );

    setButtonLoading(false);

    if (action?.meta?.requestStatus !== "fulfilled") {
      toast.error(typeof action?.payload === "string" && action.payload ? action.payload : t('reportUiA.cashFlowStatement.loadFailed'));
      return;
    }

    setAppliedPeriod({ start, end });
    setFilterOpen(false);
  };

  // Reset puts the screen back as it opened: the user's branch, the year to
  // the branch's transaction date, the default font, and no statement.
  const handleReset = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    applyDefaultDates(branchDdlData?.protectedData?.transactionDate);
    setFontSize(10);
    setAppliedPeriod(null);
    dispatch(clearCashFlowStatementState());
    setFilterOpen(false);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t("tabLabel.Cash Flow Statement"),
  });

  // The branch's own layout from Paper Layout, when one is saved; none = the old print above.
  const designed = useDesignedPrint('cash_flow_statement', t("tabLabel.Cash Flow Statement"));
  const printDesigned = () => designed.print(toCashFlowStatementDocumentData({ branchName, startDate: data?.period?.start_date ? dayjs(data.period.start_date).format(appDayjsFormat()) : "-", endDate: data?.period?.end_date ? dayjs(data.period.end_date).format(appDayjsFormat()) : "-", rows, depreciationSupported: Boolean(data?.basis?.depreciation_supported) }), () => handlePrint(), { fontSize: Number(fontSize) });

  const handleExcelExport = () => {
    if (!data) {
      toast.info(t('reportUiA.cashFlowStatement.exportFirst'));
      return;
    }

    const headerRows: any[][] = [
      [t('reportUiA.cashFlowStatement.excelTitle')],
      [t("uiLabel.Branch"), branchName],
      [t('reportUiA.cashFlowStatement.period'), periodText],
      [t('reportUiA.cashFlowStatement.basis'), t('reportUiA.cashFlowStatement.basisExcel')],
      [],
      [t("uiLabel.Particulars"), t('reportUiA.cashFlowStatement.amountBdt')],
    ];

    const bodyRows = rows.map((row) => [row.label, row.amount === null ? "" : row.amount]);
    const sheet = XLSX.utils.aoa_to_sheet([...headerRows, ...bodyRows]);
    sheet["!cols"] = [{ wch: 62 }, { wch: 18 }];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, t("tabLabel.Cash Flow Statement").slice(0, 31));
    XLSX.writeFile(
      workbook,
      `cash-flow-statement-${dayjs(data.period?.start_date).format("YYYYMMDD")}-${dayjs(
        data.period?.end_date,
      ).format("YYYYMMDD")}.xlsx`,
    );
  };

  const reconciliation = data?.reconciliation;
  const reconciles = reconciliation?.reconciles !== false;
  const netIncreaseValue = Number(reconciliation?.net_increase || 0);
  const netIncreaseTitle =
    netIncreaseValue < 0
      ? t('reportUiA.cashFlowStatement.netDecrease')
      : netIncreaseValue > 0
        ? t('reportUiA.cashFlowStatement.netIncrease')
        : t('reportUiA.cashFlowStatement.netIncreaseDecrease');

  return (
    <>
      <HelmetTitle title={t("tabLabel.Cash Flow Statement")} />
      <div className="mx-auto space-y-2">
        <div className="pl-0 pr-1 py-3">
          <div
            className={`gap-3 ${
              useFilterMenuEnabled
                ? "flex flex-wrap items-center gap-3"
                : "flex flex-wrap items-end"
            }`}
          >
            <div
              className={
                useFilterMenuEnabled
                  ? "relative shrink-0"
                  : "contents "
              }
            >
              {useFilterMenuEnabled && (
                <Button
                  type="button"
                  onClick={() => setFilterOpen((prev) => !prev)}
                  className={buttonClass(filterOpen ? 'default' : 'outline', 'w-10 rounded text-sm')}
                  title={t("uiLabel.Open filters")}
                  aria-label={t("uiLabel.Open filters")}
                >
                  <FiFilter size={16} />
                </Button>
              )}

              {(useFilterMenuEnabled ? filterOpen : true) && (
                <div
                  className={
                    useFilterMenuEnabled
                      ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,340px)] rounded-md ${CARD} p-4 shadow-2xl`
                      : "contents"
                  }
                >
                  <div
                    className={
                      useFilterMenuEnabled
                        ? "space-y-3"
                        : "contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1"
                    }
                  >
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t("uiLabel.Select Branch")}
                      </label>
                      <BranchDropdown
                        branchDdl={dropdownData}
                        onChange={handleBranchChange}
                        defaultValue={branchId ? String(branchId) : ""}
                        value={branchId ? String(branchId) : ""}
                        className="px-3"
                      />
                    </div>

                    {/* The two dates are one cell, so a full line never splits them. */}
                    <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                          {t("uiLabel.Start Date")}
                        </label>
                        <InputDatePicker
                          onRange={(from, to) => {
                            setStartDate(from);
                            setEndDate(to);
                          }}
                          selectedDate={startDate}
                          setSelectedDate={setStartDate}
                          setCurrentDate={setStartDate}
                          className="w-full "
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                          {t("uiLabel.End Date")}
                        </label>
                        <InputDatePicker
                          selectedDate={endDate}
                          setSelectedDate={setEndDate}
                          setCurrentDate={setEndDate}
                          className="w-full "
                        />
                      </div>
                    </div>

                    <div
                      className={`flex gap-2 pt-1 ${
                        useFilterMenuEnabled ? "justify-end" : "hidden"
                      }`}
                    >
                      <ButtonLoading
                        label={t("uiLabel.Apply")}
                        onClick={handleActionButtonClick}
                        buttonLoading={buttonLoading}
                        className="px-6"
                        icon={<FiCheckSquare />}
                      />
                      <ButtonLoading
                        label={t("uiLabel.Reset")}
                        onClick={handleReset}
                        buttonLoading={false}
                        className="px-4"
                        icon={<FiRotateCcw />}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex items-end gap-2">
                <PrintFontInput
                  type="number"
                  id="cash-flow-font-size"
                  label=""
                  value={fontSize}
                  onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                  className="w-20! text-center"
                />
                <PrintButton
                  label={t('uiLabel.Print')}
                  onClick={printDesigned}
                  className="px-6"
                  disabled={!hasReportData}
                />
                <ButtonLoading
                  label={t('reportUiA.cashFlowStatement.excel')}
                  onClick={handleExcelExport}
                  buttonLoading={false}
                  className="px-4"
                />
              </div>
            ) : (
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
                <div className="flex flex-nowrap items-end gap-2">
                  <ButtonLoading
                    label={t("uiLabel.Apply")}
                    onClick={handleActionButtonClick}
                    buttonLoading={buttonLoading}
                    className="px-6"
                    icon={<FiCheckSquare />}
                  />

                  <ButtonLoading
                    label={t("uiLabel.Reset")}
                    onClick={handleReset}
                    buttonLoading={false}
                    className="px-4"
                    icon={<FiRotateCcw />}
                  />
                </div>
                <div className="flex flex-nowrap items-end gap-2">
                  <PrintFontInput
                    type="number"
                    id="cash-flow-font-size"
                    label=""
                    value={fontSize}
                    onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                    className="w-20! text-center"
                  />
                  <PrintButton
                    label={t('uiLabel.Print')}
                    onClick={printDesigned}
                    className="px-6"
                    disabled={!hasReportData}
                  />
                  <ButtonLoading
                    label={t('reportUiA.cashFlowStatement.excel')}
                    onClick={handleExcelExport}
                    buttonLoading={false}
                    className="px-4"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {cashFlowState?.loading && (
          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-8 shadow-default">
            <Loader />
          </div>
        )}

        {!cashFlowState?.loading && cashFlowState?.error && (
          <div className="rounded-sm border border-red-300 bg-red-50 px-6 py-4 text-sm text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200">
            {cashFlowState.error}
          </div>
        )}

        {!cashFlowState?.loading && !hasReportData && !cashFlowState?.error && (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
              {t('reportUiA.cashFlowStatement.emptyTitle')}
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">
              {t('reportUiA.cashFlowStatement.emptyHint')}
            </p>
          </div>
        )}

        {!cashFlowState?.loading && hasReportData && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <SummaryCard
                title={t('reportUiA.cashFlowStatement.operating')}
                value={Number(data?.operating?.total || 0)}
                tone="emerald"
              />
              <SummaryCard
                title={t('reportUiA.cashFlowStatement.investing')}
                value={Number(data?.investing?.total || 0)}
                tone="blue"
              />
              <SummaryCard
                title={t('reportUiA.cashFlowStatement.financing')}
                value={Number(data?.financing?.total || 0)}
                tone="slate"
              />
              <SummaryCard
                title={netIncreaseTitle}
                value={netIncreaseValue}
                tone={reconciles ? "slate" : "amber"}
              />
            </div>

            <div className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
              <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
                      {t("tabLabel.Cash Flow Statement")}
                    </h3>
                    <p className="text-sm text-[rgb(var(--c-text-muted))]">
                      {branchName}, {periodText}
                    </p>
                  </div>
                  <div className="rounded-sm bg-[rgb(var(--c-page))] px-3 py-2 text-sm font-medium text-[rgb(var(--c-text-muted))]">
                    {t('reportUiA.cashFlowStatement.indirectMethod')}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-5" style={{ fontSize: `${fontSize}px` }}>
                <table className="w-full border-collapse">
                  <colgroup>
                    <col />
                    <col style={{ width: "180px" }} />
                  </colgroup>
                  <thead>
                    <tr className={TABLE_HEAD}>
                      <th className="border border-[rgb(var(--c-border))] px-3 py-2 text-left font-semibold">
                        {t("uiLabel.Particulars")}
                      </th>
                      <th className="border border-[rgb(var(--c-border))] px-3 py-2 text-right font-semibold">
                        {t('reportUiA.cashFlowStatement.amountBdt')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.key}
                        className={
                          row.kind === "section"
                            ? TABLE_FOOT
                            : row.kind === "subtotal" || row.kind === "total"
                              ? "font-semibold"
                              : row.kind === "note"
                                ? "text-[rgb(var(--c-text-muted))]"
                                : ""
                        }
                      >
                        <td
                          className={`border border-[rgb(var(--c-border))] px-3 py-2 ${
                            row.kind === "line" ? "pl-8" : ""
                          }`}
                        >
                          {row.label}
                        </td>
                        <td className="border border-[rgb(var(--c-border))] px-3 py-2 text-right">
                          {amountText(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="text-xs leading-relaxed text-[rgb(var(--c-text-muted))]">
                  <p>{t('reportUiA.cashFlowStatement.notePl')}</p>
                  <p className="mt-1">{t('reportUiA.cashFlowStatement.noteBasis')}</p>
                  <p className="mt-1">
                    {t('reportUiA.cashFlowStatement.nonCashLabel')}{" "}
                    {data?.basis?.depreciation_supported
                      ? t('reportUiA.cashFlowStatement.nonCashDep')
                      : t('reportUiA.cashFlowStatement.nonCashNoDep')}
                  </p>
                  {!reconciles && (
                    <p className="mt-1 text-amber-700 dark:text-amber-300">
                      {t('reportUiA.cashFlowStatement.notReconciled')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {designed.node}
      <div className="hidden">
        <div ref={printRef}>
          <CashFlowStatementPrint
            branchName={branchName}
            startDate={
              data?.period?.start_date
                ? dayjs(data.period.start_date).format(appDayjsFormat())
                : "-"
            }
            endDate={
              data?.period?.end_date
                ? dayjs(data.period.end_date).format(appDayjsFormat())
                : "-"
            }
            rows={rows}
            fontSize={Number(fontSize)}
            depreciationSupported={Boolean(data?.basis?.depreciation_supported)}
          />
        </div>
      </div>
    </>
  );
};

const SummaryCard = ({
  title,
  value,
  tone,
}: {
  title: string;
  value: number;
  tone: "emerald" | "blue" | "amber" | "slate";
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
      <p className="text-xs font-semibold uppercase tracking-wide text-[rgb(var(--c-text-muted))]">
        {title}
      </p>
      <p className="mt-3 text-2xl font-semibold">{amountText(value)}</p>
    </div>
  );
};

export default CashFlowStatement;
