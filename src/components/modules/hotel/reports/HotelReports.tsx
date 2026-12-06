import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { FiPrinter } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import { TAB_BAR, tabPill } from '../../../utils/others/RouteTabs';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputDatePicker from '../../../utils/fields/DatePicker';
import SearchInput from '../../../utils/fields/SearchInput';
import Table from '../../../utils/others/Table';
import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';

import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { userCurrentBranch } from '../../branch/branchSlice';
import { money, useDebounced, localDate } from '../setupHelpers';
// The string form. formatDate returns JSX, which is right inside markup but
// wrong anywhere a string is wanted -- and every use here is inside a cell that
// also holds other text.
import { formatDayMonthYear } from '../../../utils/utils-functions/formatDate';
import {
  amenityRead,
  clearReports,
  collectionRead,
  performanceRead,
  registerRead,
  vatSummaryRead,
} from './reportSlice';
import RegisterPrint from './RegisterPrint';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

/**
 * Reading the property back -- who was here, and what came in.
 *
 * Two reports on one screen, because they are asked in the same breath at the
 * same moment of the morning and two screens would be two places to pick a
 * branch and a date.
 *
 * ⚠️ THE REGISTER SAYS WHO SLEPT HERE, NOT WHO BOOKED TO, and that is the whole
 * point of it. Check-out DELETES the nights a guest did not sleep, so a stay
 * booked to the 18th and left on the 16th holds no night on the 17th. The
 * server reads the nights; nothing on this screen re-derives it from the
 * booking's dates, and nothing should.
 *
 * It is also the paper a police officer may ask for, which is why it prints and
 * why the printed copy carries the NIDs.
 *
 * ⚠️ THE COLLECTION REPORT IS NETTED. A refund is stored positive -- the
 * direction lives in the purpose -- so the server signs every row once and
 * every total here reads that sign rather than the amount. A screen that added
 * the amounts up would tell somebody the drawer holds more than it does.
 *
 * ⚠️ PERFORMANCE IS NOT THE CALENDAR'S THREE FIGURES, and the difference is
 * stated on the tab rather than left to be discovered. The calendar answers the
 * DESK -- per bed, with holds counted as occupied, because a held bed cannot be
 * sold to anybody else tonight. This answers the OWNER -- per room, which is
 * what ADR means everywhere in the trade, and holds excluded, because a
 * telephone call that expires overnight is not a month's takings. Two screens
 * saying "Occupancy" and meaning different things is the one thing that would
 * make both useless, so both say which they are.
 *
 * ⚠️ AND THE TAB ONLY EXISTS ON A PROPERTY THAT LETS ROOMS. Occupancy of a
 * construction firm is not a small number, it is not a question -- and every
 * figure would read nought, which is indistinguishable from a bad month.
 */

const MODES = [
  { id: 'in_house', name: 'In the building' },
  { id: 'arrivals', name: 'Arriving' },
  { id: 'departures', name: 'Leaving' },
];

const METHODS = [
  { id: '', name: 'Every method' },
  { id: 'cash', name: 'Cash' },
  { id: 'bank', name: 'Bank' },
  { id: 'card', name: 'Card' },
  { id: 'mobile', name: 'Mobile' },
  { id: 'adjustment', name: 'Adjustment' },
];

