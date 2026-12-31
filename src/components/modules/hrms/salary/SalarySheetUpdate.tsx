import { CARD } from '../../../../theme/surfaceStyles';
import { localField, personNameOf } from '../../../../i18n/displayName';
import { useEffect, useMemo, useState } from "react";
import { FiArrowLeft, FiCheckSquare, FiMenu, FiPlus, FiTrash2 } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import Table from "../../../utils/others/Table";
import InputElement from "../../../utils/fields/InputElement";
import ConfirmModal from "../../../utils/components/ConfirmModalProps";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { formatPaymentMonth } from "../../../utils/utils-functions/formatDate";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import routes from "../../../services/appRoutes";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { salarySheetPrint, salarySheetRowDelete, salarySheetUpdate, salaryView } from "./salarySlice";
import httpService from "../../../services/httpService";
import { API_ATTENDANCE_MONTHLY_SUMMARY_URL } from "../../../services/apiRoutes";
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { useTranslation } from 'react-i18next';
import ProjectTagPicker, { NO_PROJECT_TAG } from "./ProjectTagPicker";

type SalaryHistory = {
  id?: number | string;
  employee_id?: number | string;
  serial_no?: number | string;
  name?: string;
  designation_name?: string;
  employment_type?: string;
  month_days?: number | string;
  working_days?: number | string;
  basic_salary?: number | string;
  others_allowance?: number | string;
  monthly_basic_salary?: number | string;
  monthly_others_allowance?: number | string;
  overtime_minutes?: number | string;
  overtime_amount?: number | string;
  salary_sheet_type?: string;
};

type UpdateRow = {
  id: number;
  employee_id?: number;
  employment_type?: string;
  is_new?: boolean;
  serial_no?: number;
  monthly_basic_salary: number;
  monthly_others_allowance: number;
  basic_salary: number;
  others_allowance: number;
  overtime_minutes: number;
  overtime_amount: number;
  loan_deduction: number;
  month_days?: number;
  net_salary?: number;
  gross_salary?: number;
  payment_amount?: number;
  attendance_deduction_amount?: number;
  attendance_absent_days?: number;
  attendance_unpaid_leave_days?: number;
  attendance_half_days?: number;
  attendance_late_count?: number;
  attendance_late_deduction_days?: number;
  attendance_early_out_count?: number;
  attendance_early_out_deduction_days?: number;
  history?: string | SalaryHistory;
  working_days: number;
};

type AttendanceSalarySummary = {
  working_days: number;
  attendance_deduction_amount: number;
  attendance_absent_days: number;
  attendance_unpaid_leave_days: number;
  attendance_half_days: number;
  attendance_late_count: number;
  attendance_late_deduction_days: number;
  attendance_early_out_count: number;
  attendance_early_out_deduction_days: number;
  overtime_minutes: number;
  overtime_amount: number;
};

type AvailableEmployee = {
  id: number;
  serial_no?: number;
  employee_serial?: number | string;
  name: string;
  designation_name?: string;
  employment_type?: string;
  basic_salary?: number | string;
  others_allowance?: number | string;
  loan_balance?: number | string;
  loan_deduction?: number | string;
  month_days?: number | string;
  working_days?: number | string;
  attendance_deduction_amount?: number | string;
  attendance_absent_days?: number | string;
  attendance_unpaid_leave_days?: number | string;
  attendance_half_days?: number | string;
  attendance_late_count?: number | string;
  attendance_late_deduction_days?: number | string;
  attendance_early_out_count?: number | string;
  attendance_early_out_deduction_days?: number | string;
  overtime_minutes?: number | string;
  overtime_amount?: number | string;
};

const getHistory = (history?: string | SalaryHistory): SalaryHistory => {
  if (!history) return {};

  if (typeof history === "string") {
    try {
      return JSON.parse(history);
    } catch {
      return {};
    }
  }

  return history;
};

const roundUpToNearestTen = (value: number) => Math.ceil(value / 10) * 10;
const formatOtHours = (minutes: number | string) => (Number(minutes || 0) / 60).toFixed(2);

const getMonthDaysFromPaymentMonth = (paymentMonth?: string) => {
  if (!paymentMonth || !/^\d{6}$/.test(paymentMonth)) return 30;

  const month = Number(paymentMonth.substring(0, 2));
  const year = Number(paymentMonth.substring(2));

  if (!month || !year) return 30;

  return new Date(year, month, 0).getDate();
};

const getMonthIdFromPaymentMonth = (paymentMonth?: string) => {
  if (!paymentMonth || !/^\d{6}$/.test(paymentMonth)) return "";
  return `${paymentMonth.substring(0, 2)}-${paymentMonth.substring(2)}`;
};

const inferMonthlyAmount = (
  currentAmount: number,
  workingDays: number,
  selectedMonthDays: number
) => {
  if (selectedMonthDays <= 0) return currentAmount;
  if (workingDays <= 0 || workingDays >= selectedMonthDays) return currentAmount;

  return roundUpToNearestTen((currentAmount / workingDays) * selectedMonthDays);
};

