import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { FiArrowLeft, FiPrinter } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import { TabLabel, tabPill } from '../../../utils/others/RouteTabs';
import httpService from '../../../services/httpService';
import { API_HRMS_EMPLOYEE_CAREER_URL, API_HRMS_EMPLOYEE_PROFILE_URL } from '../../../services/apiRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Appointment letter and service book (owner, 30 Dec 2026), each printable in
 * Bangla OR English, whatever language the screen is in: the paper is chosen
 * for the reader, not the clerk. The text comes from the chosen language's own
 * strings (i18n.getFixedT), names and digits follow it too. A few terms can be
 * adjusted before printing; they are not saved.
 */

type Doc = 'appointment' | 'servicebook';
type Lang = 'bn' | 'en';

const todayYmd = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const EmployeeLetters = (_props: any) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [doc, setDoc] = useState<Doc>('appointment');
  const [lang, setLang] = useState<Lang>(i18n.language === 'en' ? 'en' : 'bn');
  const [profile, setProfile] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [terms, setTerms] = useState({ ref: '', date: todayYmd(), probationMonths: '6', hours: '', extra: '' });

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      httpService.get(`${API_HRMS_EMPLOYEE_PROFILE_URL}/${id}`),
      httpService.get(`${API_HRMS_EMPLOYEE_CAREER_URL}/${id}`).catch(() => null),
    ])
      .then(([p, c]) => {
        setProfile(p?.data?.data?.data ?? p?.data?.data ?? null);
        setEvents((c?.data?.data?.data ?? c?.data?.data)?.events ?? []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  // The paper's own language: its strings, its names, its digits.
  const P = useMemo(() => i18n.getFixedT(lang, 'common'), [i18n, lang]);
  const n = (v: any) => toLocalDigits(String(v ?? ''), lang);
  const pick = (en?: string | null, bn?: string | null) => (lang === 'bn' && bn) || en || '';
  const money = (v: number) => n(Math.round(Number(v || 0)).toLocaleString('en-IN'));
  const dmy = (ymd?: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
    return m ? n(`${m[3]}/${m[2]}/${m[1]}`) : '…………';
  };
  const blank = (v?: string | null) => (v && String(v).trim()) || '…………………';

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${P(doc === 'appointment' ? 'hrmLetters.appointmentTitle' : 'hrmLetters.serviceBookTitle')} - ${profile?.employee?.name ?? ''}`,
  });

  if (loading) return <Loader />;
  if (!profile) return null;
  const e = profile.employee;
  const gross = Number(e.basic_salary || 0) + Number(e.house_rent || 0) + Number(e.medical_allowance || 0) + Number(e.others_allowance || 0);
  const hours = terms.hours || P('hrmLetters.defaultHours');
  const describe = (values: Record<string, any>) =>
    Object.entries(values || {})
      .map(([field, v]: [string, any]) => (field === 'basic_salary' ? `${P('hrmLetters.basic')} ${money(v.value)}` : pick(v.name, v.name_local)))
      .join(', ');

  const field = 'h-9 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 text-sm';

  return (
    <>
      <HelmetTitle title={t('hrmLetters.pageTitle')} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <FiArrowLeft /> {t('hrmProfile.back')}
        </button>
        <button type="button" onClick={() => handlePrint()} className={`${buttonClass('primary', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
          <FiPrinter /> {t('hrmLetters.print')}
        </button>
      </div>

      <section className={`${CARD} mb-3 flex flex-wrap items-center gap-4 p-3`}>
        <div className="flex gap-2" role="tablist">
          {(['appointment', 'servicebook'] as Doc[]).map((d) => (
            <button key={d} type="button" role="tab" aria-selected={doc === d} className={tabPill(doc === d)} onClick={() => setDoc(d)}>
              <TabLabel>{t(d === 'appointment' ? 'hrmLetters.appointmentTitle' : 'hrmLetters.serviceBookTitle')}</TabLabel>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">{t('hrmLetters.paperLanguage')}:</span>
          {(['bn', 'en'] as Lang[]).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} className={tabPill(lang === l)} onClick={() => setLang(l)}>
              <TabLabel>{l === 'bn' ? 'বাংলা' : 'English'}</TabLabel>
            </button>
          ))}
        </div>
      </section>

      {doc === 'appointment' && (
        <section className={`${CARD} mb-3 grid grid-cols-1 gap-3 p-3 md:grid-cols-2 xl:grid-cols-4`}>
          <div>
            <label htmlFor="ltr_ref" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmLetters.refNo')}</label>
            <input id="ltr_ref" value={terms.ref} onChange={(ev) => setTerms((x) => ({ ...x, ref: ev.target.value }))} className={field} />
          </div>
          <div>
            <label htmlFor="ltr_months" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmLetters.probationMonths')}</label>
            <input id="ltr_months" type="number" min={0} max={12} value={terms.probationMonths} onChange={(ev) => setTerms((x) => ({ ...x, probationMonths: ev.target.value }))} className={field} />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="ltr_hours" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmLetters.hours')}</label>
            <input id="ltr_hours" value={terms.hours} placeholder={P('hrmLetters.defaultHours')} onChange={(ev) => setTerms((x) => ({ ...x, hours: ev.target.value }))} className={field} />
          </div>
          <div className="md:col-span-2 xl:col-span-4">
            <label htmlFor="ltr_extra" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmLetters.extraTerms')}</label>
            <textarea id="ltr_extra" rows={2} value={terms.extra} onChange={(ev) => setTerms((x) => ({ ...x, extra: ev.target.value }))} className="w-full rounded border border-[rgb(var(--c-border))] bg-transparent p-2 text-sm" />
            <p className="mt-1 text-xs text-slate-500">{t('hrmLetters.notSaved')}</p>
          </div>
        </section>
      )}

      {/* The paper itself, shown as it will print. */}
      <div className="overflow-x-auto rounded border border-[rgb(var(--c-border))] bg-white p-2">
        {/* data-no-i18n: the screen's auto-translator and digit mapper keep out, so an English
            paper stays English on a Bangla screen (and the other way round). */}
        <div ref={printRef} lang={lang} data-no-i18n className="mx-auto max-w-[210mm] bg-white p-8 text-[13.5px] leading-relaxed text-black">
          <PrintStyles />
          <PadPrinting />

          {doc === 'appointment' ? (
            <>
              <div className="mt-4 flex justify-between">
                <span>{P('hrmLetters.ref')}: {blank(terms.ref)}</span>
                <span>{P('hrmLetters.date')}: {dmy(terms.date)}</span>
              </div>
              <div className="mt-4">
                <div>{P('hrmLetters.to')}</div>
                <div className="font-semibold">{pick(e.name, e.name_local)}</div>
                <div>{P('hrmLetters.fatherName')}: {blank(pick(e.father_name, e.father_name_local))}</div>
                <div>{P('hrmLetters.address')}: {blank(pick(e.present_address, e.present_address_local))}</div>
              </div>
              <p className="mt-4 font-semibold">
                {P('hrmLetters.subject')}: {P('hrmLetters.subjectLine', { designation: pick(e.designation, e.designation_local) })}
              </p>
              <p className="mt-3">{P('hrmLetters.salutation', { name: pick(e.name, e.name_local) })}</p>
              <p className="mt-2">
                {P('hrmLetters.opening', {
                  designation: pick(e.designation, e.designation_local),
                  department: pick(e.department, e.department_local) || P('hrmLetters.noDepartment'),
                  date: dmy(e.joining_date),
                })}
              </p>
              <ol className="mt-3 space-y-1.5 pl-6" style={{ listStyleType: lang === 'bn' ? 'bengali' : 'decimal' }}>
                <li>{P('hrmLetters.termProbation', { months: n(terms.probationMonths || 0) })}</li>
                <li>
                  {P('hrmLetters.termSalary', { gross: money(gross) })}
                  <table className="mt-1 w-full max-w-md border-collapse text-[12.5px]">
                    <tbody>
                      {[
                        ['basic', e.basic_salary],
                        ['houseRent', e.house_rent],
                        ['medical', e.medical_allowance],
                        ['others', e.others_allowance],
                      ].map(([k, v]) => (
                        <tr key={k as string}>
                          <td className="border border-black px-2 py-0.5">{P(`hrmLetters.${k}`)}</td>
                          <td className="border border-black px-2 py-0.5 text-right">{money(Number(v || 0))}</td>
                        </tr>
                      ))}
                      <tr className="font-semibold">
                        <td className="border border-black px-2 py-0.5">{P('hrmLetters.gross')}</td>
                        <td className="border border-black px-2 py-0.5 text-right">{money(gross)}</td>
                      </tr>
                    </tbody>
                  </table>
                </li>
                <li>{P('hrmLetters.termHours', { hours })}</li>
                <li>
                  {P('hrmLetters.termLeave')}{' '}
                  {(profile.leave || []).length > 0
                    ? (profile.leave as any[]).map((l) => `${l.type} ${n(l.quota)} ${P('hrmLetters.days')}`).join(', ')
                    : P('hrmLetters.leaveByLaw')}
                </li>
                <li>{P('hrmLetters.termNotice')}</li>
                <li>{P('hrmLetters.termRules')}</li>
                {terms.extra.trim() && <li>{terms.extra}</li>}
              </ol>
              <p className="mt-3">{P('hrmLetters.closing')}</p>
              <div className="mt-14 grid grid-cols-2 gap-16">
                <div className="border-t border-black pt-1">{P('hrmLetters.signEmployer')}</div>
                <div />
              </div>
              <div className="mt-8 border-t border-dashed border-black pt-3">
                <p className="font-semibold">{P('hrmLetters.acceptanceTitle')}</p>
                <p>{P('hrmLetters.acceptance')}</p>
                <div className="mt-12 grid grid-cols-2 gap-16">
                  <div className="border-t border-black pt-1">{P('hrmLetters.signEmployee')}</div>
                  <div className="border-t border-black pt-1">{P('hrmLetters.date')}</div>
                </div>
              </div>
            </>
          ) : (
            <>
              <h2 className="my-3 text-center text-lg font-bold">{P('hrmLetters.serviceBookTitle')}</h2>
              <h3 className="mt-3 font-semibold">{P('hrmLetters.sbPersonal')}</h3>
              <table className="mt-1 w-full border-collapse">
                <tbody>
                  {[
                    ['name', pick(e.name, e.name_local)],
                    ['fatherName', pick(e.father_name, e.father_name_local)],
                    ['gender', e.gender ? P(`hrmLetters.g_${e.gender}`, { defaultValue: e.gender }) : ''],
                    ['dateOfBirth', e.date_of_birth ? dmy(e.date_of_birth) : ''],
                    ['bloodGroup', e.blood_group],
                    ['nid', n(e.nid)],
                    ['mobile', n(e.mobile)],
                    ['qualification', e.qualification],
                    ['presentAddress', pick(e.present_address, e.present_address_local)],
                    ['permanentAddress', pick(e.permanent_address, e.permanent_address_local)],
                  ].map(([k, v]) => (
                    <tr key={k as string}>
                      <td className="w-1/3 border border-black px-2 py-1">{P(`hrmLetters.${k}`)}</td>
                      <td className="border border-black px-2 py-1">{blank(v as string)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3 className="mt-4 font-semibold">{P('hrmLetters.sbEmployment')}</h3>
              <table className="mt-1 w-full border-collapse">
                <tbody>
                  {[
                    ['serial', n(e.serial)],
                    ['cardNo', n(e.card_no)],
                    ['joiningDate', dmy(e.joining_date)],
                    ['designation', pick(e.designation, e.designation_local)],
                    ['department', pick(e.department, e.department_local)],
                    ['grade', pick(e.grade, e.grade_local)],
                    ['branch', e.branch],
                    ['basic', e.basic_salary ? money(e.basic_salary) : ''],
                  ].map(([k, v]) => (
                    <tr key={k as string}>
                      <td className="w-1/3 border border-black px-2 py-1">{P(`hrmLetters.${k}`)}</td>
                      <td className="border border-black px-2 py-1">{blank(v as string)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3 className="mt-4 font-semibold">{P('hrmLetters.sbCareer')}</h3>
              <table className="mt-1 w-full border-collapse">
                <thead>
                  <tr>
                    <th className="w-28 border border-black px-2 py-1 text-left">{P('hrmLetters.date')}</th>
                    <th className="w-40 border border-black px-2 py-1 text-left">{P('hrmLetters.event')}</th>
                    <th className="border border-black px-2 py-1 text-left">{P('hrmLetters.details')}</th>
                    <th className="w-28 border border-black px-2 py-1 text-left">{P('hrmLetters.signature')}</th>
                  </tr>
                </thead>
                <tbody>
                  {events.length === 0 ? (
                    <tr><td colSpan={4} className="border border-black px-2 py-3 text-center">{P('hrmLetters.noEvents')}</td></tr>
                  ) : (
                    events.map((ev) => (
                      <tr key={ev.id}>
                        <td className="border border-black px-2 py-1">{dmy(ev.effective_date)}</td>
                        <td className="border border-black px-2 py-1">{P(`hrmCareer.type_${ev.type}`)}</td>
                        <td className="border border-black px-2 py-1">
                          {describe(ev.to) || (ev.type === 'probation' ? P('hrmCareer.probationUntil', { date: dmy(ev.effective_date) }) : '')}
                          {ev.note ? ` (${ev.note})` : ''}
                        </td>
                        <td className="border border-black px-2 py-1" />
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <h3 className="mt-4 font-semibold">{P('hrmLetters.sbLeave', { year: n(new Date().getFullYear()) })}</h3>
              <table className="mt-1 w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border border-black px-2 py-1 text-left">{P('hrmLetters.leaveType')}</th>
                    <th className="border border-black px-2 py-1 text-right">{P('hrmLetters.quota')}</th>
                    <th className="border border-black px-2 py-1 text-right">{P('hrmLetters.taken')}</th>
                    <th className="border border-black px-2 py-1 text-right">{P('hrmLetters.left')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(profile.leave || []).map((l: any) => (
                    <tr key={l.type}>
                      <td className="border border-black px-2 py-1">{l.type}</td>
                      <td className="border border-black px-2 py-1 text-right">{n(l.quota)}</td>
                      <td className="border border-black px-2 py-1 text-right">{n(l.taken)}</td>
                      <td className="border border-black px-2 py-1 text-right">{n(l.remaining)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-16 grid grid-cols-2 gap-16">
                <div className="border-t border-black pt-1">{P('hrmLetters.signEmployee')}</div>
                <div className="border-t border-black pt-1">{P('hrmLetters.signEmployer')}</div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default EmployeeLetters;
