import React, { useEffect, useMemo, useRef, useState } from "react";
import { TAB_BAR, tabPill, TabLabel } from '../../utils/others/RouteTabs';
import { useDispatch, useSelector } from "react-redux";
import {
  FieldArray,
  useFormik,
  FormikProvider,
  getIn,
  setNestedObjectValues,
} from "formik";
import * as Yup from "yup";
import {
  FiHome,
  FiPlus,
  FiRefreshCcw,
  FiSave,
  FiTrash2, FiArrowLeft } from "react-icons/fi";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import HelmetTitle from "../../utils/others/HelmetTitle";
import InputElement from "../../utils/fields/InputElement";
import { useTranslation } from 'react-i18next';
import BilingualInput from "../../utils/fields/BilingualInput";
import DropdownCommon from "../../utils/utils-functions/DropdownCommon";
import {
  ClientType,
  nomineeRelationType,
  relationType,
  sexType,
  TrueFalse,
} from "../../utils/fields/DataConstant";
import DdlDynamicMultiline from "../../utils/utils-functions/DdlDynamicMultiline";
import { useLanguage } from "../../../i18n/useLanguage";
import InputDatePicker from "../../utils/fields/DatePicker";
import PhotoInput from "../../utils/fields/PhotoInput";
import { getDdlArea } from "../area/areaSlice";
import { getEmployeesDDL } from "../hrms/employee/employeeSlice";
import { ButtonLoading } from "../../../pages/UiElements/CustomButtons";
import { toast } from "react-toastify";
import { getSettings } from "../settings/settingsSlice";
import {
  getCustomerForEdit,
  updateCustomerFromEdit,
  setCustomerPortalPassword,
} from "./customerSlice";
import Loader from "../../../common/Loader";
import { Button } from '../../../pages/UiElements/CustomButtons';

/**
 * The API returns guarantor/nominee rows straight from the DB, so optional
 * columns arrive as `null`. Yup's `string()` rejects null and the inputs would
 * flip to uncontrolled, so every null is turned into an empty string first.
 */
const normalizeRows = (rows: any) =>
  (Array.isArray(rows) ? rows : []).map((row: any) =>
    Object.fromEntries(
      Object.entries(row ?? {}).map(([key, value]) => [key, value ?? '']),
    ),
  );

/** First human-readable message inside Formik's nested error tree. */
const firstErrorMessage = (errors: any): string | null => {
  if (!errors) return null;
  if (typeof errors === 'string') return errors;
  if (typeof errors !== 'object') return null;

  for (const value of Object.values(errors)) {
    const found = firstErrorMessage(value);
    if (found) return found;
  }

  return null;
};

