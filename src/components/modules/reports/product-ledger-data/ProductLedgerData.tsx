import { useEffect, useMemo, useRef, useState } from 'react';
import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import Loader from '../../../../common/Loader';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { API_REPORT_PRODUCT_LEDGER_DATA_URL } from '../../../services/apiRoutes';
import httpService from '../../../services/httpService';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import Table from '../../../utils/others/Table';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { useReportQuery } from '../../../utils/hooks/useReportQuery';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import ProductLedgerDataPrint from './ProductLedgerDataPrint';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import { toProductLedgerData } from '../../../utils/print-designer/papers/productReportPapers';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../../vouchers';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';

const aliasValue = (row: any, keys: string[], fallback: any = null) => {
  for (const key of keys) {
    const value = row?.[key];
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }
  return fallback;
};

const extractRows = (payload: any) => {
  if (Array.isArray(payload)) return payload;

  const detailRows =
    payload?.rows ||
    payload?.details ||
    payload?.items ||
    payload?.data ||
    payload?.transactions ||
    [];

  const rows = Array.isArray(detailRows) ? [...detailRows] : [];
  const openingRow = payload?.opening || payload?.opening_row;
  const totalRow = payload?.total || payload?.total_row;

  if (openingRow && typeof openingRow === 'object' && !Array.isArray(openingRow)) {
    rows.unshift({ label: 'Opening', ...openingRow });
  }

  if (totalRow && typeof totalRow === 'object' && !Array.isArray(totalRow)) {
    rows.push({ label: 'Total', ...totalRow });
  }

  return rows;
};

const formatDisplayDate = (value: any) => {
  if (!value) return '-';

  const parsed = dayjs(value, ['YYYY-MM-DD', 'DD/MM/YYYY', 'YYYY/MM/DD'], true);
  if (parsed.isValid()) {
    return parsed.format(appDayjsFormat());
  }

  return value;
};

const formatCellNumber = (value: any) => {
  if (value === null || value === undefined || value === '') return '-';
  const numericValue = Number(value);
  if (Number.isNaN(numericValue)) return value;
  if (numericValue === 0) return '-';

  return numericValue.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    useGrouping: true,
  });
};

const numberOrZero = (value: any) => {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? numericValue : 0;
};

