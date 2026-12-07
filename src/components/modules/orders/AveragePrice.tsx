import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react'
import HelmetTitle from '../../utils/others/HelmetTitle'
import { useDispatch, useSelector } from 'react-redux';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import Loader from '../../../common/Loader';
import { getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import OrderDropdown from '../../utils/utils-functions/OrderDropdown';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { orderType } from '../../utils/fields/DataConstant';
import { FiCheckSquare, FiRefreshCcw } from 'react-icons/fi';
import { getAverageOrderPrice } from './ordersSlice';
import { toast } from 'react-toastify';
import checkNumber from '../../utils/utils-functions/numberCheck';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { branchFormVariant, separateEntriesShown } from '../../utils/userFeatureSettings';

const AveragePrice = (user: any) => {
    const { t } = useTranslation();
    const categoryData = useSelector((state) => state.category);
    const branchDdlData = useSelector((state) => state.branchDdl);
    const orders = useSelector((state) => state.orders);
    const settings = useSelector((state: any) => state.settings);
    // Branch Setup -> Forms Setup: the shortcut below opens the separate Cash
    // Received screen, so it follows the received mode -- not offered at all
    // when the branch takes the unified Received Entry instead.
    const showSeparateReceived = separateEntriesShown(
        branchFormVariant(settings, 'received_entry_mode')
    );
    const [selectedOption, setSelectedOption] = useState<OptionType | null>(null);
    const [dropdownData, setDropdownData] = useState<any[]>([]);
    const [buttonLoading, setButtonLoading] = useState(false);
    const [isSelected, setIsSelected] = useState<number | string>('');
    const [ddlCategory, setDdlCategory] = useState<any[]>([]);
    const [reportType, setReportType] = useState('');
    const [categoryId, setCategoryId] = useState<number | string | null>(null);
    const [orderData, setOrderData] = useState<{ isLoading: boolean; data?: any } | null>(null);
    const [averageData, setAverageData] = useState<averageData>({
        branchId: '',
        orderNumber: '',
        reportType: '',
    });

    interface averageData {
        branchId: string;
        orderNumber: string;
        reportType: string;
    }

    interface OptionType {
        value: string;
        label: string;
        additionalDetails: string;
    }
    const dispatch = useDispatch();
    useEffect(() => {
        dispatch(getDdlProtectedBranch());
        setIsSelected(user.user.branch_id);
        setAverageData({ ...averageData, branchId: user.user.branch_id });

        if (Array.isArray(categoryData)) {
            setDdlCategory(categoryData); // Use data if it's an array
            setCategoryId(ddlCategory[0]?.id);
        } else {
            setDdlCategory([]); // Fallback to empty array
        }

    }, []);

    const handleBranchChange = (e: any) => {
        setAverageData({ ...averageData, branchId: e.target.value });
    };


    useEffect(() => {
        setOrderData({ isLoading: orders.isLoading, data: orders.data });
    }, [orders?.data]);


    const handleActionButtonClick = (e: any) => {
        setButtonLoading(true);
        setButtonLoading(false);

        dispatch(getAverageOrderPrice(averageData, function (message) {
            if (message) {
                toast.info(message);
            }
        }));

    };

    useEffect(() => {
        if (
            branchDdlData?.protectedData?.data &&
            branchDdlData?.protectedData?.transactionDate
        ) {
            setDropdownData(branchDdlData?.protectedData?.data);
            setAverageData({ ...averageData, branchId: user.user.branch_id });
        } else {
        }
    }, [branchDdlData?.protectedData?.data]);

    const selectedOrderOptionHandler = (option: any) => {
        const key = 'orderNumber'; // Set the desired key dynamically
        setAverageData({ ...averageData, [key]: option.value });
    }

    const handleReportTypeChange = (e: any) => {
        const reportType = 'reportType'; // Set the desired key dynamically
        setAverageData({ ...averageData, [reportType]: e.target.value });
    }

    return (
        <>
            <HelmetTitle title={t('tabLabel.Average Price')} />
            <div className="flex justify-between mb-2">
                {selectedOption && (
                    <div className="mt-4">
                        <p>{t('invoiceUi2.selected')}:</p>
                        <p className="">{selectedOption.label}</p>
                    </div>
                )}
                <div className="flex flex-col justify-center gap-1 w-full xl:w-2/4 ms-auto me-auto">
                    <div>
                        <div>
                            {' '}
                            <label htmlFor="">{t('uiLabel.Select Branch')}</label>
                        </div>
                        <div className='w-full'>
                            {branchDdlData.isLoading == true ? <Loader /> : ''}
                            <BranchDropdown
 onChange={handleBranchChange}
 className="w-60 font-medium text-sm "
 branchDdl={dropdownData}
                            />
                        </div>
                    </div>
                    <div className=''>
                        <label htmlFor="">{t('uiLabel.Select Order')}</label>
                        <OrderDropdown  onSelect={selectedOrderOptionHandler}  />
                    </div>
                    <div className=''>
                        <div>
                            {categoryData.isLoading == true ? <Loader /> : ''}
                            <DropdownCommon id="category_type_id"
 name={'category_type_id'}
 label={t('uiLabel.Report Type')}
 onChange={handleReportTypeChange}
 className="bg-transparent"
 data={orderType} />
                        </div>
                    </div>
                    <div className='w-full'>
                        <ButtonLoading
                            onClick={handleActionButtonClick}
                            buttonLoading={buttonLoading}
                            label={t('uiLabel.Run')}
                            className="mt-0 md:mt-2 w-full"
                            icon={<FiCheckSquare className="text-lg" />}
                        />
                    </div>
                </div>
            </div>
            <div className='flex flex-col justify-center mt-4 gap-2 xl:w-2/4 ms-auto me-auto'>
                {orders?.isLoading == true ? <Loader /> : ''}
                {orderData?.data?.total_purchase_product ? (
                    <>
                        <div className='text-sm'>
                            <div className="grid items-center justify-center uppercase text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] font-bold decoration-double underline">
                                {orderData?.data?.total_purchase_product} {t('invoiceUi2.purchaseCost')}
                            </div>
                            <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                <div className="">
                                    {orderData?.data?.order_number && showSeparateReceived ? (
                                        <a
                                            href={`/accounts/cash/receive/${orderData?.data?.order_number}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="hover:underline">
                                           {t('invoiceUi2.totalQuantity')}
                                        </a>
                                    ) : (
                                        'Total Quantity'
                                    )}


                                </div>
                                <div className="text-right">
                                    {thousandSeparator(orderData?.data?.total_purchase_qty)}{" "}
                                    {orderData?.data?.product_unit}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                <div className="">{t('uiLabel.Total Cost')}</div>
                                <div className="text-right">
                                    {thousandSeparator(
                                        orderData?.data?.total_purchase_cost)}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                <div className="">{t('invoiceUi2.averagePerUnit')}</div>
                                <div className="text-right">
                                    {thousandSeparator(
                                        (orderData?.data?.total_purchase_cost) /
                                        orderData?.data?.total_purchase_qty)}
                                </div>
                            </div>
                        </div>
                        <div className='text-sm'>
                            <div className="mt-2 decoration-double grid underline items-center justify-center uppercase text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] font-bold">
                                {orderData?.data?.total_purchase_product} {t('invoiceUi2.increaseDecrease')}
                            </div>
                            <div className="">
                                <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                    <div className="">
                                       {t('uiLabel.Total increase quantity')}
                                    </div>
                                    <div className="text-right">
                                        {orderData?.data?.total_increase_qty ? thousandSeparator(orderData?.data?.total_increase_qty) : '-'}
                                        {orderData?.data?.total_increase_qty ? " " + orderData?.data?.product_unit : ""}
                                    </div>
                                </div>
                            </div>
                            <div className="">
                                <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                    <div className="">{t('invoiceUi2.totalDecreaseQuantity')}</div>
                                    <div className="text-right">
                                        {orderData?.data?.total_decrease_qty ? thousandSeparator(orderData?.data?.total_decrease_qty) : '-'}
                                        {orderData?.data?.total_decrease_qty ? " " + orderData?.data?.product_unit : ""}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className='text-sm'>
                            <div className="mt-2 decoration-double grid underline items-center justify-center uppercase text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] font-bold">
                                {orderData?.data?.total_purchase_product} {t('invoiceUi2.othersCost')}
                            </div>
                            { }
                            <div className="">
                                {orderData?.data?.others_expense && (
                                    orderData?.data?.others_expense.map((item: any) => (
                                        <>
                                            <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                                <div className="">{item.name}</div>
                                                <div className="text-right">
                                                    {thousandSeparator(item.debit)}{" "}
                                                </div>
                                            </div>
                                        </>
                                    ))
                                )}
                                <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                    <div className="">{t('invoiceUi2.grandTotalCost')}</div>
                                    <div className="text-right">
                                        {thousandSeparator(
                                            orderData?.data?.grand_total_expense 
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2 border-b border-black dark:border-white pb-1 pt-1 text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                                    <div className="">{t('invoiceUi2.netPerUnit')}</div>
                                    <div className="text-right">
                                        {thousandSeparator(
                                            (orderData?.data?.grand_total_expense) /
                                            orderData?.data?.total_purchase_qty
                                   
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (<div className='mb-10 grid items-center justify-center'>{t('invoiceUi2.noPurchaseDetails')}</div>)}






            </div>
        </>
    )
}

export default AveragePrice
