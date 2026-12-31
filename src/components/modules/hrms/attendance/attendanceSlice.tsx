import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import httpService from '../../../services/httpService';
import {
  API_ATTENDANCE_HOLIDAY_LIST_URL,
  API_ATTENDANCE_HOLIDAY_STORE_URL,
  API_ATTENDANCE_HOLIDAY_UPDATE_URL,
  API_ATTENDANCE_AUDIT_HISTORY_URL,
  API_ATTENDANCE_ENTRY_APPROVE_URL,
  API_ATTENDANCE_ENTRY_BULK_CLEAR_URL,
  API_ATTENDANCE_ENTRY_BULK_STORE_URL,
  API_ATTENDANCE_ENTRY_DELETE_URL,
  API_ATTENDANCE_ENTRY_LIST_URL,
  API_ATTENDANCE_ENTRY_REPORT_URL,
  API_ATTENDANCE_ENTRY_STORE_URL,
  API_ATTENDANCE_ENTRY_UPDATE_URL,
  API_ATTENDANCE_LEAVE_APPLICATION_APPROVE_URL,
  API_ATTENDANCE_LEAVE_APPLICATION_LIST_URL,
  API_ATTENDANCE_LEAVE_APPLICATION_STORE_URL,
  API_ATTENDANCE_LEAVE_TYPE_LIST_URL,
  API_ATTENDANCE_LEAVE_TYPE_STORE_URL,
  API_ATTENDANCE_LEAVE_TYPE_UPDATE_URL,
  API_ATTENDANCE_MONTHLY_SUMMARY_URL,
  API_ATTENDANCE_POLICY_LIST_URL,
  API_ATTENDANCE_RULES_URL,
  API_ATTENDANCE_POLICY_STORE_URL,
  API_ATTENDANCE_POLICY_UPDATE_URL,
  API_ATTENDANCE_SHIFT_ROSTER_LIST_URL,
  API_ATTENDANCE_SHIFT_ROSTER_STORE_URL,
  API_ATTENDANCE_SHIFT_ROSTER_UPDATE_URL,
  API_ATTENDANCE_SHIFT_LIST_URL,
  API_ATTENDANCE_SHIFT_STORE_URL,
  API_ATTENDANCE_SHIFT_UPDATE_URL,
  API_ATTENDANCE_WEEKLY_HOLIDAY_LIST_URL,
  API_ATTENDANCE_WEEKLY_HOLIDAY_STORE_URL,
  API_ATTENDANCE_WEEKLY_HOLIDAY_UPDATE_URL,
} from '../../../services/apiRoutes';
import i18n from '../../../../i18n';

const toList = (value: any) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.data?.data)) return value.data.data;
  return [];
};

const extractData = (response: any) => toList(response?.data?.data?.data ?? response?.data?.data ?? response?.data);

const rejectMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.response?.data?.error?.message || error?.message || fallback;

export const fetchAttendanceShifts = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchAttendanceShifts',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_SHIFT_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch shifts')));
    }
  },
);

export const saveAttendanceShift = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveAttendanceShift',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_SHIFT_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_SHIFT_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save shift')));
    }
  },
);

export const fetchAttendancePolicies = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchAttendancePolicies',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_POLICY_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch attendance policies')));
    }
  },
);

export const saveAttendancePolicy = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveAttendancePolicy',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_POLICY_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_POLICY_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save attendance policy')));
    }
  },
);

// Overtime and pay rules: one object per branch, read and saved whole by the
// Rules tab. Not kept in the store -- only that tab ever reads it.
export const fetchAttendanceRules = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchAttendanceRules',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_RULES_URL, { params });
      // foundData() nests it: { data: { data: {...rules}, transaction_date } }.
      return response?.data?.data?.data ?? response?.data?.data ?? {};
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch attendance rules')));
    }
  },
);

export const saveAttendanceRules = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveAttendanceRules',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_ATTENDANCE_RULES_URL, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save attendance rules')));
    }
  },
);

export const fetchShiftRosters = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchShiftRosters',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_SHIFT_ROSTER_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch shift rosters')));
    }
  },
);

export const saveShiftRoster = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveShiftRoster',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_SHIFT_ROSTER_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_SHIFT_ROSTER_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save shift roster')));
    }
  },
);

export const fetchWeeklyHolidays = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchWeeklyHolidays',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_WEEKLY_HOLIDAY_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch weekly holidays')));
    }
  },
);

export const saveWeeklyHoliday = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveWeeklyHoliday',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_WEEKLY_HOLIDAY_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_WEEKLY_HOLIDAY_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save weekly holiday')));
    }
  },
);

export const fetchHolidays = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchHolidays',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_HOLIDAY_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch holidays')));
    }
  },
);

export const saveHoliday = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveHoliday',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_HOLIDAY_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_HOLIDAY_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save holiday')));
    }
  },
);

export const fetchLeaveTypes = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchLeaveTypes',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_LEAVE_TYPE_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch leave types')));
    }
  },
);

