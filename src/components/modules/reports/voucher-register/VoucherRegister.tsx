import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare, FiRotateCcw } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';
import { banglaMonth, toLocalDigits, toLocalMonth } from '../../../../i18n/mapper';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';

import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import VoucherAudit, { createdByOf, createdAtOf } from '../../../utils/others/VoucherAudit';
import httpService from '../../../services/httpService';
import {
  API_REPORT_VOUCHER_REGISTER_URL,
  API_REPORT_VOUCHER_REGISTER_VOUCHERS_URL,
  API_VOUCHER_TYPE_URL,
} from '../../../services/apiRoutes';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { Select } from '../../../utils/fields/FormControls';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { useVoucherPrint } from '../../vouchers';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import VoucherRegisterPrint from './VoucherRegisterPrint';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import { toVoucherRegisterDocumentData } from '../../../utils/print-designer/papers/voucherRegisterPapers';
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';

/**
 * Tally's Voucher Monthly Register: every voucher type together, or one, month
 * by month, how many were written and how many of those were cancelled. A
 * month opens to the vouchers behind its count; a voucher number opens the
 * voucher.
 *
 * The boxes open on the branch's transaction date: the first day of the
 * financial year it falls in (the company's fy_start_month) to the date
 * itself. Cleared by hand, the API answers with that same year and the boxes
 * are filled from what it answered, so what is on screen is always the range
 * counted.
 */

/** Empty type id: the API counts every type together. */
const ALL_TYPES = '';

const asText = (date: any) => (date ? dayjs(date).format('YYYY-MM-DD') : '');

/** The branch's 'DD/MM/YYYY' transaction date as a local Date, or null. */
const parseTrxDate = (said: any): Date | null => {
  const [day, month, year] = String(said ?? '').split('/');
  return day && month && year ? new Date(Number(year), Number(month) - 1, Number(day)) : null;
};

/** First day of the financial year $date falls in; startMonth is 1-12 (7 = July). */
const yearStart = (date: Date, startMonth: number) => {
  const first = startMonth - 1;
  return new Date(date.getMonth() >= first ? date.getFullYear() : date.getFullYear() - 1, first, 1);
};

/** 'YYYY-MM-DD' read by hand: handed to Date it is UTC midnight, the day before east of Greenwich. */
const parseApiDate = (said: any): Date | null => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(said ?? ''));
  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
};

