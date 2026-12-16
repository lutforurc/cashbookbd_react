import { ICON_BUTTON_QUIET, buttonClass } from '../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import SelectOption from '../../utils/utils-functions/SelectOption';
import { Button, ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import { ROW_ICON_CHIP } from '../quotation/quotationShared';
import Pagination from '../../utils/utils-functions/Pagination';
import Loader from '../../../common/Loader';
import { FiBook, FiEdit2, FiPlus, FiRefreshCcw, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import SearchInput from '../../utils/fields/SearchInput';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { deleteCategory, getCategory, storeCategory } from './categorySlice';
import Table from '../../utils/others/Table';
import InputElement from '../../utils/fields/InputElement';
import { toast } from 'react-toastify';
import { useLanguage } from '../../../i18n/useLanguage';
import { Trans, useTranslation } from 'react-i18next';
import BilingualInput from '../../utils/fields/BilingualInput';
import { displayName } from '../../../i18n/displayName';

const emptyEditForm = { id: '', category_name: '', name_local: '', description: '', description_local: '' };

const Category = () => {
  const category = useSelector((state: any) => state.category);
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();

  const [search, setSearchValue] = useState('');
  const [page, setPage] = useState(1);            // ✅ page 0 না, 1 থেকে শুরু
  const [perPage, setPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [editForm, setEditForm] = useState<any>(emptyEditForm);
  const { code: languageCode, localCode, localName } = useLanguage();
  const { t } = useTranslation('common');
  const [editOpen, setEditOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteRow, setDeleteRow] = useState<any>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ✅ API Call (search/page/perPage change হলে)
  useEffect(() => {
    dispatch(getCategory({ page, perPage, search })); // ✅ আপনার thunk যদি per_page চায়, নিচে দেখুন
  }, [dispatch, page, perPage, search]);

  // ✅ API Response আসলে table + pagination set করবেন
  useEffect(() => {
    const paginated = category?.listData; // ✅ আপনার paginator এখানেই

    setTableData(paginated?.data || []);
    setTotalPages(paginated?.last_page || 1);

    if (paginated?.current_page) {
      setCurrentPage(paginated.current_page);
    }
  }, [category?.listData]);

  const handleSearchButton = () => {
    setButtonLoading(true);

    setCurrentPage(1);
    setPage(1);

    // ✅ state async, তাই page: 1 hard করে পাঠান
    dispatch(getCategory({ page: 1, perPage, search }));

    setTimeout(() => setButtonLoading(false), 200);
  };

  const handleSelectChange = (e: any) => {
    const newPerPage = Number(e.target.value);

    setPerPage(newPerPage);
    setPage(1);
    setCurrentPage(1);

    // ✅ perPage change হলে page 1 থেকে fetch
    dispatch(getCategory({ page: 1, perPage: newPerPage, search }));
  };

  const handlePageChange = (p: number) => {
    setPage(p);
    setCurrentPage(p);
  };

  const openEdit = (row: any) => {
    setEditForm({
      id: row.id,
      category_name: row.name || '',
      name_local: row.name_local || '',
      description: row.description || '',
      description_local: row.description_local || '',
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
    if (localCode && !(editForm.name_local || '').trim()) {
      // "Enable Bangla" on: the Bangla name is required too.
      toast.info(t('data.localRequired', { field: t('uiLabel.Category Name'), language: localName }));
      return;
    }
    if (!editForm.category_name.trim()) {
      toast.info(t('adminUi.category.nameRequired'));
      return;
    }
    if (localCode && !(editForm.description_local || '').trim()) {
      toast.info(t('data.localRequired', { field: t('uiLabel.Category Description'), language: localName }));
      return;
    }
    if (!editForm.description.trim()) {
      toast.info(t('adminUi.category.descriptionRequired'));
      return;
    }

    setEditLoading(true);
    dispatch(
      storeCategory(editForm, (message: string, success?: boolean) => {
        setEditLoading(false);
        if (success) {
          toast.success(message);
          closeEdit();
          dispatch(getCategory({ page, perPage, search }));
        } else {
          toast.error(typeof message === 'string' ? message : t('adminUi.category.updateFailed'));
        }
      }),
    );
  };

  const handleDeleteConfirm = () => {
    if (!deleteRow?.id) return;

    setDeleteLoading(true);
    dispatch(
      deleteCategory(deleteRow.id, (message: string, success?: boolean) => {
        setDeleteLoading(false);
        if (success) {
          toast.success(message);
          setDeleteRow(null);
          dispatch(getCategory({ page, perPage, search }));
        } else {
          // e.g. "This category has 5 product(s), so it cannot be deleted."
          toast.error(typeof message === 'string' ? message : t('adminUi.category.deleteFailed'));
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
      header: t('uiLabel.Category Name'),
      // The Bangla name on a Bangla screen; English where there is none.
      render: (row: any) => displayName(row, 'name', languageCode),
    },
    {
      key: 'description',
      header: t('uiLabel.Category Description'),
      render: (row: any) => displayName(row, 'description', languageCode),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (data: any) => (
        <div className="flex flex-nowrap items-center justify-center gap-2">
          <IconButton icon={<FiBook className="h-4 w-4" />} tone="primary" className={ROW_ICON_CHIP} onClick={() => {}} />
          <IconButton icon={<FiEdit2 className="h-4 w-4" />} tone="warning" className={ROW_ICON_CHIP} title={t('uiLabel.Edit')} onClick={() => openEdit(data)} />
          <IconButton icon={<FiTrash2 className="h-4 w-4" />} tone="danger" className={ROW_ICON_CHIP} title={t('uiLabel.Delete')} onClick={() => setDeleteRow(data)} />
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Category List')} />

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
          onClick={() => navigate('/category/create')}
          label={t('uiLabel.New Category')}
          size="sm"
          className="whitespace-nowrap text-center mr-0 max-sm:w-full"
          icon={<FiPlus className="text-white text-base ml-1 mr-1" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {category?.isLoading === true ? <Loader /> : ''}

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
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Edit Category')}</h3>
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
                <BilingualInput
                  name="category_name"
                  kind="name"
                  label={t('uiLabel.Category Name')}
                  placeholder={t('uiLabel.Category Name')}
                  value={editForm.category_name}
                  localValue={editForm.name_local || ''}
                  onChange={handleEditChange}
                  onLocalChange={(value) => setEditForm((prev: any) => ({ ...prev, name_local: value }))}
                />
              </div>
              <div>
                <BilingualInput
                  name="description"
                  kind="description"
                  label={t('uiLabel.Category Description')}
                  placeholder={t('uiLabel.Category Description')}
                  value={editForm.description}
                  localValue={editForm.description_local || ''}
                  onChange={handleEditChange}
                  onLocalChange={(value) => setEditForm((prev: any) => ({ ...prev, description_local: value }))}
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
                label={t('uiLabel.Update')}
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
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.category.deleteTitle')}</h3>
            </div>

            <div className="px-5 py-4 text-sm text-slate-600 dark:text-[rgb(var(--c-text-muted))]">
              <Trans
                i18nKey="adminUi.category.deleteConfirm"
                values={{ name: deleteRow.name }}
                components={{ b: <span className="font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]" /> }}
              />
              <p className="mt-1 text-xs text-slate-400">
                {t('adminUi.category.deleteHint')}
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

export default Category;
