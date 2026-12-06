import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import { fetchAreas, deleteArea } from './projectAreaSlice';
import { toast } from 'react-toastify';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { useNavigate } from 'react-router-dom';
import { FiPlus } from 'react-icons/fi';
import ActionButtons from '../../../utils/fields/ActionButton';


const AreaList = () => {
  const dispatch = useDispatch<any>();
  const realEstateArea = useSelector((state) => state.realEstateArea);
  const [tableData, setTableData] = useState<any[]>([]);
  const navigate = useNavigate();
   const [buttonLoading, setButtonLoading] = useState(false);
  const [showConfirmId, setShowConfirmId] = useState<number | null>(null);

  useEffect(() => {
    dispatch(fetchAreas());
  }, []);

  useEffect(() => {
    setTableData(realEstateArea?.areas);
  }, [realEstateArea]);

  const columns = [
    {
      key: 'id',
      header: 'Sl. No',
      headerClass: 'text-center w-20',
      cellClass: 'text-center',
      render: (_row: any, index: number) => <div>{index + 1}</div>,
    },
    {
      key: 'name',
      header: 'Name of areas',
      width: '80px',
    },
    {
      key: 'branch',
      header: 'Branch',
      width: '80px',
      render: (row: any) => <div>
        {row?.branch?.name ? row?.branch?.name : ''}
        {row?.branch?.description ? row?.branch?.description : ''}
      </div>,
    },
    {
      key: 'company',
      header: 'Company',
      width: '80px',
      render: (row: any) => <div>
        {row?.company?.name ? row?.company?.name : ''}
        {row?.company?.description ? row?.company?.description : ''}
      </div>,
    },
    {
      key: 'action',
      header: 'Action',
      width: '90px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div>
          <ActionButtons
            row={row}
            showEdit={true}
            handleEdit={handleAreaEdit}
            showDelete={true}
            handleDelete={handleAreaDelete}
            showConfirmId={showConfirmId}
            setShowConfirmId={setShowConfirmId}
          />
        </div>
      ),
    },

  ];

  const handleAreaEdit = (row: any) => {
    navigate(`/real-estate/area-edit/${row?.id}`);
  };

  const handleAreaDelete = async (id: number) => {
    try {
      const response = await dispatch(deleteArea(id)).unwrap();
      toast.success(response?.message || 'Area deleted successfully');
      dispatch(fetchAreas());
    } catch (error: any) {
      toast.error(error || 'Failed to delete area');
    }
  };

  const handleSelectChange = (page: any) => {
    // setPerPage(page.target.value);
    // setPage(1);
    // setCurrentPage(1);
    // setTotalPages(Math.ceil(branchList.data.total / page.target.value));
  };
  const handleSearchButton = (e: any) => {
    // setButtonLoading(false);
    navigate('/real-estate/add-area'); // Replace with your desired URL
  };
  return (
    <div>
      <HelmetTitle title={'List of Project Locations'} />
      <div className="flex justify-between mb-1">
        <SelectOption
          onChange={handleSelectChange}
        />
        <ButtonLoading
          onClick={handleSearchButton}
          buttonLoading={buttonLoading}
          label="New Location"
          icon={<FiPlus size={18} />}
        />
      </div>
      {realEstateArea.isLoading ? <Loader /> : ''}
      <Table columns={columns} data={tableData || []} noDataMessage="No areas found" />
    </div>
  )
}

export default AreaList
