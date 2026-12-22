import { useCallback, useEffect, useRef, useState } from 'react';
import { useAssetTabActive, useAssetTabLoaded } from './assetTabActive';
import { toast } from 'react-toastify';
import { FiAlertTriangle, FiCheck, FiPrinter, FiX } from 'react-icons/fi';
import type { IconType } from 'react-icons';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';

import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import FormToggleField from '../../utils/utils-functions/FormToggleField';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import { API_ASSET_VERIFICATION_ROUND_URL, API_ASSET_VERIFY_URL } from '../../services/apiRoutes';

import AssetVerificationPrint from './AssetVerificationPrint';

/**
 * The count: walking round the building and ticking off what is actually there.
 *
 * ⚠️ THE COLUMN THAT MATTERS IS THE EMPTY ONE. A count is not finished when
 * everything ticked was found — it is finished when nothing is left unlooked at.
 * So the round lists every asset in the branch, not only the ones somebody has
 * already reached, and says how many are still untouched at the top where it
 * cannot be missed.
 *
 * ⚠️ A ROUND IS NAMED BY ITS DATE. Change the date and this is a different
 * round: last year's answers stay where they are, and one asset can be counted
 * once in each. Ticking the same asset twice in one round corrects the first
 * answer instead of adding a second one.
 *
 * ⚠️ NOTHING HERE WRITES ANYTHING OFF. "Not there" is a finding, not a decision:
 * somebody takes the list of missing things and decides, and writing one off is
 * its own act with its own entries, done from the register. A count that quietly
 * wrote assets out of the books would be a count nobody dared run.
 */

const asText = (date: Date | null) => {
  if (!date) return '';

  // Local parts, never toISOString(): a count happens on a calendar day, and
  // going through UTC moves it a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const asDate = (value?: string | null): Date | null => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
};

const onTheDay = (value?: string | null): string => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : '';
};

// Pale until picked, solid once picked, so the finding stands out from the offer.
const CHOICES: { id: string; label: string; icon: IconType; off: string; on: string }[] = [
  {
    id: 'found',
    label: 'stockUi.assetVerify.there',
    icon: FiCheck,
    off: 'border-emerald-500 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/30',
    on: 'border-success bg-success text-white',
  },
  {
    id: 'damaged',
    label: 'uiLabel.Damaged',
    icon: FiAlertTriangle,
    off: 'border-amber-500 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/30',
    on: 'border-amber-700 bg-amber-700 text-white',
  },
  {
    id: 'missing',
    label: 'stockUi.assetVerify.notThere',
    icon: FiX,
    off: 'border-rose-500 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/30',
    on: 'border-danger bg-danger text-white',
  },
];

