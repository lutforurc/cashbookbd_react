import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { FiCheckSquare, FiRefreshCcw } from 'react-icons/fi';
import { toast } from 'react-toastify';

import Loader from '../../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_SOMITY_EMPLOYEE_COLLECTION_DATA_URL } from '../../../services/apiRoutes';
import EmployeeCollectionPrint, {
  EmployeeCollectionRow,
  collectionGrade,
  collectionPercent,
  formatPercent,
  getEmployeeCollectionRows,
  money,
  salesGrade,
  summarizeEmployeeCollection,
} from './EmployeeCollectionPrint';
import { useCashBankPaper } from '../cashbook/useCashBankPaper';
import { toEmployeeCollectionData } from '../../../utils/print-designer/papers/accountsPapers';

// The branch's working date arrives as d/m/Y.
const parseTransactionDate = (value?: string | null) => {
  const [day, month, year] = String(value ?? '').split('/').map((item) => Number(item.trim()));
  return day && month && year ? new Date(year, month - 1, day) : new Date();
};

const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

/**
 * Employwise Coll. -- the Blade "emp-wise-aday" screen. Per field officer (the
 * employee assigned to a customer's area): money collected in the period, its
 * share of what those members still owe and a grade, sales and a grade, down
 * payment, and the outstanding at the end date.
 */
