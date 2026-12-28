import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiAlertTriangle, FiRefreshCcw, FiSearch } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Table from '../../utils/others/Table';
import Pagination from '../../utils/utils-functions/Pagination';
import SearchInput from '../../utils/fields/SearchInput';
import PrintFontInput from '../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../utils/fields/PrintRowsInput';
import SelectOption from '../../utils/utils-functions/SelectOption';
import CategoryDropdown from '../../utils/utils-functions/CategoryDropdown';
import Loader from '../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getCategoryDdl } from '../category/categorySlice';
import { fetchBrandDdl } from './brand/brandSlice';
import { fetchStockAlertProducts, StockAlertType } from './stockAlertSlice';
import { formatDayMonthYear, formatDaySpan } from '../../utils/utils-functions/formatDate';
import StockAlertPrint from './StockAlertPrint';
import { useCashBankPaper } from '../reports/cashbook/useCashBankPaper';
import { toStockAlertData } from '../../utils/print-designer/papers/inventoryPapers';
import { PAPER_TABLE_CLASS, paperToScreenColumns, usePaperTemplate } from '../../utils/print-designer/paperScreenColumns';
import { FIELD_BASE } from '../../../theme/fieldStyles';
import { Input } from '../../utils/fields/FormControls';
import { useTranslation } from 'react-i18next';

type Props = {
  alertType: StockAlertType;
};

const ALERT_META = {
  negative: {
    title: 'stockUi.stockAlert.negativeTitle',
    description: 'stockUi.stockAlert.negativeDescription',
    empty: 'stockUi.stockAlert.negativeEmpty',
    statusLabel: 'stockUi.stockAlert.negativeStatus',
    statusClass: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200',
    highlightClass: 'bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50',
  },
  slowMoving: {
    title: 'stockUi.stockAlert.slowTitle',
    description: 'stockUi.stockAlert.slowDescription',
    empty: 'stockUi.stockAlert.slowEmpty',
    statusLabel: 'stockUi.stockAlert.slowStatus',
    statusClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200',
    highlightClass: 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-950/50',
  },
  warehouseDifference: {
    title: 'stockUi.stockAlert.warehouseTitle',
    description: 'stockUi.stockAlert.warehouseDescription',
    empty: 'stockUi.stockAlert.warehouseEmpty',
    statusLabel: 'stockUi.stockAlert.warehouseStatus',
    statusClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200',
    highlightClass: 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-950/50',
  },
};

const toNumber = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const display = (value: any) =>
  value === null || value === undefined || value === '' ? '-' : value;

const formatQuantity = (value: any) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return '-';

  return numericValue.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    useGrouping: true,
  });
};

const formatDate = (value: any) => {
  if (!value) return '-';
  return String(value).slice(0, 10);
};

const getPagination = (payload: any, perPage: number) => {
  const root = payload?.data && !Array.isArray(payload.data) ? payload.data : payload || {};
  const meta = root.meta || {};
  const total = root.total ?? meta.total ?? root?.pagination?.total ?? 0;
  const lastPage =
    root.last_page ??
    meta.last_page ??
    root?.pagination?.last_page ??
    (total && perPage ? Math.ceil(Number(total) / perPage) : 1);

  return {
    total: Number(total) || 0,
    lastPage: Number(lastPage) || 1,
  };
};

const getRows = (payload: any) => {
  const candidates = [
    payload?.data?.data,
    payload?.data,
    payload?.items,
    payload?.products,
    payload,
  ];
  const list = candidates.find((item) => Array.isArray(item));
  return Array.isArray(list) ? list : [];
};

const StatusBadge = ({ label, className }: { label: string; className: string }) => (
  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>
    {label}
  </span>
);

const WarehouseList = ({ row }: { row: any }) => {
  const warehouses = Array.isArray(row?.warehouses) ? row.warehouses : [];

  if (warehouses.length === 0) {
    return <span>{display(row?.warehouse_name)}</span>;
  }

  return (
    <div className="flex min-w-52 flex-wrap gap-1">
      {warehouses.map((item: any, index: number) => (
        <span
          key={`${item?.warehouse_id ?? index}-${item?.warehouse_name ?? index}`}
          className="rounded-sm bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200"
        >
          {display(item?.warehouse_name)}: {formatQuantity(item?.current_stock ?? 0)}
        </span>
      ))}
    </div>
  );
};

