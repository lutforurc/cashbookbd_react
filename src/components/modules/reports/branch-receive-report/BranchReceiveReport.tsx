import { useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare, FiHome } from 'react-icons/fi';
import Loader from '../../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { API_REPORT_BRANCH_RECEIVE_URL } from '../../../services/apiRoutes';
import httpService from '../../../services/httpService';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import Table from '../../../utils/others/Table';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import { Select } from '../../../utils/fields/FormControls';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { toBranchMovementDocumentData } from '../../../utils/print-designer/papers/branchSomityPapers';

type ReportRow = {
  sl_number: number;
  product_id: string | number;
  product_name: string;
  unit: string;
  opening: number;
  received: number;
  damaged: number;
  shortage: number;
  balance: number;
};

const BranchReceiveReport = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const branchDdlData: any = useSelector((state: any) => state.branchDdl);

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<string>('');
  const [branchName, setBranchName] = useState<string>('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [search, setSearch] = useState('');
  const [buttonLoading, setButtonLoading] = useState(false);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [error, setError] = useState('');

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(user?.branch_id ? String(user.branch_id) : '');
  }, [dispatch, user?.branch_id]);

  useEffect(() => {
    const protectedData = branchDdlData?.protectedData;
    if (!protectedData) return;

    if (Array.isArray(protectedData?.data)) {
      setDropdownData(protectedData.data);
    }
    // Seed the range to the current month up to the transaction date.
    if (protectedData?.transactionDate) {
      const [day, month, year] = protectedData.transactionDate.split('/');
      setStartDate(new Date(Number(year), Number(month) - 1, 1));
      setEndDate(new Date(Number(year), Number(month) - 1, Number(day)));
    }
  }, [branchDdlData?.protectedData]);

  useEffect(() => {
    const found = dropdownData.find((b: any) => String(b.id) === String(branchId));
    setBranchName(found?.name || '');
  }, [dropdownData, branchId]);

  const runReport = async () => {
    if (!branchId) {
      setError(t('reportUiA.branchReceiveReport.selectBranch'));
      return;
    }
    if (!startDate || !endDate) {
      setError(t('reportUiA.branchReceiveReport.selectDates'));
      return;
    }

    setButtonLoading(true);
    setError('');

    try {
      const response = await httpService.post(API_REPORT_BRANCH_RECEIVE_URL, {
        branch_id: Number(branchId),
        startdate: dayjs(startDate).format('YYYY-MM-DD'),
        enddate: dayjs(endDate).format('YYYY-MM-DD'),
        product_name: search || null,
      });

      // foundData() double-wraps: res.data.data.data holds the rows.
      const payload = response?.data;
      const data = payload?.data?.data ?? payload?.data;
      const list = Array.isArray(data) ? data : [];
      setRows(list);
      if (list.length === 0) {
        setError(t('reportUiA.branchReceiveReport.noReceiveFound'));
      }
    } catch (err: any) {
      setRows([]);
      setError(err?.response?.data?.message || err?.message || t('reportUiA.branchReceiveReport.loadFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Receive Report'),
  });
  const designed = useDesignedPrint('branch_receive', t('tabLabel.Receive Report'));

  const onPrint = () => {
    if (!rows.length) {
      setError(t('reportUiA.branchReceiveReport.runBeforePrint'));
      return;
    }
    // A saved Paper Layout (branch_receive) prints instead; none = this sheet.
    designed.print(toBranchMovementDocumentData(rows, branchName, rangeLabel), handlePrint);
  };

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => {
          acc.opening += Number(r.opening) || 0;
          acc.received += Number(r.received) || 0;
          acc.damaged += Number(r.damaged) || 0;
          acc.shortage += Number(r.shortage) || 0;
          acc.balance += Number(r.balance) || 0;
          return acc;
        },
        { opening: 0, received: 0, damaged: 0, shortage: 0, balance: 0 },
      ),
    [rows],
  );

  const columns = useMemo(
    () => [
      { key: 'sl_number', header: t('uiLabel.Sl'), headerClass: 'text-center', cellClass: 'text-center' },
      { key: 'product_name', header: t('uiLabel.Product') },
      { key: 'unit', header: t('uiLabel.Unit'), headerClass: 'text-center', cellClass: 'text-center' },
      {
        key: 'opening',
        header: t('uiLabel.Opening'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (r: ReportRow) => thousandSeparator(Number(r.opening)),
      },
      {
        key: 'received',
        header: t('uiLabel.Received'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (r: ReportRow) => (
          <span className="font-semibold text-success">{thousandSeparator(Number(r.received))}</span>
        ),
      },
      {
        key: 'damaged',
        header: t('uiLabel.Damaged'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (r: ReportRow) => (
          <span className={Number(r.damaged) > 0 ? 'font-semibold text-danger' : ''}>
            {thousandSeparator(Number(r.damaged))}
          </span>
        ),
      },
      {
        key: 'shortage',
        header: t('uiLabel.Short'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (r: ReportRow) => (
          <span className={Number(r.shortage) > 0 ? 'font-semibold text-warning' : ''}>
            {thousandSeparator(Number(r.shortage))}
          </span>
        ),
      },
      {
        key: 'balance',
        header: t('uiLabel.Available'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (r: ReportRow) => (
          <span className={Number(r.balance) < 0 ? 'font-bold text-danger' : ''}>
            {thousandSeparator(Number(r.balance))}
          </span>
        ),
      },
    ],
    [t],
  );

  const footerRows = useMemo(() => {
    if (!rows.length) return undefined;
    return [
      [
        { label: t('uiLabel.Total'), colSpan: 3, className: 'text-right' },
        { label: thousandSeparator(totals.opening), className: 'text-right' },
        { label: thousandSeparator(totals.received), className: 'text-right' },
        { label: thousandSeparator(totals.damaged), className: 'text-right' },
        { label: thousandSeparator(totals.shortage), className: 'text-right' },
        { label: thousandSeparator(totals.balance), className: 'text-right' },
      ],
    ];
  }, [rows.length, totals, t]);

  const rangeLabel =
    startDate && endDate
      ? `${dayjs(startDate).format(appDayjsFormat())} — ${dayjs(endDate).format(appDayjsFormat())}`
      : '';

  return (
    <div>
      <HelmetTitle title={t('tabLabel.Receive Report')} />

      <div className="px-0 py-3">
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-3 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800 dark:text-[rgb(var(--c-text))]">
              {t('uiLabel.Receive Branch')} <span className="text-red-600">*</span>
            </label>
            {branchDdlData?.isLoading ? <Loader /> : null}
            <Select
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              className={`${FIELD_SELECT} w-full px-2 text-sm font-medium`}
            >
              <option value="">{t('uiLabel.Select Branch')}</option>
              {dropdownData.map((item: any) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </div>

          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }}
 label={t('uiLabel.Start Date')}
 selectedDate={startDate}
 setSelectedDate={setStartDate}
 setCurrentDate={setStartDate}
 className="w-full text-sm font-medium"
          />

          <InputDatePicker
 label={t('uiLabel.End Date')}
 selectedDate={endDate}
 setSelectedDate={setEndDate}
 setCurrentDate={setEndDate}
 className="w-full text-sm font-medium"
          />

          <InputElement
            id="branchReceiveReportSearch"
            name="search"
            label={t('uiLabel.Product')}
            placeholder={t('uiLabel.Filter by product')}
            value={search}
            onChange={(event: any) => setSearch(event.target.value)}
            className="text-sm font-medium"
          />

          <div className="flex flex-wrap items-end gap-2 md:col-span-3 xl:col-span-1">
            <ButtonLoading
              onClick={runReport}
              buttonLoading={buttonLoading}
              label={t('uiLabel.OK')}
              icon={<FiCheckSquare />}
              className="px-6"
            />
            {designed.printBoxes}
            <PrintButton onClick={onPrint} label={t('uiLabel.Print')} className="px-5" />
            <ButtonLoading
              onClick={() => navigate('/')}
              buttonLoading={false}
              label={t('uiLabel.Home')}
              icon={<FiHome />}
              className="px-5"
            />
          </div>
        </div>

        {error ? (
          <div className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        ) : null}

        <div className="mt-5">
          <Table
            columns={columns as any}
            data={rows}
            className="rounded-none"
            tableClassName="table-auto text-sm"
            footerRows={footerRows as any}
            noDataMessage={t('uiLabel.No data found')}
          />
        </div>
      </div>

      {/* Print view */}
      <div className="hidden">
        <div ref={printRef} className="print-root p-6 text-gray-900">
          <PrintStyles orientation="landscape" />
          <style>{`@media print {.print-root { padding: 0 !important; } }`}</style>
          <PadPrinting />
          <h1 className="mt-3 text-center text-xl font-bold uppercase">{t('tabLabel.Receive Report')}</h1>
          <div className="mb-3 mt-1 text-center text-sm">
            {branchName ? <span>{t('uiLabel.Branch')}: <b>{branchName}</b></span> : null}
            {rangeLabel ? <span> &nbsp;|&nbsp; {rangeLabel}</span> : null}
          </div>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-[1%] whitespace-nowrap border border-black px-2 py-1 text-center">#</th>
                <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Product')}</th>
                <th className="border border-black px-2 py-1 text-center w-20">{t('uiLabel.Unit')}</th>
                <th className="border border-black px-2 py-1 text-right w-28">{t('uiLabel.Opening')}</th>
                <th className="border border-black px-2 py-1 text-right w-28">{t('uiLabel.Received')}</th>
                <th className="border border-black px-2 py-1 text-right w-28">{t('uiLabel.Damaged')}</th>
                <th className="border border-black px-2 py-1 text-right w-28">{t('uiLabel.Short')}</th>
                <th className="border border-black px-2 py-1 text-right w-28">{t('uiLabel.Available')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.product_id}>
                  <td className="w-[1%] whitespace-nowrap border border-black px-2 py-1 text-center">{r.sl_number}</td>
                  <td className="border border-black px-2 py-1 text-left">{r.product_name}</td>
                  <td className="border border-black px-2 py-1 text-center">{r.unit || '-'}</td>
                  <td className="border border-black px-2 py-1 text-right">{thousandSeparator(Number(r.opening))}</td>
                  <td className="border border-black px-2 py-1 text-right">{thousandSeparator(Number(r.received))}</td>
                  <td className="border border-black px-2 py-1 text-right">{thousandSeparator(Number(r.damaged))}</td>
                  <td className="border border-black px-2 py-1 text-right">{thousandSeparator(Number(r.shortage))}</td>
                  <td className="border border-black px-2 py-1 text-right">{thousandSeparator(Number(r.balance))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="border border-black px-2 py-1 text-right" colSpan={3}>{t('uiLabel.Total')}</td>
                <td className="border border-black px-2 py-1 text-right">{thousandSeparator(totals.opening)}</td>
                <td className="border border-black px-2 py-1 text-right">{thousandSeparator(totals.received)}</td>
                <td className="border border-black px-2 py-1 text-right">{thousandSeparator(totals.damaged)}</td>
                <td className="border border-black px-2 py-1 text-right">{thousandSeparator(totals.shortage)}</td>
                <td className="border border-black px-2 py-1 text-right">{thousandSeparator(totals.balance)}</td>
              </tr>
            </tfoot>
          </table>
          <PrintFooter fixed />
        </div>
      </div>
      {designed.node}
    </div>
  );
};

export default BranchReceiveReport;
