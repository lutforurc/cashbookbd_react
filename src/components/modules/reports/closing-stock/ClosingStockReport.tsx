import { CARD, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import LogoLoader from '../../../../common/Loader/LogoLoader';
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from "react-to-print";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import i18n from "../../../../i18n";
import { FiArrowRight, FiCheckSquare, FiFilter, FiRotateCcw } from "react-icons/fi";

import { Button, ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import InputDatePicker from "../../../utils/fields/DatePicker";
import SearchInput from "../../../utils/fields/SearchInput";
import ProductDropdown from "../../../utils/utils-functions/ProductDropdown";
import CategoryDropdown from "../../../utils/utils-functions/CategoryDropdown";
import FieldLoading from "../../../utils/components/FieldLoading";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { getCategoryDdl } from "../../category/categorySlice";
import { fetchBrandDdl } from "../../product/brand/brandSlice";
import { getProductGroupDdl } from "../../productgroup/productGroupSlice";
import { API_REPORT_CLOSING_STOCK_URL } from "../../../services/apiRoutes";
import httpService from "../../../services/httpService";
import ItemDetailsPrint from "../profit-loss/ItemDetailsPrint";
import { isBranchSettingOn, isUserFeatureEnabled } from "../../../utils/userFeatureSettings";
import { API_PRINT_TEMPLATE_URL } from "../../../services/apiRoutes";
import { usePrintBranch } from "../../../utils/utils-functions/printBranch";
import DocumentPrint from "../../../utils/print-designer/DocumentPrint";
import type { DocumentData } from "../../../utils/print-designer/DocumentPrint";
import { normalizeTemplate } from "../../../utils/print-designer/printTemplate";
import type { PrintTemplate } from "../../../utils/print-designer/printTemplate";
import { toStockDetailsDocumentData } from "./stockDetailsDocumentData";
import { summariseStockGroup } from "./groupSummary";
import type { StockGroupRow } from "./groupSummary";

type StockRow = Record<string, any>;

/**
 * One line of the table, in the order it is drawn.
 *
 * ⚠️ FLAT, NOT NESTED, the same shape Product Stock's `buildBrandGroupCategoryRows`
 * returns and for the same reason: every heading has to know what it is worth
 * before it is drawn, and a three-deep tree has to be walked three times to find
 * that out. Here each line already carries the whole path above it.
 */
type RenderRow =
  | { __type: "BRAND"; brand: string }
  | { __type: "GROUP"; brand: string; group: string }
  | { __type: "CAT"; brand: string; group: string; category: string }
  | { __type: "ITEM"; row: StockRow; sl: number }
  // A group's one summary row, drawn directly under its product rows: the
  // group's total Stock Qty, its average rate (value over quantity) and the
  // group's total value together, as "{group} Total Tk.". Per product group in
  // the banded shape and per category in the flat one, so it is there whichever
  // shape the branch's `stock_report_type` asks for.
  | { __type: "SUMMARY"; label: string; qty: number; value: number; avgRate: number }
  | { __type: "BAND_TOTAL"; label: string; total: number };

/**
 * Every cell is boxed, as the printed stocktake is.
 *
 * A row of six figures with nothing between the columns is read by holding a
 * finger against the screen; the ruling is what lets the eye come back down a
 * column of rates and land in the right place. Named once so the band, the
 * lines and the group total cannot end up ruled differently.
 */
const CELL = "border border-[rgb(var(--c-border))]";

const toNum = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const fmt = (value: any) => thousandSeparator(Math.round(toNum(value)));

// Keep brand and category names separate, including when one is missing.
const firstName = (...values: any[]) =>
  values.map((value) => String(value ?? "").trim()).find(Boolean);

const rowCategory = (row: StockRow) =>
  firstName(row?.category, row?.category_name, row?.cat_name) || i18n.t("reportUiA.closingStock.uncategorized");

const rowBrand = (row: StockRow) =>
  firstName(row?.brand, row?.brand_name, row?.__brandKey) || i18n.t("uiLabel.Others");

/**
 * ⚠️ NO "Ungrouped" BUCKET, exactly as Product Stock reads it: an item with no
 * group has no Group level at all, and its category hangs straight off the brand
 * (`GREE → Split` becomes `GREE → Air Conditioner`). An empty string is what
 * says so; the heading draws the parts it has and drops the blank step.
 */
const rowGroup = (row: StockRow) => firstName(row?.group, row?.group_name);

const rowProduct = (row: StockRow) => String(row?.product_name ?? row?.name ?? "-");
const rowCode = (row: StockRow) => String(row?.code ?? "").trim();
const rowUnit = (row: StockRow) => String(row?.unit ?? row?.unit_name ?? "Nos");
const rowQty = (row: StockRow) => row?.stock ?? row?.qty ?? row?.product_in ?? 0;
const rowRate = (row: StockRow) => row?.rate ?? row?.avg_rate ?? 0;
const rowTotal = (row: StockRow) => {
  const direct = row?.total_stock ?? row?.total ?? row?.amount;
  if (direct !== undefined && direct !== null && direct !== "") return toNum(direct);
  return toNum(rowQty(row)) * toNum(rowRate(row));
};

/**
 * Does a row belong to the product the Product box picked?
 *
 * ⚠️ THE BOX IS A STRICT NARROWING, NOT A HINT: one picked product answers with
 * that product's rows and nothing else. The id decides whenever the row carries
 * one. The closing-stock answer is a stocktake of every product on the branch
 * and may arrive without ids, so the picked option's own label (the product
 * name) is the fallback -- without it a selection would answer with the whole
 * branch, which is the misreading the box exists to prevent.
 */
const matchesProduct = (row: StockRow, productId: string, productLabel: string) => {
  if (!productId) return true;

  const id = row?.product_id ?? row?.productId ?? row?.item_id;
  if (id !== null && id !== undefined && String(id) !== "") {
    return String(id) === String(productId);
  }

  const label = String(productLabel ?? "").trim();
  return !!label && rowProduct(row).trim() === label;
};

/**
 * A heading's path, drawn as `A → B → C`. The same component, word for word, as
 * Product Stock's `HeadingPath` -- and the same ten lines again on the paper.
 *
 * ⚠️ EMPTY PARTS ARE DROPPED, so an item with no group reads `Brand → Category`
 * rather than carrying a blank step where a group's name would be, and a branch
 * that lists stock straight by category reads a one-part path, which is just the
 * category's name.
 *
 * ⚠️ `className` IS HOW A PRODUCT ROW WEARS THE SAME CHAIN WITHOUT THE HEADING'S
 * WEIGHT -- the steps, the arrow and the spacing stay identical.
 */
const HeadingPath = ({
  parts,
  className = "font-semibold",
}: {
  parts: any[];
  className?: string;
}) => {
  const shown = parts.map((part) => String(part ?? "").trim()).filter(Boolean);

  return (
    <div className={`inline-flex items-center gap-1 whitespace-nowrap py-1 ${className}`}>
      {shown.map((part, index) => (
        <Fragment key={`${index}-${part}`}>
          {index > 0 && (
            <FiArrowRight className="shrink-0 text-gray-900 dark:text-gray-100" />
          )}
          <span>{part}</span>
        </Fragment>
      ))}
    </div>
  );
};

const normalizeRows = (payload: any): StockRow[] => {
  const flattenMap = (data: any): StockRow[] => {
    if (!data || typeof data !== "object" || Array.isArray(data)) return [];

    const rows: StockRow[] = [];
    Object.entries(data).forEach(([brand, value]) => {
      if (!Array.isArray(value)) return;
      value.forEach((row) => rows.push({ ...(row || {}), __brandKey: brand }));
    });
    return rows;
  };

  const candidates = [
    payload,
    payload?.data,
    payload?.data?.data,
    payload?.data?.data?.data,
    payload?.items,
    payload?.rows,
  ];

  for (const data of candidates) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.rows)) return data.rows;
    if (Array.isArray(data?.data)) return data.data;

    const mapped = flattenMap(data);
    if (mapped.length) return mapped;
  }

  return [];
};

