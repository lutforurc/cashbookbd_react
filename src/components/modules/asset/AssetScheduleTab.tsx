import { useCallback, useEffect, useRef, useState } from 'react';
import { useAssetTabActive, useAssetTabLoaded } from './assetTabActive';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { FiPrinter } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import InputDatePicker from '../../utils/fields/DatePicker';
import Table from '../../utils/others/Table';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import { API_ASSET_SCHEDULE_URL } from '../../services/apiRoutes';
import { money } from '../hotel/setupHelpers';
import AssetSchedulePrint from './AssetSchedulePrint';

/**
 * The Schedule of Fixed Assets — the note the year-end accounts print.
 *
 * ⚠️ THIS IS THE PAPER AN AUDITOR ASKS FOR FIRST, and the only place the
 * register and the ledger can be seen agreeing. It reads across, per class:
 *
 *     cost at the start + bought − sold = cost at the end
 *     depreciation at the start + this year − on what was sold = at the end
 *     and the difference is what the class is worth
 *
 * ⚠️ EVERY FIGURE IS READ BACK, NEVER RECOMPUTED. The charge for a year comes
 * from the rows that year wrote, so a rate edited since cannot restate a year
 * the accounts have already closed.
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
 * A figure on the schedule, with a nought shown as a dash.
 *
 * ⚠️ A SCHEDULE IS READ DOWN ITS COLUMNS. Eight columns of "0.00" on a
 * class of asset that saw no movement all year is eight figures the eye has
 * to check and discard; a dash is read as "nothing happened" without being
 * read at all, and the two rows that DID move stand out. It is how the
 * printed sheet has always shown them -- thousandSeparator does this by
 * itself -- and screen and paper have to agree on a page an auditor signs.
 *
 * Two decimal places are kept rather than following the branch setting: the
 * charge on a nearly written-off asset is 2.01, and a schedule that footed to
 * a rounded 2 would not foot at all.
 */
const figure = (value: any) => (Number(value ?? 0) === 0 ? '-' : money(value));

/**
 * "1 July" / "30 June" from a date, for a column head. The year's own days,
 * read from the answer, because a company on a January year opens on the 1st
 * of January and a heading that said July would be a heading about somebody
 * else's books.
 */
const dayMonth = (t: TFunction, value?: string | null, fallback = ''): string => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!parts) return fallback;

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return `${Number(parts[3])} ${t(`uiLabel.${months[Number(parts[2]) - 1]}`)}`;
};

