import React, { useEffect, useState } from 'react';
import { failureReason } from '../../../../lib/whyFailed/serverErrors';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { FiArrowRight, FiList, FiSave } from 'react-icons/fi';
import routes from '../../../services/appRoutes';
import { toast } from 'react-toastify';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { isPayable, status } from '../../../utils/fields/DataConstant';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { fetchEmployeeSettings, storeEmployee, updateEmployee } from './employeeSlice';
import { fetchAttendancePolicies, fetchAttendanceShifts } from '../attendance/attendanceSlice';
import dayjs from 'dayjs';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { StepCard, StepFooter, stepClass } from '../../../utils/components/FormSteps';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';

const EMPLOYEE_STEPS = ['hrmEmployeeForm.stepPersonal', 'hrmEmployeeForm.stepEmployment', 'hrmEmployeeForm.stepSalary'];
import { useNavigate } from 'react-router-dom';
import BilingualInput from '../../../utils/fields/BilingualInput';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import StepRail from '../../../utils/others/StepRail';
import { rl } from '../../../../i18n/reportLabel';
import EmployeePhotoField, { bloodGroupOptions, uploadEmployeePhoto } from './EmployeePhotoField';

const employmentTypes = [
  { id: 'monthly', name: 'hrmEmployeeForm.typeMonthly' },
  { id: 'daily', name: 'hrmEmployeeForm.typeDaily' },
  { id: 'shifting', name: 'hrmEmployeeForm.typeShifting' },
];

const yesNo = [
  { id: 1, name: 'hrmEmployeeForm.yes' },
  { id: 0, name: 'hrmEmployeeForm.no' },
];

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
      dob: '',
      joining_date: '',
      designation: '8',
      branch: '',
      qualification: '',
      status: '',
      sex: '1',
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
      /**
       * The id the face terminal knows this person by. Left empty, the terminal
       * has nothing to file a punch under until it is filled in on the
       * Attendance Devices screen -- see the Unmatched Punches list.
       */
      device_employee_code: '',
    };
  }
}

