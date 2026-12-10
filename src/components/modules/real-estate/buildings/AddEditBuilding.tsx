import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import { FiSave, FiRefreshCcw, FiArrowLeft } from "react-icons/fi";
import { useParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import InputElement from "../../../utils/fields/InputElement";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import DdlMultiline from "../../../utils/utils-functions/DdlMultiline";

import { status } from "../../../utils/fields/DataConstant";
import { BuildingItem } from "./types";
import { getInitialBuilding } from "./initial";
import { buildingEdit, buildingStore, buildingUpdate } from "./buildingsSlice";
import ProjectAreaDropdown from "../../../utils/utils-functions/ProjectAreaDropdown";
import ProjectDropdown from "../../../utils/utils-functions/ProjectDropdown";
import { toast } from "react-toastify";
// import {
//   buildingStore,
//   buildingUpdate,
//   buildingEdit,
// } from "./buildingSlice";  

const AddEditBuilding = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch<any>();
  const { id, projectId } = useParams();

  const buildingState = useSelector((state: any) => state.buildings);

  const [buttonLoading, setButtonLoading] = useState(false);

  const [startDate, setStartDate] = useState<Date | null>(null);
  const [completionDate, setCompletionDate] = useState<Date | null>(null);
  const [saleDate, setSaleDate] = useState<Date | null>(null);
  const [projectOption, setProjectOption] = useState<any>(null);

  const [formData, setFormData] = useState<BuildingItem>(
    getInitialBuilding(projectId)
  );

  /* ================= EDIT MODE ================= */
  useEffect(() => {
    if (id) {
      dispatch(buildingEdit(Number(id)));
    }
  }, [id]);

  useEffect(() => {
    if (buildingState?.editBuilding) {
      const b = buildingState.editBuilding;

      setFormData(b);

      setStartDate(b.start_date ? new Date(b.start_date) : null);
      setCompletionDate(
        b.completion_date ? new Date(b.completion_date) : null
      );
      setSaleDate(b.sale_date ? new Date(b.sale_date) : null);

      if (b.project_id) {
        setProjectOption({ value: b.project_id, label: b.project?.name ?? "" });
      }
    }
  }, [buildingState?.editBuilding]);

  /* ================= HANDLERS ================= */

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (buttonLoading) return; // already saving: Enter or a second click must not send it twice
    setButtonLoading(true);

    const action = id
      ? await dispatch(buildingUpdate(formData))
      : await dispatch(buildingStore(formData));

    setButtonLoading(false);

    if (
      buildingStore.fulfilled.match(action) ||
      buildingUpdate.fulfilled.match(action)
    ) {
      toast.success(id ? t('moduleUi2.reBBuilding.updated') : t('moduleUi2.reBBuilding.created'));
    } else {
      toast.error(t('moduleUi2.reBBuilding.saveFailed'));
    }
  };

  const handleReset = () => {
    setFormData(getInitialBuilding(projectId));
    setStartDate(null);
    setCompletionDate(null);
    setSaleDate(null);
  };

  const handleLedgerSelect = (option: any) => {
    setFormData((prev) => ({
      ...prev,
      customer_id: option.value,
    }));
  };

  const handleDate =
    (field: string, setter: any) => (date: Date | null) => {
      setter(date);
      setFormData((prev) => ({
        ...prev,
        [field]: date ? dayjs(date).format("YYYY-MM-DD") : "",
      }));
    };

  /* ================= RENDER ================= */

  const handleProjectSelect = (option: any) => {
    setProjectOption(option);
    setFormData((prev) => ({
      ...prev,
      project_id: option?.value,
    }));
  };


  return (
    <>
      <HelmetTitle title={id ? t('moduleUi2.reBBuilding.editTitle') : t('moduleUi2.reBBuilding.addTitle')} />

      {/* {buildingState.loading && <Loader />} */}

      {/* BASIC INFO */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <div className="">
          <label htmlFor="">{t('moduleUi2.reBBuilding.selectProject')}</label>
          <ProjectDropdown onSelect={handleProjectSelect} value={projectOption} className="" />
        </div>
        <InputElement
 id="name"
 name="name"
 label={t('moduleUi2.reBFlat.buildingName')}
 placeholder={t('moduleUi2.reBBuilding.enterName')}
 className=""
 value={formData.name}
 onChange={handleOnChange}
        />

        <InputElement
 id="floors_count"
 name="floors_count"
 label={t('moduleUi2.reBBuilding.totalFloors')}
 className=""
 placeholder="0"
 value={formData.floors_count}
 onChange={handleOnChange}
        />


      </div>

      {/* COST INFO */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <InputElement
          id="construction_cost"
          name="construction_cost"
          label={t('uiLabel.Construction Cost')}
          placeholder="0.00"
          value={formData.construction_cost}
          onChange={handleOnChange}
        />

        <InputElement
          id="total_cost"
          name="total_cost"
          label={t('uiLabel.Total Cost')}
          placeholder="0.00"
          value={formData.total_cost}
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

      {/* DATES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
        <div className="w-full">
          <label>{t('uiLabel.Start Date')}</label>
          <InputDatePicker
 selectedDate={startDate}
 setSelectedDate={setStartDate}
 className="w-full "
 setCurrentDate={handleDate("start_date", setStartDate)}
          />
        </div>

        <div>
          <label>{t('uiLabel.Completion Date')}</label>
          <InputDatePicker
 selectedDate={completionDate}
 setSelectedDate={setCompletionDate}
 className="w-full "
 setCurrentDate={handleDate(
              "completion_date",
 setCompletionDate
            )}
          />
        </div>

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

      {/* LAND OWNER */}
      {/* <div className="grid grid-cols-1 mb-2">
        <label>Land Owner</label>
        <DdlMultiline onSelect={handleLedgerSelect} acType="" />
      </div> */}

      {/* NOTES */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
        <div className="sm:col-span-2">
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
 id="status"
 name="status"
 label={t('reUi.selectStatus')}
 data={status}
 className=""
 value={formData.status?.toString()}
 onChange={handleSelectChange}
          />
        </div>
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
          onClick={() => navigate(`/real-estate/building/list`)}
          buttonLoading={false}
          label={t('uiLabel.Back')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </>
  );
};

export default AddEditBuilding;
