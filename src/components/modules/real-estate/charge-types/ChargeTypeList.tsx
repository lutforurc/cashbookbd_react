import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import SelectOption from "../../../utils/utils-functions/SelectOption";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import Loader from "../../../../common/Loader";
import Table from "../../../utils/others/Table";
import Pagination from "../../../utils/utils-functions/Pagination";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import { useNavigate } from "react-router-dom";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider"; 
import routes from "../../../services/appRoutes";
import { unitChargeTypeList } from "../units/unitSlice";
import SearchInput from "../../../utils/fields/SearchInput";
import ActionButtons from "../../../utils/fields/ActionButton";
import { FiPlus, FiSearch } from "react-icons/fi";
import { rowActionsWidth } from '../../../utils/fields/RowActions';

const ChargeTypeList = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const buildingUnits = useSelector((state: any) => state.buildingUnits);
  const settings = useSelector((state: any) => state.settings);

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? "");
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState('');
  const [buttonLoading, setButtonLoading] = useState(false);

  /* ---- Initial Load ---- */
  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    setBranchId(user?.branch_id);
  }, []);

  /* ---- Branch Dropdown ---- */
  useEffect(() => {
    if (branchDdlData?.protectedData?.data) {
      const baseData = branchDdlData.protectedData.data;

      if (settings?.data?.branch?.branch_types_id === 1) {
        setDropdownData([{ id: "", name: t('uiLabel.All Branches') }, ...baseData]);
      } else {
        setDropdownData(baseData);
      }
    }
  }, [branchDdlData?.protectedData?.data, settings?.data?.branch?.branch_types_id]);

  /* ---- Fetch List ---- */
  useEffect(() => {
    dispatch(
      unitChargeTypeList({
        page,
        per_page: perPage,
        q: q || undefined,
        branch_id: branchId ? Number(branchId) : undefined,
      }) as any
    );
  }, [dispatch, page, perPage, branchId, q]);

  // unitChargeTypes can be either:
  // 1) paginator object: { data: [], total: number, current_page: number ... }
  // 2) array: []
  const rawChargeTypes = buildingUnits?.unitChargeTypes?.data;



  const isPaginator =
    rawChargeTypes &&
    !Array.isArray(rawChargeTypes) &&
    Array.isArray(rawChargeTypes?.data);

  const listData = useMemo(() => {
    const rows = isPaginator
      ? rawChargeTypes?.data || []
      : Array.isArray(rawChargeTypes)
        ? rawChargeTypes
        : [];

    // ensure serial_no exists (backend adds it, but safety fallback)
    const start = (page - 1) * perPage;
    return rows.map((r: any, idx: number) => ({
      ...r,
      serial_no: r?.serial_no ?? start + idx + 1,
    }));
  }, [rawChargeTypes, isPaginator, page, perPage]);

  /* ---- Pagination Count ---- */
  useEffect(() => {
    if (isPaginator) {
      const total = rawChargeTypes?.total;
      setTotalPages(total ? Math.ceil(total / perPage) : 0);
    } else if (Array.isArray(rawChargeTypes)) {
      const total = rawChargeTypes.length;
      setTotalPages(total ? Math.ceil(total / perPage) : 0);
    } else {
      setTotalPages(0);
    }
  }, [rawChargeTypes, perPage, isPaginator]);

  /* ---- Handlers ---- */
  const handlePageChange = (p: number) => {
    setPage(p);
    setCurrentPage(p);
  };

  const handleSelectChange = (e: any) => {
    const value = Number(e.target.value);
    setPerPage(value);
    setPage(1);
    setCurrentPage(1);
  };

  const handleCreate = () => {
    navigate((routes as any).real_estate_unit_types_create);
  };

  const handleEdit = (id: number) => { 
    navigate(((routes as any).real_estate_edit_unit_charge_type ?? "") + id);
  };

  const handleSearchButton = () => {
    setQ(search);
    setCurrentPage(1);
    setPage(1);
    // dispatch(getUser({ page: 1, perPage,  search })); // Use 'search' instead
};


  /* ---- Table Columns ---- */
  const columns = [
    {
      key: "serial_no",
      header: t('uiLabel.Sl. No.'),
      headerClass: "text-center w-20",
      cellClass: "text-center",
    },
    {
      key: "name",
      header: t('uiLabel.Name'),
      render: (row: any) => <div className="font-medium">{row.name}</div>,
    },
    {
      key: "effect",
      header: t('uiLabel.Effect'),
      headerClass: "text-center w-28",
      cellClass: "text-center",
      render: (row: any) => (
        <span className={`font-semibold text-md ${row.effect === "+" ? "text-green-600" : "text-red-600"}`}>{row.effect}</span>
      ),
    },
    
    {
      key: "notes",
      header: t('uiLabel.Notes'),
      render: (row: any) => <div>{row.notes}</div>,
    },
    {
      key: "is_active",
      header: t('uiLabel.Status'),
      headerClass: "text-center w-28",
      cellClass: "text-center",
      render: (row: any) => (
        <span className="font-medium">{row.is_active === true ? t('uiLabel.Active') : t('uiLabel.Inactive')}</span>
      ),
    },
    {
      key: "sort_order",
      header: t('uiLabel.Sort'),
      headerClass: "text-center w-24",
      cellClass: "text-center",
      render: (row: any) => <div>{row.sort_order}</div>,
    },
    
    {
      key: "action",
      header: t('uiLabel.Action'),
      width: rowActionsWidth(1, { toggle: true }),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: any) => (
        <div>
            <ActionButtons
              row={row}
              showEdit={true}
              handleEdit={handleChargeTypeEdit}
              showDelete={false}
              // handleDelete={handleBranchDelete}
              showToggle={true}
              // handleToggle={() => handleToggle(row)}

              // showConfirmId={showConfirmId}
              // setShowConfirmId={setShowConfirmId}
            />
          </div>
      ),
    },
  ];

  const handleChargeTypeEdit = (row: any) => {
    navigate(`/real-estate/charge-types/edit/${row.id}`);
  };
  // (optional) client-side slice if raw array returned (only)
  const tableData = useMemo(() => {
    if (!isPaginator && Array.isArray(rawChargeTypes)) {
      const start = (page - 1) * perPage;
      return listData.slice(start, start + perPage);
    }
    return listData;
  }, [listData, rawChargeTypes, isPaginator, page, perPage]);

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Unit Charge Types')} />

      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 [&>:last-child]:ml-auto max-sm:[&>:last-child]:w-full">
        {/* Per page, branch and search wrap as a group; the search keeps its
            button beside it, and New takes the next line only when the row is full. */}
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] flex-wrap items-center gap-2 sm:max-w-2xl">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />

          <div className="min-w-[min(150px,100%)] flex-1 sm:max-w-64">
          <BranchDropdown
            defaultValue={branchId?.toString()}
            onChange={(e: any) => {
              const value = e.target.value;
              setBranchId(value === "" ? "" : Number(value));
              setPage(1);
              setCurrentPage(1);
            }}
            className="w-full! font-medium text-sm p-2"
            branchDdl={dropdownData}
          />
          </div>

          <div className="flex min-w-[min(220px,100%)] flex-1 gap-2">
            <div className="min-w-0 flex-1">
              <SearchInput
                search={search}
                setSearchValue={setSearch}
                className="w-full text-nowrap"
              />
            </div>
            <ButtonLoading
              onClick={handleSearchButton}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Search')}
              className="whitespace-nowrap"
              icon={<FiSearch size={18} />}
            />
          </div>
        </div>

        <ButtonLoading className="whitespace-nowrap max-sm:w-full" icon={<FiPlus size={18} />} onClick={handleCreate} label={t('uiLabel.New Charge Type')} />
      </div>

      <div className="relative no-scrollbar">
        <div className="relative h-full">
          {buildingUnits?.loading && <Loader />}
          <Table columns={columns} data={tableData || []} />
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

export default ChargeTypeList;
