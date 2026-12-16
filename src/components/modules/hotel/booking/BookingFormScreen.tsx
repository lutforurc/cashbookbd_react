import { CARD } from '../../../../theme/surfaceStyles';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiSave, FiSearch, FiX } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputElement from '../../../utils/fields/InputElement';
import InputDatePicker from '../../../utils/fields/DatePicker';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';

import httpService from '../../../services/httpService';
import { API_HOTEL_GUEST_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import PropertyGrid from '../PropertyGrid';
import {
  BOOKING_COLOUR_MODES,
  ColourMode,
  buildTypeIndex,
  lookOf,
} from '../layoutPalette';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import { buildingDdl } from '../hotelSetupSlice';
import { clockTime, money, useDebounced, localDate } from '../setupHelpers';
import { DdlOption, LayoutBuilding, LayoutRoom, LayoutSeat } from '../types';
import {
  availabilityRead,
  bookingRead,
  bookingSave,
  bookingUpdate,
  clearAvailability,
  hallsRead,
  tillList,
} from './bookingSlice';
import { BookingType, StayKind } from './types';
import formatDate from '../../../utils/utils-functions/formatDate';
import { hasPermission } from '../../../utils/permissionChecker';
import { handleInputKeyDown } from '../../../utils/utils-functions/handleKeyDown';
import GuestProfileDrawer, { GuestKey } from './GuestProfileDrawer';
import HallCards from './HallCards';

/**
 * Taking a booking, and changing one -- its own page.
 *
 * ⚠️ IT USED TO BE A PANEL ON THE LIST, folded out above the table, and it had
 * outgrown that by a long way. What is on this page is the availability grid
 * for a whole property, the halls with their sittings, and the details of the
 * party: on a laptop the list ended up far below the fold, and the form itself
 * had no address at all -- half filled in, it could not be reopened, the
 * browser's Back closed nothing, and nobody could send a colleague a link to
 * the booking they were arguing about.
 *
 * The rest of the module already worked this way: checking in, the bill and
 * checking out are each their own page with the booking's id on the end. This
 * is the one that was left behind.
 *
 * ⚠️ WHAT IT MUST NOT PRETEND, unchanged from when it was a panel: the
 * availability grid is what was free at the moment it was read. Nothing here
 * holds anything, two clerks may be looking at the same free room, and the
 * claim happens at the server against the unique key. So the grid is thrown
 * away the moment a date changes, a clash on save is shown as the server's own
 * sentence -- somebody took it while this form was open, and NOTHING was
 * booked -- and changing a date drops what was picked rather than keeping it
 * against nights nobody has checked.
 *
 * ⚠️ The two rents are never derived from each other (2.8). This screen adds up
 * what was picked; it never divides a room rate across beds, and never sums
 * beds into a room rate.
 */

// In these option lists `name` holds a translation key; t() is applied where
// the list is drawn, so a change of language reaches it.
const TYPE_OPTIONS: { id: BookingType; name: string }[] = [
  { id: 'individual', name: 'hotelUi.bookingTypes.individual' },
  { id: 'group', name: 'uiLabel.Group' },
  // The bill goes to a company and the money comes later (6.4), so it needs a
  // payer to point at. The server refuses a corporate booking that names none.
  { id: 'corporate', name: 'hotelUi.bookingTypes.corporate' },
  // ⚠️ A sale with no room behind it -- somebody who walks in for a meal. It
  // takes no room, bed or hall, holds no inventory and is never checked in;
  // what it has is a folio and a bill, which is the whole reason it exists:
  // the restaurant's money lands where the room's does, under the same charge
  // types, on the same reports.
  { id: 'walk_in', name: 'hotelUi.bookingTypes.walkInNoRoom' },
];

const STATUS_OPTIONS = [
  { id: 'confirmed', name: 'uiLabel.Confirmed' },
  { id: 'hold', name: 'hotelUi.bookingTypes.tentativeHold' },
];

/**
 * Whether the room is charged for.
 *
 * ⚠️ The two unpaid kinds never bill the rent -- no folio line, no voucher,
 * no VAT -- while holding the room exactly as a paid stay does, so it is
 * occupied on the grid, known to housekeeping and on the police register. The
 * performance report keeps them in occupancy and out of ADR and RevPAR.
 *
 * Drawn only for somebody holding hotel.booking.complimentary: a free room is
 * a discount by another name, and the receptionist who takes bookings does
 * not hand rooms out for nothing. The server checks the same permission.
 */
const STAY_KIND_OPTIONS: { id: StayKind; name: string }[] = [
  { id: 'paid', name: 'uiLabel.Paid' },
  { id: 'complimentary', name: 'hotelUi.bookingTypes.complimentary' },
  { id: 'house_use', name: 'hotelUi.bookingTypes.houseUse' },
];

/** An option list with its keys turned into words. */
const translated = (options: { id: string; name: string }[], t: (key: string) => string) =>
  options.map((one) => ({ ...one, name: t(one.name) }));

const asDate = (value?: string | null) => localDate(value);

const asText = (date: Date | null) => {
  if (!date) return '';

  // Local parts, not toISOString(): a night is a calendar date at the desk, and
  // converting through UTC moves it a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const today = () => asText(new Date());

const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);

  return asText(date);
};

/**
 * A number of hours as somebody says it -- "an hour", "two days".
 *
 * ⚠️ The form used to say "seven days" in fixed words. The property holds its
 * rooms for as long as its own branch settings say, and a screen that names a
 * different number is a screen the desk will believe over the sweep.
 */
const holdLength = (t: (key: string, options?: any) => string, hours?: number): string => {
  if (!hours || hours < 1) return t('hotelUi.bookingForm.holdWhile');
  if (hours === 1) return t('hotelUi.bookingForm.holdHour');
  if (hours < 24) return t('hotelUi.bookingForm.holdHours', { n: hours });
  if (hours % 24 !== 0) return t('hotelUi.bookingForm.holdHours', { n: hours });

  const days = hours / 24;

  return days === 1 ? t('hotelUi.bookingForm.holdDay') : t('hotelUi.bookingForm.holdDays', { n: days });
};

const blankBooking = () => ({
  check_in_date: today(),
  check_out_date: tomorrow(),
  booking_type: 'individual' as BookingType,
  stay_kind: 'paid' as StayKind,
  stay_kind_reason: '',
  status: 'confirmed',
  booker_name: '',
  booker_mobile: '',
  stated_adults: 1,
  stated_children: 0,
  notes: '',
  // Money taken while booking -- an ADVANCE, the same receipt Folio > Receive
  // Money writes. Empty means none.
  advance_amount: '',
  advance_method: 'cash',
  advance_coa4_id: '',
  advance_reference: '',
});

const ADVANCE_METHOD_OPTIONS = [
  { id: 'cash', name: 'uiLabel.Cash' },
  { id: 'bank', name: 'uiLabel.Bank' },
  { id: 'card', name: 'hotelUi.bookingForm.card' },
  { id: 'mobile', name: 'uiLabel.Mobile' },
];

/** Which accounts "Into which account" lists for each way of paying; null = all. */
const ADVANCE_SIDE: Record<string, 'cash' | 'bank' | null> = {
  cash: 'cash',
  bank: 'bank',
  card: 'bank',
  mobile: null,
};

