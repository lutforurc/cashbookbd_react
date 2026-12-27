import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { projectList, projectDelete } from './projectSlice';
import { toast } from 'react-toastify';
import ActionButtons from '../../../utils/fields/ActionButton';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { useNavigate } from 'react-router-dom';
import { FiPlus } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import { rowActionsWidth } from '../../../utils/fields/RowActions';


const ProjectsList = ({ user }: any) => {
  const { t } = useTranslation();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const realEstateProjects = useSelector((state) => state.realEstateProjects);
  const settings = useSelector((state: any) => state.settings);
  const dispatch = useDispatch<any>();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? "");
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [showConfirmId, setShowConfirmId] = useState<number | null>(null);
  const navigate = useNavigate();



  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user?.branch_id);
  }, []);



  useEffect(() => {
    if (branchDdlData?.protectedData?.data) if (branchDdlData?.protectedData?.data) {
      const baseData = branchDdlData.protectedData.data;
      if (settings?.data?.branch?.branch_types_id === 1) {
        setDropdownData([
          { id: "", name: t('uiLabel.All Projects') },
          ...baseData,
        ]);
      } else {
        setDropdownData(baseData);
      }
    }
  }, [branchDdlData?.protectedData?.data]);


  useEffect(() => {
    const total = realEstateProjects?.projects?.total;
    if (total) {
      setTotalPages(Math.ceil(total / perPage));
    } else {
      setTotalPages(0);
    }
  }, [realEstateProjects?.projects?.total, perPage]);

  useEffect(() => {
    dispatch(
      projectList({
        page,
        per_page: perPage,
        branchId: branchId ? Number(branchId) : undefined,
      })
    );
  }, [dispatch, page, perPage, branchId]);


  const handlePageChange = (page: any) => {
    setPerPage(perPage);
    setPage(page);
    setCurrentPage(page);
    setTotalPages(Math.ceil(realEstateProjects?.projects.total / perPage));
  };

  const handleSelectChange = (page: any) => {
    setPerPage(page.target.value);
    setPage(1);
    setCurrentPage(1);
    setTotalPages(Math.ceil(realEstateProjects?.projects.total / page.target.value));
  };
  const handleSearchButton = (e: any) => { 
    navigate('/real-estate/project-activities'); // Replace with your desired URL
  };
  const columns = [
    {
      key: 'serial_no',
      header: t('uiLabel.Sl. No.'),
      headerClass: 'text-center w-20',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: t('moduleUi2.reBProject.nameOfProject'),
      render: (row: any) => (
        <div>
          {row.name || ''}
        </div>
      ),
    },
    {
      key: 'area',
      header: t('uiLabel.Area'),
      render: (row: any) => (
        <div>
          {row.area_sqft || ''} {t('moduleUi2.reBUnit.sft')}
        </div>
      ),
    },
    {
      key: 'location',
      header: t('tabLabel.Location'),
      render: (row: any) => (
        <div>
          {row.area.name || ''}
        </div>
      ),
    },

    {
      key: 'branch',
      header: t('uiLabel.Branch'),
      render: (row: any) => (
        <div>
          {row.area.branch.name || ''}
        </div>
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
            handleEdit={handleProjectEdit}
            showDelete={true}
            handleDelete={handleProjectDelete}
            showConfirmId={showConfirmId}
            setShowConfirmId={setShowConfirmId}
          />
        </div>
      ),
    },
  ];

  const handleProjectEdit = (row: any) => {
    navigate(`/real-estate/project-edit/${row?.id}`);
  };

  const handleProjectDelete = async (id: number) => {
    try {
      const response = await dispatch(projectDelete(id)).unwrap();
      toast.success(response?.message || t('moduleUi2.reBProject.deleted'));
      dispatch(
        projectList({
          page,
          per_page: perPage,
          branchId: branchId ? Number(branchId) : undefined,
        })
      );
    } catch (error: any) {
      toast.error(error || t('moduleUi2.reBProject.deleteFailed'));
    }
  };

  return (
    <div className=''>
      <HelmetTitle title={t('uiLabel.List of Projects')} />
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 max-sm:w-full">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />
          <BranchDropdown
            defaultValue={branchId?.toString()}
            onChange={(e: any) => {
              const value = e.target.value;
              setBranchId(value === "" ? "" : Number(value));
            }}
            className="w-full! sm:w-64! font-medium text-sm p-2"
            branchDdl={dropdownData}
          />
        </div>
        <ButtonLoading
          className="max-sm:w-full"
          onClick={handleSearchButton}
          // buttonLoading={buttonLoading}
          label={t('uiLabel.New Project')}
          icon={<FiPlus size={18} />}
        />
        {/* <link rel="stylesheet" to="/real-estate/project-activities" /> */}
      </div>
      <div className="relative no-scrollbar">
        <div className="relative h-full">
          {realEstateProjects.loading == true ? <Loader /> : ''}
          <Table columns={columns} data={realEstateProjects?.projects?.data || []} className="" />
        </div>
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

export default ProjectsList;
