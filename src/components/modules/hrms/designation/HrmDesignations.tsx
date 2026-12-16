import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import ROUTES from '../../../services/appRoutes';
import SearchInput from '../../../utils/fields/SearchInput';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import ActionButtons from '../../../utils/fields/ActionButton';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { deleteHrmDesignation, fetchHrmDesignations } from './hrmDesignationSlice';
import { FiSearch, FiEdit2, FiPlus } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../../i18n/useLanguage';
import { displayName } from '../../../../i18n/displayName';

const HrmDesignations = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const k = (key: string) => t(`hrmDesignation.${key}`);
  const dispatch = useDispatch<any>();
  const hrmDesignationState = useSelector((state: any) => state.hrmDesignation);

  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearchValue] = useState('');
  const [buttonLoading, setButtonLoading] = useState(false);
  const [showConfirmId, setShowConfirmId] = useState<number | null>(null);

  useEffect(() => {
    dispatch(fetchHrmDesignations({ search, page, per_page: perPage }));
  }, [dispatch, page, perPage]);


  useEffect(() => {
    const paginated = hrmDesignationState?.designations;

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
  }, [hrmDesignationState?.designations]);

  const handleSearchButton = async () => {
    setButtonLoading(true);
    try {
      setCurrentPage(1);
      setPage(1);
      await dispatch(fetchHrmDesignations({ search, page: 1, per_page: perPage })).unwrap();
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

  const refreshList = async (nextPage = page, nextPerPage = perPage) => {
    await dispatch(fetchHrmDesignations({ search, page: nextPage, per_page: nextPerPage })).unwrap();
  };

  const handleDelete = async (id: number) => {
    try {
      const response = await dispatch(deleteHrmDesignation(id)).unwrap();
      toast.success(response?.message || k('deleted'));
      await refreshList(currentPage, perPage);
    } catch (err: any) {
      toast.error(err || k('deleteFailed'));
    }
  };

  const { code: languageCode } = useLanguage();
  const columns = [
    {
      key: 'serial_no',
      header: k('sl'),
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: k('designation'),
      // The Bangla name on a Bangla screen; English where there is none.
      render: (row: any) => displayName(row, 'name', languageCode),
    },
    {
      key: 'level_name',
      header: k('level'),
      render: (row: any) => <span>{row.level_name || '-'}</span>,
    },
    {
      key: 'post_sequence',
      header: k('sequence'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <span>{row.post_sequence ?? '-'}</span>,
    },
    {
      key: 'description',
      header: k('description'),
      render: (row: any) => <span>{displayName(row, 'description', languageCode) || '-'}</span>,
    },
    {
      key: 'action',
      header: k('action'),
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`${ROUTES.hrms_designation_edit_base}/${row.id}`)}
            title={k('edit')}
            aria-label={k('edit')}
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
      <HelmetTitle title={k('listTitle')} />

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
          onClick={() => navigate(ROUTES.hrms_designation_create)}
          buttonLoading={false}
          label={k('newDesignation')}
          className="whitespace-nowrap text-center max-sm:w-full"
          icon={<FiPlus className="text-lg" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {hrmDesignationState?.isLoading && <Loader />}
        <Table columns={columns} data={tableData} />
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

export default HrmDesignations;

