import { useEffect, useMemo, useRef, useState } from 'react';
import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import dayjs from 'dayjs';
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import Loader from '../../../../common/Loader';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import SearchInput from '../../../utils/fields/SearchInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import Table from '../../../utils/others/Table';
import { useHighlightRules } from '../../../utils/highlight/useHighlightRules';
import { matchHighlightRule, highlightLineClass } from '../../../utils/highlight/highlightRules';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import {
  clearCustomerSupplierStatement,
  fetchCustomerSupplierStatement,
  setRowApproval,
} from './ledgerWithProductSlice';
import LedgerWithProductPrint from './LedgerWithProductPrint';
import { toLedgerDetailsDocumentData } from './ledgerDetailsDocumentData';
import { paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import httpService from '../../../services/httpService';
import {
  API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL,
  API_PRINT_TEMPLATE_URL,
} from '../../../services/apiRoutes';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import {
  useRemoveVoucherApproval,
  useVoucherPrint,
  VoucherActionButtons,
} from '../../vouchers';
import { hasAnyPermission, hasPermission } from '../../../Sidebar/permissionUtils';
import { canEditVoucherRow } from '../../../utils/utils-functions/voucherEditPermission';
import {
  buildVoucherAutoEditStateForRow,
  getEditableVoucherNo,
  getVoucherEditRouteForRow,
  getVoucherEditTargetForRow,
} from '../../../utils/utils-functions/voucherEditNavigation';
import { FiCheckSquare, FiDownload, FiFilter, FiRotateCcw } from 'react-icons/fi';
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import { formatTransportationNumber } from '../../../utils/utils-functions/formatRoleName';
import TransactionTypes from '../../../utils/utils-functions/TransactionTypes';
import type {
  LedgerWithProductReportData,
  LedgerWithProductRow,
  LedgerWithProductSummary,
} from './ledgerWithProductTypes';
import {
  buildRowsWithRunningBalance,
  getFooterTotals,
  getCreditColumnValue,
  getDebitColumnValue,
  getInvoiceAmountValue,
  getPurchaseAmount,
  getPurchaseQty,
  getSalesAmount,
  getSalesQty,
  getTransactionTypeLabel,
  isInvoiceRow,
  parseAmount,
  shouldShowZeroProductAmountMark,
  isZeroAmount,
} from './ledgerWithProductUtils';
import { useTranslation } from 'react-i18next';

const formatAmountOrZeroMark = (value: unknown) =>
  isZeroAmount(value) ? '-' : thousandSeparator(value);

const joinedZeroMarkClass =
  'block -mx-3 border-red-600 px-3 leading-5 text-red-600';

const numberControlClass =
  'font-medium text-sm w-20! text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

const escapeExcelHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const excelCell = (
  value: unknown,
  tag: 'td' | 'th' = 'td',
  align: 'left' | 'right' | 'center' = 'left',
  extraStyle = '',
) =>
  `<${tag} style="border:.5pt solid rgb(var(--c-gray-300));padding:3px;text-align:${align};vertical-align:top;${extraStyle}">${escapeExcelHtml(
    value,
  )}</${tag}>`;

const downloadExcelHtml = (html: string, filename: string) => {
  const blob = new Blob([html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * The filter panel, kept for the trip to a voucher's edit screen and back.
 *
 * ⚠️ PRESSING EDIT LEAVES THIS SCREEN rather than covering it, and coming back
 * mounts it afresh. The statement is still on the page when it does -- the rows
 * live in the store -- but every box in the panel starts empty, so the reader
 * is shown rows they can no longer identify and cannot search for again. The
 * plain Ledger keeps its filters the same way, in the tab.
 */
const LEDGER_PRODUCT_FILTER_KEY = 'ledger-with-product-filters';

type SavedLedgerFilters = {
  branchId?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  partyId?: number | null;
  partyLabel?: string | null;
  productId?: number | null;
  selectedProductOption?: { value: any; label: any } | null;
  transactionType?: string | null;
  search?: string | null;
};

const readSavedLedgerFilters = (): SavedLedgerFilters | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(LEDGER_PRODUCT_FILTER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/** A saved id comes back as a string from JSON; blank and null are not 0. */
const toSavedNumber = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseSavedDate = (value?: string | null) => {
  if (!value) return null;

  const [year, month, day] = String(value).split('-').map(Number);
  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
};

const LedgerWithProduct = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const highlightRules = useHighlightRules();
  const branchDdlData: any = useSelector((state: any) => state.branchDdl);
  const statementState: any = useSelector(
    (state: any) => state.customerSupplierStatement,
  );
  const settings = useSelector((state: any) => state.settings);
  const mobileFormat = useMobileFormat();
  const navigate = useNavigate();
  const useFilterMenuEnabled = isUserFeatureEnabled(
    settings,
    'use_filter_parameter',
  );

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [defaultBranchId, setDefaultBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [defaultStartDate, setDefaultStartDate] = useState<Date | null>(null);
  const [defaultEndDate, setDefaultEndDate] = useState<Date | null>(null);
  const [partyId, setPartyId] = useState<number | null>(null);
  const [partyLabel, setPartyLabel] = useState<string>('');
  const [ledgerSelectKey, setLedgerSelectKey] = useState(0);
  const [productId, setProductId] = useState<number | null>(null);
  const [selectedProductOption, setSelectedProductOption] = useState<any>(null);
  const [transactionType, setTransactionType] = useState('');
  // Empty by default, which now means the sheet decides how many rows it
  // holds. Ten was set for the tallest row a ledger can carry -- three
  // lines of description -- so a statement of one-line entries printed a
  // third of a page and ran to twenty-four sheets.
  const [rowsPerPage, setRowsPerPage] = useState<string>('');
  const [fontSize, setFontSize] = useState<string>('10');
  const [filterOpen, setFilterOpen] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  // The same four rights the plain Ledger's Action column reads: these are the
  // same vouchers, listed for one party instead of one account at a time.
  const userPermissions = settings?.data?.permissions || [];
  const canApproveCashbook = hasAnyPermission(userPermissions, ['cashbook.approved']);
  const canRemoveApproval = hasPermission(userPermissions, 'remove.approval');
  const { removingApprovalId, removeVoucherApproval, getVoucherId } =
    useRemoveVoucherApproval();
  const [modalTitle, setModalTitle] = useState('Notice');
  const [modalMessage, setModalMessage] = useState<React.ReactNode>('');

  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  // Set while the dates came back from the tab rather than from the server's
  // transaction date, so the branch effect below leaves them alone.
  const restoredDatesRef = useRef(false);
  // The save effect runs once on mount, before the restore above has been
  // rendered in -- writing then would store the empty panel over the saved one.
  const skipFirstFilterSaveRef = useRef(true);

  const openMessageModal = (title: string, message: React.ReactNode) => {
    setModalTitle(title);
    setModalMessage(message);
    setShowMessageModal(true);
  };

  const focusNextField = (nextFieldId: string) => {
    setTimeout(() => {
      document.getElementById(nextFieldId)?.focus();
    }, 0);
  };

  const handleSelectChange = (
    event: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    setTransactionType(event.target.value);
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    const userBranchId = Number(user?.user?.branch_id) || null;
    const saved = readSavedLedgerFilters();
    const savedStartDate = parseSavedDate(saved?.startDate);
    const savedEndDate = parseSavedDate(saved?.endDate);

    restoredDatesRef.current = Boolean(savedStartDate && savedEndDate);

    setBranchId(toSavedNumber(saved?.branchId) ?? userBranchId);
    setDefaultBranchId(userBranchId);
    setPartyId(toSavedNumber(saved?.partyId));
    setPartyLabel(saved?.partyLabel || '');
    setProductId(toSavedNumber(saved?.productId));
    setSelectedProductOption(saved?.selectedProductOption || null);
    setTransactionType(saved?.transactionType || '');
    setSearch(saved?.search || '');
    setStartDate(savedStartDate);
    setEndDate(savedEndDate);
  }, []);

  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;
    if (!protectedData) return;

    if (Array.isArray(protectedData?.data)) {
      setDropdownData(protectedData.data);
    }

    if (protectedData?.transactionDate) {
      const [day, month, year] = protectedData.transactionDate.split('/');
      const parsedEndDate = new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
      );
      const parsedStartDate = new Date(Number(year), Number(month) - 1, 1);
      if (!restoredDatesRef.current) {
        setStartDate(parsedStartDate);
        setEndDate(parsedEndDate);
      }
      setDefaultStartDate(parsedStartDate);
      setDefaultEndDate(parsedEndDate);
    }
  }, [branchDdlData?.protectedData]);

  const reportData: LedgerWithProductReportData = statementState?.data || {};
  const rawRows: LedgerWithProductRow[] = Array.isArray(reportData?.rows) ? reportData.rows : [];
  const rawSummary: LedgerWithProductSummary = reportData?.summary || {};
  const party = reportData?.party || {};

  const rows = useMemo(
    () => buildRowsWithRunningBalance(rawRows, rawSummary),
    [rawRows, rawSummary],
  );

  /**
   * What the search looks through, and what it leaves alone.
   *
   * ⚠️ IT FILTERS ON SCREEN, IT DOES NOT ASK THE SERVER AGAIN. A report in
   * flight takes the whole table off the screen (see the Action column's own
   * note), so a search that re-ran it would blink every row out on each
   * keystroke -- the very thing this screen was just cured of. One party's
   * statement is a few hundred rows and is already in hand.
   *
   * What is searched is what is on the screen. The vehicle number is matched as
   * it is PRINTED as well as as it is stored -- the column shows "DMT 20-2650"
   * for a stored "DMT-20-2650" -- and so is the rate, which is printed with its
   * thousands separators. Commas are dropped from both sides of the comparison
   * so "1234.50" finds a printed "1,234.50" and either way round works.
   *
   * The running and closing balances stay the statement's own; the column sums
   * follow what is shown. A filter
   * that recomputed them would put a balance on screen that belongs to no row.
   * The printed sheet follows the search, though: five rows on the screen and
   * two hundred on the paper is the whole statement printed by mistake.
   */
  const [search, setSearch] = useState('');

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase().replace(/,/g, '');

    if (!term) return rows;

    return rows.filter((row: any) =>
      [
        row?.vr_no,
        row?.order_number,
        row?.truck_no,
        formatTransportationNumber(row?.truck_no || ''),
        row?.rate,
        thousandSeparator(Number(row?.rate || 0)),
      ].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .replace(/,/g, '')
          .includes(term),
      ),
    );
  }, [rows, search]);

  /**
   * What the first column counts.
   *
   * ⚠️ THE NUMBER IS THE SERVER'S, WHICH IS WHY A SEARCH LOOKS SHUFFLED. The
   * server numbers the statement it built -- 1, 2, 3 ... -- so the five rows a
   * search leaves behind arrive numbered 3, 17, 22, 41, 60. While a search is
   * on they are counted again from one, and while it is off nothing is touched:
   * the opening row carries no number of its own, so counting it would shift
   * every row below it by one on a statement nobody asked to change.
   */
  const numberedRows = useMemo(
    () =>
      search.trim()
        ? visibleRows.map((row, index) => ({ ...row, sl_number: index + 1 }))
        : rows,
    [rows, visibleRows, search],
  );

  /**
   * The panel is written to the tab's own storage on every change, so that
   * coming back from a voucher's edit screen finds the boxes as they were. The
   * statement itself is not stored: it is already in the store, and a box that
   * disagrees with the rows under it is the thing this avoids.
   */
  useEffect(() => {
    if (skipFirstFilterSaveRef.current) {
      skipFirstFilterSaveRef.current = false;
      return;
    }

    if (typeof window === 'undefined') return;

    const filters: SavedLedgerFilters = {
      branchId,
      startDate: startDate ? dayjs(startDate).format('YYYY-MM-DD') : null,
      endDate: endDate ? dayjs(endDate).format('YYYY-MM-DD') : null,
      partyId,
      partyLabel,
      productId,
      selectedProductOption,
      transactionType,
      search,
    };

    window.sessionStorage.setItem(
      LEDGER_PRODUCT_FILTER_KEY,
      JSON.stringify(filters),
    );
  }, [
    branchId,
    startDate,
    endDate,
    partyId,
    partyLabel,
    productId,
    selectedProductOption,
    transactionType,
    search,
  ]);

  const summary = useMemo(
    () => ({
      ...rawSummary,
      // The closing is the statement's own; every sum below is of what is shown.
      closing_balance: getFooterTotals(rows, rawSummary?.opening_balance).closing,
      qty: numberedRows.reduce(
        (sum: number, row: any) => sum + Number(row?.quantity || 0),
        0,
      ),
      purchase_qty: numberedRows.reduce(
        (sum: number, row: any) => sum + getPurchaseQty(row),
        0,
      ),
      sales_qty: numberedRows.reduce(
        (sum: number, row: any) => sum + getSalesQty(row),
        0,
      ),
      purchase_amt: numberedRows.reduce(
        (sum: number, row: any) => sum + getPurchaseAmount(row),
        0,
      ),
      sales_amt: numberedRows.reduce(
        (sum: number, row: any) => sum + getSalesAmount(row),
        0,
      ),
      inv_amt: numberedRows.reduce(
        (sum: number, row: any) => sum + getInvoiceAmountValue(row),
        0,
      ),
      total_amount: numberedRows.reduce(
        (sum: number, row: any) => sum + Number(row?.total || 0),
        0,
      ),
      total_received: numberedRows.reduce(
        (sum: number, row: any) => sum + Number(row?.received || 0),
        0,
      ),
      total_payment: numberedRows.reduce(
        (sum: number, row: any) => sum + Number(row?.payment || 0),
        0,
      ),
    }),
    [rawSummary, rows, numberedRows],
  );
  const footerTotals = getFooterTotals(numberedRows, summary?.opening_balance);
  const footerReceivedValue = footerTotals.debit;
  const footerPaymentValue = footerTotals.credit;
  const footerClosingValue = summary.closing_balance;

  const hasLoaded = !!statementState?.data;
  const hasTransactions = rows.length > 1;

  /**
   * The ledger box's own selection, rebuilt from the two things kept for it.
   * It exists because the box is told what to show rather than holding the
   * choice itself -- without it a party that came back from a saved filter
   * would load the right statement under an empty box.
   */
  const ledgerOption = useMemo(
    () => (partyId ? { value: partyId, label: partyLabel } : null),
    [partyId, partyLabel],
  );

  const branchName = useMemo(() => {
    const selected = dropdownData.find(
      (branch: any) => Number(branch.id) === Number(branchId),
    );
    return selected?.name || t('reportUiB.selectedBranch');
  }, [dropdownData, branchId]);

  const transactionTypeLabel =
    (
      {
        '1': 'Received',
        '2': 'Payment',
        '3': 'Sales',
        '4': 'Purchase',
      } as Record<string, string>
    )[transactionType] || 'All';
  /**
   * How many rows a printed page carries, or 0 for "do not split at all".
   *
   * Left empty, the statement prints as one continuous run and the browser
   * breaks it across sheets wherever it lands -- which is what somebody wants
   * when they are reading the whole ledger rather than filing a fixed-size
   * page. The print component already treats a size of 0 as one page of
   * everything, so nothing downstream needed teaching.
   */
  const effectiveRowsPerPage = Math.max(Number(rowsPerPage.trim() || 0) || 0, 0);
  const effectiveFontSize = Math.max(Number(fontSize) || 10, 1);

  const handleRun = async () => {
    if (!branchId) {
      openMessageModal(t('reportUiB.validation'), t('reportUiB.selectBranch'));
      return;
    }
    if (!partyId) {
      openMessageModal(t('reportUiB.validation'), t('reportUiB.selectCustomerOrSupplier'));
      return;
    }
    if (!startDate || !endDate) {
      openMessageModal(t('reportUiB.validation'), t('reportUiB.selectDates'));
      return;
    }

    const action = await dispatch(
      fetchCustomerSupplierStatement({
        branchId: Number(branchId),
        partyId: Number(partyId),
        productId,
        itemId: productId,
        transactionType,
        startDate: dayjs(startDate).format('YYYY-MM-DD'),
        endDate: dayjs(endDate).format('YYYY-MM-DD'),
      }) as any,
    );

    if (action?.meta?.requestStatus !== 'fulfilled') {
      openMessageModal(
        t('reportUiB.reportLoadFailedTitle'),
        action?.payload || t('reportUiB.reportLoadFailed'),
      );
      return;
    }

    setFilterOpen(false);
  };

  const handleResetFilters = () => {
    setBranchId(defaultBranchId);
    setStartDate(defaultStartDate);
    setEndDate(defaultEndDate);
    setPartyId(null);
    setPartyLabel('');
    setLedgerSelectKey((prev) => prev + 1);
    setProductId(null);
    setSelectedProductOption(null);
    setTransactionType('');
    setSearch('');
    dispatch(clearCustomerSupplierStatement());
    setFilterOpen(false);
  };

  /**
   * The row actions the plain Ledger offers, on the same vouchers.
   *
   * This statement lists one party's account -- the same rows the Ledger lists
   * per account -- so a voucher that may be approved, un-approved or edited
   * there may be here. Nothing new is invented for it: the approve endpoint,
   * the remove-approval hook and the edit-navigation helpers are the ones the
   * other five report screens already share.
   *
   * ⚠️ NEITHER OF THESE RE-RUNS THE REPORT. Both used to call handleRun(), and
   * a report in flight takes the whole table off the screen (the loading gate
   * below) -- so one icon changed and every other row vanished and came back.
   * The flag is patched on its own row instead; the icons re-render from it,
   * and the row the reader was looking at stays where it was.
   */
  const handleApproveClick = async (row: any) => {
    const voucherId = getVoucherId(row);

    if (!voucherId) {
      toast.error(t('reportUiB.approvalIdNotFound'));
      return;
    }

    try {
      setApprovingId(voucherId);
      const response = await httpService.post(
        `${API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL}/${voucherId}`,
        {},
      );
      const result = response?.data;

      if (result === '1' || result?.success) {
        dispatch(setRowApproval({ voucherId, isApproved: true }));
        toast.success(t('reportUiB.voucherApproved'));
        return;
      }

      if (result === '2') {
        toast.error(t('reportUiB.voucherNotFound'));
        return;
      }

      toast.error(typeof result === 'string' ? result : t('reportUiB.voucherApprovalFailed'));
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || error?.message || t('reportUiB.voucherApprovalFailed'),
      );
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemoveApprovalClick = async (row: any) => {
    const voucherId = getVoucherId(row);

    await removeVoucherApproval(row, {
      onSuccess: () =>
        dispatch(setRowApproval({ voucherId, isApproved: false })),
    });
  };

  const handleEditVoucher = (row: any) => {
    const voucherNo = getEditableVoucherNo(row);
    /**
     * ⚠️ The number cannot say which pair of screens -- its prefix is the
     * voucher type, so money banked on the Bank Received screen is numbered
     * 1-... exactly as a cash receipt is. This report does not mark the row
     * yet, so the flag is false and the cash screens open, which is the same
     * fallback the plain Ledger takes against a server that does not send it.
     */
    const openOnBankScreen = row?.is_bank_voucher === true;
    const editTarget = getVoucherEditTargetForRow(row, { bank: openOnBankScreen });
    const editState = buildVoucherAutoEditStateForRow(row, { bank: openOnBankScreen });

    if (!voucherNo || !editTarget || !editState) {
      toast.error(t('reportUiB.editRouteNotFound'));
      return;
    }

    navigate(getVoucherEditRouteForRow(row, editTarget), { state: editState });
  };

  const selectedProduct = (option: any) => {
    if (!option) {
      setProductId(null);
      setSelectedProductOption(null);
      return;
    }

    setProductId(Number(option.value));
    setSelectedProductOption({
      value: option.value,
      label: option.label,
    });
  };

  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('uiLabel.Customer Supplier Statement'),
  });

  // The statement about to be printed through a saved layout, held with its
  // data and cleared afterwards so a second print cannot go out carrying the
  // first one's rows.
  const [ledgerDoc, setLedgerDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);

  const ledgerPrintRef = useRef<HTMLDivElement>(null);
  const printLedgerDoc = useReactToPrint({
    contentRef: ledgerPrintRef,
    documentTitle: t('tabLabel.Ledger Details'),
    onAfterPrint: () => setLedgerDoc(null),
  });

  /**
   * Prints once the statement is actually on the page.
   *
   * react-to-print copies what is in the DOM the moment it is called, so
   * calling it in the same breath as setLedgerDoc would copy nothing at all on
   * the first print. An effect runs after React has committed, and the short
   * wait after that is for the letterhead image, which PadPrinting loads rather
   * than renders inline.
   */
  useEffect(() => {
    if (!ledgerDoc) return undefined;
    const timer = setTimeout(() => printLedgerDoc(), 250);
    return () => clearTimeout(timer);
  }, [ledgerDoc]);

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
   */
  const handlePrint = async () => {
    if (!rows.length) {
      printBespoke();
      return;
    }

    let layout: any = null;

    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/ledger_details`, {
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

    const template = normalizeTemplate(layout, 'ledger_details');

    // The two knobs the screen still owns are applied over the layout: Rows per
    // page and Font size. Everything else -- the columns, their wording, the
    // margins -- is the saved layout's, which is the point of having saved one.
    setLedgerDoc({
      template: { ...template, rowsPerPage: effectiveRowsPerPage, fontSize: effectiveFontSize },
      data: toLedgerDetailsDocumentData({
        rows: numberedRows,
        summary,
        partyName: party?.name || partyLabel,
        ledgerPage: party?.ledger_page,
        mobile: party?.mobile,
        address: party?.manual_address,
        productName: selectedProductOption?.label || 'All',
        transactionTypeLabel,
        startDate,
        endDate,
        branchName,
      }),
    });
  };

  const handleExcelExport = () => {
    if (!rows.length) {
      openMessageModal(t('uiLabel.Export'), t('reportUiB.nothingToExport'));
      return;
    }

    const dateRange = `${startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'} to ${endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'
      }`;
    const tableRows = numberedRows
      .map((row) => {
        const description = [
          row.cash_transaction_type
            ? `[${getTransactionTypeLabel(row.cash_transaction_type)}]`
            : '',
          getTransactionTypeLabel(row.transaction_name),
          row.sales_item_name ? `(${row.sales_item_name})` : '',
          row.remarks,
          row.order_number,
        ]
          .filter(Boolean)
          .join(' ');

        return `<tr>
          ${excelCell(row.sl_number || '', 'td', 'right')}
          ${excelCell(row.vr_no || '')}
          ${excelCell(row.vr_date || '')}
          ${excelCell(description)}
          ${excelCell(formatTransportationNumber(row.truck_no || ''))}
          ${excelCell(getPurchaseQty(row) || '', 'td', 'right')}
          ${excelCell(getSalesQty(row) || '', 'td', 'right')}
          ${excelCell(Number(row.rate || 0) || '', 'td', 'right')}
          ${excelCell(getPurchaseAmount(row) || '', 'td', 'right')}
          ${excelCell(getSalesAmount(row) || '', 'td', 'right')}
          ${excelCell(getInvoiceAmountValue(row) || '', 'td', 'right')}
          ${excelCell(getDebitColumnValue(row) || '', 'td', 'right')}
          ${excelCell(getCreditColumnValue(row) || '', 'td', 'right')}
          ${excelCell(parseAmount(row.running_balance ?? row.balance), 'td', 'right')}
        </tr>`;
      })
      .join('');

    const summaryRow = `<tr>
      ${excelCell('Opening', 'th')}
      ${excelCell(Number(summary?.opening_balance || 0), 'td', 'right')}
      ${excelCell('Pur. Qty', 'th')}
      ${excelCell(Number(summary?.purchase_qty || 0), 'td', 'right')}
      ${excelCell('Sal. Qty', 'th')}
      ${excelCell(Number(summary?.sales_qty || 0), 'td', 'right')}
      ${excelCell('Pur. Amt', 'th')}
      ${excelCell(Number(summary?.purchase_amt || 0), 'td', 'right')}
      ${excelCell('Sal. Amt', 'th')}
      ${excelCell(Number(summary?.sales_amt || 0), 'td', 'right')}
      ${excelCell('Inv. Amt', 'th')}
      ${excelCell(Number(summary?.inv_amt || 0), 'td', 'right')}
      ${excelCell('Debit', 'th')}
      ${excelCell(footerReceivedValue, 'td', 'right')}
      ${excelCell('Credit', 'th')}
      ${excelCell(footerPaymentValue, 'td', 'right')}
      ${excelCell('Closing', 'th')}
      ${excelCell(footerClosingValue, 'td', 'right')}
    </tr>`;

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11px; }
            .sheet th { background: rgb(var(--c-gray-100)); font-weight: 700; }
            .title { font-size: 16px; font-weight: 700; text-align: center; }
          </style>
        </head>
        <body>
          <table class="sheet">
            <colgroup>
              <col style="width:55px" />
              <col style="width:130px" />
              <col style="width:95px" />
              <col style="width:430px" />
              <col style="width:120px" />
              <col style="width:90px" />
              <col style="width:90px" />
              <col style="width:90px" />
              <col style="width:105px" />
              <col style="width:105px" />
              <col style="width:105px" />
              <col style="width:105px" />
              <col style="width:105px" />
              <col style="width:105px" />
            </colgroup>
            <tr>
              <th colspan="14" style="border:.5pt solid rgb(var(--c-gray-300));padding:5px;text-align:center;font-size:16px;font-weight:700;">
                {t('tabLabel.Ledger Details')}
              </th>
            </tr>
            <tr>
              ${excelCell('Branch', 'th')}
              ${excelCell(branchName)}
              ${excelCell('Ledger', 'th')}
              ${excelCell(party?.name || partyLabel || '-', 'td', 'left', 'font-weight:700;')}
            </tr>
            <tr>
              ${excelCell('Ledger Page', 'th')}
              ${excelCell(party?.ledger_page || '-')}
              ${excelCell('Mobile', 'th')}
              ${excelCell(formatMobile(party?.mobile, mobileFormat) || '-')}
            </tr>
            <tr>
              ${excelCell('Product', 'th')}
              ${excelCell(selectedProductOption?.label || 'All')}
              ${excelCell('Transaction Type', 'th')}
              ${excelCell(transactionTypeLabel)}
            </tr>
            <tr>
              ${excelCell('Date Range', 'th')}
              ${excelCell(dateRange, 'td', 'left', 'font-weight:700;')}
            </tr>
            <tr></tr>
            <tr>
              ${excelCell('Sl. No', 'th')}
              ${excelCell('Voucher No', 'th')}
              ${excelCell('Date', 'th')}
              ${excelCell('Description', 'th')}
              ${excelCell('Vehicle No', 'th')}
              ${excelCell('Pur. Qty', 'th')}
              ${excelCell('Sal. Qty', 'th')}
              ${excelCell('Rate', 'th')}
              ${excelCell('Pur. Total', 'th')}
              ${excelCell('Sal. Total', 'th')}
              ${excelCell('Inv. Amt', 'th')}
              ${excelCell('Debit', 'th')}
              ${excelCell('Credit', 'th')}
              ${excelCell('Balance', 'th')}
            </tr>
            ${tableRows}
          </table>
          <br />
          <table class="sheet">
            ${summaryRow}
          </table>
        </body>
      </html>`;

    const stamp = dayjs().format('YYYYMMDD-HHmmss');
    downloadExcelHtml(html, `ledger-with-product-${stamp}.xls`);
  };

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <div>{row.sl_number || ''}</div>,
    },
    {
      key: 'vr_date',
      header: t('reportUiB.vrNoAndDate'),
      headerClass: 'w-[1%] whitespace-nowrap text-center',
      cellClass: 'w-[1%] whitespace-nowrap text-center',
      render: (row: any) => {
        const isOpening = String(row?.vr_no || '').toLowerCase() === 'opening';

        return (
          <>
            <div
              className={isOpening ? '' : 'cursor-pointer hover:underline'}
              onClick={() => {
                if (isOpening) return;
                handleVoucherPrint({
                  ...row,
                  mtm_id:
                    row?.mtm_id ??
                    row?.mtmid ??
                    row?.mtmId ??
                    row?.mid ??
                    row?.id,
                });
              }}
            >
              {row.vr_no || ''}
            </div>
            <div>{formatAppDate(row.vr_date) || row.vr_date || ''}</div>
          </>
        );
      },
    },
    {
      key: 'description',
      header: t('uiLabel.Description'),
      // Wraps instead of being cut, never under 12rem: the inner box sets the
      // floor, because a table squeezes a wrapping cell before any other.
      cellClass: 'whitespace-normal! break-words',
      render: (row: any) => (
        <div className="min-w-48">
          <div className="whitespace-normal">
            {getTransactionTypeLabel(
              row.cash_transaction_type || row.transaction_name,
            )}
            {row.sales_item_name && (
              <span className="mt-1 text-xs text-green-400"> &nbsp;({row.sales_item_name})</span>
            )}
          </div>
          {row.remarks ? (
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              <span className={highlightLineClass(matchHighlightRule(row.remarks, highlightRules))}>
                {row.remarks}
              </span>
            </div>
          ) : null}
          {row.order_number && (
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-300">{row.order_number}</div>
          )}
        </div>
        
      ),
    },
    {
      key: 'truck_no',
      header: t('uiLabel.Vehicle No'),
      headerClass: 'w-[1%] whitespace-nowrap',
      cellClass: 'w-[1%] whitespace-nowrap',
      render: (row: any) => <div>{formatTransportationNumber(row.truck_no || '')}</div>,
    },
    {
      key: 'purchase_qty',
      header: t('uiLabel.Pur. Qty.'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const purchaseQty = getPurchaseQty(row);

        return (
          <div>
            {purchaseQty > 0 ? thousandSeparator(purchaseQty) : ''}
          </div>
        );
      },
    },
    {
      key: 'sales_qty',
      header: t('uiLabel.Sal. Qty.'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const salesQty = getSalesQty(row);

        return (
          <div>
            {salesQty > 0 ? thousandSeparator(salesQty) : ''}
          </div>
        );
      },
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const rate = Number(row.rate || 0);
        const purchaseTotal = Number(row.purchase_total || 0);
        const salesTotal = Number(row.sales_total || 0);
        const shouldJoinZeroMark = shouldShowZeroProductAmountMark(
          row,
          rate,
          purchaseTotal,
          salesTotal,
        );

        return (
          <div>
            <span
              className={
                shouldJoinZeroMark
                  ? `${joinedZeroMarkClass} border-y border-l`
                  : undefined
              }
            >
              {formatAmountOrZeroMark(rate)}
            </span>
          </div>
        );
      },
    },
    {
      key: 'purchase_total',
      header: t('uiLabel.Pur. Total'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const rate = Number(row.rate || 0);
        const purchaseTotal = Number(row.purchase_total || 0);
        const salesTotal = Number(row.sales_total || 0);
        const shouldJoinZeroMark = shouldShowZeroProductAmountMark(
          row,
          rate,
          purchaseTotal,
          salesTotal,
        );

        return (
          <div>
            <span
              className={
                shouldJoinZeroMark
                  ? `${joinedZeroMarkClass} border-y`
                  : undefined
              }
            >
              {formatAmountOrZeroMark(purchaseTotal)}
            </span>
          </div>
        );
      },
    },
    {
      key: 'sales_total',
      header: t('uiLabel.Sal. Total'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const rate = Number(row.rate || 0);
        const purchaseTotal = Number(row.purchase_total || 0);
        const salesTotal = Number(row.sales_total || 0);
        const shouldJoinZeroMark = shouldShowZeroProductAmountMark(
          row,
          rate,
          purchaseTotal,
          salesTotal,
        );

        return (
          <div>
            <span
              className={
                shouldJoinZeroMark
                  ? `${joinedZeroMarkClass} border-y border-r`
                  : undefined
              }
            >
              {formatAmountOrZeroMark(salesTotal)}
            </span>
          </div>
        );
      },
    },
    {
      key: 'inv_amount',
      header: t('uiLabel.Inv. Amt'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const invoiceAmount = getInvoiceAmountValue(row);

        return (
          <div>
            {invoiceAmount ? thousandSeparator(invoiceAmount) : ''}
          </div>
        );
      },
    },
    {
      key: 'debit',
      header: t('uiLabel.Debit'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const debitValue = getDebitColumnValue(row);

        return (
          <div>
            {isInvoiceRow(row) ? '' : debitValue ? thousandSeparator(debitValue) : '-'}
          </div>
        );
      },
    },
    {
      key: 'credit',
      header: t('uiLabel.Credit'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right',
      render: (row: any) => {
        const creditValue = getCreditColumnValue(row);

        return (
          <div>
            {isInvoiceRow(row) ? '' : creditValue ? thousandSeparator(creditValue) : '-'}
          </div>
        );
      },
    },
    {
      key: 'balance',
      header: t('uiLabel.Balance'),
      headerClass: 'w-[1%] whitespace-nowrap text-right',
      cellClass: 'w-[1%] whitespace-nowrap text-right font-semibold',
      render: (row: any) => (
        <div>{thousandSeparator(row.running_balance ?? row.balance)}</div>
      ),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        const voucherId = getVoucherId(row);
        const isApproved = Number(row?.is_approved ?? 0) === 1;
        // ⚠️ THE EDIT PERMISSION FOLLOWS THE ROW'S OWN VOUCHER TYPE, the same
        // rule the plain Ledger applies and the server enforces.
        const mayEditRow = canEditVoucherRow(userPermissions, row);

        return (
          <VoucherActionButtons
            row={row}
            voucherId={voucherId}
            isApproved={isApproved}
            approvingId={approvingId}
            removingApprovalId={removingApprovalId}
            canShowApproveAction={canApproveCashbook && !!row?.vr_no && voucherId > 0}
            canShowRemoveApprovalAction={
              canRemoveApproval && !!row?.vr_no && voucherId > 0 && isApproved
            }
            canShowEditAction={mayEditRow && !isApproved}
            canEditVoucher={mayEditRow}
            confirmInline
            onApprove={handleApproveClick}
            onRemoveApproval={handleRemoveApprovalClick}
            onEdit={handleEditVoucher}
          />
        );
      },
    },
  ];

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Ledger Details
   * layout, the screen shows its columns, names, lines and Own format -- the
   * cells the print writes (paperScreenColumns.tsx) -- then the screen's own
   * Action. The voucher number still opens the voucher (not on Opening), the
   * remarks keep their Highlight Rule box, and the summary foot spans the
   * paper's columns. No layout: the screen's own columns, as before.
   */
  const detailsPaper = usePaperTemplate('ledger_details', undefined);
  const detailsRows = useMemo(() => {
    if (!detailsPaper) return null;
    const list = Array.isArray(numberedRows) ? numberedRows : [];
    const adapted = toLedgerDetailsDocumentData({ rows: list }).products ?? [];
    return new Map<any, any>(list.map((row: any, index: number) => [row, adapted[index]]));
  }, [detailsPaper, numberedRows]);
  const shownColumns: any[] =
    detailsPaper && detailsRows
      ? [
          ...paperToScreenColumns(detailsPaper, {
            rowOf: (data) => detailsRows.get(data),
            serialOf: (data, index) => Number(data?.sl_number) || index + 1,
            linkFor: (data, row, line) =>
              line && line === String(row?.voucher_no ?? '') && line.toLowerCase() !== 'opening'
                ? () =>
                    handleVoucherPrint({
                      ...data,
                      mtm_id: data?.mtm_id ?? data?.mtmid ?? data?.mtmId ?? data?.mid ?? data?.id,
                    })
                : undefined,
            lineClass: (data, _row, line) => {
              const remarks = String(data?.remarks ?? '').trim();
              return remarks && line.includes(remarks) ? highlightLineClass(matchHighlightRule(remarks, highlightRules)) : '';
            },
          }),
          ...columns.filter((column: any) => column.key === 'action'),
        ]
      : columns;

  const footerRows = [
    [
      {
        label: (
          <div className="flex flex-wrap items-center justify-end gap-x-8 gap-y-1">
            <div>
              <span className="text-[rgb(var(--c-text-muted))]">
                {t('uiLabel.Opening')}:
              </span>{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {Number(summary?.opening_balance || 0)
                  ? thousandSeparator(summary?.opening_balance || 0)
                  : '-'}
              </span>
            </div>
            {Number(summary?.purchase_qty || 0) > 0 ? (
              <div>
                <span className="text-[rgb(var(--c-text-muted))]">
                  {t('reportUiB.purQtyColon')}
                </span>{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {thousandSeparator(Number(summary?.purchase_qty || 0))}
                </span>
              </div>
            ) : null}
            {Number(summary?.sales_qty || 0) > 0 ? (
              <div>
                <span className="text-[rgb(var(--c-text-muted))]">
                  {t('reportUiB.salQtyColon')}
                </span>{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {thousandSeparator(Number(summary?.sales_qty || 0))}
                </span>
              </div>
            ) : null}
            {Number(summary?.purchase_amt || 0) > 0 ? (
              <div>
                <span className="text-[rgb(var(--c-text-muted))]">
                  {t('reportUiB.purAmtColon')}
                </span>{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {thousandSeparator(Number(summary?.purchase_amt || 0))}
                </span>
              </div>
            ) : null}
            {Number(summary?.sales_amt || 0) > 0 ? (
              <div>
                <span className="text-[rgb(var(--c-text-muted))]">
                  {t('reportUiB.salAmtColon')}
                </span>{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {thousandSeparator(Number(summary?.sales_amt || 0))}
                </span>
              </div>
            ) : null}
            <div>
              <span className="text-[rgb(var(--c-text-muted))]">
                {t('uiLabel.Inv. Amt')}:
              </span>{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {thousandSeparator(Number(summary?.inv_amt || 0))}
              </span>
            </div>
            <div>
              <span className="text-[rgb(var(--c-text-muted))]">{t('uiLabel.Debit')}:</span>{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {thousandSeparator(footerReceivedValue)}
              </span>
            </div>
            <div>
              <span className="text-[rgb(var(--c-text-muted))]">
                {t('uiLabel.Credit')}:
              </span>{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {thousandSeparator(footerPaymentValue)}
              </span>
            </div>
            <div>
              <span className="text-[rgb(var(--c-text-muted))]">
                {t('uiLabel.Closing')}:
              </span>{' '}
              <span className="font-bold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {thousandSeparator(footerClosingValue)}
              </span>
            </div>
          </div>
        ),
        colSpan: shownColumns.length,
        className: 'text-right',
      },
    ],
  ];

  return (
    <>
      <HelmetTitle title={t('tabLabel.Ledger Details')} />
      <div className="mx-auto space-y-2 ">
        <div className="py-3">
          <div
            className={`gap-3 ${useFilterMenuEnabled ? 'flex flex-wrap items-center gap-3' : 'flex flex-wrap items-end'}`}
          >
            <div
              className={
                useFilterMenuEnabled
                  ? 'relative shrink-0'
                  : 'contents '
              }
            >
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
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('uiLabel.Select Branch')}
                      </label>
                      <BranchDropdown
                        branchDdl={dropdownData}
                        onChange={(e: any) =>
                          setBranchId(Number(e.target.value) || null)
                        }
                        value={branchId ? String(branchId) : ''}
                        defaultValue={branchId ? String(branchId) : ''}
                        className="w-full font-medium text-sm pl-1"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('reportUiB.selectLedger')}
                      </label>
                      <DdlMultiline
                        key={ledgerSelectKey}
                        // Held steady between renders: this dropdown resets
                        // itself whenever the object it is given is a new one,
                        // so a fresh literal here re-renders on every keystroke
                        // in the search box beside it.
                        value={ledgerOption}
                        onSelect={(option: any) => {
                          setPartyId(
                            option?.value ? Number(option.value) : null,
                          );
                          setPartyLabel(option?.label || '');
                        }}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('uiLabel.Transaction Type')}
                      </label>
                      <TransactionTypes
                        onChange={handleSelectChange}
                        className="w-full"
                        value={transactionType}
                        id="transaction_type"
                        name="transaction_type"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.blur();
                            focusNextField('product');
                          }
                        }}
                      />
                    </div>

                    <div className="relative">
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('uiLabel.Select Product')}
                      </label>
                      <div
                        onClick={() => selectedProduct(null)}
                        className="absolute right-2 top-9 z-10 cursor-pointer"
                        title={t('uiLabel.Clear selected product')}
                      ></div>
                      <ProductDropdown
                        id="product"
                        name="product"
                        onSelect={selectedProduct}
                        value={selectedProductOption}
                        className="appearance-none "
                      />
                    </div>


                    {/* The two dates are one cell, so a full line never splits them. */}
                    <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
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
                          className="font-medium text-sm w-full "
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
                          className="font-medium text-sm w-full "
                        />
                      </div>
                    </div>

                    {/* Narrows the rows already on screen -- Vr No., Order No.,
                        Vehicle No. or Rate. Typing does not re-run the report,
                        so the table never blinks. */}
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('uiLabel.Search')}
                      </label>
                      <SearchInput
                        id="statement-search"
                        search={search}
                        setSearchValue={setSearch}
                        placeholder={t('uiLabel.Vr / Order / Vehicle No. / Rate')}
                        className="w-full font-medium text-sm"
                      />
                    </div>

                    <div
                      className={`flex gap-2 pt-1 ${useFilterMenuEnabled
                        ? 'justify-end'
                        : 'hidden'
                        } ${useFilterMenuEnabled ? '' : 'md:col-span-2 xl:col-span-1'}`}
                    >
                      <ButtonLoading
                        label={t('uiLabel.Apply')}
                        onClick={handleRun}
                        icon={<FiCheckSquare />}
                        buttonLoading={statementState?.loading}
                        className="px-6"
                      />
                      <ButtonLoading
                        label={t('uiLabel.Reset')}
                        onClick={handleResetFilters}
                        buttonLoading={false}
                        className="px-4"
                        icon={<FiRotateCcw />}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div
              className={`${useFilterMenuEnabled
                ? 'hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300'
                : 'hidden'
                }`}
            >
              {t('uiLabel.Use the filter')}
            </div>

            {useFilterMenuEnabled ? (
              <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
                {partyLabel ? (
                  <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                    <span className="truncate" title={partyLabel}>
                      {partyLabel}
                    </span>
                  </div>
                ) : null}
                {selectedProductOption?.label ? (
                  <div className={`flex ${FIELD_HEIGHT} min-w-[180px] max-w-[280px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                    <span
                      className="truncate"
                      title={selectedProductOption.label}
                    >
                      {selectedProductOption.label}
                    </span>
                  </div>
                ) : null}
                {/* No onBlur clamp: it used to rewrite an emptied box back to
                    1, so there was no way to ask for an unbroken statement. */}
                <PrintRowsInput
                  type="number"
                  id="cs-statement-rows"
                  label=""
                  title={t('reportUiB.rowsPerPrintPageHint')}
                  placeholder={t('uiLabel.All')}
                  value={rowsPerPage}
                  onChange={(e: any) => setRowsPerPage(e.target.value)}
                  min={0}
                  className={numberControlClass}
                />
                <PrintFontInput
                  type="number"
                  id="cs-statement-font"
                  label=""
                  title={t('uiLabel.Report font size')}
                  placeholder={t('uiLabel.Font')}
                  value={fontSize}
                  onChange={(e: any) => setFontSize(e.target.value)}
                  onBlur={() =>
                    setFontSize(String(Math.max(Number(fontSize) || 10, 1)))
                  }
                  min={1}
                  className={numberControlClass}
                />
                <PrintButton
                  label={t('uiLabel.Print')}
                  onClick={handlePrint}
                  className="px-6"
                  disabled={!rows.length}
                />
                <ButtonLoading
                  label={t('uiLabel.Excel')}
                  onClick={handleExcelExport}
                  buttonLoading={false}
                  className="px-5"
                  icon={<FiDownload />}
                  disabled={!rows.length}
                />
              </div>
            ) : (
              <div className="ml-auto flex flex-wrap items-end justify-end gap-3">
                <div className="flex flex-wrap items-end gap-2">
                  <ButtonLoading
                    label={t('uiLabel.Apply')}
                    onClick={handleRun}
                    buttonLoading={statementState?.loading}
                    className="px-6"
                    icon={<FiCheckSquare />}
                  />

                  <ButtonLoading
                    label={t('uiLabel.Reset')}
                    onClick={handleResetFilters}
                    buttonLoading={false}
                    className="px-4"
                    icon={<FiRotateCcw />}
                  />
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  {/* The narrow-screen copy of the same control. */}
                  <PrintRowsInput
                    type="number"
                    id="cs-statement-rows"
                    label=""
                    title={t('reportUiB.rowsPerPrintPageHint')}
                    placeholder={t('uiLabel.All')}
                    value={rowsPerPage}
                    onChange={(e: any) => setRowsPerPage(e.target.value)}
                    min={0}
                    className={numberControlClass}
                  />
                  <PrintFontInput
                    type="number"
                    id="cs-statement-font"
                    label=""
                    title={t('uiLabel.Report font size')}
                    placeholder={t('uiLabel.Font')}
                    value={fontSize}
                    onChange={(e: any) => setFontSize(e.target.value)}
                    onBlur={() =>
                      setFontSize(String(Math.max(Number(fontSize) || 10, 1)))
                    }
                    min={1}
                    className={numberControlClass}
                  />
                  <PrintButton
                    label={t('uiLabel.Print')}
                    onClick={handlePrint}
                    className="px-6"
                    disabled={!rows.length}
                  />
                  <ButtonLoading
                    label={t('uiLabel.Excel')}
                    onClick={handleExcelExport}
                    buttonLoading={false}
                    className="px-5"
                    icon={<FiDownload />}
                    disabled={!rows.length}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {statementState?.loading ? (
          <div className={`rounded-sm ${CARD} p-8 shadow-default`}>
            <Loader />
          </div>
        ) : null}

        {!statementState?.loading && !hasLoaded ? (
          <div className={`rounded-sm ${CARD} px-6 py-12 text-center shadow-default`}>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-[rgb(var(--c-text))]">
              {t('uiLabel.No statement loaded yet')}
            </h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">
              Select branch, customer/supplier and date range, then click Load
              Report.
            </p>
          </div>
        ) : null}

        {!statementState?.loading && hasLoaded ? (
          <div className={`overflow-hidden rounded-sm ${CARD} shadow-default`}>
            <Table
              columns={shownColumns}
              data={numberedRows}
              // Auto layout over the whole card. From a saved paper the columns
              // share the room by the paper's widths; without one every column is
              // as wide as its content and Description takes what is left.
              tableClassName="lg:table-auto w-full!"

              noDataMessage={
                search.trim()
                  ? t('reportUiB.noResults')
                  : hasTransactions
                    ? t('reportUiB.noStatementRows')
                    : t('uiLabel.No transactions found')
              }
              // tableClassName="min-w-full table-fixed text-sm text-[rgb(var(--c-text))]"
              // theadClassName="bg-slate-100 text-xs uppercase text-slate-700 dark:bg-[rgb(var(--c-form-strokedark))] dark:text-slate-100"
              // tbodyClassName="divide-y-0 bg-transparent dark:bg-transparent"
              // rowClassName="border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-[rgb(var(--c-strokedark))]"
              getRowKey={(row: any, index: number) =>
                `${row?.vr_no || 'row'}-${index}`
              }
              tableStyle={{ fontSize: `${effectiveFontSize}px` }}
              footerRows={footerRows}
              className="[&_table]:shadow-none [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-[rgb(var(--c-strokedark))]"
            />
          </div>
        ) : null}
      </div>

      <div className="hidden">
        <div ref={printRef}>
          <LedgerWithProductPrint
            rows={numberedRows}
            branchName={branchName}
            partyName={party?.name || partyLabel}
            ledgerPage={party?.ledger_page}
            mobile={party?.mobile}
            address={party?.manual_address}
            productName={selectedProductOption?.label || 'All'}
            transactionTypeLabel={transactionTypeLabel}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'}
            rowsPerPage={effectiveRowsPerPage}
            fontSize={effectiveFontSize}
            summary={{
              ...summary,
              total_received: footerReceivedValue,
              total_payment: footerPaymentValue,
              closing_balance: footerClosingValue,
            }}
          />
        </div>

        {/* Mounted only while the designed statement is being printed. Left
            standing it would draw a whole document on every render of a screen
            that re-renders on every keystroke in the search box -- and there is
            nothing to draw between statements anyway. */}
        {ledgerDoc ? (
          <DocumentPrint
            ref={ledgerPrintRef}
            template={ledgerDoc.template}
            data={ledgerDoc.data}
          />
        ) : null}

        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={effectiveRowsPerPage}
          fontSize={effectiveFontSize}
        />
      </div>

      <ConfirmModal
        show={showMessageModal}
        title={modalTitle}
        message={modalMessage}
        confirmLabel={t('uiLabel.OK')}
        cancelLabel={t('uiLabel.Close')}
        loading={false}
        onCancel={() => setShowMessageModal(false)}
        onConfirm={() => setShowMessageModal(false)}
        showCancelButton={false}
        className="bg-primary hover:bg-primary/90"
      />
    </>
  );
};

export default LedgerWithProduct;