const AssetVerificationTab = ({
  branchId,
  branchName,
}: {
  branchId?: number | null;
  branchName?: string;
}) => {
  const { t } = useTranslation();
  // False while this tab sits behind another one -- see assetTabActive.
  const active = useAssetTabActive();

  const [countedOn, setCountedOn] = useState(asText(new Date()));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Tells the screen this tab has something to show -- see assetTabActive.
  useAssetTabLoaded(loading);

  /** Only what is still to be looked at — the way the round is actually walked. */
  const [onlyLeft, setOnlyLeft] = useState(false);

  /** Typed against one row, so the store room's name is not lost on the way. */
  const [seenAt, setSeenAt] = useState<Record<number, string>>({});

  const printRef = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({ contentRef: printRef, documentTitle: t('stockUi.assetVerify.docTitle') });

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_ASSET_VERIFICATION_ROUND_URL, {
        params: { counted_on: countedOn, branch_id: branchId || undefined },
      });

      setData(res?.data?.data?.data ?? res?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetVerify.readFailed'));
    } finally {
      setLoading(false);
    }
  }, [countedOn, branchId]);

  useEffect(() => {
    // Not while hidden, and again on every return to the front: the tab
    // stays mounted, and another tab may have changed what it shows.
    if (active) load();
  }, [load, active]);

  /**
   * Tick one asset.
   *
   * ⚠️ The row is changed on the screen before the server answers, and put back
   * if it refuses. A count is walked at walking pace — a spinner between every
   * chair and the next would make the screen slower than the paper it replaces.
   */
  /** `found` of null takes the tick back, leaving the row not looked at yet. */
  const tick = async (row: any, found: string | null) => {
    const was = data.rows;

    setData({
      ...data,
      rows: data.rows.map((one: any) =>
        one.asset_id === row.asset_id ? { ...one, found, seen_at: seenAt[row.asset_id] ?? one.seen_at } : one,
      ),
    });

    try {
      await httpService.post(`${API_ASSET_VERIFY_URL}/${row.asset_id}`, {
        counted_on: countedOn,
        found,
        location: seenAt[row.asset_id] || null,
      });

      // The summary at the top has to move with the ticks, so it is re-read
      // rather than counted twice in two places.
      load();
    } catch (error: any) {
      setData({ ...data, rows: was });
      toast.error(
        error?.response?.data?.message ||
          (found === null ? t('stockUi.assetVerify.undoFailed') : t('stockUi.assetVerify.recordFailed')),
      );
    }
  };

  if (loading && !data) return <Loader />;

  const summary = data?.summary ?? { total: 0, found: 0, missing: 0, damaged: 0, not_looked: 0 };

  const rows = (data?.rows ?? []).filter((one: any) => (onlyLeft ? !one.found : true));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-44">
          <InputDatePicker
            id="round_counted_on"
            name="counted_on"
            label={t('stockUi.assetVerify.countOf')}
            selectedDate={asDate(countedOn)}
            setSelectedDate={(date: Date | null) => setCountedOn(asText(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
        </div>

        {/* The app's own switch, so it matches every other toggle in the
            product. h-8.5 rather than a margin: this bar aligns on items-end,
            and a switch hung off the bottom of a taller box sits at a
            different line from the date field and the button beside it. */}
        <div className="flex h-8.5 items-center whitespace-nowrap">
          <FormToggleField
            label={t('stockUi.assetVerify.onlyLeft')}
            checked={onlyLeft}
            onChange={setOnlyLeft}
            className=""
          />
        </div>

        <ButtonLoading onClick={print} label={t('stockUi.assetVerify.printList')} icon={<FiPrinter size={16} />} />
      </div>

      {/* ⚠️ Untouched first and in words, because it is the number that says
          whether the count is finished. */}
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 rounded border border-[rgb(var(--c-border))] p-2 text-sm">
        <span className="text-[rgb(var(--c-text))]">
          {t('stockUi.assetVerify.notLookedOf', { n: summary.not_looked, total: summary.total })}
        </span>
        <span className="text-success dark:text-emerald-400">{t('stockUi.assetVerify.thereN', { n: summary.found })}</span>
        <span className="text-amber-600 dark:text-amber-400">{t('stockUi.assetVerify.damagedN', { n: summary.damaged })}</span>
        <span className="text-danger dark:text-red-400">{t('stockUi.assetVerify.notThereN', { n: summary.missing })}</span>
        {summary.missing ? (
          <span className="text-gray-500 dark:text-gray-400">
            {t('stockUi.assetVerify.noWriteOff')}
          </span>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full table-auto">
          <thead>
            <tr className="bg-[rgb(var(--c-table-head))] text-left">
              <th className="px-3 py-2 text-sm font-medium text-[rgb(var(--c-text))]">{t('uiLabel.Asset')}</th>
              <th className="px-3 py-2 text-sm font-medium text-[rgb(var(--c-text))]">
                {t('stockUi.assetVerify.colRegisterSays')}
              </th>
              <th className="px-3 py-2 text-sm font-medium text-[rgb(var(--c-text))]">
                {t('stockUi.assetVerify.colActuallyAt')}
              </th>
              <th className="px-3 py-2 text-center text-sm font-medium text-[rgb(var(--c-text))]">
                {t('stockUi.assetVerify.colFound')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row: any) => (
                <tr key={row.asset_id} className="border-b border-[rgb(var(--c-border))]">
                  <td className="px-3 py-2">
                    <div className="text-[rgb(var(--c-text))]">{row.name}</div>
                    <div className="font-mono text-xs text-gray-500 dark:text-gray-400">
                      {row.code}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
                    {row.register_says || '—'}
                  </td>
                  <td className="px-3 py-2">
                    {/* Filled in only where it differs — which is the finding
                        that quietly matters most, and the one a tick alone
                        loses. */}
                    <InputElement
                      id={`seen_at_${row.asset_id}`}
                      name="seen_at"
                      placeholder={row.register_says || t('stockUi.assetVerify.whereItWas')}
                      value={seenAt[row.asset_id] ?? row.seen_at ?? ''}
                      onChange={(e: any) =>
                        setSeenAt({ ...seenAt, [row.asset_id]: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-center gap-1">
                      {CHOICES.map((choice) => {
                        const picked = row.found === choice.id;

                        return (
                          <button
                            key={choice.id}
                            type="button"
                            /* Clicking the one already chosen takes it back.
                               Switching between the three worked; putting the
                               row back to "not looked at yet" did not, so a
                               mis-click became a finding nobody could undo --
                               and on this screen a wrong "Not there" is the
                               start of a search for something that never went
                               missing. */
                            onClick={() => tick(row, picked ? null : choice.id)}
                            title={picked ? t('stockUi.assetVerify.clickToUndo') : undefined}
                            aria-pressed={picked}
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2.5 py-1 text-xs font-semibold transition ${
                              picked ? choice.on : choice.off
                            }`}
                          >
                            <choice.icon size={13} />
                            {t(choice.label)}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-3 py-4 text-center text-sm text-gray-500">
                  {onlyLeft
                    ? t('stockUi.assetVerify.nothingLeft')
                    : t('stockUi.assetVerify.emptyRegister')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AssetVerificationPrint
        ref={printRef}
        branchName={branchName}
        countedOn={onTheDay(countedOn)}
        rows={data?.rows ?? []}
        summary={summary}
      />
    </div>
  );
};

export default AssetVerificationTab;