/**
 * The filter bar is one wrapping flex row, control for control Product Stock's.
 *
 * The basis decides how many share a line: a whole one per line on a phone, two
 * from 360px, three on a tablet, and a steady ~190px once the sidebar is back.
 *
 * ⚠️ THE `max-w` IS THE CELL'S OWN SHARE OF THE LINE, never a fixed number of
 * pixels. A cell grows into whatever room its line has, but only as far as one
 * column -- `50% - half a gap` on two-a-line, `33.33% - a gap` on three,
 * `25% - a gap` on four. So a line of n cells adds up to the container's width
 * exactly, and no box can ever be the odd one out.
 *
 * That cap is the whole fix for 604-639px. At that width two cells a line are
 * ≈289px each and the old cap was a flat 280px, so Brand/Group stopped 15px
 * short of the right edge while Product -- whose old cap was wider -- ran to it.
 * The two rows ended on different edges. Given a share instead of a pixel
 * count, every box is the same width and every row ends where the next one does.
 *
 * It also stops the opposite fault: with no cap at all a lone filter on the last
 * line (End Date, usually) swelled to the full width of the screen.
 *
 * ⚠️ Written out, not composed at runtime: Tailwind reads this file as text, and
 * a class built from pieces would never be emitted.
 */
const FILTER_CELL =
  "min-w-0 grow basis-full min-[360px]:basis-[calc(50%-0.375rem)] min-[360px]:max-w-[calc(50%-0.375rem)] sm:basis-[calc(33.333%-0.5rem)] sm:max-w-[calc(33.333%-0.5rem)] lg:basis-[190px] lg:max-w-[calc(25%-0.5625rem)]";

/**
 * Start and End Date as one cell, two filter cells wide, so a full line never
 * leaves Start at its end and End at the start of the next.
 */
const PAIR_CELL =
  "flex min-w-0 grow basis-full gap-3 sm:basis-[calc(66.666%-0.25rem)] sm:max-w-[calc(66.666%-0.25rem)] lg:basis-[392px] lg:max-w-none [&>*]:min-w-0 [&>*]:flex-1";

/**
 * Search is the one box that reads as a sentence: it takes the whole line on a
 * phone. Above 360px it is the same size as the filters beside it, so the row
 * it lands on is square with the ones above.
 */
const SEARCH_CELL =
  "min-w-0 grow basis-full sm:basis-[calc(33.333%-0.5rem)] sm:max-w-[calc(33.333%-0.5rem)] lg:basis-[190px] lg:max-w-[calc(25%-0.5625rem)]";

/** Rows and Font stay as narrow as their boxes: they are settings, not filters. */
const COMPACT_CELL = "shrink-0";

/**
 * A cell inside the funnel.
 *
 * ⚠️ THE LINE MATHS MUST NOT APPLY THERE. The funnel stacks its controls with
 * `space-y-3`, one per line in a ~320px panel -- so a `max-w` of a quarter of
 * the line, which is measured against that panel, would squeeze every field to
 * about 60px. Stacked, a cell simply takes the panel's width.
 */
const PANEL_CELL = "min-w-0 w-full";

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
  "flex min-w-0 grow flex-wrap items-end justify-end gap-2 sm:ml-auto sm:grow-0";

