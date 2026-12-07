import { useTranslation } from 'react-i18next';
import { ICON_BUTTON_QUIET } from '../../../../theme/buttonStyles';
import { SURFACE } from '../../../../theme/surfaceStyles';
import React, { useEffect, useMemo, useState } from 'react';
import { FiSave, FiX } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { getDdlArea } from '../../area/areaSlice';
import { getCoal4DdlNext } from '../../chartofaccounts/levelfour/coal4DdlSlicer';
import { storeCustomer } from '../../customer-supplier/customerSlice';
import { getEmployeesDDL } from '../../hrms/employee/employeeSlice';
import { ClientType } from '../../../utils/fields/DataConstant';
import { isBranchSettingOn } from '../../../utils/userFeatureSettings';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import DdlDynamicMultiline from '../../../utils/utils-functions/DdlDynamicMultiline';
import { FIELD_TEXTAREA } from '../../../../theme/fieldStyles';
import { Textarea } from '../../../utils/fields/FormControls';

interface QuickCustomerFormData {
  name: string;
  mobile: string;
  manual_address: string;
  type_id: string;
  area_id: string;
  areaName: string;
  handle_by_employee_id: string;
}

interface QuickCustomerOption {
  value: string;
  label: string;
}

interface QuickCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCustomerSaved: (customer: { id: string; name: string }) => void;
  entityLabel?: string;
  defaultTypeId?: string;
  initialName?: string;
  initialMobile?: string;
  initialAddress?: string;
}

const createInitialFormData = (defaultTypeId = '1'): QuickCustomerFormData => ({
  name: '',
  mobile: '',
  manual_address: '',
  type_id: defaultTypeId,
  area_id: '',
  areaName: '',
  handle_by_employee_id: '',
});

