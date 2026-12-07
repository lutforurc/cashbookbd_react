import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { toastRefusal } from '../../../utils/refusalToast';
import {
  FiArrowLeft,
  FiBriefcase,
  FiCalendar,
  FiDownload,
  FiLogOut,
  FiMove,
  FiPercent,
  FiPlus,
  FiPrinter,
  FiRepeat,
  FiTag,
  FiUpload,
  FiUser,
  FiX,
} from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputDatePicker from '../../../utils/fields/DatePicker';
import Table from '../../../utils/others/Table';
import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';

import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import {
  PrintTemplate,
  asShiftBill,
  asWalkInBill,
  defaultTemplate,
  normalizeTemplate,
} from '../../../utils/print-designer/printTemplate';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import httpService from '../../../services/httpService';
import { API_HOTEL_FOLIO_URL, API_HOTEL_PARTY_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { formatDayMonthYear } from '../../../utils/utils-functions/formatDate';
import { trxDateToIso } from '../../../utils/utils-functions/transactionDate';
import { money, localDate } from '../setupHelpers';
import MoveRoomDialog from './MoveRoomDialog';
import {
  AMOUNT_EXCEEDS_BALANCE,
  PURPOSE_ADVANCE,
  PURPOSE_SETTLEMENT,
  asMinorUnits,
  exceedsBalance,
  purposeForAmount,
} from './paymentPurpose';
import {
  billRead,
  billTransfer,
  clearBill,
  clearFolio,
  folioBill,
  folioBillName,
  folioReopen,
  folioCharge,
  folioDiscount,
  folioWriteOff,
  folioReceive,
  folioRead,
  tillList,
} from './bookingSlice';

/** Where this computer remembers the bill's letter size. */
const BILL_FONT_SIZE_KEY = 'hotel.folio.billFontSize';

/**
 * Letter sizes offered for the printed bill. Inside the 7–24 the print
 * designer itself accepts, so a size picked here is one the paper can carry.
 */
const BILL_FONT_SIZES = [9, 10, 11, 12, 13, 14, 15, 16, 18, 20];

/**
 * Parties a bill can be moved to.
 *
 * ⚠️ Answers cust_party_infos.id, which is what billed_to_party_id points at.
 * The chart dropdowns elsewhere in this app answer coa4 ids and are NOT
 * interchangeable with it. Same list the check-out screen uses, and it never
 * creates: a party is somebody money is owed by, confirmed by a person.
 */
const findParties = async (typed: string) => {
  const res = await httpService.get(API_HOTEL_PARTY_URL, { params: { q: typed } });
  const rows = res?.data?.data?.data ?? res?.data?.data ?? [];

  return (Array.isArray(rows) ? rows : []).map((party: any) => ({
    value: String(party.id),
    label: party.name,
    label_2: party.mobile || '',
    label_3: party.idfr_code || '',
  }));
};

/**
 * The bill, and the money against it -- screen 5.
 *
 * ⚠️ THE TWO NUMBERS HERE ARE NOT THE SAME QUESTION, and the screen is laid out
 * to keep them apart:
 *
 *   WHAT WAS CHARGED comes from the folio lines. A night is charged when
 *   somebody bills it, not when it is slept.
 *   WHAT WAS PAID comes from the payments. A guest may pay in full before a
 *   single night is on the bill.
 *
 * The balance is the difference, and it is DERIVED -- the server does not store
 * it. A stored balance is a third number that can disagree with the two it came
 * from, and the two it came from are the ones with an audit trail.
 *
 * ⚠️ AN ADVANCE IS NOT INCOME (spec 2.6). Taking money changes nothing on the
 * bill, which is why "Take money" and "Bill the nights" are two separate
 * actions rather than one. A screen that billed on payment would make what a
 * guest is charged depend on when they paid.
 *
 * ⚠️ THE AMBER BANNER IS GONE, and it went the honest way. It said the accounts
 * had not moved; the vouchers of spec 5 were written on 2026-08-26 and now they
 * have, so what stands in its place is the voucher NUMBER against each line and
 * each receipt. A row still without one is shown as still without one -- the
 * screen never claims the books have moved for a row where they have not.
 *
 * ⚠️ WHICH DRAWER THE MONEY WENT INTO IS NOW ASKED FOR. A voucher has to name
 * the cash or bank head, and "cash" as a word is not an account: a property with
 * a till and three bank accounts has four of them, and only the person taking
 * the money knows which one they put it in.
 */

// `name` holds a translation key; t() is applied where the list is drawn.
const PURPOSE_OPTIONS = [
  { id: 'advance', name: 'uiLabel.Advance' },
  { id: 'settlement', name: 'hotelUi.folio.settlement' },
  { id: 'refund', name: 'uiLabel.Refund' },
];

const METHOD_OPTIONS = [
  { id: 'cash', name: 'uiLabel.Cash' },
  { id: 'bank', name: 'uiLabel.Bank' },
  { id: 'card', name: 'hotelUi.folio.card' },
  { id: 'mobile', name: 'uiLabel.Mobile' },
  { id: 'adjustment', name: 'hotelUi.folio.adjustment' },
];

/** The words for a stored code, or the code itself where there is no word. */
const labelOf = (options: { id: string; name: string }[], code: string, t: (key: string) => string) => {
  const found = options.find((one) => one.id === code);

  return found ? t(found.name) : code;
};

/**
 * What may go on this bill comes from the SERVER (§33), not from a list here.
 *
 * A property that has added "Spa" must be able to bill one, and one that has
 * switched "Ticket" off must not -- neither of which a constant in the client
 * can say, and a hardcoded dropdown would quietly disagree with what the server
 * accepts.
 *
 * room_rent is absent from the answer by its own flag: it goes on through
 * "Bill the nights", the only path that carries a room and a night and
 * therefore the only one the same-night-twice key can see.
 */
const FALLBACK_CHARGE_OPTIONS = [
  // Drawn only until the folio's own answer arrives, and on a server too old to
  // send one. The seven that ship, less room rent.
  { id: 'restaurant', name: 'hotelUi.folio.restaurant' },
  { id: 'catering', name: 'hotelUi.folio.catering' },
  { id: 'laundry', name: 'hotelUi.folio.laundry' },
  { id: 'hall_rent', name: 'hotelUi.folio.hallRent' },
  { id: 'ticket', name: 'hotelUi.folio.ticket' },
  { id: 'other', name: 'hotelUi.folio.other' },
];

const asText = (date: Date | null) => {
  if (!date) return '';

  // Local parts, never toISOString(): a date at the desk is a calendar date,
  // and going through UTC moves it a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const today = () => asText(new Date());

/**
 * A row's voucher number, or the fact that it has not got one.
 *
 * ⚠️ "Not posted" is said in words rather than left as a dash. A dash in a
 * column of voucher numbers reads as "nothing to show here", and what it
 * actually means is that this line of the guest's bill is not in the books.
 */
const VoucherMark = ({ vrNo }: { vrNo?: string | null }) => {
  const { t } = useTranslation('common');

  return vrNo ? (
    <span className="whitespace-nowrap font-mono text-xs text-black dark:text-white">{vrNo}</span>
  ) : (
    <span className="whitespace-nowrap rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[0.65rem] font-semibold text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/20 dark:text-amber-50">
      {t('hotelUi.folio.notPosted')}
    </span>
  );
};

/**
 * A charge line as it is read, with its dates in the local order.
 *
 * ⚠️ The description is STORED as "MB / 501 — 2026-08-30" -- written when the
 * night was billed, and read back by the voucher narration and anything else
 * that quotes a folio line. It is not rewritten here: the stored words are the
 * record, and a screen that edited them would leave the paper and the ledger
 * saying two different things about one charge.
 *
 * So the date is turned round for the eye only, the same way the rest of these
 * screens write one. The printed bill does its own rebuild -- shorter, because
 * paper is narrower than a table -- and neither touches what is stored.
 */
const asRead = (text?: string | null): string =>
  String(text ?? '').replace(
    /(\d{4})-(\d{2})-(\d{2})/g,
    (_all, year, month, day) => `${day}/${month}/${year}`,
  );

/**
 * The calendar day a stored stay_date means, as YYYY-MM-DD.
 *
 * ⚠️ IT ARRIVES AS A UTC TIMESTAMP. The column holds 2026-08-27 and the API
 * serialises it as "2026-08-26T18:00:00.000000Z" -- the same instant six hours
 * west, which is the day BEFORE. Read as text it printed 26/08 for a night
 * slept on the 27th, and cutting the date out of the front of the string was
 * how the bill came to read "26/08/2026T18:00:00.000000Z".
 *
 * So the local day is taken from a parsed instant, and a value that is already
 * a plain date is left alone -- pushing that one through `new Date` is the same
 * trap the other way round, west of Greenwich.
 */
const dayOf = (value?: string | null): string => {
  const text = String(value ?? '');

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;

  const at = new Date(text);

  if (Number.isNaN(at.getTime())) return '';

  return [
    at.getFullYear(),
    String(at.getMonth() + 1).padStart(2, '0'),
    String(at.getDate()).padStart(2, '0'),
  ].join('-');
};

/**
 * The nights of one room, folded into the runs they actually form.
 *
 * "30/08/2026 — 01/09/2026, 05/09/2026" -- three consecutive nights as a range
 * and the odd one after the gap named on its own. ⚠️ The GAP IS THE POINT: read
 * as one range, 30/08 to 05/09 would charge two nights the guest did not have,
 * and a reader adding the bill up by hand could not make it agree.
 */
const foldNights = (dates: string[]): string => {
  const days = [...new Set(dates.map(dayOf).filter(Boolean))].sort();

  if (!days.length) return '';

  const runs: string[][] = [];

  days.forEach((day) => {
    const run = runs[runs.length - 1];
    const previous = run?.[run.length - 1];

    // ⚠️ Compared as calendar days built from their own parts, never by
    // subtracting two parsed strings: an hour of daylight saving, or a value
    // that arrived as an instant rather than a date, makes "one day apart"
    // 23 or 25 hours and the run breaks where it should not.
    const follows = previous ? nextDay(previous) === day : false;

    if (follows) run.push(day);
    else runs.push([day]);
  });

  return runs
    .map((run) =>
      run.length > 1 ? `${asRead(run[0])} — ${asRead(run[run.length - 1])}` : asRead(run[0]),
    )
    .join(', ');
};

/** The day after a YYYY-MM-DD, as YYYY-MM-DD. */
const nextDay = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number);
  const at = new Date(year, month - 1, date + 1);

  return [
    at.getFullYear(),
    String(at.getMonth() + 1).padStart(2, '0'),
    String(at.getDate()).padStart(2, '0'),
  ].join('-');
};

