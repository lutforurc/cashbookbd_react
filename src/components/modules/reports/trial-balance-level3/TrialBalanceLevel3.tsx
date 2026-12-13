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
import Checkbox from "../../../utils/fields/Checkbox";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import Table from "../../../utils/others/Table";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import httpService from "../../../services/httpService";
import {
  API_REPORT_TRIAL_BALANCE_LEVEL4_URL,
  API_REPORT_TRIAL_BALANCE_WRITE_OFF_URL,
} from "../../../services/apiRoutes";

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { fetchTrialBalanceLevel3 } from "./trialBalanceLevel3Slice";
import TrialBalanceLevel3Print, { toTrialBalanceLevel3DocumentData } from "./TrialBalanceLevel3Print";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import ReportNotes, { NoteRef } from "../../../utils/utils-functions/ReportNotes";
import { buildTrialBalanceNotes } from "./trialBalanceNotes";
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
  /**
   * The ledgers under this group, sent only when the server was asked for them
   * (`with_children`). They are what the printed Detailed mode prints.
   */
  children?: any[];
};

type TrialBalanceLevel4Row = TrialBalanceRow & {
  coa3Id: number;
};

type TrialBalanceDiagnosticRow = TrialBalanceRow & {
  rowNetOpening: number;
  rowNetMovement: number;
  rowNetClosing: number;
  rowDifference: number;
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

/**
 * Whether a row has anything worth showing: any one of its six figures.
 *
 * ⚠️ NOT "closes non-zero". Movement is reported gross, so a head that took
 * real postings in the period and happens to net to nothing by the closing
 * date -- a return against a sale on the same head, an advance settled the
 * same month -- would otherwise drop off the report while its turnover sits
 * invisible. Deciding it here also keeps the screen and the printout showing
 * the same rows, since both read this list.
 */
const carriesFigures = (row: TrialBalanceRow) =>
  row.openingDebit !== 0 ||
  row.openingCredit !== 0 ||
  row.movementDebit !== 0 ||
  row.movementCredit !== 0 ||
  row.closingDebit !== 0 ||
  row.closingCredit !== 0;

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
        ]) || i18n.t('reportLabel.Unnamed Head'),
      ),      openingDebit: toNum(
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
      // Kept raw: the ledgers are a payload of their own, shaped for the print,
      // and normalizing them here would only be undone again on the way out.
      children: Array.isArray(item?.children) ? item.children : [],
    }))
    .map(oneSided)
    .filter(carriesFigures);
};

/**
 * Opening and Closing are balances, so a group shows each on one side only:
 * its members' Dr less their Cr, on whichever side the net falls (owner's rule
 * 2026-11-27, replacing the both-sides group of 2026-10-10). Movement stays
 * gross -- it is the period's turnover, not a balance. The net, and so the
 * report's Dr/Cr agreement, is unchanged.
 */
const oneSided = <T extends { openingDebit: number; openingCredit: number; closingDebit: number; closingCredit: number }>(
  row: T,
): T => {
  const opening = row.openingDebit - row.openingCredit;
  const closing = row.closingDebit - row.closingCredit;
  return {
    ...row,
    openingDebit: opening > 0 ? opening : 0,
    openingCredit: opening < 0 ? -opening : 0,
    closingDebit: closing > 0 ? closing : 0,
    closingCredit: closing < 0 ? -closing : 0,
  };
};

