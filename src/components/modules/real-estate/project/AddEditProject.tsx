import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { FiSave, FiRefreshCcw, FiArrowLeft } from 'react-icons/fi';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { status } from '../../../utils/fields/DataConstant';

import { ProjectItem } from './types';
import { getInitialProject } from './initial';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import { fetchAreaDdl } from '../area/projectAreaSlice';
import ProjectAreaDropdown from '../../../utils/utils-functions/ProjectAreaDropdown';
import { projectStore, projectEdit, projectUpdate } from './projectSlice';
import { toast } from 'react-toastify';

const AddEditProject = (user: any) => {
  const { t } = useTranslation();
    const navigate = useNavigate();
    const dispatch = useDispatch<any>();
    const { id, areaId } = useParams();
    const projectState = useSelector((state: any) => state.realEstateProjects);

    const branchDdlData = useSelector((state) => state.branchDdl);
    const [branchId, setBranchId] = useState<number | null>(null);
    const [dropdownData, setDropdownData] = useState<any[]>([]);
    const [ledgerId, setLedgerAccount] = useState<number | null>(null);
    const [salesDate, setSalesDate] = useState<Date | null>(null); // Define state with type
    const [purchaseDate, setPurchaseDate] = useState<Date | null>(null); // Define state with type
    const [areaOption, setAreaOption] = useState<any>(null);
    const [landOwnerOption, setLandOwnerOption] = useState<any>(null);

    // ✅ initial state ONLY from initial.ts
    const [formData, setFormData] = useState<ProjectItem>(
        getInitialProject(areaId)
    );

    const [buttonLoading, setButtonLoading] = useState(false);

    // EDIT MODE — load project data
    useEffect(() => {
        if (id) dispatch(projectEdit(Number(id)));
    }, [id]);

    useEffect(() => {
        dispatch(getDdlProtectedBranch());
        dispatch(fetchAreaDdl());

        const branch = user?.user?.branch_id;

        if (branch) {
            setBranchId(branch);

            setFormData((prev) => ({
                ...prev,
                branch_id: branch, // 🔥 MUST
            }));
        }
    }, []);


    useEffect(() => {
        if (
            branchDdlData?.protectedData?.data &&
            branchDdlData?.protectedData?.transactionDate
        ) {
            setDropdownData(branchDdlData?.protectedData?.data);
            setBranchId(user.user.branch_id);
        } else {
        }
    }, [branchDdlData?.protectedData?.data]);

    // Populate form on edit
    useEffect(() => {
        const project = projectState?.editProject;
        if (project) {
            setFormData((prev) => ({ ...prev, ...project }));
            if (project.branch_id) setBranchId(project.branch_id);
            if (project.purchase_date) setPurchaseDate(new Date(project.purchase_date));
            if (project.sale_date) setSalesDate(new Date(project.sale_date));
            if (project.area_id) {
                setAreaOption({ value: project.area_id, label: project.area?.name ?? '' });
            }
            if (project.customer_id) {
                setLandOwnerOption({ value: project.customer_id, label: project.customer_name ?? '' });
            }
        }
    }, [projectState?.editProject]);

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

        if (id) {
            const resultAction = await dispatch(projectUpdate({ ...formData, id } as any));
            setButtonLoading(false);
            if (projectUpdate.fulfilled.match(resultAction)) {
                toast.success(t('moduleUi2.reBProject.updated'));
            } else {
                toast.error(t('moduleUi2.reBProject.updateFailed'));
            }
            return;
        }

        const resultAction = await dispatch(projectStore(formData));

        setButtonLoading(false);

        if (projectStore.fulfilled.match(resultAction)) {
            toast.success(t('moduleUi2.reBProject.created'));
        } else {
            toast.error(t('moduleUi2.reBProject.createFailed'));

        }
    };

    const handleReset = () => {
        setFormData(getInitialProject(areaId));
    };
    const handleBranchChange = (e: any) => {
        const value = e.target.value;
        setBranchId(value);

        setFormData((prev) => ({
            ...prev,
            branch_id: value,
        }));
    };

    const handleAreaSelect = (option: any) => {
        setAreaOption(option);
        setFormData((prev) => ({
            ...prev,
            area_id: option?.value,
        }));
    };

    const selectedLedgerOptionHandler = (option: any) => {
        setLandOwnerOption(option);
        setLedgerAccount(option?.value);

        setFormData((prev) => ({
            ...prev,
            customer_id: option?.value,
        }));
    };


    const handleSalesDate = (date: Date | null) => {
        setSalesDate(date);
        setFormData((prev) => ({
            ...prev,
            sale_date: date
                ? dayjs(date).format("YYYY-MM-DD")
                : "",
        }));
    };
    const handlePurchaseDate = (date: Date | null) => {
        setPurchaseDate(date);
        setFormData((prev) => ({
            ...prev,
            purchase_date: date
                ? dayjs(date).format("YYYY-MM-DD")
                : "",
        }));
    };


    return (
        <>
            <HelmetTitle title={id ? t('moduleUi2.reBProject.editTitle') : t('moduleUi2.reBProject.addTitle')} />

            {/* {projectState.isLoading && <Loader />} */}

            {/* BASIC INFO */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                <div>
                    <div>
                        {' '}
                        <label htmlFor="">{t('uiLabel.Select Branch')}</label>
                    </div>
                    <div className="w-full">
                        {branchDdlData.isLoading == true ? <Loader /> : ''}
                        <BranchDropdown
 defaultValue={user?.user?.branch_id}
 onChange={handleBranchChange}
 className="w-60 font-medium text-sm  "
 branchDdl={dropdownData}
                        />
                    </div>
                </div>
                <div className="">
                    <label htmlFor="">{t('moduleUi2.reBProject.selectLocation')}</label>
                    <ProjectAreaDropdown onSelect={handleAreaSelect} value={areaOption} />
                </div>
                <div className="">
                    <label htmlFor="">{t('moduleUi2.reBProject.selectLandOwner')}</label>
                    <DdlMultiline onSelect={selectedLedgerOptionHandler} acType={''} className='' value={landOwnerOption} />
                </div>
                <InputElement
                    id="name"
                    name="name"
                    label={t('uiLabel.Project / Land Name')}
                    placeholder={t('uiLabel.Enter Project Name')}
                    value={formData.name}
                    onChange={handleOnChange}
                />
                
                <InputElement
                    id="location_details"
                    name="location_details"
                    label={t('uiLabel.Location Details')}
                    placeholder={t('uiLabel.Detailed location info')}
                    value={formData.location_details}
                    onChange={handleOnChange}
                />
                <InputElement
                    id="area_sqft"
                    name="area_sqft"
                    label={t('moduleUi2.reBProject.areaSqft')}
                    placeholder={t('uiLabel.Enter Area Size')}
                    value={formData.area_sqft}
                    onChange={handleOnChange}
                />
            </div>

            {/* LOCATION & PURCHASE */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">

                <InputElement
                    id="purchase_price"
                    name="purchase_price"
                    label={t('uiLabel.Purchase Price')}
                    placeholder="0.00"
                    value={formData.purchase_price}
                    onChange={handleOnChange}
                />
                <InputElement
                    id="sale_price"
                    name="sale_price"
                    label={t('uiLabel.Sale Price')}
                    placeholder="0.00"
                    value={formData.sale_price ?? ''}
                    onChange={handleOnChange}
                />
                <InputElement
                    id="notes"
                    name="notes"
                    label={t('uiLabel.Notes')}
                    placeholder={t('uiLabel.Optional notes')}
                    value={formData.notes}
                    onChange={handleOnChange}
                />
            </div>

            {/* SALE INFO */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                <div className="w-full">
                    <label htmlFor="">{t('uiLabel.Purchase Date')}</label>
                    <InputDatePicker
 setCurrentDate={handlePurchaseDate}
 className="font-medium text-sm w-full "
 selectedDate={purchaseDate}
 setSelectedDate={setPurchaseDate}
                    />
                </div>
                <div className="w-full">
                    <label htmlFor="">{t('uiLabel.Sales Date')}</label>
                    <InputDatePicker
 setCurrentDate={handleSalesDate}
 className="font-medium text-sm w-full "
 selectedDate={salesDate}
 setSelectedDate={setSalesDate}
                    />
                </div>
                <DropdownCommon
 id="status"
 name="status"
 label={t('reUi.selectStatus')}
 data={status}
 value={formData.status?.toString()}
 className="bg-transparent"
 onChange={handleSelectChange}
                />
            </div>

           
            {/* ACTIONS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-4">
                <ButtonLoading
                    onClick={handleSave}
                    buttonLoading={buttonLoading}
                    label={id ? t('uiLabel.Update') : t('uiLabel.Save')}
                    className=''
                    icon={<FiSave className="text-lg" />}
                />
                <ButtonLoading
                    onClick={handleReset}
                    buttonLoading={false}
                    label={t('uiLabel.Reset')}
                    icon={<FiRefreshCcw className="text-lg" />}
                />
                <ButtonLoading
                  onClick={() => navigate(`/real-estate/project-list`)}
                  buttonLoading={false}
                  label={t('uiLabel.Back')}
                  className="whitespace-nowrap text-center mr-0"
                  icon={<FiArrowLeft className="text-lg mr-2" />}
                />
            </div>
        </>
    );
};

export default AddEditProject;