/**
 * The bill, with a room's nights on one line instead of one line each.
 *
 * A three-night stay in three rooms filled the table with nine rows saying the
 * same two things nine times, and finding the restaurant charge underneath
 * meant reading past all of them.
 *
 * ⚠️ WHAT MERGES IS DELIBERATELY NARROW -- the same room, the same charge type,
 * and the same rates. A stay that crosses a tariff change has two rates on it,
 * and one row cannot honestly carry two figures. The folio keeps its line per
 * night underneath either way; this is only how the table is read.
 *
 * ⚠️ ROOM NIGHTS ONLY. A hall carries a resource_id too, and folding on that
 * alone would put the morning, the afternoon and the evening of one day into a
 * single row -- three sales of one hall, with which sittings were sold no
 * longer on the paper. A restaurant charge repeated three times is three things
 * bought on three occasions, and the guest reads them as three.
 *
 * Amounts are summed, which is the only honest thing a merged row can show, and
 * the voucher numbers are listed where a run was posted in more than one batch.
 */
const foldBill = (lines: any[]): any[] => {
  const out: any[] = [];
  const at = new Map<string, number>();

  lines.forEach((line) => {
    const foldable = Boolean(line?.resource_id) && line?.charge_type === 'room_rent';

    const key = foldable
      ? [
          line.resource_id,
          line.charge_type,
          line.unit_rate,
          line.service_charge_rate,
          line.vat_rate,
        ].join('|')
      : null;

    if (key === null || !at.has(key)) {
      if (key !== null) at.set(key, out.length);

      out.push({
        ...line,
        // ⚠️ Only a foldable line collects nights. Without this a restaurant
        // charge had its stay date appended to a description that never
        // carried one -- "Launce-4 — 26/08/2026".
        _nights: foldable && line?.stay_date ? [line.stay_date] : [],
        _vouchers: [line?.vr_no],
      });

      return;
    }

    const row = out[at.get(key) as number];

    // ⚠️ The QUANTITY adds up too, now that the table shows it. Left at the
    // first night's own figure, a folded row read "1 × 6,000 = 18,000" -- three
    // nights' money against one night's count, which is the arithmetic a guest
    // querying the bill would check first. Safe to sum: the rate is part of the
    // fold key, so every line in a row was sold at the same price.
    row.quantity = Number(row.quantity ?? 0) + Number(line.quantity ?? 0);
    row.base_amount = Number(row.base_amount ?? 0) + Number(line.base_amount ?? 0);
    row.service_charge_amount =
      Number(row.service_charge_amount ?? 0) + Number(line.service_charge_amount ?? 0);
    row.vat_amount = Number(row.vat_amount ?? 0) + Number(line.vat_amount ?? 0);
    row.line_total = Number(row.line_total ?? 0) + Number(line.line_total ?? 0);

    if (line.stay_date) row._nights.push(line.stay_date);
    row._vouchers.push(line?.vr_no);
  });

  return out.map((row, index) => ({
    ...row,
    // Numbered as they are drawn. Keeping the folio's own line numbers would
    // print 1, 4, 7, 10 down a column of four rows.
    line_no: index + 1,
    description: row._nights.length
      ? `${String(row.description ?? '').split(' — ')[0]} — ${foldNights(row._nights)}`
      : row.description,
    vr_no: [...new Set(row._vouchers.filter(Boolean))].join(', '),
  }));
};

