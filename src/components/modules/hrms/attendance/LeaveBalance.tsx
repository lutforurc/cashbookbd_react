import { buttonClass } from '../../../../theme/buttonStyles';
import { employeeNameOf } from '../../../../i18n/displayName';
import React, { useEffect, useState } from 'react';
import EarnedLeavePanel from './EarnedLeavePanel';
import { FiRefreshCcw, FiX } from 'react-icons/fi';
import { RiFileExcel2Line } from 'react-icons/ri';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import httpService from '../../../services/httpService';
import { API_ATTENDANCE_LEAVE_BALANCE_URL } from '../../../services/apiRoutes';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import EmployeeDropdownSearch from '../../../utils/utils-functions/EmployeeDropdownSearch';
import { exportExcel } from '../../../utils/utils-functions/exportExcel';
import InputElement from '../../../utils/fields/InputElement';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';

const commandButtonClass = buttonClass('default', 'min-w-25 px-5 text-sm');

/**
 * Leave Balance: per employee per leave type, the year's quota, the paid days
 * taken and what is left -- read from the balances the leave approval keeps.
 */
const LeaveBalance = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const branches = branchDdlData?.protectedData?.data || [];
  const userBranchId = user?.branch_id ? String(user.branch_id) : '';

  const [filters, setFilters] = useState<any>({ year: String(new Date().getFullYear()), branch_id: userBranchId, employee_id: '', employee_name: '' });
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async (current = filters) => {
    setLoading(true);
    try {
      const response = await httpService.get(API_ATTENDANCE_LEAVE_BALANCE_URL, {
        params: { year: current.year, branch_id: current.branch_id || undefined, employee_id: current.employee_id || undefined },
      });
      const list = response?.data?.data?.data?.rows;
      setRows(Array.isArray(list) ? list : []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('leaveBalance.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev: any) => ({ ...prev, [name]: value }));
  };

  const days = (value: any) => Number(value || 0);

  const handleExcel = () => {
    const title = `${t('leaveBalance.title')} ${filters.year}`;
    exportExcel(`leave-balance-${filters.year}`, {
      titleLines: [title],
      headers: [t('uiLabel.Employee'), t('uiLabel.Leave Type'), t('leaveBalance.quota'), t('leaveBalance.taken'), t('uiLabel.Remaining')],
      rows: rows.map((row) => [employeeNameOf(row), row.leave_type_name, days(row.quota), days(row.taken), days(row.remaining)]),
      sheetName: t('leaveBalance.title'),
    });
  };

  const columns = [
    { key: 'employee_name', header: t('uiLabel.Employee'), render: (row: any) => `${row.employee_serial ? `${row.employee_serial} - ` : ''}${employeeNameOf(row) || ''}` },
    { key: 'leave_type_name', header: t('uiLabel.Leave Type') },
    { key: 'quota', header: t('leaveBalance.quota'), render: (row: any) => days(row.quota) },
    { key: 'taken', header: t('leaveBalance.taken'), render: (row: any) => days(row.taken) },
    { key: 'remaining', header: t('uiLabel.Remaining'), render: (row: any) => days(row.remaining) },
  ];

  return (
    <div>
      <HelmetTitle title={t('leaveBalance.title')} />
      {loading && <Loader />}

      {/* Earned leave under the Labour Act, for the year and branch chosen below. */}
      <EarnedLeavePanel year={filters.year} branchId={String(filters.branch_id || '')} onApplied={() => load()} />

      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-3 lg:grid-cols-6">
        <InputElement name="year" type="number" label={t('uiLabel.Year')} value={filters.year} onChange={handleChange} />
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Branch')}</label>
          <BranchDropdown
            name="branch_id"
            branchDdl={[{ id: '', name: t('uiLabel.All Branches') }, ...branches]}
            value={filters.branch_id?.toString() ?? ''}
            onChange={handleChange}
            className="w-full font-medium text-sm p-1.5"
          />
        </div>
        <div className="md:col-span-2">
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Employee')}</label>
          <div className="flex gap-1">
            <div className="flex-1">
              <EmployeeDropdownSearch
                id="leave_balance_employee_id"
                name="employee_id"
                placeholder={t('leaveBalance.allEmployees')}
                value={filters.employee_id ? { value: filters.employee_id, label: filters.employee_name || `#${filters.employee_id}` } : null}
                onSelect={(option: any) =>
                  setFilters((prev: any) => ({ ...prev, employee_id: option?.value || '', employee_name: option?.label || '' }))
                }
              />
            </div>
            {filters.employee_id && (
              <Button
                type="button"
                title={t('leaveBalance.allEmployees')}
                onClick={() => setFilters((prev: any) => ({ ...prev, employee_id: '', employee_name: '' }))}
                className={buttonClass('default', 'px-2')}
              >
                <FiX />
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-end gap-2 lg:col-span-2 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:px-2">
          <Button type="button" onClick={() => load()} className={`inline-flex items-center justify-center ${commandButtonClass}`}>
            <FiRefreshCcw className="mr-2" />
            {t('uiLabel.Load')}
          </Button>
          <ButtonLoading
            label={t('uiLabel.Excel')}
            onClick={handleExcel}
            icon={<RiFileExcel2Line className="h-5 w-5" />}
            disabled={loading || rows.length === 0}
            className="disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </div>

      {/* Paged in the browser: one row per employee and leave type runs long (owner, 31 Dec 2026). */}
      <Table columns={columns} data={rows} perPage={20} perPageOptions={[20, 50, 100]} pagerOnTop />
    </div>
  );
};

export default LeaveBalance;