const asText = (date: Date | null) => {
  if (!date) return '';

  // Local parts, never toISOString(): a night is a calendar date at the desk,
  // and going through UTC moves it a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const today = () => asText(new Date());

/** The first of this month — where a performance question starts by default. */
const monthStart = () => {
  const now = new Date();
  return asText(new Date(now.getFullYear(), now.getMonth(), 1));
};

/** One figure with its name under it — the row of counts at the top. */
const Count = ({ label, value, tone }: { label: string; value: number; tone?: string }) => (
  <div className="rounded border border-[rgb(var(--c-border))] px-3 py-2 text-center">
    <div className={`text-lg font-semibold ${tone ?? 'text-black dark:text-white'}`}>{value}</div>
    <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
  </div>
);

/**
 * A headline figure, with the division that produced it written underneath.
 *
 * ⚠️ The sum is on the tile deliberately. These three are quoted at meetings by
 * people who did not run the report, and "62.5% — 30 of 48 room-nights" can be
 * argued with, where a bare 62.5% can only be believed or disbelieved.
 */
const Figure = ({
  label,
  value,
  working,
  lead,
  hint,
}: {
  label: string;
  value: string;
  working?: string;
  lead?: boolean;
  /** What the label is short for, on hover. ADR and RevPAR are initials and
      the tile has no room to spell them out. */
  hint?: string;
}) => (
  <div
    className={`rounded border px-3 py-2 ${
      lead
        ? 'border-primary bg-primary/5 dark:border-secondary dark:bg-secondary/10'
        : 'border-[rgb(var(--c-border))]'
    }`}
  >
    <div
      className={`text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 ${
        hint ? 'cursor-help decoration-dotted underline-offset-2 hover:underline' : ''
      }`}
      title={hint}
    >
      {label}
    </div>
    <div
      className={`text-xl font-semibold ${
        lead ? 'text-primary dark:text-secondary' : 'text-black dark:text-white'
      }`}
    >
      {value}
    </div>
    {working ? (
      <div className="mt-0.5 text-[0.7rem] leading-tight text-gray-500 dark:text-gray-400">
        {working}
      </div>
    ) : null}
  </div>
);

const HotelReports = () => {
  const dispatch = useDispatch<any>();

  const register = useSelector((state: any) => state.hotelReport.register);
  const collection = useSelector((state: any) => state.hotelReport.collection);
  const performance = useSelector((state: any) => state.hotelReport.performance);
  const amenity = useSelector((state: any) => state.hotelReport.amenity);
  const vatSummary = useSelector((state: any) => state.hotelReport.vatSummary);
  // Each report's own refusal -- see `errors` in reportSlice.
  const reportErrors = useSelector((state: any) => state.hotelReport.errors ?? {});
  const loading = useSelector((state: any) => state.hotelReport.loading);
  const branchDdl = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings?.data);
  const currentBranch = useSelector((state: any) => state.branchList?.currentBranch);

  /**
   * ⚠️ Read off `is_lodging`, which the server works out from the business
   * type's NAME — never off `business_type_id`. The ids are auto-increment and
   * seeded per install, so "Hotel / Motel" is 10 in one tenant's database and
   * could be 9 in another's; a number written here would hide the tab from a
   * hotel somewhere. This is the same reasoning that kept the sidebar's Hotel
   * menu off a business-type check in the first place.
   */
  const isLodging = currentBranch?.is_lodging === true;

  const [tab, setTab] = useState<'register' | 'collection' | 'performance' | 'amenity' | 'vat'>(
    'register',
  );
  const [branchId, setBranchId] = useState<string>('');

  const [date, setDate] = useState(today());
  const [mode, setMode] = useState('in_house');
  const [search, setSearch] = useState('');

  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [method, setMethod] = useState('');

  // Its own pair of dates rather than the collection tab's. That one opens on
  // today, which is the right question for a drawer and a useless one for
  // occupancy: a single night's ADR is one booking's rate.
  const [runFrom, setRunFrom] = useState(monthStart());
  const [runTo, setRunTo] = useState(today());

  const term = useDebounced(search, 400);

  const printRef = useRef<HTMLDivElement>(null);
  const printRegister = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Guest Register ${date}`,
  });

  useEffect(() => {
    dispatch(getDdlProtectedBranch());

    // The business type, for the Performance tab. Asked for only when it is
    // not already in the store — every other screen that needs it does the
    // same, and a report should not be the reason a lookup is refetched.
    if (currentBranch?.is_lodging === undefined) dispatch(userCurrentBranch());

    return () => {
      dispatch(clearReports());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  useEffect(() => {
    if (!branchId && settings?.branch?.id) setBranchId(String(settings.branch.id));
  }, [settings?.branch?.id, branchId]);

  const loadRegister = useCallback(() => {
    if (!branchId) return;
    dispatch(registerRead({ date, mode, branch_id: branchId, q: term || undefined }));
  }, [dispatch, date, mode, branchId, term]);

  const loadCollection = useCallback(() => {
    if (!branchId) return;
    dispatch(collectionRead({ from, to, branch_id: branchId, method: method || undefined }));
  }, [dispatch, from, to, branchId, method]);

  // ⚠️ Read again on every change rather than filtered on screen. The server
  // works out who was in a bed on a given night from the nights table, and no
  // filter over yesterday's answer can produce today's.
  useEffect(() => {
    if (tab === 'register') loadRegister();
  }, [tab, loadRegister]);

  useEffect(() => {
    if (tab === 'collection') loadCollection();
  }, [tab, loadCollection]);

  const loadPerformance = useCallback(() => {
    if (!branchId) return;
    dispatch(performanceRead({ from: runFrom, to: runTo, branch_id: branchId }));
  }, [dispatch, runFrom, runTo, branchId]);

  useEffect(() => {
    if (tab === 'performance') loadPerformance();
  }, [tab, loadPerformance]);

  // The same pair of dates as the performance tab, deliberately. Both ask about
  // a stretch of nights rather than about a day, and a second pair to keep in
  // step would be two answers to "which month am I looking at".
  const loadAmenity = useCallback(() => {
    if (!branchId) return;
    dispatch(amenityRead({ from: runFrom, to: runTo, branch_id: branchId }));
  }, [dispatch, runFrom, runTo, branchId]);

  useEffect(() => {
    if (tab === 'amenity') loadAmenity();
  }, [tab, loadAmenity]);

  /**
   * The VAT return's own question — same pair of dates as performance and
   * amenity, because all three ask about a stretch of days rather than one
   * night, and both ends are included.
   */
  const loadVatSummary = useCallback(() => {
    if (!branchId) return;
    dispatch(vatSummaryRead({ from: runFrom, to: runTo, branch_id: branchId }));
  }, [dispatch, runFrom, runTo, branchId]);

  useEffect(() => {
    if (tab === 'vat') loadVatSummary();
  }, [tab, loadVatSummary]);

  /**
   * A tab that stops being allowed cannot stay open.
   *
   * Switching to a property that does not let rooms leaves the reader looking
   * at the last hotel's occupancy under this branch's name — which is the one
   * mistake a figure people quote must not make.
   */
  useEffect(() => {
    if (tab === 'performance' && currentBranch?.is_lodging === false) setTab('register');
  }, [tab, currentBranch?.is_lodging]);

  const registerColumns = useMemo(
    () => [
      { key: 'serial_no', header: '#', headerClass: 'w-12 text-center', cellClass: 'text-center' },
      {
        key: 'name',
        header: 'Guest',
        render: (row: any) => (
          <div>
            <div className="text-black dark:text-white">
              {row.name}
              {row.is_primary ? (
                <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">(main)</span>
              ) : null}
            </div>
            {/* ⚠️ Said on the row, not left to be assumed. A register that
                printed the person who telephoned as the person who slept there
                would be wrong about the one fact it exists to record. */}
            {!row.named ? (
              <div className="text-xs text-amber-700 dark:text-amber-300">
                nobody named yet — this is the booker
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: 'room',
        header: 'Room',
        render: (row: any) => row.room || <span className="text-gray-400">—</span>,
      },
      {
        key: 'mobile',
        header: 'Mobile',
        render: (row: any) => row.mobile || <span className="text-gray-400">—</span>,
      },
      {
        key: 'national_id',
        header: 'NID',
        render: (row: any) => row.national_id || <span className="text-gray-400">—</span>,
      },
      {
        key: 'check_in_date',
        header: 'Stay',
        render: (row: any) => (
          <span className="whitespace-nowrap text-xs">
            {formatDayMonthYear(row.check_in_date)} → {formatDayMonthYear(row.check_out_date)}
          </span>
        ),
      },
      { key: 'booking_no', header: 'Booking' },
    ],
    [],
  );

  const collectionColumns = useMemo(
    () => [
      { key: 'serial_no', header: '#', headerClass: 'w-12 text-center', cellClass: 'text-center' },
      { key: 'payment_no', header: 'Receipt' },
      {
        key: 'payment_date',
        header: 'Date',
        render: (row: any) => formatDayMonthYear(row.payment_date),
      },
      {
        key: 'booking_no',
        header: 'Booking',
        render: (row: any) => (
          <div>
            <div className="text-black dark:text-white">{row.booking_no}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{row.booker_name}</div>
          </div>
        ),
      },
      { key: 'purpose', header: 'For' },
      { key: 'method', header: 'How' },
      {
        key: 'account',
        header: 'Account',
        render: (row: any) =>
          row.account || <span className="text-amber-700 dark:text-amber-300">not recorded</span>,
      },
      {
        key: 'signed',
        header: 'Amount',
        headerClass: 'text-right',
        cellClass: 'text-right font-medium',
        // The sign comes from the server, worked out once, so this screen and
        // the ledger cannot disagree about which way a refund went.
        render: (row: any) => (
          <span className={row.signed < 0 ? 'text-danger dark:text-red-400' : ''}>
            {row.signed < 0 ? '− ' : ''}
            {money(Math.abs(row.signed))}
          </span>
        ),
      },
      {
        key: 'vr_no',
        header: 'Voucher',
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) =>
          row.vr_no ? (
            <span className="whitespace-nowrap font-mono text-xs">{row.vr_no}</span>
          ) : (
            <span className="whitespace-nowrap rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[0.65rem] font-semibold text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/20 dark:text-amber-50">
              not posted
            </span>
          ),
      },
    ],
    [],
  );

  /**
   * Occupancy as a bar as well as a number.
   *
   * A column of percentages down a month is thirty numbers nobody compares.
   * The same column with a bar behind it is a shape, and the shape is the
   * question — which nights were empty.
   */
  const OccupancyCell = ({ value }: { value: number }) => (
    <div className="flex items-center justify-end gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded bg-gray-200 dark:bg-gray-700">
        <div
          className="h-full rounded bg-primary dark:bg-secondary"
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <span className="w-14 text-right tabular-nums">{value.toFixed(2)}%</span>
    </div>
  );

  const dailyColumns = useMemo(
    () => [
      {
        key: 'date',
        header: 'Night',
        render: (row: any) => (
          <span className="whitespace-nowrap">{formatDayMonthYear(row.date)}</span>
        ),
      },
      {
        key: 'sold',
        header: 'Rooms sold',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        // "3 / 44 (1 free)" -- the free room is in the 3 and not in the money.
        render: (row: any) =>
          `${row.sold} / ${row.room_nights_available}${row.comp ? ` (${row.comp} free)` : ''}`,
      },
      {
        key: 'occupancy',
        header: 'Occupancy',
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => <OccupancyCell value={Number(row.occupancy)} />,
      },
      {
        key: 'revenue',
        header: 'Room revenue',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => row.revenue ? thousandSeparator(row.revenue) : <span className="text-gray-400">—</span>,
      },
      {
        key: 'adr',
        header: 'ADR',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        // Nought rooms sold has no average rate, and printing 0.00 would put a
        // night with no guests in the same column as a night given away free.
        render: (row: any) =>
          row.sold ? thousandSeparator(row.adr) : <span className="text-gray-400">—</span>,
      },
      {
        key: 'revpar',
        header: 'RevPAR',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => row.revpar ? money(row.revpar) : <span className="text-gray-400">—</span>,
      },
    ],
    [],
  );

  const roomTypeColumns = useMemo(
    () => [
      { key: 'name', header: 'Room type' },
      {
        key: 'rooms',
        header: 'Rooms',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
      },
      {
        key: 'sold',
        header: 'Room-nights sold',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) =>
          `${row.sold} / ${row.room_nights_available}${row.comp ? ` (${row.comp} free)` : ''}`,
      },
      {
        key: 'occupancy',
        header: 'Occupancy',
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => <OccupancyCell value={Number(row.occupancy)} />,
      },
      {
        key: 'revenue',
        header: 'Room revenue',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => row.revenue ? thousandSeparator(row.revenue) : <span className="text-gray-400">—</span>,
      },
      {
        key: 'adr',
        header: 'ADR',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) =>
          row.sold ? thousandSeparator(row.adr) : <span className="text-gray-400">—</span>,
      },
      {
        key: 'revpar',
        header: 'RevPAR',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => row.revpar?  money(row.revpar) : <span className="text-gray-400">—</span>,
      },
    ],
    [],
  );

  /**
   * The VAT return, one row per rate recorded on the bills of the period.
   *
   * The rate is shown exactly as it was frozen onto the line (7.5% stays
   * 7.5%), and the grand total is what the person paying VAT has to account
   * for — so it is also drawn in the table's own footer, not only on a tile.
   */
  const vatColumns = useMemo(
    () => [
      {
        key: 'rate',
        header: 'VAT Rate',
        render: (row: any) => `${Number(row.rate)}%`,
      },
      {
        key: 'vat',
        header: 'VAT Collected',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => money(row.vat),
      },
    ],
    [],
  );

  /**
   * Expected against issued, one row per product.
   *
   * ⚠️ Sorted by the SIZE of the gap, server-side, so the line worth looking at
   * is the first one. A table sorted by name buries a soap variance of +400
   * under an alphabet.
   */
  const varianceColumns = useMemo(
    () => [
      { key: 'item_name', header: 'Item' },
      {
        key: 'basis',
        header: 'Counted',
        render: (row: any) => (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {row.basis === 'guest' ? 'per guest' : row.basis === 'room' ? 'per room' : row.basis}
          </span>
        ),
      },
      {
        key: 'expected',
        header: 'Expected',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => `${Number(row.expected)} ${row.unit_name ?? ''}`,
      },
      {
        key: 'issued',
        header: 'Issued',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => `${Number(row.issued)} ${row.unit_name ?? ''}`,
      },
      {
        key: 'variance',
        header: 'Gap',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        /**
         * ⚠️ Coloured, but neither colour means "wrong". Over is amber because
         * it is the one worth asking about; under is plain, because a batch
         * that has not gone out yet looks exactly like it.
         */
        render: (row: any) => (
          <span
            className={
              Number(row.variance) > 0
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-black dark:text-white'
            }
          >
            {Number(row.variance) > 0 ? '+' : ''}
            {Number(row.variance)}
            {row.variance_pct === null ? null : (
              <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">
                ({Number(row.variance) > 0 ? '+' : ''}
                {row.variance_pct}%)
              </span>
            )}
          </span>
        ),
      },
    ],
    [],
  );

  /** What each tagged event cost the store. */
  const eventColumns = useMemo(
    () => [
      { key: 'booking_no', header: 'Booking' },
      {
        key: 'booker_name',
        header: 'In the name of',
        render: (row: any) => row.booker_name || <span className="text-gray-400">—</span>,
      },
      {
        key: 'date',
        header: 'From',
        render: (row: any) => (row.date ? formatDayMonthYear(row.date) : '—'),
      },
      {
        key: 'issues',
        header: 'Issues',
        headerClass: 'text-center',
        cellClass: 'text-center',
      },
      {
        key: 'value',
        header: 'Material cost',
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => money(row.value),
      },
    ],
    [],
  );

  const counts = register?.counts;
  const totals = collection?.totals;
  const run = performance?.totals;

  return (
    <div>
      <HelmetTitle title="Hotel Reports" />

      <div className={TAB_BAR}>
        <button
          type="button"
          onClick={() => setTab('register')}
          className={tabPill(tab === 'register')}
        >
          <span className="grid">
            <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Guest register</span>
            <span className="col-start-1 row-start-1 text-center">Guest register</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('collection')}
          className={tabPill(tab === 'collection')}
        >
          <span className="grid">
            <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Collection</span>
            <span className="col-start-1 row-start-1 text-center">Collection</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('vat')}
          className={tabPill(tab === 'vat')}
        >
          <span className="grid">
            <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">VAT by rate</span>
            <span className="col-start-1 row-start-1 text-center">VAT by rate</span>
          </span>
        </button>

        {/* Only on a property that lets rooms. The server refuses the figures
            for anything else anyway — this is so nobody is invited to ask. */}
        {isLodging ? (
          <button
            type="button"
            onClick={() => setTab('performance')}
            className={tabPill(tab === 'performance')}
          >
            <span className="grid">
              <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Performance</span>
              <span className="col-start-1 row-start-1 text-center">Performance</span>
            </span>
          </button>
        ) : null}

        {/* ⚠️ NOT behind isLodging, unlike Performance. A community centre with
            no rooms still issues kitchen material for its events, and the
            tagging half of this report is the only place that can be read. */}
        <button
          type="button"
          onClick={() => setTab('amenity')}
          className={tabPill(tab === 'amenity')}
        >
          <span className="grid">
            <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">Amenity &amp; issues</span>
            <span className="col-start-1 row-start-1 text-center">Amenity &amp; issues</span>
          </span>
        </button>
      </div>

      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="mt-1 mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Property
          </span>
          <BranchDropdown
            id="hotel_report_branch"
            name="branch_id"
            branchDdl={branchDdl?.protectedData?.data ?? []}
            value={branchId}
            onChange={(event: any) => setBranchId(event.target.value)}
          />
        </div>

        {tab === 'performance' || tab === 'amenity' || tab === 'vat' ? (
          <>
            <InputDatePicker
              id="performance_from"
              name="run_from"
              label="From"
              selectedDate={localDate(runFrom)}
              setSelectedDate={(d: Date | null) => setRunFrom(asText(d))}
              setCurrentDate={(d: Date | null) => setRunFrom(asText(d))}
              className="w-full"
            />
            <InputDatePicker
              id="performance_to"
              name="run_to"
              label="To"
              selectedDate={localDate(runTo)}
              setSelectedDate={(d: Date | null) => setRunTo(asText(d))}
              setCurrentDate={(d: Date | null) => setRunTo(asText(d))}
              className="w-full"
            />
          </>
        ) : tab === 'register' ? (
          <>
            <InputDatePicker
              id="register_date"
              name="date"
              label="Night of"
              selectedDate={localDate(date)}
              setSelectedDate={(d: Date | null) => setDate(asText(d))}
              setCurrentDate={(d: Date | null) => setDate(asText(d))}
              className="w-full"
            />
            <DropdownCommon
              id="register_mode"
              name="mode"
              label="Showing"
              data={MODES}
              value={mode}
              onChange={(event: any) => setMode(event.target.value)}
            />
            <div>
              <span className="mt-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Find
              </span>
              {/* Name, mobile, NID or room — the four things somebody standing
                  at the counter is holding when they ask. */}
              <SearchInput search={search} setSearchValue={setSearch} className="w-full" />
            </div>
          </>
        ) : (
          <>
            <InputDatePicker
              id="collection_from"
              name="from"
              label="From"
              selectedDate={localDate(from)}
              setSelectedDate={(d: Date | null) => setFrom(asText(d))}
              setCurrentDate={(d: Date | null) => setFrom(asText(d))}
              className="w-full"
            />
            <InputDatePicker
              id="collection_to"
              name="to"
              label="To"
              selectedDate={localDate(to)}
              setSelectedDate={(d: Date | null) => setTo(asText(d))}
              setCurrentDate={(d: Date | null) => setTo(asText(d))}
              className="w-full"
            />
            <DropdownCommon
              id="collection_method"
              name="method"
              label="Method"
              data={METHODS}
              value={method}
              onChange={(event: any) => setMethod(event.target.value)}
            />
          </>
        )}
      </div>

      {loading && !register && !collection && !performance && !amenity && !vatSummary ? <Loader /> : null}

      {tab === 'amenity' ? (
        <>
          {!amenity && reportErrors.amenity ? (
            <p className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              {reportErrors.amenity}
            </p>
          ) : null}

          {amenity ? (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                <Figure
                  label="Room-nights"
                  value={String(amenity.coverage?.room_nights ?? 0)}
                  working={`${amenity.coverage?.guest_nights ?? 0} guest-nights, over ${amenity.days} night(s)`}
                />
                <Figure
                  label="Kits"
                  value={String(amenity.coverage?.kits ?? 0)}
                  working="room types with a standard"
                />
                <Figure
                  label="Issued this range"
                  value={money(amenity.issues?.value)}
                  working={`${amenity.issues?.count ?? 0} issue(s), at the average price paid`}
                />
                {/* ⚠️ The lead figure of this half, and §6.7 made it a condition
                    of building the column at all. A per-event food cost read off
                    a half-tagged month is every event looking cheaper than it
                    was, with nothing on the figure itself to show it. */}
                <Figure
                  label="Tagged to an event"
                  value={`${amenity.issues?.tagged_pct ?? 0}%`}
                  working={`${money(amenity.issues?.tagged_value)} of ${money(
                    amenity.issues?.value,
                  )}`}
                  lead
                />
              </div>

              {amenity.caveats?.length ? (
                <div className="mb-3 space-y-1">
                  {amenity.caveats.map((line: string) => (
                    <p
                      key={line}
                      className="rounded border border-amber-400 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50"
                    >
                      {line}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="mb-2 text-sm font-semibold text-black dark:text-white">
                Expected against issued
              </div>
              <Table
                columns={varianceColumns}
                data={amenity.rows ?? []}
                noDataMessage="No kits are set up for this property yet — there is nothing to measure the issues against. Hotel Setup → Amenity Kits."
                className="mb-3"
              />

              <p className="mb-6 rounded border border-[rgb(var(--c-border))] bg-gray-50 p-2.5 text-xs leading-snug text-gray-600 dark:bg-meta-4/40 dark:text-gray-300">
                {/* ⚠️ Every sentence here is something somebody would otherwise
                    read backwards off the table above. */}
                Expected is <strong>per night</strong>: per-room lines once for each room-night,
                per-guest lines for every person in the room that night — from the guest register
                where the desk has filled it in, and from the beds held where it has not. Issued is
                every Amenity Issue of those items from this property in the range, whoever it
                went to. Amenities are issued in <strong>batches</strong>, so a month issued on the
                1st reads over on the 1st and under afterwards — only the range as a whole means
                anything. An item on no kit is not counted here at all.
              </p>

              <div className="mb-2 text-sm font-semibold text-black dark:text-white">
                What each event ate
              </div>
              <Table
                columns={eventColumns}
                data={amenity.issues?.by_booking ?? []}
                noDataMessage="No issue in this range names a booking. Nothing is wrong — staff meals and general use have none — but per-event cost cannot be worked out for the ones that do."
              />

              <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                {amenity.issues?.note}
              </p>
            </>
          ) : null}
        </>
      ) : tab === 'performance' ? (
        <>
          {/* The server's refusal, shown rather than swallowed. It says WHY —
              usually that this property does not let rooms by the night. */}
          {!performance && reportErrors.performance ? (
            <p className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              {reportErrors.performance}
            </p>
          ) : null}

          {run ? (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                <Figure
                  label="Occupancy"
                  value={`${run.occupancy}%`}
                  working={`${run.room_nights_sold} of ${run.room_nights_available} room-nights`}
                />
                <Figure
                  label="ADR"
                  hint="Average Daily Rate — room revenue divided by the room-nights actually sold"
                  value={money(run.adr)}
                  working="per room-night SOLD"
                />
                {/* ⚠️ The lead figure, and deliberately so. Occupancy can be
                    bought with discounts and ADR can be had by selling three
                    rooms at a high rate. RevPAR is the only one of the three
                    that both of those show up in. */}
                <Figure
                  label="RevPAR"
                  hint="Revenue Per Available Room — room revenue divided by every room-night the property had, sold or not"
                  value={money(run.revpar)}
                  working="per room the property HAS"
                  lead
                />
                <Figure
                  label="Room revenue"
                  value={money(run.revenue)}
                  working={`${performance.rooms} rooms over ${performance.days} nights`}
                />
              </div>

              <div className="mb-3 flex flex-wrap gap-4 text-xs text-gray-600 dark:text-gray-300">
                {/* The dormitory's own answer, kept small. On a property let by
                    the bed the room figure understates how full the building
                    was: one guest in a four-bed room is a full room and a
                    quarter of the beds, and both are true at once (§2.5). */}
                <span>
                  <strong className="text-black dark:text-white">Beds:</strong>{' '}
                  {run.bed_nights_sold} of {run.bed_nights_available} bed-nights ({run.bed_occupancy}
                  %)
                </span>

                {run.held_room_nights ? (
                  <span className="text-amber-700 dark:text-amber-300">
                    <strong>{run.held_room_nights} room-nights are on hold</strong> and are not in
                    any figure above — a hold is a telephone call that expires on its own.
                  </span>
                ) : null}

                {/* Rooms given for nothing: in the occupancy, out of the money.
                    Said in words because it is the figure a meeting argues
                    about -- "why is ADR down" is answered by this line. */}
                {run.free_room_nights ? (
                  <span>
                    <strong className="text-black dark:text-white">
                      {run.free_room_nights} room-nights complimentary or house use
                    </strong>{' '}
                    — counted in occupancy, left out of ADR and RevPAR.
                  </span>
                ) : null}

                {/* The guests who never came. Their nights were released, so
                    nothing above can see them; this is the only line that
                    says what the empty rooms cost. */}
                {run.no_shows ? (
                  <span className="text-orange-700 dark:text-orange-300">
                    <strong>
                      {run.no_shows} no-show{run.no_shows === 1 ? '' : 's'}
                    </strong>{' '}
                    — {run.no_show_room_nights} room-night
                    {run.no_show_room_nights === 1 ? '' : 's'} that stood empty on a booking.
                  </span>
                ) : null}
              </div>

              <p className="mb-4 rounded border border-[rgb(var(--c-border))] bg-gray-50 p-2.5 text-xs leading-snug text-gray-600 dark:bg-meta-4/40 dark:text-gray-300">
                {/* ⚠️ Every one of these three sentences is a figure somebody
                    would otherwise argue about in a meeting, so they are said
                    on the report rather than left in the code. */}
                Rooms only — halls and community centres are let by the sitting, not the night, and
                counting them would push occupancy past 100%. Confirmed, checked-in and checked-out
                stays count; holds and no-shows do not. Rent is the <strong>full tariff</strong>: a
                room let at 6,000 with 600 off is a 6,000 room and a 600 discount, so a discount
                lowers the takings and never the ADR. A complimentary or house-use room is occupied
                and earns nothing, so it is in occupancy and out of ADR and RevPAR. Measured against
                the {performance.rooms} rooms this property has <strong>today</strong> — a floor
                opened last week makes last month read low.
              </p>

              <div className="mb-2 text-sm font-semibold text-black dark:text-white">
                By room type
              </div>
              <Table
                columns={roomTypeColumns}
                data={performance?.by_room_type ?? []}
                noDataMessage="No rooms set up for this property."
                className="mb-6"
              />

              <div className="mb-2 text-sm font-semibold text-black dark:text-white">
                Night by night
              </div>
              <Table
                columns={dailyColumns}
                data={performance?.daily ?? []}
                noDataMessage="No nights in that range."
              />
            </>
          ) : null}
        </>
      ) : tab === 'vat' ? (
        <>
          {!vatSummary && reportErrors.vatSummary ? (
            <p className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              {reportErrors.vatSummary}
            </p>
          ) : null}

          {vatSummary ? (
            <>
              <div className="mb-3 grid grid-cols-1 gap-2 sm:max-w-xs">
                <div className="rounded border border-primary px-3 py-2 text-center dark:border-secondary">
                  <div className="text-lg font-semibold text-primary dark:text-secondary">
                    {money(vatSummary.totals?.vat)}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    VAT collected · {vatSummary.totals?.rates ?? 0} rate
                    {(vatSummary.totals?.rates ?? 0) === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              <Table
                columns={vatColumns}
                data={vatSummary.rows ?? []}
                footerRows={[
                  [
                    { label: 'Grand Total', className: 'text-right' },
                    {
                      label: money(vatSummary.totals?.vat),
                      className: 'text-right tabular-nums',
                    },
                  ],
                ]}
                noDataMessage="No VAT was charged in that range."
              />

              <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                {vatSummary.note}
              </p>
            </>
          ) : null}
        </>
      ) : tab === 'register' ? (
        <>
          {counts ? (
            <div className="mb-3 grid grid-cols-3 gap-2 sm:max-w-md">
              <Count label="In the building" value={counts.in_house} />
              <Count label="Arriving" value={counts.arrivals} />
              <Count label="Leaving" value={counts.departures} />
            </div>
          ) : null}

          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
     
            <ButtonLoading
              onClick={() => {
                if (!register?.rows?.length) {
                  toast.error('Nothing to print.');
                  return;
                }
                printRegister();
              }}
              label="Print"
              icon={<FiPrinter size={16} />}
              disabled={!register?.rows?.length}
            />
          </div>

          {/* ⚠️ A read that FAILED is not an empty list. Without this the
              table below says nobody is here, which is an answer. */}
          {reportErrors.register ? (
            <p className="mb-2 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              {reportErrors.register}
            </p>
          ) : null}

          <Table
            columns={registerColumns}
            data={register?.rows ?? []}
            noDataMessage={reportErrors.register ? 'Could not read the register.' : 'Nobody on this list for that night.'}
          />

          <div className="hidden">
            <RegisterPrint
              ref={printRef}
              rows={register?.rows ?? []}
              date={register?.date ?? date}
              mode={register?.mode ?? mode}
              branch={register?.branch}
            />
          </div>
        </>
      ) : (
        <>
          {totals ? (
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:max-w-2xl">
              <Count label="Receipts" value={totals.count} />
              <div className="rounded border border-[rgb(var(--c-border))] px-3 py-2 text-center">
                <div className="text-lg font-semibold text-black dark:text-white">
                  {money(totals.received)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Taken</div>
              </div>
              <div className="rounded border border-[rgb(var(--c-border))] px-3 py-2 text-center">
                <div className="text-lg font-semibold text-danger dark:text-red-400">
                  {money(totals.refunded)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Given back</div>
              </div>
              {/* ⚠️ The one figure that should match the drawer. */}
              <div className="rounded border border-primary px-3 py-2 text-center dark:border-secondary">
                <div className="text-lg font-semibold text-primary dark:text-secondary">
                  {money(totals.net)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">In hand</div>
              </div>
            </div>
          ) : null}

          {collection?.unposted ? (
            <p className="mb-3 rounded border border-amber-400 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              <strong>
                {collection.unposted} {collection.unposted === 1 ? 'receipt is' : 'receipts are'} not
                in the ledger.
              </strong>{' '}
              Money written down before the vouchers were wired up keeps its blank. Everything taken
              since raises its voucher as it is saved, so this number should not grow.
            </p>
          ) : null}

          {totals?.by_method?.length ? (
            <div className="mb-3 flex flex-wrap gap-4 text-xs">
              <div>
                <div className="mb-1 font-semibold text-black dark:text-white">By method</div>
                {totals.by_method.map((item: any) => (
                  <div key={item.name} className="text-gray-600 dark:text-gray-300">
                    {item.name}: {money(item.amount)}
                  </div>
                ))}
              </div>
              <div>
                {/* For the person reconciling the cash book rather than the
                    person counting the drawer — different question, same rows. */}
                <div className="mb-1 font-semibold text-black dark:text-white">By account</div>
                {(totals.by_account ?? []).map((item: any) => (
                  <div key={item.name} className="text-gray-600 dark:text-gray-300">
                    {item.name}: {money(item.amount)}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* ⚠️ A read that FAILED is not an empty list. Without this the
              table below says nobody is here, which is an answer. */}
          {reportErrors.collection ? (
            <p className="mb-2 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
              {reportErrors.collection}
            </p>
          ) : null}

          <Table
            columns={collectionColumns}
            data={collection?.rows ?? []}
            noDataMessage={reportErrors.collection ? 'Could not read the collection.' : 'No money taken in that range.'}
          />
        </>
      )}
    </div>
  );
};

export default HotelReports;
