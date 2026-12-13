import React, { useEffect, useState } from 'react';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import { FaCheckDouble, FaHouse } from 'react-icons/fa6';
import { useDispatch, useSelector } from 'react-redux';

import { toast } from 'react-toastify';
import { addDayInDate } from '../../utils/utils-functions/addDayInDate';
import { FaArrowLeft } from 'react-icons/fa6';
import { useNavigate } from 'react-router-dom';
import InputDatePicker from '../../utils/fields/DatePicker';
import { formatDateBdToUsd } from '../../utils/utils-functions/formatDate';
import { storeVoucherApproval } from './voucherApprovalSlice'; 
import { FaCheckSquare } from 'react-icons/fa';
import { FiCheckSquare } from 'react-icons/fi';

interface Props {
  transaction_date: string;
  day: number;
}

const VoucherApproval = () => {
  const settings = useSelector((s: any) => s.settings);
  const dayclose = useSelector((state: any) => state.dayclose);
  const voucherApprove = useSelector((state: any) => state.voucherApproval);
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState<string>('');
  const [nextDate, setNextDate] = useState<string>('');
  const dispatch = useDispatch();
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [saveButtonLoading, setSaveButtonLoading] = useState(false);
  const [formData, setFormData] = useState({
    start_date: '',
    end_date: '',
  });

  useEffect(() => {
    if (currentDate) {
      setStartDate(formatDateBdToUsd(currentDate));
      setEndDate(formatDateBdToUsd(currentDate));
    }
  }, [currentDate]);

  useEffect(() => {
    setFormData({
      start_date: startDate ? startDate.toISOString().split('T')[0] : '',
      end_date: endDate ? endDate.toISOString().split('T')[0] : '',
    });
  }, [startDate, endDate]);

  // Update localStorage when settings change
  useEffect(() => {
    if (settings?.data?.trx_dt) {
      setFormData({
        start_date: settings?.data?.trx_dt,
        end_date: addDayInDate(settings?.data?.trx_dt, 1),
      });
      setCurrentDate(settings.data.trx_dt);
      setNextDate(settings.data.trx_dt);
      setNextDate(addDayInDate(settings.data.trx_dt, 1));
    }
  }, [settings?.data?.trx_dt]);

  // Listen for changes in other tabs
  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key === 'settings_updated') {
        window.location.reload();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [dispatch]);

  const handleSave = async () => {
    setSaveButtonLoading(true);
    await dispatch(
      storeVoucherApproval(formData, (message, success) => {
        if (success) {
            toast.success(message);
        } else {
            toast.info(message?.message);
        }
      }),
    );

    setTimeout(() => {
      setSaveButtonLoading(false);
    }, 1000);
  };
  const handleStartDate = (e: any) => {
    setStartDate(e);
  };
  const handleEndDate = (e: any) => {
    setEndDate(e);
  };

  return (
    <>
      <HelmetTitle title="Voucher Approval" />
      <div className="grid grid-cols-1 gap-2 w-full md:w-2/3 lg:w-1/2 justify-center mx-auto mt-5 ">
        <div className="grid grid-cols-2 gap-2">
        <div className="mb-1 min-w-0">
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              handleStartDate(from);
              setEndDate(to);
              handleEndDate(to);
            }}
 id="start_date"
 name="start_date"
 label={'Enter Start Date for Approval'}
 setCurrentDate={handleStartDate}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
          />
        </div>

        {/* endDate, setEndDate */}
        <div className="mb-1 min-w-0">
          <InputDatePicker
 id="end_date"
 name="end_date"
 label={'Enter End Date for Approval'}
 setCurrentDate={handleEndDate}
 className="font-medium text-sm w-full "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
          />
        </div>
        </div>

        <div className={`grid grid-cols-1 gap-1 sm:grid-cols-3`}>
          <ButtonLoading
            onClick={handleSave}
            buttonLoading={saveButtonLoading}
            label="Approved"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiCheckSquare className="text-lg mr-2" />}
          />
          <ButtonLoading
            onClick={() => navigate('/admin/remove-approval')}
            buttonLoading={false}
            label="Back"
            className="whitespace-nowrap text-center mr-0"
            icon={<FaArrowLeft className="text-lg mr-2" />}
          />
          <ButtonLoading
            onClick={() => navigate('/dashboard')}
            buttonLoading={false}
            label="Home"
            className="whitespace-nowrap text-center mr-0"
            icon={<FaHouse className="text-lg mr-2" />}
          />
        </div>
      </div>
    </>
  );
};

export default VoucherApproval;
