import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiSearch } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_GENERAL_DUTY_BALANCE_URL } from '../../../services/apiRoutes';
import { chartDate } from '../../../utils/utils-functions/formatDate';
import { rl } from '../../../../i18n/reportLabel';
import { useTranslation } from 'react-i18next';

/**
 * General duty balance: days earned by attending a weekly holiday declared
 * general duty, days given back as adjusted holidays, and what is left. Both
 * kinds of date are set on the Holidays screen.
 */
const GeneralDutyBalance: React.FC<{ user?: any }> = ({ user }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdl = useSelector((state: any) => state.branchDdl);
  const [branchId, setBranchId] = useState<string>(String(user?.branch_id ?? ''));
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const search = async () => {
    setLoading(true);
    try {
      const res = await httpService.get(API_GENERAL_DUTY_BALANCE_URL, { params: { branch_id: branchId } });
      if (res?.data?.success === false) {
        toast.error(res?.data?.message);
        setReport(null);
        return;
      }
      setReport(res?.data?.data ?? null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message);
    } finally {
      setLoading(false);
    }
  };

  const number = (key: string, header: string) => ({
    key,
    header: rl(header),
    width: '110px',
    headerClass: 'text-right',
    cellClass: 'text-right',
    render: (row: any) => (row[key] === 0 ? '-' : String(row[key])),
  });

  const dates = (key: string, header: string) => ({
    key,
    header: rl(header),
    cellClass: 'whitespace-normal!',
    render: (row: any) => (row[key] ?? []).map((d: string) => chartDate(d)).join(', ') || '-',
  });

  const columns = [
    { key: 'name', header: rl('Employee'), width: '200px', render: (r: any) => `${r.name}${r.card_no ? ` (${r.card_no})` : ''}` },
    number('earned', 'Earned'),
    number('used', 'Used'),
    number('balance', 'Balance'),
    dates('earned_dates', 'Worked on'),
    dates('used_dates', 'Taken on'),
  ];

  return (
    <div>
      <HelmetTitle title={rl('General Duty Balance')} />
      <div className="mb-3 flex flex-wrap items-center gap-2 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        <div className="w-full sm:w-64">
          <BranchDropdown
            defaultValue={branchId}
            onChange={(e: any) => setBranchId(e.target.value)}
            className="w-full p-2 text-sm font-medium"
            branchDdl={branchDdl?.protectedData?.data || []}
          />
        </div>
        <ButtonLoading onClick={search} buttonLoading={loading} disabled={loading} label={t('uiLabel.Search')} icon={<FiSearch className="mr-2" />} className="whitespace-nowrap" />
      </div>
      <p className="mb-2 text-sm text-[rgb(var(--c-text-muted))]">
        {rl('Set the dates on the Holidays screen: "General Duty" makes a weekly holiday a working day, "Adjusted Holiday" gives a day back. A negative balance is owed by the employee.')}
      </p>
      <Table columns={columns} data={report?.rows ?? []} />
    </div>
  );
};

export default GeneralDutyBalance;