const pickNumber = (sources: any[], keys: string[], fallback = 0) => {
  for (const source of sources) {
    if (!source) continue;

    for (const key of keys) {
      const value = source[key];
      if (value === undefined || value === null || value === "") continue;

      const numericValue = Number(value);
      if (Number.isFinite(numericValue)) return numericValue;
    }
  }

  return fallback;
};
const toNumber = (value: any, fallback = 0) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : fallback;
};

const monthlySummaryRowsFromResponse = (response: any) => {
  const payload = response?.data?.data?.data || response?.data?.data || response?.data || {};
  return Array.isArray(payload?.rows) ? payload.rows : [];
};

const buildAttendanceSummaryMapFromMonthlyRows = (rows: any[], monthDays: number) => {
  const summaries = new Map<string, AttendanceSalarySummary>();

  rows.forEach((row: any) => {
    const employeeId = String(row.employee_id || row.id || "");
    if (!employeeId) return;

    const deductionDays = toNumber(row.deduction_days);
    const payableDays = row.payable_days !== undefined && row.payable_days !== null
      ? toNumber(row.payable_days)
      : Math.max(0, monthDays - deductionDays);

    summaries.set(employeeId, {
      working_days: Math.min(monthDays, Math.max(0, payableDays)),
      attendance_deduction_amount: toNumber(row.attendance_deduction_amount),
      attendance_absent_days: toNumber(row.absent_days),
      attendance_unpaid_leave_days: toNumber(row.unpaid_leave_days),
      attendance_half_days: toNumber(row.half_days),
      attendance_late_count: toNumber(row.late_count),
      attendance_late_deduction_days: toNumber(row.late_deduction_days),
      attendance_early_out_count: toNumber(row.early_out_count),
      attendance_early_out_deduction_days: toNumber(row.early_out_deduction_days),
      overtime_minutes: toNumber(row.overtime_minutes),
      overtime_amount: toNumber(row.overtime_amount),
    });
  });

  return summaries;
};

const isDailyLabour = (employmentType?: string) =>
  String(employmentType || "").toLowerCase().includes("daily");

/**
 * The server's own rule (SalaryController::attendanceDeductionAmount): penalty
 * days (repeated late / early-out) x one day of (basic + allowance) / 30, to
 * the nearest 10. Absent and half days are NOT here -- the prorated basic has
 * already taken them out. Used when an employee is added on this screen, so
 * what the row shows is what the sheet saves.
 */
const penaltyDeductionAmount = (penaltyDays: number, baseGross: number) => {
  if (penaltyDays <= 0 || baseGross <= 0) return 0;
  const perDay = Math.round((baseGross / 30) * 100) / 100;
  return Math.round((penaltyDays * perDay) / 10) * 10;
};

const getSheetTypeFromSource = (source: any, rows?: any[]) => {
  const sources = [
    source,
    source?.main_trx,
    ...(Array.isArray(rows) ? rows : []),
    ...(Array.isArray(rows) ? rows.map((row) => getHistory(row?.history)) : []),
  ];

  return sources.some((item) => item?.salary_sheet_type === "overtime" || item?.note === "salary_sheet_type:overtime")
    ? "overtime"
    : "monthly";
};

const withSequence = (items: UpdateRow[]) =>
  items.map((item, index) => {
    const history = getHistory(item.history);
    return {
      ...item,
      serial_no: index + 1,
      history: {
        ...history,
        serial_no: index + 1,
      },
    };
  });

