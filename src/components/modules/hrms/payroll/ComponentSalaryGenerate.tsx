import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiCheckSquare, FiSearch, FiTrash2 } from 'react-icons/fi';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import MultiSelectDropdown from '../../../utils/utils-functions/MultiSelectDropdown';
import MonthDropdown from '../../../utils/components/MonthDropdown';
import Table from '../../../utils/others/Table';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { fetchEmployeeSettings } from '../employee/employeeSlice';
import { fetchPayrollPreview, generatePayroll } from './payrollSlice';
import { FIXED_DEDUCTION_CODES } from '../salary/salarySheetDocumentData';
import { rl } from '../../../../i18n/reportLabel';
import InputElement from '../../../utils/fields/InputElement';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import { useTranslation } from 'react-i18next';
import { AttendanceGapNotice, useAttendanceGaps } from '../salary/AttendanceGapNotice';

/**
 * Salary Generate, priced by the component engine.
 *
 * ⚠️ THE FIGURES COME FROM THE SERVER. Every amount in this table is what
 * POST /salary/preview answered; the screen only sends adjustments (loan, other
 * deduction, a removed employee) back. Recomputing a figure here would give two
 * formulas again, which is exactly what the component engine exists to end.
 *
 * ⚠️ IT IS ONLY RENDERED ON A BRANCH THAT OPTED IN. SalarySheetGenerate hands
 * over to this only when the branch's payroll_engine flag says 'components';
 * otherwise the old screen runs, unchanged.
 */
interface ComponentSalaryGenerateProps {
  user: any;
  branchId: string | number;
  monthId: string;
  monthText: string;
  salarySheetType: string;
  branchDropdown: any[];
  designationLevels: any[];
  departmentId: string;
  departmentOptions: any[];
  onDepartmentChange: (value: string) => void;
  designationLevelOptions: any[];
  onBranchChange: (value: string | number) => void;
  onMonthChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onSheetTypeChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onLevelsChange: (levels: any[]) => void;
  onGenerated: () => void;
}

interface RowDraft {
  employee_id: number;
  loan_deduction: string;
  others_deduction: string;
  removed: boolean;
}

