import React, { useEffect, useState } from 'react';
import StatusBadge from '../../../utils/others/StatusBadge';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch } from 'react-icons/fi';

import Loader from '../../../../common/Loader';
import ActionButtons from '../../../utils/fields/ActionButton';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ROUTES from '../../../services/appRoutes';
import SearchInput from '../../../utils/fields/SearchInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { fetchSalaryStructures, setSalaryStructureStatus } from './salaryStructureSlice';
import PayrollEngineSwitch from './PayrollEngineSwitch';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';
import { confirmDialog } from '../../../utils/components/confirmDialog';
import httpService from '../../../services/httpService';
import { API_HRMS_SALARY_STRUCTURE_DELETE_URL } from '../../../services/apiRoutes';

const SalaryStructures = () => {
  const { t, i18n } = useTranslation('common');
  const k = (key: string) => t(`hrmSalaryStruct.${key}`);
  const navigate = useNavigate();
  const dispatch = useDispatch<any>();
  const structureState = useSelector((state: any) => state.salaryStructure);

  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearchValue] = useState('');
  const [buttonLoading, setButtonLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchSalaryStructures({ search, page, per_page: perPage }));
  }, [dispatch, page, perPage]);

  useEffect(() => {
    const paginated = structureState?.structures;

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
  }, [structureState?.structures]);

  const handleSearchButton = async () => {
    setButtonLoading(true);
    try {
      setCurrentPage(1);
      setPage(1);
      await dispatch(fetchSalaryStructures({ search, page: 1, per_page: perPage })).unwrap();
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

  const handleToggleStatus = async (row: any) => {
    const nextStatus = Number(row.status) === 1 ? 0 : 1;

    try {
      await dispatch(setSalaryStructureStatus({ id: row.id, status: nextStatus })).unwrap();
      toast.success(nextStatus ? k('enabled') : k('disabled'));
      await dispatch(fetchSalaryStructures({ search, page: currentPage, per_page: perPage })).unwrap();
    } catch (err: any) {
      toast.error(err || k('statusFailed'));
    }
  };

  // Delete (owner, 31 Dec 2026): the server deletes a structure nothing uses,
  // and otherwise answers 422 with where it is used, said here line by line.
  const handleDelete = async (row: any) => {
    const name = (i18n.language !== 'en' && row.name_local) || row.name;
    if (!(await confirmDialog(t('hrmSalaryStruct.deleteQ', { name })))) return;
    try {
      await httpService.post(`${API_HRMS_SALARY_STRUCTURE_DELETE_URL}/${row.id}`);
      toast.success(k('deleted'));
      await dispatch(fetchSalaryStructures({ search, page: currentPage, per_page: perPage })).unwrap();
    } catch (err: any) {
      const used = err?.response?.data?.data?.used_in;
      if (!used) {
        toast.error(err?.response?.data?.message || k('deleteFailed'));
        return;
      }
      const lines = [
        used.is_default ? t('hrmSalaryStruct.usedDefault') : '',
        used.grades?.length ? t('hrmSalaryStruct.usedGrades', { list: used.grades.join(', ') }) : '',
        used.employees
          ? t('hrmSalaryStruct.usedEmployees', { n: used.employees, names: (used.employee_names || []).join(', ') + (used.employees > (used.employee_names || []).length ? ', …' : '') })
          : '',
        ...(used.other || []).map((o: any) => t('hrmSalaryStruct.usedOther', { n: o.rows, table: o.table })),
      ].filter(Boolean);
      toast.error(
        <div className="whitespace-pre-line">
          <div className="font-semibold">{k('inUse')}</div>
          {lines.map((line: string) => `• ${line}`).join('\n')}
        </div>,
        { autoClose: 12000 },
      );
    }
  };

  const columns = [
    {
      key: 'serial_no',
      header: k('sl'),
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: k('structure'),
      render: (row: any) => (
        <>
          <div className="font-semibold">
            {(i18n.language !== 'en' && row.name_local) || row.name}
            {Number(row.is_default) === 1 ? (
              <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                {k('default')}
              </span>
            ) : null}
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-400">{row.code}</div>
        </>
      ),
    },
    {
      key: 'description',
      header: k('description'),
      render: (row: any) => row.description || '-',
    },
    {
      key: 'component_count',
      header: k('payHeads'),
      headerClass: 'text-right',
      cellClass: 'text-right',
    },
    {
      key: 'status',
      header: k('status'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <StatusBadge tone={Number(row.status) === 1 ? 'success' : 'neutral'}>{Number(row.status) === 1 ? k('active') : k('inactive')}</StatusBadge>
      ),
    },
    {
      key: 'action',
      header: k('action'),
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
            handleEdit={() => navigate(`${ROUTES.hrms_salary_structure_edit_base}/${row.id}`)}
            showToggle
            handleToggle={() => handleToggleStatus(row)}
          />
          <RowAction kind="delete" onClick={() => handleDelete(row)} />
        </RowActions>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={k('listTitle')} />
      <PayrollEngineSwitch />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] items-center gap-2 sm:max-w-xl">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <SearchInput search={search} setSearchValue={setSearchValue} className="w-full text-nowrap" />
          </div>
          <ButtonLoading
            onClick={handleSearchButton}
            buttonLoading={buttonLoading}
            label={k('search')}
            className="shrink-0 whitespace-nowrap"
            icon={<FiSearch size={15} />}
          />
        </div>

        <ButtonLoading
          onClick={() => navigate(ROUTES.hrms_salary_structure_create)}
          buttonLoading={false}
          label={k('newStructure')}
          className="whitespace-nowrap text-center max-sm:w-full"
          icon={<FiPlus className="text-lg" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {structureState?.isLoading && <Loader />}
        <Table columns={columns} data={tableData} noDataMessage={t('common:hrmEmpty.structures')} />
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

export default SalaryStructures;
