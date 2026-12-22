import { useCallback, useEffect, useState } from 'react';
import { useAssetTabActive, useAssetTabLoaded } from './assetTabActive';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { FiPlay, FiRotateCcw } from 'react-icons/fi';

import InputDatePicker from '../../utils/fields/DatePicker';
import Table from '../../utils/others/Table';
import Loader from '../../../common/Loader';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import { API_ASSET_DEPRECIATION_URL } from '../../services/apiRoutes';
import { money } from '../hotel/setupHelpers';

/**
 * The yearly charge — shown first, then posted.
 *
 * ⚠️ SHOWN FIRST, ALWAYS. Pressing Run writes a voucher into the books, so what
 * it would do is put in front of a person before it does it. The figures below
 * come from the server's own arithmetic, not from a second sum here: the number
 * somebody agrees to on screen has to be the number in the ledger.
 *
 * ⚠️ ONE PROPERTY, ONE YEAR, ONE VOUCHER, with a line per category. Four hundred
 * assets would make an eight-hundred-line voucher nobody reads; the asset-level
 * working is kept in the register and shown in the table below.
 *
 * ⚠️ A YEAR ALREADY CHARGED IS DRAWN AS IT WAS CHARGED — the rate, the days and
 * the amount that were stored, never recomputed at today's rate. A rate edited
 * since must not restate a year the accounts have already closed.
 */

