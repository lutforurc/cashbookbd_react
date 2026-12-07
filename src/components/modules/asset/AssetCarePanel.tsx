import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiCheckCircle, FiSave, FiTool, FiUser } from 'react-icons/fi';

import { TAB_BAR, tabPill, TabLabel } from '../../utils/others/RouteTabs';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import {
  API_ASSET_BRANCHES_URL,
  API_ASSET_CUSTODY_URL,
  API_ASSET_HISTORY_URL,
  API_ASSET_MAINTENANCE_URL,
  API_ASSET_PEOPLE_URL,
  API_ASSET_VERIFY_URL,
} from '../../services/apiRoutes';
import { money } from '../hotel/setupHelpers';

/**
 * Everything known about one asset that is not money: who is holding it,
 * whether it was there when somebody looked, and what it has cost to keep.
 *
 * ⚠️ NOTHING HERE POSTS. A repair bill is paid through the ordinary expense
 * voucher like any other bill; the cost recorded against a visit is the SERVICE
 * HISTORY, kept so that "is this generator worth keeping" has an answer. The
 * panel says so where the money is typed, because a box labelled "cost" that
 * quietly posts nothing is one somebody will otherwise enter twice — once here
 * and once in the voucher — and then look for in the ledger.
 *
 * ⚠️ CUSTODY IS A LOG, NOT A FIELD. Who has it now is the last row, not a
 * column on the asset: a column would answer "who has it" and lose "who had it
 * in March", which is the question actually asked when something goes missing.
 *
 * ⚠️ AND A MISSING ASSET IS RECORDED, NEVER ACTED ON. Ticking "not there" does
 * not write anything off — somebody decides that, and writing off is its own act
 * with its own entries, done from the register's own button.
 */

const asText = (date: Date | null) => {
  if (!date) return '';

  // Local parts, never toISOString(): these are calendar dates, and going
  // through UTC moves them a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const asDate = (value?: string | null): Date | null => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
};

const onTheDay = (value?: string | null): string => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : '—';
};

const today = () => asText(new Date());

// Translation keys, read with t() at render.
const FOUND_NAMES: Record<string, string> = {
  found: 'stockUi.assetCare.foundThere',
  missing: 'stockUi.assetCare.foundMissing',
  damaged: 'stockUi.assetCare.foundDamaged',
};

const KIND_NAMES: Record<string, string> = {
  service: 'stockUi.assetCare.kindService',
  repair: 'stockUi.assetCare.kindRepair',
  inspection: 'stockUi.assetCare.kindInspection',
};

type Section = 'custody' | 'count' | 'upkeep';

