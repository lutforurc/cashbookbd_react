import React, { useEffect, useRef, useState } from 'react';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { toast } from 'react-toastify';   
import { useReactToPrint } from 'react-to-print';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch'; 
import { employeeLoanLedger } from './employeeLoanSlice'; 
import LoanLedgerPrint from './LoanLedgerPrint';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { FiSearch } from 'react-icons/fi';
import ImagePopup from '../../../utils/others/ImagePopup';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { useCashBankPaper } from '../../reports/cashbook/useCashBankPaper';
import { toLoanLedgerData } from '../../../utils/print-designer/papers/hrmsPapers';
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';

const LoanLedger = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const ledgerData = useSelector((state) => state.ledger);
  const coal4 = useSelector((state) => state.coal4);
  const settings = useSelector((state: any) => state.settings); 
  const employeeLoan = useSelector((state: any) => state.employeeLoan); 
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]); // Initialize as an empty array
  const [employeeData, setEmployeeData] = useState<any[]>([]); // Initialize as an empty array
  const [branchId, setBranchId] = useState<number | null>(null);
  const [ledgerId, setLedgerAccount] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [branchPad, setBranchPad] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(12);
  const voucherRegistryRef = useRef<any>(null); 

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user.user.branch_id);
    setBranchPad(user?.user?.branch_id.toString().padStart(4, '0'));
  }, []);



  useEffect(() => {
    if (employeeLoan.ledgerData) {
      const tableRows = employeeLoan?.ledgerData?.data;
      const employeeRows = employeeLoan?.ledgerData?.employeeData;
      setTableData(tableRows);
      setEmployeeData(employeeRows);
    } else {
      setTableData([]); // Clear table data if loading or no data
      setEmployeeData([]); // Clear employee data if loading or no data
    } 
  }, [employeeLoan]);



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
      toast.info(t('hrmLoan.selectLedger'));
      return;
    }
    dispatch(
      employeeLoanLedger({ branchId, ledgerId, startDate: startD, endDate: endD }),
    );
    // dispatch(getCoal4ById(Number(ledgerId)));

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
      setStartDate(startDate);
      setEndDate(endDate);

      setBranchId(user.user.branch_id);
    }
  }, [branchDdlData?.protectedData]);

  const columns = [
    {
      key: 'sl',
      header: t('employeeList.slNo'),
      headerClass: 'text-center ',
      cellClass: 'text-center ',
      render: (row: any) => (
        <div className="">{row.sl ? row.sl : ''}</div>
      ),
    }, 
    {
      key: 'vr_no',
      header: t('hrmLoan.vrNoDate'),
      render: (row: any) => (
        <div className=""> 
          <div>{row.vr_no ? row.vr_no : ''}</div>
          <div>{row.vr_date ? dayjs(row.vr_date).format(appDayjsFormat()) : ''}</div> 
        </div>
      ),
    }, 
    {
      key: 'remarks',
      header: t('uiLabel.Remarks'),
      render: (row: any) => (
        <div className="">
          <div className='block text-gray-900 dark:text-[rgb(var(--c-text))]'>{row.remarks ? row.remarks : ''}</div>
          <div className='block text-gray-500 dark:text-gray-500'>{row.branch_name ? ` ${row.branch_name}` : ''}</div>
          </div>
      ),
    }, 
    {
      key: 'received_amt',
      header: t('uiLabel.Received'),
      headerClass: 'text-right ',
      cellClass: 'text-right ',
      render: (row: any) => (
        <div className="">
          {row.received_amt ?  thousandSeparator( row.received_amt) : ''}
          {Number(row.installment) > 0 && (
            <div className="text-xs text-gray-500 dark:text-gray-400">{t('uiLabel.Installment')}: {thousandSeparator(row.installment)}</div>
          )}
        </div>
      ),
    }, 
    {
      key: 'payment_amt',
      header: t('uiLabel.Payment'),
      headerClass: 'text-right ',
      cellClass: 'text-right ',
      render: (row: any) => (
        <div className="">{row.payment_amt ?  thousandSeparator( row.payment_amt) : ''}</div>
      ),
    }, 
    {
      key: 'voucher_image',
      header: t('uiLabel.Voucher'),
      headerClass: 'text-center ',
      cellClass: 'text-center ',
      render: (row: any) => {
        const rowBranchPad = row.branch_pad || (row.branch_id ? row.branch_id.toString().padStart(4, '0') : '');

        return rowBranchPad && row.voucher_image ? (
          <div className="flex justify-center">
            <ImagePopup
              branchPad={rowBranchPad}
              voucher_image={row.voucher_image}
              title={t('uiLabel.Voucher Image')}
            />
          </div>
        ) : (
          <span />
        );
      },
    },
  ];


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

 
 

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Loan Ledger'),
  });
  // The branch's saved loan_ledger Paper Layout where there is one; LoanLedgerPrint where not.
  const paper = useCashBankPaper('loan_ledger', t('tabLabel.Loan Ledger'));
  const printWithPaper = () => {
    void paper.print(
      () =>
        toLoanLedgerData({
          rows: tableData || [],
          employee: employeeData,
          from: startDate ? dayjs(startDate).format(appDayjsFormat()) : '-',
          to: endDate ? dayjs(endDate).format(appDayjsFormat()) : '-',
          dateText: (value) => dayjs(value).format(appDayjsFormat()),
        }),
      () => handlePrint(),
      { rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
    );
  };

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Loan Ledger
   * layout, the screen shows its columns, names, lines and Own format -- the
   * cells the print writes (paperScreenColumns.tsx) -- then the screen's own
   * Voucher image, with the two totals under the paper's own columns. The
   * opening row has no Sl. No., as on the paper. No layout: as before.
   */
  const loanPaper = usePaperTemplate('loan_ledger', undefined);
  const loanList: any[] = tableData || [];
  const loanData = loanPaper
    ? toLoanLedgerData({ rows: loanList, from: '', to: '', dateText: (value) => dayjs(value).format(appDayjsFormat()) })
    : null;
  const loanRowOf = new Map<any, any>(loanList.map((row: any, index: number) => [row, loanData?.products?.[index]]));
  const shownColumns: any[] = loanPaper
    ? [
        ...paperToScreenColumns(loanPaper, { rowOf: (data) => loanRowOf.get(data) }).map((column: any) =>
          column.key.endsWith('_sl')
            ? { ...column, render: (data: any, at: number) => (loanRowOf.get(data)?.sl === '' ? null : column.render(data, at)) }
            : column,
        ),
        ...columns.filter((column: any) => column.key === 'voucher_image'),
      ]
    : columns;
  const loanFoot = (loanData?.basic as any)?.__foot ?? {};
  const loanFooterRows =
    loanPaper && loanList.length
      ? [
          paperFootRow(
            loanPaper,
            { ll_received: thousandSeparator(loanFoot.ll_received || 0), ll_payment: thousandSeparator(loanFoot.ll_payment || 0) },
            t('uiLabel.Total'),
            1,
          ),
        ]
      : undefined;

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

  const branchOptions = settings?.data?.branch?.branch_types_id === 1
    ? [{ id: "", name: t('hrmLoan.allBranches') }, ...(dropdownData ?? [])]
    : [...(dropdownData ?? [])];

  const transactionAccountHandler = (selectedOption: any) => {
    setLedgerAccount(Number(selectedOption?.value ?? '')); 
  };

  return (
    <div className="">
      <HelmetTitle title={t('tabLabel.Loan Ledger')} />
      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1">
            <div>
              {' '}
              <label htmlFor="">{t('uiLabel.Select Branch')}</label>
            </div>
            <div>
              {branchDdlData.isLoading == true ? <Loader /> : ''}
              <BranchDropdown
                defaultValue={user?.user?.branch_id}
                onChange={handleBranchChange}
                className="w-full font-medium text-sm p-2"
                branchDdl={branchOptions}
              />
            </div>
          </div>

          <div className="min-w-[180px] flex-1">
            <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Select Employee')}</label>
            <EmployeeDropdownSearch
 id="account"
 name="account"
 placeholder={t('uiLabel.Select Employee')}
 onSelect={transactionAccountHandler} 
 className="w-full font-medium text-sm "
 onKeyDown={(e: any) => {
                if (e.key === 'Enter') document.getElementById('remarks')?.focus();
              }}
            />
          </div> 

          {/* The two dates are one cell, so a full line never splits them. */}
          <div className="flex min-w-[min(312px,100%)] flex-[2_1_312px] gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="">{t('reportLabel.Start Date')}</label>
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
              <label htmlFor="">{t('reportLabel.End Date')}</label>
              <InputDatePicker
   setCurrentDate={handleEndDate}
   className="w-full font-medium text-sm "
   selectedDate={endDate}
   setSelectedDate={setEndDate}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-end gap-2">
            <div>
              <PrintRowsInput
 id="perPage"
 name="perPage"
 label={t('uiLabel.Rows')}
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type='text'
 className="font-medium text-sm w-16!"
              />
            </div>
            <div>
              <PrintFontInput
 id="fontSize"
 name="fontSize"
 label={t('uiLabel.Font')}
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type='text'
 className="font-medium text-sm w-16!"
              />
            </div>
            <ButtonLoading
              onClick={handleActionButtonClick}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Run')}
              icon={<FiSearch size={15} />}
              className="px-4"
            />
            <PrintButton
              onClick={printWithPaper}
              label=""
            />
          </div>
        </div>
      </div>
      <div className="overflow-y-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        {ledgerData.isLoading && <Loader />}
        <Table
          columns={shownColumns}
          tableClassName={loanPaper ? PAPER_TABLE_CLASS : undefined}
          data={tableData || []}
          footerRows={loanFooterRows}
        />{' '}

        <div className="hidden">
          <LoanLedgerPrint
            ref={printRef}
            rows={tableData || []}
            startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : undefined}
            endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : undefined}
            title={t('tabLabel.Loan Ledger')}
            coal4={coal4.coal4ById || undefined}
            rowsPerPage={Number(perPage)}
            fontSize={Number(fontSize)}
            showBranchName={branchId === null}
            employeeData={employeeData as any || undefined}  
          />
        </div>
        {paper.node}
      </div>
    </div>
  );
};

export default LoanLedger;
