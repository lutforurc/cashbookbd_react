import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CARD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { useLocation, useNavigate } from 'react-router-dom';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import Table from '../../../utils/others/Table';
import { useHighlightRules } from '../../../utils/highlight/useHighlightRules';
import { matchHighlightRule, highlightLineClass } from '../../../utils/highlight/highlightRules';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import { getLedger } from './ledgerSlice';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { toast } from 'react-toastify';
import ImagePopup from '../../../utils/others/ImagePopup';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { generateTableData } from '../../../utils/utils-functions/generateTableData';
import { formatDate } from '../../../utils/utils-functions/formatDate';
import { useReactToPrint } from 'react-to-print';
import LedgerPrint from './LedgerPrint';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { toLedgerDocumentData, toLedgerScreenRows } from './ledgerDocumentData';
import { PAPER_TABLE_CLASS, paperTableColumns, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { getCoal4ById } from '../../chartofaccounts/levelfour/coal4Sliders';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import {
  useVoucherPrint,
  VoucherActionButtons,
} from '../../vouchers';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import FilterMenuShell from '../../../utils/components/FilterMenuShell';
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import httpService from '../../../services/httpService';
import {
  API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL,
  API_PRINT_TEMPLATE_URL,
} from '../../../services/apiRoutes';
import { hasAnyPermission, hasPermission } from '../../../Sidebar/permissionUtils';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import { canEditVoucherRow } from '../../../utils/utils-functions/voucherEditPermission';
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
import { useRemoveVoucherApproval } from '../../vouchers';
import routes from '../../../services/appRoutes';
import ToggleSwitch from '../../../utils/utils-functions/ToggleSwitch';
import { useTranslation } from 'react-i18next';

const LEDGER_FILTER_STORAGE_KEY = 'ledger-filter-state';

type LedgerSavedFilters = {
  branchId?: number | string | null;
  ledgerId?: number | string | null;
  selectedLedgerOption?: { value: any; label: any } | null;
  startDate?: string | null;
  endDate?: string | null;
  /** Newest voucher first. Kept with the filters: a customer who reads it that
   *  way reads it that way every day. */
  descending?: boolean;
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

const readSavedLedgerFilters = (): LedgerSavedFilters | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(LEDGER_FILTER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const Ledger = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const highlightRules = useHighlightRules();
  const navigate = useNavigate();
  // Trading's combined screen or Tiles', whichever this branch writes.
  const combinedEntryRoute = useCombinedEntryRoute();
  const location = useLocation();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const ledgerData = useSelector((state) => state.ledger);
  const coal4 = useSelector((state) => state.coal4);
  const settings = useSelector((state: any) => state.settings);
  const sales = useSelector((s: any) => s.electronicsSales);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]); // Initialize as an empty array
  const [branchId, setBranchId] = useState<number | null>(null);
  const [ledgerId, setLedgerAccount] = useState<number | null>(null);
  const [selectedLedgerOption, setSelectedLedgerOption] = useState<{ value: any; label: any } | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [branchPad, setBranchPad] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [descending, setDescending] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const voucherRegistryRef = useRef<any>(null);
  const restoredFilterRef = useRef(false);
  // Set when this page was opened with an account already chosen for it, and
  // cleared once that search has been run.
  const autoSearchRef = useRef(false);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const { removingApprovalId, removeVoucherApproval, getVoucherId } = useRemoveVoucherApproval();
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');
  const selectedLedgerName = selectedLedgerOption?.label?.trim() || '';
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRemoveApprovalConfirm, setShowRemoveApprovalConfirm] = useState(false);
  const [selectedApprovalRow, setSelectedApprovalRow] = useState<any | null>(null);
  const userPermissions = settings?.data?.permissions || [];
  const canApproveCashbook = hasAnyPermission(userPermissions, ['cashbook.approved']);
  const canRemoveApproval = hasPermission(userPermissions, 'remove.approval');

  const getLedgerRowName = (row: any) => {
    if (String(row?.name || '').trim().toLowerCase() !== 'balance') {
      return row?.name;
    }

    if (Number(row?.debit || 0) > 0) {
      return t('reportUiB.balanceReceivable');
    }

    if (Number(row?.credit || 0) > 0) {
      return t('reportUiB.balancePayable');
    }

    return t('uiLabel.Balance');
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user.user.branch_id);
    setBranchPad(user?.user?.branch_id.toString().padStart(4, '0'));
  }, []);

  const saveLedgerFilters = (overrides: Partial<LedgerSavedFilters> = {}) => {
    if (typeof window === 'undefined') return;

    const filters: LedgerSavedFilters = {
      branchId,
      ledgerId,
      selectedLedgerOption,
      startDate: startDate ? dayjs(startDate).format('YYYY-MM-DD') : null,
      endDate: endDate ? dayjs(endDate).format('YYYY-MM-DD') : null,
      descending,
      ...overrides,
    };

    window.sessionStorage.setItem(
      LEDGER_FILTER_STORAGE_KEY,
      JSON.stringify(filters),
    );
  };

  useEffect(() => {
    const savedFilters = readSavedLedgerFilters();
    if (!savedFilters) return;

    restoredFilterRef.current = true;
    setBranchId(toNullableNumber(savedFilters.branchId) ?? user.user.branch_id);
    setLedgerAccount(toNullableNumber(savedFilters.ledgerId));
    setSelectedLedgerOption(savedFilters.selectedLedgerOption || null);
    setStartDate(parseStoredDate(savedFilters.startDate));
    setEndDate(parseStoredDate(savedFilters.endDate));
    setDescending(Boolean(savedFilters.descending));
  }, []);

  /**
   * Arrived from somewhere that already knows which account to look at -- the
   * voucher number beside a customer's opening balance, for one, or the
   * transactions popup on List Customers. It wins over the restored filters
   * above, which is why it runs after them.
   *
   * The dates come across too when the sender has them: the popup shows a
   * window and hands it over, so this screen opens on what was being read
   * rather than on the month it last remembered. A sender that names only the
   * account leaves the dates to the branch lookup below, as before.
   */
  useEffect(() => {
    const account = (location.state as any)?.ledgerAccount;
    const ledgerAccountId = toNullableNumber(account?.ledgerId);

    if (!ledgerAccountId) return;

    setLedgerAccount(ledgerAccountId);
    setSelectedLedgerOption({ value: ledgerAccountId, label: account.label ?? '' });
    autoSearchRef.current = true;

    const from = parseStoredDate(account?.startDate);
    const to = parseStoredDate(account?.endDate);

    if (from || to) {
      if (from) setStartDate(from);
      if (to) setEndDate(to);

      // ⚠️ SET, OR THE DATES ARE LOST. The branch lookup further down fills
      // both dates with the current month unless this flag is up, and it runs
      // after this effect -- the handed-over window would be replaced before
      // the search that was asked for ever ran.
      restoredFilterRef.current = true;
    }

    // Cleared so a later reload of this page does not silently jump back to
    // the same account.
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  /**
   * Runs the search the deep link came for, once the dates the branch lookup
   * fills in have arrived. Landing on an empty report with the account already
   * chosen would leave the last click to the reader for no reason.
   */
  useEffect(() => {
    if (!autoSearchRef.current) return;
    if (!ledgerId || !startDate || !endDate) return;

    autoSearchRef.current = false;
    handleActionButtonClick();
  }, [ledgerId, startDate, endDate]);



  useEffect(() => {
    if (ledgerData?.isLoading) {
      return;
    }

    if (ledgerData && !(ledgerData.data?.data)) {
      const tableRows = generateTableData(ledgerData.data, descending);
      setTableData(tableRows);
    } else {
      setTableData([]); // safety fallback
    }
    // Flipping the switch re-lays the rows out of the answer already in hand, so
    // the report does not have to be searched for again.
  }, [ledgerData, descending]);



  const handleBranchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setBranchId(val === '' ? null : Number(val));
  };

  const handleStartDate = (e: any) => {
    setStartDate(e);
  };

  const handleEndDate = (e: any) => {
    setEndDate(e);
  };

  const handleActionButtonClick = () => {
    const startD = dayjs(startDate).format('YYYY-MM-DD'); // Adjust format as needed
    const endD = dayjs(endDate).format('YYYY-MM-DD'); // Adjust format as needed
    if (!ledgerId) {
      toast.info(t('reportUiB.selectLedgerAccount'));
      return;
    }
    dispatch(
      getLedger({ branchId, ledgerId, startDate: startD, endDate: endD }),
    );
    dispatch(getCoal4ById(Number(ledgerId)));
    saveLedgerFilters();
    setFilterOpen(false);
  };

  const handleResetFilters = () => {
    setLedgerAccount(null);
    setSelectedLedgerOption(null);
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
      const startDate = new Date(Number(year), Number(month) - 1, Number('01'));
      const endDate = new Date(Number(year), Number(month) - 1, Number(day));
      if (!restoredFilterRef.current) {
        setStartDate(startDate);
        setEndDate(endDate);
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

  const handleEditVoucher = (row: any) => {
    saveLedgerFilters();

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
    /**
     * ⚠️ The number cannot say which pair of screens. Its prefix is the voucher
     * type -- 1 received, 2 paid -- so money banked on the Bank Received screen
     * is numbered 1-... exactly as a cash receipt is, and the tiles pair's row
     * names the receipt through `edit_vr_no` instead of being the receipt. The
     * server reads the legs and marks the row; absent -- an older server -- it
     * falls back to the cash screens rather than guessing.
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



  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      width: '80px',
      headerClass: 'items-center text-center',
      cellClass: 'items-center text-center',
      render: (row: any) => (
        <div className="">{row.sl_number ? row.sl_number : ''}</div>
      ),
    },
    {
      key: 'vr_date',
      header: t('uiLabel.VR Date'),
      render: (row: any) => <div className="">{row.vr_date && formatDate(row.vr_date)}</div>,
      width: '90px',
    },
    {
      key: 'vr_no',
      header: t('uiLabel.Vr No'), 
      width: '90px',
      render: (row: any) => (
        <div
          className="cursor-pointer hover:underline"
          onClick={() =>
            handleVoucherPrint({
              ...row,
              mtm_id: row.mid,
            })
          }
        >
          {row.vr_no}
        </div>
      ),
    },
    {
      key: 'name',
      header: t('uiLabel.Description'),
      render: (row: any) => (
        <>
          <p>{ row.cash_transaction_type ? row.cash_transaction_type : getLedgerRowName(row)}</p>
          <div className="text-sm text-gray-500 lg:max-w-150 wrap-break-word whitespace-normal block">
            <span
              className={highlightLineClass(
                matchHighlightRule(row.remarks === '-' ? '' : row.remarks, highlightRules),
              )}
            >
              {row.remarks === '-' ? '' : row.remarks}
            </span>
          </div>
          {branchId === null && (
            <div
              className={`text-sm font-bold lg:max-w-150 wrap-break-word whitespace-normal ${branchColorClass(row.branch_name)}`}
            >
              {row.branch_name}
            </div>
          )}
          {/* {branchId === null && (
            <div className="text-sm dark:text-green-500 text-gray-950 font-bold lg:max-w-150 wrap-break-word whitespace-normal">
              {row.branch_name}
            </div>
          )} */}
        </>
      ),
    },
    {
      key: 'credit',
      header: t('uiLabel.Debit'),
      width: '120px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        return (
          <span>{row.debit > 0 ? thousandSeparator(Number(row.debit)) : '-'}</span>
        );
      },
    },
    {
      key: 'debit',
      header: t('uiLabel.Credit'),
      width: '120px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        return (
          <span>{row.credit > 0 ? thousandSeparator(Number(row.credit)) : '-'}</span>
        );
      },
    },
    {
      key: 'running_balance',
      header: t('uiLabel.Balance'),
      width: '140px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        return (
          <span>
            {row.running_balance === '' || row.running_balance === undefined
              ? '-'
              : thousandSeparator(Number(row.running_balance))}
          </span>
        );
      },
    },
    {
      key: 'voucher_image',
      header: t('uiLabel.Voucher'),
      // Empty unless a voucher has an attached image: off until turned on from Columns.
      defaultHidden: true,
      render: (row: any) => {
        return (
          <ImagePopup
            branchPad={row?.branch_id || ''} // Ensure row is defined before accessing branchPad
            voucher_image={row?.voucher_image || ''} // Ensure voucher_image is defined
            title={row?.remarks || ''} // Ensure title is defined
          />
        );
      },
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
        // ⚠️ THE EDIT PERMISSION FOLLOWS THE ROW'S OWN VOUCHER TYPE, not one
        // generic edit right, and a type with no update endpoint (a journal)
        // gets none at all. The server enforces both halves.
        const mayEditRow = canEditVoucherRow(userPermissions, row);
        const canShowApproveAction = canApproveCashbook && !!row?.vr_no && voucherId > 0;
        const canShowRemoveApprovalAction = canRemoveApproval && !!row?.vr_no && voucherId > 0 && isApproved;
        return (
          <VoucherActionButtons
            row={row}
            voucherId={voucherId}
            isApproved={isApproved}
            approvingId={approvingId}
            removingApprovalId={removingApprovalId}
            canShowApproveAction={canShowApproveAction}
            canShowRemoveApprovalAction={canShowRemoveApprovalAction}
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
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Ledger layout,
   * the screen shows its columns, names, lines and Description (own format) --
   * the cells the print writes (paperScreenColumns.tsx) -- then the screen's own
   * Voucher image and Action. The summary rows the paper never lists (Opening,
   * Range Total, Total, Balance) sit in the same columns with no Sl. No. The
   * voucher number still opens the voucher; the remarks keep their Highlight
   * Rule box and the branch its colour. No layout: as before.
   */
  const ledgerPaper = usePaperTemplate('ledger', undefined);
  const ledgerRows = useMemo(() => {
    if (!ledgerPaper) return null;
    const list = Array.isArray(tableData) ? tableData : [];
    const adapted = toLedgerScreenRows(list, branchId === null);
    return new Map<any, any>(list.map((row: any, index: number) => [row, adapted[index]]));
  }, [ledgerPaper, tableData, branchId]);
  const voucherImageColumn: any = columns.find((column: any) => column.key === 'voucher_image');
  const paperHasVoucherImage = (paper: any) =>
    (paperTableColumns(paper) ?? []).some((column) => column.field === 'lg_voucher_image');
  const shownColumns: any[] =
    ledgerPaper && ledgerRows
      ? [
          ...paperToScreenColumns(ledgerPaper, {
            rowOf: (data) => ledgerRows.get(data),
            serialOf: (data, index) => Number(data?.sl_number) || index + 1,
            linkFor: (data, row, line) =>
              line && !row?.summary && line === String(row?.voucher_no ?? '')
                ? () => handleVoucherPrint({ ...data, mtm_id: data.mid })
                : undefined,
            lineClass: (_data, row, line) => {
              if (row?.remarks && line.includes(row.remarks)) return highlightLineClass(matchHighlightRule(row.remarks, highlightRules));
              if (row?.branch_name && line === row.branch_name) return `font-bold ${branchColorClass(row.branch_name)}`;
              return '';
            },
          }).map((column: any) => {
            // A summary row is no voucher: no number of its own.
            if (column.key.endsWith('_sl'))
              return { ...column, render: (data: any, at: number) => (ledgerRows.get(data)?.summary ? null : column.render(data, at)) };
            // The layout's Voucher (image) column: the screen's image viewer, where the layout put it.
            if (column.key.endsWith('_lg_voucher_image'))
              return { ...column, render: (data: any, at: number) => (ledgerRows.get(data)?.summary ? null : voucherImageColumn?.render(data, at)) };
            return column;
          }),
          // The screen's own Voucher column only where the layout has none of its own.
          ...columns.filter((column: any) =>
            column.key === 'action' ||
            (column.key === 'voucher_image' && !paperHasVoucherImage(ledgerPaper)),
          ),
        ]
      : columns;

  const COLOR_CLASSES = [
    'text-red-700 dark:text-red-400',
    'text-blue-700 dark:text-blue-400',
    'text-emerald-700 dark:text-emerald-400',
    'text-purple-700 dark:text-purple-400',
    'text-amber-700 dark:text-amber-400',
    'text-cyan-700 dark:text-cyan-400',
    'text-pink-700 dark:text-pink-400',
    'text-lime-700 dark:text-lime-400',
  ];

  const hashString = (s: string) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  };

  const branchColorClass = (name?: string) => {
    if (!name) return 'text-gray-950 dark:text-green-500';
    return COLOR_CLASSES[hashString(name) % COLOR_CLASSES.length];
  };


  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('uiLabel.Ledger'),
  });

  // The report about to be printed through a saved layout, held with its data
  // and cleared afterwards so a second print cannot go out carrying the first
  // one's rows.
  const [ledgerDoc, setLedgerDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);
  const ledgerPrintRef = useRef<HTMLDivElement>(null);
  const printLedgerDoc = useReactToPrint({
    contentRef: ledgerPrintRef,
    documentTitle: t('uiLabel.Ledger'),
    onAfterPrint: () => setLedgerDoc(null),
  });

  /**
   * Prints once the report is actually on the page.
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
   * Print: the branch's own Ledger layout where it has saved one, and the sheet
   * this screen has always printed where it has not.
   *
   * ⚠️ THE LAYOUT IS FETCHED AT THE CLICK, not when the screen loaded. Somebody
   * who has just changed a column in the designer and come straight back to the
   * report to see it should not have to reload first.
   *
   * ⚠️ AND EVERY FAILURE FALLS THROUGH TO THE BESPOKE SHEET. No layout saved
   * (the endpoint answers with null), a server a patch behind, a dropped
   * connection -- all of them print LedgerPrint rather than an error or a blank
   * page. The report is what somebody came here for; the arrangement is on top
   * of it. The two knobs the screen still owns -- Rows per page and Font size --
   * are applied over the layout; everything else is the layout's.
   */
  const handlePrint = async () => {
    if (!Array.isArray(tableData) || tableData.length === 0) {
      printBespoke();
      return;
    }

    let layout: any = null;

    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/ledger`, {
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

    const template = normalizeTemplate(layout, 'ledger');
    const party = coal4?.coal4ById || {};
    const partyInfo = party?.cust_party_infos || {};
    const selectedBranch = (dropdownData ?? []).find(
      (branch: any) => Number(branch?.id) === Number(branchId),
    );

    setLedgerDoc({
      template: { ...template, rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
      data: toLedgerDocumentData({
        rows: tableData,
        startDate,
        endDate,
        accountName: party?.name ?? selectedLedgerOption?.label ?? '',
        accountCode: partyInfo?.idfr_code ?? party?.idfr_code ?? '',
        address:
          partyInfo?.manual_address ??
          party?.manual_address ??
          partyInfo?.address ??
          party?.address ??
          '',
        mobile: partyInfo?.mobile ?? party?.mobile ?? '',
        branchName: selectedBranch?.name ?? '',
        // Listing every branch at once -- the report only does that when no
        // branch is chosen -- so each row has to say which book it came from.
        showBranchName: branchId === null,
      }),
    });
  };

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setPerPage(value);
    } else {
      setPerPage(10); // Reset if input is invalid
    }
  };
  /**
   * The same rows read the other way up.
   *
   * The customer asked for it as a choice rather than a change: some read a
   * ledger oldest-first, some want the voucher they have just written on top,
   * and both are the same report. Kept with the filters, because whichever way
   * a customer reads it, they read it that way every day.
   *
   * Nothing is asked of the server: the rows are already here, so the list is
   * only laid out again.
   */
  const handleDescendingChange = (checked: boolean) => {
    setDescending(checked);
    saveLedgerFilters({ descending: checked });
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);

    if (!isNaN(value)) {
      setFontSize(value);
    } else {
      setFontSize(10); // Reset if input is invalid
    }
  };

  const branchOptions = settings?.data?.branch?.branch_types_id === 1
    ? [{ id: "", name: t('uiLabel.All Branches') }, ...(dropdownData ?? [])]
    : [...(dropdownData ?? [])];


  // The four filter fields, drawn inline or inside the filter menu.
  const filterFields = (
    <>
      <div className="min-w-[260px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Branch')}</label>
        {branchDdlData.isLoading == true ? <Loader /> : ''}
        <BranchDropdown
 defaultValue={user?.user?.branch_id}
 value={branchId == null ? '' : String(branchId)}
 onChange={handleBranchChange}
 className="w-full font-medium text-sm p-2 "
 branchDdl={branchOptions}
        />
      </div>

      <div className="min-w-[260px] flex-1">
        <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('reportUiB.selectLedger')}</label>
        <DdlMultiline
 onSelect={selectedLedgerOptionHandler}
 value={selectedLedgerOption}
 acType={''}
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
              handleStartDate(from);
              setEndDate(to);
              handleEndDate(to);
            }}
 setCurrentDate={handleStartDate}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
          />
        </div>

        <div className="min-w-0 flex-1">
          <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
          <InputDatePicker
 setCurrentDate={handleEndDate}
 className="font-medium text-sm w-full "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
          />
        </div>
      </div>
    </>
  );

  return (
    <div className="">
      {/* The layout switch sits beside the heading, not down among the toolbar
          fields: those carry captions of their own, and a switch among them
          reads as if it labelled the field next to it. */}
      <HelmetTitle title={t('uiLabel.Ledger')}>
        <ToggleSwitch
          label={t('uiLabel.Descending')}
          checked={descending}
          onChange={handleDescendingChange}
        />
      </HelmetTitle>
      <div className="py-3">
        {/* One wrapping row (owner, 2026-09-23): the fields stretch to fill
            it and the toolbar follows the last one, so a screen that fits
            three fields per line gets End Date beside the toolbar on the
            next -- not End Date alone with the toolbar under it. The fields
            are written once and go inside the filter menu when that setting
            is on. */}
        <div className="flex flex-wrap items-end gap-3">
          {useFilterMenuEnabled ? (
            <FilterMenuShell
              enabled
              isOpen={filterOpen}
              onToggle={() => setFilterOpen((prev) => !prev)}
              menuWidthClassName="w-[min(92vw,340px)]"
            >
              {filterFields}
              <div className="flex justify-end gap-2 pt-1">
                <ButtonLoading
                  onClick={handleActionButtonClick}
                  buttonLoading={buttonLoading}
                  label={t('uiLabel.Apply')}
                  className="px-6"
                  icon={<FiCheckSquare />}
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
              {selectedLedgerName ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedLedgerName}>{selectedLedgerName}</span>
                </div>
              ) : null}
              <PrintRowsInput
                id="perPage"
                name="perPage"
                label=""
                value={perPage.toString()}
                onChange={handlePerPageChange}
                type='text'
                className="font-medium text-sm w-20! text-center"
              />
              <PrintFontInput
                id="fontSize"
                name="fontSize"
                label=""
                value={fontSize.toString()}
                onChange={handleFontSizeChange}
                type='text'
                className="font-medium text-sm w-20! text-center"
              />
              <PrintButton
                onClick={handlePrint}
                label={t('uiLabel.Print')}
                className="px-6"
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
            </div>
          ) : (
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2 max-sm:w-full">
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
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
              <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>:last-child]:flex-1">
              <PrintRowsInput
                id="perPage"
                name="perPage"
                label=""
                value={perPage.toString()}
                onChange={handlePerPageChange}
                type='text'
                className="font-medium text-sm w-20! text-center"
              />
              <PrintFontInput
                id="fontSize"
                name="fontSize"
                label=""
                value={fontSize.toString()}
                onChange={handleFontSizeChange}
                type='text'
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
      <div className="overflow-y-auto">
        {ledgerData.isLoading && <Loader />}
        <Table columns={shownColumns} tableClassName={ledgerPaper ? PAPER_TABLE_CLASS : undefined} data={tableData || []} />{' '}
        {/* Ensure data is always an array */}

        <div className="hidden">
          <LedgerPrint
            ref={printRef}
            rows={tableData || []}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('uiLabel.Ledger')}
            coal4={coal4.coal4ById || undefined}
            rowsPerPage={Number(perPage)}
            fontSize={Number(fontSize)}
            showBranchName={branchId === null}
            descending={descending}
          />

          {/* Mounted only while the designed ledger is being printed. Left
              standing it would draw a whole document on every render of a
              screen that re-renders as the filters are typed in -- and there is
              nothing to draw between prints anyway. */}
          {ledgerDoc ? (
            <DocumentPrint
              ref={ledgerPrintRef}
              template={ledgerDoc.template}
              data={ledgerDoc.data}
            />
          ) : null}
        </div>
      </div>

      <div className="hidden">
        <VoucherPrintRegistry
          ref={voucherRegistryRef}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
        />
      </div>
    </div>
  );
};

export default Ledger;
