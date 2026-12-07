import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from "react";
import { FiSave, FiRefreshCcw, FiArrowLeft, FiEdit2 } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { useParams, useNavigate } from "react-router-dom";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import InputElement from "../../../utils/fields/InputElement";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import { toast } from "react-toastify";
import { fetchUnitChargeType, storeUnitChargeType, updateUnitChargeType } from "./unitSlice";
import routes from "../../../services/appRoutes";
 

/* ================= TYPES ================= */

interface ChargeTypeForm {
  id?: number;
  name: string;
  effect: "+" | "-";
  sort_order: number;
  is_active: number;
  notes?: string;
}

/* ================= COMPONENT ================= */

const AddEditUnitChargeType = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams(); // charge type id
  const isEdit = Boolean(id);

  const { editChargeType, loading } = useSelector(
    (state: any) => state.buildingUnits
  );

  const [buttonLoading, setButtonLoading] = useState(false);

  const [form, setForm] = useState<ChargeTypeForm>({
    name: "",
    effect: "+",
    sort_order: 1,
    is_active: 1,
    notes: "",
  });

  /* ================= EDIT MODE ================= */

  useEffect(() => {
    if (isEdit) {
      dispatch(fetchUnitChargeType(Number(id)));
    }
  }, [id]);

  useEffect(() => {
    if (editChargeType) {
      setForm(editChargeType);
    }
  }, [editChargeType]);

  /* ================= HANDLERS ================= */

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "sort_order" ? Number(value) : value,
    }));
  };

  const handleSave = async () => {
    if (buttonLoading) return; // already saving: Enter or a second click must not send it twice
    setButtonLoading(true);

    const action = isEdit ? await dispatch(updateUnitChargeType(form)) : await dispatch(storeUnitChargeType(form));

    setButtonLoading(false);

    if (action.type.endsWith("/fulfilled")) {
      toast.success(
        isEdit ? t('moduleUi2.reBChargeType.updated') : t('moduleUi2.reBChargeType.created')
      );
      navigate((routes as any).real_estate_unit_types_list);
    } else {
      toast.error(t('moduleUi2.reBChargeType.saveFailed'));
    }
  };

  const handleReset = () => {
    setForm({
      name: "",
      effect: "+",
      sort_order: 1,
      is_active: 1,
      notes: "",
    });
  };

  /* ================= RENDER ================= */

  return (
    <>
      <HelmetTitle title={isEdit ? t('moduleUi2.reBChargeType.editTitle') : t('moduleUi2.reBChargeType.addTitle')} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
        <InputElement
 label={t('uiLabel.Charge Type Name')}
 name="name"
 className=""
 value={form.name}
 onChange={handleChange}
        />

        <DropdownCommon
 label={t('uiLabel.Effect')}
 name="effect"
 data={[
            { id: "+", name: t('moduleUi2.reBChargeType.add') },
            { id: "-", name: t('moduleUi2.reBChargeType.subtract') },
          ]}
 className=""
 value={form.effect}
 onChange={handleChange}
        />
      </div>

      <div className="grid grid-cols-1 gap-2 mb-3">
       <InputElement
 label={t('uiLabel.Notes')}
 name="notes"
 value={form.notes ?? ""}
 onChange={handleChange}
 className=""
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
        <InputElement
 label={t('uiLabel.Sort Order')}
 name="sort_order"
 type="number"
 value={form.sort_order}
 onChange={handleChange}
 className=""
        />
        <DropdownCommon
 label={t('uiLabel.Status')}
 name="is_active"
 data={[
            { id: 1, name: t('uiLabel.Active') },
            { id: 0, name: t('uiLabel.Inactive') },
          ]}
 value={form.is_active}
 onChange={handleChange}
 className=""
        />
      </div>


      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-4">
        <ButtonLoading
          onClick={handleSave}
          buttonLoading={buttonLoading}
          label={isEdit ? t('uiLabel.Update') : t('uiLabel.Save')}
          className="p-2"
          icon={isEdit ? <FiEdit2 className="mr-2! text-lg" /> : <FiSave className="mr-2! text-lg" />}
        />

        <ButtonLoading
          onClick={handleReset}
          buttonLoading={false}
          label={t('uiLabel.Reset')}
          icon={<FiRefreshCcw className="mr-2! text-lg" />}
          className="p-2"
        />

        <ButtonLoading
          onClick={() => navigate((routes as any).real_estate_unit_types_list)}
          buttonLoading={false}
          label={t('uiLabel.Back')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiArrowLeft className="text-lg mr-2" />}
        />
      </div>
    </>
  );
};

export default AddEditUnitChargeType;