const AssetCarePanel = ({ asset, onClose }: { asset: any; onClose: () => void }) => {
  const { t } = useTranslation();
  const [data, setData] = useState<any>(null);
  const [people, setPeople] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [section, setSection] = useState<Section>('custody');
  const [saving, setSaving] = useState(false);

  /**
   * ⚠️ The issue form opens as a RETURN when somebody is holding it, and as an
   * ISSUE when nobody is. Handing out a thing already handed out is the mistake
   * this panel exists to stop, so the form does not offer it first.
   */
  const [hand, setHand] = useState<any>({
    action: 'issued',
    on_date: today(),
    employee_id: '',
    to_branch_id: '',
    condition_note: '',
  });

  const [count, setCount] = useState<any>({ counted_on: today(), found: 'found', location: '', note: '' });

  const [visit, setVisit] = useState<any>({
    on_date: today(),
    kind: 'service',
    description: '',
    vendor: '',
    cost: '',
    days_down: '',
    next_due_on: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await httpService.get(`${API_ASSET_HISTORY_URL}/${asset.id}`);
      const body = res?.data?.data?.data ?? res?.data?.data ?? {};

      setData(body);

      // The form follows what the log says, rather than making somebody read it.
      setHand((was: any) => ({ ...was, action: body?.held_by ? 'returned' : 'issued' }));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetCare.loadFailed'));
      onClose();
    }
  }, [asset.id, onClose, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // ⚠️ A failure here is not worth a message of its own -- the form says what
    // it can offer, and an empty list is one of the things it can say. It
    // matters more than it did: a holder is now CHOSEN from this list, so an
    // empty one means nobody can be named, and the form has to admit that
    // rather than show a box that cannot be filled.
    httpService
      .get(API_ASSET_PEOPLE_URL)
      .then((res: any) => setPeople(res?.data?.data?.data ?? []))
      .catch(() => setPeople([]));

    httpService
      .get(API_ASSET_BRANCHES_URL)
      .then((res: any) => setBranches(res?.data?.data?.data ?? []))
      .catch(() => setBranches([]));
  }, []);

  const send = async (url: string, body: any, done: () => void) => {
    setSaving(true);

    try {
      const res = await httpService.post(url, body);
      toast.success(res?.data?.message || t('uiLabel.Saved'), { autoClose: 6000 });
      done();
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetCare.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handOver = () => {
    if (hand.action === 'issued' && !hand.employee_id && !hand.to_branch_id) {
      // Said here as well as by the server: a form that has to be submitted to
      // learn what it wants is a form that gets abandoned.
      toast.error(t('stockUi.assetCare.sayWhoTookIt'));
      return;
    }

    send(
      `${API_ASSET_CUSTODY_URL}/${asset.id}`,
      {
        action: hand.action,
        on_date: hand.on_date,
        // ⚠️ Ids only. The names are looked up on the server from the same two
        // lists these dropdowns were filled from, so what is written down
        // cannot be a name the form never offered.
        employee_id: hand.employee_id || null,
        to_branch_id: hand.to_branch_id || null,
        condition_note: hand.condition_note || null,
      },
      () =>
        setHand({
          action: 'issued',
          on_date: today(),
          employee_id: '',
          to_branch_id: '',
          condition_note: '',
        }),
    );
  };

  const record = () =>
    send(
      `${API_ASSET_VERIFY_URL}/${asset.id}`,
      { counted_on: count.counted_on, found: count.found, location: count.location || null, note: count.note || null },
      () => setCount({ counted_on: today(), found: 'found', location: '', note: '' }),
    );

  const logVisit = () => {
    if (!visit.description.trim()) {
      toast.error(t('stockUi.assetCare.whatWasDoneRequired'));
      return;
    }

    send(
      `${API_ASSET_MAINTENANCE_URL}/${asset.id}`,
      {
        on_date: visit.on_date,
        kind: visit.kind,
        description: visit.description,
        vendor: visit.vendor || null,
        cost: visit.cost === '' ? 0 : visit.cost,
        days_down: visit.days_down === '' ? 0 : visit.days_down,
        next_due_on: visit.next_due_on || null,
      },
      () =>
        setVisit({
          on_date: today(),
          kind: 'service',
          description: '',
          vendor: '',
          cost: '',
          days_down: '',
          next_due_on: '',
        }),
    );
  };

  const held = data?.held_by;

  const holder = (row: any) =>
    row.employee_name || row.holder_name || row.location || t('stockUi.assetCare.somebodyUnnamed');

  const SECTIONS: { key: Section; label: string; icon: any }[] = [
    { key: 'custody', label: t('stockUi.assetCare.tabWhoHasIt'), icon: <FiUser size={14} /> },
    { key: 'count', label: t('stockUi.assetCare.tabWasItThere'), icon: <FiCheckCircle size={14} /> },
    { key: 'upkeep', label: t('stockUi.assetCare.tabUpkeep'), icon: <FiTool size={14} /> },
  ];

  return (
    <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm font-medium text-[rgb(var(--c-text))]">
          {asset.name}{' '}
          <span className="font-mono text-xs text-gray-500 dark:text-gray-400">{asset.code}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-gray-500 underline dark:text-gray-400"
        >
          {t('uiLabel.Close')}
        </button>
      </div>

      {/* ⚠️ The one line somebody opened this panel to read, above everything
          else — where the thing is and who answers for it. */}
      <div className="mb-3 rounded border border-[rgb(var(--c-border))] p-2 text-xs">
        {held ? (
          <span className="text-[rgb(var(--c-text))]">
            {t('stockUi.assetCare.with')} <strong>{held.employee || held.name || held.location}</strong>
            {held.location && (held.employee || held.name)
              ? ` ${t('stockUi.assetCare.atPlace', { place: held.location })}`
              : ''}{' '}
            {t('stockUi.assetCare.since', { date: onTheDay(held.since) })}
          </span>
        ) : (
          <span className="text-gray-500 dark:text-gray-400">
            {t('stockUi.assetCare.notIssuedRegisterSays')}{' '}
            <strong className="text-[rgb(var(--c-text))]">{asset.location || t('stockUi.assetCare.noStatedPlace')}</strong>
          </span>
        )}
        {data?.verifications?.length ? (
          <span className="ml-3 text-gray-500 dark:text-gray-400">
            {t('stockUi.assetCare.lastCounted', {
              date: onTheDay(String(data.verifications[0].counted_on).slice(0, 10)),
            })}{' '}
            ·{' '}
            {FOUND_NAMES[data.verifications[0].found]
              ? t(FOUND_NAMES[data.verifications[0].found])
              : data.verifications[0].found}
          </span>
        ) : (
          <span className="ml-3 text-gray-500 dark:text-gray-400">{t('stockUi.assetCare.neverCounted')}</span>
        )}
        {Number(data?.maintenance_total) ? (
          <span className="ml-3 text-gray-500 dark:text-gray-400">
            {t('stockUi.assetCare.keptForOverVisits', {
              amount: money(data.maintenance_total),
              n: data.maintenance.length,
            })}
          </span>
        ) : null}
      </div>

      <div className={TAB_BAR}>
        {SECTIONS.map((one) => (
          <button
            key={one.key}
            type="button"
            onClick={() => setSection(one.key)}
            className={tabPill(section === one.key)}
          >
            {one.icon}
            <TabLabel>{one.label}</TabLabel>
          </button>
        ))}
      </div>

      {section === 'custody' ? (
        <div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <DropdownCommon
              id="custody_action"
              name="action"
              label={t('stockUi.assetCare.whatIsHappening')}
              data={[
                { id: 'issued', name: t('stockUi.assetCare.handingItOut') },
                { id: 'returned', name: t('stockUi.assetCare.takingItBack') },
              ]}
              value={hand.action}
              onChange={(e: any) => setHand({ ...hand, action: e.target.value })}
            />

            <InputDatePicker
              id="custody_on"
              name="on_date"
              label={t('uiLabel.On')}
              selectedDate={asDate(hand.on_date)}
              setSelectedDate={(date: Date | null) => setHand({ ...hand, on_date: asText(date) })}
              setCurrentDate={() => undefined}
              className="w-full"
            />

            {/* ⚠️ Both boxes are now CHOSEN FROM A LIST, not typed. A laptop
                still goes to a person and a generator still goes to a site --
                either box alone is enough -- but the person comes from the staff
                list and the site from the branch list.

                Free text let one man be "Rafiq", "Rafiq, driver" and "rafique"
                across three handovers, and the asset he was holding could not be
                found under any of them. That is the whole use of this log.

                An empty list says so instead of offering an empty box: on a
                system with no staff entered, the answer is to enter them, and a
                box that cannot be filled would not have said that. */}
            {hand.action === 'issued' ? (
              <>
                {people.length ? (
                  <DropdownCommon
                    id="custody_employee"
                    name="employee_id"
                    label={t('stockUi.assetCare.toWhom')}
                    data={[
                      { id: '', name: t('stockUi.assetCare.notToAPerson') },
                      ...people.map((one: any) => ({ id: one.id, name: one.name })),
                    ]}
                    value={hand.employee_id}
                    onChange={(e: any) => setHand({ ...hand, employee_id: e.target.value })}
                  />
                ) : (
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      {t('stockUi.assetCare.toWhom')}
                    </label>
                    <p className="rounded border border-[rgb(var(--c-border))] px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                      {t('stockUi.assetCare.noStaffYet')}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {t('stockUi.assetCare.addEmployeesFirst')}
                    </p>
                  </div>
                )}

                {branches.length ? (
                  <DropdownCommon
                    id="custody_branch"
                    name="to_branch_id"
                    label={t('stockUi.assetCare.orWhichBranch')}
                    data={[
                      { id: '', name: t('stockUi.assetCare.notToABranch') },
                      ...branches.map((one: any) => ({ id: one.id, name: one.name })),
                    ]}
                    value={hand.to_branch_id}
                    onChange={(e: any) => setHand({ ...hand, to_branch_id: e.target.value })}
                  />
                ) : (
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      {t('stockUi.assetCare.orWhichBranch')}
                    </label>
                    <p className="rounded border border-[rgb(var(--c-border))] px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                      {t('stockUi.assetCare.noBranchToIssue')}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="md:col-span-2">
                <InputElement
                  id="custody_back_note"
                  name="condition_note"
                  label={t('stockUi.assetCare.cameBackLike')}
                  placeholder={t('stockUi.assetCare.cameBackLikePh')}
                  value={hand.condition_note}
                  onChange={(e: any) => setHand({ ...hand, condition_note: e.target.value })}
                  description={t('stockUi.assetCare.cameBackLikeHint')}
                />
              </div>
            )}
          </div>

          {hand.action === 'issued' ? (
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
              {people.length ? (
                <InputElement
                  id="custody_holder_named"
                  name="holder_name"
                  label={t('stockUi.assetCare.nameInWriting')}
                  placeholder={t('stockUi.assetCare.nameInWritingPh')}
                  value={hand.holder_name}
                  onChange={(e: any) => setHand({ ...hand, holder_name: e.target.value })}
                  description={t('stockUi.assetCare.nameInWritingHint')}
                />
              ) : null}

              {/* ⚠️ The only defence when it comes back broken: what it looked
                  like when it left. */}
              <InputElement
                id="custody_condition"
                name="condition_note"
                label={t('stockUi.assetCare.looksLikeNow')}
                placeholder={t('stockUi.assetCare.looksLikeNowPh')}
                value={hand.condition_note}
                onChange={(e: any) => setHand({ ...hand, condition_note: e.target.value })}
                description={t('stockUi.assetCare.looksLikeNowHint')}
              />
            </div>
          ) : null}

          <div className="mt-3">
            <ButtonLoading
              onClick={handOver}
              buttonLoading={saving}
              icon={<FiSave className="h-5 w-5" />}
              label={
                hand.action === 'issued'
                  ? t('stockUi.assetCare.handItOut')
                  : t('stockUi.assetCare.takeItBack')
              }
              variant="primary"
            />
          </div>

          <div className="mt-3">
            {(data?.custody ?? []).length ? (
              (data.custody ?? []).map((row: any) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgb(var(--c-border))] py-1 text-xs last:border-0"
                >
                  <span className="text-gray-600 dark:text-gray-300">
                    {onTheDay(String(row.on_date).slice(0, 10))} ·{' '}
                    {row.action === 'issued'
                      ? t('stockUi.assetCare.outTo', { who: holder(row) })
                      : t('stockUi.assetCare.backFrom', { who: holder(row) })}
                    {row.condition_note ? (
                      <span className="text-gray-400"> · {row.condition_note}</span>
                    ) : null}
                  </span>
                  <span className="text-[rgb(var(--c-text))]">
                    {row.action === 'issued' ? t('uiLabel.Issued') : t('stockUi.assetCare.returned')}
                  </span>
                </div>
              ))
            ) : (
              <p className="py-1 text-xs text-gray-500 dark:text-gray-400">
                {t('stockUi.assetCare.neverHandedOut')}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {section === 'count' ? (
        <div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputDatePicker
              id="count_on"
              name="counted_on"
              label={t('stockUi.assetCare.countedOn')}
              selectedDate={asDate(count.counted_on)}
              setSelectedDate={(date: Date | null) =>
                setCount({ ...count, counted_on: asText(date) })
              }
              setCurrentDate={() => undefined}
              className="w-full"
            />

            <DropdownCommon
              id="count_found"
              name="found"
              label={t('stockUi.assetCare.whatCountFound')}
              data={[
                { id: 'found', name: t(FOUND_NAMES.found) },
                { id: 'missing', name: t(FOUND_NAMES.missing) },
                { id: 'damaged', name: t(FOUND_NAMES.damaged) },
              ]}
              value={count.found}
              onChange={(e: any) => setCount({ ...count, found: e.target.value })}
            />

            <InputElement
              id="count_location"
              name="location"
              label={t('stockUi.assetCare.whereItWas')}
              placeholder={asset.location || t('stockUi.assetCare.whereItWasPh')}
              value={count.location}
              onChange={(e: any) => setCount({ ...count, location: e.target.value })}
              description={t('stockUi.assetCare.whereItWasHint')}
            />

            <InputElement
              id="count_note"
              name="note"
              label={t('uiLabel.Note')}
              value={count.note}
              onChange={(e: any) => setCount({ ...count, note: e.target.value })}
            />
          </div>

          {/* ⚠️ Said plainly, because ticking "not there" looks like it should
              do something and must not. */}
          {count.found !== 'found' ? (
            <p className="mt-2 rounded border border-amber-400 bg-amber-50 p-2 text-xs leading-snug text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              {t('stockUi.assetCare.countDoesNotWriteOff')}
            </p>
          ) : null}

          <div className="mt-3">
            <ButtonLoading
              onClick={record}
              buttonLoading={saving}
              icon={<FiSave className="h-5 w-5" />}
              label={t('stockUi.assetCare.recordIt')}
              variant="primary"
            />
          </div>

          <div className="mt-3">
            {(data?.verifications ?? []).length ? (
              (data.verifications ?? []).map((row: any) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgb(var(--c-border))] py-1 text-xs last:border-0"
                >
                  <span className="text-gray-600 dark:text-gray-300">
                    {onTheDay(String(row.counted_on).slice(0, 10))}
                    {row.location ? ` · ${t('stockUi.assetCare.seenAt', { place: row.location })}` : ''}
                    {row.note ? <span className="text-gray-400"> · {row.note}</span> : null}
                  </span>
                  <span
                    className={
                      row.found === 'found'
                        ? 'text-success dark:text-emerald-400'
                        : 'text-danger dark:text-red-400'
                    }
                  >
                    {FOUND_NAMES[row.found] ? t(FOUND_NAMES[row.found]) : row.found}
                  </span>
                </div>
              ))
            ) : (
              <p className="py-1 text-xs text-gray-500 dark:text-gray-400">
                {t('stockUi.assetCare.neverCountedHint')}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {section === 'upkeep' ? (
        <div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputDatePicker
              id="visit_on"
              name="on_date"
              label={t('uiLabel.On')}
              selectedDate={asDate(visit.on_date)}
              setSelectedDate={(date: Date | null) => setVisit({ ...visit, on_date: asText(date) })}
              setCurrentDate={() => undefined}
              className="w-full"
            />

            <DropdownCommon
              id="visit_kind"
              name="kind"
              label={t('stockUi.assetCare.whatKind')}
              data={[
                { id: 'service', name: t(KIND_NAMES.service) },
                { id: 'repair', name: t(KIND_NAMES.repair) },
                { id: 'inspection', name: t(KIND_NAMES.inspection) },
              ]}
              value={visit.kind}
              onChange={(e: any) => setVisit({ ...visit, kind: e.target.value })}
            />

            <div className="md:col-span-2">
              <InputElement
                id="visit_description"
                name="description"
                label={t('stockUi.assetCare.whatWasDone')}
                placeholder={t('stockUi.assetCare.whatWasDonePh')}
                value={visit.description}
                onChange={(e: any) => setVisit({ ...visit, description: e.target.value })}
              />
            </div>
          </div>

          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputElement
              id="visit_vendor"
              name="vendor"
              label={t('stockUi.assetCare.byWhom')}
              placeholder={t('stockUi.assetCare.byWhomPh')}
              value={visit.vendor}
              onChange={(e: any) => setVisit({ ...visit, vendor: e.target.value })}
            />

            <InputElement
              id="visit_cost"
              name="cost"
              label={t('stockUi.assetCare.whatItCost')}
              type="number"
              min={0}
              value={String(visit.cost ?? '')}
              onChange={(e: any) => setVisit({ ...visit, cost: e.target.value })}
              description={t('stockUi.assetCare.whatItCostHint')}
            />

            <InputElement
              id="visit_days_down"
              name="days_down"
              label={t('stockUi.assetCare.daysOutOfUse')}
              type="number"
              min={0}
              value={String(visit.days_down ?? '')}
              onChange={(e: any) => setVisit({ ...visit, days_down: e.target.value })}
            />

            <div>
              <InputDatePicker
                id="visit_next_due"
                name="next_due_on"
                label={t('stockUi.assetCare.dueAgain')}
                selectedDate={asDate(visit.next_due_on)}
                setSelectedDate={(date: Date | null) =>
                  setVisit({ ...visit, next_due_on: asText(date) })
                }
                setCurrentDate={() => undefined}
                className="w-full"
              />
              {/* ⚠️ Promising a reminder that cannot arrive would be worse than
                  showing the date: nothing on these servers runs on a clock. */}
              <p className="mt-1 text-xs leading-snug text-gray-500 dark:text-gray-400">
                {t('stockUi.assetCare.dueAgainHint')}
              </p>
            </div>
          </div>

          {/* ⚠️ The sentence that keeps the same money out of the books twice. */}
          <p className="mt-2 rounded border border-[rgb(var(--c-border))] p-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            <strong className="text-[rgb(var(--c-text))]">{t('stockUi.assetCare.nothingPosted')}</strong>{' '}
            {t('stockUi.assetCare.nothingPostedBody')}
          </p>

          <div className="mt-3">
            <ButtonLoading
              onClick={logVisit}
              buttonLoading={saving}
              icon={<FiSave className="h-5 w-5" />}
              label={t('stockUi.assetCare.writeItDown')}
              variant="primary"
            />
          </div>

          <div className="mt-3">
            {(data?.maintenance ?? []).length ? (
              <>
                {(data.maintenance ?? []).map((row: any) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgb(var(--c-border))] py-1 text-xs last:border-0"
                  >
                    <span className="text-gray-600 dark:text-gray-300">
                      {onTheDay(String(row.on_date).slice(0, 10))} ·{' '}
                      {KIND_NAMES[row.kind] ? t(KIND_NAMES[row.kind]) : row.kind} · {row.description}
                      {row.vendor ? <span className="text-gray-400"> · {row.vendor}</span> : null}
                      {Number(row.days_down) ? (
                        <span className="text-gray-400">
                          {' '}
                          · {t('stockUi.assetCare.daysDown', { n: row.days_down })}
                        </span>
                      ) : null}
                      {row.next_due_on ? (
                        <span className="text-gray-400">
                          {' '}
                          · {t('stockUi.assetCare.dueAgainOn', { date: onTheDay(String(row.next_due_on).slice(0, 10)) })}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[rgb(var(--c-text))]">
                      {Number(row.cost) ? money(row.cost) : '—'}
                    </span>
                  </div>
                ))}

                {/* Against the cost, which is the comparison the history is for. */}
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold">
                  <span className="text-[rgb(var(--c-text))]">
                    {t('stockUi.assetCare.keptForAgainstCost', { amount: money(asset.cost) })}
                  </span>
                  <span className="text-[rgb(var(--c-text))]">{money(data.maintenance_total)}</span>
                </div>
              </>
            ) : (
              <p className="py-1 text-xs text-gray-500 dark:text-gray-400">
                {t('stockUi.assetCare.nothingWrittenYet')}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default AssetCarePanel;
