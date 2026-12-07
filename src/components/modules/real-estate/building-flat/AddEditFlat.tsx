import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import { FiSave, FiRefreshCcw, FiArrowLeft } from "react-icons/fi";
import { useParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import InputElement from "../../../utils/fields/InputElement";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import { status } from "../../../utils/fields/DataConstant";
import { FlatItem } from "./types";


import {
  flatEdit,
  flatStore,
  flatUpdate,
} from "./flatSlice";

import BuildingDropdown from "../../../utils/utils-functions/BuildingDropdown";
import { getInitialFlat } from "./getInitialFloor";
import { toast } from "react-toastify";

const AddEditFlat = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id, buildingId } = useParams();

  const flatState = useSelector((state: any) => state.flats);

  const [buttonLoading, setButtonLoading] = useState(false);
  const [saleDate, setSaleDate] = useState<Date | null>(null);
  const [buildingOption, setBuildingOption] = useState<any>(null);

  const [formData, setFormData] = useState<FlatItem>(
    getInitialFlat(buildingId)
  );

  /* ================= EDIT MODE ================= */
  useEffect(() => {
    if (id) {
      dispatch(flatEdit(Number(id)) as any);
    }
  }, [id, dispatch]);

  useEffect(() => {
    if (flatState?.editFlat) {
      const f = flatState.editFlat;
      setFormData(f);
      setSaleDate(f.sale_date ? new Date(f.sale_date) : null);
      if (f.building_id) {
        setBuildingOption({ value: f.building_id, label: f.building?.name ?? "" });
      }
    }
  }, [flatState?.editFlat]);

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
    (field: keyof FlatItem, setter: any) => (date: Date | null) => {
      setter(date);
      setFormData((prev) => ({
        ...prev,
        [field]: date ? dayjs(date).format("YYYY-MM-DD") : null,
      }));
    };

  const handleBuildingSelect = (option: any) => {
    setBuildingOption(option);
    setFormData((prev) => ({
      ...prev,
      building_id: option?.value,
    }));
  };

  const handleSave = async () => {
    if (buttonLoading) return; // already saving: Enter or a second click must not send it twice
    setButtonLoading(true);

    const action = id
      ? await dispatch(flatUpdate(formData) as any)
      : await dispatch(flatStore(formData) as any);

    setButtonLoading(false);

    if (
      flatStore.fulfilled.match(action) ||
      flatUpdate.fulfilled.match(action)
    ) {
      toast.success(id ? t('moduleUi2.reBFlat.updated') : t('moduleUi2.reBFlat.created'));
    } else {
      toast.error(t('moduleUi2.reBFlat.saveFailed'));
    }
  };

  const handleReset = () => {
    setFormData(getInitialFlat(buildingId));
    setSaleDate(null);
  };

  /* ================= RENDER ================= */

  return (
    <>
      <HelmetTitle title={id ? t('moduleUi2.reBFlat.editTitle') : t('moduleUi2.reBFlat.addTitle')} />

      {/* BASIC INFO */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <div>
          <label>{t('moduleUi2.reBFlat.selectBuilding')}</label>
          <BuildingDropdown onSelect={handleBuildingSelect} value={buildingOption} />
        </div>

        <InputElement
          id="flat_name"
          name="flat_name"
          label={t('uiLabel.Flat Name')}
          placeholder={t('moduleUi2.reBFlat.flatNamePh')}
          value={formData.flat_name}
          onChange={handleOnChange}
        />

        <InputElement
          id="floor_no"
          name="floor_no"
          label={t('moduleUi2.reBFlat.floorNo')}
          placeholder="0"
          value={formData.floor_no}
          onChange={handleOnChange}
        />
      </div>

      {/* COST & UNITS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <InputElement
          id="total_units"
          name="total_units"
          label={t('reUi.totalUnits')}
          placeholder="1"
          value={formData.total_units}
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
          label={t('uiLabel.Sale Price')}
          placeholder="0.00"
          value={formData.sale_price ?? ""}
          onChange={handleOnChange}
        />
      </div>

      {/* SALE DATE */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <div>
          <label>{t('uiLabel.Sale Date')}</label>
          <InputDatePicker
 selectedDate={saleDate}
 setSelectedDate={setSaleDate}
 className="w-full "
 setCurrentDate={handleDate("sale_date", setSaleDate)}
          />
        </div>


        <InputElement
          id="notes"
          name="notes"
          label={t('uiLabel.Notes')}
          placeholder={t('uiLabel.Optional notes')}
          value={formData.notes ?? ""}
          onChange={handleOnChange}
        />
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

      {/* ACTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-4">
        <ButtonLoading
          onClick={handleSave}
          buttonLoading={buttonLoading}
          label={id ? t('uiLabel.Update') : t('uiLabel.Save')}
          icon={<FiSave className="text-lg" />}
        />

        <ButtonLoading
          onClick={handleReset}
          buttonLoading={false}
          label={t('uiLabel.Reset')}
          icon={<FiRefreshCcw className="text-lg" />}
        />

        <ButtonLoading
          onClick={() => navigate(`/real-estate/building/floor/list`)}
          buttonLoading={false}
          label={t('uiLabel.Back')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </>
  );
};

export default AddEditFlat;
