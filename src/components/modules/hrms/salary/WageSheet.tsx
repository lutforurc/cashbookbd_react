import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { FiPrinter, FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import Loader from '../../../../common/Loader';
import httpService from '../../../services/httpService';
import { API_HRMS_DEPARTMENT_DDL_URL, API_PRINT_TEMPLATE_URL, API_SALARY_WAGE_SHEET_URL } from '../../../services/apiRoutes';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { defaultTemplate, normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { BANGLA_MONTHS } from '../../../../i18n/mapper';
import { wageMoney } from '../../../utils/print-designer/papers/wageSheetPapers';

/** The summary paper's figures, one line for each department. */
const SUMMARY_MONEY = ['total_salary', 'ot_amount', 'total_earning', 'absence_deduction', 'advance', 'revenue_stamp', 'payable'];


const MONEY_KEYS = [
  'basic', 'house_rent', 'food', 'medical', 'transport', 'total_salary', 'attendance_bonus', 'ot_amount',
  'present_pay', 'leave_pay', 'total_earning', 'absence_deduction', 'arrear', 'other_amount', 'advance',
  'revenue_stamp', 'payable',
];

/** Whole days print bare ("19"), half days with their half ("18.5"); none at all is a dash, as in the money columns. */
const days = (value: any) => (Number(value) ? String(Number(value)) : '-');
const hours = (value: any) => (Number(value) ? String(Math.round(Number(value) * 100) / 100) : '-');

/** Columns the Total row adds up. Hours are summed too; dates, rates and days are not. */
const FOOTED = [
  'basic', 'house_rent', 'food', 'medical', 'transport', 'total_salary',
  'weekly_holiday', 'festival_holiday', 'sick_leave', 'earned_leave', 'absent_days', 'late_days',
  'ot_hours', 'ot_rate', 'ot_amount',
  'attendance_bonus', 'present_pay', 'leave_pay', 'total_earning', 'absence_deduction', 'arrear',
  'other_amount', 'advance', 'revenue_stamp', 'payable',
];

/** `basic.__foot`: the Total row's figures, which the renderer reads as-is. */
export const wageFoot = (rows: any[]) => ({
  // The head count stands under Card No, where the customer's paper has it.
  card_no: rows.length,
  ...Object.fromEntries(
    FOOTED.map((key) => [key, Math.round(rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0) * 100) / 100]),
  ),
});

/** The wage sheet's rows as the Print Designer's document. */
const toWageDocument = (rows: any[], monthLabel: string, branch: any, departmentName = ''): DocumentData => ({
  basic: {
    salary_month: monthLabel,
    branch_name: branch?.name ?? '',
    department_name: departmentName,
    employee_count: rows.length,
    __foot: wageFoot(rows),
  },
  products: rows.map((row) => ({
    ...row,
    name: row.name_local || row.name,
    // A card no of 0 is "none": blank, so a pattern line holding it drops out.
    card_no: Number(row.card_no) ? row.card_no : '',
    month_days: days(row.month_days),
    working_days: days(row.working_days),
    weekly_holiday: days(row.weekly_holiday),
    festival_holiday: days(row.festival_holiday),
    present_days: days(row.present_days),
    casual_leave: days(row.casual_leave),
    sick_leave: days(row.sick_leave),
    earned_leave: days(row.earned_leave),
    absent_days: days(row.absent_days),
    late_days: days(row.late_days),
    ot_hours: hours(row.ot_hours),
    ot_rate: Number(row.ot_rate) ? String(Number(row.ot_rate)) : '-',
    ...Object.fromEntries(MONEY_KEYS.map((key) => [key, wageMoney(row[key])])),
    signature: '',
  })),
  branch,
});

const WageSheet = ({ user }: any) => {
  const dispatch: any = useDispatch();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);

  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? '');
  const [month, setMonth] = useState<string>(() => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  });
  // '' = every worker on one sheet; 'wise' = a sheet for each department, each on its own pages;
  // a number = that one department.
  const [deptMode, setDeptMode] = useState<string>('');
  const [departments, setDepartments] = useState<{ id: number; name: string; name_local?: string }[]>([]);
  const [rows, setRows] = useState<any[] | null>(null);
  const [loadedMonth, setLoadedMonth] = useState<string>('');
  const [loadedMode, setLoadedMode] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [template, setTemplate] = useState<PrintTemplate>(() => defaultTemplate('salary_wage_sheet'));
  const [summaryTemplate, setSummaryTemplate] = useState<PrintTemplate>(() => defaultTemplate('salary_wage_summary'));

  const branches: any[] = useMemo(() => branchDdlData?.protectedData?.data ?? [], [branchDdlData?.protectedData?.data]);
  const branch = branches.find((b: any) => b.id == branchId) ?? settings?.data?.branch;

  // The sheet shows Bangla digits on screen and on paper: DocumentPrint does it
  // for this paper whatever the screen language is.
  //
  // On screen the sheet is one unbroken table; the pages exist only in what is
  // printed. So the printed copy is a second, hidden DocumentPrint carrying the
  // paper's Rows per page and Font size (or the boxes beside Print, when filled).
  const sheetRef = useRef<HTMLDivElement>(null);
  const printSheet = useReactToPrint({ contentRef: sheetRef, documentTitle: 'Monthly Wage Sheet' });
  // 0 / empty = as the paper says.
  const [boxRows, setBoxRows] = useState(0);
  const [boxFont, setBoxFont] = useState(0);
  const readBox = (event: React.ChangeEvent<HTMLInputElement>, set: (n: number) => void) => {
    const value = parseInt(event.target.value, 10);
    set(Number.isNaN(value) || value < 0 ? 0 : value);
  };
  // On screen: one unbroken table, without the letterhead, title and month/branch
  // lines -- those belong to the printed paper only.
  const screenTemplate = useMemo<PrintTemplate>(
    () => ({
      ...template,
      rowsPerPage: 0,
      bands: template.bands.map((band) =>
        band.type === 'header' || band.type === 'title' || band.type === 'info' ? { ...band, show: false } : band,
      ),
    }),
    [template],
  );
  const summaryScreenTemplate = useMemo<PrintTemplate>(
    () => ({
      ...summaryTemplate,
      bands: summaryTemplate.bands.map((band) =>
        band.type === 'header' || band.type === 'title' || band.type === 'info' ? { ...band, show: false } : band,
      ),
    }),
    [summaryTemplate],
  );
  const printTemplate = useMemo<PrintTemplate>(
    () => ({
      ...template,
      rowsPerPage: boxRows > 0 ? boxRows : template.rowsPerPage,
      fontSize: boxFont > 0 ? boxFont : template.fontSize,
    }),
    [template, boxRows, boxFont],
  );

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user?.branch_id);
    httpService
      .get(API_HRMS_DEPARTMENT_DDL_URL)
      .then((response) => {
        const list = response?.data?.data?.data ?? response?.data?.data ?? [];
        setDepartments(Array.isArray(list) ? list : []);
      })
      .catch(() => setDepartments([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const show = async () => {
    if (!branchId) {
      toast.info('Please select a branch.');
      return;
    }
    setLoading(true);
    try {
      const [year, mon] = month.split('-');
      const [sheet, layout, summaryLayout] = await Promise.all([
        httpService.post(API_SALARY_WAGE_SHEET_URL, {
          branch_id: branchId,
          month_id: `${mon}-${year}`,
          ...(Number(deptMode) > 0 ? { department_id: Number(deptMode) } : {}),
        }),
        httpService
          .get(`${API_PRINT_TEMPLATE_URL}/salary_wage_sheet`, { params: { branch_id: branchId } })
          .then((response) => response?.data?.data?.data?.layout ?? null)
          .catch(() => null),
        httpService
          .get(`${API_PRINT_TEMPLATE_URL}/salary_wage_summary`, { params: { branch_id: branchId } })
          .then((response) => response?.data?.data?.data?.layout ?? null)
          .catch(() => null),
      ]);
      setRows(sheet?.data?.data?.rows ?? []);
      setLoadedMonth(month);
      setLoadedMode(deptMode);
      setTemplate(layout ? normalizeTemplate(layout, 'salary_wage_sheet') : defaultTemplate('salary_wage_sheet'));
      setSummaryTemplate(
        summaryLayout ? normalizeTemplate(summaryLayout, 'salary_wage_summary') : defaultTemplate('salary_wage_summary'),
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load the wage sheet.');
    } finally {
      setLoading(false);
    }
  };

  const monthLabel = loadedMonth ? `${BANGLA_MONTHS[Number(loadedMonth.split('-')[1]) - 1]}-${loadedMonth.split('-')[0]}` : '';
  // One group per department when "department-wise"; otherwise everyone in a single group.
  const groups = useMemo(() => {
    if (!rows?.length) return [];
    if (loadedMode !== 'wise') {
      const only = Number(loadedMode) > 0 ? rows[0]?.department_name || '' : '';
      return [{ key: 'all', name: only, rows, doc: toWageDocument(rows, monthLabel, branch, only) }];
    }
    const byDept = new Map<number, any[]>();
    rows.forEach((row) => byDept.set(row.department_id || 0, [...(byDept.get(row.department_id || 0) ?? []), row]));
    return [...byDept.entries()]
      .sort(([, a], [, b]) => (a[0].department_name || '\uffff').localeCompare(b[0].department_name || '\uffff'))
      .map(([id, list]) => ({
        key: String(id),
        name: list[0].department_name || 'বিভাগ নেই',
        rows: list,
        doc: toWageDocument(list, monthLabel, branch, list[0].department_name || 'বিভাগ নেই'),
      }));
  }, [rows, monthLabel, branch, loadedMode]);

  // The last page of a department-wise sheet: a line for each department, then every department's total.
  const summaryDoc = useMemo<DocumentData | null>(() => {
    if (loadedMode !== 'wise' || groups.length < 2) return null;
    return {
      basic: {
        salary_month: monthLabel,
        branch_name: branch?.name ?? '',
        __foot: { ...wageFoot(groups.flatMap((group: any) => group.rows)), employee_count: groups.reduce((n: number, g: any) => n + g.rows.length, 0) },
      },
      products: groups.map((group: any, index: number) => {
        const foot: any = wageFoot(group.rows);
        return {
          sl: String(index + 1),
          department_name: group.name,
          employee_count: String(group.rows.length),
          ...Object.fromEntries(SUMMARY_MONEY.map((key) => [key, wageMoney(foot[key])])),
        };
      }),
      branch,
    };
  }, [groups, loadedMode, monthLabel, branch]);

  return (
    <div>
      <HelmetTitle title="Monthly Wage Sheet" />

      <div className="mb-2 flex flex-wrap items-end gap-2">
        <div className="min-w-[min(200px,100%)] flex-[2]">
          <BranchDropdown
            defaultValue={branchId?.toString()}
            onChange={(e: any) => setBranchId(e.target.value === '' ? '' : Number(e.target.value))}
            className="w-full font-medium text-sm p-2"
            branchDdl={branches}
          />
        </div>
        <label className="flex flex-col text-xs">
          Department
          <select
            value={deptMode}
            onChange={(e) => setDeptMode(e.target.value)}
            className="rounded border border-gray-300 bg-transparent p-1.5 text-sm"
          >
            <option value="">All (one sheet)</option>
            <option value="wise">Department-wise</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name_local || d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-xs">
          Month
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded border border-gray-300 bg-transparent p-1.5 text-sm"
          />
        </label>
        <ButtonLoading
          onClick={show}
          buttonLoading={loading}
          disabled={loading}
          label="Search"
          icon={<FiSearch size={15} />}
          className="whitespace-nowrap"
        />
        <PrintRowsInput
          id="salary_wage_sheet-print-rows"
          name="perPage"
          label=""
          type="text"
          value={boxRows.toString()}
          placeholder={String(template.rowsPerPage || 'All')}
          onChange={(event) => readBox(event, setBoxRows)}
          className="font-medium text-sm w-20! text-center"
        />
        <PrintFontInput
          id="salary_wage_sheet-print-font"
          name="fontSize"
          label=""
          type="text"
          value={boxFont ? boxFont.toString() : ''}
          placeholder={String(template.fontSize)}
          onChange={(event) => readBox(event, setBoxFont)}
          className="font-medium text-sm w-20! text-center"
        />
        <ButtonLoading
          onClick={() => printSheet()}
          disabled={!rows?.length}
          label="Print"
          icon={<FiPrinter size={15} />}
          className="whitespace-nowrap"
        />
      </div>

      <div className="relative overflow-x-auto">
        {loading ? <Loader /> : null}
        {groups.length ? (
          <>
            {groups.map((group) => (
              <div key={group.key} className="mb-4">
                {loadedMode ? (
                  <h3 className="mb-1 text-sm font-semibold">
                    বিভাগ: {group.name} ({group.doc.products?.length} জন)
                  </h3>
                ) : null}
                <DocumentPrint template={screenTemplate} data={group.doc} />
              </div>
            ))}
            {summaryDoc ? (
              <div className="mb-4">
                <h3 className="mb-1 text-sm font-semibold">বিভাগভিত্তিক সারাংশ</h3>
                <DocumentPrint template={summaryScreenTemplate} data={summaryDoc} />
              </div>
            ) : null}
            <div className="hidden">
              <div ref={sheetRef}>
                {groups.map((group, index) => (
                  <div key={group.key} style={index ? { breakBefore: 'page', pageBreakBefore: 'always' } : undefined}>
                    <DocumentPrint template={printTemplate} data={group.doc} />
                  </div>
                ))}
                {summaryDoc ? (
                  <div style={{ breakBefore: 'page', pageBreakBefore: 'always' }}>
                    <DocumentPrint template={summaryTemplate} data={summaryDoc} />
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : rows ? (
          <p className="p-4 text-sm">No worker found for this branch and month.</p>
        ) : null}
      </div>
    </div>
  );
};

export default WageSheet;