const ClosingStockReport = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const groupByBrand = isBranchSettingOn(settings, "stock_report_type");
  // The Group filter appears only where the branch files products under
  // groups at all -- the same switch that puts the box on the product form.
  const needProductGroup = isBranchSettingOn(settings, "need_product_group");
  // The funnel, exactly as Product Stock reads it: where the branch keeps its
  // filters behind the funnel, this screen does the same.
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, "use_filter_parameter");

  /**
   * A filter cell: its share of the row normally, the panel's width inside the
   * funnel -- see PANEL_CELL for why the two cannot be the same class.
   */
  const cell = (rowCell: string) => (useFilterMenuEnabled ? PANEL_CELL : rowCell);
  const authUser = user?.user ?? user;

  const categoryData = useSelector((state: any) => state.category);
  const brandData = useSelector((state: any) => state.brand);
  const productGroupData = useSelector((state: any) => state.productGroup);

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | string | null>(
    authUser?.branch_id ?? settings?.data?.branch?.id ?? null,
  );
  const [brandId, setBrandId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [groupId, setGroupId] = useState<string>("");
  // The one product the stocktake may be narrowed to. Empty means every product
  // the Brand/Group/Category boxes let through.
  const [productId, setProductId] = useState<string>("");
  const [selectedProductOption, setSelectedProductOption] = useState<any>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [defaultTransactionDate, setDefaultTransactionDate] = useState<Date | null>(null);
  const [rows, setRows] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [perPage, setPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(12);
  const [filterOpen, setFilterOpen] = useState(false);

  /**
   * ⚠️ TWO boxes, not one. `search` is what is being typed and `appliedSearch`
   * is what the report is drawn through -- the same pair Product Stock keeps,
   * and for the same reason: a row list that re-filters on every keystroke
   * moves under the eye while somebody is still naming what they want.
   */
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  /**
   * The Product the rows on screen were asked for -- the same pair as the
   * search box, and for the same reason: picking a different product without
   * pressing Apply must leave the table alone. Filtering the loaded answer by
   * the new id would blank it and read as "this product has no stock".
   */
  const [appliedProduct, setAppliedProduct] = useState<{ id: string; label: string }>({
    id: "",
    label: "",
  });

  const printRef = useRef<HTMLDivElement>(null);

  // Bumped on every Apply. A slower earlier request that lands after a newer
  // one must not overwrite the newer rows or clear its spinner.
  const loadSeq = useRef(0);

  /**
   * ⚠️ One request at a time. `apiClosingStockItems()` REBUILDS the branch's
   * closing-stock table before it answers, so a second Apply fired while the
   * first is still running is not a cheap duplicate -- it is a second full
   * stocktake, and the two answers can land out of order.
   *
   * A ref and not `loading`: two presses inside one React batch both read the
   * state as it was before the re-render, so the state alone lets the pair
   * through -- exactly the case the guard is here for.
   */
  const busy = useRef(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(getCategoryDdl() as any);
    dispatch(fetchBrandDdl() as any);
  }, [dispatch]);

  useEffect(() => {
    if (needProductGroup) dispatch(getProductGroupDdl() as any);
  }, [dispatch, needProductGroup]);

  // "All …" first, so the list opens on it and nothing is filtered until asked.
  const brandOptions = [{ id: "", name: t("uiLabel.All Brands") }, ...(brandData?.brandDdl?.data || [])];
  const categoryOptions = [
    { id: "", name: t("uiLabel.All Categories") },
    ...(Array.isArray(categoryData?.ddlData?.data?.category) ? categoryData.ddlData.data.category : []),
  ];
  const groupOptions = [
    { id: "", name: t("uiLabel.All Groups") },
    ...(Array.isArray(productGroupData?.ddlData?.data) ? productGroupData.ddlData.data : []),
  ];

  useEffect(() => {
    if (branchDdlData?.protectedData?.data && branchDdlData?.protectedData?.transactionDate) {
      setDropdownData(branchDdlData.protectedData.data);

      const [day, month, year] = branchDdlData.protectedData.transactionDate.split("/");
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

      setDefaultTransactionDate(parsedDate);
      setStartDate(parsedDate);
      setEndDate(parsedDate);
      if (authUser?.branch_id) setBranchId(authUser.branch_id);
    }
  }, [branchDdlData?.protectedData, authUser?.branch_id]);

  /**
   * The rows the report is drawn and printed through.
   *
   * ⚠️ FILTERED HERE, in the browser, over everything the load returned --
   * not asked of the server. `apiClosingStockItems()` REBUILDS the branch's
   * closing-stock table before it answers, so a search that went back to the
   * server would re-run that whole calculation to hide a few rows; and this
   * screen draws every row it has, so what is in memory already is the
   * complete filtered set rather than one page of it.
   *
   * ⚠️ CODE *and* NAME. The paper on this screen prints "CODE - NAME", so a
   * code read off a bill has to find its row; matching the name alone left
   * DSWG-323A answering with nothing. Product Stock's server search was widened
   * the same way (`ReportsController::productStockData`), so the two screens
   * still agree on what the one Search box means.
   */
  const visibleRows = useMemo(() => {
    // The Product box narrows first, and strictly: everything below -- the
    // category/group totals, the Grand Total, the paper -- then counts only the
    // picked product's lines. It reads the APPLIED product, so choosing another
    // one changes nothing until Apply asks for it.
    const narrowed = appliedProduct.id
      ? rows.filter((row) => matchesProduct(row, appliedProduct.id, appliedProduct.label))
      : rows;

    const needle = appliedSearch.trim().toLowerCase();
    if (!needle) return narrowed;

    return narrowed.filter(
      (row) =>
        rowProduct(row).toLowerCase().includes(needle) ||
        rowCode(row).toLowerCase().includes(needle),
    );
  }, [rows, appliedSearch, appliedProduct]);

  /**
   * The lines the table is drawn from, in the order they are drawn.
   *
   * ⚠️ TWO SHAPES, AND THE BRANCH SETTING PICKS. `stock_report_type` on means
   * Brand → Group → Category, which is the report Product Stock draws; off means
   * the flat list by category that ProductStockNormal draws. The same split, off
   * the same switch, as Product Stock's own two screens.
   */
  const renderRows = useMemo<RenderRow[]>(() => {
    const byName = (a: any, b: any) => String(a ?? "").localeCompare(String(b ?? ""));
    const out: RenderRow[] = [];

    const emitItems = (items: StockRow[]) => {
      items.forEach((row, index) => out.push({ __type: "ITEM", row, sl: index + 1 }));
      return items.reduce((sum, row) => sum + rowTotal(row), 0);
    };

    // Off: one heading per category, over every brand's rows filed under it.
    if (!groupByBrand) {
      const cats = new Map<string, StockRow[]>();

      [...visibleRows]
        .sort(
          (a, b) =>
            byName(rowCategory(a), rowCategory(b)) || byName(rowProduct(a), rowProduct(b)),
        )
        .forEach((row) => {
          const key = rowCategory(row);
          if (!cats.has(key)) cats.set(key, []);
          cats.get(key)!.push(row);
        });

      cats.forEach((items, category) => {
        out.push({ __type: "CAT", brand: "", group: "", category });

        // The flat shape's band is the category. It gets ONE summary row -- the
        // quantity, the average rate and the value together -- so there is no
        // separate band-total line under it to double the figures.
        const catRows: StockGroupRow[] = items.map((row) => ({
          qty: toNum(rowQty(row)),
          value: rowTotal(row),
        }));
        emitItems(items);

        out.push({
          __type: "SUMMARY",
          label: t("reportUiA.closingStock.groupTotalTk", { name: category }),
          ...summariseStockGroup(catRows),
        });
      });

      return out;
    }

    // On: Brand -> Group -> Category, with the categories of the items that have
    // no group hanging straight off their brand -- see the note on rowGroup.
    type CatBucket = { category: string; items: StockRow[] };
    type BrandBucket = {
      brand: string;
      groups: Map<string, { group: string; cats: Map<string, CatBucket> }>;
      ungrouped: Map<string, CatBucket>;
    };

    const brands = new Map<string, BrandBucket>();

    [...visibleRows]
      .sort(
        (a, b) =>
          byName(rowBrand(a), rowBrand(b)) ||
          byName(rowGroup(a), rowGroup(b)) ||
          byName(rowCategory(a), rowCategory(b)) ||
          byName(rowProduct(a), rowProduct(b)),
      )
      .forEach((row) => {
        const brandKey = rowBrand(row);
        if (!brands.has(brandKey)) {
          brands.set(brandKey, { brand: brandKey, groups: new Map(), ungrouped: new Map() });
        }
        const brand = brands.get(brandKey)!;
        const catKey = rowCategory(row);
        const groupLabel = rowGroup(row);

        if (!groupLabel) {
          if (!brand.ungrouped.has(catKey)) {
            brand.ungrouped.set(catKey, { category: catKey, items: [] });
          }
          brand.ungrouped.get(catKey)!.items.push(row);
          return;
        }

        if (!brand.groups.has(groupLabel)) {
          brand.groups.set(groupLabel, { group: groupLabel, cats: new Map() });
        }
        const group = brand.groups.get(groupLabel)!;

        if (!group.cats.has(catKey)) {
          group.cats.set(catKey, { category: catKey, items: [] });
        }
        group.cats.get(catKey)!.items.push(row);
      });

    const emitCategory = (brand: string, group: string, cat: CatBucket) => {
      out.push({ __type: "CAT", brand, group, category: cat.category });
      return emitItems(cat.items);
    };

    brands.forEach((brand) => {
      out.push({ __type: "BRAND", brand: brand.brand });

      let brandTotal = 0;
      brand.groups.forEach((group) => {
        out.push({ __type: "GROUP", brand: brand.brand, group: group.group });

        // The group's own figures, gathered from the same rows it emits: its
        // total quantity and its quantity-weighted average rate. See
        // groupSummary.ts for the formula.
        const groupRows: StockGroupRow[] = [];

        group.cats.forEach((cat) => {
          cat.items.forEach((row) => {
            groupRows.push({ qty: toNum(rowQty(row)), value: rowTotal(row) });
          });
          brandTotal += emitCategory(brand.brand, group.group, cat);
        });

        // Immediately below the group's product rows: one row naming the group
        // and carrying its quantity, average rate and value together.
        out.push({
          __type: "SUMMARY",
          label: t("reportUiA.closingStock.groupTotalTk", { name: group.group }),
          ...summariseStockGroup(groupRows),
        });
      });
      brand.ungrouped.forEach((cat) => {
        brandTotal += emitCategory(brand.brand, "", cat);
      });

      out.push({ __type: "BAND_TOTAL", label: brand.brand, total: brandTotal });
    });

    return out;
  }, [visibleRows, groupByBrand, t]);

  const grandTotal = useMemo(
    () =>
      renderRows.reduce(
        (sum, line) => (line.__type === "ITEM" ? sum + rowTotal(line.row) : sum),
        0,
      ),
    [renderRows],
  );

  // The same, in quantity: every product row the filters let through, and only
  // those -- a SUMMARY row is skipped so the group totals are not counted a
  // second time on top of the rows they already sum.
  const grandQty = useMemo(
    () =>
      renderRows.reduce(
        (sum, line) => (line.__type === "ITEM" ? sum + toNum(rowQty(line.row)) : sum),
        0,
      ),
    [renderRows],
  );

  /**
   * ⚠️ SIX, ALWAYS. The separate Code column is gone: the code rides in front of
   * the product's name, exactly as it does on Product Stock, so the second column
   * was printing a string the product cell already carried. Every colSpan below
   * counts off this one number, so no heading can end up a column wider than the
   * lines beneath it.
   */
  const columnCount = 6;

  const handleLoad = async () => {
    // A second Apply while the first is still out is dropped, not queued.
    if (busy.current) return;

    /**
     * ⚠️ There is no Branch box on this screen any more, so the stocktake is
     * the login's own branch -- or the one the settings call reports as the
     * current branch, for a login that is not tied to one.
     */
    const effectiveBranchId = branchId ?? settings?.data?.branch?.id ?? null;

    if (!effectiveBranchId) {
      toast.error(t("reportUiA.closingStock.branchNotFound"));
      return;
    }
    if (!startDate || !endDate) {
      toast.error(t("reportUiA.closingStock.datesRequired"));
      return;
    }

    const startD = dayjs(startDate).format("YYYY-MM-DD");
    const endD = dayjs(endDate).format("YYYY-MM-DD");

    /**
     * ⚠️ Apply hands over whatever is in the Search box too.
     *
     * The whole reason this screen kept two states was so the report would not
     * re-filter on every keystroke -- Apply is the deliberate submit, so it has
     * to take the box with it. Left as it was, typing a code and pressing Apply
     * (which is how anybody loads a date range) reloaded the whole stocktake and
     * filtered nothing: a search that answered with every unrelated product on
     * the branch. Product Stock has always read the box on both its buttons;
     * this is the same rule, not a new one.
     */
    setAppliedSearch(search);
    setAppliedProduct({ id: productId, label: selectedProductOption?.label || "" });

    // This request's ticket. Only the newest ticket is allowed to write.
    const seq = ++loadSeq.current;
    busy.current = true;

    setLoading(true);

    try {
      const response = await httpService.post(API_REPORT_CLOSING_STOCK_URL, {
        branch_id: effectiveBranchId,
        startdate: startD,
        enddate: endD,
        start_date: startD,
        end_date: endD,
        brand_id: brandId || null,
        category_id: categoryId || null,
        group_id: needProductGroup ? groupId || null : null,
        product_id: productId || null,
      });

      if (seq !== loadSeq.current) return;

      const nextRows = normalizeRows(response.data);
      setRows(nextRows);
      if (!nextRows.length) toast.error(response.data?.message || t("reportUiA.closingStock.noStockItems"));
    } catch (err: any) {
      if (seq !== loadSeq.current) return;

      /**
       * ⚠️ The rows on screen STAY. Emptying them here is what the reader
       * actually sees when a request fails: the stocktake they were reading
       * collapses to "No data found" and the reason for it is a sentence in the
       * corner. A failed refresh is a failed refresh -- the last good answer is
       * still the last good answer, and the old numbers are one Apply away from
       * being replaced.
       */
      toast.error(err?.response?.data?.message || err?.message || t("reportUiA.closingStock.loadFailed"));
    } finally {
      // A stale request must not clear the spinner the newest one is showing,
      // nor hand the lock to a request that is not the one holding it.
      if (seq === loadSeq.current) {
        setLoading(false);
        busy.current = false;
      }
    }
  };

  const handleReset = () => {
    // ⚠️ Not just the rows: a request still out would land on a cleared screen
    // and put its own rows back. The ticket moves on so its answer is dropped.
    loadSeq.current += 1;
    busy.current = false;
    setLoading(false);

    setRows([]);
    setStartDate(defaultTransactionDate);
    setEndDate(defaultTransactionDate);
    setPerPage(0);
    setFontSize(12);
    setBrandId("");
    setCategoryId("");
    setProductId("");
    setSelectedProductOption(null);
    setGroupId("");
    setSearch("");
    setAppliedSearch("");
    setAppliedProduct({ id: "", label: "" });
    if (authUser?.branch_id) setBranchId(authUser.branch_id);
  };

  /**
   * The product box: the id is what the stocktake is filtered by, the option is
   * kept so the picked "CODE - NAME" stays in the box between renders.
   */
  const handleProductChange = (selectedOption: any) => {
    setProductId(selectedOption?.value != null ? String(selectedOption.value) : "");
    setSelectedProductOption(selectedOption || null);
  };

  /**
   * The box's Enter key comes through here.
   *
   * ⚠️ With nothing loaded there is nothing to filter, so the press has to
   * LOAD. Left as a pure filter it answered a screen nobody had Run yet with
   * the same "No data found" that was already standing there -- the box read as
   * dead on the one state every reader meets first. Loaded, it stays what it
   * was: a filter over rows already in hand, with no request behind it.
   *
   * `handleLoad` applies the box itself, so the two paths cannot disagree about
   * what the needle is.
   */
  const submitSearch = () => {
    if (!rows.length) {
      handleLoad();
      return;
    }
    setAppliedSearch(search);
  };

  /**
   * Enter in the search box submits it.
   *
   * ⚠️ Guarded on the target being the box itself. The handler sits on the
   * group so it catches the key from the input it wraps, but a Search button
   * inside that group fires its own click on Enter -- unguarded, one press
   * would submit twice.
   */
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    submitSearch();
  };

  // The sheet this screen printed before there was a designer to print it from,
  // and still the one it prints unless the branch has saved a layout -- see
  // handlePrint below.
  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t("uiLabel.Closing Stock Details"),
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
    documentTitle: t("uiLabel.Closing Stock Details"),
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
   * The filter names are passed only where a filter is actually set: all three
   * dropdowns open on an "All …" entry, and a heading reading "All Brand" says
   * nothing the absence of a heading does not.
   */
  const handlePrint = async () => {
    if (!visibleRows.length) {
      printBespoke();
      return;
    }

    let layout: any = null;

    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/stock_details`, {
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

    const template = normalizeTemplate(layout, "stock_details");
    const nameOf = (options: any[], id: string) =>
      id ? options.find((item: any) => String(item?.id) === String(id))?.name ?? "" : "";

    setStockDoc({
      template: { ...template, rowsPerPage: perPage, fontSize },
      data: toStockDetailsDocumentData({
        // The rows on screen, so the paper carries what the search narrowed to
        // rather than a full list nobody is looking at any more.
        rows: visibleRows,
        startDate,
        endDate,
        brandName: nameOf(brandOptions, brandId),
        categoryName: nameOf(categoryOptions, categoryId),
        groupName: nameOf(groupOptions, groupId),
        branch: printBranch,
        branchName: dropdownData.find(
          (entry: any) => String(entry?.id) === String(branchId),
        )?.name,
      }),
    });
  };

  return (
    <div className="">
      <HelmetTitle title={t("tabLabel.Stock Details")} />

      {/* ⚠️ THIS IS PRODUCT STOCK'S TOOLBAR, CONTROL FOR CONTROL. Same wrapping
          flex row, same cell widths, same order -- Brand, Group, Category,
          Product, Search, the two dates, then Rows, Font and the
          Apply/Reset/Print group. Nothing keeps a fixed width any more, so no
          control is left hanging short of the right edge: the cells grow to
          fill the line they land on, which is what makes the bar full width. */}
      <div className="px-0 py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className={useFilterMenuEnabled ? "relative shrink-0" : "w-full"}>
            {useFilterMenuEnabled && (
              <Button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                className={buttonClass(filterOpen ? 'default' : 'outline', 'w-10 rounded text-sm')}
                title={t("uiLabel.Open filters")}
                aria-label={t("uiLabel.Open filters")}
              >
                <FiFilter size={16} />
              </Button>
            )}

            {(useFilterMenuEnabled ? filterOpen : true) && (
              <div
                className={
                  useFilterMenuEnabled
                    ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,320px)] rounded-md ${CARD} p-4 shadow-2xl`
                    : "w-full"
                }
              >
                {/* One wrapping flex row for every control, in reading order:
                    Brand, Group, Category, Product, Search, the two dates, then
                    Rows, Font and the Apply/Reset/Print group. Nothing is
                    forced onto a fixed column count, so no control is squeezed
                    and no track is left empty. */}
                <div
                  className={
                    useFilterMenuEnabled ? "space-y-3" : "flex flex-wrap items-end gap-3"
                  }
                >
                  {useFilterMenuEnabled && (
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.Show Rows")}</label>
                      <PrintRowsInput
                        id="stockDetailsRows"
                        name="stockDetailsRows"
                        label=""
                        value={perPage.toString()}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPerPage(Number(e.target.value) || 0)}
                        type="text"
                        className="w-20! text-sm"
                      />
                    </div>
                  )}

                  {/* ⚠️ THE THREE GATES READ `loaded`, NOT `isLoading`. A slice's
                      isLoading starts false, so the render before its thunk's
                      pending action lands is indistinguishable from a finished
                      fetch -- the box drew empty for that frame and only then
                      started spinning. `loaded` is set the moment the call comes
                      back, success or failure, so the spinner covers the whole
                      wait and nothing after it. Same reading as areaSlice's, and
                      as Product Stock's. */}
                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.Brand")}</label>
                    {brandData.loaded ? (
                      <CategoryDropdown
                        onChange={(opt: any) => setBrandId(String(opt?.value ?? ""))}
                        className="w-full text-sm"
                        categoryDdl={brandOptions}
                        value={brandId}
                        placeholder={t("uiLabel.All Brands")}
                      />
                    ) : (
                      <FieldLoading />
                    )}
                  </div>

                  {/* Group sits between Brand and Category: the order the branch
                      files products in, and the order Product Stock draws them.
                      Hidden where the branch does not file products under groups
                      at all. */}
                  {needProductGroup ? (
                    <div className={cell(FILTER_CELL)}>
                      <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.Group")}</label>
                      {productGroupData.loaded ? (
                        <CategoryDropdown
                          onChange={(opt: any) => setGroupId(String(opt?.value ?? ""))}
                          className="w-full text-sm"
                          categoryDdl={groupOptions}
                          value={groupId}
                          placeholder={t("uiLabel.All Groups")}
                        />
                      ) : (
                        <FieldLoading />
                      )}
                    </div>
                  ) : null}

                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.Category")}</label>
                    {categoryData.loaded ? (
                      <CategoryDropdown
                        onChange={(opt: any) => setCategoryId(String(opt?.value ?? ""))}
                        className="w-full text-sm"
                        categoryDdl={categoryOptions}
                        value={categoryId}
                        placeholder={t("uiLabel.All Categories")}
                      />
                    ) : (
                      <FieldLoading />
                    )}
                  </div>

                  {/* Product, immediately right of Category: the last and the
                      narrowest filter -- one product out of everything the three
                      boxes above it let through.

                      ⚠️ THE SAME CELL AS THE THREE ABOVE IT. It used to be given
                      a wider box of its own, which made the Category/Product
                      row end further right than the Brand/Group row on every
                      screen narrow enough for two cells a line. One width for
                      all four keeps the columns square. */}
                  <div className={cell(FILTER_CELL)}>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.Product")}</label>
                    <ProductDropdown
                      onSelect={handleProductChange}
                      className="w-full text-sm"
                      value={selectedProductOption}
                    />
                  </div>

                  {/* The box, immediately left of Start Date.
                      ⚠️ No button beside it: the report is already loaded here,
                      so a button only repeated what the box's own Enter key does
                      -- and the hand that went looking for one pressed Apply
                      next to it instead and got the whole stocktake back. The
                      needle is the name *or* the code, which is what the row
                      prints ("CODE - NAME") and therefore what a reader has in
                      hand when they come looking. */}
                  <div className={cell(SEARCH_CELL)} onKeyDown={handleSearchKeyDown}>
                    <SearchInput
                      id="stockDetailsSearch"
                      label={t("uiLabel.Search")}
                      placeholder={t("reportUiA.closingStock.searchPlaceholder")}
                      search={search}
                      setSearchValue={setSearch}
                      className="w-full text-sm"
                    />
                  </div>

                  <div className={cell(PAIR_CELL)}>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.Start Date")}</label>
                    <InputDatePicker
                      onRange={(from, to) => {
                        setStartDate(from);
                        setEndDate(to);
                      }}
                      setCurrentDate={setStartDate}
                      className="w-full text-sm"
                      selectedDate={startDate}
                      setSelectedDate={setStartDate}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t("uiLabel.End Date")}</label>
                    <InputDatePicker
                      setCurrentDate={setEndDate}
                      className="w-full text-sm"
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
                        id="stockDetailsRows"
                        name="stockDetailsRows"
                        label={t("uiLabel.Rows")}
                        value={perPage.toString()}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPerPage(Number(e.target.value) || 0)}
                        type="text"
                        className="w-16! text-sm text-center sm:w-20!"
                      />
                      <PrintFontInput
                        id="stockDetailsFont"
                        name="stockDetailsFont"
                        label={t("uiLabel.Font")}
                        value={fontSize.toString()}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFontSize(Number(e.target.value) || 12)}
                        type="text"
                        className="w-16! text-sm text-center sm:w-20!"
                      />
                    </div>
                  )}

                  <div
                    className={
                      useFilterMenuEnabled ? "flex justify-end gap-2 pt-1" : ACTION_CELL
                    }
                  >
                    <ButtonLoading
                      onClick={handleLoad}
                      buttonLoading={loading}
                      disabled={loading}
                      label={t("uiLabel.Apply")}
                      icon={<FiCheckSquare />}
                      className="px-6"
                    />
                    <ButtonLoading
                      onClick={handleReset}
                      buttonLoading={false}
                      label={t("uiLabel.Reset")}
                      icon={<FiRotateCcw />}
                      className="px-4"
                    />
                    {!useFilterMenuEnabled && (
                      <PrintButton onClick={handlePrint} label={t("uiLabel.Print")} className="px-6" disabled={!visibleRows.length} />
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {useFilterMenuEnabled && (
            <div className="hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300">
              {t("uiLabel.Use the filter")}
            </div>
          )}

          {/* The funnel hides everything behind the button, so Rows/Font/Print
              stay out here, where they are always reachable. */}
          {useFilterMenuEnabled && (
            <div className="ml-auto flex shrink-0 flex-nowrap items-end gap-2">
              <PrintRowsInput
                id="stockDetailsRowsMenu"
                name="stockDetailsRowsMenu"
                label={t("uiLabel.Rows")}
                value={perPage.toString()}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPerPage(Number(e.target.value) || 0)}
                type="text"
                className="w-16! text-sm text-center sm:w-20!"
              />
              <PrintFontInput
                id="stockDetailsFontMenu"
                name="stockDetailsFontMenu"
                label={t("uiLabel.Font")}
                value={fontSize.toString()}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFontSize(Number(e.target.value) || 12)}
                type="text"
                className="w-16! text-sm text-center sm:w-20!"
              />
              <PrintButton onClick={handlePrint} label="" disabled={!visibleRows.length} />
            </div>
          )}
        </div>
      </div>

      {/* ⚠️ There is no banner here any more, and that is the point.
          This block used to hold the load error, which put a box between the
          toolbar and the table: every Apply cleared it and every failure or
          empty answer put it back, so the table jumped down and up on either
          side of a request nobody had finished watching. The message goes to
          the app's own toaster now (`toast.error` above), which is drawn over
          the page instead of in it -- the table's first row no longer moves for
          a sentence about the request that was just made. */}

      {/* The table keeps its place for the whole request: the spinner below is
          drawn over this box, not in front of it. */}
      <div className="relative overflow-x-auto">
        {loading ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center py-2">
            <LogoLoader size={32} />
          </div>
        ) : null}
        <table className="min-w-full table-fixed border-collapse text-left text-sm text-gray-700 dark:text-gray-300">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-800 dark:text-gray-300">
            <tr>
              <th className={`w-14 whitespace-nowrap px-2 py-3 text-center font-semibold ${CELL}`}>#</th>
              {/* Plain, matching Product Stock's identical column: a product line
                  below prints its code and name only, and the chain it is filed
                  under lives on the headings above it. */}
              <th className={`px-3 py-3 font-semibold ${CELL}`}>{t("uiLabel.Product Name")}</th>
              <th className={`w-[90px] px-3 py-3 text-center font-semibold ${CELL}`}>{t("uiLabel.Unit")}</th>
              <th className={`w-[120px] px-3 py-3 text-right font-semibold ${CELL}`}>{t("reportUiA.closingStock.stockQty")}</th>
              <th className={`w-[130px] px-3 py-3 text-right font-semibold ${CELL}`}>{t("uiLabel.Rate (Tk.)")}</th>
              <th className={`w-[150px] px-3 py-3 text-right font-semibold ${CELL}`}>{t("uiLabel.Total (Tk.)")}</th>
            </tr>
          </thead>
          {/* The key carries which shape is drawn, so switching the branch
              setting rebuilds the body rather than reconciling a heading list
              into a differently-shaped one. */}
          <tbody
            key={groupByBrand ? "brand-group-category-items" : "category-items"}
            className="divide-y divide-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]"
          >
            {renderRows.length ? (
              renderRows.map((line, index) => {
                if (line.__type === "BAND_TOTAL") {
                  return (
                    <tr key={`total-${index}`} className={TABLE_FOOT}>
                      <td colSpan={columnCount - 1} className={`px-3 py-3 text-right ${CELL}`}>{t("reportUiA.closingStock.groupTotalTk", { name: line.label })}</td>
                      <td className={`px-3 py-3 text-right ${CELL}`}>{fmt(line.total)}</td>
                    </tr>
                  );
                }

                if (line.__type === "ITEM") {
                  // The line above it, where that line is a product too: two
                  // layers of one product are tinted, so the eye can tell one
                  // product's stock from the next product's.
                  const above = renderRows[index - 1];
                  const sameProduct =
                    above?.__type === "ITEM" &&
                    line.row?.prodct_detls_id != null &&
                    line.row.prodct_detls_id === above.row?.prodct_detls_id;

                  return (
                    <tr
                      key={`item-${index}`}
                      className={`transition-colors hover:bg-indigo-50 dark:hover:bg-gray-700 ${sameProduct ? "bg-cyan-50 dark:bg-cyan-950/20" : ""}`}
                    >
                      <td className={`whitespace-nowrap px-2 py-2 text-center ${CELL}`}>{line.sl}</td>
                      {/* ⚠️ CODE AND NAME, NOTHING ELSE. The chain this line used
                          to spell out was taken back off it by the owner on
                          2026-10-10, hours after he asked for it: the headings
                          above already carry the chain, once per band instead of
                          once per product. `HeadingPath` stays even for a single
                          part, because it is what sets this row's line-height and
                          no-wrap to match those headings. */}
                      <td className={`px-3 py-2 ${CELL}`}>
                        <HeadingPath
                          className="font-normal"
                          parts={[
                            rowCode(line.row)
                              ? `${rowCode(line.row)} - ${rowProduct(line.row)}`
                              : rowProduct(line.row),
                          ]}
                        />
                      </td>
                      <td className={`px-3 py-2 text-center ${CELL}`}>{rowUnit(line.row)}</td>
                      <td className={`px-3 py-2 text-right ${CELL}`}>{fmt(rowQty(line.row))}</td>
                      <td className={`px-3 py-2 text-right ${CELL}`}>{fmt(rowRate(line.row))}</td>
                      <td className={`px-3 py-2 text-right ${CELL}`}>{fmt(rowTotal(line.row))}</td>
                    </tr>
                  );
                }

                /**
                 * A heading, at one of the three depths. It prints the whole path
                 * down to itself -- the group prints the brand it hangs from, the
                 * category prints both -- with HeadingPath dropping the steps a
                 * row has none of. The depth is read off `__type` rather than
                 * repeated in a class, so the two can never disagree.
                 *
                 * ⚠️ NO INDENTATION STEP. The path is the indentation: "GREE →
                 * Split → Air Conditioner" says where it sits without a margin
                 * the reader has to measure. Same as Product Stock.
                 */
                /**
                 * A group's summary, directly under its product rows. The Stock
                 * Qty column carries the group's total quantity and the Rate
                 * column its average rate -- the group's value over its
                 * quantity, the same figures the lines above it were valued
                 * from. The other columns are left empty so the two land under
                 * their own headings; the label sits over the name columns.
                 */
                if (line.__type === "SUMMARY") {
                  return (
                    <tr
                      key={`summary-${index}`}
                      className={TABLE_FOOT}
                    >
                      <td colSpan={3} className={`px-3 py-2 text-right ${CELL}`}>
                        {line.label}
                      </td>
                      <td className={`px-3 py-2 text-right ${CELL}`}>{fmt(line.qty)}</td>
                      <td className={`px-3 py-2 text-right ${CELL}`}>{fmt(line.avgRate)}</td>
                      <td className={`px-3 py-2 text-right ${CELL}`}>{fmt(line.value)}</td>
                    </tr>
                  );
                }

                if (line.__type === "CAT") {
                  return (
                    <tr key={`heading-${index}`} className="bg-[rgb(var(--c-page))] font-medium text-[rgb(var(--c-text))]">
                      <td colSpan={columnCount} className={`px-3 py-2 ${CELL}`}>
                        <HeadingPath parts={[line.brand, line.group, line.category]} className="font-medium" />
                      </td>
                    </tr>
                  );
                }

                if (line.__type === "GROUP") {
                  return (
                    <tr key={`heading-${index}`} className="bg-[rgb(var(--c-page))] font-medium text-[rgb(var(--c-text))]">
                      <td colSpan={columnCount} className={`px-3 py-2 ${CELL}`}>
                        <HeadingPath parts={[line.brand, line.group]} className="font-medium" />
                      </td>
                    </tr>
                  );
                }

                // The brand: the top of the chain, so its path is its own name.
                return (
                  <tr key={`heading-${index}`} className={`${TABLE_HEAD} font-semibold`}>
                    <td colSpan={columnCount} className={`px-3 py-2 ${CELL}`}>{line.brand}</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                {/* ⚠️ Two different nothings, said differently. A report that
                    was never Run and a search that matched none of the rows are
                    the same empty table, and the reader's next move is opposite
                    in each: press Apply, or change the word in the box. */}
                <td colSpan={columnCount} className="py-4 text-center text-gray-500 dark:text-gray-400">
                  {rows.length && appliedSearch.trim()
                    ? t("reportUiA.closingStock.noProductMatches", { q: appliedSearch.trim() })
                    : t("uiLabel.No data found")}
                </td>
              </tr>
            )}
          </tbody>
          {renderRows.length ? (
            <tfoot className={`${TABLE_FOOT} text-sm`}>
              {/* Grand Total: the label spans the name columns, then Stock Qty
                  carries every filtered product row's quantity, Rate stays
                  empty (nothing rates a whole report) and Total (Tk.) its
                  value, as it always did. columnCount - 3 + the three cells
                  below counts off the same number the headings do. */}
              <tr>
                <td colSpan={columnCount - 3} className={`px-3 py-3 text-right ${CELL}`}>{t("uiLabel.Grand Total")}</td>
                <td className={`px-3 py-3 text-right ${CELL}`}>{fmt(grandQty)}</td>
                <td className={`px-3 py-3 text-right ${CELL}`} />
                <td className={`px-3 py-3 text-right ${CELL}`}>{fmt(grandTotal)}</td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      <div className="hidden">
        <ItemDetailsPrint
          ref={printRef}
          report={visibleRows}
          title={t("uiLabel.Closing Stock Details")}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : ""}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : ""}
          fontSize={fontSize}
          rowsPerPage={perPage}
        />

        {/* Mounted only while a designed sheet is being printed. Left standing
            it would draw a whole document on every render. */}
        {stockDoc ? (
          <DocumentPrint
            ref={stockPrintRef}
            template={stockDoc.template}
            data={stockDoc.data}
          />
        ) : null}
      </div>
    </div>
  );
};

export default ClosingStockReport;
