import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import { ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import FilterMenuShell from '../../../utils/components/FilterMenuShell';
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";

import { getDateWiseTotal } from "./dateWiseDataSlice";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";

import Table from "../../../utils/others/Table";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";

import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { useReactToPrint } from "react-to-print";
import dayjs from "dayjs";
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import { FiCheckSquare, FiRotateCcw } from "react-icons/fi";

import DateWisePrint from "./DateWisePrint";
import { useSavedPaper } from "../../../utils/print-designer/useSavedPaper";
import { toDateWiseTotalDocumentData } from "../../../utils/print-designer/papers/dateWiseTotalPapers";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { useTranslation } from "react-i18next";

const DateWiseData = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const dateWiseTotal = useSelector((state: any) => state.dateWiseTotal);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | string | null>(null);

  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const [tableData, setTableData] = useState<any[]>([]);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [filterOpen, setFilterOpen] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);

  // -----------------------------------------------------
  // Load Branch List & Default Branch
  // -----------------------------------------------------
  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user.user.branch_id);
  }, []);

  // -----------------------------------------------------
  // Set Default Start/End Date From backend
  // -----------------------------------------------------
  // The start dates: the 1st of the transaction month to the transaction date.
  // Reset puts them back with the same function.
  const applyDefaultDates = () => {
    const transactionDate = branchDdlData?.protectedData?.transactionDate;
    if (!transactionDate) return;

    const [day, month, year] = transactionDate.split("/");

    setStartDate(new Date(Number(year), Number(month) - 1, 1));
    setEndDate(new Date(Number(year), Number(month) - 1, Number(day)));
  };

  useEffect(() => {
    if (
      branchDdlData?.protectedData?.data &&
      branchDdlData?.protectedData?.transactionDate
    ) {
      setDropdownData(branchDdlData.protectedData.data);
      applyDefaultDates();
    }
  }, [branchDdlData?.protectedData?.data]);

  // -----------------------------------------------------
  // Run Button → Load Table Data
  // -----------------------------------------------------
  const handleRun = () => {
    if (!branchId || !startDate || !endDate) return;

    const startD = dayjs(startDate).format("YYYY-MM-DD");
    const endD = dayjs(endDate).format("YYYY-MM-DD");

    dispatch(getDateWiseTotal({ branchId, startDate: startD, endDate: endD }));
    setFilterOpen(false);
  };

  const handleResetFilters = () => {
    setBranchId(user.user.branch_id);
    applyDefaultDates();
    setPerPage(0);
    setFontSize(12);
    setTableData([]);
    setFilterOpen(false);
  };

  // -----------------------------------------------------
  // SAFE row extractor (map error free)
  // -----------------------------------------------------
  const extractRows = (payload: any) => {
    if (!payload) return [];

    if (Array.isArray(payload)) return payload;

    if (Array.isArray(payload.data)) return payload.data;

    if (Array.isArray(payload.data?.data)) return payload.data.data;

    return [];
  };

  const toNumber = (value: any) => {
    const numberValue = Number(String(value ?? "").replace(/,/g, ""));
    return Number.isFinite(numberValue) ? numberValue : 0;
  };

  const isOpeningRow = (row: any) => {
    const label = String(row?.vr_date || "").trim().toLowerCase();
    return label === "opening";
  };

  const isRangeTotalRow = (row: any) => {
    const label = String(row?.vr_date || "").trim().toLowerCase();
    return label === "range total";
  };

  const isSummaryRow = (row: any) => {
    return isOpeningRow(row) || isRangeTotalRow(row);
  };

  const getOpeningBalance = (row: any) => {
    const balance = toNumber(row?.balance);
    if (balance) return balance;

    return toNumber(row?.debit) - toNumber(row?.credit);
  };

  // -----------------------------------------------------
  // Prepare Cumulative Table Data
  // -----------------------------------------------------
  useEffect(() => {
    const rows = extractRows(dateWiseTotal);

    if (rows.length === 0) {
      setTableData([]);
      return;
    }

    const openingRow = rows.find((row: any) => isOpeningRow(row));
    const openingDebit = openingRow ? toNumber(openingRow.debit) : 0;
    const openingCredit = openingRow ? toNumber(openingRow.credit) : 0;
    const openingBalance = openingRow ? getOpeningBalance(openingRow) : 0;
    let debit = openingDebit;
    let credit = openingCredit;
    let runningBalance = openingBalance;

    const computed = rows.map((row: any, index: number) => {
      if (isOpeningRow(row)) {
        runningBalance = getOpeningBalance(row);
        debit = toNumber(row.debit);
        credit = toNumber(row.credit);
        return {
          ...row,
          cumulative_debit: debit,
          cumulative_credit: credit,
          balance: runningBalance,
        };
      }

      if (isRangeTotalRow(row)) {
        return {
          ...row,
          cumulative_debit: debit,
          cumulative_credit: credit,
          balance: runningBalance,
        };
      }

      if (isSummaryRow(row)) {
        return row;
      }

      debit += toNumber(row.debit);
      credit += toNumber(row.credit);
      runningBalance = debit - credit;

      return {
        ...row,
        sl_number: row.sl_number ?? index + 1,
        cumulative_debit: debit,
        cumulative_credit: credit,
        balance: runningBalance,
      };
    });

    setTableData(computed);
  }, [dateWiseTotal]);

  // -----------------------------------------------------
  // Table Columns
  // -----------------------------------------------------
  const columns = [
    {
      key: "sl_number",
      header: t('uiLabel.Sl'),
      headerClass: "text-center",
      cellClass: "text-center",
    },
    {
      key: "vr_date",
      header: t('reportUiA.datewisedata.vrDate'),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: any) => formatAppDate(row.vr_date) || row.vr_date,
    },
    {
      key: "debit",
      header: t('uiLabel.Debit'),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) =>
        row.debit > 0 ? thousandSeparator(row.debit) : "-",
    },
    {
      key: "credit",
      header: t('uiLabel.Credit'),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) =>
        row.credit > 0 ? thousandSeparator(row.credit) : "-",
    },
    {
      key: "cumulative_debit",
      header: t('uiLabel.Cum. Debit'),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) =>
        row.cumulative_debit
          ? thousandSeparator(row.cumulative_debit)
          : "-",
    },
    {
      key: "cumulative_credit",
      header: t('uiLabel.Cum. Credit'),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) =>
        row.cumulative_credit
          ? thousandSeparator(row.cumulative_credit)
          : "-",
    },
    {
      key: "balance",
      header: t('uiLabel.Balance'),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) => thousandSeparator(row.balance),
    },
  ];

  // -----------------------------------------------------
  // Print Function
  // -----------------------------------------------------
  const handleOldPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('uiLabel.Datewise Total'),
  });

  // The branch's saved `date_wise_total` layout, else the sheet below.
  const { printPaper, paper } = useSavedPaper('date_wise_total', t('uiLabel.Datewise Total'));
  const handlePrint = () =>
    printPaper({
      branchId,
      rowsPerPage: perPage,
      fontSize,
      fallback: () => handleOldPrint(),
      build: () =>
        toDateWiseTotalDocumentData(
          tableData,
          startDate ? dayjs(startDate).format(appDayjsFormat()) : "",
          endDate ? dayjs(endDate).format(appDayjsFormat()) : "",
          (value) => formatAppDate(value) || "",
          (value) => {
            // MM/YYYY, read from either Y-m-d or d/m/Y.
            const said = String(value ?? "");
            const ymd = /^(\d{4})-(\d{2})/.exec(said);
            if (ymd) return `${ymd[2]}/${ymd[1]}`;
            const dmy = /^\d{1,2}[/-](\d{1,2})[/-](\d{4})/.exec(said);
            return dmy ? `${dmy[1].padStart(2, "0")}/${dmy[2]}` : "";
          },
        ),
    });

  // The three filter fields, drawn inline or inside the filter menu.
  const filterFields = (
    <>
      <div className="min-w-[260px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Branch')}</label>
        {branchDdlData.isLoading ? <Loader /> : ""}
        <BranchDropdown
          onChange={(e) => setBranchId(e.target.value)}
          value={branchId == null ? "" : String(branchId)}
          branchDdl={dropdownData}
          className="w-full font-medium text-sm p-2"
        />
      </div>

      {/* The two dates are one cell, so a full line never splits them. */}
      <div className="flex min-w-[min(372px,100%)] flex-[2_1_372px] gap-3">
        <div className="min-w-0 flex-1">
          <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }}
   selectedDate={startDate}
   setSelectedDate={setStartDate}
   setCurrentDate={setStartDate}
   className="font-medium text-sm w-full"
          />
        </div>

        <div className="min-w-0 flex-1">
          <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
          <InputDatePicker
   selectedDate={endDate}
   setSelectedDate={setEndDate}
   setCurrentDate={setEndDate}
   className="font-medium text-sm w-full"
          />
        </div>
      </div>
    </>
  );

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Datewise Total')} />

      <div className="px-0 py-3">
        {/* One wrapping row (owner, 2026-09-23): the fields stretch to fill
            it and one toolbar follows them, Cash Book's -- Apply and Reset
            were a group of their own at the left with Rows, Font and Print
            at the right, a line split in two. The filter menu is the shared
            FilterMenuShell now, not a copy of it. */}
        <div className="flex flex-wrap items-end gap-3">
          {useFilterMenuEnabled ? (
            <FilterMenuShell
              enabled
              isOpen={filterOpen}
              onToggle={() => setFilterOpen((prev) => !prev)}
              menuWidthClassName="w-[min(92vw,320px)]"
            >
              {filterFields}
              <div className="flex justify-end gap-2 pt-1">
                <ButtonLoading
                  onClick={handleRun}
                  buttonLoading={dateWiseTotal.isLoading}
                  label={t('uiLabel.Apply')}
                  icon={<FiCheckSquare />}
                  className="px-6"
                />
                <ButtonLoading
                  onClick={handleResetFilters}
                  buttonLoading={false}
                  label={t('uiLabel.Reset')}
                  icon={<FiRotateCcw />}
                  className="px-4"
                />
              </div>
            </FilterMenuShell>
          ) : (
            filterFields
          )}

          {useFilterMenuEnabled ? (
            <div className="ml-auto flex items-end gap-2">
              <PrintRowsInput
                id="perPage"
                name="perPage"
                label={t('uiLabel.Rows')}
                value={perPage.toString()}
                onChange={(e) => setPerPage(Number(e.target.value))}
                type="text"
                className="w-20! text-sm text-center"
              />
              <PrintFontInput
                id="fontSize"
                name="fontSize"
                label={t('uiLabel.Font')}
                value={fontSize.toString()}
                onChange={(e) => setFontSize(Number(e.target.value))}
                type="text"
                className="w-20! text-sm text-center"
              />
              <PrintButton
                onClick={handlePrint}
                label={t('uiLabel.Print')}
                className="px-6"
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
            </div>
          ) : (
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2 max-sm:w-full">
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
              <ButtonLoading
                onClick={handleRun}
                buttonLoading={dateWiseTotal.isLoading}
                label={t('uiLabel.Apply')}
                icon={<FiCheckSquare />}
                className="px-6"
              />
              <ButtonLoading
                onClick={handleResetFilters}
                buttonLoading={false}
                label={t('uiLabel.Reset')}
                icon={<FiRotateCcw />}
                className="px-4"
              />
              </div>
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
              <PrintRowsInput
                id="perPage"
                name="perPage"
                label={t('uiLabel.Rows')}
                value={perPage.toString()}
                onChange={(e) => setPerPage(Number(e.target.value))}
                type="text"
                className="w-20! text-sm text-center"
              />
              <PrintFontInput
                id="fontSize"
                name="fontSize"
                label={t('uiLabel.Font')}
                value={fontSize.toString()}
                onChange={(e) => setFontSize(Number(e.target.value))}
                type="text"
                className="w-20! text-sm text-center"
              />
              <PrintButton
                onClick={handlePrint}
                label={t('uiLabel.Print')}
                className="px-6"
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TABLE */}
      <div className="overflow-auto">
        {dateWiseTotal.isLoading && <Loader />}
        <Table
          columns={columns}
          data={tableData}
          rowClassName={(row: any) => (isRangeTotalRow(row) ? "font-bold text-[rgb(var(--c-text))]" : "")}
        />
      </div>

      {/* HIDDEN PRINT COMPONENT */}
      <div className="hidden">
        <DateWisePrint
          ref={printRef}
          rows={tableData}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : ""}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : ""}
          rowsPerPage={perPage}
          fontSize={fontSize}
          title={t('uiLabel.Datewise Total')}
        />
      </div>
      {paper}
    </div>
  );
};

export default DateWiseData;

