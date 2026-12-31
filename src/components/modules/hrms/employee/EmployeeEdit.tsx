import React, { useEffect, useState } from 'react';
import { failureReason } from '../../../../lib/whyFailed/serverErrors';
import { useParams, useNavigate } from 'react-router-dom';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { FiArrowRight, FiSave, FiList } from 'react-icons/fi';
import { toast } from 'react-toastify';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { isPayable, status } from '../../../utils/fields/DataConstant';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { fetchEmployeeById, fetchEmployeeSettings, updateEmployee } from './employeeSlice';
import { fetchAttendancePolicies, fetchAttendanceShifts } from '../attendance/attendanceSlice';
import dayjs from 'dayjs';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { StepCard, StepFooter, stepClass } from '../../../utils/components/FormSteps';
import SalaryTab from '../salary-revision/SalaryTab';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import BilingualInput from '../../../utils/fields/BilingualInput';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import StepRail from '../../../utils/others/StepRail';
import { rl } from '../../../../i18n/reportLabel';
import EmployeePhotoField, { bloodGroupOptions, uploadEmployeePhoto } from './EmployeePhotoField';

const EMPLOYEE_STEPS = ['hrmEmployeeForm.stepPersonal', 'hrmEmployeeForm.stepEmployment', 'hrmEmployeeForm.stepSalary'];

const employmentTypes = [
  { id: 'monthly', name: 'hrmEmployeeForm.typeMonthly' },
  { id: 'daily', name: 'hrmEmployeeForm.typeDaily' },
  { id: 'shifting', name: 'hrmEmployeeForm.typeShifting' },
];

const yesNo = [
  { id: 1, name: 'hrmEmployeeForm.yes' },
  { id: 0, name: 'hrmEmployeeForm.no' },
];

// The API returns dates in DB datetime form ('YYYY-MM-DD HH:mm:ss'), but the
// picker/save flow expects DD/MM/YYYY. Parse either so existing dates populate.
const parseFlexibleDate = (val: any): Date | null => {
  if (!val) return null;
  let d = dayjs(val); // handles 'YYYY-MM-DD HH:mm:ss' / ISO
  if (!d.isValid()) d = dayjs(val, 'DD/MM/YYYY');
  return d.isValid() ? d.toDate() : null;
};

/* ===== SAME MODEL ===== */
class EmployeeFormModel {
  static create() {
    return {
      name: '',
      father_name: '',
      name_local: '',
      father_name_local: '',
      present_address_local: '',
      permanent_address_local: '',
      qualification_local: '',
      present_address: '',
      permanent_address: '',
      nid: '',
      card_no: '',
      blood_group: '',
      department_id: '',
      grade_id: '',
      mobile: '',
      date_of_birth: '',
      joning_dt: '',
      designation: '8',
      branch: '',
      qualification: '',
      status: '',
      sex: '',
      basic_salary: '',
      house_rent: '',
      medical: '',
      others_allowance: '',
      loan_deduction: '',
      others_deduction: '',
      salary_payable: '',
      employment_type: 'monthly',
      attendance_policy_id: '',
      default_shift_id: '',
      overtime_eligible: '0',
      manual_attendance: '1',
      daily_wage: '',
      ot_rate: '',
      standard_work_minutes: '480',
      employee_serial: '',
      /** The id the face terminal knows this person by -- see Attendance Devices. */
      device_employee_code: '',
    };
  }
}