const asText = (date: Date | null) => {
  if (!date) return '';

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

/**
 * "1 July" / "30 June" from a date, for a column head. The year's own days,
 * read from the answer, because a company on a January year opens on the 1st
 * of January and a heading that said July would be a heading about somebody
 * else's books.
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const dayMonth = (t: TFunction, value?: string | null): string => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  // The usual year start when the answer has none yet.
  if (!parts) return `1 ${t('uiLabel.July')}`;

  return `${Number(parts[3])} ${t(`uiLabel.${MONTHS[Number(parts[2]) - 1]}`)}`;
};

/** Tells one category's line from the next. */
const CATEGORY_DOTS = ['bg-sky-500', 'bg-amber-500', 'bg-emerald-500', 'bg-rose-500', 'bg-violet-500'];

const AssetDepreciationTab = ({ branchId }: { branchId?: number | null }) => {
  // False while this tab sits behind another one -- see assetTabActive.
  const active = useAssetTabActive();
  const { t } = useTranslation();

  // The date the year is asked about. The server turns it into the company's
  // year end it falls on or before -- the 30th of June for most, the 31st of
  // December for some -- and answers with that; so this box is "as at", not
  // "the year ending", and nobody has to work out which year a date belongs to.
  const [asAt, setAsAt] = useState<string>(asText(new Date()));

  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Tells the screen this tab has something to show -- see assetTabActive.
  useAssetTabLoaded(loading);
  const [saving, setSaving] = useState(false);
  const [undoing, setUndoing] = useState<any>(null);

  // The tab lives in the address, so the banner below can send somebody to the
  // one that fixes the blockage rather than telling them to find it.
  const [params, setParams] = useSearchParams();

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(`${API_ASSET_DEPRECIATION_URL}/plan`, {
        params: { year_ending: asAt, branch_id: branchId || undefined },
      });

      setPlan(res?.data?.data?.data ?? res?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetDep.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [asAt, branchId]);

  useEffect(() => {
    // Not while hidden, and again on every return to the front: the tab
    // stays mounted, and another tab may have changed what it shows.
    if (active) load();
  }, [load, active]);

  const charge = async () => {
    setSaving(true);

    try {
      const res = await httpService.post(`${API_ASSET_DEPRECIATION_URL}/run`, {
        year_ending: plan?.year_ending ?? asAt,
        branch_id: branchId || null,
      });

      // Held on screen for longer than a toast usually is: it carries the
      // voucher number, which is the thing somebody types into the accounts.
      toast.success(res?.data?.message || t('stockUi.assetDep.charged'), { autoClose: 8000 });
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetDep.chargeFailed'));
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    setSaving(true);

    try {
      const res = await httpService.post(
        `${API_ASSET_DEPRECIATION_URL}/reverse/${undoing.id}`,
        {},
      );

      toast.success(res?.data?.message || t('stockUi.assetDep.reversed'), { autoClose: 8000 });
      setUndoing(null);
      load();
    } catch (error: any) {
      // Usually the refusal: the voucher has been approved, so it is somebody's
      // signed decision. The server's sentence says exactly that.
      toast.error(error?.response?.data?.message || t('stockUi.assetDep.reverseFailed'));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'code',
      header: t('uiLabel.Asset'),
      render: (row: any) => (
        <div>
          <div className="text-[rgb(var(--c-text))]">{row.name}</div>
          <div className="font-mono text-xs text-gray-500 dark:text-gray-400">
            {row.code} · {row.category_name}
          </div>
        </div>
      ),
    },
    {
      key: 'opening_wdv',
      header: t('stockUi.assetDep.worthAt', { day: dayMonth(t, plan?.year_start) }),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => money(row.opening_wdv),
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => `${Number(row.rate)}%`,
    },
    {
      key: 'days',
      header: t('uiLabel.Days'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      /**
       * ⚠️ Short years are called out. 61 days beside 365 is the difference
       * between an asset bought in May and one owned all year — the first
       * question anybody asks of a figure that looks too small.
       */
      render: (row: any) =>
        Number(row.days) === 365 ? (
          <span className="text-gray-500 dark:text-gray-400">365</span>
        ) : (
          <span className="font-medium text-primary dark:text-secondary" title={t('stockUi.assetDep.partYear')}>
            {row.days}
          </span>
        ),
    },
    {
      key: 'amount',
      header: t('uiLabel.Depreciation'),
      headerClass: 'text-right',
      cellClass: 'text-right font-medium',
      render: (row: any) =>
        Number(row.amount) ? (
          money(row.amount)
        ) : (
          <span
            className="text-xs text-gray-400"
            title={t('stockUi.assetDep.nothingToChargeRow')}
          >
            —
          </span>
        ),
    },
    {
      key: 'closing_wdv',
      header: t('stockUi.assetDep.worthAfter'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => money(row.closing_wdv),
    },
    {
      key: 'charged',
      header: '',
      headerClass: 'w-24 text-center',
      cellClass: 'text-center',
      render: (row: any) =>
        row.charged ? (
          <span className="inline-flex h-5.5 items-center rounded border border-teal-400 bg-teal-100 px-2 text-[0.65rem] font-semibold leading-none text-teal-900 dark:border-teal-400/60 dark:bg-teal-500/25 dark:text-teal-50">
            {t('stockUi.assetDep.chargedBadge')}
          </span>
        ) : null,
    },
  ];

  if (loading && !plan) return <Loader />;

  const done = Boolean(plan?.run);
  const total = (plan?.totals ?? []).reduce((sum: number, one: any) => sum + Number(one.amount), 0);

  /**
   * The foot of the table: what the page in front of somebody adds up to.
   *
   * ⚠️ THIS IS NOT THE SAME FIGURE AS THE BUTTON'S, and it must not pretend
   * to be. The table lists every asset in the register -- including the ones
   * already charged this year and the ones held up by a category with no ledger
   * heads -- while the button charges only what is left to charge. Two totals
   * that quietly disagree is the worst thing a page like this can do, so the
   * difference is said in words underneath rather than hidden by leaving rows
   * out of the sum.
   */
  const rows: any[] = plan?.rows ?? [];

  const sumOf = (key: string) =>
    rows.reduce((sum: number, one: any) => sum + Number(one[key] ?? 0), 0);

  const shownDepreciation = sumOf('amount');

  /**
   * ⚠️ A DEAD BUTTON HAS TO SAY WHY IT IS DEAD. "Nothing to charge" over a
   * register full of assets reads as "no depreciation is due" — which is the
   * one thing it does not mean when every category is waiting for its ledger
   * heads. The two states are told apart here and the words follow.
   */
  const blocked = (plan?.blocked ?? []).length;
  const stuck = !total && blocked > 0;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-44">
          <InputDatePicker
            id="dep_as_at"
            name="as_at"
            label={t('stockUi.assetDep.yearEndingOnOrAfter')}
            selectedDate={asDate(asAt)}
            setSelectedDate={(date: Date | null) => setAsAt(asText(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
        </div>

        {plan ? (
          <div className="text-sm">
            <div className="text-gray-500 dark:text-gray-400">{t('stockUi.assetDep.chargingYearEnding')}</div>
            <div className="text-base font-semibold text-[rgb(var(--c-text))]">
              {onTheDay(plan.year_ending)}
            </div>
          </div>
        ) : null}

        {/* ⚠️ Drawn as done rather than hidden. A year already charged is the
            answer to "did we do this?", and a missing button is not an answer. */}
        {done ? (
          <div className="flex items-center gap-3">
            <span className="rounded border border-teal-400 bg-teal-100 px-3 py-1.5 text-xs font-semibold text-teal-900 dark:border-teal-400/60 dark:bg-teal-500/25 dark:text-teal-50">
              {t('stockUi.assetDep.alreadyCharged', { n: plan.run.asset_count, amount: money(plan.run.total_amount) })}
            </span>
            <ButtonLoading
              onClick={() => setUndoing(plan.run)}
              label={t('stockUi.assetDep.undoYear')}
              icon={<FiRotateCcw size={16} />}
            />
          </div>
        ) : (
          <ButtonLoading
            onClick={charge}
            buttonLoading={saving}
            label={
              total
                ? t('stockUi.assetDep.chargeAmount', { amount: money(total) })
                : stuck
                  ? t('stockUi.assetDep.waitingHeads')
                  : t('stockUi.assetDep.nothingToCharge')
            }
            icon={<FiPlay size={16} />}
            variant={total ? 'primary' : 'default'}
            disabled={!total}
          />
        )}
      </div>

      {/* ⚠️ The blockage is named, with the category that caused it. A run that
          quietly skipped those assets would leave a schedule short by exactly
          the assets nobody was told about. */}
      {plan?.blocked?.length ? (
        <p className="mb-3 rounded border border-amber-400 bg-amber-50 p-2.5 text-xs leading-snug text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
          <strong>{t('stockUi.assetDep.leftOut')}</strong>{' '}
          {t('stockUi.assetDep.leftOutBody', { list: plan.blocked.join(', ') })}{' '}
          <button
            type="button"
            onClick={() => {
              const at = new URLSearchParams(params);
              at.set('tab', 'categories');
              setParams(at, { replace: true });
            }}
            className="font-semibold underline"
          >
            {t('stockUi.assetDep.chooseOnCategories')}
          </button>
          {t('stockUi.assetDep.thenComeBack')}
        </p>
      ) : null}

      {plan?.totals?.length ? (
        <div className="mb-3 overflow-hidden rounded border border-sky-300 bg-[rgb(var(--c-surface))] dark:border-sky-700">
          <div className="bg-sky-100 px-3 py-2 text-sm font-semibold text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">
            {t('stockUi.assetDep.voucherWillSay')}
          </div>

          {/* One line per category, which is one pair of legs on the voucher. */}
          {plan.totals.map((one: any, index: number) => (
            <div
              key={one.category_name}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-1.5 text-sm"
            >
              <span className="flex items-center gap-2 font-medium text-[rgb(var(--c-text))]">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_DOTS[index % CATEGORY_DOTS.length]}`} />
                {one.category_name}
                <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800 dark:bg-violet-500/20 dark:text-violet-200">
                  {t('stockUi.assetDep.assetCount', { n: one.assets })}
                </span>
              </span>
              <span className="font-semibold text-sky-800 dark:text-sky-300">{money(one.amount)}</span>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-100 px-3 py-2 text-base font-bold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
            <span>{t('uiLabel.Total')}</span>
            <span>{money(total)}</span>
          </div>

          <p className="px-3 py-2 text-xs leading-snug text-gray-700 dark:text-gray-300">
            {t('stockUi.assetDep.journalNote', { date: onTheDay(plan.year_ending) })}
          </p>
        </div>
      ) : null}

      <Table
        columns={columns}
        data={rows}
        noDataMessage={t('stockUi.assetDep.noData')}
        footerRows={
          rows.length
            ? [
                [
                  {
                    label: t('stockUi.assetDep.totalAssets', { n: rows.length }),
                    className: 'text-[rgb(var(--c-text))]',
                  },
                  { label: money(sumOf('opening_wdv')), className: 'text-right' },
                  // Rate and days are not things that add up. A column of
                  // percentages with a total under it is a column somebody will
                  // one day try to read.
                  { label: '', className: 'text-right' },
                  { label: '', className: 'text-right' },
                  {
                    label: (
                      <div className="text-right">
                        <div>{money(shownDepreciation)}</div>
                        {/* ⚠️ Said only when the two figures differ, and then
                            plainly: the rest is already in the books, or is
                            waiting for its category's ledger heads. */}
                        {Math.abs(shownDepreciation - total) > 0.005 ? (
                          <div className="text-xs font-normal text-gray-500 dark:text-gray-400">
                            {t('stockUi.assetDep.leftToCharge', { amount: money(total) })}
                          </div>
                        ) : null}
                      </div>
                    ),
                    className: 'text-right',
                  },
                  { label: money(sumOf('closing_wdv')), className: 'text-right' },
                  { label: '' },
                ],
              ]
            : undefined
        }
      />

      {/* The years already charged here, so somebody can look one up rather
          than guessing which Junes have been done. */}
      {plan?.history?.length ? (
        <div className="mt-4">
          <div className="mb-2 text-sm font-medium text-[rgb(var(--c-text))]">
            {t('stockUi.assetDep.yearsCharged')}
          </div>
          <ul className="text-sm">
            {plan.history.map((one: any) => (
              <li
                key={one.id}
                className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgb(var(--c-border))] py-1 last:border-0"
              >
                <span className="text-gray-600 dark:text-gray-300">
                  {onTheDay(one.year_ending)} · {t('stockUi.assetDep.historyAssets', { n: one.asset_count })}
                </span>
                <span className="text-[rgb(var(--c-text))]">{money(one.total_amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ConfirmModal
        show={Boolean(undoing)}
        title={t('stockUi.assetDep.undoTitle')}
        message={
          undoing
            ? t('stockUi.assetDep.undoMessage', { n: undoing.asset_count })
            : ''
        }
        confirmLabel={t('stockUi.assetDep.undoIt')}
        cancelLabel={t('stockUi.assetDep.leaveIt')}
        onConfirm={undo}
        onCancel={() => setUndoing(null)}
        loading={saving}
                className="bg-red-600 hover:bg-red-700"
      />
    </div>
  );
};

export default AssetDepreciationTab;