const VoucherRegister = ({ user }: any) => {
  const { t, i18n } = useTranslation();
  const shortDate = (v: any) => {
    const d = dayjs(v);
    return i18n.language === 'en' ? d.format('D-MMM-YYYY') : toLocalDigits(`${d.date()}-${banglaMonth(d.month() + 1)}-${d.year()}`, i18n.language);
  };
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const fyStartMonth = Number(settings?.data?.company?.fy_start_month) || 7;

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [voucherTypes, setVoucherTypes] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [voucherTypeId, setVoucherTypeId] = useState<string>(ALL_TYPES);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  // Branch, type and range of the run on screen. A month opened from it reads
  // these, not the boxes, which may have been changed since without a new run.
  const [runParams, setRunParams] = useState<{
    branchId: number | string;
    voucherTypeId: string;
    from: string;
    to: string;
  } | null>(null);

  // The month opened, and the vouchers read for it. One at a time: the paper
  // register drills into one month, and two open lists of 400 rows each is
  // not a register anyone reads.
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(voucherRegistryRef);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());

    httpService
      .post(API_VOUCHER_TYPE_URL, {})
      .then((res) => setVoucherTypes(res?.data?.data?.data ?? res?.data?.data ?? []))
      .catch(() => toast.error(t('reportUiB.voucherTypesLoadFailed')));
  }, [dispatch]);

  useEffect(() => {
    const payload = branchDdlData?.protectedData;

    if (!payload?.data) return;

    setDropdownData(payload.data);
    setBranchId((current) => current ?? user?.user?.branch_id ?? settings?.data?.branch?.id ?? null);

    // Year start to the transaction date, unless a date is already in the
    // box — the branch list can arrive again after the user has typed.
    const trxDate = parseTrxDate(payload.transactionDate);
    if (trxDate) {
      setStartDate((current) => current ?? yearStart(trxDate, fyStartMonth));
      setEndDate((current) => current ?? trxDate);
    }
  }, [branchDdlData, user, settings, fyStartMonth]);

  const load = async () => {
    if (!branchId) {
      toast.info(t('reportUiB.selectBranch'));
      return;
    }

    setLoading(true);
    setOpenMonth(null);
    setVouchers([]);

    try {
      const response = await httpService.get(API_REPORT_VOUCHER_REGISTER_URL, {
        params: {
          branch_id: branchId,
          voucher_type_id: voucherTypeId,
          start_date: asText(startDate) || undefined,
          end_date: asText(endDate) || undefined,
        },
      });

      const data = response?.data?.data?.data ?? response?.data?.data ?? null;

      setReport(data);
      setRunParams({
        branchId,
        voucherTypeId,
        from: String(data?.from ?? asText(startDate)),
        to: String(data?.to ?? asText(endDate)),
      });

      // The range actually counted, back into the boxes.
      if (data?.from && !startDate) setStartDate(parseApiDate(data.from));
      if (data?.to && !endDate) setEndDate(parseApiDate(data.to));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reportUiB.reportLoadFailed'));
      setReport(null);
      setRunParams(null);
    } finally {
      setLoading(false);
    }
  };

  const openMonthRows = async (month: string) => {
    if (!runParams) return;

    if (openMonth === month) {
      setOpenMonth(null);
      setVouchers([]);
      return;
    }

    setOpenMonth(month);
    setVouchers([]);
    setLoadingMonth(true);

    try {
      const response = await httpService.get(API_REPORT_VOUCHER_REGISTER_VOUCHERS_URL, {
        params: { branch_id: runParams.branchId, voucher_type_id: runParams.voucherTypeId, month },
      });

      // ponytail: the API reads the whole calendar month and takes no dates, so
      // the first and last months of a mid-month range are trimmed here to the
      // run's own dates. Move the clamp server-side if it ever accepts them.
      const rows = response?.data?.data?.data?.rows ?? [];
      setVouchers(
        rows.filter((row: any) => {
          const day = String(row?.vr_date ?? '').slice(0, 10);
          return !day || (day >= runParams.from && day <= runParams.to);
        }),
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reportUiB.monthLoadFailed'));
      setOpenMonth(null);
    } finally {
      setLoadingMonth(false);
    }
  };

  const handleReset = () => {
    const trxDate = parseTrxDate(branchDdlData?.protectedData?.transactionDate);
    setStartDate(trxDate ? yearStart(trxDate, fyStartMonth) : null);
    setEndDate(trxDate);
    setVoucherTypeId(ALL_TYPES);
    setReport(null);
    setRunParams(null);
    setOpenMonth(null);
    setVouchers([]);
  };

  const handleOldPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Voucher Register'),
  });

  // The branch's saved `voucher_register` layout, else the sheet below.
  const { printPaper, paper } = useSavedPaper('voucher_register', t('tabLabel.Voucher Register'));
  const handlePrint = () => {
    const day = (said: any) => (said ? dayjs(said).format(appDayjsFormat()) : '-');
    printPaper({
      branchId,
      fallback: () => handleOldPrint(),
      build: () =>
        toVoucherRegisterDocumentData(
          report,
          report?.voucher_type?.name ?? '-',
          `${day(report?.from)} to ${day(report?.to)}`,
        ),
    });
  };

  const months: any[] = report?.months ?? [];

  // A cash register has no quantities; the qty columns only appear when one
  // month moved stock.
  const hasQty = months.some((m: any) => Number(m.purchase_qty) || Number(m.sales_qty));

  // Whole numbers grouped the way thousandSeparator groups, without its
  // branch decimal places: 1,078 vouchers, never 1,078.00.
  const count = (n: any) => (Number(n) ? Number(n).toLocaleString('en-IN') : '');
  const money = (n: any) => (Number(n) ? thousandSeparator(Number(n)) : '');

  const right = (key: string, header: string, cell: (row: any) => any, width = 'w-32') => ({
    key,
    header,
    headerClass: 'text-right',
    cellClass: `${width} text-right`,
    render: cell,
  });

  const columns = [
    {
      key: 'sl',
      header: t('uiLabel.Sl. No.'),
      cellClass: 'w-10 whitespace-nowrap',
      render: (row: any) => row.sl,
    },
    {
      key: 'label',
      header: t('uiLabel.Particulars'),
      render: (row: any) => (
        <span className={row.total || row.cancelled ? 'cursor-pointer hover:underline' : ''}>
          {toLocalMonth(row.label, i18n.language)}
        </span>
      ),
    },
    right('total', t('reportUiB.totalVouchers'), (row) => count(row.total), 'w-36'),
    ...(hasQty
      ? [
          right('purchase_qty', t('reportUiB.totalPurchaseQty'), (row) => money(row.purchase_qty), 'w-40'),
          right('sales_qty', t('reportUiB.totalSalesQty'), (row) => money(row.sales_qty), 'w-36'),
        ]
      : []),
    // The cash that moved with the month's vouchers, the Cash Book's own
    // reading: the cash head's debit in, its credit out.
    right('received', t('uiLabel.Total Received'), (row) => money(row.received), 'w-36'),
    right('payment', t('reportUiB.totalPayment'), (row) => money(row.payment), 'w-36'),
    // The vouchers' own value -- the invoice on a sale, not invoice plus the
    // cash taken against it. See VoucherRegister::moneyPerVoucher.
    right('amount', t('uiLabel.Total Amount'), (row) => money(row.amount), 'w-40'),
    right('cancelled', t('reportUiB.cancelledParen'), (row) => count(row.cancelled)),
  ];

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Voucher Register
   * layout, the month table shows its columns, names, lines and Own format --
   * the cells the print writes (paperScreenColumns.tsx) -- and its foot the
   * year's figures under the paper's own figure columns. A month still opens
   * its vouchers on a click. No layout: the screen's own columns, as before.
   */
  const registerPaper = usePaperTemplate('voucher_register', branchId || undefined);
  const registerRows = registerPaper
    ? toVoucherRegisterDocumentData({ months: [...months, report?.grand ?? {}] }, '', '').products
    : null;
  const registerRowOf = new Map<any, any>(months.map((row: any, index: number) => [row, registerRows?.[index]]));
  const shownColumns: any[] = registerPaper
    ? paperToScreenColumns(registerPaper, {
        rowOf: (data) => registerRowOf.get(data),
        serialOf: (data, index) => Number(data?.sl) || index + 1,
      })
    : columns;
  const grandRow: any = registerRows?.[months.length] ?? {};
  const registerFoot = registerPaper
    ? paperFootRow(
        registerPaper,
        Object.fromEntries(
          ['vreg_total', 'vreg_purchase_qty', 'vreg_sales_qty', 'vreg_received', 'vreg_payment', 'vreg_amount', 'vreg_cancelled'].map(
            (field) => [field, field === 'vreg_total' || field === 'vreg_cancelled' ? count(grandRow[field]) : money(grandRow[field])],
          ),
        ),
        t('uiLabel.Total'),
      )
    : null;

  const voucherColumns = [
    {
      key: 'vr_date',
      header: t('uiLabel.Date'),
      cellClass: 'w-28 whitespace-nowrap',
      render: (row: any) => dayjs(row.vr_date).format(appDayjsFormat()),
    },
    {
      key: 'vr_no',
      header: t('uiLabel.Voucher#'),
      cellClass: 'w-32 whitespace-nowrap',
      render: (row: any) => (
        <div>
          <span
            className="cursor-pointer hover:underline"
            onClick={() => handleVoucherPrint({ ...row, mtm_id: row.mtm_id })}
          >
            {row.vr_no}
          </span>
          {/* Who wrote the voucher, straight under its number. Renders nothing
              on a server that has not sent the author yet. */}
          <VoucherAudit createdBy={createdByOf(row)} createdAt={createdAtOf(row)} />
        </div>
      ),
    },
    { key: 'particulars', header: t('uiLabel.Particulars') },
    // The same three figures as the month row, per voucher, in the same order.
    right('received', t('uiLabel.Received'), (row) => money(row.received)),
    right('payment', t('uiLabel.Payment'), (row) => money(row.payment)),
    right('amount', t('uiLabel.Amount'), (row) => money(row.amount)),
    {
      key: 'status',
      header: '',
      cellClass: 'w-24',
      render: (row: any) => (Number(row.status) === 1 ? '' : <span className="text-red-500">{t('uiLabel.Cancelled')}</span>),
    },
  ];

  // headerRows REPLACES the column headings, so the title block is followed
  // by a row that names the columns. The branch is not in the title: the
  // page is already headed with it.
  const headerRows = report
    ? [
        [
          {
            label: (
              <div className="text-center font-normal">
                <div className="italic">{report.voucher_type?.id ? report.voucher_type?.name : t('uiLabel.All Voucher Types')}</div>
                <div>
                  {shortDate(report.from)} {t('reportLabel.to')} {shortDate(report.to)}
                </div>
              </div>
            ),
            colSpan: shownColumns.length,
          },
        ],
        // The column headings, in the columns' own order.
        shownColumns.map((c) => ({ label: c.header, className: c.headerClass })),
      ]
    : [];

  const footerRows = report && registerFoot
    ? [registerFoot]
    : report
    ? [
        [
          { label: t('uiLabel.Total'), className: 'text-right font-semibold', colSpan: 2 },
          // One cell per counted column, in the columns' own order.
          ...columns.slice(2).map((c) => ({
            label: c.render(report.grand ?? {}),
            className: 'text-right font-semibold',
          })),
        ],
      ]
    : [];

  if (!dropdownData.length) return <Loader />;

  return (
    <div>
      <HelmetTitle title={t('tabLabel.Voucher Register')} />

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">
          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
              {t('uiLabel.Select Branch')}
            </label>
            <BranchDropdown
              defaultValue={user?.user?.branch_id}
              value={branchId == null ? '' : String(branchId)}
              onChange={(e: any) => setBranchId(e.target.value)}
              className="w-full p-2 text-sm font-medium"
              branchDdl={dropdownData}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
              {t('uiLabel.Voucher Type')}
            </label>
            <Select
              className={`${FIELD_SELECT} w-full px-2 text-sm font-medium`}
              value={voucherTypeId}
              onChange={(event) => setVoucherTypeId(event.target.value)}
            >
              <option value={ALL_TYPES}>{t('uiLabel.All Voucher Types')}</option>
              {voucherTypes.map((type: any) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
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
                className="w-full text-sm font-medium"
                selectedDate={startDate}
                setSelectedDate={setStartDate}
                setCurrentDate={setStartDate}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                {t('uiLabel.End Date')}
              </label>
              <InputDatePicker
                className="w-full text-sm font-medium"
                selectedDate={endDate}
                setSelectedDate={setEndDate}
                setCurrentDate={setEndDate}
              />
            </div>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
          <ButtonLoading
            onClick={load}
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
          <PrintButton onClick={handlePrint} label={t('uiLabel.Print')} className="px-6" disabled={!report} />
        </div>
      </div>

      <div className="overflow-y-auto">
        {loading ? <Loader /> : null}

        <Table
          tableClassName={registerPaper ? PAPER_TABLE_CLASS : 'min-w-[1200px]'}
          columns={shownColumns}
          data={months}
          headerRows={headerRows}
          footerRows={footerRows}
          getRowKey={(row: any) => row.month}
          onRowClick={(row: any) => (row.total || row.cancelled) && openMonthRows(row.month)}
          rowClassName={(row: any) => (row.month === openMonth ? 'font-semibold' : '')}
          noDataMessage={t('reportUiB.chooseBranchThenApply')}
          renderRowExpansion={(row: any) =>
            row.month === openMonth ? (
              <div className="px-2 py-2">
                {loadingMonth ? (
                  <Loader />
                ) : (
                  <Table
                    columns={voucherColumns}
                    data={vouchers}
                    getRowKey={(v: any) => v.mtm_id}
                    rowClassName={(v: any) => (Number(v.status) === 1 ? '' : 'line-through opacity-60')}
                    noDataMessage={t('reportUiB.noVouchersInMonth')}
                  />
                )}
              </div>
            ) : null
          }
        />
      </div>

      <div className="hidden">
        <VoucherRegisterPrint ref={printRef} report={report} columns={columns} />
        <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={0} fontSize={10} />
      </div>
      {paper}
    </div>
  );
};

export default VoucherRegister;
