import { useMemo } from 'react';
import { TAB_BAR, tabPill } from '../../../utils/others/RouteTabs';
import { FiClock, FiLogOut, FiUserX } from 'react-icons/fi';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import routes from '../../../services/appRoutes';
import AttendanceReport from './AttendanceReport';
import HelmetTitle from '../../../utils/others/HelmetTitle';

// label and title are translation keys, read through t() below.
const reportTabs = [
  {
    key: 'absent',
    label: 'attendanceReport.absent',
    title: 'hrmException.absentReport',
    path: routes.hrms_absent_report,
    defaultStatus: 'absent',
    reportType: 'absent' as const,
    icon: FiUserX,
  },
  {
    key: 'late',
    label: 'attendanceReport.late',
    title: 'hrmException.lateReport',
    path: routes.hrms_late_report,
    defaultStatus: 'late',
    reportType: 'late' as const,
    icon: FiClock,
  },
  {
    key: 'early_out',
    label: 'attendanceReport.earlyOut',
    title: 'hrmException.earlyOutReport',
    path: routes.hrms_early_out_report,
    defaultStatus: 'early_out',
    reportType: 'early_out' as const,
    icon: FiLogOut,
  },
];

const AttendanceExceptionReports = ({ user }: any) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const activeTab = useMemo(
    () => reportTabs.find((tab) => location.pathname === tab.path) || reportTabs[0],
    [location.pathname],
  );

  return (
    <div>
      <HelmetTitle title={t(activeTab.title)} />
      <div className={TAB_BAR}>
        {reportTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab.key === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => navigate(tab.path)}
              className={tabPill(active)}
            >
              <Icon />
              <span className="grid">
                <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">{t(tab.label)}</span>
                <span className="col-start-1 row-start-1 text-center">{t(tab.label)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <AttendanceReport
        user={user}
        reportTitle={t(activeTab.title)}
        defaultStatus={activeTab.defaultStatus}
        reportType={activeTab.reportType}
        showTitle={false}
      />
    </div>
  );
};

export default AttendanceExceptionReports;