const EditCustomerSupplier = () => {
  const nomineeStatusOptions = [
    { id: 'active', name: 'Active' },
    { id: 'inactive', name: 'Inactive' },
  ];
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  /**
   * The list as it was when this edit was opened -- its page, its search.
   *
   * Saving used to go to the bare list path, so an operator correcting a name
   * on page four was put back on page one. The list carries its position in the
   * query string now and hands it over on the way in; this is that address
   * coming back. Reached some other way -- a bookmark, a pasted link -- there
   * is nothing to return to, so the plain list stands in.
   */
  const returnTo = (location.state as any)?.returnTo ?? "/customer-supplier/list";
  const dispatch = useDispatch<any>();

  const area = useSelector((state: any) => state.area);
  const settings = useSelector((state: any) => state.settings);
  const employees = useSelector((state: any) => state.employees);
  const customers = useSelector((state: any) => state.customers);
  const fetchedSettingsRef = useRef(false);
  const fetchedEditIdRef = useRef<number | null>(null);

  const editCustomer = customers?.editCustomer;
  const editLoading = customers?.editLoading;
  const updating = customers?.updating;

  const guarantorEnabled = settings?.data?.branch?.have_is_guaranter === '1';
  const nomineeEnabled = settings?.data?.branch?.have_customer_nominee === '1';

  // Branch switches from Branch > Customer & Supplier Setup.
  const branchSettings = settings?.data?.branch;
  const needDateOfBirth = String(branchSettings?.need_customer_date_of_birth) === '1';
  const needSex = String(branchSettings?.need_customer_sex) === '1';
  const needOccupation = String(branchSettings?.need_customer_occupation) === '1';
  const needPermanentAddress = String(branchSettings?.need_customer_permanent_address) === '1';
  const needPhoto = String(branchSettings?.need_customer_photo) === '1';
  const needNationalId = String(branchSettings?.need_customer_national_id) === '1';
  const needNomineePhoto = String(branchSettings?.need_nominee_photo) === '1';
  // Unlike the switches above it, this one is a column on the branch rather
  // than a meta, so it arrives as a number and not as the string '1'.
  const usesBangla = String(branchSettings?.use_bangla) === '1';
  const needArea = String(branchSettings?.need_customer_area) === '1';
  /**
   * Whether this form asks which member of staff handles the customer --
   * Branch Setup's "Customer Handle By Employee". The list screen reads the
   * same switch for its own filter and column.
   */
  const needHandleByEmployee = String(branchSettings?.need_customer_handle_by_employee) === '1';
  // Same switch the Add page and the customer list read.
  const isOpeningEnabled = String(branchSettings?.is_opening) === '1';
  const { localCode, localName } = useLanguage();
  const { t } = useTranslation('common');

  /**
   * An opening balance is a one-time entry: the API posts a journal voucher
   * when it is first set and refuses any later change, because the voucher is
   * already in the books. So the field is only editable while it is still
   * zero, and is shown read-only afterwards — hiding it would leave no way to
   * see what the opening actually is.
   */
  const currentOpening = Number(editCustomer?.openingbalance ?? 0);
  const openingLocked = currentOpening !== 0;

  // Guarantor and nominee share one panel when both are on — stacked, the form
  // ran too long to see either of them whole.
  const showDetailsTabs = guarantorEnabled && nomineeEnabled;
  const [detailsTab, setDetailsTab] = useState<'guarantor' | 'nominee'>('guarantor');
  const activeDetailsTab = showDetailsTabs
    ? detailsTab
    : guarantorEnabled
      ? 'guarantor'
      : 'nominee';

  // Self-service portal password (set/reset separately from the profile update).
  const [portalPassword, setPortalPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSavePortalPassword = async () => {
    if (!portalPassword || portalPassword.length < 4) {
      toast.error(t('stockUi.customer.passwordMin'));
      return;
    }
    try {
      setSavingPassword(true);
      const res = await dispatch(
        setCustomerPortalPassword({ id: Number(id), password: portalPassword })
      ).unwrap();
      toast.success(res?.message || t('stockUi.customer.portalPasswordUpdated'));
      setPortalPassword("");
    } catch (error: any) {
      toast.error(error || t('stockUi.customer.portalPasswordFailed'));
    } finally {
      setSavingPassword(false);
    }
  };
  const areaList = Array.isArray(area?.area)
    ? area.area
    : Array.isArray(area?.area?.data)
      ? area.area.data
      : [];
  const hasSettings = Boolean(settings?.data && Object.keys(settings.data).length);

  const formatPickerDate = (date: Date | null) => {
    if (!date || Number.isNaN(date.getTime())) return '';

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  };

  const parsePickerDate = (value?: string) => {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  /* ================= LOAD NEEDED DATA ================= */
  useEffect(() => {
    if (!area?.loaded && !area?.loading) {
      dispatch(getDdlArea());
    }

    if (!hasSettings && !settings?.loading && !fetchedSettingsRef.current) {
      fetchedSettingsRef.current = true;
      dispatch(getSettings());
    }
  }, [area?.loaded, area?.loading, dispatch, hasSettings, settings?.loading]);

  /**
   * This branch's own staff, for the "handled by" picker.
   *
   * ⚠️ ONLY WHERE THE SWITCH IS ON -- the picker is not drawn otherwise, and
   * the endpoint answers 404 with "No employees found" on a branch that runs
   * no HRMS at all.
   */
  useEffect(() => {
    if (!needHandleByEmployee) return;

    dispatch(getEmployeesDDL({ branchId: String(branchSettings?.id ?? '') }));
  }, [dispatch, needHandleByEmployee, branchSettings?.id]);

  /**
   * The picker's rows, with a blank first: the field is optional, and the blank
   * is also how a customer is taken off somebody's list again.
   */
  const employeeOptions = [
    { id: "", name: "Select Employee" },
    ...(Array.isArray(employees?.employeeDDL?.data?.data)
      ? employees.employeeDDL.data.data.map((item: any) => ({
          id: item?.id?.toString() ?? "",
          name: item?.name ?? "",
        }))
      : []),
  ];

  useEffect(() => {
    const editId = Number(id);

    if (!id || Number.isNaN(editId) || fetchedEditIdRef.current === editId) {
      return;
    }

    fetchedEditIdRef.current = editId;
    dispatch(getCustomerForEdit(editId));
  }, [dispatch, id]);

  /* ================= AREA FORMAT ================= */
  const formattedAreaData = useMemo(
    () =>
      areaList.map((item: any) => ({
        value: item?.id?.toString() || "",
        label: item?.name || "",
        label_2: item?.thana_name || "",
        label_3: item?.district_name || "",
        label_4: item?.mobile || "",
        label_5: item?.manual_address || "",
      })) || [],
    [areaList]
  );

  const initialGuarantors = useMemo(
    () => normalizeRows(editCustomer?.guarantors),
    [editCustomer]
  );
  const initialNominees = useMemo(
    () => normalizeRows(editCustomer?.nominees),
    [editCustomer]
  );

  /* ================= VALIDATION ================= */
  // Hidden sections are not validated — otherwise a legacy row with a missing
  // required field blocks Update with no way to see or fix it on screen.
  const validationSchema = useMemo(
    () =>
      Yup.object().shape({
        name: Yup.string().required(t('uiLabel.Name is required')),
        // "Enable Bangla" on: what English must have, Bangla must have too.
        name_local: localCode
          ? Yup.string().required(t('data.localRequired', { field: t('uiLabel.Name'), language: localName }))
          : Yup.string().nullable(),
        address_local: localCode
          ? Yup.string().required(t('data.localRequired', { field: t('uiLabel.Address'), language: localName }))
          : Yup.string().nullable(),
        father: Yup.string().nullable(),
        mother_name: Yup.string().nullable(),
        occupation: Yup.string().nullable(),
        date_of_birth: Yup.string().nullable(),
        photo: Yup.string().nullable(),
        contact_person: Yup.string().nullable(),
        contact_number: Yup.string().nullable(),
        manual_address: Yup.string().required(t('stockUi.customer.addressRequired')),
        permanent_address: Yup.string().nullable(),
        mobile: Yup.string().required(t('stockUi.customer.mobileRequired')),
        ledger_page: Yup.string().nullable(),
        openingbalance: Yup.number()
          .typeError(t('stockUi.customer.openingNumber'))
          .nullable()
          .transform((value, original) =>
            String(original ?? "").trim() === "" ? null : value
          ),
        idfr_code: Yup.string().nullable(),
        party_type_id: Yup.string().required(t('stockUi.customer.typeRequired')),
        area_id: Yup.string().nullable(),
        customerLogin: Yup.mixed(),

        guarantors: guarantorEnabled
          ? Yup.array().of(
              Yup.object().shape({
                name: Yup.string().required(t('stockUi.customer.guarantorNameRequired')),
                father_name: Yup.string().required(t('stockUi.customer.fatherNameRequired')),
                mobile: Yup.string().required(t('stockUi.customer.mobileRequired')),
                national_id: Yup.string().nullable(),
                address: Yup.string().required(t('stockUi.customer.addressRequired')),
              })
            )
          : Yup.array(),
        nominees: nomineeEnabled
          ? Yup.array().of(
              Yup.object().shape({
                name: Yup.string().required(t('stockUi.customer.nomineeNameRequired')),
                relation: Yup.string().nullable(),
                occupation: Yup.string().nullable(),
                photo: Yup.string().nullable(),
                mother_name: Yup.string().nullable(),
                date_of_birth: Yup.string().nullable(),
                mobile: Yup.string().nullable(),
                present_address: Yup.string().nullable(),
                permanent_address: Yup.string().nullable(),
                national_id: Yup.string().nullable(),
                share_percentage: Yup.number()
                  .transform((value, originalValue) =>
                    originalValue === '' || originalValue === null ? null : value
                  )
                  .nullable()
                  .min(0, t('stockUi.customer.shareNotNegative'))
                  .max(100, t('stockUi.customer.shareMax100')),
                priority_order: Yup.number()
                  .transform((value, originalValue) =>
                    originalValue === '' || originalValue === null ? null : value
                  )
                  .nullable()
                  .min(1, t('stockUi.customer.priorityMin1')),
                guardian_name: Yup.string().nullable(),
                guardian_mobile: Yup.string().nullable(),
                status: Yup.string().nullable(),
                remarks: Yup.string().nullable(),
              })
            )
          : Yup.array(),
      }),
    [guarantorEnabled, nomineeEnabled, localCode, localName, t]
  );

  /* ================= FORM ================= */
  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      // ----- keep same fields as Add page -----
      name: editCustomer?.name ?? "",
      name_local: editCustomer?.name_local ?? "",
      bangla: editCustomer?.bangla ?? "",
      father: editCustomer?.father ?? "",
      mother_name: editCustomer?.mother_name ?? "",
      occupation: editCustomer?.occupation ?? "",
      sex: editCustomer?.sex ?? "",
      date_of_birth: editCustomer?.date_of_birth ?? "",
      photo: editCustomer?.photo ?? "",
      contact_person: editCustomer?.contact_person ?? "",
      contact_number: editCustomer?.contact_number ?? "",
      relation_id: editCustomer?.relation_id ?? "",
      manual_address: editCustomer?.manual_address ?? "",
      address_local: editCustomer?.address_local ?? "",
      permanent_address: editCustomer?.permanent_address ?? "",
      father_local: editCustomer?.father_local ?? "",
      mother_name_local: editCustomer?.mother_name_local ?? "",
      occupation_local: editCustomer?.occupation_local ?? "",
      contact_person_local: editCustomer?.contact_person_local ?? "",
      permanent_address_local: editCustomer?.permanent_address_local ?? "",
      mobile: editCustomer?.mobile ?? "",
      ledger_page: editCustomer?.ledger_page ?? "",
      openingbalance:
        editCustomer?.openingbalance === null ||
        editCustomer?.openingbalance === undefined ||
        Number(editCustomer?.openingbalance) === 0
          ? ""
          : String(editCustomer?.openingbalance),
      idfr_code: editCustomer?.idfr_code ?? "",
      national_id: editCustomer?.national_id ?? "",
      party_type_id: (editCustomer?.party_type_id ?? "").toString(),
      area_id: (editCustomer?.area_id ?? "").toString(),
      areaName: editCustomer?.areaName ?? "",
      // As a string, because a <select> compares its own option values as
      // strings: handed the number 3 the picker would show nothing chosen --
      // which is also what it shows for a customer nobody handles.
      handle_by_employee_id: (editCustomer?.handle_by_employee_id ?? "").toString(),
      customerLogin: Number(editCustomer?.customer_login ?? 0),

      // ----- guarantors & nominees -----
      guarantors: initialGuarantors,
      nominees: initialNominees,
    },
    validationSchema,
    onSubmit: async (values) => {
      try {
        /**
         * The opening is left out of the payload unless it is genuinely being
         * set now. The API treats the field's mere presence as an attempt to
         * change it and rejects the whole update once an opening exists, so
         * sending the unchanged value back would make every other edit on such
         * a customer fail. An empty string is dropped for the same reason —
         * the API reads it as a non-numeric opening rather than as "no value".
         */
        const {
          openingbalance,
          handle_by_employee_id,
          name_local,
          address_local,
          father_local,
          mother_name_local,
          occupation_local,
          contact_person_local,
          permanent_address_local,
          ...rest
        } = values as any;
        const sendsOpening =
          isOpeningEnabled && !openingLocked && String(openingbalance ?? "").trim() !== "";

        /**
         * ⚠️ AND THE HANDLED-BY FIELD IS LEFT OUT WHICHEVER WAY IT CANNOT BE
         * ANSWERED -- the branch has the switch off, or this row is a supplier
         * or an advance entry, which this form does not ask about. Sent anyway,
         * an untouched blank would take the customer off their employee's list
         * the first time somebody corrected a mobile number.
         */
        const sendsHandleByEmployee =
          needHandleByEmployee && ["1", "3"].includes(String(values.party_type_id));

        const res = await dispatch(
          updateCustomerFromEdit({
            id: Number(id),
            data: {
              ...rest,
              // Only where the company has a local language. Sent on an
              // English-only company, an untouched blank would clear a name
              // written while Bangla was on.
              ...(localCode
                ? {
                    name_local,
                    address_local,
                    father_local,
                    mother_name_local,
                    occupation_local,
                    contact_person_local,
                    permanent_address_local,
                  }
                : {}),
              ...(sendsOpening ? { openingbalance } : {}),
              ...(sendsHandleByEmployee ? { handle_by_employee_id } : {}),
            },
          })
        ).unwrap();

        toast.success(res?.message || t('stockUi.customer.updatedOk'));
        navigate(returnTo);
      } catch (error: any) {
        toast.error(error?.message || t('stockUi.customer.updateFailed'));
      }
    },
  });

  /* ================= SELECTED AREA ================= */
  const selectedArea = formattedAreaData.find(
    (opt: any) => opt.value === formik.values.area_id?.toString()
  );

  // One submission at a time: a held Ctrl+U repeats keydown, and `updating`
  // reaches this component a render late.
  const submittingRef = useRef(false);
  useEffect(() => {
    if (!updating) submittingRef.current = false;
  }, [updating]);

  /**
   * Formik silently swallows a failed validation, so surface it: touch every
   * offending field and show the first message instead of doing nothing.
   */
  const submitUpdate = async () => {
    if (submittingRef.current || updating) return;
    submittingRef.current = true;

    const errors = await formik.validateForm();

    if (Object.keys(errors).length > 0) {
      submittingRef.current = false;
      formik.setTouched(setNestedObjectValues(errors, true));

      // The offending field may sit in the tab that is out of view.
      if (showDetailsTabs) {
        if ((errors as any).guarantors) {
          setDetailsTab('guarantor');
        } else if ((errors as any).nominees) {
          setDetailsTab('nominee');
        }
      }

      toast.error(firstErrorMessage(errors) || t('stockUi.customer.fixHighlighted'));
      return;
    }

    formik.submitForm();
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitUpdate();
  };

  const handleResetForm = () => {
    formik.handleReset();
    toast.info(t('stockUi.customer.formReset'));
  };

  const fieldError = (path: string) => {
    const error = getIn(formik.errors, path);
    const touched = getIn(formik.touched, path);

    return touched && typeof error === "string" ? (
      <div className="text-red-500 text-sm">{error}</div>
    ) : null;
  };

  if (editLoading) return <Loader />;

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Edit Customers')} />

      <div className="flex justify-between mb-1">
        <div />
        {/* Back to the list where it was left, not to the top of it. */}
        <ButtonLoading
          onClick={() => navigate(returnTo)}
          buttonLoading={false}
          label={t('uiLabel.Customer List')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>

      <FormikProvider value={formik}>
        <form className="customer-form" onSubmit={handleFormSubmit}>
          {/*
            One grid for every field, one cell per field. Fixed two-field rows
            left a hole whenever the branch switched a field off; here the rest
            simply flow up into the gap.
          */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2 items-start">
            {needArea && (
              <div>
                <label className="dark:text-[rgb(var(--c-text))] text-sm text-gray-900">
                  {t('stockUi.customer.selectArea')}
                </label>
                <DdlDynamicMultiline
                  onSelect={(option: any) => {
                    formik.setFieldValue("area_id", option?.value ?? "");
                    formik.setFieldValue("areaName", option?.label ?? "");
                  }}
                  value={selectedArea || null}
                  data={formattedAreaData}
                />
                {formik.errors.area_id && formik.touched.area_id && (
                  <div className="text-red-500 text-sm">
                    {formik.errors.area_id as any}
                  </div>
                )}
              </div>
            )}

            <div className="text-left flex flex-col">
              <DropdownCommon
 id="party_type_id"
 name="party_type_id"
 label={t('stockUi.customer.selectType')}
 onChange={formik.handleChange}
 value={formik.values.party_type_id}
 className="bg-transparent"
 data={ClientType}
              />
              {formik.errors.party_type_id && formik.touched.party_type_id && (
                <div className="text-red-500 text-sm">
                  {formik.errors.party_type_id as any}
                </div>
              )}
            </div>

            {/* Who looks after this customer. Drawn after the type, because it
                is the type that decides whether it belongs here at all -- and
                read off the type being SAVED, so changing a customer into a
                supplier takes the picker away with it. */}
            {needHandleByEmployee &&
              ["1", "3"].includes(String(formik.values.party_type_id)) && (
                <div className="text-left flex flex-col">
                  <DropdownCommon
                    id="handle_by_employee_id"
                    name="handle_by_employee_id"
                    label={t('uiLabel.Handle By Employee')}
                    onChange={formik.handleChange}
                    value={formik.values.handle_by_employee_id ?? ""}
                    className="bg-transparent"
                    data={employeeOptions}
                  />
                </div>
              )}

            <div className="text-left flex flex-col">
              <BilingualInput
                name="name"
                kind="name"
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Name') })}
                label={t('uiLabel.Name')}
                value={formik.values.name}
                localValue={formik.values.name_local}
                onLocalChange={(value) => formik.setFieldValue('name_local', value)}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
              />
              {formik.touched.name && formik.errors.name && (
                <div className="text-red-500 text-sm">
                  {formik.errors.name as any}
                </div>
              )}
              {formik.touched.name_local && formik.errors.name_local && (
                <div className="text-red-500 text-sm">{formik.errors.name_local as any}</div>
              )}
            </div>
            {/* The branch keeps its ledgers in Bangla, so the name is written
                twice -- the English one for the software, this one for what is
                read out at the counter. Hidden while the company's own local
                language is on, where the field below takes its place. */}
            {!localCode && usesBangla && (
              <div className="text-left flex flex-col">
                <InputElement
                  id="bangla"
                  name="bangla"
                  placeholder="নাম লিখুন"
                  label={t('stockUi.customer.nameBangla')}
                  value={formik.values.bangla}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
              </div>
            )}
            {settings?.data?.branch?.need_relation_info === '1' && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <>
                  <div className="md:col-span-1">
                    <DropdownCommon
 id="relation_id"
 name="relation_id"
 label={t('customerLocal.relation')}
 onChange={formik.handleChange}
 value={formik.values.relation_id}
 className="bg-transparent"
 data={nomineeRelationType}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <BilingualInput
                      name="father"
                      localLabel={t('customerLocal.father')}
                      localValue={formik.values.father_local}
                      onLocalChange={(value) => formik.setFieldValue('father_local', value)}
                      placeholder={t('stockUi.customer.enterField', { field: t("uiLabel.relation's name") })}
                      label={t('stockUi.customer.relationName')}
                      value={formik.values.father}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                    />
                    {formik.touched.father && formik.errors.father && (
                      <div className="text-red-500 text-sm">{formik.errors.father as any}</div>
                    )}
                  </div>
                </>
              </div>
            )}
            {settings?.data?.branch?.need_customer_mother_name === '1' && (
              <div className="text-left flex flex-col">
                <BilingualInput
                  name="mother_name"
                  localLabel={t('customerLocal.mother_name')}
                  localValue={formik.values.mother_name_local}
                  onLocalChange={(value) => formik.setFieldValue('mother_name_local', value)}
                  placeholder={t('stockUi.customer.enterField', { field: t("uiLabel.Mother's Name") })}
                  label={t("uiLabel.Mother's Name")}
                  value={formik.values.mother_name}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.mother_name && formik.errors.mother_name && (
                  <div className="text-red-500 text-sm">{formik.errors.mother_name as any}</div>
                )}
              </div>
            )}

            {needSex && (
              <div className="text-left flex flex-col">
                <DropdownCommon
 id="sex"
 name="sex"
 label={t('uiLabel.Sex')}
 onChange={formik.handleChange}
                  // Controlled, not defaultValue: the customer arrives after the
                  // first render, and an uncontrolled select would never catch up.
 value={formik.values.sex ?? ''}
 className="bg-transparent"
 data={sexType}
                />
              </div>
            )}

            {needDateOfBirth && (
              <InputDatePicker
                id="date_of_birth"
                name="date_of_birth"
                label={t('uiLabel.Date of Birth')}
                setCurrentDate={(date) => formik.setFieldValue('date_of_birth', formatPickerDate(date))}
                className="font-medium text-sm w-full h-[2.4rem]"
                selectedDate={parsePickerDate(formik.values.date_of_birth)}
                setSelectedDate={(date) => formik.setFieldValue('date_of_birth', formatPickerDate(date))}
              />
            )}

            {needOccupation && (
              <BilingualInput
                name="occupation"
                localLabel={t('customerLocal.occupation')}
                localValue={formik.values.occupation_local}
                onLocalChange={(value) => formik.setFieldValue('occupation_local', value)}
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Occupation') })}
                label={t('uiLabel.Occupation')}
                value={formik.values.occupation}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
              />
            )}

            {settings?.data?.branch?.need_customer_contact_person === '1' && (
              <>
              <div className="text-left flex flex-col">
                <BilingualInput
                  name="contact_person"
                  localLabel={t('customerLocal.contact_person')}
                  localValue={formik.values.contact_person_local}
                  onLocalChange={(value) => formik.setFieldValue('contact_person_local', value)}
                  placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Contact Person') })}
                  label={t('uiLabel.Contact Person')}
                  value={formik.values.contact_person}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.contact_person && formik.errors.contact_person && (
                  <div className="text-red-500 text-sm">{formik.errors.contact_person as any}</div>
                )}
              </div>

              <div className="text-left flex flex-col">
                <InputElement
                  id="contact_number"
                  name="contact_number"
                  placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Contact Number') })}
                  label={t('customerLocal.contact_number')}
                  value={formik.values.contact_number}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.contact_number && formik.errors.contact_number && (
                  <div className="text-red-500 text-sm">{formik.errors.contact_number as any}</div>
                )}
              </div>
              </>
            )}

            {needNationalId && (
              <InputElement
                id="national_id"
                name="national_id"
                value={formik.values.national_id}
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.National ID') })}
                label={t('uiLabel.National ID')}
                onChange={formik.handleChange}
              />
            )}

            <div className="text-left flex flex-col">
              <InputElement
                id="mobile"
                name="mobile"
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Mobile Number') })}
                label={t('customerLocal.mobile')}
                value={formik.values.mobile}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
              />
              {formik.touched.mobile && formik.errors.mobile && (
                <div className="text-red-500 text-sm">
                  {formik.errors.mobile as any}
                </div>
              )}
            </div>

            <div className="text-left flex flex-col">
              <BilingualInput
                name="manual_address"
                localLabel={t('customerLocal.manual_address')}
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Present Address') })}
                label={t('uiLabel.Present Address')}
                value={formik.values.manual_address}
                localValue={formik.values.address_local}
                onLocalChange={(value) => formik.setFieldValue('address_local', value)}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
              />
              {formik.touched.manual_address && formik.errors.manual_address && (
                <div className="text-red-500 text-sm">
                  {formik.errors.manual_address as any}
                </div>
              )}
              {formik.touched.address_local && formik.errors.address_local && (
                <div className="text-red-500 text-sm">{formik.errors.address_local as any}</div>
              )}
            </div>

            {needPermanentAddress && (
              <BilingualInput
                name="permanent_address"
                localLabel={t('customerLocal.permanent_address')}
                localValue={formik.values.permanent_address_local}
                onLocalChange={(value) => formik.setFieldValue('permanent_address_local', value)}
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Permanent Address') })}
                label={t('uiLabel.Permanent Address')}
                value={formik.values.permanent_address}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
              />
            )}

            <InputElement
              id="ledger_page"
              name="ledger_page"
              value={formik.values.ledger_page}
              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Ledger Page') })}
              label={t('uiLabel.Ledger Page')}
              onChange={formik.handleChange}
            />

            {/* Same branch switch as the Add page, so a branch either takes
                openings in both places or in neither. */}
            {isOpeningEnabled && (
              <div>
                <InputElement
                  id="openingbalance"
                  name="openingbalance"
                  allowNegative
                  type="number"
                  step="0.01"
                  value={formik.values.openingbalance}
                  placeholder={openingLocked ? "" : t('stockUi.customer.enterField', { field: t('uiLabel.Opening') })}
                  label={t('uiLabel.Opening Balance (Optional)')}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={openingLocked}
                />
                {formik.touched.openingbalance && formik.errors.openingbalance ? (
                  <div className="mt-1 text-sm text-danger">
                    {formik.errors.openingbalance as string}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {openingLocked
                      ? t('stockUi.customer.openingLockedNote')
                      : t('stockUi.customer.openingOnceNote')}
                  </p>
                )}
              </div>
            )}

            {settings?.data?.branch?.have_customer_sl === 1 && (
              <InputElement
                id="idfr_code"
                name="idfr_code"
                value={formik.values.idfr_code}
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Customer Number') })}
                label={t('uiLabel.Customer Number')}
                onChange={formik.handleChange}
              />
            )}

            <DropdownCommon
 id="customerLogin"
 name="customerLogin"
 label={t('uiLabel.Access Customer Login')}
 selectOption={t('uiLabel.Access Customer Login')}
 onChange={formik.handleChange}
 value={formik.values.customerLogin.toString()}
 className="bg-transparent"
 data={TrueFalse}
            />

            {/* ================= PORTAL PASSWORD (self-service login) ================= */}
            {String(formik.values.customerLogin) === '1' && (
              <>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <InputElement
                    id="portalPassword"
                    name="portalPassword"
                    type="password"
                    value={portalPassword}
                    placeholder={t('uiLabel.Set / reset portal password')}
                    label={t('uiLabel.Portal Password')}
                    onChange={(e: any) => setPortalPassword(e.target.value)}
                  />
                </div>
                <ButtonLoading
                  type="button"
                  onClick={handleSavePortalPassword}
                  buttonLoading={savingPassword}
                  label={t('uiLabel.Save Password')}
                  className="whitespace-nowrap text-center pt-2 pb-2 h-[2.4rem]"
                  icon={<FiSave className="text-lg mr-2" />}
                />
              </div>
              <p className="text-xs text-gray-500 self-end pb-2">
                {t('moduleUi2.cCustSupForm.portalHelpBeforeEdit')} <span className="font-medium">/customer/login</span>{' '}
                {t('moduleUi2.cCustSupForm.portalHelpAfterEdit')}
              </p>
              </>
            )}

            {needPhoto && (
              <PhotoInput
                id="photo"
                name="photo"
                label={t('uiLabel.Photo')}
                value={formik.values.photo}
                onChange={(photo) => formik.setFieldValue('photo', photo)}
              />
            )}
          </div>

          {/* ================= GUARANTOR / NOMINEE ================= */}
          {(guarantorEnabled || nomineeEnabled) && (
            <div className="mt-4">
              {showDetailsTabs ? (
                <div className={TAB_BAR.replace('mb-3 ', '')}>
                  {[
                    { key: 'guarantor' as const, label: t('uiLabel.Guarantor Details'), count: formik.values.guarantors.length },
                    { key: 'nominee' as const, label: t('uiLabel.Nominee Details'), count: formik.values.nominees.length },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setDetailsTab(tab.key)}
                      className={tabPill(activeDetailsTab === tab.key)}
                    >
                      <TabLabel>{tab.label}{tab.count > 0 ? ` (${tab.count})` : ''}</TabLabel>
                    </button>
                  ))}
                </div>
              ) : (
                <h3 className="mb-2 font-semibold">
                  {guarantorEnabled ? t('uiLabel.Guarantor Details') : t('uiLabel.Nominee Details')}
                </h3>
              )}

              <div className={showDetailsTabs ? 'border border-t-0 border-[rgb(var(--c-border))] p-3' : ''}>
              {activeDetailsTab === 'guarantor' && guarantorEnabled && (
              <FieldArray name="guarantors">
                {({ push, remove }) => (
                  <>
                    {formik.values.guarantors.map((g: any, index: number) => (
                      <div key={index} className="border p-3 mb-2 ">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <div>
                            <InputElement
                              name={`guarantors.${index}.name`}
                              label={t('uiLabel.Name')}
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Name') })}
                              value={g.name}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`guarantors.${index}.name`)}
                          </div>
                          <div>
                            <InputElement
                              name={`guarantors.${index}.father_name`}
                              label={t('uiLabel.Father Name')}
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Father Name') })}
                              value={g.father_name}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`guarantors.${index}.father_name`)}
                          </div>
                          <div>
                            <InputElement
                              name={`guarantors.${index}.mobile`}
                              label={t('uiLabel.Mobile')}
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Mobile Number') })}
                              value={g.mobile}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`guarantors.${index}.mobile`)}
                          </div>
                          <InputElement
                            name={`guarantors.${index}.national_id`}
                            label={t('uiLabel.National ID')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.National ID') })}
                            value={g.national_id}
                            onChange={formik.handleChange}
                          />
                          <div>
                            <InputElement
                              name={`guarantors.${index}.address`}
                              label={t('uiLabel.Address')}
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Address') })}
                              value={g.address}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`guarantors.${index}.address`)}
                          </div>
                        </div>

                        <Button
                          type="button"
                          className="text-red-600 mt-2"
                          onClick={() => remove(index)}
                        >
                          <div className="flex">
                            <FiTrash2 />
                            <span className="ml-2 -mt-1">{t('uiLabel.Remove')}</span>
                          </div>
                        </Button>
                      </div>
                    ))}

                    <ButtonLoading
                      type="button"
                      label={t('uiLabel.Add Guarantor')}
                      className="flex items-center gap-2 text-blue-600 mb-4 p-2"
                      onClick={() =>
                        push({
                          name: "",
                          father_name: "",
                          mobile: "",
                          national_id: "",
                          address: "",
                        })
                      }
                      icon={<FiPlus className="text-lg mr-2" />}
                    />
                  </>
                )}
              </FieldArray>
              )}

              {activeDetailsTab === 'nominee' && nomineeEnabled && (
              <FieldArray name="nominees">
                {({ push, remove }) => (
                  <>
                    {formik.values.nominees.map((n: any, index: number) => (
                      <div key={index} className="border p-3 mb-2 ">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <div>
                            <InputElement
                              name={`nominees.${index}.name`}
                              label={t('uiLabel.Name')}
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Name') })}
                              value={n.name}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`nominees.${index}.name`)}
                          </div>
                          <DropdownCommon
 id={`nominees.${index}.relation`}
 name={`nominees.${index}.relation`}
 label={t('customerLocal.relation')}
 onChange={formik.handleChange}
 value={n.relation || ''}
 className="bg-transparent"
 data={nomineeRelationType}
                          />
                          <InputElement
                            name={`nominees.${index}.occupation`}
                            label={t('uiLabel.Occupation')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Occupation') })}
                            value={n.occupation}
                            onChange={formik.handleChange}
                          />
                          <InputDatePicker
                            id={`nominees.${index}.date_of_birth`}
                            name={`nominees.${index}.date_of_birth`}
                            label={t('uiLabel.Date of Birth')}
                            setCurrentDate={(date) =>
                              formik.setFieldValue(`nominees.${index}.date_of_birth`, formatPickerDate(date))
                            }
                            className="font-medium text-sm w-full h-[2.4rem]"
                            selectedDate={parsePickerDate(n.date_of_birth)}
                            setSelectedDate={(date) =>
                              formik.setFieldValue(`nominees.${index}.date_of_birth`, formatPickerDate(date))
                            }
                          />
                          <InputElement
                            name={`nominees.${index}.mother_name`}
                            label={t('uiLabel.Mother Name')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Mother Name') })}
                            value={n.mother_name}
                            onChange={formik.handleChange}
                          />
                          <InputElement
                            name={`nominees.${index}.mobile`}
                            label={t('uiLabel.Mobile')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Mobile Number') })}
                            value={n.mobile}
                            onChange={formik.handleChange}
                          />
                          <InputElement
                            name={`nominees.${index}.present_address`}
                            label={t('uiLabel.Present Address')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Present Address') })}
                            value={n.present_address}
                            onChange={formik.handleChange}
                          />
                          <InputElement
                            name={`nominees.${index}.permanent_address`}
                            label={t('uiLabel.Permanent Address')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Permanent Address') })}
                            value={n.permanent_address}
                            onChange={formik.handleChange}
                          />
                          <InputElement
                            name={`nominees.${index}.national_id`}
                            label={t('uiLabel.National ID')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.National ID') })}
                            value={n.national_id}
                            onChange={formik.handleChange}
                          />
                          <div>
                            <InputElement
                              name={`nominees.${index}.share_percentage`}
                              label={t('uiLabel.Share Percentage')}
                              type="number"
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Share Percentage') })}
                              value={n.share_percentage}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`nominees.${index}.share_percentage`)}
                          </div>
                          <div>
                            <InputElement
                              name={`nominees.${index}.priority_order`}
                              label={t('uiLabel.Priority Order')}
                              type="number"
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Priority Order') })}
                              value={n.priority_order}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                            />
                            {fieldError(`nominees.${index}.priority_order`)}
                          </div>

                          <InputElement
                            name={`nominees.${index}.guardian_name`}
                            label={t('uiLabel.Guardian Name')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Guardian Name') })}
                            value={n.guardian_name}
                            onChange={formik.handleChange}
                          />
                          <InputElement
                            name={`nominees.${index}.guardian_mobile`}
                            label={t('uiLabel.Guardian Mobile')}
                            placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Guardian Mobile') })}
                            value={n.guardian_mobile}
                            onChange={formik.handleChange}
                          />
                          <DropdownCommon
 id={`nominees.${index}.status`}
 name={`nominees.${index}.status`}
 label={t('uiLabel.Status')}
 onChange={formik.handleChange}
 value={n.status || 'active'}
 className="bg-transparent"
 data={nomineeStatusOptions.map((o) => ({ ...o, name: t(`uiLabel.${o.name}`) }))}
                          />
                          {needNomineePhoto && (
                            <PhotoInput
                              id={`nominees.${index}.photo`}
                              name={`nominees.${index}.photo`}
                              label={t('uiLabel.Photo')}
                              value={n.photo}
                              onChange={(photo) => formik.setFieldValue(`nominees.${index}.photo`, photo)}
                            />
                          )}
                          <div className="md:col-span-3">
                            <InputElement
                              name={`nominees.${index}.remarks`}
                              label={t('uiLabel.Remarks')}
                              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Remarks') })}
                              value={n.remarks}
                              onChange={formik.handleChange}
                            />
                          </div>
                        </div>

                        <Button
                          type="button"
                          className="text-red-600 mt-2"
                          onClick={() => remove(index)}
                        >
                          <div className="flex">
                            <FiTrash2 />
                            <span className="ml-2 -mt-1">{t('uiLabel.Remove')}</span>
                          </div>
                        </Button>
                      </div>
                    ))}

                    <ButtonLoading
                      type="button"
                      label={t('uiLabel.Add Nominee')}
                      className="flex items-center gap-2 text-blue-600 mb-4 p-2"
                      onClick={() =>
                        push({
                          name: '',
                          relation: '',
                          occupation: '',
                          photo: '',
                          mother_name: '',
                          date_of_birth: '',
                          mobile: '',
                          present_address: '',
                          permanent_address: '',
                          national_id: '',
                          share_percentage: '',
                          priority_order: '',
                          guardian_name: '',
                          guardian_mobile: '',
                          status: 'active',
                          remarks: '',
                        })
                      }
                      icon={<FiPlus className="text-lg mr-2" />}
                    />
                  </>
                )}
              </FieldArray>
              )}
              </div>
            </div>
          )}

          {/* ================= ACTIONS ================= */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
            <ButtonLoading
              type="submit"
              disabled={updating}
              buttonLoading={updating}
              label={`${t('uiLabel.Update')} (Ctrl + U)`}
              className="whitespace-nowrap text-center pt-2 pb-2"
              icon={<FiSave className="text-lg mr-2" />}
            />

            <ButtonLoading
              type="button"
              onClick={handleResetForm}
              buttonLoading={false}
              label={t('uiLabel.Reset')}
              className="whitespace-nowrap text-center pt-2 pb-2"
              icon={<FiRefreshCcw className="text-lg mr-2" />}
            />
            <ButtonLoading
              type="button"
              onClick={() => navigate(-1)}
              buttonLoading={false}
              label={t('uiLabel.Back')}
              className="whitespace-nowrap text-center pt-2 pb-2"
              icon={<FiHome className="text-lg mr-2" />}
            />
          </div>
        </form>
      </FormikProvider>
    </div>
  );
};

export default EditCustomerSupplier;
