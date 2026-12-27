import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ButtonLoading,
  PrintButton,
} from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import { clearCashBook, getCashBook } from './cashBookSlice';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import Table from '../../../utils/others/Table';
import { useHighlightRules } from '../../../utils/highlight/useHighlightRules';
import { matchHighlightRule, highlightLineClass } from '../../../utils/highlight/highlightRules';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import dayjs from 'dayjs';
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import ImagePopup from '../../../utils/others/ImagePopup';
import thousandSeparator from './../../../utils/utils-functions/thousandSeparator';
import { useReactToPrint } from 'react-to-print';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import CashBookPrint from './CashBookPrint';
import { useCashBankPaper } from './useCashBankPaper';
import { toCashBookDocumentData } from '../../../utils/print-designer/papers/cashBankPapers';
import { PAPER_TABLE_CLASS, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import {
  useRemoveVoucherApproval,
  useVoucherPrint,
  VoucherActionButtons,
} from '../../vouchers';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import httpService from '../../../services/httpService';
import { API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL } from '../../../services/apiRoutes';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { hasAnyPermission } from '../../../Sidebar/permissionUtils';
import { hasPermission } from '../../../utils/permissionChecker';
import FilterMenuShell from '../../../utils/components/FilterMenuShell';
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
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';
import routes from '../../../services/appRoutes';
import { reportDescription as description } from '../../../utils/utils-functions/reportDescription';

// The cash book keeps nothing between visits.
//
// The filters used to be written to sessionStorage and read back on every
// entry, so the report opened on whatever branch and date range it was last
// asked for -- a week ago, by whoever last used the browser -- and the rows of
// that run came back with them from the store. Both are gone: the report opens
// on this branch's current transaction date with an empty table, and shows
// figures only for the question actually asked.
//
// ⚠️ BUT A ROUND TRIP IS NOT A NEW VISIT, and that is a different question.
// Opening a voucher from a row and coming back landed on the transaction date
// again, so a clerk working through the 19th of August was returned to today
// after every correction and had to type the range in once more.
//
// The applied range rides in the ADDRESS BAR for that -- and only there. Coming
// back lands on the URL that was left, so the range comes with it; opening the
// report from the menu carries no query and gets the transaction date, which is
// what the paragraph above insists on. Nothing is remembered between sessions,
// nothing is inherited from whoever used the browser last, and a range that
// looks wrong can be read off the URL rather than guessed at.
const CashBook = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const highlightRules = useHighlightRules();
  const navigate = useNavigate();
  // Trading's combined screen or Tiles', whichever this branch writes.
  const combinedEntryRoute = useCombinedEntryRoute();
  const [params, setParams] = useSearchParams();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const cashBookData = useSelector((state) => state.cashBook);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [endDate, setEndDate] = useState<Date | null>(null); // Define state with type
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [isSelected, setIsSelected] = useState<number | string>('');
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<OptionType | null>(null);
  const [branchPad, setBranchPad] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRemoveApprovalConfirm, setShowRemoveApprovalConfirm] = useState(false);
  const [selectedApprovalRow, setSelectedApprovalRow] = useState<any | null>(null);

  /**
   * Whether the range in the address bar has already been run on this visit.
   *
   * A ref, not state: the effect that restores the range can fire again when
   * the branch list resolves, and re-running would refetch a report already on
   * screen. Setting it must not itself cause a render either, or the guard
   * would be the reason for the render it is guarding against.
   */
  const answered = useRef(false);
  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const { removingApprovalId, removeVoucherApproval, getVoucherId } = useRemoveVoucherApproval();
  const settings = useSelector((state: any) => state.settings);
  const showVoucherImage = String(settings?.data?.branch?.show_voucher_image) === '1';
  const userPermissions = settings?.data?.permissions || [];
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');
  const canApproveCashbook = hasAnyPermission(userPermissions, ['cashbook.approved']);
  const canRemoveApproval = hasPermission(userPermissions, 'remove.approval');
  const canEditVoucher = hasAnyPermission(userPermissions, [
    'purchase.edit',
    'sales.edit',
    'cash.received.edit',
    'cash.payment.edit',
  ]);

  interface OptionType {
    value: string;
    label: string;
    additionalDetails: string;
  }


  const runCashBook = () => {
    // ⚠️ Both boxes, before anything is asked of the server. Clearing one is
    // allowed -- the date field lets it happen on purpose -- and dayjs(null)
    // formats to the string "Invalid Date", which went off to the API as though
    // it were a date and came back with nothing, looking like a report with no
    // rows rather than a question nobody could answer.
    if (!startDate || !endDate) {
      toast.error(t('reportUiA.cashbook.bothDatesNeeded'));
      return;
    }

    const startD = dayjs(startDate).format('YYYY-MM-DD');
    const endD = dayjs(endDate).format('YYYY-MM-DD');

    dispatch(getCashBook({ branchId, startDate: startD, endDate: endD }));

    // ⚠️ Written on APPLY, not on every change of a date box. What goes in the
    // address bar is the question that was actually asked -- a half-typed range
    // nobody ran is not somewhere to come back to.
    //
    // The branch goes in with the dates. It is half the question: a cash book
    // is a range AND a branch, and coming back to the right fortnight of the
    // wrong branch would put someone else's figures under the heading being
    // read. Only written where one is chosen, so a bare ?from=&to= is never
    // handed back a branch of "".
    //
    // replace, so pressing Apply four times does not put four entries in the
    // history for Back to walk out of one at a time.
    setParams(
      branchId == null
        ? { from: startD, to: endD }
        : { from: startD, to: endD, branch: String(branchId) },
      { replace: true },
    );

    setFilterOpen(false);
  };

  useEffect(() => {
    // Whatever the last run left in the store goes first, before anything can
    // be drawn from it.
    dispatch(clearCashBook());
    dispatch(getDdlProtectedBranch());
    setIsSelected(user.user.branch_id);
    setBranchId(user.user.branch_id);
    setBranchPad(user?.user?.branch_id.toString().padStart(4, '0'));
  }, []);

  useEffect(() => {
    setTableData(cashBookData?.data);
  }, [cashBookData]);

  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };
  const handleStartDate = (e: any) => {
    setStartDate(e);
  };
  const handleEndDate = (e: any) => {
    setEndDate(e);
  };
  const handleActionButtonClick = () => {
    runCashBook();
  };

  const handleResetFilters = () => {
    // ⚠️ The range goes with it. With the applied one in the address bar, a
    // Reset that only shut the panel would leave the report on a range the
    // screen was no longer showing -- and no way back to the default short of
    // editing the URL by hand.
    const onDate = transactionDate();

    if (onDate) {
      setStartDate(onDate);
      setEndDate(onDate);
    }

    // Back to the screen's opening state: own branch, default print settings,
    // and no rows left over from the last run.
    setBranchId(user.user.branch_id);
    setPerPage(0);
    setFontSize(10);
    dispatch(clearCashBook());
    setParams({}, { replace: true });
    setFilterOpen(false);
  };

  /** This branch's working date, as the branch dropdown reports it. */
  const transactionDate = (): Date | null => {
    const said = branchDdlData?.protectedData?.transactionDate;

    if (!said) return null;

    const [day, month, year] = said.split('/');

    return new Date(Number(year), Number(month) - 1, Number(day));
  };

  /**
   * A date out of the address bar, or null where there is none.
   *
   * Read by hand rather than handed to `new Date`: 'YYYY-MM-DD' with no zone is
   * read as UTC midnight, and east of Greenwich that is still the day before --
   * the range would come back one day short of the one that was left.
   */
  const fromUrl = (key: string): Date | null => {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.get(key) ?? '');

    return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
  };

  useEffect(() => {
    if (
      branchDdlData?.protectedData?.data &&
      branchDdlData?.protectedData?.transactionDate
    ) {
      setDropdownData(branchDdlData?.protectedData?.data);

      // ⚠️ The address bar wins where it has something to say. Coming back from
      // a voucher lands on the URL that was left, so the range that was being
      // worked on is still there; arriving from the menu carries no query and
      // gets the branch's transaction date, which is what a fresh visit means.
      const from = fromUrl('from');
      const to = fromUrl('to');
      const onDate = transactionDate();
      const asked = Number(params.get('branch')) || null;
      const branch = asked ?? user.user.branch_id;

      setStartDate(from ?? onDate);
      setEndDate(to ?? from ?? onDate);
      setBranchId(branch);

      // ⚠️ And then ASK it. Restoring the boxes without running the report left
      // the screen stating a question above the words "No data found" -- which
      // reads as an answer, and a false one: an empty cash book for a range
      // that has vouchers in it. Coming back from editing a voucher is the
      // common way in, and the edit itself is what the reader wants to see.
      //
      // Dispatched with these values rather than through runCashBook(), which
      // reads the state this effect has only just asked React to set and would
      // otherwise send the previous render's dates.
      //
      // Only where the URL carried a range: arriving from the menu is not
      // somebody returning to anything, and firing a report nobody asked for
      // would put a wait on the plain act of opening the screen.
      if (from && !answered.current) {
        answered.current = true;

        dispatch(getCashBook({
          branchId: branch,
          startDate: dayjs(from).format('YYYY-MM-DD'),
          endDate: dayjs(to ?? from).format('YYYY-MM-DD'),
        }));
      }
    }
  }, [branchDdlData?.protectedData?.data]);

  const handleApproveClick = async (rowArg?: any) => {
    const targetRow = rowArg ?? selectedApprovalRow;
    const voucherId = Number(targetRow?.mtm_id ?? targetRow?.mtmId ?? 0);

    if (!voucherId) {
      toast.error(t('reportUiA.cashbook.approvalIdNotFound'));
      return;
    }

    try {
      setApprovingId(voucherId);
      const response = await httpService.post(`${API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL}/${voucherId}`, {});
      const result = response?.data;

      if (result === '1' || result?.success) {
        toast.success(t('reportUiA.cashbook.voucherApproved'));
        setShowApproveConfirm(false);
        setSelectedApprovalRow(null);
        runCashBook();
        return;
      }

      if (result === '2') {
        toast.error(t('reportUiA.cashbook.voucherNotFound'));
        return;
      }

      toast.error(typeof result === 'string' ? result : t('reportUiA.cashbook.approvalFailed'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('reportUiA.cashbook.approvalFailed'));
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemoveApprovalClick = async (rowArg?: any) => {
    await removeVoucherApproval(rowArg ?? selectedApprovalRow, {
      onSuccess: () => {
        setShowRemoveApprovalConfirm(false);
        setSelectedApprovalRow(null);
        runCashBook();
      },
    });
  };

  const handleEditVoucher = (row: any) => {
    const combinedNumber = String(row?.combined_number || '').trim();
    if (combinedNumber) {
      const combinedOpenState = getCombinedVoucherOpenState(row);
      if (combinedOpenState.hasApprovedVoucher) {
        if (!combinedOpenState.editableVoucherNo) {
          toast.error(t('reportUiA.cashbook.approvedCannotOpen'));
          return;
        }

        const editTarget = getVoucherEditTarget(combinedOpenState.editableVoucherNo);
        const editState = buildVoucherAutoEditState(combinedOpenState.editableVoucherNo);

        if (!editTarget || !editState) {
          toast.error(t('reportUiA.cashbook.editRouteNotFound'));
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

    // By the row, not the number alone: an Employee Loan is a "2-" voucher
    // but is edited on its own screen (the report marks it `edit_screen`), and
    // an invoice row names the form that wrote it.
    const voucherNo = getEditableVoucherNo(row);
    const editTarget = getVoucherEditTargetForRow(row);
    const editState = buildVoucherAutoEditStateForRow(row);

    if (!voucherNo || !editTarget || !editState) {
      toast.error(t('reportUiA.cashbook.editRouteNotFound'));
      return;
    }

    navigate(getVoucherEditRouteForRow(row, editTarget), { state: editState });
  };

  // The branch's saved cash_book Paper Layout where there is one; CashBookPrint where not.
  const paper = useCashBankPaper('cash_book', t('tabLabel.Cash Book'));
  const mobileFormat = useMobileFormat();
  const printWithPaper = () => {
    const from = startDate ? dayjs(startDate).format(appDayjsFormat()) : '-';
    const to = endDate ? dayjs(endDate).format(appDayjsFormat()) : '-';
    void paper.print(
      () =>
        toCashBookDocumentData({
          rows: tableData || [],
          period: `${from} ${t('reportLabel.to')} ${to}`,
          dateText: (value) => formatAppDate(value),
          mobileText: (value) => formatMobile(value, mobileFormat),
          describe: description,
        }),
      () => handlePrint(),
      { rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
    );
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Cash Book'),
    // onAfterPrint: () => alert('Printed successfully!'),
  });

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setPerPage(value);
    } else {
      setPerPage(10); // Reset if input is invalid
    }
  };
  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);

    if (!isNaN(value)) {
      setFontSize(value);
    } else {
      setFontSize(10); // Reset if input is invalid
    }
  };



  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      width: '80px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <div>{row?.sl_number ? row.sl_number : '-'}</div>,
    },
    {
      key: 'vr_date',
      header: t('reportUiA.cashbook.vrDate'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center px-1!',
      render: (row: any) => formatAppDate(row.vr_date) || row.vr_date,
    },
    {
      key: 'vr_no',
      header: t('uiLabel.Vr No'),
      width: '80px',
      headerClass: 'text-center',
      cellClass: 'text-center px-2!',
      render: (row: any) => (
        <div
          className="cursor-pointer hover:underline"
          onClick={() =>
            handleVoucherPrint({
              ...row,
              mtm_id: row?.mtm_id ?? row?.mtmId ?? row?.mid ?? row?.id,
            })
          }
        >
          {row.vr_no}
        </div>
      ),
    },
    {
      key: 'nam',
      header: t('uiLabel.Description'),
      render: (row: any) => (
        <div className="w-full max-w-md sm:max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl">
          <div className="truncate">
            <a href={routes.report_ledger} target="_blank" rel="noreferrer">
              {description(row).party ? (
                <span className="block">{description(row).party}</span>
              ) : null}
              <span>{description(row).account}</span>
              {row?.pay_branch_name ? (
                <p className="text-sm text-fuchsia-600 dark:text-green-500">{row.pay_branch_name}</p>
              ) : (
                ''
              )}
              {/* text-sky-500 */}
              {row.somity ? (
                <span className="text-sm"> ({row?.somity?.idfr_code})</span>
              ) : (
                ''
              )}
              {row.somity && (
                <>
                  <p className="text-sm text-[rgb(var(--c-text-muted))]">
                    {row?.somity?.somity_name && row?.somity?.somity_id
                      ? `${row.somity.somity_name} (${row.somity.somity_id})`
                      : ''}
                  </p>
                  <p className="text-sm text-[rgb(var(--c-text-muted))]">{row?.somity?.mobile}</p>
                </>
              )}



            </a>
          </div>
          <div className="text-sm text-[rgb(var(--c-text-muted))] wrap-break-word whitespace-normal">
            <span className={highlightLineClass(matchHighlightRule(row?.remarks, highlightRules))}>
              {row?.remarks}
            </span>

            {row?.order_number ? (
              <p className="text-sm text-fuchsia-600 dark:text-green-500">{row.order_number}</p>
            ) : (
              ''
            )}


          </div>
        </div>
      ),
    },
    {
      key: 'credit',
      header: t('uiLabel.Received'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <>
          <p className="">
            {row.credit > 0 ? thousandSeparator(row.credit) : '-'}
          </p>
        </>
      ),
    },
    {
      key: 'debit',
      header: t('uiLabel.Payment'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <>
          <p className="">
            {row.debit > 0 ? thousandSeparator(row.debit) : '-'}
          </p>
        </>
      ),
    },
    // Branch > Feature Controls > Show Voucher Image.
    ...(showVoucherImage
      ? [
        {
          key: 'voucher_image',
          header: t('uiLabel.Voucher'),
          render: (row: any) => {
            return (
              <ImagePopup
                title={row?.remarks || ''}
                branchPad={row?.branchPad || ''}
                voucher_image={row?.voucher_image || ''}
                openPdfInNewTab
              />
            );
          },
        },
      ]
      : []),
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        const voucherId = getVoucherId(row);
        const isApproved = Number(row?.is_approved ?? 0) === 1;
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
            canShowEditAction={canEditVoucher && !isApproved}
            canEditVoucher={canEditVoucher}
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
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE (owner, 2026-12-27). Where the branch has
   * a Cash Book layout, the screen shows its columns, names and lines -- the same
   * cells the print writes (paperScreenColumns.tsx) -- then the voucher image and
   * Action. The voucher number still opens the voucher; the report's own total
   * rows stay bold; a remark keeps its Highlight Rule box. No layout: as before.
   */
  const cashBookPaper = usePaperTemplate('cash_book', branchId ?? settings?.data?.branch?.id);
  const cashBookRows = useMemo(() => {
    if (!cashBookPaper) return null;
    const list = Array.isArray(tableData) ? tableData : [];
    const adapted = toCashBookDocumentData({
      rows: list,
      period: '',
      dateText: (value) => formatAppDate(value),
      mobileText: (value) => formatMobile(value, mobileFormat),
      describe: description,
    }).products;
    return new Map<any, any>(list.map((row: any, index: number) => [row, adapted?.[index]]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cashBookPaper, tableData, mobileFormat]);

  const shownColumns = cashBookPaper && cashBookRows
    ? [
        ...paperToScreenColumns(cashBookPaper, {
          rowOf: (data) => cashBookRows.get(data),
          linkFor: (data, row, line) =>
            line && row?.cb_vr_no && line === String(row.cb_vr_no)
              ? () => handleVoucherPrint({ ...data, mtm_id: data?.mtm_id ?? data?.mtmId ?? data?.mid ?? data?.id })
              : undefined,
          lineClass: (data, row, line) => {
            const remark = String(data?.remarks ?? '').trim();
            const boxed = remark && line.includes(remark) ? highlightLineClass(matchHighlightRule(remark, highlightRules)) : '';
            return [row?.__bold ? 'font-semibold' : '', boxed].filter(Boolean).join(' ');
          },
        }),
        ...columns.filter((column: any) => ['voucher_image', 'action'].includes(column.key)),
      ]
    : columns;


  return (
    <div className="">
      <HelmetTitle title={t('tabLabel.Cash Book')} />
      <div className="py-3">
        {selectedOption && (
          <div className="mt-4">
            <p>{t('reportUiA.cashbook.selected')}</p>
            <p className="font-bold">{selectedOption.label}</p>
          </div>
        )}
        {/* The same bar as the Daily Account Book's: one column per question, the
            buttons beside them where there is room and below where there is not. */}
        <div className={useFilterMenuEnabled ? 'flex flex-wrap items-end gap-3' : 'flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between'}>
          <FilterMenuShell
            enabled={useFilterMenuEnabled}
            isOpen={filterOpen}
            onToggle={() => setFilterOpen((prev) => !prev)}
            menuWidthClassName="w-[min(92vw,320px)]"
            inlineClassName="grid w-full min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-3 xl:flex-1 [&>*]:min-w-0"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Select Branch')}</label>
              {branchDdlData.isLoading == true ? <Loader /> : ''}
              <BranchDropdown
                defaultValue={user?.user?.branch_id}
                value={branchId == null ? '' : String(branchId)}
                onChange={handleBranchChange}
                className="w-full px-3 text-sm font-medium"
                branchDdl={dropdownData}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
              <InputDatePicker
                setCurrentDate={handleStartDate}
                className="w-full text-sm font-medium"
                onRange={(from, to) => {
                  setStartDate(from);
                  setEndDate(to);
                }}
                selectedDate={startDate}
                setSelectedDate={setStartDate}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.End Date')}</label>
              <InputDatePicker
                setCurrentDate={handleEndDate}
                className="w-full text-sm font-medium"
                selectedDate={endDate}
                setSelectedDate={setEndDate}
              />
            </div>

            <div className={`flex gap-2 pt-1 ${useFilterMenuEnabled ? 'justify-end md:col-span-2 xl:col-span-4' : 'hidden'}`}>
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
          </FilterMenuShell>

          {useFilterMenuEnabled ? (
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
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
              <div className="w-20">
                <label htmlFor="perPage" className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                  {t('uiLabel.Rows')}
                </label>
                <PrintRowsInput
                  id="perPage"
                  name="perPage"
                  label=""
                  value={perPage.toString()}
                  onChange={handlePerPageChange}
                  type='text'
                  className="font-medium text-sm w-full! text-center"
                />
              </div>

              <div className="w-20">
                <label htmlFor="fontSize" className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                  {t('uiLabel.Font')}
                </label>
                <PrintFontInput
                  id="fontSize"
                  name="fontSize"
                  label=""
                  value={fontSize.toString()}
                  onChange={handleFontSizeChange}
                  type='text'
                  className="font-medium text-sm w-full! text-center"
                />
              </div>
              <PrintButton
                onClick={printWithPaper}
                label={t('uiLabel.Print')}
                className="px-6"
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
            </div>
          ) : (
            <div className="flex min-w-0 flex-wrap items-end gap-2 xl:shrink-0">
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
              <div>

                <PrintRowsInput
                  id="perPage"
                  name="perPage"
                  label=""
                  value={perPage.toString()}
                  onChange={handlePerPageChange}
                  type='text'
                  className="font-medium text-sm w-20! text-center"
                />
              </div>

              <div>

                <PrintFontInput
                  id="fontSize"
                  name="fontSize"
                  label=""
                  value={fontSize.toString()}
                  onChange={handleFontSizeChange}
                  type='text'
                  className="font-medium text-sm w-20! text-center"
                />
              </div>
              <PrintButton
                onClick={printWithPaper}
                label={t('uiLabel.Print')}
                className="px-6"
                disabled={!Array.isArray(tableData) || tableData.length === 0}
              />
            </div>
          )}
        </div>
      </div>
      <div className="overflow-y-auto">
        {cashBookData.isLoading ? <Loader /> : ''}
        <Table columns={shownColumns} data={tableData || []} tableClassName={cashBookPaper ? PAPER_TABLE_CLASS : undefined} />

        {/* === Hidden Print Component === */}
        <div className="hidden">
          <CashBookPrint
            ref={printRef}
            rows={tableData || []}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('tabLabel.Cash Book')}
            rowsPerPage={Number(perPage)}
            fontSize={Number(fontSize)}
          />

          <VoucherPrintRegistry
            ref={voucherRegistryRef}
            rowsPerPage={Number(perPage)}
            fontSize={Number(fontSize)}
          />
        </div>
        {paper.node}
      </div>
    </div>
  );
};

export default CashBook;
