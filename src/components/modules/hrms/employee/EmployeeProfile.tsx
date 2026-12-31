import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiAlertCircle, FiArrowLeft, FiEdit2, FiFileText, FiLogOut, FiPhone, FiWifiOff } from 'react-icons/fi';
import { FaUser } from 'react-icons/fa';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_EMPLOYEE_PROFILE_URL } from '../../../services/apiRoutes';
import resolveAssetUrl from '../../../services/resolveAssetUrl';
import routes from '../../../services/appRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';
import CareerSection from './CareerSection';
import PayAccountCard from './PayAccountCard';
import MaternityCard from './MaternityCard';
import PortalAccessCard from './PortalAccessCard';
import InputDatePicker from '../../../utils/fields/DatePicker';
import CallLink from '../../../utils/components/CallLink';

/**
 * Employee Profile (owner, 30 Dec 2026): everything about one employee that
 * used to take six screens -- details, the month's attendance as a calendar,
 * leave left, the last salary rows, the loan still owed and the face
 * terminals that know them. Reads GET hrms/employee/profile/{id}.
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The calendar's colours, one per attendance status. */
const DAY_TONE: Record<string, string> = {
  present: 'bg-emerald-500 text-white',
  late: 'bg-amber-500 text-white',
  half_day: 'bg-lime-500 text-white',
  absent: 'bg-rose-500 text-white',
  leave: 'bg-violet-500 text-white',
  holiday: 'bg-sky-400 text-white',
};

const MISSING_LABEL: Record<string, string> = {
  father_name: 'employeeList.missingFatherName',
  father_name_local: 'employeeList.missingFatherNameLocal',
  mobile: 'employeeList.missingMobile',
  date_of_birth: 'employeeList.missingDob',
};

/** yyyy-mm-dd <-> Date, in local time (the picker hands back a Date). */
const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return y ? new Date(y, (m || 1) - 1, d || 1) : null;
};
const fromDate = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const clock = (value?: string | null) => {
  const m = /(\d{1,2}):(\d{2})/.exec(String(value || ''));
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
};

