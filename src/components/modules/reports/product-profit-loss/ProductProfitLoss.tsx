import { useEffect, useMemo, useRef, useState } from "react";
import { CARD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import dayjs from "dayjs";
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import dateRangeError from "../../../utils/utils-functions/dateRangeError";
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from "react-redux";
import { useReactToPrint } from "react-to-print";
import { FiCheckSquare, FiFilter, FiRotateCcw } from "react-icons/fi";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import InputDatePicker from "../../../utils/fields/DatePicker";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import httpService from "../../../services/httpService";
import { API_REPORT_PRODUCT_PROFIT_LOSS_URL } from "../../../services/apiRoutes";
import Table from "../../../utils/others/Table";
import ProductProfitLossPrint, { formatVoucherDate, getPurchaseInvoiceText } from "./ProductProfitLossPrint";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import { toProductProfitLossDocumentData } from "../../../utils/print-designer/papers/productProfitLossPapers";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { VoucherPrintRegistry } from "../../vouchers/VoucherPrintRegistry";
import { useVoucherPrint } from "../../vouchers";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { Button } from '../../../../pages/UiElements/CustomButtons';

type ProductProfitRow = {
  sl?: number;
  mid?: number | null;
  vr_no?: string | number | null;
  vr_date?: string | null;
  purchase_invoice?: string | null;
  purchase_invoice_date?: string | null;
  purchase_vr_no?: string | number | null;
  purchase_vr_date?: string | null;
  purchase_invoice_no?: string | number | null;
  purchase_invoices?: Array<string | number | null> | null;
  purchase_details?: Array<Record<string, any>> | null;
  product_id?: number;
  product_name: string;
  sold_qty: number;
  opening_qty?: number;
  opening_amount?: number;
  period_in_qty?: number;
  period_in_amount?: number;
  closing_qty?: number;
  closing_amount?: number;
  unit_purchase_rate: number | null;
  purchase_total: number | null;
  unit_sale_rate: number;
  sale_total: number;
  profit: number | null;
  warning?: string;
};

type PurchaseInvoiceEntry = {
  label: string;
  vrNo: string;
  mtmId: number | null;
};

const formatVoucherDate = (value: string | null | undefined) => {
  if (!value) return "-";

  // The server sends d/m/Y ('02/12/2026'); dayjs() would read it month-first.
  return formatAppDate(value) || value;
};

const normalizeTextList = (values: Array<unknown>) => {
  const seen = new Set<string>();

  return values
    .map((value) => {
      if (value === null || value === undefined) return "";
      return String(value).trim();
    })
    .filter((value) => {
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
};

const getPurchaseInvoiceLines = (row: ProductProfitRow) => {
  const detailLines = Array.isArray(row?.purchase_details)
    ? row.purchase_details.flatMap((detail) =>
        normalizeTextList([
          detail?.purchase_invoice,
          detail?.purchase_invoice_no,
          detail?.purchase_vr_no,
          detail?.invoice_no,
          detail?.vr_no,
          detail?.label,
        ])
      )
    : [];

  return normalizeTextList([
    row?.purchase_invoice,
    row?.purchase_vr_no,
    row?.purchase_invoice_no,
    ...(Array.isArray(row?.purchase_invoices) ? row.purchase_invoices : []),
    ...detailLines,
  ]);
};

const getPurchaseInvoiceEntries = (row: ProductProfitRow): PurchaseInvoiceEntry[] => {
  const entries: PurchaseInvoiceEntry[] = [];
  const seen = new Set<string>();

  const pushEntry = (value: unknown, mtmId?: unknown) => {
    if (value === null || value === undefined) return;

    const label = String(value).trim();
    if (!label) return;

    const key = `${label}::${String(mtmId ?? "")}`;
    if (seen.has(key)) return;
    seen.add(key);

    const parsedMtmId = Number(mtmId);

    entries.push({
      label,
      vrNo: label,
      mtmId: Number.isFinite(parsedMtmId) && parsedMtmId > 0 ? parsedMtmId : null,
    });
  };

  if (Array.isArray(row?.purchase_details)) {
    row.purchase_details.forEach((detail) => {
      pushEntry(
        detail?.purchase_invoice ??
          detail?.purchase_invoice_no ??
          detail?.purchase_vr_no ??
          detail?.invoice_no ??
          detail?.vr_no ??
          detail?.label,
        detail?.mtm_id ?? detail?.mid ?? detail?.mtmId
      );
    });
  }

  if (entries.length === 0) {
    getPurchaseInvoiceLines(row).forEach((line) => pushEntry(line));
  }

  return entries;
};

const getNetLabel = (amount: number) => {
  if (amount > 0) return "Profit";
  if (amount < 0) return "Loss";
  return "Profit / Loss";
};

const ProductProfitLoss = (user: any) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch();

  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportRows, setReportRows] = useState<ProductProfitRow[]>([]);
  const [rowsPerPage, setRowsPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [filterOpen, setFilterOpen] = useState(false);
  const [summary, setSummary] = useState({
    totalQty: 0,
    totalPurchase: 0,
    totalSales: 0,
    totalProfit: 0,
    warningCount: 0,
  });
  const [lastRunMeta, setLastRunMeta] = useState<{
    branchName: string;
    startDate: string;
    endDate: string;
  } | null>(null);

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

    if (trxDate) {
      try {
        const [day, month, year] = trxDate
          .split("/")
          .map((str: string) => Number(str.trim()));

        if (!Number.isFinite(year) || year < 1900 || year > 2100) {
          return;
        }

        // The month so far: a run may not span more than 31 days.
        setStartDate(new Date(year, month - 1, 1));
        setEndDate(new Date(year, month - 1, day));
      } catch {
        // Ignore invalid seed date and let the user choose manually.
      }
    }
  }, [
    branchDdlData?.protectedData?.data,
    branchDdlData?.protectedData?.transactionDate,
  ]);

  const handleBranchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = Number(e.target.value);
    setBranchId(Number.isFinite(value) ? value : null);
  };

  const selectedBranchName = useMemo(() => {
    const branch = dropdownData.find(
      (item: any) => Number(item.id) === Number(branchId)
    );
    return branch?.name ?? "";
  }, [branchId, dropdownData]);

  const tableData = useMemo(
    () =>
      reportRows.map((row, index) => ({
        ...row,
        sl: row?.sl ?? index + 1,
      })),
    [reportRows]
  );
  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

  const handleRunReport = async () => {
    if (!branchId) {
      toast.error(t('productProfitLoss.selectBranch'));
      return;
    }

    if (!startDate || !endDate) {
      toast.error(t('productProfitLoss.pickDates'));
      return;
    }

    const rangeError = dateRangeError(startDate, endDate);
    if (rangeError) {
      toast.error(rangeError);
      return;
    }

    setButtonLoading(true);
    setError(null);

    try {
      const startDateValue = dayjs(startDate).format("YYYY-MM-DD");
      const endDateValue = dayjs(endDate).format("YYYY-MM-DD");

      const response = await httpService.post(
        API_REPORT_PRODUCT_PROFIT_LOSS_URL,
        {
          branch_id: Number(branchId),
          startDate: startDateValue,
          endDate: endDateValue,
        }
      );

      const payload = response?.data;

      if (!payload?.success) {
        throw new Error(payload?.message || t('reportUiB.reportLoadFailed'));
      }

      const reportData = payload?.data?.data ?? payload?.data ?? {};
      const apiItems = Array.isArray(reportData?.items) ? reportData.items : [];
      const apiSummary = reportData?.summary ?? {};

      setReportRows(
        apiItems.map((item: ProductProfitRow) => {
          const purchaseInvoiceLines = getPurchaseInvoiceLines(item);

          return {
            ...item,
            purchase_invoice:
              item?.purchase_invoice ||
              purchaseInvoiceLines.join("\n") ||
              null,
          };
        })
      );
      setSummary({
        totalQty: Number(apiSummary?.total_qty || 0),
        totalPurchase: Number(apiSummary?.total_purchase || 0),
        totalSales: Number(apiSummary?.total_sales || 0),
        totalProfit: Number(apiSummary?.total_profit || 0),
        warningCount: Number(apiSummary?.warning_count || 0),
      });

      setLastRunMeta({
        branchName: selectedBranchName,
        startDate: dayjs(startDate).format(appDayjsFormat()),
        endDate: dayjs(endDate).format(appDayjsFormat()),
      });
      setFilterOpen(false);
    } catch (err: any) {
      setReportRows([]);
      setSummary({
        totalQty: 0,
        totalPurchase: 0,
        totalSales: 0,
        totalProfit: 0,
        warningCount: 0,
      });
      setError(
        err?.response?.data?.message ||
          err?.message ||
          t('reportUiB.reportLoadFailed')
      );
    } finally {
      setButtonLoading(false);
    }
  };

  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    const trxDate = branchDdlData?.protectedData?.transactionDate;
    if (trxDate) {
      const [day, month, year] = trxDate.split("/").map((str: string) => Number(str.trim()));
      if (Number.isFinite(year) && year >= 1900 && year <= 2100) {
        setStartDate(new Date(year, month - 1, 1));
        setEndDate(new Date(year, month - 1, day));
      }
    }
    setError(null);
    setRowsPerPage(0);
    setFontSize(12);
    setFilterOpen(false);
  };

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Product Profit Loss'),
  });

  // The branch's saved `product_profit_loss` layout where there is one; none
  // saved prints ProductProfitLossPrint as before.
  const designed = useDesignedPrint('product_profit_loss', t('tabLabel.Product Profit Loss'));
  const handlePrint = () => {
    const from = startDate ? dayjs(startDate).format(appDayjsFormat()) : '-';
    const to = endDate ? dayjs(endDate).format(appDayjsFormat()) : '-';
    designed.print(
      toProductProfitLossDocumentData(tableData || [], `${from} - ${to}`, getPurchaseInvoiceText, formatVoucherDate, {
        profit: t('uiLabel.Profit'),
        loss: t('uiLabel.Loss'),
      }),
      printOld,
    );
  };

  const handleRowsPerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setRowsPerPage(Number.isNaN(value) ? 12 : value);
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setFontSize(Number.isNaN(value) ? 12 : value);
  };

  const columns = [
    {
      key: "sl",
      header: t('uiLabel.SL'),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: ProductProfitRow) => <div>{row?.sl ?? "-"}</div>,
    },
    {
      key: "product_name",
      header: t('uiLabel.Product Name'),
      cellClass: "whitespace-normal! break-words",
      render: (row: ProductProfitRow) => (
        <div className="font-medium">{row?.product_name || "-"}</div>
      ),
    },
    {
      key: "purchase_invoice",
      header: t('reportUiB.purInvoice'),
      width: 140,
      cellClass: "whitespace-nowrap",
      render: (row: ProductProfitRow) => {
        const purchaseInvoiceEntries = getPurchaseInvoiceEntries(row);

        return (
          <div>
            {purchaseInvoiceEntries.length ? (
              purchaseInvoiceEntries.map((entry, index) => (
                <div
                  key={`${entry.vrNo}-${entry.mtmId ?? index}`}
                  className={entry.mtmId ? "cursor-pointer hover:underline" : undefined}
                  onClick={() => {
                    if (!entry.mtmId || !entry.vrNo) return;

                    handleVoucherPrint({
                      vr_no: entry.vrNo,
                      mtm_id: entry.mtmId,
                    });
                  }}
                >
                  {entry.label}
                </div>
              ))
            ) : (
              "-"
            )}
          </div>
        );
      },
    },
    {
      key: "vr_no",
      header: t('reportUiB.salInvoice'),
      width: 140,
      cellClass: "whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div
          className={row?.vr_no ? "cursor-pointer hover:underline" : undefined}
          onClick={() => {
            if (!row?.vr_no || !row?.mid) return;

            handleVoucherPrint({
              ...row,
              mtm_id: row.mid,
            });
          }}
        >
          {row?.vr_no || "-"}
        </div>
      ),
    },
    {
      key: "vr_date",
      header: t('uiLabel.VR Date'),
      width: 100,
      cellClass: "whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{formatVoucherDate(row?.vr_date)}</div>
      ),
    },
    {
      key: "sold_qty",
      header: t('reportUiB.soldQty'),
      width: 90,
      headerClass: "text-right",
      cellClass: "text-right whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{thousandSeparator(row?.sold_qty)}</div>
      ),
    },
    {
      key: "unit_purchase_rate",
      header: t('reportUiB.unitPurchase'),
      width: 110,
      headerClass: "text-right",
      cellClass: "text-right whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{thousandSeparator( Number(row?.unit_purchase_rate))}</div>
      ),
    },
    {
      key: "purchase_total",
      header: t('reportUiB.purchaseTotal'),
      width: 130,
      headerClass: "text-right",
      cellClass: "text-right whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{thousandSeparator( Number(row?.purchase_total))}</div>
      ),
    },
    {
      key: "unit_sale_rate",
      header: t('uiLabel.Unit Sale'),
      width: 110,
      headerClass: "text-right",
      cellClass: "text-right whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{thousandSeparator( Number(row?.unit_sale_rate))}</div>
      ),
    },
    {
      key: "sale_total",
      header: t('reportUiB.saleTotal'),
      width: 130,
      headerClass: "text-right",
      cellClass: "text-right whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{thousandSeparator( Number(row?.sale_total))}</div>
      ),
    },
    {
      key: "profit",
      header: t('uiLabel.Effect'),
      width: 130,
      headerClass: "text-right",
      cellClass: "text-right whitespace-nowrap",
      render: (row: ProductProfitRow) => (
        <div>{thousandSeparator( Number(row?.profit))}</div>
      ),
    },
    {
      key: "warning",
      header: t('uiLabel.Remarks'),
      render: () => <div>-</div>,
    },
  ].filter((column) => column.key !== "warning");

  const footerRows = tableData.length
    ? [
        [
          {
            label: t('uiLabel.Summary'),
            colSpan: 5,
            className: "text-left",
          },
          {
            label: thousandSeparator(summary.totalQty),
            className: "text-right",
          },
          {
            label: "-",
            className: "text-right",
          },
          {
            label: thousandSeparator(summary.totalPurchase),
            className: "text-right",
          },
          {
            label: "-",
            className: "text-right",
          },
          {
            label: thousandSeparator(summary.totalSales),
            className: "text-right",
          },
          {
            label: `${getNetLabel(summary.totalProfit)}: ${thousandSeparator(
              Math.abs(summary.totalProfit))}`,
            className: "text-right",
          },
        ],
      ]
    : undefined;

  return (
    <>
      <HelmetTitle title={t('tabLabel.Product Profit Loss')} />

      <div className="space-y-3">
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
                        {t('uiLabel.Select Branch')}
                      </label>
                      <BranchDropdown
 branchDdl={dropdownData}
 onChange={handleBranchChange}
 value={branchId ? String(branchId) : undefined}
 className="w-full pl-2"
                      />
                    </div>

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
 className="w-full"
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
 className="w-full"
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
                        onClick={handleRunReport}
                        buttonLoading={buttonLoading}
                        className="px-6"
                        icon={<FiCheckSquare />}
                      />
                      <ButtonLoading
                        label={t('uiLabel.Reset')}
                        onClick={handleResetFilters}
                        buttonLoading={false}
                        icon={<FiRotateCcw />}
                        className="px-4"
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
 id="rowsPerPage"
 name="rowsPerPage"
 label=""
 value={rowsPerPage.toString()}
 onChange={handleRowsPerPageChange}
 type="text"
 className="w-20! text-center"
                />

                <PrintFontInput
 id="fontSize"
 name="fontSize"
 label=""
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type="text"
 className="w-20! text-center"
                />

                <PrintButton
                  onClick={handlePrint}
                  label={t('uiLabel.Print')}
                  className="px-6"
                  disabled={tableData.length === 0}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-end justify-end gap-2 max-sm:w-full xl:ml-auto">
                <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
                  <ButtonLoading
                    label={t('uiLabel.Apply')}
                    onClick={handleRunReport}
                    buttonLoading={buttonLoading}
                    icon={<FiCheckSquare />}
                    className="px-6"
                  />
                  <ButtonLoading
                    label={t('uiLabel.Reset')}
                    onClick={handleResetFilters}
                    buttonLoading={false} 
                    icon={<FiRotateCcw />}
                    className="px-4"
                  />
                </div>

                <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
                  <PrintRowsInput
 id="rowsPerPage"
 name="rowsPerPage"
 label=""
 value={rowsPerPage.toString()}
 onChange={handleRowsPerPageChange}
 type="text"
 className="w-20! text-center"
                  />

                  <PrintFontInput
 id="fontSize"
 name="fontSize"
 label=""
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type="text"
 className="w-20! text-center"
                  />

                  <PrintButton
                    onClick={handlePrint}
                    label={t('uiLabel.Print')}
                    className="px-6"
                    disabled={tableData.length === 0}
                  />
                </div>
              </div>
            )}
          </div>

          {error ? (
            <div className="mt-4 border border-red-500/60 bg-red-950/40 px-4 py-3 text-sm text-red-100">
              {error}
            </div>
          ) : null}
        </div>

        <div className="mt-2">
          <div className="grid grid-cols-2 gap-3 border-b border-[rgb(var(--c-border))] pb-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-3 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                {t('uiLabel.Qty.')}
              </p>
              <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {thousandSeparator(summary.totalQty)}
              </p>
            </div>

            <div className="rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-3 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                {t('reportLabel.Purchase')}
              </p>
              <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {thousandSeparator(summary.totalPurchase)}
              </p>
            </div>

            <div className="rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-3 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                {t('reportLabel.Sales')}
              </p>
              <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {thousandSeparator(summary.totalSales)}
              </p>
            </div>

            <div className="rounded border border-amber-300 bg-amber-50 px-3 py-3 shadow-sm dark:border-amber-500/40 dark:bg-amber-500/10">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-200">
                {getNetLabel(summary.totalProfit)}
              </p>
              <p className="mt-2 text-lg font-semibold text-amber-900 dark:text-amber-100">
                {thousandSeparator(Math.abs(summary.totalProfit))}
              </p>
            </div>

          </div>

          <div className="pt-2">
            <Table
              columns={columns}
              data={tableData || []}
              footerRows={footerRows}
              noDataMessage={t('reportUiB.noDataRun')}
            />
          </div>
        </div>

        {designed.node}
        <div className="hidden">
          <ProductProfitLossPrint
            ref={printRef}
            rows={tableData || []}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('uiLabel.Product Wise Profit Loss')}
            rowsPerPage={Number(rowsPerPage)}
            fontSize={Number(fontSize)}
          />
          <VoucherPrintRegistry
            ref={voucherRegistryRef}
            rowsPerPage={Number(rowsPerPage)}
            fontSize={Number(fontSize)}
          />
        </div>
      </div>
    </>
  );
};

export default ProductProfitLoss;

