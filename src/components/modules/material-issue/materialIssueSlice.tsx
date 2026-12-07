import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import i18n from '../../../i18n';
import {
  API_MATERIAL_ISSUE_DETAILS_URL,
  API_MATERIAL_ISSUE_LIST_URL,
  API_MATERIAL_ISSUE_PRODUCT_WISE_REPORT_URL,
  API_MATERIAL_ISSUE_STORE_URL,
  API_MATERIAL_ISSUE_SUMMARY_REPORT_URL,
  API_MATERIAL_ISSUE_UPDATE_URL,
} from '../../services/apiRoutes';
import httpService from '../../services/httpService';

interface MaterialIssueState {
  isLoading: boolean;
  isSaving: boolean;
  errors: string | null;
  data: any[];
  pagination: {
    total: number;
    lastPage: number;
    currentPage: number;
  };
  storeData: any;
  productWiseReport: any;
  summaryReport: any;
  reportLoading: boolean;
  reportError: string | null;
}

interface MaterialIssueListPayload {
  rows: any[];
  total: number;
  lastPage: number;
  currentPage: number;
}

interface MaterialIssueStorePayload {
  data: any;
  callback?: (response: any) => void;
  /** Sent for an existing issue: the save then corrects it instead of raising a second one. */
  id?: number | string;
}

const initialState: MaterialIssueState = {
  isLoading: false,
  isSaving: false,
  errors: null,
  data: [],
  pagination: {
    total: 0,
    lastPage: 1,
    currentPage: 1,
  },
  storeData: {},
  productWiseReport: null,
  summaryReport: null,
  reportLoading: false,
  reportError: null,
};

const normalizeListPayload = (payload: any): MaterialIssueListPayload => {
  const listRoot = payload?.data?.data ?? payload?.data ?? payload ?? [];

  if (Array.isArray(listRoot)) {
    return {
      rows: listRoot,
      total: listRoot.length,
      lastPage: 1,
      currentPage: 1,
    };
  }

  return {
    rows: Array.isArray(listRoot?.data) ? listRoot.data : [],
    total: Number(listRoot?.total || 0),
    lastPage: Number(listRoot?.last_page || 1),
    currentPage: Number(listRoot?.current_page || 1),
  };
};

export const getMaterialIssues = createAsyncThunk<
  MaterialIssueListPayload,
  any,
  { rejectValue: string }
>('materialIssue/getMaterialIssues', async (params = {}, thunkAPI) => {
  try {
    // ⚠️ `{ params }`, not the object itself. Axios reads the second argument
    // as request CONFIG, so a bare `{ page, perPage, search }` was accepted and
    // silently ignored -- no query string was ever built, the server answered
    // its default first page, and the Search button looked broken.
    const res = await httpService.get(API_MATERIAL_ISSUE_LIST_URL, { params });
    const responseData = res.data;

    if (responseData?.success) {
      return normalizeListPayload(responseData);
    }

    return thunkAPI.rejectWithValue(
      responseData?.error?.message ||
        responseData?.message ||
        i18n.t('stockUi.materialIssue.listLoadFailed'),
    );
  } catch (err: any) {
    return thunkAPI.rejectWithValue(
      err?.response?.data?.message || err?.message || i18n.t('stockUi.warehouse.somethingWrong'),
    );
  }
});

interface MaterialIssueDetailsPayload {
  id: number | string;
  callback?: (response: any) => void;
}

const getMaterialIssueDetailsThunk = createAsyncThunk<
  any,
  MaterialIssueDetailsPayload,
  { rejectValue: string }
>('materialIssue/getMaterialIssueDetails', async ({ id, callback }, thunkAPI) => {
  try {
    const res = await httpService.get(`${API_MATERIAL_ISSUE_DETAILS_URL}/${id}`);
    const responseData = res.data;

    if (responseData?.success) {
      // foundData() wraps the payload as data.data, so unwrap one level here.
      const details = responseData?.data?.data ?? responseData?.data ?? {};
      if (typeof callback === 'function') callback({ success: true, data: details });
      return details;
    }

    const message =
      responseData?.error?.message ||
      responseData?.message ||
      i18n.t('stockUi.materialIssue.detailsLoadFailed');
    if (typeof callback === 'function') callback({ success: false, message });
    return thunkAPI.rejectWithValue(message);
  } catch (err: any) {
    const message = err?.response?.data?.message || err?.message || i18n.t('stockUi.warehouse.somethingWrong');
    if (typeof callback === 'function') callback({ success: false, message });
    return thunkAPI.rejectWithValue(message);
  }
});

export const getMaterialIssueDetails =
  (id: number | string, callback?: (response: any) => void) => (dispatch: any) =>
    dispatch(getMaterialIssueDetailsThunk({ id, callback }));

const storeMaterialIssueThunk = createAsyncThunk<
  any,
  MaterialIssueStorePayload,
  { rejectValue: string }
>('materialIssue/storeMaterialIssue', async ({ data, callback, id }, thunkAPI) => {
  try {
    // An id turns the same save into a correction of that issue -- the pattern
    // the branch transfer form already uses.
    const url = id
      ? `${API_MATERIAL_ISSUE_UPDATE_URL}${id}`
      : API_MATERIAL_ISSUE_STORE_URL;
    const res = await httpService.post(url, data);
    const responseData = res.data;

    if (typeof callback === 'function') {
      callback(responseData);
    }

    if (responseData?.success) {
      return responseData?.data?.data ?? responseData?.data ?? {};
    }

    return thunkAPI.rejectWithValue(
      responseData?.error?.message ||
        responseData?.message ||
        i18n.t('stockUi.materialIssue.saveFailed'),
    );
  } catch (err: any) {
    const fallback = {
      success: false,
      message: err?.response?.data?.message || err?.message || i18n.t('stockUi.warehouse.somethingWrong'),
    };
    if (typeof callback === 'function') {
      callback(fallback);
    }
    return thunkAPI.rejectWithValue(fallback.message);
  }
});

