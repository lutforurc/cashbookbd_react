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
import { fetchLowStockProducts } from './lowStockSlice';
import StockAlertPrint from './StockAlertPrint';
import { useCashBankPaper } from '../reports/cashbook/useCashBankPaper';
import { toLowStockData } from '../../utils/print-designer/papers/inventoryPapers';
import { PAPER_TABLE_CLASS, paperToScreenColumns, usePaperTemplate } from '../../utils/print-designer/paperScreenColumns';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

const toNumber = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getDisplayValue = (value: any) =>
  value === null || value === undefined || value === '' ? '-' : value;

const formatQuantity = (value: any, zeroAsDash = false) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return '-';
  if (zeroAsDash && numericValue === 0) return '-';

  return numericValue.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    useGrouping: true,
  });
};

const getPagination = (payload: any, perPage: number) => {
  const root = payload?.data && !Array.isArray(payload.data) ? payload.data : payload || {};
  const meta = root.meta || {};
  const links = root.links || {};
  const total = root.total ?? meta.total ?? root?.pagination?.total ?? 0;
  const currentPage = root.current_page ?? meta.current_page ?? root?.pagination?.current_page ?? 1;
  const lastPage =
    root.last_page ??
    meta.last_page ??
    root?.pagination?.last_page ??
    (total && perPage ? Math.ceil(Number(total) / perPage) : 1);

  return {
    total: Number(total) || 0,
    currentPage: Number(currentPage) || 1,
    lastPage: Number(lastPage) || 1,
    hasLinks: Boolean(links),
  };
};

