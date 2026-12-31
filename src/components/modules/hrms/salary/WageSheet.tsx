import React, { useEffect, useMemo, useRef, useState } from 'react';
import { localField, personNameOf } from '../../../../i18n/displayName';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { FiDownload, FiFileText, FiPrinter, FiSearch } from 'react-icons/fi';
import { exportExcel } from '../../../utils/utils-functions/exportExcel';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import InputDatePicker from '../../../utils/fields/DatePicker';
import Loader from '../../../../common/Loader';
import httpService from '../../../services/httpService';
import {
  API_HRMS_DEPARTMENT_DDL_URL,
  API_PRINT_TEMPLATE_URL,
  API_SALARY_WAGE_SHEET_LOCK_URL,
  API_SALARY_WAGE_SHEET_POST_URL,
  API_SALARY_WAGE_SHEET_UNLOCK_URL,
  API_SALARY_WAGE_SHEET_URL,
} from '../../../services/apiRoutes';
import { confirmDialog } from '../../../utils/components/confirmDialog';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { defaultTemplate, normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { BANGLA_MONTHS, toLocalDigits } from '../../../../i18n/mapper';
import { wageMoney } from '../../../utils/print-designer/papers/wageSheetPapers';

/**
 * Bangla Rra, Rha and Ya as letter + nukta (Unicode NFC), not the single letters U+09DC/09DD/09DF: the
 * app's NikoshBAN font cannot draw those, so a label typed on a keyboard that gives them would show
 * broken beside its neighbours. Applied to every text of a layout.
 */
const oneLetter = <T,>(value: T): T =>
  JSON.parse(JSON.stringify(value), (_key, text) =>
    typeof text === 'string' ? text.replace(/\u09dc/g, '\u09a1\u09bc').replace(/\u09dd/g, '\u09a2\u09bc').replace(/\u09df/g, '\u09af\u09bc') : text,
  );

/**
 * The Total row names the head count ("মোট ২৫ জন") where its label is still the paper's old plain
 * "সর্বমোট" -- a layout saved before the count was added keeps that word. A label somebody typed
 * for themselves is left as it is.
 */
const withHeadCount = (template: PrintTemplate): PrintTemplate => ({
  ...template,
  bands: template.bands.map((band: any) =>
    band.type === 'table' && String(band.totalRowLabel ?? '').trim() === '\u09b8\u09b0\u09cd\u09ac\u09ae\u09cb\u099f'
      ? { ...band, totalRowLabel: '\u09ae\u09cb\u099f {employee_count} \u099c\u09a8' }
      : band,
  ),
});

// The app's rule: an English word (a voucher "JV-0012") keeps its digits.
const bn = (text: string | number) => toLocalDigits(String(text), 'bn');
const taka = (value: number) => bn(wageMoney(value) === '-' ? '0' : wageMoney(value));

/** What the sheet says about itself besides its rows: attendance, the month's lock, the vouchers. */
type SheetMeta = { attendance: any; lock: any; voucher: any };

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
  'working_days', 'weekly_holiday', 'festival_holiday', 'present_days', 'casual_leave', 'sick_leave', 'earned_leave', 'absent_days', 'late_days',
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
    branch_name: localField(branch, 'name'),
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

/** The Excel file's columns: the paper's figures, in the paper's order, as plain numbers. */
const EXCEL_COLUMNS: [string, string][] = [
  ['name', 'নাম'], ['card_no', 'কার্ড নং'], ['designation', 'পদবী'], ['department_name', 'বিভাগ'],
  ['basic', 'মূল বেতন'], ['house_rent', 'বাড়ি ভাড়া'], ['food', 'খাদ্য ভাতা'], ['medical', 'চিকিৎসা ভাতা'], ['transport', 'যাতায়াত ভাতা'], ['total_salary', 'মোট বেতন'],
  ['working_days', 'কর্মদিবস'], ['weekly_holiday', 'সাপ্তাহিক ছুটি'], ['festival_holiday', 'উৎসব ছুটি'], ['present_days', 'উপস্থিতি'],
  ['casual_leave', 'নৈমিত্তিক ছুটি'], ['sick_leave', 'অসুস্থতা ছুটি'], ['earned_leave', 'অর্জিত ছুটি'], ['absent_days', 'অনুপস্থিত'], ['late_days', 'বিলম্ব'],
  ['ot_hours', 'ওটি ঘণ্টা'], ['ot_rate', 'ওটি হার'], ['ot_amount', 'ওটি টাকা'],
  ['attendance_bonus', 'হাজিরা বোনাস'], ['present_pay', 'উপস্থিতি মজুরী'], ['leave_pay', 'ছুটি মজুরী'],
  ['total_earning', 'সর্বমোট উপার্জন'], ['absence_deduction', 'অনুপস্থিতি কর্তন'], ['arrear', 'এরিয়ার'], ['other_amount', 'অন্যান্য'],
  ['advance', 'অগ্রিম'], ['revenue_stamp', 'রেভিনিউ স্ট্যাম্প'], ['payable', 'মোট প্রদেয় মজুরী'],
];

/** One department's rows (or everyone's) as an Excel sheet: serial first, a Total row last. */
const excelSheet = (rows: any[], title: string[], sheetName: string) => {
  const foot: any = wageFoot(rows);
  return {
    titleLines: title,
    headers: ['ক্রমিক', ...EXCEL_COLUMNS.map(([, label]) => label)],
    rows: rows.map((row, index) => [
      index + 1,
      ...EXCEL_COLUMNS.map(([key]) => (key === 'name' ? row.name_local || row.name : key === 'card_no' ? (Number(row.card_no) ? Number(row.card_no) : '') : row[key] ?? '')),
    ]),
    footer: ['', `মোট ${rows.length} জন`, ...EXCEL_COLUMNS.slice(1).map(([key]) => (key in foot && key !== 'card_no' ? foot[key] : ''))],
    sheetName,
  };
};

/** An employee whose payable moved by this share of last month's, or more, is listed in the comparison. */
const JUMP = 0.2;

/** This month's payable against last month's, for each worker: the totals, and who jumped, joined or left. */
const MonthCompare = ({ rows, prevRows, monthLabel, prevLabel }: { rows: any[]; prevRows: any[]; monthLabel: string; prevLabel: string }) => {
  const before = new Map(prevRows.map((row) => [row.employee_id, Number(row.payable) || 0]));
  const now = new Map(rows.map((row) => [row.employee_id, Number(row.payable) || 0]));
  const total = (map: Map<any, number>) => [...map.values()].reduce((a, b) => a + b, 0);
  const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + taka(Math.abs(n));

  const jumps = rows
    .filter((row) => before.has(row.employee_id))
    .map((row) => ({ row, was: before.get(row.employee_id) as number, is: now.get(row.employee_id) as number }))
    .filter(({ was, is }) => (was === 0 ? is !== 0 : Math.abs(is - was) / was >= JUMP))
    .sort((a, b) => Math.abs(b.is - b.was) - Math.abs(a.is - a.was));
  const joined = rows.filter((row) => !before.has(row.employee_id));
  const left = prevRows.filter((row) => !now.has(row.employee_id));
  const diff = total(now) - total(before);
  const quiet = !jumps.length && !joined.length && !left.length;

  return (
    <details className="mb-2 rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm" open={!quiet}>
      <summary className="cursor-pointer">
        📊 {bn(prevLabel)} মাসের তুলনা: মোট প্রদেয় {taka(total(before))} → {taka(total(now))} ({sign(diff)})
        {quiet ? ' — কোনো অস্বাভাবিক পরিবর্তন নেই' : ` · ${bn(jumps.length + joined.length + left.length)}টি বিষয় দেখার মতো`}
      </summary>
      {jumps.length ? (
        <table className="mt-1 w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="border px-1 text-left">কর্মী (২০% বা বেশি পরিবর্তন)</th>
              <th className="border px-1 text-right">{bn(prevLabel)}</th>
              <th className="border px-1 text-right">{bn(monthLabel)}</th>
              <th className="border px-1 text-right">পার্থক্য</th>
            </tr>
          </thead>
          <tbody>
            {jumps.map(({ row, was, is }) => (
              <tr key={row.employee_id}>
                <td className="border px-1">{row.name_local || row.name}</td>
                <td className="border px-1 text-right">{taka(was)}</td>
                <td className="border px-1 text-right">{taka(is)}</td>
                <td className={`border px-1 text-right ${is < was ? 'text-red-700' : 'text-green-800'}`}>{sign(is - was)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {joined.length ? <div className="mt-1">নতুন এসেছে (গত মাসে শিটে ছিল না): {joined.map((row) => row.name_local || row.name).join(', ')}</div> : null}
      {left.length ? <div className="mt-1">এ মাসে শিটে নেই (গত মাসে ছিল): {left.map((row) => row.name_local || row.name).join(', ')}</div> : null}
    </details>
  );
};

/** The three things worth knowing before a sheet is printed or paid from. */
const SheetNotes = ({ meta, rows, onLock, onPost, monthLoaded }: { meta: SheetMeta; rows: any[]; onLock: (lock: boolean) => void; onPost: () => void; monthLoaded: boolean }) => {
  const { attendance, lock, voucher } = meta;
  const gaps = rows.filter((row) => Number(row.missing_days) > 0);
  const gapDays = gaps.reduce((sum, row) => sum + Number(row.missing_days), 0);
  const box = 'mb-2 rounded border px-3 py-2 text-sm';
  const dmy = (iso?: string | null) => (iso ? bn(iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4)) : '');

  return (
    <div className="mb-2">
      {/* Locked month: the sheet is the copy taken then. */}
      {lock ? (
        <div className={`${box} ${lock.changed ? 'border-red-400 bg-red-50 text-red-900' : 'border-gray-300 bg-gray-100 text-gray-800'}`}>
          <b>🔒 এই মাসের শিট লক করা আছে</b> — {lock.locked_by}, {bn(String(lock.locked_at).slice(0, 16).replace('T', ' '))}
          {lock.note ? ` (${lock.note})` : ''}
          {lock.changed ? (
            <div className="mt-1">
              ⚠ লক করার পর হাজিরা বা বেতনের তথ্য বদলেছে: লক করা মোট প্রদেয় {taka(lock.payable_total)}, এখনকার হিসাবে {taka(lock.live_payable_total)}।
              নতুন হিসাব চাইলে লক খুলে আবার লক করতে হবে।
            </div>
          ) : null}
          {lock.can_unlock ? (
            <button type="button" className="ml-3 rounded border border-gray-500 px-2 py-0.5 text-xs" onClick={() => onLock(false)}>
              লক খুলুন
            </button>
          ) : null}
          {lock.posted ? (
            <div className="mt-1 text-green-800">
              ✔ এই শিট থেকে বেতনের ভাউচার তৈরি হয়েছে{lock.posted.vr_no ? ` (ভাউচার ${bn(lock.posted.vr_no)})` : ''}
              {lock.posted.active ? '' : ' — ভাউচারটি বাতিল'}।
            </div>
          ) : (
            <div className="mt-1">
              <button type="button" className="rounded border border-sky-600 bg-sky-50 px-2 py-0.5 text-xs text-sky-900" onClick={onPost}>
                এই শিট থেকে বেতনের ভাউচার তৈরি করুন
              </button>
            </div>
          )}
        </div>
      ) : monthLoaded && rows.length ? (
        <div className="mb-2 text-right">
          <button type="button" className="rounded border border-gray-500 px-3 py-1 text-xs" onClick={() => onLock(true)}>
            🔒 এই মাসের শিট লক করুন
          </button>
        </div>
      ) : null}

      {/* 1. Attendance that has not been entered. */}
      {attendance?.not_started ? (
        <div className={`${box} border-amber-400 bg-amber-50 text-amber-900`}>
          ⚠ এই মাসের কোনো হাজিরা নেই, তাই বেতন শীট তৈরি হয়নি। হাজিরা দেয়ার পর আবার দেখুন।
        </div>
      ) : null}
      {attendance?.incomplete ? (
        <div className={`${box} border-amber-400 bg-amber-50 text-amber-900`}>
          ⚠ হাজিরা {dmy(attendance.window_end)} পর্যন্ত তোলা, মাস {dmy(attendance.month_end)} পর্যন্ত। বাকি দিনগুলো গোনা হয়নি।
        </div>
      ) : null}
      {gaps.length ? (
        <details className={`${box} border-amber-400 bg-amber-50 text-amber-900`}>
          <summary className="cursor-pointer">
            ⚠ {bn(gaps.length)} জনের মোট {bn(gapDays)} দিনের হাজিরা নেই, সেগুলো অনুপস্থিত ধরে কাটা হয়েছে (দেখুন)
          </summary>
          <ul className="mt-1 list-disc pl-5">
            {gaps.map((row) => (
              <li key={row.employee_id}>
                {row.name_local || row.name} — {bn(row.missing_days)} দিন:{' '}
                {bn(row.missing_dates.slice(0, 12).join(', '))}
                {row.missing_dates.length > 12 ? ' …' : ''}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {/* 2. The sheet against the salary vouchers (nothing to compare on an empty sheet). */}
      {voucher && !voucher.posted && rows.length ? (
        <div className={`${box} border-sky-300 bg-sky-50 text-sky-900`}>
          ℹ এই মাসের বেতন এখনো ভাউচারে (Salary Generate) তোলা হয়নি। শিটের মোট প্রদেয় {taka(voucher.sheet_total)}।
        </div>
      ) : null}
      {rows.length > 0 && voucher?.posted && !voucher.mismatches.length && !voucher.unposted ? (
        <div className={`${box} border-green-400 bg-green-50 text-green-900`}>
          ✔ শিটের মোট প্রদেয় {taka(voucher.sheet_total)}, ভাউচারে তোলা {taka(voucher.posted_total)}: মিলেছে।
        </div>
      ) : null}
      {rows.length > 0 && voucher?.posted && (voucher.mismatches.length || voucher.unposted) ? (
        <details className={`${box} border-red-400 bg-red-50 text-red-900`} open={voucher.mismatches.length > 0 && voucher.mismatches.length <= 5}>
          <summary className="cursor-pointer">
            ⚠ শিট ও ভাউচার মেলেনি: শিট {taka(voucher.sheet_total)}, ভাউচারে {taka(voucher.posted_total)}, পার্থক্য {taka(voucher.difference)}
            {voucher.unposted ? ` · ${bn(voucher.unposted)} জন ভাউচারে নেই` : ''}
            {voucher.mismatches.length ? ` · ${bn(voucher.mismatches.length)} জনের টাকা আলাদা` : ''}
          </summary>
          {voucher.mismatches.length ? (
            <table className="mt-1 w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="border px-1 text-left">কর্মী</th>
                  <th className="border px-1 text-right">শিট</th>
                  <th className="border px-1 text-right">ভাউচার</th>
                  <th className="border px-1 text-right">পার্থক্য</th>
                </tr>
              </thead>
              <tbody>
                {voucher.mismatches.map((m: any) => (
                  <tr key={m.employee_id}>
                    <td className="border px-1">{m.name}</td>
                    <td className="border px-1 text-right">{taka(m.sheet)}</td>
                    <td className="border px-1 text-right">{taka(m.posted)}</td>
                    <td className="border px-1 text-right">{taka(m.difference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </details>
      ) : null}
    </div>
  );
};

const WageSheet = ({ user }: any) => {
  const { t } = useTranslation('common');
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
  const [prevRows, setPrevRows] = useState<any[] | null>(null);
  const [loadedMonth, setLoadedMonth] = useState<string>('');
  const [loadedMode, setLoadedMode] = useState<string>('');
  const [meta, setMeta] = useState<SheetMeta | null>(null);
  const [loadedBranch, setLoadedBranch] = useState<string | number>('');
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
      const prevDate = new Date(Number(year), Number(mon) - 2, 1);
      const [sheet, layout, summaryLayout, previous] = await Promise.all([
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
        // The month before, for the comparison panel; the sheet itself does not wait on it failing.
        httpService
          .post(API_SALARY_WAGE_SHEET_URL, {
            branch_id: branchId,
            month_id: `${String(prevDate.getMonth() + 1).padStart(2, '0')}-${prevDate.getFullYear()}`,
            ...(Number(deptMode) > 0 ? { department_id: Number(deptMode) } : {}),
          })
          .then((response) => response?.data?.data?.rows ?? null)
          .catch(() => null),
      ]);
      setPrevRows(previous?.length ? previous : null);
      setRows(sheet?.data?.data?.rows ?? []);
      setMeta({ attendance: sheet?.data?.data?.attendance ?? null, lock: sheet?.data?.data?.lock ?? null, voucher: sheet?.data?.data?.voucher ?? null });
      setLoadedBranch(branchId);
      setLoadedMonth(month);
      setLoadedMode(deptMode);
      setTemplate(withHeadCount(oneLetter(layout ? normalizeTemplate(layout, 'salary_wage_sheet') : defaultTemplate('salary_wage_sheet'))));
      setSummaryTemplate(
        oneLetter(summaryLayout ? normalizeTemplate(summaryLayout, 'salary_wage_summary') : defaultTemplate('salary_wage_summary')),
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load the wage sheet.');
    } finally {
      setLoading(false);
    }
  };

  const lockMonth = async (lock: boolean) => {
    const [year, mon] = loadedMonth.split('-');
    const monthName = `${BANGLA_MONTHS[Number(mon) - 1]}-${year}`;
    const ok = await confirmDialog(
      lock
        ? `${bn(monthName)} মাসের শিট লক করবেন? লক করলে পরে হাজিরা বদলালেও এই শিটের সংখ্যা বদলাবে না।`
        : `${bn(monthName)} মাসের শিটের লক খুলবেন? তখন শিট আবার হাজিরা থেকে হিসাব হবে।`,
      { confirmLabel: lock ? 'লক করুন' : 'লক খুলুন' },
    );
    if (!ok) return;
    try {
      const response = await httpService.post(lock ? API_SALARY_WAGE_SHEET_LOCK_URL : API_SALARY_WAGE_SHEET_UNLOCK_URL, {
        branch_id: loadedBranch,
        month_id: `${mon}-${year}`,
      });
      toast.success(response?.data?.message || (lock ? 'Month locked.' : 'Month unlocked.'));
      await show();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not change the lock.');
    }
  };

  const postVoucher = async () => {
    const [year, mon] = loadedMonth.split('-');
    const ok = await confirmDialog(
      `${bn(`${BANGLA_MONTHS[Number(mon) - 1]}-${year}`)} মাসের লক করা শিট থেকে বেতনের ভাউচার তৈরি হবে।` +
        (meta?.lock?.changed ? ' লক করার পর হাজিরা বা বেতনের তথ্য বদলেছে, তবু লক করা সংখ্যাই তোলা হবে।' : '') +
        ' একবার তৈরি হলে এই মাসের লক আর খোলা যাবে না, ভাউচার আগে বাতিল করতে হবে। এগোবেন?',
      { confirmLabel: 'ভাউচার তৈরি করুন' },
    );
    if (!ok) return;
    try {
      const response = await httpService.post(API_SALARY_WAGE_SHEET_POST_URL, { branch_id: loadedBranch, month_id: `${mon}-${year}` });
      toast.success(response?.data?.message || 'Salary voucher made.');
      await show();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not make the salary voucher.');
    }
  };

  const monthLabel = loadedMonth ? `${BANGLA_MONTHS[Number(loadedMonth.split('-')[1]) - 1]}-${loadedMonth.split('-')[0]}` : '';
  const prevLabel = loadedMonth
    ? (() => {
        const d = new Date(Number(loadedMonth.slice(0, 4)), Number(loadedMonth.slice(5, 7)) - 2, 1);
        return `${BANGLA_MONTHS[d.getMonth()]}-${d.getFullYear()}`;
      })()
    : '';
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
        branch_name: localField(branch, 'name'),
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

  const [pdfBusy, setPdfBusy] = useState(false);

  // The printed copy (every department, the summary last) as a PDF file, with no print dialog: each
  // page of the hidden print copy is drawn off-screen at the paper's width and set on a PDF page.
  // The libraries load only when the button is pressed. A page is a picture, so text in it cannot
  // be selected -- the Print button remains for that.
  const downloadPdf = async () => {
    if (!sheetRef.current) return;
    setPdfBusy(true);
    const stage = document.createElement('div');
    try {
      const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
      const land = printTemplate.orientation === 'landscape';
      const wide = 297;
      const high = printTemplate.pageSize === 'half' ? 148.5 : 210;
      // Portrait: 210 x 297 (or 210 x 148.5); landscape: 297 x 210.
      const [w, h] = land ? [wide, 210] : [210, printTemplate.pageSize === 'half' ? high : 297];
      stage.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}mm;background:#fff`;
      stage.appendChild(sheetRef.current.cloneNode(true));
      document.body.appendChild(stage);
      const pages = Array.from(stage.querySelectorAll<HTMLElement>('.print-page'));
      const pdf = new jsPDF({ orientation: land ? 'l' : 'p', unit: 'mm', format: [Math.min(w, h), Math.max(w, h)] });
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        page.style.width = `${w}mm`;
        page.style.minHeight = `${h}mm`;
        page.style.boxSizing = 'border-box';
        page.style.background = '#fff';
        page.style.paddingLeft = `${printTemplate.marginLeft}mm`;
        page.style.paddingRight = `${printTemplate.marginRight}mm`;
        // The browser's own renderer (not a re-drawing one), so rotated headings and Bangla conjuncts come out as on screen.
        const canvas = await toCanvas(page, { pixelRatio: 2, backgroundColor: '#fff', cacheBust: true });
        const drawH = Math.min(h, (canvas.height / canvas.width) * w);
        if (i) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, (drawH / ((canvas.height / canvas.width) * w)) * w, drawH);
      }
      pdf.save(`wage-sheet-${loadedMonth}.pdf`);
    } catch (error) {
      console.error('Wage sheet PDF failed', error);
      toast.error('Could not make the PDF.');
    } finally {
      stage.remove();
      setPdfBusy(false);
    }
  };

  // One sheet for everyone, or a sheet for each department (plus the department summary), as on screen.
  const downloadExcel = () => {
    const title = [`মাসিক বেতন শীট — ${monthLabel}`, localField(branch, 'name')];
    const sheets = groups.map((group: any) =>
      excelSheet(group.rows, [...title, group.name ? `বিভাগ: ${group.name}` : ''], group.name || 'Wage Sheet'),
    );
    if (summaryDoc) {
      const SUMMARY = SUMMARY_MONEY.map((key) => EXCEL_COLUMNS.find(([k]) => k === key)!);
      const foot: any = wageFoot(rows ?? []);
      sheets.push({
        titleLines: title,
        headers: ['ক্রমিক', 'বিভাগ', 'জন', ...SUMMARY.map(([, label]) => label)],
        rows: groups.map((group: any, index: number) => {
          const f: any = wageFoot(group.rows);
          return [index + 1, group.name, group.rows.length, ...SUMMARY.map(([key]) => f[key])];
        }),
        footer: ['', 'সর্বমোট', rows?.length ?? 0, ...SUMMARY.map(([key]) => foot[key])],
        sheetName: 'সারাংশ',
      });
    }
    exportExcel(`wage-sheet-${loadedMonth}`, sheets[0], sheets.slice(1));
  };

  return (
    <div>
      <HelmetTitle title={t('tabLabel.Monthly Wage Sheet', { defaultValue: 'Monthly Wage Sheet' })} />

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
        {/* The app's month picker: Bangla month names and digits while the screen is Bangla (a browser's
            month box always writes the computer's language). The month is kept as 'yyyy-mm'. */}
        <div className="w-44">
          <InputDatePicker
            id="wage_sheet_month"
            label="Month"
            month
            fullMonth
            className="text-sm"
            selectedDate={new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1)}
            setSelectedDate={(date) => date && setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)}
            setCurrentDate={() => undefined}
          />
        </div>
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
        <ButtonLoading
          onClick={downloadPdf}
          buttonLoading={pdfBusy}
          disabled={!rows?.length || pdfBusy}
          label="PDF"
          icon={<FiFileText size={15} />}
          className="whitespace-nowrap"
        />
        <ButtonLoading
          onClick={downloadExcel}
          disabled={!rows?.length}
          label="Excel"
          icon={<FiDownload size={15} />}
          className="whitespace-nowrap"
        />
      </div>

      <div className="relative overflow-x-auto">
        {loading ? <Loader /> : null}
        {rows?.length && prevRows ? <MonthCompare rows={rows} prevRows={prevRows} monthLabel={monthLabel} prevLabel={prevLabel} /> : null}
        {meta && rows ? <SheetNotes meta={meta} rows={rows} onLock={lockMonth} onPost={postVoucher} monthLoaded={!!loadedMonth} /> : null}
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
        ) : rows && !meta?.attendance?.not_started ? (
          <p className="p-4 text-sm">No worker found for this branch and month.</p>
        ) : null}
      </div>
    </div>
  );
};

export default WageSheet;
