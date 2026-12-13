import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import HelmetTitle from '../../utils/others/HelmetTitle';
import Table from '../../utils/others/Table';
import SelectOption from '../../utils/utils-functions/SelectOption';
import SearchInput from '../../utils/fields/SearchInput';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import Loader from '../../../common/Loader';
import Pagination from '../../utils/utils-functions/Pagination';
import { FiBook, FiEdit2, FiSearch, FiTrash2, FiPlus } from 'react-icons/fi';
import OrderTypes from '../../utils/utils-functions/OrderTypes';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getOrders } from '../orders/ordersSlice';
import RequisitionTypes from '../../utils/utils-functions/RequisitionTypes';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import InputDatePicker from '../../utils/fields/DatePicker';
import { getRequisitions } from './requisitionSlice';
import { formatDate } from '../../utils/utils-functions/formatDate';
import { useNavigate } from 'react-router-dom';

const Requisitions = (user: any) => {
  const navigate = useNavigate();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const requisitionData = useSelector((state) => state.requisition);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const dispatch = useDispatch();
  const [totalPages, setTotalPages] = useState(0);
  const [tableData, setTableData] = useState<any[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearchValue] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [requisitionType, setRequisitionType] = useState('');
  const [branchId, setBranchId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null); // Define state with type
  const [endDate, setEndDate] = useState<Date | null>(null); // Define state with type


  useEffect(() => {
    dispatch(getRequisitions({ page, perPage, search, requisitionType, branchId, startDate, endDate }));
    // setTableData(requisitionData?.data?.data);
  }, []);

  useEffect(() => {
    dispatch(getRequisitions({ page, perPage, search, requisitionType, branchId, startDate, endDate }));
    // setTotalPages(Math.ceil(requisitionData?.total / perPage));
    // setTableData(requisitionData?.data?.data);
  }, [page, perPage, branchId, requisitionType]);

  useEffect(() => {
    if (branchDdlData?.protectedData?.data && branchDdlData?.protectedData?.transactionDate) {
      setDropdownData(branchDdlData?.protectedData?.data);
    }
  }, [branchDdlData?.protectedData?.data]);
  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };

  const handleSearchButton = (e: any) => {
    setCurrentPage(1);
    setPage(1);
    dispatch(getRequisitions({ page, perPage, search, requisitionType, branchId, startDate, endDate }));
    if (requisitionData?.data?.total >= 0) {
      setTotalPages(Math.ceil(requisitionData?.data?.total / perPage));
      setTableData(requisitionData?.data?.data);
    }
  };
  const handleSelectChange = (page: any) => {
    setPerPage(page.target.value);
    setPage(1);
    setCurrentPage(1);
    setTotalPages(Math.ceil(requisitionData?.data?.total / perPage));
    setTableData(requisitionData?.data?.data);
  };
  const handlePageChange = (page: any) => {
    setPerPage(perPage);
    setPage(page);
    setCurrentPage(page);
    setTotalPages(Math.ceil(requisitionData?.data?.last_page));
    setTableData(requisitionData?.data?.data);
  };

  const handleRequisitionChange = (e: any) => {
    setRequisitionType(e.target.value);
  };
  useEffect(() => {
    setTableData(requisitionData?.data?.data);
    setTotalPages(Math.ceil(requisitionData?.data?.last_page));
  }, [requisitionData?.data?.data]);
  const handleStartDate = (e: any) => {
    setStartDate(e);
  };
  const handleEndDate = (e: any) => {
    setEndDate(e);
  };
  const columns = [
    {
      key: 'id',
      header: 'Sl. No.',
      headerClass: 'text-center w-16',
      cellClass: 'text-center w-16',
      render: (_row: any, index: number) => index + 1,
    },

    {
      key: 'req_no',
      headerClass: 'w-40',
      cellClass: 'w-40',
      header: (
        <p>
          <span className="block">Req. No</span>
          <span className="block">Req. Date</span>
        </p>
      ),
      render: (data: any) => (
        <p>
          <span className="block">{data.req_no}</span>
          <span className="block">{formatDate(data.vr_date)}</span>
        </p>
      ),
    },
    {
      key: 'requisition_end_date',
      headerClass: 'w-40',
      cellClass: 'w-40',
      header: (
        <p>
          <span className="block">Req. Std. Date</span>
          <span className="block">Req. End Date</span>
        </p>
      ),
      render: (data: any) => (
        <p>
          <span className="block">{formatDate(data.requisition_start_date)}</span>
          <span className="block">{formatDate(data.requisition_end_date)}</span>
        </p>
      ),
    },


    {
      key: 'notes',
      header: (
        <p>
          <span className="block">Project</span>
          <span className="block">Note</span>
        </p>
      ),
      render: (data: any) => (
        <p>
          <span className="block">{data.project}</span>
          <span className="block">{data.notes}</span>
        </p>
      ),
    },

    {
      key: 'req_total',
      headerClass: 'w-40',
      cellClass: 'w-40',
      header: (
        <div className='text-right'>
          <span className="block">Req. Amount</span>
          <span className="block">Req. App. Amt</span>
        </div>
      ),
      render: (data: any) => (
        <div className="text-right">
          <span className="block">{thousandSeparator(data.req_total)}</span>
          <span className="block">{thousandSeparator(data.approved_total)}</span>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      headerClass: 'text-center w-40',
      cellClass: 'w-40',
      render: (data: any) => (
        <div className="flex justify-center items-center">
          <Button onClick={() => { }} className="text-blue-500">
            <FiBook className="cursor-pointer" />
          </Button>
          <Button onClick={() => { }} className="text-blue-500">
            <FiEdit2 className="cursor-pointer" />
          </Button>
          <Button onClick={() => { }} className="text-red-500">
            <FiTrash2 className="cursor-pointer" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={'Requisition List'} />
      <div className='mb-3'></div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 [&>:last-child]:ml-auto">
        {/* Grouped by kind: the filters share a line, stretching to fill it;
            the search box and its button take the next, with New at the
            right. Each date used to be w-full, a line to itself. */}
        <div className="flex basis-full flex-wrap items-center gap-2">
          <SelectOption
            onChange={handleSelectChange}
            className=""
          />
          <div className="min-w-[min(180px,100%)] flex-1">
            <BranchDropdown
              defaultValue={user?.user?.branch_id}
              onChange={handleBranchChange}
              className="w-full font-medium text-sm p-1.5"
              branchDdl={dropdownData}
            />
          </div>
          <div className='min-w-[min(140px,100%)] flex-1'>
            <InputDatePicker
              onRange={(from, to) => {
                setStartDate(from);
                handleStartDate(from);
                setEndDate(to);
                handleEndDate(to);
              }}
 setCurrentDate={handleStartDate}
 className="font-medium text-sm w-full "
 placeholder="Start Date"
 selectedDate={startDate}
 setSelectedDate={setStartDate}
            />
          </div>
          <div className='min-w-[min(140px,100%)] flex-1'>
            <InputDatePicker
 setCurrentDate={handleEndDate}
 className="font-medium text-sm w-full"
 placeholder="End Date"
 selectedDate={endDate}
 setSelectedDate={setEndDate}

            />
          </div>
          <RequisitionTypes id="requisition_type" onChange={handleRequisitionChange} className="" />
        </div>
        <div className="flex min-w-[min(360px,100%)] flex-1 items-center gap-2">
          <SearchInput
            search={search}
            setSearchValue={setSearchValue}
            className="text-nowrap w-full"
          />
          <ButtonLoading
            onClick={handleSearchButton}
            buttonLoading={buttonLoading}
            label="Search"
            icon={<FiSearch />}
            className="whitespace-nowrap"
          />
        </div>
          <ButtonLoading
            onClick={() => navigate('/requisition/create')}
            buttonLoading={false}
            label="New Requisition"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg mr-2" />}
          />
      </div>

      <div className="relative overflow-x-auto">
        {requisitionData.isLoading == true ? <Loader /> : ''}
        <Table columns={columns} data={tableData} className="" />

        {/* Pagination Controls */}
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
    </div>
  );
};

export default Requisitions;
