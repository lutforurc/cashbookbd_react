import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ButtonLoading,
  PrintButton,
} from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import { getBankBook } from './bankBookSlice';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import dayjs from 'dayjs';
import { appDayjsFormat, formatAppDate } from '../../../utils/utils-functions/appDate';
import ImagePopup from '../../../utils/others/ImagePopup';
import thousandSeparator from './../../../utils/utils-functions/thousandSeparator';
import { useReactToPrint } from 'react-to-print';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import BankBookPrint from './BankBookPrint';
import { useCashBankPaper } from '../cashbook/useCashBankPaper';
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

const BANKBOOK_FILTER_STORAGE_KEY = 'bankbook-filter-state';

type BankBookSavedFilters = {
  branchId?: number | string | null;
  startDate?: string | null;
  endDate?: string | null;
  perPage?: number | string | null;
  fontSize?: number | string | null;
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

const readSavedBankBookFilters = (): BankBookSavedFilters | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(BANKBOOK_FILTER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};


const BankBook = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Trading's combined screen or Tiles', whichever this branch writes.
  const combinedEntryRoute = useCombinedEntryRoute();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const bankBookData = useSelector((state) => state.bankBook);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [endDate, setEndDate] = useState<Date | null>(null); // Define state with type
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [isSelected, setIsSelected] = useState<number | string>('');
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<OptionType | null>(null);
  const [branchPad, setBranchPad] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRemoveApprovalConfirm, setShowRemoveApprovalConfirm] = useState(false);
  const [selectedApprovalRow, setSelectedApprovalRow] = useState<any | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const restoredFilterRef = useRef(false);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const { removingApprovalId, removeVoucherApproval, getVoucherId } = useRemoveVoucherApproval();
  const settings = useSelector((state: any) => state.settings);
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

  const runBankBook = () => {
    const startD = dayjs(startDate).format('YYYY-MM-DD');
    const endD = dayjs(endDate).format('YYYY-MM-DD');

    dispatch(getBankBook({ branchId, startDate: startD, endDate: endD }));
    saveBankBookFilters();
    setFilterOpen(false);
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setIsSelected(user.user.branch_id);
    setBranchId(user.user.branch_id);
    setBranchPad(user?.user?.branch_id.toString().padStart(4, '0'));
  }, []);

  const saveBankBookFilters = () => {
    if (typeof window === 'undefined') return;

    const filters: BankBookSavedFilters = {
      branchId,
      startDate: startDate ? dayjs(startDate).format('YYYY-MM-DD') : null,
      endDate: endDate ? dayjs(endDate).format('YYYY-MM-DD') : null,
      perPage,
      fontSize,
    };

    window.sessionStorage.setItem(
      BANKBOOK_FILTER_STORAGE_KEY,
      JSON.stringify(filters),
    );
  };

  useEffect(() => {
    const savedFilters = readSavedBankBookFilters();
    if (!savedFilters) return;

    restoredFilterRef.current = true;
    setBranchId(toNullableNumber(savedFilters.branchId) ?? user.user.branch_id);
    setStartDate(parseStoredDate(savedFilters.startDate));
    setEndDate(parseStoredDate(savedFilters.endDate));
    setPerPage(toNullableNumber(savedFilters.perPage) ?? 12);
    setFontSize(toNullableNumber(savedFilters.fontSize) ?? 12);
  }, []);

  useEffect(() => {
    setTableData(bankBookData?.data);
  }, [bankBookData]);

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
    runBankBook();
  };

  // Back to how the screen opens: own branch, the transaction date, default print sizes.
  const handleResetFilters = () => {
    restoredFilterRef.current = false;
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(BANKBOOK_FILTER_STORAGE_KEY);
    setBranchId(user.user.branch_id);
    const txDate = branchDdlData?.protectedData?.transactionDate;
    if (txDate) {
      const [day, month, year] = txDate.split('/');
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
      setStartDate(parsedDate);
      setEndDate(parsedDate);
    }
    setPerPage(0);
    setFontSize(12);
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
      if (!restoredFilterRef.current) {
        setStartDate(parsedDate);
        setEndDate(parsedDate);
        setBranchId(user.user.branch_id);
      }
    } else {
    }
  }, [branchDdlData?.protectedData?.data]);

  const handleApproveClick = async (rowArg?: any) => {
    const targetRow = rowArg ?? selectedApprovalRow;
    const voucherId = Number(targetRow?.mtm_id ?? targetRow?.mtmId ?? 0);

    if (!voucherId) {
      toast.error(t('reportUiA.bankbook.approvalIdNotFound'));
      return;
    }

    try {
      setApprovingId(voucherId);
      const response = await httpService.post(`${API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL}/${voucherId}`, {});
      const result = response?.data;

      if (result === '1' || result?.success) {
        toast.success(t('reportUiA.bankbook.voucherApproved'));
        setShowApproveConfirm(false);
        setSelectedApprovalRow(null);
        runBankBook();
        return;
      }

      if (result === '2') {
        toast.error(t('reportUiA.bankbook.voucherNotFound'));
        return;
      }

      toast.error(typeof result === 'string' ? result : t('reportUiA.bankbook.voucherApprovalFailed'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('reportUiA.bankbook.voucherApprovalFailed'));
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemoveApprovalClick = async (rowArg?: any) => {
    await removeVoucherApproval(rowArg ?? selectedApprovalRow, {
      onSuccess: () => {
        setShowRemoveApprovalConfirm(false);
        setSelectedApprovalRow(null);
        runBankBook();
      },
    });
  };

  const handleEditVoucher = (row: any) => {
    saveBankBookFilters();

    const combinedNumber = String(row?.combined_number || '').trim();
    if (combinedNumber) {
      const combinedOpenState = getCombinedVoucherOpenState(row);
      if (combinedOpenState.hasApprovedVoucher) {
        if (!combinedOpenState.editableVoucherNo) {
          toast.error(t('reportUiA.bankbook.approvedVoucherCannotOpen'));
          return;
        }

        const editTarget = getVoucherEditTarget(combinedOpenState.editableVoucherNo);
        const editState = buildVoucherAutoEditState(combinedOpenState.editableVoucherNo);

        if (!editTarget || !editState) {
          toast.error(t('reportUiA.bankbook.editRouteNotFound'));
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
     * ⚠️ The bank screens, unless this row is the till talking to the bank.
     *
     * The voucher number cannot say which: its prefix is the acc_vr_type row --
     * 1 "Cash Receipt", 2 "Cash Payment" -- so it says received or paid and
     * nothing about cash or bank, and money banked on the Bank Received screen
     * is numbered 1-... exactly as a cash receipt is. Every row here was being
     * sent to the cash screens, where saving one moved its money leg off the
     * bank and into Cash.
     *
     * The server marks each row: `is_bank_voucher` is false only for cash
     * deposited to or withdrawn from the bank, which really is typed on a cash
     * screen. Absent -- an older server -- it falls back to the old behaviour
     * rather than guessing.
     */
    const openOnBankScreen = row?.is_bank_voucher === true;
    const editTarget = getVoucherEditTargetForRow(row, { bank: openOnBankScreen });
    const editState = buildVoucherAutoEditStateForRow(row, { bank: openOnBankScreen });

    if (!voucherNo || !editTarget || !editState) {
      toast.error(t('reportUiA.bankbook.editRouteNotFound'));
      return;
    }

    navigate(getVoucherEditRouteForRow(row, editTarget), { state: editState });
  };

  // The branch's saved bank_book Paper Layout where there is one; BankBookPrint where not.
  const paper = useCashBankPaper('bank_book', t('tabLabel.Bank Book'));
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
    documentTitle: t('tabLabel.Bank Book'),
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
      header: t('reportUiA.bankbook.vrDate'),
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
	            <a href={routes.report_ledger} target="_blank">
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
                  <p className="text-sm text-gray-500">
                    {row?.somity?.somity_name && row?.somity?.somity_id
                      ? `${row.somity.somity_name} (${row.somity.somity_id})`
                      : ''}
                  </p>
                  <p className="text-sm text-gray-500">{row?.somity?.mobile}</p>
                </>
              )}



            </a>
          </div>
          <div className="text-sm text-gray-500 wrap-break-word whitespace-normal">
            {row?.remarks}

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
      key: 'from_bank',
      header: t('uiLabel.Transaction Bank'),
      width: '160px',
      render: (row: any) => (
        <div className="wrap-break-word whitespace-normal">
          {row?.from_bank ? row.from_bank : '-'}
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
   * a Bank Book layout, the screen shows its columns, names and lines -- the same
   * cells the print writes (paperScreenColumns.tsx) -- then the voucher image and
   * Action. The voucher number still opens the voucher; the report's own total
   * rows stay bold. No layout: the screen's own columns, as before.
   */
  const bankBookPaper = usePaperTemplate('bank_book', branchId ?? settings?.data?.branch?.id);
  const bankBookRows = useMemo(() => {
    if (!bankBookPaper) return null;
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
  }, [bankBookPaper, tableData, mobileFormat]);

  const shownColumns = bankBookPaper && bankBookRows
    ? [
        ...paperToScreenColumns(bankBookPaper, {
          rowOf: (data) => bankBookRows.get(data),
          linkFor: (data, row, line) =>
            line && row?.cb_vr_no && line === String(row.cb_vr_no)
              ? () => handleVoucherPrint({ ...data, mtm_id: data?.mtm_id ?? data?.mtmId ?? data?.mid ?? data?.id })
              : undefined,
          lineClass: (_data, row) => (row?.__bold ? 'font-semibold' : ''),
        }),
        ...columns.filter((column: any) => ['voucher_image', 'action'].includes(column.key)),
      ]
    : columns;


  return (
    <div className="">
      <HelmetTitle title={t('tabLabel.Bank Book')} />
      <div className="py-3">
        {selectedOption && (
          <div className="mt-4">
            <p>{t('reportUiA.bankbook.selected')}</p>
            <p className="font-bold">{selectedOption.label}</p>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <FilterMenuShell
            enabled={useFilterMenuEnabled}
            isOpen={filterOpen}
            onToggle={() => setFilterOpen((prev) => !prev)}
            menuWidthClassName="w-[min(92vw,320px)]"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Select Branch')}</label>
              {branchDdlData.isLoading == true ? <Loader /> : ''}
              <BranchDropdown
 defaultValue={user?.user?.branch_id}
 value={branchId == null ? '' : String(branchId)}
 onChange={handleBranchChange}
 className="w-full font-medium text-sm p-2 "
 branchDdl={dropdownData}
              />
            </div>

            {/* The two dates are one cell, so a full line never splits them. */}
            <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Start Date')}</label>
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

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.End Date')}</label>
                <InputDatePicker
   setCurrentDate={handleEndDate}
   className="font-medium text-sm w-full "
   selectedDate={endDate}
   setSelectedDate={setEndDate}
                />
              </div>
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
            <div className="ml-auto grid grid-cols-[auto_auto_minmax(88px,0.45fr)_minmax(88px,0.45fr)_auto] items-end gap-2">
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
                  <label htmlFor="perPage" className="mb-1 block text-sm font-medium text-slate-700 dark:text-bodydark1">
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

              <div>
                  <label htmlFor="fontSize" className="mb-1 block text-sm font-medium text-slate-700 dark:text-bodydark1">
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
        {bankBookData.isLoading ? <Loader /> : ''}
        <Table columns={shownColumns} data={tableData || []} tableClassName={bankBookPaper ? PAPER_TABLE_CLASS : undefined} />

        {/* === Hidden Print Component === */}
        <div className="hidden">
          <BankBookPrint
            ref={printRef}
            rows={tableData || []}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('tabLabel.Bank Book')}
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

export default BankBook;
