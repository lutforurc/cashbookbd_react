import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { useNavigate } from 'react-router-dom';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';

import routes from '../../../services/appRoutes';
import { floorList, flatDelete } from './flatSlice';
import { FiPlus } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ActionButtons from '../../../utils/fields/ActionButton';
import { useTranslation } from 'react-i18next';
import { rowActionsWidth } from '../../../utils/fields/RowActions';

const FloorList = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();

  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const floors = useSelector((state: any) => state.flats);
  const flats = useSelector((state: any) => state.flats);
  const settings = useSelector((state: any) => state.settings);

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [branchId, setBranchId] = useState<string | number>(
    user?.branch_id ?? ''
  );
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [showConfirmId, setShowConfirmId] = useState<number | null>(null);

  /* ---- Initial Load ---- */
  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user?.branch_id);
  }, []);

  /* ---- Branch Dropdown ---- */
  useEffect(() => {
    if (branchDdlData?.protectedData?.data) {
      const baseData = branchDdlData.protectedData.data;

      if (settings?.data?.branch?.branch_types_id === 1) {
        setDropdownData([{ id: '', name: t('uiLabel.All Branches') }, ...baseData]);
      } else {
        setDropdownData(baseData);
      }
    }
  }, [branchDdlData?.protectedData?.data]);

  /* ---- Pagination Count ---- */
  useEffect(() => {
    const total = flats?.flats?.data?.total;
    setTotalPages(total ? Math.ceil(total / perPage) : 0);
  }, [flats?.flats?.data?.total, perPage]);

  /* ---- Fetch List ---- */
  useEffect(() => {
    dispatch(
      floorList({
        page,
        per_page: perPage,
        branch_id: branchId ? Number(branchId) : undefined,
      })
    );
  }, [dispatch, page, perPage, branchId]);

  /* ---- Handlers ---- */
  const handlePageChange = (page: number) => {
    setPage(page);
    setCurrentPage(page);
  };

  const handleSelectChange = (e: any) => {
    const value = Number(e.target.value);
    setPerPage(value);
    setPage(1);
    setCurrentPage(1);
  };

  const handleCreateFloor = () => {
    navigate(routes.real_estate_add_building_floor);
  };

  const handleFloorEdit = (row: any) => {
    navigate(`/real-estate/building/floor-edit/${row?.id}`);
  };

  const handleFloorDelete = async (id: number) => {
    try {
      const response = await dispatch(flatDelete(id)).unwrap();
      toast.success(response?.message || t('moduleUi2.reBFlat.deleted'));
      dispatch(
        floorList({
          page,
          per_page: perPage,
          branch_id: branchId ? Number(branchId) : undefined,
        })
      );
    } catch (error: any) {
      toast.error(error || t('moduleUi2.reBFlat.deleteFailed'));
    }
  };

  /* ---- Table Columns ---- */
  const columns = [
    {
      key: 'serial_no',
      header: t('uiLabel.Sl. No.'),
      headerClass: 'text-center w-20',
      cellClass: 'text-center',
    },
    {
      key: 'floor_no',
      header: t('moduleUi2.reBFlat.floorNo'),
      headerClass: 'text-center w-30',
      cellClass: 'text-center',
      render: (row: any) => <div>{row.floor_no}</div>,
    },
     {
      key: 'flat_name',
      header: t('uiLabel.Flat Name'), 
      render: (row: any) => <div>{row.flat_name}</div>,
    },
    {
      key: 'building',
      header: t('moduleUi2.reBFlat.buildingName'), 
      render: (row: any) => <div>{row.building.name}</div>,
    },
   
    {
      key: 'location',
      header: t('tabLabel.Location'), 
      render: (row: any) => <div>{row.building.project.area.name}</div>,
    },
    {
      key: 'total_units',
      header: t('tabLabel.Units'),
      headerClass: 'text-center w-30',
      cellClass: 'text-center',
      render: (row: any) => <div>{row.total_units ?? '-'}</div>,
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      render: (row: any) => (
        <span className="font-medium">
          {row.status === 1 && t('uiLabel.Active')}
          {row.status === 0 && t('uiLabel.Inactive')}
        </span>
      ),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: rowActionsWidth(2),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div>
          <ActionButtons
            row={row}
            showEdit={true}
            handleEdit={handleFloorEdit}
            showDelete={true}
            handleDelete={handleFloorDelete}
            showConfirmId={showConfirmId}
            setShowConfirmId={setShowConfirmId}
          />
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Floor List')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 max-sm:w-full">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />
          <BranchDropdown
            defaultValue={branchId?.toString()}
            onChange={(e: any) => {
              const value = e.target.value;
              setBranchId(value === '' ? '' : Number(value));
            }}
            className="w-full! sm:w-64! font-medium text-sm p-2"
            branchDdl={dropdownData}
          />
        </div>

        <ButtonLoading
          className="max-sm:w-full"
          onClick={handleCreateFloor}
          label={t('uiLabel.New Floor')}
          icon={<FiPlus size={18} />}
        />
      </div>

      <div className="relative no-scrollbar">
        <div className="relative h-full">
          <Table columns={columns} data={flats?.flats?.data || []} />
        </div>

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

export default FloorList;
