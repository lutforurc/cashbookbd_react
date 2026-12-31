import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { getPurchaseLedger } from './purchaseLedgerSlice';
import dayjs from 'dayjs';
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import ImagePopup from '../../../utils/others/ImagePopup';
import PurchaseLedgerCalculator from '../../../utils/calculators/PurchaseLedgerCalculator';
import { getRelevantCoaName } from '../utils/ledgerNameResolver';
import { ledgerProductLabel } from '../utils/ledgerProductLabel';
import { purchaseExtraCharges, purchaseInvoiceTotal } from '../utils/purchaseInvoiceTotal';
import {
  paperShowsVehicleInDetails,
} from '../utils/ledgerPaperColumns';
import { PAPER_TABLE_CLASS, paperTableColumns, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import PurchaseLedgerPrint from './PurchaseLedgerPrint';
import { useReactToPrint } from 'react-to-print';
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
} from '../../../services/apiRoutes';
import { usePrintBranch } from '../../../utils/utils-functions/printBranch';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import {
  normalizeTemplate,
} from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { toPurchaseLedgerDocumentData } from './purchaseLedgerDocumentData';
import { hasAnyPermission } from '../../../Sidebar/permissionUtils';
import { hasPermission } from '../../../utils/permissionChecker';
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
import formatDate from '../../../utils/utils-functions/formatDate';
import { formatTransportationNumber } from '../../../utils/utils-functions/formatRoleName';
import SearchInput from '../../../utils/fields/SearchInput';
import { useTranslation } from 'react-i18next';

const PURCHASE_LEDGER_FILTER_STORAGE_KEY = 'purchase-ledger-filter-state';

type PurchaseLedgerSavedFilters = {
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

const readSavedPurchaseLedgerFilters = (): PurchaseLedgerSavedFilters | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(PURCHASE_LEDGER_FILTER_STORAGE_KEY);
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
  isZeroAmount(value) ? '-' : thousandSeparator(value as number)
);

const joinedZeroMarkClass =
  'block -mx-3 border-red-600 px-3 leading-5 text-red-600';

/**
 * The rule under one product line, carried across the four columns that stack
 * products -- Product & Details, Quantity, Rate and Total. Same rule as the
 * Sales Ledger's: -mx-3/px-3 runs it to the cell edges without moving the text,
 * and the shared `leading-normal` keeps a line the same height in every column
 * so the rules land level.
 */
const detailLineClass =
  '-mx-3 border-b border-[rgb(var(--c-border))] px-3 leading-normal';

/** The note a purchase ledger row prints under its products. */
const rowNoteText = (row: any) => row?.purchase_master?.notes || '';

