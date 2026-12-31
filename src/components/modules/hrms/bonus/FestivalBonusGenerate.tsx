import { CARD } from '../../../../theme/surfaceStyles';
import { localField, personNameOf } from '../../../../i18n/displayName';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FiCheckSquare, FiGift, FiSearch } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import Loader from "../../../../common/Loader";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import { getDdlProtectedBranch } from "../../branch/ddlBranchSlider";
import { fetchEmployeeSettings } from "../employee/employeeSlice";
import { festivalBonusGenerate, festivalBonusView } from "./bonusSlice";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import MonthDropdown from "../../../utils/components/MonthDropdown";
import MultiSelectDropdown from "../../../utils/utils-functions/MultiSelectDropdown";
import InputElement from "../../../utils/fields/InputElement";
import Table from "../../../utils/others/Table";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import ConfirmModal from "../../../utils/components/ConfirmModalProps";
import { useLanguage } from "../../../../i18n/useLanguage";
import { useLocalDigits } from "../../../../i18n/useLocalDigits";
import { useTranslation } from "react-i18next";
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

// value is what gets saved (stays English); labelKey is only what the list shows.
const BONUS_TEMPLATES = [
  { value: "Durga-puja Bonus", labelKey: "hrmBonus.durgaPuja" },
  { value: "Eid-ul-Fitr Bonus", labelKey: "hrmBonus.eidFitr" },
  { value: "Eid-ul-Adha Bonus", labelKey: "hrmBonus.eidAdha" },
  { value: "Pohela Boishakh Bonus", labelKey: "hrmBonus.pohelaBoishakh" },
  { value: "Special Festival Bonus", labelKey: "hrmBonus.specialFestival" },
  { value: "Other", labelKey: "hrmBonus.other" },
];

