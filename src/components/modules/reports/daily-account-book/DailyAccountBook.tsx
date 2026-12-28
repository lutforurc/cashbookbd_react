import { TABLE_HEAD, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiCheckSquare, FiRotateCcw } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';

import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import httpService from '../../../services/httpService';
import { API_REPORT_DAILY_ACCOUNT_BOOK_URL } from '../../../services/apiRoutes';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { Select } from '../../../utils/fields/FormControls';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../../vouchers/useVoucherPrint';
import DailyAccountBookPrint from './DailyAccountBookPrint';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useCashBankPaper } from '../cashbook/useCashBankPaper';
import { dailyAccountBookLine, toDailyAccountBookDocumentData } from '../../../utils/print-designer/papers/cashBankPapers';
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import Table from '../../../utils/others/Table';
import { isBranchSettingOn } from '../../../utils/userFeatureSettings';

/**
 * The day's cash book, both sides on one page.
 *
 * ⚠️ THE TWO SIDES ARE NEVER ADDED TOGETHER. Receipts and payments are two
 * different questions about the same till, and the closing figure is written as
 * Opening + Receipt - Payment rather than read off a column of its own. See
 * DailyAccountBook on the server for which voucher lands in which section.
 */

const money = (value: any) => {
  const amount = Number(value || 0);
  return amount ? thousandSeparator(amount) : '';
};

const asText = (date: any) => (date ? dayjs(date).format('YYYY-MM-DD') : '');

/**
 * The branch's transaction date, which the dropdown answers with as DD/MM/YYYY.
 *
 * ⚠️ PARSED BY HAND, not handed to Date or dayjs: "05/09/2026" is read by both
 * as the 9th of May, and the day book would then open three months wide of the
 * day the branch is actually working in without saying so.
 */
const parseBranchDate = (said: any): Date | null => {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(said ?? ''));

  return parts ? new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1])) : null;
};

/** A date out of the address bar, read by hand for the same reason. */
const parseUrlDate = (said: string | null): Date | null => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(said ?? ''));

  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
};

/**
 * A row's description, with the voucher number at its end made clickable.
 *
 * ⚠️ THE NUMBER IS LIFTED OUT OF THE SENTENCE, NOT SHOWN TWICE. The server
 * writes every description to end `... - <vr_no>` (see description() in
 * DailyAccountBook), so the tail is cut off and put back as a button -- the row
 * reads exactly as it did, and the one part of it a click can act on is the part
 * that looks clickable.
 *
 * ⚠️ AND THE ROW CARRIES `vr_no` SEPARATELY ANYWAY, so this is matching a
 * string the server has already sent rather than parsing a number out of prose.
 * A description that does not end that way is printed whole and stays plain --
 * better a row nobody can click than a row that lies about what it is.
 */
const VoucherDescription = ({ row, onPrint }: { row: any; onPrint: (row: any) => void }) => {
  const { t, i18n } = useTranslation();
  const said = String((i18n.language !== 'en' && row?.description_local) || row?.description || '');
  const vrNo = String(row?.vr_no ?? '');
  const tail = vrNo ? ` - ${vrNo}` : '';

  if (tail === '' || !said.endsWith(tail)) {
    return <>{said}</>;
  }

  const head = said.slice(0, said.length - tail.length).replace(/[\s-]+$/, '');

  return (
    <>
      {head && `${head} - `}
      <button
        type="button"
        onClick={() => onPrint(row)}
        title={t('reportUiA.dailyAccountBook.printVoucher', { no: vrNo })}
        className="cursor-pointer font-medium text-primary hover:underline dark:text-[rgb(var(--c-text))]"
      >
        {vrNo}
      </button>
    </>
  );
};