const SalarySheetUpdate = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const location = useLocation();
  const salary = useSelector((state: any) => state.salary);

  const sourceRow = location.state?.row;
  // Charge this sheet to a project / building. Left empty, the sheet keeps the tag it has.
  const [projectTag, setProjectTag] = useState(NO_PROJECT_TAG);
  const returnYearId = location.state?.yearId ? String(location.state.yearId) : "";
  const [rows, setRows] = useState<UpdateRow[]>([]);
  const [saveLoading, setSaveLoading] = useState(false);
  const [deleteLoadingId, setDeleteLoadingId] = useState<number | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedDeleteRow, setSelectedDeleteRow] = useState<UpdateRow | null>(null);
  const [selectedMonthDays, setSelectedMonthDays] = useState<number>(30);
  const [availableEmployees, setAvailableEmployees] = useState<AvailableEmployee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [addEmployeeLoading, setAddEmployeeLoading] = useState(false);
  const [draggingRowId, setDraggingRowId] = useState<number | null>(null);
  const [attendanceSummaries, setAttendanceSummaries] = useState<Map<string, AttendanceSalarySummary>>(new Map());
  const sheetRows = Array.isArray(salary?.salarySheet?.data) ? salary.salarySheet.data : [];
  const salarySheetType = getSheetTypeFromSource(sourceRow, sheetRows);
  const isOvertimeSheet = salarySheetType === "overtime";

  const getSourceBranchId = () =>
    Number(
      sourceRow?.branch_id ||
      sourceRow?.main_trx?.branch_id ||
      sourceRow?.main_trx?.branch?.id ||
      user?.branch_id ||
      0
    );

  useEffect(() => {
    if (!sourceRow) {
      toast.info(t('hrmSalaryForm.noSheetSelected'));
      navigate(routes.hrms_salary_sheet_list, {
        state: {
          yearId: returnYearId,
        },
      });
      return;
    }

    void dispatch(salarySheetPrint(sourceRow)).unwrap();
  }, [dispatch, navigate, returnYearId, sourceRow]);

  useEffect(() => {
    setSelectedMonthDays(getMonthDaysFromPaymentMonth(sourceRow?.payment_month));
  }, [sourceRow?.payment_month]);


  useEffect(() => {
    if (!sourceRow?.payment_month || salarySheetType !== "monthly") {
      setAttendanceSummaries(new Map());
      return;
    }

    const branchId = getSourceBranchId();
    const month = Number(sourceRow.payment_month.substring(0, 2));
    const year = Number(sourceRow.payment_month.substring(2));
    if (!branchId || !month || !year) return;

    // The monthly sheet is monthly AND shifting staff (owner, 2026-12-02); the
    // summary filters one type at a time, so both are asked for.
    Promise.all(["monthly", "shifting"].map((employmentType) =>
      httpService.get(API_ATTENDANCE_MONTHLY_SUMMARY_URL, {
        params: {
          branch_id: branchId,
          employment_type: employmentType,
          month: String(month),
          year: String(year),
        },
      })))
      .then((responses: any[]) => {
        setAttendanceSummaries(buildAttendanceSummaryMapFromMonthlyRows(responses.flatMap(monthlySummaryRowsFromResponse), selectedMonthDays));
      })
      .catch(() => {
        setAttendanceSummaries(new Map());
      });
  }, [sourceRow?.payment_month, sourceRow?.branch_id, sourceRow?.main_trx?.branch_id, salarySheetType, selectedMonthDays]);
  useEffect(() => {
    if (!sourceRow?.payment_month) return;

    const branchId = getSourceBranchId();
    const monthId = getMonthIdFromPaymentMonth(sourceRow.payment_month);
    if (!branchId || !monthId) return;

    setAddEmployeeLoading(true);
    dispatch(
      salaryView({
        branch_id: branchId,
        level_ids: [],
        month_id: monthId,
        salary_sheet_type: salarySheetType,
        employment_type: isOvertimeSheet ? undefined : "monthly",
      })
    )
      .unwrap()
      .then((response: any) => {
        setAvailableEmployees(response?.data?.data || []);
      })
      .catch(() => {
        setAvailableEmployees([]);
      })
      .finally(() => {
        setAddEmployeeLoading(false);
      });
  }, [dispatch, sourceRow?.payment_month, sourceRow?.branch_id, sourceRow?.main_trx?.branch_id, salarySheetType]);

  useEffect(() => {
    const data = salary?.salarySheet?.data;
    if (!Array.isArray(data)) return;

    const mapped: UpdateRow[] = data.map((row: any, index: number) => {
      const history = getHistory(row.history);
      const employeeId = pickNumber(
        [row, history, row.employee, row.employee_info],
        ["employee_id", "hrms_employee_id", "employee_master_id", "id"],
        0
      );
      const salaryViewEmployee = availableEmployees.find((employee) => Number(employee.id) === Number(employeeId));
      const attendanceSummary = attendanceSummaries.get(String(employeeId));
      const liveSources = [attendanceSummary, row, salaryViewEmployee, history];
      const workingDays = pickNumber(liveSources, ["working_days"], 0);
      const basicSalary = Number(row.basic_salary) || 0;
      const overtimeMinutes = pickNumber([row, history], ["overtime_minutes"], 0);
      const overtimeAmount = pickNumber([row, history], ["overtime_amount"], 0);
      const othersAllowance = isOvertimeSheet ? 0 : Number(row.others_allowance) || 0;
      const savedMonthlyBasicSalary = pickNumber(
        [row, history],
        ["monthly_basic_salary", "employee_basic_salary", "original_basic_salary"],
        0
      );
      const savedMonthlyOthersAllowance = pickNumber(
        [history, row],
        ["monthly_others_allowance", "employee_others_allowance", "original_others_allowance"],
        0
      );
      const monthlyBasicSalary = savedMonthlyBasicSalary || pickNumber(
        [salaryViewEmployee, row.employee, row.employee_info],
        ["monthly_basic_salary", "employee_basic_salary", "original_basic_salary", "basic_salary"],
        inferMonthlyAmount(basicSalary, workingDays, selectedMonthDays)
      );
      const monthlyOthersAllowance = savedMonthlyOthersAllowance || pickNumber(
        [salaryViewEmployee, row.employee, row.employee_info],
        ["monthly_others_allowance", "employee_others_allowance", "original_others_allowance", "others_allowance"],
        inferMonthlyAmount(othersAllowance, workingDays, selectedMonthDays)
      );

      return {
        id: Number(row.id),
        employee_id: employeeId,
        employment_type: row.employment_type || history.employment_type || row.employee?.employment_type || salaryViewEmployee?.employment_type,
        serial_no: Number(row.serial_no ?? index + 1),
        monthly_basic_salary: monthlyBasicSalary,
        monthly_others_allowance: monthlyOthersAllowance,
        basic_salary: basicSalary,
        others_allowance: othersAllowance,
        overtime_minutes: overtimeMinutes,
        overtime_amount: overtimeAmount,
        loan_deduction: Number(row.loan_deduction) || 0,
        attendance_deduction_amount: isDailyLabour(row.employment_type || history.employment_type || row.employee?.employment_type || salaryViewEmployee?.employment_type)
          ? 0
          // The monthly summary always stores 0 here; the saved salary row holds the real amount.
          : pickNumber([row, history], ["attendance_deduction_amount"], 0),
        attendance_absent_days: pickNumber(liveSources, ["attendance_absent_days"], 0),
        attendance_unpaid_leave_days: pickNumber(liveSources, ["attendance_unpaid_leave_days"], 0),
        attendance_half_days: pickNumber(liveSources, ["attendance_half_days"], 0),
        attendance_late_count: pickNumber(liveSources, ["attendance_late_count"], 0),
        attendance_late_deduction_days: pickNumber(liveSources, ["attendance_late_deduction_days"], 0),
        attendance_early_out_count: pickNumber(liveSources, ["attendance_early_out_count"], 0),
        attendance_early_out_deduction_days: pickNumber(liveSources, ["attendance_early_out_deduction_days"], 0),
        month_days: pickNumber(liveSources, ["month_days"], selectedMonthDays),
        payment_amount: Number(row.payment_amount) || 0,
        gross_salary: Number(row.gross_salary) || 0,
        net_salary: Number(row.net_salary) || 0,
        history: row.history,
        working_days: workingDays,
      };
    });

    setRows(withSequence(mapped));
  }, [salary?.salarySheet, selectedMonthDays, availableEmployees, attendanceSummaries, isOvertimeSheet]);

  const existingEmployeeKeys = useMemo(() => {
    const ids = new Set<number>();
    const names = new Set<string>();

    rows.forEach((row) => {
      const history = getHistory(row.history);
      const employeeId = Number(row.employee_id || history.employee_id || history.id || 0);
      if (employeeId) ids.add(employeeId);
      if (history.name) names.add(history.name.trim().toLowerCase());
    });

    return { ids, names };
  }, [rows]);

  const employeeOptions = useMemo(() => {
    const options = availableEmployees
      .filter((employee) => {
        const employeeId = Number(employee.id || 0);
        const employeeName = employee.name?.trim().toLowerCase();

        if (employeeId && existingEmployeeKeys.ids.has(employeeId)) return false;
        if (employeeName && existingEmployeeKeys.names.has(employeeName)) return false;

        return true;
      })
      .map((employee) => ({
        id: employee.id,
        name: `${personNameOf(employee)}${localField(employee, 'designation_name') ? ` - ${localField(employee, 'designation_name')}` : ""}`,
      }));

    return [{ id: "", name: t('uiLabel.Select Employee') }, ...options];
  }, [availableEmployees, existingEmployeeKeys, t]);

  const handleAddEmployee = () => {
    const employee = availableEmployees.find((item) => String(item.id) === String(selectedEmployeeId));
    if (!employee) {
      toast.info(t('hrmSalaryForm.selectEmployee'));
      return;
    }

    const basicSalary = Number(employee.basic_salary) || 0;
    const othersAllowance = isOvertimeSheet ? 0 : Number(employee.others_allowance) || 0;
    const summary = attendanceSummaries.get(String(employee.id));
    const overtimeMinutes = isOvertimeSheet ? Number(summary?.overtime_minutes ?? employee.overtime_minutes ?? 0) : 0;
    const overtimeAmount = isOvertimeSheet ? Number(summary?.overtime_amount ?? employee.overtime_amount ?? 0) : 0;
    const workingDays = Number(summary?.working_days ?? selectedMonthDays) || 0;
    const loanDeduction = Number(employee.loan_balance ?? employee.loan_deduction) || 0;
    // The monthly summary stores 0 as the amount; work it out from the penalty days.
    const attendanceDeduction = isDailyLabour(employee.employment_type)
      ? 0
      : penaltyDeductionAmount(
          Number(summary?.attendance_late_deduction_days || 0) + Number(summary?.attendance_early_out_deduction_days || 0),
          proratedAmount(basicSalary, workingDays) + proratedAmount(othersAllowance, workingDays),
        );

    setRows((prev) =>
      withSequence([
        ...prev,
        {
          id: -Date.now(),
          employee_id: Number(employee.id),
          employment_type: employee.employment_type,
          is_new: true,
          serial_no: Number(employee.serial_no ?? employee.employee_serial ?? prev.length + 1) || prev.length + 1,
          monthly_basic_salary: basicSalary,
          monthly_others_allowance: othersAllowance,
          basic_salary: proratedAmount(basicSalary, workingDays),
          others_allowance: isOvertimeSheet ? 0 : proratedAmount(othersAllowance, workingDays),
          overtime_minutes: overtimeMinutes,
          overtime_amount: overtimeAmount,
          loan_deduction: loanDeduction,
          attendance_deduction_amount: attendanceDeduction,
          attendance_absent_days: Number(summary?.attendance_absent_days || 0),
          attendance_unpaid_leave_days: Number(summary?.attendance_unpaid_leave_days || 0),
          attendance_half_days: Number(summary?.attendance_half_days || 0),
          attendance_late_count: Number(summary?.attendance_late_count || 0),
          attendance_late_deduction_days: Number(summary?.attendance_late_deduction_days || 0),
          attendance_early_out_count: Number(summary?.attendance_early_out_count || 0),
          attendance_early_out_deduction_days: Number(summary?.attendance_early_out_deduction_days || 0),
          month_days: selectedMonthDays,
          payment_amount: 0,
          gross_salary: proratedAmount(basicSalary, workingDays) + (isOvertimeSheet ? 0 : proratedAmount(othersAllowance, workingDays)) + overtimeAmount,
          net_salary: Math.max(0, proratedAmount(basicSalary, workingDays) + (isOvertimeSheet ? 0 : proratedAmount(othersAllowance, workingDays)) + overtimeAmount - loanDeduction - attendanceDeduction),
          history: {
            id: employee.id,
            employee_id: employee.id,
            name: employee.name,
            name_local: employee.name_local || employee.bangla || null,
            designation_name: employee.designation_name,
            designation_name_local: employee.designation_name_local || null,
            employment_type: employee.employment_type,
            month_days: selectedMonthDays,
            working_days: workingDays,
            monthly_basic_salary: basicSalary,
            monthly_others_allowance: othersAllowance,
            basic_salary: basicSalary,
            others_allowance: othersAllowance,
            overtime_minutes: overtimeMinutes,
            overtime_amount: overtimeAmount,
            salary_sheet_type: salarySheetType,
          },
          working_days: workingDays,
        },
      ])
    );

    setSelectedEmployeeId("");
  };

  const moveRow = (draggedId: number, targetId: number) => {
    if (draggedId === targetId) return;

    setRows((prev) => {
      const fromIndex = prev.findIndex((row) => row.id === draggedId);
      const toIndex = prev.findIndex((row) => row.id === targetId);

      if (fromIndex < 0 || toIndex < 0) return prev;

      const nextRows = [...prev];
      const [movedRow] = nextRows.splice(fromIndex, 1);
      nextRows.splice(toIndex, 0, movedRow);

      return withSequence(nextRows);
    });
  };

  const handleInputChange = (id: number, field: keyof UpdateRow, value: string) => {
    const numericValue = Number(value) || 0;

    setRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
            ...row,
            [field]: numericValue,
          }
          : row
      )
    );
  };

  const proratedAmount = (amount: number, days: number) => {
    const monthDays = selectedMonthDays > 0 ? selectedMonthDays : 30;
    if (days <= 0 || monthDays <= 0) return 0;
    if (days >= monthDays) return amount;
    return roundUpToNearestTen((amount / monthDays) * days);
  };

  const proratedBasicSalary = (row: UpdateRow) =>
    proratedAmount(Number(row.monthly_basic_salary || 0), Number(row.working_days || 0));

  const proratedOtherAllowance = (row: UpdateRow) =>
    isOvertimeSheet ? 0 : proratedAmount(Number(row.monthly_others_allowance || 0), Number(row.working_days || 0));

  const calculateGross = (row: UpdateRow) =>
    proratedBasicSalary(row) + proratedOtherAllowance(row) + (isOvertimeSheet ? Number(row.overtime_amount || 0) : 0);

  const calculateNet = (row: UpdateRow) =>
    calculateGross(row) - Number(row.loan_deduction || 0) - (isDailyLabour(row.employment_type || getHistory(row.history).employment_type) ? 0 : Number(row.attendance_deduction_amount || 0));

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, row) => {
        acc.basic += proratedBasicSalary(row);
        acc.allowance += proratedOtherAllowance(row);
        acc.overtime += isOvertimeSheet ? Number(row.overtime_amount || 0) : 0;
        acc.overtimeMinutes += isOvertimeSheet ? Number(row.overtime_minutes || 0) : 0;
        acc.gross += calculateGross(row);
        acc.loan += Number(row.loan_deduction || 0);
        acc.attendance += isDailyLabour(row.employment_type || getHistory(row.history).employment_type) ? 0 : Number(row.attendance_deduction_amount || 0);
        acc.net += calculateNet(row);
        return acc;
      },
      { basic: 0, allowance: 0, overtime: 0, overtimeMinutes: 0, gross: 0, loan: 0, attendance: 0, net: 0 }
    );
  }, [rows, selectedMonthDays, isOvertimeSheet]);

  const handleUpdate = async () => {
    if (!sourceRow) return;

    setSaveLoading(true);

    try {
      const payload = {
        row: sourceRow,
        salary_sheet_type: salarySheetType,
        employees: rows.map((row) => ({
          id: row.is_new ? row.employee_id : row.id,
          salary_payment_id: row.is_new ? null : row.id,
          employee_id: row.employee_id || getHistory(row.history).employee_id || getHistory(row.history).id || row.id,
          is_new: row.is_new === true,
          serial_no: Number(row.serial_no || 0),
          sequence: Number(row.serial_no || 0),
          sort_order: Number(row.serial_no || 0),
          history: {
            ...getHistory(row.history),
            serial_no: Number(row.serial_no || 0),
            month_days: Number(row.month_days || selectedMonthDays) || 0,
            working_days: Number(row.working_days || 0),
            monthly_basic_salary: Number(row.monthly_basic_salary || 0),
            monthly_others_allowance: Number(row.monthly_others_allowance || 0),
            employment_type: row.employment_type || getHistory(row.history).employment_type,
            overtime_minutes: isOvertimeSheet ? Number(row.overtime_minutes || 0) : 0,
            overtime_amount: isOvertimeSheet ? Number(row.overtime_amount || 0) : 0,
            salary_sheet_type: salarySheetType,
          },
          month_days: Number(row.month_days || selectedMonthDays) || 0,
          working_days: Number(row.working_days || 0),
          monthly_basic_salary: Number(row.monthly_basic_salary || 0),
          monthly_others_allowance: isOvertimeSheet ? 0 : Number(row.monthly_others_allowance || 0),
          basic_salary: proratedBasicSalary(row),
          others_allowance: proratedOtherAllowance(row),
          overtime_minutes: isOvertimeSheet ? Number(row.overtime_minutes || 0) : 0,
          overtime_amount: isOvertimeSheet ? Number(row.overtime_amount || 0) : 0,
          salary_sheet_type: salarySheetType,
          loan_deduction: Number(row.loan_deduction || 0),
          attendance_deduction_amount: isDailyLabour(row.employment_type || getHistory(row.history).employment_type) ? 0 : Number(row.attendance_deduction_amount || 0),
          attendance_absent_days: Number(row.attendance_absent_days || 0),
          attendance_unpaid_leave_days: Number(row.attendance_unpaid_leave_days || 0),
          attendance_half_days: Number(row.attendance_half_days || 0),
          attendance_late_count: Number(row.attendance_late_count || 0),
          attendance_late_deduction_days: Number(row.attendance_late_deduction_days || 0),
          attendance_early_out_count: Number(row.attendance_early_out_count || 0),
          attendance_early_out_deduction_days: Number(row.attendance_early_out_deduction_days || 0),
        })),
      };

      if (projectTag.projectId) {
        (payload as any).project_id = Number(projectTag.projectId);
        (payload as any).building_id = projectTag.buildingId ? Number(projectTag.buildingId) : null;
      }

      const response = await dispatch(salarySheetUpdate(payload)).unwrap();
      toast.success(response?.message || t('hrmSalaryForm.sheetUpdated'));
      navigate(routes.hrms_salary_sheet_list, {
        state: {
          yearId: returnYearId,
        },
      });
    } catch (error: any) {
      toast.error(typeof error === "string" ? error : error?.message || t('hrmSalaryForm.updateFailed'));
    } finally {
      setSaveLoading(false);
    }
  };

  const handleDeleteClick = (row: UpdateRow) => {
    if (row.is_new) {
      setRows((prev) => withSequence(prev.filter((item) => item.id !== row.id)));
      return;
    }

    if (Number(row.payment_amount || 0) > 0) {
      toast.info(t('hrmSalaryForm.paidRowNoDelete'));
      return;
    }

    setSelectedDeleteRow(row);
    setShowConfirm(true);
  };

  const handleDeleteConfirmed = async () => {
    if (!sourceRow || !selectedDeleteRow) return;

    setDeleteLoadingId(selectedDeleteRow.id);

    try {
      const response = await dispatch(
        salarySheetRowDelete({
          row: sourceRow,
          salary_payment_id: selectedDeleteRow.id,
        })
      ).unwrap();

      toast.success(response?.message || t('hrmSalaryForm.rowDeleted'));

      const nextRows = withSequence(rows.filter((item) => item.id !== selectedDeleteRow.id));
      setRows(nextRows);
      setShowConfirm(false);
      setSelectedDeleteRow(null);

      if (nextRows.length === 0) {
        navigate(routes.hrms_salary_sheet_list, {
          state: {
            yearId: returnYearId,
          },
        });
      }
    } catch (error: any) {
      toast.error(typeof error === "string" ? error : error?.message || t('hrmSalaryForm.rowDeleteFailed'));
    } finally {
      setDeleteLoadingId(null);
    }
  };

  const columns = [
    {
      key: "serial_no",
      header: t('uiLabel.Sl'),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: UpdateRow) => (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
          <FiMenu className="h-3 w-3 shrink-0 cursor-grab text-slate-400 active:cursor-grabbing" />
          <span>{row.serial_no}</span>
        </div>
      ),
    },
    {
      key: "employee",
      header: t('uiLabel.Employee'),
      headerClass: "",
      render: (row: UpdateRow) => {
        const history = getHistory(row.history);
        return (
          <>
            <div className="font-semibold">{personNameOf(history) || "-"}</div>
            <div className="text-xs text-slate-500">{localField(history, 'designation_name') || "-"}</div>
          </>
        );
      },
    },
    {
      key: "month_days",
      header: t('reportLabel.Month Days'),
      headerClass: "text-right w-30",
      cellClass: "text-right",
      render: (row: UpdateRow) => (
        <div className="flex justify-end">
          <InputElement
            id={`month_days_${row.id}`}
            name={`month_days_${row.id}`}
            value={Number(row.month_days || selectedMonthDays) || 0}
            onChange={() => undefined}
            type="text"
            className="w-20 text-right"
            disabled={true}
          />
        </div>
      ),
    },
    {
      key: "working_days",
      header: t('uiLabel.Days'),
      headerClass: "text-right w-30",
      cellClass: "text-right",
      render: (row: UpdateRow) => (
        <div className="flex justify-end">
          <InputElement
            id={`working_days_${row.id}`}
            name={`working_days_${row.id}`}
            value={row.working_days}
            onChange={() => undefined}
            type="text"
            className="w-20 text-right"
            disabled={true}
          />
        </div>
      ),
    },
    {
      key: "monthly_basic_salary",
      header: t('hrmSalaryForm.monthlyBasic'),
      headerClass: "text-right w-40",
      cellClass: "text-right",
      render: (row: UpdateRow) => (
        <div className="flex justify-end">
          <InputElement
            id={`monthly_basic_salary_${row.id}`}
            name={`monthly_basic_salary_${row.id}`}
            value={row.monthly_basic_salary}
            onChange={() => undefined}
            type="number"
            className="w-28 text-right"
            disabled={true}
          />
        </div>
      ),
    },
    {
      key: "basic_salary",
      header: t('uiLabel.Salary'),
      headerClass: "text-right w-45",
      cellClass: "text-right",
      render: (row: UpdateRow) => (
        <div className="flex justify-end">
          <InputElement
            id={`basic_salary_${row.id}`}
            name={`basic_salary_${row.id}`}
            value={proratedBasicSalary(row)}
            onChange={() => undefined}
            type="number"
            className="w-28 text-right"
            disabled={true}
          />
        </div>
      ),
    },
    ...(isOvertimeSheet
      ? [
        {
          key: "overtime_amount",
          header: t('uiLabel.OT Amount'),
          headerClass: "text-right w-45",
          cellClass: "text-right",
          render: (row: UpdateRow) => (
            <div className="flex flex-col items-end">
              <InputElement
                id={`overtime_amount_${row.id}`}
                name={`overtime_amount_${row.id}`}
                value={row.overtime_amount}
                onChange={(e) => handleInputChange(row.id, "overtime_amount", e.target.value)}
                type="number"
                className="w-28 text-right"
              />
              <span className="mt-1 text-xs text-slate-500">{t('hrmSalaryForm.otHr', { hours: formatOtHours(row.overtime_minutes || 0) })}</span>
            </div>
          ),
        },
      ]
      : [
        {
          key: "others_allowance",
          header: t('hrmSalaryForm.allowance'),
          headerClass: "text-right w-45",
          cellClass: "text-right",
          render: (row: UpdateRow) => (
            <div className="flex justify-end">
              <InputElement
                id={`others_allowance_${row.id}`}
                name={`others_allowance_${row.id}`}
                value={proratedOtherAllowance(row)}
                onChange={() => undefined}
                type="number"
                className="w-28 text-right"
                disabled={true}
              />
            </div>
          ),
        },
      ]),
    {
      key: "gross_salary",
      header: t('uiLabel.Gross'),
      headerClass: "text-right w-45",
      cellClass: "text-right",
      render: (row: UpdateRow) => thousandSeparator(calculateGross(row)),
    },
    {
      key: "loan_deduction",
      header: t('reportLabel.Loan'),
      headerClass: "text-right w-45",
      cellClass: "text-right",
      render: (row: UpdateRow) => (
        <div className="flex justify-end">
          <InputElement
            id={`loan_deduction_${row.id}`}
            name={`loan_deduction_${row.id}`}
            value={row.loan_deduction}
            onChange={(e) => handleInputChange(row.id, "loan_deduction", e.target.value)}
            type="number"
            className="w-28 text-right"
          />
        </div>
      ),
    },
    {
      key: "attendance_deduction_amount",
      header: t('hrmSalaryForm.attDed'),
      headerClass: "text-right w-45",
      cellClass: "text-right",
      render: (row: UpdateRow) => (
        <span title={t('hrmSalaryForm.attDedTitleShort', { absent: row.attendance_absent_days || 0, unpaid: row.attendance_unpaid_leave_days || 0, half: row.attendance_half_days || 0, late: row.attendance_late_deduction_days || 0, early: row.attendance_early_out_deduction_days || 0 })}>
          {isDailyLabour(row.employment_type || getHistory(row.history).employment_type) ? "-" : thousandSeparator(Number(row.attendance_deduction_amount || 0))}
        </span>
      ),
    },
    {
      key: "net_salary",
      header: t('uiLabel.Net Salary'),
      headerClass: "text-right w-45",
      cellClass: "text-right font-semibold",
      render: (row: UpdateRow) => thousandSeparator(calculateNet(row)),
    },
    {
      key: "payment_amount",
      header: t('uiLabel.Paid'),
      headerClass: "text-right w-45",
      cellClass: "text-right",
      render: (row: UpdateRow) => thousandSeparator(Number(row.payment_amount || 0)),
    },
    {
      key: "action",
      header: t('uiLabel.Action'),
      width: "90px",
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: UpdateRow) => (
        <Button
          type="button"
          onClick={() => handleDeleteClick(row)}
          disabled={saveLoading || deleteLoadingId === row.id || Number(row.payment_amount || 0) > 0}
          className="inline-flex items-center justify-center text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
          title={Number(row.payment_amount || 0) > 0 ? t('hrmSalaryForm.paidNoDeleteTitle') : t('hrmSalaryForm.deleteRowTitle')}
        >
          {deleteLoadingId === row.id ? (
            <span className="text-xs">{t('hrmSalaryForm.deleting')}</span>
          ) : (
            <FiTrash2 className="text-lg" />
          )}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Salary Sheet Update')} />

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
        <div>
          {/* <h1 className="text-xl font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
            {t('uiLabel.Salary Sheet Update')}
          </h1> */}
          <p className="text-xl text-slate-600 dark:text-slate-100 font-semibold">
            {sourceRow?.payment_month ? formatPaymentMonth(sourceRow.payment_month) : ""}
          </p>
          <p className="text-xs font-semibold uppercase text-emerald-600 dark:text-emerald-400">
            {isOvertimeSheet ? t('reportLabel.Overtime Salary') : t('reportLabel.Monthly Salary')}
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <div className="min-w-56 flex gap-2">
            <ProjectTagPicker value={projectTag} onChange={setProjectTag} emptyLabel="Project: keep as it is" />
          </div>
          <div className="min-w-64">
            <DropdownCommon
              id="add_employee_id"
              name="add_employee_id"
              value={selectedEmployeeId}
              data={employeeOptions}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className=""
            />
          </div>
          <ButtonLoading
            onClick={handleAddEmployee}
            buttonLoading={addEmployeeLoading}
            disabled={addEmployeeLoading || !selectedEmployeeId}
            label={t('uiLabel.Add Employee')}
            icon={<FiPlus className="mr-1 font-bold" />}
            variant="success"
            className="whitespace-nowrap px-5 py-1"
          />
          <ButtonLoading
            onClick={() =>
              navigate(routes.hrms_salary_sheet_list, {
                state: {
                  yearId: returnYearId,
                },
              })
            }
            label={t('uiLabel.Back')}
            variant="outline"
            className="whitespace-nowrap px-6 py-1"
            icon={<FiArrowLeft className="mr-1" />}
          />
          <ButtonLoading
            onClick={handleUpdate}
            buttonLoading={saveLoading}
            disabled={saveLoading || rows.length === 0}
            label={t('uiLabel.Update Salary')}
            variant="primary"
            className="whitespace-nowrap px-6 py-1"
            icon={<FiCheckSquare />}
          />
        </div>
      </div>
      <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-6">
        <div className={`${CARD} p-3`}>
          <div className="text-xs dark:text-slate-300 text-slate-700">{t('uiLabel.Basic')}</div>
          <div className="font-semibold">{thousandSeparator(totals.basic)}</div>
        </div>
        {isOvertimeSheet ? (
          <div className={`${CARD} p-3`}>
            <div className="text-xs dark:text-slate-300 text-slate-700">{t('uiLabel.OT Amount')}</div>
            <div className="font-semibold">{thousandSeparator(totals.overtime)}</div>
            <div className="text-xs text-slate-500">{t('hrmSalaryForm.otHr', { hours: formatOtHours(totals.overtimeMinutes) })}</div>
          </div>
        ) : (
          <div className={`${CARD} p-3`}>
            <div className="text-xs dark:text-slate-300 text-slate-700">{t('hrmSalaryForm.allowance')}</div>
            <div className="font-semibold">{thousandSeparator(totals.allowance)}</div>
          </div>
        )}
        <div className={`${CARD} p-3`}>
          <div className="text-xs dark:text-slate-300 text-slate-700">{t('uiLabel.Gross')}</div>
          <div className="font-semibold">{thousandSeparator(totals.gross)}</div>
        </div>
        <div className={`${CARD} p-3`}>
          <div className="text-xs dark:text-slate-300 text-slate-700">{t('reportLabel.Loan')}</div>
          <div className="font-semibold">{thousandSeparator(totals.loan)}</div>
        </div>
        <div className={`${CARD} p-3`}>
          <div className="text-xs dark:text-slate-300 text-slate-700">{t('hrmSalaryForm.attDed')}</div>
          <div className="font-semibold">{thousandSeparator(totals.attendance)}</div>
        </div>
        <div className={`${CARD} p-3`}>
          <div className="text-xs dark:text-slate-300 text-slate-700">{t('uiLabel.Net')}</div>
          <div className="font-semibold">{thousandSeparator(totals.net)}</div>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        {salary.loading ? <Loader /> : null}
        <Table
          columns={columns}
          data={rows}
          className=""
          getRowKey={(row) => row.id}
          rowClassName={(row) =>
            draggingRowId === row.id ? " bg-indigo-50 opacity-70 dark:bg-slate-700" : ""
          }
          getRowProps={(row) => ({
            draggable: true,
            onDragStart: (event) => {
              setDraggingRowId(row.id);
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(row.id));
            },
            onDragOver: (event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
            },
            onDrop: (event) => {
              event.preventDefault();
              const draggedId = Number(event.dataTransfer.getData("text/plain"));
              moveRow(draggedId, row.id);
              setDraggingRowId(null);
            },
            onDragEnd: () => setDraggingRowId(null),
          })}
        />
      </div>

      <ConfirmModal
        show={showConfirm}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <>
            {t('hrmSalaryForm.deleteAsk')}
            <span className="block font-bold mt-1">
              {personNameOf(getHistory(selectedDeleteRow?.history)) || t('hrmSalaryForm.thisEmployee')} ?
            </span>
          </>
        }
        loading={deleteLoadingId !== null}
        onCancel={() => {
          setShowConfirm(false);
          setSelectedDeleteRow(null);
        }}
        onConfirm={handleDeleteConfirmed}
        className="bg-danger hover:bg-danger/90"
      />
    </div>
  );
};

export default SalarySheetUpdate;
