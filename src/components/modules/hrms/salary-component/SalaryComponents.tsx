import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch } from 'react-icons/fi';
import StatusIcon from '../../../utils/others/StatusIcon';
import { useTranslation } from 'react-i18next';
import { payHeadName } from '../payHeadName';

import Loader from '../../../../common/Loader';
import ActionButtons from '../../../utils/fields/ActionButton';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ROUTES from '../../../services/appRoutes';
import SearchInput from '../../../utils/fields/SearchInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { fetchSalaryComponents, setSalaryComponentStatus } from './salaryComponentSlice';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';
import { confirmDialog } from '../../../utils/components/confirmDialog';
import httpService from '../../../services/httpService';
import { API_HRMS_SALARY_COMPONENT_DELETE_URL } from '../../../services/apiRoutes';

const typeLabel = (t: any, type?: string) =>
  type === 'deduction'
    ? t('hrmSalaryComp.typeDeduction')
    : type === 'employer_contribution'
      ? t('hrmSalaryComp.typeEmployer')
      : t('hrmSalaryComp.typeEarning');

const calculationLabel = (t: any, row: any) => {
  const type = String(row?.calculation_type || 'fixed');

  if (type === 'percent') {
    return t('hrmSalaryComp.calcPercentOf', {
      percent: row?.default_percent ?? 0,
      base: row?.percent_base === 'gross' ? t('hrmSalaryComp.baseGross') : t('hrmSalaryComp.baseBasic'),
    });
  }

  if (type === 'per_day') return t('hrmSalaryComp.calcPerDayAmount', { amount: Number(row?.default_amount) || 0 });
  if (type === 'formula') return t('hrmSalaryComp.calcFormula');
  if (type === 'system') return t('hrmSalaryComp.calcSystem');

  return t('hrmSalaryComp.calcFixed');
};

