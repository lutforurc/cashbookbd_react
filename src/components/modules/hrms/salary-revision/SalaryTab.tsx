import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { payHeadName } from '../payHeadName';
import { toast } from 'react-toastify';
import { FiPlus, FiSave } from 'react-icons/fi';

import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import { confirmDialog } from '../../../utils/components/confirmDialog';
import httpService from '../../../services/httpService';
import { API_HRMS_SALARY_EMPLOYEE_REVISION_URL } from '../../../services/apiRoutes';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { buttonClass, iconButtonQuiet } from '../../../../theme/buttonStyles';
import { fetchSalaryComponentDdl } from '../salary-component/salaryComponentSlice';
import { fetchSalaryStructureDdl, editSalaryStructure } from '../salary-structure/salaryStructureSlice';
import {
  fetchSalaryRevisions,
  deleteSalaryRevision,
  saveSalaryRevision,
} from './salaryRevisionSlice';

/**
 * The employee's own pay, effective dated.
 *
 * ⚠️ THIS PANEL APPENDS A REVISION; IT NEVER EDITS ONE. A saved salary is what
 * a payslip already generated was priced against, so changing it would rewrite
 * last month's pay. A change is a new revision, open from the first of a month.
 *
 * ⚠️ IT ALSO KEEPS THE LEGACY COLUMNS IN STEP (server side). The old engine
 * still pays `hrm_employees.basic_salary` and `others_allowance`, so saving here
 * writes both -- otherwise the sheet and this tab would disagree on the day the
 * new engine is switched on.
 */
interface SalaryTabProps {
  employeeId?: number | string | null;
  /** Called after a save so the parent can mark the form dirty/updated. */
  onSaved?: () => void;
  /** The employee's grade has this salary structure: the pay comes from it, shown read-only. */
  gradeStructureId?: number | null;
}

interface ComponentDraft {
  component_id: number | string;
  code: string;
  name: string;
  short_name?: string | null;
  component_type?: string;
  calculation_type?: string;
  day_basis?: string | null;
  amount: string;
  /** A percent head (calculation type 'percent'): its share of Basic. */
  percent: string;
  prorate: string;
  sort_order: number;
}

const monthStart = (offsetMonths = 0) => {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
};

