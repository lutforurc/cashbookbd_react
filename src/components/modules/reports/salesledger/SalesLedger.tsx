import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import { useReportQuery } from '../../../utils/hooks/useReportQuery';
import Table from '../../../utils/others/Table';
import { useHighlightRules } from '../../../utils/highlight/useHighlightRules';
import { matchHighlightRule, highlightLineClass } from '../../../utils/highlight/highlightRules';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { getSalesLedger } from './salesLedgerSlice';
import dayjs from 'dayjs';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import ImagePopup from '../../../utils/others/ImagePopup';
import SalesLedgerCalculator from '../../../utils/calculators/SalesLedgerCalculator';
import { getRelevantCoaName } from '../utils/ledgerNameResolver';
import { ledgerProductLabel } from '../utils/ledgerProductLabel';
import {
  paperShowsVehicleInDetails,
} from '../utils/ledgerPaperColumns';
import { PAPER_TABLE_CLASS, paperTableColumns, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import { useReactToPrint } from 'react-to-print';
import SalesLedgerPrint from './SalesLedgerPrint';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import {
  useRemoveVoucherApproval,
  useVoucherPrint,
  VoucherActionButtons,
} from '../../vouchers';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import { toast } from 'react-toastify';
import httpService from '../../../services/httpService';
import {
  API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL,
  API_PRINT_TEMPLATE_URL,
  API_SALES_CHALLAN_DATA_URL,
  API_SALES_CHALLAN_DRIVER_URL,
} from '../../../services/apiRoutes';
import { usePrintBranch } from '../../../utils/utils-functions/printBranch';
import { toSalesLedgerDocumentData } from './salesLedgerDocumentData';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import {
  defaultTemplate,
  normalizeTemplate,
} from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { hasAnyPermission } from '../../../Sidebar/permissionUtils';
import { hasPermission } from '../../../utils/permissionChecker';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import {
  buildVoucherAutoEditState,
  buildVoucherAutoEditStateForRow,
  getCombinedVoucherOpenState,
  getEditableVoucherNo,
  getVoucherEditRouteForRow,
  getVoucherEditTarget,
  getVoucherEditTargetForRow,
} from '../../../utils/utils-functions/voucherEditNavigation';
import { useCombinedEntryRoute } from '../../../utils/hooks/useCombinedEntryRoute';
import { formatTransportationNumber } from '../../../utils/utils-functions/formatRoleName';
import routes from '../../../services/appRoutes';
import SearchInput from '../../../utils/fields/SearchInput';
import ChallanDriverDialog from './ChallanDriverDialog';
import type { ChallanDetails } from './ChallanDriverDialog';
import OrderTypes from '../../../utils/utils-functions/OrderTypes';

const SALES_LEDGER_FILTER_STORAGE_KEY = 'sales-ledger-filter-state';

type SalesLedgerSavedFilters = {
  branchId?: number | string | null;
  ledgerId?: number | string | null;
  productId?: number | string | null;
  selectedLedgerOption?: any;
  selectedProductOption?: any;
  startDate?: string | null;
  endDate?: string | null;
  search?: string;
};

const toNullableNumber = (value: unknown) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
};

const parseStoredDate = (value?: string | null) => {
  if (!value) return null;

  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
};

const readSavedSalesLedgerFilters = (): SalesLedgerSavedFilters | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(SALES_LEDGER_FILTER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const isZeroAmount = (value: unknown) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue === 0;
};

const formatAmountOrZeroMark = (value: unknown) => (
  isZeroAmount(value) ? '-' : thousandSeparator(value)
);

const joinedZeroMarkClass =
  'block -mx-3 border-red-600 px-3 leading-5 text-red-600';

/**
 * The rule under one product line, carried across the four columns that stack
 * products -- Product & Details, Quantity, Rate and Total.
 *
 * ⚠️ -mx-3/px-3 IS WHAT MAKES IT SPAN THE CELL. The stacked lines sit inside
 * the cell's 12px side padding, so a plain `border-b` stops short and the rule
 * breaks at every cell edge instead of running across the row. Pulling the line
 * out to the padding edge leaves the text exactly where it was.
 *
 * `leading-normal` is shared by all four columns on purpose: a line in one
 * column must be the same height as the line beside it, or the rules stagger
 * by a pixel per row.
 */
const detailLineClass =
  '-mx-3 border-b border-[rgb(var(--c-border))] px-3 leading-normal';

/** The note a ledger row prints under its products, and one line for the cell. */
const rowNoteText = (row: any) =>
  row?.sales_master?.notes ||
  row?.notes ||
  row?.acc_transaction_master?.[0]?.acc_transaction_details?.[0]?.remarks ||
  '';

