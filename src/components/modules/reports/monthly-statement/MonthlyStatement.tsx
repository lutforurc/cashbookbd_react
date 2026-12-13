import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useReactToPrint } from "react-to-print";
import dayjs from "dayjs";
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { FiCheckSquare } from "react-icons/fi";

import { ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import FilterMenuShell from '../../../utils/components/FilterMenuShell';
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import PrintFontInput from '../../../utils/fields/PrintFontInput';

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { fetchMonthlyStatement } from "./monthlyStatementSlice";
import MonthlyStatementBody from "./MonthlyStatementBody";
import MonthlyStatementPrint from "./MonthlyStatementPrint";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import { toMonthlyStatementDocumentData } from "../../../utils/print-designer/papers/monthlyStatementPapers";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

const MonthlyStatement = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const monthlyStatement: any = useSelector((state: any) => state.monthlyStatement);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [fontSize, setFontSize] = useState<number>(12);
  const [filterOpen, setFilterOpen] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

  // The month the branch's transaction date falls in: its first day to that date.
  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;
    if (!protectedData) return;

    const { data: ddl, transactionDate } = protectedData;
    if (ddl) setDropdownData(ddl);

    if (transactionDate) {
      const [day, month, year] = transactionDate
        .split("/")
        .map((str: string) => Number(str.trim()));

      if (!isNaN(year) && year >= 1900 && year <= 2100) {
        setStartDate(new Date(year, month - 1, 1));
        setEndDate(new Date(year, month - 1, day));
      }
    }
  }, [branchDdlData?.protectedData?.data, branchDdlData?.protectedData?.transactionDate]);

  const handleRun = () => {
    if (!branchId) return void toast.info(t('reportUiB.selectBranch'));
    if (!startDate || !endDate) return void toast.info(t('reportUiB.selectDates'));

    dispatch(
      fetchMonthlyStatement({
        branch_id: Number(branchId),
        start_date: dayjs(startDate).format("YYYY-MM-DD"),
        end_date: dayjs(endDate).format("YYYY-MM-DD"),
      })
    );

    setFilterOpen(false);
  };

  const data = monthlyStatement?.data ?? null;

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Monthly Statement'),
  });

  // The branch's saved `monthly_statement` layout where there is one; none
  // saved prints MonthlyStatementPrint as before.
  const designed = useDesignedPrint('monthly_statement', t('tabLabel.Monthly Statement'));
  const handlePrint = () => {
    if (!data) return;
    const fmt = (n: number) => thousandSeparator(Number(n) || 0);
    const signed = (n: number) => (Number(n) < 0 ? `(${fmt(Math.abs(n))})` : fmt(n));
    const from = startDate ? dayjs(startDate).format(appDayjsFormat()) : "-";
    const to = endDate ? dayjs(endDate).format(appDayjsFormat()) : "-";
    designed.print(
      toMonthlyStatementDocumentData(data, `${from} to ${to}`, fmt, signed, {
        totalReceipts: t('reportUiB.totalReceipts'),
        totalPayments: t('reportUiB.totalPayments'),
        creditTransactions: `${t('reportUiB.creditTransactions')} (${t('reportUiB.notIncludedInCash')})`,
        netProfit: t('reportLabel.Net Profit'),
        netLoss: t('reportLabel.Net Loss'),
      }),
      printOld,
    );
  };

  const filterFields = (
    <>
      <div className="min-w-[260px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Branch')}</label>
        {branchDdlData?.isLoading ? <Loader /> : null}
        <BranchDropdown
          defaultValue={user?.user?.branch_id}
          value={branchId == null ? "" : String(branchId)}
          onChange={(e: any) => setBranchId(Number(e.target.value) || null)}
          branchDdl={dropdownData}
          className="w-full max-w-full font-medium text-sm p-2"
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

  const runButton = (
    <ButtonLoading
      onClick={handleRun}
      buttonLoading={monthlyStatement?.isLoading}
      label={t('uiLabel.Apply')}
      icon={<FiCheckSquare />}
      className="px-6 max-sm:w-full"
    />
  );

  return (
    <div>
      <HelmetTitle title={"Monthly Statement"} />

      <div className="px-0 py-3">
        <div className="flex flex-wrap items-end gap-3">
          {useFilterMenuEnabled ? (
            <FilterMenuShell
              enabled
              isOpen={filterOpen}
              onToggle={() => setFilterOpen((prev) => !prev)}
              menuWidthClassName="w-[min(92vw,320px)]"
            >
              {filterFields}
              <div className="flex justify-end gap-2 pt-1">{runButton}</div>
            </FilterMenuShell>
          ) : (
            <>
              {filterFields}
              {runButton}
            </>
          )}

          <div className="ml-auto flex items-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
            <PrintFontInput
              id="fontSize"
              name="fontSize"
              label={t('uiLabel.Font')}
              value={fontSize.toString()}
              onChange={(e) => setFontSize(Number(e.target.value))}
              type="text"
              className="w-20! text-sm text-center"
            />
            <PrintButton onClick={handlePrint} label={t('uiLabel.Print')} className="px-6" disabled={!data} />
          </div>
        </div>
      </div>

      {monthlyStatement?.isLoading ? <Loader /> : null}

      {data ? (
        <div className="w-full">
          <MonthlyStatementBody data={data} />
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-slate-500">{t('reportUiB.clickApplyStatement')}</p>
      )}

      {designed.node}
      {/* HIDDEN PRINT COMPONENT */}
      <div className="hidden">
        <MonthlyStatementPrint
          ref={printRef}
          data={data}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : ""}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : ""}
          fontSize={fontSize}
        />
      </div>
    </div>
  );
};

export default MonthlyStatement;
