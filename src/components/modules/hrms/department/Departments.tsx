import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiEdit2, FiPlus, FiSearch } from 'react-icons/fi';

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

  const load = async (nextPage = page) => {
    setLoading(true);
    try {
      const res = await httpService.get(API_HRMS_DEPARTMENT_LIST_URL, {
        params: { search, page: nextPage, per_page: perPage },
      });
      const paginated = res.data?.data?.data ?? res.data?.data;
      setRows(Array.isArray(paginated?.data) ? paginated.data : []);
      setTotalPages(paginated?.last_page || 1);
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
    { key: 'employee_count', header: t('department.employees'), headerClass: 'text-center', cellClass: 'text-center' },
    {
      key: 'status',
      header: t('department.status'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <span className={Number(row.status) === 1 ? 'text-green-700' : 'text-red-700'}>
          {Number(row.status) === 1 ? t('department.active') : t('department.inactive')}
        </span>
      ),
    },
    {
      key: 'action',
      header: t('department.action'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`${ROUTES.hrms_department_edit_base}/${row.id}`)}
            title={t('department.edit')}
            aria-label={t('department.edit')}
            className={iconButtonQuiet('edit', 'rounded')}
          >
            <FiEdit2 className="text-xl" />
          </button>
          <ActionButtons
            row={row}
            showDelete={true}
            handleDelete={handleDelete}
            showConfirmId={showConfirmId}
            setShowConfirmId={setShowConfirmId}
          />
        </div>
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
        <Table columns={columns} data={rows} />
        {totalPages > 1 && (
          <Pagination currentPage={page} totalPages={totalPages} handlePageChange={setPage} />
        )}
      </div>
    </div>
  );
};

export default Departments;