const SectionTable = ({
  section,
  onPrint,
  paper,
  side = '',
  local,
}: {
  section: any;
  onPrint: (row: any) => void;
  paper?: PrintTemplate | null;
  side?: string;
  local?: boolean;
}) => {
  const { t } = useTranslation();
  const rows: any[] = section?.rows ?? [];

  // ⚠️ A SECTION WITH NO ENTRIES IS NOT DRAWN AT ALL -- its heading, column
  // headers, Total and the "No entry" line all go with it. The parent keeps
  // this out of the grid too, so no empty frame is left behind.
  if (!rows.length) return null;

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE SECTION. Where the branch has a Daily Account
   * Book layout, the section's table shows its columns, names, lines and Own
   * format -- the cells the print writes (dailyAccountBookLine) -- and its
   * Total under the paper's Amount. The first description line still prints
   * the voucher. No layout: the table below, as before.
   */
  if (paper) {
    return (
      <div className="mb-4">
        <div className={`border-b border-[rgb(var(--c-border-strong))] ${TABLE_HEAD} px-2 py-1 text-xs font-bold tracking-wide`}>
          {section.title}
        </div>
        <Table
          tableClassName={PAPER_TABLE_CLASS}
          columns={paperToScreenColumns(paper, {
            rowOf: (data) => dailyAccountBookLine(data, side, section.title, local),
            serialOf: (data, index) => Number(data?.sl) || index + 1,
            linkFor: (data, row, line) =>
              line && Array.isArray(row?.cb_description) && line === row.cb_description[0] ? () => onPrint(data) : undefined,
          })}
          data={rows}
          getRowKey={(row: any) => row.mtm_id}
          footerRows={[paperFootRow(paper, { cb_amount: money(section.total) }, t('uiLabel.Total'))]}
        />
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className={`border-b border-[rgb(var(--c-border-strong))] ${TABLE_HEAD} px-2 py-1 text-xs font-bold tracking-wide`}>
        {section.title}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs md:text-sm">
          <thead>
            <tr className={TABLE_HEAD}>
              <th className={`w-[1%] whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-center`}>#</th>
              <th className={`border ${TABLE_LINE} px-2 py-1 text-left`}>{t('uiLabel.Description')}</th>
              <th className={`w-28 border ${TABLE_LINE} px-2 py-1 text-right`}>{t('uiLabel.Amount')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row: any) => (
                <tr key={row.mtm_id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className={`w-[1%] whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-center align-middle dark:text-slate-300`}>{row.sl}</td>
                  <td className={`border ${TABLE_LINE} px-2 py-1 dark:text-slate-300`}>
                    <VoucherDescription row={row} onPrint={onPrint} />
                    {/* BANK PAYMENT TO SUPPLIER: which bank paid, on its own line. */}
                    {row.bank_name ? <div>{row.bank_name}</div> : null}
                  </td>
                  <td className={`whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-right align-middle dark:text-slate-300`}>
                    {money(row.amount)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className={`border ${TABLE_LINE} px-2 py-1 text-center text-slate-400 dark:text-slate-300`}>
                  {t('uiLabel.No entry')}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td colSpan={2} className={`border ${TABLE_LINE} px-2 py-1 text-right dark:text-slate-300`}>
                {t('uiLabel.Total')}
              </td>
              <td className={`whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-right dark:text-slate-300`}>
                {money(section.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

const BalanceTable = ({ title, table }: { title: string; table: any }) => {
  const { t } = useTranslation();
  const rows: any[] = table?.rows ?? [];

  // ⚠️ AN ACCOUNT TABLE WITH NO ACCOUNTS IS NOT PRINTED AT ALL -- title,
  // column headers and its own Total go with it, so an empty Closing Bank or
  // Mobile Bank balance leaves no heading over an empty grid.
  if (!rows.length) return null;

  return (
    <div className="mb-4">
      <div className={`border-b border-[rgb(var(--c-border-strong))] ${TABLE_HEAD} px-2 py-1 text-xs font-bold tracking-wide`}>
        {title}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs md:text-sm">
          <thead>
            <tr className={TABLE_HEAD}>
              <th className={`w-[1%] whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-center`}>#</th>
              <th className={`border ${TABLE_LINE} px-2 py-1 text-left`}>{t('uiLabel.Account Name')}</th>
              <th className={`border ${TABLE_LINE} px-2 py-1 text-left`}>{t('reportUiA.dailyAccountBook.accountNumber')}</th>
              <th className={`border ${TABLE_LINE} px-2 py-1 text-left`}>{t('uiLabel.Details')}</th>
              <th className={`w-28 border ${TABLE_LINE} px-2 py-1 text-right`}>{t('uiLabel.Balance')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row: any) => (
              <tr key={row.sl} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <td className={`w-[1%] whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-center dark:text-slate-300`}>{row.sl}</td>
                <td className={`border ${TABLE_LINE} px-2 py-1 dark:text-slate-300`}>{row.name}</td>
                <td className={`border ${TABLE_LINE} px-2 py-1 dark:text-slate-300`}>{row.account_number}</td>
                <td className={`border ${TABLE_LINE} px-2 py-1 dark:text-slate-300`}>{row.details}</td>
                <td className={`whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-right dark:text-slate-300`}>
                  {money(row.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td colSpan={4} className={`border ${TABLE_LINE} px-2 py-1 text-right dark:text-slate-300`}>
                {t('uiLabel.Total')}
              </td>
              <td className={`whitespace-nowrap border ${TABLE_LINE} px-2 py-1 text-right dark:text-slate-300`}>
                {money(table?.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

const DailyAccountBook = ({ user }: any) => {
  const { t, i18n } = useTranslation();
  const dayPaper = usePaperTemplate('daily_account_book', undefined);
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [cashAccountId, setCashAccountId] = useState('');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Nought is every row on one unbroken page -- what an accountant prints far
  // more often than a page of twelve.
  const [rowsPerPage, setRowsPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);

  const printRef = useRef<HTMLDivElement>(null);

  // ⚠️ THE SAME REGISTRY THE OTHER LEDGERS PRINT THROUGH, deliberately. It is
  // what decides which paper a voucher number gets, and a second way of printing
  // here would be a second place to teach the next voucher type to.
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);
  const [params, setParams] = useSearchParams();

  // Whether the range in the address bar has already been run on this visit.
  // A ref, not state: the effect that restores it fires again when the branch
  // list resolves, and re-running would ask for a report already on screen.
  const answered = useRef(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  useEffect(() => {
    const payload = branchDdlData?.protectedData;

    if (!payload?.data || !payload?.transactionDate) return;

    setDropdownData(payload.data);

    const onDate = parseBranchDate(payload.transactionDate);
    const asked = Number(params.get('branch')) || null;
    const branch = asked ?? user?.user?.branch_id ?? settings?.data?.branch?.id ?? null;

    setBranchId((current) => current ?? branch);
    setStartDate((current) => current ?? onDate);
    setEndDate((current) => current ?? onDate);

    // ⚠️ The address bar wins where it has something to say, and it is ASKED
    // rather than merely typed back into the boxes: restoring the question
    // without running it leaves a range stated above an empty table, which
    // reads as an answer -- and a false one.
    const from = parseUrlDate(params.get('from'));

    if (!from || answered.current) return;

    answered.current = true;

    const to = parseUrlDate(params.get('to')) ?? from;
    const cash = params.get('cash') ?? '';

    setStartDate(from);
    setEndDate(to);
    setCashAccountId(cash);

    void load({ branchId: branch, startDate: from, endDate: to, cashAccountId: cash });
  }, [branchDdlData, user, settings]);

  const load = async (asked?: {
    branchId?: number | string | null;
    startDate?: Date | null;
    endDate?: Date | null;
    cashAccountId?: string;
  }) => {
    const branch = asked?.branchId ?? branchId;
    const from = asked?.startDate ?? startDate;
    const to = asked?.endDate ?? endDate;
    const cash = asked?.cashAccountId ?? cashAccountId;

    if (!branch) {
      toast.info(t('reportUiA.dailyAccountBook.chooseBranch'));
      return;
    }

    if (!from || !to) {
      toast.info(t('reportUiA.dailyAccountBook.chooseDates'));
      return;
    }

    answered.current = true;

    const fromText = asText(from);
    const toText = asText(to);

    // Written on APPLY, not on every change of a box: what goes in the address
    // bar is the question actually asked, so a return trip lands on it.
    setParams(
      {
        from: fromText,
        to: toText,
        ...(branch == null ? {} : { branch: String(branch) }),
        ...(cash ? { cash: String(cash) } : {}),
      },
      { replace: true },
    );

    setLoading(true);
    setError('');

    try {
      const response = await httpService.get(API_REPORT_DAILY_ACCOUNT_BOOK_URL, {
        params: {
          branch_id: branch,
          start_date: fromText,
          end_date: toText,
          cash_account_id: cash || undefined,
        },
      });

      const data = response?.data?.data?.data ?? response?.data?.data ?? null;
      // Branch Settings -> "Show Closing Bank Balance?" / "Show Mobile Bank Balance?". Dropped here, once: an
      // empty balance table is skipped on screen, on the print and on the paper.
      if (data && !isBranchSettingOn(settings, 'daily_book_show_bank_balance')) data.banks = null;
      if (data && !isBranchSettingOn(settings, 'daily_book_show_mobile_balance')) data.mobiles = null;
      setReport(data);
    } catch (caught: any) {
      const said = caught?.response?.data?.message || t('reportUiA.dailyAccountBook.loadFailed');
      setError(said);
      setReport(null);
      toast.error(said);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    // ⚠️ The address bar goes with it. With the applied question written there,
    // a Reset that only emptied the screen would leave the URL still asking for
    // it -- and a reload would put the report straight back.
    const onDate = parseBranchDate(branchDdlData?.protectedData?.transactionDate);

    if (onDate) {
      setStartDate(onDate);
      setEndDate(onDate);
    }

    setBranchId(user?.user?.branch_id ?? settings?.data?.branch?.id ?? null);
    setCashAccountId('');
    setRowsPerPage(0);
    setFontSize(10);
    setReport(null);
    setError('');
    setParams({}, { replace: true });
  };

  const handleRowsChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(event.target.value, 10);
    setRowsPerPage(Number.isNaN(value) ? 0 : value);
  };

  const handleFontChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(event.target.value, 10);
    setFontSize(Number.isNaN(value) ? 10 : value);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Daily Account Book'),
  });

  // The branch's saved daily_account_book Paper Layout where there is one;
  // DailyAccountBookPrint where not.
  const paper = useCashBankPaper('daily_account_book', t('tabLabel.Daily Account Book'));
  const printWithPaper = () => {
    const day = (value: any) => (value ? dayjs(value).format(appDayjsFormat()) : '');
    const from = day(report?.from);
    const to = day(report?.to);
    void paper.print(
      () =>
        toDailyAccountBookDocumentData({
          report,
          local: i18n.language !== 'en',
          period: from && to && from !== to ? t('reportUiA.dailyAccountBook.dateRange', { from, to }) : to || from || '-',
          labels: {
            receipt: t('uiLabel.RECEIPT'),
            payment: t('reportUiA.dailyAccountBook.paymentCaps'),
            total: t('uiLabel.Total'),
            banks: t('uiLabel.Closing Bank Balance'),
            mobiles: t('uiLabel.Mobile Bank Balance'),
          },
        }),
      () => handlePrint(),
      { rowsPerPage, fontSize },
    );
  };

  const cashAccounts: any[] = report?.cash_accounts ?? [];
  const receipt: any[] = report?.sections?.receipt ?? [];
  const payment: any[] = report?.sections?.payment ?? [];

  // ⚠️ A SECTION WITH NO ENTRIES IS DROPPED BEFORE IT IS DRAWN, and a side
  // whose every section is empty is dropped whole -- banner included -- so the
  // side that does have entries takes the width instead of leaving half a page
  // of white. The figures the book is read from (Opening, the two totals, the
  // closing line) are untouched.
  const receiptSections = receipt.filter((section: any) => (section.rows ?? []).length > 0);
  const paymentSections = payment.filter((section: any) => (section.rows ?? []).length > 0);
  const showReceipt = receiptSections.length > 0;
  const showPayment = paymentSections.length > 0;

  const hasAnyRow = showReceipt || showPayment;

  if (!dropdownData.length) return <Loader />;

  return (
    <div>
      <HelmetTitle title={t('tabLabel.Daily Account Book')} />

      {/* The same bar as the cash books beside it: the four questions the book
          answers on the left -- the branch, the two dates, then the till -- and
          on the right the two numbers that decide what the PAPER looks like,
          beside the button that uses them.

          ⚠️ FOUR ACROSS ONLY WHERE THERE IS ROOM FOR FOUR. One row on a
          desktop, two on a tablet, one on a phone. Every cell is `min-w-0` so a
          long branch name cannot widen its column past the row and push the
          page sideways, and the group that wraps is the BUTTONS -- never the
          page. */}
      <div className="mb-3 flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        {/* Below lg the grid has two columns: the dates follow Cash Account, so
            Start and End share a line instead of one each beside another field. */}
        <div className="grid w-full min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:flex-1">
          <div className="min-w-0">
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              {t('uiLabel.Select Branch')}
            </label>
            <BranchDropdown
              defaultValue={user?.user?.branch_id}
              value={branchId == null ? '' : String(branchId)}
              onChange={(e: any) => setBranchId(e.target.value)}
              className="w-full px-3 text-sm font-medium"
              branchDdl={dropdownData}
            />
          </div>

          <div className="min-w-0 max-lg:order-1">
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              {t('uiLabel.Start Date')}
            </label>
            <InputDatePicker
              onRange={(from, to) => {
                setStartDate(from);
                setEndDate(to);
              }}
              className="w-full text-sm font-medium"
              selectedDate={startDate}
              setSelectedDate={setStartDate}
              setCurrentDate={setStartDate}
            />
          </div>

          <div className="min-w-0 max-lg:order-1">
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              {t('uiLabel.End Date')}
            </label>
            <InputDatePicker
              className="w-full text-sm font-medium"
              selectedDate={endDate}
              setSelectedDate={setEndDate}
              setCurrentDate={setEndDate}
            />
          </div>

          {/* Narrows the till the book is about. A branch with a single counter
              leaves this on "Every cash account" and sees no change. */}
          <div className="min-w-0">
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              {t('uiLabel.Cash Account')}
            </label>
            <Select
              className={`${FIELD_SELECT} w-full px-3 text-sm font-medium`}
              value={cashAccountId}
              onChange={(event) => setCashAccountId(event.target.value)}
            >
              <option value="">{t('uiLabel.Every cash account')}</option>
              {cashAccounts.map((account: any) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-end gap-2 xl:shrink-0">
          <ButtonLoading
            onClick={() => load()}
            buttonLoading={loading}
            label={t('uiLabel.Apply')}
            icon={<FiCheckSquare />}
            className="px-6"
          />

          <ButtonLoading
            onClick={handleReset}
            buttonLoading={false}
            label={t('uiLabel.Reset')}
            icon={<FiRotateCcw />}
            className="px-4"
          />

          <div>
            <PrintRowsInput
              id="dab_rows"
              name="rowsPerPage"
              label=""
              value={rowsPerPage.toString()}
              onChange={handleRowsChange}
              type="text"
              className="w-20! text-center text-sm font-medium"
            />
          </div>

          <div>
            <PrintFontInput
              id="dab_font"
              name="fontSize"
              label=""
              value={fontSize.toString()}
              onChange={handleFontChange}
              type="text"
              className="w-20! text-center text-sm font-medium"
            />
          </div>

          <PrintButton onClick={printWithPaper} label={t('uiLabel.Print')} className="px-6" disabled={!report} />
        </div>
      </div>

      {loading ? <Loader /> : null}

      {error && !loading ? (
        <div className="mb-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-700 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </div>
      ) : null}

      {report ? (
        <>
          <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 border border-[rgb(var(--c-border-strong))] ${TABLE_HEAD} px-3 py-2`}>
            <span className="text-sm font-bold">{t('uiLabel.Opening Balance')}</span>
            <span className="text-sm font-bold">{money(report.opening)}</span>
          </div>

          {/* ⚠️ TWO SIDES, STACKED ON A NARROW SCREEN. Held side by side on a
              phone each table is a quarter of the width and every figure wraps,
              so below xl the payments follow the receipts down the page.

              A side with nothing in it is not rendered at all -- its banner
              goes with it -- and the side that remains fills the width instead
              of sitting beside an empty column. */}
          {showReceipt || showPayment ? (
            <div className={`grid grid-cols-1 gap-4 ${showReceipt && showPayment ? 'xl:grid-cols-2' : ''}`}>
              {showReceipt ? (
                <div>
                  <div className={`mb-2 ${TABLE_HEAD} py-1 text-center text-sm font-bold tracking-wide`}>
                    {t('uiLabel.RECEIPT')}
                  </div>
                  {receiptSections.map((section: any) => (
                    <SectionTable key={section.key} section={section} onPrint={handleVoucherPrint} paper={dayPaper} side={t('uiLabel.RECEIPT')} local={i18n.language !== 'en'} />
                  ))}
                </div>
              ) : null}

              {showPayment ? (
                <div>
                  <div className={`mb-2 ${TABLE_HEAD} py-1 text-center text-sm font-bold tracking-wide`}>
                    {t('reportUiA.dailyAccountBook.paymentCaps')}
                  </div>
                  {paymentSections.map((section: any) => (
                    <SectionTable key={section.key} section={section} onPrint={handleVoucherPrint} paper={dayPaper} side={t('reportUiA.dailyAccountBook.paymentCaps')} local={i18n.language !== 'en'} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className={`flex items-center justify-between border border-[rgb(var(--c-border-strong))] ${TABLE_HEAD} px-3 py-2`}>
              <span className="text-sm font-bold">{t('reportUiA.dailyAccountBook.totalReceiptAmount')}</span>
              <span className="text-sm font-bold">{money(report.totals?.receipt)}</span>
            </div>
            <div className={`flex items-center justify-between border border-[rgb(var(--c-border-strong))] ${TABLE_HEAD} px-3 py-2`}>
              <span className="text-sm font-bold">{t('reportUiA.dailyAccountBook.totalPaymentAmount')}</span>
              <span className="text-sm font-bold">{money(report.totals?.payment)}</span>
            </div>
          </div>

          {!hasAnyRow && !loading ? (
            <p className="mb-3 text-center text-sm text-gray-500 dark:text-gray-400">
              {t('reportUiA.dailyAccountBook.noMovement')}
            </p>
          ) : null}

          <BalanceTable title={t('uiLabel.Closing Bank Balance')} table={report.banks} />
          <BalanceTable title={t('uiLabel.Mobile Bank Balance')} table={report.mobiles} />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between border border-[rgb(var(--c-border-strong))] px-3 py-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('reportUiA.dailyAccountBook.closingReceivable')}</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">{money(report.closing_receivable)}</span>
            </div>
            <div className="flex items-center justify-between border border-[rgb(var(--c-border-strong))] px-3 py-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('reportUiA.dailyAccountBook.closingPayable')}</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">{money(report.closing_payable)}</span>
            </div>
            <div className="flex items-center justify-between border border-emerald-400 bg-emerald-50 px-3 py-2 dark:border-emerald-600 dark:bg-emerald-900/30">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">{t('uiLabel.Closing Balance')}</span>
              <span className="text-sm font-bold text-emerald-900 dark:text-emerald-100">{money(report.closing)}</span>
            </div>
          </div>
        </>
      ) : null}

      <div className="hidden">
        <DailyAccountBookPrint
          ref={printRef}
          report={report}
          fontSize={fontSize}
          rowsPerPage={rowsPerPage}
        />
        {paper.node}

        {/* The paper a clicked voucher number prints -- mounted hidden, and it
            fetches nothing until a number is actually clicked. */}
        <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={rowsPerPage} fontSize={fontSize} />
      </div>
    </div>
  );
};

export default DailyAccountBook;
