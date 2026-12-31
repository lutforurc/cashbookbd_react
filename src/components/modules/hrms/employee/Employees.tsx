import React, { useEffect, useRef, useState } from 'react';
import { localField } from '../../../../i18n/displayName';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import SelectOption from '../../../utils/utils-functions/SelectOption'; 
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import Pagination from '../../../utils/utils-functions/Pagination';
import ActionButtons from '../../../utils/fields/ActionButton';
import { employeeStatus, fetchEmployees, fetchEmployeeSettings, updateEmployeeFromUI } from './employeeSlice';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import InputElement from '../../../utils/fields/InputElement';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import { useReactToPrint } from 'react-to-print';
import EmployeePrint from './EmployeePrint';
import SearchInput from '../../../utils/fields/SearchInput';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { toast } from 'react-toastify';
import MultiSelectDropdown from '../../../utils/utils-functions/MultiSelectDropdown';
import { FiAlertCircle, FiCheckCircle, FiCreditCard, FiPlus, FiSearch, FiUpload, FiUserCheck } from 'react-icons/fi';
import EmployeeIdCardDialog from './EmployeeIdCardDialog';
import { FIELD_CHECKBOX } from '../../../../theme/fieldStyles';
import { TabLabel, tabPill } from '../../../utils/others/RouteTabs';

// The row checkboxes: the app's own checkbox, a size up for a long list.
const ROW_CHECKBOX_STYLE = { width: '1.3rem', height: '1.3rem' };
import i18n from '../../../../i18n';
import routes from '../../../services/appRoutes';
import { useTranslation } from 'react-i18next';
import { toLocalDigits } from '../../../../i18n/mapper';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_ASSIGN_DEPARTMENT_URL } from '../../../services/apiRoutes';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

type StatusTab = 1 | 0 | 'incomplete';

/** The API's missing_info column names, as the list says them. */
const MISSING_LABEL: Record<string, string> = {
  father_name: 'employeeList.missingFatherName',
  father_name_local: 'employeeList.missingFatherNameLocal',
  mobile: 'employeeList.missingMobile',
  date_of_birth: 'employeeList.missingDob',
};
import { useCashBankPaper } from '../../reports/cashbook/useCashBankPaper';
import { toEmployeeListData } from '../../../utils/print-designer/papers/hrmsPapers';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import HeldPane from '../../../utils/others/HeldPane';

