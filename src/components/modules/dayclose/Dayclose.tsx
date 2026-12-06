import { formatAppDate } from '../../utils/utils-functions/appDate';
import React, { useEffect, useState } from 'react'
import HelmetTitle from '../../utils/others/HelmetTitle'
import InputElement from '../../utils/fields/InputElement'
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { FiHome, FiSave } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { storeDayClose } from './daycloseSlice';
import { toast } from 'react-toastify';
import { addDayInDate } from '../../utils/utils-functions/addDayInDate';
import { getSettings } from '../settings/settingsSlice';
import { FaPersonSkating } from "react-icons/fa6";
import { hasPermission } from '../../utils/permissionChecker';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toLocalDigits } from '../../../i18n/mapper';


const Dayclose = () => {
    const settings = useSelector((s: any) => s.settings);
    const dayclose = useSelector((state: any) => state.dayclose);
    const navigate = useNavigate();
    const [currentDate, setCurrentDate] = useState<string>('');
    const [nextDate, setNextDate] = useState<string>('');
    const dispatch = useDispatch();
    const { t, i18n } = useTranslation('common');
      const [saveButtonLoading, setSaveButtonLoading] = useState(false);
      const [jumpDateButtonLoading, setJumpDateButtonLoading] = useState(false);
    const [formData, setFormData] = useState({
        current_date: "",
        next_date: "",
    });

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

        // dispatch(getSettings());
        
    }, [settings.data.trx_dt, dayclose?.data?.trx_date]);

    // Other tabs and PCs: useTrxDateSync in the layout keeps settings current.

    const handleJumpDate = () => {
        navigate('/admin/jumpdate', { state: { current_date: formData.current_date, next_date: formData.next_date } });
    }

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
 
    const buttonLoading = true;
    return (
        <>
            <HelmetTitle title={t('uiLabel.Day Close')} />
            <div className="grid grid-cols-1 gap-2 w-full md:w-2/3 lg:w-1/2 justify-center mx-auto mt-5 "> 
                {/* Shown, not typed: Update always moves one day on from the
                    transaction date. Another date is Jump Date's job. */}
                <InputElement
                    id="current_date"
                    value={toLocalDigits(formatAppDate(currentDate) || currentDate, i18n.language)}
                    name="current_date"
                    label={t('uiLabel.Current Date (Transaction Date)')}
                    className={'mb-2'}
                    disabled
                    onChange={() => undefined}
                />
                <InputElement
                    id="next_date"
                    value={toLocalDigits(formatAppDate(nextDate) || nextDate, i18n.language)}
                    name="next_date"
                    label={t('uiLabel.Next Date (Upcoming Transaction Date)')}
                    className={'mb-2'}
                    disabled
                    onChange={() => undefined}
                />

                <div className={`grid grid-cols-1 gap-x-1 gap-y-1 ${hasPermission(settings.data.permissions, 'dayclose.jumpdate') ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                    <ButtonLoading
                        onClick={handleSave}
                        buttonLoading={saveButtonLoading}
                        label={t('uiLabel.Update')}
                        className="whitespace-nowrap text-center mr-0"
                        icon={<FiSave className="text-lg mr-2" />}
                        disabled={saveButtonLoading}
                    />
                    
                    {hasPermission(settings.data.permissions, 'dayclose.jumpdate') && (
                        <ButtonLoading
                        onClick={handleJumpDate}
                        buttonLoading={jumpDateButtonLoading}
                        label={t('uiLabel.Jump Date')}
                        className="whitespace-nowrap text-center mr-0"
                        icon={<FaPersonSkating className="text-lg mr-2" />}
                    /> 
                    )}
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

export default Dayclose