const EmployeeCreate = ({ user }: any) => {
  const navigate = useNavigate();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const employeeSettings = useSelector((state: any) => state.employees);
  const attendance = useSelector((state: any) => state.attendance);
  const dispatch = useDispatch<any>();

  // Blade-like: dob + joining date
  const [startDate, setStartDate] = useState<Date | null>(null); // Joining Date
  const [endDate, setEndDate] = useState<Date | null>(null); // Joining Date 

  const [branchId, setBranchId] = useState<number | null>(null);
  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [designation, setDesignation] = useState<any[]>([]);
  const [sex, setSex] = useState<any[]>([]);
  const [isSelected, setIsSelected] = useState<number | string>('');
  const [saveLoading, setSaveLoading] = useState(false);
  const [step, setStep] = useState(0);
  // Set once step 1 is saved: steps 2 and 3 update this same employee.
  const [savedId, setSavedId] = useState<number | null>(null);
  // Uploaded on its own once the employee has an id (it needs one).
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);

  const [formData, setFormData] = useState<any>(EmployeeFormModel.create());
  const { localCode, localName } = useLanguage();
  const { t } = useTranslation('common');
  const steps = EMPLOYEE_STEPS.map((s) => t(s));
  const tr = (list: any[]) => list.map((o) => ({ ...o, name: t(o.name) }));
  const shifts = Array.isArray(attendance?.shifts) ? attendance.shifts : [];
  const policies = Array.isArray(attendance?.policies) ? attendance.policies : [];

  /* ================= INIT ================= */
  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(fetchEmployeeSettings());
    dispatch(fetchAttendanceShifts());
    dispatch(fetchAttendancePolicies());

    const bId = user?.branch_id ?? user?.user?.branch_id ?? null;

    setIsSelected(bId ?? '');
    setBranchId(bId ?? null);
  }, [dispatch, user]);

  /* ================= SETTINGS DATA (keep your mapping) ================= */
  useEffect(() => {
    // ✅ mapping same as you wrote (not changing your structure)
    setDropdownData(employeeSettings?.employeeSettings?.data?.data?.branchs || []);
    setDesignation(employeeSettings?.employeeSettings?.data?.data?.designation || []);
    setSex(employeeSettings?.employeeSettings?.data?.data?.sex || []);

    const bId = user?.branch_id ?? user?.user?.branch_id ?? null;
    setBranchId(bId ?? null);
  }, [employeeSettings, user]);


  /* ================= HANDLERS ================= */

  // ✅ One handler works for InputElement + DropdownCommon (if they emit event)
  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  // ✅ keep your dropdown handler (same behavior)
  const handleOnSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  // ✅ Date of Birth
  const handleEndDate = (d: Date | null) => {
    setEndDate(d);

    setFormData((prev: any) => ({
      ...prev,
      dob: d ? dayjs(d).format('DD/MM/YYYY') : '',
    }));
  };

  const handleStartDate = (d: Date | null) => {
    setStartDate(d);

    setFormData((prev: any) => ({
      ...prev,
      joining_date: d ? dayjs(d).format('DD/MM/YYYY') : '',
    }));
  }

  // ✅ Branch change -> numeric
  const handleBranchChange = (e: any) => {
    const val = Number(e.target.value);
    setBranchId(Number.isNaN(val) ? null : val);
  };

  /* ================= SAVE ================= */
  // What each step must have before it is saved. Returns the message, or ''.
  const stepProblem = (index: number): string => {
    if (index === 0) {
      if (!formData.name) return t('hrmEmployeeForm.nameRequired');
      if (!formData.father_name) return t('hrmEmployeeForm.fatherNameRequired');
      // "Enable Bangla" on: what English must have, Bangla must have too.
      if (localCode && !String(formData.name_local || '').trim()) return t('data.localRequired', { field: t('hrmEmployeeForm.name'), language: localName });
      if (localCode && !String(formData.father_name_local || '').trim()) return t('data.localRequired', { field: t('hrmEmployeeForm.fatherName'), language: localName });
      if (!formData.mobile) return t('hrmEmployeeForm.mobileRequired');
      if (!formData.dob) return t('hrmEmployeeForm.dobRequired');
      // On step 1 because the employee row cannot be made without it.
      if (!formData.joining_date) return t('hrmEmployeeForm.joiningRequired');
      if (!formData.sex) return t('hrmEmployeeForm.genderRequired');
    }
    if (index === 1 && !formData.designation) return t('hrmEmployeeForm.designationRequired');
    return '';
  };

  const buildPayload = () => ({
    name: formData.name,
    father_name: formData.father_name,
    nid: formData.nid,
    card_no: formData.card_no || null,
    blood_group: formData.blood_group || null,
    department_id: formData.department_id || null,
    grade_id: formData.grade_id || null,
    designation: formData.designation,
    qualification: formData.qualification,
    date_of_birth: formData.dob,
    joning_dt: formData.joining_date,
    present_address: formData.present_address,
    permanent_address: formData.permanent_address,
    mobile: formData.mobile,
    sex: formData.sex,
    project_id: branchId,
    status: formData.status === '' ? 0 : Number(formData.status),
    basic_salary: formData.basic_salary || '0',
    house_rent: formData.house_rent || '0',
    // Save reads medical_allowance, Update reads medical: both sent.
    medical_allowance: formData.medical || '0',
    medical: formData.medical || '0',
    others_allowance: formData.others_allowance || '0',
    loan_deduction: formData.loan_deduction || '0',
    others_deduction: formData.others_deduction || '0',
    salary_payable: formData.salary_payable || '1',
    employment_type: formData.employment_type || 'monthly',
    attendance_policy_id: formData.attendance_policy_id || null,
    default_shift_id: formData.default_shift_id || null,
    attendance_shift_id: formData.default_shift_id || null,
    overtime_eligible: Number(formData.overtime_eligible || 0),
    manual_attendance: Number(formData.manual_attendance ?? 1),
    daily_wage: formData.daily_wage || '0',
    ot_rate: formData.ot_rate || '0',
    standard_work_minutes: formData.standard_work_minutes || '480',
    employee_serial: formData.employee_serial || '0',
    device_employee_code: formData.device_employee_code || null,
    // The Bangla copies, only where the company has a local language.
    ...(localCode ? {
      name_local: formData.name_local,
      father_name_local: formData.father_name_local,
      present_address_local: formData.present_address_local,
      permanent_address_local: formData.permanent_address_local,
      qualification_local: formData.qualification_local,
    } : {}),
  });

  /**
   * Saves the step on screen, then moves on (owner, 4 Dec 2026). Step 1 makes
   * the employee; steps 2 and 3 update it -- always with the whole form, as
   * Update writes every column it is given. The last step finishes and clears.
   */
  const handleSaveStep = async () => {
    if (saveLoading) return;
    const last = step === EMPLOYEE_STEPS.length - 1;
    // The last step answers for all three: nothing half-checked is finished.
    for (let i = 0; i <= (last ? EMPLOYEE_STEPS.length - 1 : step); i++) {
      const problem = stepProblem(i);
      if (problem) {
        setStep(i);
        return toast.error(problem);
      }
    }

    setSaveLoading(true);
    try {
      let employeeId = savedId;
      if (savedId) {
        await dispatch(updateEmployee({ id: savedId, data: buildPayload() })).unwrap();
      } else {
        const response: any = await dispatch(storeEmployee(buildPayload())).unwrap();
        const newId = Number(response?.data?.data?.id ?? response?.data?.id);
        if (!newId) throw { message: t('hrmEmployeeForm.saveFailed') };
        setSavedId(newId);
        employeeId = newId;
      }

      if (photoFile && employeeId) {
        try {
          setPhotoPath(await uploadEmployeePhoto(employeeId, photoFile));
          setPhotoFile(null);
        } catch (photoErr: any) {
          // The employee is saved; the photo stays picked and goes up on the next save.
          toast.error(failureReason(photoErr) || t('employeePhoto.uploadFailed'));
        }
      }

      if (last) {
        toast.success(t('employeeSteps.finished'));
        setFormData(EmployeeFormModel.create());
        setSavedId(null);
        setPhotoFile(null);
        setPhotoPath(null);
        setStep(0);
        setStartDate(null);
        setEndDate(null);
      } else {
        toast.success(t('employeeSteps.stepSaved'));
        setStep(step + 1);
      }
    } catch (err: any) {
      if (!err?.toastReported) toast.error(failureReason(err) || t('hrmEmployeeForm.saveFailed'));
    } finally {
      setSaveLoading(false);
    }
  };

  // Steps 2 and 3 have no employee to belong to until step 1 is saved.
  const selectStep = (index: number) => {
    if (index > 0 && !savedId) {
      toast.info(t('employeeSteps.saveFirst'));
      return;
    }
    setStep(index);
  };

  // A grade whose salary structure is set prices the employee: the form's own
  // pay boxes are then not used, so they are hidden (shown again on "No grade").
  const selectedGrade = (employeeSettings?.employeeSettings?.data?.data?.grades || []).find(
    (g: any) => String(g.id) === String(formData.grade_id ?? ''),
  );
  // Only where the branch is paid by pay heads: the old engine pays the boxes.
  const payheadBranch = (employeeSettings?.employeeSettings?.data?.data?.payhead_branch_ids || []).map(String).includes(String(branchId ?? ''));
  const gradeStructureId = payheadBranch && selectedGrade?.structure_id ? Number(selectedGrade.structure_id) : null;
  const gradeName = selectedGrade ? (i18n.language !== 'en' && selectedGrade.name_local) || selectedGrade.name : '';

  return (
    <>
      <HelmetTitle title={t('hrmEmployeeForm.createTitle')} />
      <div className="p-4">
        {/* Steps across the top, as on Employee Edit. */}
        <div className="grid grid-cols-1 gap-4">
        <StepRail steps={steps} current={step} onSelect={selectStep} horizontal />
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
              label={t('hrmEmployeeForm.gender')}
              onChange={handleOnSelectChange}
              className="bg-transparent"
              value={formData.sex}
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
              defaultValue={formData?.designation?.toString() ?? ''}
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
                ...(employeeSettings?.employeeSettings?.data?.data?.departments || []).map((d: any) => ({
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
                ...(employeeSettings?.employeeSettings?.data?.data?.grades || []).map((d: any) => ({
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
                  defaultValue={isSelected.toString()}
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
              defaultValue={formData?.status.toString() ?? ''}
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
              defaultValue={formData?.salary_payable?.toString() ?? ''}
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
        </div>

        {/* ================= BUTTONS ================= */}
        <StepFooter
          steps={steps}
          current={step}
          onChange={selectStep}
          next={
            <ButtonLoading
              type="button"
              variant="primary"
              onClick={handleSaveStep}
              buttonLoading={saveLoading}
              disabled={saveLoading}
              label={savedId ? t('employeeSteps.updateNext') : t('employeeSteps.saveNext')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiArrowRight className="text-lg mr-2" />}
            />
          }
          extra={
            <ButtonLoading
              onClick={() => navigate(routes.hrms_employee_list)}
              buttonLoading={false}
              label={t('hrmEmployeeForm.employeeList')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiList className="text-lg mr-2" />}
            />
          }
          finish={
            <ButtonLoading
              onClick={handleSaveStep}
              buttonLoading={saveLoading}
              disabled={saveLoading}
              label={t('hrmEmployeeForm.save')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiSave className="text-lg mr-2" />}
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

export default EmployeeCreate;