export const saveLeaveType = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveLeaveType',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_LEAVE_TYPE_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_LEAVE_TYPE_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save leave type')));
    }
  },
);

export const fetchAttendanceEntries = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchAttendanceEntries',
  async (params = {}, { rejectWithValue, fulfillWithValue }) => {
    try {
      // ⚠️ THE REGISTER SHOWS EVERY ROW (owner, 31 Dec 2026). A call that names
      // its own page (per_page / page) gets that page; otherwise every page is
      // read, 100 at a time (the API's most), so a department of 73 is not cut
      // to the first 20. ponytail: capped at 50 pages (5,000 rows).
      const onePage = params?.per_page != null || params?.page != null;
      const request = onePage ? params : { ...params, per_page: 100, page: 1 };
      const response = await httpService.get(API_ATTENDANCE_ENTRY_LIST_URL, { params: request });
      const rows = extractData(response);
      const first = response?.data?.data?.data ?? response?.data?.data;
      const paged = first && !Array.isArray(first) && Number.isFinite(Number(first.total));
      const total = paged ? Number(first.total) : rows.length;
      const lastPage = paged ? Number(first.last_page) || 1 : 1;
      if (!onePage && paged) {
        for (let page = 2; page <= Math.min(lastPage, 50); page += 1) {
          const next = await httpService.get(API_ATTENDANCE_ENTRY_LIST_URL, { params: { ...request, page } });
          rows.push(...extractData(next));
        }
      }
      return fulfillWithValue(rows, { total });
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch attendance entries')));
    }
  },
);

export const fetchAttendanceReport = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchAttendanceReport',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_ENTRY_REPORT_URL, { params });
      return response?.data?.data?.data || response?.data?.data || {};
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch attendance report')));
    }
  },
);

export const fetchAttendanceAuditHistory = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchAttendanceAuditHistory',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_AUDIT_HISTORY_URL, { params });
      const payload = response?.data?.data || response?.data || {};
      return Array.isArray(payload?.data) ? payload : { data: extractData(response) };
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch attendance audit history')));
    }
  },
);

export const fetchMonthlyAttendanceSummary = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchMonthlyAttendanceSummary',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_MONTHLY_SUMMARY_URL, { params });
      return response?.data?.data?.data || response?.data?.data || {};
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch monthly attendance summary')));
    }
  },
);

export const saveAttendanceEntry = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveAttendanceEntry',
  async (payload, { rejectWithValue }) => {
    try {
      const url = payload?.id ? `${API_ATTENDANCE_ENTRY_UPDATE_URL}/${payload.id}` : API_ATTENDANCE_ENTRY_STORE_URL;
      const response = await httpService.post(url, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save attendance entry')));
    }
  },
);

export const bulkSaveAttendanceEntries = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/bulkSaveAttendanceEntries',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_ATTENDANCE_ENTRY_BULK_STORE_URL, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save bulk attendance')));
    }
  },
);

export const bulkClearAttendanceEntries = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/bulkClearAttendanceEntries',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_ATTENDANCE_ENTRY_BULK_CLEAR_URL, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to clear attendance entries')));
    }
  },
);

export const approveAttendanceEntry = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/approveAttendanceEntry',
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const response = await httpService.post(`${API_ATTENDANCE_ENTRY_APPROVE_URL}/${id}`, payload);
      // A refusal rides HTTP 200 (e.g. approving your own entry).
      if (response.data?.success === false) {
        return rejectWithValue(response.data?.message || i18n.t('hrmUi.Failed to update attendance approval'));
      }
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to update attendance approval')));
    }
  },
);

export const deleteAttendanceEntry = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/deleteAttendanceEntry',
  async ({ id }, { rejectWithValue }) => {
    try {
      const response = await httpService.post(`${API_ATTENDANCE_ENTRY_DELETE_URL}/${id}`);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to delete attendance entry')));
    }
  },
);

export const fetchLeaveApplications = createAsyncThunk<any, any | undefined, { rejectValue: string }>(
  'attendance/fetchLeaveApplications',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await httpService.get(API_ATTENDANCE_LEAVE_APPLICATION_LIST_URL, { params });
      return extractData(response);
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to fetch leave applications')));
    }
  },
);

export const saveLeaveApplication = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/saveLeaveApplication',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_ATTENDANCE_LEAVE_APPLICATION_STORE_URL, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to save leave application')));
    }
  },
);

export const approveLeaveApplication = createAsyncThunk<any, any, { rejectValue: string }>(
  'attendance/approveLeaveApplication',
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const response = await httpService.post(`${API_ATTENDANCE_LEAVE_APPLICATION_APPROVE_URL}/${id}`, payload);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(rejectMessage(error, i18n.t('hrmUi.Failed to update leave approval')));
    }
  },
);

interface AttendanceState {
  shifts: any[];
  policies: any[];
  rosters: any[];
  weeklyHolidays: any[];
  holidays: any[];
  leaveTypes: any[];
  entries: any[];
  /** The paginator's total for the last entries load (all pages). */
  entriesTotal: number;
  report: any;
  auditHistory: any;
  monthlySummary: any;
  leaveApplications: any[];
  loading: boolean;
  error: string | null;
}