const FolioScreen = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();

  const folio = useSelector((state: any) => state.hotelBooking.folio);
  const loading = useSelector((state: any) => state.hotelBooking.folioLoading);
  const saving = useSelector((state: any) => state.hotelBooking.saving);
  const tills = useSelector((state: any) => state.hotelBooking.tills);

  /**
   * The branch's open TRANSACTION date (`trx_dt`), not today's system date.
   *
   * ⚠️ The books stay on the transaction date until day close advances it, so a
   * receipt defaulted to the calendar date posts into a day the branch has not
   * reached -- and the voucher it writes is dated there too (`vr_date` follows
   * `payment_date`). Falls back to today only while settings is still loading.
   */
  const trxDt = useSelector((state: any) => state.settings?.data?.trx_dt);
  const trxDate = trxDateToIso(trxDt) || today();

  const bill = useSelector((state: any) => state.hotelBooking.bill);

  const [charge, setCharge] = useState<any>(null);
  const [payment, setPayment] = useState<any>(null);

  /**
   * What "What for" was before the Amount box chose Settlement for the clerk.
   *
   * ⚠️ REMEMBERED, NOT FIXED. A clerk who had picked Refund and then typed the
   * whole balance to settle it gets Refund back the moment the figure comes down
   * again; a form nobody has touched comes back to Advance.
   */
  const purposeBeforeSettlement = useRef<string>(PURPOSE_ADVANCE);

  /**
   * What is still owed on this bill -- the figure the Amount box is judged
   * against. Read up here, above this screen's early returns, because the
   * settlement rule below is a hook and has to run on every render, bill or no
   * bill.
   */
  const balance = Number(folio?.balance ?? 0);

  /**
   * Is the figure typed more than the bill still owes?
   *
   * ⚠️ READ FROM THE SAME `balance` THE OWED COLUMN PRINTS, so the cap and the
   * figure it caps against can never be two numbers.
   *
   * ⚠️ ONLY ONCE THE BILL EXISTS. A booking nobody has billed for owes nothing
   * and is still exactly the booking a guest leaves an ADVANCE on -- money the
   * hotel HOLDS, not the settlement of a bill -- so capping it at a nought the
   * bill has not reached yet would make a deposit impossible to take. A refund
   * is money going OUT and is bounded by what was taken, not by what is owed.
   */
  const billHasLines = (folio?.lines ?? []).length > 0;

  const paymentOverpaid =
    payment !== null &&
    payment.purpose !== 'refund' &&
    billHasLines &&
    exceedsBalance(payment.amount, balance);

  /**
   * The open discount panel: how much, which way, and why.
   *
   * ⚠️ `mode` is not decoration. A percentage follows the bill as it grows and
   * an amount does not, so which of the two was meant is part of the answer --
   * and sending both is refused by the server, because a bill carrying "10%"
   * and "500 off" cannot say which one it charged.
   */
  const [discount, setDiscount] = useState<any>(null);

  /** The open write-off panel (bill-wise due): how much of what is owed, and why. */
  const [writeOff, setWriteOff] = useState<{ amount: string; reason: string } | null>(null);

  /**
   * The open "move this bill" panel: who it is going to, and why.
   *
   * ⚠️ `party: null` inside an OPEN panel means "back to the guest", which is
   * the way out of a company named by mistake (§6.4). The panel being closed is
   * `moving === null`; do not conflate the two.
   */
  const [moving, setMoving] = useState<any>(null);

  /**
   * The guest going to another room -- 101's AC failed. Opened from the bill
   * because that is the screen the desk has open when a guest comes down to
   * complain, and the same dialog the bookings list uses.
   */
  const [movingRoom, setMovingRoom] = useState<any>(null);

  /**
   * The open "name on the bill" panel: the name being typed, or null when the
   * panel is closed (§40).
   *
   * ⚠️ NOT THE SAME THING AS `moving`. That one changes who PAYS and raises a
   * voucher; this one changes whose NAME is on the paper and touches nothing
   * else. An employee reimbursed by their office needs the second and not the
   * first, and the two panels sit apart so that nobody reaches for the wrong
   * one.
   */
  const [naming, setNaming] = useState<string | null>(null);

  /**
   * The paper waiting to go to the printer, and what it is called.
   *
   * ⚠️ Held in state rather than printed straight from the response, because
   * react-to-print copies what is in the DOM at the moment it is called -- so
   * the document has to be MOUNTED first and printed in the effect below.
   * Called in the same breath, it would print the previous paper, or nothing.
   */
  const [paper, setPaper] = useState<{
    template: PrintTemplate;
    data: DocumentData;
    title: string;
  } | null>(null);

  const [fetchingPaper, setFetchingPaper] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);

  /**
   * The letter size the bill and its money receipts print in, or '' for the
   * size each paper's layout already carries.
   *
   * Remembered on this computer, because it follows the printer on the desk
   * rather than the guest: a counter with a small thermal-ish printer wants it
   * bigger every time, and choosing it again for every bill is how it gets
   * forgotten. Not saved to the layout -- the designer still owns that, and one
   * desk's preference should not change every other desk's paper.
   */
  const [billFontSize, setBillFontSize] = useState<string>(() => {
    try {
      return window.localStorage.getItem(BILL_FONT_SIZE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const chooseBillFontSize = (value: string) => {
    setBillFontSize(value);
    try {
      if (value) window.localStorage.setItem(BILL_FONT_SIZE_KEY, value);
      else window.localStorage.removeItem(BILL_FONT_SIZE_KEY);
    } catch {
      // A browser that will not store it still prints in the size chosen now.
    }
  };

  const sendToPrinter = useReactToPrint({
    contentRef: paperRef,
    documentTitle: paper?.title ?? 'Hotel',
    // Unmounted afterwards. Left standing, a whole document would be re-drawn
    // on every keystroke in the charge form on a screen that re-renders often,
    // and there is nothing to draw between papers anyway.
    onAfterPrint: () => setPaper(null),
  });

  useEffect(() => {
    if (!paper) return undefined;
    // The wait is for the letterhead image, which PadPrinting loads rather
    // than renders inline -- printed sooner, the paper goes out headless.
    const timer = setTimeout(() => sendToPrinter(), 250);
    return () => clearTimeout(timer);
  }, [paper]);

  /**
   * Fetch one paper's facts and the branch's own layout, then print it.
   *
   * Both come back in the SAME call: the paper is printed with a guest standing
   * at the counter, and one that needs two round trips is one that opens late.
   *
   * A branch that never opened the designer has no layout, and null here means
   * the built-in default -- which is why this works on the day it ships,
   * without anybody setting anything up.
   */
  const printPaper = async (url: string, docType: any, title: string) => {
    setFetchingPaper(true);

    try {
      const response = await httpService.get(url);
      const payload = response?.data?.data?.data ?? response?.data?.data ?? null;

      if (!payload) {
        toast.error(t('hotelUi.folio.paperFailed'));
        return;
      }

      const designed = payload.layout
        ? normalizeTemplate(payload.layout, docType)
        : defaultTemplate(docType);

      // The size picked beside Print Bill, over the layout's own -- for the
      // bill and for the money receipts printed from the payments table alike,
      // so the two papers a guest is handed match.
      const chosenSize = Number(billFontSize);
      const layout = chosenSize ? { ...designed, fontSize: chosenSize } : designed;

      setPaper({
        // ⚠️ A walk-in sale is billed on the hotel's own bill, and its stay
        // rows are taken off it here rather than in the designer. The branch
        // keeps ONE bill layout, customised however it likes; the meal simply
        // does not print the four questions -- check-in, check-out, nights,
        // room -- that a room's bill asks and a plate of food cannot answer.
        //
        // ⚠️ And a hall let by the shift alone loses its Nights line -- the
        // server says so (`by_shift`) and has already printed the dates the
        // shifts were held on rather than a room's departure-the-day-after.
        template:
          docType === 'hotel_bill' && folio?.booking?.booking_type === 'walk_in'
            ? asWalkInBill(layout)
            : docType === 'hotel_bill' && payload.basic?.by_shift
              ? asShiftBill(layout)
              : layout,
        data: {
          basic: payload.basic ?? null,
          products: payload.products ?? [],
          branch: payload.branch ?? null,
        },
        title,
      });
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.folio.paperFailed'));
    } finally {
      setFetchingPaper(false);
    }
  };

  const load = useCallback(() => {
    if (id) dispatch(folioRead(Number(id)));
  }, [dispatch, id]);

  /**
   * ⚠️ READ ON EVERY MOUNT, even though the bookings list has just read this
   * same folio before navigating here.
   *
   * Skipping the read when the store already held the right folio was tried,
   * and it is not safe: the cleanup below CLEARS the folio, and a teardown that
   * lands after this screen has decided not to read leaves it holding nothing
   * with nothing on its way -- which is the blank "That bill could not be
   * opened." Nothing in React promises this effect runs after the last cleanup
   * of whatever it replaced.
   *
   * The second read costs nothing that shows, which is the point: the folio is
   * already in the store, so `loading && !folio` is false and the screen draws
   * the bill straight away while the read refreshes it underneath. The wait the
   * clerk sees was already paid on the list.
   */
  useEffect(() => {
    load();

    // Who owes it, read beside the bill itself. The folio's balance says what
    // the BOOKING owes; this says who owes it, and they are two questions.
    if (id) dispatch(billRead(Number(id)));

    return () => {
      dispatch(clearFolio());
      dispatch(clearBill());
    };
  }, [load, dispatch, id]);

  // Read once, and only if it is not already held. The chart of accounts does
  // not change while a clerk is at the desk, and a spinner between the guest
  // and the receipt is a spinner nobody asked for.
  useEffect(() => {
    if (!tills?.length) dispatch(tillList());
  }, [dispatch, tills?.length]);

  /**
   * The Amount box choosing "Settlement" for the desk.
   *
   * ⚠️ RE-EVALUATED WHENEVER EITHER SIDE MOVES -- the figure typed, or the bill
   * itself. A guest who pays the balance after a late charge still lands on
   * Settlement; one who takes the figure down to a part payment does not. It is
   * the AMOUNT and the OWED that trigger this, never the purpose: a clerk who
   * deliberately picks something else keeps it, because the money has not moved
   * underneath them.
   *
   * The figure it is decided from is held in the updater rather than read from
   * `payment`, so a keystroke and the effect that follows it can never act on
   * two different amounts.
   */
  useEffect(() => {
    if (!payment) return;

    setPayment((prev: any) => {
      if (!prev) return prev;

      const full = balance > 0 && asMinorUnits(prev.amount) === asMinorUnits(balance);

      if (full && prev.purpose !== PURPOSE_SETTLEMENT) {
        return { ...prev, purpose: PURPOSE_SETTLEMENT };
      }

      // Taken back off a settlement -- a part payment, or the box emptied. The
      // purpose that was there before comes back, or the form's own default.
      if (!full && prev.purpose === PURPOSE_SETTLEMENT) {
        return { ...prev, purpose: purposeBeforeSettlement.current || PURPOSE_ADVANCE };
      }

      return prev;
    });
    // ⚠️ Deliberately not keyed on `payment`: doing so would re-run the moment
    // this effect set the purpose and fight a clerk who had chosen otherwise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.amount, balance]);

  // The shape DropdownCommon wants, with the group in the label: 'Cash' and
  // 'Cash — Social Islami Bank (0225)' are told apart by a clerk at a glance,
  // and two accounts called 'Cash' in different groups are not.
  const tillOptions = useMemo(
    () =>
      (tills ?? []).map((till: any) => ({
        id: till.id,
        name: `${till.name} (${till.group_name})`,
      })),
    [tills],
  );

  const booking = folio?.booking;
  const totals = folio?.totals;

  /**
   * ⚠️ Is this property's rate card a tax-inclusive one? (Add / Edit Branch ->
   * Hotel Setup -> VAT Setup.)
   *
   * Said on the footing so the desk can answer "why is the rent only 2,484.47
   * when the room is 3,000" without leaving the screen. Nothing is recalculated
   * here -- every figure below is what the line STORED; this only names it.
   */
  const inclusiveBill = String(folio?.vat_mode ?? '') === 'inclusive';

  // The company's own list, or the shipped seven until it arrives.
  const chargeOptions = folio?.charge_types?.length
    ? folio.charge_types
    : FALLBACK_CHARGE_OPTIONS.map((one) => ({ ...one, name: t(one.name) }));

  /**
   * Does any line on this bill carry tax of its OWN?
   *
   * ⚠️ Only bills made before 2026-08-29 do. The tax is the whole bill's now --
   * one service charge, one VAT, worked out once and shown in the summary above
   * the table -- so on a bill made since, those two columns would be a column of
   * dashes on every row. Drawn only where there is something in them, which is
   * how an old bill goes on reprinting exactly as it was paid.
   */
  const perLineTax = (folio?.lines ?? []).some(
    (line: any) => Number(line.service_charge_amount) || Number(line.vat_amount),
  );

  const lineColumns = useMemo(
    () => [
      {
        key: 'line_no',
        header: '#',
        headerClass: 'w-12 text-center',
        cellClass: 'text-center',
      },
      {
        key: 'description',
        header: t('uiLabel.Charge'),
        render: (row: any) => (
          <div>
            <div className="text-black dark:text-white">{asRead(row.description)}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {(row.charge_type ?? '').replace('_', ' ')}
            </div>
          </div>
        ),
      },
      /**
       * ⚠️ HOW THE AMOUNT WAS ARRIVED AT, in columns of its own.
       *
       * The two used to hide in a grey line under Amount, and only on a line
       * whose quantity was not one -- so three nights at 6,000 said so, while a
       * single night at 18,000 and a hall at 18,000 looked identical. A guest
       * querying a bill asks how many and at what price, and the answer has to
       * be on the row rather than worked back out of the total.
       *
       * Shown on every line, ones included: a column that appears and vanishes
       * down the page is read as a fault.
       */
      {
        key: 'quantity',
        header: t('uiLabel.Qty'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => {
          const qty = Number(row.quantity ?? 0);

          // Whole nights as "3", never "3.00" -- but a half day of a hall is
          // still a half, so the decimals are kept where there are any.
          return Number.isFinite(qty) ? (qty % 1 === 0 ? String(qty) : qty.toFixed(2)) : '—';
        },
      },
      {
        key: 'unit_rate',
        header: t('uiLabel.Rate'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.unit_rate),
      },
      {
        key: 'base_amount',
        header: t('uiLabel.Amount'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.base_amount),
      },
      // The two columns of an OLD bill, drawn only on one. See perLineTax.
      ...(perLineTax
        ? [
            {
              key: 'service_charge_amount',
              header: t('hotelUi.folio.service'),
              headerClass: 'text-right',
              cellClass: 'text-right',
              // ⚠️ The rate is shown from the column, never worked back out of
              // the money. A rate divided out of a rounded amount is a rate
              // that drifts.
              render: (row: any) =>
                Number(row.service_charge_amount) ? (
                  <div>
                    <div>{money(row.service_charge_amount)}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {row.service_charge_rate}%
                    </div>
                  </div>
                ) : (
                  <span className="text-gray-400">—</span>
                ),
            },
            {
              key: 'vat_amount',
              header: t('uiLabel.VAT'),
              headerClass: 'text-right',
              cellClass: 'text-right',
              /**
               * ⚠️ A LINE AT NOUGHT IS SAID OUT LOUD, in amber. The rate comes
               * from the room's type or the charge's type, and a room whose type
               * nobody set -- or a hall created without one -- finds nothing and
               * bills untaxed. That is exactly what happened to the halls: every
               * sitting of a community centre went out at nought and no screen
               * mentioned it.
               *
               * Not refused, because a bill is printed with a guest standing
               * there. Said, so somebody can put the rate in.
               */
              render: (row: any) =>
                Number(row.vat_amount) ? (
                  <div>
                    <div>{money(row.vat_amount)}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{row.vat_rate}%</div>
                  </div>
                ) : (
                  <span
                    className="text-xs text-amber-700 dark:text-amber-300"
                    title={t('hotelUi.folio.noRateTitle')}
                  >
                    {t('hotelUi.folio.noRate')}
                  </span>
                ),
            },
          ]
        : []),
      {
        key: 'line_total',
        header: t('uiLabel.Total'),
        headerClass: 'text-right',
        cellClass: 'text-right font-medium',
        render: (row: any) => money(row.line_total),
      },
      {
        key: 'vr_no',
        header: t('uiLabel.Voucher'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        // ⚠️ The voucher NUMBER, because it is the thing somebody types into
        // the accounts screen. A tick saying "posted" would be a claim they
        // could not check.
        render: (row: any) => <VoucherMark vrNo={row.vr_no} />,
      },
    ],
    [perLineTax, t],
  );

  const paymentColumns = useMemo(
    () => [
      { key: 'payment_no', header: t('hotelUi.folio.receipt') },
      {
        key: 'payment_date',
        header: t('uiLabel.Date'),
        render: (row: any) => formatDayMonthYear(row.payment_date),
      },
      {
        key: 'purpose',
        header: t('uiLabel.For'),
        render: (row: any) => {
          const refund = row.purpose === 'refund';

          return (
            <span
              className={`inline-block rounded border px-2 py-0.5 text-[0.65rem] font-semibold ${
                refund
                  ? 'border-rose-400 bg-rose-100 text-rose-900 dark:bg-rose-500/25 dark:text-rose-50'
                  : 'border-teal-400 bg-teal-100 text-teal-900 dark:bg-teal-500/25 dark:text-teal-50'
              }`}
            >
              {labelOf(PURPOSE_OPTIONS, row.purpose, t)}
            </span>
          );
        },
      },
      {
        key: 'method',
        header: t('uiLabel.How'),
        render: (row: any) => labelOf(METHOD_OPTIONS, row.method, t),
      },
      {
        key: 'reference',
        header: t('uiLabel.Reference'),
        render: (row: any) => row.reference || <span className="text-gray-400">—</span>,
      },
      {
        key: 'amount',
        header: t('uiLabel.Amount'),
        headerClass: 'text-right',
        cellClass: 'text-right font-medium',
        // A refund is stored positive and shown with its sign, because the sign
        // is the whole of what distinguishes it on a list of numbers.
        render: (row: any) => (
          <span className={row.purpose === 'refund' ? 'text-danger dark:text-red-400' : ''}>
            {row.purpose === 'refund' ? '− ' : ''}
            {money(row.amount)}
          </span>
        ),
      },
      {
        key: 'vr_no',
        header: t('uiLabel.Voucher'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => <VoucherMark vrNo={row.vr_no} />,
      },
      {
        key: 'print',
        header: '',
        headerClass: 'w-12 text-center',
        cellClass: 'text-center',
        // ⚠️ Per ROW, not one button for the screen. A receipt is what somebody
        // is handed at the moment they hand money over; a paper covering three
        // payments is a statement, which is a different document.
        render: (row: any) => (
          <button
            type="button"
            title={t('hotelUi.folio.printReceipt', { no: row.payment_no })}
            onClick={() =>
              printPaper(
                `${API_HOTEL_FOLIO_URL}/${id}/receipt/${row.id}`,
                'hotel_money_receipt',
                t('hotelUi.folio.moneyReceiptTitle', { no: row.payment_no }),
              )
            }
            className="text-primary hover:underline dark:text-secondary"
          >
            <FiPrinter size={15} />
          </button>
        ),
      },
    ],
    // ⚠️ `folio` too, not only `id`. printPaper reads the folio (walk-in or
    // shift bill), and a memo built before the folio arrived kept a printPaper
    // that saw none -- harmless for a receipt today, wrong the day this row
    // prints a paper that asks.
    //
    // ⚠️ And `billFontSize`: the receipt prints in the size chosen beside Print
    // Bill, and a memo kept from before the choice would print in the old one.
    [id, folio, billFontSize, t],
  );

  const billNights = async () => {
    try {
      const result = await dispatch(folioBill(Number(id))).unwrap();
      toast.success(result.message);
    } catch (error: any) {
      // Usually the clash: somebody billed one of these nights while this was
      // open, and nothing was added. The server's sentence says exactly that.
      toastRefusal(String(error));
      load();
    }
  };

  const saveCharge = async () => {
    if (!charge?.description?.trim()) {
      toast.error(t('hotelUi.folio.whatIsCharge'));
      return;
    }

    try {
      const result = await dispatch(folioCharge({ id: Number(id), ...charge })).unwrap();
      toast.success(result.message);
      setCharge(null);
    } catch (error: any) {
      toastRefusal(String(error));
    }
  };

  /**
   * Allow a discount on the whole bill, or take one back.
   *
   * ⚠️ ONE OF THE TWO BOXES, never both. Whichever the panel is in, the other is
   * sent as nought -- and both nought is how a discount is removed, which is why
   * the reason is only insisted on when something is actually being given away.
   */
  const saveDiscount = async () => {
    const percent = Number(discount?.discount_rate) || 0;
    const amount = Number(discount?.discount_amount) || 0;

    const giving = discount?.mode === 'percent' ? percent : amount;

    if (giving > 0 && !String(discount?.reason ?? '').trim()) {
      toast.error(t('hotelUi.folio.sayWhyDiscount'));
      return;
    }

    try {
      const result = await dispatch(
        folioDiscount({
          id: Number(id),
          discount_rate: discount?.mode === 'percent' ? percent : 0,
          discount_amount: discount?.mode === 'percent' ? 0 : amount,
          reason: String(discount?.reason ?? '').trim() || null,
        }),
      ).unwrap();

      toast.success(result.message);
      setDiscount(null);
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  /**
   * Forgive what a guest left owing after check-out. The server re-checks the
   * amount against what is outstanding; the reason is insisted on here so the
   * desk is told before the request, not after.
   */
  const saveWriteOff = async () => {
    const amount = Number(writeOff?.amount) || 0;

    if (amount <= 0) {
      toast.error(t('hotelUi.folio.enterWriteOff'));
      return;
    }

    if (!String(writeOff?.reason ?? '').trim()) {
      toast.error(t('hotelUi.folio.sayWhyWriteOff'));
      return;
    }

    try {
      const result = await dispatch(
        folioWriteOff({ id: Number(id), amount, reason: String(writeOff?.reason).trim() }),
      ).unwrap();

      toast.success(result.message);
      setWriteOff(null);
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const moveBill = async () => {
    const owing = Number(bill?.outstanding ?? 0);

    if (owing <= 0) {
      toast.error(t('hotelUi.folio.nothingToMove'));
      return;
    }

    try {
      const result = await dispatch(
        billTransfer({
          id: Number(id),
          // ⚠️ null is not "unset" here, it is "move it back to the guest".
          to_party_id: moving?.party ? Number(moving.party.value) : null,
          reason: (moving?.reason ?? '').trim(),
        }),
      ).unwrap();

      toast.success(result.message);
      setMoving(null);
      load();
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  /**
   * Whose name the bill is made out to. Empty puts it back in the guest's own.
   *
   * No confirmation and no reason asked: it is a label on a paper, not money,
   * and the server's sentence back says what the bill will now read.
   */
  const reopenBill = async () => {
    try {
      const result = await dispatch(folioReopen(Number(id))).unwrap();
      toast.success(result.message);
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const saveBillName = async (name: string) => {
    try {
      const result = await dispatch(
        folioBillName({ id: Number(id), bill_name: name.trim() }),
      ).unwrap();

      toast.success(result.message);
      setNaming(null);
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const savePayment = async () => {
    // ⚠️ Empty, zero AND negative are refused here, not merely by the server: a
    // nought is a keystroke away from any figure, and a negative is a refund
    // wearing the wrong purpose.
    const amount = Number(payment?.amount);

    if (!payment?.amount || Number.isNaN(amount) || amount <= 0) {
      toast.error(t('hotelUi.folio.howMuch'));
      return;
    }

    // ⚠️ The cap, before the round trip. The server checks it too, under a lock
    // -- see receive() -- because this figure is a moment old the instant it is
    // read and two tills can be open on one booking.
    if (paymentOverpaid) {
      toast.error(t(AMOUNT_EXCEEDS_BALANCE));
      return;
    }

    // ⚠️ Checked here as well as at the server. The server's refusal is the one
    // that matters, but it arrives after the clerk has typed a figure and
    // pressed a button in front of a guest — and this one arrives before.
    if (!payment?.coa4_id) {
      toast.error(t('hotelUi.folio.whichAccountMoney'));
      return;
    }

    // ⚠️ The same rule the box follows, applied once more on the way out. A Save
    // pressed in the same breath as the last keystroke must send the purpose the
    // figure now means, not the one it meant a render ago.
    const purpose = purposeForAmount(
      payment.amount,
      balance,
      payment.purpose === PURPOSE_SETTLEMENT
        ? purposeBeforeSettlement.current || PURPOSE_ADVANCE
        : payment.purpose,
    );

    try {
      const result = await dispatch(folioReceive({ id: Number(id), ...payment, purpose })).unwrap();
      toast.success(result.message);
      setPayment(null);
    } catch (error: any) {
      toastRefusal(String(error));
    }
  };

  if (loading && !folio) return <Loader />;

  if (!folio) {
    return (
      <div>
        <HelmetTitle title={t('uiLabel.Folio')} />
        <p className="rounded border border-[rgb(var(--c-border))] p-6 text-center text-sm text-gray-500 dark:text-gray-400">
          {t('hotelUi.folio.billNotOpened')}
        </p>
      </div>
    );
  }

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Folio')} />

      <button
        type="button"
        onClick={() => navigate(routes.hotel_bookings)}
        className="mb-3 -ml-1 flex items-center gap-2 rounded px-1 py-1 text-base font-semibold text-primary hover:underline dark:text-secondary"
      >
        <FiArrowLeft size={18} /> {t('uiLabel.Back to bookings')}
      </button>

      {folio.awaiting_settlement ? (
        <p className="mb-3 rounded border border-[rgb(var(--c-border))] bg-gray-2 p-2.5 text-xs dark:bg-meta-4">
          {t('hotelUi.folio.awaitingSettlement')}
        </p>
      ) : null}

      {/* ⚠️ Only for what is actually behind, and it names the number. The old
          blanket "nothing is in the accounts" banner came down when the vouchers
          were written; this replaces it and says something narrower and true.
          Rows written before that day keep their NULL and are counted here. */}
      {folio.unposted_rows ? (
        <p className="mb-3 rounded border border-amber-400 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
          <strong>
            {folio.unposted_rows === 1
              ? t('hotelUi.folio.unpostedOne', { n: folio.unposted_rows })
              : t('hotelUi.folio.unpostedMany', { n: folio.unposted_rows })}
          </strong>{' '}
          {t('hotelUi.folio.unpostedNoteA')}{' '}
          <em>{t('uiLabel.Generate Bill')}</em> {t('hotelUi.folio.unpostedNoteB')}
        </p>
      ) : null}

      {/* The chart heads are missing, so nothing can be posted at all — and
          because posting is now refused rather than deferred, nothing can be
          taken either. Said before the desk brings a guest to the counter. */}
      {folio.chart_missing?.length ? (
        <p className="mb-3 rounded border border-danger bg-rose-50 p-2.5 text-xs text-rose-900 dark:border-danger dark:bg-rose-500/15 dark:text-rose-50">
          <strong>{t('hotelUi.folio.chartNotReady')}</strong>{' '}
          {t('hotelUi.folio.chartMissing', { list: folio.chart_missing.join(', ') })}
        </p>
      ) : null}

      {/* A room given for nothing. Said above the bill, because the bill is
          where somebody will otherwise press "Bill the nights" and read the
          refusal as a fault. Meals and laundry still go on it. */}
      {booking?.stay_kind && booking.stay_kind !== 'paid' ? (
        <p className="mb-3 rounded border border-amber-400 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
          <strong>
            {booking.stay_kind === 'house_use'
              ? t('hotelUi.folio.houseUseStay')
              : t('hotelUi.folio.complimentaryStay')}
          </strong>{' '}
          {t('hotelUi.folio.freeStayNote')}
          {booking.stay_kind_reason ? ` ${booking.stay_kind_reason}.` : ''}
        </p>
      ) : null}

      <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <div className="text-lg font-semibold text-black dark:text-white">
              {booking?.booking_no}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {booking?.booker_name} · {formatDayMonthYear(booking?.check_in_date)} →{' '}
              {formatDayMonthYear(booking?.check_out_date)}
            </div>
          </div>

          {/* ⚠️ Three numbers, and the third is the difference between the other
              two rather than a stored figure of its own. */}
          <div className="flex flex-wrap gap-5 text-right">
            {/* Given away, in money and in percent; the reason and who allowed
                it are on the line under the figures. */}
            {Number(totals?.discount) > 0 ? (
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{t('uiLabel.Discount')}</div>
                <div className="text-base font-semibold text-primary dark:text-secondary">
                  {money(totals.discount)}
                  <span className="ml-1 text-xs font-normal">
                    (
                    {Number(totals.discount_rate) > 0
                      ? Number(totals.discount_rate)
                      : Number(totals.gross) > 0
                        ? Math.round((Number(totals.discount) / Number(totals.gross)) * 10000) / 100
                        : 0}
                    %)
                  </span>
                </div>
              </div>
            ) : null}
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{t('uiLabel.Charged')}</div>
              <div className="text-base font-semibold text-black dark:text-white">
                {money(totals?.rounded ?? 0)}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{t('uiLabel.Paid')}</div>
              <div className="text-base font-semibold text-black dark:text-white">
                {money(folio.paid ?? 0)}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                {balance < 0 ? t('uiLabel.In hand') : t('uiLabel.Owed')}
              </div>
              {/* A negative balance is money the hotel is holding, not a debt.
                  Shown as "in hand" and positive, because "−1,000 owed" is read
                  wrongly by everybody at least once. */}
              <div
                className={`text-base font-semibold ${
                  balance > 0
                    ? 'text-danger dark:text-red-400'
                    : 'text-success dark:text-emerald-400'
                }`}
              >
                {money(Math.abs(balance))}
              </div>
            </div>
            {Number(folio.written_off) > 0 ? (
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{t('uiLabel.Written off')}</div>
                <div className="text-base font-semibold text-black dark:text-white">
                  {money(folio.written_off)}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Bill-wise due: the guest has gone and this is still owing. Said at the
            top, with the three ways out beside it, so a balance left on a
            checked-out booking is never something to go looking for. */}
        {booking?.status === 'checked_out' && balance > 0 ? (
          <p className="mb-3 rounded border border-warning bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-warning dark:bg-amber-500/15 dark:text-amber-50">
            <strong>{t('hotelUi.folio.stillOwing', { amount: money(balance) })}</strong>{' '}
            {folio.can_writeoff
              ? t('hotelUi.folio.stillOwingNoteWriteOff')
              : t('hotelUi.folio.stillOwingNote')}
          </p>
        ) : null}

        {/* ⚠️ HOW THE CHARGED FIGURE WAS ARRIVED AT, in the order it is worked
            out (client, 2026-08-29): what was sold, the service charge and the
            VAT on THAT, the gross they add up to, and the discount off the
            gross. One line rather than a table -- a guest asking "why 3,097" is
            asking about four numbers, and four numbers read across a line the
            way a sentence does.

            Each part is drawn only where it is not nothing. A property that
            charges no VAT should not have a "VAT 0.00" on every screen; what it
            should have is a bill that says what it says. */}
        {totals && Number(totals.discount) ? (
          /* ⚠️ A DISCOUNTED BILL reads the way its paper does (owner,
             2026-11-09), VAT once: charges with VAT, less the discount, the net
             -- and what the net is made of. */
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            <span>
              {t('hotelUi.folio.chargesVatIncl')} <strong className="text-black dark:text-white">{money(totals.gross)}</strong>
            </span>
            <span className="text-primary dark:text-secondary">
              {t('hotelUi.folio.lessDiscount')}{' '}
              {Number(totals.discount_rate) ? `${Number(totals.discount_rate)}% ` : ''}
              <strong>{money(totals.discount)}</strong>
            </span>
            <span>
              {t('hotelUi.folio.net')} <strong className="text-black dark:text-white">{money(totals.net)}</strong>
            </span>
            <span>
              {t('hotelUi.folio.rentExclVat')}{' '}
              <strong className="text-black dark:text-white">
                {money(Number(totals.net) - Number(totals.vat_payable ?? 0))}
              </strong>
              {(totals.vat_bands ?? []).map((band: any) => (
                <Fragment key={band.rate}>
                  {' '}+ {t('uiLabel.VAT')} {Number(band.rate)}%{' '}
                  <strong className="text-black dark:text-white">{money(band.vat)}</strong>
                </Fragment>
              ))}
            </span>
          </p>
        ) : totals ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            <span>
              {t('hotelUi.folio.charges')} <strong className="text-black dark:text-white">{money(totals.base)}</strong>
            </span>

            {Number(totals.service_charge) ? (
              <span>
                {t('hotelUi.folio.serviceLower')} {Number(totals.service_charge_rate) ? `${Number(totals.service_charge_rate)}% ` : ''}
                <strong className="text-black dark:text-white">{money(totals.service_charge)}</strong>
              </span>
            ) : null}

            {/* ⚠️ RATE BY RATE, because one bill carries several: 15% on an
                air-conditioned room, 7.5% on a fan one, 5% on dinner. A single
                "VAT 15%" over the sum of them would be a claim the arithmetic
                does not support. Only the rates actually used are named, and a
                bill with one of them reads as it always did. */}
            {Number(totals.vat) ? (
              <span>
                {t('uiLabel.VAT')}
                {inclusiveBill ? ` (${t('hotelUi.folio.included')})` : ''}{' '}
                {(totals.vat_bands ?? []).length > 1
                  ? (totals.vat_bands ?? [])
                      .map((band: any) => `${Number(band.rate)}% ${money(band.vat)}`)
                      .join(' · ')
                  : null}
                {(totals.vat_bands ?? []).length > 1 ? null : (
                  <>
                    {(totals.vat_bands ?? [])[0]?.rate
                      ? `${Number((totals.vat_bands ?? [])[0].rate)}% `
                      : ''}
                    <strong className="text-black dark:text-white">{money(totals.vat)}</strong>
                  </>
                )}
              </span>
            ) : null}

            {/* The gross is only worth a word where tax made it differ from the
                charges above it. */}
            {Number(totals.gross) !== Number(totals.base) ? (
              <span>
                {t('hotelUi.folio.gross')} <strong className="text-black dark:text-white">{money(totals.gross)}</strong>
              </span>
            ) : null}

            {totals.rounding ? (
              <span>
                {t('hotelUi.folio.rounded')} {money(totals.net)} → {money(totals.rounded)}
              </span>
            ) : null}
          </p>
        ) : null}

        {/* Who allowed it and why, kept beside the figure it explains. A
            discount whose reason lives only in the database is a discount
            nobody at the desk can answer a question about. */}
        {booking?.discount_reason ? (
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t('uiLabel.Discount')}: {booking.discount_reason}
          </p>
        ) : null}

        {/* Whose name the paper will carry, said before it is printed -- a
            desk that has to print to find out prints twice. Only where it is
            not the guest's own, which is the ordinary case and needs no line. */}
        {booking?.bill_name ? (
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t('uiLabel.Bill in the name of')}:{' '}
            <strong className="text-black dark:text-white">{booking.bill_name}</strong>
          </p>
        ) : null}
      </div>

      {/* Checked out and nothing owed: the bill is closed and only Print is
          left. Reopen is for a mistake found afterwards (manager only). */}
      {folio.settled ? (
        <p className="mb-3 flex flex-wrap items-center gap-3 rounded border border-teal-400 bg-teal-50 p-2.5 text-xs text-teal-900 dark:bg-teal-500/15 dark:text-teal-50">
          <strong>{t('uiLabel.This bill is settled and closed. Only Print is allowed.')}</strong>
          {folio.can_reopen ? (
            <ButtonLoading
              onClick={reopenBill}
              buttonLoading={saving}
              label={t('uiLabel.Reopen bill')}
              icon={<FiRepeat size={16} />}
            />
          ) : null}
        </p>
      ) : null}

      <div className="mb-2 flex flex-wrap gap-2">
        {folio.settled ? null : (
        <>
        {/* ⚠️ Not on a walk-in sale. It holds no room and has no nights, so the
            button could only ever answer "every night is billed already" --
            true, and no help to somebody looking for the meal they served.
            What that bill is made of is added by hand, one charge at a time. */}
        {booking?.booking_type !== 'walk_in' ? (
          <ButtonLoading
            onClick={billNights}
            buttonLoading={saving}
            label={
              folio.unbilled_nights
                ? t('uiLabel.Generate Bill')
                : t('uiLabel.Bill Generated')
            }
            variant={folio.unbilled_nights ? 'primary' : 'default'}
            icon={<FiCalendar size={16} />}
            // Billing raises a journal, so an unready chart stops it as surely as
            // having nothing to bill does.
            disabled={!folio.unbilled_nights || !!folio.chart_missing?.length}
          />
        ) : null}
        <ButtonLoading
          onClick={() =>
            setCharge(
              charge
                ? null
                : { charge_type: 'restaurant', description: '', quantity: 1, unit_rate: 0, charge_date: today() },
            )
          }
          label={charge ? t('uiLabel.Close') : t('uiLabel.Add Charge')}
          icon={charge ? <FiX size={16} /> : <FiPlus size={16} />}
          disabled={!!folio.chart_missing?.length}
        />
        <ButtonLoading
          onClick={() => {
            if (payment) {
              setPayment(null);
              return;
            }

            // A fresh form: nothing has been chosen yet, so the one thing to
            // come back to, if the figure stops clearing the bill, is Advance.
            purposeBeforeSettlement.current = PURPOSE_ADVANCE;

            setPayment({
              // ⚠️ THE BOX OPENS ON WHAT IS OWED, so it opens SETTLED. A bill in
              // credit, or one already settled, owes nothing and opens on Advance
              // with an empty box -- see purposeForAmount.
              purpose: purposeForAmount(balance.toFixed(2), balance, PURPOSE_ADVANCE),
              // ⚠️ WHAT IS OWED, ready to take. It is the figure the desk
              // asks the guest for nine times in ten, and it was being
              // read off the corner of the screen and typed back in --
              // which is where a 450 becomes a 45. Still a plain field:
              // a guest paying half, or rounding up, types over it.
              //
              // Blank where nothing is owed. A bill already settled, or
              // one in credit, has no amount to suggest, and a nought
              // sitting in the box reads as a figure somebody meant.
              amount: balance > 0 ? balance.toFixed(2) : '',
              method: 'cash',
              payment_date: trxDate,
              reference: '',
              // The first till on the list, which on a property with one
              // drawer is the only one and saves a decision nobody has.
              // Wrong on a property with several, which is exactly why
              // the field sits beside the amount rather than out of sight.
              coa4_id: tillOptions[0]?.id ?? '',
            });
          }}
          label={payment ? t('uiLabel.Close') : t('hotelUi.folio.receiveMoney')}
          icon={payment ? <FiX size={16} /> : <FiPlus size={16} />}
          disabled={!!folio.chart_missing?.length}
        />
        {/* What comes OFF the bill. Beside the two buttons that put things on
            it, because it is the same kind of act.

            ⚠️ Not offered where it cannot be honoured: a stay already checked
            out has a bill that has been settled and printed, and one on a
            company with no Discount Allowed head has nowhere for the money to
            be debited to. Both are refusals the server would make; offering the
            button anyway would be offering one. */}
        {booking?.status !== 'checked_out'
        && booking?.status !== 'cancelled'
        && folio.can_discount !== false ? (
          <ButtonLoading
            onClick={() =>
              setDiscount(
                discount
                  ? null
                  : {
                      // Whichever way it was given last time, so reopening the
                      // panel shows what is actually on the bill rather than an
                      // empty box beside a discount that exists.
                      mode: Number(booking?.discount_rate) > 0 ? 'percent' : 'amount',
                      discount_rate: Number(booking?.discount_rate) || '',
                      discount_amount: Number(booking?.discount_amount) || '',
                      reason: booking?.discount_reason ?? '',
                    },
              )
            }
            label={
              discount
                ? t('uiLabel.Close')
                : Number(totals?.discount)
                  ? t('uiLabel.Discount…')
                  : t('uiLabel.Give a discount')
            }
            icon={discount ? <FiX size={16} /> : <FiPercent size={16} />}
            disabled={!!folio.chart_missing?.length}
          />
        ) : null}

        {/* Forgiving what a checked-out guest left owing. The server's answer
            (`can_writeoff`) decides: checked out, not moved to a party, a balance
            there, and the permission. */}
        {folio.can_writeoff ? (
          <ButtonLoading
            onClick={() =>
              setWriteOff(writeOff ? null : { amount: balance > 0 ? balance.toFixed(2) : '', reason: '' })
            }
            label={writeOff ? t('uiLabel.Close') : t('hotelUi.folio.writeOffBalance')}
            icon={writeOff ? <FiX size={16} /> : <FiPercent size={16} />}
          />
        ) : null}
        </>
        )}

        {/* ⚠️ Prints what is ON the bill, and does not bill anything on the way.
            A stay whose nights nobody has billed prints an empty table, which
            is correct -- it is what the guest has been charged. Disabled while
            that is the case, so nobody hands a guest a blank sheet. */}
        <ButtonLoading
          onClick={() =>
            printPaper(
              `${API_HOTEL_FOLIO_URL}/${id}/bill-paper`,
              'hotel_bill',
              t('hotelUi.folio.billTitle', { no: booking?.booking_no ?? '' }),
            )
          }
          buttonLoading={fetchingPaper}
          label={t('uiLabel.Print Bill')}
          icon={<FiPrinter size={16} />}
          disabled={!folio.lines?.length}
        />
        {/* The letter size the bill and the money receipts go out in. Beside
            the button, because it is chosen at the moment of printing, and
            remembered on this computer so it is chosen once per printer rather
            than once per bill. */}
        <div className="w-40" title={t('hotelUi.folio.fontSizeTitle')}>
          <DropdownCommon
            id="bill_font_size"
            name="bill_font_size"
            data={[
              { id: '', name: t('hotelUi.folio.fontAsDesigned') },
              ...BILL_FONT_SIZES.map((size) => ({
                id: String(size),
                name: t('hotelUi.folio.fontPx', { n: size }),
              })),
            ]}
            value={billFontSize}
            onChange={(e: any) => chooseBillFontSize(e.target.value)}
          />
        </div>
        {/* The way out, from the screen where the money was settled.

            ⚠️ Only on a checked-in stay. It is a link rather than the act
            itself: check-out releases beds and bills the remainder, and
            those are decisions taken on a screen that shows them, not on a
            button beside the laundry. */}
        {booking?.status === 'checked_in' ? (
          <ButtonLoading
            onClick={() => navigate(`${routes.hotel_booking_check_out}/${id}`)}
            label={t('uiLabel.Check out')}
            icon={<FiLogOut size={16} />}
          />
        ) : null}

        {/* A guest moved to another room mid-stay. The billed nights keep
            their lines and vouchers; only the room they name changes -- which
            is why this lives beside the bill and not only on the list. */}
        {['confirmed', 'checked_in'].includes(booking?.status) && booking?.booking_type !== 'walk_in' ? (
          <ButtonLoading
            onClick={() => setMovingRoom(booking)}
            label={t('uiLabel.Move room')}
            icon={<FiMove size={16} />}
          />
        ) : null}

        {/* "Bill it to my office" -- §6.4. Only where something is actually
            outstanding: a settled bill has nothing to move, and offering the
            button anyway would be offering a refusal. */}
        {Number(bill?.outstanding ?? 0) > 0 ? (
          <ButtonLoading
            onClick={() =>
              setMoving(
                moving
                  ? null
                  : {
                      // ⚠️ OPENS ON WHOEVER HOLDS IT NOW. It used to open empty
                      // however the bill stood, and a desk that had moved the
                      // bill to a company an hour ago reopened the panel to a
                      // blank box and read it as "not saved". The box says who
                      // has it; picking somebody else is the move.
                      party: bill?.carried && bill?.owed_by
                        ? { value: String(bill.owed_by.id), label: bill.owed_by.name }
                        : null,
                      reason: '',
                    },
              )
            }
            label={moving ? t('uiLabel.Close') : t('hotelUi.folio.billTo')}
            icon={moving ? <FiX size={16} /> : <FiRepeat size={16} />}
          />
        ) : null}

        {/* Whose NAME goes on the paper (§40) -- not who pays, which is the
            button before it. Offered after check-out too: the guest who rings
            the next day wanting the bill in the company's name is ordinary,
            and nothing about the money changes with the name. Only a stay that
            never happened has no bill to name. */}
        {booking?.status !== 'cancelled' && booking?.status !== 'expired' && !folio.settled ? (
          <ButtonLoading
            onClick={() => setNaming(naming === null ? booking?.bill_name ?? '' : null)}
            label={
              naming !== null
                ? t('uiLabel.Close')
                : booking?.bill_name
                  ? t('hotelUi.folio.nameOnBillMore')
                  : t('uiLabel.Name on the bill')
            }
            icon={naming !== null ? <FiX size={16} /> : <FiTag size={16} />}
          />
        ) : null}
      </div>

      {/* Who owes this bill. Shown whenever it is not the guest, because a bill
          on a company's account looks exactly like one on the guest's until
          somebody says otherwise -- and the difference is who gets chased. */}
      {bill?.carried ? (
        <p className="mb-3 rounded border border-primary bg-blue-50 p-2.5 text-xs text-blue-900 dark:border-secondary dark:bg-secondary/15 dark:text-blue-50">
          <strong>{t('hotelUi.folio.billIsOwedBy', { name: bill.owed_by?.name ?? '' })}</strong>{' '}
          {t('hotelUi.folio.outstandingOnAccount', { amount: money(bill.outstanding) })}
        </p>
      ) : null}

      {moving ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">
            {t('uiLabel.Move this bill')}
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {/* Labelled the way InputElement labels its own field, so the two
                labels sit on one line and the two boxes under them do too. */}
            <div className="flex flex-col text-left">
              <label htmlFor="bill_to_party_id" className={FIELD_LABEL}>
                {t('uiLabel.To whom')}
              </label>
              <DdlMultiline
                id="bill_to_party_id"
                name="to_party_id"
                fetchOptions={findParties}
                defaultOptions
                value={moving.party}
                onSelect={(chosen: any) => setMoving({ ...moving, party: chosen })}
                placeholder={t('hotelUi.folio.searchParty')}
              />
              {/* ⚠️ The way back, and §6.4 requires it: without one, a company
                  named by mistake means cancelling the whole bill and typing it
                  again. */}
              {bill?.carried ? (
                <button
                  type="button"
                  onClick={() => setMoving({ ...moving, party: null })}
                  className="mt-1 text-xs font-medium text-primary hover:underline dark:text-secondary"
                >
                  {t('hotelUi.folio.orMoveBackToGuest')}
                </button>
              ) : null}
            </div>

            <InputElement
              id="bill_transfer_reason"
              name="reason"
              label={t('uiLabel.Why, for the record')}
              placeholder={t('hotelUi.folio.transferPlaceholder')}
              value={moving.reason ?? ''}
              onChange={(e: any) => setMoving({ ...moving, reason: e.target.value })}
            />
          </div>

          {/* ⚠️ The two rules people expect to be otherwise, said where the
              decision is made rather than in a manual. */}
          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {t('hotelUi.folio.moveNoteA')} <strong>{money(bill?.outstanding)}</strong>{' '}
            {t('hotelUi.folio.moveNoteB')}{' '}
            <strong>{t('hotelUi.folio.nothingRepriced')}</strong> {t('hotelUi.folio.moveNoteC')}
          </p>

          <div className="mt-3">
            {/* The icon says who ends up paying, which is what the label says too.

                ⚠️ Disabled while the box still names whoever holds the bill
                now: the panel opens on them, and "Move it to Akij" on a bill
                that is already Akij's is a press the server would refuse. The
                label says where the bill stands instead. */}
            {(() => {
              const holder = bill?.carried && bill?.owed_by ? String(bill.owed_by.id) : null;
              const unchanged = (moving.party?.value ?? null) === holder;

              return (
                <ButtonLoading
                  onClick={moveBill}
                  buttonLoading={saving}
                  disabled={unchanged}
                  icon={
                    moving.party ? (
                      <FiBriefcase className="h-5 w-5" />
                    ) : (
                      <FiUser className="h-5 w-5" />
                    )
                  }
                  label={
                    unchanged && moving.party
                      ? t('hotelUi.folio.alreadyHolder', { name: moving.party.label })
                      : moving.party
                        ? t('hotelUi.folio.moveItTo', { name: moving.party.label })
                        : t('hotelUi.folio.moveItBack')
                  }
                  variant="primary"
                />
              );
            })()}
          </div>

          {bill?.history?.length ? (
            <div className="mt-3 border-t border-[rgb(var(--c-border))] pt-2 text-xs">
              <div className="mb-1 font-medium text-black dark:text-white">{t('hotelUi.folio.whereItHasBeen')}</div>
              {bill.history.map((row: any) => (
                <div key={row.id} className="text-gray-600 dark:text-gray-300">
                  {formatDayMonthYear(row.date)}: {row.from} → {row.to}, {money(row.amount)}
                  {row.voucher_no ? (
                    <span className="ml-1 font-mono text-[0.65rem]">{row.voucher_no}</span>
                  ) : null}
                  {row.reason ? <span className="ml-1 italic">— {row.reason}</span> : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {naming !== null ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">
            {t('uiLabel.Name on the bill')}
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <InputElement
              id="bill_name"
              name="bill_name"
              label={t('uiLabel.Bill in the name of')}
              placeholder={t('hotelUi.folio.billNamePlaceholder')}
              value={naming}
              onChange={(e: any) => setNaming(e.target.value)}
              onKeyDown={(e: any) => {
                if (e.key === 'Enter') saveBillName(naming);
              }}
            />
          </div>

          {/* ⚠️ The distinction people get wrong, said where the box is. A
              bill in a company's name and a bill on a company's account look
              the same on paper and are not the same in the books. */}
          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {t('hotelUi.folio.nameNoteA')}{' '}
            <strong>{t('hotelUi.folio.nobodyElseOwes')}</strong> {t('hotelUi.folio.nameNoteB')}{' '}
            <em>{t('hotelUi.folio.billItTo')}</em> {t('hotelUi.folio.nameNoteC')}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <ButtonLoading
              onClick={() => saveBillName(naming)}
              buttonLoading={saving}
              icon={<FiTag className="h-5 w-5" />}
              label={
                naming.trim()
                  ? t('hotelUi.folio.billToName', { name: naming.trim() })
                  : t('hotelUi.folio.backToGuestName')
              }
              variant="primary"
            />
            {/* The way back, where a name is already on it: one press rather
                than clearing a box and guessing that an empty save means "none". */}
            {booking?.bill_name && naming.trim() ? (
              <button
                type="button"
                onClick={() => saveBillName('')}
                className="text-xs font-medium text-primary hover:underline dark:text-secondary"
              >
                {t('hotelUi.folio.orBackToGuestName')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {charge ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">{t('hotelUi.folio.aCharge')}</div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
            <DropdownCommon
              id="charge_type"
              name="charge_type"
              label={t('uiLabel.For')}
              data={chargeOptions}
              value={charge.charge_type}
              onChange={(e: any) => {
                const picked = e.target.value;
                // The suggested rate fills the box in, and only where the box
                // has not been typed into: overwriting a figure somebody just
                // entered because they corrected the charge type would be worse
                // than not suggesting at all.
                const suggested = chargeOptions.find((one: any) => one.id === picked)?.default_rate;

                setCharge({
                  ...charge,
                  charge_type: picked,
                  unit_rate: Number(charge.unit_rate) ? charge.unit_rate : (suggested ?? 0),
                });
              }}
              description={t('hotelUi.folio.roomRentNote')}
            />
            <div className="md:col-span-2">
              <InputElement
                id="charge_description"
                name="description"
                label={t('uiLabel.What for')}
                placeholder={t('hotelUi.folio.chargePlaceholder')}
                value={charge.description}
                onChange={(e: any) => setCharge({ ...charge, description: e.target.value })}
              />
            </div>
            <InputElement
              id="charge_quantity"
              name="quantity"
              label={t('uiLabel.Quantity')}
              type="number"
              min={0}
              value={String(charge.quantity)}
              onChange={(e: any) => setCharge({ ...charge, quantity: e.target.value })}
            />
            <InputElement
              id="charge_rate"
              name="unit_rate"
              label={t('uiLabel.Rate')}
              type="number"
              min={0}
              value={String(charge.unit_rate)}
              onChange={(e: any) => setCharge({ ...charge, unit_rate: e.target.value })}
            />
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-5">
            <InputDatePicker
              id="charge_date"
              name="charge_date"
              label={t('uiLabel.On')}
              selectedDate={localDate(charge.charge_date)}
              setSelectedDate={(d: Date | null) => setCharge({ ...charge, charge_date: asText(d) })}
              setCurrentDate={(d: Date | null) => setCharge({ ...charge, charge_date: asText(d) })}
              className="w-full"
            />
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t('hotelUi.folio.lineNote')}
          </p>
          <div className="mt-3">
            <ButtonLoading
              onClick={saveCharge}
              buttonLoading={saving}
              icon={<FiPlus className="h-5 w-5" />}
              label={t('uiLabel.Add to the bill')}
              variant="primary"
            />
          </div>
        </div>
      ) : null}

      {writeOff ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">
            {t('uiLabel.Write off what is owing')}
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <InputElement
              id="writeoff_amount"
              name="amount"
              label={t('uiLabel.Amount')}
              type="number"
              min={0}
              max={balance > 0 ? balance : undefined}
              value={writeOff.amount}
              onChange={(e: any) => setWriteOff({ ...writeOff, amount: e.target.value })}
              description={t('hotelUi.folio.upTo', { amount: money(balance) })}
            />

            <div className="md:col-span-3">
              <InputElement
                id="writeoff_reason"
                name="reason"
                label={t('uiLabel.Why')}
                placeholder={t('hotelUi.folio.writeOffPlaceholder')}
                value={writeOff.reason}
                onChange={(e: any) => setWriteOff({ ...writeOff, reason: e.target.value })}
                description={t('hotelUi.folio.keptWithWho')}
              />
            </div>
          </div>

          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {t('hotelUi.folio.debitedTo')} <strong>{t('hotelUi.folio.hotelDiscountAllowed')}</strong>{' '}
            {t('hotelUi.folio.writeOffNoteB')}
          </p>

          <div className="mt-3">
            <ButtonLoading
              onClick={saveWriteOff}
              buttonLoading={saving}
              label={t('uiLabel.Write off')}
              variant="primary"
            />
          </div>
        </div>
      ) : null}

      {discount ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">
            {t('uiLabel.Discount on this bill')}
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <DropdownCommon
              id="discount_mode"
              name="mode"
              label={t('uiLabel.Given as')}
              data={[
                { id: 'percent', name: t('hotelUi.folio.aPercentage') },
                { id: 'amount', name: t('hotelUi.folio.anAmount') },
              ]}
              value={discount.mode}
              onChange={(e: any) => setDiscount({ ...discount, mode: e.target.value })}
              description={t('hotelUi.folio.percentFollows')}
            />

            {discount.mode === 'percent' ? (
              <InputElement
                id="discount_rate"
                name="discount_rate"
                label={t('uiLabel.Percent off')}
                type="number"
                min={0}
                max={100}
                value={String(discount.discount_rate ?? '')}
                onChange={(e: any) => setDiscount({ ...discount, discount_rate: e.target.value })}
                description={t('hotelUi.folio.ofTheGross')}
              />
            ) : (
              <InputElement
                id="discount_amount"
                name="discount_amount"
                label={t('uiLabel.Amount off')}
                type="number"
                min={0}
                value={String(discount.discount_amount ?? '')}
                onChange={(e: any) => setDiscount({ ...discount, discount_amount: e.target.value })}
                description={t('hotelUi.folio.neverMoreThanBill')}
              />
            )}

            <div className="md:col-span-2">
              <InputElement
                id="discount_reason"
                name="reason"
                label={t('uiLabel.Why')}
                placeholder={t('hotelUi.folio.discountPlaceholder')}
                value={discount.reason ?? ''}
                onChange={(e: any) => setDiscount({ ...discount, reason: e.target.value })}
                description={t('hotelUi.folio.keptOnBooking')}
              />
            </div>
          </div>

          {/* What this discount does to the money, while it is typed -- worked out
              the way the server's Booking::discountOn does it: a percentage of
              the gross rounded to the paisa, an amount never more than the gross. */}
          {(() => {
            const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
            const gross = Number(totals?.gross ?? 0);
            const typed =
              discount.mode === 'percent'
                ? round2((gross * Number(discount.discount_rate || 0)) / 100)
                : round2(Number(discount.discount_amount || 0));
            const off = Math.max(0, Math.min(typed, gross));
            const net = round2(gross - off);
            const paid = Number(folio.paid ?? 0);
            const writtenOff = Number(folio.written_off ?? 0);
            const left = round2(net - paid - writtenOff);
            const before = Number(totals?.discount ?? 0);
            const rate = discount.mode === 'percent'
              ? Number(discount.discount_rate || 0)
              : gross > 0 ? round2((off / gross) * 100) : 0;
            const row = 'flex justify-between gap-6 py-0.5';

            return (
              <div className="mt-3 max-w-md rounded border border-[rgb(var(--c-border))] bg-gray-50 p-3 text-sm dark:bg-white/5">
                <div className={row}>
                  <span>{t('uiLabel.Bill before discount (VAT incl.)')}</span>
                  <span>{money(gross)}</span>
                </div>
                {before > 0 && round2(before) !== off ? (
                  <div className={`${row} text-xs text-gray-500 dark:text-gray-400`}>
                    <span>{t('uiLabel.Earlier discount')}</span>
                    <span>{money(before)} → {money(off)}</span>
                  </div>
                ) : null}
                <div className={`${row} text-primary dark:text-secondary`}>
                  <span>
                    {t('uiLabel.Discount')} {rate ? `${rate}%` : ''}
                  </span>
                  <span>− {money(off)}</span>
                </div>
                <div className={`${row} border-t border-[rgb(var(--c-border))] font-semibold text-black dark:text-white`}>
                  <span>{t('uiLabel.Bill after discount')}</span>
                  <span>{money(net)}</span>
                </div>
                <div className={row}>
                  <span>{t('uiLabel.Already received')}</span>
                  <span>− {money(paid)}</span>
                </div>
                {writtenOff > 0 ? (
                  <div className={row}>
                    <span>{t('uiLabel.Written off')}</span>
                    <span>− {money(writtenOff)}</span>
                  </div>
                ) : null}
                <div
                  className={`${row} border-t border-[rgb(var(--c-border))] font-semibold ${
                    left < 0 ? 'text-danger dark:text-red-400' : 'text-black dark:text-white'
                  }`}
                >
                  <span>{left < 0 ? t("uiLabel.Guest's credit (to refund)") : t('uiLabel.Still owed')}</span>
                  <span>{money(Math.abs(left))}</span>
                </div>

                {typed > gross ? (
                  <p className="mt-2 text-xs text-warning">
                    {t('uiLabel.More than the bill — the discount stops at the bill itself.')}
                  </p>
                ) : null}

                {/* A percentage follows the nights billed later; an amount stays. */}
                {Number(folio.unbilled_nights) > 0 ? (
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    {folio.unbilled_nights}{' '}
                    {t('uiLabel.nights are not billed yet. A percentage will cover them too; an amount will not.')}
                  </p>
                ) : null}
              </div>
            );
          })()}

          {/* ⚠️ Said plainly, because it is the part that surprises people. The
              discount comes off the GROSS -- the tax is worked out on the full
              tariff first -- and where the nights are already in the books,
              saving this writes a voucher of its own rather than editing one. */}
          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {t('hotelUi.folio.discountNoteA')} {t('hotelUi.folio.debitedTo')}{' '}
            <strong>{t('hotelUi.folio.hotelDiscountAllowed')}</strong>
            {t('hotelUi.folio.discountNoteB')}
            {Number(totals?.discount) ? ` ${t('hotelUi.folio.removeNote')}` : ''}
          </p>

          <div className="mt-3">
            <ButtonLoading
              onClick={saveDiscount}
              buttonLoading={saving}
              icon={<FiPercent className="h-5 w-5" />}
              label={
                (discount.mode === 'percent'
                  ? Number(discount.discount_rate)
                  : Number(discount.discount_amount)) > 0
                  ? t('hotelUi.folio.allowDiscount')
                  : t('hotelUi.folio.removeDiscount')
              }
              variant="primary"
            />
          </div>
        </div>
      ) : null}

      {payment ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">{t('hotelUi.folio.money')}</div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
            <DropdownCommon
              id="payment_purpose"
              name="purpose"
              label={t('uiLabel.What for')}
              data={PURPOSE_OPTIONS.map((one) => ({ ...one, name: t(one.name) }))}
              value={payment.purpose}
              onChange={(e: any) => {
                const chosen = e.target.value;

                // Remembered so the automatic choice can be given back when the
                // figure stops clearing the bill. Settlement itself is not
                // remembered: it is the automatic answer, never a previous one
                // to restore.
                if (chosen !== PURPOSE_SETTLEMENT) purposeBeforeSettlement.current = chosen;

                setPayment({ ...payment, purpose: chosen });
              }}
            />
            <InputElement
              id="payment_amount"
              name="amount"
              label={t('uiLabel.Amount')}
              type="number"
              min={0}
              value={String(payment.amount)}
              onChange={(e: any) => setPayment({ ...payment, amount: e.target.value })}
            />
            <DropdownCommon
              id="payment_method"
              name="method"
              label={t('uiLabel.How')}
              data={METHOD_OPTIONS.map((one) => ({ ...one, name: t(one.name) }))}
              value={payment.method}
              onChange={(e: any) => setPayment({ ...payment, method: e.target.value })}
            />
            <InputDatePicker
              id="payment_date"
              name="payment_date"
              label={t('uiLabel.On')}
              selectedDate={localDate(payment.payment_date)}
              setSelectedDate={(d: Date | null) => setPayment({ ...payment, payment_date: asText(d) })}
              setCurrentDate={(d: Date | null) => setPayment({ ...payment, payment_date: asText(d) })}
              className="w-full"
            />
            <InputElement
              id="payment_reference"
              name="reference"
              label={t('uiLabel.Reference')}
              placeholder={t('hotelUi.folio.chequePlaceholder')}
              value={payment.reference ?? ''}
              onChange={(e: any) => setPayment({ ...payment, reference: e.target.value })}
            />
          </div>

          {/* ⚠️ Said the moment the figure is too big, and in the server's own
              words -- one rule, one sentence. Save is disabled below while it
              stands, so the round trip is never made in the first place. */}
          {paymentOverpaid ? (
            <p className="mt-2 text-xs font-medium text-danger dark:text-red-400">
              {t(AMOUNT_EXCEEDS_BALANCE)}
            </p>
          ) : null}

          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-5">
            {/* ⚠️ The ACCOUNT, which is not the same question as "How" above.
                Method is how the guest handed it over; this is which of the
                hotel's own drawers it ended up in, and it is what the voucher
                is written against. A card payment is a bank account. */}
            <div className="md:col-span-2">
              <DropdownCommon
                id="payment_coa4_id"
                name="coa4_id"
                label={t('uiLabel.Into which account')}
                data={tillOptions}
                value={payment.coa4_id ?? ''}
                onChange={(e: any) => setPayment({ ...payment, coa4_id: e.target.value })}
                description={
                  payment.purpose === 'refund'
                    ? t('hotelUi.folio.refundAccount')
                    : t('hotelUi.folio.voucherHead')
                }
              />
            </div>
          </div>

          {/* ⚠️ The one thing about this form that somebody could get wrong,
              said where the money is being taken rather than in a manual. */}
          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {t('hotelUi.folio.advanceNoteA')} <strong>{t('hotelUi.folio.receiptNotVat')}</strong>{' '}
            {t('hotelUi.folio.advanceNoteB')}
          </p>

          <div className="mt-3">
            {/* Money in or money out, which is the only thing the two labels differ on. */}
            <ButtonLoading
              onClick={savePayment}
              buttonLoading={saving}
              // ⚠️ Not offered while the figure is over the balance. The refusal
              // is the server's, but a button that would only be refused is a
              // button that teaches the clerk to distrust the screen.
              disabled={paymentOverpaid}
              icon={
                payment.purpose === 'refund' ? (
                  <FiUpload className="h-5 w-5" />
                ) : (
                  <FiDownload className="h-5 w-5" />
                )
              }
              label={
                payment.purpose === 'refund'
                  ? t('hotelUi.folio.giveItBack')
                  : t('hotelUi.folio.takeTheMoney')
              }
              variant="primary"
            />
          </div>
        </div>
      ) : null}

      <div className="mb-2 text-sm font-medium text-black dark:text-white">{t('hotelUi.folio.theBill')}</div>
      <Table
        columns={lineColumns}
        data={foldBill(folio.lines ?? [])}
        noDataMessage={
          booking?.booking_type === 'walk_in'
            ? t('hotelUi.folio.emptyWalkIn')
            : t('hotelUi.folio.emptyRooms')
        }
      />

      <div className="mb-2 mt-5 text-sm font-medium text-black dark:text-white">{t('hotelUi.folio.money')}</div>
      <Table
        columns={paymentColumns}
        data={folio.payments ?? []}
        noDataMessage={t('hotelUi.folio.nothingTaken')}
      />

      <MoveRoomDialog
        booking={movingRoom}
        onClose={() => setMovingRoom(null)}
        // The bill's lines now name another room. Read again rather than
        // patched -- see folioRead.
        onMoved={() => {
          if (id) dispatch(folioRead(Number(id)));
        }}
      />

      {/* Mounted only while a paper is on its way to the printer. It has to be
          in the DOM for react-to-print to copy it, and it must not be seen on
          screen -- the desk asked for paper, not for a preview. */}
      <div className="hidden">
        {paper ? (
          <DocumentPrint ref={paperRef} template={paper.template} data={paper.data} />
        ) : null}
      </div>
    </div>
  );
};

export default FolioScreen;
