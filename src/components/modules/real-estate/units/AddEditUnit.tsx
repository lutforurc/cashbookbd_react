import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { FiSave, FiRefreshCcw, FiArrowLeft } from "react-icons/fi";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import InputElement from "../../../utils/fields/InputElement";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import { toast } from "react-toastify";
import { status } from "../../../utils/fields/DataConstant";
import { clearUnitState, unitEdit, unitStore, unitUpdate } from "./unitSlice";
import { UnitItem } from "./types";
import { getInitialUnit } from "./getInitialUnit";
import BuildingFloorDropdown from "../../../utils/utils-functions/BuildingFloorDropdown";
import { set } from "react-datepicker/dist/date_utils";

const AddEditUnit = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id, flatId } = useParams();

  const isEdit = Boolean(id);

  const unitState = useSelector((state: any) => state.buildingUnits);

  const [buttonLoading, setButtonLoading] = useState(false);
  const [saleDate, setSaleDate] = useState<Date | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<any>(null);
  const [formData, setFormData] = useState<UnitItem>(
    getInitialUnit(flatId ? Number(flatId) : 0)
  );

  /* ================= EDIT MODE ================= */


  useEffect(() => {
    if (isEdit) {
      dispatch(unitEdit(Number(id)) as any);
    }
  }, [id, dispatch]);

  // editUnit এ data আসলে
  useEffect(() => {
    const u = unitState?.editUnit;
    if (!u) return;

    setFormData(u);
    setSaleDate(u.sale_date ? new Date(u.sale_date) : null);

    // ✅ react-select expects {value,label}
    setSelectedFloor({
      value: u.flat_id,
      label: u.flat?.flat_name || u.flat?.name || t('moduleUi2.reBUnit.basement'),
    });
  }, [unitState?.editUnit]);

  const resetFormKeepFloor = () => {
    // ✅ যেটা সিলেক্ট করা আছে সেটা রেখে দাও
    const keepFlatId =
      Number(formData.flat_id) || Number(selectedFloor?.value) || 0;

    // ✅ সব reset, কিন্তু flat_id same
    setFormData(getInitialUnit(keepFlatId));
    setSaleDate(null);

    // ✅ dropdown reset হবে না
    // setSelectedFloor(null); ❌ বাদ
  };


  /* ================= HANDLERS ================= */

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "number" ? Number(value) : value,
    }));
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: Number(value),
    }));
  };

  const handleDate =
    (field: keyof UnitItem, setter: any) => (date: Date | null) => {
      setter(date);
      setFormData((prev) => ({
        ...prev,
        [field]: date ? dayjs(date).format("YYYY-MM-DD") : null,
      }));
    };

  const handleSave = async () => {
    if (buttonLoading) return; // already saving: Enter or a second click must not send it twice
    setButtonLoading(true);

    const action = isEdit
      ? await dispatch(unitUpdate(formData) as any)
      : await dispatch(unitStore(formData) as any);

    setButtonLoading(false);

    if (action.meta.requestStatus === "fulfilled") {
      dispatch(clearUnitState());

      toast.success(isEdit ? t('reUi.unitUpdated') : t('reUi.unitCreated'), {
        autoClose: 3000,
      });

      if (isEdit) {
        navigate("/real-estate/unit/list", { replace: true });
        return;
      }

      resetFormKeepFloor();
      return;
    }

    console.log("SAVE FAILED ACTION:", action);
    toast.error(action.payload || t('reUi.unitSaveFailed'));
  };

  const handleReset = () => {
    setFormData(getInitialUnit(flatId ? Number(flatId) : 0));
    setSaleDate(null);
  };

  const handleBuildingSelect = (option: any) => {
    setSelectedFloor(option);
    setFormData((prev) => ({
      ...prev,
      flat_id: option.value,
    }));
  };
  /* ================= RENDER ================= */
  const handleUnitTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const unitTypes = [
    { id: "unit", name: t('uiLabel.Unit') },
    { id: "parking", name: t('uiLabel.Parking') },
  ];

  return (
    <>
      <HelmetTitle title={isEdit ? t('uiLabel.Edit Unit') : t('reUi.addUnit')} />

      {/* BASIC INFO */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <div>
          <label>{t('reUi.selectFloor')}</label>
          <BuildingFloorDropdown
            name="flat_id"
            value={selectedFloor}
            onSelect={handleBuildingSelect}
          />
        </div>
        <InputElement
          id="unit_no"
          name="unit_no"
          label={t('reUi.unitNo')}
          placeholder={t('moduleUi2.reBUnit.unitNoPh')}
          value={formData.unit_no}
          onChange={handleOnChange}
        />

        <InputElement
          id="size_sqft"
          name="size_sqft"
          label={t('reUi.sizeSqft')}
          placeholder="1200"
          value={formData.size_sqft}
          onChange={handleOnChange}
        />

        <InputElement
          id="allocated_cost"
          name="allocated_cost"
          label={t('uiLabel.Allocated Cost')}
          placeholder="0.00"
          value={formData.allocated_cost}
          onChange={handleOnChange}
        />

        <InputElement
          id="sale_price"
          name="sale_price"
          label={t('reUi.unitRate')}
          placeholder="0.00"
          value={formData.sale_price ?? ""}
          onChange={handleOnChange}
        />

        <div>
          <label>{t('uiLabel.Sale Date')}</label>
          <InputDatePicker
 selectedDate={saleDate}
 setSelectedDate={setSaleDate}
 className="w-full "
 setCurrentDate={handleDate("sale_date", setSaleDate)}
          />
        </div>
      </div>

      {/* STATUS & NOTES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">

        <div className="col-span-1">
          <InputElement
            id="notes"
            name="notes"
            label={t('uiLabel.Notes')}
            placeholder={t('uiLabel.Optional notes')}
            value={formData.notes ?? ""}
            onChange={handleOnChange}
          />
        </div>
        <div className="col-span-1">
          <DropdownCommon
 id="unit_type"
 name="unit_type"
 label={t('uiLabel.Select Unit Type')}
 data={unitTypes}
 className=""
 value={String(formData.unit_type ?? "unit")}   // ✅ controlled
 onChange={handleUnitTypeChange}
          />
        </div>
        <div className="col-span-1">
          <DropdownCommon
 id="status"
 name="status"
 label={t('reUi.selectStatus')}
 data={status}
 className=""
 value={formData.status.toString()}
 onChange={handleSelectChange}
          />
        </div>
      </div>

      {/* ACTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-4">
        <ButtonLoading
          onClick={handleSave}
          buttonLoading={buttonLoading}
          label={isEdit ? t('uiLabel.Update') : t('uiLabel.Save')}
          className="p-2"
          icon={<FiSave className="mr-2 text-lg" />}
        />

        <ButtonLoading
          onClick={handleReset}
          buttonLoading={false}
          label={t('uiLabel.Reset')}
          className="p-2"
          icon={<FiRefreshCcw className="mr-2 text-lg" />}
        />

        <ButtonLoading
          onClick={() => navigate(`/real-estate/unit/list`)}
          buttonLoading={false}
          label={t('uiLabel.Back')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </>
  );
};

export default AddEditUnit;