const Employees = ({ user }: any) => {
  const employees = useSelector((state) => state.employees);
  const branchDdlData = useSelector((state) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const dispatch = useDispatch();
  const [search, setSearchValue] = useState('');
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? "");
  const printRef = useRef<HTMLDivElement>(null);
  const [designation, setDesignation] = useState<any[]>([]);
    const [designationLevel, setDesignationLevel] = useState<any[]>([]);
  const [ddlDesignation, setDdlDesignation] = useState<any[]>([]);
  const [ddlDesignationLevel, setDdlDesignationLevel] = useState<any[]>([]);
  const [designationId, setDesignationId] = useState<number | undefined>(undefined);
  const [departmentId, setDepartmentId] = useState<string>('');
  // Ticked rows and the department they will be moved into.
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [assignDepartmentId, setAssignDepartmentId] = useState<string>('');
  const [assigning, setAssigning] = useState(false);
  // ID card dialog: open for the list (null) or for one row's employee.
  const [idCardOpen, setIdCardOpen] = useState(false);
  const [idCardSingle, setIdCardSingle] = useState<{ id: number; name: string } | null>(null);
  const [designationLevelId, setDesignationLevelId] = useState<number | undefined>(undefined);
  const [designationLevels, setDesignationLevels] = useState<any[]>([]);
  const designationLevelOptions = designationLevel.map((d: any) => ({
    value: d.id,
    label: d.name,
  }));

  const [fontSize, setFontSize] = useState<number>(12);
  // Active (1) or turned off (0): a turned-off employee leaves the main list
  // and waits in its own tab, where Turn on brings them back.
  // A third tab, "information incomplete": active employees an import saved
  // without a father's name, mobile or date of birth (owner, 30 Dec 2026).
  // ?tab=incomplete opens on that tab (the HRM Dashboard links here).
  const [searchParams] = useSearchParams();
  const [statusTab, setStatusTab] = useState<StatusTab>(searchParams.get('tab') === 'incomplete' ? 'incomplete' : 1);
  const navigate = useNavigate();
  const { t } = useTranslation();

  // What every list request sends: Search, the pager, a status toggle and a
  // department move all ask for the same filters, only the page differs.
  const listParams = (pageNo: number, tab: StatusTab = statusTab) => ({
    page: pageNo,
    status: tab === 'incomplete' ? 1 : tab,
    incomplete: tab === 'incomplete' ? 1 : undefined,
    per_page: perPage,
    search,
    branch_id: branchId,
    level_ids: designationLevels.map((l: any) => l.value),
    designation_id: designationId,
    department_id: departmentId,
  });

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(fetchEmployeeSettings());
    setBranchId(user?.branch_id);
    // The list shows the user's own branch on open, before any Search.
    setPage(1);
    setCurrentPage(1);
    dispatch(fetchEmployees({ page: 1, per_page: perPage, branch_id: user?.branch_id ?? '', status: 1, incomplete: statusTab === 'incomplete' ? 1 : undefined }));
  }, []);


  useEffect(() => {
  const list = employees?.employeeSettings?.data?.data || [];

  setDesignation(list?.designation || []);
  setDesignationLevel(list?.designationLevels || []); // ✅ THIS LINE
  setDdlDesignation(list?.designation || []);
  setDdlDesignationLevel(list?.designationLevels || []);
}, [employees?.employeeSettings]);

  useEffect(() => {
    const list = employees?.employees?.data?.data?.data || [];
    setTableData(list);



    const total = employees?.employees?.data?.data?.total || 0;
    setTotalPages(Math.ceil(total / perPage));
  }, [employees?.employees]);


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

  const handleSearchButton = (e: any) => {
    setCurrentPage(1);
    setPage(1);
    dispatch(fetchEmployees(listParams(1)));
    if (employees?.data?.total >= 0) {
      setTotalPages(Math.ceil(employees?.employees?.data?.data?.total / perPage));
      setTableData(employees?.employees?.data?.data?.data || []);
    }
  };

  const handleSelectChange = (page: any) => {
    setPerPage(page.target.value);
    setPage(1);
    setCurrentPage(1);
    setTotalPages(Math.ceil(employees?.employees?.data?.total / perPage));
    setTableData(employees?.employees?.data?.data?.data || []);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    setCurrentPage(newPage);

    dispatch(fetchEmployees(listParams(newPage)));
  };


  const handleStatusTab = (status: StatusTab) => {
    if (status === statusTab) return;
    setStatusTab(status);
    setSelectedIds([]);
    setPage(1);
    setCurrentPage(1);
    dispatch(fetchEmployees(listParams(1, status)));
  };

  const handleBranchEdit = (row: any) => {
    navigate(`/hrms/employee/edit/${row.id}`);
  };

  const handleBranchDelete = (row: any) => {
    navigate('/branch/branch-list');
  };

  const handleToggle = (row: any) => {
    const newStatus = row.status === 1 ? 0 : 1;

    dispatch(employeeStatus({ id: row.id, enabled: newStatus })).unwrap()
      .then(() => {
        dispatch(fetchEmployees(listParams(page || 1)));
      })
      .catch(console.error);
  };


  // A number box cannot hold Bangla digits, so these two are text boxes that SHOW local digits and
  // hand the table (and the server) Latin ones: whatever is typed, Bangla or not, is saved as 0-9.
  const showDigits = (value: unknown) => toLocalDigits(String(value ?? ''), i18n.language);
  const latinDigits = (value: string) => value.replace(/[\u09e6-\u09ef]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));

  const handleInputChange = (id: number, field: string, value: string) => {
    setTableData(prev => prev.map(row => row.id === id ? { ...row, [field]: value } : row)
    );
  };

  const handleInputBlur = (row: any, field: string) => {
    dispatch(
      updateEmployeeFromUI({
        id: row.id,
        data: { [field]: row[field] },
      })
    )
      .unwrap()
      .then((res) => {
        if (res?.message) {
          toast.success(res.message); // ✅ SUCCESS MESSAGE
        }
      })
      .catch((err) => {
        toast.error(err?.message || t('hrmUi.updateFailed'));
      });
  };

  // The "Information incomplete" tab: what is being typed into a row's empty
  // boxes, kept apart from the row so the box stays until the save succeeds.
  const [drafts, setDrafts] = useState<Record<number, Record<string, string>>>({});
  const setDraft = (id: number, field: string, value: string) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }));

  // Saves one missing field. Once saved the box goes; once a row has nothing
  // missing it leaves the tab.
  const saveMissing = (row: any, field: string, value?: string) => {
    const typed = (value ?? drafts[row.id]?.[field] ?? '').trim();
    if (typed === '') return;
    dispatch(updateEmployeeFromUI({ id: row.id, data: { [field]: typed } }))
      .unwrap()
      .then((res: any) => {
        if (res?.success === false) {
          toast.error(res?.message || t('hrmUi.updateFailed'));
          return;
        }
        toast.success(t('employeeList.missingSaved', { field: t(MISSING_LABEL[field] ?? field) }));
        setDrafts((prev) => {
          const { [field]: _gone, ...rest } = prev[row.id] || {};
          return { ...prev, [row.id]: rest };
        });
        setTableData((prev) =>
          prev
            .map((r) =>
              r.id === row.id
                ? { ...r, [field]: typed, missing_info: (r.missing_info || []).filter((f: string) => f !== field) }
                : r,
            )
            .filter((r) => r.id !== row.id || r.missing_info.length > 0),
        );
      })
      .catch((err: any) => {
        toast.error((typeof err === 'string' ? err : err?.message) || t('hrmUi.updateFailed'));
      });
  };

  const toggleSelected = (id: number) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const pageIds = tableData.map((row: any) => Number(row.id));
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const handleAssignDepartment = async () => {
    if (selectedIds.length === 0) {
      toast.error(i18n.t('uiLabel.Please select at least one employee.'));
      return;
    }
    setAssigning(true);
    try {
      const res = await httpService.post(API_EMPLOYEE_ASSIGN_DEPARTMENT_URL, {
        employee_ids: selectedIds,
        department_id: assignDepartmentId === '' ? 0 : Number(assignDepartmentId),
      });
      if (res?.data?.success === false) {
        toast.error(res?.data?.message || t('hrmUi.updateFailed'));
        return;
      }
      toast.success(res?.data?.message || 'Updated');
      setSelectedIds([]);
      dispatch(fetchEmployees(listParams(page || 1)));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || t('hrmUi.updateFailed'));
    } finally {
      setAssigning(false);
    }
  };

  const columns = [
    {
      // The tick box and the row number in one column: two narrow columns ran
      // into each other (owner, 29 Dec 2026). Keyed 'select', not 'serial', so
      // the Table does not shrink it to the number's width.
      key: 'select',
      width: '80px',
      header: (
        <div className="flex items-center justify-center gap-2">
          <input
            type="checkbox"
            className={FIELD_CHECKBOX}
            style={ROW_CHECKBOX_STYLE}
            checked={allPageSelected}
            onChange={() =>
              setSelectedIds((prev) =>
                allPageSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds])),
              )
            }
          />
          <span className="min-w-4 text-left">#</span>
        </div>
      ),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-2">
          <input type="checkbox" className={FIELD_CHECKBOX} style={ROW_CHECKBOX_STYLE} checked={selectedIds.includes(Number(row.id))} onChange={() => toggleSelected(Number(row.id))} />
          <span className="min-w-4 text-left">{row.serial}</span>
        </div>
      ),
    },
    {
      key: 'employee_serial',
      header: t('employeeList.salSlNo'),
      // No wider than its own heading (owner, 31 Dec 2026): a serial is a few digits.
      width: '110px',
      headerClass: 'text-center whitespace-nowrap',
      cellClass: 'text-center',
      render: (row: any) => (
        <InputElement
          type="text"
          inputMode="numeric"
          value={showDigits(row.employee_serial)}
          className="text-center w-16"
          onChange={(e) =>
            handleInputChange(
              row.id,
              "employee_serial",
              latinDigits(e.target.value).replace(/\D/g, '')
            )
          }
          onBlur={() =>
            handleInputBlur(
              row,
              "employee_serial"
            )
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur(); // 🔥 Enter = Save
            }
          }}
        />
      ),
    },


    {
      key: 'name',
      header: t('employeeList.employeeName'),
      render: (row: any) => (
        <>
          {/* In Bangla the employee's own Bangla name, where one is saved; the English name otherwise. */}
          <p className="flex items-center gap-1">
            {/* The name opens the employee's profile (owner, 30 Dec 2026). */}
            <Link to={routes.hrms_employee_profile.replace(':id', String(row.id))} className="hover:text-primary hover:underline">
              {(i18n.language !== 'en' && (row.name_local || row.bangla)) || row.name}
            </Link>
            {/* Worked out by the API from the row itself, so it goes once the details are filled in. */}
            {Array.isArray(row.missing_info) && row.missing_info.length > 0 ? (
              <FiAlertCircle
                className="shrink-0 text-warning"
                role="img"
                aria-label={t('employeeList.incompleteTitle', { fields: row.missing_info.map((f: string) => t(MISSING_LABEL[f] ?? f)).join(', ') })}
                title={t('employeeList.incompleteTitle', { fields: row.missing_info.map((f: string) => t(MISSING_LABEL[f] ?? f)).join(', ') })}
              />
            ) : Array.isArray(row.missing_info) ? (
              // Everything the list checks is given: a green tick (owner, 31 Dec 2026).
              <FiCheckCircle
                className="shrink-0 text-success"
                role="img"
                aria-label={t('employeeList.completeTitle')}
                title={t('employeeList.completeTitle')}
              />
            ) : null}
          </p>
        </>
      ),
    },


    {
      key: 'designation',
      header: t('employeeList.designation'),
      render: (row: any) =>
        designation.length > 0 ? (
          <DropdownCommon
 key={row.id}
 id={`designation-${row.id}`}
 name="designation"
 className=""
 data={designation}
 value={row.designation?.toString() ?? ""}
 onChange={(e) =>
              handleInputChange(
                row.id,
                "designation",
                e.target.value
              )
            }
            onBlur={() =>
              handleInputBlur(
                row,
                "designation"
              )
            }
          />
        ) : (
          <span className="text-gray-400">{t('employeeList.loading')}</span>
        ),
    },
    {
      key: 'department_name',
      header: i18n.t('department.column', { ns: 'common' }),
      render: (row: any) => (
        <span>{(i18n.language !== 'en' && row.department_name_local) || row.department_name || '-'}</span>
      ),
    },
    {
      key: 'grade_name',
      header: i18n.t('grade.column', { ns: 'common' }),
      render: (row: any) => (
        <span>{(i18n.language !== 'en' && row.grade_name_local) || row.grade_name || '-'}</span>
      ),
    },
    {
      key: 'mobile',
      header: t('employeeList.mobile'),
      render: (row: any) => (
        <>
          <InputElement
            type="text"
            inputMode="numeric"
            value={showDigits(row.mobile)}
            className="text-center w-30"
            onChange={(e) =>
              handleInputChange(
                row.id,
                "mobile",
                latinDigits(e.target.value).replace(/[^\d+]/g, '')
              )
            }
            onBlur={() =>
              handleInputBlur(
                row,
                "mobile"
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur(); // 🔥 Enter = Save
              }
            }}
          />
        </>
      ),
    },
    {
      key: 'branch_name',
      header: t('employeeList.projectName'),
      render: (row: any) => (
        <>
          <p className="">{localField(row, 'branch_name')}</p>
        </>
      ),
    },
    {
      key: 'action',
      header: t('employeeList.action'),
      // ID card, edit and the switch: three chips' worth (RowActions).
      width: rowActionsWidth(2, { toggle: true }),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <>
          <RowActions>
            <RowAction
              icon={FiCreditCard}
              tone="primary"
              title={i18n.t('idCard.title', { ns: 'common' })}
              onClick={() => {
                setIdCardSingle({ id: Number(row.id), name: row.name });
                setIdCardOpen(true);
              }}
            />
            <ActionButtons
              row={row}
              showEdit={true}
              handleEdit={handleBranchEdit}
              showDelete={false}
              handleDelete={handleBranchDelete}
              showToggle={true}
              handleToggle={() => handleToggle(row)}
            />
          </RowActions>
        </>
      ),
    },
  ];

  // One box per field the row is missing, and nothing for what is already
  // given: each row shows only its own gaps (owner, 31 Dec 2026).
  // One width for every box in the column, the date's included: its picker
  // wraps itself and ignores a width on the input, so the box sets it (owner, 31 Dec 2026).
  const MISSING_BOX = 'w-48 max-w-full';
  const missingBox = (row: any, field: string) => {
    const value = drafts[row.id]?.[field] ?? '';
    const label = t(MISSING_LABEL[field] ?? field);
    if (field === 'date_of_birth') {
      return (
        <div className={MISSING_BOX}>
        <InputElement
          type="date"
          id={`dob-${row.id}`}
          name="date_of_birth"
          placeholder={label}
          value={value}
          onChange={(e) => {
            setDraft(row.id, field, e.target.value);
            if (e.target.value) saveMissing(row, field, e.target.value);
          }}
          className="w-full"
        />
        </div>
      );
    }
    const isMobile = field === 'mobile';
    return (
      <div className={MISSING_BOX}>
      <InputElement
        type="text"
        inputMode={isMobile ? 'numeric' : undefined}
        placeholder={label}
        value={isMobile ? showDigits(value) : value}
        onChange={(e) =>
          setDraft(row.id, field, isMobile ? latinDigits(e.target.value).replace(/[^\d+]/g, '') : e.target.value)
        }
        onBlur={() => saveMissing(row, field)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur(); // Enter = Save
        }}
        className="w-full"
      />
      </div>
    );
  };

  const incompleteColumns = [
    {
      key: 'serial',
      header: '#',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <span>{showDigits(row.serial)}</span>,
    },
    {
      key: 'name',
      header: t('employeeList.employeeName'),
      render: (row: any) => (
        <Link to={routes.hrms_employee_profile.replace(':id', String(row.id))} className="hover:text-primary hover:underline">
          {(i18n.language !== 'en' && (row.name_local || row.bangla)) || row.name}
        </Link>
      ),
    },
    {
      key: 'designation_name',
      header: t('employeeList.designation'),
      render: (row: any) => <span>{localField(row, 'designation_name') || '-'}</span>,
    },
    {
      key: 'department_name',
      header: i18n.t('department.column', { ns: 'common' }),
      render: (row: any) => (
        <span>{(i18n.language !== 'en' && row.department_name_local) || row.department_name || '-'}</span>
      ),
    },
    {
      key: 'missing_info',
      header: t('employeeList.missingColumn'),
      render: (row: any) => (
        <div className="flex flex-wrap items-center gap-2">
          {(row.missing_info || []).map((field: string) => (
            <div key={field} title={t(MISSING_LABEL[field] ?? field)}>
              {missingBox(row, field)}
            </div>
          ))}
        </div>
      ),
    },
  ];

  const handleProductEdit = (row: any) => {
    navigate(`/product/edit/${row.product_id}`);
  };

  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };

  const handleOnSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    const numVal = value === "" ? undefined : Number(value);
    if (name === "designation") {
      setDesignationId(numVal);
    } else if (name === "designation_level") {
      setDesignationLevelId(numVal);
    }
  };


  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setPerPage(value);
    } else {
      setPerPage(10); // Reset if input is invalid
    }
  };
  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);

    if (!isNaN(value)) {
      setFontSize(value);
    } else {
      setFontSize(10); // Reset if input is invalid
    }
  };

  const handlePrint = useReactToPrint({

    contentRef: printRef,
    documentTitle: t('uiLabel.Employee List'),
    // onAfterPrint: () => alert('Printed successfully!'),
  });
  // The branch's saved employee_list Paper Layout where there is one; EmployeePrint where not.
  const paper = useCashBankPaper('employee_list', t('uiLabel.Employee List'));
  const mobileFormat = useMobileFormat();
  const printWithPaper = () => {
    void paper.print(
      () =>
        toEmployeeListData({
          rows: tableData,
          branchName: dropdownData?.find((b) => b.id == branchId)?.name,
          mobileText: (value) => formatMobile(value, mobileFormat),
        }),
      () => handlePrint(),
      { rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
    );
  };

  const designationLevelAll = [
    { id: '', name: t('uiLabel.All levels') },
    ...(Array.isArray(ddlDesignationLevel) ? ddlDesignationLevel : []),
  ];
  const departmentAll = [
    { id: '', name: t('uiLabel.All Department') },
    ...(Array.isArray(employees?.employeeSettings?.data?.data?.departments)
      ? employees.employeeSettings.data.data.departments
      : []),
  ];

  const designationAll = [
    { id: '', name: t('hrmUi.allDesignations') },
    ...(Array.isArray(ddlDesignation) ? ddlDesignation : []),
  ];

  return (
    <div>
      <HelmetTitle title={t('employeeList.title')} />
      {/* Both groups wrap: the filters plus the print/ID card/add buttons are
          wider than a 1600px card, and nowrap pushed "+ Employee" past it. */}
      {/* Grouped by kind: the four filters share the width, then rows per
          page with Search, then the print and ID-card tools at the right. */}
      <div className="mb-1 flex flex-wrap items-end gap-2">
        <div className="contents [&>*]:min-w-[min(160px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1">
          <div>
            <div className="w-full">
              <BranchDropdown
                defaultValue={branchId?.toString()}
                onChange={(e: any) => {
                  const value = e.target.value;
                  setBranchId(value === "" ? "" : Number(value));
                }}
                className="w-full font-medium text-sm p-2"
                branchDdl={dropdownData}
              />
            </div>
          </div>
          <div>
            <DropdownCommon
              id="department_id"
              name="department_id"
              label=""
              value={departmentId}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDepartmentId(e.target.value)}
              className="w-full bg-transparent"
              data={departmentAll}
            />
          </div>
          <div>
            <MultiSelectDropdown
              options={designationLevelOptions}
              value={designationLevels}
              onChange={setDesignationLevels} 
              className="w-full"
            /> 
          </div>
          <div>
            <DropdownCommon
 id="designation"
 name="designation"
 label=""
 onChange={handleOnSelectChange}
 className="w-full bg-transparent"
 data={designationAll}
            />
          </div>
        </div>
          <div className="flex items-end gap-2">
            <SelectOption
              onChange={handleSelectChange}
            /> 
            <ButtonLoading
              onClick={handleSearchButton}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Search')}
              className="whitespace-nowrap"
              icon={<FiSearch size={15} />}
            />
          </div>
        {/* Print tools, then ID Card and New Employee. On a phone the print
            tools still fit beside Search, and the two buttons share the next
            line at the right. */}
        <div className="ml-auto flex items-end gap-1">
          <div>
            <PrintRowsInput
 id="perPage"
 name="perPage"
              // label="Rows"
              // Its own wording: on every other screen this box only lays out
              // the printed page, but here the same number is what the list
              // asks the API for, so the shared `for print` would be a half
              // truth.
 title={t('employeeList.rowsPerPage')}
 value={perPage.toString()}
 onChange={handlePerPageChange}
 type='text'
 className="font-medium text-sm w-12!"
            />
          </div>
          <div className="">
            <PrintFontInput
 id="fontSize"
 name="fontSize"
              // label="Font"
 value={fontSize.toString()}
 onChange={handleFontSizeChange}
 type='text'
 className="font-medium text-sm w-12!"
            />
          </div>
          <PrintButton
            onClick={printWithPaper}
            label=""
          />
        </div>
        <div className="flex items-end gap-1 max-sm:ml-auto">
          <ButtonLoading
            onClick={() => {
              setIdCardSingle(null);
              setIdCardOpen(true);
            }}
            buttonLoading={false}
            label={i18n.t('idCard.button', { ns: 'common' })}
            icon={<FiCreditCard className="mr-1 text-lg" />}
            className="whitespace-nowrap"
          />
          <ButtonLoading
            onClick={() => navigate('/hrms/employee/import')}
            buttonLoading={false}
            label={t('employeeList.import')}
            icon={<FiUpload className="mr-1 text-lg" />}
            className="whitespace-nowrap"
          />
          <ButtonLoading
            onClick={() => navigate('/hrms/employee/add')}
            buttonLoading={false}
            label={t('employeeList.addEmployee')}
            icon={<FiPlus className="mr-1 text-lg" />}
            className="whitespace-nowrap text-center mr-0"
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="mb-1 flex flex-wrap items-center gap-2 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-2 text-sm">
          <span className="font-medium">
            {selectedIds.length} {i18n.t('uiLabel.selected')}
          </span>
          <div className="w-60">
            <DropdownCommon
              id="assign_department_id"
              name="assign_department_id"
              label=""
              value={assignDepartmentId}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAssignDepartmentId(e.target.value)}
              className="bg-transparent"
              data={[{ id: '', name: t('uiLabel.No Department') }, ...departmentAll.slice(1)]}
            />
          </div>
          <ButtonLoading
            onClick={handleAssignDepartment}
            buttonLoading={assigning}
            disabled={assigning}
            label={t('uiLabel.Set Department')}
            icon={<FiUserCheck className="mr-2 text-lg" />}
            className="whitespace-nowrap"
          />
          <button type="button" className="underline" onClick={() => setSelectedIds([])}>
            {i18n.t('uiLabel.Clear')}
          </button>
        </div>
      )}

      {/* The tabs, and the search box in the room beside them -- no row of its own (owner, 31 Dec 2026). */}
      <div className="mb-1 flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-2" role="tablist">
        {([1, 0, 'incomplete'] as const).map((status) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={statusTab === status}
            className={tabPill(statusTab === status)}
            onClick={() => handleStatusTab(status)}
          >
            <TabLabel>
              {status === 1
                ? t('employeeList.tabActive')
                : status === 0
                  ? t('employeeList.tabTurnedOff')
                  : t('employeeList.tabIncomplete')}
            </TabLabel>
          </button>
        ))}
      </div>
        {/* Name, Bangla name, Sal. Sl No, card no. or mobile; Enter searches
            (too many employees to find by scrolling). */}
        <div className="w-full sm:w-96">
          <SearchInput
            id="employee_search"
            search={search}
            setSearchValue={setSearchValue}
            placeholder={t('uiLabel.Search employee')}
            onEnter={() => handleSearchButton(null)}
            className="w-full"
          />
        </div>
      </div>

      <HeldPane switchKey={statusTab}>
      <div className="relative overflow-x-auto">
        {employees.loading == true ? <Loader /> : ''}

        <Table columns={statusTab === 'incomplete' ? incompleteColumns : columns} data={tableData} className="" />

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

        <EmployeeIdCardDialog
          open={idCardOpen}
          onClose={() => setIdCardOpen(false)}
          selectedIds={selectedIds}
          single={idCardSingle}
          filters={{ status: statusTab === 'incomplete' ? 1 : statusTab, branch_id: branchId, department_id: departmentId, designation_id: designationId, level_ids: designationLevels.map((l: any) => l.value) }}
        />

        {/* === Hidden Print Component === */}
        <div className="hidden">
          <EmployeePrint
            ref={printRef}
            rows={tableData}
            rowsPerPage={perPage}
            fontSize={fontSize}
            branchName={dropdownData?.find(b => b.id == branchId)?.name}
          />
        </div>
        {paper.node}
      </div>
      </HeldPane>
    </div>
  );
};

export default Employees;