const getStatusBadge = (status: string, t: TFunction) => {
  const normalized = String(status || '').toLowerCase();

  if (normalized === 'out_of_stock') {
    return (
      <span className="inline-flex rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-900/40 dark:text-red-200">
        {t('uiLabel.Out of Stock')}
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-200">
      {t('stockUi.lowStock.statusLow')}
    </span>
  );
};

const LowStockProducts = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const lowStock = useSelector((state: any) => state.lowStock);
  const categoryData = useSelector((state: any) => state.category);
  const brand = useSelector((state: any) => state.brand);
  const printRef = useRef<HTMLDivElement>(null);

  const [search, setSearchValue] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | string>('');
  const [brandId, setBrandId] = useState<number | string>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [printRowsPerPage, setPrintRowsPerPage] = useState(0);
  const [printFontSize, setPrintFontSize] = useState(12);

  useEffect(() => {
    dispatch(getCategoryDdl() as any);
    dispatch(fetchBrandDdl() as any);
  }, [dispatch]);

  useEffect(() => {
    dispatch(
      fetchLowStockProducts({
        search: appliedSearch,
        category_id: categoryId,
        brand_id: brandId,
        per_page: perPage,
        page,
      }) as any,
    );
  }, [appliedSearch, brandId, categoryId, dispatch, page, perPage]);

  const rows = useMemo(() => {
    const payload = lowStock?.data;
    const candidates = [
      payload?.data?.data,
      payload?.data,
      payload?.items,
      payload?.products,
      payload,
    ];

    const list = candidates.find((item) => Array.isArray(item));
    return Array.isArray(list) ? list : [];
  }, [lowStock?.data]);

  const pagination = useMemo(
    () => getPagination(lowStock?.data, perPage),
    [lowStock?.data, perPage],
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

  const handleSearchButton = () => {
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
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('uiLabel.Low Stock Products'),
  });

  // The branch's saved low_stock Paper Layout where there is one; StockAlertPrint where not.
  const paper = useCashBankPaper('low_stock', t('uiLabel.Low Stock Products'));
  const printWithPaper = () => {
    void paper.print(
      () =>
        toLowStockData({
          rows,
          period: '',
          // StockAlertPrint's words for the two codes the API sends.
          status: (row) =>
            String(row?.stock_status || '').toLowerCase() === 'out_of_stock'
              ? t('uiLabel.Out of Stock')
              : t('stockUi.lowStock.statusLow'),
        }),
      () => handlePrint(),
      { rowsPerPage: Number(printRowsPerPage), fontSize: Number(printFontSize) },
    );
  };

  const handlePrintRowsPerPageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    setPrintRowsPerPage(Number.isFinite(value) && value > 0 ? value : 0); // cleared box = All
  };

  const handlePrintFontSizeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    setPrintFontSize(Number.isFinite(value) && value > 0 ? value : 12);
  };

  const columns = useMemo(
    () => [
      {
        key: 'serial',
        header: t('uiLabel.SL'),
        headerClass: 'text-center w-16',
        cellClass: 'text-center',
        render: (_row: any, index: number) => (page - 1) * perPage + index + 1,
      },
      {
        key: 'name',
        header: t('uiLabel.Product'),
        render: (row: any) => (
          <div className="min-w-0">
            <div className="truncate font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {getDisplayValue(row?.name)}
            </div>
          </div>
        ),
      },
      {
        key: 'category',
        header: t('uiLabel.Category'),
        render: (row: any) => getDisplayValue(row?.category?.name ?? row?.category),
      },
      {
        key: 'brand',
        header: t('uiLabel.Brand'),
        render: (row: any) => getDisplayValue(row?.brand?.name ?? row?.brand),
      },
      {
        key: 'unit',
        header: t('uiLabel.Unit'),
        render: (row: any) => getDisplayValue(row?.unit?.name ?? row?.unit),
      },
      {
        key: 'order_level',
        header: t('stockUi.lowStock.colMinimumStock'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => thousandSeparator(row?.order_level ?? 0),
      },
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
        render: (row: any) => formatQuantity(row?.current_stock ?? row?.balance ?? 0, true),
      },
      {
        key: 'stock_status',
        header: t('uiLabel.Status'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => getStatusBadge(row?.stock_status, t),
      },
    ],
    [page, perPage, t],
  );

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Low Stock layout,
   * the screen shows its columns, names, lines and Own format -- the cells the
   * print writes (paperScreenColumns.tsx). The Status line keeps its badge
   * colour. No layout: the screen's own columns, as before.
   */
  const statusText = (row: any) =>
    String(row?.stock_status || '').toLowerCase() === 'out_of_stock' ? t('uiLabel.Out of Stock') : t('stockUi.lowStock.statusLow');
  const listPaper = usePaperTemplate('low_stock', undefined);
  const listPaperRows = useMemo(() => {
    if (!listPaper) return null;
    const adapted = toLowStockData({ rows, period: '', status: statusText }).products;
    return new Map<any, any>(rows.map((row: any, index: number) => [row, adapted?.[index]]));
  }, [listPaper, rows, t]);
  const shownColumns =
    listPaper && listPaperRows
      ? paperToScreenColumns(listPaper, {
          rowOf: (data) => listPaperRows.get(data),
          serialOf: (_data, index) => (page - 1) * perPage + index + 1,
          lineClass: (data, _row, _line, column) =>
            column.field === 'ls_status'
              ? String(data?.stock_status || '').toLowerCase() === 'out_of_stock'
                ? 'inline-flex rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-900/40 dark:text-red-200'
                : 'inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'
              : '',
        })
      : columns;

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Low Stock Products')} />

      <div className="mb-3 flex flex-col gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
            {t('uiLabel.Low Stock Products')}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t('stockUi.lowStock.description')}
          </p>
        </div>

        {/* One wrapping row: the filters share the width, and the buttons sit
            at the right of the last line rather than always on a line of their own. */}
        <div className="flex w-full flex-wrap items-center gap-2">
          <div className="min-w-[min(180px,100%)] flex-1">
            <CategoryDropdown
              key={`category-${categoryId}`}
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
              key={`brand-${brandId}`}
              onChange={(option: any) => {
                setBrandId(option?.value || '');
                setPage(1);
              }}
              value={brandId}
              className="w-full text-sm !"
              categoryDdl={brandOptions}
            />
          </div>

          <div className="w-24 shrink-0">
            <SelectOption
              key={`per-page-${perPage}`}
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
              onClick={handleSearchButton}
              className="flex-1 sm:flex-none"
            />
            <ButtonLoading
              label={t('uiLabel.Reset')}
              icon={<FiRefreshCcw className="text-gray-500" />}
              onClick={handleReset}
              className="flex-1 sm:flex-none"
            />
            <PrintRowsInput
 id="low-stock-print-rows"
 name="low-stock-print-rows"
 label=""
 title={t('uiLabel.Print rows per page')}
 value={printRowsPerPage}
 onChange={handlePrintRowsPerPageChange}
 type="number"
 className="w-16! text-center"
            />
            <PrintFontInput
 id="low-stock-print-font"
 name="low-stock-print-font"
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
          </div>
        </div>
      </div>

      {lowStock?.error ? (
        <div className="mb-3 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/20 dark:text-red-200">
          {lowStock.error}
        </div>
      ) : null}

      <div className="relative">
        {lowStock?.isLoading ? <Loader /> : null}

        <div className="hidden md:block">
          <Table
            columns={shownColumns}
            tableClassName={shownColumns !== columns ? PAPER_TABLE_CLASS : undefined}
            data={rows}
            noDataMessage={t('stockUi.lowStock.empty')}
            rowClassName={(row: any) =>
              toNumber(row?.current_stock) === 0
                ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50'
                : ''
            }
          />
        </div>

        <div className="space-y-3 md:hidden">
          {rows.length > 0 ? (
            rows.map((row: any, index: number) => {
              const isOut = toNumber(row?.current_stock) === 0;
              return (
                <div
                  key={row?.id ?? row?.product_id ?? index}
                  className={`rounded-sm border bg-[rgb(var(--c-surface))] p-3 shadow-sm ${
 isOut ? 'border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30' : 'border-[rgb(var(--c-border))]'
 }`}
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-gray-500">
                        {t('uiLabel.SL')} {(page - 1) * perPage + index + 1}
                      </div>
                      <div className="font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
                        {getDisplayValue(row?.name)}
                      </div>
                    </div>
                    {getStatusBadge(row?.stock_status, t)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500">{t('uiLabel.Category')}</span>
                      <div>{getDisplayValue(row?.category?.name ?? row?.category)}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">{t('uiLabel.Brand')}</span>
                      <div>{getDisplayValue(row?.brand?.name ?? row?.brand)}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">{t('uiLabel.Unit')}</span>
                      <div>{getDisplayValue(row?.unit?.name ?? row?.unit)}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">{t('stockUi.lowStock.colMinimumStock')}</span>
                      <div>{thousandSeparator(row?.order_level ?? 0)}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">{t('uiLabel.Stock In')}</span>
                      <div>{thousandSeparator(row?.stock_in ?? 0)}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">{t('uiLabel.Stock Out')}</span>
                      <div>{thousandSeparator(row?.stock_out ?? 0)}</div>
                    </div>
                    <div className="col-span-2 rounded-sm bg-[rgb(var(--c-table-head))] px-3 py-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-gray-500">
                          <FiAlertTriangle />
                          {t('uiLabel.Current Stock')}
                        </span>
                        <span className="font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
                          {formatQuantity(row?.current_stock ?? row?.balance ?? 0, true)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
              {t('stockUi.lowStock.empty')}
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

        <div className="hidden">
          <StockAlertPrint
            ref={printRef}
            rows={rows}
            title={t('uiLabel.Low Stock Products')}
            type="lowStock"
            emptyMessage={t('stockUi.lowStock.empty')}
            startSerial={(page - 1) * perPage + 1}
            rowsPerPage={printRowsPerPage}
            fontSize={printFontSize}
          />
        </div>
        {paper.node}
      </div>
    </div>
  );
};

export default LowStockProducts;