const FestivalBonusGenerate = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const { loading } = useSelector((state: any) => state.festivalBonus);
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const employeeSettings = useSelector((state: any) => state.employees);

  // Bangla digits on a Bangla screen, the same rule the salary screens follow:
  // the conversion happens over the rendered text (month dropdown, totals,
  // table), so nothing parsed back ever holds a Bangla digit.
  const { code: languageCode } = useLanguage();
  const digitsRef = useRef<HTMLDivElement>(null);
  useLocalDigits(digitsRef, languageCode !== "en");

  const [employees, setEmployees] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? "");
  const [monthId, setMonthId] = useState<string>("");
  const [monthText, setMonthText] = useState<string>("");
  const [bonusTitle, setBonusTitle] = useState<string>("Eid-ul-Fitr Bonus");
  const [customBonusTitle, setCustomBonusTitle] = useState<string>("");
  const [bonusPercent, setBonusPercent] = useState<string>("50");
  const [designationLevel, setDesignationLevel] = useState<any[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<any[]>([]);
  const [departmentId, setDepartmentId] = useState<string>('');
  const departmentOptions = [
    { id: '', name: t('uiLabel.All Department') },
    ...(Array.isArray(employeeSettings?.employeeSettings?.data?.data?.departments)
      ? employeeSettings.employeeSettings.data.data.departments
      : []),
  ];
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedDeleteEmployee, setSelectedDeleteEmployee] = useState<any | null>(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(fetchEmployeeSettings());
  }, [dispatch]);

  useEffect(() => {
    setDesignationLevel(
      employeeSettings?.employeeSettings?.data?.data?.designationLevels || []
    );
  }, [employeeSettings]);

  useEffect(() => {
    if (branchDdlData?.protectedData?.data) {
      const baseData = branchDdlData.protectedData.data;
      if (settings?.data?.branch?.branch_types_id === 1) {
        setDropdownData([{ id: "", name: t('uiLabel.All Projects') }, ...baseData]);
      } else {
        setDropdownData(baseData);
      }
    }
  }, [branchDdlData?.protectedData?.data, settings?.data?.branch?.branch_types_id]);

  const designationLevelOptions = designationLevel.map((item: any) => ({
    value: item.id,
    label: item.name,
  }));
  const bonusTitleOptions = BONUS_TEMPLATES.map((item) => ({
    id: item.value,
    name: t(item.labelKey),
  }));

  const resolvedBonusTitle =
    bonusTitle === "Other" ? customBonusTitle.trim() : bonusTitle.trim();
  const resolvedPercent = Number(bonusPercent || 0);

  const handleMonthChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setMonthId(event.target.value);
    setMonthText(event.target.selectedOptions[0]?.text || "");
    setEmployees([]);
  };

  // The server recalculates every row from the header percent, so keep the rows in step.
  const handlePercentChange = (value: string) => {
    setBonusPercent(value);
    const percent = Number(value) || 0;
    setEmployees((prev) =>
      prev.map((row) => ({
        ...row,
        bonus_percent: percent,
        bonus_amount: Math.ceil(((Number(row.basic_salary) || 0) * percent) / 100 / 10) * 10,
      }))
    );
  };

  const handleSearch = async () => {
    if (!monthId) {
      toast.info(t('hrmBonus.pleaseSelectMonth'));
      return;
    }

    if (!resolvedBonusTitle) {
      toast.info(t('hrmBonus.pleaseSelectTitle'));
      return;
    }

    if (resolvedPercent <= 0) {
      toast.info(t('hrmBonus.percentAboveZero'));
      return;
    }

    setSearchLoading(true);
    setEmployees([]);

    try {
      const response = await dispatch(
        festivalBonusView({
          branch_id: Number(branchId),
          month_id: monthId,
          bonus_title: resolvedBonusTitle,
          level_ids: selectedLevels.map((item: any) => item.value),
          department_id: departmentId,
        })
      ).unwrap();

      const mapped = (response?.data?.data || []).map((employee: any, index: number) => {
        const basicSalary = Number(employee.basic_salary) || 0;
        const percent = Number(bonusPercent) || 0;
        return {
          ...employee,
          serial_no: index + 1,
          designation_name: employee.designations?.name || employee.designation_name || "",
          designation_name_local: employee.designations?.name_local || employee.designation_name_local || null,
          basic_salary: basicSalary,
          bonus_percent: percent,
          bonus_amount: Math.ceil(((basicSalary * percent) / 100) / 10) * 10
          // bonus_amount: Math.round((basicSalary * percent) / 100),
        };
      });

      setEmployees(mapped);
      if (mapped.length > 0) {
        toast.success(response?.message || t('hrmBonus.employeesLoaded'));
      } else {
        toast.info(t('hrmBonus.noEligible'));
      }
    } catch (error: any) {
      toast.error(typeof error === "string" ? error : error?.message || t('hrmBonus.dataLoadFailed'));
    } finally {
      setSearchLoading(false);
    }
  };

  const totalEmployees = employees.length;
  const totalBasic = useMemo(
    () => employees.reduce((sum, row) => sum + Number(row.basic_salary || 0), 0),
    [employees]
  );
  const totalBonus = useMemo(() => {
  return (employees || []).reduce((sum, row) => {
    const bonusAmount = Number(row?.bonus_amount || 0);
    const roundedBonus = Math.ceil(bonusAmount / 10) * 10;
    return sum + roundedBonus;
  }, 0);
}, [employees]);

  const handleGenerate = async () => {
    if (employees.length === 0) {
      toast.info(t('hrmBonus.loadListFirst'));
      return;
    }

    const payloadEmployees = employees
      .map((row) => {
        const employeeId = Number(row?.id ?? row?.employee_id ?? 0);

        if (!employeeId) {
          return null;
        }

        return {
          ...row,
          id: employeeId,
          employee_id: employeeId,
          basic_salary: Number(row?.basic_salary || 0),
          bonus_percent: Number(row?.bonus_percent || 0),
          bonus_amount: Number(row?.bonus_amount || 0),
          name: row?.name || "",
          bangla: row?.name_local || row?.bangla || null,
          designation_name: row?.designation_name || row?.designations?.name || "",
          designation_name_local: row?.designation_name_local || row?.designations?.name_local || null,
        };
      })
      .filter(Boolean);

    if (payloadEmployees.length === 0) {
      toast.info(t('hrmBonus.noValidEmployee'));
      return;
    }

    setSaveButtonLoading(true);
    try {
      const response = await dispatch(
        festivalBonusGenerate({
          branch_id: Number(branchId),
          month_id: monthId,
          bonus_title: resolvedBonusTitle,
          bonus_percent: resolvedPercent,
          level_ids: selectedLevels.map((item: any) => item.value),
          department_id: departmentId,
          employees: payloadEmployees,
        })
      ).unwrap();

      toast.success(response?.message || t('hrmBonus.generated'));
      setShowConfirm(false);
      setEmployees([]);
    } catch (error: any) {
      toast.error(typeof error === "string" ? error : error?.message || t('hrmBonus.generateFailed'));
    } finally {
      setSaveButtonLoading(false);
    }
  };

  const handleDeleteClick = (employee: any) => {
    setSelectedDeleteEmployee(employee);
    setShowDeleteConfirm(true);
  };

  const handleDeleteConfirmed = () => {
    if (!selectedDeleteEmployee) return;

    setEmployees((prev) =>
      prev
        .filter((row) => row.id !== selectedDeleteEmployee.id)
        .map((row, index) => ({
          ...row,
          serial_no: index + 1,
        }))
    );

    toast.success(t('hrmBonus.employeeRemoved'));
    setShowDeleteConfirm(false);
    setSelectedDeleteEmployee(null);
  };

  const columns = [
    { key: "serial_no", header: t('uiLabel.SL'), headerClass: "text-center", cellClass: "text-center font-semibold" },
    {
      key: "name",
      header: t('uiLabel.Employee'),
      render: (row: any) => (
        <>
          <div className="font-semibold">{personNameOf(row)}</div>
          <div className="text-xs text-slate-500">{localField(row, 'designation_name') || "-"}</div>
        </>
      ),
    },
    {
      key: "basic_salary",
      header: t('uiLabel.Basic Salary'),
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row: any) => thousandSeparator(row.basic_salary),
    },
    {
      key: "bonus_percent",
      header: t('uiLabel.Bonus %'),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: any) => `${Number(row.bonus_percent || 0).toFixed(2)}%`,
    },
    {
      key: "bonus_amount",
      header: t('uiLabel.Bonus Amount'),
      headerClass: "text-right",
      cellClass: "text-right font-semibold text-blue-600 dark:text-blue-400",
      render: (row: any) => thousandSeparator(row.bonus_amount),
    },
    {
      key: "action",
      header: t('uiLabel.Action'),
      width: rowActionsWidth(1),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: any) => (
        <RowActions>
          <RowAction kind="delete" title={t('hrmBonus.removeFromList')} onClick={() => handleDeleteClick(row)} />
        </RowActions>
      ),
    },
  ];

  return (
    <>
      <HelmetTitle title={t('tabLabel.Bonus Generate')} />
      {(loading || searchLoading) && <Loader />}

      <div ref={digitsRef} className="space-y-2">
        <div className={`${CARD} shadow-sm`}>
          <div className="flex flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="w-full lg:max-w-xl">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 dark:text-blue-400">
                <FiGift className="h-4 w-4" />
                {t('hrmBonus.moduleTag')}
              </div>

              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="w-full sm:flex-1">
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Bonus % of Basic')}</label>
                  <InputElement
                    value={bonusPercent}
                    onChange={(e) => handlePercentChange(e.target.value)}
                    type="number"
                    inputMode="decimal"
                    className="w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <ButtonLoading
                    onClick={handleSearch}
                    label={t('uiLabel.Load Employees')}
                    icon={<FiSearch className="h-4 w-4" />}
                    className="w-full whitespace-nowrap"
                  />
                  <ButtonLoading
                    onClick={() => setShowConfirm(true)}
                    buttonLoading={saveButtonLoading}
                    label={t('uiLabel.Generate Bonus')}
                    icon={<FiCheckSquare className="h-4 w-4" />}
                    className="w-full whitespace-nowrap"
                  />
                </div>
              </div>

            </div>
            <div className="grid w-full grid-cols-1 gap-2 text-sm sm:grid-cols-3 lg:w-auto lg:min-w-[420px]">
              <div className="relative overflow-hidden border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-3 py-2 pl-4">
                <span className="absolute inset-y-0 left-0 w-1 bg-indigo-500" />
                <div className="text-xs text-slate-500 dark:text-slate-400">{t('hrmBonus.totalBasicSalary')}</div>
                <div className="mt-1 truncate text-xl font-bold text-indigo-600 dark:text-indigo-400 lg:text-2xl">{thousandSeparator(totalBasic)}</div>
              </div>
              <div className="relative overflow-hidden border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-3 py-2 pl-4">
                <span className="absolute inset-y-0 left-0 w-1 bg-emerald-500" />
                <div className="text-xs text-slate-500 dark:text-slate-400">{t('hrmBonus.eligibleEmployees')}</div>
                <div className="mt-1 truncate text-xl font-bold text-emerald-600 dark:text-emerald-400 lg:text-2xl">{totalEmployees}</div>
              </div>
              <div className="relative overflow-hidden border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-3 py-2 pl-4">
                <span className="absolute inset-y-0 left-0 w-1 bg-blue-500" />
                <div className="text-xs text-slate-500 dark:text-slate-400">{t('hrmBonus.projectedBonus')}</div>
                <div className="mt-1 truncate text-xl font-bold text-blue-600 dark:text-blue-400 lg:text-2xl">{thousandSeparator(totalBonus)}</div>
              </div>
            </div>
          </div>
        </div>

        <div className={`${CARD} p-4 shadow-sm sm:p-5`}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-sm border-[rgb(var(--c-border))]">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Branch')}</label>
              <BranchDropdown
                defaultValue={branchId?.toString()}
                onChange={(e: any) => {
                  const value = e.target.value;
                  setBranchId(value === "" ? "" : Number(value));
                  setEmployees([]);
                }}
                className="w-full font-medium text-sm p-2"
                branchDdl={dropdownData}
              />
            </div>

            <div className="rounded-sm border-[rgb(var(--c-border))]">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Bonus Month')}</label>
              <MonthDropdown
                id="bonus_month_id"
                name="bonus_month_id"
                value={monthId}
                onChange={handleMonthChange}
                className="bg-transparent"
              />
            </div>

            <div className="rounded-sm border-[rgb(var(--c-border))]">
              <DropdownCommon
                id="bonus_title"
                name="bonus_title"
                label={t('uiLabel.Bonus Title')}
                onChange={(e) => {
                  setBonusTitle(e.target.value);
                  setEmployees([]);
                }}
                value={bonusTitle}
                className="bg-transparent"
                data={bonusTitleOptions}
              />
            </div>
            <DropdownCommon
              id="department_id"
              name="department_id"
              label={t('uiLabel.Department')}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="bg-transparent"
              data={departmentOptions}
            />
            <div className="rounded-sm border-[rgb(var(--c-border))]">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Designation Level')}</label>
              <MultiSelectDropdown
 options={designationLevelOptions}
 value={selectedLevels}
 onChange={setSelectedLevels}
 placeholder={t('uiLabel.All levels')}
 className=""
              />
            </div>

          </div>

          {bonusTitle === "Other" && (
            <div className="rounded-sm border-[rgb(var(--c-border))]">
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Custom Bonus Title')}</label>
              <InputElement value={customBonusTitle} onChange={(e) => { setCustomBonusTitle(e.target.value); setEmployees([]); }} className="w-full" />
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1fr_auto]">



          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 rounded-sm border border-dashed border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-4 py-3 text-sm text-slate-700 dark:text-slate-200 md:grid-cols-3">
            <div>
              <span className="text-slate-500 dark:text-slate-400">{t('uiLabel.Bonus Title')}</span>
              <div className="font-semibold text-slate-900 dark:text-slate-100">{resolvedBonusTitle || t('hrmBonus.notSelected')}</div>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">{t('uiLabel.Bonus Month')}</span>
              <div className="font-semibold text-slate-900 dark:text-slate-100">{monthText || t('hrmBonus.notSelected')}</div>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">{t('uiLabel.Rate')}</span>
              <div className="font-semibold text-slate-900 dark:text-slate-100">{resolvedPercent.toFixed(2)}%</div>
            </div>
          </div>
        </div>

        {employees.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* <div className="border border-[rgb(var(--c-border))] bg-white px-5 py-4 shadow-sm dark:bg-slate-800">
                <div className="text-sm text-slate-500 dark:text-slate-400">{t('uiLabel.Total Basic Salary')}</div>
                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{thousandSeparator(totalBasic)}</div>
              </div> */}
              {/* <div className="border border-[rgb(var(--c-border))] bg-white px-5 py-4 shadow-sm dark:bg-slate-800">
                <div className="text-sm text-slate-500 dark:text-slate-400">{t('uiLabel.Total Bonus Amount')}</div>
                <div className="mt-2 text-2xl font-bold text-blue-600 dark:text-blue-400">{thousandSeparator(totalBonus)}</div>
              </div> */}
              {/* <div className="border border-[rgb(var(--c-border))] bg-white px-5 py-4 shadow-sm dark:bg-slate-800">
                <div className="text-sm text-slate-500 dark:text-slate-400">{t('uiLabel.Employees in Batch')}</div>
                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{totalEmployees}</div>
              </div> */}
            </div>

            <div className={`${CARD} p-3 shadow-sm sm:p-5`}>
              <Table columns={columns} data={employees} perPage={20} />
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        show={showConfirm}
        title={t('hrmBonus.confirmTitle')}
        message={
          <>
            {t('hrmBonus.createBatch')}
            <span className="mt-1 block font-bold">{resolvedBonusTitle}</span>
            <span className="mt-1 block text-sm font-normal text-slate-600">
              {t('hrmBonus.confirmSummary', { month: monthText || "-", employees: totalEmployees, amount: thousandSeparator(totalBonus) })}
            </span>
          </>
        }
        loading={saveButtonLoading}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleGenerate}
        className="bg-primary hover:bg-primary/90"
      />

      <ConfirmModal
        show={showDeleteConfirm}
        title={t('uiLabel.Remove Employee')}
        message={
          <>
            {t('hrmBonus.removeFromList')}
            <span className="mt-1 block font-bold">{personNameOf(selectedDeleteEmployee) || "-"}</span>
            <span className="mt-1 block text-sm font-normal text-slate-600">
              {localField(selectedDeleteEmployee, 'designation_name') || t('uiLabel.Employee')}
            </span>
          </>
        }
        loading={false}
        onCancel={() => {
          setShowDeleteConfirm(false);
          setSelectedDeleteEmployee(null);
        }}
        onConfirm={handleDeleteConfirmed}
        className="bg-danger hover:bg-danger/90"
      />
    </>
  );
};

export default FestivalBonusGenerate;