const EmployeeEdit = ({ user }: any) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<any>();

  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const employeeState = useSelector((state: any) => state.employees);
  const attendance = useSelector((state: any) => state.attendance);

  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const [branchId, setBranchId] = useState<number | null>(null);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [designation, setDesignation] = useState<any[]>([]);
  const [sex, setSex] = useState<any[]>([]);
  const [isSelected, setIsSelected] = useState<number | string>('');
  const [saveLoading, setSaveLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);

  const [formData, setFormData] = useState<any>(EmployeeFormModel.create());
  const { localCode, localName } = useLanguage();
  const { t } = useTranslation('common');
  const steps = EMPLOYEE_STEPS.map((s) => t(s));
  const tr = (list: any[]) => list.map((o) => ({ ...o, name: t(o.name) }));
  const shifts = Array.isArray(attendance?.shifts) ? attendance.shifts : [];
  const policies = Array.isArray(attendance?.policies) ? attendance.policies : [];

  // The store still holds the last employee opened until this one arrives.
  const employeeLoaded = String(employeeState?.employee?.id ?? '') === String(id);

  /* ================= INIT ================= */
  useEffect(() => {
    setFormData(EmployeeFormModel.create());
    setPhotoPath(null);
    setPhotoFile(null);
    dispatch(getDdlProtectedBranch());
    dispatch(fetchEmployeeSettings());
    dispatch(fetchAttendanceShifts());
    dispatch(fetchAttendancePolicies());
    dispatch(fetchEmployeeById(Number(id)));
  }, [dispatch, id]);

  /* ================= LOAD SETTINGS ================= */
  useEffect(() => {
    setDropdownData(employeeState?.employeeSettings?.data?.data?.branchs || []);
    setDesignation(employeeState?.employeeSettings?.data?.data?.designation || []);
    setSex(employeeState?.employeeSettings?.data?.data?.sex || []);
  }, [employeeState]);

  /* ================= LOAD EMPLOYEE DATA ================= */
  useEffect(() => {
    const emp = employeeState?.employee;
    if (!emp || String(emp.id ?? '') !== String(id)) return;

    const dobDate = parseFlexibleDate(emp.date_of_birth);
    const joinDate = parseFlexibleDate(emp.joning_dt);

    setFormData({
      name: emp.name,
      father_name: emp.father_name,
      name_local: emp.name_local ?? '',
      father_name_local: emp.father_name_local ?? '',
      present_address_local: emp.present_address_local ?? '',
      permanent_address_local: emp.permanent_address_local ?? '',
      qualification_local: emp.qualification_local ?? '',
      present_address: emp.present_address,
      permanent_address: emp.permanent_address,
      nid: emp.nid,
      card_no: emp.card_no ?? '',
      blood_group: emp.blood_group ?? '',
      department_id: emp.department_id ?? '',
      grade_id: emp.grade_id ?? '',
      mobile: emp.mobile,
      date_of_birth: dobDate ? dayjs(dobDate).format('DD/MM/YYYY') : '',
      joning_dt: joinDate ? dayjs(joinDate).format('DD/MM/YYYY') : '',
      designation: emp.designation,
      qualification: emp.qualification,
      status: String(emp.status),
      sex: emp.sex?.id?.toString() ?? '',
      basic_salary: emp.basic_salary,
      house_rent: emp.house_rent,
      medical: emp.medical_allowance,
      others_allowance: emp.others_allowance,
      loan_deduction: emp.loan_deduction,
      others_deduction: emp.others_deduction,
      salary_payable: emp.salary_payable,
      employment_type: emp.employment_type || 'monthly',
      attendance_policy_id: emp.attendance_policy_id || '',
      default_shift_id: emp.default_shift_id || emp.attendance_shift_id || '',
      overtime_eligible: String(emp.overtime_eligible ?? 0),
      manual_attendance: String(emp.manual_attendance ?? 1),
      daily_wage: emp.daily_wage || '',
      ot_rate: emp.ot_rate || '',
      standard_work_minutes: emp.standard_work_minutes || '480',
      employee_serial: emp.employee_serial,
      device_employee_code: emp.device_employee_code || '',
    });

    setPhotoPath(emp.photo_path ?? null);
    setPhotoFile(null);
    setBranchId(emp.project_id);
    setIsSelected(emp.project_id);

    setEndDate(dobDate);
    setStartDate(joinDate);
  }, [employeeState?.employee, id]);

  /* ================= HANDLERS ================= */
  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleOnSelectChange = (e: any) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleEndDate = (d: Date | null) => {
    setEndDate(d);
    setFormData((p: any) => ({
      ...p,
      date_of_birth: d ? dayjs(d).format('DD/MM/YYYY') : '',
    }));
  };

  const handleStartDate = (d: Date | null) => {
    setStartDate(d);
    setFormData((p: any) => ({
      ...p,
      joning_dt: d ? dayjs(d).format('DD/MM/YYYY') : '',
    }));
  };

  const handleBranchChange = (e: any) => {
    const val = Number(e.target.value);
    setBranchId(Number.isNaN(val) ? null : val);
  };

  /* ================= UPDATE ================= */
  // Every step saves the whole form (owner, 4 Dec 2026): Update & Next on the
  // first two, Update on the last, which goes back to the list.
  const handleUpdate = async (goNext: boolean) => {
    if (saveLoading) return;
    if (!employeeLoaded) return toast.info(t('hrmUi.employeeStillLoading'));
    setSaveLoading(true);

    // "Enable Bangla" on: what English must have, Bangla must have too.
    if (localCode && !String(formData.name_local || '').trim()) {
      setSaveLoading(false);
      setStep(0);
      return toast.error(t('data.localRequired', { field: t('hrmEmployeeForm.name'), language: localName }));
    }
    if (localCode && !String(formData.father_name_local || '').trim()) {
      setSaveLoading(false);
      setStep(0);
      return toast.error(t('data.localRequired', { field: t('hrmEmployeeForm.fatherName'), language: localName }));
    }

    // Without a local language the Bangla copies are not sent, so an untouched
    // blank never clears one written while Bangla was on.
    const { name_local, father_name_local, present_address_local, permanent_address_local, qualification_local, ...english } = formData;
    const payload = {
      ...english,
      ...(localCode ? { name_local, father_name_local, present_address_local, permanent_address_local, qualification_local } : {}),
      project_id: branchId,
      status: Number(formData.status),
      attendance_shift_id: formData.default_shift_id || null,
      default_shift_id: formData.default_shift_id || null,
      attendance_policy_id: formData.attendance_policy_id || null,
      overtime_eligible: Number(formData.overtime_eligible || 0),
      manual_attendance: Number(formData.manual_attendance ?? 1),
    };

    try {
      const response = await dispatch(updateEmployee({ id: Number(id), data: payload })).unwrap();

      if (response?.success === true) {
        if (photoFile) {
          try {
            setPhotoPath(await uploadEmployeePhoto(Number(id), photoFile));
            setPhotoFile(null);
          } catch (photoErr: any) {
            toast.error(failureReason(photoErr) || t('employeePhoto.uploadFailed'));
          }
        }
        toast.success(t('hrmEmployeeForm.updated'));
        if (goNext) setStep((current) => current + 1);
        else setTimeout(() => navigate('/hrms/employees'), 300);
      } else {
        toast.info(failureReason(response) || t('hrmEmployeeForm.wentWrong'));
      }

    } catch (err: any) {
      // The server's reason ("Card No 101 already belongs to …"), not a bare "could not update".
      if (!err?.toastReported) toast.error(failureReason(err) || t('hrmEmployeeForm.updateFailed'));
    } finally {
      setSaveLoading(false);
    }
  };

  // if (employeeState.loading) return <Loader />;

  /* ================= JSX (UNCHANGED UI) ================= */
  // A grade whose salary structure is set prices the employee: the form's own
  // pay boxes are then not used, so they are hidden (shown again on "No grade").
  const selectedGrade = (employeeState?.employeeSettings?.data?.data?.grades || []).find(
    (g: any) => String(g.id) === String(formData.grade_id ?? ''),
  );
  // Only where the branch is paid by pay heads: the old engine pays the boxes.
  const payheadBranch = (employeeState?.employeeSettings?.data?.data?.payhead_branch_ids || []).map(String).includes(String(branchId ?? ''));
  const gradeStructureId = payheadBranch && selectedGrade?.structure_id ? Number(selectedGrade.structure_id) : null;
  const gradeName = selectedGrade ? (i18n.language !== 'en' && selectedGrade.name_local) || selectedGrade.name : '';

  return (
    <>
      <HelmetTitle title={t('hrmEmployeeForm.editTitle')}>
        {/* Whose record this is, beside the heading. */}
        {employeeLoaded && employeeState?.employee?.name ? (
          <span className="rounded-sm bg-[rgb(var(--c-surface))] px-2 py-0.5 text-base font-semibold text-[rgb(var(--c-primary,var(--c-text)))]">
            {(i18n.language !== 'en' && employeeState.employee.name_local) || employeeState.employee.name}
            {employeeState.employee.card_no ? ` (${employeeState.employee.card_no})` : ''}
          </span>
        ) : null}
      </HelmetTitle>
      {employeeState.loading && (
        <Loader />
      )}
      <div className="p-4">
        {/* Steps across the top. */}
        <div className="grid grid-cols-1 gap-4">
        <StepRail steps={steps} current={step} onSelect={setStep} horizontal />
        <div className="min-w-0">
        <StepCard title={steps[step]}>
          <div className={stepClass(0, step)}>
            <BilingualInput
              placeholder={t('hrmEmployeeForm.namePh')}
              label={t('hrmEmployeeForm.name')}
              name="name"
              value={formData.name}
              onChange={handleChange}
              kind="name"
              localValue={formData.name_local || ''}
              onLocalChange={(value) => setFormData((prev: any) => ({ ...prev, name_local: value }))}
            />
            <BilingualInput
              placeholder={t('hrmEmployeeForm.fatherNamePh')}
              label={t('hrmEmployeeForm.fatherName')}
              name="father_name"
              value={formData.father_name}
              onChange={handleChange}
              localLabel={t('employeeLocal.father_name')}
              localValue={formData.father_name_local || ''}
              onLocalChange={(value) => setFormData((prev: any) => ({ ...prev, father_name_local: value }))}
            />
            <InputElement
              id="nid"
              placeholder={t('hrmEmployeeForm.nidPh')}
              label={t('hrmEmployeeForm.nid')}
              name="nid"
              localDigits
              value={formData.nid}
              onChange={handleChange}
            />
            <InputElement
              id="card_no"
              placeholder={t('hrmEmployeeForm.cardNoPh')}
              label={rl('Card No')}
              name="card_no"
              localDigits
              value={formData.card_no || ''}
              onChange={handleChange}
            />
            <DropdownCommon
              id="blood_group"
              name="blood_group"
              label={t('employeePhoto.bloodGroup')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.blood_group || ''}
              data={bloodGroupOptions(t('employeePhoto.selectBloodGroup'))}
            />
            <EmployeePhotoField photoPath={photoPath} file={photoFile} onChange={setPhotoFile} />
            <div>
              <label className={FIELD_LABEL}>{t('hrmEmployeeForm.dob')}</label>
              <InputDatePicker
                placeholder={t('hrmEmployeeForm.dob')}
                setCurrentDate={handleEndDate}
                className="font-medium text-sm w-full "
                selectedDate={endDate}
                setSelectedDate={setEndDate}
              />
            </div>
            <div>
              <label className={FIELD_LABEL}>{t('hrmEmployeeForm.joiningDate')}</label>
              <InputDatePicker
                placeholder={t('hrmEmployeeForm.joiningDate')}
                setCurrentDate={handleStartDate}
                className="font-medium text-sm w-full "
                selectedDate={startDate}
                setSelectedDate={setStartDate}
              />
            </div>
            <DropdownCommon
              id="sex"
              name="sex"
              label={t('hrmEmployeeForm.selectSex')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.sex?.toString() ?? ''}
              data={sex}
            />
            <InputElement
              placeholder={t('hrmEmployeeForm.mobilePh')}
              id="mobile"
              label={t('hrmEmployeeForm.mobile')}
              name="mobile"
              localDigits
              value={formData.mobile}
              onChange={handleChange}
            />
            <BilingualInput
              placeholder={t('hrmEmployeeForm.presentAddressPh')}
              label={t('hrmEmployeeForm.presentAddress')}
              name="present_address"
              value={formData.present_address}
              onChange={handleChange}
              localLabel={t('employeeLocal.present_address')}
              localValue={formData.present_address_local || ''}
              onLocalChange={(value) => setFormData((prev: any) => ({ ...prev, present_address_local: value }))}
            />
            <BilingualInput
              placeholder={t('hrmEmployeeForm.permanentAddressPh')}
              label={t('hrmEmployeeForm.permanentAddress')}
              name="permanent_address"
              value={formData.permanent_address}
              onChange={handleChange}
              localLabel={t('employeeLocal.permanent_address')}
              localValue={formData.permanent_address_local || ''}
              onLocalChange={(value) => setFormData((prev: any) => ({ ...prev, permanent_address_local: value }))}
            />
            <BilingualInput
              placeholder={t('hrmEmployeeForm.qualificationPh')}
              label={t('hrmEmployeeForm.qualification')}
              name="qualification"
              value={formData.qualification}
              onChange={handleChange}
              localLabel={t('employeeLocal.qualification')}
              localValue={formData.qualification_local || ''}
              onLocalChange={(value) => setFormData((prev: any) => ({ ...prev, qualification_local: value }))}
            />
          </div>
          <div className={stepClass(1, step)}>
            <DropdownCommon
              id="designation"
              name="designation"
              label={t('hrmEmployeeForm.selectDesignation')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.designation?.toString() ?? ''}
              data={designation}
            />
            {/* Optional: an employee may sit in no department. */}
            <DropdownCommon
              id="department_id"
              name="department_id"
              label={t('department.selectLabel')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.department_id?.toString() ?? ''}
              data={[
                { id: '', name: t('department.none') },
                ...(employeeState?.employeeSettings?.data?.data?.departments || []).map((d: any) => ({
                  id: d.id,
                  name: (i18n.language !== 'en' && d.name_local) || d.name,
                })),
              ]}
            />
            {/* Optional: an employee may sit in no grade. */}
            <DropdownCommon
              id="grade_id"
              name="grade_id"
              label={t('grade.selectLabel')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.grade_id?.toString() ?? ''}
              data={[
                { id: '', name: t('grade.none') },
                ...(employeeState?.employeeSettings?.data?.data?.grades || []).map((d: any) => ({
                  id: d.id,
                  name: (i18n.language !== 'en' && d.name_local) || d.name,
                })),
              ]}
            />
            <div>
              <label className={FIELD_LABEL}>{t('hrmEmployeeForm.selectBranch')}</label>
              <div className="w-full">
                {branchDdlData.isLoading === true ? <Loader /> : null}
                <BranchDropdown
                  id="branch"
                  name="branch"
                  defaultValue={isSelected}
                  onChange={handleBranchChange}
                  className="w-full font-medium text-sm p-1.5"
                  branchDdl={dropdownData}
                />
              </div>
            </div>
            <DropdownCommon
              id="status"
              name="status"
              label={t('hrmEmployeeForm.status')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.status?.toString() ?? ''}
              data={status}
            />
            <DropdownCommon
              id="employment_type"
              name="employment_type"
              label={t('hrmEmployeeForm.attendanceType')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.employment_type}
              data={tr(employmentTypes)}
              description={gradeStructureId && formData.employment_type === 'daily' ? <span className="text-red-600">{t('hrmEmployeeForm.gradeDailyWarn')}</span> : undefined}
            />
            <DropdownCommon
              id="attendance_policy_id"
              name="attendance_policy_id"
              label={t('hrmEmployeeForm.attendancePolicy')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.attendance_policy_id?.toString() ?? ''}
              data={[{ id: '', name: t('hrmEmployeeForm.selectPolicy') }, ...policies]}
            />
            <DropdownCommon
              id="default_shift_id"
              name="default_shift_id"
              label={t('hrmEmployeeForm.defaultShift')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.default_shift_id?.toString() ?? ''}
              data={[{ id: '', name: t('hrmEmployeeForm.selectShift') }, ...shifts]}
            />
            <DropdownCommon
              id="manual_attendance"
              name="manual_attendance"
              label={t('hrmEmployeeForm.showInRegister')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.manual_attendance?.toString() ?? '1'}
              data={tr(yesNo)}
              description={String(formData.manual_attendance ?? '1') === '0' ? <span className="text-red-600">{t('hrmEmployeeForm.notInRegisterWarn')}</span> : undefined}
            />
            <DropdownCommon
              id="overtime_eligible"
              name="overtime_eligible"
              label={t('hrmEmployeeForm.overtimeEligible')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.overtime_eligible?.toString() ?? '0'}
              data={tr(yesNo)}
            />
            <InputElement
              id="standard_work_minutes"
              label={t('hrmEmployeeForm.standardMinutes')}
              name="standard_work_minutes"
              type="number"
              value={formData.standard_work_minutes}
              onChange={handleChange}
            />
            <InputElement
              id="device_employee_code"
              label={t('hrmEmployeeForm.deviceCode')}
              name="device_employee_code"
              value={formData.device_employee_code}
              onChange={handleChange}
              placeholder={t('hrmEmployeeForm.deviceCodePh')}
            />
          </div>
          <div className={stepClass(2, step)}>
            <DropdownCommon
              id="salary_payable"
              name="salary_payable"
              label={t('hrmEmployeeForm.isPayable')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.salary_payable?.toString() ?? ''}
              data={isPayable}
            />
            {gradeStructureId ? (
              <div className="order-first md:col-span-2 lg:col-span-3 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-2 text-sm">
                <div className="font-semibold">{t('hrmEmployeeForm.gradePays', { grade: gradeName })}</div>
                <div className="text-xs text-[rgb(var(--c-text-muted))]">{t('hrmEmployeeForm.gradePaysHint')}</div>
              </div>
            ) : (
              <>
            <InputElement
              placeholder={t('hrmEmployeeForm.basicSalaryPh')}
              id="basic_salary"
              label={t('hrmEmployeeForm.basicSalary')}
              name="basic_salary"
              localDigits
              value={formData.basic_salary}
              onChange={handleChange}
            />
            <InputElement
              placeholder={t('hrmEmployeeForm.houseRentPh')}
              id="house_rent"
              label={t('hrmEmployeeForm.houseRent')}
              name="house_rent"
              localDigits
              value={formData.house_rent}
              onChange={handleChange}
            />
            <InputElement
              placeholder={t('hrmEmployeeForm.medicalPh')}
              id="medical"
              label={t('hrmEmployeeForm.medical')}
              name="medical"
              localDigits
              value={formData.medical}
              onChange={handleChange}
            />
            <InputElement
              placeholder={t('hrmEmployeeForm.othersAllowancePh')}
              id="others_allowance"
              label={t('hrmEmployeeForm.othersAllowance')}
              name="others_allowance"
              localDigits
              value={formData.others_allowance}
              onChange={handleChange}
            />
            <InputElement
              id="daily_wage"
              label={t('hrmEmployeeForm.dailyWage')}
              name="daily_wage"
              localDigits
              type="number"
              value={formData.daily_wage}
              onChange={handleChange}
            />
              </>
            )}
            <InputElement
              id="ot_rate"
              label={t('hrmEmployeeForm.otRate')}
              name="ot_rate"
              localDigits
              type="number"
              value={formData.ot_rate}
              onChange={handleChange}
              description={gradeStructureId ? t('hrmEmployeeForm.otRateGradeHint') : undefined}
            />
            {gradeStructureId ? null : (
              <>
            <InputElement
              placeholder={t('hrmEmployeeForm.loanDeductionPh')}
              id="loan_deduction"
              label={t('hrmEmployeeForm.loanDeduction')}
              name="loan_deduction"
              localDigits
              value={formData.loan_deduction}
              onChange={handleChange}
            />
            <InputElement
              placeholder={t('hrmEmployeeForm.othersDeductionPh')}
              id="others_deduction"
              label={t('hrmEmployeeForm.othersDeduction')}
              name="others_deduction"
              localDigits
              value={formData.others_deduction}
              onChange={handleChange}
            />
              </>
            )}
            <InputElement
              id="employee_serial"
              label={t('hrmEmployeeForm.serial')}
              name="employee_serial"
              localDigits
              value={formData.employee_serial}
              onChange={handleChange}
            />

            {/* The component-based salary, effective dated. It writes the same
                two legacy columns as the Basic / Others boxes above, so an
                operator can use either while the old engine is still live. */}
            <SalaryTab employeeId={id ? Number(id) : null} gradeStructureId={gradeStructureId} />
          </div>
          <StepFooter
            steps={steps}
            current={step}
            onChange={setStep}
            next={
              <ButtonLoading
                type="button"
                variant="primary"
                onClick={() => handleUpdate(true)}
                buttonLoading={saveLoading}
                disabled={saveLoading}
                label={t('employeeSteps.updateNext')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiArrowRight className="text-lg mr-2" />}
              />
            }
            finish={
              <ButtonLoading
                type="button"
                onClick={() => handleUpdate(false)}
                buttonLoading={saveLoading}
                disabled={saveLoading}
                label={t('hrmEmployeeForm.update')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiSave className="text-lg mr-2" />}
              />
            }
            extra={
              <ButtonLoading
                onClick={() => navigate('/hrms/employees')}
                buttonLoading={false}
                label={t('hrmEmployeeForm.employeeList')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiList className="text-lg mr-2" />}
              />
            }
          />
        </StepCard>
        </div>
        </div>
      </div>
    </>
  );
};

export default EmployeeEdit;
