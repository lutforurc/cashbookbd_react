import { useEffect, useMemo, useRef, useState } from "react";
import { CARD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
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
import Table from "../../../utils/others/Table";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { fetchTrialBalanceLevel4 } from "./trialBalanceLevel4Slice";
import TrialBalanceLevel4Print, { toTrialBalanceLevel4DocumentData } from "./TrialBalanceLevel4Print";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import { rl } from '../../../../i18n/reportLabel';
import i18n from '../../../../i18n';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

type TrialBalanceRow = {
  key: string;
  code: string;
  name: string;
  openingDebit: number;
  openingCredit: number;
  movementDebit: number;
  movementCredit: number;
  closingDebit: number;
  closingCredit: number;
};

const toNum = (value: any) => {
  const numericValue = Number(
    typeof value === "string" ? value.replace(/,/g, "") : value,
  );
  return Number.isFinite(numericValue) ? numericValue : 0;
};

const pickFirst = (obj: any, keys: string[]) => {
  for (const key of keys) {
    const value = obj?.[key];
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return "";
};

const findArrayCollection = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;

  const directKeys = [
    "rows",
    "data",
    "list",
    "items",
    "trial_balance",
    "trialBalance",
    "accounts",
    "result",
  ];

  for (const key of directKeys) {
    if (Array.isArray(raw?.[key])) {
      return raw[key];
    }
  }

  if (raw?.data) {
    return findArrayCollection(raw.data);
  }

  return [];
};

const normalizeRows = (items: any[]): TrialBalanceRow[] => {
  return items
    .map((item: any, index: number) => ({
      key: `${pickFirst(item, ["coa4_id", "id", "code", "head_code"]) || index}`,
      code: String(
        pickFirst(item, [
          "coa4_id",
          "id",
          "code",
          "head_code",
          "account_code",
          "coa_code",
        ]) || "",
      ),
      name: String(
        pickFirst(item, [
          "coal4_name",
          "NAME",
          "name",
          "head_name",
          "account_name",
          "title",
          "particulars",
        ]) || i18n.t('reportLabel.Unnamed Head'),
      ),
      openingDebit: toNum(
        pickFirst(item, ["opening_debit_bal", "opening_debit", "opening_dr"]),
      ),
      openingCredit: toNum(
        pickFirst(item, ["opening_credit_bal", "opening_credit", "opening_cr"]),
      ),
      movementDebit: toNum(
        pickFirst(item, ["movement_debit_bal", "movement_debit", "movement_dr"]),
      ),
      movementCredit: toNum(
        pickFirst(item, ["movement_credit_bal", "movement_credit", "movement_cr"]),
      ),
      closingDebit: toNum(
        pickFirst(item, ["debit_bal", "closing_debit_bal", "debit"]),
      ),
      closingCredit: toNum(
        pickFirst(item, ["credit_bal", "closing_credit_bal", "credit"]),
      ),
    }))
    // Any of the six figures, not "closes non-zero": movement is gross, so a
    // head that posted in the period and netted to nothing still belongs here.
    .filter(
      (row) =>
        row.openingDebit !== 0 ||
        row.openingCredit !== 0 ||
        row.movementDebit !== 0 ||
        row.movementCredit !== 0 ||
        row.closingDebit !== 0 ||
        row.closingCredit !== 0,
    );
};

const formatAmount = (amount: number) => {
  const formatted = thousandSeparator(Math.abs(amount));
  return amount < 0 ? `(${formatted})` : formatted;
};

const TrialBalanceLevel4 = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const trialBalanceState: any = useSelector(
    (state: any) => state.trialBalanceLevel4,
  );
  const settings = useSelector((state: any) => state.settings);
  const { code: languageCode } = useLanguage();
  const digitsRef = useRef<HTMLDivElement>(null);
  // Bangla digits too when the screen is in Bangla.
  useLocalDigits(digitsRef, languageCode !== "en");
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const [filterOpen, setFilterOpen] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

  // 1 January of the transaction date's year up to that date; Reset returns here.
  const applyDefaultDates = (trxDate?: string) => {
    if (!trxDate) return;
    const [day, month, year] = trxDate
      .split("/")
      .map((str: string) => Number(str.trim()));

    if (!year || year < 1900 || year > 2100) return;

    setStartDate(new Date(year, 0, 1));
    setEndDate(new Date(year, month - 1, day));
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

  const rawReportData = useMemo(() => {
    const raw = trialBalanceState?.data;

    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.data)) return raw.data;
    if (raw?.data?.data) return raw.data.data;
    if (raw?.data) return raw.data;
    return raw;
  }, [trialBalanceState?.data]);

  const rows = useMemo(() => {
    const items = findArrayCollection(rawReportData);
    // The ledger's Bangla name when the screen is in Bangla, where it has one.
    return normalizeRows(
      languageCode !== "en"
        ? items.map((item: any) =>
            item?.name_local ? { ...item, coal4_name: item.name_local, NAME: item.name_local, name: item.name_local } : item,
          )
        : items,
    );
  }, [rawReportData, languageCode]);

  const tableData = useMemo(() => {
    return rows.map((row, index) => ({
      sl_number: index + 1,
      ...row,
    }));
  }, [rows]);

  const totals = useMemo(() => {
    const totalsSource = rawReportData?.totals || rawReportData?.summary || {};

    return {
      openingDebit:
        toNum(pickFirst(totalsSource, ["opening_debit_bal", "opening_debit"])) ||
        rows.reduce((sum, row) => sum + row.openingDebit, 0),
      openingCredit:
        toNum(pickFirst(totalsSource, ["opening_credit_bal", "opening_credit"])) ||
        rows.reduce((sum, row) => sum + row.openingCredit, 0),
      movementDebit:
        toNum(pickFirst(totalsSource, ["movement_debit_bal", "movement_debit"])) ||
        rows.reduce((sum, row) => sum + row.movementDebit, 0),
      movementCredit:
        toNum(
          pickFirst(totalsSource, ["movement_credit_bal", "movement_credit"]),
        ) || rows.reduce((sum, row) => sum + row.movementCredit, 0),
      closingDebit:
        toNum(pickFirst(totalsSource, ["debit_bal", "closing_debit_bal"])) ||
        rows.reduce((sum, row) => sum + row.closingDebit, 0),
      closingCredit:
        toNum(pickFirst(totalsSource, ["credit_bal", "closing_credit_bal"])) ||
        rows.reduce((sum, row) => sum + row.closingCredit, 0),
    };
  }, [rawReportData, rows]);

  const hasReportData = rows.length > 0;

  const branchName = useMemo(() => {
    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );
    return selected?.name || i18n.t('reportUiB.selectedBranch');
  }, [dropdownData, branchId]);

  const handleBranchChange = (e: any) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  const handleActionButtonClick = async () => {
    if (!branchId) return void toast.info(i18n.t('reportUiB.selectBranch'));
    if (!startDate || !endDate) return void toast.info(i18n.t('reportUiB.selectDates'));

    setButtonLoading(true);

    const action = await dispatch(
      fetchTrialBalanceLevel4({
        branch_id: Number(branchId),
        start_date: dayjs(startDate).format("YYYY-MM-DD"),
        end_date: dayjs(endDate).format("YYYY-MM-DD"),
      }) as any,
    );

    setButtonLoading(false);

    if (action?.meta?.requestStatus !== "fulfilled") {
      toast.error(action?.payload || i18n.t('reportUiB.reportLoadFailed'));
      return;
    }

    setFilterOpen(false);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: rl("Trial Balance Details"),
  });

  // The branch's own layout from Paper Layout, when one is saved; none = the old print above.
  const designed = useDesignedPrint('trial_balance_level4', rl("Trial Balance Details"));
  const printDesigned = () => designed.print(toTrialBalanceLevel4DocumentData({ branchName, startDate: startDate ? dayjs(startDate).format(appDayjsFormat()) : "-", endDate: endDate ? dayjs(endDate).format(appDayjsFormat()) : "-", rows, totals }), () => handlePrint(), { rowsPerPage: Number(rowsPerPage), fontSize: Number(fontSize) });

  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    applyDefaultDates(branchDdlData?.protectedData?.transactionDate);
    setRowsPerPage(0);
    setFontSize(10);
    setFilterOpen(false);
  };

  const columns = [
    {
      key: "sl_number",
      header: t('uiLabel.Sl. No'),
      headerClass: "text-center",
      cellClass: "text-center w-20",
      render: (row: any) => <div>{row.sl_number}</div>,
    },
    {
      key: "name",
      header: rl("Description"),
      cellClass: "w-80",
      render: (row: any) => <div className="whitespace-normal">{row.name}</div>,
    },
    {
      key: "openingDebit",
      header: rl("Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{thousandSeparator(row.openingDebit)}</div>,
    },
    {
      key: "openingCredit",
      header: rl("Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{thousandSeparator(row.openingCredit)}</div>,
    },
    {
      key: "movementDebit",
      header: rl("Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{thousandSeparator(row.movementDebit)}</div>,
    },
    {
      key: "movementCredit",
      header: rl("Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{thousandSeparator(row.movementCredit)}</div>,
    },
    {
      key: "closingDebit",
      header: rl("Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{thousandSeparator(row.closingDebit)}</div>,
    },
    {
      key: "closingCredit",
      header: rl("Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{thousandSeparator(row.closingCredit)}</div>,
    },
  ];

  const headerRows = [
    [
      { label: t('uiLabel.Sl. No'), rowSpan: 2, className: "text-center" },
      { label: rl("Description"), rowSpan: 2 },
      { label: rl("Opening"), colSpan: 2, className: "text-center" },
      { label: rl("Movement"), colSpan: 2, className: "text-center" },
      { label: rl("Closing"), colSpan: 2, className: "text-center" },
    ],
    [
      { label: rl("Dr"), className: "text-center" },
      { label: rl("Cr"), className: "text-center" },
      { label: rl("Dr"), className: "text-center" },
      { label: rl("Cr"), className: "text-center" },
      { label: rl("Dr"), className: "text-center" },
      { label: rl("Cr"), className: "text-center" },
    ],
  ];

  const footerRows = [
    [
      { label: rl("Grand Total"), colSpan: 2, className: "text-right" },
      { label: thousandSeparator(totals.openingDebit), className: "text-right" },
      { label: thousandSeparator(totals.openingCredit), className: "text-right" },
      { label: thousandSeparator(totals.movementDebit), className: "text-right" },
      { label: thousandSeparator(totals.movementCredit), className: "text-right" },
      { label: thousandSeparator(totals.closingDebit), className: "text-right" },
      { label: thousandSeparator(totals.closingCredit), className: "text-right" },
    ],
  ];

  return (
    <div ref={digitsRef} className="contents">
      <HelmetTitle title={t('reportLabel.Trial Balance Details')} />
      <div className="mx-auto space-y-2">
        <div className="pl-0 pr-1 py-3">
          <div className={`gap-3 ${useFilterMenuEnabled ? "flex flex-wrap items-center gap-3" : "flex flex-wrap items-end"}`}>
            <div className={useFilterMenuEnabled ? "relative shrink-0" : "min-w-[min(320px,100%)] flex-1 md:max-xl:w-full md:max-xl:min-w-0 md:max-xl:flex-none"}>
              {useFilterMenuEnabled && (
                <Button
                  type="button"
                  onClick={() => setFilterOpen((prev) => !prev)}
                  className={buttonClass(filterOpen ? 'default' : 'outline', 'w-10 rounded text-sm')}
                  title={t('uiLabel.Open filters')}
                  aria-label={t('uiLabel.Open filters')}
                >
                  <FiFilter size={16} />
                </Button>
              )}

              {(useFilterMenuEnabled ? filterOpen : true) && (
                <div
                  className={
                    useFilterMenuEnabled
                      ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,340px)] rounded-md ${CARD} p-4 shadow-2xl`
                      : "w-full"
                  }
                >
                  <div
                    className={
                      useFilterMenuEnabled
                        ? "space-y-3"
                        : "grid grid-cols-1 items-end gap-3 md:grid-cols-3"
                    }
                  >
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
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
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {rl("Start Date")}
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
                        {rl("End Date")}
                      </label>
                      <InputDatePicker
 selectedDate={endDate}
 setSelectedDate={setEndDate}
 setCurrentDate={setEndDate}
 className="w-full "
                      />
                    </div>

                    <div
                      className={`flex gap-2 pt-1 ${
                        useFilterMenuEnabled
                          ? "justify-end"
                          : "hidden"
                      } ${useFilterMenuEnabled ? "" : "md:col-span-2 xl:col-span-1"}`}
                    >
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
                  </div>
                </div>
              )}
            </div>

            <div
              className={`${
                useFilterMenuEnabled
                  ? "hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300"
                  : "hidden"
              }`}
            >
              {t('uiLabel.Use the filter')}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex items-end gap-2">
                <PrintRowsInput
                  type="number"
                  id="tbl4-rows-per-page"
                  label=""
                  value={rowsPerPage}
                  onChange={(e: any) => setRowsPerPage(Number(e.target.value) || 0)}
                  className="w-20! text-center"
                />
                <PrintFontInput
                  type="number"
                  id="tbl4-font-size"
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
              </div>
            ) : (
              <div className="flex flex-wrap items-end justify-end gap-2 max-sm:w-full xl:ml-auto">
                <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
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
                <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
                  <PrintRowsInput
                    type="number"
                    id="tbl4-rows-per-page"
                    label=""
                    value={rowsPerPage}
                    onChange={(e: any) => setRowsPerPage(Number(e.target.value) || 0)}
                    className="w-20! text-center"
                  />
                  <PrintFontInput
                    type="number"
                    id="tbl4-font-size"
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
                </div>
              </div>
            )}
          </div>
        </div>

        {trialBalanceState?.loading && (
          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-8 shadow-default">
            <Loader />
          </div>
        )}

        {!trialBalanceState?.loading && !hasReportData && (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-[rgb(var(--c-text))]">
              {t('uiLabel.No trial balance loaded yet')}
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">
              {t('reportUiB.loadReportHint')}
            </p>
          </div>
        )}

        {!trialBalanceState?.loading && hasReportData && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <SummaryCard title={t('uiLabel.Closing Debit')} value={totals.closingDebit} tone="emerald" />
              <SummaryCard title={t('uiLabel.Closing Credit')} value={totals.closingCredit} tone="blue" />
              <SummaryCard
                title={rl("Difference")}
                value={totals.closingDebit - totals.closingCredit}
                tone={
                  Math.abs(totals.closingDebit - totals.closingCredit) > 0.009
                    ? "amber"
                    : "slate"
                }
              />
            </div>

            <div className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
              <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                      {t('uiLabel.Trial Balance Rows')}
                    </h3>
                    <p className="text-sm text-[rgb(var(--c-text-muted))]">
                      {branchName}, {startDate ? dayjs(startDate).format(appDayjsFormat()) : "-"} to{" "}
                      {endDate ? dayjs(endDate).format(appDayjsFormat()) : "-"}
                    </p>
                  </div>
                  <div className="rounded-sm bg-[rgb(var(--c-page))] px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-200">
                    Rows: {rows.length}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-5" style={{ fontSize: `${fontSize}px` }}>
                <Table
                  columns={columns}
                  data={tableData || []}
                  headerRows={headerRows}
                  footerRows={footerRows}
                  noDataMessage={t('reportUiB.noTrialBalanceData')}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {designed.node}
      <div className="hidden">
        <div ref={printRef}>
          <TrialBalanceLevel4Print
            branchName={branchName}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : "-"}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : "-"}
            rows={rows}
            rowsPerPage={Number(rowsPerPage)}
            fontSize={Number(fontSize)}
            totals={totals}
          />
        </div>
      </div>
    </div>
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
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
        {rl(title)}
      </p>
      <p className="mt-3 text-2xl font-semibold">{thousandSeparator(value)}</p>
    </div>
  );
};

export default TrialBalanceLevel4;

