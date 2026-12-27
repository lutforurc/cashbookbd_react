import { ChangeEvent, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from "react-to-print";
import { FiCheckSquare, FiRotateCcw } from "react-icons/fi";
import { useTranslation } from "react-i18next";

import Loader from "../../../../common/Loader";
import { ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import WarehouseDropdown from "../../../utils/utils-functions/WarehouseDropdown";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { getDdlWarehouse } from "../../warehouse/ddlWarehouseSlider";
import httpService from "../../../services/httpService";
import { useSavedPaper } from "../../../utils/print-designer/useSavedPaper";
import { toGodownStockData } from "../../../utils/print-designer/papers/productReportPapers";

type StockRow = {
  branch_name?: string;
  warehouse: string;
  product_name: string;
  unit?: string;
  stock_qty: number;
};

const toNum = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const fmt = (value: any) => thousandSeparator(Math.round(toNum(value)));

const GodownStockReport = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const warehouseDdlData = useSelector((state: any) => state.activeWarehouse);
  const authUser = user?.user ?? user;
  const printRef = useRef<HTMLDivElement>(null);

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | string | null>(null);
  const [godownId, setGodownId] = useState<number | string | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [defaultTransactionDate, setDefaultTransactionDate] = useState<Date | null>(null);
  const [rows, setRows] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(getDdlWarehouse());
  }, [dispatch]);

  useEffect(() => {
    if (branchDdlData?.protectedData?.data && branchDdlData?.protectedData?.transactionDate) {
      setDropdownData(branchDdlData.protectedData.data);

      const [day, month, year] = branchDdlData.protectedData.transactionDate.split("/");
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

      setDefaultTransactionDate(parsedDate);
      setEndDate(parsedDate);
      if (authUser?.branch_id) setBranchId(authUser.branch_id);
    }
  }, [branchDdlData?.protectedData, authUser?.branch_id]);

  // The branch DDL selects id/name/address/phone only — it carries no godowns —
  // so the warehouses come from /active/warehouse, listed whole the way the
  // purchase and sales invoices list them. Ids are stringified so the print
  // header can match the selected value.
  const warehouseOptions: Array<{ id: string; name: string }> = (() => {
    const allWarehouses: any[] = Array.isArray(warehouseDdlData?.data) ? warehouseDdlData.data : [];
    return allWarehouses.map((w: any) => ({ id: w.id?.toString(), name: w.name }));
  })();

  const handleWarehouseChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setGodownId(e.target.value);
  };

  const selectedBranchName = (() => {
    return dropdownData.find(b => b.id?.toString() === branchId?.toString())?.name || '';
  })();

  const handleLoad = async () => {
    if (!branchId) {
      setError(t("reportUiA.godownStock.selectBranchError"));
      return;
    }
    // No warehouse chosen is a choice of its own — every warehouse — which the
    // report reads as an unfiltered godown_id.
    if (!endDate) {
      setError(t("reportUiA.godownStock.endDateError"));
      return;
    }

    const endD = dayjs(endDate).format("DD/MM/YYYY");

    setLoading(true);
    setError(null);

    try {
      const response = await httpService.get("/reports/godown-stock/data", {
        params: {
          branch_id: branchId,
          godown_id: godownId,
          enddate: endD,
        },
      });

      if (response.data?.success) {
        // foundData() nests the payload one level deeper: { data: { data: [...] } }.
        const data = response.data?.data?.data || [];
        setRows(Array.isArray(data) ? data : []);
        if (!data || data.length === 0) {
          setError(response.data?.message || t("reportUiA.godownStock.noStock"));
        }
      } else {
        setRows([]);
        setError(response.data?.message || t("reportUiA.godownStock.loadFailed"));
      }
    } catch (err: any) {
      setRows([]);
      setError(err?.response?.data?.message || err?.message || t("reportUiA.godownStock.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setRows([]);
    setError(null);
    setEndDate(defaultTransactionDate);
    setGodownId(null);
    if (authUser?.branch_id) setBranchId(authUser.branch_id);
  };

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${t("uiLabel.Godown Stock Report")} - ${dayjs(endDate).format("DD-MM-YYYY")}`,
  });
  // The branch's saved Godown Stock paper, or the old sheet.
  const { printPaper, paper, printBoxes } = useSavedPaper("godown_stock", t("uiLabel.Godown Stock Report"));
  const handlePrint = () =>
    printPaper({
      fallback: printOld,
      branchId,
      build: () =>
        toGodownStockData(rows, {
          branchName: selectedBranchName,
          warehouse: warehouseOptions.find(w => w.id === String(godownId))?.name || t("reportUiA.godownStock.allWarehouse"),
          endDate: endDate ? dayjs(endDate).format(appDayjsFormat()) : "",
        }),
    });


  return (
    <div className="">
      <HelmetTitle title={t("uiLabel.Godown Stock Report")} />

      <div className="py-3">
        <div className="flex flex-wrap items-end gap-3">
          {/* The three fields share the width; the buttons sit at the right. */}
          <div className="contents [&>*]:min-w-[min(160px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1">
          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t("uiLabel.Select Branch")}</label>
            {branchDdlData.isLoading ? <Loader /> : null}
            <BranchDropdown
              onChange={(e: any) => {
                setBranchId(e.target.value);
                setGodownId(null);
                setRows([]);
              }}
              value={branchId == null ? "" : String(branchId)}
              className="w-full font-medium text-sm p-2"
              branchDdl={dropdownData}
            />
          </div>


          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t("reportUiA.godownStock.selectWarehouse")}</label>
            {warehouseDdlData.isLoading ? <Loader /> : null}
            <WarehouseDropdown
 id="warehouse"
 onChange={handleWarehouseChange}
 emptyLabel={t("reportUiA.godownStock.allWarehouse")}
 className="w-full font-medium text-sm p-2"
 warehouseDdl={warehouseOptions}
 defaultValue={godownId == null ? "" : String(godownId)}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t("uiLabel.End Date")}</label>
            <InputDatePicker
 setCurrentDate={setEndDate}
 className="font-medium text-sm w-full"
 selectedDate={endDate}
 setSelectedDate={setEndDate}
            />
          </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <ButtonLoading
              onClick={handleLoad}
              buttonLoading={loading}
              label={t("uiLabel.Apply")}
              icon={<FiCheckSquare />}
              className="min-w-30"
            />
            <ButtonLoading
              onClick={handleReset}
              buttonLoading={false}
              label={t("uiLabel.Reset")}
              icon={<FiRotateCcw />}
              className="px-4"
            />
            {printBoxes}
            <PrintButton onClick={handlePrint} label={t("uiLabel.Print")} className="px-6" disabled={!rows.length} />
          </div>
        </div>
      </div>

      {error ? (
        <div className="mb-3 rounded-sm border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        {loading ? <Loader /> : null}
        <table className="min-w-full table-fixed border-collapse text-left text-sm text-[rgb(var(--c-text))]">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-[rgb(var(--c-text))]">
            <tr>
              <th className="w-14 whitespace-nowrap px-2 py-3 text-center font-semibold">#</th>
              <th className="px-3 py-3 font-semibold">{t("uiLabel.Warehouse")}</th>
              <th className="px-3 py-3 font-semibold">{t("uiLabel.Product")}</th>
              <th className="w-[110px] px-3 py-3 font-semibold">{t("uiLabel.Unit")}</th>
              <th className="w-[150px] px-3 py-3 text-right font-semibold">{t("reportUiA.godownStock.stockQty")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
            {rows.length ? (
              rows.map((row, index) => (
                <tr
                  key={index}
                  className={`transition-colors hover:bg-indigo-50 dark:hover:bg-gray-700 ${
                    toNum(row.stock_qty) < 0
                      ? "bg-red-100 dark:bg-red-900/30"
                      : ""
                  }`}
                >
                  <td className="whitespace-nowrap px-2 py-2 text-center">{index + 1}</td>
                  <td className="px-3 py-2">{row.warehouse}</td>
                  <td className="px-3 py-2">{row.product_name}</td>
                  <td className="px-3 py-2">{row.unit || '-'}</td>
                  <td className={`px-3 py-2 text-right font-semibold ${toNum(row.stock_qty) < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                    {toNum(row.stock_qty) < 0 ? '-' : ''}{fmt(Math.abs(toNum(row.stock_qty)))}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-4 text-center text-[rgb(var(--c-text-muted))]">{t("uiLabel.No data found")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="hidden">
      <div ref={printRef} className="p-6 bg-white text-black">
        {selectedBranchName && (
          <h2 className="text-lg font-bold mb-4">{t("reportUiA.godownStock.branchLine", { name: selectedBranchName })}</h2>
        )}
        <h3 className="text-base font-semibold mb-4">
          {t("reportUiA.godownStock.warehouseLine", { name: warehouseOptions.find(w => w.id === String(godownId))?.name || t("reportUiA.godownStock.allWarehouse") })}
        </h3>
        {endDate && (
          <p className="mb-4 text-sm text-gray-600">{t("reportUiA.godownStock.endDateLine", { date: dayjs(endDate).format(appDayjsFormat()) })}</p>
        )}

        <table className="min-w-full table-fixed border-collapse text-left text-sm text-gray-700 border border-gray-400">
          <thead className="bg-gray-300 text-xs uppercase text-gray-800">
            <tr>
              <th className="w-10 whitespace-nowrap px-2 py-2 text-center font-semibold border border-gray-400">#</th>
              <th className="px-3 py-2 font-semibold border border-gray-400">{t("uiLabel.Warehouse")}</th>
              <th className="px-3 py-2 font-semibold border border-gray-400">{t("uiLabel.Product")}</th>
              <th className="w-[110px] px-3 py-2 font-semibold border border-gray-400">{t("uiLabel.Unit")}</th>
              <th className="w-[150px] px-3 py-2 text-right font-semibold border border-gray-400">{t("reportUiA.godownStock.stockQty")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td className="whitespace-nowrap px-2 py-2 text-center border border-gray-400">{index + 1}</td>
                <td className="px-3 py-2 border border-gray-400">{row.warehouse}</td>
                <td className="px-3 py-2 border border-gray-400">{row.product_name}</td>
                <td className="px-3 py-2 border border-gray-400">{row.unit || '-'}</td>
                <td className="px-3 py-2 text-right font-semibold border border-gray-400">
                  {toNum(row.stock_qty) < 0 ? '-' : ''}{fmt(Math.abs(toNum(row.stock_qty)))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      {paper}
    </div>
  );
};

export default GodownStockReport;