const PurchaseLedger = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const highlightRules = useHighlightRules();
  const navigate = useNavigate();
  // Trading's combined screen or Tiles', whichever this branch writes.
  const combinedEntryRoute = useCombinedEntryRoute();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const ledgerData = useSelector((state: any) => state.purchaseLedger);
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
  const [tableData, setTableData] = useState<any[]>([]); // Initialize as an empty array

  const [branchId, setBranchId] = useState<number | null>(null);
  // The paper's columns (Print Designer), which the screen follows.
  // The branch's saved paper (Paper Layout): with one, the table below is drawn
  // from it exactly as the paper draws it (paperScreenColumns.tsx).
  const ledgerPaper = usePaperTemplate('purchase_ledger', branchId ?? settings?.data?.branch?.id);
  const paperColumns = paperTableColumns(ledgerPaper);
  const vehicleInDetails = paperShowsVehicleInDetails(paperColumns);
  const [ledgerId, setLedgerAccount] = useState<number | null>(null);
  const [productId, setProductId] = useState<number | null>(null);
  const [selectedLedgerOption, setSelectedLedgerOption] = useState<any>(null);
  const [selectedProductOption, setSelectedProductOption] = useState<any>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const restoredFilterRef = useRef(false);
  // What the address bar asked for, and whether it has been answered once.
  const query = useReportQuery();
  const answered = useRef(false);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const { removingApprovalId, removeVoucherApproval } = useRemoveVoucherApproval();
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [selectedApprovalRow, setSelectedApprovalRow] = useState<any | null>(null);
    const [search, setSearchValue] = useState('');
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');
  const canApproveCashbook = hasAnyPermission(userPermissions, ['cashbook.approved']);
  const canRemoveApproval = hasPermission(userPermissions, 'remove.approval');
  const canEditVoucher = hasAnyPermission(userPermissions, [
    'purchase.edit',
    'sales.edit',
    'cash.received.edit',
    'cash.payment.edit',
  ]);


  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user.user.branch_id);
  }, []);

  const savePurchaseLedgerFilters = () => {
    if (typeof window === 'undefined') return;

    const filters: PurchaseLedgerSavedFilters = {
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
      PURCHASE_LEDGER_FILTER_STORAGE_KEY,
      JSON.stringify(filters),
    );
  };

  useEffect(() => {
    const savedFilters = readSavedPurchaseLedgerFilters();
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
      setTableData(Array.isArray(ledgerData?.data) ? ledgerData.data : []);
    }
  }, [ledgerData]);

  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };

  const handleStartDate = (e: any) => {
    setStartDate(e);
  };

  const handleEndDate = (e: any) => {
    setEndDate(e);
  };

  const runPurchaseLedger = () => {
    const startD = dayjs(startDate).format('YYYY-MM-DD'); // Adjust format as needed
    const endD = dayjs(endDate).format('YYYY-MM-DD'); // Adjust format as needed
    savePurchaseLedgerFilters();

    dispatch(
      getPurchaseLedger({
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

  const handleActionButtonClick = () => {
    runPurchaseLedger();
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
          getPurchaseLedger({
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
    if (option === null) {
      setProductId(null); // Reset value
      setSelectedProductOption(null);
    } else {
      setProductId(option.value); // Normal select
      setSelectedProductOption({
        value: option.value,
        label: option.label,
      });
    }
  };

  const handleResetFilters = () => {
    setLedgerAccount(null);
    setProductId(null);
    setSelectedLedgerOption(null);
    setSelectedProductOption(null);
    setFilterOpen(false);
  };

  const handleEditVoucher = (row: any) => {
    savePurchaseLedgerFilters();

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

    // Purchase Invoice has two forms behind one route. The row's stored
    // workflow rides in the query so the report reopens the form that wrote it;
    // a legacy row with none keeps the screens' own fallback.
    navigate(getVoucherEditRouteForRow(row, editTarget), { state: editState });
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
        setSelectedApprovalRow(null);
        runPurchaseLedger();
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
        setSelectedApprovalRow(null);
        runPurchaseLedger();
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



  /**
   * The blank lines a numeric cell needs so its rules land level with the
   * product column's -- the account name above the products and the note below
   * them. Same reason as the Sales Ledger's: a shorter cell is centred by the
   * table's `align-middle`, which drops every rule half a line below its
   * neighbour unless the missing lines are stood in for. The account line here
   * carries no top margin, so its stand-in has none either.
   */
  // ⚠️ ONE ITEM, ONE CELL. With a single product there are no lines to keep
  // level, so the stand-ins and the rule are dropped: the figure sits alone,
  // centred by the row, instead of in a box with empty lines above and below.
  const hasManyDetails = (row: any) =>
    Array.isArray(row?.purchase_master?.details) && row.purchase_master.details.length > 1;

  const detailTopSpacer = (row: any) =>
    hasManyDetails(row) && getRelevantCoaName(row) ? (
      <div className="text-sm invisible select-none" aria-hidden="true">&nbsp;</div>
    ) : null;

  const detailBottomSpacer = (row: any) =>
    hasManyDetails(row) && rowNoteText(row) ? (
      <div className="invisible select-none" aria-hidden="true">&nbsp;</div>
    ) : null;

  /** A rule under every product line but the row's last, as on the Sales side. */
  const detailLineClassName = (row: any, index: number, length: number) =>
    length > 1 && (index < length - 1 || rowNoteText(row)) ? detailLineClass : 'leading-normal';

  // Bill charges (Real Estate Project Purchase). A real-estate branch always sees
  // the three; any other branch only the ones some row carries, so no empty columns.
  const allChargeColumns = [
    { key: 'service_charge', header: 'Service Charge' },
    { key: 'transportation', header: 'Transportation' },
    { key: 'tds_vat', header: 'TDS / VAT' },
  ].map((c) => ({
    key: c.key,
    header: c.header,
    headerClass: 'text-right',
    cellClass: 'text-right align-center',
    width: '110px',
    render: (row: any) => (
      <div className="text-right">
        {Number(row?.[c.key]) ? thousandSeparator(Number(row[c.key])) : ''}
      </div>
    ),
  }));
  const chargeColumns = allChargeColumns.filter(
    (c) =>
      Number(settings?.data?.branch?.business_type_id) === 9 || // Real Estate: always all three
      (tableData || []).some((r: any) => Number(r?.[c.key]) > 0),
  );

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      width: '100px',
    },
    {
      key: 'challan_no',
      header: t('uiLabel.Chal. No. & Date'),
      width: '120px',
      render: (row: any) => (
        <div
          className="cursor-pointer hover:underline"
          onClick={() =>
            handleVoucherPrint({
              ...row,
              vr_no: row?.vr_no ?? row?.challan_no,
              mtm_id:
                row?.mtm_id ??
                row?.smtm_id ??
                row?.mtmid ??
                row?.mtmId ??
                row?.mid ??
                row?.id,
            })
          }
        >
          <div>{row?.challan_no}</div>
          <div>{formatAppDate(row?.challan_date) || row?.challan_date}</div>
          { row?.manual_challan_no && <hr/>}
          <div>{row?.manual_challan_no}</div>
          <div>{ formatDate(row?.manual_challan_date)}</div>
        </div>
      ),
    },

    {
      key: 'product_name',
      header: t('uiLabel.Product & Details'),
      cellClass: 'align-center',
      render: (row: any) => {
        const coaName = getRelevantCoaName(row);
        const details = Array.isArray(row?.purchase_master?.details)
          ? row.purchase_master.details
          : [];

        return (
          <div className="min-w-52 wrap-break-word align-top">
            {coaName && (
              <div className="text-sm font-semibold">
                {coaName}
              </div>
            )}
            {/* The product lines, only when the branch shows them. The account
                above and the note below are the column's other content and
                stay either way. */}
            {showProductDetails &&
              details.length > 0 &&
              details.map((detail: any, i: number) => (
                <div
                  key={detail?.id ?? i}
                  className={detailLineClassName(row, i, details.length)}
                >
                  {ledgerProductLabel(detail, String(stockReportType) === "1")}
                </div>
              ))}
            {/* The vehicle, where the saved paper prints it in this cell. */}
            {vehicleInDetails && row?.purchase_master?.vehicle_no ? (
              <div>
                {t('uiLabel.Vehicle No')}: {formatTransportationNumber(row.purchase_master.vehicle_no)}
              </div>
            ) : null}
            
            {row?.purchase_master?.notes && (
              <div className="text-green-500">
                <span
                  className={highlightLineClass(
                    matchHighlightRule(row?.purchase_master?.notes, highlightRules),
                  )}
                >
                  {row?.purchase_master?.notes}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'vehicle_no',
      header: t('reportUiB.vehicleAndOrder'),
      width: '120px',
      render: (row: any) => {
        return (
          <div className="text-left whitespace-normal wrap-break-word">
            <span className='block'>{ formatTransportationNumber(row?.purchase_master?.vehicle_no)}</span>
             <span className='text-green-500 block'>{ row?.purchase_master?.purchase_order?.order_number}</span>
             { row?.purchase_master?.purchase_order?.delivery_location && (
               <span className='text-green-500 block'>{ row?.purchase_master?.purchase_order?.delivery_location}</span>
             )}
          </div>
        );
      },
    },
    {
      key: 'quantity',
      header: t('uiLabel.Quantity'),
      headerClass: 'text-right',
      cellClass: 'text-right align-center',
      render: (row: any) => {
        if (!showProductDetails) {
          // Product information off: the invoice is one summary line.
          return <div>-</div>;
        }

        const details = row?.purchase_master?.details ?? [];

        return (
          <div>
            {detailTopSpacer(row)}
            {details.map(
              (detail: any, index: number) => (
                <div
                  key={detail?.id ?? index}
                  className={detailLineClassName(row, index, details.length)}
                >
                  <span>
                    {(thousandSeparator(detail?.quantity))}{' '}
                    {detail?.product?.unit?.name}
                  </span>
                </div>
              ),
            )}
            {detailBottomSpacer(row)}
          </div>
        );
      },
      width: '120px',
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right',
      cellClass: 'text-right align-center',
      render: (row: any) => {
        if (!showProductDetails) {
          return <div>-</div>;
        }

        const details = row?.purchase_master?.details ?? [];

        return (
          <div>
            {detailTopSpacer(row)}
            {details.map((detail: any, index: number) => {
              const rate = detail?.purchase_price;
              const total = (detail?.purchase_price || 0) * (detail?.quantity || 0);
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
          </div>
        );
      },
      width: '120px',
    },

    {
      key: 'total',
      header: t('uiLabel.Total'),
      headerClass: 'text-right',
      cellClass: 'text-right align-center',
      render: (row: any) => {
        const details = Array.isArray(row?.purchase_master?.details)
          ? row.purchase_master.details
          : [];

        if (!showProductDetails) {
          // One summary line per invoice: its own total once. The discount is
          // the column beside it and is not taken off here.
          const invoiceTotal = purchaseInvoiceTotal(row);

          return <div>{formatAmountOrZeroMark(invoiceTotal)}</div>;
        }

        return (
          <div>
            {detailTopSpacer(row)}
            {details.map((detail: any, index: number) => {
              const rate = detail?.purchase_price;
              const total = (detail?.purchase_price || 0) * (detail?.quantity || 0);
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
          </div>
        );
      },
      width: '130px',
    },
    ...chargeColumns,
    {
      key: 'discount',
      header: t('uiLabel.Discount'),
      headerClass: 'text-right',
      cellClass: 'text-right align-center',
      render: (row: any) => {
        const transaction = row?.acc_transaction_master?.find((tm: any) =>
          tm?.acc_transaction_details?.some(
            (detail: any) => detail?.coa4_id === 40,
          ),
        );
        const creditValue = transaction?.acc_transaction_details?.find(
          (detail: any) => detail?.coa4_id === 40,
        )?.credit;

        // value format করা এবং default
        // Show the discount only when there is one; otherwise leave the cell blank.
        // With product information hidden the invoice is one summary line, so a
        // missing discount reads as a dash rather than a blank.
        const displayValue = creditValue
          ? thousandSeparator(creditValue)
          : (showProductDetails ? '' : '-');

        return <div className="text-right">{displayValue}</div>;
      },
      width: '120px',
    },
    {
      key: 'acc_transaction_master',
      header: t('uiLabel.Payment'),
      headerClass: 'text-right',
      cellClass: 'text-right align-center',
      render: (row: any) => {
        const transaction = row?.acc_transaction_master?.find((tm: any) =>
          tm?.acc_transaction_details?.some(
            (detail: any) => detail?.coa4_id === 17,
          ),
        );
        const creditValue = transaction?.acc_transaction_details?.find(
          (detail: any) => detail?.coa4_id === 17,
        )?.credit;

        // value format করা এবং default
        const displayValue = creditValue
          ? thousandSeparator(creditValue)
          : '-';

        return <div className="text-right">{displayValue}</div>;
      },
      width: '120px',
    },
    {
      key: 'balance',
      header: t('uiLabel.Balance'),
      headerClass: 'text-right',
      cellClass: 'text-right align-center',
      width: '120px',
      render: (row: any) => {
        const parseNumber = (v: any) => {
          if (v == null) return 0;
          if (typeof v === 'number') return v;
          const cleaned = String(v).replace(/[^\d.-]/g, '');
          const n = Number(cleaned);
          return Number.isFinite(n) ? n : 0;
        };

        // The bill's own total, charges included -- see purchaseInvoiceTotal().
        const total = purchaseInvoiceTotal(row);

        const masters = Array.isArray(row?.acc_transaction_master)
          ? row.acc_transaction_master
          : row?.acc_transaction_master
            ? [row.acc_transaction_master]
            : [];
        const allDetails = masters.reduce((acc: any[], m: any) => {
          if (Array.isArray(m?.acc_transaction_details)) acc.push(...m.acc_transaction_details);
          return acc;
        }, []);

        // Payment (cash/bank credit, coa4_id 17) and purchase discount (coa4_id 40 credit).
        const payment = allDetails
          .filter((d: any) => d?.coa4_id === 17)
          .reduce((s: number, d: any) => s + parseNumber(d?.credit), 0);
        const discount = allDetails
          .filter((d: any) => d?.coa4_id === 40)
          .reduce((s: number, d: any) => s + parseNumber(d?.credit), 0);

        const balance = total + purchaseExtraCharges(row) - payment - discount;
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
      // Icons side by side, not the ⋮ menu: approve/remove, print, edit, lock at 16px + 8px gaps.
      width: "120px",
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
            canShowEditAction={canEditVoucher && !isApproved}
            canEditVoucher={canEditVoucher}
            stopPropagation
            confirmInline
            onApprove={handleApproveClick}
            onRemoveApproval={handleRemoveApprovalClick}
            onPrint={handlePrintVoucher}
            onEdit={handleEditVoucher}
          />
        );
      },
    },
  ];

  // The paper this screen printed before there was a designer to print it from,
  // and still the one it prints unless the branch has saved a layout -- see
  // handlePrint below, which is the name the print buttons already call.
  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Purchase Ledger'),
  });

  // The report about to be printed through a saved layout. Held with its data
  // and cleared after printing, so a second print cannot go out carrying the
  // first one's rows.
  const [ledgerDoc, setLedgerDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);

  const ledgerPrintRef = useRef<HTMLDivElement>(null);
  const printLedgerDoc = useReactToPrint({
    contentRef: ledgerPrintRef,
    documentTitle: t('tabLabel.Purchase Ledger'),
    onAfterPrint: () => setLedgerDoc(null),
  });

  // Prints once the report is on the page -- react-to-print copies the DOM as
  // it stands, and the short wait is for the letterhead image, which BranchPad
  // loads rather than renders inline. Same shape as the sales ledger.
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
   * ⚠️ THE LAYOUT IS FETCHED AT THE CLICK, not when the screen loaded -- a
   * column changed in the designer a minute ago should print without a reload.
   *
   * ⚠️ AND EVERY FAILURE FALLS THROUGH TO THE OLD PAPER: no layout saved, a
   * server a patch behind, a dropped connection. The report is what somebody
   * came here for.
   *
   * Rows per page and Font size are the screen's own and are applied over the
   * layout; every other setting is the saved layout's.
   */
  const handlePrint = async () => {
    if (!Array.isArray(tableData) || tableData.length === 0) {
      printBespoke();
      return;
    }

    let layout: any = null;

    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/purchase_ledger`, {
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

    const template = normalizeTemplate(layout, 'purchase_ledger');

    setLedgerDoc({
      template: { ...template, rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
      data: toPurchaseLedgerDocumentData({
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

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v)) return;

    // optional: min/max guard
    const safe = Math.max(1, Math.min(100, v));
    setPerPage(safe);
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v)) return;

    // optional: min/max guard
    const safe = Math.max(1, Math.min(100, v));
    setFontSize(safe);
  };

  // Each row as the paper's adapter writes it -- the same row the print gets.
  const paperRows = useMemo(() => {
    if (!ledgerPaper) return null;
    const list = Array.isArray(tableData) ? tableData : [];
    const adapted = toPurchaseLedgerDocumentData({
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
                    mtm_id: data?.mtm_id ?? data?.smtm_id ?? data?.mtmid ?? data?.mtmId ?? data?.mid ?? data?.id,
                  })
              : undefined,
          // The notes keep their Highlight Rule box, wherever the paper prints them.
          lineClass: (data, _row, line) => {
            const notes = String(data?.purchase_master?.notes ?? '').trim();
            return notes && line.includes(notes) ? highlightLineClass(matchHighlightRule(notes, highlightRules)) : '';
          },
        }),
        ...columns.filter((column: any) => ['voucher_image', 'action'].includes(column.key)),
      ]
    : columns;

  const purchaseCalc = new PurchaseLedgerCalculator(tableData || []);
  const totalQuantity = purchaseCalc.getTotalQuantity();
  const totalPayment = purchaseCalc.getTotalPayment();
  const grandTotal = purchaseCalc.getGrandTotal();
  const discountTotal = purchaseCalc.getDiscountTotal();
  const extraChargeTotal = (tableData || []).reduce(
    (sum: number, r: any) => sum + purchaseExtraCharges(r),
    0,
  );

  return (
    <div className="">
      <HelmetTitle title={'Purchase Ledger'} />
      <div className="px-0 py-6 ">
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
 className="appearance-none "
 value={selectedProductOption}
                    />
                  </div>

                  <div className={useFilterMenuEnabled ? 'space-y-3' : 'order-6 grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 min-[1180px]:col-span-5'}>
                    <div className="min-w-0">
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
                          className="px-4"
                          icon ={<FiRotateCcw />}
                        />
                        <PrintRowsInput
 id="perPageInline"
 name="perPageInline"
 label=""
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type="text"
 className="font-medium text-sm w-20! min-w-[80px] text-center"
                        />
                        <PrintFontInput
 id="fontSizeInline"
 name="fontSizeInline"
 label=""
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type="text"
 className="font-medium text-sm w-20! min-w-[80px] text-center"
                        />
                        <PrintButton
                          onClick={handlePrint}
                          label={t('uiLabel.Print')}
                          className="min-w-[80px]! px-6"
                          disabled={!Array.isArray(tableData) || tableData.length === 0}
                        />
                      </div>
                    </div>
                  )}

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
 id="perPageInlineLg"
 name="perPageInlineLg"
 label=""
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type="text"
 className="font-medium text-sm w-14! text-center"
                        />
                        <PrintFontInput
 id="fontSizeInlineLg"
 name="fontSizeInlineLg"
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
 id="perPageInlineLg"
 name="perPageInlineLg"
 label=""
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type="text"
 className="font-medium text-sm w-20! min-w-[80px] text-center"
                        />
                        <PrintFontInput
 id="fontSizeInlineLg"
 name="fontSizeInlineLg"
 label=""
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type="text"
 className="font-medium text-sm w-20! min-w-[80px] text-center"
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
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type="text"
 className="font-medium text-sm w-20! min-w-[80px] text-center"
              />
              <PrintFontInput
 id="fontSize"
 name="fontSize"
 label=""
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type="text"
 className="font-medium text-sm w-20! min-w-[80px] text-center"
              />
              <PrintButton
                onClick={handlePrint}
                label={t('uiLabel.Print')}
                className="px-6"
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
            </div>
          )}
        </div>
      </div>
      <div className="overflow-y-auto">
        {ledgerData.isLoading && <Loader />}
        {/* ⚠️ THE SUMMARY IS THE TABLE'S OWN FOOT -- same note as
            SalesLedger.tsx: outside the table it was ruled in the browser's
            default border colour with no sides, so it matched neither the
            columns nor the grid it sat under. */}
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
                              Discount: {thousandSeparator(discountTotal)}
                            </div>
                            <div>Payment: {thousandSeparator(grandTotal)}</div>
                            <div>
                              Balance:{" "}
                              {thousandSeparator(
                                totalPayment + extraChargeTotal - grandTotal - discountTotal
                              )}
                            </div>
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
        <PurchaseLedgerPrint
          ref={printRef}
          rows={tableData || []}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
          title={t('tabLabel.Purchase Ledger')}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
        />
        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
        />

        {/* Mounted only while the designed report is being printed: left
            standing it would draw a whole report on every render of a screen
            that re-renders on every keystroke in the search box. */}
        {ledgerDoc ? (
          <DocumentPrint
            ref={ledgerPrintRef}
            template={ledgerDoc.template}
            data={ledgerDoc.data}
          />
        ) : null}
      </div>
    </div>
  );
};

export default PurchaseLedger;
