import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import SearchInput from '../../../utils/fields/SearchInput';
import Table from '../../../utils/others/Table';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import ROUTES from '../../../services/appRoutes';
import { fetchProductUnits } from './unitSlice';
import { FiPlus, FiSearch } from 'react-icons/fi';
import { displayName } from '../../../../i18n/displayName';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

const ProductUnits = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const productUnit = useSelector((state: any) => state.productUnit);

  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearchValue] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [buttonLoading, setButtonLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchProductUnits({ search, page, per_page: perPage }));
  }, [dispatch, search, page, perPage]);

  useEffect(() => {
    if (productUnit?.error) {
      toast.error(productUnit.error);
    }
  }, [productUnit?.error]);





  useEffect(() => {
    const paginated = productUnit?.units;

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
  }, [productUnit?.units]);

  const handleSearchButton = () => {
    setCurrentPage(1);
    setPage(1);
    dispatch(fetchProductUnits({ search, page: 1, per_page: perPage }));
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
    dispatch(fetchProductUnits({ search, page: 1, per_page: nextPerPage }));
  };

  const { code: languageCode } = useLanguage();
  const columns = [
    {
      key: 'serial_no',
      header: t('uiLabel.Sl'),
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: t('uiLabel.Unit Name'),
      // The Bangla name on a Bangla screen; English where there is none.
      render: (row: any) => displayName(row, 'name', languageCode),
    },
    {
      key: 'short_name',
      header: t('uiLabel.Short Name'),
    },
    {
      key: 'description',
      header: t('uiLabel.Description'),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: rowActionsWidth(1),
      render: (row: any) => (
        <RowActions>
          <RowAction kind="edit" onClick={() => navigate(`/product-unit/unit-edit/${row.id}`)} />
        </RowActions>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Unit List')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 [&>:last-child]:ml-auto max-sm:[&>:last-child]:w-full">
        {/* Per page, search and its button stay together on one line. */}
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] items-center gap-2 sm:max-w-xl">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />

          <div className="min-w-0 flex-1">
            <SearchInput
              search={search}
              setSearchValue={setSearchValue}
              className="w-full text-nowrap"
            />
          </div>

          <ButtonLoading
            onClick={handleSearchButton}
            buttonLoading={buttonLoading}
            label={t('uiLabel.Search')}
            icon={<FiSearch className="" />}
            className="whitespace-nowrap"
          />
        </div>

        <ButtonLoading
          onClick={() => navigate(ROUTES.product_unit_create)}
          label={t('uiLabel.New Unit')}
          size="sm"
          className="whitespace-nowrap text-center mr-0"
          icon={<FiPlus className="text-white text-base ml-1 mr-1" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {productUnit?.isLoading && <Loader />}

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

export default ProductUnits;
