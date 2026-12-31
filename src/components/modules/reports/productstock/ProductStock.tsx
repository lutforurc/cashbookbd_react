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
import { FiArrowRight, FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import { fetchBrandDdl } from '../../product/brand/brandSlice';
import { isBranchSettingOn, isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import { getProductGroupDdl } from '../../productgroup/productGroupSlice';
import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import { usePrintBranch } from '../../../utils/utils-functions/printBranch';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import {
  normalizeTemplate,
} from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { toProductStockDocumentData } from './productStockDocumentData';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';

// ======================
// Brand -> Group -> Category wise helper
// ======================
const isBrandRow = (row: any) => row?.__type === 'BRAND';
const isGroupRow = (row: any) => row?.__type === 'GROUP';
const isCatRow = (row: any) => row?.__type === 'CAT';
/** A heading of any depth: nothing is drawn in its figure cells. */
const isHeadingRow = (row: any) => isBrandRow(row) || isGroupRow(row) || isCatRow(row);
const isGrandTotalRow = (row: any) => row?.__type === 'GRAND_TOTAL';

const toNumber = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Has the report actually sent a value for this id? 0 is a value, "" is not. */
const hasId = (value: any) =>
  value !== null && value !== undefined && String(value) !== '';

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

const brandLabelOf = (row: any) =>
  String(row?.brand_name ?? '').trim() || i18n.t('reportUiB.unknownBrand');
const groupLabelOf = (row: any) => String(row?.group_name ?? '').trim();
const catLabelOf = (row: any) =>
  String(row?.cat_name ?? '').trim() || 'Uncategorized';

/**
 * The key a row is filed under.
 *
 * ⚠️ THE ID LEADS, THE NAME IS ONLY THE FALLBACK. Two brands or categories that
 * happen to share a name are still two records, and one that is renamed must not
 * merge into another -- so a row with an id is keyed by it and a row without one
 * (an install a version behind) is keyed by its name instead.
 */
const brandKeyOf = (row: any) =>
  hasId(row?.brand_id) ? `b:${row.brand_id}` : `b:${brandLabelOf(row)}`;
const catKeyOf = (row: any) =>
  hasId(row?.category_id) ? `c:${row.category_id}` : `c:${catLabelOf(row)}`;

/**
 * The group a row is filed under, or '' when it genuinely has none.
 *
 * ⚠️ THERE IS NO "Ungrouped" BUCKET. An item with no group is not a group called
 * "Ungrouped" -- it simply has no Group level, and its category hangs straight
 * off the brand (`A-Taj → Angle Stop Cock`). So a group key is handed back only
 * when the server actually named a group for the row; everything else returns ''
 * and lands in the brand's ungrouped categories.
 */
const groupKeyOf = (row: any) => {
  const label = groupLabelOf(row);
  if (!label) return '';
  return hasId(row?.group_id) ? `g:${row.group_id}` : `g:${label}`;
};

/**
 * A heading's path, drawn as `A → B → C`. ⚠️ Empty parts are dropped, so an item
 * with no group reads `Brand → Category` rather than carrying a blank step.
 *
 * ⚠️ `className` IS HOW A HEADING OF LESSER WEIGHT IS DRAWN, and how a product
 * row reuses the same spacing for its single part without the boldness -- see
 * the Product Name column.
 */
const HeadingPath = ({
  parts,
  className = 'font-semibold',
}: {
  parts: any[];
  className?: string;
}) => {
  const shown = parts.map((part) => String(part ?? '').trim()).filter(Boolean);

  return (
    <div className={`inline-flex items-center gap-1 whitespace-nowrap py-1 ${className}`}>
      {shown.map((part, index) => (
        <React.Fragment key={`${index}-${part}`}>
          {index > 0 && (
            <FiArrowRight className="shrink-0 text-gray-900 dark:text-gray-100" />
          )}
          <span>{part}</span>
        </React.Fragment>
      ))}
    </div>
  );
};

const buildBrandGroupCategoryRows = (rows: any[]) => {
  if (!Array.isArray(rows)) return [];

  const byName = (a: any, b: any) => String(a ?? '').localeCompare(String(b ?? ''));

  const sorted = [...rows].sort((a, b) => {
    const brand = byName(a.brand_name, b.brand_name);
    if (brand !== 0) return brand;

    const group = byName(a.group_name, b.group_name);
    if (group !== 0) return group;

    const cat = byName(a.cat_name, b.cat_name);
    if (cat !== 0) return cat;

    return byName(a.product_name, b.product_name);
  });

  type CatBucket = { label: string; items: any[] };
  type GroupBucket = { label: string; cats: Map<string, CatBucket> };
  type BrandBucket = {
    label: string;
    /** Named groups, each holding its own categories. */
    groups: Map<string, GroupBucket>;
    /** Categories of items with no group: they sit straight under the brand. */
    ungrouped: Map<string, CatBucket>;
  };

  const brands = new Map<string, BrandBucket>();

  for (const r of sorted) {
    const bKey = brandKeyOf(r);
    const cKey = catKeyOf(r);

    if (!brands.has(bKey)) {
      brands.set(bKey, { label: brandLabelOf(r), groups: new Map(), ungrouped: new Map() });
    }
    const brand = brands.get(bKey)!;

    const gKey = groupKeyOf(r);

    // No group: the category belongs to the brand directly.
    if (!gKey) {
      if (!brand.ungrouped.has(cKey)) {
        brand.ungrouped.set(cKey, { label: catLabelOf(r), items: [] });
      }
      brand.ungrouped.get(cKey)!.items.push(r);
      continue;
    }

    if (!brand.groups.has(gKey)) {
      brand.groups.set(gKey, { label: groupLabelOf(r), cats: new Map() });
    }
    const group = brand.groups.get(gKey)!;

    if (!group.cats.has(cKey)) {
      group.cats.set(cKey, { label: catLabelOf(r), items: [] });
    }
    group.cats.get(cKey)!.items.push(r);
  }

  const finalRows: any[] = [];
  const grandTotal = {
    opening: 0,
    stock_in: 0,
    stock_out: 0,
    balance: 0,
  };

  const pushCategoryItems = (cat: CatBucket) => {
    let serial = 1;
    for (const it of cat.items) {
      grandTotal.opening += toNumber(it.opening);
      grandTotal.stock_in += toNumber(it.stock_in);
      grandTotal.stock_out += toNumber(it.stock_out);
      grandTotal.balance += toNumber(it.balance);
      finalRows.push({
        ...it,
        sl_number: serial++,
      });
    }
  };

  for (const brand of brands.values()) {
    finalRows.push({
      __type: 'BRAND',
      brand_name: brand.label,
    });

    // Grouped items first: Brand -> Group -> Category -> items.
    for (const group of brand.groups.values()) {
      finalRows.push({
        __type: 'GROUP',
        brand_name: brand.label,
        group_name: group.label,
      });

      for (const cat of group.cats.values()) {
        finalRows.push({
          __type: 'CAT',
          brand_name: brand.label,
          group_name: group.label,
          cat_name: cat.label,
        });
        pushCategoryItems(cat);
      }
    }

    // Then the items with no group: Brand -> Category -> items.
    for (const cat of brand.ungrouped.values()) {
      finalRows.push({
        __type: 'CAT',
        brand_name: brand.label,
        cat_name: cat.label,
      });
      pushCategoryItems(cat);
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

const ProductStock = ({ user }: any) => {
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

  const [branchId, setBranchId] = useState<number | string | ''>(authUser?.branch_id || '');
  const [categoryId, setCategoryId] = useState<number | string | null>(null);
  // The one product this report may be narrowed to. Empty means every product
  // the Brand/Group/Category boxes let through.
  const [productId, setProductId] = useState<string>('');
  const [selectedProductOption, setSelectedProductOption] = useState<any>(null);
  // Stock Details' Group box, verbatim: same switch, same dropdown, same
  // "All Groups" first entry.
  const needProductGroup = isBranchSettingOn(settings, "need_product_group");
  const productGroupData = useSelector((state: any) => state.productGroup);
  const [groupId, setGroupId] = useState<string>('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [defaultTransactionDate, setDefaultTransactionDate] = useState<Date | null>(null);
  const [brandId, setBrandId] = useState<string | null>(''); // null হতে পারবে

  const printRef = useRef<HTMLDivElement>(null);
  /**
   * The Product the rows on screen were asked for -- read when the answer is
   * drawn, not when the box changes. Picking a different product and not
   * pressing Apply must leave the table alone; filtering the old answer by the
   * new id would blank it and read as "this product has no stock".
   */
  const appliedProduct = useRef<{ id: string; label: string }>({ id: '', label: '' });
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(11);



  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(getCategoryDdl());
    dispatch(fetchBrandDdl());
  }, [dispatch]);

  useEffect(() => {
    if (Array.isArray(categoryData?.ddlData?.data?.category)) {
      setDdlCategory(categoryData.ddlData.data.category || []);
    }
  }, [categoryData]);

  useEffect(() => {
    if (needProductGroup) dispatch(getProductGroupDdl() as any);
  }, [dispatch, needProductGroup]);





  useEffect(() => {
    if (!stock.isLoading && Array.isArray(stock?.data)) {
      // The Product box narrows whatever the load returned, so a selection can
      // never answer with the whole list -- see matchesProduct. It reads the
      // product this answer was ASKED for, held in the ref.
      const { id, label } = appliedProduct.current;
      const visible = id
        ? stock.data.filter((row: any) => matchesProduct(row, id, label))
        : stock.data;
      setTableData(buildBrandGroupCategoryRows(visible));
    } else if (!stock.isLoading) {
      setTableData([]);
    }
  }, [stock]);

  useEffect(() => {
    if (branchDdlData?.protectedData?.data && branchDdlData?.protectedData?.transactionDate) {
      setDropdownData(branchDdlData.protectedData.data);

      const [day, month, year] = branchDdlData.protectedData.transactionDate.split('/');
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

      setDefaultTransactionDate(parsedDate);
      setStartDate(parsedDate);
      setEndDate(parsedDate);

      if (authUser?.branch_id) {
        setBranchId(authUser.branch_id);
      } else {
        // ⚠️ There is no Branch box on this screen any more, so the report
        // follows the login's own branch -- and, for a login that has none, the
        // branch the protected DDL reports as current.
        setBranchId((prev) => prev || branchDdlData.protectedData.data[0]?.id || '');
      }
    }
  }, [branchDdlData?.protectedData, authUser?.branch_id]);

  const handleBrandChange = (selectedOption: any) => {
    setBrandId(selectedOption?.value ?? null); // "" এর বদলে null
  };

  const handleCategoryChange = (selectedOption: any) => {
    setCategoryId(selectedOption?.value ?? null);
  };

  /**
   * The product box: the id is what the report is filtered by, the option is
   * kept so the picked "CODE - NAME" stays in the box between renders.
   */
  const handleProductChange = (selectedOption: any) => {
    setProductId(selectedOption?.value != null ? String(selectedOption.value) : '');
    setSelectedProductOption(selectedOption || null);
  };

  const handleStartDate = (date: Date | null) => setStartDate(date);
  const handleEndDate = (date: Date | null) => setEndDate(date);

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setPerPage(isNaN(value) ? 10 : value);
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setFontSize(isNaN(value) ? 10 : value);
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
      template: { ...template, rowsPerPage: perPage, fontSize },
      data: toProductStockDocumentData({
        // Sentinels and all: the adapter turns the Brand and Category rows into
        // heading rows the paper prints, and drops the Grand Total, which the
        // table foots itself.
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

  const handleActionButtonClick = () => {
    /**
     * ⚠️ This used to `return` on a missing date, which made the Search button
     * a silent no-op: the click did nothing, the previous unfiltered list
     * stayed on screen, and a search looked like it had returned everything.
     * Fall back to the branch's own transaction date -- the value the box
     * starts with -- so the click always means something.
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
        branchId: branchId || null,
        brandId: brandId,           // null পাঠালে ব্যাকএন্ডে সব ব্র্যান্ড আসবে (আশা করা যায়)
        categoryId,
        productId: productId || null,
        groupId: needProductGroup ? groupId || null : null,
        search: search || undefined,
        startDate: startD,
        endDate: endD,
      })
    );

    setTimeout(() => setButtonLoading(false), 800);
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
    setBranchId(authUser?.branch_id || '');
    setBrandId('');
    setCategoryId('');
    setProductId('');
    setSelectedProductOption(null);
    setGroupId('');
    setSearchValue('');
    setPerPage(35);
    setStartDate(defaultTransactionDate);
    setEndDate(defaultTransactionDate);
    setFilterOpen(false);
  };

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) =>
        isHeadingRow(row) || isGrandTotalRow(row) ? '' : row.sl_number,
    },
    {
      key: 'product_name',
      // ⚠️ PLAIN AGAIN since 2026-10-10 (evening): the header had been widened to
      // name the four parts a product line printed, and the owner then took three
      // of those parts back off the line. A header naming what the column no
      // longer holds is worse than the plain one -- see the item row below.
      header: t('uiLabel.Product Name'),
      render: (row: any) => {
        if (isGrandTotalRow(row)) {
          return <div className="font-bold py-1">{t('uiLabel.Grand Total')}</div>;
        }
        if (isBrandRow(row)) {
          return <div className="font-bold py-1">{row.brand_name}</div>;
        }

        // Each heading spells out the whole path down to it: the group prints the
        // brand it hangs from, and the category prints the brand and the group --
        // dropping the group step entirely for an item that has none.
        if (isGroupRow(row)) {
          return <HeadingPath parts={[row.brand_name, row.group_name]} />;
        }

        if (isCatRow(row)) {
          return <HeadingPath parts={[row.brand_name, row.group_name, row.cat_name]} />;
        }
        /**
         * ⚠️ CODE AND NAME, NOTHING ELSE. The chain this line used to spell out
         * (`name ▸ category ▸ group ▸ brand`, asked for on 2026-10-10 and taken
         * back the same day) is already on the headings above it, once per band
         * instead of once per product. The owner's words: only `Akota Metal Bib
         * Cock Round Head L` -- the product, with its code in front where it has
         * one. The headings keep the chain; this line does not repeat it.
         *
         * ⚠️ `HeadingPath` STAYS even for a single part, because it is what sets
         * the row's line-height and no-wrap; a bare `<span>` here would sit a
         * pixel off every heading above it.
         */
        return (
          <HeadingPath
            className="font-normal"
            parts={[
              // The code in front of the name, and only the name where there is
              // no code -- a lone dash reads as a product with a missing name.
              row.code ? `${row.code} - ${row.product_name}` : row.product_name,
            ]}
          />
        );
      },
    },

    {
      key: 'unit',
      header: t('uiLabel.Unit'),
      render: (row: any)=>{
          
          return <div className="py-1">{row.unit}</div>;
          
      }
    },

    {
      key: 'opening',
      header: t('uiLabel.Opening'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) =>
        isHeadingRow(row) ? (
          ''
        ) : isGrandTotalRow(row) ? (
          <p className="font-bold">
            {thousandSeparator(Math.floor(row.opening || 0))}
          </p>
        ) : row.opening ? (
          <p
            className={
              Math.floor(Number(row.opening) || 0) < 0
                ? 'font-semibold text-orange-700 dark:text-orange-300'
                : undefined
            }
          >
            {thousandSeparator(Math.floor(row.opening || 0))}
            {/* <span className="text-sm"> ({row.unit})</span> */}
          </p>
        ) : (
          '-'
        ),
    },
    {
      key: 'stock_in',
      header: t('uiLabel.Stock In'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) =>
        isHeadingRow(row) ? (
          ''
        ) : isGrandTotalRow(row) ? (
          <span className="text-sm font-bold">
            {thousandSeparator(Math.floor(row.stock_in || 0))}
          </span>
        ) : row.stock_in ? (
          <span className="text-sm">
            {thousandSeparator(Math.floor(row.stock_in))} 
          </span>
        ) : (
          '-'
        ),
    },
    {
      key: 'stock_out',
      header: t('uiLabel.Stock Out'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) =>
        isHeadingRow(row) ? (
          ''
        ) : isGrandTotalRow(row) ? (
          <span className="text-sm font-bold">
            {thousandSeparator(Math.floor(row.stock_out || 0))}
          </span>
        ) : row.stock_out ? (
          <span className="text-sm">
            {thousandSeparator(Math.floor(row.stock_out))} 
          </span>
        ) : (
          '-'
        ),
    },
    {
      key: 'balance',
      header: t('uiLabel.Balance'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) =>
        isHeadingRow(row) ? (
          ''
        ) : isGrandTotalRow(row) ? (
          <span className="text-sm font-bold">
            {thousandSeparator(Math.floor(row.balance || 0))}
          </span>
        ) : Math.floor(row.balance || 0) ? (
          <span
            className={`text-sm ${Math.floor(Number(row.balance) || 0) < 0
                ? 'font-semibold text-orange-700 dark:text-orange-300'
                : ''
              }`}
          >
            {thousandSeparator(Math.floor(row.balance))} 
          </span>
        ) : (
          '-'
        ),
    },
  ];

  const brandOptions = [{ id: '', name: 'All Brand' }, ...(brand?.brandDdl?.data || [])];
  const categoryOptions = [{ id: '', name: 'All Categories' }, ...(ddlCategory || [])];
  const groupOptions = [
    { id: '', name: 'All Groups' },
    ...(Array.isArray(productGroupData?.ddlData?.data) ? productGroupData.ddlData.data : []),
  ];
  const selectedBrandName = useMemo(() => {
    const found = brandOptions.find((item: any) => String(item.id) === String(brandId ?? ''));
    return found?.name || '';
  }, [brandId, brandOptions]);
  const selectedCategoryName = useMemo(() => {
    const found = categoryOptions.find((item: any) => String(item.id) === String(categoryId ?? ''));
    return found?.name || '';
  }, [categoryId, categoryOptions]);

  return (
    <div className="">
      <HelmetTitle title={t('tabLabel.Product Stock')} />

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
                        label=""
                        value={perPage.toString()}
                        onChange={handlePerPageChange}
                        type="text"
                        className="w-20! text-sm "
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
                        className="w-full text-sm "
                        categoryDdl={brandOptions}
                        value={brandId}
                      />
                    ) : (
                      <FieldLoading />
                    )}
                  </div>

                  {/* Group sits between Brand and Category: the order the branch
                      files products in, and the order Stock Details draws them.
                      Hidden where the branch does not file products under groups
                      at all. */}
                  {needProductGroup ? (
                    <div className={cell(FILTER_CELL)}>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Group')}</label>
                      {productGroupData.loaded ? (
                        <CategoryDropdown
                          onChange={(opt: any) => setGroupId(String(opt?.value ?? ''))}
                          className="w-full text-sm"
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
                        className="w-full text-sm"
                        categoryDdl={categoryOptions}
                        placeholder={t('uiLabel.All Categories')}
                        value={categoryId}
                      />
                    ) : (
                      <FieldLoading />
                    )}
                  </div>

                  {/* Product, immediately right of Category: the last and the
                      narrowest filter -- one product out of everything the
                      three boxes above it let through.

                      ⚠️ THE SAME CELL AS THE THREE ABOVE IT. It used to be given
                      a wider box of its own, which made the Category/Product
                      row end further right than the Brand/Group row on every
                      screen narrow enough for two cells a line. One width for
                      all four keeps the columns square. */}
                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Product')}</label>
                    <ProductDropdown
                      onSelect={handleProductChange}
                      className="w-full text-sm"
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
                      id="productStockSearch"
                      label={t('uiLabel.Search')}
                      placeholder={t('reportUiB.searchProductNameOrCode')}
                      search={search}
                      setSearchValue={setSearchValue}
                      className="w-full text-sm"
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
                      className="w-full text-sm "
                      selectedDate={startDate}
                      setSelectedDate={setStartDate}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
                    <InputDatePicker
                      setCurrentDate={handleEndDate}
                      className="w-full text-sm "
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
                        label={t('uiLabel.Rows')}
                        value={perPage.toString()}
                        onChange={handlePerPageChange}
                        type="text"
                        className="w-16! text-sm text-center sm:w-20!"
                      />
                      <PrintFontInput
                        label={t('uiLabel.Font')}
                        value={fontSize.toString()}
                        onChange={handleFontSizeChange}
                        type="text"
                        className="w-16! text-sm text-center sm:w-20!"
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
                      <PrintButton onClick={handlePrint} label="" />
                    )}
                  </div>

                  {/* ⚠️ Rows/Font/Print are drawn above, in the row's own order
                      (Rows, Font, then the Apply/Reset/Print group), so there is
                      nothing left to place here. */}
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
                label={t('uiLabel.Rows')}
                value={perPage.toString()}
                onChange={handlePerPageChange}
                type="text"
                className="w-16! text-sm text-center sm:w-20!"
              />
              <PrintFontInput
                label={t('uiLabel.Font')}
                value={fontSize.toString()}
                onChange={handleFontSizeChange}
                type="text"
                className="w-16! text-sm text-center sm:w-20!"
              />
              <PrintButton onClick={handlePrint} label="" />
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        {/* ⚠️ Only the *first* load replaces the table with a spinner. Later
            requests keep the previous table on screen -- a slim loader sits
            above it -- so Apply swaps one answer for the next instead of
            blanking the page in between. The slice no longer empties `data` on
            pending for the same reason. */}
        {stock.isLoading && !tableData?.length ? (
          <div className="flex justify-center py-10">
            <Loader />
          </div>
        ) : (
          <>
            <Table
              columns={columns}
              data={tableData || []}
              rowClassName={(row: any) => (isHeadingRow(row) || isGrandTotalRow(row) ? '' : Math.floor(Number(row.balance) || 0) < 0 ? 'bg-red-50 dark:bg-red-500/30' : '')}
            />
          </>
        )}

        {/* Print hidden content */}
        <div className="hidden">
          <StockBookPrint
            ref={printRef}
            rows={(tableData || []).filter((r: any) => !isHeadingRow(r) && !isGrandTotalRow(r))}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('tabLabel.Product Stock')}
            rowsPerPage={perPage}
            fontSize={fontSize}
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

export default ProductStock;
