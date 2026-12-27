import { useEffect, useMemo, useRef, useState } from "react";
import { CARD, SURFACE, TABLE_FOOT } from '../../../../theme/surfaceStyles';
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
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import Table from "../../../utils/others/Table";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import httpService from "../../../services/httpService";
import { API_REPORT_EXPENSE_DETAILS_URL } from "../../../services/apiRoutes";

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { clearExpenseReportState, fetchExpenseReport } from "./expenseReportSlice";
import ExpenseReportPrint from "./ExpenseReportPrint";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import { toExpenseReportDocumentData } from "../../../utils/print-designer/papers/expenseReportPapers";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import i18n from "../../../../i18n";

type ExpenseRow = {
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

/**
 * `coa3Id` is the only link a detail row keeps back to its group — every
 * group's accounts arrive in one flat array and are sorted into place here.
 */
type ExpenseDetailRow = ExpenseRow & {
  coa3Id: number;
};

/**
 * Which of the two readings of the same figures is on screen.
 *
 * 'group' totals each expense head; 'details' lists the accounts inside every
 * head at once. Both are drawn from what one Apply already fetched, so the
 * choice costs nothing and the two can never disagree.
 */
type ViewMode = "group" | "details";

// Names are translation keys, read at render so a language switch follows.
const VIEW_MODES = [
  { id: "group", name: "tabLabel.Group Report" },
  { id: "details", name: "reportUiA.expenseReport.detailsReport" },
];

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
    "expenses",
    "expense",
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

/**
 * The server already drops any head whose six figures are all zero, so nothing
 * is filtered out here. The trial balance screen suppresses on the closing
 * figure alone, which would hide an expense head that was spent on and then
 * reversed inside the period — exactly the row an expense report exists to show.
 */
const normalizeRows = (items: any[]): ExpenseRow[] => {
  return items.map((item: any, index: number) => ({
    key: `${pickFirst(item, ["id", "code", "head_code"]) || index}`,
    code: String(
      pickFirst(item, ["id", "code", "head_code", "account_code", "coa_code"]) ||
        "",
    ),
    name: String(
      pickFirst(item, [
        "coal3_name",
        "name",
        "head_name",
        "account_name",
        "title",
        "particulars",
      ]) || i18n.t("reportLabel.Unnamed Head"),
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
  }));
};

const normalizeDetailRows = (items: any[]): ExpenseDetailRow[] => {
  return items.map((item: any, index: number) => ({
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
    coa3Id: toNum(pickFirst(item, ["coa3_id", "coal3_id", "acc_coa_level3_id"])),
    name: String(
      pickFirst(item, [
        "coal4_name",
        "NAME",
        "name",
        "head_name",
        "account_name",
        "title",
        "particulars",
      ]) || i18n.t("reportLabel.Unnamed Head"),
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
  }));
};

const sumBalances = (rows: ExpenseRow[]) => {
  return rows.reduce(
    (acc, row) => {
      acc.openingDebit += row.openingDebit;
      acc.openingCredit += row.openingCredit;
      acc.movementDebit += row.movementDebit;
      acc.movementCredit += row.movementCredit;
      acc.closingDebit += row.closingDebit;
      acc.closingCredit += row.closingCredit;
      return acc;
    },
    {
      openingDebit: 0,
      openingCredit: 0,
      movementDebit: 0,
      movementCredit: 0,
      closingDebit: 0,
      closingCredit: 0,
    },
  );
};

const ExpenseReport = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const expenseReportState: any = useSelector(
    (state: any) => state.expenseReport,
  );
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(
    settings,
    "use_filter_parameter",
  );

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const [filterOpen, setFilterOpen] = useState(false);
  const [expandedL3Id, setExpandedL3Id] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("group");
  const [detailRows, setDetailRows] = useState<ExpenseDetailRow[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

  // The dates the screen opens on: 1 January of the transaction year to the
  // transaction date. Reset puts them back through the same function.
  const applyDefaultDates = () => {
    const trxDate = branchDdlData?.protectedData?.transactionDate;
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

    if (protectedData.data) {
      setDropdownData(protectedData.data);
    }

    applyDefaultDates();
  }, [
    branchDdlData?.protectedData?.data,
    branchDdlData?.protectedData?.transactionDate,
  ]);

  const rawReportData = useMemo(() => {
    const raw = expenseReportState?.data;

    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.data)) return raw.data;
    if (raw?.data?.data) return raw.data.data;
    if (raw?.data) return raw.data;
    return raw;
  }, [expenseReportState?.data]);

  const rows = useMemo(() => {
    return normalizeRows(findArrayCollection(rawReportData));
  }, [rawReportData]);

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
        toNum(
          pickFirst(totalsSource, ["opening_credit_bal", "opening_credit"]),
        ) || rows.reduce((sum, row) => sum + row.openingCredit, 0),
      movementDebit:
        toNum(
          pickFirst(totalsSource, ["movement_debit_bal", "movement_debit"]),
        ) || rows.reduce((sum, row) => sum + row.movementDebit, 0),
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

  const selectedDetailRows = useMemo(() => {
    if (!expandedL3Id) return [];
    return detailRows.filter(
      (row) => Number(row.coa3Id) === Number(expandedL3Id),
    );
  }, [expandedL3Id, detailRows]);

  const selectedDetailTotals = useMemo(() => {
    return sumBalances(selectedDetailRows);
  }, [selectedDetailRows]);

  const branchName = useMemo(() => {
    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );
    return selected?.name || t("reportUiA.expenseReport.selectedBranch");
  }, [dropdownData, branchId]);

  const handleBranchChange = (e: any) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  /**
   * One request brings back the level 4 rows for every expense group at once,
   * so the screen never has to ask again while the same report is on display.
   */
  const loadDetailRows = async (
    branch: number,
    from: Date,
    to: Date,
  ) => {
    try {
      setDetailLoading(true);
      setDetailError(null);

      const res = await httpService.get(API_REPORT_EXPENSE_DETAILS_URL, {
        params: {
          branch_id: Number(branch),
          start_date: dayjs(from).format("YYYY-MM-DD"),
          end_date: dayjs(to).format("YYYY-MM-DD"),
        },
      });

      setDetailRows(normalizeDetailRows(findArrayCollection(res.data)));
    } catch (error: any) {
      setDetailError(
        error?.response?.data?.message || error.message || t("reportUiA.expenseReport.detailsLoadFailed"),
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleActionButtonClick = async () => {
    if (!branchId) return toast.info(t("reportUiA.expenseReport.selectBranch"));
    if (!startDate || !endDate) return toast.info(t("reportUiA.expenseReport.chooseDates"));

    setButtonLoading(true);
    setExpandedL3Id(null);
    setDetailRows([]);
    setDetailError(null);

    const action = await dispatch(
      fetchExpenseReport({
        branch_id: Number(branchId),
        start_date: dayjs(startDate).format("YYYY-MM-DD"),
        end_date: dayjs(endDate).format("YYYY-MM-DD"),
      }) as any,
    );

    setButtonLoading(false);

    if (action?.meta?.requestStatus !== "fulfilled") {
      // The slice rejects with a string, but a server can answer with an
      // object -- never show "[object Object]".
      const message = action?.payload;
      toast.error(
        typeof message === "string" && message
          ? message
          : message?.message || t("reportUiA.expenseReport.loadFailed"),
      );
      return;
    }

    setFilterOpen(false);

    // The printout carries every group with its accounts beneath it, so the
    // detail set has to be in hand before Print is worth pressing. Fetching it
    // here also means the first row a user opens costs nothing.
    loadDetailRows(Number(branchId), startDate, endDate);
  };

  const handleGroupRowClick = async (row: any) => {
    const coa3Id = Number(row.key || row.code);
    if (!Number.isFinite(coa3Id) || !branchId || !startDate || !endDate) return;

    if (expandedL3Id === coa3Id) {
      setExpandedL3Id(null);
      return;
    }

    setExpandedL3Id(coa3Id);

    // Already loaded, or on its way in from Apply — nothing to ask for.
    if (detailLoading || detailRows.length > 0) return;

    await loadDetailRows(Number(branchId), startDate, endDate);
  };

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t("tabLabel.Expense Report"),
  });

  // The branch's saved `expense_report` layout where there is one; none saved
  // prints ExpenseReportPrint as before.
  const designed = useDesignedPrint("expense_report", t("tabLabel.Expense Report"));
  const handlePrint = () => {
    const from = startDate ? dayjs(startDate).format(appDayjsFormat()) : "-";
    const to = endDate ? dayjs(endDate).format(appDayjsFormat()) : "-";
    designed.print(
      toExpenseReportDocumentData({
        rows,
        detailRows,
        showDetails: showingDetails,
        totals,
        period: `${from} ${t("reportLabel.to")} ${to}`,
        branchName,
      }),
      printOld,
    );
  };

  // Back to how the screen opens: the reader's branch, the year to the
  // transaction date, the group view, the print knobs at rest, nothing loaded.
  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    applyDefaultDates();
    setViewMode("group");
    setPerPage(0);
    setFontSize(10);
    setExpandedL3Id(null);
    setDetailRows([]);
    setDetailError(null);
    dispatch(clearExpenseReportState());
    setFilterOpen(false);
  };

  const columns = [
    {
      key: "sl_number",
      header: t("uiLabel.Sl. No"),
      headerClass: "text-center",
      cellClass: "text-center w-20",
      render: (row: any) => <div>{row.sl_number}</div>,
    },
    {
      key: "name",
      header: t("uiLabel.Description"),
      cellClass: "w-80",
      render: (row: any) => <div className="whitespace-normal">{row.name}</div>,
    },
    {
      key: "openingDebit",
      header: t("reportLabel.Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.openingDebit ? thousandSeparator(row.openingDebit) : '-'}</div>,
    },
    {
      key: "openingCredit",
      header: t("reportLabel.Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.openingCredit ? thousandSeparator(row.openingCredit) : '-'}</div>,
    },
    {
      key: "movementDebit",
      header: t("reportLabel.Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.movementDebit ? thousandSeparator(row.movementDebit) : '-'}</div>,
    },
    {
      key: "movementCredit",
      header: t("reportLabel.Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.movementCredit ? thousandSeparator(row.movementCredit) : '-'}</div>,
    },
    {
      key: "closingDebit",
      header: t("reportLabel.Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.closingDebit ? thousandSeparator(row.closingDebit) : '-'}</div>,
    },
    {
      key: "closingCredit",
      header: t("reportLabel.Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.closingCredit ? thousandSeparator(row.closingCredit) : '-'}</div>,
    },
  ];

  const headerRows = [
    [
      { label: t("uiLabel.Sl. No"), rowSpan: 2, className: "text-center" },
      { label: t("uiLabel.Description"), rowSpan: 2 },
      { label: t("uiLabel.Opening"), colSpan: 2, className: "text-center" },
      { label: t("uiLabel.Movement"), colSpan: 2, className: "text-center" },
      { label: t("uiLabel.Closing"), colSpan: 2, className: "text-center" },
    ],
    [
      { label: t("reportLabel.Dr"), className: "text-center" },
      { label: t("reportLabel.Cr"), className: "text-center" },
      { label: t("reportLabel.Dr"), className: "text-center" },
      { label: t("reportLabel.Cr"), className: "text-center" },
      { label: t("reportLabel.Dr"), className: "text-center" },
      { label: t("reportLabel.Cr"), className: "text-center" },
    ],
  ];

  // The details view's header, which is the group header with the extra Group
  // column spliced in beside Description.
  const detailHeaderRows = [
    [
      { label: t("uiLabel.Sl. No"), rowSpan: 2, className: "text-center" },
      { label: t("uiLabel.Group"), rowSpan: 2 },
      { label: t("uiLabel.Description"), rowSpan: 2 },
      { label: t("uiLabel.Opening"), colSpan: 2, className: "text-center" },
      { label: t("uiLabel.Movement"), colSpan: 2, className: "text-center" },
      { label: t("uiLabel.Closing"), colSpan: 2, className: "text-center" },
    ],
    headerRows[1],
  ];

  const footerRows = [
    [
      { label: t("uiLabel.Grand Total"), colSpan: 2, className: "text-right" },
      { label: totals.openingDebit ? thousandSeparator(totals.openingDebit) : '-', className: "text-right" },
      { label: totals.openingCredit ? thousandSeparator(totals.openingCredit) : '-', className: "text-right" },
      { label: totals.movementDebit ? thousandSeparator(totals.movementDebit) : '-', className: "text-right" },
      { label: totals.movementCredit ? thousandSeparator(totals.movementCredit) : '-', className: "text-right" },
      { label: totals.closingDebit ? thousandSeparator(totals.closingDebit) : '-', className: "text-right" },
      { label: totals.closingCredit ? thousandSeparator(totals.closingCredit) : '-', className: "text-right" },
    ],
  ];

  /**
   * The details view: every expense account of every group in one list, ordered
   * by group so the accounts of a head stay together. It reuses the rows the
   * Apply already fetched, so choosing it costs no request -- and because both
   * views are cut from the same rows, the group totals and these lines are the
   * same figures read at two depths.
   */
  const detailTableData = useMemo(() => {
    const groupName = new Map<number, string>(
      rows.map((row: any) => [Number(row.key), String(row.name)]),
    );

    return [...detailRows]
      .sort((a, b) => {
        const byGroup = (groupName.get(Number(a.coa3Id)) ?? "").localeCompare(
          groupName.get(Number(b.coa3Id)) ?? "",
        );
        return byGroup !== 0 ? byGroup : String(a.name).localeCompare(String(b.name));
      })
      .map((row, index) => ({
        sl_number: index + 1,
        groupName: groupName.get(Number(row.coa3Id)) ?? "",
        ...row,
      }));
  }, [detailRows, rows]);

  const detailTotals = useMemo(() => sumBalances(detailRows), [detailRows]);

  // The group column is what tells one head's accounts from the next; the rest
  // of the columns are the group table's, so the two read identically.
  const detailColumns = [
    columns[0],
    {
      key: "groupName",
      header: t("uiLabel.Group"),
      cellClass: "w-56",
      render: (row: any) => (
        <div className="whitespace-normal text-[rgb(var(--c-text-muted))]">
          {row.groupName}
        </div>
      ),
    },
    ...columns.slice(1),
  ];

  const detailFooterRows = [
    [
      { label: t("uiLabel.Grand Total"), colSpan: 3, className: "text-right" },
      { label: detailTotals.openingDebit ? thousandSeparator(detailTotals.openingDebit) : '-', className: "text-right" },
      { label: detailTotals.openingCredit ? thousandSeparator(detailTotals.openingCredit) : '-', className: "text-right" },
      { label: detailTotals.movementDebit ? thousandSeparator(detailTotals.movementDebit) : '-', className: "text-right" },
      { label: detailTotals.movementCredit ? thousandSeparator(detailTotals.movementCredit) : '-', className: "text-right" },
      { label: detailTotals.closingDebit ? thousandSeparator(detailTotals.closingDebit) : '-', className: "text-right" },
      { label: detailTotals.closingCredit ? thousandSeparator(detailTotals.closingCredit) : '-', className: "text-right" },
    ],
  ];

  const showingDetails = viewMode === "details";

  /**
   * The accounts behind one group, shown directly under the group they belong
   * to. Putting them at the foot of the table instead would leave the reader
   * scrolling to work out whose accounts they were looking at.
   */
  const renderGroupDetails = (row: any) => {
    if (Number(row.key) !== Number(expandedL3Id)) return null;

    return (
      <div className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-4 py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h4 className="font-semibold text-[rgb(var(--c-text))]">
            {t("reportUiA.expenseReport.levelFourDetails", { name: row.name })}
          </h4>
          <div className={`rounded-sm ${SURFACE} px-3 py-2 text-sm font-medium text-[rgb(var(--c-text))]`}>
            {t("uiLabel.Accounts")}: {detailLoading ? t("uiLabel.Loading...") : selectedDetailRows.length}
          </div>
        </div>

        {detailError && (
          <div className="pt-3 text-sm text-red-600 dark:text-red-300">
            {detailError}
          </div>
        )}

        {!detailLoading && !detailError && selectedDetailRows.length === 0 && (
          <div className="py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">
            {t("reportUiA.expenseReport.noLevelFourDetails")}
          </div>
        )}

        {selectedDetailRows.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full table-fixed text-left text-sm text-[rgb(var(--c-text))]">
              <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-[rgb(var(--c-text))]">
                <tr>
                  <th className="w-14 whitespace-nowrap px-2 py-3 text-center">#</th>
                  <th className="w-80 px-3 py-3">{t("uiLabel.Account")}</th>
                  <th className="w-32 px-3 py-3 text-right">{t("uiLabel.Opening Dr")}</th>
                  <th className="w-32 px-3 py-3 text-right">{t("uiLabel.Opening Cr")}</th>
                  <th className="w-32 px-3 py-3 text-right">{t("uiLabel.Movement Dr")}</th>
                  <th className="w-32 px-3 py-3 text-right">{t("uiLabel.Movement Cr")}</th>
                  <th className="w-32 px-3 py-3 text-right">{t("uiLabel.Closing Dr")}</th>
                  <th className="w-32 px-3 py-3 text-right">{t("uiLabel.Closing Cr")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                {selectedDetailRows.map((detailRow, index) => (
                  <tr key={detailRow.key}>
                    <td className="whitespace-nowrap px-2 py-2 text-center">{index + 1}</td>
                    <td className="px-3 py-2">{detailRow.name}</td>
                    <td className="px-3 py-2 text-right">{thousandSeparator(detailRow.openingDebit)}</td>
                    <td className="px-3 py-2 text-right">{thousandSeparator(detailRow.openingCredit)}</td>
                    <td className="px-3 py-2 text-right">{thousandSeparator(detailRow.movementDebit)}</td>
                    <td className="px-3 py-2 text-right">{thousandSeparator(detailRow.movementCredit)}</td>
                    <td className="px-3 py-2 text-right">{thousandSeparator(detailRow.closingDebit)}</td>
                    <td className="px-3 py-2 text-right">{thousandSeparator(detailRow.closingCredit)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={2} className="px-3 py-3 text-right">{t("uiLabel.Total")}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(selectedDetailTotals.openingDebit)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(selectedDetailTotals.openingCredit)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(selectedDetailTotals.movementDebit)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(selectedDetailTotals.movementCredit)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(selectedDetailTotals.closingDebit)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(selectedDetailTotals.closingCredit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <HelmetTitle title={t("tabLabel.Expense Report")} />
      <div className="mx-auto space-y-2">
        <div className="pl-0 pr-1 py-3">
          <div className={`gap-3 ${useFilterMenuEnabled ? "flex flex-wrap items-center gap-3" : "flex flex-wrap items-end"}`}>
            <div className={useFilterMenuEnabled ? "relative shrink-0" : "contents "}>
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

                    {/* Group or details, chosen up here rather than by opening one
                        row at a time. Both views are cut from the figures a single
                        Apply already fetched, so switching is instant and the two
                        can never show different totals. */}
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t("uiLabel.Report Type")}
                      </label>
                      <DropdownCommon
 id="view_mode"
 name="view_mode"
 className=""
 value={viewMode}
 data={VIEW_MODES.map((mode) => ({ ...mode, name: t(mode.name) }))}
 onChange={(e) => setViewMode(e.target.value as ViewMode)}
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
                        label={t("uiLabel.Apply")}
                        onClick={handleActionButtonClick}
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
                  </div>
                </div>
              )}
            </div>

            <div
              className={`${
                useFilterMenuEnabled
                  ? "hidden min-w-[180px] flex-1 text-sm text-[rgb(var(--c-text-muted))] md:block"
                  : "hidden"
              }`}
            >
              {t("uiLabel.Use the filter")}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex items-end gap-2">
                <PrintRowsInput
                  type="number"
                  id="exp-per-page"
                  label=""
                  value={perPage}
                  onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                  className="w-20! text-center"
                />
                <PrintFontInput
                  type="number"
                  id="exp-font-size"
                  label=""
                  value={fontSize}
                  onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                  className="w-20! text-center"
                />
                <PrintButton
                  label={t("uiLabel.Print")}
                  onClick={handlePrint}
                  className="px-6"
                  disabled={!hasReportData}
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
                    onClick={handleResetFilters}
                    buttonLoading={false}
                    className="px-4"
                    icon={<FiRotateCcw />}
                  />
                </div>
                <div className="flex flex-nowrap items-end gap-2">
                  <PrintRowsInput
                    type="number"
                    id="exp-per-page"
                    label=""
                    value={perPage}
                    onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                    className="w-20! text-center"
                  />
                  <PrintFontInput
                    type="number"
                    id="exp-font-size"
                    label=""
                    value={fontSize}
                    onChange={(e: any) => setFontSize(Number(e.target.value) || 12)}
                    className="w-20! text-center"
                  />
                  <PrintButton
                    label={t("uiLabel.Print")}
                    onClick={handlePrint}
                    className="px-6"
                    disabled={!hasReportData}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {expenseReportState?.loading && (
          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
            <Loader />
          </div>
        )}

        {!expenseReportState?.loading && !hasReportData && (
          <div className="rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-6 py-12 text-center shadow-default">
            <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
              {t("reportUiA.expenseReport.notLoadedYet")}
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">
              {t("reportUiA.expenseReport.selectBranchAndDates")}
            </p>
          </div>
        )}

        {!expenseReportState?.loading && hasReportData && (
          <>
            {/* An expense report only ever runs one way, so the three cards read
                as a story — what was carried in, what was spent, what stands now
                — rather than the trial balance's Dr against Cr. */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <SummaryCard
                title={t("uiLabel.Opening Expense")}
                value={totals.openingDebit - totals.openingCredit}
                tone="slate"
              />
              <SummaryCard
                title={t("uiLabel.Expense This Period")}
                value={totals.movementDebit - totals.movementCredit}
                tone="emerald"
              />
              <SummaryCard
                title={t("uiLabel.Closing Expense")}
                value={totals.closingDebit - totals.closingCredit}
                tone="blue"
              />
            </div>

            <div className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
              <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-[rgb(var(--c-text))]">
                      {showingDetails ? t("reportUiA.expenseReport.expenseDetails") : t("reportUiA.expenseReport.expenseGroups")}
                    </h3>
                    <p className="text-sm text-[rgb(var(--c-text-muted))]">
                      {branchName}, {startDate ? dayjs(startDate).format(appDayjsFormat()) : "-"} {t("reportLabel.to")}{" "}
                      {endDate ? dayjs(endDate).format(appDayjsFormat()) : "-"}
                    </p>
                  </div>
                  <div className="rounded-sm bg-[rgb(var(--c-page))] px-3 py-2 text-sm font-medium text-[rgb(var(--c-text-muted))]">
                    {t("uiLabel.Rows")}: {showingDetails ? detailTableData.length : rows.length}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-5" style={{ fontSize: `${fontSize}px` }}>
	                {detailError && showingDetails ? (
                    <p className="rounded-sm bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
                      {detailError}
                    </p>
                  ) : null}

                  {/* Two tables rather than one with a swapped column set: the
                      details view has no row to open, so it carries none of the
                      click, highlight and expansion wiring the group view needs. */}
                  {showingDetails ? (
                    <Table
                      columns={detailColumns}
                      data={detailTableData || []}
                      perPage={perPage}
                      headerRows={detailHeaderRows}
                      footerRows={detailFooterRows}
                      noDataMessage={
                        detailLoading ? t("reportUiA.expenseReport.loadingDetails") : t("reportUiA.expenseReport.noExpenseData")
                      }
                    />
                  ) : (
                    <Table
                      columns={columns}
                      data={tableData || []}
                      perPage={perPage}
                      headerRows={headerRows}
                      footerRows={footerRows}
                      noDataMessage={t("reportUiA.expenseReport.noExpenseData")}
                      onRowClick={handleGroupRowClick}
                      rowClassName={(row: any) =>
                        Number(row.key) === Number(expandedL3Id)
                          ? "bg-indigo-100 dark:bg-indigo-500/20"
                          : ""
                      }
                      renderRowExpansion={renderGroupDetails}
                    />
                  )}
	              </div>
            </div>
          </>
        )}
      </div>

      {/* The ref goes on the print component itself, not on a wrapper: it cuts
          its own pages now, and react-to-print has to be handed the element
          that carries them. rowsPerPage is the same Rows setting the screen
          uses, so what is on display and what comes off the printer break in
          the same places. */}
      {designed.node}
      <div className="hidden">
        <ExpenseReportPrint
          ref={printRef}
          branchName={branchName}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : "-"}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : "-"}
          title={t("tabLabel.Expense Report")}
          rows={rows}
          detailRows={detailRows}
          showDetails={showingDetails}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
          totals={totals}
        />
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
      <p className="mt-3 text-2xl font-semibold">{thousandSeparator(value)}</p>
    </div>
  );
};

export default ExpenseReport;
