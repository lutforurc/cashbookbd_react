import React, { useEffect, useState } from 'react';
import StatusIcon from '../../../utils/others/StatusIcon';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch } from 'react-icons/fi';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import httpService from '../../../services/httpService';
import { API_HRMS_DEPARTMENT_DELETE_URL, API_HRMS_DEPARTMENT_LIST_URL } from '../../../services/apiRoutes';
import ROUTES from '../../../services/appRoutes';
import SearchInput from '../../../utils/fields/SearchInput';
import ActionButtons from '../../../utils/fields/ActionButton';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

/** The company's departments. One list for every branch; an employee may sit in one or none. */
const Departments = () => {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearchValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [showConfirmId, setShowConfirmId] = useState<number | null>(null);
  // All departments the search matches, not just this page (server sums them).
  const [totals, setTotals] = useState({ departments: 0, employees: 0 });

  const load = async (nextPage = page) => {
    setLoading(true);
    try {
      const res = await httpService.get(API_HRMS_DEPARTMENT_LIST_URL, {
        params: { search, page: nextPage, per_page: perPage },
      });
      const paginated = res.data?.data?.data ?? res.data?.data;
      setRows(Array.isArray(paginated?.data) ? paginated.data : []);
      setTotalPages(paginated?.last_page || 1);
      const list = Array.isArray(paginated?.data) ? paginated.data : [];
      setTotals({
        departments: Number(paginated?.total ?? list.length),
        // Server total covers every page; until an older API sends it, sum what is shown.
        employees: paginated?.total_employees != null
          ? Number(paginated.total_employees)
          : list.reduce((sum: number, row: any) => sum + Number(row.employee_count || 0), 0),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page, perPage]);

  const handleDelete = async (id: number) => {
    const res = await httpService.post(`${API_HRMS_DEPARTMENT_DELETE_URL}/${id}`);
    if (res.data?.success === false) {
      toast.error(res.data?.message || t('department.deleteFailed'));
      return;
    }
    toast.success(t('department.deleted'));
    load(page);
  };

  const columns = [
    { key: 'serial_no', header: t('department.sl'), headerClass: 'text-center', cellClass: 'text-center' },
    {
      key: 'name',
      header: t('department.name'),
      render: (row: any) => <span>{(i18n.language !== 'en' && row.name_local) || row.name}</span>,
    },
    {
      key: 'description',
      header: t('department.description'),
      render: (row: any) => <span>{((i18n.language !== 'en' && row.description_local) || row.description) || '-'}</span>,
    },
    { key: 'head_name', header: t('uiLabel.Department Head') },
    { key: 'employee_count', header: t('department.employees'), width: '116px', headerClass: 'text-center', cellClass: 'text-center' },
    {
      key: 'status',
      header: t('department.status'),
      width: '76px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <StatusIcon on={Number(row.status) === 1} label={Number(row.status) === 1 ? t('department.active') : t('department.inactive')} />
      ),
    },
    {
      key: 'action',
      header: t('department.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <RowActions>
          <RowAction kind="edit" title={t('department.edit')} onClick={() => navigate(`${ROUTES.hrms_department_edit_base}/${row.id}`)} />
          <ActionButtons
            row={row}
            showDelete={true}
            handleDelete={handleDelete}
            showConfirmId={showConfirmId}
            setShowConfirmId={setShowConfirmId}
          />
        </RowActions>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('department.listTitle')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] items-center gap-2 sm:max-w-xl">
          <SelectOption
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setPerPage(Number(e.target.value));
              setPage(1);
            }}
            className="shrink-0"
          />
          <div className="min-w-0 flex-1">
            <SearchInput search={search} setSearchValue={setSearchValue} className="w-full text-nowrap" />
          </div>
          <ButtonLoading
            onClick={() => (page === 1 ? load(1) : setPage(1))}
            buttonLoading={loading}
            label={t('department.search')}
            className="shrink-0 whitespace-nowrap"
            icon={<FiSearch size={15} />}
          />
        </div>

        <ButtonLoading
          onClick={() => navigate(ROUTES.hrms_department_create)}
          buttonLoading={false}
          label={t('department.new')}
          className="whitespace-nowrap text-center max-sm:w-full"
          icon={<FiPlus className="text-lg" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {loading && <Loader />}
        <Table
          columns={columns}
          data={rows}
          noDataMessage={t('common:hrmEmpty.departments')}
          footerRows={rows.length ? [[
            { label: `${t('uiLabel.Total')} (${totals.departments})`, colSpan: 4, className: 'text-right font-semibold' },
            { label: totals.employees, className: 'text-center font-semibold' },
            { label: '', colSpan: 2 },
          ]] : undefined}
        />
        {totalPages > 1 && (
          <Pagination currentPage={page} totalPages={totalPages} handlePageChange={setPage} />
        )}
      </div>
    </div>
  );
};

export default Departments;