const SalaryComponents = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch<any>();
  const componentState = useSelector((state: any) => state.salaryComponent);

  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearchValue] = useState('');
  const [buttonLoading, setButtonLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchSalaryComponents({ search, page, per_page: perPage }));
  }, [dispatch, page, perPage]);

  useEffect(() => {
    const paginated = componentState?.components;

    if (Array.isArray(paginated)) {
      setTableData(paginated);
      setTotalPages(1);
      setCurrentPage(1);
      return;
    }

    setTableData(paginated?.data || []);
    setTotalPages(paginated?.last_page || 1);

    if (paginated?.current_page) {
      setCurrentPage(paginated.current_page);
      setPage(paginated.current_page);
    }
  }, [componentState?.components]);

  const handleSearchButton = async () => {
    setButtonLoading(true);
    try {
      setCurrentPage(1);
      setPage(1);
      await dispatch(fetchSalaryComponents({ search, page: 1, per_page: perPage })).unwrap();
    } finally {
      setButtonLoading(false);
    }
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    setCurrentPage(nextPage);
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextPerPage = Number(e.target.value);
    setPerPage(nextPerPage);
    setPage(1);
    setCurrentPage(1);
  };

  // Delete (owner, 31 Dec 2026): the server deletes a pay head nothing uses,
  // and otherwise answers 422 with where it is used, said here line by line.
  // System pay heads (overtime, loan, attendance deduction, revenue stamp) offer no Delete.
  const handleDelete = async (row: any) => {
    if (!(await confirmDialog(t('hrmSalaryComp.deleteQ', { name: payHeadName(row, i18n.language) })))) return;
    try {
      await httpService.post(`${API_HRMS_SALARY_COMPONENT_DELETE_URL}/${row.id}`);
      toast.success(t('hrmSalaryComp.deleted'));
      await dispatch(fetchSalaryComponents({ search, page: currentPage, per_page: perPage })).unwrap();
    } catch (err: any) {
      const used = err?.response?.data?.data?.used_in;
      if (!used) {
        toast.error(err?.response?.data?.message || t('hrmSalaryComp.deleteFailed'));
        return;
      }
      const names = (n: number, list: string[]) => (list || []).join(', ') + (n > (list || []).length ? ', …' : '');
      const lines = [
        used.is_system ? t('hrmSalaryComp.usedSystem') : '',
        used.structures?.length ? t('hrmSalaryComp.usedStructures', { list: used.structures.join(', ') }) : '',
        used.employees ? t('hrmSalaryComp.usedEmployees', { n: used.employees, names: names(used.employees, used.employee_names) }) : '',
        used.salary_lines ? t('hrmSalaryComp.usedSalarySheets', { n: used.salary_lines }) : '',
        ...(used.other || []).map((o: any) => t('hrmSalaryComp.usedOther', { n: o.rows, table: o.table })),
      ].filter(Boolean);
      toast.error(
        <div className="whitespace-pre-line">
          <div className="font-semibold">{t('hrmSalaryComp.inUse')}</div>
          {lines.map((line: string) => `• ${line}`).join('\n')}
        </div>,
        { autoClose: 12000 },
      );
    }
  };

  const handleToggleStatus = async (row: any) => {
    const nextStatus = Number(row.status) === 1 ? 0 : 1;

    try {
      await dispatch(setSalaryComponentStatus({ id: row.id, status: nextStatus })).unwrap();
      toast.success(nextStatus ? t('hrmSalaryComp.enabled') : t('hrmSalaryComp.disabled'));
      await dispatch(fetchSalaryComponents({ search, page: currentPage, per_page: perPage })).unwrap();
    } catch (err: any) {
      toast.error(err || t('hrmSalaryComp.statusFailed'));
    }
  };

  const columns = [
    {
      key: 'serial_no',
      header: t('hrmSalaryComp.sl'),
      // Short columns fixed narrow; pay head and calculation take the rest (owner, 31 Dec 2026).
      width: 56,
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: t('hrmSalaryComp.payHead'),
      render: (row: any) => (
        <>
          <div className="font-semibold">{payHeadName(row, i18n.language)}</div>
          <div className="text-xs text-gray-600 dark:text-gray-400">
            {row.short_name || row.code}
          </div>
        </>
      ),
    },
    {
      key: 'code',
      header: t('hrmSalaryComp.code'),
      width: 110,
      render: (row: any) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{row.code}</span>
      ),
    },
    {
      key: 'component_type',
      header: t('hrmSalaryComp.type'),
      width: 110,
      render: (row: any) => typeLabel(t, row.component_type),
    },
    {
      key: 'calculation_type',
      header: t('hrmSalaryComp.calculation'),
      render: (row: any) => calculationLabel(t, row),
    },
    {
      key: 'prorate',
      header: t('hrmSalaryComp.prorate'),
      width: 90,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (Number(row.prorate) === 1 ? t('hrmSalaryComp.yes') : '-'),
    },
    {
      key: 'sort_order',
      header: t('hrmSalaryComp.order'),
      width: 70,
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'status',
      header: t('hrmSalaryComp.status'),
      // An icon, not a word, so the column stays narrow; the word is its tooltip
      // and what a screen reader says.
      width: 76,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <StatusIcon on={Number(row.status) === 1} label={Number(row.status) === 1 ? t('hrmSalaryComp.active') : t('hrmSalaryComp.inactive')} />
      ),
    },
    {
      key: 'action',
      header: t('hrmSalaryComp.action'),
      width: rowActionsWidth(2, { toggle: true }),
      headerClass: 'text-center',
      cellClass: 'text-center',
      // The same compact pencil + on/off switch as the Employees list, and Delete.
      render: (row: any) => (
        // One ⋯ list holds Edit, the switch and Delete (owner, 2026-12-27).
        <RowActions>
          <ActionButtons
            row={{ ...row, status: Number(row.status) }}
            showEdit
            handleEdit={() => navigate(`${ROUTES.hrms_salary_component_edit_base}/${row.id}`)}
            showToggle
            handleToggle={() => handleToggleStatus(row)}
          />
          {row.calculation_type !== 'system' && <RowAction kind="delete" onClick={() => handleDelete(row)} />}
        </RowActions>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('hrmSalaryComp.listTitle')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] items-center gap-2 sm:max-w-xl">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <SearchInput search={search} setSearchValue={setSearchValue} className="w-full text-nowrap" />
          </div>
          <ButtonLoading
            onClick={handleSearchButton}
            buttonLoading={buttonLoading}
            label={t('hrmSalaryComp.search')}
            className="shrink-0 whitespace-nowrap"
            icon={<FiSearch size={15} />}
          />
        </div>

        <ButtonLoading
          onClick={() => navigate(ROUTES.hrms_salary_component_create)}
          buttonLoading={false}
          label={t('hrmSalaryComp.newPayHead')}
          className="whitespace-nowrap text-center max-sm:w-full"
          icon={<FiPlus className="text-lg" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {componentState?.isLoading && <Loader />}
        <Table columns={columns} data={tableData} noDataMessage={t('common:hrmEmpty.components')} />
        {totalPages > 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            handlePageChange={handlePageChange}
          />
        )}
      </div>
    </div>
  );
};

export default SalaryComponents;
