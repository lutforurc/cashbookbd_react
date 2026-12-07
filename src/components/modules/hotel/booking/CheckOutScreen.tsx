import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiLogOut } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import ToggleSwitch from '../../../utils/fields/ToggleSwitch';
import InputDatePicker from '../../../utils/fields/DatePicker';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import Table from '../../../utils/others/Table';
import Loader from '../../../../common/Loader';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';

import httpService from '../../../services/httpService';
import { API_HOTEL_PARTY_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { formatDayMonthYear } from '../../../utils/utils-functions/formatDate';
import { money, localDate } from '../setupHelpers';
import { checkoutRead, checkoutSave, clearCheckout } from './bookingSlice';

/**
 * Letting the guest go -- screen 6.
 *
 * ⚠️ THE BALANCE HERE IS NOT THE FOLIO'S, and that is the single thing about
 * this screen worth understanding. The folio shows what has been CHARGED; this
 * shows what will have been charged once the remaining nights are billed --
 * which, on the morning a guest actually leaves, is usually the whole stay.
 * Showing the folio's figure here would send them away owing everything.
 *
 * ⚠️ EVERY NUMBER IS CONDITIONAL ON THE DEPARTURE DATE. Change the date and the
 * plan is read again from the server rather than filtered here: which nights go
 * back, which get billed and what the rates on them were are all the server's
 * arithmetic, and a second copy on this screen would be a second answer.
 *
 * ⚠️ THIS ONE DELETES THINGS. The nights the guest is not staying are released
 * so the beds can be sold again, and there is no undo -- which is why the
 * button asks first, and why the dialog says what is about to go.
 *
 * ⚠️ A BALANCE MUST BE SOMEBODY'S. The server refuses to end a stay that still
 * owes money with nobody's name against it: either it is settled on the folio,
 * or it is carried to a named party. That is a decision of the business, not a
 * validation rule to be worked around -- an anonymous due is a receivable
 * nobody can ever chase.
 *
 * ⚠️ AND IT NOW REACHES THE LEDGER (spec 5, 2026-08-26). Ending a stay raises a
 * journal for the nights it bills, and a SECOND one where a balance is carried
 * -- Dr the party, Cr Advance Against Booking -- so the receivable arrives in
 * that party's own ledger with a voucher explaining it. The amber banner that
 * used to say none of this happened has come down.
 */

const asText = (date: Date | null) => {
  if (!date) return '';

  // Local parts, never toISOString(): a date at the desk is a calendar date,
  // and going through UTC moves it a day for half the world.
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
};

const today = () => asText(new Date());

/**
 * Parties, for the balance that is going on somebody's account.
 *
 * ⚠️ Answers cust_party_infos.id, which is what billed_to_party_id points at.
 * The chart dropdowns elsewhere in this app answer coa4 ids and are NOT
 * interchangeable with it, which is why this does not reuse one of them.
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

const CheckOutScreen = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams();

  const plan = useSelector((state: any) => state.hotelBooking.checkout);
  const loading = useSelector((state: any) => state.hotelBooking.checkoutLoading);
  const saving = useSelector((state: any) => state.hotelBooking.saving);
  // The server's own sentence when it refuses a departure -- see the !plan
  // branch below.
  const refusal = useSelector((state: any) => state.hotelBooking.error);

  const [departure, setDeparture] = useState<string>(today());
  const [party, setParty] = useState<any>(null);
  const [reason, setReason] = useState('');
  // Bill-wise due: leave the balance on the booking instead of naming a party.
  // On by default: where the branch allows it, bill-wise due is the normal way out.
  const [leaveOwing, setLeaveOwing] = useState(true);
  const [asking, setAsking] = useState(false);

  /**
   * The rooms leaving, or null for "whatever the server takes as all of them".
   *
   * ⚠️ NULL IS NOT AN EMPTY LIST. Sending no rooms means every room -- which is
   * what this screen meant before §6.5 and still means on the ordinary
   * departure. An empty array would mean the same thing to the server, which is
   * why the toggle below refuses to empty it.
   */
  const [picked, setPicked] = useState<number[] | null>(null);

  const load = useCallback(
    (on: string, rooms: number[] | null) => {
      if (id) {
        dispatch(
          checkoutRead({
            id: Number(id),
            departure_date: on,
            resource_ids: rooms ?? undefined,
          }),
        );
      }
    },
    [dispatch, id],
  );

  // Read again on every change of date OR of which rooms are going. See the
  // header: the figures belong to the date and the rooms, not to the booking.
  useEffect(() => {
    load(departure, picked);
  }, [load, departure, picked]);

  useEffect(() => () => {
    dispatch(clearCheckout());
  }, [dispatch]);

  const booking = plan?.booking;
  const totals = plan?.totals;
  const balance = Number(plan?.balance ?? 0);

  const rooms: any[] = plan?.rooms ?? [];

  // ⚠️ Whether this check-out ENDS the stay, which is the server's answer and
  // not a count done here. Everything about money on this screen hangs on it: a
  // room going home mid-stay settles nothing, because one stay is one bill.
  const closing = plan ? plan.closes_booking !== false : true;

  // Already on the booking, so a corporate stay taken on the telephone does not
  // have to be looked up again at the desk.
  const alreadyBilledTo = booking?.billed_to_party_id;
  // The server's answer: bill-wise branch, the permission, a balance that is there.
  const canLeaveOwing = !!plan?.can_checkout_due;
  const leavingOwing = canLeaveOwing && leaveOwing && !party;
  const needsParty = closing && balance > 0 && !party && !alreadyBilledTo && !leavingOwing;
  // Who let them go, and why, is the whole record of a balance left on a booking.
  const needsReason = leavingOwing && !alreadyBilledTo && !reason.trim();

  /**
   * Tick a room on or off.
   *
   * ⚠️ Never down to nothing. An empty list reads to the server as "all rooms",
   * so a desk that unticked the last one would be shown the figures for the
   * whole stay and press the button on them.
   */
  const toggle = (roomId: number) => {
    const on = rooms
      .filter((room: any) => room.chosen && !room.already_left)
      .map((room: any) => Number(room.room_resource_id));

    const next = on.includes(roomId)
      ? on.filter((held: number) => held !== roomId)
      : [...on, roomId];

    if (next.length) setPicked(next);
  };

  const nightColumns = useMemo(
    () => [
      {
        key: 'stay_date',
        header: t('hotelUi.checkout.colNight'),
        render: (row: any) => (
          <span className="text-black dark:text-white">{formatDayMonthYear(row.stay_date)}</span>
        ),
      },
      {
        // ⚠️ Without this the table is unreadable the moment a booking has two
        // rooms: four identical "Whole room, 2,500" lines and nothing saying
        // which room each belongs to.
        key: 'room',
        header: t('uiLabel.Room'),
        render: (row: any) => row.room ?? '—',
      },
      {
        key: 'let_as',
        header: t('hotelUi.checkout.colLetAs'),
        render: (row: any) =>
          row.let_as === 'seat' ? t('hotelUi.checkout.byTheBed') : t('hotelUi.checkout.wholeRoom'),
      },
      {
        key: 'rent',
        header: t('hotelUi.checkout.colRent'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.rent ?? 0),
      },
    ],
    [t],
  );

  const confirm = async () => {
    try {
      const result = await dispatch(
        checkoutSave({
          id: Number(id),
          departure_date: departure,
          billed_to_party_id: party?.value ? Number(party.value) : undefined,
          reason: reason.trim() || undefined,

          // ⚠️ What is on the SCREEN, read back from the plan rather than from
          // `picked` -- which is null until somebody unticks something, and
          // would send nothing on the very departure it was meant to describe.
          resource_ids: rooms
            .filter((room: any) => room.chosen && !room.already_left)
            .map((room: any) => Number(room.room_resource_id)),
        }),
      ).unwrap();

      toast.success(result.message);
      setAsking(false);

      // ⚠️ A stay that is still running stays on this screen. The desk has
      // guests upstairs and often another room to let go in the same breath,
      // and sending it back to the list would make it find the booking again.
      // The ticks are cleared with it: the rooms just released are gone, and
      // holding them in `picked` would ask the server for a check-out of rooms
      // that have already left.
      if (result?.data?.closes_booking === false) {
        setPicked(null);
        setParty(null);
        setReason('');
        setLeaveOwing(true);

        return;
      }

      navigate(routes.hotel_bookings);
    } catch (error: any) {
      // The server's own sentence, which names the figure still owing or the
      // date it refused. A replacement here would say less.
      toast.error(String(error));
      setAsking(false);
    }
  };

  if (loading && !plan) return <Loader />;

  if (!plan) {
    return (
      <div>
        <HelmetTitle title={t('uiLabel.Check out')} />

        <button
          type="button"
          onClick={() => navigate(routes.hotel_bookings)}
          className="mb-3 -ml-1 flex items-center gap-2 rounded px-1 py-1 text-base font-semibold text-primary hover:underline dark:text-secondary"
        >
          <FiArrowLeft size={18} /> {t('hotelUi.checkout.backToBookings')}
        </button>

        {/* The server refuses a departure it cannot make sense of -- a day
            after the booking ends, or one nobody slept -- and says why. The
            date box stays so the desk can answer it rather than go back.

            ⚠️ ITS SENTENCE IS SHOWN, not replaced. "Try another date" under a
            refusal like "these guests do not arrive until the 27th" sends the
            clerk round a date box that can never answer it. The fixed wording
            stays below as the way forward. */}
        {refusal ? (
          <p className="mb-3 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
            {refusal}
          </p>
        ) : null}

        <p className="rounded border border-[rgb(var(--c-border))] p-6 text-center text-sm text-gray-500 dark:text-gray-400">
          {picked
            ? t('hotelUi.checkout.pickedRefused', { date: formatDayMonthYear(departure) })
            : t('hotelUi.checkout.stayRefused', { date: formatDayMonthYear(departure) })}
        </p>

        {/* ⚠️ THE WAY OUT OF A CORNER. A refused date wipes the plan, and the
            room picker goes with it — so a desk that ticked one room and then
            chose a date that room cannot leave on would be left with a date
            box that refuses every answer, and no way to untick anything. */}
        {picked ? (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="text-sm font-medium text-primary hover:underline dark:text-secondary"
            >
              {t('hotelUi.checkout.everyRoomInstead')}
            </button>
          </div>
        ) : null}

        <div className="mt-3 max-w-xs">
          <InputDatePicker
            id="departure_retry"
            name="departure_date"
            label={t('hotelUi.checkout.leavingOn')}
            selectedDate={localDate(departure)}
            setSelectedDate={(d: Date | null) => setDeparture(asText(d) || today())}
            setCurrentDate={(d: Date | null) => setDeparture(asText(d) || today())}
            className="w-full"
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Check out')} />

      <button
        type="button"
        onClick={() => navigate(routes.hotel_bookings)}
        className="mb-3 -ml-1 flex items-center gap-2 rounded px-1 py-1 text-base font-semibold text-primary hover:underline dark:text-secondary"
      >
        <FiArrowLeft size={18} /> {t('hotelUi.checkout.backToBookings')}
      </button>

      {/* ⚠️ The amber "not in the accounts" banner came down on 2026-08-26,
          when the vouchers of spec 5 were written — checking out now raises a
          journal for the nights and a second one for a balance carried to a
          party. What replaces it is the one thing that can still stop it. */}
      {plan.chart_missing?.length ? (
        <p className="mb-3 rounded border border-danger bg-rose-50 p-2.5 text-xs text-rose-900 dark:border-danger dark:bg-rose-500/15 dark:text-rose-50">
          <strong>{t('hotelUi.checkout.chartNotReady')}</strong>{' '}
          {t('hotelUi.checkout.chartMissingExplain', { list: plan.chart_missing.join(', ') })}
        </p>
      ) : null}

      <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <div className="text-lg font-semibold text-black dark:text-white">
              {booking?.booking_no}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {booking?.booker_name} · {t('hotelUi.checkout.booked')} {formatDayMonthYear(booking?.check_in_date)} →{' '}
              {/* The same DD/MM/YYYY as the arrival beside it -- the plan
                  sends the server's YYYY-MM-DD. */}
              {formatDayMonthYear(plan.booked_out_on)}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-right">
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{t('hotelUi.checkout.toBeCharged')}</div>
              <div className="text-base font-semibold text-black dark:text-white">
                {money(totals?.rounded ?? 0)}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{t('uiLabel.Paid')}</div>
              <div className="text-base font-semibold text-black dark:text-white">
                {money(plan.paid ?? 0)}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                {balance < 0 ? t('hotelUi.checkout.inHand') : t('hotelUi.checkout.toSettle')}
              </div>
              {/* A negative balance is the guest's money, not a debt. Shown as
                  "in hand" and positive: "−500 to settle" is read wrongly by
                  everybody at least once. */}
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
          </div>
        </div>

        {/* ⚠️ The figure above is not the folio's. Said here rather than left
            for somebody to discover by comparing two screens. */}
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {plan.same_day ? (
            <>
              {t('hotelUi.checkout.sameDayA')}{' '}
              <strong className="text-black dark:text-white">
                {t('hotelUi.checkout.nightOf', { date: formatDayMonthYear(plan.last_night_billed) })}
              </strong>{' '}
              {t('hotelUi.checkout.sameDayB')}
            </>
          ) : (
            <>
              {t('hotelUi.checkout.countsNights', {
                n: plan.nights_to_bill,
                nightWord: plan.nights_to_bill === 1 ? t('hotelUi.checkout.nightWord') : t('hotelUi.checkout.nightsWord'),
                where: closing
                  ? ''
                  : plan.rooms_leaving === 1
                    ? t('hotelUi.checkout.inRoomLeaving')
                    : t('hotelUi.checkout.inRoomsLeaving'),
              })}
            </>
          )}
          {closing ? null : (
            <>
              {' '}
              {t('hotelUi.checkout.roomsStayingNotBilled')}
            </>
          )}
        </p>
      </div>

      {/* ⚠️ The rooms, before the date. A stay is not always ended all at once
          (§6.5): guests in one room of four can go home on Wednesday, and the
          desk decides WHO is leaving before it decides anything else. Shown
          only where there is a choice to make — one room needs no picker. */}
      {rooms.length > 1 ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">
            {t('hotelUi.checkout.whichRoomsLeaving')}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room: any) => {
              const roomId = Number(room.room_resource_id);

              // ⚠️ Already LEFT, not "nothing pending". A room whose nights the
              // night audit billed days ago is pending nothing and is still
              // full of guests -- ticking it is exactly what ends their stay.
              const gone = !!room.already_left;

              return (
                <label
                  key={roomId}
                  className={`flex items-start gap-2 rounded border p-2 text-sm ${
                    gone
                      ? 'cursor-not-allowed border-[rgb(var(--c-border))] opacity-60'
                      : room.chosen
                        ? 'cursor-pointer border-primary bg-primary/5 dark:border-secondary'
                        : 'cursor-pointer border-[rgb(var(--c-border))]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={!gone && !!room.chosen}
                    disabled={gone}
                    onChange={() => toggle(roomId)}
                  />

                  <span className="leading-snug">
                    <span className="block font-medium text-black dark:text-white">
                      {room.room}
                    </span>

                    {/* A room already let go says so instead of showing figures
                        that are all zero — the desk asks why they are zero. */}
                    {gone ? (
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {t('hotelUi.checkout.alreadyLeft', {
                          n: room.nights_held,
                          nightWord: room.nights_held === 1 ? t('hotelUi.checkout.nightWord') : t('hotelUi.checkout.nightsWord'),
                        })}
                      </span>
                    ) : (
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {t('hotelUi.checkout.nToBill', { n: room.nights_to_bill })}
                        {room.nights_to_release
                          ? `, ${t('hotelUi.checkout.nToRelease', { n: room.nights_to_release })}`
                          : ''}{' '}
                        · {t('hotelUi.checkout.through', { date: room.last_night })}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>

          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {closing ? (
              <>
                {t('hotelUi.checkout.everyRoomLeaving')}
              </>
            ) : (
              <>
                <strong className="text-black dark:text-white">
                  {plan.rooms_staying === 1
                    ? t('hotelUi.checkout.roomStaysOccupied', { n: plan.rooms_staying })
                    : t('hotelUi.checkout.roomsStayOccupied', { n: plan.rooms_staying })}
                </strong>{' '}
                {t('hotelUi.checkout.bookingStaysOpen')}
              </>
            )}
          </p>
        </div>
      ) : null}

      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <InputDatePicker
          id="departure_date"
          name="departure_date"
          label={t('hotelUi.checkout.leavingOn')}
          selectedDate={localDate(departure)}
          setSelectedDate={(d: Date | null) => setDeparture(asText(d) || today())}
          setCurrentDate={(d: Date | null) => setDeparture(asText(d) || today())}
          className="w-full"
        />

        <div className="md:col-span-2 flex items-end">
          {/* The check-out day is not a night (spec: 15th to 18th is three
              nights). Worth saying beside the date, because the desk reads the
              box as "last night here" at least once.

              ⚠️ EXCEPT ON A SAME-DAY DEPARTURE, where it is the opposite and
              the screen has to say so: they go the day they came, no night was
              slept, and the one night they took the room for is on the bill. */}
          <p className="text-xs leading-snug text-gray-500 dark:text-gray-400">
            {plan.same_day ? (
              <>
                {t('hotelUi.checkout.leavingSameDayA')}{' '}
                <strong className="text-black dark:text-white">
                  {t('hotelUi.checkout.nightOf', { date: formatDayMonthYear(plan.last_night_billed) })}
                </strong>{' '}
                {t('hotelUi.checkout.leavingSameDayB')}
              </>
            ) : (
              <>
                {t('hotelUi.checkout.leaveDayNotCharged')}
                {plan.leaving_early ? (
                  <>
                    {' '}
                    <strong className="text-danger dark:text-red-400">
                      {plan.nights_released === 1
                        ? t('hotelUi.checkout.bedNight', { n: plan.nights_released })
                        : t('hotelUi.checkout.bedNights', { n: plan.nights_released })}
                    </strong>{' '}
                    {t('hotelUi.checkout.earlyDeparture')}
                  </>
                ) : (
                  ` ${t('hotelUi.checkout.leavingOnEndDay')}`
                )}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Only when there is something to carry, and only when the stay is
          actually ending. A party picker on a settled bill invites somebody to
          fill it in and put a paid stay on an account; one on a partial
          check-out invites them to bill a company for a stay still running. */}
      {closing && balance > 0 ? (
        <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 text-sm font-medium text-black dark:text-white">
            {t('hotelUi.checkout.whoOwes', { amount: money(balance) })}
          </div>

          {alreadyBilledTo && !party ? (
            <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
              {t('hotelUi.checkout.alreadyBilledToParty')}
            </p>
          ) : null}

          <div className="max-w-lg">
            <DdlMultiline
              id="billed_to_party_id"
              name="billed_to_party_id"
              fetchOptions={findParties}
              defaultOptions
              value={party}
              onSelect={(chosen: any) => setParty(chosen)}
              placeholder={t('hotelUi.checkout.searchPartyPlaceholder')}
            />
          </div>

          {canLeaveOwing && !alreadyBilledTo ? (
            <div className="mt-3">
              <ToggleSwitch
                id="leave_owing"
                name="leave_owing"
                checked={leaveOwing && !party}
                disabled={!!party}
                onChange={(e) => setLeaveOwing(e.target.checked)}
                labelClassName="text-sm font-medium text-black dark:text-white"
                label={t('hotelUi.checkout.owingOnBooking', { amount: money(balance) })}
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {t('hotelUi.checkout.leaveOwingExplain')}
              </p>
            </div>
          ) : null}

          <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {t('hotelUi.checkout.settleOnFolio')}{' '}
            {canLeaveOwing
              ? t('hotelUi.checkout.orLeaveOwing')
              : t('hotelUi.checkout.cannotLeaveAgainstNobody')}
          </p>
        </div>
      ) : null}

      {/* ⚠️ NIGHTS ALREADY CHARGED THAT ARE BEING GIVEN BACK. Screen 5 bills
          every night a booking holds, future ones included — so a stay billed
          on Monday and cut short on Wednesday has the guest paying for nights
          they will not sleep. The rows go; the folio lines stay, because taking
          money back off a bill is a credit note and this module has none. Said
          here, before the button, so the desk adjusts the folio rather than
          finding out from the guest. */}
      {plan.billed_ahead ? (
        <p className="mb-4 rounded border border-warning bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-warning dark:bg-amber-500/15 dark:text-amber-50">
          <strong>
            {plan.billed_ahead === 1
              ? t('hotelUi.checkout.billedAheadOne', { n: plan.billed_ahead })
              : t('hotelUi.checkout.billedAheadMany', { n: plan.billed_ahead })}
          </strong>{' '}
          {t('hotelUi.checkout.billedAheadExplain')}
        </p>
      ) : null}

      {/* ⚠️ Only at the end, like the party picker. Money in hand over the bill
          is the ORDINARY state of a stay that took an advance and still has
          rooms occupied — refusing a room's departure over it would make an
          advance impossible to take. */}
      {closing && balance < 0 ? (
        <p className="mb-4 rounded border border-danger bg-rose-50 p-2.5 text-xs text-rose-900 dark:border-danger dark:bg-rose-500/15 dark:text-rose-50">
          <strong>{t('hotelUi.checkout.heldOverBill', { amount: money(Math.abs(balance)) })}</strong>{' '}
          {t('hotelUi.checkout.refundOnFolio')}
        </p>
      ) : null}

      <div className="mb-4 max-w-lg">
        <InputElement
          id="checkout_reason"
          name="reason"
          label={leavingOwing ? t('hotelUi.checkout.reasonOwingLabel') : t('hotelUi.checkout.noteOptional')}
          placeholder={t('hotelUi.checkout.reasonPlaceholder')}
          value={reason}
          onChange={(e: any) => setReason(e.target.value)}
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {t('hotelUi.checkout.reasonKeptExplain')}
        </p>
      </div>

      <div className="mb-5">
        <ButtonLoading
          onClick={() => setAsking(true)}
          buttonLoading={saving}
          // Says what it will do. "Check out" on a booking where three rooms
          // are staying reads as ending the stay, which it is not.
          label={
            closing
              ? t('uiLabel.Check out')
              : plan.rooms_leaving === 1
                ? t('hotelUi.checkout.checkOutNRoom', { n: plan.rooms_leaving })
                : t('hotelUi.checkout.checkOutNRooms', { n: plan.rooms_leaving })
          }
          variant="primary"
          icon={<FiLogOut size={16} />}
          // The third reason it can be refused, and the only one the desk
          // cannot fix from this screen: the chart has no heads to post to.
          disabled={
            needsParty
            || needsReason
            || (closing && balance < 0)
            || (!closing && !plan.rooms_leaving)
            || !!plan.chart_missing?.length
          }
        />
        {needsParty ? (
          <span className="ml-3 text-xs text-gray-500 dark:text-gray-400">
            {t('hotelUi.checkout.needsParty')}
          </span>
        ) : needsReason ? (
          <span className="ml-3 text-xs text-gray-500 dark:text-gray-400">
            {t('hotelUi.checkout.needsReason')}
          </span>
        ) : !closing && !plan.rooms_leaving ? (
          // The button is dead and the reason is not on the screen otherwise:
          // every room ticked has already been let go.
          <span className="ml-3 text-xs text-gray-500 dark:text-gray-400">
            {t('hotelUi.checkout.tickRoomNotLeft')}
          </span>
        ) : null}
      </div>

      <div className="mb-2 text-sm font-medium text-black dark:text-white">
        {t('hotelUi.checkout.nightsGoingOnBill')}
      </div>
      <Table
        columns={nightColumns}
        data={plan.lines_to_add ?? []}
        noDataMessage={t('hotelUi.checkout.everyNightOnBill')}
      />

      {/* The app's own dialog, not the browser's. It can say what is about to
          be destroyed, which is the part that cannot be taken back. */}
      <ConfirmModal
        show={asking}
        title={closing ? t('hotelUi.checkout.endThisStay') : t('hotelUi.checkout.letRoomsGo')}
        confirmLabel={t('uiLabel.Check out')}
        cancelLabel={t('hotelUi.checkout.notYet')}
        className="bg-primary hover:bg-primary/90"
        loading={saving}
        onCancel={() => setAsking(false)}
        onConfirm={confirm}
        message={
          <>
            <span className="block">
              {closing ? (
                <>
                  <strong className="text-black dark:text-white">
                    {booking?.booking_no}
                  </strong>{' '}
                  {t('hotelUi.checkout.leavesOn', { date: departure })}
                </>
              ) : (
                <>
                  <strong className="text-black dark:text-white">
                    {rooms
                      .filter((room: any) => room.chosen && !room.already_left)
                      .map((room: any) => room.room)
                      .join(', ')}
                  </strong>{' '}
                  {t('hotelUi.checkout.roomsLeaveBookingOn', { booking: booking?.booking_no, date: departure })}
                </>
              )}
            </span>

            {plan.nights_to_bill ? (
              <span className="mt-2 block">
                {plan.nights_to_bill === 1
                  ? t('hotelUi.checkout.nightWillGoOnBill', { n: plan.nights_to_bill })
                  : t('hotelUi.checkout.nightsWillGoOnBill', { n: plan.nights_to_bill })}
              </span>
            ) : null}

            {/* The same-day charge, said before the button rather than argued
                about at the counter. */}
            {plan.same_day ? (
              <span className="mt-2 block">
                {t('hotelUi.checkout.sameDayDialog', { date: formatDayMonthYear(plan.last_night_billed) })}
              </span>
            ) : null}

            {plan.billed_ahead ? (
              <span className="mt-2 block text-danger dark:text-red-400">
                {plan.billed_ahead === 1
                  ? t('hotelUi.checkout.billedAheadDialogOne', { n: plan.billed_ahead })
                  : t('hotelUi.checkout.billedAheadDialogMany', { n: plan.billed_ahead })}
              </span>
            ) : null}

            {/* ⚠️ The irreversible half, said in the dialog rather than after. */}
            {plan.nights_released ? (
              <span className="mt-2 block text-danger dark:text-red-400">
                {plan.nights_released === 1
                  ? t('hotelUi.checkout.bedNight', { n: plan.nights_released })
                  : t('hotelUi.checkout.bedNights', { n: plan.nights_released })}{' '}
                {t('hotelUi.checkout.releasedCannotUndo')}
              </span>
            ) : null}

            {/* ⚠️ On a partial check-out the money is not answered for at all,
                and the dialog says so rather than staying silent — the desk is
                about to send a guest away and needs to know the bill is still
                running. */}
            {!closing ? (
              <span className="mt-2 block">
                {plan.rooms_staying === 1
                  ? t('hotelUi.checkout.stayGoesOnRoom', { n: plan.rooms_staying, amount: money(balance) })
                  : t('hotelUi.checkout.stayGoesOnRooms', { n: plan.rooms_staying, amount: money(balance) })}
              </span>
            ) : balance > 0 && leavingOwing && !alreadyBilledTo ? (
              <span className="mt-2 block">
                {t('hotelUi.checkout.willStayA', { amount: money(balance) })}{' '}
                <strong className="text-black dark:text-white">{t('hotelUi.checkout.owingOnThisBooking')}</strong>
                {t('hotelUi.checkout.willStayB')}
              </span>
            ) : balance > 0 ? (
              <span className="mt-2 block">
                {t('hotelUi.checkout.willBeCarriedTo', { amount: money(balance) })}{' '}
                <strong className="text-black dark:text-white">
                  {party?.label ?? t('hotelUi.checkout.partyAlreadyOnBooking')}
                </strong>
                {t('hotelUi.checkout.carriedToEnd')}
              </span>
            ) : (
              <span className="mt-2 block">{t('hotelUi.checkout.nothingOwing')}</span>
            )}
          </>
        }
      />
    </div>
  );
};

export default CheckOutScreen;
