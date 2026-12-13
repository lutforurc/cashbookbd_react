import { formatAppDate } from '../../utils/utils-functions/appDate';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import dayjs from 'dayjs';
import { getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import {
  getEmployeeWiseInstallment,
  getFilterInstallment,
  installmentReceived,
} from './installmentSlice';
import HelmetTitle from '../../utils/others/HelmetTitle';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import Loader from '../../../common/Loader';
import InputDatePicker from '../../utils/fields/DatePicker';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import Table from '../../utils/others/Table';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { InstallmentStatus } from '../../utils/fields/DataConstant';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import StatusIcon from '../../utils/utils-functions/StatusIcon';
import InstallmentModal from './InstallmentModal';
import PaymentDetailsModal from './PaymentDetailsModal';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getEmployeesDDL } from '../hrms/employee/employeeSlice';
import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';



const StaffWiseDueInstallment = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const mobileFormat = useMobileFormat();
  const installment = useSelector((state: any) => state.installment);
  const employees = useSelector((state: any) => state.employees);

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [fieldOfficers, setFieldOfficers] = useState([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [dueOnly, setDueOnly] = useState<boolean>(true);
  const [status, setStatus] = useState<string | null>(null);
  const [upComingDays, setUpComingDays] = useState<number | null>(7);
  const [showModal, setShowModal] = useState(false);
  const [showPaymentsModal, setShowPaymentsModal] = useState(false);
  const [amount, setAmount] = useState<number | string>('');
  const [paymentInstallments, setPaymentInstallments] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [selectedInstallmentId, setSelectedInstallmentId] = useState(null);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    setBranchId(user.user.branch_id);
  }, []);


  useEffect(() => {
    if (user?.user?.branch_id) {
      dispatch(
        getEmployeesDDL({
          branchId: user.user.branch_id
        }),
      );
    }
  }, [user?.user?.branch_id]);

    useEffect(() => {
    if (employees) {
        setFieldOfficers(employees?.employeeDDL?.data?.data);
      }
  }, [employees]);


  useEffect(() => {
    if (
      branchDdlData?.protectedData?.data &&
      branchDdlData?.protectedData?.transactionDate
    ) {
      setDropdownData(branchDdlData.protectedData.data);
      const [day, month, year] =
        branchDdlData.protectedData.transactionDate.split('/');
      const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
      setStartDate(parsedDate);
      setEndDate(parsedDate);
    }
  }, [branchDdlData?.protectedData]);

  useEffect(() => {
    const responseData = installment?.employeeInstallments?.data?.data;

    if (responseData) {
      const totalInstallments = responseData.total_installments ?? 0; // fallback to 0 if undefined
      setTableData(responseData?.installments);
    } else {
      setTableData([]);
    }
  }, [installment?.employeeInstallments]);

  useEffect(() => {
    if (!startDate || !endDate || !branchId) return;

    const payload = {
      branch_id: branchId,
      employee_id: employeeId || null,
      startDate: dayjs(startDate).format('YYYY-MM-DD'),
      endDate: dayjs(endDate).format('YYYY-MM-DD'),
      due_only: dueOnly,
      upcoming_day: upComingDays,
      status: status || undefined,
    };

    dispatch(getEmployeeWiseInstallment(payload));
  }, [branchId, employeeId, startDate, endDate, dueOnly, status, upComingDays]);

  const handleDueToggle = () => {
    setDueOnly(!dueOnly);
  };

  const handleSave = () => {
    const payloads = {
      branch_id: branchId,
      employee_id: employeeId,
      startDate: dayjs(startDate).format('YYYY-MM-DD'),
      endDate: dayjs(endDate).format('YYYY-MM-DD'),
      due_only: dueOnly,
      upcoming_day: upComingDays,
      status: status || undefined,
    };

    let payload = {
      installment_id: selectedInstallmentId,
      amount,
      remarks,
    };
    // The modal stays open until the server has taken it.
    return dispatch(installmentReceived(payload))
      .unwrap()
      .then((response: any) => {
        const message = response?.message || t('stockUi.installment.receivedOk');
        if (response && response.success === false) {
          toast.info(message);
          return;
        }
        dispatch(getEmployeeWiseInstallment(payloads));
        toast.success(message);
        setShowModal(false);
      })
      .catch((error) => {
        toast.error(error?.message || t('stockUi.installment.receiveFailed'));
      });
  };

  const handleOnStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setStatus(value || null);
  };

  const handleReceive = (installment_id: any, defaultAmount = '') => {
    setSelectedInstallmentId(installment_id);
    setAmount(defaultAmount); // set the passed value as string
    setRemarks('');
    setShowModal(true);
  };

  const handleInstallments = (installments: any) => {
    setPaymentInstallments(installments);
    setShowPaymentsModal(true);
  };

  const handleBranchChange = (e: any) => setBranchId(e.target.value);
  const handleEmployeeChange = (e: any) => setEmployeeId(e.target.value);

  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      width: '50px !important',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => <div className="w-25">{row?.sl_number || '-'}</div>,
    },
    {
      key: 'customer_name',
      header: t('uiLabel.Customer Name'),
      render: (row: any) => (
        <div className="">
          <span className="block">{row?.customer_name}</span>
          {row?.father && <span className="block">{row?.father}</span>}
          <span className="block">{row?.customer_address}</span>
          <span className="block">{formatMobile(row?.customer_mobile, mobileFormat)}</span>
          { row?.employee && <span className="block border-t border-red-500">{row?.employee}</span> }
        </div>
      ),
    },
    {
      key: 'installment_no',
      header: t('uiLabel.Inst No'),
      render: (row: any) => (
        <>
          {row.payments.length > 0 ? (
            <ButtonLoading
              onClick={() => handleInstallments(row.payments)}
              label={row.installment_no}
              className="mt-0 pt-1 pb-1 border border-black dark:border-white rounded-sm"
            />
          ) : (
            <span className="p-4">{row.installment_no}</span>
          )}
        </>
      ),
    },
    {
      key: 'invoice_no',
      header: t('uiLabel.Due Date'),
      render: (row: any) => (
        <div className="">
          <span className="block">{formatAppDate(row?.due_date) || row?.due_date}</span>
        </div>
      ),
    },
    {
      key: 'amount',
      header: (
        <div className="text-right">
          <span className="block">{t('stockUi.installment.instAmount')}</span>
          <span className="block border-t border-t-red">{t('uiLabel.Due Amount')}</span>
        </div>
      ),
      width: '150px !important',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div className="text-right">
          <span className="block">
            {row?.amount ? thousandSeparator(row.amount) : '-'}
          </span>
          <span className="block border-t border-t-red rounded-sm">
            {row?.due_amount ? thousandSeparator(row.due_amount) : '-'}
          </span>
        </div>
      ),
    },
    {
      key: 'paid_amount',
      header: t('uiLabel.Rcv Amount'),
      width: '100px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <div className="text-right">
          {row?.paid_amount ? thousandSeparator(row.paid_amount) : '-'}
        </div>
      ),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '150px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <>
          {row.due_amount > 0 ? (
            <ButtonLoading
              onClick={() => handleReceive(row.installment_id, row.due_amount)}
              buttonLoading={buttonLoading}
              label={t('uiLabel.Receive')}
              className="mt-0 pt-2 pb-2"
            />
          ) : (
            <div className="text-center">
              {row?.received_date ? formatAppDate(row.received_date) || row.received_date : '-'}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      width: '150px',
      render: (row: any) => (
        <div className="text-right">
          <StatusIcon status={row?.status} />
        </div>
      ),
    },
  ];

  const columnToSum = 'due_amount'; // or any dynamic key you choose
  const totalSum = tableData?.reduce((acc, row) => {
    const value = Number(row?.[columnToSum]);
    return acc + (isNaN(value) ? 0 : value);
  }, 0);

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Employee Wise Installments')} />
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-3">
        <div>
          {branchDdlData.isLoading && <Loader />}
          <label>{t('uiLabel.Select Branch')}</label>
          <BranchDropdown
            defaultValue={user?.user?.branch_id}
            onChange={handleBranchChange}
            className="w-full font-medium text-sm p-[3px]"
            branchDdl={dropdownData}
          />
        </div>
        <div>
          <label>{t('uiLabel.Start Date')}</label>
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }}
 setCurrentDate={setStartDate}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
          />
        </div>
        <div>
          <label>{t('uiLabel.End Date')}</label>
          <InputDatePicker
 setCurrentDate={setEndDate}
 className="font-medium text-sm w-full "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
          />
        </div>
        <div>
          {/* <label>Select Branch</label> */}
          {employees.loading && <Loader />}
          <DropdownCommon
            id="employee_id"
            name={'employee_id'}
            selectOption={t('stockUi.installment.selectAll')}
            label={t('uiLabel.Select Field Officer')}
            onChange={handleEmployeeChange}
            defaultValue={''}
            data={fieldOfficers}
            className="w-full font-medium text-sm p-[3px]"
          />
        </div>
        <div>
          <DropdownCommon
            id="business_type_id"
            name={'business_type_id'}
            label={t('stockUi.installment.selectStatus')}
            onChange={handleOnStatusChange}
            defaultValue={''}
            className="w-full font-medium text-sm p-[3px]" 
            data={InstallmentStatus}
          />
        </div>

        <div className="flex flex-col justify-center md:mt-6">
          <ToggleSwitch
            label={t('uiLabel.Show All')}
            checked={!dueOnly}
            onChange={handleDueToggle}
          />
        </div>
      </div>
      <div className="overflow-y-auto">
        {installment.isLoading ? (
          <Loader />
        ) : (
          <>
            <Table columns={columns} data={tableData || []} />
            <div className="text-right font-semibold mt-2">
              {t('stockUi.installment.totalDueAmount')}:{' '}
              {totalSum ? thousandSeparator(totalSum) : 0}
            </div>
          </>
        )}
        <InstallmentModal
          open={showModal}
          onClose={() => setShowModal(false)}
          onSave={handleSave}
          amount={amount}
          setAmount={setAmount}
          remarks={remarks}
          setRemarks={setRemarks}
        />
        <PaymentDetailsModal
          open={showPaymentsModal}
          onClose={() => setShowPaymentsModal(false)}
          installments={paymentInstallments}
        />
      </div>
    </div>
  );
};

export default StaffWiseDueInstallment;