const EmployeeProfile = (_props: any) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const env = useSelector((state: any) => state.settings?.data?.env);
  const local = i18n.language !== 'en';
  const n = (value: number | string | null | undefined) => toLocalDigits(String(value ?? ''), i18n.language);
  const pick = (en?: string | null, bn?: string | null) => (local && bn) || en || '';
  // No ৳: Satoshi has no glyph for it and NikoshBAN's looks broken beside Latin text; each amount has its label.
  const money = (value: number) => n(Math.round(value).toLocaleString('en-IN'));
  const dmy = (value?: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    return m ? n(`${m[3]}/${m[2]}/${m[1]}`) : '—';
  };

  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumped after a career change, so the header and details show the new designation or pay.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    httpService
      .get(`${API_HRMS_EMPLOYEE_PROFILE_URL}/${id}`, { params: { month } })
      .then((res) => {
        setData(res?.data?.data?.data ?? res?.data?.data ?? null);
        setFailed(false);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [id, month, version]);

  if (loading && !data) return <Loader />;
  if (failed && !data) return <div className={`${CARD} p-6 text-center text-sm text-danger`}>{t('hrmProfile.loadFailed')}</div>;
  if (!data) return null;

  const e = data.employee;
  const att = data.attendance;
  const photo = e.photo_path ? resolveAssetUrl(e.photo_path, env) : '';

  // The month as a calendar: blanks up to the 1st's weekday, then one box a day.
  const [year, mon] = month.split('-').map(Number);
  const firstWeekday = new Date(year, mon - 1, 1).getDay();
  const daysInMonth = new Date(year, mon, 0).getDate();
  const byDate: Record<string, any> = Object.fromEntries((att.days || []).map((d: any) => [d.date, d]));

  const facts: [string, React.ReactNode][] = [
    [t('hrmProfile.serial'), n(e.serial) || '—'],
    [t('hrmProfile.cardNo'), n(e.card_no) || '—'],
    [t('hrmProfile.fatherName'), pick(e.father_name, e.father_name_local) || '—'],
    [t('hrmProfile.mobile'), e.mobile ? <CallLink phone={e.mobile} className="inline-flex items-center gap-1 text-primary hover:underline"><FiPhone className="h-3 w-3" />{n(e.mobile)}</CallLink> : '—'],
    [t('hrmProfile.gender'), e.gender || '—'],
    [t('hrmProfile.bloodGroup'), e.blood_group || '—'],
    [t('hrmProfile.dateOfBirth'), dmy(e.date_of_birth)],
    [t('hrmProfile.joiningDate'), dmy(e.joining_date)],
    [t('hrmProfile.grade'), pick(e.grade, e.grade_local) || '—'],
    [t('hrmProfile.basicSalary'), e.basic_salary ? money(e.basic_salary) : '—'],
    [t('hrmProfile.nid'), n(e.nid) || '—'],
    [t('hrmProfile.address'), e.present_address || '—'],
  ];

  const counts = att.counts || {};
  const countChips = [
    ['present', 'bg-emerald-500'],
    ['late', 'bg-amber-500'],
    ['absent', 'bg-rose-500'],
    ['leave', 'bg-violet-500'],
    ['holiday', 'bg-sky-400'],
  ];

  return (
    <>
      <HelmetTitle title={pick(e.name, e.name_local)} />

      <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <FiArrowLeft /> {t('hrmProfile.back')}
        </button>
        <div className="flex gap-2">
          <Link to={routes.hrms_employee_letters.replace(':id', String(e.id))} className={`${buttonClass('default', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
            <FiFileText /> {t('hrmProfile.letters')}
          </Link>
          {e.status === 1 && (
            <Link to={`${routes.hrms_separation_new}?employee_id=${e.id}`} className={`${buttonClass('default', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
              <FiLogOut /> {t('hrmProfile.separate')}
            </Link>
          )}
          <Link to={routes.hrms_employee_edit.replace(':id', String(e.id))} className={`${buttonClass('default', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
            <FiEdit2 /> {t('hrmProfile.edit')}
          </Link>
        </div>
      </div>

      <section className={`${CARD} mb-3 flex flex-wrap items-center gap-4 p-4`}>
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
          {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <FaUser className="h-9 w-9 text-slate-400" />}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold text-[rgb(var(--c-text))]">
            {pick(e.name, e.name_local)}
            {e.status !== 1 && (
              <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 align-middle text-xs font-semibold text-slate-600 dark:bg-slate-600 dark:text-slate-200">
                {t('hrmProfile.turnedOff')}
              </span>
            )}
          </h2>
          {local && e.name_local && <div className="text-sm text-slate-500">{e.name}</div>}
          <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {[pick(e.designation, e.designation_local), pick(e.department, e.department_local), e.branch].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-3">
          <div className="rounded border border-[rgb(var(--c-border))] px-3 py-2">
            <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{n(counts.present ?? 0)}</div>
            <div className="text-xs text-slate-500">{t('hrmProfile.presentThisMonth')}</div>
          </div>
          <div className="rounded border border-[rgb(var(--c-border))] px-3 py-2">
            <div className="text-lg font-bold text-amber-600 dark:text-amber-400">{n(counts.late ?? 0)}</div>
            <div className="text-xs text-slate-500">{t('hrmProfile.lateThisMonth')}</div>
          </div>
          <div className="rounded border border-[rgb(var(--c-border))] px-3 py-2">
            <div className={`text-lg font-bold ${data.loan_balance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>
              {money(data.loan_balance || 0)}
            </div>
            <div className="text-xs text-slate-500">{t('hrmProfile.loanBalance')}</div>
          </div>
        </div>
      </section>

      {data.missing_info?.length > 0 && (
        <Link
          to={routes.hrms_employee_edit.replace(':id', String(e.id))}
          className="mb-3 flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0" />
          {t('employeeList.incompleteTitle', { fields: data.missing_info.map((f: string) => t(MISSING_LABEL[f] ?? f)).join(', ') })}
        </Link>
      )}

      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <section className={`${CARD} lg:col-span-1`}>
          <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmProfile.details')}</h3>
          <dl className="divide-y divide-[rgb(var(--c-border))] text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 px-3 py-1.5">
                <dt className="shrink-0 text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="min-w-0 text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={`${CARD} lg:col-span-2`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-2">
            <h3 className="text-sm font-semibold">{t('hrmProfile.attendance')}</h3>
            {/* The app's own picker, so the month reads in the screen's language (a native
                month box always speaks the browser's). */}
            <div className="w-44">
              <InputDatePicker
                id="profile_month"
                name="profile_month"
                month
                fullMonth
                selectedDate={toDate(`${month}-01`)}
                setSelectedDate={(date) => setMonth(fromDate(date).slice(0, 7) || thisMonth())}
                setCurrentDate={(date) => setMonth(fromDate(date).slice(0, 7) || thisMonth())}
                className="w-full"
              />
            </div>
          </div>
          <div className="p-3">
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-slate-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{t(`hrmProfile.wd_${d}`)}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstWeekday }, (_, i) => <div key={`b${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const key = `${month}-${String(day).padStart(2, '0')}`;
                const entry = byDate[key];
                const status = entry ? (entry.late && entry.status === 'present' ? 'late' : entry.status) : '';
                const tip = entry
                  ? [t(`hrmProfile.st_${status}`, { defaultValue: status }), entry.in_time && `${t('hrmProfile.in')} ${clock(entry.in_time)}`, entry.out_time && `${t('hrmProfile.out')} ${clock(entry.out_time)}`]
                      .filter(Boolean)
                      .join(' · ')
                  : t('hrmProfile.noEntry');
                return (
                  <div
                    key={key}
                    title={tip}
                    className={`flex h-11 flex-col items-center justify-center rounded text-xs ${
                      DAY_TONE[status] ?? 'border border-dashed border-[rgb(var(--c-border))] text-slate-400'
                    }`}
                  >
                    <span className="font-semibold">{n(day)}</span>
                    {entry?.in_time && <span className="text-[10px] opacity-90">{n(clock(entry.in_time))}</span>}
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs">
              {countChips.map(([key, dot]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-sm ${dot}`} />
                  {t(`hrmProfile.st_${key}`)}: <strong>{n(counts[key] ?? 0)}</strong>
                </span>
              ))}
              {counts.overtime_minutes > 0 && (
                <span>
                  {t('hrmProfile.overtime')}: <strong>{n((counts.overtime_minutes / 60).toFixed(1))}</strong> {t('hrmProfile.hours')}
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      <CareerSection employeeId={Number(e.id)} joiningDate={e.joining_date} probation={data.probation} onChanged={() => setVersion((v) => v + 1)} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <section className={CARD}>
          <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmProfile.leave', { year: n(new Date().getFullYear()) })}</h3>
          {data.leave.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">{t('hrmProfile.noLeaveTypes')}</p>
          ) : (
            <ul className="divide-y divide-[rgb(var(--c-border))] text-sm">
              {data.leave.map((l: any) => {
                const share = l.quota > 0 ? Math.min(100, Math.round((l.taken / l.quota) * 100)) : 0;
                return (
                  <li key={l.type} className="px-3 py-2">
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium">{l.type}</span>
                      <span className="text-xs text-slate-500">{t('hrmProfile.leaveLine', { left: n(l.remaining), quota: n(l.quota) })}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div className="h-full rounded-full bg-violet-500" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={CARD}>
          <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmProfile.salary')}</h3>
          {data.salary.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">{t('hrmProfile.noSalary')}</p>
          ) : (
            <ul className="divide-y divide-[rgb(var(--c-border))] text-sm">
              {data.salary.map((s: any) => {
                const m = Number(String(s.payment_month).slice(0, 2));
                return (
                  <li key={s.payment_month} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span>
                      {MONTHS[m - 1] ? t(`uiLabel.${MONTHS[m - 1]}`) : ''} {n(String(s.payment_month).slice(2))}
                    </span>
                    <span className="flex items-center gap-2">
                      <strong>{money(s.net)}</strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          s.paid
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                        }`}
                      >
                        {s.paid ? t('hrmProfile.paid') : t('hrmProfile.unpaid')}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-3">
        <PayAccountCard employeeId={Number(e.id)} />
        <PortalAccessCard employeeId={Number(e.id)} />
        {/* Maternity benefit, for a woman employee (Labour Act s.46-47). */}
        {e.gender === 'Female' && <MaternityCard employeeId={Number(e.id)} />}
        <section className={CARD}>
          <h3 className="border-b border-[rgb(var(--c-border))] px-3 py-2 text-sm font-semibold">{t('hrmProfile.devices')}</h3>
          {data.devices.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">{t('hrmProfile.noDevices')}</p>
          ) : (
            <ul className="divide-y divide-[rgb(var(--c-border))] text-sm">
              {data.devices.map((d: any) => (
                <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate font-medium">
                      {d.name}
                      {d.offline && <FiWifiOff className="h-3.5 w-3.5 shrink-0 text-rose-500" title={t('hrmDashboard.offline')} />}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t('hrmProfile.deviceCode')}: {n(d.code)}
                      {d.card_no ? ` · ${t('hrmProfile.cardNo')}: ${n(d.card_no)}` : ''}
                    </div>
                  </div>
                  {d.has_face === true ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success">
                      <FaUser className="h-3 w-3" /> {t('hrmProfile.faceTaken')}
                    </span>
                  ) : d.has_face === false ? (
                    <span className="shrink-0 text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-400">{t('hrmProfile.noFace')}</span>
                  ) : (
                    <span className="shrink-0 text-xs text-slate-400">{t('hrmProfile.notOnDevice')}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        </div>
      </div>
    </>
  );
};

export default EmployeeProfile;
