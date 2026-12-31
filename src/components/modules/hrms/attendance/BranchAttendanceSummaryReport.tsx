import { buttonClass } from '../../../../theme/buttonStyles';
import { branchNameOf } from '../../../../i18n/displayName';
import React, { useEffect, useMemo, useState } from 'react';
import { FiRefreshCcw } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Loader from '../../../../common/Loader';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { fetchMonthlyAttendanceSummary } from './attendanceSlice';
import { Button } from '../../../../pages/UiElements/CustomButtons';

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const commandButtonClass = buttonClass('default', 'min-w-25 px-5 text-sm');
const numberValue = (value: any) => Number(value || 0);
const summaryNumber = (value: any) => {
  const numericValue = numberValue(value);
  return Number.isInteger(numericValue) ? String(numericValue) : numericValue.toFixed(1);
};

const cardTone = (label: string) => {
  const map: Record<string, { bar: string; value: string; dot: string }> = {
    Branches: { bar: 'bg-cyan-500', value: 'text-cyan-600 dark:text-cyan-400', dot: 'bg-cyan-500' },
    Employees: { bar: 'bg-indigo-500', value: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-500' },
    Present: { bar: 'bg-emerald-500', value: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Absent: { bar: 'bg-rose-500', value: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500' },
    Leave: { bar: 'bg-violet-500', value: 'text-violet-600 dark:text-violet-400', dot: 'bg-violet-500' },
    Late: { bar: 'bg-amber-500', value: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
    'Early Out': { bar: 'bg-orange-500', value: 'text-orange-600 dark:text-orange-400', dot: 'bg-orange-500' },
    Deduction: { bar: 'bg-rose-500', value: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500' },
  };
  return map[label] || { bar: 'bg-slate-400', value: 'text-slate-900 dark:text-[rgb(var(--c-text))]', dot: 'bg-slate-400' };
};

const BranchAttendanceSummaryReport = ({ user }: any) => {
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();
  const attendance = useSelector((state: any) => state.attendance);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const summaryRows = Array.isArray(attendance.monthlySummary?.rows) ? attendance.monthlySummary.rows : [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';
  const now = new Date();

  const [filters, setFilters] = useState({
    branch_id: userBranchId,
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
  });

  const monthOptions = monthNames.map((name, index) => ({ id: String(index + 1), name: t(`uiLabel.${name}`) }));
  const yearOptions = Array.from({ length: 5 }, (_, index) => {
    const optionYear = now.getFullYear() - index;
    return { id: String(optionYear), name: String(optionYear) };
  });

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const loadReport = (currentFilters = filters) => {
    dispatch(fetchMonthlyAttendanceSummary(currentFilters));
  };

  useEffect(() => {
    const nextFilters = {
      branch_id: userBranchId,
      month: String(now.getMonth() + 1),
      year: String(now.getFullYear()),
    };

    setFilters((prev) => ({
      ...prev,
      branch_id: prev.branch_id || userBranchId,
    }));
    loadReport(nextFilters);
  }, [dispatch, userBranchId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const branchRows = useMemo(() => {
    const grouped = new Map<string, any>();

    summaryRows.forEach((row: any) => {
      const branchId = String(row.branch_id || filters.branch_id || 'all');
      if (!grouped.has(branchId)) {
        grouped.set(branchId, {
          branch_id: branchId,
          branch_name: row.branch_name || branches.find((branch: any) => String(branch.id) === branchId)?.name || t('uiLabel.All Branches'),
          // Bangla screen, Bangla branch name (owner, 31 Dec 2026).
          branch_name_local: row.branch_name_local || branches.find((branch: any) => String(branch.id) === branchId)?.name_local || null,
          employee_count: 0,
          working_days: 0,
          present_days: 0,
          paid_leave_days: 0,
          unpaid_leave_days: 0,
          absent_days: 0,
          late_count: 0,
          early_out_count: 0,
          half_days: 0,
          payable_days: 0,
          deduction_days: 0,
        });
      }

      const branch = grouped.get(branchId);
      branch.employee_count += 1;
      branch.working_days += numberValue(row.working_days);
      branch.present_days += numberValue(row.present_days);
      branch.paid_leave_days += numberValue(row.paid_leave_days);
      branch.unpaid_leave_days += numberValue(row.unpaid_leave_days);
      branch.absent_days += numberValue(row.absent_days);
      branch.late_count += numberValue(row.late_count);
      branch.early_out_count += numberValue(row.early_out_count);
      branch.half_days += numberValue(row.half_days);
      branch.payable_days += numberValue(row.payable_days);
      branch.deduction_days += numberValue(row.deduction_days);
    });

    return Array.from(grouped.values()).sort((a, b) => String(a.branch_name || '').localeCompare(String(b.branch_name || '')));
  }, [branches, filters.branch_id, summaryRows]);

  const totalRow = useMemo(() => branchRows.reduce((total: any, row: any) => {
    Object.keys(total).forEach((key) => {
      total[key] += numberValue(row[key]);
    });
    return total;
  }, {
    employee_count: 0,
    working_days: 0,
    present_days: 0,
    paid_leave_days: 0,
    unpaid_leave_days: 0,
    absent_days: 0,
    late_count: 0,
    early_out_count: 0,
    half_days: 0,
    payable_days: 0,
    deduction_days: 0,
  }), [branchRows]);

  const cards = [
    { label: 'Branches', text: t('uiLabel.Branches'), value: branchRows.length },
    { label: 'Employees', text: t('attendanceReport.employees'), value: totalRow.employee_count },
    { label: 'Present', text: t('attendanceReport.present'), value: summaryNumber(totalRow.present_days) },
    { label: 'Absent', text: t('attendanceReport.absent'), value: summaryNumber(totalRow.absent_days) },
    { label: 'Leave', text: t('attendanceReport.leave'), value: summaryNumber(totalRow.paid_leave_days + totalRow.unpaid_leave_days) },
    { label: 'Late', text: t('attendanceReport.late'), value: summaryNumber(totalRow.late_count) },
    { label: 'Early Out', text: t('attendanceReport.earlyOut'), value: summaryNumber(totalRow.early_out_count) },
    { label: 'Deduction', text: t('hrmAttReport.deduction'), value: summaryNumber(totalRow.deduction_days) },
  ];

  // Narrow number columns; the branch name takes what is left (owner, 31 Dec 2026).
  const NUM_WIDTH = 90;
  const columns = [
    {
      key: 'serial_no',
      header: t('hrmAttReport.slNo'),
      width: 56,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => index + 1,
    },
    { key: 'branch_name', header: t('uiLabel.Branch/Project'), render: (row: any) => branchNameOf(row) || '-' },
    { key: 'employee_count', header: t('attendanceReport.employees'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.employee_count) },
    { key: 'working_days', header: t('hrmAttReport.working'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.working_days) },
    { key: 'present_days', header: t('attendanceReport.present'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.present_days) },
    { key: 'paid_leave_days', header: t('hrmAttReport.paidLeave'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.paid_leave_days) },
    { key: 'unpaid_leave_days', header: t('hrmAttReport.unpaidLeave'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.unpaid_leave_days) },
    { key: 'absent_days', header: t('attendanceReport.absent'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.absent_days) },
    { key: 'late_count', header: t('attendanceReport.late'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.late_count) },
    { key: 'early_out_count', header: t('attendanceReport.earlyOut'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.early_out_count) },
    { key: 'half_days', header: t('attendanceReport.halfDay'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.half_days) },
    { key: 'payable_days', header: t('uiLabel.Payable'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.payable_days) },
    { key: 'deduction_days', header: t('hrmAttReport.deduction'), width: NUM_WIDTH, headerClass: 'text-center', cellClass: 'text-center', render: (row: any) => summaryNumber(row.deduction_days) },
  ];

  return (
    <div>
      <HelmetTitle title={t('hrmBranchSummary.title')} />
      {attendance.loading && <Loader />}

      <div className="mb-3 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Branch/Project')}</label>
          <BranchDropdown
 name="branch_id"
 defaultValue={userBranchId}
 branchDdl={[{ id: '', name: t('uiLabel.All Branches') }, ...branches]}
 value={filters.branch_id?.toString() ?? ''}
 onChange={handleChange}
 className="w-full font-medium text-sm p-2"
          />
        </div>
        <DropdownCommon id="month" name="month" label={t('uiLabel.Month')} value={filters.month} data={monthOptions} onChange={handleChange} className="font-medium" />
        <DropdownCommon id="year" name="year" label={t('uiLabel.Year')} value={filters.year} data={yearOptions} onChange={handleChange} className="font-medium" />
        <div className="flex items-end">
          <Button type="button" onClick={() => loadReport()} className={`inline-flex items-center justify-center ${commandButtonClass}`}>
            <FiRefreshCcw className="mr-2" />
            {t('uiLabel.Load')}
          </Button>
        </div>
      </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-8">
        {cards.map((card) => {
          const tone = cardTone(card.label);
          return (
            <div key={card.label} className="relative overflow-hidden border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 pl-4">
              <span className={`absolute inset-y-0 left-0 w-1 ${tone.bar}`} />
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300">
                <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
                {card.text}
              </div>
              <div className={`mt-1 text-xl font-bold ${tone.value}`}>{card.value}</div>
            </div>
          );
        })}
      </div>

      <div className="border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
        <Table columns={columns} data={branchRows} />
      </div>
    </div>
  );
};

export default BranchAttendanceSummaryReport;
