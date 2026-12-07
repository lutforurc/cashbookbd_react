import React, { useEffect, useRef, useState } from 'react';
import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { useDispatch, useSelector } from 'react-redux';
import { getCategoryDdl } from '../category/categorySlice';
import { getProductGroupDdl } from '../productgroup/productGroupSlice';
import { getPackSizeDdl } from '../packsize/packSizeSlice';
import Loader from '../../../common/Loader';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
  clearProductEditData,
  editProduct,
  storeProduct,
  updateProduct,
} from './productSlice';
import { useLocation, useParams } from 'react-router-dom';
import { warrantyType } from '../../utils/fields/DataConstant';
import { FiArrowLeft, FiRefreshCcw, FiSave } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { fetchBrandDdl } from './brand/brandSlice';
import CategoryDropdown from '../../utils/utils-functions/CategoryDropdown';
import { FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { Textarea } from '../../utils/fields/FormControls';
import { isBranchSettingOn } from '../../utils/userFeatureSettings';
import BilingualInput from '../../utils/fields/BilingualInput';
import { useLanguage } from '../../../i18n/useLanguage';
import { withLocalNames } from '../../../i18n/displayName';
import { useTranslation } from 'react-i18next';

interface productItem {
  id: string | number;
  product_id: string;
  name: string;
  /** The business's own product code; only shown when the branch asks for it. */
  code?: string;
  description: string;
  manufacture_id: string | number;
  category_id: string | number;
  /** Optional second grouping level; only shown when the branch asks for it. */
  group_id?: string | number;
  /** Pack size (12Kg, 35Kg); only shown when the branch asks for it. */
  pack_size_id?: string | number;
  product_type: string | number;
  purchase_price: string | number;
  sales_price: string | number;
  unit_id: string | number;
  warranty_days: string;
  order_level: string | number;
  warranty_type: string | number;
  /** Opening stock, taken only while creating and only where the branch asks. */
  opening_qty?: string | number;
  opening_rate?: string | number;
  opening_serial_no?: string;
  /** Measurement and packaging, shown as extra information on a bill. Each
      pair is both-or-neither: a value beside no unit, or the reverse, is one
      half of an answer and the API refuses it. Display only -- they never
      touch quantity, price or stock. */
  measurement?: string | number;
  measurement_unit_id?: string | number;
  package_size?: string | number;
  package_unit_id?: string | number;
  /** The optional second name and description, in the company's local
      language (Phase 6). Shown only while that language is switched on. */
  name_local?: string;
  description_local?: string;
}

// ".67" is 0.67 written without its leading zero. The API asks for a digit
// first, so it is given one on the way out -- the field keeps what was typed,
// the request carries "0.67". A measurement is stored in DECIMAL(18,3) and a
// package size in DECIMAL(18,2).
const withLeadingZero = (value: any): any => {
  const text = String(value ?? '').trim();
  return text.startsWith('.') ? `0${text}` : value;
};

const AddProduct = () => {
  const [search, setSearch] = useState('');
  const category = useSelector((state) => state.category);
  const product = useSelector((state) => state.product);
  const brand = useSelector((state) => state.brand);
  const settings = useSelector((state) => state.settings);
  // Phase 6: the company's local language, and whether it is switched on at
  // all. `localCode` is null when it is off, and BilingualInput is then a plain
  // English box -- so an English-only company sees the form exactly
  // as it was.
  const { code: languageCode, localCode, localName } = useLanguage();
  const { t } = useTranslation('common');
  const categoryData = useSelector((state) => state.category);
  const warrantyTypeOptions = warrantyType.map(item => ({
    ...item,
    id: String(item.id),
  }));
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // const [themeMode, setThemeMode] = useState(string | null);
  const initialProduct: productItem = {
    id: '',
    product_id: '',
    name: '',
    code: '',
    description: '',
    manufacture_id: '',
    category_id: '',
    group_id: '',
    pack_size_id: '',
    product_type: '',
    purchase_price: '',
    sales_price: '',
    unit_id: '',
    warranty_days: '',
    order_level: '',
    warranty_type: '0', // Default to 'Not Applicable'
    opening_qty: '',
    opening_rate: '',
    opening_serial_no: '',
    measurement: '',
    measurement_unit_id: '',
    package_size: '',
    package_unit_id: '',
    name_local: '',
    description_local: '',
  };

  // The same branch switch the product list reads before showing its
  // IMEI / Qty / Rate columns, so a branch takes openings in both places or in
  // neither. Editing an existing product never offers it: the list is where a
  // stocked product's opening is corrected.
  const isOpeningEnabled = String(settings?.data?.branch?.is_opening) === '1';
  const [formData, setFormData] = useState<productItem>(initialProduct);
  // Whether the quantity is being counted rather than typed.
  const hasOpeningSerials = String(formData.opening_serial_no ?? '').trim() !== '';
  const { id } = useParams();
  const location = useLocation();

  // This one component is both Add and Edit, and the list that opened an edit
  // hands over its own address -- page five included. Saving must land there,
  // not on page one. A hand-typed edit URL carries no such state and falls back
  // to the plain list.
  const backTo =
    (location.state as { from?: string } | null)?.from ?? '/product/product-list';
  const [ddlCategory, setDdlCategory] = useState<any[]>([]);
  const [categoryId, setCategoryId] = useState<number | string | null>(null);
  const productGroupData = useSelector((state) => state.productGroup);
  const [ddlProductGroup, setDdlProductGroup] = useState<any[]>([]);
  const needProductGroup = isBranchSettingOn(settings, 'need_product_group');
  const packSizeData = useSelector((state) => state.packSize);
  const [ddlPackSize, setDdlPackSize] = useState<any[]>([]);
  const needPackage = isBranchSettingOn(settings, 'need_package');
  const needCode = isBranchSettingOn(settings, 'need_code');
  const productTypeOptions = category?.ddlData?.data?.product_type || [];
  // Names in Bangla on a Bangla screen, where the row has one.
  const unitOptions = withLocalNames(category?.ddlData?.data?.unit, languageCode);

  // The measurement and package unit pickers read the same authorized unit list
  // the Unit field uses -- no second endpoint, and never a unit the branch
  // cannot reach. A leading blank lets a pair be left empty.
  const measurementUnitOptions = [
    { id: '', name: t('stockUi.productList.notApplicable') },
    ...(Array.isArray(unitOptions) ? unitOptions : []),
  ];

  useEffect(() => {
    if (product?.editData) {
      const edit = product.editData;

      const warrantyTypeKey = Object.keys(edit?.warranty_days || {}).find(
        (key) => !isNaN(Number(key)),
      );

      setFormData({
        ...edit,
        code: edit?.code ?? '',
        category_id: edit?.category_id != null ? String(edit.category_id) : '',
        group_id: edit?.group_id != null ? String(edit.group_id) : '',
        pack_size_id: edit?.pack_size_id ? String(edit.pack_size_id) : '',
        product_type: edit?.product_type != null ? String(edit.product_type) : '',
        unit_id: edit?.unit_id != null ? String(edit.unit_id) : '',
        manufacture_id: edit?.manufacture_id != null ? String(edit.manufacture_id) : '',
        measurement: edit?.measurement ?? '',
        measurement_unit_id: edit?.measurement_unit_id != null ? String(edit.measurement_unit_id) : '',
        package_size: edit?.package_size ?? '',
        package_unit_id: edit?.package_unit_id != null ? String(edit.package_unit_id) : '',
        warranty_type: String(warrantyTypeKey || edit?.warranty_type || '0'),
        warranty_days: edit?.warranty_days?.day || '',
        name_local: edit?.name_local ?? '',
        description_local: edit?.description_local ?? '',
      });
    }
  }, [product?.editData]);

  useEffect(() => {
    if (id) {
      dispatch(editProduct(id));
      return;
    }
    // Same component serves Add and Edit: a fresh Add must not show the
    // product last opened for editing.
    dispatch(clearProductEditData());
    setFormData(initialProduct);
  }, [id, dispatch]);


  // One save at a time: a held Ctrl+U repeats keydown, and `buttonLoading` is
  // a render behind -- the ref is immediate.
  const savingRef = useRef(false);

  // Waits for the answer. It used to announce success and leave for the list
  // before the server had replied, so a refused edit -- a code or a name
  // already taken -- looked saved and was lost.
  const handleBranchUpdate = () => {
    if (savingRef.current) return;

    const measurementIssue = measurementError();
    if (measurementIssue) {
      toast.info(measurementIssue);
      return;
    }
    // ".67" is accepted on screen but sent as "0.67"; empty stays empty, which
    // the API reads as NULL.
    //
    // Phase 6: the two local columns travel only while the company has its
    // local language switched on — the same rule the party form follows. With
    // it off they are dropped from the payload entirely, so a company that
    // never turned Bangla on sends exactly the body it always did.
    const { name_local, description_local, ...rest } = formData;
    const payload = {
      ...rest,
      ...(localCode ? { name_local, description_local } : {}),
      measurement: withLeadingZero(formData.measurement),
      package_size: withLeadingZero(formData.package_size),
    };
    savingRef.current = true;
    dispatch(
      updateProduct(payload, (d: any) => {
        savingRef.current = false;
        if (d?.success) {
          toast.success(d?.message || t('stockUi.product.updatedOk'));
          setTimeout(() => {
            setFormData(initialProduct);
            navigate(backTo);
          }, 1000);
        } else {
          toast.error(d?.message || t('stockUi.product.updateFailed'));
        }
      }),
    );
  };

  useEffect(() => {
    dispatch(getCategoryDdl({ search }));
    dispatch(fetchBrandDdl());
  }, []);

  // Only where the branch has asked for it. Fetched unconditionally, every
  // branch that never turned the switch on would still make the call -- and
  // settings can arrive after mount, so this waits for the switch rather than
  // reading it once at mount.
  useEffect(() => {
    if (needProductGroup) dispatch(getProductGroupDdl());
  }, [needProductGroup]);

  useEffect(() => {
    if (needPackage) dispatch(getPackSizeDdl());
  }, [needPackage]);

  const [buttonLoading, setButtonLoading] = useState(false);
  const handleSelectChange = (e) => {
    const { value, type, name } = e.target;
    switch (type) {
      case 'checkbox':
        setFormData({
          ...formData,
          [name]: e.target.checked,
        });
        break;
      default:
        setFormData({
          ...formData,
          [name]: value,
        });
    }
  };


  // A leading dot -- ".67" -- is how a person may write 0.67, and it is
  // accepted; withLeadingZero() below gives it its digit before the request.
  // The two columns are different scales, so each has its own pattern: a
  // measurement takes three decimals (0.667) and a package size two.
  const measurementPattern = /^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/;
  const packageSizePattern = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

  // The same rules the API keeps (ItemController::measurementValidationError):
  // each pair is both-or-neither, and a value is a number with at most the
  // decimals its own column holds -- a measurement three, a package size two.
  // A further decimal is refused, not rounded away. Zero is a value like any
  // other; empty is empty, and is never read as zero.
  const measurementError = (): string | null => {
    const decimal = (
      value: any,
      label: string,
      pattern: RegExp,
      maxDecimals: number,
    ): string | null => {
      const text = String(value ?? '').trim();
      if (text === '') return null;
      if (!pattern.test(text)) {
        return t('stockUi.productList.decimalError', { label, n: maxDecimals });
      }
      return null;
    };

    const valueError =
      decimal(formData.measurement, t('uiLabel.Measurement'), measurementPattern, 3) ||
      decimal(formData.package_size, t('uiLabel.Package Size'), packageSizePattern, 2);
    if (valueError) return valueError;

    const hasMeasurement = String(formData.measurement ?? '').trim() !== '';
    const hasMeasurementUnit = String(formData.measurement_unit_id ?? '').trim() !== '';
    if (hasMeasurement !== hasMeasurementUnit) {
      return t('stockUi.productList.measurementPairError');
    }

    const hasPackageSize = String(formData.package_size ?? '').trim() !== '';
    const hasPackageUnit = String(formData.package_unit_id ?? '').trim() !== '';
    if (hasPackageSize !== hasPackageUnit) {
      return t('stockUi.productList.packagePairError');
    }

    return null;
  };

  const handleButtonClick = async (e: any) => {
    e.preventDefault();

    if (!formData.category_id) {
      toast.info(t('stockUi.product.categorySelectRequired'));
      return;
    } else if (!(formData.product_type || '').trim()) {
      toast.info(t('stockUi.product.productTypeRequired'));
      return;
    } else if (!(formData.name || '').trim()) {
      toast.info(t('stockUi.product.nameRequired'));
      return;
    } else if (localCode && !(formData.name_local || '').trim()) {
      // "Enable Bangla" on: a required English field needs its Bangla too.
      toast.info(t('data.localRequired', { field: t('uiLabel.Product Name'), language: localName }));
      return;
    } else if (!(formData.description || '').trim()) {
      toast.info(t('stockUi.product.descriptionRequired'));
      return;
    } else if (localCode && !(formData.description_local || '').trim()) {
      toast.info(t('data.localRequired', { field: t('uiLabel.Product Description'), language: localName }));
      return;
    } else if (!(formData.unit_id || '').trim()) {
      toast.info(t('stockUi.product.unitRequired'));
      return;
    }

    const measurementIssue = measurementError();
    if (measurementIssue) {
      toast.info(measurementIssue);
      return;
    }

    // A negative opening is taken only on the customer screens and Account
    // Opening Balance; the server refuses it here too.
    if (Number(formData.opening_qty || 0) < 0 || Number(formData.opening_rate || 0) < 0) {
      toast.info(t('stockUi.product.openingNegative'));
      return;
    }

    // ".67" is accepted on screen but sent as "0.67"; empty stays empty, which
    // the API reads as NULL.
    //
    // Phase 6: the two local columns travel only while the company has its
    // local language switched on. See the update path above.
    const { name_local, description_local, ...rest } = formData;
    const payload = {
      ...rest,
      ...(localCode ? { name_local, description_local } : {}),
      measurement: withLeadingZero(formData.measurement),
      package_size: withLeadingZero(formData.package_size),
    };

    // ✅ async/await
    const result = await dispatch(
      storeProduct(payload, (d: any) => {
        if (d?.success) {
          toast.success(d?.message);
          // Stay on this form: products are usually entered in runs, and the
          // next one wants the same category, unit and brand. Only the five
          // fields that differ product to product are cleared (owner's rule,
          // 2026-10-18).
          setFormData((prev) => ({
            ...prev,
            code: '',
            name: '',
            description: '',
            // Phase 6: the next product gets its own local name, not the one
            // just saved.
            name_local: '',
            description_local: '',
            purchase_price: '',
            sales_price: '',
          }));
        } else {
          toast.error(d?.message || t('stockUi.product.saveFailed'));
        }
      }),
    );

  };

  const handleProductCreate = (e) => {
    e.preventDefault();
  };

  const handleOnChange = (e: any) => {
    const { value, type, name } = e.target;

    if (name === 'warranty_type') {
      setFormData({
        ...formData,
        warranty_type: value,
        warranty_days: '',
      });
      return;
    }

    // One serial is one unit, so the quantity is not asked for twice -- it is
    // counted here as they are typed, split the same way the server splits them.
    // Emptied entirely, the field is handed back so a product without serials
    // can still be given a quantity by hand.
    if (name === 'opening_serial_no') {
      const counted = String(value ?? '')
        .split(/[\r\n,]+/)
        .map((entry) => entry.trim())
        .filter(Boolean).length;

      setFormData({
        ...formData,
        opening_serial_no: value,
        opening_qty: counted > 0 ? counted : '',
      });
      return;
    }

    switch (type) {
      case 'checkbox':
        setFormData({
          ...formData,
          [name]: e.target.checked,
        });
        break;
      default:
        setFormData({
          ...formData,
          [name]: value,
        });
    }
  };

  const handleGroupChange = (selectedOption: any) => {
    setFormData((prev) => ({
      ...prev,
      group_id: selectedOption?.value ?? '',
    }));
  };

  const handlePackSizeChange = (selectedOption: any) => {
    setFormData((prev) => ({
      ...prev,
      pack_size_id: selectedOption?.value ?? '',
    }));
  };

  const handleCategoryChange = (selectedOption: any) => {
    const selectedId = selectedOption?.value ?? '';

    setCategoryId(selectedId);

    setFormData((prev) => ({
      ...prev,
      category_id: selectedId,
    }));
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (formData.warranty_type === '1' || formData.warranty_type === '2') {
      // numeric only: allow digits, backspace, delete, arrows etc.
      if (
        !/[0-9]/.test(e.key) &&
        e.key !== 'Backspace' &&
        e.key !== 'Delete' &&
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowRight' &&
        e.key !== 'Tab'
      ) {
        e.preventDefault();
      }
    }
  };

  const brandOptions = [
    { id: '', name: t('stockUi.productList.notApplicable') },
    ...withLocalNames(brand?.brandDdl?.data, languageCode),
  ];

  const optionsWithAll = [
    { id: '', name: t('uiLabel.Select Category') },
    ...withLocalNames(ddlCategory, languageCode),
  ];

  // Optional, so the list opens on this blank option rather than forcing a
  // pick -- CategoryDropdown auto-selects its first option when nothing is
  // chosen yet.
  const productGroupOptions = [
    { id: '', name: t('stockUi.productList.notApplicable') },
    ...withLocalNames(ddlProductGroup, languageCode),
  ];

  useEffect(() => {
    if (Array.isArray(categoryData?.ddlData?.data?.category)) {
      setDdlCategory(categoryData?.ddlData?.data?.category || []);
      setCategoryId(categoryData.ddlData[0]?.id ?? null);
    }
  }, [categoryData]);

  useEffect(() => {
    if (Array.isArray(productGroupData?.ddlData?.data)) {
      setDdlProductGroup(productGroupData?.ddlData?.data || []);
    }
  }, [productGroupData]);

  // Same shape as the group: optional, so it opens on "Not applicable".
  const packSizeOptions = [
    { id: '', name: t('stockUi.productList.notApplicable') },
    ...(Array.isArray(ddlPackSize) ? ddlPackSize : []),
  ];

  useEffect(() => {
    if (Array.isArray(packSizeData?.ddlData?.data)) {
      setDdlPackSize(packSizeData?.ddlData?.data || []);
    }
  }, [packSizeData]);

  useEffect(() => {
    setFormData((prev) => {
      const next = { ...prev };
      let changed = false;

      if (
        Array.isArray(productTypeOptions) &&
        productTypeOptions.length > 0 &&
        !productTypeOptions.some((item: any) => String(item.id) === String(prev.product_type ?? ''))
      ) {
        next.product_type = String(productTypeOptions[0].id);
        changed = true;
      }

      if (
        Array.isArray(unitOptions) &&
        unitOptions.length > 0 &&
        !unitOptions.some((item: any) => String(item.id) === String(prev.unit_id ?? ''))
      ) {
        next.unit_id = String(unitOptions[0].id);
        changed = true;
      }

      return changed ? next : prev;
    });
  }, [productTypeOptions, unitOptions]);

  const handleBrandChange = (selectedOption: any) => {
    const selectedId = selectedOption?.value ?? '';

    setFormData((prev) => ({
      ...prev,
      manufacture_id: selectedId,
    }));
  };


  return (
    <div>
      <HelmetTitle title={formData?.id ? t('uiLabel.Edit Product') : t('stockUi.product.addTitle')} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {category.isLoading == true ? <Loader /> : ''}

        <div>
          <label htmlFor="" className='text-sm'>{t('uiLabel.Select Brand')}</label>
          <CategoryDropdown
            onChange={handleBrandChange}
            className="w-full text-sm !"
            categoryDdl={brandOptions}
            value={formData.manufacture_id}
          />
        </div>
        {needProductGroup && (
          <div>
            <label htmlFor="" className='text-sm'>{t('stockUi.product.selectProductGroup')}</label>
            <CategoryDropdown
              onChange={handleGroupChange}
              className="w-full text-sm !"
              categoryDdl={productGroupOptions}
              value={formData.group_id}
              placeholder={t('stockUi.product.notApplicablePlaceholder')}
            />
          </div>
        )}
        {needPackage && (
          <div>
            <label htmlFor="" className='text-sm'>{t('stockUi.product.selectPackage')}</label>
            <CategoryDropdown
              onChange={handlePackSizeChange}
              className="w-full text-sm !"
              categoryDdl={packSizeOptions}
              value={formData.pack_size_id}
              placeholder={t('stockUi.product.notApplicablePlaceholder')}
            />
          </div>
        )}
        {categoryData.isLoading ? (
          <Loader />
        ) : (
          <div>
            <label htmlFor="" className='text-sm'>{t('uiLabel.Select Category')}</label>
            <CategoryDropdown
              onChange={handleCategoryChange}
              className="w-full text-sm !"
              categoryDdl={optionsWithAll}
              value={formData.category_id}
            />
          </div>
        )}
        {/* <DropdownCommon
 id="category_id"
 name={'category_id'}
 label="Select Category"
 onChange={handleOnChange}
 className=""
 data={category?.ddlData?.data?.category}
 defaultValue={formData?.category_id?.toString() ?? ''}
        /> */}
        {needCode && (
          <InputElement
            id="code"
            value={formData.code ?? ''}
            name="code"
            placeholder={t('uiLabel.Enter Product Code')}
            label={t('uiLabel.Product Code')}
            className={''}
            onChange={handleOnChange}
          />
        )}
        {/* English and the company's local language share one box, with an
            ENG | local switch inside it (plain box when no local language). */}
        <BilingualInput
          name="name"
          kind="name"
          value={formData.name ?? ''}
          localValue={formData.name_local ?? ''}
          placeholder={t('stockUi.product.enterName')}
          label={t('uiLabel.Product Name')}
          onChange={handleOnChange}
          onLocalChange={(value) => setFormData({ ...formData, name_local: value })}
        />
        <BilingualInput
          name="description"
          kind="description"
          value={formData.description ?? ''}
          localValue={formData.description_local ?? ''}
          placeholder={t('stockUi.product.enterDescription')}
          label={t('uiLabel.Product Description')}
          onChange={handleOnChange}
          onLocalChange={(value) => setFormData({ ...formData, description_local: value })}
        />
        {/* The two prices side by side in one cell, the way Product Type and
            Unit already are below: they are read together. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
          <InputElement
            id="purchase_price"
            value={
              formData.purchase_price ? formData.purchase_price.toString() : ''
            }
            name="purchase_price"
            placeholder={t('stockUi.product.enterPurchasePrice')}
            label={t('uiLabel.Purchase Price')}
            className={''}
            onChange={handleOnChange}
          />
          <InputElement
            id="sales_price"
            value={formData.sales_price ? formData.sales_price.toString() : ''}
            name="sales_price"
            placeholder={t('stockUi.product.enterSalesPrice')}
            label={t('uiLabel.Sales Price')}
            className={''}
            onChange={handleOnChange}
          />
        </div>

        {/* the text '0' is truthy, so this has to be asked, not assumed */}
        {isBranchSettingOn(settings, 'warranty_controll') ? (
          <>
            <DropdownCommon
              id="warranty_type"
              label={t('uiLabel.Select Waranty/Guaranty Type')}
              onChange={handleOnChange}
              name="warranty_type"
              className=""
              data={warrantyTypeOptions}
              value={formData?.warranty_type?.toString() || '0'}
            />
            <InputElement
              id="warranty_days"
              value={formData.warranty_days || ''}
              name="warranty_days"
              placeholder={t('stockUi.product.warrantyDaysPlaceholder')}
              label={t('uiLabel.Warranty Days')}
              onChange={handleOnChange}
              onKeyDown={handleKeyDown}
              disabled={formData.warranty_type === '0'}
              inputMode={
                ['1', '2'].includes(formData.warranty_type.toString())
                  ? 'numeric'
                  : 'text'
              }
              pattern={
                ['1', '2'].includes(formData.warranty_type.toString())
                  ? '[0-9]*'
                  : undefined
              }
            />
          </>
        ) : (
          ''
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
          <div className="w-full">
            <DropdownCommon
              id="product_type"
              label={t('stockUi.product.selectProductType')}
              onChange={handleOnChange}
              name="product_type"
              className="w-full"
              data={category?.ddlData?.data?.product_type}
              value={formData?.product_type?.toString() ?? ''}
            />
          </div>

          <div className="w-full">
            <DropdownCommon
              id="unit_id"
              label={t('uiLabel.Select Unit')}
              onChange={handleOnChange}
              name="unit_id"
              className="w-full"
              data={category?.ddlData?.data?.unit}
              value={formData?.unit_id?.toString() ?? ''}
            />
          </div>
        </div>
        {/* Measurement and packaging: additional information and nothing else.
            Left empty on a product they simply do not print. Each pair goes
            together. A measurement carries at most three decimals (0.667), a
            package size two -- each column's own scale. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
          <InputElement
            id="measurement"
            // `?? ''`, not a truthy test: a measurement of 0 is a value, and a
            // truthy check would render it as a blank box.
            value={formData.measurement ?? ''}
            name="measurement"
            inputMode="decimal"
            step="0.001"
            placeholder={t('stockUi.productList.egValue', { v: '0.667' })}
            label={t('uiLabel.Measurement')}
            description={t('stockUi.product.measurementHelp')}
            className={''}
            onChange={handleOnChange}
          />
          <DropdownCommon
            id="measurement_unit_id"
            label={t('uiLabel.Measurement Unit')}
            onChange={handleOnChange}
            name="measurement_unit_id"
            className="w-full"
            data={measurementUnitOptions}
            value={formData?.measurement_unit_id?.toString() ?? ''}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
          <InputElement
            id="package_size"
            value={formData.package_size ?? ''}
            name="package_size"
            inputMode="decimal"
            step="0.01"
            placeholder={t('stockUi.productList.egValue', { v: '10' })}
            label={t('uiLabel.Package Size')}
            description={t('stockUi.product.packageSizeHelp')}
            className={''}
            onChange={handleOnChange}
          />
          <DropdownCommon
            id="package_unit_id"
            label={t('uiLabel.Package Type')}
            onChange={handleOnChange}
            name="package_unit_id"
            className="w-full"
            data={measurementUnitOptions}
            value={formData?.package_unit_id?.toString() ?? ''}
          />
        </div>
        <InputElement
          id="order_level"
          // value={formData.order_level.toString()}
          value={formData.order_level ? formData.order_level.toString() : ''}
          name="order_level"
          placeholder={t('stockUi.product.enterOrderLevel')}
          label={t('uiLabel.Order Level')}
          className={''}
          onChange={handleOnChange}
        />
      </div>

      {/* Only while creating: an existing product's opening is corrected from
          the list, where the stock it already carries is in view. */}
      {isOpeningEnabled && !id && (
        <div className="mt-4 rounded border border-[rgb(var(--c-border))] p-3">
          <h4 className="mb-1 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {t('uiLabel.Opening Stock')}
          </h4>
          <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
            {t('stockUi.product.openingHelp')}
          </p>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {/* First, and a box rather than a line: serials are entered one to a
                row and there is no telling how many. It can be dragged taller
                for a long list without pushing the rest of the form about. */}
            <div className="md:col-span-3">
              <label
                htmlFor="opening_serial_no"
                className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                {t('uiLabel.IMEI / Serial')}
              </label>
              <Textarea
                id="opening_serial_no"
                name="opening_serial_no"
                rows={3}
                value={formData.opening_serial_no ?? ''}
                onChange={handleOnChange}
                placeholder={t('stockUi.product.serialPlaceholder')}
                className={`${FIELD_TEXTAREA} block w-full resize-y p-2 text-sm`}
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {t('stockUi.product.serialHelp')}
              </p>
            </div>

            <div>
              <InputElement
                id="opening_qty"
                name="opening_qty"
                type="number"
                step="0.01"
                min={0}
                value={formData.opening_qty ? formData.opening_qty.toString() : ''}
                placeholder={t('uiLabel.Enter Quantity')}
                label={t('uiLabel.Quantity')}
                className={''}
                onChange={handleOnChange}
                // Counted from the serials while there are any. Left editable it
                // could be made to disagree with them, and the server would
                // ignore it anyway -- the serials decide.
                disabled={hasOpeningSerials}
              />
              {hasOpeningSerials && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t('stockUi.product.serialCounted')}
                </p>
              )}
            </div>
            <InputElement
              id="opening_rate"
              name="opening_rate"
              type="number"
              step="0.01"
              min={0}
              value={formData.opening_rate ? formData.opening_rate.toString() : ''}
              placeholder={t('stockUi.product.ratePlaceholder')}
              label={t('uiLabel.Rate')}
              className={''}
              onChange={handleOnChange}
            />
          </div>
        </div>
      )}

      <div className="flex mt-4 justify-center items-center">
        {id ? (
          <ButtonLoading
            onClick={handleBranchUpdate}
            buttonLoading={buttonLoading}
            label={t('stockUi.product.updateCtrlU')}
            className="whitespace-nowrap mr-2 py-1.5"
            icon={<FiRefreshCcw className="text-lg mr-2" />}
          />
        ) : (
          <ButtonLoading
            onClick={handleButtonClick}
            buttonLoading={buttonLoading}
            label={t('uiLabel.Save')}
            className="whitespace-nowrap mr-2 py-1.5"
            icon={<FiSave className="text-lg mr-2" />}
          />
        )}
        <ButtonLoading
          onClick={() => navigate(backTo)}
          label={t('uiLabel.Go to back')}
          className="whitespace-nowrap mr-2 py-1.5"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </div>
  );
};

export default AddProduct;