const normalizeLevel4Rows = (items: any[]): TrialBalanceLevel4Row[] => {
  return items
    .map((item: any, index: number) => ({
      key: `${pickFirst(item, ["coa4_id", "id", "code", "head_code"]) || index}`,
      code: String(
        pickFirst(item, ["coa4_id", "id", "code", "head_code", "account_code", "coa_code"]) ||
          "",
      ),
      coa3Id: toNum(
        pickFirst(item, ["coa3_id", "coal3_id", "acc_coa_level3_id"]),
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
    .filter(carriesFigures);
};

const formatAmount = (amount: number) => {
  const formatted = thousandSeparator(Math.abs(amount));
  return amount < 0 ? `(${formatted})` : formatted;
};

const TrialBalanceLevel3 = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const trialBalanceState: any = useSelector(
    (state: any) => state.trialBalanceLevel3,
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
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  /**
   * Detailed mode: the PRINT carries each group's ledgers under it. The screen
   * is untouched by it -- it already opens a group on click, which is a better
   * way to read ledgers on a screen than a long flat list.
   */
  const [detailed, setDetailed] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [expandedL3Id, setExpandedL3Id] = useState<number | null>(null);
  const [level4Rows, setLevel4Rows] = useState<TrialBalanceLevel4Row[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  // Write-offs of the loaded period at cost, for note 6 (0 = no note).
  const [writeOff, setWriteOff] = useState(0);
  // Goods received in the same period without a purchase, for the same note.
  // Its own figure, never netted against the write-off above.
  const [stockIn, setStockIn] = useState(0);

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
    // The group's Bangla name when the screen is in Bangla, where it has one.
    const named =
      languageCode !== "en"
        ? items.map((item: any) =>
            item?.coal3_name_local ? { ...item, coal3_name: item.coal3_name_local } : item,
          )
        : items;
    return normalizeRows(named);
  }, [rawReportData, languageCode]);

  /**
   * The list the PRINT reads: the groups, and in Detailed mode each group
   * followed by its ledgers, marked `child` so the print indents them and gives
   * them no serial.
   *
   * ⚠️ THE GRAND TOTAL IS NOT TAKEN FROM THIS LIST. It comes from `totals`,
   * which is the groups alone -- adding the ledgers into a total that already
   * contains them would report the book at roughly twice its size.
   */
  const printRows = useMemo(() => {
    if (!detailed) return rows;

    return rows.flatMap((row) => [
      row,
      ...normalizeLevel4Rows(row.children || []).map((child) => ({
        ...child,
        // Ledgers are unique chart heads, but a group and a ledger could still
        // land on the same number, so the group's key is the prefix.
        key: `${row.key}-${child.key}`,
        child: true,
      })),
    ]);
  }, [rows, detailed]);

  const tableData = useMemo(() => {
    return rows.map((row, index) => ({
      sl_number: index + 1,
      ...row,
    }));
  }, [rows]);

  const totals = useMemo(() => {
    const totalsSource = rawReportData?.totals || rawReportData?.summary || {};

    return {
      // Opening and closing are summed from the one-sided rows: the server's
      // totals add each group's Dr and Cr separately, which no longer matches
      // what the rows show.
      openingDebit: rows.reduce((sum, row) => sum + row.openingDebit, 0),
      openingCredit: rows.reduce((sum, row) => sum + row.openingCredit, 0),
      movementDebit:
        toNum(pickFirst(totalsSource, ["movement_debit_bal", "movement_debit"])) ||
        rows.reduce((sum, row) => sum + row.movementDebit, 0),
      movementCredit:
        toNum(
          pickFirst(totalsSource, ["movement_credit_bal", "movement_credit"]),
        ) || rows.reduce((sum, row) => sum + row.movementCredit, 0),
      closingDebit: rows.reduce((sum, row) => sum + row.closingDebit, 0),
      closingCredit: rows.reduce((sum, row) => sum + row.closingCredit, 0),
    };
  }, [rawReportData, rows]);

  const diagnostics = useMemo(() => {
    const rowTotals = rows.reduce(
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

    const imbalanceRows: TrialBalanceDiagnosticRow[] = rows
      .map((row) => {
        const rowNetOpening = row.openingDebit - row.openingCredit;
        const rowNetMovement = row.movementDebit - row.movementCredit;
        const rowNetClosing = row.closingDebit - row.closingCredit;
        const rowDifference = rowNetOpening + rowNetMovement - rowNetClosing;

        return {
          ...row,
          rowNetOpening,
          rowNetMovement,
          rowNetClosing,
          rowDifference,
        };
      })
      .filter((row) => Math.abs(row.rowDifference) > 0.009)
      .sort((a, b) => Math.abs(b.rowDifference) - Math.abs(a.rowDifference));

    return {
      rowTotals,
      totalsGap: {
        opening: totals.openingDebit - totals.openingCredit,
        movement: totals.movementDebit - totals.movementCredit,
        closing: totals.closingDebit - totals.closingCredit,
      },
      sourceVsRows: {
        openingDebit: totals.openingDebit - rowTotals.openingDebit,
        openingCredit: totals.openingCredit - rowTotals.openingCredit,
        movementDebit: totals.movementDebit - rowTotals.movementDebit,
        movementCredit: totals.movementCredit - rowTotals.movementCredit,
        closingDebit: totals.closingDebit - rowTotals.closingDebit,
        closingCredit: totals.closingCredit - rowTotals.closingCredit,
      },
      imbalanceRows,
    };
  }, [rows, totals]);

  const showDifferenceDebug = useMemo(() => {
    const hasTotalsGap =
      Math.abs(diagnostics.totalsGap.opening) > 0.009 ||
      Math.abs(diagnostics.totalsGap.movement) > 0.009 ||
      Math.abs(diagnostics.totalsGap.closing) > 0.009;

    const hasSourceVsRowsGap = Object.values(diagnostics.sourceVsRows).some(
      (value) => Math.abs(value) > 0.009,
    );

    return hasTotalsGap || hasSourceVsRowsGap || diagnostics.imbalanceRows.length > 0;
  }, [diagnostics]);

  const hasReportData = rows.length > 0;

  /**
   * ⚠️ THE LEDGERS ARRIVE WITH THE REPORT OR NOT AT ALL, SO THE FLAG HAS TO GO
   * BACK AND ASK. They are the bulk of the payload -- 589 rows on a branch this
   * size -- so the server only sends them when asked, which means ticking
   * Detailed after a report is already on screen cannot be served from what is
   * in hand. It re-runs the same request with the flag.
   *
   * Guarded on `hasReportData` so ticking the box before the first Load does
   * not fire a report of its own; the Load that follows carries the flag.
   */
  useEffect(() => {
    if (!hasReportData || !branchId || !startDate || !endDate) return;

    dispatch(
      fetchTrialBalanceLevel3({
        branch_id: Number(branchId),
        start_date: dayjs(startDate).format("YYYY-MM-DD"),
        end_date: dayjs(endDate).format("YYYY-MM-DD"),
        with_children: detailed ? 1 : undefined,
      }) as any,
    );
    // `detailed` is the whole trigger; the rest are read, not watched -- they
    // only change through Apply, which fetches for itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailed]);

  const selectedLevel3Row = useMemo(() => {
    return rows.find((row) => Number(row.key) === Number(expandedL3Id)) || null;
  }, [expandedL3Id, rows]);

  const selectedLevel4Rows = useMemo(() => {
    if (!expandedL3Id) return [];
    return level4Rows.filter((row) => Number(row.coa3Id) === Number(expandedL3Id));
  }, [expandedL3Id, level4Rows]);

  const selectedLevel4Totals = useMemo(() => {
    return selectedLevel4Rows.reduce(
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
  }, [selectedLevel4Rows]);

  const branchName = useMemo(() => {
    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );
    return selected?.name || i18n.t('reportUiB.selectedBranch');
  }, [dropdownData, branchId]);

  /**
   * The same notes the printed sheet carries, read from the same list, so the
   * two surfaces cannot describe this report two ways.
   */
  const trialBalanceNotes = useMemo(
    () =>
      buildTrialBalanceNotes({
        branchName,
        startDate: startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined,
        endDate: endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined,
        productOut: writeOff,
        productIn: stockIn,
      }),
    [branchName, startDate, endDate, writeOff, stockIn],
  );

  /** Note [6] is written only where stock moved outside the ledger. */
  const hasStockNote = Number(writeOff) > 0 || Number(stockIn) > 0;

  const handleBranchChange = (e: any) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  const handleActionButtonClick = async () => {
    if (!branchId) return void toast.info(i18n.t('reportUiB.selectBranch'));
    if (!startDate || !endDate) return void toast.info(i18n.t('reportUiB.selectDates'));

    setButtonLoading(true);
    setExpandedL3Id(null);
    setLevel4Rows([]);
    setDetailError(null);
    setWriteOff(0);
    setStockIn(0);

    const params = {
      branch_id: Number(branchId),
      start_date: dayjs(startDate).format("YYYY-MM-DD"),
      end_date: dayjs(endDate).format("YYYY-MM-DD"),
    };

    const action = await dispatch(
      fetchTrialBalanceLevel3({
        ...params,
        with_children: detailed ? 1 : undefined,
      }) as any,
    );

    setButtonLoading(false);

    if (action?.meta?.requestStatus !== "fulfilled") {
      toast.error(action?.payload || i18n.t('reportUiB.reportLoadFailed'));
      return;
    }

    setFilterOpen(false);

    // Note 6's figures -- both directions. A failure only leaves the note out --
    // the report itself has already loaded and does not depend on it.
    try {
      const res = await httpService.get(API_REPORT_TRIAL_BALANCE_WRITE_OFF_URL, { params });
      setWriteOff(Number(res?.data?.data?.data?.product_out) || 0);
      setStockIn(Number(res?.data?.data?.data?.product_in) || 0);
    } catch {
      setWriteOff(0);
      setStockIn(0);
    }
  };

  const handleLevel3RowClick = async (row: TrialBalanceRow) => {
    const coa3Id = Number(row.key || row.code);
    if (!Number.isFinite(coa3Id) || !branchId || !startDate || !endDate) return;

    if (expandedL3Id === coa3Id) {
      setExpandedL3Id(null);
      return;
    }

    setExpandedL3Id(coa3Id);
    setDetailError(null);

    if (level4Rows.length > 0) return;

    try {
      setDetailLoading(true);
      const res = await httpService.get(API_REPORT_TRIAL_BALANCE_LEVEL4_URL, {
        params: {
          branch_id: Number(branchId),
          start_date: dayjs(startDate).format("YYYY-MM-DD"),
          end_date: dayjs(endDate).format("YYYY-MM-DD"),
        },
      });

      setLevel4Rows(normalizeLevel4Rows(findArrayCollection(res.data)));
    } catch (error: any) {
      setDetailError(
        error?.response?.data?.message || error.message || i18n.t('reportUiB.detailsLoadFailed'),
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: rl("Trial Balance Group"),
  });

  // The branch's own layout from Paper Layout, when one is saved; none = the old print above.
  const designed = useDesignedPrint('trial_balance_level3', rl("Trial Balance Group"));
  const printDesigned = () => designed.print(toTrialBalanceLevel3DocumentData({ branchName, startDate: startDate ? dayjs(startDate).format(appDayjsFormat()) : "-", endDate: endDate ? dayjs(endDate).format(appDayjsFormat()) : "-", productOut: writeOff, productIn: stockIn, rows: printRows, totals }), () => handlePrint(), { rowsPerPage: Number(perPage), fontSize: Number(fontSize) });

  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    applyDefaultDates(branchDdlData?.protectedData?.transactionDate);
    setPerPage(0);
    setFontSize(10);
    setFilterOpen(false);
  };

  const columns = [
    {
      key: "sl_number",
      header: i18n.t('uiLabel.Sl. No'),
      headerClass: "text-center",
      cellClass: "text-center w-20",
      render: (row: any) => <div>{row.sl_number}</div>,
    },
    {
      key: "name",
      header: rl("Description"),
      cellClass: "w-80",
      render: (row: any) => <div className="whitespace-normal">{rl(row.name)}</div>,
    },
    {
      key: "openingDebit",
      header: rl("Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.openingDebit ? thousandSeparator(row.openingDebit) : '-'}</div>,
    },
    {
      key: "openingCredit",
      header: rl("Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.openingCredit ? thousandSeparator(row.openingCredit) : '-'}</div>,
    },
    {
      key: "movementDebit",
      header: rl("Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.movementDebit ? thousandSeparator(row.movementDebit) : '-'}</div>,
    },
    {
      key: "movementCredit",
      header: rl("Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.movementCredit ? thousandSeparator(row.movementCredit) : '-'}</div>,
    },
    {
      key: "closingDebit",
      header: rl("Dr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.closingDebit ? thousandSeparator(row.closingDebit) : '-'}</div>,
    },
    {
      key: "closingCredit",
      header: rl("Cr"),
      headerClass: "text-right",
      cellClass: "text-right w-32",
      render: (row: any) => <div>{row.closingCredit ? thousandSeparator(row.closingCredit) : '-'}</div>,
    },
  ];

  const headerRows = [
    [
      { label: i18n.t('uiLabel.Sl. No'), rowSpan: 2, className: "text-center" },
      // The same references the printed sheet carries, put where each note's
      // subject is: the columns are note 2, the group rows note 3.
      { label: <>{rl("Description")}<NoteRef n={3} /></>, rowSpan: 2 },
      { label: rl("Opening"), colSpan: 2, className: "text-center" },
      { label: <>{rl("Movement")}<NoteRef n={2} /></>, colSpan: 2, className: "text-center" },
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
      {
        label: (
          <>
            {rl("Grand Total")}
            <NoteRef n={4} />
            <NoteRef n={5} />
            {hasStockNote && <NoteRef n={6} />}
          </>
        ),
        colSpan: 2,
        className: "text-right",
      },
      { label: totals.openingDebit ? thousandSeparator(totals.openingDebit) : '-', className: "text-right" },
      { label: totals.openingCredit ? thousandSeparator(totals.openingCredit) : '-', className: "text-right" },
      { label: totals.movementDebit ? thousandSeparator(totals.movementDebit) : '-', className: "text-right" },
      { label: totals.movementCredit ? thousandSeparator(totals.movementCredit) : '-', className: "text-right" },
      { label: totals.closingDebit ? thousandSeparator(totals.closingDebit) : '-', className: "text-right" },
      { label: totals.closingCredit ? thousandSeparator(totals.closingCredit) : '-', className: "text-right" },
    ],
  ];

  return (
    <div ref={digitsRef} className="contents">
      <HelmetTitle title={t('reportLabel.Trial Balance Group')} />
      <div className="mx-auto space-y-2">
        <div className="pl-0 pr-1 py-3">
          <div className={`gap-3 ${useFilterMenuEnabled ? "flex flex-wrap items-center gap-3" : "flex flex-wrap items-end"}`}>
            <div className={useFilterMenuEnabled ? "relative shrink-0" : "contents "}>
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

                    {/* The two dates are one cell, so a full line never splits them. */}
                    <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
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
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
                <Checkbox
                  id="tbl3-detailed"
                  name="detailed"
                  checked={detailed}
                  onChange={(e: any) => setDetailed(e.target.checked)}
                  label={t('uiLabel.Detailed')}
                  className="pb-2"
                />
                <PrintRowsInput
                  type="number"
                  id="tbl3-per-page"
                  label=""
                  value={perPage}
                  onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                  className="w-20! text-center"
                />
                <PrintFontInput
                  type="number"
                  id="tbl3-font-size"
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
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2 max-sm:w-full">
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
                <div className="flex flex-wrap items-end justify-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
                  <Checkbox
                    id="tbl3-detailed-inline"
                    name="detailed"
                    checked={detailed}
                    onChange={(e: any) => setDetailed(e.target.checked)}
                    label={t('uiLabel.Detailed')}
                    className="pb-2"
                  />
                  <PrintRowsInput
                    type="number"
                    id="tbl3-per-page"
                    label=""
                    value={perPage}
                    onChange={(e: any) => setPerPage(Number(e.target.value) || 0)}
                    className="w-20! text-center"
                  />
                  <PrintFontInput
                    type="number"
                    id="tbl3-font-size"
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
          <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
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
              <SummaryCard
                title={t('uiLabel.Closing Debit')}
                value={ totals.closingDebit}
                tone="emerald"
              />
              <SummaryCard
                title={t('uiLabel.Closing Credit')}
                value={totals.closingCredit}
                tone="blue"
              />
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

            {showDifferenceDebug && (
            <div className="rounded-sm border border-amber-200 bg-amber-50 shadow-default dark:border-amber-500/20 dark:bg-amber-500/10">
              <div className="border-b border-amber-200 px-5 py-4 dark:border-amber-500/20">
                <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-100">
                  {t('uiLabel.Difference Debug')}
                </h3>
                <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
                  {t('reportUiB.mismatchSectionHint')}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 px-5 py-5 lg:grid-cols-3">
                <div className="rounded-sm border border-amber-200 bg-[rgb(var(--c-surface))] p-4 dark:border-amber-500/20">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t('uiLabel.Totals Gap')}
                  </p>
                  <div className="mt-3 space-y-2 text-sm text-[rgb(var(--c-text))]">
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.openingDrCr')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.totalsGap.opening)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.movementDrCr')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.totalsGap.movement)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.closingDrCr')}</span>
                      <span className="font-semibold text-amber-700 dark:text-amber-200">
                        {thousandSeparator(diagnostics.totalsGap.closing)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-sm border border-amber-200 bg-[rgb(var(--c-surface))] p-4 dark:border-amber-500/20">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t('uiLabel.Totals vs Rows')}
                  </p>
                  <div className="mt-3 space-y-2 text-sm text-[rgb(var(--c-text))]">
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.openingDebit')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.sourceVsRows.openingDebit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.openingCredit')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.sourceVsRows.openingCredit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.movementDebit')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.sourceVsRows.movementDebit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.movementCredit')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.sourceVsRows.movementCredit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('uiLabel.Closing Debit')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.sourceVsRows.closingDebit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('uiLabel.Closing Credit')}</span>
                      <span className="font-semibold">
                        {thousandSeparator(diagnostics.sourceVsRows.closingCredit)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-sm border border-amber-200 bg-[rgb(var(--c-surface))] p-4 dark:border-amber-500/20">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t('uiLabel.Row Integrity')}
                  </p>
                  <div className="mt-3 space-y-2 text-sm text-[rgb(var(--c-text))]">
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.imbalancedRows')}</span>
                      <span className="font-semibold">
                        {diagnostics.imbalanceRows.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>{t('reportUiB.largestRowGap')}</span>
                      <span className="font-semibold">
                        {diagnostics.imbalanceRows[0]
                          ? thousandSeparator(diagnostics.imbalanceRows[0].rowDifference)
                          : thousandSeparator(0)}
                      </span>
                    </div>
                    <p className="pt-2 text-xs text-[rgb(var(--c-text-muted))]">
                      Formula checked per row: (Opening Dr - Cr) + (Movement Dr - Cr) = (Closing Dr - Cr)
                    </p>
                  </div>
                </div>
              </div>

              {diagnostics.imbalanceRows.length > 0 && (
                <div className="border-t border-amber-200 px-5 py-5 dark:border-amber-500/20">
                  <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                    {t('uiLabel.Top Imbalanced COA L3 Heads')}
                  </h4>
                  <div className="mt-3 overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-amber-200 text-left dark:border-amber-500/20">
                          <th className="px-2 py-2">{t('uiLabel.Code')}</th>
                          <th className="px-2 py-2">{rl("Description")}</th>
                          <th className="px-2 py-2 text-right">{t('uiLabel.Opening Net')}</th>
                          <th className="px-2 py-2 text-right">{t('uiLabel.Movement Net')}</th>
                          <th className="px-2 py-2 text-right">{t('uiLabel.Closing Net')}</th>
                          <th className="px-2 py-2 text-right">{t('uiLabel.Row Gap')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diagnostics.imbalanceRows.slice(0, 10).map((row) => (
                          <tr
                            key={`debug-${row.key}`}
                            className="border-b border-amber-100 dark:border-amber-500/10"
                          >
                            <td className="px-2 py-2">{row.code || "-"}</td>
                            <td className="px-2 py-2">{rl(row.name)}</td>
                            <td className="px-2 py-2 text-right">
                              {thousandSeparator(row.rowNetOpening)}
                            </td>
                            <td className="px-2 py-2 text-right">
                              {thousandSeparator(row.rowNetMovement)}
                            </td>
                            <td className="px-2 py-2 text-right">
                              {thousandSeparator(row.rowNetClosing)}
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-amber-700 dark:text-amber-200">
                              {thousandSeparator(row.rowDifference)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            )}

            <div className="overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
              <div className="border-b border-[rgb(var(--c-border))] px-5 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                      {t('uiLabel.Trial Balance Rows')}
                      {/* [1] is the basis of the whole report and belongs to no
                          row, so it hangs on the report's own title -- the same
                          place the printed sheet puts it. */}
                      <NoteRef n={1} />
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
                    onRowClick={handleLevel3RowClick}
                    rowClassName={(row: any) =>
                      Number(row.key) === Number(expandedL3Id)
                        ? "bg-indigo-100 dark:bg-indigo-500/20"
                        : ""
                    }
	                />

                  {/* The report's own basis and the rest of what it cannot say
                      about itself, BELOW the table and its Grand Total, because
                      it answers questions a reader only has once the total is
                      in front of them. Imported, not retyped, so the screen and
                      the printed sheet say the same thing. */}
                  <ReportNotes
                    title={rl("Notes to the Trial Balance")}
                    notes={trialBalanceNotes}
                  />

                  {expandedL3Id && (
                    <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))]">
                      <div className="flex flex-col gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h4 className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                            {selectedLevel3Row?.name || t('tabLabel.CoA L3')} Details
                          </h4>
                          <p className="text-sm text-[rgb(var(--c-text-muted))]">
                            COA L3 ID: {expandedL3Id}
                          </p>
                        </div>
                        <div className={`rounded-sm ${SURFACE} px-3 py-2 text-sm font-medium text-[rgb(var(--c-text))]`}>
                          Level 4 Heads: {detailLoading ? "Loading..." : selectedLevel4Rows.length}
                        </div>
                      </div>

                      {detailError && (
                        <div className="px-4 py-3 text-sm text-red-600 dark:text-red-300">
                          {detailError}
                        </div>
                      )}

                      {!detailLoading && !detailError && selectedLevel4Rows.length === 0 && (
                        <div className="px-4 py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">
                          {t('uiLabel.No Level 4 details found')}
                        </div>
                      )}

                      {selectedLevel4Rows.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="min-w-full table-fixed text-left text-sm text-[rgb(var(--c-text))]">
                            {/* ⚠️ STACKED, LIKE THE BALANCE SHEET'S. Six headings
                                reading "Opening Dr, Opening Cr, Movement Dr..."
                                make the reader parse each one to find the pair
                                it belongs to. Said once above and Dr/Cr under
                                it, the three periods are three blocks the eye
                                lands on, and the two columns inside each are
                                obviously a pair. Same table on two reports
                                should not be read two ways. */}
                            <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-800 dark:text-gray-300">
                              <tr>
                                <th rowSpan={2} className="w-16 px-3 pt-3 pb-3 text-center align-middle">
                                  {t('uiLabel.Sl. No')}
                                </th>
                                <th rowSpan={2} className="w-80 px-3 pt-3 pb-3 align-middle">
                                  {t('uiLabel.Accounts Head Name')}
                                </th>
                                <th colSpan={2} className="w-64 px-3 pt-3 pb-1 text-center">
                                  {rl("Opening")}
                                </th>
                                <th colSpan={2} className="w-64 px-3 pt-3 pb-1 text-center">
                                  {rl("Movement")}
                                </th>
                                <th colSpan={2} className="w-64 px-3 pt-3 pb-1 text-center">
                                  {rl("Closing")}
                                </th>
                              </tr>
                              <tr>
                                {/* Centred, like the table above this panel. The
                                    figures underneath are right aligned, as
                                    money should be, but a two-letter heading
                                    pushed to the same edge drifts away from the
                                    column it names. */}
                                {["Dr", "Cr", "Dr", "Cr", "Dr", "Cr"].map((label, index) => (
                                  <th
                                    key={`${rl(label)}-${index}`}
                                    className="w-32 px-3 pb-3 text-center font-semibold"
                                  >
                                    {rl(label)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                              {selectedLevel4Rows.map((row, index) => (
                                <tr key={row.key}>
                                  <td className="px-3 py-2 text-center">{index + 1}</td>
                                  <td className="px-3 py-2">{rl(row.name)}</td>
                                  <td className="px-3 py-2 text-right">{thousandSeparator(row.openingDebit)}</td>
                                  <td className="px-3 py-2 text-right">{thousandSeparator(row.openingCredit)}</td>
                                  <td className="px-3 py-2 text-right">{thousandSeparator(row.movementDebit)}</td>
                                  <td className="px-3 py-2 text-right">{thousandSeparator(row.movementCredit)}</td>
                                  <td className="px-3 py-2 text-right">{thousandSeparator(row.closingDebit)}</td>
                                  <td className="px-3 py-2 text-right">{thousandSeparator(row.closingCredit)}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot className={TABLE_FOOT}>
                              <tr>
                                <td colSpan={2} className="px-3 py-3 text-right">{rl("Total")}</td>
                                <td className="px-3 py-3 text-right">{thousandSeparator(selectedLevel4Totals.openingDebit)}</td>
                                <td className="px-3 py-3 text-right">{thousandSeparator(selectedLevel4Totals.openingCredit)}</td>
                                <td className="px-3 py-3 text-right">{thousandSeparator(selectedLevel4Totals.movementDebit)}</td>
                                <td className="px-3 py-3 text-right">{thousandSeparator(selectedLevel4Totals.movementCredit)}</td>
                                <td className="px-3 py-3 text-right">{thousandSeparator(selectedLevel4Totals.closingDebit)}</td>
                                <td className="px-3 py-3 text-right">{thousandSeparator(selectedLevel4Totals.closingCredit)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
	              </div>
            </div>
          </>
        )}
      </div>

      {/* The ref goes on the print component itself now that it cuts its own
          pages, and rowsPerPage is the same Rows setting the screen uses. */}
      {designed.node}
      <div className="hidden">
        <TrialBalanceLevel3Print
          ref={printRef}
          branchName={branchName}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : "-"}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : "-"}
          productOut={writeOff}
          productIn={stockIn}
          rows={printRows}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
          totals={totals}
        />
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

export default TrialBalanceLevel3;

