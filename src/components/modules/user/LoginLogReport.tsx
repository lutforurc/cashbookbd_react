import LogoLoader from '../../../common/Loader/LogoLoader';
import React, { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../utils/utils-functions/appDate';
import { FiRefreshCcw, FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_USER_LOGIN_LOG_URL } from '../../services/apiRoutes';
import InputDatePicker from '../../utils/fields/DatePicker';
import SearchInput from '../../utils/fields/SearchInput';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Table, { Column } from '../../utils/others/Table';
import Pagination from '../../utils/utils-functions/Pagination';
import SelectOption from '../../utils/utils-functions/SelectOption';
import { Select } from '../../utils/fields/FormControls';
import { FIELD_SELECT } from '../../../theme/fieldStyles';

const dateTime = (value?: string | null) =>
  value ? dayjs(value).format(`${appDayjsFormat()} hh:mm A`) : '';

/**
 * How long a session lasted, in words rather than in minutes -- "7h 25m" is
 * read at a glance where 445 has to be worked out.
 *
 * A session never signed out of has no length. It says so, rather than counting
 * up to now as though the user were still at their desk.
 */
const duration = (minutes?: number | null) => {
  if (minutes === null || minutes === undefined) return null;
  // The API sends fractional minutes; two decimals at most, no trailing zeros.
  const round = (value: number) => Number(value.toFixed(2));

  if (minutes < 60) return `${round(minutes)}m`;

  const hours = Math.floor(minutes / 60);
  const rest = round(minutes % 60);

  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

const LoginLogReport: React.FC = () => {
  const { t } = useTranslation();
  const mobileFormat = useMobileFormat();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState<Date | null>(null);
  const [dateTo, setDateTo] = useState<Date | null>(null);
  // Empty is both: the report opens on everything that happened, and a reader
  // looking for trouble narrows it to the refusals.
  const [result, setResult] = useState('');
  // A request that failed is not the same as a period with no logins, and the
  // table must not read as the second when it was the first.
  const [loadError, setLoadError] = useState('');

  const loadData = async (override?: Record<string, any>) => {
    const params = {
      page,
      per_page: perPage,
      search: search.trim() || undefined,
      date_from: dateFrom ? dayjs(dateFrom).format('YYYY-MM-DD') : undefined,
      date_to: dateTo ? dayjs(dateTo).format('YYYY-MM-DD') : undefined,
      result: result || undefined,
      ...(override ?? {}),
    };

    setLoading(true);
    setLoadError('');
    try {
      const response = await httpService.get(API_USER_LOGIN_LOG_URL, { params });
      const paginated = response?.data?.data?.data ?? {};

      setRows(paginated?.data ?? []);
      setTotal(paginated?.total ?? 0);
      setTotalPages(Math.ceil((paginated?.total ?? 0) / perPage));
    } catch (error: any) {
      // 404 here means the API is serving cached routes and has not picked the
      // endpoint up; saying so beats an empty table that blames the period.
      const status = error?.response?.status;
      const message =
        status === 404
          ? t('adminUi.loginLog.endpointMissing')
          : error?.response?.data?.message || t('adminUi.loginLog.loadFailed');

      setLoadError(message);
      toast.info(message);
      setRows([]);
      setTotal(0);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, perPage]);

  const handleSearch = () => {
    setPage(1);
    loadData({ page: 1 });
  };

  const handleReset = () => {
    setSearch('');
    setDateFrom(null);
    setDateTo(null);
    setResult('');
    setPage(1);
    loadData({ page: 1, search: undefined, date_from: undefined, date_to: undefined, result: undefined });
  };

  const columns: Column[] = useMemo(
    () => [
      {
        key: 'serial',
        header: t('adminUi.loginLog.slNo'),
        headerClass: 'text-center',
        cellClass: 'text-center w-20',
        render: (row: any) => row.serial,
      },
      {
        key: 'user_name',
        header: t('uiLabel.User'),
        // The table is `table-fixed`, so a column with no width only gets what
        // the others leave -- a name over an email address was cut short.
        width: 240,
        cellClass: 'text-left',
        // An attempt on a login nobody has names no user. What it CAN show is
        // what was typed, which is the whole value of the row: it says which
        // username somebody was trying.
        render: (row: any) => (
          <div>
            <div className="font-medium">{row.user_name || row.login_input || '-'}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {row.user_name
                ? row.email || formatMobile(row.phone, mobileFormat) || ''
                : row.login_input
                  ? t('adminUi.loginLog.noSuchUser')
                  : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'result',
        header: t('uiLabel.Result'),
        cellClass: 'text-left',
        render: (row: any) =>
          (row.result ?? 'success') === 'success' ? (
            <span className="text-xs text-[rgb(var(--c-text))] dark:text-emerald-400">{t('uiLabel.Signed in')}</span>
          ) : (
            <div>
              <div className="text-xs font-semibold text-red-600 dark:text-red-400">{t('uiLabel.Refused')}</div>
              {row.reason ? (
                <div className="text-xs text-gray-500 dark:text-gray-400 capitalize">{row.reason}</div>
              ) : null}
            </div>
          ),
      },
      {
        key: 'in_time',
        header: t('adminUi.loginLog.loggedIn'),
        width: 190,
        cellClass: 'text-left',
        render: (row: any) => dateTime(row.in_time),
      },
      {
        key: 'out_time',
        header: t('adminUi.loginLog.loggedOut'),
        cellClass: 'text-left',
        // Still signed in, or simply never signed out -- the log cannot tell
        // the two apart, so it claims neither.
        render: (row: any) =>
          (row.result ?? 'success') !== 'success' ? (
            // Nothing was ever opened, so there is nothing to have closed --
            // and "Not signed out" against a refused attempt reads as a session
            // still running.
            '-'
          ) : row.out_time ? (
            // Ended without a logout: the time is when the session was last
            // used, not a moment anybody pressed Logout, and it says so.
            row.out_reason && row.out_reason !== 'logout' ? (
              <div>
                <div>{dateTime(row.out_time)}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {row.out_reason === 'new login' ? t('adminUi.loginLog.lastActiveLoggedInAgain') : t('adminUi.loginLog.lastActiveDeviceRemoved')}
                </div>
              </div>
            ) : (
              dateTime(row.out_time)
            )
          ) : (
            <span className="text-xs text-[rgb(var(--c-text))] dark:text-amber-400">{t('adminUi.loginLog.notSignedOut')}</span>
          ),
      },
      {
        key: 'duration_minutes',
        header: t('adminUi.loginLog.durationCompany'),
        cellClass: 'text-left',
        // Duration on top, the company under it (owner's layout, 2026-12-07);
        // the branch rides in the hover title. Each line truncates itself --
        // the td's own `truncate` has no single line to put its ellipsis on.
        render: (row: any) => (
          <div className="min-w-0" title={[row.company, row.branch].filter(Boolean).join(' / ')}>
            <div className="truncate">{duration(row.duration_minutes) ?? '-'}</div>
            <div className="truncate text-xs text-gray-500 dark:text-gray-400">{row.company || '-'}</div>
          </div>
        ),
      },
      {
        key: 'ip_address',
        header: t('adminUi.loginLog.ipAddress'),
        // Wide enough for 255.255.255.255 after the cell's px-3 padding (130
        // was not: "103.138.164.1…"); an IPv6 address ends in an ellipsis,
        // whole on hover.
        width: 150,
        cellClass: 'text-left',
        render: (row: any) => <span title={row.ip_address || undefined}>{row.ip_address || '-'}</span>,
      },
      {
        key: 'computer_name',
        header: t('adminUi.loginLog.device'),
        width: 240,
        cellClass: 'text-left',
        render: (row: any) => <span title={row.computer_name || undefined}>{row.computer_name || '-'}</span>,
      },
    ],
    [t],
  );

  return (
    <div>
      <HelmetTitle title={t('adminUi.loginLog.title')} />

      <div className="rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-sm">
        <div className="mb-3">
          <h2 className="text-lg font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('adminUi.loginLog.title')}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('adminUi.loginLog.intro')}
          </p>
        </div>

        {/* The filter row measures ITSELF, not the screen (the `@container`).
            Keyed to the viewport it was a 6-column grid at `md` and the two
            buttons were crammed into one sixth of it -- less room than their own
            labels -- so they spilled past the panel. Then, keyed to `xl` for the
            single row, a panel 1000px wide fell back to a two-column layout that
            left Result alone in a half-width cell.
            So: one column while narrow, two while middling -- Result and Search
            paired, so the middle step is not lopsided -- four across once the
            fields fit that way with the buttons beneath them, and the single row
            (buttons beside the fields) only when the panel is wide enough for
            both. The buttons keep the width their labels need at every step, and
            only ever grow to share a row when stacked. */}
        <div className="@container">
          <div className="grid grid-cols-1 items-end gap-2 @xl:grid-cols-2 @3xl:grid-cols-4 @4xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.4fr)_auto]">
            <div>
              <label className="block text-sm">{t('uiLabel.From')}</label>
              <InputDatePicker
                onRange={(from, to) => {
                  setDateFrom(from);
                  setDateTo(to);
                }}
                className="w-full text-sm font-medium"
                selectedDate={dateFrom}
                setSelectedDate={setDateFrom}
                setCurrentDate={setDateFrom}
              />
            </div>

            <div>
              <label className="block text-sm">{t('uiLabel.To')}</label>
              <InputDatePicker
                className="w-full text-sm font-medium"
                selectedDate={dateTo}
                setSelectedDate={setDateTo}
                setCurrentDate={setDateTo}
              />
            </div>

            <div>
              <label className="block text-sm">{t('uiLabel.Result')}</label>
              <Select
                className={`${FIELD_SELECT} w-full px-2 text-sm`}
                value={result}
                onChange={(event) => setResult(event.target.value)}
              >
                <option value="">{t('uiLabel.All')}</option>
                <option value="success">{t('uiLabel.Signed in')}</option>
                <option value="failed">{t('uiLabel.Refused')}</option>
              </Select>
            </div>

            <div>
              <label className="block text-sm">{t('uiLabel.Search')}</label>
              <SearchInput
                search={search}
                setSearchValue={setSearch}
                onEnter={handleSearch}
                className="w-full text-sm"
              />
            </div>

            <div className="flex flex-wrap items-end justify-end gap-2 @xl:col-span-2 @3xl:col-span-4 @4xl:col-span-1">
              <SelectOption
                onChange={(event: any) => {
                  setPerPage(Number(event.target.value) || 20);
                  setPage(1);
                }}
                className="w-20"
              />
              <ButtonLoading
                onClick={handleSearch}
                buttonLoading={loading}
                label={t('uiLabel.Search')}
                variant="primary"
                className="flex-1 whitespace-nowrap text-sm @xl:flex-none"
                icon={<FiSearch />}
              />
              <ButtonLoading
                onClick={handleReset}
                buttonLoading={false}
                label={t('uiLabel.Reset')}
                className="flex-1 whitespace-nowrap text-sm @xl:flex-none"
                icon={<FiRefreshCcw />}
              />
            </div>
          </div>
        </div>

        {loadError ? (
          <div className="mt-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
            {loadError}
          </div>
        ) : null}

        {/* The rows stay while the next page comes, under a wash and a spinner.
            Swapping the table out for the spinner cost the reader their place
            every time they paged -- and an empty table is also how this screen
            says there is nothing to show. */}
        <div className="relative mt-2">
          <div className={loading ? 'pointer-events-none opacity-40 transition-opacity' : 'transition-opacity'}>
            <Table
              columns={columns}
              data={rows}
              className=""
              // Nine columns have a width under which they stop being readable,
              // and the table wraps itself in `overflow-x-auto` -- so on a narrow
              // panel it scrolls sideways instead of squeezing Device and IP
              // Address into a few characters each; above that it fills the panel
              // (width 100%). Set inline, because the
              // table's own `min-w-full` would otherwise win over a class.
              tableStyle={{ minWidth: 1300, width: '100%' }}
              toolbarLeft={<span className="text-sm text-gray-500 dark:text-gray-400">
              {t(total === 1 ? 'adminUi.loginLog.recordOne' : 'adminUi.loginLog.recordMany', { count: total })}
            </span>}
              noDataMessage={
                loadError ? t('adminUi.loginLog.nothingLoaded') : t('adminUi.loginLog.nothingRecorded')
              }
            />
          </div>
          {loading ? (
            <div className="absolute inset-0 flex items-start justify-center pt-10">
              <LogoLoader size={32} />
            </div>
          ) : null}
        </div>

        {totalPages > 1 ? (
          // Nine buttons and two words do not fit a phone: the row keeps its
          // shape and scrolls sideways rather than pushing off the panel.
          <div className="overflow-x-auto">
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              handlePageChange={(next: any) => setPage(next)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default LoginLogReport;
