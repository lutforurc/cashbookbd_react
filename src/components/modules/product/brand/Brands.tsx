import { ICON_BUTTON_QUIET } from '../../../../theme/buttonStyles';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiPlus, FiRefreshCcw, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';

import { fetchBrands, updateBrand, deleteBrand } from './brandSlice';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import { Button, ButtonLoading, IconButton } from '../../../../pages/UiElements/CustomButtons';
import { ROW_ICON_CHIP } from '../../quotation/quotationShared';
import SearchInput from '../../../utils/fields/SearchInput';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import InputElement from '../../../utils/fields/InputElement';
import ROUTES from '../../../services/appRoutes';
import { displayName } from '../../../../i18n/displayName';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';

type BrandRow = {
  id: string | number;
  name: string;
  email?: string;
  contacts?: string;
  address?: string;
  serial?: number;
  manufacturer_id?: string; // hashed (if backend provides)
  brand_id?: string;        // optional
  product_id?: string;      // optional
};

const Brands = () => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const brandState = useSelector((state: any) => state.brand);
  const { code: languageCode } = useLanguage();
  const { t } = useTranslation();

  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearchValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [buttonLoading, setButtonLoading] = useState(false);

  const emptyEditForm = { id: '', name: '', email: '', address: '', contacts: '' };
  const [editForm, setEditForm] = useState<any>(emptyEditForm);
  const [editOpen, setEditOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteRow, setDeleteRow] = useState<any>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const openEdit = (row: any) => {
    setEditForm({
      id: row.id,
      name: row.name || '',
      email: row.email || '',
      address: row.address || '',
      contacts: row.contacts || '',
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

  const handleEditSave = async () => {
    if (!editForm.name.trim()) {
      toast.info(t('stockUi.brand.nameRequired'));
      return;
    }
    if (!editForm.address.trim()) {
      toast.info(t('stockUi.brand.addressRequired'));
      return;
    }
    if (!editForm.contacts.trim()) {
      toast.info(t('stockUi.brand.contactRequired'));
      return;
    }

    setEditLoading(true);
    try {
      const res = await dispatch(updateBrand(editForm)).unwrap();
      if (res?.success) {
        toast.success(res?.message || t('stockUi.brand.updatedOk'));
        closeEdit();
        dispatch(fetchBrands({ search, page, per_page: perPage }));
      } else {
        toast.error(res?.message || t('stockUi.brand.updateFailed'));
      }
    } catch (err: any) {
      toast.error(typeof err === 'string' ? err : t('stockUi.brand.updateFailed'));
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRow?.id) return;

    setDeleteLoading(true);
    try {
      const res = await dispatch(deleteBrand(deleteRow.id)).unwrap();
      if (res?.success) {
        toast.success(res?.message || t('stockUi.brand.deletedOk'));
        setDeleteRow(null);
        dispatch(fetchBrands({ search, page, per_page: perPage }));
      } else {
        toast.error(res?.message || t('stockUi.brand.deleteFailed'));
        setDeleteRow(null);
      }
    } catch (err: any) {
      toast.error(typeof err === 'string' ? err : t('stockUi.brand.deleteFailed'));
      setDeleteRow(null);
    } finally {
      setDeleteLoading(false);
    }
  };



  useEffect(() => {
    setTableData(brandState?.brands?.data?.data || []);
  }, [brandState]);


  // load data
  useEffect(() => {
    dispatch(fetchBrands({ search, page, per_page: perPage }));
  }, [search, page, perPage]);

  // show api error
  useEffect(() => {
    if (brandState?.error) {
      toast.error(brandState.error);
    }
  }, [brandState?.error]);



  const handleSearchButton = () => {
    setCurrentPage(1);
    setPage(1);
    dispatch(fetchBrands({ search, page: 1, per_page: perPage }));
  };

  const handlePageChange = (p: number) => {
    setPage(p);
    setCurrentPage(p);
  };


  useEffect(() => {
    
    const paginated = brandState?.brands?.data;

    setTableData(paginated?.data || []);
    setTotalPages(paginated?.last_page || 1);
 
    if (paginated?.current_page) {
      setCurrentPage(paginated.current_page);
      setPage(paginated.current_page);
    }
  }, [brandState?.brands]);


  const columns = [
    {
      key: 'serial_no',
      header: t('uiLabel.Sl'),
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: t('uiLabel.Brand'),
      // The Bangla name on a Bangla screen; English where there is none.
      render: (row: any) => displayName(row, 'name', languageCode),
    },
    {
      key: 'email',
      header: t('uiLabel.Email'),
    },
    {
      key: 'address',
      header: t('uiLabel.Address'),
    },
    {
      key: 'contacts',
      header: t('uiLabel.Contact'),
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

  // 🔥 Per Page Change
  const handleSelectChange = (e) => {
    setPerPage(Number(e.target.value));
    setPage(1);
    setCurrentPage(1);
    dispatch(fetchBrands({ search, page: 1, per_page: Number(e.target.value) }));
  };

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Brand List')} />

      {/* Top Search Panel */}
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
          onClick={() => navigate(ROUTES.brand_create)}
          label={t('uiLabel.New Brand')}
          size="sm"
          className="whitespace-nowrap text-center mr-0"
          icon={<FiPlus className="text-white text-base ml-1 mr-1" />}
        />
      </div>

      <div className="relative overflow-x-auto">
        {brandState.isLoading && <Loader />}

        <Table columns={columns} data={tableData} />

        {totalPages > 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            handlePageChange={handlePageChange}
          />
        )}
      </div>

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl">
            <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-5 py-3">
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Edit Brand')}</h3>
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
              <InputElement id="name" name="name" label={t('uiLabel.Brand Name')} placeholder={t('uiLabel.Brand Name')} value={editForm.name} onChange={handleEditChange} />
              <InputElement id="email" name="email" label={t('uiLabel.Email')} placeholder={t('uiLabel.Email')} value={editForm.email} onChange={handleEditChange} />
              <InputElement id="address" name="address" label={t('uiLabel.Address')} placeholder={t('uiLabel.Address')} value={editForm.address} onChange={handleEditChange} />
              <InputElement id="contacts" name="contacts" label={t('uiLabel.Contact')} placeholder={t('uiLabel.Contact')} value={editForm.contacts} onChange={handleEditChange} />
            </div>

            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <Button
                type="button"
                onClick={closeEdit}
                variant="outline"
                className="px-4 text-sm font-medium"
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
              <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('stockUi.brand.deleteTitle')}</h3>
            </div>

            <div className="px-5 py-4 text-sm text-slate-600 dark:text-[rgb(var(--c-text-muted))]">
              {t('stockUi.productList.deleteProductAsk')}
              <span className="font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]"> {deleteRow.name}</span>?
              <p className="mt-1 text-xs text-slate-400">
                {t('stockUi.brand.deleteNote')}
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-[rgb(var(--c-border))] px-5 py-3">
              <Button
                type="button"
                onClick={() => setDeleteRow(null)}
                variant="outline"
                className="px-4 text-sm font-medium"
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

export default Brands;