const formatMonth = (value?: string | null) => {
  if (!value) return '—';

  const [year, month] = String(value).slice(0, 10).split('-');
  if (!year || !month) return String(value);

  const date = new Date(Number(year), Number(month) - 1, 1);

  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

const SalaryTab: React.FC<SalaryTabProps> = ({ employeeId, onSaved, gradeStructureId }) => {
  const locked = Boolean(gradeStructureId);
  const dispatch = useDispatch<any>();
  const componentState = useSelector((state: any) => state.salaryComponent);
  const structureState = useSelector((state: any) => state.salaryStructure);
  const revisionState = useSelector((state: any) => state.salaryRevision);

  const [structureId, setStructureId] = useState<string>('');
  const [effectiveFrom, setEffectiveFrom] = useState<string>(monthStart(1));
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState<ComponentDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [grossInput, setGrossInput] = useState('');
  // The revision waiting on the Cancel dialog (the app's own, not the browser's).
  const [cancelTarget, setCancelTarget] = useState<any>(null);
  const [cancelling, setCancelling] = useState(false);
  const { t, i18n } = useTranslation('common');

  useEffect(() => {
    dispatch(fetchSalaryComponentDdl({}));
    dispatch(fetchSalaryStructureDdl());
  }, [dispatch]);

  useEffect(() => {
    if (!employeeId) return;

    dispatch(fetchSalaryRevisions(employeeId));
  }, [dispatch, employeeId]);

  const allRevisions = revisionState?.revisions || [];
  // A cancelled revision is kept for the record but pays nobody: it is shown
  // greyed at the foot of the history and never fills the form.
  const revisions = allRevisions.filter((revision: any) => revision.status !== 'cancelled');
  const cancelledRevisions = allRevisions.filter((revision: any) => revision.status === 'cancelled');

  /**
   * The latest revision -- the one the next one builds on.
   *
   * ⚠️ LATEST, NOT "IN FORCE TODAY". A raise saved for next month is the newest
   * pay; opening the form on today's (older) figures made a saved revision look
   * as if it had not been saved, and a second Save on those figures would have
   * undone it.
   */
  const currentRevision = useMemo(
    () =>
      [...revisions].sort((a: any, b: any) =>
        String(b.effective_from).localeCompare(String(a.effective_from)),
      )[0],
    [revisions],
  );

  /** A fresh form always starts from what the employee earns today. */
  useEffect(() => {
    if (drafts.length > 0) return;

    const source = currentRevision?.components || [];

    if (source.length === 0) return;

    setDrafts(
      source.map((line: any, index: number) => ({
        component_id: line.component_id,
        code: line.code ?? '',
        name: line.name ?? '',
        short_name: line.short_name ?? '',
        component_type: line.component_type,
        calculation_type: line.calculation_type ?? 'fixed',
        day_basis: line.day_basis ?? null,
        amount: line.amount == null ? '' : String(line.amount),
        percent: line.percent == null ? '' : String(Number(line.percent)),
        prorate: String(line.prorate ?? '0'),
        sort_order: Number(line.sort_order) || (index + 1) * 10,
      })),
    );

    if (currentRevision?.structure_id) {
      setStructureId(String(currentRevision.structure_id));
    }
  }, [currentRevision, drafts.length]);

  const available = useMemo(() => {
    const chosen = new Set(drafts.map((draft) => String(draft.component_id)));

    return (componentState?.ddl || []).filter(
      (component: any) =>
        Number(component.status) !== 0 && !chosen.has(String(component.id)),
    );
  }, [componentState?.ddl, drafts]);

  const addComponent = (component: any) => {
    setDrafts((prev) => [
      ...prev,
      {
        component_id: component.id,
        code: component.code,
        name: component.name,
        short_name: component.short_name,
        component_type: component.component_type,
        calculation_type: component.calculation_type ?? 'fixed',
        day_basis: component.day_basis ?? null,
        amount: component.default_amount == null ? '' : String(component.default_amount),
        percent: component.default_percent == null ? '' : String(Number(component.default_percent)),
        prorate: String(component.prorate ?? '0'),
        sort_order: (prev.length + 1) * 10,
      },
    ]);
  };

  const removeComponent = (componentId: number | string) => {
    setDrafts((prev) =>
      prev
        .filter((draft) => String(draft.component_id) !== String(componentId))
        .map((draft, index) => ({ ...draft, sort_order: (index + 1) * 10 })),
    );
  };

  const updateAmount = (componentId: number | string, amount: string) => {
    setDrafts((prev) =>
      prev.map((draft) =>
        String(draft.component_id) === String(componentId)
          ? { ...draft, amount: amount.replace(/[^\d.]/g, '') }
          : draft,
      ),
    );
  };

  const updatePercent = (componentId: number | string, percent: string) => {
    setDrafts((prev) =>
      prev.map((draft) =>
        String(draft.component_id) === String(componentId)
          ? { ...draft, percent: percent.replace(/[^\d.]/g, '') }
          : draft,
      ),
    );
  };

  /** A percent head is that share of Basic (the server prices it the same way). */
  const isPercent = (draft: ComponentDraft) => draft.calculation_type === 'percent';
  const basicAmount = Number(drafts.find((draft) => draft.code === 'basic')?.amount) || 0;
  const monthlyOf = (draft: ComponentDraft) =>
    isPercent(draft)
      ? Math.round(basicAmount * (Number(draft.percent) || 0)) / 100
      : Number(draft.amount) || 0;

  // A per-day head holds a day's rate, not a month's figure: its money is
  // rate x days present, which only the server knows, so it never joins the
  // monthly gross on this panel.
  const gross = useMemo(
    () =>
      drafts
        .filter(
          (draft) =>
            draft.component_type !== 'deduction' && draft.calculation_type !== 'per_day',
        )
        .reduce((total, draft) => total + monthlyOf(draft), 0),
    [drafts],
  );

  const perDayRate = useMemo(
    () =>
      drafts
        .filter((draft) => draft.calculation_type === 'per_day')
        .reduce((total, draft) => total + (Number(draft.amount) || 0), 0),
    [drafts],
  );

  const loadStructure = async (id: string) => {
    setStructureId(id);

    if (!id) return;

    try {
      const loaded = await dispatch(editSalaryStructure(id)).unwrap();
      const lines = loaded?.components || [];

      if (lines.length === 0) return;

      setDrafts(
        lines.map((line: any, index: number) => ({
          component_id: line.component_id,
          code: line.code ?? '',
          name: line.name ?? '',
          short_name: line.short_name ?? '',
          component_type: line.component_type,
          calculation_type: line.calculation_type ?? line.master_calculation_type ?? 'fixed',
          day_basis: line.day_basis ?? null,
          amount: line.amount == null ? '' : String(line.amount),
          percent: line.percent == null ? '' : String(Number(line.percent)),
          prorate: String(line.prorate ?? line.master_prorate ?? '0'),
          sort_order: Number(line.sort_order) || (index + 1) * 10,
        })),
      );
    } catch (err: any) {
      toast.error(err || t('hrmUi.rev_loadStructureFailed'));
    }
  };

  // Grade mode shows the grade's structure; leaving it goes back to the
  // employee's own latest revision (an empty draft refills from it).
  const wasLocked = useRef(false);
  useEffect(() => {
    if (gradeStructureId) {
      void loadStructure(String(gradeStructureId));
    } else if (wasLocked.current) {
      setDrafts([]);
      setStructureId('');
    }
    wasLocked.current = Boolean(gradeStructureId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeStructureId]);

  /**
   * Open a revision that has not been paid yet for correction: its pay heads,
   * structure, month and note go into the form, and Save writes them back over
   * it (a save on the same month replaces that month's revision).
   */
  const editRevision = (revision: any) => {
    setDrafts(
      (revision.components || []).map((line: any, index: number) => ({
        component_id: line.component_id,
        code: line.code ?? '',
        name: line.name ?? '',
        short_name: line.short_name ?? '',
        component_type: line.component_type,
        calculation_type: line.calculation_type ?? 'fixed',
        day_basis: line.day_basis ?? null,
        amount: line.amount == null ? '' : String(line.amount),
        percent: line.percent == null ? '' : String(Number(line.percent)),
        prorate: String(line.prorate ?? '0'),
        sort_order: Number(line.sort_order) || (index + 1) * 10,
      })),
    );
    setStructureId(revision.structure_id ? String(revision.structure_id) : '');
    setEffectiveFrom(String(revision.effective_from).slice(0, 7) + '-01');
    setNote(revision.note || '');
    toast.info(t('hrmUi.rev_editing', { month: formatMonth(revision.effective_from) }));
  };

  /** Remove a duplicate or mistaken revision that has not been paid. */
  /** Gone for good -- the server allows it only when no salary sheet used it. */
  const purgeRevision = async (revision: any) => {
    if (!(await confirmDialog(t('hrmUi.rev_deleteQ', { month: formatMonth(revision.effective_from) }), { confirmLabel: t('uiLabel.Delete') }))) return;
    try {
      const res = await httpService.post(`${API_HRMS_SALARY_EMPLOYEE_REVISION_URL}/${employeeId}/revisions/${revision.id}/purge`);
      toast.success(res?.data?.message || t('hrmUi.rev_deleted'));
      setDrafts([]);
      await dispatch(fetchSalaryRevisions(employeeId as any)).unwrap();
      onSaved?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('hrmUi.rev_deleteFailed'));
    }
  };

  const deleteButton = (revision: any) =>
    revision.deletable ? (
      <button
        type="button"
        onClick={() => void purgeRevision(revision)}
        className="text-sm text-red-600 hover:underline dark:text-red-400"
        style={{ textDecoration: 'none' }}
      >
        {t('uiLabel.Delete')}
      </button>
    ) : null;

  const removeRevision = async (revision: any) => {
    setCancelling(true);
    try {
      const response = await dispatch(
        deleteSalaryRevision({ employeeId: employeeId as any, revisionId: revision.id }),
      ).unwrap();
      toast.success(response?.message || t('hrmUi.rev_cancelled'));
      setDrafts([]);
      await dispatch(fetchSalaryRevisions(employeeId as any)).unwrap();
      onSaved?.();
    } catch (err: any) {
      toast.error(err || t('hrmUi.rev_cancelFailed'));
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  /**
   * The branch's wage split (Branch Settings -> Payroll): from one gross wage,
   * the fixed allowances come off first, Basic is what is left divided by the
   * divisor, and House Rent is a share of Basic. E.g. 15,800 with food 1,250,
   * medical 750, transport 450 and divisor 1.5: Basic 8,900, House Rent 4,450.
   * The heads land in the table like any typed amount and can still be edited.
   */
  const wageSplit = revisionState?.wageSplit;
  const splitGross = () => {
    const total = Number(grossInput) || 0;
    if (!wageSplit?.enabled || total <= 0) return;

    const medical = Number(wageSplit.medical) || 0;
    const transport = Number(wageSplit.transport) || 0;
    const food = Number(wageSplit.food) || 0;
    const divisor = Number(wageSplit.divisor) || 1.5;
    const basic = Math.round((total - medical - transport - food) / divisor);
    const houseRent = Math.round((basic * (Number(wageSplit.house_rent_percent) || 50)) / 100);

    if (basic <= 0) {
      toast.error(t('salaryRevision.grossTooSmall'));
      return;
    }

    const wanted: Record<string, number> = {
      basic,
      house_rent: houseRent,
      medical_allowance: medical,
      conveyance: transport,
      lunch_bill: food,
    };

    setDrafts((prev) => {
      const next = [...prev];
      Object.entries(wanted).forEach(([code, amount]) => {
        if (amount <= 0 && code !== 'basic') return;
        const at = next.findIndex((draft) => draft.code === code);
        if (at >= 0) {
          next[at] = { ...next[at], amount: String(amount) };
          return;
        }
        const component = (componentState?.ddl || []).find((item: any) => item.code === code);
        if (!component) return;
        next.push({
          component_id: component.id,
          code: component.code,
          name: component.name,
          short_name: component.short_name,
          component_type: component.component_type,
          amount: String(amount),
          percent: '',
          prorate: String(component.prorate ?? '0'),
          sort_order: (next.length + 1) * 10,
        });
      });
      return next;
    });
  };

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    if (!employeeId) {
      toast.error(t('hrmUi.rev_saveEmployeeFirst'));
      return;
    }

    if (drafts.length === 0) {
      toast.error(t('hrmUi.rev_needPayHead'));
      return;
    }

    if (!/^\d{4}-\d{2}-01$/.test(effectiveFrom)) {
      toast.error(t('hrmUi.rev_firstOfMonth'));
      return;
    }

    setLoading(true);

    try {
      const response = await dispatch(
        saveSalaryRevision({
          employeeId,
          payload: {
            structure_id: structureId || null,
            effective_from: effectiveFrom,
            note,
            components: drafts.map((draft) => ({
              component_id: draft.component_id,
              amount: isPercent(draft) ? monthlyOf(draft) : draft.amount === '' ? 0 : draft.amount,
              ...(isPercent(draft) ? { percent: draft.percent === '' ? null : draft.percent } : {}),
              prorate: Number(draft.prorate) ? 1 : 0,
              sort_order: draft.sort_order,
            })),
          },
        }),
      ).unwrap();

      toast.success(response?.message || t('hrmUi.rev_saved'));
      setNote('');
      setDrafts([]);
      await dispatch(fetchSalaryRevisions(employeeId)).unwrap();
      onSaved?.();
    } catch (err: any) {
      toast.error(err || t('hrmUi.rev_saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="md:col-span-2 lg:col-span-3">
      <ConfirmModal
        show={Boolean(cancelTarget)}
        title={t('salaryRevision.cancelTitle')}
        message={t('salaryRevision.cancelMessage', { month: cancelTarget ? formatMonth(cancelTarget.effective_from) : '' })}
        confirmLabel={t('salaryRevision.cancelConfirm')}
        cancelLabel={t('salaryRevision.cancelKeep')}
        loading={cancelling}
        onConfirm={() => cancelTarget && removeRevision(cancelTarget)}
        onCancel={() => setCancelTarget(null)}
      />
      {!employeeId ? (
        <p className="text-sm text-[rgb(var(--c-text-muted))]">
          {t('hrmUi.rev_noEmployee')}
        </p>
      ) : null}

      <div className="mt-2 grid grid-cols-1 gap-x-2 gap-y-2 md:grid-cols-4">
        {locked ? (
          // The form above already says the grade pays; nothing to repeat here.
          <div className="md:col-span-3" />
        ) : (
        <>
        <DropdownCommon
          id="salary_structure_id"
          name="salary_structure_id"
          label={t('hrmSalaryStruct.structure')}
          value={structureId}
          data={[{ id: '', name: t('hrmUi.rev_selectStructure') }, ...(structureState?.ddl || []).map((s: any) => ({ id: s.id, name: (i18n.language !== 'en' && s.name_local) || s.name }))]}
          onChange={(event) => void loadStructure(event.target.value)}
          className="bg-transparent"
        />

        {/* The app's month picker: Bangla month names and digits on a Bangla screen (a browser's month box writes the computer's language). */}
        <div>
          <InputDatePicker
            id="salary_effective_from"
            label={t('uiLabel.Effective From')}
            month
            fullMonth
            selectedDate={new Date(Number(effectiveFrom.slice(0, 4)), Number(effectiveFrom.slice(5, 7)) - 1, 1)}
            setSelectedDate={(date) => date && setEffectiveFrom(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`)}
            setCurrentDate={() => undefined}
          />
          <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('hrmUi.rev_effectiveHint')}</p>
        </div>

        <InputElement
          id="salary_revision_note"
          name="salary_revision_note"
          label={t('uiLabel.Note')}
          value={note}
          placeholder={t('hrmUi.rev_notePh')}
          onChange={(event) => setNote(event.target.value)}
        />

        {wageSplit?.enabled ? (
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <InputElement
                id="salary_gross_split"
                name="salary_gross_split"
                label={t('salaryRevision.grossLabel')}
                inputMode="numeric"
                value={grossInput}
                placeholder="e.g. 15800"
                description={t('salaryRevision.grossHint')}
                onChange={(event) => setGrossInput(event.target.value.replace(/[^\d.]/g, ''))}
              />
            </div>
            <button
              type="button"
              onClick={splitGross}
              className={buttonClass('default', 'mb-6 whitespace-nowrap px-3 text-sm')}
            >
              {t('salaryRevision.split')}
            </button>
          </div>
        ) : null}
        </>
        )}

        <div className="flex flex-col justify-end">
          <span className="text-xs uppercase tracking-wide text-[rgb(var(--c-text-muted))]">
            {t('uiLabel.Monthly Gross')}
          </span>
          <span className="text-lg font-semibold">{thousandSeparator(gross)}</span>
          {perDayRate > 0 ? (
            <span className="text-[11px] leading-tight text-[rgb(var(--c-text-muted))]">
              {t('hrmUi.rev_perDayExtra', { amount: thousandSeparator(perDayRate) })}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {locked ? null : (
        <div className="lg:col-span-4">
          <div className="mb-1 text-sm font-semibold">{t('hrmUi.ss_available')}</div>
          <div className="hover-scrollbar max-h-80 overflow-y-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            {available.length === 0 ? (
              <p className="p-3 text-sm text-[rgb(var(--c-text-muted))]">
                {t('hrmUi.rev_allHere')}
              </p>
            ) : (
              <ul>
                {available.map((component: any) => (
                  <li
                    key={component.id}
                    className="flex items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-2 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{payHeadName(component, i18n.language)}</div>
                      <div className="truncate text-xs text-[rgb(var(--c-text-muted))]">
                        {component.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addComponent(component)}
                      title={t('hrmUi.ss_addHead', { name: payHeadName(component, i18n.language) })}
                      className={iconButtonQuiet('edit', 'rounded-sm')}
                    >
                      <FiPlus />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        )}

        <div className={locked ? 'lg:col-span-12' : 'lg:col-span-8'}>
          <div className="mb-1 text-sm font-semibold">{t('hrmUi.rev_thisSalary')}</div>
          <div className="overflow-x-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
            {drafts.length === 0 ? (
              <p className="p-3 text-sm text-[rgb(var(--c-text-muted))]">
                {t('hrmUi.rev_pickHint')}
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[rgb(var(--c-border))] text-left">
                    <th className="px-2 py-2">{t('uiLabel.Pay Head')}</th>
                    <th className="px-2 py-2 text-right">{t('uiLabel.Monthly Amount')}</th>
                    <th className="px-2 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((draft) => (
                    <tr
                      key={String(draft.component_id)}
                      className="border-b border-[rgb(var(--c-border))] last:border-b-0"
                    >
                      <td className="px-2 py-2">
                        <div className="font-medium">{payHeadName(draft, i18n.language)}</div>
                        <div className="text-xs text-[rgb(var(--c-text-muted))]">
                          {draft.code}
                          {draft.component_type === 'deduction' ? ` · ${t('hrmSalaryComp.typeDeduction')}` : ''}
                        </div>
                      </td>
                      <td className="w-36 px-2 py-2">
                        {locked ? (
                          <div className="text-right">
                            {thousandSeparator(monthlyOf(draft))}
                            {isPercent(draft) ? <div className="text-[11px] text-[rgb(var(--c-text-muted))]">{draft.percent}% {t('salaryRevision.percentOfBasic')}</div> : null}
                          </div>
                        ) : isPercent(draft) ? (
                          <>
                            <InputElement
                              id={`revision_percent_${draft.component_id}`}
                              name={`revision_percent_${draft.component_id}`}
                              inputMode="decimal"
                              value={draft.percent}
                              placeholder={t('salaryRevision.percentOfBasic')}
                              onChange={(event) => updatePercent(draft.component_id, event.target.value)}
                              className="text-right"
                            />
                            <div className="mt-0.5 text-[11px] leading-tight text-[rgb(var(--c-text-muted))]">
                              {t('salaryRevision.percentOfBasic')}{' '}
                              {t('salaryRevision.percentAmount', { amount: thousandSeparator(monthlyOf(draft)) })}
                            </div>
                          </>
                        ) : (
                          <InputElement
                            id={`revision_amount_${draft.component_id}`}
                            name={`revision_amount_${draft.component_id}`}
                            inputMode="numeric"
                            value={draft.amount}
                            placeholder="0"
                            onChange={(event) => updateAmount(draft.component_id, event.target.value)}
                            className="text-right"
                          />
                        )}
                        {draft.calculation_type === 'per_day' ? (
                          <div className="mt-0.5 text-[11px] leading-tight text-[rgb(var(--c-text-muted))]">
                            {t('hrmUi.rev_perDayHint')}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-2 py-2 text-center">
                        {locked ? null : (
                        <button
                          type="button"
                          onClick={() => removeComponent(draft.component_id)}
                          title={t('hrmUi.ss_removeHead', { name: payHeadName(draft, i18n.language) })}
                          className="rounded-sm px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-500/20"
                        >
                          {t('uiLabel.Remove')}
                        </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className={locked ? 'hidden' : 'mt-2 flex justify-end'}>
            <ButtonLoading
              type="button"
              onClick={handleSave}
              buttonLoading={loading}
              label={loading ? t('uiLabel.Saving...') : t('hrmUi.rev_saveRevision')}
              icon={<FiSave className="mr-2" />}
              disabled={!employeeId}
            />
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1 text-sm font-semibold">{t('hrmUi.rev_history')}</div>
        <div className="overflow-x-auto border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
          {allRevisions.length === 0 ? (
            <p className="p-3 text-sm text-[rgb(var(--c-text-muted))]">
              {t('hrmUi.rev_noHistory')}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[rgb(var(--c-border))] text-left">
                  <th className="px-2 py-2">{t('uiLabel.From')}</th>
                  <th className="px-2 py-2">{t('uiLabel.To')}</th>
                  <th className="px-2 py-2">{t('hrmSalaryStruct.structure')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Gross')}</th>
                  <th className="px-2 py-2">{t('uiLabel.Status')}</th>
                  <th className="px-2 py-2">{t('uiLabel.Note')}</th>
                  <th className="px-2 py-2 text-center">{t('uiLabel.Action')}</th>
                </tr>
              </thead>
              <tbody>
                {revisions.map((revision: any) => (
                  <tr
                    key={revision.id}
                    className="border-b border-[rgb(var(--c-border))] last:border-b-0"
                  >
                    <td className="px-2 py-2">{formatMonth(revision.effective_from)}</td>
                    <td className="px-2 py-2">
                      {revision.effective_to ? formatMonth(revision.effective_to) : t('uiLabel.Open')}
                    </td>
                    <td className="px-2 py-2">{(i18n.language !== 'en' && revision.structure_name_local) || revision.structure_name || '—'}</td>
                    <td className="px-2 py-2 text-right">
                      {thousandSeparator(Number(revision.gross_salary) || 0)}
                    </td>
                    <td className="px-2 py-2 capitalize">{t(`hrmUi.rev_status_${revision.status}`, { defaultValue: revision.status })}</td>
                    <td className="px-2 py-2">{revision.note || '—'}</td>
                    <td className="px-2 py-2 text-center">
                      {/* Until a salary sheet is made from it, nobody has been
                          paid on it, so it may still be corrected. */}
                      {revision.editable ? (
                        <span className="inline-flex items-center gap-3">
                          <button hidden={locked}
                            type="button"
                            onClick={() => editRevision(revision)}
                            className="text-sm text-blue-600 hover:underline dark:text-blue-300"
                          >
                            {t('uiLabel.Edit')}
                          </button>
                          {revisions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(revision)}
                              className="text-sm text-red-600 hover:underline dark:text-red-400"
                            >
                              {t('uiLabel.Cancel')}
                            </button>
                          )}
                          {deleteButton(revision)}
                        </span>
                      ) : (
                        <span className="text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Paid')}</span>
                      )}
                    </td>
                  </tr>
                ))}
                {cancelledRevisions.map((revision: any) => (
                  <tr
                    key={revision.id}
                    className="border-b border-[rgb(var(--c-border))] text-[rgb(var(--c-text-muted))] line-through decoration-1 last:border-b-0"
                  >
                    <td className="px-2 py-2">{formatMonth(revision.effective_from)}</td>
                    <td className="px-2 py-2">
                      {revision.effective_to ? formatMonth(revision.effective_to) : '—'}
                    </td>
                    <td className="px-2 py-2">{(i18n.language !== 'en' && revision.structure_name_local) || revision.structure_name || '—'}</td>
                    <td className="px-2 py-2 text-right">
                      {thousandSeparator(Number(revision.gross_salary) || 0)}
                    </td>
                    <td className="px-2 py-2 no-underline" style={{ textDecoration: 'none' }}>{t('uiLabel.Cancelled')}</td>
                    <td className="px-2 py-2" style={{ textDecoration: 'none' }}>
                      {revision.updated_by_name ? t('hrmUi.rev_by', { name: revision.updated_by_name }) : ''}
                      {revision.updated_at ? ` · ${String(revision.updated_at).slice(0, 10)}` : ''}
                    </td>
                    <td className="px-2 py-2 text-center" style={{ textDecoration: 'none' }}>{deleteButton(revision)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default SalaryTab;