const SalesLedger = (user: any) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch();
  const highlightRules = useHighlightRules();
  const navigate = useNavigate();
  // Trading's combined screen or Tiles', whichever this branch writes.
  const combinedEntryRoute = useCombinedEntryRoute();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const ledgerData = useSelector((state: any) => state.salesLedger);
  const settings = useSelector((state: any) => state.settings);
  const stockReportType = settings?.data?.branch?.stock_report_type;
  // Branch > Invoice Setup > "Show Product Information in Ledger Details".
  // Unset reads as on -- a branch that predates the switch keeps its product
  // lines. Only an explicit '0' hides them. Display only; no record changes.
  const showProductDetails =
    String(settings?.data?.branch?.ledger_show_product_details ?? '1') !== '0';
  const showVoucherImage = String(settings?.data?.branch?.show_voucher_image) === '1';
  const userPermissions = settings?.data?.permissions || [];

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [buttonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);

  const [branchId, setBranchId] = useState<number | null>(null);
  // The paper's columns (Print Designer), which the screen follows.
  // The branch's saved paper (Paper Layout): with one, the table below is drawn
  // from it exactly as the paper draws it (paperScreenColumns.tsx).
  const ledgerPaper = usePaperTemplate('sales_ledger', branchId ?? settings?.data?.branch?.id);
  const paperColumns = paperTableColumns(ledgerPaper);
  const vehicleInDetails = paperShowsVehicleInDetails(paperColumns);
  const [ledgerId, setLedgerAccount] = useState<number | null>(null);
  const [productId, setProductId] = useState<number | null>(null);
  const [selectedLedgerOption, setSelectedLedgerOption] = useState<any>(null);
  const [selectedProductOption, setSelectedProductOption] = useState<any>(null);
  const [orderType, setOrderType] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRemoveApprovalConfirm, setShowRemoveApprovalConfirm] = useState(false);
  const [selectedApprovalRow, setSelectedApprovalRow] = useState<any | null>(null);
  const [search, setSearchValue] = useState('');
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');
  const canApproveCashbook = hasAnyPermission(userPermissions, ['cashbook.approved']);
  const canRemoveApproval = hasPermission(userPermissions, 'remove.approval');
  const canEditVoucher = hasAnyPermission(userPermissions, [
    'sales.edit',
    'cash.received.edit',
    'cash.payment.edit',
  ]);

  // Raising a delivery challan. The row is held rather than an id, because the
  // dialog opens with what that row already knows -- the driver, the vehicle
  // and the challan number -- and none of it is worth a second trip to the
  // server for a paper somebody is waiting at the gate for.
  const canPrintChallan = hasPermission(userPermissions, 'print.delivery.challan');
  const [challanRow, setChallanRow] = useState<any>(null);
  const [savingChallan, setSavingChallan] = useState(false);

  // The challan about to be printed: the branch's own layout, and the voucher
  // to draw with it. Held together because they arrive together and are useless
  // apart -- and cleared after printing, so a second challan cannot go out
  // carrying the first one's lines if its fetch fails.
  const [challanDoc, setChallanDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);

  // ✅ Rows + Font controls (like your screenshot)
  const [rowsPerPage, setRowsPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);

  // ✅ Print
  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const restoredFilterRef = useRef(false);
  // What the address bar asked for, and whether it has been answered once.
  const query = useReportQuery();
  const answered = useRef(false);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const { removingApprovalId, removeVoucherApproval, getVoucherId } = useRemoveVoucherApproval();

  // The paper this screen printed before there was a designer to print it from,
  // and still the one it prints unless the branch has saved a layout -- see
  // handlePrint below.
  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Sales Ledger'),
  });

  // The report about to be printed through a saved layout, held with its data
  // the way challanDoc is, and cleared afterwards so a second print cannot go
  // out carrying the first one's rows.
  const [ledgerDoc, setLedgerDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);

  const ledgerPrintRef = useRef<HTMLDivElement>(null);
  const printLedgerDoc = useReactToPrint({
    contentRef: ledgerPrintRef,
    documentTitle: t('tabLabel.Sales Ledger'),
    onAfterPrint: () => setLedgerDoc(null),
  });

  const challanPrintRef = useRef<HTMLDivElement>(null);
  const printChallanDoc = useReactToPrint({
    contentRef: challanPrintRef,
    documentTitle: t('uiLabel.Delivery Challan'),
    onAfterPrint: () => setChallanDoc(null),
  });

  /**
   * Prints once the challan is actually on the page.
   *
   * react-to-print copies what is in the DOM at the moment it is called, so
   * calling it in the same breath as setChallanDoc would copy the previous
   * challan -- or nothing at all on the first one. An effect runs after React
   * has committed, and the short wait after that is for the letterhead image,
   * which BranchPad loads rather than renders inline.
   */
  useEffect(() => {
    if (!challanDoc) return undefined;
    const timer = setTimeout(() => printChallanDoc(), 250);
    return () => clearTimeout(timer);
  }, [challanDoc]);

  // The same wait, for the same reason, on the designed report -- see above.
  useEffect(() => {
    if (!ledgerDoc) return undefined;
    const timer = setTimeout(() => printLedgerDoc(), 250);
    return () => clearTimeout(timer);
  }, [ledgerDoc]);

  const printBranch = usePrintBranch();

  /**
   * Print: the branch's own layout where it has saved one, and the sheet this
   * screen has always printed where it has not.
   *
   * ⚠️ THE LAYOUT IS FETCHED AT THE CLICK, not when the screen loaded. Somebody
   * who has just changed a column in the designer and come straight back to the
   * report to see it should not have to reload first.
   *
   * ⚠️ AND EVERY FAILURE FALLS THROUGH TO THE OLD PAPER. No layout saved (the
   * endpoint answers with null), a server a patch behind, a dropped connection
   * -- all of them print the bespoke sheet rather than an error or a blank
   * page. The report is what somebody came here for; the arrangement is on top
   * of it.
   *
   * The two knobs the screen still owns are applied over the layout: Rows per
   * page and Font size. Everything else -- the columns, their wording, the
   * margins -- is the saved layout's, which is the point of having saved one.
   */
  const handlePrint = async () => {
    if (!Array.isArray(tableData) || tableData.length === 0) {
      printBespoke();
      return;
    }

    let layout: any = null;

    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/sales_ledger`, {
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

    const template = normalizeTemplate(layout, 'sales_ledger');

    setLedgerDoc({
      template: { ...template, rowsPerPage, fontSize },
      data: toSalesLedgerDocumentData({
        rows: tableData,
        startDate,
        endDate,
        accountName: selectedLedgerOption?.label,
        productName: selectedProductOption?.label,
        branch: printBranch,
        branchName: dropdownData.find(
          (entry: any) => String(entry?.id) === String(branchId),
          )?.name,
        showCategory: String(stockReportType) === '1',
        showProductDetails,
      }),
    });
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user.user.branch_id);
  }, []);

  const saveSalesLedgerFilters = () => {
    if (typeof window === 'undefined') return;

    const filters: SalesLedgerSavedFilters = {
      branchId,
      ledgerId,
      productId,
      selectedLedgerOption,
      selectedProductOption,
      startDate: startDate ? dayjs(startDate).format('YYYY-MM-DD') : null,
      endDate: endDate ? dayjs(endDate).format('YYYY-MM-DD') : null,
      search,
    };

    window.sessionStorage.setItem(
      SALES_LEDGER_FILTER_STORAGE_KEY,
      JSON.stringify(filters),
    );
  };

  useEffect(() => {
    const savedFilters = readSavedSalesLedgerFilters();
    if (!savedFilters) return;

    restoredFilterRef.current = true;
    setBranchId(toNullableNumber(savedFilters.branchId) ?? user.user.branch_id);
    setLedgerAccount(toNullableNumber(savedFilters.ledgerId));
    setProductId(toNullableNumber(savedFilters.productId));
    setSelectedLedgerOption(savedFilters.selectedLedgerOption || null);
    setSelectedProductOption(savedFilters.selectedProductOption || null);
    setStartDate(parseStoredDate(savedFilters.startDate));
    setEndDate(parseStoredDate(savedFilters.endDate));
    setSearchValue(savedFilters.search || '');
  }, []);

  useEffect(() => {
    if (!ledgerData.isLoading) {
      if (Array.isArray(ledgerData?.data)) {
        // A Credit Note row (Cancel Undelivered Quantity) is worded here, where
        // the words can be translated: its note names the invoice it credits,
        // and the screen, the print and the designer all print the note.
        setTableData(
          ledgerData.data.map((row: any) =>
            row?.is_credit_note
              ? {
                  ...row,
                  sales_master: {
                    ...row.sales_master,
                    notes: [
                      `${t('delivery.cancelRemaining.creditNote')}: ${row.credit_note_invoice_no ?? ''}`,
                      row.credit_note_reason,
                    ]
                      .filter(Boolean)
                      .join(' - '),
                  },
                }
              : row,
          ),
        );
      } else {
        setTableData([]); // 🔥 CLEAR OLD DATA
      }
    }
  }, [ledgerData.isLoading, ledgerData.data]);

  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };

  const handleOrderTypeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setOrderType(event.target.value);
  };

  const handleStartDate = (e: any) => {
    setStartDate(e);
  };

  const handleEndDate = (e: any) => {
    setEndDate(e);
  };

  const handleActionButtonClick = () => {
    const startD = dayjs(startDate).format('YYYY-MM-DD');
    const endD = dayjs(endDate).format('YYYY-MM-DD');

    saveSalesLedgerFilters();

    dispatch(
      getSalesLedger({
        branchId,
        ledgerId,
        productId,
        startDate: startD,
        endDate: endD,
        search,
      }),
    );
    setFilterOpen(false);
  };

  useEffect(() => {
    if (
      branchDdlData?.protectedData?.data &&
      branchDdlData?.protectedData?.transactionDate
    ) {
      setDropdownData(branchDdlData?.protectedData?.data);

      const [day, month, year] =
        branchDdlData?.protectedData?.transactionDate.split('/');

      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

      // The address bar wins over both the saved filters and the transaction
      // date: a dashboard's top-products card links here with the range and
      // branch it was showing, and the ledger runs itself on them.
      if (query.asked && !answered.current) {
        answered.current = true;
        const from = query.from ?? query.to ?? parsedDate;
        const to = query.to ?? from;
        const branch = query.branch ?? user.user.branch_id;
        setStartDate(from);
        setEndDate(to);
        setBranchId(branch);
        dispatch(
          getSalesLedger({
            branchId: branch,
            ledgerId: null,
            productId: null,
            startDate: dayjs(from).format('YYYY-MM-DD'),
            endDate: dayjs(to).format('YYYY-MM-DD'),
            search: '',
          }),
        );
        return;
      }

      if (!restoredFilterRef.current) {
        setStartDate(parsedDate);
        setEndDate(parsedDate);
        setBranchId(user.user.branch_id);
      }
    }
  }, [branchDdlData?.protectedData]);

  const selectedLedgerOptionHandler = (option: any) => {
    if (!option) {
      setLedgerAccount(null);
      setSelectedLedgerOption(null);
      return;
    }

    setLedgerAccount(option.value);
    setSelectedLedgerOption({
      value: option.value,
      label: option.label,
    });
  };

  const selectedProduct = (option: any) => {
    if (!option) {
      setProductId(null);
      setSelectedProductOption(null);
      return;
    }

    setProductId(option.value);
    setSelectedProductOption({
      value: option.value,
      label: option.label,
    });
  };

  const handleResetFilters = () => {
    setLedgerAccount(null);
    setProductId(null);
    setSelectedLedgerOption(null);
    setSelectedProductOption(null);
    setFilterOpen(false);
  };

  const handleEditVoucher = (row: any) => {
    saveSalesLedgerFilters();

    const combinedNumber = String(row?.combined_number || '').trim();
    if (combinedNumber) {
      const combinedOpenState = getCombinedVoucherOpenState(row);
      if (combinedOpenState.hasApprovedVoucher) {
        if (!combinedOpenState.editableVoucherNo) {
          toast.error(t('reportUiB.approvedVoucherCannotOpen'));
          return;
        }

        const editTarget = getVoucherEditTarget(combinedOpenState.editableVoucherNo);
        const editState = buildVoucherAutoEditState(combinedOpenState.editableVoucherNo);

        if (!editTarget || !editState) {
          toast.error(t('reportUiB.editRouteNotFound'));
          return;
        }

        navigate(editTarget.route, { state: editState });
        return;
      }

      navigate(combinedEntryRoute, {
        state: {
          combinedAutoEdit: true,
          combinedNumber,
        },
      });
      return;
    }

    const voucherNo = getEditableVoucherNo(row);
    const editTarget = getVoucherEditTargetForRow(row);
    const editState = buildVoucherAutoEditStateForRow(row);

    if (!voucherNo || !editTarget || !editState) {
      toast.error(t('reportUiB.editRouteNotFound'));
      return;
    }

    // Sales Invoice has two forms behind one route. The row's stored workflow
    // rides in the query so the report reopens the form that wrote it; a legacy
    // row with none keeps the screens' own fallback.
    navigate(getVoucherEditRouteForRow(row, editTarget), { state: editState });
  };

  const handleApprovePrompt = (row: any) => {
    setSelectedApprovalRow(row);
    setShowApproveConfirm(true);
  };

  const handleRemoveApprovalPrompt = (row: any) => {
    setSelectedApprovalRow(row);
    setShowRemoveApprovalConfirm(true);
  };

  const handleApproveClick = async (rowArg?: any) => {
    const targetRow = rowArg ?? selectedApprovalRow;
    const voucherId = Number(
      targetRow?.mtm_id ??
      targetRow?.smtm_id ??
      targetRow?.mtmid ??
      targetRow?.mtmId ??
      targetRow?.mid ??
      targetRow?.id ??
      0,
    );

    if (!voucherId) {
      toast.error(t('reportUiB.approvalIdNotFound'));
      return;
    }

    try {
      setApprovingId(voucherId);
      const response = await httpService.post(`${API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL}/${voucherId}`, {});
      const result = response?.data;

      if (result === '1' || result?.success) {
        toast.success(t('reportUiB.voucherApproved'));
        setShowApproveConfirm(false);
        setSelectedApprovalRow(null);
        handleActionButtonClick();
        return;
      }

      if (result === '2') {
        toast.error(t('reportUiB.voucherNotFound'));
        return;
      }

      toast.error(typeof result === 'string' ? result : t('reportUiB.voucherApprovalFailed'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('reportUiB.voucherApprovalFailed'));
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemoveApprovalClick = async (rowArg?: any) => {
    await removeVoucherApproval(rowArg ?? selectedApprovalRow, {
      onSuccess: () => {
        setShowRemoveApprovalConfirm(false);
        setSelectedApprovalRow(null);
        handleActionButtonClick();
      },
    });
  };

  const buildVoucherActionRow = (row: any) => ({
    ...row,
    vr_no: row?.vr_no ?? row?.challan_no,
    mtm_id:
      row?.mtm_id ??
      row?.smtm_id ??
      row?.mtmid ??
      row?.mtmId ??
      row?.mid ??
      row?.id,
  });

  const handlePrintVoucher = (row: any) => {
    const printableRow = buildVoucherActionRow(row);

    if (!printableRow?.vr_no || !printableRow?.mtm_id) {
      toast.error(t('reportUiB.voucherPrintDataNotFound'));
      return;
    }

    handleVoucherPrint(printableRow);
  };

  const handleChallanClick = (row: any) => {
    setChallanRow(row);
  };

  /**
   * Saves the driver, then prints the challan.
   *
   * In that order, and only that order: a challan showing a driver the sale
   * does not hold would be a document nothing in the system can account for
   * afterwards. If the save fails the paper does not print -- the driver is the
   * one thing the person at the gate came here to record.
   *
   * The paper itself is drawn here rather than fetched as a rendered page.
   * There is a Blade challan and it still answers on `api/sales/challan/{id}`,
   * but it is one fixed arrangement of one fixed set of fields, and this is
   * multi-tenant software where no two customers' challans look alike. The
   * data endpoint answers with the facts and the branch's saved layout, and
   * DocumentPrint lays it out -- so a customer who wants a weight column, or
   * their labels in Bengali, or no prices on the paper, is a layout saved in
   * the designer rather than a template file of their own.
   *
   * A branch that never opened the designer has no layout and gets the
   * built-in default, which is why this changed nobody's challan on the day it
   * went in.
   *
   * Printing in the page also retires the popup tab this used to open: nothing
   * is fetched into a new window any more, so there is no blocker to lose the
   * challan to and no blob URL to revoke.
   */
  const handleChallanConfirm = async (details: ChallanDetails) => {
    const row = challanRow;
    const { driverName, driverMobile, accName, truckFare } = details;

    // The raw id, which the endpoint scopes by company and branch before it
    // writes or reads anything -- `mtmid` and `smtm_id` are the same value.
    const mainTrxId = Number(row?.mtmid ?? row?.smtm_id ?? row?.id ?? 0);

    if (!mainTrxId) {
      toast.error(t('reportUiB.voucherNotFoundForRow'));
      return;
    }

    setSavingChallan(true);

    try {
      await httpService.post(API_SALES_CHALLAN_DRIVER_URL, {
        main_trx_id: mainTrxId,
        driver_name: driverName,
        driver_mobile: driverMobile,
        acc_name: accName,
        // null, not 0, for a box nobody filled. The server stores the
        // difference and the challan prints it: an agreed fare of nothing is a
        // zero on the paper, while no fare agreed is a blank line for the gate
        // to write on.
        truck_fare: truckFare === '' ? null : truckFare,
      });

      // Held on the row as well, so reopening the dialog before the next
      // reload shows what was just typed rather than what the list was
      // fetched with.
      row.driver_name = driverName || null;
      row.driver_mobile = driverMobile || null;
      row.acc_name = accName || null;
      row.truck_fare = truckFare === '' ? null : truckFare;
      setChallanRow(null);

      const response = await httpService.get(`${API_SALES_CHALLAN_DATA_URL}${mainTrxId}`);
      const payload = response?.data?.data?.data;

      if (!payload?.basic) {
        toast.error(t('reportUiB.challanDataNotFound'));
        return;
      }

      setChallanDoc({
        template: payload.layout ? normalizeTemplate(payload.layout) : defaultTemplate(),
        data: {
          basic: payload.basic,
          products: payload.products ?? [],
          // The voucher's branch, not the reader's: a head-office user printing
          // a depot's challan must head the paper with the depot.
          branch: payload.branch ?? undefined,
        },
      });
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
        error?.message ||
        t('reportUiB.challanPrintFailed'),
      );
    } finally {
      setSavingChallan(false);
    }
  };

  /**
   * The blank lines a numeric cell needs so its rules land level with the
   * product column's.
   *
   * The product cell draws the row's account name above its products and, when
   * there is one, a note below them -- lines the Quantity, Rate and Total cells
   * have not got. A cell whose content is shorter is centred by the table's
   * `align-middle`, which drops every rule half a line below its neighbour, so
   * the missing lines are stood in for here: invisible, but the same height.
   */
  // ⚠️ ONE ITEM, ONE CELL, as on the Purchase Ledger. With a single product
  // there are no lines to keep level, so the stand-ins and the rule are dropped:
  // the figure sits alone, centred by the row.
  const hasManyDetails = (row: any) =>
    Array.isArray(row?.sales_master?.details) && row.sales_master.details.length > 1;

  const detailTopSpacer = (row: any) =>
    hasManyDetails(row) && getRelevantCoaName(row) ? (
      <div className="mt-1 text-sm invisible select-none" aria-hidden="true">&nbsp;</div>
    ) : null;

  const detailBottomSpacer = (row: any) =>
    hasManyDetails(row) && rowNoteText(row) ? (
      <div className="invisible select-none" aria-hidden="true">&nbsp;</div>
    ) : null;

  /**
   * A rule only BETWEEN two product lines: never under the last one, note or no
   * note, and none at all for a single product (owner, 27 Dec 2026).
   */
  const detailLineClassName = (_row: any, index: number, length: number) =>
    index < length - 1 ? detailLineClass : 'leading-normal';

  // Bill charges. A real-estate branch always sees the three; any other branch
  // only the ones some row carries. Filled by the API once sales post them.
  const allChargeColumns = [
    { key: 'service_charge', header: 'Service Charge' },
    { key: 'transportation', header: 'Transportation' },
    { key: 'tds_vat', header: 'TDS / VAT' },
  ].map((c) => ({
    key: c.key,
    header: c.header,
    headerClass: 'text-right',
    cellClass: 'text-right align-middle',
    width: '110px',
    render: (row: any) => (
      <div className="text-right">
        {Number(row?.[c.key]) ? thousandSeparator(Number(row[c.key])) : ''}
      </div>
    ),
  }));
  const chargeColumns = allChargeColumns.filter(
    (c) =>
      Number(settings?.data?.branch?.business_type_id) === 9 ||
      (tableData || []).some((r: any) => Number(r?.[c.key]) > 0),
  );

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'challan_no',
      header: t('uiLabel.Chal. No. & Date'),
      width: '120px',
      headerClass: 'text-left',
      cellClass: 'text-left',
      render: (row: any) => (
        <div
          className="cursor-pointer hover:underline"
          onClick={() =>
            handleVoucherPrint({
              ...row,
              vr_no: row?.vr_no ?? row?.challan_no,
              mtm_id:
                row?.mtm_id ??
                row?.mtmid ??
                row?.mtmId ??
                row?.smtm_id ??
                row?.mid ??
                row?.id,
            })
          }
        >
          <div>{row.challan_no}</div>
          <div>{formatAppDate(row.challan_date) || row.challan_date}</div>
        </div>
      ),
    },
    {
      key: 'product_name',
      header: t('uiLabel.Product & Details'),
      // Wraps rather than being cut: the Table truncates by default.
      cellClass: 'align-middle whitespace-normal!',
      render: (row: any) => {
        const coaName = getRelevantCoaName(row);
        const details = row?.sales_master?.details ?? [];
        const detailText = rowNoteText(row);

        return (
          <div className="min-w-52 wrap-break-word align-top">
            {coaName && (
              <div className="text-sm mt-1 font-semibold">{coaName}</div>
            )}

            {/* The product lines, only when the branch shows them. The account
                above and the note below are the column's other content and
                stay either way. */}
            {showProductDetails &&
              Array.isArray(details) &&
              details.length > 0 &&
              details.map((detail: any, i: number) => (
                <div
                  key={detail?.id ?? i}
                  className={detailLineClassName(row, i, details.length)}
                >
                  {ledgerProductLabel(detail, String(stockReportType) === '1')}
                </div>
              ))}
            {/* The vehicle, where the saved paper prints it in this cell. */}
            {vehicleInDetails && row?.sales_master?.vehicle_no ? (
              <div>
                {t('uiLabel.Vehicle No')}: {formatTransportationNumber(row.sales_master.vehicle_no)}
              </div>
            ) : null}
            {detailText ? (
              <div className="text-green-500">
                <span
                  className={highlightLineClass(
                    matchHighlightRule(detailText, highlightRules),
                  )}
                >
                  {detailText}
                </span>
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'vhicle',
      header: t('reportUiB.vehicleAndOrder'),
      headerClass: 'text-left',
      cellClass: 'text-left align-top',
      width: '120px',
      render: (row: any) =>
        <div>
          <span className='block'>{formatTransportationNumber(row?.sales_master?.vehicle_no)}</span>
          <span className='text-green-500 block'>{row?.sales_master?.sales_order?.order_number}</span>
          {row?.sales_master?.sales_order?.delivery_location && (
            <span className='text-green-500 block '>{row?.sales_master?.sales_order?.delivery_location}</span>
          )}
        </div>,
    },
    {
      key: 'quantity',
      header: t('uiLabel.Quantity'),
      headerClass: 'text-right',
      cellClass: 'text-right align-middle',
      width: '120px',
      render: (row: any) => {
        const details = row?.sales_master?.details ?? [];

        return showProductDetails ? (
          <>
            {detailTopSpacer(row)}
            {details.map((detail: any, index: number) => (
              <div
                key={detail?.id ?? index}
                className={detailLineClassName(row, index, details.length)}
              >
                {thousandSeparator(detail?.quantity)} {detail?.product?.unit?.name}
              </div>
            ))}
            {detailBottomSpacer(row)}
          </>
        ) : (
          // Product information off: the invoice is one summary line, so the
          // per-product quantity gives way to a dash.
          <div>-</div>
        );
      },
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      width: '120px',
      headerClass: 'text-right',
      cellClass: 'text-right align-middle',
      render: (row: any) => {
        const details = row?.sales_master?.details ?? [];

        return showProductDetails ? (
          <>
            {detailTopSpacer(row)}
            {details.map((detail: any, index: number) => {
              const rate = detail?.sales_price;
              const total = Math.floor((detail?.quantity || 0) * (detail?.sales_price || 0));
              const shouldJoinZeroMark = isZeroAmount(rate) && isZeroAmount(total);

              return (
                <div
                  key={detail?.id ?? index}
                  className={detailLineClassName(row, index, details.length)}
                >
                  <span className={shouldJoinZeroMark ? `${joinedZeroMarkClass} border-y border-l` : undefined}>
                    {formatAmountOrZeroMark(rate)}
                  </span>
                </div>
              );
            })}
            {detailBottomSpacer(row)}
          </>
        ) : (
          <div>-</div>
        );
      },
    },
    {
      key: 'total',
      header: t('uiLabel.Total'),
      width: '130px',
      headerClass: 'text-right',
      cellClass: 'text-right align-middle',
      render: (row: any) => {
        const details = row?.sales_master?.details ?? [];

        return showProductDetails ? (
          <>
            {detailTopSpacer(row)}
            {details.map((detail: any, index: number) => {
              const rate = detail?.sales_price;
              const total = Math.floor((detail?.quantity || 0) * (detail?.sales_price || 0));
              const shouldJoinZeroMark = isZeroAmount(rate) && isZeroAmount(total);

              return (
                <div
                  key={detail?.id ?? index}
                  className={detailLineClassName(row, index, details.length)}
                >
                  <span className={shouldJoinZeroMark ? `${joinedZeroMarkClass} border-y border-r` : undefined}>
                    {formatAmountOrZeroMark(total)}
                  </span>
                </div>
              );
            })}
            {detailBottomSpacer(row)}
          </>
        ) : (
          // One summary line per invoice: the invoice's own total, once. It is
          // the gross figure -- the discount is a column of its own beside it,
          // so it is never taken off here twice.
          <div>{formatAmountOrZeroMark(row?.sales_master?.total)}</div>
        );
      },
    },
    ...chargeColumns,
    {
      key: 'discount',
      header: t('uiLabel.Discount'),
      headerClass: 'text-right',
      cellClass: 'text-right align-middle',
      width: '120px',
      render: (row: any) => {
        const masters = Array.isArray(row?.acc_transaction_master)
          ? row.acc_transaction_master
          : row?.acc_transaction_master
            ? [row.acc_transaction_master]
            : [];

        const allDetails = masters.reduce((acc: any[], m: any) => {
          if (Array.isArray(m?.acc_transaction_details)) acc.push(...m.acc_transaction_details);
          return acc;
        }, []);

        const parseNumber = (v: any) => {
          if (v == null) return NaN;
          if (typeof v === 'number') return v;
          const cleaned = String(v).replace(/[^\d.-]/g, '');
          const n = Number(cleaned);
          return Number.isFinite(n) ? n : NaN;
        };

        const totalDiscount = allDetails
          .filter((d: any) => d?.coa4_id === 23)
          .reduce((s: number, d: any) => {
            const n = parseNumber(d?.debit);
            return s + (Number.isFinite(n) ? n : 0);
          }, 0);

        return <div className="text-right">{totalDiscount ? thousandSeparator(totalDiscount) : '-'}</div>;
      },
    },
    {
      key: 'received',
      header: t('uiLabel.Received'),
      headerClass: 'text-right',
      cellClass: 'text-right align-middle',
      width: '120px',
      render: (row: any) => {
        const masters = Array.isArray(row?.acc_transaction_master)
          ? row.acc_transaction_master
          : row?.acc_transaction_master
            ? [row.acc_transaction_master]
            : [];

        const allDetails = masters.reduce((acc: any[], m: any) => {
          if (Array.isArray(m?.acc_transaction_details)) acc.push(...m.acc_transaction_details);
          return acc;
        }, []);

        const parseNumber = (v: any) => {
          if (v == null) return NaN;
          if (typeof v === 'number') return v;
          const cleaned = String(v).replace(/[^\d.-]/g, '');
          const n = Number(cleaned);
          return Number.isFinite(n) ? n : NaN;
        };

        const totalReceived = allDetails
          .filter((d: any) => d?.coa4_id === 17)
          .reduce((s: number, d: any) => {
            const n = parseNumber(d?.debit);
            return s + (Number.isFinite(n) ? n : 0);
          }, 0);

        return <div className="text-right">{totalReceived ? thousandSeparator(totalReceived) : '-'}</div>;
      },
    },
    {
      key: 'balance',
      header: t('uiLabel.Balance'),
      headerClass: 'text-right',
      cellClass: 'text-right align-middle',
      width: '120px',
      render: (row: any) => {
        const masters = Array.isArray(row?.acc_transaction_master)
          ? row.acc_transaction_master
          : row?.acc_transaction_master
            ? [row.acc_transaction_master]
            : [];

        const allDetails = masters.reduce((acc: any[], m: any) => {
          if (Array.isArray(m?.acc_transaction_details)) acc.push(...m.acc_transaction_details);
          return acc;
        }, []);

        const parseNumber = (v: any) => {
          if (v == null) return 0;
          if (typeof v === 'number') return v;
          const cleaned = String(v).replace(/[^\d.-]/g, '');
          const n = Number(cleaned);
          return Number.isFinite(n) ? n : 0;
        };

        const payment = allDetails
          .filter((d: any) => d?.coa4_id === 17)
          .reduce((s: number, d: any) => s + parseNumber(d.debit), 0);

        const discount = allDetails
          .filter((d: any) => d?.coa4_id === 23)
          .reduce((s: number, d: any) => s + parseNumber(d.debit), 0);

        const total = parseNumber(row?.sales_master?.total);
        const balance = total - payment - discount;

        return <div className="text-right">{thousandSeparator(balance)}</div>;
      },
    },
    // Branch > Feature Controls > Show Voucher Image.
    ...(showVoucherImage
      ? [
        {
          key: 'voucher_image',
          header: t('uiLabel.Voucher'),
          width: '120px',
          headerClass: 'text-center',
          // A table cell, not a flex box: as flex it lost the row's height and its
          // border, and read as several cells (owner, 31 Dec 2026). The box is inside.
          cellClass: 'text-center align-middle',
          render: (row: any) => {
            return (
              <div className="flex justify-center">
              <ImagePopup
                title={row?.remarks || ''}
                branchPad={row?.branch_id?.toString().padStart(4, '0') || ''}
                voucher_image={row?.voucher_image || ''}
              />
            </div>
            );
          },
        },
      ]
      : []),
    {
      key: 'action',
      header: t('uiLabel.Action'),
      // Icons side by side, not the ⋮ menu: approve/remove, print, challan, edit, lock at 16px + 8px gaps.
      width: "140px",
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        const voucherId = Number(
          row?.mtm_id ??
          row?.smtm_id ??
          row?.mtmid ??
          row?.mtmId ??
          row?.mid ??
          row?.id ??
          0,
        );
        const isApproved = Number(row?.is_approved ?? 0) === 1;
        const canShowApproveAction = canApproveCashbook && !!row?.vr_no && voucherId > 0;
        const canShowRemoveApprovalAction =
          canRemoveApproval && !!row?.vr_no && voucherId > 0 && isApproved;
        return (
          <VoucherActionButtons
            row={row}
            voucherId={voucherId}
            isApproved={isApproved}
            approvingId={approvingId}
            removingApprovalId={removingApprovalId}
            canShowApproveAction={canShowApproveAction}
            canShowRemoveApprovalAction={canShowRemoveApprovalAction}
            canShowPrintAction={canEditVoucher}
            canShowChallanAction={canPrintChallan && !row?.is_credit_note}
            canShowEditAction={canEditVoucher && !isApproved && !row?.is_credit_note}
            canEditVoucher={canEditVoucher}
            stopPropagation
            confirmInline
            onApprove={handleApproveClick}
            onRemoveApproval={handleRemoveApprovalClick}
            onPrint={handlePrintVoucher}
            onChallan={handleChallanClick}
            onEdit={(actionRow) => handleEditVoucher(buildVoucherActionRow(actionRow))}
          />
        );
      },
    },
  ];

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v)) return;

    // optional: min/max guard
    const safe = Math.max(1, Math.min(100, v));
    setFontSize(safe);
  };

  const handleRowsPerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v)) return;

    // A cleared box is 0 -- "All", one unbroken page. Math.max(1, ...) used to
    // turn that into a single row per sheet.
    const safe = v > 0 ? Math.min(100, v) : 0;
    setRowsPerPage(safe);
  };

  // Each row as the paper's adapter writes it -- the same row the print gets.
  const paperRows = useMemo(() => {
    if (!ledgerPaper) return null;
    const list = Array.isArray(tableData) ? tableData : [];
    const adapted = toSalesLedgerDocumentData({
      rows: list,
      showCategory: String(stockReportType) === '1',
      showProductDetails,
    }).products;
    return new Map<any, any>(list.map((row: any, index: number) => [row, adapted[index]]));
  }, [ledgerPaper, tableData, stockReportType, showProductDetails]);

  // A saved paper decides the table: its columns, then the voucher image and Action.
  // The challan number still opens the voucher.
  const shownColumns = ledgerPaper && paperRows
    ? [
        ...paperToScreenColumns(ledgerPaper, {
          rowOf: (data) => paperRows.get(data),
          linkFor: (data, row, line) =>
            line && line === String(row?.challan_no ?? '')
              ? () =>
                  handleVoucherPrint({
                    ...data,
                    vr_no: data?.vr_no ?? data?.challan_no,
                    mtm_id: data?.mtm_id ?? data?.mtmid ?? data?.mtmId ?? data?.smtm_id ?? data?.mid ?? data?.id,
                  })
              : undefined,
          // The notes keep their Highlight Rule box, wherever the paper prints them.
          lineClass: (data, _row, line) => {
            const notes = String(rowNoteText(data) ?? '').trim();
            return notes && line.includes(notes) ? highlightLineClass(matchHighlightRule(notes, highlightRules)) : '';
          },
        }),
        ...columns.filter((column: any) => ['voucher_image', 'action'].includes(column.key)),
      ]
    : columns;

  const ledgerCalc = useMemo(() => new SalesLedgerCalculator(tableData || []), [tableData]);
  const totalQuantity = ledgerCalc.getTotalQuantity();
  const totalPayment = ledgerCalc.getTotalPayment();
  const grandTotal = ledgerCalc.getGrandTotal();
  const totalBalance = ledgerCalc.getTotalBalance();
  const totalDiscount = ledgerCalc.getDiscountTotal();

  return (
    <div className="">
      <HelmetTitle title={'Sales Ledger'} />
      <div className="px-0 py-6">
        <div className="flex flex-wrap items-start gap-3 min-[1750px]:flex-nowrap min-[1750px]:items-end">
          <div className={useFilterMenuEnabled ? 'relative shrink-0' : 'w-full min-w-0'}>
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
                    ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,360px)] rounded-md ${CARD} p-4 shadow-2xl`
                    : 'w-full'
                }
              >
                <div
                  className={
                    useFilterMenuEnabled
                      ? 'space-y-3'
                      : 'grid grid-cols-1 items-end gap-3 min-[1180px]:grid-cols-12'
                  }
                >
                  <div className={useFilterMenuEnabled ? '' : 'order-1 min-w-0 min-[1180px]:col-span-3'}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Branch')}</label>
                    {branchDdlData.isLoading == true ? <Loader /> : ''}
                    <BranchDropdown
                      onChange={handleBranchChange}
                      value={branchId == null ? '' : String(branchId)}
                      className="w-full font-medium text-sm p-2 "
                      branchDdl={dropdownData}
                    />
                  </div>

                  <div className={useFilterMenuEnabled ? '' : 'order-2 min-w-0 min-[1180px]:col-span-3'}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('reportUiB.selectAccount')}</label>
                    <DdlMultiline
                      acType={''}
                      onSelect={selectedLedgerOptionHandler}
                      value={selectedLedgerOption}
                      className=""
                    />
                  </div>

                  <div className={`relative ${useFilterMenuEnabled ? '' : 'order-4 min-w-0 min-[1180px]:col-span-3'}`}>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Product')}</label>
                    <div
                      onClick={() => selectedProduct(null)}
                      className="absolute right-2 top-9 z-10 cursor-pointer"
                      title={t('uiLabel.Clear selected product')}
                    >
                      {/* <FaRotateRight size={16} className="dark:text-[rgb(var(--c-text))]" /> */}
                    </div>
                    <ProductDropdown
                      onSelect={selectedProduct}
                      value={selectedProductOption}
                      className="appearance-none "
                    />
                  </div>

                  <div className={useFilterMenuEnabled ? 'space-y-3' : 'order-6 grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 min-[1180px]:col-span-5'}>
                    <div className="min-w-0">
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
                      <InputDatePicker
                        setCurrentDate={handleStartDate}
                        className="w-full font-medium text-sm "
                        onRange={(from, to) => {
                          setStartDate(from);
                          setEndDate(to);
                        }}
                        selectedDate={startDate}
                        setSelectedDate={setStartDate}
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
                      <InputDatePicker
                        setCurrentDate={handleEndDate}
                        className="w-full font-medium text-sm "
                        selectedDate={endDate}
                        setSelectedDate={setEndDate}
                      />
                    </div>
                  </div>
                  <div className={useFilterMenuEnabled ? '' : 'order-5 min-w-0 min-[1180px]:col-span-3'}>
                    <label className="block text-sm font-medium text-[rgb(var(--c-text))]">
                      {t('uiLabel.Search')}
                    </label>
                    <SearchInput
                      search={search}
                      setSearchValue={setSearchValue}
                      className="w-full"
                    />
                  </div>
                  {!useFilterMenuEnabled && (
                    <div className="hidden">
                      <div className="min-w-0 flex-[1.1]">
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
                        <InputDatePicker
                          setCurrentDate={handleEndDate}
                          className="w-full font-medium text-sm "
                          selectedDate={endDate}
                          setSelectedDate={setEndDate}
                        />
                      </div>

                      <div className="ml-auto flex min-w-max flex-nowrap items-end gap-2 pt-6">
                        <ButtonLoading
                          onClick={handleActionButtonClick}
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
                        <PrintRowsInput
                          id="perPageInlineMd"
                          name="perPageInlineMd"
                          label=""
                          value={rowsPerPage.toString()}
                          onChange={handleRowsPerPageChange}
                          type="text"
                          className="font-medium text-sm w-20! text-center"
                        />
                        <PrintFontInput
                          id="fontSizeInlineMd"
                          name="fontSizeInlineMd"
                          label=""
                          value={fontSize.toString()}
                          onChange={handleFontSizeChange}
                          type="text"
                          className="font-medium text-sm w-20! text-center"
                        />
                        <PrintButton
                          onClick={handlePrint}
                          label={t('uiLabel.Print')}
                          className="px-6"
                          disabled={!Array.isArray(tableData) || tableData.length === 0}
                        />
                      </div>
                    </div>
                  )}

                  {/* ✅ Rows + Font + Run + Print (like your screenshot) */}
                  <div
                    className={`${useFilterMenuEnabled
                      ? 'flex flex-wrap justify-end gap-2'
                      : 'order-7 flex w-full flex-wrap items-end gap-2 min-[1180px]:col-span-7 min-[1180px]:min-w-0 min-[1180px]:flex-nowrap'
                      }`}
                  >
                    <ButtonLoading
                      onClick={handleActionButtonClick}
                      buttonLoading={buttonLoading}
                      label={t('uiLabel.Apply')}
                      icon={<FiCheckSquare />}
                      className="px-2"
                    />
                    <ButtonLoading
                      onClick={handleResetFilters}
                      buttonLoading={false}
                      label={t('uiLabel.Reset')}
                      icon={<FiRotateCcw />}
                      className="px-2"
                    />
                    {!useFilterMenuEnabled && (
                      <>
                        <PrintRowsInput
                          id="perPageInline"
                          name="perPageInline"
                          label=""
                          value={rowsPerPage.toString()}
                          onChange={handleRowsPerPageChange}
                          type="text"
                          className="font-medium text-sm w-14! text-center"
                        />
                        <PrintFontInput
                          id="fontSizeInline"
                          name="fontSizeInline"
                          label=""
                          value={fontSize.toString()}
                          onChange={handleFontSizeChange}
                          type="text"
                          className="font-medium text-sm w-14! text-center"
                        />
                        {/* Icon only, for want of room beside Apply and Reset --
                            hence the tooltip, which is all the name it has. */}
                        <PrintButton
                          onClick={handlePrint}
                          label=""
                          title={t('uiLabel.Print')}
                          disabled={!Array.isArray(tableData) || tableData.length === 0}
                        />
                      </>
                    )}
                  </div>

                  {!useFilterMenuEnabled && (
                    <div className="hidden">
                      <div className="min-w-0 flex-[1.15]">
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
                        <InputDatePicker
                          setCurrentDate={handleStartDate}
                          className="w-full font-medium text-sm "
                          onRange={(from, to) => {
                            setStartDate(from);
                            setEndDate(to);
                          }}
                          selectedDate={startDate}
                          setSelectedDate={setStartDate}
                        />
                      </div>

                      <div className="min-w-0 flex-[1.15]">
                        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
                        <InputDatePicker
                          setCurrentDate={handleEndDate}
                          className="w-full font-medium text-sm "
                          selectedDate={endDate}
                          setSelectedDate={setEndDate}
                        />
                      </div>

                      <div className="flex items-end gap-2 pt-6">
                        <ButtonLoading
                          onClick={handleActionButtonClick}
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

                      <div className="ml-auto flex items-end gap-2 pt-6">
                        <PrintRowsInput
                          id="perPageInline"
                          name="perPageInline"
                          label=""
                          value={rowsPerPage.toString()}
                          onChange={handleRowsPerPageChange}
                          type="text"
                          className="font-medium text-sm w-20! text-center"
                        />

                        <PrintFontInput
                          id="fontSizeInline"
                          name="fontSizeInline"
                          label=""
                          value={fontSize.toString()}
                          onChange={handleFontSizeChange}
                          type="text"
                          className="font-medium text-sm w-20! text-center"
                        />

                        <PrintButton
                          onClick={handlePrint}
                          label={t('uiLabel.Print')}
                          className="px-6"
                          disabled={!Array.isArray(tableData) || tableData.length === 0}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className={`${useFilterMenuEnabled ? 'hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300' : 'hidden'}`}>
            {t('uiLabel.Use the filter')}
          </div>

          {useFilterMenuEnabled && (
            <div className="ml-auto flex w-full flex-wrap items-end justify-end gap-2 md:ml-auto md:w-auto">
              {selectedLedgerOption?.label ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedLedgerOption.label}>{selectedLedgerOption.label}</span>
                </div>
              ) : null}
              {selectedProductOption?.label ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedProductOption.label}>{selectedProductOption.label}</span>
                </div>
              ) : null}
              <PrintRowsInput
                id="perPage"
                name="perPage"
                label=""
                value={rowsPerPage.toString()}
                onChange={handleRowsPerPageChange}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />

              <PrintFontInput
                id="fontSize"
                name="fontSize"
                label=""
                value={fontSize.toString()}
                onChange={handleFontSizeChange}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />

              <PrintButton
                onClick={handlePrint}
                label=""
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
            </div>
          )}
        </div>
      </div>

      <div className="overflow-y-auto">
        {ledgerData.isLoading && <Loader />}
        {/* ⚠️ THE SUMMARY IS THE TABLE'S OWN FOOT, not a strip pinned under it.
            As a div it drew two rules with no sides, in the browser's default
            border colour rather than the grid's --c-border, so the foot did not
            line up with the columns and its lines were a different colour from
            the ones they were supposed to continue. Table's `footerRows` rule
            it with the same `cell` class every detail cell uses. */}
        <Table
          columns={shownColumns}
          data={tableData || []}
          tableClassName={ledgerPaper ? PAPER_TABLE_CLASS : undefined}
          footerRows={
            tableData.length > 0
              ? [
                [
                  {
                    colSpan: shownColumns.length,
                    label: (
                      <div className="flex items-center justify-end space-x-8 whitespace-nowrap font-bold">
                        <div>{t('uiLabel.Grand Total')}</div>
                        <div className="flex space-x-8">
                          <div>
                            Quantity: {thousandSeparator(totalQuantity)}
                          </div>
                          <div>Total: {thousandSeparator(totalPayment)}</div>
                          <div>
                            Discount: {thousandSeparator(totalDiscount)}
                          </div>
                          <div>Received: {thousandSeparator(grandTotal)}</div>
                          <div>Balance: {thousandSeparator(totalBalance)}</div>
                        </div>
                      </div>
                    ),
                  },
                ],
              ]
              : undefined
          }
        />
      </div>

      <div className="hidden">
        <SalesLedgerPrint
          ref={printRef}
          rows={tableData || []}
          title={t('tabLabel.Sales Ledger')}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
          startDate={startDate ? dayjs(startDate).format('YYYY-MM-DD') : ''}
          endDate={endDate ? dayjs(endDate).format('YYYY-MM-DD') : ''}
        />
        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />

        {/* Mounted only while a challan is being printed. Left standing it
            would draw a whole document on every render of a screen that
            re-renders on every keystroke in the search box -- and there is
            nothing to draw between challans anyway. */}
        {challanDoc ? (
          <DocumentPrint
            ref={challanPrintRef}
            template={challanDoc.template}
            data={challanDoc.data}
          />
        ) : null}

        {/* Mounted only while the designed report is being printed, for the
            same reason as the challan above. */}
        {ledgerDoc ? (
          <DocumentPrint
            ref={ledgerPrintRef}
            template={ledgerDoc.template}
            data={ledgerDoc.data}
          />
        ) : null}
      </div>

      {/* Outside the `hidden` block above, not inside it. That div is
          display:none so the print components can be measured without being
          seen, and display:none on an ancestor hides everything beneath it --
          position:fixed included. A dialog put in there mounts, holds its
          state and paints nothing, which on screen is indistinguishable from a
          button that does not work. */}
      <ChallanDriverDialog
        show={!!challanRow}
        driverName={challanRow?.driver_name}
        driverMobile={challanRow?.driver_mobile}
        // The ledger row carries the sale's own columns at the top level after
        // a save, and under sales_master when it came from the list -- so both
        // are read, or reopening the dialog before a reload would show empty
        // boxes for what was just typed.
        accName={challanRow?.acc_name ?? challanRow?.sales_master?.acc_name}
        truckFare={challanRow?.truck_fare ?? challanRow?.sales_master?.truck_fare}
        challanNo={challanRow?.challan_no}
        vehicleNo={challanRow?.sales_master?.vehicle_no}
        saving={savingChallan}
        onCancel={() => setChallanRow(null)}
        onConfirm={handleChallanConfirm}
      />
    </div>
  );
};

export default SalesLedger;
