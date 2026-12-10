import { ICON_BUTTON_QUIET, buttonClass } from '../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import SelectOption from '../../utils/utils-functions/SelectOption';
import { Button, ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import { ROW_ICON_CHIP } from '../quotation/quotationShared';
import Pagination from '../../utils/utils-functions/Pagination';
import Loader from '../../../common/Loader';
import { FiEdit2, FiPlus, FiRefreshCcw, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import SearchInput from '../../utils/fields/SearchInput';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { deletePackSize, getPackSize, storePackSize } from './packSizeSlice';
import Table from '../../utils/others/Table';
import InputElement from '../../utils/fields/InputElement';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';

const emptyEditForm = { id: '', pack_size_name: '', description: '' };

/**
 * Pack Size list -- 12Kg, 35Kg: how a cylinder is sold. Product Group's own
 * shape: list, and a new one made from the same screen through the modal
 * Edit uses, with an empty form; apiStorePackSize upserts on whether `id`
 * is set. The table (product_pack_size) predates this screen and is
 * company-wide, so there is no branch scoping here.
 */
const PackSize = () => {
  const { t } = useTranslation();
  const packSize = useSelector((state: any) => state.packSize);
  const dispatch = useDispatch<any>();

  const [search, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [editForm, setEditForm] = useState<any>(emptyEditForm);
  const [editOpen, setEditOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteRow, setDeleteRow] = useState<any>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    dispatch(getPackSize({ page, perPage, search }));
  }, [dispatch, page, perPage, search]);

  useEffect(() => {
    const paginated = packSize?.listData;

    setTableData(paginated?.data || []);
    setTotalPages(paginated?.last_page || 1);

    if (paginated?.current_page) {
      setCurrentPage(paginated.current_page);
    }
  }, [packSize?.listData]);

  // Said out loud, the way Brand List says it. A server not yet patched --
  // no product_pack_size table -- answers 500, and without this the screen
  // shows "No data found" as if the list were simply empty.
  useEffect(() => {
    if (packSize?.errors) {
      toast.error(packSize.errors);
    }
  }, [packSize?.errors]);

  const handleSearchButton = () => {
    setButtonLoading(true);

    setCurrentPage(1);
    setPage(1);

    dispatch(getPackSize({ page: 1, perPage, search }));

    setTimeout(() => setButtonLoading(false), 200);
  };

  const handleSelectChange = (e: any) => {
    const newPerPage = Number(e.target.value);

    setPerPage(newPerPage);
    setPage(1);
    setCurrentPage(1);

    dispatch(getPackSize({ page: 1, perPage: newPerPage, search }));
  };

  const handlePageChange = (p: number) => {
    setPage(p);
    setCurrentPage(p);
  };

  const openNew = () => {
    setEditForm(emptyEditForm);
    setEditOpen(true);
  };

  const openEdit = (row: any) => {
    setEditForm({
      id: row.id,
      pack_size_name: row.name || '',
      description: row.description || '',
    });
    setEditOpen(true);
  };

  const closeEdit = () => {
    setEditOpen(false);
    setEditForm(emptyEditForm);
  };

  const handleEditChange = (e: any) => {
    const { name, value } = e.target;
    setEditForm((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleEditSave = () => {
    if (!editForm.pack_size_name.trim()) {
      toast.info(t('adminUi.packSize.nameRequired'));
      return;
    }
    if (!editForm.description.trim()) {
      toast.info(t('adminUi.packSize.descriptionRequired'));
      return;
    }

    setEditLoading(true);
    dispatch(
      storePackSize(editForm, (message: string, success?: boolean) => {
        setEditLoading(false);
        if (success) {
          toast.success(message);
          closeEdit();
          dispatch(getPackSize({ page, perPage, search }));
        } else {
          toast.error(typeof message === 'string' ? message : t('adminUi.packSize.saveFailed'));
        }
      }),
    );
  };

  const handleDeleteConfirm = () => {
    if (!deleteRow?.id) return;

    setDeleteLoading(true);
    dispatch(
      deletePackSize(deleteRow.id, (message: string, success?: boolean) => {
        setDeleteLoading(false);
        if (success) {
          toast.success(message);
          setDeleteRow(null);
          dispatch(getPackSize({ page, perPage, search }));
        } else {
          // e.g. "This pack size has 5 product(s), so it cannot be deleted."
          toast.error(typeof message === 'string' ? message : t('adminUi.packSize.deleteFailed'));
          setDeleteRow(null);
        }
      }),
    );
  };

  const columns = [
    {
      key: 'serial',
      header: t('uiLabel.Sl. No.'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => (currentPage - 1) * perPage + index + 1,
    },
    {
      key: 'name',
      header: t('adminUi.packSize.packSize'),
    },
    {
      key: 'description',
      header: t('uiLabel.Description'),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (data: any) => (
        <div className="flex flex-nowrap items-center justify-center gap-2">
          <IconButton icon={<FiEdit2 className="h-4 w-4" />} tone="warning" className={ROW_ICON_CHIP} title={t('uiLabel.Edit')} onClick={() => openEdit(data)} />
          <IconButton icon={<FiTrash2 className="h-4 w-4" />} tone="danger" className={ROW_ICON_CHIP} title={t('uiLabel.Delete')} onClick={() => setDeleteRow(data)} />
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('adminUi.packSize.packSize')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 [&>:last-child]:ml-auto max-sm:[&>:last-child]:w-full">
        {/* Per page, search and its button stay together on one line. */}
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] items-center gap-2 sm:max-w-xl">
          <SelectOption
            onChange={handleSelectChange}
            className="shrink-0"
          />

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
          onClick={openNew}
          label={t('uiLabel.New Pack Size')}
          size="sm"
          className="whitespace-nowrap text-center mr-0"
          icon={<FiPlus className="text-white text-base ml-1 mr-1" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {packSize?.isLoading === true ? <Loader /> : ''}

        <Table columns={columns} data={tableData} className="" />

        {totalPages > 1 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            handlePageChange={handlePageChange}
          />
        ) : (
          ''
        )}
      </div>

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl">
            <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-3">
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                {editForm.id ? t('uiLabel.Edit Pack Size') : t('uiLabel.New Pack Size')}
              </h3>
              <Button
                type="button"
                onClick={closeEdit}
                className={ICON_BUTTON_QUIET}
                aria-label={t('uiLabel.Close')}
              >
                <FiX />
              </Button>
            </div>

            <div className="space-y-3 p-5">
              <div>
                <InputElement
                  id="pack_size_name"
                  name="pack_size_name"
                  label={t('adminUi.packSize.packSize')}
                  placeholder={t('adminUi.packSize.placeholder')}
                  value={editForm.pack_size_name}
                  onChange={handleEditChange}
                />
              </div>
              <div>
                <InputElement
                  id="description"
                  name="description"
                  label={t('uiLabel.Description')}
                  placeholder={t('uiLabel.Description')}
                  value={editForm.description}
                  onChange={handleEditChange}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <Button
                type="button"
                onClick={closeEdit}
                className={buttonClass('outline', 'px-4 text-sm')}
              >
                {t('uiLabel.Cancel')}
              </Button>
              <ButtonLoading
                type="button"
                onClick={handleEditSave}
                buttonLoading={editLoading}
                disabled={editLoading}
                label={editForm.id ? t('uiLabel.Update') : t('uiLabel.Save')}
                className="px-6"
                icon={<FiRefreshCcw className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>
      )}

      {deleteRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl">
            <div className="flex items-center gap-3 border-b border-[rgb(var(--c-border))] px-5 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-red-500/10 text-red-500">
                <FiTrash2 />
              </span>
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.packSize.deleteTitle')}</h3>
            </div>

            <div className="px-5 py-4 text-sm text-slate-600 dark:text-[rgb(var(--c-text-muted))]">
              <Trans
                i18nKey="adminUi.packSize.deleteConfirm"
                values={{ name: deleteRow.name }}
                components={{ b: <span className="font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" /> }}
              />
              <p className="mt-1 text-xs text-slate-400">
                {t('adminUi.packSize.deleteHint')}
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <Button
                type="button"
                onClick={() => setDeleteRow(null)}
                className={buttonClass('outline', 'px-4 text-sm')}
              >
                {t('uiLabel.Cancel')}
              </Button>
              <ButtonLoading
                type="button"
                onClick={handleDeleteConfirm}
                buttonLoading={deleteLoading}
                disabled={deleteLoading}
                label={t('uiLabel.Delete')}

                icon={<FiTrash2 className="mr-2" />}
                variant="danger"
                className="px-6"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PackSize;
