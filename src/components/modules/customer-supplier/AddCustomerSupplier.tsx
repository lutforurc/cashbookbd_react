import { SURFACE } from '../../../theme/surfaceStyles';
import { TAB_BAR, tabPill, TabLabel } from '../../utils/others/RouteTabs';
import { buttonClass } from '../../../theme/buttonStyles';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FieldArray, useFormik, FormikProvider } from 'formik';
import * as Yup from 'yup';
import { FiHome, FiPlus, FiRefreshCcw, FiSave, FiTrash2, FiArrowLeft } from 'react-icons/fi';

import HelmetTitle from '../../utils/others/HelmetTitle';
import InputElement from '../../utils/fields/InputElement';
import { useTranslation } from 'react-i18next';
import BilingualInput from '../../utils/fields/BilingualInput';
import ToggleSwitch from '../../utils/fields/ToggleSwitch';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { ClientType, nomineeRelationType, relationType, sexType, TrueFalse } from '../../utils/fields/DataConstant';
import DdlDynamicMultiline from '../../utils/utils-functions/DdlDynamicMultiline';
import { getDdlArea } from '../area/areaSlice';
import { getEmployeesDDL } from '../hrms/employee/employeeSlice';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { storeCustomer } from './customerSlice';
import { toast } from 'react-toastify';
import InputDatePicker from '../../utils/fields/DatePicker';
import PhotoInput from '../../utils/fields/PhotoInput';
import httpService from '../../services/httpService';
import { API_CUSTOMER_MOBILE_CHECK_URL, API_NEXT_CUSTOMER_NUMBER_URL } from '../../services/apiRoutes';
import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';
import useCtrlS from '../../utils/hooks/useCtrlS';
import { useLanguage } from '../../../i18n/useLanguage';

type DuplicateWarning = {
  mobile: string;
  items: any[];
  values: any;
  resetForm: (nextState?: any) => void;
} | null;

type MobileDuplicateState = {
  checking: boolean;
  exists: boolean;
  mobile: string;
  items: any[];
  error: string;
};

