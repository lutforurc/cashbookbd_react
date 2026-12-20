import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CARD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { getProductStock } from './productStockSlice';
import SearchInput from '../../../utils/fields/SearchInput';
import { getCategoryDdl } from '../../category/categorySlice';
import CategoryDropdown from '../../../utils/utils-functions/CategoryDropdown';
import FieldLoading from '../../../utils/components/FieldLoading';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import StockBookPrint from './StockBookPrint';
import { useReactToPrint } from 'react-to-print';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import { fetchBrandDdl } from '../../product/brand/brandSlice';
import StockBookPrintNormal from './StockBookPrintNormal';
import { isBranchSettingOn, isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import { getProductGroupDdl } from '../../productgroup/productGroupSlice';
import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import { usePrintBranch } from '../../../utils/utils-functions/printBranch';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { toProductStockDocumentData } from './productStockDocumentData';
import { useTranslation } from 'react-i18next';

// ======================
// ✅ Category-wise helper
// ======================
const isGroupRow = (row: any) => row?.__type === 'GROUP';
const isGrandTotalRow = (row: any) => row?.__type === 'GRAND_TOTAL';

const toNumber = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const buildCategoryWiseRows = (rows: any[]) => {
  if (!Array.isArray(rows)) return [];

  // sort safe: category then product
  const sorted = [...rows].sort((a, b) => {
    const c1 = String(a.cat_name || '').localeCompare(String(b.cat_name || ''));
    if (c1 !== 0) return c1;
    return String(a.product_name || '').localeCompare(String(b.product_name || ''));
  });

  const map = new Map<string, any[]>();
  for (const r of sorted) {
    const key = r.cat_name || 'Uncategorized';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }

  const finalRows: any[] = [];
  let serial = 1;
  const grandTotal = {
    opening: 0,
    stock_in: 0,
    stock_out: 0,
    balance: 0,
  };

  for (const [cat, items] of map.entries()) {
    // category header row
    finalRows.push({
      __type: 'GROUP',
      cat_name: cat,
    });

    // items under category
    for (const it of items) {
      grandTotal.opening += toNumber(it.opening);
      grandTotal.stock_in += toNumber(it.stock_in);
      grandTotal.stock_out += toNumber(it.stock_out);
      grandTotal.balance += toNumber(it.balance);
      finalRows.push({
        ...it,
        sl_number: serial++,
      });
    }
  }

  if (sorted.length > 0) {
    finalRows.push({
      __type: 'GRAND_TOTAL',
      product_name: 'Grand Total',
      opening: grandTotal.opening,
      stock_in: grandTotal.stock_in,
      stock_out: grandTotal.stock_out,
      balance: grandTotal.balance,
    });
  }

  return finalRows;
};

/**
 * Does a row belong to the product the Product box picked?
 *
 * ⚠️ THE BOX IS A STRICT NARROWING, NOT A HINT: one picked product answers with
 * that product's rows and nothing else. The id decides whenever the row carries
 * one -- it is what the box holds and what the server filters by. A row from a
 * server a patch behind carries no id, so the picked option's own label (the
 * product name) is the fallback there, which keeps a selection from answering
 * with the whole list.
 */
const matchesProduct = (row: any, productId: string, productLabel: string) => {
  if (!productId) return true;

  const id = row?.product_id ?? row?.productId ?? row?.item_id;
  if (id !== null && id !== undefined && String(id) !== '') {
    return String(id) === String(productId);
  }

  const label = String(productLabel ?? '').trim();
  return !!label && String(row?.product_name ?? '').trim() === label;
};

/**
 * The Product Stock toolbar is one wrapping flex row, so a control is never
 * squeezed into a track narrower than it -- it takes the next line instead. The
 * basis decides how many share a line: a whole one per line on a phone, two
 * from 360px, three on a tablet, and a steady ~190px once the sidebar is back.
 *
 * ⚠️ THE `max-w` IS THE CELL'S OWN SHARE OF THE LINE, never a fixed number of
 * pixels. A cell grows into whatever room its line has, but only as far as one
 * column -- `50% - half a gap` on two-a-line, `33.33% - a gap` on three,
 * `25% - a gap` on four. A line of n cells then adds up to the container's width
 * exactly, so no box is ever the odd one out.
 *
 * ⚠️ A FLAT CAP IS WHAT WENT WRONG BETWEEN 604px AND 639px. Two cells a line are
 * ≈289px there, but the cap was 280px: Brand/Group stopped 15px short of the
 * right edge while Product, whose cap was wider, ran to it, so two rows ended on
 * two different edges. Given a share instead of a pixel count, every box is the
 * same width and every row ends where the next one does.
 *
 * It also stops the opposite fault: with no cap at all a lone filter on the last
 * line (End Date, usually) swelled to the full width of the screen.
 *
 * ⚠️ Written out, not composed at runtime: Tailwind reads this file as text,
 * and a class built from pieces would never be emitted.
 */
const FILTER_CELL =
  'min-w-0 grow basis-full min-[360px]:basis-[calc(50%-0.375rem)] min-[360px]:max-w-[calc(50%-0.375rem)] sm:basis-[calc(33.333%-0.5rem)] sm:max-w-[calc(33.333%-0.5rem)] lg:basis-[190px] lg:max-w-[calc(25%-0.5625rem)]';

/**
 * Start and End Date as one cell, two filter cells wide, so a full line never
 * leaves Start at its end and End at the start of the next.
 */
const PAIR_CELL =
  'flex min-w-0 grow basis-full gap-3 sm:basis-[calc(66.666%-0.25rem)] sm:max-w-[calc(66.666%-0.25rem)] lg:basis-[392px] lg:max-w-none [&>*]:min-w-0 [&>*]:flex-1';

/**
 * Search is the one box that reads as a sentence: it takes the whole line on a
 * phone. From 360px up it is the same size as the filters beside it, so the row
 * it lands on is square with the ones above.
 */
const SEARCH_CELL =
  'min-w-0 grow basis-full sm:basis-[calc(33.333%-0.5rem)] sm:max-w-[calc(33.333%-0.5rem)] lg:basis-[190px] lg:max-w-[calc(25%-0.5625rem)]';

/** Rows and Font stay as narrow as their boxes: they are settings, not filters. */
const COMPACT_CELL = 'shrink-0';

/**
 * A cell inside the funnel.
 *
 * ⚠️ THE LINE MATHS MUST NOT APPLY THERE. The funnel stacks its controls with
 * `space-y-3`, one per line in a ~320px panel -- so a `max-w` of a quarter of
 * the line, which is measured against that panel, would squeeze every field to
 * about 60px. Stacked, a cell simply takes the panel's width.
 */
const PANEL_CELL = 'min-w-0 w-full';

/**
 * Apply, Reset and Print travel as one item, so a line too short for them moves
 * the whole group down instead of stranding a single button on its own.
 *
 * ⚠️ IT GROWS ON A PHONE instead of taking a line of its own (`basis-full`): the
 * Rows and Font boxes sit at the start of that line, and a full-basis group
 * pushed the buttons onto a second one, leaving two short rows with a hole down
 * the right-hand side. Growing and ending at the right edge keeps the row full,
 * with the settings at one end and the buttons at the other.
 */
const ACTION_CELL =
  'flex min-w-0 grow flex-wrap items-end justify-end gap-2 sm:ml-auto sm:grow-0';

const ProductStockNormal = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const categoryData = useSelector((state: any) => state.category);
  const stock = useSelector((state: any) => state.stock);
  const brand = useSelector((state: any) => state.brand);
  const settings = useSelector((state: any) => state.settings);
  const authUser = user?.user ?? user;
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  /**
   * A filter cell: its share of the row normally, the panel's width inside the
   * funnel -- see PANEL_CELL for why the two cannot be the same class.
   */
  const cell = (rowCell: string) => (useFilterMenuEnabled ? PANEL_CELL : rowCell);

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [ddlCategory, setDdlCategory] = useState<any[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearchValue] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const [branchId, setBranchId] = useState<number | string | null>(authUser?.branch_id ?? null);
  const [categoryId, setCategoryId] = useState<number | string | null>(null);
  // The one product this report may be narrowed to. Empty means every product
  // the Category box lets through.
  const [productId, setProductId] = useState<string>('');
  const [selectedProductOption, setSelectedProductOption] = useState<any>(null);
  // Same Group box as Stock Details / ProductStock, from the same branch switch.
  const needProductGroup = isBranchSettingOn(settings, "need_product_group");
  const productGroupData = useSelector((state: any) => state.productGroup);
  const [groupId, setGroupId] = useState<string>('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [defaultTransactionDate, setDefaultTransactionDate] = useState<Date | null>(null);

  const printRef = useRef<HTMLDivElement>(null);
  /**
   * The Product the rows on screen were asked for -- read when the answer is
   * drawn, not when the box changes. Picking a different product and not
   * pressing Apply must leave the table alone; filtering the old answer by the
   * new id would blank it and read as "this product has no stock".
   */
  const appliedProduct = useRef<{ id: string; label: string }>({ id: '', label: '' });
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [brandId, setBrandId] = useState<number | string | null>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(getCategoryDdl());
    dispatch(fetchBrandDdl());
  }, []);

  useEffect(() => {
    if (Array.isArray(categoryData?.ddlData?.data?.category)) {
      setDdlCategory(categoryData?.ddlData?.data?.category || []);
      setCategoryId(categoryData.ddlData[0]?.id ?? null);
    }
  }, [categoryData]);

  useEffect(() => {
    if (needProductGroup) dispatch(getProductGroupDdl() as any);
  }, [dispatch, needProductGroup]);

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setPerPage(value);
    } else {
      setPerPage(10);
    }
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setFontSize(value);
    } else {
      setFontSize(10);
    }
  };

  // The sheet this screen printed before there was a designer to print it from,
  // and still the one it prints unless the branch has saved a layout -- see
  // handlePrint below.
  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Product Stock'),
  });

  const printBranch = usePrintBranch();

  // The report about to be printed through a saved layout, held with its data
  // and cleared afterwards so a second print cannot go out carrying the first
  // one's rows.
  const [stockDoc, setStockDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);

  const stockPrintRef = useRef<HTMLDivElement>(null);
  const printStockDoc = useReactToPrint({
    contentRef: stockPrintRef,
    documentTitle: t('tabLabel.Product Stock'),
    onAfterPrint: () => setStockDoc(null),
  });

  /**
   * Prints once the designed sheet is actually on the page.
   *
   * react-to-print copies what is in the DOM at the moment it is called, so
   * calling it in the same breath as setStockDoc would copy the previous paper
   * -- or nothing at all on the first one. An effect runs after React has
   * committed, and the short wait after that is for the letterhead image.
   */
  useEffect(() => {
    if (!stockDoc) return undefined;
    const timer = setTimeout(() => printStockDoc(), 250);
    return () => clearTimeout(timer);
  }, [stockDoc]);

  /**
   * Print: the branch's own layout where it has saved one, and the sheet this
   * screen has always printed where it has not.
   *
   * ⚠️ THE LAYOUT IS FETCHED AT THE CLICK, not when the screen loaded -- somebody
   * who has just changed a column in the designer and come straight back should
   * not have to reload first. And EVERY FAILURE FALLS THROUGH TO THE OLD PAPER:
   * no layout saved, a server a patch behind, a dropped connection. The report
   * is what somebody came here for; the arrangement is on top of it.
   *
   * ⚠️ THIS SCREEN SAVES AND PRINTS THE SAME `product_stock` PAPER as
   * ProductStock.tsx. The two are the two groupings of one report -- by brand and
   * category, or by category alone -- and a tenant who designed one of them means
   * both. The grouping itself is the bespoke papers' doing and has no equivalent
   * in a designed table, which is flat by design.
   */
  const handlePrint = async () => {
    if (!Array.isArray(tableData) || tableData.length === 0) {
      printBespoke();
      return;
    }

    let layout: any = null;

    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/product_stock`, {
        params: { branch_id: branchId ?? settings?.data?.branch?.id },
      });
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }

    if (!layout) {
      printBespoke();
      return;
    }

    const template = normalizeTemplate(layout, 'product_stock');

    setStockDoc({
      template: { ...template, rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
      data: toProductStockDocumentData({
        // Sentinels and all: the adapter turns the group headings into heading
        // rows and drops the Grand Total, which the table foots itself.
        rows: tableData,
        startDate,
        endDate,
        brandName: brandId ? selectedBrandName : '',
        categoryName: categoryId ? selectedCategoryName : '',
        branch: printBranch,
        branchName: dropdownData.find(
          (entry: any) => String(entry?.id) === String(branchId),
        )?.name,
      }),
    });
  };

  // ✅ stock data -> convert to category-wise rows
  useEffect(() => {
    if (!stock.isLoading && Array.isArray(stock?.data)) {
      // The Product box narrows whatever the load returned, so a selection can
      // never answer with the whole list -- see matchesProduct. It reads the
      // product this answer was ASKED for, held in the ref.
      const { id, label } = appliedProduct.current;
      const visible = id
        ? stock.data.filter((row: any) => matchesProduct(row, id, label))
        : stock.data;
      setTableData(buildCategoryWiseRows(visible));
    } else if (!stock.isLoading) {
      setTableData([]);
    }
  }, [stock]);

  const handleCategoryChange = (selectedOption: any) => {
    if (selectedOption) {
      setCategoryId(selectedOption.value);
    } else {
      setCategoryId(null);
    }
  };

  /**
   * The product box: the id is what the report is filtered by, the option is
   * kept so the picked "CODE - NAME" stays in the box between renders.
   */
  const handleProductChange = (selectedOption: any) => {
    setProductId(selectedOption?.value != null ? String(selectedOption.value) : '');
    setSelectedProductOption(selectedOption || null);
  };

  const handleStartDate = (e: any) => {
    setStartDate(e);
  };

  const handleEndDate = (e: any) => {
    setEndDate(e);
  };

  const handleActionButtonClick = () => {
    /**
     * ⚠️ A cleared date box is not "no filter", it is a broken one: dayjs(null)
     * formats to the literal string "Invalid Date", which the report sends as
     * `startdate` and MySQL answers with nothing at all. Fall back to the
     * branch's own transaction date -- the value the box starts with -- so a
     * Search always means something.
     */
    const from = startDate || defaultTransactionDate;
    const to = endDate || defaultTransactionDate;
    if (!from || !to) return;

    setButtonLoading(true);
    setFilterOpen(false);
    appliedProduct.current = {
      id: productId || '',
      label: selectedProductOption?.label || '',
    };
    const startD = dayjs(from).format('YYYY-MM-DD');
    const endD = dayjs(to).format('YYYY-MM-DD');

    dispatch(
      getProductStock({
        branchId,
        brandId,
        categoryId,
        productId: productId || null,
        groupId: needProductGroup ? groupId || null : null,
        search,
        startDate: startD,
        endDate: endD,
      }),
    ) as any;

    setTimeout(() => setButtonLoading(false), 500);
  };

  /**
   * Enter inside the search box submits it, exactly as the Search button does.
   * Guarded to a text input so Enter on some other control in the group cannot
   * fire a second load on top of the first.
   */
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    handleActionButtonClick();
  };

  const handleResetFilters = () => {
    setSearchValue('');
    setPerPage(20);
    setBrandId(null);
    setCategoryId(null);
    setProductId('');
    setSelectedProductOption(null);
    setGroupId('');
    setStartDate(defaultTransactionDate);
    setEndDate(defaultTransactionDate);
    if (authUser?.branch_id) {
      setBranchId(authUser.branch_id);
    }
    setFilterOpen(false);
  };

  useEffect(() => {
    if (
      branchDdlData?.protectedData?.data &&
      branchDdlData?.protectedData?.transactionDate
    ) {
      setDropdownData(branchDdlData?.protectedData?.data);
      setDdlCategory(categoryData?.data);

      const [day, month, year] =
        branchDdlData?.protectedData?.transactionDate.split('/');
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

      setDefaultTransactionDate(parsedDate);
      setStartDate(parsedDate);
      setEndDate(parsedDate);
      if (authUser?.branch_id) {
        setBranchId(authUser.branch_id);
      }
    }
  }, [branchDdlData?.protectedData, authUser?.branch_id]);

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) =>
        isGroupRow(row) || isGrandTotalRow(row) ? '' : row.sl_number,
    },
    {
      key: 'product_name',
      header: t('uiLabel.Product Name'),
      render: (row: any) => {
        if (isGrandTotalRow(row)) {
          return <div className="font-bold py-1">{t('uiLabel.Grand Total')}</div>;
        }
        if (isGroupRow(row)) {
          return (
            <div className="font-semibold py-1">
              {row.cat_name}
            </div>
          );
        }

        return (
          <>
            <div>
              {row.brand_name && <span className="">{row.brand_name} </span>}
              {/* The code in front of the name, and only the name where there
                  is no code -- a lone dash reads as a product with no name. */}
              {row.code ? `${row.code} - ` : ''}
              {row.product_name}
            </div>
          </>
        );
      },
    },
    {
      key: 'opening',
      header: t('uiLabel.Opening'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        if (isGroupRow(row)) return '';
        if (isGrandTotalRow(row)) {
          return (
            <p className="font-bold">
              {thousandSeparator(Math.floor(row.opening || 0))}
            </p>
          );
        }
        return Math.floor(row.opening) ? (
          <p
            className={
              Math.floor(Number(row.opening) || 0) < 0
                ? 'font-semibold text-orange-700 dark:text-orange-300'
                : undefined
            }
          >
            {thousandSeparator(Math.floor(row.opening))}
            <span className="text-sm "> ({row.unit})</span>
          </p>
        ) : (
          '-'
        );
      },
    },
    {
      key: 'stock_in',
      header: t('uiLabel.Stock In'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        if (isGroupRow(row)) return '';
        if (isGrandTotalRow(row)) {
          return (
            <span className="text-sm font-bold">
              {thousandSeparator(Math.floor(row.stock_in || 0))}
            </span>
          );
        }
        return row.stock_in ? (
          <span className="text-sm ">
            {thousandSeparator(Math.floor(row.stock_in))} ({row.unit})
          </span>
        ) : (
          '-'
        );
      },
    },
    {
      key: 'stock_out',
      header: t('uiLabel.Stock Out'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        if (isGroupRow(row)) return '';
        if (isGrandTotalRow(row)) {
          return (
            <span className="text-sm font-bold">
              {thousandSeparator(Math.floor(row.stock_out || 0))}
            </span>
          );
        }
        return row.stock_out ? (
          <span className="text-sm ">
            {thousandSeparator(Math.floor(row.stock_out))} ({row.unit})
          </span>
        ) : (
          '-'
        );
      },
    },
    {
      key: 'balance',
      header: t('uiLabel.Balance'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        if (isGroupRow(row)) return '';
        if (isGrandTotalRow(row)) {
          return (
            <span className="text-sm font-bold">
              {thousandSeparator(Math.floor(row.balance || 0))}
            </span>
          );
        }
        return Math.floor(row.balance) ? (
          <span
            className={`text-sm ${
              Math.floor(Number(row.balance) || 0) < 0
                ? 'font-semibold text-orange-700 dark:text-orange-300'
                : ''
            }`}
          >
            {thousandSeparator(Math.floor(row.balance))} ({row.unit})
          </span>
        ) : (
          '-'
        );
      },
    },
  ];

  const optionsWithAll = [
    { id: '', name: 'All Categories' },
    ...(Array.isArray(ddlCategory) ? ddlCategory : []),
  ];

  const groupOptions = [
    { id: '', name: 'All Groups' },
    ...(Array.isArray(productGroupData?.ddlData?.data) ? productGroupData.ddlData.data : []),
  ];

  const handleBrandChange = (selectedOption: any) => {
    const selectedId = selectedOption?.value ?? '';
    setBrandId(selectedId);
  };

  const brandOptions = [
    { id: '', name: 'All Brand' },
    ...(brand?.brandDdl?.data || []),
  ];
  const selectedBrandName = useMemo(() => {
    const found = brandOptions.find((item: any) => String(item.id) === String(brandId ?? ''));
    return found?.name || '';
  }, [brandId, brandOptions]);
  const selectedCategoryName = useMemo(() => {
    const found = optionsWithAll.find((item: any) => String(item.id) === String(categoryId ?? ''));
    return found?.name || '';
  }, [categoryId, optionsWithAll]);

  return (
    <div className="">
      <HelmetTitle title={'Product Stock'} />

      <div className="px-0 py-3 ">
        <div className="flex flex-wrap items-end gap-3">
          <div className={useFilterMenuEnabled ? 'relative shrink-0' : 'w-full'}>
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
                    ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,320px)] rounded-md ${CARD} p-4 shadow-2xl`
                    : 'w-full'
                }
              >
                {/* One wrapping flex row for every control, in reading order:
                    Brand, Group, Category, Product, Search, the two dates, then
                    Rows, Font and the Apply/Reset/Print group. Nothing is
                    forced onto a fixed column count, so no control is squeezed
                    and no track is left empty -- see the cell classes above. */}
                <div
                  className={
                    useFilterMenuEnabled ? 'space-y-3' : 'flex flex-wrap items-end gap-3'
                  }
                >
                  {useFilterMenuEnabled && (
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Show Rows')}</label>
                      <PrintRowsInput
 id="perPage"
 name="perPage"
 label=""
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type="text"
 className="text-sm w-20!"
                      />
                    </div>
                  )}

                  {/* ⚠️ THE THREE GATES READ `loaded`, NOT `isLoading`. A
                      slice's isLoading starts false, so the render before its
                      thunk's pending action lands is indistinguishable from a
                      finished fetch -- the box drew empty for that frame and
                      only then started spinning. `loaded` is set the moment the
                      call comes back, success or failure, so the spinner covers
                      the whole wait and nothing after it. Same reading as
                      areaSlice's, and as Stock Details'. */}
                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Brand')}</label>
                    {brand.loaded ? (
                      <CategoryDropdown
                        onChange={handleBrandChange}
                        className="w-full font-medium text-sm"
                        categoryDdl={brandOptions}
                        value={brandId}
                      />
                    ) : (
                      <FieldLoading />
                    )}
                  </div>

                  {/* Same Group box, same place, as Stock Details: between Brand
                      and Category, before the search box. */}
                  {needProductGroup ? (
                    <div className={cell(FILTER_CELL)}>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Group')}</label>
                      {productGroupData.loaded ? (
                        <CategoryDropdown
                          onChange={(opt: any) => setGroupId(String(opt?.value ?? ''))}
                          className="w-full font-medium text-sm"
                          categoryDdl={groupOptions}
                          value={groupId}
                          placeholder={t('uiLabel.All Groups')}
                        />
                      ) : (
                        <FieldLoading />
                      )}
                    </div>
                  ) : null}

                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Category')}</label>
                    {categoryData.loaded ? (
                      <CategoryDropdown
                        onChange={handleCategoryChange}
                        className="w-full font-medium text-sm"
                        categoryDdl={optionsWithAll}
                        value={categoryId}
                      />
                    ) : (
                      <FieldLoading />
                    )}
                  </div>

                  {/* Product, immediately right of Category: the last and the
                      narrowest filter -- one product out of everything the
                      Category box let through.

                      ⚠️ THE SAME CELL AS THE ONE ABOVE IT. It used to be given a
                      wider box of its own, which made the Category/Product row
                      end further right than the row above it on every screen
                      narrow enough for two cells a line. One width for both
                      keeps the columns square. */}
                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Product')}</label>
                    <ProductDropdown
                      onSelect={handleProductChange}
                      className="w-full font-medium text-sm"
                      value={selectedProductOption}
                    />
                  </div>

                  {/* The box, immediately left of Start Date.
                      ⚠️ No button beside it: this screen has always sent the
                      box with the filters, so Apply already runs the search and
                      a second button only invited a click that did the same
                      thing twice. Enter in the box still submits. */}
                  <div className={cell(SEARCH_CELL)} onKeyDown={handleSearchKeyDown}>
                    <SearchInput
                      id="productStockNormalSearch"
                      label={t('uiLabel.Search')}
                      placeholder={t('reportUiB.searchProductNameOrCode')}
                      search={search}
                      setSearchValue={setSearchValue}
                      className="text-nowrap w-full"
                    />
                  </div>

                  <div className={cell(PAIR_CELL)}>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
                    <InputDatePicker
                      onRange={(from, to) => {
                        setStartDate(from);
                        handleStartDate(from);
                        setEndDate(to);
                        handleEndDate(to);
                      }}
 setCurrentDate={handleStartDate}
 className="w-full font-medium text-sm "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
                    <InputDatePicker
 setCurrentDate={handleEndDate}
 className="w-full font-medium text-sm "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
                    />
                  </div>
                  </div>

                  {!useFilterMenuEnabled && (
                    // Rows and Font are one cell, so a full line moves them down
                    // together and Font always stands right of Rows.
                    <div className={`${COMPACT_CELL} flex items-end gap-2`}>
                      <PrintRowsInput
                        id="perPage"
                        name="perPage"
                        label={t('uiLabel.Rows')}
                        value={perPage.toString()}
                        onChange={handlePerPageChange}
                        type="text"
                        className="font-medium text-sm w-16! sm:w-20!"
                      />
                      <PrintFontInput
                        id="fontSize"
                        name="fontSize"
                        label={t('uiLabel.Font')}
                        value={fontSize.toString()}
                        onChange={handleFontSizeChange}
                        type="text"
                        className="font-medium text-sm w-16! sm:w-20!"
                      />
                    </div>
                  )}

                  <div
                    className={
                      useFilterMenuEnabled ? 'flex justify-end gap-2 pt-1' : ACTION_CELL
                    }
                  >
                    <ButtonLoading
                      onClick={handleActionButtonClick}
                      buttonLoading={false}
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
                    {!useFilterMenuEnabled && (
                      <PrintButton onClick={handlePrint} label={t('uiLabel.Print')} className="px-4 sm:px-6" />
                    )}
                  </div>

                  {/* ⚠️ Rows/Font/Print are drawn above, in the row's own order
                      (Rows, Font, then the Apply/Reset/Print group), so there is
                      nothing left to place here. Same as ProductStock. */}
                </div>
              </div>
            )}
          </div>

          {useFilterMenuEnabled && (
            <div className="hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300">
              {t('uiLabel.Use the filter')}
            </div>
          )}

          {/* The filter-menu feature hides everything behind the funnel button,
              so Rows/Font/Print stay out here, where they are always reachable. */}
          {useFilterMenuEnabled && (
            <div className="ml-auto flex shrink-0 flex-nowrap items-end gap-2">
              <PrintRowsInput
                id="perPage"
                name="perPage"
                label={t('uiLabel.Rows')}
                value={perPage.toString()}
                onChange={handlePerPageChange}
                type="text"
                className="font-medium text-sm w-16! sm:w-20!"
              />
              <PrintFontInput
                id="fontSize"
                name="fontSize"
                label={t('uiLabel.Font')}
                value={fontSize.toString()}
                onChange={handleFontSizeChange}
                type="text"
                className="font-medium text-sm w-16! sm:w-20!"
              />
              <PrintButton onClick={handlePrint} label={t('uiLabel.Print')} className="px-4 sm:px-6" />
            </div>
          )}
        </div>
      </div>

      <div className="overflow-y-auto">
        {stock.isLoading && <Loader />}
        <Table
              columns={columns}
              data={tableData || []}
              rowClassName={(row: any) => (isGroupRow(row) || isGrandTotalRow(row) ? '' : Math.floor(Number(row.balance) || 0) < 0 ? 'bg-red-50 dark:bg-red-500/30' : '')}
            />

        {/* === Hidden Print Component === */}
        <div className="hidden">
          <StockBookPrintNormal
            ref={printRef}
            rows={(tableData || []).filter((r: any) => !isGroupRow(r))} // ✅ group row print এ যাবে না
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('tabLabel.Product Stock')}
            rowsPerPage={Number(perPage)}
            fontSize={Number(fontSize)}
          />

          {/* Mounted only while a designed sheet is being printed. Left standing
              it would draw a whole document on every render of a screen that
              re-renders on every keystroke. */}
          {stockDoc ? (
            <DocumentPrint
              ref={stockPrintRef}
              template={stockDoc.template}
              data={stockDoc.data}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default ProductStockNormal;
