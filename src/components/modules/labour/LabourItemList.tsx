import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiEdit2, FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi';

import HelmetTitle from '../../utils/others/HelmetTitle';
import SearchInput from '../../utils/fields/SearchInput';
import SelectOption from '../../utils/utils-functions/SelectOption';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import Table from '../../utils/others/Table';
import Pagination from '../../utils/utils-functions/Pagination';
import Loader from '../../../common/Loader';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { hasPermission } from '../../utils/permissionChecker';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import routes from '../../services/appRoutes';
import {
  LabourItem as LabourItemRow,
  labourCategoryDdl,
  labourItemDelete,
  labourItemList,
  labourItemStatus,
  setItemStatus,
} from './labourSetupSlice';

/**
 * Labour items — the list, with the form on its own page.
 *
 * The category filter sits with the other filters rather than in the table:
 * items are read category by category far more often than all at once.
 */
const LabourItemList = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();

  const { items, categoryDdl, loading, saving } = useSelector((state: any) => state.labourSetup);
  const permissions = useSelector((state: any) => state.settings?.data?.permissions) || [];

  const canEdit = hasPermission(permissions, 'labour.item.edit');
  const canDelete = hasPermission(permissions, 'labour.item.delete');

  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | number>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [rowToDelete, setRowToDelete] = useState<LabourItemRow | null>(null);

  useEffect(() => {
    dispatch(labourCategoryDdl());
  }, [dispatch]);

  const load = () => {
    dispatch(
      labourItemList({
        page,
        per_page: perPage,
        q: q || undefined,
        category_id: categoryFilter ? Number(categoryFilter) : undefined,
      }),
    );
  };

  useEffect(load, [dispatch, page, perPage, q, categoryFilter]);

  const totalPages = perPage > 0 ? Math.ceil((items?.total || 0) / perPage) : 0;

  const filterOptions = useMemo(
    () => [{ id: '', name: t('uiLabel.All Categories') }, ...(Array.isArray(categoryDdl) ? categoryDdl : [])],
    [categoryDdl, t],
  );

  const handleDeleteConfirmed = async () => {
    if (!rowToDelete) return;

    const result = await dispatch(labourItemDelete(rowToDelete.id));
    setRowToDelete(null);

    if (labourItemDelete.rejected.match(result)) {
      toast.info(String(result.payload ?? t('stockUi.labour.deleteItemFailed')));
      return;
    }

    toast.success(t('stockUi.labour.itemDeleted'));
    load();
  };

  /** The row moves first, the request follows -- see LabourCategoryList. */
  const handleStatusChange = async (row: LabourItemRow, checked: boolean) => {
    dispatch(setItemStatus({ id: row.id, status: checked ? 1 : 0 }));

    const result = await dispatch(labourItemStatus({ id: row.id, status: checked }));

    if (labourItemStatus.rejected.match(result)) {
      dispatch(setItemStatus({ id: row.id, status: checked ? 0 : 1 }));
      toast.info(String(result.payload ?? t('stockUi.labour.statusChangeFailed')));
    }
  };

  const columns = [
    { key: 'serial_no', header: t('uiLabel.Sl. No.'), headerClass: 'text-center w-24', cellClass: 'text-center' },
    {
      key: 'category_name',
      header: t('uiLabel.Category'),
      render: (row: LabourItemRow) => <div>{row.category_name || '-'}</div>,
    },
    { key: 'name', header: t('uiLabel.Item Name') },
    {
      key: 'description',
      header: t('uiLabel.Description'),
      render: (row: LabourItemRow) => <div>{row.description || '-'}</div>,
    },
    {
      key: 'unit_name',
      header: t('uiLabel.Unit'),
      headerClass: 'text-center w-24',
      cellClass: 'text-center',
      render: (row: LabourItemRow) => <div>{row.unit_name || '-'}</div>,
    },
    {
      key: 'purchase_price',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right w-28',
      cellClass: 'text-right',
      render: (row: LabourItemRow) => <div>{thousandSeparator(Number(row.purchase_price || 0))}</div>,
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      headerClass: 'text-center w-32',
      cellClass: 'text-center',
      render: (row: LabourItemRow) => (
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
      render: (row: LabourItemRow) => (
        <div className="flex items-center justify-center">
          {canEdit ? (
            <Button
              type="button"
              title={t('uiLabel.Edit')}
              onClick={() => navigate(`${routes.labour_item_edit}/${row.id}`)}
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
      <HelmetTitle title={t('uiLabel.Labour Item List')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] flex-wrap items-center gap-2 sm:max-w-2xl">
          <SelectOption
            onChange={(e: any) => {
              setPerPage(Number(e.target.value));
              setPage(1);
            }}
            className="shrink-0"
          />

          <div className="min-w-[min(160px,100%)] flex-1 sm:w-52 sm:flex-none">
            <DropdownCommon
              id="categoryFilter"
              name="categoryFilter"
              value={categoryFilter?.toString()}
              data={filterOptions}
              onChange={(e: any) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className=""
            />
          </div>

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
            onClick={() => navigate(routes.labour_item_create)}
            label={t('uiLabel.New Item')}
            icon={<FiPlus size={18} />}
            className="whitespace-nowrap max-sm:w-full"
          />
        ) : null}
      </div>

      <div className="relative overflow-x-auto">
        {loading ? <Loader /> : null}

        <Table columns={columns} data={items?.rows || []} />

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
              {t('stockUi.labour.itemUsedOnBill')}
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

export default LabourItemList;
