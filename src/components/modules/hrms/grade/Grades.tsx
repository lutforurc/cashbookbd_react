import React, { useEffect, useState } from 'react';
import StatusIcon from '../../../utils/others/StatusIcon';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch } from 'react-icons/fi';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import httpService from '../../../services/httpService';
import { API_HRMS_GRADE_DELETE_URL, API_HRMS_GRADE_LIST_URL } from '../../../services/apiRoutes';
import ROUTES from '../../../services/appRoutes';
import SearchInput from '../../../utils/fields/SearchInput';
import ActionButtons from '../../../utils/fields/ActionButton';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

/** The company's grades. One list for every branch; an employee may sit in one or none. */
const Grades = () => {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearchValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [showConfirmId, setShowConfirmId] = useState<number | null>(null);
  const [totals, setTotals] = useState({ grades: 0, employees: 0 });

  const load = async (nextPage = page) => {
    setLoading(true);
    try {
      const res = await httpService.get(API_HRMS_GRADE_LIST_URL, {
        params: { search, page: nextPage, per_page: perPage },
      });
      const paginated = res.data?.data?.data ?? res.data?.data;
      const list = Array.isArray(paginated?.data) ? paginated.data : [];
      setRows(list);
      setTotalPages(paginated?.last_page || 1);
      setTotals({
        grades: Number(paginated?.total ?? list.length),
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
    const res = await httpService.post(`${API_HRMS_GRADE_DELETE_URL}/${id}`);
    if (res.data?.success === false) {
      toast.error(res.data?.message || t('grade.deleteFailed'));
      return;
    }
    toast.success(t('grade.deleted'));
    load(page);
  };

  const columns = [
    { key: 'serial_no', header: t('grade.sl'), headerClass: 'text-center', cellClass: 'text-center' },
    {
      key: 'name',
      header: t('grade.name'),
      render: (row: any) => <span>{(i18n.language !== 'en' && row.name_local) || row.name}</span>,
    },
    {
      key: 'description',
      header: t('grade.description'),
      render: (row: any) => <span>{((i18n.language !== 'en' && row.description_local) || row.description) || '-'}</span>,
    },
    { key: 'structure_name', header: t('grade.structure'), render: (row: any) => <span>{(i18n.language !== 'en' && row.structure_name_local) || row.structure_name || '-'}</span> },
    { key: 'employee_count', header: t('grade.employees'), width: '116px', headerClass: 'text-center', cellClass: 'text-center' },
    {
      key: 'status',
      header: t('grade.status'),
      width: '76px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <StatusIcon on={Number(row.status) === 1} label={Number(row.status) === 1 ? t('grade.active') : t('grade.inactive')} />
      ),
    },
    {
      key: 'action',
      header: t('grade.action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <RowActions>
          <RowAction kind="edit" title={t('grade.edit')} onClick={() => navigate(`${ROUTES.hrms_grade_edit_base}/${row.id}`)} />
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
      <HelmetTitle title={t('grade.listTitle')} />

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
            label={t('grade.search')}
            className="shrink-0 whitespace-nowrap"
            icon={<FiSearch size={15} />}
          />
        </div>

        <ButtonLoading
          onClick={() => navigate(ROUTES.hrms_grade_create)}
          buttonLoading={false}
          label={t('grade.new')}
          className="whitespace-nowrap text-center max-sm:w-full"
          icon={<FiPlus className="text-lg" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {loading && <Loader />}
        <Table
          columns={columns}
          data={rows}
          noDataMessage={t('common:hrmEmpty.grades')}
          footerRows={rows.length ? [[
            { label: `${t('uiLabel.Total')} (${totals.grades})`, colSpan: 4, className: 'text-right font-semibold' },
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

export default Grades;
