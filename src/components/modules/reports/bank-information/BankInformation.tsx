import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { FiCheckSquare, FiRefreshCcw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { rl } from '../../../../i18n/reportLabel';

import Loader from '../../../../common/Loader';
import {
  ButtonLoading,
  PrintButton,
} from '../../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_REPORT_BANK_INFORMATION_DATA_URL } from '../../../services/apiRoutes';
import BankInformationPrint, {
  balanceLabels,
  splitBankRow,
  sumBankColumns,
} from './BankInformationPrint';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import { toBankInformationDocumentData } from '../../../utils/print-designer/papers/bankInformationPapers';

type BankInformationRow = {
  coa4_id?: number | string;
  bank_name?: string;
  /** Signed: what the head held the day before the period opened. */
  opening?: number | string;
  /** Signed: what the period itself did to it. */
  movement?: number | string;
  movement_debit?: number | string;
  movement_credit?: number | string;
  /** Signed: opening + movement. A negative one is an overdraft. */
  closing?: number | string;
  dr_bal?: number | string;
  cr_bal?: number | string;
};

// Names are translation keys, read through t() at render.
const reportTypes = [
  { id: '1', name: 'uiLabel.Bank Balance' },
  { id: '2', name: 'reportUiA.bankInformation.bankLoan' },
];

const getRowsFromResponse = (response: any): BankInformationRow[] => {
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response)) return response;
  return [];
};

/**
 * A figure in one of the six money columns.
 *
 * Nothing here is signed any more -- which way the money went is said by the
 * column it stands under -- so the colour follows the side instead: what the
 * branch holds or took in reads green, what it owes or paid out red. Zero is
 * left as thousandSeparator's dash rather than a 0, so a column of untouched
 * accounts does not read as a column of figures. All six columns share this
 * because a rule applied six times by hand is a rule that drifts.
 */
const money = (value: number, side: 'debit' | 'credit') => (
  <span
    className={
      value === 0
        ? 'text-slate-400'
        : side === 'debit'
          ? 'font-bold text-green-700'
          : 'font-bold text-red-600'
    }
  >
    {thousandSeparator(value)}
  </span>
);

const parseTransactionDate = (value?: string | null) => {
  if (!value) return new Date();
  const [day, month, year] = value.split('/').map((item) => Number(item.trim()));
  if (!day || !month || !year) return new Date();
  return new Date(year, month - 1, day);
};