const BookingFormScreen = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const location = useLocation();

  /** Present on the edit route, absent on the new one. That is the whole of it. */
  const { id } = useParams();

  // One selector per value -- useSelector compares by reference, so a selector
  // building an object would re-render on every action dispatched anywhere.
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const availability = useSelector((state: any) => state.hotelBooking.availability);
  const halls = useSelector((state: any) => state.hotelBooking.halls);
  const checking = useSelector((state: any) => state.hotelBooking.checking);
  const saving = useSelector((state: any) => state.hotelBooking.saving);
  const buildingOptions = useSelector((state: any) => state.hotelSetup.buildingOptions);
  const times = useSelector((state: any) => state.hotelBooking.times);
  const settings = useSelector((state: any) => state.settings);

  // May this person give a room for nothing? Decides whether the Stay box is
  // drawn at all -- see STAY_KIND_OPTIONS.
  const mayGiveRooms = hasPermission(settings?.data?.permissions ?? [], 'hotel.booking.complimentary');

  // May this person take money? The same permission as Folio > Receive Money,
  // because an advance taken here is that same receipt and voucher.
  const mayTakeMoney = hasPermission(settings?.data?.permissions ?? [], 'hotel.folio.bill');
  const tills = useSelector((state: any) => state.hotelBooking.tills);

  const branches: any[] = branchDdlData?.protectedData?.data ?? [];

  /**
   * Which property this booking is for.
   *
   * ⚠️ Carried in the address rather than assumed. The list knows which
   * property it was showing; opened cold from a pasted link this page would
   * otherwise fall back to the signed-in user's own -- and take a booking on
   * the wrong site without saying so.
   */
  const [branchId, setBranchId] = useState<number | null>(
    Number(new URLSearchParams(location.search).get('branch')) || user?.branch_id || null,
  );

  const [form, setForm] = useState<any>(id ? null : blankBooking());

  /** The guest whose history is open -- see GuestProfileDrawer. */
  const [profileOf, setProfileOf] = useState<GuestKey | null>(null);
  const [building, setBuilding] = useState('');
  const [picked, setPicked] = useState<number[]>([]);

  // Beds are their own selection, kept apart from rooms because the server
  // takes them apart: room_ids are let whole, seat_ids one bed at a time, and
  // folding them into one list would lose which is which.
  const [pickedSeats, setPickedSeats] = useState<number[]>([]);

  /**
   * The sittings taken, as (hall, date, sitting).
   *
   * ⚠️ A HALL IS NOT A ROOM WITH A CHECKBOX. A room is picked once for the
   * whole stay; a hall is picked per DAY -- the evening of the 28th and the
   * evening of the 29th are two different things to sell, and a wedding takes
   * one of them and not the other.
   */
  const [pickedSittings, setPickedSittings] = useState<
    { resource_id: number; slot_id: number; date: string; hall: string; sitting: string; rent: number }[]
  >([]);

  // Whose beds are on show. One room at a time -- six dormitories opened at
  // once is a wall of beds under a grid that was drawn to be glanced at.
  const [openBeds, setOpenBeds] = useState<LayoutRoom | null>(null);
  // Arriving and leaving on the same date: a day booking. Only halls are sold
  // by the day (by the shift) -- a room still needs a night, so the room read
  // is not made and the halls are shown on their own.
  const [dayOnly, setDayOnly] = useState(false);

  /**
   * What dropping these nights would cost, read before the clerk confirms.
   *
   * ⚠️ A BILLED NIGHT DROPPED IS MONEY LEFT ON THE BILL. Nothing takes a line
   * off a folio -- a credit note is §6.2 and is not built -- so the server
   * refuses it, and this is where the refusal is put in front of somebody.
   */
  /**
   * The company a corporate booking is billed to.
   *
   * ⚠️ Held as the whole chosen option, not just its id, because the picker
   * needs the label back to show what was chosen. Only the id is sent.
   */
  const [billedTo, setBilledTo] = useState<any>(null);

  /**
   * Who this telephone number turned out to be, if anybody.
   *
   * Kept so the form can SAY it recognised them. Filling the name silently
   * would look like the box typing itself, and a clerk who did not notice
   * would not know to check it is still the right person on the line.
   */
  const [returning, setReturning] = useState<any>(null);

  const [warning, setWarning] = useState<any>(null);

  /**
   * What this booking held when it was opened for editing.
   *
   * ⚠️ ITS OWN ROOMS COME BACK MARKED "BOOKED" -- by itself. The grid kills
   * booked tiles so nobody takes a room somebody else has, which is right for a
   * new booking and wrong here: the clerk could not untick them, so nothing
   * could ever be dropped.
   */
  const [heldRooms, setOwnRooms] = useState<number[]>([]);
  // ⚠️ And its own BEDS, for the same reason: a dormitory booking's beds come
  // back "booked" by itself, and without this none of them could be let go.
  const [heldSeats, setOwnSeats] = useState<number[]>([]);
  /** The nights the booking held when it was opened -- see ownRooms below. */
  const [heldStay, setHeldStay] = useState<{ from: string; to: string } | null>(null);
  const [ownSittings, setOwnSittings] = useState<string[]>([]);

  // What the tiles are painted by. Availability first, because that is the
  // question being asked here.
  const [mode, setMode] = useState<ColourMode>('booking_state');

  /** Still fetching the booking this page was opened on. */
  const [reading, setReading] = useState(Boolean(id));

  useEffect(() => {
    dispatch(getDdlProtectedBranch());

    // ⚠️ The grid belongs to this page and dies with it. Left in the store it
    // would be the next booking's opening screen -- rooms read for last week's
    // dates, drawn as though somebody had just asked.
    return () => {
      dispatch(clearAvailability());
    };
  }, [dispatch]);

  // An account with no property of its own -- a platform administrator looking
  // at a tenant -- would otherwise sit waiting for a selection it never makes.
  useEffect(() => {
    if (branchId || branches.length !== 1) return;

    setBranchId(Number(branches[0].id));
  }, [branches, branchId]);

  useEffect(() => {
    if (!branchId) return;

    dispatch(buildingDdl({ branch_id: branchId }));
  }, [dispatch, branchId]);

  /**
   * Where Back and Save go.
   *
   * The list keeps its filters and its page in ITS OWN address, so the way back
   * is the address that was left rather than a bare /hotel/bookings: a clerk
   * who was on page three of the held bookings lands on page three of the held
   * bookings.
   */
  const backTo = (kind?: string) => {
    const from = (location.state as any)?.from as string | undefined;
    const [path, query] = String(from ?? routes.hotel_bookings).split('?');
    const params = new URLSearchParams(query ?? '');

    // ⚠️ A walk-in just saved must not vanish. The list shows rooms and halls
    // by default, and the next thing the clerk does is press Bill on the row
    // that was just written.
    if (kind) params.set('kind', kind);

    const asked = params.toString();

    return asked ? `${path}?${asked}` : path;
  };
  /**
   * The desk types a mobile; if that telephone has stayed here before, the
   * name fills itself in.
   *
   * ⚠️ IT NEVER OVERWRITES A NAME ALREADY TYPED. A clerk correcting a
   * spelling, or booking for somebody else on a shared telephone, would
   * otherwise watch their own typing replaced. Empty box only.
   *
   * ⚠️ AND IT SAYS SO ON SCREEN. A box that fills itself with no explanation
   * reads as a glitch, and the clerk has to know it came from a past stay so
   * they can check it is still the right person on the line.
   *
   * Debounced, because it fires on a field somebody is mid-way through typing.
   * The server refuses a partial number rather than matching half the
   * register, so the early calls simply answer "not found".
   */
  const dialled = useDebounced(form?.booker_mobile ?? '', 500);

  useEffect(() => {
    const number = String(dialled ?? '').replace(/\D+/g, '');

    if (number.length < 10) {
      setReturning(null);
      return;
    }

    let alive = true;

    httpService
      .get(API_HOTEL_GUEST_URL, { params: { mobile: dialled, branch_id: branchId } })
      .then((res) => {
        if (!alive) return;

        const found = res?.data?.data?.data ?? null;

        if (!found?.found) {
          setReturning(null);
          return;
        }

        setReturning(found);
        setForm((prev: any) =>
          prev && !String(prev.booker_name ?? '').trim()
            ? { ...prev, booker_name: found.name }
            : prev,
        );
      })
      .catch(() => {
        // A lookup that fails changes nothing. The clerk types the name.
        if (alive) setReturning(null);
      });

    return () => {
      alive = false;
    };
  }, [dialled, branchId]);

  const buildings: LayoutBuilding[] = availability?.buildings ?? [];

  // The buildings a whole-property read found something to sell in. Remembered
  // across a single-building read (which only answers for that one), so the
  // picker drops a hall-only or empty block without losing the rest.
  const [bookableIds, setBookableIds] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (availability && !building) setBookableIds(new Set(buildings.map((b) => String(b.id))));
  }, [availability]);

  const buildingChoices = useMemo(
    () =>
      (buildingOptions ?? [])
        .filter((o: DdlOption) => !bookableIds || bookableIds.has(String(o.value)))
        .map((o: DdlOption) => ({ id: o.value, name: o.label })),
    [buildingOptions, bookableIds],
  );
  const nights = availability?.nights ?? 0;

  /**
   * The rooms and beds this booking holds ON THE NIGHTS BEING LOOKED AT.
   *
   * ⚠️ ONLY INSIDE THE NIGHTS IT ALREADY HELD. Availability marks a room
   * "booked" without saying by whom, so "ours" is only provably true where the
   * nights read are nights this booking held. Moved to later dates, the same
   * bed can be another guest's -- and offering it as ours sent the clerk to a
   * Save the server refused with a clash. Shortening the stay keeps them ours.
   */
  const ownApplies =
    !heldStay ||
    !availability?.check_in_date ||
    (String(availability.check_in_date).slice(0, 10) >= heldStay.from &&
      String(availability.check_out_date).slice(0, 10) <= heldStay.to);
  const ownRooms = ownApplies ? heldRooms : [];
  const ownSeats = ownApplies ? heldSeats : [];

  const rooms: LayoutRoom[] = useMemo(
    () =>
      buildings.flatMap((b) => [...b.floors.flatMap((f) => f.rooms), ...b.unfloored]),
    [buildings],
  );

  // Keyed by room type id, exactly as the Layout tab does it, so that renaming
  // "Deluxe" does not repaint the property and the two screens agree on which
  // colour a type is.
  const typeIndex = useMemo(
    () => buildTypeIndex(rooms.map((r) => r.room_type_id).filter((id): id is number => id != null)),
    [rooms],
  );

  /**
   * The key, built from what is actually drawn.
   *
   * Not a fixed list: a property with nothing held tonight should not be shown a
   * key for "booked". Deduplicated on the badge, which is what the tile prints.
   */
  const legend = useMemo(() => {
    const seen = new Map<string, { className: string; badge: string; label: string }>();

    rooms.forEach((room) => {
      const look = lookOf(room, mode, typeIndex);
      if (!seen.has(look.badge + look.label)) seen.set(look.badge + look.label, look);
    });

    return [...seen.values()];
  }, [rooms, mode, typeIndex]);

  /**
   * Any change to the question throws the answer away.
   *
   * Not merely tidy: a list of free rooms read for the 15th, still on screen
   * after the date is changed to the 20th, is a screen actively lying about
   * which nights it checked.
   */
  const forget = () => {
    dispatch(clearAvailability());
    setDayOnly(false);
    // ⚠️ An edit keeps its rooms. Moving the departure from the 17th to the
    // 19th is "the same three rooms, two more nights" -- wiping the picks made
    // the clerk find and re-pick every room just to extend a stay.
    if (!id) {
      setPicked([]);
      setPickedSeats([]);
    }
    setOpenBeds(null);
  };

  const set = (field: string) => (e: any) =>
    setForm((prev: any) => ({ ...prev, [field]: e.target.value }));

  const setDate = (field: string) => (date: Date | null) => {
    setForm((prev: any) => ({ ...prev, [field]: asText(date) }));
    forget();
  };

  /**
   * ⚠️ Turning a booking into a walk-in sale PUTS BACK whatever it was
   * holding. The server refuses a walk-in that names a room -- rightly, since
   * a booking with a room on it is a stay whatever the dropdown says -- and
   * without this the clerk would pick two rooms, change the type, and be
   * refused by a sentence about rooms they can no longer see.
   */
  const chooseType = (e: any) => {
    const chosen = e.target.value;

    if (chosen === 'walk_in') {
      setPicked([]);
      setPickedSeats([]);
      setPickedSittings([]);
    }

    // ⚠️ Dropped the moment the type stops being corporate. Left behind, an
    // Individual booking would have gone to the server carrying a company to
    // bill -- which the server accepts, and which nothing on screen would say.
    if (chosen !== 'corporate') setBilledTo(null);

    setForm((prev: any) => ({
      ...prev,
      booking_type: chosen,
      // The company's name goes with the type, for the same reason as above.
      bill_name: chosen === 'corporate' ? prev.bill_name : '',
      // Nothing is held, so there is nothing to hold ON to. The server forces
      // this as well; setting it here keeps the form from showing a state the
      // booking will not be saved in.
      status: chosen === 'walk_in' ? 'confirmed' : prev.status,
    }));
  };

  /**
   * Read the booking this page was opened on, into the form it was taken in.
   *
   * ⚠️ The three lists come from the server rather than being worked out
   * here: which resource is a bed and which is a hall is a question with one
   * right answer, and a second copy of that answer on the client is one that
   * will drift.
   */
  const openBooking = async (bookingId: number) => {
    try {
      const booking: any = await dispatch(bookingRead(bookingId)).unwrap();

      setBuilding('');
      setForm({
        id: booking.id,
        booking_no: booking.booking_no,
        status: booking.status,
        booking_type: booking.booking_type ?? 'individual',
        stay_kind: booking.stay_kind ?? 'paid',
        stay_kind_reason: booking.stay_kind_reason ?? '',
        check_in_date: String(booking.check_in_date ?? '').slice(0, 10),
        check_out_date: String(booking.check_out_date ?? '').slice(0, 10),
        booker_name: booking.booker_name ?? '',
        booker_mobile: booking.booker_mobile ?? '',
        bill_name: booking.bill_name ?? '',
        stated_adults: booking.stated_adults ?? 0,
        stated_children: booking.stated_children ?? 0,
        notes: booking.notes ?? '',
      });

      // Who the bill goes to, so a corporate booking reopened says so instead
      // of showing an empty box on the one screen where that answer decides
      // whether the guest pays or a company is invoiced.
      setBilledTo(
        booking.billed_to_party_id
          ? {
            value: String(booking.billed_to_party_id),
            label:
              booking.billed_to_party_name ||
              t('hotelUi.bookingForm.partyNo', { id: booking.billed_to_party_id }),
          }
          : null,
      );

      setOwnRooms((booking.room_ids ?? []).map((id: any) => Number(id)));
      setOwnSeats((booking.seat_ids ?? []).map((id: any) => Number(id)));
      setHeldStay({
        from: String(booking.check_in_date ?? '').slice(0, 10),
        to: String(booking.check_out_date ?? '').slice(0, 10),
      });
      setOwnSittings(
        (booking.sittings ?? []).map(
          (one: any) => `${one.resource_id}|${one.slot_id}|${one.date}`,
        ),
      );

      setPicked((booking.room_ids ?? []).map((id: any) => Number(id)));
      setPickedSeats((booking.seat_ids ?? []).map((id: any) => Number(id)));
      setPickedSittings(
        (booking.sittings ?? []).map((one: any) => ({
          resource_id: Number(one.resource_id),
          slot_id: Number(one.slot_id),
          date: one.date,
          hall: one.hall ?? '',
          sitting: one.sitting ?? '',
          rent: Number(one.rent ?? 0),
        })),
      );

      // ⚠️ The grids are read straight away, over the booking's own dates.
      // Without them the form shows what is held but not what else is free,
      // and the clerk cannot add anything -- which is half the reason to edit.
      await checkFor(
        String(booking.check_in_date ?? '').slice(0, 10),
        String(booking.check_out_date ?? '').slice(0, 10),
        false,
      );
    } catch (error: any) {
      toast.error(String(error));

      // ⚠️ Back to the list rather than sitting on a page with no booking on
      // it. A booking that cannot be read is one somebody else cancelled, or an
      // id typed into the address bar -- and either way there is nothing here
      // to do.
      navigate(backTo());
    } finally {
      setReading(false);
    }
  };

  /**
   * ⚠️ ONCE, AND ONLY FOR THE ID IN THE ADDRESS. The read pulls the grids in
   * with it, so a dependency list holding anything that changes as the clerk
   * works -- the picks, the dates -- would re-read the booking underneath them
   * and throw away what they had done.
   */
  useEffect(() => {
    if (!id || !branchId) return;

    openBooking(Number(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, branchId]);

  const check = () => {
    if (!form?.check_in_date || !form?.check_out_date) {
      toast.error(t('hotelUi.bookingForm.giveDatesFirst'));
      return;
    }

    // Search on an edit keeps the rooms too -- see forget().
    return checkFor(form.check_in_date, form.check_out_date, !id);
  };

  /**
   * Read what is free over a range.
   *
   * ⚠️ `clearPicks` is FALSE when a booking is opened for editing. The
   * rooms it already holds are shown as picked, and wiping them would make an
   * edit look like an empty booking -- one Save away from being emptied.
   */
  const checkFor = async (from: string, to: string, clearPicks: boolean) => {
    if (clearPicks) {
      setPicked([]);
      setPickedSeats([]);
      setPickedSittings([]);
    }

    // ⚠️ THE SAME DATE TWICE IS A DAY BOOKING -- halls only. The room read
    // insists on a night ("A stay has to be at least one night"), which is
    // right for a room and nothing to do with a hall's morning or afternoon
    // shift. So it is not asked; the rooms are left exactly as they are.
    const sameDay = from === to;
    setDayOnly(sameDay);

    if (sameDay) {
      dispatch(clearAvailability());
    } else {
      try {
        const result = await dispatch(
          availabilityRead({
            branch_id: branchId,
            check_in_date: from,
            check_out_date: to,
            building_id: building || undefined,
            // The booking being edited: its own nights read as free, so its
            // rooms can be kept when the stay is made longer.
            booking_id: id ? Number(id) : undefined,
          }),
        ).unwrap();

        if (!result.free_count) {
          toast.info(t('hotelUi.bookingForm.nothingFree'));
        }

        // ⚠️ AN EDIT KEEPS A ROOM SOMEBODY ELSE HAS LATER -- SHORT. The read
        // counts this booking's own nights as free, so a kept room that comes
        // back taken is somebody else's on one of the new nights: 313 extended
        // to the 20th while BK-…-00067 has the 19th. The save stops 313 the
        // night before (firstTakenByOthers), and the summary prices it so --
        // see roomNights. Only a room taken from the FIRST night has nothing
        // left to keep, and only that one comes off.
        if (!clearPicks) {
          const all: LayoutRoom[] = (result.buildings ?? []).flatMap((b: LayoutBuilding) => [
            ...b.floors.flatMap((f) => f.rooms),
            ...b.unfloored,
          ]);
          const lost = all.filter(
            (room) =>
              room.state !== 'free' &&
              picked.includes(room.id) &&
              (!room.taken_from || room.taken_from <= from),
          );
          const lostSeats = all.flatMap((room) =>
            (room.seats ?? [])
              .filter((seat) => seat.state !== 'free' && pickedSeats.includes(seat.id))
              .map((seat) => ({ seat, room })),
          );

          if (lost.length || lostSeats.length) {
            setPicked((prev) => prev.filter((rid) => !lost.some((room) => room.id === rid)));
            setPickedSeats((prev) => prev.filter((sid) => !lostSeats.some(({ seat }) => seat.id === sid)));

            const names = [
              ...lost.map((room) => `${room.display_name}${room.taken_by ? ` (${room.taken_by})` : ''}`),
              ...lostSeats.map(({ seat, room }) =>
                t('hotelUi.bookingForm.roomBed', { room: room.display_name, code: seat.code }),
              ),
            ];
            toast.warning(t('hotelUi.bookingForm.takenOff', { names: names.join(', ') }));
          }
        }
      } catch (error: any) {
        toast.error(String(error));
      }
    }

    // ⚠️ THE SITTINGS INSIDE THE SAME NIGHTS, in one read rather than one
    // per day. The stay runs to the morning of check-out, and nobody holds a
    // hall on the morning they leave -- so the run ends the night before.
    //
    // ⚠️ Its failure is NOT the room screen's failure. A property with no
    // hall, or no sittings defined, answers 404 with a sentence saying so --
    // which is true and completely uninteresting to a clerk booking rooms. It
    // is swallowed, and the hall section simply does not appear.
    //
    // ⚠️ THE DEPARTURE DAY COUNTS FOR A HALL (owner, 2026-10-21). A room's
    // stay ends the morning it leaves; a hall is used on the last date too --
    // 21 to 23 is three days of a wedding, and 21 to 21 is one day. So the
    // halls are read from Arrival to Departure, both included.
    try {
      await dispatch(
        hallsRead({
          branch_id: branchId,
          date_from: from,
          date_to: to,
          building_id: building || undefined,
        }),
      ).unwrap();
    } catch {
      // No halls on this property, or no sittings yet. Nothing to say.
    }
  };

  /**
   * Clicking a room means two different things, and the room says which.
   *
   * A room with beds for sale opens them; anything else is picked as a room.
   * The alternative -- a second control on the tile -- would put a button on
   * something the size of a postage stamp, and the tile already carries three
   * things.
   */
  const toggle = (room: LayoutRoom) => {
    // ⚠️ Blocked, unless it is OURS. A room this booking already holds comes
    // back from availability marked "taken" -- by this very booking -- and
    // returning early here left the tile clickable but dead: the clerk pressed
    // it and nothing happened, which reads worse than a disabled tile.
    // A dormitory is ours where any of its beds is -- it has to open, or the
    // beds inside could never be reached to release.
    const ours =
      picked.includes(room.id) ||
      ownRooms.includes(room.id) ||
      (room.seats ?? []).some((seat) => ownSeats.includes(seat.id));

    if (room.blocked_reason && !ours) return;

    if (room.seats?.length) {
      setOpenBeds((prev) => (prev?.id === room.id ? null : room));
      return;
    }

    setPicked((prev) =>
      prev.includes(room.id) ? prev.filter((id) => id !== room.id) : [...prev, room.id],
    );
  };

  const toggleSeat = (seat: LayoutSeat) => {
    // ⚠️ Free, or already ours -- see ownSeats.
    if (seat.state !== 'free' && !ownSeats.includes(seat.id)) return;

    setPickedSeats((prev) =>
      prev.includes(seat.id) ? prev.filter((id) => id !== seat.id) : [...prev, seat.id],
    );
  };

  const pickedRooms = useMemo(
    () => rooms.filter((room) => picked.includes(room.id)),
    [rooms, picked],
  );

  /**
   * The nights a picked room is actually held for. Every night of the stay,
   * except a room kept on an edit that somebody else has from `taken_from`:
   * it stops the night before, exactly as the save does it.
   */
  const roomNights = (room: LayoutRoom): number => {
    const from = String(availability?.check_in_date ?? '').slice(0, 10);
    if (room.state === 'free' || !room.taken_from || !from) return nights;
    const days = Math.round(
      (Date.parse(`${room.taken_from}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000,
    );
    return Math.max(0, Math.min(nights, days));
  };

  /** The chosen beds, each with the room it is in, for the summary line. */
  const pickedBeds = useMemo(
    () =>
      rooms.flatMap((room) =>
        (room.seats ?? [])
          .filter((seat) => pickedSeats.includes(seat.id))
          .map((seat) => ({ seat, room })),
      ),
    [rooms, pickedSeats],
  );

  /** One hall, one day, one sitting -- the identity of a cell. */
  const sittingKey = (hallId: number, slotId: number, on: string) => `${hallId}|${slotId}|${on}`;

  const hallRows: any[] = halls?.halls ?? [];

  // ⚠️ DECLARED AFTER WHAT IT READS. `const` does not hoist: placed above
  // hallRows this threw "Cannot access 'hallRows' before initialization" on the
  // first render, and the whole bookings screen came up blank -- a syntax the
  // build is perfectly happy with.
  /**
   * The hall rows folded into one card per hall, days inside it.
   *
   * ⚠️ The server sends one row per hall PER DAY, which is the right shape
   * for the lock and the wrong one for the eye: three days of one hall would
   * draw three headings for the same room. Folded here rather than there,
   * because the flat shape is what the booking form posts back.
   */
  const hallCards = useMemo(() => {
    const byHall = new Map<number, any>();

    for (const row of hallRows) {
      if (!byHall.has(row.id)) {
        byHall.set(row.id, {
          id: row.id,
          code: row.code,
          name: row.name || row.code,
          capacity: row.capacity,
          rent: row.rent,
          days: [],
        });
      }

      byHall.get(row.id).days.push({ date: row.date, sittings: row.sittings });
    }

    return [...byHall.values()];
  }, [hallRows]);

  const chosenSittings = useMemo(
    () => new Set(pickedSittings.map((one) => sittingKey(one.resource_id, one.slot_id, one.date))),
    [pickedSittings],
  );

  const toggleSitting = (row: any, cell: any, on?: string) => {
    const date = on ?? row.date;
    const at = sittingKey(row.id, cell.slot_id, date);

    // ⚠️ Free, or already ours. Anything else belongs to another booking.
    if (cell.state !== 'free' && !chosenSittings.has(at) && !ownSittings.includes(at)) {
      return;
    }

    setPickedSittings((prev) =>
      chosenSittings.has(at)
        ? prev.filter((one) => sittingKey(one.resource_id, one.slot_id, one.date) !== at)
        : [
          ...prev,
          {
            resource_id: row.id,
            slot_id: cell.slot_id,
            date,
            hall: row.name || row.code,
            sitting: cell.slot,
            rent: Number(row.rent ?? 0),
          },
        ],
    );
  };

  // ⚠️ A SITTING IS NOT MULTIPLIED BY THE NIGHTS. A room costs its rent
  // once per night; a hall costs its rent once per sitting taken, and a
  // three-night stay with one wedding in it is one hall charge. Folding it into
  // the room total would quote a wedding three times over.
  const sittingsTotal = pickedSittings.reduce((sum, one) => sum + one.rent, 0);

  const anyPicked = picked.length + pickedSeats.length + pickedSittings.length;

  /**
   * ⚠️ A walk-in sale holds nothing, so nearly every rule on this form is
   * about somebody else. No room to pick, no availability to check, no nights
   * to price, no hold to keep and nobody to check in -- what is left is who
   * bought it, and a bill to put the meal on afterwards.
   */
  const isWalkIn = form?.booking_type === 'walk_in';

  // Room rents summed across the nights. Never a bed rate divided or multiplied
  // into a room one -- these are whole-room lets and nothing else (2.8).
  // Rooms at the room rate, beds at their own. Added, never derived from one
  // another -- see 2.8 and the note at the top.
  const total = useMemo(
    () =>
      pickedRooms.reduce((sum, room) => sum + Number(room.rent ?? 0) * roomNights(room), 0) +
      pickedBeds.reduce((sum, { seat }) => sum + Number(seat.rent ?? 0) * nights, 0) +
      // ⚠️ NOT multiplied by the nights. A room earns its rent once per
      // night; a hall earns its rent once per SITTING taken, and a three-night
      // stay with one wedding in it is one hall charge. Multiplying here would
      // quote that wedding three times over.
      sittingsTotal,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roomNights reads availability
    [pickedRooms, pickedBeds, nights, sittingsTotal, availability],
  );

  /**
   * ⚠️ AN ADVANCE ONLY WITH A NEW, CHARGED BOOKING. An edit takes money on the
   * Folio, where what has already been paid is in front of the clerk -- here it
   * would be a second advance taken blind. A walk-in is paid on its bill, and a
   * complimentary or house-use stay has nothing to take an advance against.
   */
  const canTakeAdvance =
    !form?.id && !isWalkIn && (form?.stay_kind || 'paid') === 'paid' && mayTakeMoney && Boolean(anyPicked);

  useEffect(() => {
    if (canTakeAdvance && !tills?.length) dispatch(tillList());
  }, [dispatch, canTakeAdvance, tills?.length]);

  // 'Cash (Cash in Hand)' -- the group in the label, as on the Folio.
  //
  // ⚠️ ONLY THE SIDE "HOW" NAMES (owner, 2026-11-17), the split Cash Received
  // and Bank Received keep: Cash lists the cash heads, Bank and Card the bank
  // heads. `side` comes from the server (acc_source_id 7 = cash, 8 = bank).
  // Mobile money may be kept in either, so it lists both.
  const advanceSide = ADVANCE_SIDE[form?.advance_method || 'cash'] ?? null;

  const tillOptions = useMemo(
    () =>
      (tills ?? [])
        .filter((till: any) => !advanceSide || till.side === advanceSide)
        .map((till: any) => ({
          id: till.id,
          name: `${till.name} (${till.group_name})`,
        })),
    [tills, advanceSide],
  );

  const advance = canTakeAdvance ? Number(form?.advance_amount) || 0 : 0;
  // The first till where none was chosen: on a property with one drawer it is
  // the only one, and the box is beside the amount for the ones with several.
  // A choice no longer on the list (How was changed) is not kept.
  const advanceTill =
    (tillOptions.some((one: any) => String(one.id) === String(form?.advance_coa4_id))
      ? form?.advance_coa4_id
      : '') || tillOptions[0]?.id || '';

  /**
   * What the form is asking for, in the server's own words.
   *
   * ⚠️ Built ONCE and used three times -- the dry run, the write, and the
   * retry after the warning. Three copies of this object would be three chances
   * for the figure the clerk was shown to differ from the one that was applied.
   */
  const payloadOf = () => ({
    branch_id: branchId,
    room_ids: picked,
    seat_ids: pickedSeats,
    sittings: pickedSittings.map((one) => ({
      resource_id: one.resource_id,
      slot_id: one.slot_id,
      date: one.date,
    })),
    check_in_date: form.check_in_date,
    check_out_date: form.check_out_date,
    booker_name: form.booker_name,
    booker_mobile: form.booker_mobile || undefined,
    stated_adults: Number(form.stated_adults) || 0,
    stated_children: Number(form.stated_children) || 0,
    notes: form.notes || undefined,

    // Whether the room is charged. Sent only by somebody who may change it;
    // for everybody else the server keeps what the booking already is.
    ...(mayGiveRooms
      ? {
        stay_kind: form.stay_kind || 'paid',
        stay_kind_reason: form.stay_kind !== 'paid' ? form.stay_kind_reason || undefined : undefined,
      }
      : {}),

    // ⚠️ THE FORM ASKED AND NOTHING SENT IT. "Confirmed or held" sat on the
    // edit screen, the clerk moved it to Confirmed, the save succeeded and the
    // booking stayed held -- the answer never left the browser, and the server
    // did not validate it either. A control that does nothing is worse than no
    // control: the desk believes the guest is confirmed and the sweep releases
    // their room.
    //
    // Sent on every edit, including the ones that do not move it: the server
    // compares it with what the booking already is and treats "the same" as no
    // change at all.
    status: form.status,
  });

  const save = async () => {
    if (!anyPicked && !isWalkIn) {
      toast.error(t('hotelUi.bookingForm.pickOne'));
      return;
    }

    if (!form.booker_name?.trim()) {
      toast.error(t('hotelUi.bookingForm.whoIsBookingAsk'));
      return;
    }

    // ⚠️ Asked here as well as on the server, and the server keeps the last
    // word. This one only saves the clerk a round trip that ends in a refusal
    // -- the reason for it is in the controller, beside the rule.
    if (!form.id && form.booking_type === 'corporate' && !String(form.bill_name ?? '').trim()) {
      toast.error(t('hotelUi.bookingForm.writeCompanyName'));
      return;
    }

    // A free room needs a reason -- the server refuses one without, and a
    // sentence here saves the round trip.
    if (mayGiveRooms && form.stay_kind !== 'paid' && !String(form.stay_kind_reason ?? '').trim()) {
      toast.error(t('hotelUi.bookingForm.sayWhyNotCharged'));
      return;
    }

    if (advance < 0) {
      toast.error(t('hotelUi.bookingForm.advanceNegative'));
      return;
    }

    // In poisha, never as floats -- see paymentPurpose.
    if (advance > 0 && Math.round(advance * 100) > Math.round(total * 100)) {
      toast.error(t('hotelUi.bookingForm.advanceMoreThanBooking', { total: money(total) }));
      return;
    }

    if (advance > 0 && !advanceTill) {
      toast.error(
        advanceSide === 'cash'
          ? t('hotelUi.bookingForm.noCashAccount')
          : advanceSide === 'bank'
            ? t('hotelUi.bookingForm.noBankAccount')
            : t('hotelUi.bookingForm.whichAccountAdvance'),
      );
      return;
    }

    // ⚠️ AN EDIT ASKS FIRST. A night that is already billed cannot be dropped
    // -- the server refuses it -- so the dry run is what turns that refusal
    // into something the clerk reads BEFORE filling the form in, instead of an
    // error after pressing Save. A new booking has nothing to drop and goes
    // straight through.
    if (form.id && !warning) {
      try {
        const preview: any = await dispatch(
          bookingUpdate({ ...payloadOf(), id: form.id, dry_run: true }),
        ).unwrap();

        // `refused` is the server's own word for it. The count is read as well,
        // so a server that has not been updated yet still stops here rather
        // than sending a change it is about to reject.
        if (preview?.data?.refused || Number(preview?.data?.billed_dropping ?? 0) > 0) {
          setWarning(preview.data);

          return;
        }
      } catch (error: any) {
        toast.error(String(error));

        return;
      }
    }

    try {
      const result = await dispatch(
        form.id
          ? bookingUpdate({ ...payloadOf(), id: form.id })
          : bookingSave({
            branch_id: branchId,
            room_ids: picked,
            seat_ids: pickedSeats,
            // ⚠️ One booking, one folio, one bill. The server takes rooms and
            // sittings in the same request and stretches the stay's dates over
            // both -- which is why a wedding with rooms for the guests is not two
            // bookings and two bills.
            sittings: pickedSittings.map((one) => ({
              resource_id: one.resource_id,
              slot_id: one.slot_id,
              date: one.date,
            })),
            check_in_date: form.check_in_date,
            check_out_date: form.check_out_date,
            booking_type: form.booking_type,
            // Only where it means something. Sent on an individual booking it
            // would quietly bill a company nobody on this screen agreed to.
            billed_to_party_id:
              form.booking_type === 'corporate' && billedTo?.value
                ? Number(billedTo.value)
                : undefined,
            // The company's name, typed -- what the bill is made out to.
            bill_name:
              form.booking_type === 'corporate'
                ? String(form.bill_name ?? '').trim()
                : undefined,
            status: form.status,
            booker_name: form.booker_name,
            booker_mobile: form.booker_mobile || undefined,
            stated_adults: Number(form.stated_adults) || 0,
            stated_children: Number(form.stated_children) || 0,
            notes: form.notes || undefined,
            ...(mayGiveRooms && form.stay_kind !== 'paid'
              ? { stay_kind: form.stay_kind, stay_kind_reason: form.stay_kind_reason }
              : {}),
            // Written in the booking's own transaction on the server: the
            // booking and its advance stand or fall together.
            ...(advance > 0
              ? {
                advance_amount: advance,
                advance_method: form.advance_method || 'cash',
                advance_coa4_id: Number(advanceTill),
                advance_reference: String(form.advance_reference ?? '').trim() || undefined,
              }
              : {}),
          }),
      ).unwrap();

      toast.success(result.message);
      setWarning(null);

      // Back to the list it was opened from, on the filters and the page it was
      // left on -- and, for a meal, on the filter that shows meals.
      navigate(backTo(isWalkIn ? 'walk_in' : undefined));
    } catch (error: any) {
      // Usually the clash: somebody took one of these rooms while the form was
      // open. The server's sentence says that, and says nothing was booked --
      // which is what the clerk has to know before trying again.
      toast.error(String(error));
      setPicked([]);
      setPickedSeats([]);
      setPickedSittings([]);
    }
  };

  /**
   * What the Save button says, where "Save" understates it.
   *
   * A button that creates twelve rooms in one press should say so before it is
   * pressed, not in the message afterwards. An edit says the booking's own
   * number instead: "Book 2 rooms" on a booking that already exists reads as
   * taking a second one.
   */
  /** "3 rooms", "1 bed" -- a count with its word, one or many. */
  const counted = (n: number, one: string, many: string) => t(n === 1 ? one : many, { n });

  const saveLabel = form?.id
    ? form.booking_no
      ? t('hotelUi.bookingForm.saveNamed', { no: form.booking_no })
      : t('hotelUi.bookingForm.saveBooking')
    : isWalkIn
      ? t('hotelUi.bookingForm.saveWalkIn')
      : anyPicked
        ? t('hotelUi.bookingForm.bookWhat', {
          what: [
            picked.length
              ? counted(picked.length, 'hotelUi.bookingForm.roomOne', 'hotelUi.bookingForm.roomMany')
              : null,
            pickedSeats.length
              ? counted(pickedSeats.length, 'hotelUi.bookingForm.bedOne', 'hotelUi.bookingForm.bedMany')
              : null,
            pickedSittings.length
              ? counted(
                pickedSittings.length,
                'hotelUi.bookingForm.sittingOne',
                'hotelUi.bookingForm.sittingMany',
              )
              : null,
          ]
            .filter(Boolean)
            .join(` ${t('hotelUi.bookingForm.and')} `),
        })
        : t('hotelUi.bookingForm.book');

  /**
   * Enter walks the form, the way it does on Cash Received, and ends on the Book
   * button, where one more Enter presses it.
   *
   * Built from what is drawn: a box that is not on screen cannot take the focus,
   * and Enter would simply stop there.
   */
  const enterOrder = [
    'booker_name',
    'booker_mobile',
    'stated_adults',
    'stated_children',
    form?.booking_type === 'corporate' && !form?.id ? 'bill_name' : null,
    !isWalkIn && mayGiveRooms && form?.stay_kind !== 'paid' ? 'stay_kind_reason' : null,
    isWalkIn ? null : 'booking_status',
    'booking_notes',
    canTakeAdvance ? 'advance_amount' : null,
    canTakeAdvance ? 'advance_method' : null,
    canTakeAdvance ? 'advance_coa4_id' : null,
    canTakeAdvance ? 'advance_reference' : null,
    'booking_save',
  ].filter(Boolean) as string[];

  const enterTo = (field: string) => (event: any) =>
    handleInputKeyDown(event, enterOrder[enterOrder.indexOf(field) + 1]);

  return (
    <div className="@container">
      <HelmetTitle
        title={id ? t('hotelUi.bookingForm.editBooking') : t('hotelUi.bookingForm.newBooking')}
      />

      <button
        type="button"
        onClick={() => navigate(backTo())}
        className="mb-3 -ml-1 flex items-center gap-2 rounded px-1 py-1 text-base font-semibold text-primary hover:underline dark:text-secondary"
      >
        <FiArrowLeft size={18} />
        {t('uiLabel.Back to bookings')}
      </button>

      <div className={`mb-4 rounded-sm ${CARD} shadow-default p-4`}>
        {form?.id || times ? (
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            {/* Only a booking that exists needs a heading of its own: "New
                Booking" is already the page's title, directly above this box. */}
            {form?.id ? (
              <h2 className="text-lg font-semibold text-black dark:text-white">
                {t('hotelUi.bookingForm.bookingNo', { no: form.booking_no ?? '' })}
              </h2>
            ) : null}

            {/* ⚠️ The two times, said here as well as on the list. The
                commonest question on the telephone is "what time do we have to
                be out?", and it is asked while the booking is being taken -- and
                it is the pair the night count quietly depends on. */}
            {times ? (
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {t('uiLabel.Check in')} <span className="text-black dark:text-white">{clockTime(times.check_in)}</span>
                {' · '}
                {t('uiLabel.Check out')} <span className="text-black dark:text-white">{clockTime(times.check_out)}</span>
              </p>
            ) : null}
          </div>
        </div>
        ) : null}

        {/* One wrapping row, as on the reports: Property leads the fields
            (it used to sit alone at the right of a line of its own), and
            Search follows the last field wherever the line has room. */}
        <div className="flex max-w-6xl flex-wrap items-end gap-3 [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(130px,100%)] [&>*]:flex-1">
          {/* Drawn only where there is a choice. A dropdown holding one option
              is a question with one answer -- but the answer is still needed,
              so a lone property is selected rather than merely assumed. */}
          {branches.length > 1 ? (
            <div>
              <label className="text-sm text-black dark:text-white">{t('uiLabel.Property')}</label>
              <BranchDropdown
                value={branchId ? String(branchId) : ''}
                defaultValue={branchId ? String(branchId) : ''}
                onChange={(e: any) => {
                  setBranchId(e.target.value === '' ? null : Number(e.target.value));
                  forget();
                }}
                className="w-full text-sm"
                branchDdl={branches}
              />
            </div>
          ) : null}

        {reading || !form ? null : (
          <>
              {/* 0 -- WHAT IS BEING SOLD, above everything else, because it
          decides whether the rest of this form is about a room at all.
          It used to sit in section 3, which is drawn only once a room
          has been picked -- so a walk-in sale, which never picks one,
          could not be reached from there. */}
              {/* ⚠️ ONE LINE, AND CAPPED. On a wide monitor a four-column grid
          across the whole page gives every field a quarter of 1700
          pixels: a date box a hand's width across, a Type dropdown with
          three empty columns beside it, and a form that reads as
          scattered parts rather than one question. The cap is what
          keeps the fields the size of what goes in them.

          items-end, so the button sits on the line the fields sit on.
          Nothing in this row carries a description any more -- the one
          that did lifted the row out of true, and what it said is said
          below, when it applies. */}
              <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(130px,100%)] [&>*]:flex-1">
                <DropdownCommon
                  id="booking_type"
                  name="booking_type"
                  label={t('uiLabel.Guest Type')}
                  data={translated(TYPE_OPTIONS, t)}
                  value={form.booking_type}
                  onChange={chooseType}
                />

                {/* Whether the room is charged. Only for somebody who may give
            rooms away, and never on a walk-in, which holds no room to give.
            A booking already made free by a manager still shows the word to
            a receptionist -- greyed, as a fact rather than a choice. */}
                {!isWalkIn && (mayGiveRooms || (form.stay_kind && form.stay_kind !== 'paid')) ? (
                  <DropdownCommon
                    id="stay_kind"
                    name="stay_kind"
                    label={t('uiLabel.Payment Type')}
                    data={translated(
                      mayGiveRooms
                        ? STAY_KIND_OPTIONS
                        : STAY_KIND_OPTIONS.filter((one) => one.id === form.stay_kind),
                      t,
                    )}
                    value={form.stay_kind || 'paid'}
                    onChange={set('stay_kind')}
                  />
                ) : null}

                {/* The day it was served. A walk-in has no arriving and no
            leaving, so it is asked for once and both dates are set
            from it -- the nights between them come out at nought,
            which is the truth about a sale with no stay. */}
                {isWalkIn ? (
                  <InputDatePicker
                    id="walk_in_date"
                    name="check_in_date"
                    label={t('uiLabel.Date')}
                    selectedDate={asDate(form.check_in_date)}
                    setSelectedDate={setDate('check_in_date')}
                    setCurrentDate={setDate('check_in_date')}
                    className="w-full"
                  />
                ) : (
                  <>
                    {/* The two dates are one cell, so a full line never splits them. */}
                    <div className="flex min-w-[min(372px,100%)]! flex-[2_1_0%]! gap-2 [&>*]:min-w-0 [&>*]:flex-1">
                      <InputDatePicker
                        id="check_in_date"
                        name="check_in_date"
                        label={t('uiLabel.Arrival')}
                        selectedDate={asDate(form.check_in_date)}
                        setSelectedDate={setDate('check_in_date')}
                        setCurrentDate={setDate('check_in_date')}
                        className="w-full"
                      />
                      <InputDatePicker
                        id="check_out_date"
                        name="check_out_date"
                        label={t('uiLabel.Departure')}
                        selectedDate={asDate(form.check_out_date)}
                        setSelectedDate={setDate('check_out_date')}
                        setCurrentDate={setDate('check_out_date')}
                        className="w-full"
                      />
                    </div>
                    <DropdownCommon
                      id="booking_building"
                      name="booking_building"
                      label={t('uiLabel.Building')}
                      data={[{ id: '', name: t('uiLabel.All') }, ...buildingChoices]}
                      value={building}
                      onChange={(e: any) => {
                        setBuilding(e.target.value);
                        forget();
                      }}
                    />
                    {/* No padding under it: the row is items-end, so anything
                below the button lifts it off the line the fields sit
                on. */}
                    <div className="min-w-0! flex-none!">
                      <ButtonLoading
                        onClick={check}
                        buttonLoading={checking}
                        label={t('uiLabel.Search')}
                        variant="primary"
                        icon={<FiSearch size={16} />}
                      />
                    </div>

                  </>
                )}
              </div>
          </>
        )}
        </div>

        {reading || !form ? <Loader /> : null}
      </div>

      {reading || !form ? null : (
        <>
          {/* ⚠️ TWO COLUMNS ONCE THERE IS ROOM FOR THEM, and the room is read from
              this page rather than from the screen: with the sidebar open a
              1500px screen has far less than 1500px here. Picking on the left,
              what was picked and who it is for on the right -- so the total and
              the Book button stay in sight however tall the property is, instead
              of waiting at the bottom under every floor and every hall. */}
          <div className="grid grid-cols-1 items-start gap-4 @5xl:grid-cols-[minmax(0,1fr)_23rem]">
            <div className={`min-w-0 rounded-sm ${CARD} shadow-default p-4`}>
              {/* A walk-in sale has nothing to look up and nothing to pick, so
          the whole middle of this form is skipped. What it needs is a
          name to bill and, afterwards, the meal itself -- which is
          added on the bill, where every charge is added. */}
              {isWalkIn ? (
                <div className="mt-3 rounded border border-[rgb(var(--c-border))] p-3 text-sm text-gray-600 dark:text-gray-300">
                  {t('hotelUi.bookingForm.walkInNoteA')}
                  <span className="font-medium text-black dark:text-white"> {t('hotelUi.bookingForm.bill')} </span>
                  {t('hotelUi.bookingForm.walkInNoteB')}
                </div>
              ) : null}

              {/* 2 -- the answer */}
              {(availability || dayOnly) && !isWalkIn ? (
                <div>
                  {/* The rooms, only when a stay of nights was asked. A day
                      booking shows the halls alone, with a line saying why. */}
                  {availability ? (
                  <>
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
                    <span className="text-lg font-semibold text-black dark:text-white">
                      {t('hotelUi.bookingForm.freeCount', { n: availability.free_count })}
                    </span>
                    <span className="text-sm text-gray-700 dark:text-gray-100">
                      {formatDate(availability.check_in_date)} → {formatDate(availability.check_out_date)},{' '}
                      {counted(nights, 'hotelUi.bookingForm.nightOne', 'hotelUi.bookingForm.nightMany')}
                    </span>
                  </div>

                  {/* The key. It carries the badge as well as the colour,
              because the colour is the half that does not survive a
              grey printer -- and because FREE and BKD are read faster
              than teal and rose are told apart. */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {legend.map((entry) => (
                      <span key={entry.badge + entry.label} className="flex items-center gap-1.5 text-xs">
                        <span
                          className={`flex h-4 w-9 items-center justify-center rounded border text-[0.5rem] font-bold ${entry.className}`}
                        >
                          {entry.badge}
                        </span>
                        <span className="text-gray-700 dark:text-gray-100">{entry.label}</span>
                      </span>
                    ))}
                  </div>
                  </div>

                  {/* It colours the grid, so it stands with the grid and comes and
                      goes with it. */}
                  <div className="w-44 shrink-0">
                    <DropdownCommon
                      id="booking_colour_mode"
                      name="booking_colour_mode"
                      label={t('uiLabel.Colour by')}
                      data={BOOKING_COLOUR_MODES}
                      value={mode}
                      onChange={(e: any) => setMode(e.target.value as ColourMode)}
                    />
                  </div>
                  </div>

                  {buildings.length ? (
                    <PropertyGrid
                      buildings={buildings}
                      mode={mode}
                      typeIndex={typeIndex}
                      selectedIds={[...picked, ...(openBeds ? [openBeds.id] : [])]}
                      ownIds={[
                        ...ownRooms,
                        ...rooms
                          .filter((room) => (room.seats ?? []).some((seat) => ownSeats.includes(seat.id)))
                          .map((room) => room.id),
                      ]}
                      onSelect={toggle}
                      // Tiles that carry a reason stop being clickable -- but
                      // keep their colour and their tooltip, because WHY is the
                      // whole of what the clerk needs.
                      picking
                      summaryOf={(building) => {
                        const chosen = building.floors
                          .flatMap((f) => f.rooms)
                          .concat(building.unfloored)
                          .filter((room) => picked.includes(room.id));

                        const bedsHere = building.floors
                          .flatMap((f) => f.rooms)
                          .concat(building.unfloored)
                          .flatMap((room) => (room.seats ?? []).filter((s) => pickedSeats.includes(s.id)));

                        if (!chosen.length && !bedsHere.length) return null;

                        const here =
                          chosen.reduce((sum, room) => sum + Number(room.rent ?? 0) * nights, 0) +
                          bedsHere.reduce((sum, seat) => sum + Number(seat.rent ?? 0) * nights, 0);

                        return t('hotelUi.bookingForm.pickedHere', {
                          what: [
                            chosen.length
                              ? counted(chosen.length, 'hotelUi.bookingForm.roomOne', 'hotelUi.bookingForm.roomMany')
                              : null,
                            bedsHere.length
                              ? counted(bedsHere.length, 'hotelUi.bookingForm.bedOne', 'hotelUi.bookingForm.bedMany')
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' + '),
                          amount: money(here),
                        });
                      }}
                    />
                  ) : (
                    <p className="rounded border border-[rgb(var(--c-border))] p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                      {t('hotelUi.bookingForm.noRoomsMatch')}
                    </p>
                  )}

                  {/* The beds of one room, under the grid rather than inside a
              tile. A tile is the size of a postage stamp and already
              carries three things; six beds with their prices do not go
              in it, and a popover over a scrolling row would be clipped
              by the same overflow that shaved the selection ring. */}
                  {openBeds ? (
                    <div className="mt-3 rounded border border-primary/50 bg-primary/5 p-3">
                      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-black dark:text-white">
                          {t('hotelUi.bookingForm.bedsIn', { room: openBeds.display_name })}
                          <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                            {t('hotelUi.bookingForm.soldByBed')}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenBeds(null)}
                          className="text-xs font-medium text-primary hover:underline dark:text-secondary"
                        >
                          {t('uiLabel.Close')}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(rooms.find((r) => r.id === openBeds.id)?.seats ?? []).map((seat) => {
                          const chosen = pickedSeats.includes(seat.id);
                          // A bed this booking already holds is "booked" -- by
                          // us -- and stays pressable so it can be released.
                          const free = seat.state === 'free' || ownSeats.includes(seat.id);

                          return (
                            <button
                              key={seat.id}
                              type="button"
                              disabled={!free}
                              onClick={() => toggleSeat(seat)}
                              title={seat.taken_by ?? undefined}
                              className={`w-28 rounded border px-2 py-1.5 text-left text-xs transition ${!free
                                  ? 'cursor-not-allowed border-rose-400 bg-rose-100 text-rose-900 dark:bg-rose-500/25 dark:text-rose-50'
                                  : chosen
                                    ? 'border-primary bg-primary/20 ring-1 ring-inset ring-primary'
                                    : 'border-teal-400 bg-teal-100 text-teal-900 hover:brightness-95 dark:bg-teal-500/25 dark:text-teal-50 dark:hover:brightness-125'
                                }`}
                            >
                              <div className="flex items-baseline justify-between gap-1">
                                <span className="font-semibold">
                                  {t('hotelUi.bookingForm.bedCode', { code: seat.code })}
                                </span>
                                <span className="text-[0.55rem] font-bold uppercase opacity-70">
                                  {free
                                    ? chosen
                                      ? t('hotelUi.bookingForm.taking')
                                      : t('hotelUi.bookingForm.free')
                                    : t('hotelUi.bookingForm.taken')}
                                </span>
                              </div>
                              {/* Its own rent, never the room's divided by the
                          beds -- see the note at the top. */}
                              <div className="text-[0.65rem] opacity-80">
                                {money(seat.rent)}
                                <span className="opacity-70"> {t('hotelUi.bookingForm.perNight')}</span>
                              </div>
                              {seat.name ? (
                                <div className="truncate text-[0.6rem] opacity-70">{seat.name}</div>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                  </>
                  ) : (
                    <p className="mb-2 rounded border border-dashed border-[rgb(var(--c-border))] p-3 text-sm text-gray-500 dark:text-gray-400">
                      {t('hotelUi.bookingForm.dayBookingNote')}
                    </p>
                  )}

                  {/* ⚠️ THE HALLS, INSIDE THE SAME STAY. A room is picked once
              for the whole booking; a hall is picked per DAY, because
              the evening of the 28th and the evening of the 29th are
              two different things to sell.

              Drawn only where the property has halls AND sittings --
              a hotel without a function room never sees this, and the
              read that fills it fails quietly for exactly that
              reason. */}
                  {hallRows.length ? (
                    <div className={availability ? 'mt-5 border-t border-[rgb(var(--c-border))] pt-4' : ''}>
                      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-3">
                          <span className="text-lg font-semibold text-black dark:text-white">
                            {t('uiLabel.Halls and function spaces')}
                          </span>
                          <span className="text-sm text-gray-700 dark:text-gray-100">
                            {t('hotelUi.bookingForm.soldBySitting')}
                          </span>
                        </div>

                        {pickedSittings.length ? (
                          <button
                            type="button"
                            onClick={() => setPickedSittings([])}
                            className="text-xs font-medium text-primary hover:underline dark:text-secondary"
                          >
                            {t('uiLabel.Clear sittings')}
                          </button>
                        ) : null}
                      </div>

                      <HallCards
                        cards={hallCards}
                        isChosen={(hall, slot, on) => chosenSittings.has(sittingKey(hall, slot, on))}
                        isOurs={(hall, slot, on) => ownSittings.includes(sittingKey(hall, slot, on))}
                        onToggle={toggleSitting}
                      />
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="rounded border border-dashed border-[rgb(var(--c-border))] p-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  {t('hotelUi.bookingForm.chooseDatesA')} <strong>{t('uiLabel.Search')}</strong>{' '}
                  {t('hotelUi.bookingForm.chooseDatesB')}
                </p>
              )}
            </div>

            {/* ⚠️ THE RAIL'S HEIGHT IS CAPPED AND ONLY ITS MIDDLE SCROLLS. Sticky
                and taller than a laptop screen, its Book button would be
                unreachable until the page had been scrolled past every floor.
                top-24 clears the sticky header. */}
            <aside className={`min-w-0 rounded-sm ${CARD} shadow-default @5xl:sticky @5xl:top-24 @5xl:flex @5xl:max-h-[calc(100vh-7.5rem)] @5xl:flex-col`}>
              <h3 className="border-b border-[rgb(var(--c-border))] px-4 py-3 text-base font-semibold text-black dark:text-white">
                {t('uiLabel.Booking summary')}
              </h3>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
                {/* 3 -- who it is for. Drawn only once there is something to book,
                    because asking for a guest's name before there is a room to
                    put them in is a form in the wrong order. */}
                {anyPicked || isWalkIn ? (
                  <>
                    {isWalkIn ? (
                      <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">
                        {t('hotelUi.bookingForm.nothingHeld')}
                      </p>
                    ) : (
                      <ul className="mb-3 divide-y divide-[rgb(var(--c-border))] text-sm">
                        {pickedRooms.map((room) => (
                          <li key={`room-${room.id}`} className="flex items-baseline justify-between gap-3 py-1.5">
                            <span className="min-w-0 text-black dark:text-white">
                              {room.display_name}
                              {/* Kept short on an edit: somebody else has it from
                                  this morning on -- see roomNights. */}
                              {roomNights(room) < nights && room.taken_from ? (
                                <span className="block text-xs text-amber-700 dark:text-amber-300">
                                  {t('hotelUi.bookingForm.until')} {formatDate(room.taken_from)} ·{' '}
                                  {counted(roomNights(room), 'hotelUi.bookingForm.nightOne', 'hotelUi.bookingForm.nightMany')}
                                </span>
                              ) : null}
                            </span>
                            <span className="shrink-0 text-gray-600 dark:text-gray-300">
                              {money(Number(room.rent ?? 0) * roomNights(room))}
                            </span>
                          </li>
                        ))}
                        {/* Named by room and bed together: "GDN / 301 bed 2" is what
                            the clerk says out loud, and "bed 2" alone means nothing
                            across four dormitories. */}
                        {pickedBeds.map(({ seat, room }) => (
                          <li key={`bed-${seat.id}`} className="flex items-baseline justify-between gap-3 py-1.5">
                            <span className="min-w-0 text-black dark:text-white">
                              {t('hotelUi.bookingForm.roomBed', { room: room.display_name, code: seat.code })}
                            </span>
                            <span className="shrink-0 text-gray-600 dark:text-gray-300">
                              {money(Number(seat.rent ?? 0) * nights)}
                            </span>
                          </li>
                        ))}
                        {/* Once each: a sitting is never multiplied by the nights. */}
                        {pickedSittings.map((one) => (
                          <li
                            key={sittingKey(one.resource_id, one.slot_id, one.date)}
                            className="flex items-baseline justify-between gap-3 py-1.5"
                          >
                            <span className="min-w-0 text-black dark:text-white">
                              {one.hall}, {one.sitting}
                              <span className="block text-xs text-gray-500 dark:text-gray-400">
                                {formatDate(one.date)}
                              </span>
                            </span>
                            <span className="shrink-0 text-gray-600 dark:text-gray-300">{money(one.rent)}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <InputElement
                          id="booker_name"
                          onKeyDown={enterTo('booker_name')}
                          name="booker_name"
                          label={t('uiLabel.Who is booking')}
                          placeholder={t('hotelUi.bookingForm.whoPlaceholder')}
                          title={t('hotelUi.bookingForm.whoTitle')}
                          value={form.booker_name}
                          onChange={set('booker_name')}
                        />
                      </div>
                      <div className="col-span-2">
                        <InputElement
                          id="booker_mobile"
                          onKeyDown={enterTo('booker_mobile')}
                          name="booker_mobile"
                          label={t('uiLabel.Mobile')}
                          placeholder="01711000000"
                          value={form.booker_mobile ?? ''}
                          onChange={set('booker_mobile')}
                        />

                        {/* ⚠️ Said out loud, because the name box filled itself. Without
                    this the clerk sees a box type on its own and has no way to
                    know it came from a past stay -- or to think of checking it
                    is still the right person on the line. The count of stays
                    is here because it is the thing worth knowing: a fourth
                    visit is a regular, and the desk treats them as one. */}
                        {returning ? (
                          <p className="mt-1 text-xs leading-snug text-primary dark:text-secondary">
                            {t('hotelUi.bookingForm.stayedBefore')} <strong>{returning.name}</strong>
                            {returning.stays > 1 ? `, ${t('hotelUi.bookingForm.staysCount', { n: returning.stays })}` : ''}
                            {/* formatDate returns JSX, not text -- inside a template
                                string it printed "last [object Object]". */}
                            {returning.last_stay ? (
                              <>, {t('hotelUi.bookingForm.last')} {formatDate(returning.last_stay)}</>
                            ) : ''}.
                            {/* The two facts worth knowing before saying yes, said
                        in the same breath and not hidden in the history. */}
                            {Number(returning.no_shows) > 0 ? (
                              <strong className="ml-1 text-orange-700 dark:text-orange-300">
                                {counted(
                                  Number(returning.no_shows),
                                  'hotelUi.bookingForm.noShowOne',
                                  'hotelUi.bookingForm.noShowMany',
                                )}
                              </strong>
                            ) : null}
                            {Number(returning.owed) > 0 ? (
                              <strong className="ml-1 text-danger dark:text-red-400">
                                {t('hotelUi.bookingForm.owes', { amount: money(returning.owed) })}
                              </strong>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                setProfileOf({ mobile: form.booker_mobile, name: returning.name })
                              }
                              className="ml-1 underline"
                            >
                              {t('tabLabel.History')}
                            </button>
                          </p>
                        ) : null}
                      </div>
                      <InputElement
                        id="stated_adults"
                        onKeyDown={enterTo('stated_adults')}
                        name="stated_adults"
                        label={t('uiLabel.Adults')}
                        type="number"
                        min={0}
                        title={t('hotelUi.bookingForm.adultsTitle')}
                        value={String(form.stated_adults ?? 0)}
                        onChange={set('stated_adults')}
                      />
                      <InputElement
                        id="stated_children"
                        onKeyDown={enterTo('stated_children')}
                        name="stated_children"
                        label={t('uiLabel.Children')}
                        type="number"
                        min={0}
                        title={t('hotelUi.bookingForm.childrenTitle')}
                        value={String(form.stated_children ?? 0)}
                        onChange={set('stated_children')}
                      />
                      {/* The name the bill carries, and why a room is free: both are
                          about who pays, so they stand with the rest of the party. */}
                      {form.booking_type === 'corporate' ? (
                        <div className="col-span-2">
                  {/* ⚠️ TYPED, NOT PICKED (owner, 2026-10-26). The company's name
                      as the bill is to carry it -- saved as bill_name, which is
                      what the bill prints under "Billed to". */}
                  <InputElement
                    id="bill_name"
                    onKeyDown={enterTo('bill_name')}
                    name="bill_name"
                    label={t('uiLabel.Company Name')}
                    placeholder={t('hotelUi.bookingForm.companyPlaceholder')}
                    value={form.bill_name ?? ''}
                    onChange={(e: any) =>
                      setForm((prev: any) => ({ ...prev, bill_name: e.target.value }))
                    }
                    disabled={Boolean(form.id)}
                  />

                  <p className="mt-1 text-xs leading-snug text-gray-500 dark:text-gray-400">
                    {form.id ? (
                      /* ⚠️ Shown, not editable, and the sentence says where to go
                         instead. The save on an edit does not carry this field, so a
                         live picker here would be a control that quietly does nothing
                         -- worse than no control, because the clerk would believe the
                         bill had moved. Moving it IS a voucher (§6.4), which is why it
                         belongs at check-out and not on this form. */
                      <>{t('hotelUi.bookingForm.companySetNote')}</>
                    ) : (
                      <>{t('hotelUi.bookingForm.companyNewNote')}</>
                    )}
                  </p>
                </div>
                      ) : null}

                      {!isWalkIn && form.stay_kind && form.stay_kind !== 'paid' ? (
                        <div className="col-span-2">
                  <InputElement
                    id="stay_kind_reason"
                    onKeyDown={enterTo('stay_kind_reason')}
                    name="stay_kind_reason"
                    label={
                      form.stay_kind === 'house_use'
                        ? t('hotelUi.bookingForm.whyHouseUse')
                        : t('hotelUi.bookingForm.whyComplimentary')
                    }
                    placeholder={t('hotelUi.bookingForm.reasonPlaceholder')}
                    value={form.stay_kind_reason ?? ''}
                    onChange={set('stay_kind_reason')}
                    disabled={!mayGiveRooms}
                  />
                  <p className="mt-1 text-xs leading-snug text-gray-500 dark:text-gray-400">
                    {t('hotelUi.bookingForm.notChargedNote')}
                  </p>
                </div>
                      ) : null}

                      {/* ⚠️ Not on a walk-in. A hold keeps a bed off sale until
                        a deadline; this sale holds no bed, so the choice
                        would mean nothing and the sweep would expire a meal
                        that has been eaten. The server forces it confirmed. */}
                      {!isWalkIn ? (
                        <div className="col-span-2">
                          <DropdownCommon
                            id="booking_status"
                            onKeyDown={enterTo('booking_status')}
                            name="booking_status"
                            label={t('uiLabel.Confirmed or held')}
                            data={translated(STATUS_OPTIONS, t)}
                            value={form.status}
                            onChange={set('status')}
                            description={t('hotelUi.bookingForm.holdDescription', {
                              length: holdLength(t, times?.hold_hours),
                            })}
                          />
                        </div>
                      ) : null}
                      <div className="col-span-2">
                        <InputElement
                          id="booking_notes"
                          onKeyDown={enterTo('booking_notes')}
                          name="notes"
                          label={t('uiLabel.Notes')}
                          placeholder={t('hotelUi.bookingForm.notesPlaceholder')}
                          value={form.notes ?? ''}
                          onChange={set('notes')}
                        />
                      </div>

                      {/* Money taken while booking. Optional: an empty box takes
                          nothing, and the booking saves as it always has. */}
                      {canTakeAdvance ? (
                        <>
                          <div className="col-span-2 mt-1 border-t border-[rgb(var(--c-border))] pt-3 text-sm font-medium text-black dark:text-white">
                            {t('uiLabel.Advance')}
                          </div>
                          <InputElement
                            id="advance_amount"
                            onKeyDown={enterTo('advance_amount')}
                            name="advance_amount"
                            label={t('uiLabel.Amount')}
                            type="number"
                            min={0}
                            placeholder="0.00"
                            value={String(form.advance_amount ?? '')}
                            onChange={set('advance_amount')}
                          />
                          <DropdownCommon
                            id="advance_method"
                            onKeyDown={enterTo('advance_method')}
                            name="advance_method"
                            label={t('uiLabel.How')}
                            data={translated(ADVANCE_METHOD_OPTIONS, t)}
                            value={form.advance_method || 'cash'}
                            // A new way of paying is a new list of accounts: the
                            // old choice is dropped, and the first of the new
                            // list is taken until the clerk picks another.
                            onChange={(e: any) =>
                              setForm((prev: any) => ({
                                ...prev,
                                advance_method: e.target.value,
                                advance_coa4_id: '',
                              }))
                            }
                          />
                          <div className="col-span-2">
                            <DropdownCommon
                              id="advance_coa4_id"
                              onKeyDown={enterTo('advance_coa4_id')}
                              name="advance_coa4_id"
                              label={t('uiLabel.Into which account')}
                              data={tillOptions}
                              value={advanceTill}
                              onChange={set('advance_coa4_id')}
                            />
                          </div>
                          <div className="col-span-2">
                            <InputElement
                              id="advance_reference"
                              onKeyDown={enterTo('advance_reference')}
                              name="advance_reference"
                              label={t('uiLabel.Reference')}
                              placeholder={t('hotelUi.bookingForm.referencePlaceholder')}
                              value={form.advance_reference ?? ''}
                              onChange={set('advance_reference')}
                            />
                          </div>
                          {advance > 0 ? (
                            <p className="col-span-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                              {t('hotelUi.bookingForm.advanceNote')}
                              {form.status === 'hold' ? (
                                <>
                                  {' '}
                                  {t('hotelUi.bookingForm.savedConfirmedA')}{' '}
                                  <strong>{t('hotelUi.bookingForm.confirmedWord')}</strong>
                                  {t('hotelUi.bookingForm.savedConfirmedB')}
                                </>
                              ) : null}{' '}
                              {t('hotelUi.bookingForm.receiptFromFolio')}
                            </p>
                          ) : null}
                        </>
                      ) : null}
                    </div>

                    <p className="mt-3 text-xs leading-snug text-gray-500 dark:text-gray-400">
                      {t('hotelUi.bookingForm.arrivalNote')}
                    </p>
                  </>
                ) : (
                  <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                    {t('hotelUi.bookingForm.pickedAppearHere')}
                  </p>
                )}
              </div>

              {/* ⚠️ Save lives here, under the total it commits to, and never
                  scrolls away with the fields above it. */}
              <div className="border-t border-[rgb(var(--c-border))] px-4 py-3">
                {anyPicked && !isWalkIn ? (
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <span className="text-sm text-gray-600 dark:text-gray-300">{t('uiLabel.Total')}</span>
                    {form.stay_kind && form.stay_kind !== 'paid' ? (
                      // The tariff, struck through, and the word beside it: what
                      // the rooms would have earned, and that they will not.
                      <span>
                        <span className="text-sm text-gray-400 line-through">{money(total)}</span>{' '}
                        <span className="font-semibold text-amber-700 dark:text-amber-300">{t('hotelUi.bookingForm.notCharged')}</span>
                      </span>
                    ) : (
                      <span className="text-xl font-semibold text-black dark:text-white">{money(total)}</span>
                    )}
                  </div>
                ) : null}

                {advance > 0 ? (
                  <div className="-mt-2 mb-3 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-gray-600 dark:text-gray-300">{t('uiLabel.Advance')}</span>
                      <span className="text-gray-700 dark:text-gray-200">− {money(advance)}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-gray-600 dark:text-gray-300">{t('uiLabel.Due')}</span>
                      <span
                        className={
                          advance > total
                            ? 'font-semibold text-danger dark:text-red-400'
                            : 'font-semibold text-black dark:text-white'
                        }
                      >
                        {money(Math.max(0, total - advance))}
                      </span>
                    </div>
                  </div>
                ) : null}

                {/* Full width only in the narrow side column. When the summary
                    runs the width of a tablet, two full-width bars were far
                    too heavy: there they sit at the right at their own size. */}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <ButtonLoading
                    id="booking_save"
                    onClick={save}
                    buttonLoading={saving}
                    label={saveLabel}
                    variant="primary"
                    icon={<FiSave size={16} />}
                    className="px-6 @5xl:basis-full"
                  />
                  <ButtonLoading
                    onClick={() => navigate(backTo())}
                    buttonLoading={false}
                    label={t('uiLabel.Cancel')}
                    icon={<FiX size={16} />}
                    className="px-4 @5xl:flex-1"
                  />
                </div>
              </div>
            </aside>
          </div>
        </>
      )}

      <GuestProfileDrawer guest={profileOf} branchId={branchId} onClose={() => setProfileOf(null)} />

      {/* ⚠️ NOT A WARNING -- A REFUSAL, EXPLAINED.
          It once offered "Change it anyway", and the charge then stayed on the
          folio with nothing able to take it off: a guest moved 101 → 102 → 103
          on one night ended up holding one room and owing for three, each with
          its own posted voucher. The server refuses it now, so the button that
          offered to do it would be offering something that cannot happen --
          hence `disabled`, with the message carrying the reason and the way
          out. */}
      <ConfirmModal
        show={warning !== null}
        title={t('uiLabel.These nights are already billed')}
        confirmLabel={t('hotelUi.bookingForm.cannotBeDropped')}
        cancelLabel={t('uiLabel.Close')}
        disabled
        className="bg-primary hover:bg-primary/90"
        loading={saving}
        onCancel={() => setWarning(null)}
        // Belt and braces. The button is disabled, so this cannot be reached --
        // and if it ever were, closing is the one thing that must not write.
        onConfirm={() => setWarning(null)}
        message={
          <>
            <span className="block">
              <strong className="text-danger dark:text-red-400">
                {counted(
                  Number(warning?.billed_dropping),
                  'hotelUi.bookingForm.billedDroppingOne',
                  'hotelUi.bookingForm.billedDroppingMany',
                )}
              </strong>{' '}
              {t('hotelUi.bookingForm.billedNightNote')}
            </span>

            {(warning?.billed_lines ?? []).length ? (
              <span className="mt-2 block text-xs text-gray-600 dark:text-gray-300">
                {(warning?.billed_lines ?? [])
                  .map((line: any) => `${line.description} · ${money(line.amount)}`)
                  .join(', ')}
              </span>
            ) : null}

            {/* A refusal that only refuses teaches people to stop using the
                screen. This is what is still open to them. */}
            <span className="mt-2 block text-xs text-gray-600 dark:text-gray-300">
              {t('hotelUi.bookingForm.stillOpenNote')}
            </span>
          </>
        }
      />
    </div>
  );
};

export default BookingFormScreen;