const AssetScheduleTab = ({
  branchId,
  branchName,
}: {
  branchId?: number | null;
  branchName?: string;
}) => {
  const { t } = useTranslation();
  // False while this tab sits behind another one -- see assetTabActive.
  const active = useAssetTabActive();

  const [asAt, setAsAt] = useState<string>(asText(new Date()));
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Tells the screen this tab has something to show -- see assetTabActive.
  useAssetTabLoaded(loading);

  const printRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_ASSET_SCHEDULE_URL, {
        params: { year_ending: asAt, branch_id: branchId || undefined },
      });

      setSchedule(res?.data?.data?.data ?? res?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetSchedule.buildFailed'));
    } finally {
      setLoading(false);
    }
  }, [asAt, branchId]);

  useEffect(() => {
    // Not while hidden, and again on every return to the front: the tab
    // stays mounted, and another tab may have changed what it shows.
    if (active) load();
  }, [load, active]);

  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${t('stockUi.assetSchedule.docTitle')} ${schedule?.year_ending ?? ''}`,
  });

  const from = dayMonth(t, schedule?.year_start, `1 ${t('uiLabel.July')}`);
  const to   = dayMonth(t, schedule?.year_ending, `30 ${t('uiLabel.June')}`);

  const columns = [
    { key: 'category', header: t('stockUi.assetSchedule.colClass') },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (row.rate === null ? '' : `${Number(row.rate)}%`),
    },
    {
      key: 'opening_cost',
      header: t('stockUi.assetSchedule.costAt', { day: from }),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => figure(row.opening_cost),
    },
    {
      key: 'additions',
      header: t('uiLabel.Additions'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => figure(row.additions),
    },
    {
      key: 'disposals_cost',
      header: t('uiLabel.Disposals'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => figure(row.disposals_cost),
    },
    {
      key: 'closing_cost',
      header: t('stockUi.assetSchedule.costAt', { day: to }),
      headerClass: 'text-right',
      cellClass: 'text-right font-medium',
      render: (row: any) => figure(row.closing_cost),
    },
    {
      key: 'opening_dep',
      header: t('stockUi.assetSchedule.depAt', { day: from }),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => figure(row.opening_dep),
    },
    {
      key: 'charge',
      header: t('stockUi.assetSchedule.forTheYear'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => figure(row.charge),
    },
    {
      key: 'closing_dep',
      header: t('stockUi.assetSchedule.depAt', { day: to }),
      headerClass: 'text-right',
      cellClass: 'text-right font-medium',
      render: (row: any) => figure(row.closing_dep),
    },
    {
      key: 'closing_wdv',
      header: t('stockUi.assetSchedule.writtenDown'),
      headerClass: 'text-right',
      cellClass: 'text-right font-semibold',
      render: (row: any) => figure(row.closing_wdv),
    },
  ];

  if (loading && !schedule) return <Loader />;

  const total = schedule?.total;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-44">
          <InputDatePicker
            id="schedule_as_at"
            name="as_at"
            label={t('stockUi.assetSchedule.yearEnding')}
            selectedDate={asDate(asAt)}
            setSelectedDate={(date: Date | null) => setAsAt(asText(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
        </div>

        {schedule ? (
          <div className="text-sm">
            <div className="text-gray-500 dark:text-gray-400">{t('stockUi.assetSchedule.forTheYear')}</div>
            <div className="text-base font-semibold text-[rgb(var(--c-text))]">
              {onTheDay(schedule.year_start)} — {onTheDay(schedule.year_ending)}
            </div>
          </div>
        ) : null}

        <ButtonLoading
          onClick={print}
          label={t('uiLabel.Print')}
          icon={<FiPrinter size={16} />}
          disabled={!schedule?.rows?.length}
        />
      </div>

      {/* ⚠️ Said before the table, not after it. A schedule whose year has not
          been charged shows an empty depreciation column, and a reader who is
          not told why reads it as a year in which nothing wore out. */}
      {schedule && !schedule.charged ? (
        <p className="mb-3 rounded border border-amber-400 bg-amber-50 p-2.5 text-xs leading-snug text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
          {t('stockUi.assetSchedule.notCharged')}
        </p>
      ) : null}

      <Table
        columns={columns}
        data={schedule?.rows ?? []}
        noDataMessage={t('stockUi.assetSchedule.empty')}
      />

      {total && schedule?.rows?.length ? (
        <div className="mt-3 rounded border border-[rgb(var(--c-border))] p-3 text-sm">
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 md:grid-cols-4">
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">{t('stockUi.assetSchedule.costAt', { day: to })}</span>
              <span className="font-medium text-[rgb(var(--c-text))]">
                {figure(total.closing_cost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">{t('uiLabel.Depreciation')}</span>
              <span className="font-medium text-[rgb(var(--c-text))]">
                {figure(total.closing_dep)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">{t('stockUi.assetSchedule.chargedThisYear')}</span>
              <span className="font-medium text-[rgb(var(--c-text))]">{figure(total.charge)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold text-[rgb(var(--c-text))]">{t('stockUi.assetSchedule.wdv')}</span>
              <span className="font-semibold text-[rgb(var(--c-text))]">
                {figure(total.closing_wdv)}
              </span>
            </div>
          </div>

          {/* The two subtractions a reader checks first, written out so nobody
              has to do them on the corner of the page. */}
          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {figure(total.opening_cost)} + {figure(total.additions)} − {figure(total.disposals_cost)} ={' '}
            {figure(total.closing_cost)} · {figure(total.opening_dep)} + {figure(total.charge)} −{' '}
            {figure(total.disposals_dep)} = {figure(total.closing_dep)}
          </p>
        </div>
      ) : null}

      {schedule?.rows?.length ? (
        <AssetSchedulePrint
          ref={printRef}
          branchName={branchName}
          yearStart={schedule.year_start}
          yearEnd={schedule.year_ending}
          rows={schedule.rows}
          total={schedule.total}
          charged={Boolean(schedule.charged)}
        />
      ) : null}
    </div>
  );
};

export default AssetScheduleTab;