const BankInformation = ({ user }: any) => {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const printRef = useRef<HTMLDivElement>(null);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);

  // The signed-in user's own branch to begin with -- the same branch the
  // dropdown opens on -- so what is loaded is what the box says. null is
  // "every branch I may see", which the server's branchScope() reads the same
  // way whether it arrives as null or as nothing at all.
  const [branchId, setBranchId] = useState<number | null>(
    user?.user?.branch_id ? Number(user.user.branch_id) : null,
  );
  const [reportTypeId, setReportTypeId] = useState('1');
  // A balance cannot be an OPENING one without a day to stand before, so the
  // report takes a period now rather than a single date. Month to date is what
  // a bank statement is usually read against, so that is where it starts.
  const [startDate, setStartDate] = useState<Date | null>(dayjs().startOf('month').toDate());
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [rows, setRows] = useState<BankInformationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(10);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
  }, [dispatch]);

  useEffect(() => {
    const transactionDate = branchDdlData?.protectedData?.transactionDate;
    if (transactionDate) {
      const asOf = parseTransactionDate(transactionDate);
      setEndDate(asOf);
      setStartDate(dayjs(asOf).startOf('month').toDate());
    }
  }, [branchDdlData?.protectedData?.transactionDate]);

  // The shared branch dropdown, like every other report: the user's own list,
  // with "All Branch" in front of it only for a head office -- a branch user
  // has no other branch to add up.
  const dropdownData =
    settings?.data?.branch?.branch_types_id === 1
      ? [{ id: '', name: t('uiLabel.All Branch') }, ...(branchDdlData?.protectedData?.data ?? [])]
      : [...(branchDdlData?.protectedData?.data ?? [])];

  const handleBranchChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const val = event.target.value;
    setBranchId(val === '' ? null : Number(val));
  };

  const translatedReportTypes = reportTypes.map((item) => ({ ...item, name: t(item.name) }));
  const selectedReportType =
    translatedReportTypes.find((item) => item.id === reportTypeId)?.name || t('uiLabel.Bank Balance');

  // Footed from the rows on screen rather than read off the payload, so the
  // foot of the report can never disagree with the column above it.
  const totals = useMemo(() => sumBankColumns(rows), [rows]);

  // What a balance on either side is called here -- an overdraft on a bank
  // account is an outstanding amount on a loan. Taken from the report type the
  // dropdown currently holds, so the header changes with it.
  const balanceHeads = balanceLabels(reportTypeId);

  const handleLoad = async () => {
    if (!startDate || !endDate) {
      toast.info(t('reportUiA.bankInformation.selectDates'));
      return;
    }

    if (dayjs(startDate).isAfter(dayjs(endDate), 'day')) {
      toast.info(t('reportUiA.bankInformation.startAfterEnd'));
      return;
    }

    setLoading(true);
    try {
      const { data } = await httpService.get(API_REPORT_BANK_INFORMATION_DATA_URL, {
        params: {
          branch_id: branchId,
          report_type_id: reportTypeId,
          startdate: dayjs(startDate).format('DD/MM/YYYY'),
          enddate: dayjs(endDate).format('DD/MM/YYYY'),
        },
      });

      setRows(getRowsFromResponse(data));
    } catch (error: any) {
      setRows([]);
      toast.error(error?.response?.data?.message || t('reportUiA.bankInformation.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setBranchId(user?.user?.branch_id ? Number(user.user.branch_id) : null);
    setReportTypeId('1');
    const asOf = parseTransactionDate(branchDdlData?.protectedData?.transactionDate);
    setEndDate(asOf);
    setStartDate(dayjs(asOf).startOf('month').toDate());
    setRowsPerPage(0);
    setFontSize(10);
    setRows([]);
  };

  const handleOldPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Bank Information'),
  });

  // The branch's saved `bank_information` layout, else the sheet above.
  const { printPaper, paper } = useSavedPaper('bank_information', t('tabLabel.Bank Information'));
  const handlePrint = () => {
    const from = startDate ? dayjs(startDate).format(appDayjsFormat()) : '-';
    const to = endDate ? dayjs(endDate).format(appDayjsFormat()) : '-';
    printPaper({
      branchId,
      rowsPerPage,
      fontSize,
      fallback: () => handleOldPrint(),
      build: () =>
        toBankInformationDocumentData(rows, splitBankRow, {
          reportType: selectedReportType,
          period: `${from} ${rl('to')} ${to}`,
          debitLabel: balanceHeads.debit,
          creditLabel: balanceHeads.credit,
        }),
    });
  };

  const labelClass = 'mb-1 block text-xs font-bold text-slate-950 dark:text-[rgb(var(--c-text))]';

  // One rule for the grid, written once. Both header rows and every body cell
  // draw the same border token, which is what keeps the line under a merged
  // heading meeting the lines between the columns below it.
  const headCell = 'border border-[rgb(var(--c-border))] px-3 py-2 text-center';
  const bodyCell = 'border border-[rgb(var(--c-border))] px-3 py-2';

  return (
    <div className="min-h-screen bg-[rgb(var(--c-page))] px-2 py-3 text-[rgb(var(--c-text))]">
      <HelmetTitle title={t('tabLabel.Bank Information')} />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">
          <div>
            <label className={labelClass}>{t('uiLabel.Select Branch')}</label>
            {branchDdlData.isLoading == true ? <Loader /> : ''}
            <BranchDropdown
              defaultValue={user?.user?.branch_id}
              value={branchId == null ? '' : String(branchId)}
              onChange={handleBranchChange}
              className="w-full font-medium text-sm p-2 "
              branchDdl={dropdownData}
            />
          </div>

          <div>
            {/* The shared dropdown draws its own label, so none is written
                here -- two labels over one box was the alternative. */}
            <DropdownCommon
              id="report_type_id"
              name="report_type_id"
              label={t('uiLabel.Report Type')}
              onChange={(event) => setReportTypeId(event.target.value)}
              value={reportTypeId}
              className="bg-transparent"
              data={translatedReportTypes}
            />
          </div>

          {/* The app's own date box as every other report draws it -- no
              border or weight of this screen's own, so it stands level with
              the two dropdowns beside it. */}
          {/* The two dates are one cell, so a full line never splits them. */}
          <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
            <div>
              <label className={labelClass}>{t('uiLabel.Start Date')}</label>
              <InputDatePicker
                onRange={(from, to) => {
                  setStartDate(from);
                  setEndDate(to);
                }}
                setCurrentDate={setStartDate}
                className="font-medium text-sm w-full "
                selectedDate={startDate}
                setSelectedDate={setStartDate}
              />
            </div>

            <div>
              <label className={labelClass}>{t('uiLabel.End Date')}</label>
              <InputDatePicker
                setCurrentDate={setEndDate}
                className="font-medium text-sm w-full "
                selectedDate={endDate}
                setSelectedDate={setEndDate}
              />
            </div>
          </div>
        </div>

        <div className="grid max-w-full md:min-w-max grid-cols-[auto_auto_80px_80px_auto] items-end gap-2 overflow-x-auto max-md:grid-cols-6 max-md:overflow-visible max-md:[&>*]:col-span-2 max-md:[&>:nth-child(-n+2)]:col-span-3 max-md:[&_input]:w-full! xl:ml-auto">
          <ButtonLoading
          onClick={handleLoad}
            buttonLoading={loading}
            label={t('uiLabel.Apply')}
            icon={<FiCheckSquare />}
            className="px-6"
          />
          <ButtonLoading
          onClick={handleReset}
            buttonLoading={false}
            label={t('uiLabel.Reset')}
            icon={<FiRefreshCcw />}
            className="px-5"
          />
          <div>
            <label htmlFor="bank-info-rows" className={labelClass}>{t('uiLabel.Rows')}</label>
            <PrintRowsInput
              id="bank-info-rows"
              name="bank-info-rows"
              label=""
              value={String(rowsPerPage)}
              onChange={(event: any) => setRowsPerPage(Number(event.target.value) || 0)}
              type="text"
              className="w-full! rounded-none text-center text-sm font-bold"
            />
          </div>
          <div>
            <label htmlFor="bank-info-font" className={labelClass}>{t('uiLabel.Font')}</label>
            <PrintFontInput
              id="bank-info-font"
              name="bank-info-font"
              label=""
              value={String(fontSize)}
              onChange={(event: any) => setFontSize(Number(event.target.value) || 12)}
              type="text"
              className="w-full! rounded-none text-center text-sm font-bold"
            />
          </div>
          <PrintButton
            onClick={handlePrint}
            label={t('uiLabel.Print')}
            className="px-6"
            disabled={rows.length === 0}
          />
        </div>
      </div>

      {/* The loader only stands in for an empty table: on a re-Apply the old
          rows stay up (the Apply button spins) until the new ones replace them. */}
      {loading && rows.length === 0 ? (
        <div className="py-12">
          <Loader />
        </div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <table className="w-full min-w-270 table-fixed border-collapse text-sm" style={{ fontSize }}>
            {/* The widths live here rather than on the header cells. Under
                table-fixed the browser sizes the columns off the FIRST row
                alone, and that row is now all merged cells -- a width written on
                the row of sub-headings underneath would never be read. w-32
                holds "Outstanding", the longest of the six, on one line. */}
            <colgroup>
              <col className="w-14" />
              <col />
              <col span={6} className="w-32" />
            </colgroup>
            {/* Two header rows: the period a pair belongs to on top, the side of
                the money underneath. Sl. No. and Bank Name are one question
                rather than two, so they span both rows and sit centred against
                them. The cells are ruled on all four sides -- with six money
                columns, a row of figures with nothing between them is a row
                that gets read off against the wrong heading. */}
            <thead>
              <tr className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                <th rowSpan={2} className="whitespace-nowrap border border-[rgb(var(--c-border))] px-2 py-2 text-center align-middle">#</th>
                <th rowSpan={2} className={`${headCell} text-left align-middle`}>{t('uiLabel.Bank Name')}</th>
                <th colSpan={2} className={headCell}>{t('uiLabel.Opening')}</th>
                <th colSpan={2} className={headCell}>{t('uiLabel.Movement')}</th>
                <th colSpan={2} className={headCell}>{t('uiLabel.Closing')}</th>
              </tr>
              <tr className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                <th className={headCell}>{balanceHeads.debit}</th>
                <th className={headCell}>{balanceHeads.credit}</th>
                <th className={headCell}>{t('uiLabel.Received')}</th>
                <th className={headCell}>{t('uiLabel.Payment')}</th>
                <th className={headCell}>{balanceHeads.debit}</th>
                <th className={headCell}>{balanceHeads.credit}</th>
              </tr>
            </thead>
            <tbody className="text-slate-900 dark:text-[rgb(var(--c-bodydark1))]">
              {rows.length > 0 ? (
                rows.map((row, index) => {
                  const columns = splitBankRow(row);

                  return (
                    <tr key={`${row.coa4_id ?? row.bank_name ?? index}-${index}`} className={TABLE_BODY}>
                      <td className="whitespace-nowrap border border-[rgb(var(--c-border))] px-2 py-2 text-center">{index + 1}</td>
                      <td className={`${bodyCell} text-sky-950 dark:text-slate-100`}>
                        {row.bank_name || '-'}
                      </td>
                      <td className={`${bodyCell} text-right`}>{money(columns.openingDebit, 'debit')}</td>
                      <td className={`${bodyCell} text-right`}>{money(columns.openingCredit, 'credit')}</td>
                      <td className={`${bodyCell} text-right`}>{money(columns.movementDebit, 'debit')}</td>
                      <td className={`${bodyCell} text-right`}>{money(columns.movementCredit, 'credit')}</td>
                      <td className={`${bodyCell} text-right`}>{money(columns.closingDebit, 'debit')}</td>
                      <td className={`${bodyCell} text-right`}>{money(columns.closingCredit, 'credit')}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className={`${bodyCell} py-6 text-center text-slate-500 dark:text-slate-300`}>
                    {t('reportUiA.bankInformation.noDataFor', { type: selectedReportType })}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className={TABLE_FOOT}>
              <tr className="font-bold">
                <td colSpan={2} className={`${bodyCell} text-right`}>{t('uiLabel.Total')}</td>
                <td className={`${bodyCell} text-right`}>{money(totals.openingDebit, 'debit')}</td>
                <td className={`${bodyCell} text-right`}>{money(totals.openingCredit, 'credit')}</td>
                <td className={`${bodyCell} text-right`}>{money(totals.movementDebit, 'debit')}</td>
                <td className={`${bodyCell} text-right`}>{money(totals.movementCredit, 'credit')}</td>
                <td className={`${bodyCell} text-right`}>{money(totals.closingDebit, 'debit')}</td>
                <td className={`${bodyCell} text-right`}>{money(totals.closingCredit, 'credit')}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <div className="hidden">
        <BankInformationPrint
          ref={printRef}
          rows={rows}
          reportType={selectedReportType}
          balanceLabels={balanceHeads}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />
      </div>
      {paper}
    </div>
  );
};

export default BankInformation;
