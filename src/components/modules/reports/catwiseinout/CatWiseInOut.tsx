import React, { useEffect, useMemo, useRef, useState } from "react";
import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from "react-redux";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";

import { ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import FilterMenuShell from "../../../utils/components/FilterMenuShell";
import InputDatePicker from "../../../utils/fields/DatePicker";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import CategoryDropdown from "../../../utils/utils-functions/CategoryDropdown";
import Table from "../../../utils/others/Table";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';

import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { getCategoryDdl } from "../../category/categorySlice";
import { getCatWiseInOut } from "./catWiseInOutSlice";
import { CAT_WISE_IN_OUT_DATA_LIST_RESET } from "../../../constant/constant/constant";

import { orderType } from "../../../utils/fields/DataConstant";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { FiCheckSquare, FiRotateCcw } from "react-icons/fi";

import CatWiseInOutPrint from "./CatWiseInOutPrint";
import { useSavedPaper } from "../../../utils/print-designer/useSavedPaper";
import { toCategoryWiseInOutData } from "../../../utils/print-designer/papers/productReportPapers";
import { useReactToPrint } from "react-to-print";
import { isUserFeatureEnabled } from "../../../utils/userFeatureSettings";

const CatWiseInOut = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const branchDdlData = useSelector((state) => state.branchDdl);
  const categoryData = useSelector((state) => state.category);
  const inOutData = useSelector((state) => state.catWiseInOut);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [categoryList, setCategoryList] = useState<any[]>([]);
  const [ddlCategory, setDdlCategory] = useState<any[]>([]);

  const [branchId, setBranchId] = useState<number | string | null>(null);
  const [categoryId, setCategoryId] = useState<number | string | null>(null);
  const [reportType, setReportType] = useState("");

  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const [tableData, setTableData] = useState<any[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const [perPage, setPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(11);

  const printRef = useRef<HTMLDivElement>(null);

  // Load Dropdowns
  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(getCategoryDdl());
  }, []);

  // Set Branch + Dates
  useEffect(() => {
    if (branchDdlData?.protectedData?.data) {
      setDropdownData(branchDdlData?.protectedData?.data);

      const [day, month, year] =
        branchDdlData?.protectedData?.transactionDate.split("/");

      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
      setStartDate(parsedDate);
      setEndDate(parsedDate);

      setBranchId(user.user.branch_id);
    }
  }, [branchDdlData?.protectedData]);

  // Load category list
  // useEffect(() => {
  //   if (categoryData?.data) {
  //     setCategoryList(categoryData.data.category);
  //     setDdlCategory(categoryData?.ddlData?.data?.category || []);
  //   }
  // }, [categoryData]);


  useEffect(() => {
    if (Array.isArray(categoryData?.ddlData?.data?.category)) {
      setDdlCategory(categoryData?.ddlData?.data?.category || []);
      setCategoryId(categoryData.ddlData[0]?.id ?? null);
    }
  }, [categoryData]);

  // Load table data
  useEffect(() => {
    if (!inOutData.isLoading && Array.isArray(inOutData?.data)) {
      setTableData(inOutData?.data);
    }
  }, [inOutData]);

  const handleRun = () => {
    if (!reportType) {
      toast.info(t('reportUiA.catwiseinout.selectReportType'));
      return;
    }

    setFilterOpen(false);

    const startD = dayjs(startDate).format("YYYY-MM-DD");
    const endD = dayjs(endDate).format("YYYY-MM-DD");

    dispatch(
      getCatWiseInOut({
        branchId,
        reportType,
        categoryId,
        startDate: startD,
        endDate: endD,
      })
    );
  };

  const handleResetFilters = () => {
    setCategoryId(null);
    setReportType("");
    setPerPage(0);
    setFontSize(11);
    setBranchId(user.user.branch_id);
    // The dates go back to the branch's transaction date, as the screen opens.
    const trxDate = branchDdlData?.protectedData?.transactionDate;
    if (trxDate) {
      const [day, month, year] = trxDate.split("/");
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
      setStartDate(parsedDate);
      setEndDate(parsedDate);
    }
    setFilterOpen(false);
    setTableData([]);
    dispatch({ type: CAT_WISE_IN_OUT_DATA_LIST_RESET });
  };

  // Print handler
  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t("uiLabel.Category Wise In & Out"),
  });
  // The branch's saved Category-wise In/Out paper, or the old sheet.
  const { printPaper, paper } = useSavedPaper("category_wise_in_out", t("uiLabel.Category Wise In & Out"));
  const handlePrint = () =>
    printPaper({
      fallback: printOld,
      branchId,
      rowsPerPage: perPage,
      fontSize,
      build: () =>
        toCategoryWiseInOutData(tableData, {
          branchName: dropdownData?.find((b) => b.id == branchId)?.name || "",
          category: ddlCategory?.find((c: any) => c.id == categoryId)?.name || "",
          reportType: orderType.find((x) => x.value == reportType)?.label || "",
          range: `${startDate ? dayjs(startDate).format(appDayjsFormat()) : "-"} ${t("reportLabel.to")} ${endDate ? dayjs(endDate).format(appDayjsFormat()) : "-"}`,
        }),
    });

  // Table columns
  const columns = [
    {
      key: "sl_number",
      header: t("uiLabel.Sl"),
      headerClass: "text-center",
      cellClass: "text-center",
    },
    {
      key: "product_name",
      header: t("uiLabel.Product Name"),
      render: (row) => {
        return (
          <>
            <div>{row.cat_name }</div>
            <div>{row.product_name }</div> 
          </>
        )
      }
    },
    {
      key: "cat_name",
      header: t('reportUiA.catwiseinout.brandManufacturer'),
      render: (row) => {
        return (
          <>
            <div>{row.manufacturer_name }</div> 
          </>
        )
      }
    },
    {
      key: "quantity",
      header: t("uiLabel.Quantity"),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row) => {
        return (
          <>
            { thousandSeparator(row.quantity) } { row.unit || "-"}
          </>
        )
      }
    },
    
  ];

  const grandTotal = useMemo(
    () =>
      (tableData || []).reduce(
        (sum: number, row: any) => sum + (Number(row?.quantity) || 0),
        0
      ),
    [tableData]
  );

  // Only label the total with a unit when every row actually shares it.
  const totalUnit = useMemo(() => {
    const units = Array.from(
      new Set((tableData || []).map((row: any) => row?.unit).filter(Boolean))
    );
    return units.length === 1 ? String(units[0]) : "";
  }, [tableData]);

  const footerRows = useMemo(() => {
    if (!tableData?.length) return undefined;

    return [
      [
        { label: t("uiLabel.Grand Total"), colSpan: 3, className: "text-right" },
        {
          label: `${thousandSeparator(grandTotal)} ${totalUnit}`.trim(),
          className: "text-center",
        },
      ],
    ];
  }, [tableData, grandTotal, totalUnit, t]);

  const handleCategoryChange = (selectedOption: any) => {
    if (selectedOption) {
      setCategoryId(selectedOption.value);
    } else {
      setCategoryId(null); // অথবা default value
    }
  };

  const optionsWithAll = [
    { id: '', name: t('uiLabel.All Products') },
    ...(Array.isArray(ddlCategory) ? ddlCategory : []),
  ];



  // Report Type
  const reportTypeWithAll = [
    { id: '', name: t('reportUiA.catwiseinout.selectType') },
    ...(Array.isArray(orderType)
      ? orderType.map((item) => ({ ...item, name: t(`reportLabel.${item.name}`) }))
      : []),
  ];
  const selectedCategoryName = useMemo(() => {
    const found = optionsWithAll.find((item: any) => String(item.id) === String(categoryId ?? ''));
    return found?.name || '';
  }, [categoryId, optionsWithAll]);
  const selectedReportTypeName = useMemo(() => {
    const found = reportTypeWithAll.find((item: any) => String(item.id) === String(reportType ?? ''));
    return found?.name || '';
  }, [reportType, reportTypeWithAll]);

  // orderType

  // The five filter fields, drawn inline or inside the filter menu.
  const filterFields = (
    <>
      <div className="min-w-[260px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Branch')}</label>
        <BranchDropdown
          onChange={(e) => setBranchId(e.target.value)}
          value={branchId == null ? "" : String(branchId)}
          branchDdl={dropdownData}
          className="w-full font-medium text-sm p-2"
        />
      </div>

      <div className="min-w-[220px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Category')}</label>
        {categoryData.isLoading ? (
          <Loader />
        ) : (
          <CategoryDropdown
            onChange={handleCategoryChange}
            className="font-medium text-sm w-full"
            categoryDdl={optionsWithAll}
            value={categoryId}
          />
        )}
      </div>

      <div className="min-w-[180px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Report Type')}</label>
        <DropdownCommon
          name="reportType"
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          data={reportTypeWithAll}
          className=""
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
      <HelmetTitle title={t("uiLabel.Category Wise In & Out")} />

      <div className=" px-0 py-3 ">
        {/* One wrapping row (owner, 2026-09-23): the five fields stretch to
            fill it and Cash Book's one toolbar follows them. The grid this
            replaced drew End Date twice for different screen widths, and the
            copy for 768-1535px sat in a row padded 24px taller than the box,
            which is the empty band that showed above End Date. The filter
            menu is the shared FilterMenuShell now, not a copy of it. */}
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
            </FilterMenuShell>
          ) : (
            filterFields
          )}

          {useFilterMenuEnabled ? (
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
              {selectedCategoryName ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedCategoryName}>{selectedCategoryName}</span>
                </div>
              ) : null}
              {reportType ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedReportTypeName}>{selectedReportTypeName}</span>
                </div>
              ) : null}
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
              />
            </div>
          ) : (
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2 max-sm:w-full">
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
              <ButtonLoading
                onClick={handleRun}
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
              />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TABLE */}
      <div className="overflow-y-auto">
        {inOutData.isLoading && <Loader />}
        <Table
          columns={columns}
          data={tableData || []}
          footerRows={footerRows as any}
        />
      </div>

      {/* PRINT COMPONENT */}
      <div style={{ opacity: 0, position: "absolute", pointerEvents: "none" }}>
        <CatWiseInOutPrint
          ref={printRef}
          rows={tableData}
          branchName={dropdownData?.find((b) => b.id == branchId)?.name}
          categoryName={categoryList?.find((c) => c.id == categoryId)?.name}
          reportType={orderType.find((x) => x.value == reportType)?.label}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : ""}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : ""}
          rowsPerPage={perPage}
          fontSize={fontSize}
        />
      </div>
      {paper}
    </div>
  );
};

export default CatWiseInOut;