const AddCustomerSupplier = () => {
  const mobileFormat = useMobileFormat();
  const { t } = useTranslation('common');
  const nomineeStatusOptions = [
    { id: 'active', name: t('uiLabel.Active') },
    { id: 'inactive', name: t('uiLabel.Inactive') },
  ];
  const area = useSelector((state: any) => state.area);
  const settings = useSelector((state: any) => state.settings);
  const employees = useSelector((state: any) => state.employees);
  const { localCode, localName } = useLanguage();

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
   * Whether the form asks which member of staff handles this customer --
   * Branch Setup's "Customer Handle By Employee". The list screen reads the
   * same switch for its own filter and column.
   */
  const needHandleByEmployee = String(branchSettings?.need_customer_handle_by_employee) === '1';
  // The same switch the customer list reads before showing its Opening column.
  const isOpeningEnabled = String(branchSettings?.is_opening) === '1';

  // Guarantor and nominee share one panel when both are on — stacked, the form
  // ran too long to see either of them whole.
  const guarantorEnabled = branchSettings?.have_is_guaranter === '1';
  const nomineeEnabled = branchSettings?.have_customer_nominee === '1';
  const showDetailsTabs = guarantorEnabled && nomineeEnabled;
  const [detailsTab, setDetailsTab] = useState<'guarantor' | 'nominee'>('guarantor');
  const activeDetailsTab = showDetailsTabs
    ? detailsTab
    : guarantorEnabled
      ? 'guarantor'
      : 'nominee';

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [buttonLoading, setButtonLoading] = useState(false);
  // "The address is the same one" -- see the tick box beside Permanent Address.
  const [sameAsPresentAddress, setSameAsPresentAddress] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateWarning>(null);
  const [mobileDuplicate, setMobileDuplicate] = useState<MobileDuplicateState>({
    checking: false,
    exists: false,
    mobile: '',
    items: [],
    error: '',
  });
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

  useEffect(() => {
    // Asked afresh: an area added a moment ago must be offered here.
    dispatch(getDdlArea({ searchName: '', force: true }));
  }, [dispatch]);

  /**
   * Customer Number starts filled with the next free number (highest + 1), as
   * the Blade add-party screen does. Bumped after every save and Reset so the
   * next customer gets a fresh one; the user may still type over it.
   */
  const hasCustomerSl = Number(branchSettings?.have_customer_sl) === 1;
  const [customerNumberTick, setCustomerNumberTick] = useState(0);
  const refreshCustomerNumber = () => setCustomerNumberTick((n) => n + 1);

  /**
   * This branch's own staff, for the "handled by" picker.
   *
   * ⚠️ ONLY WHERE THE SWITCH IS ON. The endpoint answers 404 with "No employees
   * found" on a branch that runs no HRMS, and the picker would not be drawn
   * anyway -- so on eight visits in ten this is a request whose answer is
   * thrown away, into a slice four other screens share.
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
    { id: '', name: t('uiLabel.Select Employee') },
    ...(Array.isArray(employees?.employeeDDL?.data?.data)
      ? employees.employeeDDL.data.data.map((item: any) => ({
          id: item?.id?.toString() ?? '',
          name: item?.name ?? '',
        }))
      : []),
  ];

  const formattedAreaData = useMemo(
    () =>
      (Array.isArray(area?.area) ? area.area : area?.area?.data ?? []).map((item: any) => ({
        value: item?.id?.toString() || '',
        label: item?.name || '',
        label_2: item?.thana_name || '',
        label_3: item?.district_name || '',
        label_4: item?.mobile || '',
        label_5: item?.manual_address || '',
      })),
    [area?.area],
  );

  const validationSchema = Yup.object().shape({
    name: Yup.string().required(t('uiLabel.Name is required')),
    // "Enable Bangla" on: what English must have, Bangla must have too.
    name_local: localCode
      ? Yup.string().required(t('data.localRequired', { field: t('uiLabel.Name'), language: localName }))
      : Yup.string().nullable(),
    address_local: localCode
      ? Yup.string().required(t('data.localRequired', { field: t('uiLabel.Address'), language: localName }))
      : Yup.string().nullable(),
    father: Yup.string(),
    mother_name: Yup.string(),
    occupation: Yup.string(),
    date_of_birth: Yup.string(),
    photo: Yup.string(),
    contact_person: Yup.string(),
    contact_number: Yup.string(),
    manual_address: Yup.string().required(t('stockUi.customer.addressRequired')),
    permanent_address: Yup.string(),
    mobile: Yup.string().required(t('stockUi.customer.mobileRequired')),
    ledger_page: Yup.string(), // ✅ no `.required()`
    openingbalance: Yup.number()
      .typeError(t('stockUi.customer.openingNumber'))
      .nullable()
      .transform((value, original) => (String(original).trim() === '' ? null : value)),
    idfr_code: Yup.string(), // ✅ no `.required()` 
    type_id: Yup.string().required(t('stockUi.customer.typeRequired')),
    area_id: Yup.string(), //.required('Area is required'),
    customerLogin: Yup.mixed(),
    password: Yup.string().min(4, t('stockUi.customer.passwordMin')),

    /* 🔥 GUARANTORS */
    guarantors: Yup.array().of(
      Yup.object().shape({
        name: Yup.string().required(t('stockUi.customer.guarantorNameRequired')),
        father_name: Yup.string().required(t('stockUi.customer.fatherNameRequired')),
        mobile: Yup.string().required(t('stockUi.customer.mobileRequired')),
        national_id: Yup.string(),
        address: Yup.string().required(t('stockUi.customer.addressRequired')),
      }),
    ),
    nominees: Yup.array().of(
      Yup.object().shape({
        name: Yup.string().required(t('stockUi.customer.nomineeNameRequired')),
        relation: Yup.string(),
        occupation: Yup.string(),
        photo: Yup.string(),
        date_of_birth: Yup.string(),
        mobile: Yup.string(),
        present_address: Yup.string(),
        permanent_address: Yup.string(),
        national_id: Yup.string(),
        share_percentage: Yup.number()
          .transform((value, originalValue) => (originalValue === '' ? null : value))
          .nullable()
          .min(0, t('stockUi.customer.shareNotNegative'))
          .max(100, t('stockUi.customer.shareMax100')),
        priority_order: Yup.number()
          .transform((value, originalValue) => (originalValue === '' ? null : value))
          .nullable()
          .min(1, t('stockUi.customer.priorityMin1')),

        guardian_name: Yup.string(),
        guardian_mobile: Yup.string(),
        status: Yup.string(),
        remarks: Yup.string(),
      }),
    ),
  });

  const initialCustomerValues = {
    name: '',
    name_local: '',
    bangla: '',
    father: '',
    mother_name: '',
    occupation: '',
    sex: '',
    date_of_birth: '',
    photo: '',
    contact_person: '',
    contact_number: '',
    relation_id: '',
    manual_address: '',
    address_local: '',
    permanent_address: '',
    father_local: '',
    mother_name_local: '',
    occupation_local: '',
    contact_person_local: '',
    permanent_address_local: '',
    mobile: '',
    ledger_page: '',
    openingbalance: '',
    idfr_code: '',
    national_id: '',
    type_id: '',
    area_id: '',
    areaName: '',
    // An hrm_employees.id, or '' for nobody. Optional, so no Yup rule: the
    // branch asks who handles a customer, it does not insist on an answer.
    handle_by_employee_id: '',
    customerLogin: 0,
    password: '',
    guarantors: [],
    nominees: [],
  };

  const saveCustomer = async (values: any, resetForm: (nextState?: any) => void) => {
    setButtonLoading(true);
    try {
      // The local columns belong to the local-language mode. Left in the
      // payload on a company that has it off, an untouched blank would clear a
      // name somebody had written when the company still had Bangla on.
      // The local copies go only where the company has a local language.
      const {
        name_local,
        address_local,
        father_local,
        mother_name_local,
        occupation_local,
        contact_person_local,
        permanent_address_local,
        ...rest
      } = values;
      const payload = localCode
        ? {
            ...rest,
            name_local,
            address_local,
            father_local,
            mother_name_local,
            occupation_local,
            contact_person_local,
            permanent_address_local,
          }
        : rest;

      const res = await dispatch(storeCustomer(payload as any) as any).unwrap();
      toast.success(res?.message || t('moduleUi2.cCustSupForm.savedOk'));

      setTimeout(() => {
        resetForm({
          values: {
            ...initialCustomerValues,
            type_id: values.type_id,
          },
        });
        setSameAsPresentAddress(false);
        setMobileDuplicate({
          checking: false,
          exists: false,
          mobile: '',
          items: [],
          error: '',
        });
        refreshCustomerNumber();
      }, 2000);
    } catch (error: any) {
      toast.error(error?.message || t('moduleUi2.cCustSupForm.saveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  const checkDuplicateMobile = async (mobile: string) => {
    const response = await httpService.post(API_CUSTOMER_MOBILE_CHECK_URL, { mobile });
    const payload = response?.data?.data ?? response?.data ?? {};

    return {
      exists: Boolean(payload?.exists),
      items: Array.isArray(payload?.items) ? payload.items : [],
    };
  };

  const formik = useFormik({
    initialValues: initialCustomerValues,
    validationSchema,
    onSubmit: async (values, { resetForm }) => {
      try {
        setButtonLoading(true);
        const duplicate = await checkDuplicateMobile(values.mobile);
        setButtonLoading(false);

        if (duplicate.exists) {
          setDuplicateWarning({
            mobile: values.mobile,
            items: duplicate.items,
            values,
            resetForm,
          });
          return;
        }

        await saveCustomer(values, resetForm);
      } catch (error: any) {
        setButtonLoading(false);
        toast.error(error?.response?.data?.message || error?.message || t('moduleUi2.cCustSupForm.mobileCheckFailed'));
      }
    },
  });

  /**
   * Whether the "handled by" picker belongs on the form as it now stands.
   *
   * ⚠️ READ OFF THE TYPE BEING ENTERED, not off the switch alone. The column
   * lives on customers; a supplier or an advance entry has nobody handling it,
   * and a picker that saved a name against one would be a promise the List
   * Customers screen does not keep -- it stands its own Employee column down
   * under the Supplier filter for the same reason.
   */
  const showHandleByEmployee =
    needHandleByEmployee && ['1', '3'].includes(String(formik.values.type_id));

  /**
   * The tick beside Permanent Address: the two addresses are one.
   *
   * ⚠️ AN EFFECT AND NOT A COPY INSIDE THE CLICK. Copying when the box is
   * ticked only covers the desk that filled Present first; tick it first -- or
   * go back and correct the present address afterwards -- and Permanent is left
   * holding the old text while the box says the two agree, which is a lie the
   * form cannot see. Mirroring on every change makes the box mean what it says
   * whichever order the fields are filled in.
   */
  useEffect(() => {
    if (!sameAsPresentAddress) return;

    formik.setFieldValue('permanent_address', formik.values.manual_address);
    formik.setFieldValue('permanent_address_local', formik.values.address_local);
  }, [sameAsPresentAddress, formik.values.manual_address, formik.values.address_local]);

  // An error in the tab that is out of view would be invisible, so bring its tab
  // forward once the form has been submitted at least once.
  useEffect(() => {
    if (!formik.submitCount || !showDetailsTabs) return;

    if (formik.errors.guarantors) {
      setDetailsTab('guarantor');
    } else if (formik.errors.nominees) {
      setDetailsTab('nominee');
    }
  }, [formik.submitCount, formik.errors, showDetailsTabs]);

  const handleDuplicateContinue = async () => {
    if (!duplicateWarning) return;

    const pending = duplicateWarning;
    setDuplicateWarning(null);
    await saveCustomer(pending.values, pending.resetForm);
  };

  const handleDuplicateCancel = () => {
    setDuplicateWarning(null);
    formik.setFieldTouched('mobile', true, false);
    toast.info(t('moduleUi2.cCustSupForm.entryCancelled'));
  };

  const handleMobileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    formik.handleChange(event);
    setMobileDuplicate({
      checking: false,
      exists: false,
      mobile: '',
      items: [],
      error: '',
    });
  };

  const handleMobileBlur = async (event: React.FocusEvent<HTMLInputElement>) => {
    formik.handleBlur(event);

    const mobile = event.target.value.trim();
    if (!mobile) {
      setMobileDuplicate({
        checking: false,
        exists: false,
        mobile: '',
        items: [],
        error: '',
      });
      return;
    }

    setMobileDuplicate({
      checking: true,
      exists: false,
      mobile,
      items: [],
      error: '',
    });

    try {
      const duplicate = await checkDuplicateMobile(mobile);
      setMobileDuplicate({
        checking: false,
        exists: duplicate.exists,
        mobile,
        items: duplicate.items,
        error: '',
      });
    } catch (error: any) {
      setMobileDuplicate({
        checking: false,
        exists: false,
        mobile,
        items: [],
        error: error?.response?.data?.message || error?.message || t('moduleUi2.cCustSupForm.mobileCheckFailed'),
      });
    }
  };

  useEffect(() => {
    if (!hasCustomerSl) return;
    let cancelled = false;
    httpService
      .get(API_NEXT_CUSTOMER_NUMBER_URL)
      .then((res: any) => {
        const next = res?.data?.data?.next;
        if (!cancelled && next) formik.setFieldValue('idfr_code', String(next));
      })
      .catch(() => {
        // Left blank: the user can still type a number.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCustomerSl, customerNumberTick]);

  const handleReset = () => {
    formik.handleReset();
    refreshCustomerNumber();
    // The two addresses go back to being two, or the next customer's Permanent
    // Address is written for him by a box he never ticked.
    setSameAsPresentAddress(false);
    setDuplicateWarning(null);
    setMobileDuplicate({
      checking: false,
      exists: false,
      mobile: '',
      items: [],
      error: '',
    });
  };

  /**
   * Ctrl+S is the Save button. The button's own handler is reused -- the same
   * validation, the same duplicate-mobile check, the same reset afterwards --
   * so nothing is written by a second path.
   *
   * ⚠️ THE DIALOG AND AN IN-FLIGHT SAVE BOTH CALL IT OFF. While the duplicate
   * warning is open the next step belongs to that dialog; a shortcut that
   * submitted behind it would ask the question twice. A held key repeats
   * keydown before `buttonLoading` has reached a render, so the ref is set
   * straight away and released when Formik's submission settles.
   *
   * ⚠️ READ THROUGH A REF. Formik hands out a new `handleSubmit` on every
   * render, so binding it directly would tear down and rebuild the listener on
   * each character typed into a field.
   */
  const savingRef = useRef(false);

  const submitForShortcut = () => {
    if (savingRef.current || buttonLoading || duplicateWarning) return;

    savingRef.current = true;
    Promise.resolve(formik.handleSubmit()).finally(() => {
      savingRef.current = false;
    });
  };

  const submitRef = useRef(submitForShortcut);
  useEffect(() => {
    submitRef.current = submitForShortcut;
  });

  // One identity for the whole life of the screen, so the listener is bound
  // once. It reads the newest handler through the ref above.
  useCtrlS(useCallback(() => submitRef.current(), []));

  const selectedArea = formattedAreaData.find(
    (opt: any) => opt.value === formik.values.area_id?.toString(),
  );

  const enterNavigationOrder = [
    'type_id',
    'name',
    'manual_address',
    'contact_person',
    'contact_number',
    'mobile',
    'ledger_page',
    // Only rendered when the branch is taking openings; focusNextField walks
    // past any id it cannot find, so listing it here is safe either way.
    'openingbalance',
    'national_id',
    'customer_supplier_save_button',
  ];

  const focusNextField = (currentId: string) => {
    const currentIndex = enterNavigationOrder.indexOf(currentId);

    for (let i = currentIndex + 1; i < enterNavigationOrder.length; i += 1) {
      const nextElement = document.getElementById(enterNavigationOrder[i]);
      if (nextElement instanceof HTMLElement) {
        nextElement.focus();
        return;
      }
    }
  };

  const handleEnterNavigation =
    (currentId: string) =>
      (event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        focusNextField(currentId);
      };

  return (
    <div>
      <HelmetTitle title={t('moduleUi2.cCustSupForm.addCustomers')} />
      <div className="flex justify-between mb-1">
        <div />
        <ButtonLoading
          onClick={() => navigate('/customer-supplier/list')}
          buttonLoading={false}
          label={t('uiLabel.Customer List')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
      <FormikProvider value={formik}>
        <form className="customer-form" onSubmit={formik.handleSubmit} autoComplete="off">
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
                    formik.setFieldValue('area_id', option?.value ?? '');
                    formik.setFieldValue('areaName', option?.label ?? '');
                  }}
                  value={selectedArea || null}
                  defaultValue={selectedArea || null}
                  data={formattedAreaData}
                />
                {formik.errors.area_id && formik.touched.area_id && (
                  <div className="text-red-500 text-sm">
                    {formik.errors.area_id}
                  </div>
                )}
              </div>
            )}

            <div className="text-left flex flex-col">
              <DropdownCommon
 id="type_id"
 name="type_id"
 label={t('stockUi.customer.selectType')}
 onChange={formik.handleChange}
 onKeyDown={handleEnterNavigation('type_id')}
 defaultValue={formik.values.type_id}
 className="bg-transparent"
 data={ClientType}
              />
              {formik.errors.type_id && formik.touched.type_id && (
                <div className="text-red-500 text-sm">
                  {formik.errors.type_id}
                </div>
              )}
            </div>

            {/* Who looks after this customer. Drawn after the type, because it
                is the type that decides whether it belongs here at all. */}
            {showHandleByEmployee && (
              <div className="text-left flex flex-col">
                <DropdownCommon
                  id="handle_by_employee_id"
                  name="handle_by_employee_id"
                  label={t('uiLabel.Handle By Employee')}
                  onChange={formik.handleChange}
                  onKeyDown={handleEnterNavigation('handle_by_employee_id')}
                  // Controlled rather than defaultValue: the Reset button has to
                  // be able to take the name back off.
                  value={formik.values.handle_by_employee_id ?? ''}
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
                onChange={formik.handleChange}
                onLocalChange={(value) => formik.setFieldValue('name_local', value)}
                onBlur={formik.handleBlur}
                onKeyDown={handleEnterNavigation('name')}
              />
              {formik.touched.name && formik.errors.name && (
                <div className="text-red-500 text-sm">{formik.errors.name}</div>
              )}
              {formik.touched.name_local && formik.errors.name_local && (
                <div className="text-red-500 text-sm">{formik.errors.name_local}</div>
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
                  onKeyDown={handleEnterNavigation('bangla')}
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
 defaultValue={formik.values.relation_id}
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
                      <div className="text-red-500 text-sm">{formik.errors.father}</div>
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
                  <div className="text-red-500 text-sm">{formik.errors.mother_name}</div>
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
                  // Controlled, so Reset actually clears it back to blank.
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
                    onKeyDown={handleEnterNavigation('contact_person')}
                  />
                  {formik.touched.contact_person && formik.errors.contact_person && (
                    <div className="text-red-500 text-sm">{formik.errors.contact_person}</div>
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
                    onKeyDown={handleEnterNavigation('contact_number')}
                  />
                  {formik.touched.contact_number && formik.errors.contact_number && (
                    <div className="text-red-500 text-sm">{formik.errors.contact_number}</div>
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
                onKeyDown={handleEnterNavigation('national_id')}
              />
            )}

            <div className="text-left flex flex-col">
              <InputElement
                id="mobile"
                name="mobile"
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Mobile Number') })}
                label={t('customerLocal.mobile')}
                value={formik.values.mobile}
                onChange={handleMobileChange}
                onBlur={handleMobileBlur}
                onKeyDown={handleEnterNavigation('mobile')}
              />
              {formik.touched.mobile && formik.errors.mobile && (
                <div className="text-red-500 text-sm">{formik.errors.mobile}</div>
              )}
              {mobileDuplicate.checking ? (
                <div className="text-amber-600 text-sm">{t('moduleUi2.cCustSupForm.checkingMobile')}</div>
              ) : null}
              {!mobileDuplicate.checking && mobileDuplicate.exists ? (
                <div className="mt-1 rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-900/20 dark:text-amber-100">
                  <div className="font-semibold">{t('moduleUi2.cCustSupForm.mobileExists')}</div>
                  {mobileDuplicate.items.length > 0 ? (
                    <div className="mt-1 space-y-1">
                      {mobileDuplicate.items.slice(0, 3).map((item: any) => (
                        <div
                          key={item?.id ?? item?.coa4_id ?? `${item?.name}-${item?.manual_address}`}
                          className="text-xs"
                        >
                          {item?.name || '-'}, {item?.manual_address ? `${item.manual_address}` : ''}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {!mobileDuplicate.checking && mobileDuplicate.error ? (
                <div className="text-red-500 text-sm">{mobileDuplicate.error}</div>
              ) : null}
            </div>

            
            <div className="text-left flex flex-col">
              <BilingualInput
                name="manual_address"
                localLabel={t('customerLocal.manual_address')}
                autoComplete="off"
                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Present Address') })}
                label={t('uiLabel.Present Address')}
                value={formik.values.manual_address}
                localValue={formik.values.address_local}
                onLocalChange={(value) => formik.setFieldValue('address_local', value)}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                onKeyDown={handleEnterNavigation('manual_address')}
              />
              {formik.touched.manual_address && formik.errors.manual_address && (
                <div className="text-red-500 text-sm">
                  {formik.errors.manual_address}
                </div>
              )}
              {formik.touched.address_local && formik.errors.address_local && (
                <div className="text-red-500 text-sm">{formik.errors.address_local}</div>
              )}
            </div>

            {needPermanentAddress && (
              /* The tick sits on the field's own line, level with the box it
                 fills, rather than above it -- it is a shortcut for that one
                 field and belongs against it. */
              <div className="flex items-end gap-2">
                <ToggleSwitch
                  id="same_as_present_address"
                  name="same_as_present_address"
                  checked={sameAsPresentAddress}
                  onChange={() => {
                    setSameAsPresentAddress((on) => !on);
                    // The pointer has just said "the same one", so it goes on
                    // to the box that answer fills -- typed straight over, or
                    // corrected when the two differ after all.
                    document.getElementById('permanent_address')?.focus();
                  }}
                  className="pb-2"
                  labelClassName="cursor-pointer"
                  label={
                    <span
                      className="whitespace-nowrap text-sm text-gray-600 dark:text-gray-300"
                      title={t('uiLabel.Copy the Present Address into this field')}
                    >
                      {t('uiLabel.Same as Present')}
                    </span>
                  }
                />
                <div className="flex-1">
                  <BilingualInput
                    name="permanent_address"
                    localLabel={t('customerLocal.permanent_address')}
                    localValue={formik.values.permanent_address_local}
                    onLocalChange={(value) => formik.setFieldValue('permanent_address_local', value)}
                    autoComplete="off"
                    placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Permanent Address') })}
                    label={t('uiLabel.Permanent Address')}
                    value={formik.values.permanent_address}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                </div>
              </div>
            )}

            <InputElement
              id="ledger_page"
              name="ledger_page"
              value={formik.values.ledger_page}
              placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Ledger Page') })}
              label={t('uiLabel.Ledger Page')}
              onChange={formik.handleChange}
              onKeyDown={handleEnterNavigation('ledger_page')}
            />

            {/* Shown on the same branch setting as the Opening column of the
                customer list, so a branch either takes openings in both places
                or in neither. */}
            {isOpeningEnabled && (
              <div>
                <InputElement
                  id="openingbalance"
                  name="openingbalance"
                  allowNegative
                  type="number"
                  step="0.01"
                  value={formik.values.openingbalance}
                  placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Opening') })}
                  label={t('uiLabel.Opening Balance (Optional)')}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  onKeyDown={handleEnterNavigation('openingbalance')}
                />
                {formik.touched.openingbalance && formik.errors.openingbalance ? (
                  <div className="mt-1 text-sm text-danger">
                    {formik.errors.openingbalance as string}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {t('stockUi.customer.openingOnceNote')}
                  </p>
                )}
              </div>
            )}



            {hasCustomerSl && (
              <InputElement
                id="idfr_code"
                name="idfr_code"
                value={formik.values.idfr_code}
                className="font-bold text-success"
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
                <div className="text-left flex flex-col">
                  <InputElement
                    id="password"
                    name="password"
                    type="password"
                    // Stops Chrome treating this as a login form and autofilling a
                    // saved password here (and the saved email into Address).
                    autoComplete="new-password"
                    value={formik.values.password}
                    placeholder={t('moduleUi2.cCustSupForm.setPortalPassword')}
                    label={t('uiLabel.Portal Password')}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                  {formik.touched.password && formik.errors.password && (
                    <div className="text-red-500 text-sm">{formik.errors.password}</div>
                  )}
                </div>
                <p className="text-xs text-gray-500 self-end pb-2">
                  {t('moduleUi2.cCustSupForm.portalHelpBefore')}{' '}
                  <span className="font-medium">/customer/login</span> {t('moduleUi2.cCustSupForm.portalHelpAfterAdd')}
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
                              <InputElement name={`guarantors.${index}.name`} label={t('uiLabel.Name')} placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Name') })} value={g.name} onChange={formik.handleChange} />
                              <InputElement name={`guarantors.${index}.father_name`} label={t('uiLabel.Father Name')} placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Father Name') })} value={g.father_name} onChange={formik.handleChange} />
                              <InputElement name={`guarantors.${index}.mobile`} label={t('uiLabel.Mobile')} placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Mobile Number') })} value={g.mobile} onChange={formik.handleChange} />
                              <InputElement name={`guarantors.${index}.national_id`} label={t('uiLabel.National ID')} placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.National ID') })} value={g.national_id} onChange={formik.handleChange} />
                              <InputElement name={`guarantors.${index}.address`} label={t('uiLabel.Address')} placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Address') })} value={g.address} onChange={formik.handleChange} />
                            </div>

                            <Button type="button" className="text-red-600 mt-2" onClick={() => remove(index)}>
                              <div className='flex'> <FiTrash2 /> <span className='ml-2 -mt-1'>{t('uiLabel.Remove')}</span></div>
                            </Button>
                          </div>
                        ))}

                        <ButtonLoading
                          type="button"
                          label={t('uiLabel.Add Guarantor')}
                          className="flex items-center gap-2 text-blue-600 mb-4 p-2"
                          onClick={() =>
                            push({
                              name: '',
                              father_name: '',
                              mobile: '',
                              national_id: '',
                              address: '',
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
                          <div key={index} className="border p-3 mb-2">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              <InputElement
                                name={`nominees.${index}.name`}
                                label={t('uiLabel.Name')}
                                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Name') })}
                                value={n.name}
                                onChange={formik.handleChange}
                              />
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
                                name={`nominees.${index}.national_id`}
                                label={t('uiLabel.National ID')}
                                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.National ID') })}
                                value={n.national_id}
                                onChange={formik.handleChange}
                              />
                              <InputElement
                                name={`nominees.${index}.share_percentage`}
                                label={t('uiLabel.Share Percentage')}
                                type="number"
                                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Share Percentage') })}
                                value={n.share_percentage}
                                onChange={formik.handleChange}
                              />
                              <InputElement
                                name={`nominees.${index}.priority_order`}
                                label={t('uiLabel.Priority Order')}
                                type="number"
                                placeholder={t('stockUi.customer.enterField', { field: t('uiLabel.Priority Order') })}
                                value={n.priority_order}
                                onChange={formik.handleChange}
                              />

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
 data={nomineeStatusOptions}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
            <ButtonLoading
              id="customer_supplier_save_button"
              onClick={formik.handleSubmit}
              buttonLoading={buttonLoading}
              label={buttonLoading ? t('uiLabel.Saving...') : t('uiLabel.Save')}
              className="whitespace-nowrap text-center pt-2 pb-2"
              icon={<FiSave className="text-lg mr-2" />}
              disabled={buttonLoading}
            />
            <ButtonLoading
              onClick={handleReset}
              buttonLoading={false}
              label={t('uiLabel.Reset')}
              className="whitespace-nowrap text-center pt-2 pb-2"
              icon={<FiRefreshCcw className="text-lg mr-2" />}
            />
            <ButtonLoading
              onClick={() => navigate('/customer-supplier/list')}
              buttonLoading={false}
              label={t('uiLabel.Back')}
              className="whitespace-nowrap text-center pt-2 pb-2"
              icon={<FiHome className="text-lg mr-2" />}
            />
          </div>
        </form>
      </FormikProvider>

      {duplicateWarning ? (
        <div className="fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-3 py-6">
          <div className={`w-full max-w-lg rounded-sm ${SURFACE} shadow-xl`}>
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/50 dark:bg-amber-900/20">
              <h3 className="text-base font-semibold text-amber-800 dark:text-amber-100">
                {t('stockUi.branchTransfer.mobileExistsTitle')}
              </h3>
              <p className="mt-1 text-sm text-amber-700 dark:text-amber-200">
                {t('stockUi.branchTransfer.mobileExists', { mobile: duplicateWarning.mobile })}
              </p>
            </div>

            <div className="px-4 py-4">
              <p className="text-sm text-gray-700 dark:text-gray-200">
                {t('moduleUi2.cCustSupForm.duplicateHelp')}
              </p>

              {duplicateWarning.items.length > 0 ? (
                <div className="mt-3 max-h-48 overflow-y-auto rounded-sm border border-[rgb(var(--c-border))]">
                  {duplicateWarning.items.map((item: any) => (
                    <div
                      key={item?.id ?? item?.coa4_id ?? `${item?.name}-${item?.mobile}`}
                      className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm last:border-b-0"
                    >
                      <div className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
                        {item?.name || '-'}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {formatMobile(item?.mobile, mobileFormat) || '-'}
                        {item?.manual_address ? ` | ${item.manual_address}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                onClick={handleDuplicateCancel}
                className={buttonClass('outline', 'px-4 text-sm')}
              >
                {t('uiLabel.Cancel')}
              </Button>
              <ButtonLoading
                type="button"
                onClick={handleDuplicateContinue}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Continue Save')}
                className="whitespace-nowrap px-4 py-2"
                icon={<FiSave className="text-lg mr-2" />}
                disabled={buttonLoading}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default AddCustomerSupplier;
