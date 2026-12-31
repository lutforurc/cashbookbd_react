import React, { useEffect, useRef, useState } from "react";
import { localField, personNameOf } from '../../../../i18n/displayName';
import PayslipSmsDialog from './PayslipSmsDialog';
import { API_HRMS_PAY_FILE_URL } from '../../../services/apiRoutes';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { employeeSalaryPaymentFull, fetchSalarySheet } from "../employee/employeeSlice";
import { toast } from "react-toastify";
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { useReactToPrint } from "react-to-print";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import Loader from "../../../../common/Loader";
import Table from "../../../utils/others/Table";
import YearDropdown from "../../../utils/components/YearDropdown";
import { formatPaymentMonth } from "../../../utils/utils-functions/formatDate";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import SalarySheetPrint from "./SalarySheetPrint";
import OvertimeSalarySheetPrint from "./OvertimeSalarySheetPrint";
import SalaryPaymentSelectionModal from "./SalaryPaymentSelectionModal";
import SalarySheetProjectModal from "./SalarySheetProjectModal";
import { salarySheetPrint } from "./salarySlice";
import routes from "../../../services/appRoutes";
import { FiSearch } from "react-icons/fi";
import * as XLSX from "xlsx";
import { Select } from '../../../utils/fields/FormControls';
import { rl } from '../../../../i18n/reportLabel';
import { toLocalMonth } from '../../../../i18n/mapper';
import i18n from '../../../../i18n';
import { useLanguage } from '../../../../i18n/useLanguage';
import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { toSalarySheetDocumentData } from './salarySheetDocumentData';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import { DepartmentSummary, groupByDepartment, hasDepartments } from './departmentGroups';
import { useTranslation } from 'react-i18next';
import YearlySalaryPrintMenu from './YearlySalaryPrintMenu';

const getSalaryHistory = (history?: string | Record<string, any>) => {
  if (!history) return {};
  if (typeof history !== "string") return history;

  try {
    return JSON.parse(history);
  } catch {
    return {};
  }
};

const getSalarySheetType = (rows: any[]) =>
  rows.some((row) => {
    const history = getSalaryHistory(row.history);
    return row.salary_sheet_type === "overtime"
      || row.note === "salary_sheet_type:overtime"
      || history.salary_sheet_type === "overtime";
  }) ? "overtime" : "monthly";

const formatOtHours = (minutes: number | string) => (Number(minutes || 0) / 60).toFixed(2);