const QuickCustomerModal: React.FC<QuickCustomerModalProps> = ({
  isOpen,
  onClose,
  onCustomerSaved,
  entityLabel = 'Customer',
  defaultTypeId = '1',
  initialName = '',
  initialMobile = '',
  initialAddress = '',
}) => {
  const { t } = useTranslation('common');
  // Callers pass the English word (Customer / Supplier); shown in the user's language.
  const entity = t(`uiLabel.${entityLabel}`, { defaultValue: entityLabel });
  const dispatch = useDispatch<any>();
  const area = useSelector((s: any) => s.area);
  const settings = useSelector((s: any) => s.settings);
  const employees = useSelector((s: any) => s.employees);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<QuickCustomerFormData>>({});
  const [formData, setFormData] = useState<QuickCustomerFormData>(
    createInitialFormData(defaultTypeId),
  );

  // Branch Setup -> Customer Setup -> "Customer Handle By Employee", the same
  // switch the Customers screen reads. Off -- or unset -- and this modal is the
  // one it was.
  const needHandleByEmployee = isBranchSettingOn(settings, 'need_customer_handle_by_employee');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    dispatch(getDdlArea());
    setFormData({
      ...createInitialFormData(defaultTypeId),
      name: initialName,
      mobile: initialMobile,
      manual_address: initialAddress,
    });
    setErrors({});
  }, [defaultTypeId, dispatch, initialName, initialMobile, initialAddress, isOpen]);

  useEffect(() => {
    if (!isOpen || !needHandleByEmployee) return;

    dispatch(getEmployeesDDL({ branchId: String(settings?.data?.branch?.id ?? '') }));
  }, [dispatch, isOpen, needHandleByEmployee, settings?.data?.branch?.id]);

  /**
   * The picker's rows, with a blank first: the field is optional, and a quick
   * customer is usually saved with nobody on it.
   */
  const employeeOptions = [
    { id: '', name: 'Select Employee' },
    ...(Array.isArray(employees?.employeeDDL?.data?.data)
      ? employees.employeeDDL.data.data.map((item: any) => ({
          id: item?.id?.toString() ?? '',
          name: item?.name ?? '',
        }))
      : []),
  ];

  // Customers only, exactly as on the Customers screen: a supplier has nobody
  // handling them, and the list there stands its own Employee column down under
  // the Supplier filter for the same reason.
  const showHandleByEmployee =
    needHandleByEmployee && ['1', '3'].includes(String(formData.type_id));

  const formattedAreaData = useMemo(() => {
    const areaList = Array.isArray(area?.area)
      ? area.area
      : Array.isArray(area?.area?.data)
        ? area.area.data
        : [];

    return areaList.map((item: any) => ({
      value: item?.id?.toString() || '',
      label: item?.name || '',
      label_2: item?.thana_name || '',
      label_3: item?.district_name || '',
      label_4: item?.mobile || '',
      label_5: item?.manual_address || '',
    }));
  }, [area?.area]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setErrors((prev) => ({
      ...prev,
      [name]: '',
    }));
  };

  const handleAreaSelect = (option: QuickCustomerOption | null) => {
    setFormData((prev) => ({
      ...prev,
      area_id: option?.value || '',
      areaName: option?.label || '',
    }));
  };

  const validateForm = () => {
    const nextErrors: Partial<QuickCustomerFormData> = {};

    if (!formData.name.trim()) {
      nextErrors.name = t('invoiceUi.customerNameRequired');
    }
    if (!formData.mobile.trim()) {
      nextErrors.mobile = t('invoiceUi.mobileRequired');
    }
    if (!formData.manual_address.trim()) {
      nextErrors.manual_address = t('invoiceUi.addressRequired');
    }
    if (!formData.type_id) {
      nextErrors.type_id = t('invoiceUi.customerTypeRequired');
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleClose = () => {
    setFormData(createInitialFormData(defaultTypeId));
    setErrors({});
    onClose();
  };

  const handleSave = async () => {
    if (buttonLoading) return;
    if (!validateForm()) {
      toast.info(t('invoiceUi.fillCustomerInfo'));
      return;
    }

    setButtonLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        mobile: formData.mobile.trim(),
        manual_address: formData.manual_address.trim(),
        type_id: formData.type_id,
        area_id: formData.area_id,
        // Left out when nobody was picked, or when the picker is not on screen
        // at all: the server's insert names only the columns it is handed, and
        // a blank string is the absence of an answer, not an employee.
        ...(showHandleByEmployee && formData.handle_by_employee_id
          ? { handle_by_employee_id: formData.handle_by_employee_id }
          : {}),
      };

      const res: any = await dispatch(storeCustomer(payload)).unwrap();
      const customerData = res?.data ?? res?.customer ?? res?.contact ?? null;
      const customerName = customerData?.name ?? customerData?.label ?? payload.name;
      let customerId =
        customerData?.id ??
        customerData?.customer_id ??
        customerData?.coa_l4_id ??
        customerData?.value ??
        null;

      if (!customerId) {
        const lookupText = payload.mobile || customerName;
        const lookupResponse: any = await dispatch(getCoal4DdlNext(lookupText, '3'));
        const options = Array.isArray(lookupResponse?.payload) ? lookupResponse.payload : [];
        const matchedCustomer = options.find((item: any) => {
          const optionLabel = item?.label?.toString().trim().toLowerCase();
          const optionMobile = item?.label_4?.toString().trim();

          return (
            optionLabel === customerName.trim().toLowerCase() ||
            optionMobile === payload.mobile
          );
        });

        customerId = matchedCustomer?.value ?? null;
      }

      if (!customerId) {
        throw new Error(t('invoiceUi.customerSavedNotSelected'));
      }

      onCustomerSaved({
        id: customerId.toString(),
        name: customerName,
      });

      toast.success(res?.message || t('invoiceUi.customerSaved'));
      handleClose();
    } catch (error: any) {
      toast.error(error?.message || t('invoiceUi.customerSaveFailed'));
    } finally {
      setButtonLoading(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-3 py-6">
      <div className={`w-full max-w-2xl rounded-sm ${SURFACE} shadow-xl`}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
              {t('invoiceUi.addNewEntity', { entity })}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('invoiceUi.saveEntityHint', { entity: entity.toLowerCase() })}
            </p>
          </div>
          <Button
            type="button"
            onClick={handleClose}
            className={`${ICON_BUTTON_QUIET} rounded-sm`}
          >
            <FiX className="text-lg" />
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">
              {t('uiLabel.Customer Type')}
            </label>
            <DropdownCommon
 id="type_id"
 name="type_id"
 onChange={handleInputChange}
 value={formData.type_id}
 className="bg-transparent"
 data={ClientType}
            />
            {errors.type_id && (
              <p className="mt-1 text-xs text-red-500">{errors.type_id}</p>
            )}
          </div>
          {/* Who looks after this customer. Optional, customers only, and only
              where the branch turned the switch on -- the same rule the
              Customers screen follows. */}
          {showHandleByEmployee && (
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">
                {t('uiLabel.Handle By Employee')}
              </label>
              <DropdownCommon
                id="handle_by_employee_id"
                name="handle_by_employee_id"
                onChange={handleInputChange}
                value={formData.handle_by_employee_id}
                className="bg-transparent"
                data={employeeOptions}
              />
            </div>
          )}
          <div>
            <InputElement
              id="quick_customer_name"
              name="name"
              label={t('invoiceUi.entityName', { entity })}
              placeholder={t('invoiceUi.enterEntityName', { entity: entity.toLowerCase() })}
              value={formData.name}
              onChange={handleInputChange}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
          </div>
          <div>
            <InputElement
              id="quick_customer_mobile"
              name="mobile"
              label={t('uiLabel.Mobile Number')}
              placeholder={t('invoiceUi.enterMobileNumber')}
              value={formData.mobile}
              onChange={handleInputChange}
            />
            {errors.mobile && <p className="mt-1 text-xs text-red-500">{errors.mobile}</p>}
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">
              {t('invoiceUi.selectArea')}
            </label>
            <DdlDynamicMultiline
              onSelect={handleAreaSelect}
              value={
                formData.area_id && formData.areaName
                  ? { value: formData.area_id, label: formData.areaName }
                  : null
              }
              defaultValue={
                formData.area_id && formData.areaName
                  ? { value: formData.area_id, label: formData.areaName }
                  : null
              }
              data={formattedAreaData}
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="quick_customer_address"
              className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200"
            >
              {t('uiLabel.Address')}
            </label>
            <Textarea
              id="quick_customer_address"
              name="manual_address"
              rows={3}
              value={formData.manual_address}
              onChange={handleInputChange}
              placeholder={t('uiLabel.Enter customer address')}
              className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
            />
            {errors.manual_address && (
              <p className="mt-1 text-xs text-red-500">{errors.manual_address}</p>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            onClick={handleClose}
            variant="outline"
            className="rounded-sm px-4 py-2 text-sm font-medium"
          >
            {t('uiLabel.Cancel')}
          </Button>
          <ButtonLoading
              onClick={handleSave}
            buttonLoading={buttonLoading}
            label={buttonLoading ? t('uiLabel.Saving...') : t('invoiceUi.saveEntity', { entity })}
            className="whitespace-nowrap text-center"
            icon={<FiSave className="text-lg mr-2" />}
            disabled={buttonLoading}
          />
        </div>
      </div>
    </div>
  );
};

export default QuickCustomerModal;
