import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import i18n from '../../../../i18n';
import httpService from '../../../services/httpService';
import { API_HOTEL_MONTH_URL, API_HOTEL_TIMELINE_URL } from '../../../services/apiRoutes';

/**
 * The property over time -- phase 4.
 *
 * ⚠️ NOTHING HERE IS A RESERVATION, and it is worth saying in the same place
 * bookingSlice says it: what these hold is what was true at the moment they were
 * read. The month is a report and reads as one; the tape chart looks more like
 * something you could click a room out of, and it is not -- a booking is taken
 * on the availability screen, against the unique key that actually stops a bed
 * being sold twice.
 */

const unwrap = (res: any) => res?.data?.data?.data ?? res?.data?.data ?? null;

const said = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

/** How full a month was, night by night, with ADR and RevPAR against it. */
export const monthRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelCalendar/monthRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_MONTH_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.calendar.readMonthFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.calendar.readMonthFailed')));
    }
  },
);

/** Rooms down the side, nights across the top -- the holes are the point. */
export const timelineRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelCalendar/timelineRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_TIMELINE_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.calendar.readChartFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.calendar.readChartFailed')));
    }
  },
);

interface CalendarState {
  month: any | null;
  timeline: any | null;
  /**
   * One flag per view. A shared one let the timeline's answer end the month's
   * spinner while the month was still being read, and the other way round.
   */
  monthLoading: boolean;
  timelineLoading: boolean;
  error: string | null;
  /**
   * ⚠️ THE LATEST READ OF EACH KIND, by its request id. Pressing the month
   * arrow twice sends two reads, and the server answers in whatever order it
   * likes: the earlier month arriving last painted November's grid under an
   * "October" heading. Only the answer to the newest read is kept.
   */
  monthRequest: string | null;
  timelineRequest: string | null;
}

const initialState: CalendarState = {
  month: null,
  timeline: null,
  monthLoading: false,
  timelineLoading: false,
  error: null,
  monthRequest: null,
  timelineRequest: null,
};

const calendarSlice = createSlice({
  name: 'hotelCalendar',
  initialState,
  reducers: {
    clearCalendar() {
      return { ...initialState };
    },
  },
  extraReducers: (builder) => {
    [monthRead, timelineRead].forEach((thunk: any) => {
      const key = thunk === monthRead ? 'monthRequest' : 'timelineRequest';
      const flag = thunk === monthRead ? 'monthLoading' : 'timelineLoading';

      builder
        .addCase(thunk.pending, (state: any, action: any) => {
          state[flag] = true;
          state.error = null;
          state[key] = action.meta.requestId;
        })
        .addCase(thunk.rejected, (state: any, action: any) => {
          // An older read failing says nothing about the one on screen.
          if (action.meta.requestId !== state[key]) return;

          state[flag] = false;
          state.error = action.payload || i18n.t('hotelUi.calendar.failed');
          // ⚠️ Blanked, not left standing. A month painted under a heading the
          // server refused would be one property's occupancy shown under
          // another's name -- and occupancy is a figure people quote.
          if (thunk === monthRead) state.month = null;
          else state.timeline = null;
        });
    });

    builder
      .addCase(monthRead.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.monthRequest) return;

        state.monthLoading = false;
        state.month = action.payload;
      })
      .addCase(timelineRead.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.timelineRequest) return;

        state.timelineLoading = false;
        state.timeline = action.payload;
      });
  },
});

export const { clearCalendar } = calendarSlice.actions;
export default calendarSlice.reducer;