const StockAlertProducts = ({ alertType }: Props) => {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  // ALERT_META holds translation keys; read them in the current language here.
  const metaKeys = ALERT_META[alertType];
  const meta = {
    ...metaKeys,
    title: t(metaKeys.title),
    description: t(metaKeys.description),
    empty: t(metaKeys.empty),
    statusLabel: t(metaKeys.statusLabel),
  };
  const stockAlert = useSelector((state: any) => state.stockAlert?.[alertType]);
  const categoryData = useSelector((state: any) => state.category);
  const brand = useSelector((state: any) => state.brand);
  const printRef = useRef<HTMLDivElement>(null);
  const canPrint = alertType === 'negative' || alertType === 'slowMoving';

  const [search, setSearchValue] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | string>('');
  const [brandId, setBrandId] = useState<number | string>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [days, setDays] = useState(90);
  const [printRowsPerPage, setPrintRowsPerPage] = useState(0);
  const [printFontSize, setPrintFontSize] = useState(12);

  useEffect(() => {
    dispatch(getCategoryDdl() as any);
    dispatch(fetchBrandDdl() as any);
  }, [dispatch]);

  useEffect(() => {
    dispatch(
      fetchStockAlertProducts({
        type: alertType,
        params: {
          search: appliedSearch,
          category_id: categoryId,
          brand_id: brandId,
          per_page: perPage,
          page,
          days: alertType === 'slowMoving' ? days : undefined,
        },
      }) as any,
    );
  }, [alertType, appliedSearch, brandId, categoryId, days, dispatch, page, perPage]);

  const rows = useMemo(() => getRows(stockAlert?.data), [stockAlert?.data]);
  const pagination = useMemo(
    () => getPagination(stockAlert?.data, perPage),
    [stockAlert?.data, perPage],
  );

  const categoryOptions = useMemo(
    () => [
      { id: '', name: t('uiLabel.All Categories') },
      ...(categoryData?.ddlData?.data?.category || []),
    ],
    [categoryData?.ddlData?.data?.category, t],
  );

  const brandOptions = useMemo(() => {
    const brandList = Array.isArray(brand?.brandDdl)
      ? brand.brandDdl
      : brand?.brandDdl?.data || [];

    return [
      { id: '', name: t('uiLabel.All Brands') },
      ...brandList.map((item: any) => ({
        id: item.id ?? item.value,
        name: item.name ?? item.label,
      })),
    ];
  }, [brand?.brandDdl, t]);

  const baseColumns = [
    {
      key: 'serial',
      header: t('uiLabel.SL'),
      headerClass: 'text-center w-16',
      cellClass: 'text-center',
      render: (_row: any, index: number) => (page - 1) * perPage + index + 1,
    },
    {
      key: 'brand',
      header: t('uiLabel.Brand'),
      render: (row: any) => display(row?.brand?.name ?? row?.brand),
    },
     {
      key: 'category',
      header: t('uiLabel.Category'),
      render: (row: any) => display(row?.category?.name ?? row?.category),
    },
    {
      key: 'name',
      header: t('uiLabel.Product'),
      render: (row: any) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
            {display(row?.name)}
          </div>
        </div>
      ),
    },
   
    
    {
      key: 'unit',
      header: t('uiLabel.Unit'),
      render: (row: any) => display(row?.unit?.name ?? row?.unit),
    },
  ];

  const stockColumns = [
    {
      key: 'stock_in',
      header: t('uiLabel.Stock In'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(row?.stock_in ?? 0),
    },
    {
      key: 'stock_out',
      header: t('uiLabel.Stock Out'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(row?.stock_out ?? 0),
    },
    {
      key: 'current_stock',
      header: t('uiLabel.Current Stock'),
      headerClass: 'text-right',
      cellClass: 'text-right font-semibold',
      render: (row: any) => formatQuantity(row?.current_stock ?? row?.balance ?? 0),
    },
  ];

  const columns = useMemo(() => {
    if (alertType === 'warehouseDifference') {
      return [
        ...baseColumns,
        {
          key: 'warehouses',
          header: t('stockUi.stockAlert.colWarehouses'),
          render: (row: any) => <WarehouseList row={row} />,
        },
        {
          key: 'min_stock',
          header: t('stockUi.stockAlert.colMin'),
          headerClass: 'text-right',
          cellClass: 'text-right',
          render: (row: any) => formatQuantity(row?.min_stock ?? 0),
        },
        {
          key: 'max_stock',
          header: t('stockUi.stockAlert.colMax'),
          headerClass: 'text-right',
          cellClass: 'text-right',
          render: (row: any) => formatQuantity(row?.max_stock ?? 0),
        },
        {
          key: 'stock_difference',
          header: t('uiLabel.Difference'),
          headerClass: 'text-right',
          cellClass: 'text-right font-semibold',
          render: (row: any) => formatQuantity(row?.stock_difference ?? 0),
        },
        {
          key: 'status',
          header: t('uiLabel.Status'),
          headerClass: 'text-center',
          cellClass: 'text-center',
          render: () => <StatusBadge label={meta.statusLabel} className={meta.statusClass} />,
        },
      ];
    }

    if (alertType === 'slowMoving') {
      return [
        ...baseColumns,
        ...stockColumns,
        {
          key: 'last_movement_date',
          header: t('uiLabel.Last Movement'),
          cellClass: 'whitespace-nowrap',
          render: (row: any) => formatDayMonthYear(row?.last_movement_date),
        },
        {
          key: 'days_without_movement',
          header: t('uiLabel.Days Idle'),
          headerClass: 'text-right',
          cellClass: 'text-right whitespace-nowrap',
          render: (row: any) => formatDaySpan(row?.days_without_movement),
        },
        {
          key: 'status',
          header: t('uiLabel.Status'),
          headerClass: 'text-center',
          cellClass: 'text-center',
          render: () => <StatusBadge label={meta.statusLabel} className={meta.statusClass} />,
        },
      ];
    }

    return [
      ...baseColumns,
      ...stockColumns,
      {
        key: 'status',
        header: t('uiLabel.Status'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: () => <StatusBadge label={meta.statusLabel} className={meta.statusClass} />,
      },
    ];
  }, [alertType, meta.statusClass, meta.statusLabel, page, perPage, t]);

  const handleSearch = () => {
    setAppliedSearch(search);
    setPage(1);
  };

  const handleReset = () => {
    setSearchValue('');
    setAppliedSearch('');
    setCategoryId('');
    setBrandId('');
    setPage(1);
    setPerPage(10);
    setDays(90);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: meta.title,
  });

  // The branch's saved stock_alert Paper Layout where there is one; StockAlertPrint where not.
  const paper = useCashBankPaper('stock_alert', meta.title);
  const printWithPaper = () => {
    void paper.print(
      () =>
        toStockAlertData({
          rows,
          // StockAlertPrint heads the slow-moving sheet with its Days Idle; the negative one has none.
          period: alertType === 'slowMoving' ? `${t('uiLabel.Days Idle')}: ${formatQuantity(days || 0)}` : '',
          alertType: meta.title,
          status: () => meta.statusLabel,
          dateText: (value) => formatDayMonthYear(value),
        }),
      () => handlePrint(),
      { rowsPerPage: Number(printRowsPerPage), fontSize: Number(printFontSize) },
    );
  };

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE -- on the two alerts that print
   * (Negative, Slow Moving), the only ones the stock_alert paper is laid out
   * for. Its columns, names, lines and Own format are the cells the print
   * writes (paperScreenColumns.tsx); the Status line keeps its badge colour.
   * The other alerts, or no layout: the screen's own columns, as before.
   */
  const listPaper = usePaperTemplate('stock_alert', undefined);
  const listPaperRows = useMemo(() => {
    if (!listPaper || !canPrint) return null;
    const adapted = toStockAlertData({
      rows,
      period: '',
      alertType: meta.title,
      status: () => meta.statusLabel,
      dateText: (value) => formatDayMonthYear(value),
    }).products;
    return new Map<any, any>(rows.map((row: any, index: number) => [row, adapted?.[index]]));
  }, [listPaper, canPrint, rows, meta.title, meta.statusLabel]);
  const shownColumns =
    listPaper && listPaperRows
      ? paperToScreenColumns(listPaper, {
          rowOf: (data) => listPaperRows.get(data),
          serialOf: (_data, index) => (page - 1) * perPage + index + 1,
          lineClass: (_data, _row, _line, column) =>
            column.field === 'sa_status' ? `inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${meta.statusClass}` : '',
        })
      : columns;

  const handlePrintRowsPerPageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    setPrintRowsPerPage(Number.isFinite(value) && value > 0 ? value : 0); // cleared box = All
  };

  const handlePrintFontSizeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    setPrintFontSize(Number.isFinite(value) && value > 0 ? value : 12);
  };

  const isHighlighted = (row: any) => {
    if (alertType === 'negative') return toNumber(row?.current_stock ?? row?.balance) < 0;
    if (alertType === 'warehouseDifference') return toNumber(row?.stock_difference) > 0;
    return true;
  };

  return (
    <div>
      <HelmetTitle title={meta.title} />

      <div className="mb-3 flex flex-col gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
            {meta.title}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {meta.description}
          </p>
        </div>

        {/* One wrapping row: the filters share the width, and the buttons sit
            at the right of the last line rather than always on a line of their own. */}
        <div className="flex w-full flex-wrap items-center gap-2">
          <div className="min-w-[min(180px,100%)] flex-1">
            <CategoryDropdown
              key={`${alertType}-category-${categoryId}`}
              onChange={(option: any) => {
                setCategoryId(option?.value || '');
                setPage(1);
              }}
              value={categoryId}
              className="w-full text-sm !"
              categoryDdl={categoryOptions}
            />
          </div>

          <div className="min-w-[min(180px,100%)] flex-1">
            <CategoryDropdown
              key={`${alertType}-brand-${brandId}`}
              onChange={(option: any) => {
                setBrandId(option?.value || '');
                setPage(1);
              }}
              value={brandId}
              className="w-full text-sm !"
              categoryDdl={brandOptions}
            />
          </div>

          {alertType === 'slowMoving' ? (
            <div className="min-w-[min(120px,100%)] flex-1">
              <Input
 type="number"
 min="1"
 className={`${FIELD_BASE} w-full px-3 text-sm`}
 value={days}
 onChange={(event) => {
                  setDays(Number(event.target.value) || 90);
                  setPage(1);
                }}
                placeholder={t('uiLabel.Days')}
              />
            </div>
          ) : null}

          <div className="w-24 shrink-0">
            <SelectOption
              key={`${alertType}-per-page-${perPage}`}
              className="w-full!"
              onChange={(e: any) => {
                const value = e.target.value === '' ? 0 : Number(e.target.value) || 10;
                setPerPage(value);
                setPage(1);
              }}
            />
          </div>

          <div className="min-w-[min(220px,100%)] flex-[2]">
            <SearchInput
 className="w-full! "
 search={search}
 setSearchValue={setSearchValue}
            />
          </div>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <ButtonLoading
              label={t('uiLabel.Search')}
              icon={<FiSearch className="text-gray-500" />}
              onClick={handleSearch}
              className="flex-1 sm:flex-none"
            />
            <ButtonLoading
              label={t('uiLabel.Reset')}
              icon={<FiRefreshCcw className="text-gray-500" />}
              onClick={handleReset}
              className="flex-1 sm:flex-none"
            />
            {canPrint ? (
              <>
                <PrintRowsInput
 id={`${alertType}-print-rows`}
 name={`${alertType}-print-rows`}
 label=""
 title={t('uiLabel.Print rows per page')}
 value={printRowsPerPage}
 onChange={handlePrintRowsPerPageChange}
 type="number"
 className="w-16! text-center"
                />
                <PrintFontInput
 id={`${alertType}-print-font`}
 name={`${alertType}-print-font`}
 label=""
 title={t('uiLabel.Print font size')}
 value={printFontSize}
 onChange={handlePrintFontSizeChange}
 type="number"
 className="w-16! text-center"
                />
                <PrintButton
                  label={t('uiLabel.Print')}
                  onClick={printWithPaper}
                  className="flex-1 sm:flex-none"
                  disabled={rows.length === 0}
                />
              </>
            ) : null}
          </div>
        </div>
      </div>

      {stockAlert?.error ? (
        <div className="mb-3 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/20 dark:text-red-200">
          {stockAlert.error}
        </div>
      ) : null}

      <div className="relative">
        {stockAlert?.isLoading ? <Loader /> : null}

        <div className="hidden md:block">
          <Table
            columns={shownColumns}
            tableClassName={shownColumns !== columns ? PAPER_TABLE_CLASS : undefined}
            data={rows}
            noDataMessage={meta.empty}
            rowClassName={(row: any) => (isHighlighted(row) ? meta.highlightClass : '')}
          />
        </div>

        <div className="space-y-3 md:hidden">
          {rows.length > 0 ? (
            rows.map((row: any, index: number) => (
              <div
                key={row?.id ?? row?.product_id ?? index}
                className={`rounded-sm border bg-[rgb(var(--c-surface))] p-3 shadow-sm ${
 isHighlighted(row) ? meta.highlightClass : 'border-[rgb(var(--c-border))]'
 }`}
              >
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-gray-500">
                      {t('uiLabel.SL')} {(page - 1) * perPage + index + 1}
                    </div>
                    <div className="font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
                      {display(row?.name)}
                    </div>
                  </div>
                  <StatusBadge label={meta.statusLabel} className={meta.statusClass} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-500">{t('uiLabel.Category')}</span>
                    <div>{display(row?.category?.name ?? row?.category)}</div>
                  </div>
                  <div>
                    <span className="text-gray-500">{t('uiLabel.Brand')}</span>
                    <div>{display(row?.brand?.name ?? row?.brand)}</div>
                  </div>
                  <div>
                    <span className="text-gray-500">{t('uiLabel.Unit')}</span>
                    <div>{display(row?.unit?.name ?? row?.unit)}</div>
                  </div>

                  {alertType === 'warehouseDifference' ? (
                    <>
                      <div>
                        <span className="text-gray-500">{t('uiLabel.Difference')}</span>
                        <div>{formatQuantity(row?.stock_difference ?? 0)}</div>
                      </div>
                      <div className="col-span-2">
                        <span className="text-gray-500">{t('stockUi.stockAlert.colWarehouses')}</span>
                        <div className="mt-1">
                          <WarehouseList row={row} />
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <span className="text-gray-500">{t('uiLabel.Stock In')}</span>
                        <div>{thousandSeparator(row?.stock_in ?? 0)}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">{t('uiLabel.Stock Out')}</span>
                        <div>{thousandSeparator(row?.stock_out ?? 0)}</div>
                      </div>
                      {alertType === 'slowMoving' ? (
                        <>
                          <div>
                            <span className="text-gray-500">{t('uiLabel.Last Movement')}</span>
                            <div>{formatDayMonthYear(row?.last_movement_date)}</div>
                          </div>
                          <div>
                            <span className="text-gray-500">{t('uiLabel.Days Idle')}</span>
                            <div>{formatDaySpan(row?.days_without_movement)}</div>
                          </div>
                        </>
                      ) : null}
                      <div className="col-span-2 rounded-sm bg-[rgb(var(--c-table-head))] px-3 py-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-2 text-gray-500">
                            <FiAlertTriangle />
                            {t('uiLabel.Current Stock')}
                          </span>
                          <span className="font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
                            {formatQuantity(row?.current_stock ?? row?.balance ?? 0)}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
              {meta.empty}
            </div>
          )}
        </div>

        {pagination.lastPage > 1 ? (
          <Pagination
            currentPage={page}
            totalPages={pagination.lastPage}
            handlePageChange={(nextPage) => setPage(nextPage)}
          />
        ) : null}

        {canPrint ? (
          <div className="hidden">
            <StockAlertPrint
              ref={printRef}
              rows={rows}
              title={meta.title}
              type={alertType as 'negative' | 'slowMoving'}
              emptyMessage={meta.empty}
              startSerial={(page - 1) * perPage + 1}
              days={days}
              rowsPerPage={printRowsPerPage}
              fontSize={printFontSize}
            />
          </div>
        ) : null}
        {paper.node}
      </div>
    </div>
  );
};

export default StockAlertProducts;
