import React, { useEffect, useState } from 'react'
import HelmetTitle from '../../utils/others/HelmetTitle' 
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { FiHome, FiSave } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { storeDayClose } from './daycloseSlice';
import { toast } from 'react-toastify';
import { addDayInDate } from '../../utils/utils-functions/addDayInDate';
import { getSettings } from '../settings/settingsSlice';
import { FaArrowLeft } from "react-icons/fa6"; 
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toLocalDigits } from '../../../i18n/mapper';
import dayjs from 'dayjs';
import InputDatePicker from '../../utils/fields/DatePicker';
import { formatDateBdToUsd } from '../../utils/utils-functions/formatDate'; 

interface Props {
    transaction_date: string;
    day: number;
}

const JumpDate = () => {
    const settings = useSelector((s: any) => s.settings);
    const dayclose = useSelector((state: any) => state.dayclose);
    const navigate = useNavigate();
    const [currentDate, setCurrentDate] = useState<string>('');
    const [nextDate, setNextDate] = useState<string>('');
    const dispatch = useDispatch();
    const { t, i18n } = useTranslation('common');
    const [startDate, setStartDate] = useState<Date | null>(null);
      const [saveButtonLoading, setSaveButtonLoading] = useState(false);
    const [formData, setFormData] = useState({
        current_date: "",
        next_date: "",
    });

    useEffect(() => {
        if (currentDate) {
          setStartDate( formatDateBdToUsd (currentDate) );
        }
      }, [currentDate]);

    const handleOnChange = (e: any) => {
        const { name, value } = e.target;
        setFormData({
            ...formData,
            [name]: value
        });
    }

    useEffect(() => {
        setFormData({
            // The LOCAL day: toISOString() is UTC and sent a date picked in
            // Dhaka (UTC+6) as the day before.
            current_date: startDate ? dayjs(startDate).format('YYYY-MM-DD') : '',
            next_date: startDate ? dayjs(startDate).format('YYYY-MM-DD') : '',
        });
    }, [startDate]);


    // Update localStorage when settings change
    useEffect(() => {
        if (settings?.data?.trx_dt) {
            setFormData({
                current_date: settings?.data?.trx_dt,
                next_date: addDayInDate(settings?.data?.trx_dt, 1)
            });
            setCurrentDate(settings.data.trx_dt);
            setNextDate(settings.data.trx_dt);
            setNextDate(addDayInDate(settings.data.trx_dt, 1));
        }
    }, [settings.data.trx_dt, dayclose?.data?.trx_date]);

    // The latest date before jumping from it.
    useEffect(() => {
        dispatch(getSettings(undefined) as any);
    }, [dispatch]);

    // Other tabs and PCs: useTrxDateSync in the layout keeps settings current.




    // One place for both outcomes: the button always comes back, a failure says
    // so (unless the http layer already did), and only a real date change
    // tells this browser's other tabs (useTrxDateSync reloads them).
    const handleSave = async () => {
        setSaveButtonLoading(true);
        try {
            const saved: any = await dispatch(storeDayClose(formData) as any);
            toast.success(t('uiLabel.Transaction date is now {{date}}.', { date: toLocalDigits(saved?.current_date ?? '', i18n.language) }));
            await dispatch(getSettings(undefined) as any);
            localStorage.setItem('settings_updated', Date.now().toString());
        } catch (error: any) {
            if (!error?.toastReported) {
                toast.error(
                    (typeof error === 'string' && error) ||
                        error?.response?.data?.error?.message ||
                        error?.response?.data?.message ||
                        t('uiLabel.Day Close could not be saved.'),
                );
            }
        } finally {
            setSaveButtonLoading(false);
        }
    }
    const handleStartDate = (e: any) => {
        setStartDate(e);
    };
 
    const buttonLoading = true;
    return (
        <>
            <HelmetTitle title={t('uiLabel.Jump Date')} />
            <div className="grid grid-cols-1 gap-2 w-2/3 md:w-2/3 lg:w-1/3 justify-center mx-auto mt-5 ">
          
            <div className='w-full mb-1'>
                <InputDatePicker 
 id="jump_date"
 name="jump_date" 
 label={t('uiLabel.Current Date (Transaction Date)')}
 setCurrentDate={handleStartDate}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
                />
            </div>
               
                <div className={`grid grid-cols-1 gap-1 sm:grid-cols-3`}>
                    <ButtonLoading
                        onClick={handleSave}
                        buttonLoading={saveButtonLoading}
                        label={t('uiLabel.Update')}
                        className="whitespace-nowrap text-center mr-0"
                        icon={<FiSave className="text-lg mr-2" />}
                        disabled={saveButtonLoading}
                    />
                   

                     <ButtonLoading
                       onClick={() => navigate('/admin/dayclose')}
                       buttonLoading={false}
                       label={t('uiLabel.Back')}
                       className="whitespace-nowrap text-center mr-0"
                       icon={<FaArrowLeft className="text-lg mr-2" />}
                     />
                     <ButtonLoading
                       onClick={() => navigate('/dashboard')}
                       buttonLoading={false}
                       label={t('uiLabel.Home')}
                       className="whitespace-nowrap text-center mr-0"
                       icon={<FiHome className="text-lg mr-2" />}
                     />
                </div>
            </div>
        </>
    )
}

export default JumpDate