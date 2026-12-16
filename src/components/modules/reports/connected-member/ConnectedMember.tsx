import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import { FiCheckSquare, FiChevronDown, FiChevronRight, FiRefreshCcw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_REPORT_CONNECTED_MEMBER_DATA_URL } from '../../../services/apiRoutes';
import ConnectedMemberPrint, {
  ConnectedMemberGroup,
  ConnectedMemberRow,
  summarizeRows,
  toNumber,
} from './ConnectedMemberPrint';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { toConnectedMemberDocumentData } from '../../../utils/print-designer/papers/branchSomityPapers';

const parseTransactionDate = (value?: string | null) => {
  if (!value) return new Date();
  const [day, month, year] = value.split('/').map((item) => Number(item.trim()));
  if (!day || !month || !year) return new Date();
  return new Date(year, month - 1, day);
};

const getFirstDayOfMonth = (date: Date | null) => {
  const source = date || new Date();
  return new Date(source.getFullYear(), source.getMonth(), 1);
};

const getGroupsFromResponse = (response: any): ConnectedMemberGroup[] => {
  const raw = response?.data?.data || response?.data || response;

  if (Array.isArray(raw)) {
    return raw.map((item: any, index: number) => ({
      employeeName: item?.employeeName || item?.emp_name_eng || `Employee ${index + 1}`,
      rows: Array.isArray(item?.rows) ? item.rows : [],
    }));
  }

  if (!raw || typeof raw !== 'object') return [];

  return Object.entries(raw).map(([employeeName, rows]) => ({
    employeeName,
    rows: Array.isArray(rows) ? (rows as ConnectedMemberRow[]) : [],
  }));
};

const percentage = (value: number, total: number) => {
  if (!total) return '0.00%';
  return `${((value / total) * 100).toFixed(2)}%`;
};