const initialState: AttendanceState = {
  shifts: [],
  policies: [],
  rosters: [],
  weeklyHolidays: [],
  holidays: [],
  leaveTypes: [],
  entries: [],
  entriesTotal: 0,
  report: null,
  auditHistory: null,
  monthlySummary: null,
  leaveApplications: [],
  loading: false,
  error: null,
};

const attendanceSlice = createSlice({
  name: 'attendance',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    const pending = (state: AttendanceState) => {
      state.loading = true;
      state.error = null;
    };
    const rejected = (state: AttendanceState, action: any) => {
      state.loading = false;
      state.error = action.payload || 'Attendance request failed';
    };

    builder
      .addCase(fetchAttendanceShifts.pending, pending)
      .addCase(fetchAttendanceShifts.fulfilled, (state, action) => {
        state.loading = false;
        state.shifts = action.payload;
      })
      .addCase(fetchAttendanceShifts.rejected, rejected)
      .addCase(fetchAttendancePolicies.pending, pending)
      .addCase(fetchAttendancePolicies.fulfilled, (state, action) => {
        state.loading = false;
        state.policies = action.payload;
      })
      .addCase(fetchAttendancePolicies.rejected, rejected)
      .addCase(fetchShiftRosters.pending, pending)
      .addCase(fetchShiftRosters.fulfilled, (state, action) => {
        state.loading = false;
        state.rosters = action.payload;
      })
      .addCase(fetchShiftRosters.rejected, rejected)
      .addCase(fetchWeeklyHolidays.pending, pending)
      .addCase(fetchWeeklyHolidays.fulfilled, (state, action) => {
        state.loading = false;
        state.weeklyHolidays = action.payload;
      })
      .addCase(fetchWeeklyHolidays.rejected, rejected)
      .addCase(fetchHolidays.pending, pending)
      .addCase(fetchHolidays.fulfilled, (state, action) => {
        state.loading = false;
        state.holidays = action.payload;
      })
      .addCase(fetchHolidays.rejected, rejected)
      .addCase(fetchLeaveTypes.pending, pending)
      .addCase(fetchLeaveTypes.fulfilled, (state, action) => {
        state.loading = false;
        state.leaveTypes = action.payload;
      })
      .addCase(fetchLeaveTypes.rejected, rejected)
      .addCase(fetchAttendanceEntries.pending, pending)
      .addCase(fetchAttendanceEntries.fulfilled, (state, action) => {
        state.loading = false;
        state.entries = action.payload;
        state.entriesTotal = (action.meta as any)?.total ?? (Array.isArray(action.payload) ? action.payload.length : 0);
      })
      .addCase(fetchAttendanceEntries.rejected, rejected)
      .addCase(fetchAttendanceReport.pending, pending)
      .addCase(fetchAttendanceReport.fulfilled, (state, action) => {
        state.loading = false;
        state.report = action.payload;
      })
      .addCase(fetchAttendanceReport.rejected, rejected)
      .addCase(fetchAttendanceAuditHistory.pending, pending)
      .addCase(fetchAttendanceAuditHistory.fulfilled, (state, action) => {
        state.loading = false;
        state.auditHistory = action.payload;
      })
      .addCase(fetchAttendanceAuditHistory.rejected, rejected)
      .addCase(fetchMonthlyAttendanceSummary.pending, pending)
      .addCase(fetchMonthlyAttendanceSummary.fulfilled, (state, action) => {
        state.loading = false;
        state.monthlySummary = action.payload;
      })
      .addCase(fetchMonthlyAttendanceSummary.rejected, rejected)
      .addCase(fetchLeaveApplications.pending, pending)
      .addCase(fetchLeaveApplications.fulfilled, (state, action) => {
        state.loading = false;
        state.leaveApplications = action.payload;
      })
      .addCase(fetchLeaveApplications.rejected, rejected)
      .addMatcher(
        (action) => action.type.startsWith('attendance/save') && action.type.endsWith('/pending'),
        pending,
      )
      .addMatcher(
        (action) => action.type.startsWith('attendance/save') && action.type.endsWith('/fulfilled'),
        (state) => {
          state.loading = false;
        },
      )
      .addMatcher(
        (action) => action.type.startsWith('attendance/save') && action.type.endsWith('/rejected'),
        rejected,
      )
      .addMatcher(
        (action) => action.type.startsWith('attendance/approve') && action.type.endsWith('/pending'),
        pending,
      )
      .addMatcher(
        (action) => action.type.startsWith('attendance/approve') && action.type.endsWith('/fulfilled'),
        (state) => {
          state.loading = false;
        },
      )
      .addMatcher(
        (action) => action.type.startsWith('attendance/approve') && action.type.endsWith('/rejected'),
        rejected,
      );
  },
});

export default attendanceSlice.reducer;
