import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiCheckCircle, FiPlus, FiPrinter, FiRefreshCcw, FiSave, FiTrash2 } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import InputDatePicker from '../../../utils/fields/DatePicker';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_DDL_LIST_URL, API_HRMS_SEPARATIONS_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/**
 * Separation and final settlement (owner, 30 Dec 2026). Pick the employee, why
 * and when they leave; "Work it out" fills the settlement from their record
 * under the Labour Act; every line can be edited, added or dropped. Saved as a
 * draft, or made final -- which turns the employee off and takes them off the
 * face terminals. The sheet prints for signing; the money is paid with an
 * ordinary voucher, nothing is posted from here.
 */

export const SEPARATION_TYPES = ['resignation', 'termination', 'discharge', 'dismissal', 'retirement', 'death', 'absence'] as const;

interface Line {
  key?: string | null;
  label: string;
  kind: 'earning' | 'deduction';
  amount: number | string;
  note?: string | null;
}

const toDate = (ymd?: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
const fromDate = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
const todayYmd = () => fromDate(new Date());

const SeparationForm = ({ user }: any) => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const settings = useSelector((state: any) => state.settings);
  const local = i18n.language !== 'en';
  const n = (v: number | string | null | undefined) => toLocalDigits(String(v ?? ''), i18n.language);
  const money = (v: number) => n((Math.round(Number(v || 0) * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const pick = (en?: string | null, bn?: string | null) => (local && bn) || en || '';
  const dmy = (ymd?: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
    return m ? n(`${m[3]}/${m[2]}/${m[1]}`) : '—';
  };

  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmFinal, setConfirmFinal] = useState(false);
  const [employees, setEmployees] = useState<{ id: number; name: string }[]>([]);
  const [form, setForm] = useState({
    id: id ? Number(id) : null as number | null,
    employee_id: params.get('employee_id') || '',
    type: 'resignation',
    notice_date: '',
    last_working_date: todayYmd(),
    reason: '',
  });
  const [lines, setLines] = useState<Line[]>([]);
  const [card, setCard] = useState<any>(null);
  const [service, setService] = useState<{ years: number; months: number } | null>(null);
  const [status, setStatus] = useState<'draft' | 'final' | ''>('');
  const final = status === 'final';

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('hrmSeparation.sheetTitle') });

  // The branch's active employees, for a new separation.
  useEffect(() => {
    if (id) return;
    httpService
      .post(API_EMPLOYEE_DDL_LIST_URL, { branch_id: user?.branch_id })
      .then((res) => setEmployees(res?.data?.data?.data ?? res?.data?.data ?? []))
      .catch(() => setEmployees([]));
  }, [id, user?.branch_id]);

  // An existing separation.
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    httpService
      .get(`${API_HRMS_SEPARATIONS_URL}/${id}`)
      .then((res) => {
        const d = res?.data?.data?.data ?? res?.data?.data;
        if (!d) return;
        setForm({
          id: d.id,
          employee_id: String(d.employee_id),
          type: d.type,
          notice_date: d.notice_date || '',
          last_working_date: d.last_working_date,
          reason: d.reason || '',
        });
        setLines(d.lines || []);
        setCard(d.employee);
        setService(d.service);
        setStatus(d.status);
      })
      .catch((e) => toast.error(e?.response?.data?.message || t('hrmSeparation.loadFailed')))
      .finally(() => setLoading(false));
  }, [id]);

  const lineLabel = (l: Line) => (l.key && l.key === l.label ? t(`hrmSeparation.line_${l.key}`, { defaultValue: l.label }) : l.label);
  const totals = useMemo(() => {
    const earning = lines.filter((l) => l.kind === 'earning').reduce((s, l) => s + Number(l.amount || 0), 0);
    const deduction = lines.filter((l) => l.kind === 'deduction').reduce((s, l) => s + Number(l.amount || 0), 0);
    return { earning, deduction, net: earning - deduction };
  }, [lines]);

  const workOut = async () => {
    if (!form.employee_id) return toast.warn(t('hrmSeparation.pickEmployee'));
    setWorking(true);
    try {
      const res = await httpService.get(`${API_HRMS_SEPARATIONS_URL}/preview`, {
        params: { employee_id: form.employee_id, type: form.type, notice_date: form.notice_date || undefined, last_working_date: form.last_working_date },
      });
      const d = res?.data?.data?.data ?? res?.data?.data;
      setLines(d?.lines || []);
      setCard(d?.employee);
      setService(d?.service);
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmSeparation.workOutFailed'));
    } finally {
      setWorking(false);
    }
  };

  const save = async (finalize: boolean) => {
    if (!form.employee_id) return toast.warn(t('hrmSeparation.pickEmployee'));
    setSaving(true);
    try {
      const res = await httpService.post(`${API_HRMS_SEPARATIONS_URL}/save`, {
        ...form,
        notice_date: form.notice_date || null,
        // A suggested line keeps its key as its label, so it reads in either language later;
        // a line typed by hand keeps the words typed.
        lines: lines.map((l) => ({ ...l, label: l.label || lineLabel(l), amount: Number(l.amount || 0) })),
        finalize,
      });
      const d = res?.data?.data?.data ?? res?.data?.data;
      toast.success(res?.data?.message || t('hrmSeparation.saved'));
      setStatus(d?.status || (finalize ? 'final' : 'draft'));
      setConfirmFinal(false);
      if (!form.id && d?.id) navigate(routes.hrms_separation_edit.replace(':id', String(d.id)), { replace: true });
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmSeparation.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const setLine = (index: number, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch, ...(patch.label !== undefined ? { key: null } : {}) } : l)));

  const typeOptions = SEPARATION_TYPES.map((type) => ({ id: type, name: t(`hrmSeparation.type_${type}`) }));
  const field = 'h-9 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 text-sm disabled:opacity-60';

  if (loading) return <Loader />;

  return (
    <>
      <HelmetTitle title={t('hrmSeparation.formTitle')} />

      <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => navigate(routes.hrms_separation_list)} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <FiArrowLeft /> {t('hrmSeparation.allSeparations')}
        </button>
        {status && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
              final
                ? 'bg-slate-100 text-slate-700 ring-slate-400/40 dark:bg-slate-500/20 dark:text-slate-200'
                : 'bg-amber-50 text-amber-800 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
            }`}
          >
            {final ? t('hrmSeparation.status_final') : t('hrmSeparation.status_draft')}
          </span>
        )}
      </div>

      <section className={`${CARD} mb-3 grid grid-cols-1 gap-3 p-3 md:grid-cols-2 xl:grid-cols-4`}>
        {form.id ? (
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-200">{t('hrmSeparation.employee')}</div>
            <div className="flex h-9 items-center rounded border border-[rgb(var(--c-border))] px-2 text-sm font-medium">{pick(card?.name, card?.name_local)}</div>
          </div>
        ) : (
          <DropdownCommon
            id="employee_id"
            name="employee_id"
            label={t('hrmSeparation.employee')}
            value={form.employee_id}
            data={[{ id: '', name: t('hrmSeparation.pickEmployee') }, ...employees]}
            onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value }))}
          />
        )}
        <DropdownCommon
          id="type"
          name="type"
          label={t('hrmSeparation.type')}
          value={form.type}
          data={typeOptions}
          disabled={final}
          onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
        />
        <InputDatePicker
          id="notice_date"
          name="notice_date"
          label={t('hrmSeparation.noticeDate')}
          selectedDate={toDate(form.notice_date)}
          setSelectedDate={(d) => setForm((f) => ({ ...f, notice_date: fromDate(d) }))}
          setCurrentDate={(d) => setForm((f) => ({ ...f, notice_date: fromDate(d) }))}
          isClearable
          disabled={final}
          className="w-full"
        />
        <InputDatePicker
          id="last_working_date"
          name="last_working_date"
          label={t('hrmSeparation.lastWorkingDate')}
          selectedDate={toDate(form.last_working_date)}
          setSelectedDate={(d) => setForm((f) => ({ ...f, last_working_date: fromDate(d) || todayYmd() }))}
          setCurrentDate={(d) => setForm((f) => ({ ...f, last_working_date: fromDate(d) || todayYmd() }))}
          disabled={final}
          className="w-full"
        />
        <div className="md:col-span-2 xl:col-span-3">
          <label htmlFor="reason" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
            {t('hrmSeparation.reason')}
          </label>
          <textarea
            id="reason"
            value={form.reason}
            disabled={final}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            rows={2}
            className="w-full rounded border border-[rgb(var(--c-border))] bg-transparent p-2 text-sm disabled:opacity-60"
          />
        </div>
        <div className="flex items-end">
          <button type="button" onClick={workOut} disabled={working || final} className={`${buttonClass('primary', 'h-9 w-full px-4 text-sm')} inline-flex items-center justify-center gap-2`}>
            <FiRefreshCcw className={working ? 'animate-spin' : ''} /> {t('hrmSeparation.workOut')}
          </button>
        </div>
      </section>

      {card && (
        <div className={`${CARD} mb-3 flex flex-wrap gap-x-6 gap-y-1 px-3 py-2 text-sm`}>
          <span><span className="text-slate-500">{t('hrmSeparation.designation')}:</span> {pick(card.designation, card.designation_local) || '—'}</span>
          <span><span className="text-slate-500">{t('hrmSeparation.joined')}:</span> {dmy(card.joining_date)}</span>
          <span><span className="text-slate-500">{t('hrmSeparation.service')}:</span> {t('hrmSeparation.serviceLine', { y: n(service?.years ?? 0), m: n(service?.months ?? 0) })}</span>
          <span><span className="text-slate-500">{t('hrmSeparation.basic')}:</span> {money(card.basic)}</span>
          <span><span className="text-slate-500">{t('hrmSeparation.gross')}:</span> {money(card.gross)}</span>
        </div>
      )}

      <section className={`${CARD} mb-3`}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-3 py-2">
          <h3 className="text-sm font-semibold">{t('hrmSeparation.settlement')}</h3>
          {!final && (
            <button
              type="button"
              onClick={() => setLines((prev) => [...prev, { key: null, label: '', kind: 'earning', amount: 0, note: null }])}
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              <FiPlus /> {t('hrmSeparation.addLine')}
            </button>
          )}
        </div>
        {lines.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">{t('hrmSeparation.noLines')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-700/40 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2 text-left">{t('hrmSeparation.item')}</th>
                  <th className="w-36 px-3 py-2 text-left">{t('hrmSeparation.kind')}</th>
                  <th className="w-40 px-3 py-2 text-right">{t('hrmSeparation.amount')}</th>
                  <th className="px-3 py-2 text-left">{t('hrmSeparation.howWorkedOut')}</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgb(var(--c-border))]">
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td className="px-3 py-1.5">
                      <input value={lineLabel(l)} disabled={final} onChange={(e) => setLine(i, { label: e.target.value })} className={field} aria-label={t('hrmSeparation.item')} />
                    </td>
                    <td className="px-3 py-1.5">
                      <select value={l.kind} disabled={final} onChange={(e) => setLine(i, { kind: e.target.value as Line['kind'] })} className={field} aria-label={t('hrmSeparation.kind')}>
                        <option value="earning">{t('hrmSeparation.earning')}</option>
                        <option value="deduction">{t('hrmSeparation.deduction')}</option>
                      </select>
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={l.amount}
                        disabled={final}
                        onChange={(e) => setLines((prev) => prev.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))}
                        className={`${field} text-right`}
                        aria-label={t('hrmSeparation.amount')}
                      />
                    </td>
                    <td className="px-3 py-1.5 text-xs text-slate-500">{l.note ? n(l.note) : ''}</td>
                    <td className="px-1 py-1.5 text-center">
                      {!final && (
                        <button type="button" onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))} className="text-rose-500 hover:text-rose-700" title={t('hrmSeparation.removeLine')}>
                          <FiTrash2 />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-6 border-t border-[rgb(var(--c-border))] px-3 py-2 text-sm">
          <span>{t('hrmSeparation.totalEarning')}: <strong className="text-emerald-600 dark:text-emerald-400">{money(totals.earning)}</strong></span>
          <span>{t('hrmSeparation.totalDeduction')}: <strong className="text-rose-600 dark:text-rose-400">{money(totals.deduction)}</strong></span>
          <span>
            {totals.net >= 0 ? t('hrmSeparation.netPayable') : t('hrmSeparation.netOwed')}: <strong>{money(Math.abs(totals.net))}</strong>
          </span>
        </div>
        <p className="border-t border-[rgb(var(--c-border))] px-3 py-2 text-xs text-slate-500">{t('hrmSeparation.lawNote')}</p>
      </section>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => handlePrint()} disabled={lines.length === 0} className={`${buttonClass('default', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
          <FiPrinter /> {t('hrmSeparation.print')}
        </button>
        {!final && (
          <>
            <button type="button" onClick={() => save(false)} disabled={saving} className={`${buttonClass('default', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
              <FiSave /> {t('hrmSeparation.saveDraft')}
            </button>
            <button type="button" onClick={() => setConfirmFinal(true)} disabled={saving || lines.length === 0} className={`${buttonClass('primary', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
              <FiCheckCircle /> {t('hrmSeparation.finalize')}
            </button>
          </>
        )}
      </div>

      <ConfirmModal
        show={confirmFinal}
        title={t('hrmSeparation.finalizeTitle')}
        message={t('hrmSeparation.finalizeMessage', { name: pick(card?.name, card?.name_local) || '' })}
        confirmLabel={t('hrmSeparation.finalize')}
        className="bg-primary hover:bg-primary/90"
        loading={saving}
        onCancel={() => setConfirmFinal(false)}
        onConfirm={() => save(true)}
      />

      {/* The sheet that is printed and signed. */}
      <div className="hidden">
        <div ref={printRef} className="p-6 text-[13px] text-black">
          <PrintStyles />
          <PadPrinting />
          <h2 className="my-3 text-center text-lg font-bold">{t('hrmSeparation.sheetTitle')}</h2>
          <table className="mb-3 w-full">
            <tbody>
              <tr><td className="w-1/4 py-0.5">{t('hrmSeparation.employee')}</td><td className="font-semibold">{pick(card?.name, card?.name_local)}</td>
                <td className="w-1/4">{t('hrmSeparation.cardNo')}</td><td>{n(card?.card_no) || '—'}</td></tr>
              <tr><td className="py-0.5">{t('hrmSeparation.designation')}</td><td>{pick(card?.designation, card?.designation_local)}</td>
                <td>{t('hrmSeparation.department')}</td><td>{pick(card?.department, card?.department_local) || '—'}</td></tr>
              <tr><td className="py-0.5">{t('hrmSeparation.joined')}</td><td>{dmy(card?.joining_date)}</td>
                <td>{t('hrmSeparation.lastWorkingDate')}</td><td>{dmy(form.last_working_date)}</td></tr>
              <tr><td className="py-0.5">{t('hrmSeparation.type')}</td><td>{t(`hrmSeparation.type_${form.type}`)}</td>
                <td>{t('hrmSeparation.service')}</td><td>{t('hrmSeparation.serviceLine', { y: n(service?.years ?? 0), m: n(service?.months ?? 0) })}</td></tr>
            </tbody>
          </table>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="border border-black px-2 py-1 text-left">{t('hrmSeparation.item')}</th>
                <th className="border border-black px-2 py-1 text-right">{t('hrmSeparation.earning')}</th>
                <th className="border border-black px-2 py-1 text-right">{t('hrmSeparation.deduction')}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="border border-black px-2 py-1">{lineLabel(l)}{l.note ? <span className="ml-1 text-[11px]">({n(l.note)})</span> : null}</td>
                  <td className="border border-black px-2 py-1 text-right">{l.kind === 'earning' ? money(Number(l.amount)) : ''}</td>
                  <td className="border border-black px-2 py-1 text-right">{l.kind === 'deduction' ? money(Number(l.amount)) : ''}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="border border-black px-2 py-1 text-right">{t('hrmSeparation.total')}</td>
                <td className="border border-black px-2 py-1 text-right">{money(totals.earning)}</td>
                <td className="border border-black px-2 py-1 text-right">{money(totals.deduction)}</td>
              </tr>
              <tr className="font-bold">
                <td className="border border-black px-2 py-1 text-right">{totals.net >= 0 ? t('hrmSeparation.netPayable') : t('hrmSeparation.netOwed')}</td>
                <td colSpan={2} className="border border-black px-2 py-1 text-right">{money(Math.abs(totals.net))}</td>
              </tr>
            </tbody>
          </table>
          {form.reason && <p className="mt-3"><strong>{t('hrmSeparation.reason')}:</strong> {form.reason}</p>}
          <div className="mt-16 grid grid-cols-3 gap-8 text-center">
            {['signEmployee', 'signHr', 'signApprover'].map((k) => (
              <div key={k} className="border-t border-black pt-1">{t(`hrmSeparation.${k}`)}</div>
            ))}
          </div>
          <p className="mt-6 text-[11px]">{t('hrmSeparation.printedOn', { date: dmy(todayYmd()), branch: card?.branch || settings?.data?.branch?.name || '' })}</p>
        </div>
      </div>
    </>
  );
};

export default SeparationForm;
