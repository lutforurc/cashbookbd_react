import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import httpService from '../../../services/httpService';
import i18n from '../../../../i18n';
import {
  API_HOTEL_AMENITY_VARIANCE_URL,
  API_HOTEL_COLLECTION_URL,
  API_HOTEL_PERFORMANCE_URL,
  API_HOTEL_REGISTER_URL,
  API_HOTEL_ROOM_CHART_URL,
  API_HOTEL_VAT_SUMMARY_URL,
} from '../../../services/apiRoutes';

/**
 * Reading the property back: who was here, and what came in.
 *
 * Its own slice rather than a corner of hotelBooking. That one holds what a
 * clerk is doing to ONE booking right now and is written to constantly; this
 * holds an answer about a whole property on a date, and the two have opposite
 * lifetimes. Keeping them apart is what stops a register being invalidated
 * because somebody took a payment on an unrelated stay.
 *
 * ⚠️ NEITHER ANSWER IS CACHED ACROSS A DATE. Both are read again whenever the
 * date or the branch changes rather than filtered on screen — the server works
 * out who was in a bed on a given night from the nights table, and no filter
 * over yesterday's answer can produce today's.
 */

const unwrap = (res: any) => res?.data?.data?.data ?? res?.data?.data ?? null;

const said = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

/**
 * The guest register for one night, or the day's arrivals or departures.
 *
 * ⚠️ It answers who SLEPT here, not who booked to. A guest who left early holds
 * no night after their departure, and the register follows the nights — see the
 * controller's header for why that distinction is the whole point of the report.
 */
export const registerRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelReport/registerRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_REGISTER_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.reportSlice.registerFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.reportSlice.registerFailed')));
    }
  },
);

/** Money taken between two dates, netted, with the voucher against each row. */
export const collectionRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelReport/collectionRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_COLLECTION_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.reportSlice.collectionFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.reportSlice.collectionFailed')));
    }
  },
);

/**
 * Occupancy, ADR and RevPAR over a range of dates.
 *
 * ⚠️ The server REFUSES a property that does not let rooms by the night, and
 * the refusal carries the reason. The screen hides the tab on the same answer,
 * so this rejection is the second door rather than the first — but it is the
 * one that cannot be got past by typing a URL.
 */
export const performanceRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelReport/performanceRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_PERFORMANCE_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.reportSlice.figuresFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.reportSlice.figuresFailed')));
    }
  },
);

/**
 * What the rooms should have used against what the store gave out, and how much
 * of the month's issues say which event they fed.
 *
 * ⚠️ Unlike the figures above it, this one does NOT refuse a property that lets
 * no rooms. A community centre issues kitchen material for its events and needs
 * the tagging half of the answer; the room half comes back empty, which on a
 * property with no rooms is the truth rather than a bad month.
 */
export const amenityRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelReport/amenityRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_AMENITY_VARIANCE_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.reportSlice.varianceFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.reportSlice.varianceFailed')));
    }
  },
);

/**
 * VAT collected at each rate between two dates — the figure the person
 * filling in the VAT return needs, grouped by the rate recorded on the lines.
 */
export const vatSummaryRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelReport/vatSummaryRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_VAT_SUMMARY_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.reportSlice.vatFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.reportSlice.vatFailed')));
    }
  },
);

/** The month's room chart: which room was let on which night. */
export const roomChartRead = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'hotelReport/roomChartRead',
  async (params, { rejectWithValue }) => {
    try {
      const res = await httpService.get(API_HOTEL_ROOM_CHART_URL, { params });
      if (res.data?.success === true) return unwrap(res);
      return rejectWithValue(res.data?.message || i18n.t('hotelUi.reportSlice.chartFailed'));
    } catch (error: any) {
      return rejectWithValue(said(error, i18n.t('hotelUi.reportSlice.chartFailed')));
    }
  },
);

interface ReportState {
  register: any | null;
  collection: any | null;
  performance: any | null;
  amenity: any | null;
  vatSummary: any | null;
  roomChart: any | null;
  loading: boolean;
  error: string | null;
  /** Each report's own refusal, keyed by its slot -- see the rejected case. */
  errors: Record<string, string | null>;
}

const initialState: ReportState = {
  register: null,
  collection: null,
  performance: null,
  amenity: null,
  vatSummary: null,
  roomChart: null,
  loading: false,
  error: null,
  errors: {},
};

const reportSlice = createSlice({
  name: 'hotelReport',
  initialState,
  reducers: {
    /**
     * Thrown away on the way off the screen.
     *
     * ⚠️ The register names people and carries their NIDs. Left in the store it
     * would be painted under the next branch's heading for the moment before
     * that branch's own read came back — which on this report means showing one
     * property's guest list under another property's name.
     */
    clearReports() {
      return { ...initialState };
    },
  },
  extraReducers: (builder) => {
    const slotOf: Record<string, 'register' | 'collection' | 'performance' | 'amenity' | 'vatSummary' | 'roomChart'> = {
      [registerRead.typePrefix]: 'register',
      [collectionRead.typePrefix]: 'collection',
      [performanceRead.typePrefix]: 'performance',
      [amenityRead.typePrefix]: 'amenity',
      [vatSummaryRead.typePrefix]: 'vatSummary',
      [roomChartRead.typePrefix]: 'roomChart',
    };

    [registerRead, collectionRead, performanceRead, amenityRead, vatSummaryRead, roomChartRead].forEach((thunk: any) => {
      builder
        .addCase(thunk.pending, (state: any) => {
          state.loading = true;
          state.error = null;
          state.errors = { ...(state.errors ?? {}), [slotOf[thunk.typePrefix]]: null };
        })
        .addCase(thunk.rejected, (state: any, action: any) => {
          state.loading = false;
          state.error = action.payload || i18n.t('hotelUi.reportSlice.failed');
          // ⚠️ AND UNDER ITS OWN REPORT. One shared `error` showed a failed
          // register's sentence on whichever tab was open; `errors` keeps each
          // report's refusal with that report.
          state.errors = {
            ...(state.errors ?? {}),
            [slotOf[thunk.typePrefix]]: action.payload || i18n.t('hotelUi.reportSlice.failed'),
          };
          // ⚠️ Blanked rather than left standing. A stale register on screen
          // under a date the server refused is a list of names attached to the
          // wrong night, and somebody would read it as an answer. The same goes
          // for an occupancy figure: it is a number people quote out loud.
          state[slotOf[thunk.typePrefix]] = null;
        });
    });

    builder
      .addCase(registerRead.fulfilled, (state, action) => {
        state.loading = false;
        state.register = action.payload;
      })
      .addCase(collectionRead.fulfilled, (state, action) => {
        state.loading = false;
        state.collection = action.payload;
      })
      .addCase(performanceRead.fulfilled, (state, action) => {
        state.loading = false;
        state.performance = action.payload;
      })
      .addCase(amenityRead.fulfilled, (state, action) => {
        state.loading = false;
        state.amenity = action.payload;
      })
      .addCase(vatSummaryRead.fulfilled, (state, action) => {
        state.loading = false;
        state.vatSummary = action.payload;
      })
      .addCase(roomChartRead.fulfilled, (state, action) => {
        state.loading = false;
        state.roomChart = action.payload;
      });
  },
});

export const { clearReports } = reportSlice.actions;
export default reportSlice.reducer;
