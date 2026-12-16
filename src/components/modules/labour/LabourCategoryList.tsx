import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiEdit2, FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi';

import HelmetTitle from '../../utils/others/HelmetTitle';
import SearchInput from '../../utils/fields/SearchInput';
import SelectOption from '../../utils/utils-functions/SelectOption';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import Table from '../../utils/others/Table';
import Pagination from '../../utils/utils-functions/Pagination';
import Loader from '../../../common/Loader';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { hasPermission } from '../../utils/permissionChecker';
import routes from '../../services/appRoutes';
import {
  LabourCategory as LabourCategoryRow,
  labourCategoryDelete,
  labourCategoryList,
  labourCategoryStatus,
  setCategoryStatus,
} from './labourSetupSlice';

/**
 * Labour categories — the list, with the form on its own page.
 *
 * Same shape as the product Category List it sits beside: filters on the left,
 * New on the right, and the row's own actions at the end.
 */
const LabourCategoryList = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();

  const { categories, loading, saving } = useSelector((state: any) => state.labourSetup);
  const permissions = useSelector((state: any) => state.settings?.data?.permissions) || [];

  const canEdit = hasPermission(permissions, 'labour.category.edit');
  const canDelete = hasPermission(permissions, 'labour.category.delete');

  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [rowToDelete, setRowToDelete] = useState<LabourCategoryRow | null>(null);

  const load = () => {
    dispatch(labourCategoryList({ page, per_page: perPage, q: q || undefined }));
  };

  useEffect(load, [dispatch, page, perPage, q]);

  const totalPages = perPage > 0 ? Math.ceil((categories?.total || 0) / perPage) : 0;

  const handleDeleteConfirmed = async () => {
    if (!rowToDelete) return;

    const result = await dispatch(labourCategoryDelete(rowToDelete.id));
    setRowToDelete(null);

    if (labourCategoryDelete.rejected.match(result)) {
      toast.info(String(result.payload ?? t('stockUi.labour.deleteCategoryFailed')));
      return;
    }

    toast.success(t('stockUi.labour.categoryDeleted'));
    load();
  };

  /**
   * The row moves first, the request follows.
   *
   * A switch that waits for the server before it slides reads as a switch that
   * did not work, so the list is changed at once and put back if the save
   * fails. The dropdown on the item form only offers active categories, so
   * turning one off here takes it out of that list too.
   */
  const handleStatusChange = async (row: LabourCategoryRow, checked: boolean) => {
    dispatch(setCategoryStatus({ id: row.id, status: checked ? 1 : 0 }));

    const result = await dispatch(labourCategoryStatus({ id: row.id, status: checked }));

    if (labourCategoryStatus.rejected.match(result)) {
      dispatch(setCategoryStatus({ id: row.id, status: checked ? 0 : 1 }));
      toast.info(String(result.payload ?? t('stockUi.labour.statusChangeFailed')));
    }
  };

  const columns = [
    { key: 'serial_no', header: t('uiLabel.Sl. No.'), headerClass: 'text-center w-24', cellClass: 'text-center' },
    { key: 'name', header: t('uiLabel.Category Name') },
    {
      key: 'description',
      header: t('uiLabel.Category Description'),
      render: (row: LabourCategoryRow) => <div>{row.description || '-'}</div>,
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      headerClass: 'text-center w-32',
      cellClass: 'text-center',
      render: (row: LabourCategoryRow) => (
        <div className="flex justify-center">
          <ToggleSwitch
            ariaLabel={t('stockUi.labour.nameActive', { name: row.name })}
            checked={Number(row.status) === 1}
            disabled={!canEdit}
            onChange={(checked) => handleStatusChange(row, checked)}
          />
        </div>
      ),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      headerClass: 'text-center w-28',
      cellClass: 'text-center',
      render: (row: LabourCategoryRow) => (
        <div className="flex items-center justify-center">
          {canEdit ? (
            <Button
              type="button"
              title={t('uiLabel.Edit')}
              onClick={() => navigate(`${routes.labour_category_edit}/${row.id}`)}
              className="text-blue-500"
            >
              <FiEdit2 className="cursor-pointer" />
            </Button>
          ) : null}
          {canDelete ? (
            <Button type="button" title={t('uiLabel.Delete')} onClick={() => setRowToDelete(row)} className="text-red-500">
              <FiTrash2 className="cursor-pointer" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Labour Category List')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] flex-wrap items-center gap-2 sm:max-w-2xl">
          <SelectOption
            onChange={(e: any) => {
              setPerPage(Number(e.target.value));
              setPage(1);
            }}
            className="shrink-0"
          />

          <div className="flex min-w-[min(260px,100%)] flex-1 items-center gap-2">
          <div className="min-w-0 flex-1">
            <SearchInput search={search} setSearchValue={setSearch} className="w-full text-nowrap" />
          </div>

          <ButtonLoading
            onClick={() => {
              setQ(search);
              setPage(1);
            }}
            label={t('uiLabel.Search')}
            icon={<FiSearch />}
            className="shrink-0 whitespace-nowrap"
          />
          </div>
        </div>

        {canEdit ? (
          <ButtonLoading
            onClick={() => navigate(routes.labour_category_create)}
            label={t('uiLabel.New Category')}
            icon={<FiPlus size={18} />}
            className="whitespace-nowrap max-sm:w-full"
          />
        ) : null}
      </div>

      <div className="relative overflow-x-auto">
        {loading ? <Loader /> : null}

        <Table columns={columns} data={categories?.rows || []} />

        {totalPages > 1 ? (
          <Pagination currentPage={page} totalPages={totalPages} handlePageChange={setPage} />
        ) : null}
      </div>

      <ConfirmModal
        show={rowToDelete !== null}
        title={t('uiLabel.Confirm Deletion')}
        message={
          <>
            {t('uiLabel.Are you sure you want to delete')}
            <span className="mt-1 block font-bold">{rowToDelete?.name} ?</span>
            <span className="mt-2 block text-sm text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">
              {t('stockUi.labour.categoryHasItems')}
            </span>
          </>
        }
        loading={saving}
        onCancel={() => setRowToDelete(null)}
        onConfirm={handleDeleteConfirmed}
        className="bg-danger hover:bg-danger/90"
      />
    </div>
  );
};

export default LabourCategoryList;