const EmployeeCollection = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const printRef = useRef<HTMLDivElement>(null);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const transactionDate = branchDdlData?.protectedData?.transactionDate;

  const [branchId, setBranchId] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(firstOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [rows, setRows] = useState<EmployeeCollectionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(12);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    if (user?.user?.branch_id) setBranchId(String(user.user.branch_id));
  }, [dispatch, user?.user?.branch_id]);

  useEffect(() => {
    if (!transactionDate) return;
    const working = parseTransactionDate(transactionDate);
    setStartDate(firstOfMonth(working));
    setEndDate(working);
  }, [transactionDate]);

  const total = useMemo(() => summarizeEmployeeCollection(rows), [rows]);

  const handleLoad = async () => {
    if (!branchId) {
      toast.info(t('employeeCollection.pickProject'));
      return;
    }
    if (!startDate || !endDate) {
      toast.info(t('employeeCollection.pickDates'));
      return;
    }

    setLoading(true);
    try {
      const { data } = await httpService.post(API_SOMITY_EMPLOYEE_COLLECTION_DATA_URL, {
        branch_id: branchId,
        startdate: dayjs(startDate).format('DD/MM/YYYY'),
        enddate: dayjs(endDate).format('DD/MM/YYYY'),
      });
      setRows(getEmployeeCollectionRows(data));
    } catch (error: any) {
      setRows([]);
      toast.error(error?.response?.data?.message || t('employeeCollection.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    const working = parseTransactionDate(transactionDate);
    setBranchId(user?.user?.branch_id ? String(user.user.branch_id) : '');
    setStartDate(firstOfMonth(working));
    setEndDate(working);
    setRows([]);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('employeeCollection.title'),
  });

  // The branch's saved somity_employee_collection Paper Layout where there is one; EmployeeCollectionPrint where not.
  const paper = useCashBankPaper('somity_employee_collection', t('employeeCollection.title'));
  const printWithPaper = () =>
    void paper.print(
      () =>
        toEmployeeCollectionData({
          rows,
          total,
          from: startDate ? dayjs(startDate).format(appDayjsFormat()) : '-',
          to: endDate ? dayjs(endDate).format(appDayjsFormat()) : '-',
          percentOf: (row) => formatPercent(collectionPercent(row)),
          collectionGrade: (row) => collectionGrade(collectionPercent(row)),
          salesGrade: (row) => salesGrade(row.sales),
        }),
      () => handlePrint(),
      { rowsPerPage: Number(rowsPerPage), fontSize: Number(fontSize) },
    );

  const labelClass = 'mb-1 block text-sm font-medium text-[rgb(var(--c-text))]';

  return (
    <div className="">
      <HelmetTitle title={t('employeeCollection.title')} />
      <div className="py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="contents">
            <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">
              <div>
                <label className={labelClass}>{t('employeeCollection.project')}</label>
                {branchDdlData?.isLoading ? <Loader /> : null}
                <BranchDropdown
                  value={branchId}
                  onChange={(event) => setBranchId(event.target.value)}
                  className="w-full font-medium text-sm p-2"
                  branchDdl={branchDdlData?.protectedData?.data || []}
                />
              </div>

              {/* The two dates are one cell, so a full line never splits them. */}
              <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
                <div>
                  <label className={labelClass}>{t('employeeCollection.startDate')}</label>
                  <InputDatePicker
                    onRange={(from, to) => {
                      setStartDate(from);
                      setEndDate(to);
                    }}
                    setCurrentDate={setStartDate}
                    className="font-medium text-sm w-full"
                    selectedDate={startDate}
                    setSelectedDate={setStartDate}
                  />
                </div>

                <div>
                  <label className={labelClass}>{t('employeeCollection.endDate')}</label>
                  <InputDatePicker
                    setCurrentDate={setEndDate}
                    className="font-medium text-sm w-full"
                    selectedDate={endDate}
                    setSelectedDate={setEndDate}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 xl:ml-auto">
            <ButtonLoading onClick={handleLoad} buttonLoading={loading} label={t('employeeCollection.apply')} icon={<FiCheckSquare />} className="px-6" />
            <ButtonLoading onClick={handleReset} buttonLoading={false} label={t('employeeCollection.reset')} icon={<FiRefreshCcw />} className="px-4" />
            <div>
              <PrintRowsInput
                id="employee-collection-rows"
                name="employee-collection-rows"
                label=""
                value={String(rowsPerPage)}
                onChange={(event: any) => setRowsPerPage(Number(event.target.value) || 0)}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />
            </div>
            <div>
              <PrintFontInput
                id="employee-collection-font"
                name="employee-collection-font"
                label=""
                value={String(fontSize)}
                onChange={(event: any) => setFontSize(Number(event.target.value) || 12)}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />
            </div>
            <PrintButton onClick={printWithPaper} label={t('employeeCollection.print')} className="px-6" disabled={rows.length === 0} />
          </div>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-12"><Loader /></div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <table className="w-full min-w-[860px] border-collapse text-sm" style={{ fontSize }}>
            <thead>
              <tr className={`${TABLE_HEAD} text-sm font-bold`}>
                <th className="w-[1%] whitespace-nowrap px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('employeeCollection.name')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('employeeCollection.collection')}</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">{t('employeeCollection.collPercent')}</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">{t('employeeCollection.collGrade')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('employeeCollection.sales')}</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">{t('employeeCollection.salesGrade')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('employeeCollection.downPayment')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('employeeCollection.outstanding')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {rows.length > 0 ? (
                rows.map((row, index) => {
                  const percent = collectionPercent(row);
                  return (
                    <tr key={`${row.asign_officer}-${index}`} className={TABLE_BODY}>
                      <td className="w-[1%] whitespace-nowrap px-2 py-3 text-center">{index + 1}</td>
                      <td className="px-3 py-3">{row.asign_officer}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.collection)}</td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">{formatPercent(percent)}</td>
                      <td className="px-3 py-3 text-center">{collectionGrade(percent)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.sales)}</td>
                      <td className="px-3 py-3 text-center">{salesGrade(row.sales)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.downpayment)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.cur_bal)}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('employeeCollection.noData')}</td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 ? (
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={2} className="px-3 py-3 text-right">{t('employeeCollection.total')}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.collection)}</td>
                  <td className="px-3 py-3"></td>
                  <td className="px-3 py-3"></td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.sales)}</td>
                  <td className="px-3 py-3"></td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.downpayment)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.cur_bal)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      <div className="hidden">
        <EmployeeCollectionPrint
          ref={printRef}
          rows={rows}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />
      </div>
      {paper.node}
    </div>
  );
};

export default EmployeeCollection;