const SalarySheet = ({ user }: any) => {
  const { t } = useTranslation();
  const employees = useSelector((state: any) => state.employees);
  const salary = useSelector((state: any) => state.salary);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  // Charging a sheet to a project is for Real Estate only.
  const isRealEstate = Number(settings?.data?.branch?.business_type_id) === 9;
  // Payslip by SMS only where the branch's SMS Service is on (Branch Setup ->
  // SMS Services); off, nothing would be sent, so it is not offered.
  const smsOn = Boolean(settings?.data?.branch?.sms_service);
  const [projectRow, setProjectRow] = useState<any | null>(null);
  // Payslip SMS for this sheet's employees (owner, 30 Dec 2026).
  const [smsRow, setSmsRow] = useState<any>(null);

  const dispatch: any = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();

  // Bangla digits on a Bangla screen, the same rule every report follows: the
  // conversion happens over the rendered text, so nothing parsed back holds a
  // Bangla digit. See useLocalDigits.
  const { code: languageCode } = useLanguage();
  const digitsRef = useRef<HTMLDivElement>(null);
  useLocalDigits(digitsRef, languageCode !== 'en');

  const [perPage, setPerPage] = useState<number>(0);
  // Print the monthly sheet department by department, with a summary page.
  const [groupByDept, setGroupByDept] = useState(false);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const printGrouped = groupByDept && hasDepartments(Array.isArray(tableData) ? tableData : []);
  const [meta, setMeta] = useState<any[]>([]);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? "");
  const [fontSize, setFontSize] = useState<number>(12);
  const [yearId, setYearId] = useState<string>("");
  const [shouldPrint, setShouldPrint] = useState(false);
  const printSalarySheetType = getSalarySheetType(Array.isArray(tableData) ? tableData : []);
  // The branch this sheet is for. A head-office user can pull any branch, so the
  // printed page must be headed with this one rather than the user's own branch.
  const selectedBranch = dropdownData?.find((b: any) => b.id == branchId);

  const printRef = useRef<HTMLDivElement>(null);

  // ✅ Confirm Modal state
  const [loading, setLoading] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSheetRow, setSelectedSheetRow] = useState<any>(null);
  const restoredYearId = location.state?.yearId ? String(location.state.yearId) : "";

  useEffect(() => {
    setMeta(salary?.salarySheet?.meta || []);
    setTableData(salary?.salarySheet?.data);
  }, [salary]);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user?.branch_id);
  }, []);

  useEffect(() => {
    if (restoredYearId) {
      setYearId(restoredYearId);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, navigate, restoredYearId]);

  useEffect(() => {
    if (yearId === "") return;
    dispatch(fetchSalarySheet({ branch_id: branchId, year_id: yearId })).unwrap();
  }, [branchId]);

  useEffect(() => {
    if (branchDdlData?.protectedData?.data) {
      const baseData = branchDdlData.protectedData.data;

      if (settings?.data?.branch?.branch_types_id === 1) {
        setDropdownData([{ id: "", name: t('uiLabel.All Projects') }, ...baseData]);
      } else {
        setDropdownData(baseData);
      }
    }
  }, [branchDdlData?.protectedData?.data]);

  const handleSearchButton = (e: any) => {
    e.preventDefault();
    if (yearId === "") {
      toast.info(t('hrmSalary.selectYear'));
      return;
    }
    dispatch(fetchSalarySheet({ branch_id: branchId, year_id: yearId })).unwrap();
  };

  // The branch's own layout from Settings -> Paper Layout -> Salary Sheet, when
  // one is saved; otherwise the sheet's own paper, exactly as before.
  const [designDoc, setDesignDoc] = useState<{ template: PrintTemplate; docs: { section?: string; data: DocumentData }[] } | null>(null);
  const designDocRef = useRef<HTMLDivElement>(null);
  const printDesignDoc = useReactToPrint({
    contentRef: designDocRef,
    documentTitle: rl("Salary Sheet"),
    onAfterPrint: () => setDesignDoc(null),
  });
  useEffect(() => {
    if (!designDoc) return undefined;
    const timer = setTimeout(() => printDesignDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designDoc]);

  useEffect(() => {
    if (!(shouldPrint && printRef.current && tableData?.length > 0)) return;
    setShouldPrint(false);

    if (printSalarySheetType === "overtime") {
      handlePrintAction();
      return;
    }

    (async () => {
      let layout: any = null;
      try {
        const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/salary_sheet`, {
          params: { branch_id: branchId || settings?.data?.branch?.id },
        });
        layout = response?.data?.data?.data?.layout ?? null;
      } catch {
        layout = null;
      }

      if (!layout) {
        handlePrintAction();
        return;
      }

      const template = normalizeTemplate(layout, 'salary_sheet');
      // The layout's own Print language wins; otherwise the screen's.
      const local = template.language === 'local' || languageCode !== 'en';
      const docOf = (rows: any[]) => ({
        ...toSalarySheetDocumentData({
          rows,
          local,
          branchName: localField(selectedBranch, 'name'),
          vrNo: salary?.salarySheet?.vr_no,
          vrDate: salary?.salarySheet?.vr_date,
        }),
        branch: selectedBranch,
      });
      setDesignDoc({
        template: { ...template, rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
        docs: printGrouped
          ? groupByDepartment(tableData, local).map((g) => ({ section: g.name, data: docOf(g.rows) }))
          : [{ data: docOf(tableData) }],
      });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldPrint, tableData]);

  const branchColumn = {
    key: "branch_name",
    header: rl("Branch Name"),
    render: (row: any) => localField(row.main_trx?.branch, 'name'),
  };

  const openPaymentModal = async (row: any) => {
    if (!yearId) {
      toast.info(t('hrmSalary.selectYear'));
      return;
    }

    try {
      await dispatch(salarySheetPrint(row)).unwrap();
      setSelectedSheetRow(row);
      setShowPaymentModal(true);
    } catch (error: any) {
      console.error("Salary details load error:", error);
      toast.error(typeof error === "string" ? error : error?.message || t('hrmSalary.detailsLoadFailed'));
    }
  };

  const handleActionChange = async (row: any, action: string) => {
    if (action === "payment") {
      await openPaymentModal(row);
      return;
    }

    if (action === "excel") {
      await handleExcelExport(row);
      return;
    }

    if (action === "project") {
      setProjectRow(row);
      return;
    }

    if (action === "sms") {
      setSmsRow(row);
      return;
    }

    if (action === "payfile") {
      await downloadPayFile(row);
      return;
    }

    if (action === "update") {
      navigate(routes.hrms_salary_sheet_update, {
        state: {
          row,
          yearId,
        },
      });
    }
  };

  /**
   * Bank / mobile-wallet upload file (owner, 30 Dec 2026): what is still owed on
   * the sheet, one tab per bank or wallet, plus Cash and No account. Built from
   * hrms/salary/pay-file; nothing is paid from here.
   */
  const downloadPayFile = async (row: any) => {
    try {
      const res = await httpService.post(API_HRMS_PAY_FILE_URL, { mtmId: row?.main_trx?.mtmId });
      const data = res?.data?.data?.data ?? res?.data?.data;
      const groups: any[] = data?.groups ?? [];
      if (groups.length === 0) {
        toast.info(t('hrmPayFile.nothingDue'));
        return;
      }
      const book = XLSX.utils.book_new();
      for (const g of groups) {
        const tab = (g.method === 'cash' ? 'Cash' : g.method === 'missing' ? 'No account' : g.provider || g.method).slice(0, 31);
        const rows = g.rows.map((r: any, i: number) =>
          g.method === 'bank'
            ? { 'SL': i + 1, 'Card No': r.card_no ?? '', 'Account Name': r.account_name, 'Account No': r.account_no ?? '', 'Branch': r.bank_branch ?? '', 'Routing No': r.routing_no ?? '', 'Amount': r.amount }
            : g.method === 'mobile'
              ? { 'SL': i + 1, 'Card No': r.card_no ?? '', 'Name': r.account_name, 'Wallet No': r.account_no ?? '', 'Amount': r.amount }
              : { 'SL': i + 1, 'Card No': r.card_no ?? '', 'Name': r.name, 'Mobile': r.mobile ?? '', 'Amount': r.amount },
        );
        rows.push({ 'SL': '', 'Amount': g.total } as any);
        XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), tab);
      }
      XLSX.writeFile(book, `salary-pay-file-${data?.payment_month ?? ''}.xlsx`);
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmPayFile.failed'));
    }
  };

  const handleExcelExport = async (row: any) => {
    try {
      const response = await dispatch(salarySheetPrint(row)).unwrap();
      const rows = Array.isArray(response?.data) ? response.data : [];

      if (rows.length === 0) {
        toast.info(t('hrmSalary.noExportData'));
        return;
      }

      const exportRows = rows.map((item: any, index: number) => {
        const history = getSalaryHistory(item.history);
        const attendanceDeduction = Number(item.attendance_deduction_amount || 0);
        const isOvertimeSheet = getSalarySheetType(rows) === "overtime";

        const baseRow = {
          SL: item.serial_no || index + 1,
          Employee: personNameOf(history) || item.employee_name || item.name || "",
          Designation: localField(history, 'designation_name') || item.designation_name || "",
          "Month Days": item.month_days || history.month_days || "",
          "Working Days": item.working_days || history.working_days || "",
          "Monthly Basic": history.monthly_basic_salary || item.monthly_basic_salary || "",
          Salary: Number(item.basic_salary || 0),
        };

        return {
          ...baseRow,
          ...(isOvertimeSheet
            ? {
                "OT Hr.": formatOtHours(item.overtime_minutes || history.overtime_minutes || 0),
                "OT Rate": Number(item.ot_rate || history.ot_rate || 0),
                "OT Amount": Number(item.overtime_amount || history.overtime_amount || 0),
              }
            : {
                Mobile: Number(item.others_allowance || 0),
              }),
          Total: Number(item.gross_salary || 0),
          Loan: Number(item.loan_deduction || 0),
          "Att. Ded": attendanceDeduction,
          "Absent Days": Number(item.attendance_absent_days || 0),
          "Unpaid Leave": Number(item.attendance_unpaid_leave_days || 0),
          "Half Days": Number(item.attendance_half_days || 0),
          "Late Count": Number(item.attendance_late_count || 0),
          "Late Ded. Days": Number(item.attendance_late_deduction_days || 0),
          "Early Out Count": Number(item.attendance_early_out_count || 0),
          "Early Out Ded. Days": Number(item.attendance_early_out_deduction_days || 0),
          "Net Salary": Number(item.net_salary || 0),
          Payment: Number(item.payment_amount || 0),
          Due: Number(item.net_salary || 0) - Number(item.payment_amount || 0),
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, getSalarySheetType(rows) === "overtime" ? "Daily Basis Salary" : "Salary Sheet");
      XLSX.writeFile(workbook, `salary-sheet-${row.payment_month || "export"}.xlsx`);
    } catch (error: any) {
      console.error("Excel export error:", error);
      toast.error(typeof error === "string" ? error : error?.message || t('hrmSalary.exportFailed'));
    }
  };

  const columns = [
    {
      key: "serial_no",
      header: rl("Sl. No."),
      headerClass: "text-center",
      cellClass: "text-center",
    },
    ...(!branchId ? [branchColumn] : []),
    {
      key: "payment_month",
      header: rl("Payment Month"),
      render: (row: any) => (
        <span
          className="cursor-pointer font-semibold text-blue-600 hover:underline dark:text-blue-400"
          onClick={() => handlePrint(row)}
          title={t('uiLabel.Click to print salary sheet')}
        >
          {/* "October 2026" -> "অক্টোবর 2026" on a Bangla screen: the English
              spelling is what formatPaymentMonth returns, so it is handed to
              toLocalMonth, which reads a month by name. */}
          {toLocalMonth(formatPaymentMonth(row.payment_month), i18n.language)}
        </span>
      ),
    },
    {
      key: "total_employee",
      width: "90px",
      header: rl("Employees"),
      headerClass: "text-right",
      cellClass: "text-right",
    },
    {
      key: "gross_salary",
      width: "150px",
      header: rl("Gross Salary"),
      headerClass: "text-right",
      cellClass: "text-right font-medium text-slate-700 dark:text-slate-200",
      render: (row: any) => thousandSeparator(row.gross_salary),
    },
    {
      key: "overtime_amount",
      width: "110px",
      header: rl("OT Amount"),
      headerClass: "text-right",
      cellClass: "text-right text-slate-700 dark:text-slate-200",
      render: (row: any) => (Number(row.overtime_amount) ? thousandSeparator(row.overtime_amount) : "-"),
    },
    {
      key: "net_salary",
      width: "120px",
      header: rl("Net Salary"),
      headerClass: "text-right",
      cellClass: "text-right font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]",
      render: (row: any) => thousandSeparator(row.net_salary),
    },
    {
      key: "total_deduction",
      width: "110px",
      header: rl("Loan Ded."),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) => {
        const value = Number(row.total_deduction || 0);
        return value > 0 ? (
          <span className="font-medium text-rose-600 dark:text-rose-400">{thousandSeparator(value)}</span>
        ) : (
          <span className="text-slate-400 dark:text-slate-600">-</span>
        );
      },
    },
    {
      key: "payment_amount",
      width: "160px",
      header: rl("Payment Amount"),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) => {
        const value = Number(row.payment_amount || 0);
        return value > 0 ? (
          <span className="font-medium text-emerald-600 dark:text-emerald-400">{thousandSeparator(value)}</span>
        ) : (
          <span className="text-slate-400 dark:text-slate-600">-</span>
        );
      },
    },
    {
      key: "due",
      width: "110px",
      header: rl("Due"),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) => {
        const due = Number(row.net_salary || 0) - Number(row.payment_amount || 0);
        return due > 0 ? (
          <span className="font-semibold text-rose-600 dark:text-rose-400">{thousandSeparator(due)}</span>
        ) : (
          <span className="text-slate-400 dark:text-slate-600">-</span>
        );
      },
    },
    {
      key: "action",
      header: rl("Action"),
      width: "140px",
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) => {
      const dueAmount = Number(row.net_salary || 0) - Number(row.payment_amount || 0);

        return (
          <>
            {dueAmount === 0 ? (
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">{rl("Paid")}</span>
                {smsOn ? (
                <button
                  type="button"
                  onClick={() => setSmsRow(row)}
                  className="rounded border border-slate-300 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                  title={t('hrmPayslip.title')}
                >
                  SMS
                </button>
                ) : null}
                {isRealEstate ? (
                  <button
                    type="button"
                    onClick={() => setProjectRow(row)}
                    className="rounded border border-slate-300 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Project
                  </button>
                ) : null}
              </span>
            ) : (
              <Select
                defaultValue=""
                onChange={(e) => {
                  const value = e.target.value;
                  e.target.value = "";
                  void handleActionChange(row, value);
                }}
                className={`${FIELD_SELECT} min-w-28 px-2 py-1 text-sm`}
              >
                <option value="">{t('hrmSalary.select')}</option>
                <option value="update">{rl("Update")}</option>
                <option value="excel">{rl("Excel")}</option>
                <option value="payment">{rl("Payment")}</option>
                {smsOn ? <option value="sms">{t('hrmPayslip.menu')}</option> : null}
                <option value="payfile">{t('hrmPayFile.menu')}</option>
                {isRealEstate ? <option value="project">Project</option> : null}
              </Select>
            )}
          </>
        );
      },
    },
  ];

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setPerPage(!isNaN(value) ? value : 0); // cleared box = All
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setFontSize(!isNaN(value) ? value : 10);
  };

  const handlePrintAction = useReactToPrint({
    contentRef: printRef,
    documentTitle: rl("Salary Sheet"),
  });

  const handleOnYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setYearId(e.target.value.toString());
  };

  const handlePrint = async (row: any) => {
    try {
      await dispatch(salarySheetPrint(row)).unwrap();
      setShouldPrint(true);
    } catch (error: any) {
      console.error("Print error:", error);
      toast.error(typeof error === "string" ? error : error?.message || t('hrmSalary.generationFailed'));
    }
  };

  const handleSelectedSalaryPayment = async (paymentRows: Array<{ id: number; pay_amount: number }>) => {
    if (!selectedSheetRow) return;

    if (paymentRows.length === 0) {
      toast.info(t('uiLabel.Please select at least one employee.'));
      return;
    }

    setLoading(true);

    try {
      const response = await dispatch(
        employeeSalaryPaymentFull({
          data: {
            ...selectedSheetRow,
            salary_payment_ids: paymentRows.map((item) => item.id),
            payment_rows: paymentRows,
          },
        })
      ).unwrap();

      toast.success(response?.message || t('hrmSalary.paymentDone'));
      await dispatch(fetchSalarySheet({ branch_id: branchId, year_id: yearId })).unwrap();
      await dispatch(salarySheetPrint(selectedSheetRow)).unwrap();
    } catch (error: any) {
      toast.error(typeof error === "string" ? error : error?.message || t('hrmSalary.paymentFailed'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={digitsRef}>
      <HelmetTitle title={rl("Salary Sheet")} />

      {/* One wrapping row: Branch and Year share the width, Search sits right
          after them, and the print options are a group of their own at the
          right. Nothing is squeezed into a box narrower than its content, so
          on a phone the Year box no longer runs over the checkbox. */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="min-w-[min(180px,100%)] flex-[2]">
            <div className="w-full">
              <BranchDropdown
                defaultValue={branchId?.toString()}
                onChange={(e: any) => {
                  const value = e.target.value;
                  setBranchId(value === "" ? "" : Number(value));
                }}
                className="w-full font-medium text-sm p-2"
                branchDdl={dropdownData}
              />
            </div>
          </div>

          <div className="min-w-[min(140px,100%)] flex-1">
            <YearDropdown
              id="year_id"
              name="year_id"
              value={yearId}
              className="w-full bg-transparent"
              onChange={handleOnYearChange}
            />
          </div>

          <div className="flex">
            <ButtonLoading
              onClick={handleSearchButton}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Search')}
              icon={<FiSearch size={15} />}
              className="whitespace-nowrap"
            />
          </div>

        <YearlySalaryPrintMenu
          sheetList={Array.isArray(employees?.salary) ? employees.salary : []}
          fontSize={fontSize}
          branch={selectedBranch}
        />

        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-1 whitespace-nowrap text-sm">
            <input type="checkbox" checked={groupByDept} onChange={(e) => setGroupByDept(e.target.checked)} />
            {rl('Group by Department')}
          </label>
          <div>
            <PrintRowsInput
 id="perPage"
 name="perPage"
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type="text"
 className="font-medium text-sm w-12!"
            />
          </div>
          <div>
            <PrintFontInput
 id="fontSize"
 name="fontSize"
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type="text"
 className="font-medium text-sm w-12!"
            />
          </div>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        {employees.loading === true ? <Loader /> : ""}

        <Table columns={columns} data={employees?.salary || []} className="" />

        {/* === Hidden Print Component === */}
        <div className="hidden">
          {designDoc ? (
            <div ref={designDocRef}>
              {designDoc.docs.map((doc, index) => (
                <React.Fragment key={index}>
                  {doc.section ? <h3 className="text-center font-bold">{rl('Department')}: {doc.section}</h3> : null}
                  <DocumentPrint template={designDoc.template} data={doc.data} />
                  <div style={{ pageBreakAfter: "always" }} />
                </React.Fragment>
              ))}
              {printGrouped ? <DepartmentSummary groups={groupByDepartment(tableData, languageCode !== 'en')} fontSize={fontSize} /> : null}
            </div>
          ) : null}
          {printSalarySheetType === "overtime" ? (
            <OvertimeSalarySheetPrint
              ref={printRef}
              rows={tableData}
              meta={meta}
              rowsPerPage={perPage}
              fontSize={fontSize}
              branchName={localField(selectedBranch, 'name')}
              printBranch={selectedBranch}
              vr_no={salary?.salarySheet?.vr_no}
              vr_date={salary?.salarySheet?.vr_date}
            />
          ) : printGrouped ? (
            <div ref={printRef}>
              {groupByDepartment(tableData, languageCode !== 'en').map((group) => (
                <React.Fragment key={group.key || 'none'}>
                  <SalarySheetPrint
                    rows={group.rows}
                    meta={meta}
                    rowsPerPage={perPage}
                    fontSize={fontSize}
                    branchName={localField(selectedBranch, 'name')}
                    printBranch={selectedBranch}
                    vr_no={salary?.salarySheet?.vr_no}
                    vr_date={salary?.salarySheet?.vr_date}
                    section={group.name}
                    totalLabel="Department Total"
                  />
                  <div style={{ pageBreakAfter: "always" }} />
                </React.Fragment>
              ))}
              <DepartmentSummary groups={groupByDepartment(tableData, languageCode !== 'en')} fontSize={fontSize} />
            </div>
          ) : (
            <SalarySheetPrint
              ref={printRef}
              rows={tableData}
              meta={meta}
              rowsPerPage={perPage}
              fontSize={fontSize}
              branchName={localField(selectedBranch, 'name')}
              printBranch={selectedBranch}
              vr_no={salary?.salarySheet?.vr_no}
              vr_date={salary?.salarySheet?.vr_date}
            />
          )}
        </div>

        <SalaryPaymentSelectionModal
          open={showPaymentModal}
          loading={loading}
          rows={tableData}
          paymentMonth={selectedSheetRow?.payment_month}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedSheetRow(null);
          }}
          onPrint={() => setShouldPrint(true)}
          onSubmit={handleSelectedSalaryPayment}
        />

        <SalarySheetProjectModal row={projectRow} onClose={() => setProjectRow(null)} />
        {smsRow && <PayslipSmsDialog row={smsRow} onClose={() => setSmsRow(null)} />}
      </div>
    </div>
  );
};

export default SalarySheet;