export const storeMaterialIssue =
  (data: any, callback?: (response: any) => void, id?: number | string) => (dispatch: any) =>
    dispatch(storeMaterialIssueThunk({ data, callback, id }));

/**
 * Shared loader for the two report endpoints. Same callback shape as
 * getMaterialIssueDetails(): the screen is told whether the call succeeded and
 * gets the unwrapped payload, while state is filled by the reducers below.
 */
const loadReport = async (
  url: string,
  params: any,
  callback: ((response: any) => void) | undefined,
  thunkAPI: any,
) => {
  try {
    const res = await httpService.get(url, { params });
    const responseData = res.data;

    if (responseData?.success) {
      const payload = responseData?.data?.data ?? responseData?.data ?? {};
      if (typeof callback === 'function') callback({ success: true, data: payload });
      return payload;
    }

    const message =
      responseData?.error?.message ||
      responseData?.message ||
      i18n.t('stockUi.materialIssue.reportLoadFailed');
    if (typeof callback === 'function') callback({ success: false, message });
    return thunkAPI.rejectWithValue(message);
  } catch (err: any) {
    const message = err?.response?.data?.message || err?.message || i18n.t('stockUi.warehouse.somethingWrong');
    if (typeof callback === 'function') callback({ success: false, message });
    return thunkAPI.rejectWithValue(message);
  }
};

const getMaterialIssueProductWiseReportThunk = createAsyncThunk<
  any,
  { params: any; callback?: (response: any) => void },
  { rejectValue: string }
>('materialIssue/getMaterialIssueProductWiseReport', ({ params, callback }, thunkAPI) =>
  loadReport(API_MATERIAL_ISSUE_PRODUCT_WISE_REPORT_URL, params, callback, thunkAPI),
);

export const getMaterialIssueProductWiseReport =
  (params: any, callback?: (response: any) => void) => (dispatch: any) =>
    dispatch(getMaterialIssueProductWiseReportThunk({ params, callback }));

const getMaterialIssueSummaryReportThunk = createAsyncThunk<
  any,
  { params: any; callback?: (response: any) => void },
  { rejectValue: string }
>('materialIssue/getMaterialIssueSummaryReport', ({ params, callback }, thunkAPI) =>
  loadReport(API_MATERIAL_ISSUE_SUMMARY_REPORT_URL, params, callback, thunkAPI),
);

export const getMaterialIssueSummaryReport =
  (params: any, callback?: (response: any) => void) => (dispatch: any) =>
    dispatch(getMaterialIssueSummaryReportThunk({ params, callback }));

const materialIssueSlice = createSlice({
  name: 'materialIssue',
  initialState,
  reducers: {
    clearMaterialIssueReports(state) {
      state.productWiseReport = null;
      state.summaryReport = null;
      state.reportError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getMaterialIssues.pending, (state) => {
        state.isLoading = true;
        state.errors = null;
      })
      .addCase(getMaterialIssues.fulfilled, (state, action) => {
        state.isLoading = false;
        state.data = action.payload.rows;
        state.pagination = {
          total: action.payload.total,
          lastPage: action.payload.lastPage,
          currentPage: action.payload.currentPage,
        };
      })
      .addCase(getMaterialIssues.rejected, (state, action) => {
        state.isLoading = false;
        state.errors = action.payload || i18n.t('stockUi.materialIssue.listLoadFailed');
      })
      .addCase(storeMaterialIssueThunk.pending, (state) => {
        state.isSaving = true;
        state.errors = null;
      })
      .addCase(storeMaterialIssueThunk.fulfilled, (state, action) => {
        state.isSaving = false;
        state.storeData = action.payload;
      })
      .addCase(storeMaterialIssueThunk.rejected, (state, action) => {
        state.isSaving = false;
        state.errors = action.payload || i18n.t('stockUi.materialIssue.saveFailed');
      })
      .addCase(getMaterialIssueProductWiseReportThunk.pending, (state) => {
        state.reportLoading = true;
        state.reportError = null;
      })
      .addCase(getMaterialIssueProductWiseReportThunk.fulfilled, (state, action) => {
        state.reportLoading = false;
        state.productWiseReport = action.payload;
      })
      .addCase(getMaterialIssueProductWiseReportThunk.rejected, (state, action) => {
        state.reportLoading = false;
        state.reportError = action.payload || i18n.t('stockUi.materialIssue.reportLoadFailed');
      })
      .addCase(getMaterialIssueSummaryReportThunk.pending, (state) => {
        state.reportLoading = true;
        state.reportError = null;
      })
      .addCase(getMaterialIssueSummaryReportThunk.fulfilled, (state, action) => {
        state.reportLoading = false;
        state.summaryReport = action.payload;
      })
      .addCase(getMaterialIssueSummaryReportThunk.rejected, (state, action) => {
        state.reportLoading = false;
        state.reportError = action.payload || i18n.t('stockUi.materialIssue.reportLoadFailed');
      });
  },
});

export const { clearMaterialIssueReports } = materialIssueSlice.actions;

export default materialIssueSlice.reducer;
