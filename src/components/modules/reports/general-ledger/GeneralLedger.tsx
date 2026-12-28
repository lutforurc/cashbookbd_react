import { CARD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { useReactToPrint } from "react-to-print";
import { FiCheckSquare, FiFilter, FiRotateCcw } from "react-icons/fi";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import { rl } from "../../../../i18n/reportLabel";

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
import Table from "../../../utils/others/Table";
import Pagination from "../../../utils/utils-functions/Pagination";
import DdlMultiline from "../../../utils/utils-functions/DdlMultiline";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { formatDayMonthYear } from "../../../utils/utils-functions/formatDate";

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { fetchGeneralLedger } from "./generalLedgerSlice";
import GeneralLedgerPrint from "./GeneralLedgerPrint";
import { useSavedPaper } from "../../../utils/print-designer/useSavedPaper";
import { toGeneralLedgerDocumentData } from "../../../utils/print-designer/papers/generalLedgerPapers";
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from "../../../utils/print-designer/paperScreenColumns";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import httpService from "../../../services/httpService";
import {
  API_REPORT_GENERAL_LEDGER_ACCOUNTS_URL,
  API_REPORT_GENERAL_LEDGER_URL,
} from "../../../services/apiRoutes";
import {
  buildVoucherAutoEditStateForRow,
  getVoucherEditTargetForRow,
} from "../../../utils/utils-functions/voucherEditNavigation";

type AccountOption = { value: string; label: string } | null;

const PER_PAGE = 25;

const amount = (value: number) => thousandSeparator(Math.abs(Number(value) || 0));

const balanceText = (value: number, type?: string) => {
  const side = type || (Number(value) >= 0 ? "Dr" : "Cr");
  return `${amount(value)} ${rl(side)}`;
};

const fetchAccountOptions = async (inputValue: string): Promise<{ value: string; label: string }[]> => {
  const response = await httpService.get(API_REPORT_GENERAL_LEDGER_ACCOUNTS_URL, {
    params: { search: inputValue },
  });

  const rows = response?.data?.data?.data;

  if (!Array.isArray(rows)) return [];

  return rows.map((row: any) => ({
    value: String(row.id),
    label: row.group_name ? `${row.name} — ${row.group_name}` : row.name,
  }));
};

const GeneralLedger = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const glState: any = useSelector((state: any) => state.generalLedger);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, "use_filter_parameter");

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [accountOption, setAccountOption] = useState<AccountOption>(null);
  const [coa4Id, setCoa4Id] = useState<number | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [fontSize, setFontSize] = useState<number>(10);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<any>(null);
  const [printAccounts, setPrintAccounts] = useState<any[]>([]);
  const [printTotals, setPrintTotals] = useState<any>(null);
  const [printRequested, setPrintRequested] = useState(false);
  const [preparing, setPreparing] = useState<"print" | "excel" | null>(null);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

  // The screen opens on 1 January of the working year to the working date;
  // Reset puts the same dates back.
  const applyDefaultDates = () => {
    const trxDate = branchDdlData?.protectedData?.transactionDate;
    if (!trxDate) return;

    const [day, month, year] = String(trxDate)
      .split("/")
      .map((str: string) => Number(str.trim()));

    if (!year || year < 1900 || year > 2100) return;

    setStartDate(new Date(year, 0, 1));
    setEndDate(new Date(year, month - 1, day));
  };

  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;
    if (!protectedData) return;

    if (protectedData.data) {
      setDropdownData(protectedData.data);
    }

    applyDefaultDates();
  }, [
    branchDdlData?.protectedData?.data,
    branchDdlData?.protectedData?.transactionDate,
  ]);

  const data = glState?.data;
  const accounts = Array.isArray(data?.accounts) ? data.accounts : [];
  const totals = data?.totals || {};
  const pagination = data?.pagination;
  const lastPage = Number(pagination?.last_page || 1);
  const totalAccounts = Number(pagination?.total_accounts || 0);

  const branchName = useMemo(() => {
    if (data?.branch?.name) return data.branch.name;

    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );

    return selected?.name || t("reportUiA.generalLedger.selectedBranch");
  }, [data?.branch?.name, dropdownData, branchId, t]);

  const periodText = useMemo(() => {
    if (applied) {
      return t("reportUiA.generalLedger.periodRange", {
        start: formatDayMonthYear(applied.start_date),
        end: formatDayMonthYear(applied.end_date),
      });
    }

    if (data?.period) {
      return t("reportUiA.generalLedger.periodRange", {
        start: formatDayMonthYear(data.period.start_date),
        end: formatDayMonthYear(data.period.end_date),
      });
    }

    return "-";
  }, [applied, data?.period, t]);

  const accountsHeadName = useMemo(() => {
    if (data?.accounts_head?.name) return data.accounts_head.name;
    if (coa4Id) return accountOption?.label || t("reportUiA.generalLedger.selectedAccountsHead");

    return t("uiLabel.All Accounts");
  }, [data?.accounts_head?.name, coa4Id, accountOption, t]);

  const hasLoaded = Boolean(data);
  const hasReportData = accounts.length > 0;

  const handleBranchChange = (e: any) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  const handleAccountSelect = (selected: any) => {
    setAccountOption(selected || null);
    setCoa4Id(selected?.value ? Number(selected.value) : null);
  };

  const handleApply = async () => {
    if (!branchId) {
      toast.info(t("reportUiA.generalLedger.selectBranchError"));
      return;
    }
    if (!startDate || !endDate) {
      toast.info(t("reportUiA.generalLedger.selectDatesError"));
      return;
    }

    const params = {
      branch_id: Number(branchId),
      start_date: dayjs(startDate).format("YYYY-MM-DD"),
      end_date: dayjs(endDate).format("YYYY-MM-DD"),
      coa4_id: coa4Id,
    };

    setButtonLoading(true);
    setPrintAccounts([]);
    setPrintTotals(null);

    const action = await dispatch(
      fetchGeneralLedger({ ...params, page: 1, per_page: PER_PAGE }) as any,
    );

    setButtonLoading(false);

    if (action?.meta?.requestStatus !== "fulfilled") {
      toast.error(
        typeof action?.payload === "string" && action.payload
          ? action.payload
          : t("reportUiA.generalLedger.loadFailed"),
      );
      return;
    }

    setApplied(params);
    setPage(1);
    setFilterOpen(false);
  };

  const handlePageChange = async (nextPage: number) => {
    if (!applied || nextPage < 1 || nextPage > lastPage || glState?.loading) return;

    setButtonLoading(true);

    const action = await dispatch(
      fetchGeneralLedger({ ...applied, page: nextPage, per_page: PER_PAGE }) as any,
    );

    setButtonLoading(false);

    if (action?.meta?.requestStatus !== "fulfilled") {
      toast.error(
        typeof action?.payload === "string" && action.payload
          ? action.payload
          : t("reportUiA.generalLedger.loadFailed"),
      );
      return;
    }

    setPage(nextPage);
  };

  const loadEverything = async () => {
    if (!applied) return null;

    const response = await httpService.get(API_REPORT_GENERAL_LEDGER_URL, {
      params: { ...applied, per_page: 0 },
    });

    if (response.data?.success !== true) {
      throw new Error(response.data?.message || t("reportUiA.generalLedger.loadFailed"));
    }

    return response.data.data?.data;
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t("tabLabel.General Ledger"),
  });

  useEffect(() => {
    if (!printRequested) return;

    const timer = setTimeout(() => {
      handlePrint();
      setPrintRequested(false);
    }, 60);

    return () => clearTimeout(timer);
  }, [printRequested]);

  // The branch's saved `general_ledger` layout, else GeneralLedgerPrint.
  const { printPaper, paper } = useSavedPaper("general_ledger", t("tabLabel.General Ledger"));

  const handlePrintClick = async () => {
    if (!hasLoaded) {
      toast.info(t("reportUiA.generalLedger.loadBeforePrint"));
      return;
    }

    setPreparing("print");

    try {
      const all = await loadEverything();

      if (!all || !Array.isArray(all.accounts) || all.accounts.length === 0) {
        toast.info(t("reportUiA.generalLedger.noRowsPrint"));
        return;
      }

      await printPaper({
        branchId,
        fontSize: Number(fontSize),
        fallback: () => {
          setPrintAccounts(all.accounts);
          setPrintTotals(all.totals);
          setPrintRequested(true);
        },
        // The words and the two formatters GeneralLedgerPrint writes with.
        build: () =>
          toGeneralLedgerDocumentData(
            all.accounts,
            all.totals,
            {
              branch: branchName || "-",
              period: `${formatDayMonthYear(applied?.start_date)} - ${formatDayMonthYear(applied?.end_date)}`,
              accountsHead: accountsHeadName || t("uiLabel.All Accounts"),
              basis: t("reportUiA.generalLedger.basisShort"),
            },
            {
              opening: t("uiLabel.Opening Balance"),
              total: t("uiLabel.Total"),
              closing: t("uiLabel.Closing Balance"),
              codeLine: (code) => t("reportUiA.generalLedger.codeLine", { code }),
              balanceText: (value, type) =>
                Number(value)
                  ? `${amount(value)} ${rl(type || (Number(value) >= 0 ? "Dr" : "Cr"))}`
                  : "0.00",
              dateText: (value) => {
                if (!value) return "-";
                const [year, month, day] = String(value).slice(0, 10).split("-");
                return year && month && day ? `${day}/${month}/${year}` : String(value);
              },
            },
          ),
      });
    } catch (error: any) {
      toast.error(error?.message || t("reportUiA.generalLedger.printFailed"));
    } finally {
      setPreparing(null);
    }
  };

  const exportExcel = (all: any) => {
    const sheetRows: any[][] = [
      [t("tabLabel.General Ledger")],
      [t("uiLabel.Branch"), branchName],
      [t("reportUiA.generalLedger.period"), periodText],
      [t("uiLabel.Accounts Head"), accountsHeadName],
      [t("uiLabel.Basis"), t("reportUiA.generalLedger.basisShort")],
      [],
    ];

    all.accounts.forEach((accountItem: any) => {
      sheetRows.push([t("reportUiA.generalLedger.accountWithCode", { name: accountItem.name, code: accountItem.code })]);
      sheetRows.push([
        accountItem.type_name,
        accountItem.group2_name,
        accountItem.group_name,
      ]);
      sheetRows.push([
        t("uiLabel.Date"),
        t("uiLabel.Voucher"),
        t("reportUiA.generalLedger.narration"),
        t("uiLabel.Debit"),
        t("uiLabel.Credit"),
        t("uiLabel.Balance"),
        t("reportUiA.generalLedger.drCr"),
      ]);
      sheetRows.push([
        "",
        "",
        t("uiLabel.Opening Balance"),
        accountItem.opening_debit || "",
        accountItem.opening_credit || "",
        Math.abs(Number(accountItem.opening_balance) || 0),
        rl(Number(accountItem.opening_balance) >= 0 ? "Dr" : "Cr"),
      ]);

      (accountItem.rows || []).forEach((row: any) => {
        sheetRows.push([
          formatDayMonthYear(row.vr_date),
          row.vr_no,
          row.narration || "",
          row.debit || "",
          row.credit || "",
          Math.abs(Number(row.balance) || 0),
          row.balance_type ? rl(row.balance_type) : "",
        ]);
      });

      sheetRows.push([
        "",
        "",
        t("uiLabel.Total"),
        accountItem.debit || 0,
        accountItem.credit || 0,
        "",
        "",
      ]);
      sheetRows.push([
        "",
        "",
        t("uiLabel.Closing Balance"),
        "",
        "",
        Math.abs(Number(accountItem.closing_balance) || 0),
        rl(Number(accountItem.closing_balance) >= 0 ? "Dr" : "Cr"),
      ]);
      sheetRows.push([]);
    });

    sheetRows.push([
      t("uiLabel.Grand Total"),
      "",
      "",
      all.totals?.debit || 0,
      all.totals?.credit || 0,
      "",
      "",
    ]);

    const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
    sheet["!cols"] = [
      { wch: 14 },
      { wch: 18 },
      { wch: 46 },
      { wch: 14 },
      { wch: 14 },
      { wch: 18 },
      { wch: 8 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, t("tabLabel.General Ledger"));
    XLSX.writeFile(
      workbook,
      `general-ledger-${dayjs(all.period?.start_date).format("YYYYMMDD")}-${dayjs(
        all.period?.end_date,
      ).format("YYYYMMDD")}.xlsx`,
    );
  };

  const handleExcelExport = async () => {
    if (!hasLoaded) {
      toast.info(t("reportUiA.generalLedger.loadBeforeExport"));
      return;
    }

    setPreparing("excel");

    try {
      const all = await loadEverything();

      if (!all || !Array.isArray(all.accounts) || all.accounts.length === 0) {
        toast.info(t("reportUiA.generalLedger.noRowsExport"));
        return;
      }

      exportExcel(all);
    } catch (error: any) {
      toast.error(error?.message || t("reportUiA.generalLedger.exportFailed"));
    } finally {
      setPreparing(null);
    }
  };

  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    setAccountOption(null);
    setCoa4Id(null);
    applyDefaultDates();
    setFontSize(10);
    setFilterOpen(false);
  };

  const openVoucher = (row: any) => {
    const options = { bank: Boolean(row.is_bank_voucher) };
    const target = getVoucherEditTargetForRow(row, options);
    const state = buildVoucherAutoEditStateForRow(row, options);

    if (!target || !state) return;

    navigate(target.route, { state });
  };

  const columns = [
    {
      key: "vr_date",
      header: t("uiLabel.Date"),
      width: "92px",
      render: (row: any) => (
        <div className="whitespace-nowrap">
          {row.__opening ? "-" : formatDayMonthYear(row.vr_date)}
        </div>
      ),
    },
    {
      key: "vr_no",
      header: t("uiLabel.Voucher"),
      width: "125px",
      render: (row: any) =>
        row.__opening || !row.vr_no ? (
          <span>-</span>
        ) : (
          <button
            type="button"
            onClick={() => openVoucher(row)}
            className="text-left text-blue-600 underline-offset-2 hover:underline dark:text-blue-300"
            title={t("uiLabel.Open this voucher")}
          >
            {row.vr_no}
          </button>
        ),
    },
    {
      key: "narration",
      header: t("reportUiA.generalLedger.narration"),
      render: (row: any) => <div className="whitespace-normal">{row.narration || "-"}</div>,
    },
    {
      key: "debit",
      header: t("uiLabel.Debit"),
      headerClass: "text-right",
      cellClass: "text-right",
      width: "110px",
      render: (row: any) => (
        <div className="whitespace-nowrap">
          {Number(row.debit) ? amount(row.debit) : "-"}
        </div>
      ),
    },
    {
      key: "credit",
      header: t("uiLabel.Credit"),
      headerClass: "text-right",
      cellClass: "text-right",
      width: "110px",
      render: (row: any) => (
        <div className="whitespace-nowrap">
          {Number(row.credit) ? amount(row.credit) : "-"}
        </div>
      ),
    },
    {
      key: "balance",
      header: t("uiLabel.Balance"),
      headerClass: "text-right",
      cellClass: "text-right",
      width: "140px",
      render: (row: any) => (
        <div className="whitespace-nowrap">
          {balanceText(Number(row.balance), row.balance_type)}
        </div>
      ),
    },
  ];

  /*
   * ⚠️ THE SAVED PAPER DRAWS EVERY ACCOUNT'S TABLE. Where the branch has a
   * General Ledger layout, each table shows its columns, names, lines and Own
   * format -- the cells the print writes (paperScreenColumns.tsx) -- with the
   * Opening row first and the Total and Closing lines under the paper's own
   * figure columns. Each row carries its paper row as `__paper`. The voucher
   * number still opens the voucher. No layout: the screen's own columns.
   */
  const glPaper = usePaperTemplate("general_ledger", undefined);
  const glColumns: any[] | null = glPaper
    ? paperToScreenColumns(glPaper, {
        rowOf: (data) => data?.__paper,
        linkFor: (data, row, line) =>
          !data?.__opening && data?.vr_no && line === String(row?.gl_vr_no ?? "") ? () => openVoucher(data) : undefined,
      })
    : null;
  const glPaperRows = (account: any): any[] =>
    (toGeneralLedgerDocumentData(
      [account],
      {},
      { branch: "", period: "", accountsHead: "", basis: "" },
      {
        opening: t("uiLabel.Opening Balance"),
        total: t("uiLabel.Total"),
        closing: t("uiLabel.Closing Balance"),
        codeLine: (code) => code,
        balanceText: (value, type) => balanceText(Number(value), type),
        dateText: (value) => (value ? formatDayMonthYear(value) : "-"),
      },
    ).products ?? []).filter((row: any) => !row.__heading);

  return (
    <>
      <HelmetTitle title={t("tabLabel.General Ledger")} />
      <div className="mx-auto space-y-2">
        <div className="pl-0 pr-1 py-3">
          <div
            className={`gap-3 ${
              useFilterMenuEnabled
                ? "flex flex-wrap items-center gap-3"
                : "flex flex-wrap items-end"
            }`}
          >
            {/* Without the filter menu the fields and the toolbar share one
                wrapping row, as on Ledger: each field is a flex item of that
                row (`contents` below), so the toolbar follows the last field
                wherever there is room, rather than always dropping under a
                box held at full width up to 1880px. */}
            <div
              className={
                useFilterMenuEnabled
                  ? "relative shrink-0"
                  : "contents"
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
                      ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,360px)] rounded-md ${CARD} p-4 shadow-2xl`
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

                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t("uiLabel.Accounts Head")}
                      </label>
                      <DdlMultiline
                        onSelect={handleAccountSelect}
                        value={accountOption}
                        fetchOptions={fetchAccountOptions}
                        minChars={0}
                        actionOptionLabel={t("uiLabel.All Accounts")}
                        onActionSelect={() => {
                          setAccountOption(null);
                          setCoa4Id(null);
                        }}
                        acType=""
                        placeholder={t("uiLabel.All Accounts")}
                        className=""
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

                    {/* Inside the menu only: inline, the toolbar beside the
                        fields carries Apply and Reset, and this pair drew them
                        a second time. */}
                    {useFilterMenuEnabled && (
                      <div className="flex gap-2 pt-1">
                        <ButtonLoading
                          label={t("uiLabel.Apply")}
                          onClick={handleApply}
                          buttonLoading={buttonLoading}
                          className="px-6"
                          icon={<FiCheckSquare />}
                        />
                        <ButtonLoading
                          label={t("uiLabel.Reset")}
                          onClick={handleResetFilters}
                          buttonLoading={false}
                          className="px-4"
                          icon={<FiRotateCcw />}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex items-end gap-2">
                <PrintFontInput
                  type="number"
                  id="general-ledger-font-size"
                  label=""
                  value={fontSize}
                  onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                  className="w-20! text-center"
                />
                <PrintButton
                  label={preparing === "print" ? t("reportUiA.generalLedger.preparing") : t("uiLabel.Print")}
                  onClick={handlePrintClick}
                  className="px-6"
                  disabled={!hasLoaded || Boolean(preparing)}
                />
                <ButtonLoading
                  label={preparing === "excel" ? t("reportUiA.generalLedger.preparing") : t("uiLabel.Excel")}
                  onClick={handleExcelExport}
                  buttonLoading={preparing === "excel"}
                  disabled={Boolean(preparing)}
                  className="px-4"
                />
              </div>
            ) : (
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
                <div className="flex flex-nowrap items-end gap-2">
                  <ButtonLoading
                    label={t("uiLabel.Apply")}
                    onClick={handleApply}
                    buttonLoading={buttonLoading}
                    className="px-6"
                    icon={<FiCheckSquare />}
                  />
                  <ButtonLoading
                    label={t("uiLabel.Reset")}
                    onClick={handleResetFilters}
                    buttonLoading={false}
                    className="px-4"
                    icon={<FiRotateCcw />}
                  />
                </div>
                <div className="flex flex-nowrap items-end gap-2">
                  <PrintFontInput
                    type="number"
                    id="general-ledger-font-size"
                    label=""
                    value={fontSize}
                    onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                    className="w-20! text-center"
                  />
                  <PrintButton
                    label={preparing === "print" ? t("reportUiA.generalLedger.preparing") : t("uiLabel.Print")}
                    onClick={handlePrintClick}
                    className="px-6"
                    disabled={!hasLoaded || Boolean(preparing)}
                  />
                  <ButtonLoading
                    label={preparing === "excel" ? t("reportUiA.generalLedger.preparing") : t("uiLabel.Excel")}
                    onClick={handleExcelExport}
                    buttonLoading={preparing === "excel"}
                    disabled={Boolean(preparing)}
                    className="px-4"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {glState?.loading && (
          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-8 shadow-default">
            <Loader />
          </div>
        )}

        {!glState?.loading && glState?.error && (
          <div className="rounded-sm border border-red-300 bg-red-50 px-6 py-4 text-sm text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200">
            {glState.error}
          </div>
        )}

        {!glState?.loading && !hasLoaded && !glState?.error && (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
              {t("reportUiA.generalLedger.emptyTitle")}
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">
              {t("reportUiA.generalLedger.emptyHint")}
            </p>
          </div>
        )}

        {!glState?.loading && hasLoaded && !hasReportData && (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
              {t("uiLabel.No transactions found")}
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">
              {t("reportUiA.generalLedger.noEntries", { head: accountsHeadName, branch: branchName, period: periodText })}
            </p>
          </div>
        )}

        {!glState?.loading && hasReportData && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <SummaryCard title={t("reportUiA.generalLedger.totalDebit")} value={Number(totals.debit || 0)} />
              <SummaryCard title={t("reportUiA.generalLedger.totalCredit")} value={Number(totals.credit || 0)} />
              <SummaryCard title={t("uiLabel.Closing Debit")} value={Number(totals.closing_debit || 0)} />
              <SummaryCard title={t("uiLabel.Closing Credit")} value={Number(totals.closing_credit || 0)} />
            </div>

            {accounts.map((account: any) => {
              const openingRow = {
                __opening: true,
                key: `opening-${account.coa4_id}`,
                vr_date: "",
                vr_no: "",
                narration: t("uiLabel.Opening Balance"),
                debit: Number(account.opening_debit || 0),
                credit: Number(account.opening_credit || 0),
                balance: Number(account.opening_balance || 0),
                balance_type: Number(account.opening_balance) >= 0 ? "Dr" : "Cr",
              };

              const paperRows = glPaper ? glPaperRows(account) : [];
              const tableRows = [
                { ...openingRow, __paper: paperRows[0] },
                ...(account.rows || []).map((row: any, index: number) => ({
                  ...row,
                  key: `${account.coa4_id}-${row.atd_id}`,
                  __paper: paperRows[index + 1],
                })),
              ];

              return (
                <div
                  key={account.coa4_id}
                  className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default"
                >
                  <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
                          {account.name}
                        </h3>
                        <p className="text-sm text-[rgb(var(--c-text-muted))]">
                          {account.type_name} / {account.group2_name} / {account.group_name}
                          {" · "}
                          {t("uiLabel.Code")} {account.code}
                        </p>
                      </div>
                      <div className="rounded-sm bg-[rgb(var(--c-page))] px-3 py-2 text-sm font-medium text-[rgb(var(--c-text))]">
                        {t("reportUiA.generalLedger.closingLine", { amount: balanceText(Number(account.closing_balance || 0)) })}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 p-5" style={{ fontSize: `${fontSize}px` }}>
                    <Table
                      columns={glColumns ?? columns}
                      tableClassName={glColumns ? PAPER_TABLE_CLASS : undefined}
                      data={tableRows}
                      noDataMessage={t("reportUiA.generalLedger.noTxPeriod")}
                      footerRows={glPaper ? [
                        paperFootRow(
                          glPaper,
                          {
                            gl_debit: amount(Number(account.debit || 0)),
                            gl_credit: amount(Number(account.credit || 0)),
                            gl_balance: balanceText(Number(account.closing_balance || 0)),
                          },
                          t("uiLabel.Total"),
                        ),
                        paperFootRow(glPaper, { gl_balance: balanceText(Number(account.closing_balance || 0)) }, t("uiLabel.Closing Balance")),
                      ] : [
                        [
                          { label: t("uiLabel.Total"), colSpan: 3, className: "text-right" },
                          {
                            label: amount(Number(account.debit || 0)),
                            className: "text-right",
                          },
                          {
                            label: amount(Number(account.credit || 0)),
                            className: "text-right",
                          },
                          {
                            label: balanceText(Number(account.closing_balance || 0)),
                            className: "text-right",
                          },
                        ],
                        [
                          {
                            label: t("uiLabel.Closing Balance"),
                            colSpan: 5,
                            className: "text-right",
                          },
                          {
                            label: balanceText(Number(account.closing_balance || 0)),
                            className: "text-right",
                          },
                        ],
                      ]}
                    />
                  </div>
                </div>
              );
            })}

            {lastPage > 1 && (
              <div className="flex flex-col gap-2 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-3 shadow-default sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[rgb(var(--c-text-muted))]">
                  {t("reportUiA.generalLedger.pageInfo", { count: totalAccounts, page, last: lastPage })}
                </p>
                <Pagination
                  currentPage={page}
                  totalPages={lastPage}
                  handlePageChange={handlePageChange}
                />
              </div>
            )}

            <div className="text-xs leading-relaxed text-[rgb(var(--c-text-muted))]">
              <p>
                {t("reportUiA.generalLedger.basisNote", { date: formatDayMonthYear(applied?.start_date) })}
              </p>
            </div>
          </>
        )}
      </div>

      <div className="hidden">
        <div ref={printRef}>
          <GeneralLedgerPrint
            branchName={branchName}
            startDate={formatDayMonthYear(applied?.start_date)}
            endDate={formatDayMonthYear(applied?.end_date)}
            accountsHeadName={accountsHeadName}
            fontSize={Number(fontSize)}
            accounts={printAccounts.length > 0 ? printAccounts : accounts}
            totals={printTotals || totals}
          />
        </div>
      </div>
      {paper}
    </>
  );
};

const SummaryCard = ({ title, value }: { title: string; value: number }) => (
  <div className={`rounded ${CARD} px-4 py-4 text-[rgb(var(--c-text))] shadow-sm`}>
    <p className="text-xs font-semibold uppercase tracking-wide text-[rgb(var(--c-text-muted))]">
      {title}
    </p>
    <p className="mt-3 text-2xl font-semibold">{amount(value)}</p>
  </div>
);

export default GeneralLedger;