const ProductLedgerData = (user: any) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch();
  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [ledgerId, setLedgerId] = useState<number | null>(null);
  const [selectedLedgerOption, setSelectedLedgerOption] = useState<any>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  // What the address bar asked for, and whether it has been answered once.
  const query = useReportQuery();
  const answered = useRef(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(Number(user?.user?.branch_id) || null);
  }, []);

  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;
    if (!protectedData) return;

    if (Array.isArray(protectedData?.data)) {
      setDropdownData(protectedData.data);
    }

    if (protectedData?.transactionDate) {
      const [day, month, year] = protectedData.transactionDate.split('/');
      setStartDate(new Date(Number(year), Number(month) - 1, 1));
      setEndDate(new Date(Number(year), Number(month) - 1, Number(day)));
    }

    // The address bar wins: a dashboard's top-products row links here with
    // the product, range and branch it was showing, and the ledger runs
    // itself on them rather than opening on an empty product box.
    if (query.asked && query.product && !answered.current) {
      answered.current = true;
      const branch = query.branch ?? Number(user?.user?.branch_id) ?? null;
      const from = query.from ?? query.to ?? startDate;
      const to = query.to ?? from;
      setBranchId(branch);
      setLedgerId(query.product);
      setSelectedLedgerOption({ value: query.product, label: query.productName || `#${query.product}` });
      setStartDate(from);
      setEndDate(to);
      void run(branch, query.product, from, to);
    }
  }, [branchDdlData?.protectedData]);

  const selectedBranchName = useMemo(() => {
    const branch = dropdownData.find((item: any) => Number(item.id) === Number(branchId));
    return branch?.name ?? '';
  }, [branchId, dropdownData]);

  const reportRows = useMemo(() => {
    const sourceRows = Array.isArray(tableData) ? tableData : [];
    let runningStock = 0;

    const openingRow = sourceRows.find((row: any) => row?.label === 'Opening');
    if (openingRow) {
      runningStock = numberOrZero(aliasValue(openingRow, ['stock', 'opening', 'opening_qty'], 0));
    }

    const details = sourceRows
      .filter((row: any) => row?.label !== 'Opening' && row?.label !== 'Total')
      .map((row: any, index: number) => {
        const purchase = numberOrZero(aliasValue(row, ['purchase', 'purchase_qty'], 0));
        const salesReturn = numberOrZero(aliasValue(row, ['sales_return', 'salesReturn', 'sale_return'], 0));
        const sales = numberOrZero(aliasValue(row, ['sales', 'sale', 'sales_qty'], 0));
        const purchaseReturn = numberOrZero(aliasValue(row, ['purchase_return', 'purchaseReturn'], 0));
        const productOut = numberOrZero(row?.product_out);
        // Stock that arrived outside a purchase -- goods found in a count, a
        // customer's return, a mason handing material back. It joins the shelf,
        // so like a purchase it ADDS to the running balance.
        const productIn = numberOrZero(row?.product_in);

        runningStock += purchase + salesReturn + productIn - sales - purchaseReturn - productOut;

        return {
          ...row,
          sl: index + 1,
          runningStock,
        };
      });

    const totalPurchase = details.reduce((sum, row) => sum + numberOrZero(row?.purchase), 0);
    const totalSalesReturn = details.reduce((sum, row) => sum + numberOrZero(row?.sales_return), 0);
    const totalSales = details.reduce((sum, row) => sum + numberOrZero(row?.sales), 0);
    const totalPurchaseReturn = details.reduce((sum, row) => sum + numberOrZero(row?.purchase_return), 0);
    const totalProductOut = details.reduce((sum, row) => sum + numberOrZero(row?.product_out), 0);
    const totalProductIn = details.reduce((sum, row) => sum + numberOrZero(row?.product_in), 0);

    return {
      opening: openingRow ?? null,
      details,
      totals: {
        purchase: totalPurchase,
        salesReturn: totalSalesReturn,
        sales: totalSales,
        purchaseReturn: totalPurchaseReturn,
        productOut: totalProductOut,
        productIn: totalProductIn,
      },
    };
  }, [tableData]);

  const selectedProduct = (option: any) => {
    if (option === null) {
      setLedgerId(null);
      setSelectedLedgerOption(null);
      return;
    }

    setLedgerId(Number(option.value));
    setSelectedLedgerOption({
      value: option.value,
      label: option.label,
    });
  };

  const selectedProductName = selectedLedgerOption?.label?.trim() || '';

  // Taken as arguments rather than read from state, so the address-bar run
  // above can ask with the values it has only just asked React to set.
  const run = async (
    branch: number | null,
    ledger: number | null,
    start: Date | null,
    end: Date | null,
  ) => {
    if (!branch || !ledger || !start || !end) {
      setError(t('reportUiB.selectBranchProductDates'));
      return;
    }

    setButtonLoading(true);
    setError('');

    try {
      const startDateValue = encodeURIComponent(dayjs(start).format('DD/MM/YYYY'));
      const endDateValue = encodeURIComponent(dayjs(end).format('DD/MM/YYYY'));
      const response = await httpService.get(
        `${API_REPORT_PRODUCT_LEDGER_DATA_URL}?branch_id=${branch}&ledger_id=${ledger}&startdate=${startDateValue}&enddate=${endDateValue}`,
      );

      const payload = response?.data;
      if (payload?.success === false) {
        throw new Error(payload?.message || payload?.error?.message || t('reportUiB.reportLoadFailed'));
      }

      const rawData =
        payload?.data?.data ??
        payload?.data ??
        payload;
      setTableData(extractRows(rawData));
      setFilterOpen(false);
    } catch (err: any) {
      setTableData([]);
      setError(err?.response?.data?.message || err?.message || t('reportUiB.reportLoadFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const runReport = () => run(branchId, ledgerId, startDate, endDate);

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Product In Out'),
  });
  // The branch's saved Product Ledger paper, or the old sheet.
  const { printPaper, paper } = useSavedPaper('product_ledger', t('tabLabel.Product In Out'));
  const handlePrint = () =>
    printPaper({
      fallback: printOld,
      branchId,
      rowsPerPage,
      fontSize,
      build: () =>
        toProductLedgerData(tableData, {
          branchName: selectedBranchName || '-',
          productName: selectedLedgerOption?.label || '-',
          range: `${startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'} - ${endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'}`,
        }),
    });

  const handleResetFilters = () => {
    setBranchId(Number(user?.user?.branch_id) || null);
    setLedgerId(null);
    setSelectedLedgerOption(null);
    const trxDate = branchDdlData?.protectedData?.transactionDate;
    if (trxDate) {
      const [day, month, year] = trxDate.split('/');
      setStartDate(new Date(Number(year), Number(month) - 1, 1));
      setEndDate(new Date(Number(year), Number(month) - 1, Number(day)));
    }
    setError('');
    setRowsPerPage(0);
    setFontSize(12);
    setFilterOpen(false);
  };

  const tableRows = useMemo(() => {
    const openingData = {
      rowType: 'opening',
      sl: '',
      invoice_no: 'Opening',
      vr_date: '',
      opening: aliasValue(reportRows.opening, ['opening', 'opening_qty'], '-'),
      purchase: '-',
      sales_return: '-',
      sales: '-',
      purchase_return: '-',
      product_out: '-',
      product_in: '-',
      stock: aliasValue(reportRows.opening, ['stock', 'balance', 'opening'], '-'),
    };

    const detailData = reportRows.details.map((row: any) => ({
      ...row,
      rowType: 'detail',
      opening: '-',
      stock: row.runningStock,
    }));

    return [openingData, ...detailData];
  }, [reportRows]);

  const columns = [
    {
      key: 'sl',
      header: t('uiLabel.Sl. No.'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <div>{row?.sl || '-'}</div>,
    },
    {
      key: 'invoice_no',
      header: t('uiLabel.Invoice No.'),
      render: (row: any) => (
        <div
          className={`${
            row?.rowType === 'opening'
              ? 'font-medium text-slate-900 dark:text-[rgb(var(--c-text))]'
              : 'cursor-pointer hover:underline'
          }`}
          onClick={() => {
            if (row?.rowType === 'opening') return;
            handleVoucherPrint({
              ...row,
              vr_no: aliasValue(row, ['vr_no', 'invoice_no', 'invoice', 'label'], ''),
              mtm_id: row?.mtm_id ?? row?.mtmid ?? row?.mtmId ?? row?.mid ?? row?.id,
            });
          }}
        >
          {row?.rowType === 'opening'
            ? 'Opening'
            : aliasValue(row, ['invoice_no', 'invoice', 'vr_no', 'label'], '-')}
          {row?.invoice_ref ? (
            <div className="text-xs text-[rgb(var(--c-text-muted))]">{t('deliveryInvoiceRef', { no: row?.invoice_ref })}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'reason',
      header: t('uiLabel.Reason'),
      render: (row: any) => <div>{row?.reason || ''}</div>,
    },
    {
      key: 'vr_date',
      header: t('uiLabel.VR Date'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div>{row?.rowType === 'opening' ? '' : formatDisplayDate(aliasValue(row, ['vr_date', 'date', 'trx_date'], '-'))}</div>
      ),
    },
    {
      key: 'opening',
      header: t('uiLabel.Opening'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => <div>{formatCellNumber(row?.opening)}</div>,
    },
    {
      key: 'purchase',
      header: t('reportLabel.Purchase'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div>{formatCellNumber(aliasValue(row, ['purchase', 'purchase_qty'], row?.purchase))}</div>
      ),
    },
    {
      key: 'sales_return',
      header: t('uiLabel.Sales Return'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div>{formatCellNumber(aliasValue(row, ['sales_return', 'salesReturn', 'sale_return'], row?.sales_return))}</div>
      ),
    },
    {
      key: 'sales',
      header: t('reportLabel.Sales'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div>{formatCellNumber(aliasValue(row, ['sales', 'sale', 'sales_qty'], row?.sales))}</div>
      ),
    },
    {
      key: 'purchase_return',
      header: t('uiLabel.Purchase Return'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div>{formatCellNumber(aliasValue(row, ['purchase_return', 'purchaseReturn'], row?.purchase_return))}</div>
      ),
    },
    {
      key: 'product_in',
      header: t('tabLabel.Product In'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => <div>{formatCellNumber(row?.product_in)}</div>,
    },
    {
      key: 'product_out',
      header: t('tabLabel.Product Out'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => <div>{formatCellNumber(row?.product_out)}</div>,
    },
    {
      key: 'stock',
      header: t('menuLabel.Stock'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => <div>{formatCellNumber(row?.stock)}</div>,
    },
  ];

  const footerRows = reportRows.details.length || reportRows.opening
    ? [
        [
          {
            label: t('uiLabel.Total'),
            colSpan: 4,
            className: 'text-right',
          },
          {
            label: '-',
            className: 'text-right',
          },
          {
            label: formatCellNumber(reportRows.totals.purchase > 0 ? reportRows.totals.purchase : '-'),
            className: 'text-right',
          },
          {
            label: formatCellNumber(reportRows.totals.salesReturn > 0 ? reportRows.totals.salesReturn : '-'),
            className: 'text-right',
          },
          {
            label: formatCellNumber(reportRows.totals.sales > 0 ? reportRows.totals.sales : '-'),
            className: 'text-right',
          },
          {
            label: formatCellNumber(reportRows.totals.purchaseReturn > 0 ? reportRows.totals.purchaseReturn : '-'),
            className: 'text-right',
          },
          {
            label: formatCellNumber(reportRows.totals.productIn > 0 ? reportRows.totals.productIn : '-'),
            className: 'text-right',
          },
          {
            label: formatCellNumber(reportRows.totals.productOut > 0 ? reportRows.totals.productOut : '-'),
            className: 'text-right',
          },
          {
            label: '-',
            className: 'text-right',
          },
        ],
      ]
    : undefined;

  return (
    <>
      <HelmetTitle title={t('tabLabel.Product In Out')} />

      <div className="">
        <div className="py-3">
          <div className={`gap-3 ${useFilterMenuEnabled ? 'flex flex-wrap items-center gap-3' : 'flex flex-wrap items-end'}`}>
            <div className={useFilterMenuEnabled ? 'relative shrink-0' : 'contents '}>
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
                      : 'contents'
                  }
                >
                  <div
                    className={
                      useFilterMenuEnabled
                        ? 'space-y-3'
                        : 'contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1'
                    }
                  >
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Branch')}</label>
                      {branchDdlData?.isLoading ? <Loader /> : ''}
                      <BranchDropdown
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                          setBranchId(e.target.value ? Number(e.target.value) : null)
                        }
                        branchDdl={dropdownData}
                        value={branchId ? String(branchId) : undefined}
                        className="w-full font-medium text-sm p-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Item / Product')}</label>
                      <ProductDropdown
 onSelect={selectedProduct}
 className="appearance-none "
 value={selectedLedgerOption}
                      />
                    </div>

                    {/* The two dates are one cell, so a full line never splits them. */}
                    <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
                        <InputDatePicker
                          onRange={(from, to) => {
                            setStartDate(from);
                            setEndDate(to);
                          }}
   label=""
   selectedDate={startDate}
   setSelectedDate={setStartDate}
   setCurrentDate={setStartDate}
   className="font-medium text-sm w-full "
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
                        <InputDatePicker
   label=""
   selectedDate={endDate}
   setSelectedDate={setEndDate}
   setCurrentDate={setEndDate}
   className="font-medium text-sm w-full "
                        />
                      </div>
                    </div>

                    <div
                      className={`flex gap-2 pt-1 ${
                        useFilterMenuEnabled
                          ? 'justify-end'
                          : 'hidden'
                      } ${useFilterMenuEnabled ? '' : 'md:col-span-2 xl:col-span-1'}`}
                    >
                      <ButtonLoading
                        onClick={runReport}
                        buttonLoading={buttonLoading}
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
                  </div>
                </div>
              )}
            </div>

            <div
              className={`${
                useFilterMenuEnabled
                  ? 'hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300'
                  : 'hidden'
              }`}
            >
              {t('uiLabel.Use the filter')}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
                {selectedProductName ? (
                  <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                    <span className="truncate" title={selectedProductName}>{selectedProductName}</span>
                  </div>
                ) : null}
                <PrintRowsInput
                  id="rowsPerPage"
                  name="rowsPerPage"
                  label=""
                  value={rowsPerPage.toString()}
                  onChange={(e) => setRowsPerPage(Number(e.target.value) || 0)}
                  type="text"
                  className="font-medium text-sm w-20! text-center"
                />

                <PrintFontInput
                  id="fontSize"
                  name="fontSize"
                  label=""
                  value={fontSize.toString()}
                  onChange={(e) => setFontSize(Number(e.target.value) || 12)}
                  type="text"
                  className="font-medium text-sm w-20! text-center"
                />

                <PrintButton
                  onClick={handlePrint}
                  label={t('uiLabel.Print')}
                  className="px-6"
                  disabled={!Array.isArray(tableRows) || tableRows.length === 0}
                />
              </div>
            ) : (
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
                <div className="flex flex-nowrap items-end gap-2">
                  <ButtonLoading
                    onClick={runReport}
                    buttonLoading={buttonLoading}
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

                <div className="flex flex-nowrap items-end gap-2">
                  <PrintRowsInput
                    id="rowsPerPage"
                    name="rowsPerPage"
                    label=""
                    value={rowsPerPage.toString()}
                    onChange={(e) => setRowsPerPage(Number(e.target.value) || 0)}
                    type="text"
                    className="font-medium text-sm w-20! text-center"
                  />

                  <PrintFontInput
                    id="fontSize"
                    name="fontSize"
                    label=""
                    value={fontSize.toString()}
                    onChange={(e) => setFontSize(Number(e.target.value) || 12)}
                    type="text"
                    className="font-medium text-sm w-20! text-center"
                  />

                  <PrintButton
                    onClick={handlePrint}
                    label={t('uiLabel.Print')}
                    className="px-6"
                    disabled={!Array.isArray(tableRows) || tableRows.length === 0}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {error ? (
          <div className="mt-4 border border-red-500/60 bg-red-950/40 px-4 py-3 text-sm text-red-100">
            {error}
          </div>
        ) : null}

        <div className="overflow-y-auto">
          {buttonLoading ? <Loader /> : ''}
          <Table
            columns={columns}
            data={tableRows || []}
            footerRows={footerRows}
            noDataMessage={t('uiLabel.No data found')}
            className=""
          />
        </div>
      </div>

      <div className="hidden">
        <ProductLedgerDataPrint
          ref={printRef}
          rows={tableData}
          branchName={selectedBranchName}
          ledgerName={selectedLedgerOption?.label || ''}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'}
          fontSize={fontSize}
          rowsPerPage={rowsPerPage}
        />
        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />
      </div>
      {paper}
    </>
  );
};

export default ProductLedgerData;