const ComponentSalaryGenerate: React.FC<ComponentSalaryGenerateProps> = ({
  branchId,
  monthId,
  monthText,
  salarySheetType,
  branchDropdown,
  designationLevels,
  departmentId,
  departmentOptions,
  onDepartmentChange,
  designationLevelOptions,
  onBranchChange,
  onMonthChange,
  onSheetTypeChange,
  onLevelsChange,
  onGenerated,
}) => {
  const { t } = useTranslation();
  const { code: languageCode } = useLanguage();
  const digitsRef = React.useRef<HTMLDivElement>(null);
  // Bangla digits too when the screen is in Bangla.
  useLocalDigits(digitsRef, languageCode !== 'en');
  const dispatch = useDispatch<any>();
  const preview = useSelector((state: any) => state.payroll?.preview) as any;
  const isLoading = useSelector((state: any) => state.payroll?.isLoading) as boolean;

  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});
  const [searchLoading, setSearchLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(fetchEmployeeSettings());
  }, [dispatch]);

  const rows: any[] = preview?.rows || [];

  // Overtime sheets do not dock absence, so only the monthly sheet is checked.
  const gapEmployeeIds = useMemo(
    () => (salarySheetType === 'monthly' ? rows.map((row: any) => Number(row.employee_id)) : []),
    [salarySheetType, rows]
  );
  const { gaps: attendanceGaps, recordedThrough } = useAttendanceGaps(branchId, monthId, gapEmployeeIds);
  const employeeName = (id: number) => rows.find((row: any) => Number(row.employee_id) === id)?.employee_name ?? String(id);

  /**
   * The earning columns, in the order the server priced them.
   *
   * Built from what the rows actually contain rather than from the pay-head
   * master: a pay head nobody on this sheet has should not take a column.
   */
  const earningColumns = useMemo(() => {
    const seen = new Map<string, string>();

    rows.forEach((row: any) => {
      (row.components || []).forEach((line: any) => {
        if (line.component_type === 'earning' && !seen.has(line.component_code)) {
          // The pay head's Bangla name on a Bangla screen, where it has one.
          seen.set(
            line.component_code,
            languageCode !== 'en' && line.component_name_local ? line.component_name_local : line.component_name,
          );
        }
      });
    });

    return Array.from(seen.entries()).map(([code, name]) => ({ code, name }));
  }, [rows, languageCode]);

  /**
   * Deduction heads from the salary revision (a canteen bill, a hostel rent),
   * one column each, built the same way. The heads with a column of their own
   * below (loan, attendance, stamp, other) are left out.
   */
  const deductionColumns = useMemo(() => {
    const seen = new Map<string, string>();

    rows.forEach((row: any) => {
      (row.components || []).forEach((line: any) => {
        if (
          line.component_type === 'deduction' &&
          !FIXED_DEDUCTION_CODES.has(line.component_code) &&
          !seen.has(line.component_code)
        ) {
          seen.set(
            line.component_code,
            languageCode !== 'en' && line.component_name_local ? line.component_name_local : line.component_name,
          );
        }
      });
    });

    return Array.from(seen.entries()).map(([code, name]) => ({ code, name }));
  }, [rows, languageCode]);

  const amountOf = (row: any, code: string) => {
    const line = (row.components || []).find((item: any) => item.component_code === code);

    return Number(line?.amount ?? 0);
  };

  const draftOf = (row: any): RowDraft =>
    drafts[row.employee_id] || {
      employee_id: row.employee_id,
      loan_deduction: String(row.loan_deduction ?? 0),
      others_deduction: String(row.others_deduction ?? 0),
      removed: false,
    };

  const updateDraft = (employeeId: number, patch: Partial<RowDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [employeeId]: { ...(prev[employeeId] || draftOf({ employee_id: employeeId })), ...patch },
    }));
  };

  /**
   * The row as it will be paid: the server's figures with this screen's typed
   * adjustments applied. Totals are shown from here so the footer moves as a
   * loan is edited, but nothing is recalculated that the server priced.
   */
  const payableRows = useMemo(() => {
    return rows
      .filter((row: any) => !draftOf(row).removed)
      .map((row: any) => {
        const draft = draftOf(row);
        const loan = Number(draft.loan_deduction || 0);
        const others = Number(draft.others_deduction || 0);

        const totalDeduction = Number(row.total_deduction || 0)
          - Number(row.loan_deduction || 0)
          - Number(row.others_deduction || 0)
          + loan
          + others;

        return {
          ...row,
          loan_deduction: loan,
          others_deduction: others,
          total_deduction: totalDeduction,
          net: Number(row.gross || 0) - totalDeduction,
        };
      });
  }, [rows, drafts]);

  const totals = useMemo(
    () =>
      payableRows.reduce(
        (acc: any, row: any) => {
          acc.gross += Number(row.gross || 0);
          acc.deduction += Number(row.total_deduction || 0);
          acc.net += Number(row.net || 0);
          acc.attendance_deduction += Number(row.attendance_deduction || 0);
          return acc;
        },
        { gross: 0, deduction: 0, net: 0, attendance_deduction: 0 },
      ),
    [payableRows],
  );

  const handleSearch = async () => {
    if (!monthId) {
      toast.info(t('hrmPayroll.selectMonth'));
      return;
    }

    setSearchLoading(true);
    setDrafts({});

    try {
      await dispatch(
        fetchPayrollPreview({
          branch_id: Number(branchId),
          level_ids: designationLevels.map((level: any) => level.value),
          department_id: departmentId,
          month_id: monthId,
          salary_sheet_type: salarySheetType,
        }),
      ).unwrap();
    } catch (error: any) {
      toast.error(error || t('hrmPayroll.previewFailed'));
    } finally {
      setSearchLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!branchId || !monthId) return;

    const removed = Object.values(drafts)
      .filter((draft) => draft.removed)
      .map((draft) => draft.employee_id);

    const adjustments = Object.values(drafts)
      .filter((draft) => !draft.removed)
      .flatMap((draft) => {
        const changes = [];
        const source = rows.find((row: any) => row.employee_id === draft.employee_id);

        if (source && Number(draft.loan_deduction || 0) !== Number(source.loan_deduction || 0)) {
          changes.push({
            employee_id: draft.employee_id,
            component_code: 'loan_deduction',
            amount: Number(draft.loan_deduction || 0),
          });
        }

        if (source && Number(draft.others_deduction || 0) !== Number(source.others_deduction || 0)) {
          changes.push({
            employee_id: draft.employee_id,
            component_code: 'other_deduction',
            amount: Number(draft.others_deduction || 0),
          });
        }

        return changes;
      });

    setSaveLoading(true);

    try {
      const response = await dispatch(
        generatePayroll({
          branch_id: Number(branchId),
          level_ids: designationLevels.map((level: any) => level.value),
          department_id: departmentId,
          month_id: monthId,
          salary_sheet_type: salarySheetType,
          employee_ids: payableRows.map((row: any) => row.employee_id),
          adjustments,
          excluded_employee_ids: removed,
        }),
      ).unwrap();

      toast.success(response?.message || t('hrmPayroll.generated'));
      setDrafts({});
      onGenerated();
    } catch (error: any) {
      toast.error(error || t('hrmPayroll.generateFailed'));
    } finally {
      setSaveLoading(false);
      setShowConfirm(false);
    }
  };

  const columns = [
    {
      key: 'employee_serial',
      // Every column but the name fixed to what it needs; the name takes the rest (owner, 31 Dec 2026).
      width: 60,
      header: rl('Sl'),
      headerClass: 'text-center w-16',
      cellClass: 'text-center',
      // Rows already come ordered by the serial; SL is just their position.
      render: (_row: any, index: number) => index + 1,
    },
    {
      key: 'employee_name',
      header: rl('Name of Employee'),
      render: (row: any) => (
        <>
          <div className="font-semibold">
            {languageCode !== 'en' && row.employee_name_local ? row.employee_name_local : row.employee_name}
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-400">
            {languageCode !== 'en' && row.designation_name_local ? row.designation_name_local : row.designation_name}
          </div>
        </>
      ),
    },
    {
      key: 'card_no',
      width: 90,
      header: rl('Card No'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => row.card_no || '-',
    },
    {
      key: 'month_days',
      width: 80,
      header: rl('Month Days'),
      headerClass: 'text-right',
      cellClass: 'text-right',
    },
    {
      key: 'payable_days',
      width: 80,
      header: rl('Working Day'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => Number(row.payable_days || 0).toFixed(2).replace(/\.00$/, ''),
    },
    ...earningColumns.map((column) => ({
      key: `earning_${column.code}`,
      width: 110,
      header: column.name,
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => {
        const line = (row.components || []).find(
          (item: any) => item.component_code === column.code,
        );

        return (
          <div>
            <div>{thousandSeparator(amountOf(row, column.code))}</div>
            {line?.calculation_type === 'per_day' ? (
              <div className="text-[11px] font-normal text-slate-400">
                {Number(line?.quantity ?? 0)} {t('uiLabel.days')} ×{' '}
                {thousandSeparator(Number(line?.rate ?? 0))}
              </div>
            ) : null}
            {/* All-or-nothing bonus: say why it was not paid. */}
            {column.code === 'attendance_bonus' && row.attendance_bonus_note ? (
              <div className="text-[11px] font-normal text-red-600 dark:text-red-400" title={row.attendance_bonus_note}>
                {row.attendance_bonus_note}
              </div>
            ) : null}
          </div>
        );
      },
    })),
    {
      key: 'gross',
      width: 110,
      header: rl('Total'),
      headerClass: 'text-right',
      cellClass: 'text-right font-semibold text-green-700 dark:text-green-400',
      render: (row: any) => thousandSeparator(row.gross),
    },
    {
      key: 'loan_deduction',
      width: 110,
      header: rl('Loan Ded.'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div className="w-24">
          <InputElement
            id={`loan_deduction_${row.employee_id}`}
            name={`loan_deduction_${row.employee_id}`}
            inputMode="numeric"
            value={draftOf(row).loan_deduction}
            placeholder="0"
            onChange={(event) =>
              updateDraft(row.employee_id, {
                loan_deduction: event.target.value.replace(/[^\d.]/g, ''),
              })
            }
            className="text-right"
          />
        </div>
      ),
    },
    {
      key: 'attendance_deduction',
      width: 110,
      header: rl('Att. Ded'),
      headerClass: 'text-right',
      cellClass: 'text-right font-semibold text-red-700 dark:text-red-400',
      render: (row: any) =>
        row.is_daily_labour ? '-' : thousandSeparator(row.attendance_deduction),
    },
    {
      key: 'revenue_stamp',
      width: 110,
      header: rl('Revenue Stamp'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(amountOf(row, 'revenue_stamp')),
    },
    ...deductionColumns.map((column) => ({
      key: `deduction_${column.code}`,
      width: 110,
      header: column.name,
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(amountOf(row, column.code)),
    })),
    {
      key: 'others_deduction',
      width: 110,
      header: rl('Other Ded.'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div className="w-24">
          <InputElement
            id={`others_deduction_${row.employee_id}`}
            name={`others_deduction_${row.employee_id}`}
            inputMode="numeric"
            value={draftOf(row).others_deduction}
            placeholder="0"
            onChange={(event) =>
              updateDraft(row.employee_id, {
                others_deduction: event.target.value.replace(/[^\d.]/g, ''),
              })
            }
            className="text-right"
          />
        </div>
      ),
    },
    {
      key: 'net',
      width: 110,
      header: rl('Net Salary'),
      headerClass: 'text-right',
      cellClass: 'text-right font-bold text-green-700 dark:text-green-400',
      render: (row: any) => {
        const draft = draftOf(row);
        const loan = Number(draft.loan_deduction || 0);
        const others = Number(draft.others_deduction || 0);
        const total =
          Number(row.total_deduction || 0)
          - Number(row.loan_deduction || 0)
          - Number(row.others_deduction || 0)
          + loan
          + others;

        return thousandSeparator(Number(row.gross || 0) - total);
      },
    },
    {
      key: 'actions',
      header: rl('Action'),
      // One trash icon: as wide as the heading, not a full share of the table.
      width: 72,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <button
          type="button"
          title={t('hrmPayroll.removeFromSheet', { name: row.employee_name })}
          onClick={() => updateDraft(row.employee_id, { removed: true })}
          className={iconButtonQuiet('danger')}
        >
          <FiTrash2 className="block h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div ref={digitsRef}>
      {/* `@container`: the filters follow the panel's own width, not the
          window's. Wide, they sit on one row with Salary Generate at the end;
          narrower, two to a row; narrow, one under another. */}
      <div className="@container mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="grid grid-cols-1 items-end gap-2 @2xl:grid-cols-2 @6xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto_auto]">
          <div className="min-w-0">
            <BranchDropdown
              defaultValue={branchId?.toString()}
              onChange={(event: any) => onBranchChange(event.target.value === '' ? '' : Number(event.target.value))}
              className="w-full p-2 text-sm font-medium"
              branchDdl={branchDropdown}
            />
          </div>

          <div className="min-w-0">
            <DropdownCommon
              id="department_id"
              name="department_id"
              value={departmentId}
              data={departmentOptions}
              onChange={(event: React.ChangeEvent<HTMLSelectElement>) => onDepartmentChange(event.target.value)}
              className="w-full bg-transparent"
            />
          </div>

          <div className="min-w-0">
            <MultiSelectDropdown
              options={designationLevelOptions}
              value={designationLevels}
              onChange={onLevelsChange}
              className="w-full"
            />
          </div>

          <div className="min-w-0">
            <DropdownCommon
              id="salary_sheet_type"
              name="salary_sheet_type"
              value={salarySheetType}
              data={[
                { id: 'monthly', name: rl('Monthly Salary') },
                { id: 'overtime', name: rl('Overtime Salary') },
              ]}
              onChange={onSheetTypeChange}
              className="w-full bg-transparent"
            />
          </div>

          <div className="min-w-0">
            <MonthDropdown
              id="month_id"
              name="month_id"
              value={monthId}
              className="w-full bg-transparent"
              onChange={onMonthChange}
            />
          </div>

          <ButtonLoading
            onClick={handleSearch}
            buttonLoading={searchLoading}
            disabled={searchLoading}
            label={rl('Search')}
            icon={<FiSearch className="mr-2" />}
            className="w-full whitespace-nowrap p-2 @6xl:w-auto"
          />

          {branchId && rows.length > 0 ? (
            <ButtonLoading
              onClick={() => setShowConfirm(true)}
              buttonLoading={saveLoading}
              label={rl('Salary Generate')}
              className="w-full whitespace-nowrap @6xl:w-auto"
              icon={<FiCheckSquare className="mr-2" />}
            />
          ) : null}
        </div>
      </div>

      {isLoading && <Loader />}

      <AttendanceGapNotice gaps={attendanceGaps} recordedThrough={recordedThrough} nameOf={employeeName} />

      <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        <Table columns={columns} data={payableRows} getRowKey={(row: any) => row.employee_id} />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgb(var(--c-border))] bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <div>
            {rl('Total Employees:')}{' '}
            <span className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
              {payableRows.length}
            </span>
          </div>

          <div className="flex flex-wrap justify-end gap-x-6 gap-y-1">
            <div>
              {rl('Total Salary:')}{' '}
              <span className="font-semibold text-slate-900 dark:text-[rgb(var(--c-text))]">
                {thousandSeparator(totals.gross)}
              </span>
            </div>
            <div>
              {rl('Att. Deduction:')}{' '}
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {thousandSeparator(totals.attendance_deduction)}
              </span>
            </div>
            <div className="font-bold text-emerald-600 dark:text-emerald-400">
              {rl('Net Total:')} {thousandSeparator(totals.net)}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        show={showConfirm}
        title={t('uiLabel.Confirm Salary Generation')}
        message={
          <>
            {t('hrmPayroll.proceedFor')}{' '}
            <span className="mt-1 font-bold">{monthText}</span>
            <span className="mt-2 block text-sm">
              {t('hrmPayroll.willBePaid', { count: payableRows.length })}
            </span>
            {attendanceGaps.length > 0 && (
              <span className="mt-2 block text-sm font-semibold text-amber-700 dark:text-amber-300">
                {t('hrmSalaryForm.gapConfirm', { count: attendanceGaps.length })}
              </span>
            )}
          </>
        }
        loading={saveLoading}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleGenerate}
        className="bg-primary hover:bg-primary/90"
      />
    </div>
  );
};

export default ComponentSalaryGenerate;