const ConnectedMember = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const printRef = useRef<HTMLDivElement>(null);
  const branchDdlData = useSelector((state: any) => state.branchDdl);

  const [branchId, setBranchId] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(getFirstDayOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [groups, setGroups] = useState<ConnectedMemberGroup[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(12);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    if (user?.user?.branch_id) {
      setBranchId(String(user.user.branch_id));
    }
  }, [dispatch, user?.user?.branch_id]);

  useEffect(() => {
    const transactionDate = branchDdlData?.protectedData?.transactionDate;
    if (transactionDate) {
      const parsedDate = parseTransactionDate(transactionDate);
      setStartDate(getFirstDayOfMonth(parsedDate));
      setEndDate(parsedDate);
    }
  }, [branchDdlData?.protectedData?.transactionDate]);

  const branchOptions = branchDdlData?.protectedData?.data || [];
  const branchName = useMemo(
    () => branchOptions.find((branch: any) => String(branch.id) === String(branchId))?.name || t('reportUiA.connectedMember.selectedProject'),
    [branchOptions, branchId, t],
  );
  const grandTotal = useMemo(
    () => summarizeRows(groups.flatMap((group) => group.rows)),
    [groups],
  );

  const handleLoad = async () => {
    if (!branchId) {
      toast.info(t('reportUiA.connectedMember.selectProjectMsg'));
      return;
    }
    if (!startDate || !endDate) {
      toast.info(t('reportUiA.connectedMember.selectDatesMsg'));
      return;
    }

    setLoading(true);
    try {
      const { data } = await httpService.post(API_REPORT_CONNECTED_MEMBER_DATA_URL, {
        branch_id: branchId,
        startdate: dayjs(startDate).format('DD/MM/YYYY'),
        enddate: dayjs(endDate).format('DD/MM/YYYY'),
      });

      setGroups(getGroupsFromResponse(data));
      setExpandedGroups({});
    } catch (error: any) {
      setGroups([]);
      toast.error(error?.response?.data?.message || t('reportUiA.connectedMember.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    const parsedDate = parseTransactionDate(branchDdlData?.protectedData?.transactionDate);
    setBranchId(user?.user?.branch_id ? String(user.user.branch_id) : '');
    setStartDate(getFirstDayOfMonth(parsedDate));
    setEndDate(parsedDate);
    setGroups([]);
    setExpandedGroups({});
    setRowsPerPage(0);
    setFontSize(12);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.Connected Member'),
  });
  const designed = useDesignedPrint('connected_member', t('tabLabel.Connected Member'));
  // A saved Paper Layout (connected_member) prints instead; none = ConnectedMemberPrint.
  const onPrint = () =>
    designed.print(
      toConnectedMemberDocumentData(
        groups,
        summarizeRows,
        branchName,
        t('reportUiA.connectedMember.dateRange', {
          start: startDate ? dayjs(startDate).format(appDayjsFormat()) : '-',
          end: endDate ? dayjs(endDate).format(appDayjsFormat()) : '-',
        }),
      ),
      handlePrint,
    );

  const toggleGroup = (employeeName: string) => {
    setExpandedGroups((current) => ({
      ...current,
      [employeeName]: !current[employeeName],
    }));
  };

  return (
    <div className="">
      <HelmetTitle title={t('tabLabel.Connected Member')} />
      <div className="py-3">
        {/* Laid out as Cash Book is (owner, 2026-09-23): the same branch
            dropdown, labels and date boxes, the buttons to their right, and
            the buttons dropping below the fields on a narrow screen. */}
        <div className="flex flex-wrap items-end gap-3">
          {/* The two wrappers are FilterMenuShell's inline pair, copied so the
              fields measure exactly as Cash Book's without that screen's
              filter-menu setting coming along. */}
          <div className="contents">
          <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('reportUiA.connectedMember.selectProject')}</label>
              {branchDdlData?.isLoading ? <Loader /> : null}
              <BranchDropdown
                defaultValue={user?.user?.branch_id ? String(user.user.branch_id) : undefined}
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
                className="w-full font-medium text-sm p-2"
                branchDdl={branchOptions}
              />
            </div>

            {/* The two dates are one cell, so a full line never splits them. */}
            <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Start Date')}</label>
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
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.End Date')}</label>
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

          {/* Wraps instead of scrolling, so Print stays in reach on a phone. */}
          <div className="flex flex-wrap items-end gap-2 xl:ml-auto">
            <ButtonLoading onClick={handleLoad} buttonLoading={loading} label={t('uiLabel.Apply')} icon={<FiCheckSquare />} className="px-6" />
            <ButtonLoading onClick={handleReset} buttonLoading={false} label={t('uiLabel.Reset')} icon={<FiRefreshCcw />} className="px-4" />
            <div>
              <PrintRowsInput
                id="connected-member-rows"
                name="connected-member-rows"
                label=""
                value={String(rowsPerPage)}
                onChange={(event: any) => setRowsPerPage(Number(event.target.value) || 0)}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />
            </div>
            <div>
              <PrintFontInput
                id="connected-member-font"
                name="connected-member-font"
                label=""
                value={String(fontSize)}
                onChange={(event: any) => setFontSize(Number(event.target.value) || 12)}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />
            </div>
            <PrintButton onClick={onPrint} label={t('uiLabel.Print')} className="px-6" disabled={groups.length === 0} />
          </div>
        </div>
      </div>

      {loading && groups.length === 0 ? (
        <div className="py-12"><Loader /></div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <p className="py-2 text-center text-lg font-bold text-[rgb(var(--c-text))]">{t('connectedMember.title')}</p>
          <table className="w-full min-w-[1180px] table-fixed border-collapse text-sm" style={{ fontSize }}>
            <thead>
              <tr className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                <th className="w-10 px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('uiLabel.Area')}</th>
                <th className="w-32 px-3 py-3 text-center">{t('uiLabel.Pay Member')}</th>
                <th className="w-28 px-3 py-3 text-center">{t('uiLabel.GT Member')}</th>
                <th className="w-28 px-3 py-3 text-right">{t('uiLabel.Collection')}</th>
                <th className="w-28 px-3 py-3 text-right">{t('reportUiA.connectedMember.dpColl')}</th>
                <th className="w-28 px-3 py-3 text-right">{t('uiLabel.DP + Coll')}</th>
                <th className="w-28 px-3 py-3 text-right">{t('uiLabel.Salary')}</th>
                <th className="w-32 px-3 py-3 text-right">{t('uiLabel.Outstanding')}</th>
                <th className="w-28 px-3 py-3 text-center">{t('uiLabel.Overview')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {groups.length > 0 ? (
                groups.map((group, groupIndex) => {
                  const summary = summarizeRows(group.rows);
                  const isExpanded = Boolean(expandedGroups[group.employeeName]);

                  return (
                    <Fragment key={`${group.employeeName}-${groupIndex}`}>
                      <tr
                        onClick={() => toggleGroup(group.employeeName)}
                        className="cursor-pointer bg-primary/5 font-semibold text-[rgb(var(--c-text))] transition hover:bg-primary/10"
                      >
                        <td className="px-2 py-3 text-center text-[rgb(var(--c-text-muted))]">
                          {isExpanded ? <FiChevronDown className="mx-auto" /> : <FiChevronRight className="mx-auto" />}
                        </td>
                        <td className="px-3 py-3 text-left">{group.employeeName}</td>
                        <td className="px-3 py-3 text-center">{summary.connectedMember} ({summary.payMemberPct})</td>
                        <td className="px-3 py-3 text-center">{summary.gtMember}</td>
                        <td className="px-3 py-3 text-right">{thousandSeparator(summary.collection)}</td>
                        <td className="px-3 py-3 text-right">{thousandSeparator(summary.downpayment)}</td>
                        <td className="px-3 py-3 text-right">{thousandSeparator(summary.collectionWithDp)}</td>
                        <td className="px-3 py-3 text-right">{thousandSeparator(summary.salary)}</td>
                        <td className="px-3 py-3 text-right">{thousandSeparator(summary.outstanding)}</td>
                        <td className="px-3 py-3 text-center">{summary.overview}</td>
                      </tr>

                      {isExpanded && group.rows.map((row, rowIndex) => {
                        const collection = toNumber(row.collection);
                        const downpayment = toNumber(row.downpayment);
                        const outstanding = toNumber(row.out_standing);
                        const collectionWithDp = collection + downpayment;

                        return (
                          <tr
                            key={`${group.employeeName}-${row.area_code}-${rowIndex}`}
                            // An area that collected nothing reads quieter, so the ones that did stand out.
                            className={`${TABLE_BODY} ${collection === 0 ? 'text-[rgb(var(--c-text-muted))]' : 'text-[rgb(var(--c-text))]'}`}
                          >
                            <td className="px-3 py-3 text-center">{rowIndex + 1}</td>
                            <td className="px-3 py-3 text-left">
                              <div>{row.area_name_eng} ({row.area_code})</div>
                              {row.area_name_bng ? <div className="sutonny-text text-[18px] leading-5">{row.area_name_bng} ({row.area_code})</div> : null}
                            </td>
                            <td className="px-3 py-3 text-center">{toNumber(row.connected_member)} ({percentage(toNumber(row.connected_member), toNumber(row.gt_member))})</td>
                            <td className="px-3 py-3 text-center">{toNumber(row.gt_member)}</td>
                            <td className="px-3 py-3 text-right">{thousandSeparator(collection)}</td>
                            <td className="px-3 py-3 text-right">{thousandSeparator(downpayment)}</td>
                            <td className="px-3 py-3 text-right">{thousandSeparator(collectionWithDp)}</td>
                            <td className="px-3 py-3 text-right">{thousandSeparator(collectionWithDp * 0.05)}</td>
                            <td className="px-3 py-3 text-right">{thousandSeparator(outstanding)}</td>
                            <td className="px-3 py-3 text-center">{percentage(collection, outstanding)}</td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('uiLabel.No data found')}</td>
                </tr>
              )}
            </tbody>
            {groups.length > 0 ? (
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={2} className="px-3 py-3 text-right text-lg">{t('uiLabel.Grand Total')}</td>
                  <td className="px-3 py-3 text-center">{grandTotal.connectedMember}</td>
                  <td className="px-3 py-3 text-center">{grandTotal.gtMember}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(grandTotal.collection)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(grandTotal.downpayment)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(grandTotal.collectionWithDp)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(grandTotal.salary)}</td>
                  <td className="px-3 py-3 text-right">{thousandSeparator(grandTotal.outstanding)}</td>
                  <td className="px-3 py-3 text-center">{grandTotal.overview}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      <div className="hidden">
        <ConnectedMemberPrint
          ref={printRef}
          groups={groups}
          branchName={branchName}
          startDate={startDate ? dayjs(startDate).format(appDayjsFormat()) : '-'}
          endDate={endDate ? dayjs(endDate).format(appDayjsFormat()) : '-'}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />
      </div>
      {designed.node}
    </div>
  );
};

export default ConnectedMember;
