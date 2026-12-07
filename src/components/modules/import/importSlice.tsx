import { createAsyncThunk } from '@reduxjs/toolkit';
import {
  API_IMPORT_FILE_CLONE_URL,
  API_IMPORT_FILE_COSTS_URL,
  API_IMPORT_FILE_DESTROY_URL,
  API_IMPORT_FILE_DETAILS_URL,
  API_IMPORT_FILE_ITEMS_URL,
  API_IMPORT_FILE_LIST_URL,
  API_IMPORT_FILE_NEXT_NO_URL,
  API_IMPORT_FILE_STATUS_URL,
  API_IMPORT_FILE_STORE_URL,
  API_IMPORT_FILE_UPDATE_URL,
  API_IMPORT_DASHBOARD_URL,
  API_IMPORT_FILE_DOCUMENT_DESTROY_URL,
  API_IMPORT_FILE_DOCUMENT_URL,
  API_IMPORT_FILE_DOCUMENTS_URL,
  API_IMPORT_FILE_DUTY_ESTIMATE_URL,
  API_IMPORT_FILE_SHIPMENTS_URL,
  API_IMPORT_HS_CODE_DESTROY_URL,
  API_IMPORT_HS_CODE_LIST_URL,
  API_IMPORT_HS_CODE_SAVE_URL,
  API_IMPORT_HS_CODE_SUGGEST_URL,
  API_PRODUCT_DDL_LIST_URL,
  API_IMPORT_SETTINGS_URL,
  API_IMPORT_FILE_POST_PREVIEW_URL,
  API_IMPORT_FILE_POST_URL,
  API_IMPORT_FILE_LATE_COST_URL,
  API_IMPORT_FILE_UNPOST_URL,
  API_IMPORT_FILE_CLOSE_URL,
  API_IMPORT_FILE_SALES_PRICE_URL,
  API_IMPORT_FILE_PAYMENT_PREVIEW_URL,
  API_IMPORT_FILE_PAYMENTS_URL,
  API_IMPORT_PAYMENT_CANCEL_URL,
  API_IMPORT_REPORT_URL,
} from '../../services/apiRoutes';
import httpService from '../../services/httpService';
import i18n from '../../../i18n';

/**
 * Thunks for the Phase 1 import endpoints. There is no reducer: store.tsx is
 * not one of the files this module may add to, so the screens keep what a
 * thunk returns in their own state (`dispatch(thunk(...)).unwrap()`).
 *
 * A thunk rejects with the server's message. An error the http interceptor has
 * already toasted (403, network, session) rejects with '' so the caller, which
 * is the one place that toasts, stays quiet.
 */

// foundData() wraps the payload one level deeper: {success, data: {data: <payload>}}.
const unwrap = (body: any) => body?.data?.data ?? body?.data ?? null;

// `fallbackKey` is a translation key, read at the moment the call fails.
const call = async (request: () => Promise<any>, fallbackKey: string, thunkAPI: any) => {
  const fallback = i18n.t(fallbackKey);
  try {
    const res = await request();
    const body = res?.data;
    // A refusal may ride HTTP 200 with success:false.
    if (body?.success) return unwrap(body);
    return thunkAPI.rejectWithValue(body?.error?.message || body?.message || fallback);
  } catch (error: any) {
    if (error?.toastReported) return thunkAPI.rejectWithValue('');
    return thunkAPI.rejectWithValue(error?.response?.data?.message || error?.message || fallback);
  }
};

export const getImportFiles = createAsyncThunk<any[], Record<string, any>, { rejectValue: string }>(
  'importFile/list',
  (params, thunkAPI) =>
    call(() => httpService.get(API_IMPORT_FILE_LIST_URL, { params }), 'stockUi.importMsg.loadFiles', thunkAPI),
);

export const getImportFileDetails = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importFile/details',
  (id, thunkAPI) => call(() => httpService.get(`${API_IMPORT_FILE_DETAILS_URL}/${id}`), 'stockUi.importMsg.loadFile', thunkAPI),
);

export const getImportNextNo = createAsyncThunk<any, void, { rejectValue: string }>(
  'importFile/nextNo',
  (_, thunkAPI) => call(() => httpService.get(API_IMPORT_FILE_NEXT_NO_URL), 'stockUi.importMsg.nextFileNo', thunkAPI),
);

export const storeImportFile = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'importFile/store',
  (payload, thunkAPI) => call(() => httpService.post(API_IMPORT_FILE_STORE_URL, payload), 'stockUi.importMsg.saveFile', thunkAPI),
);

export const updateImportFile = createAsyncThunk<any, Record<string, any>, { rejectValue: string }>(
  'importFile/update',
  (payload, thunkAPI) => call(() => httpService.post(API_IMPORT_FILE_UPDATE_URL, payload), 'stockUi.importMsg.saveFile', thunkAPI),
);

export const saveImportItems = createAsyncThunk<any, { id: number | string; items: any[] }, { rejectValue: string }>(
  'importFile/items',
  ({ id, items }, thunkAPI) =>
    call(() => httpService.post(`${API_IMPORT_FILE_ITEMS_URL}/${id}`, { items }), 'stockUi.importMsg.saveItems', thunkAPI),
);

export const saveImportCosts = createAsyncThunk<any, { id: number | string; costs: any[] }, { rejectValue: string }>(
  'importFile/costs',
  ({ id, costs }, thunkAPI) =>
    call(() => httpService.post(`${API_IMPORT_FILE_COSTS_URL}/${id}`, { costs }), 'stockUi.importMsg.saveCosts', thunkAPI),
);

export const changeImportStatus = createAsyncThunk<any, { id: number | string; status: string; note?: string }, { rejectValue: string }>(
  'importFile/status',
  ({ id, status, note }, thunkAPI) =>
    call(() => httpService.post(`${API_IMPORT_FILE_STATUS_URL}/${id}`, { status, note }), 'stockUi.importMsg.changeStatus', thunkAPI),
);

export const cloneImportFile = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importFile/clone',
  (id, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_CLONE_URL}/${id}`), 'stockUi.importMsg.cloneFile', thunkAPI),
);

export const destroyImportFile = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importFile/destroy',
  (id, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_DESTROY_URL}/${id}`), 'stockUi.importMsg.deleteFile', thunkAPI),
);

/* ---- Phase 2: shipments, documents, duty estimate, HS codes, dashboard ---- */

export const saveImportShipments = createAsyncThunk<any, { id: number | string; shipments: any[] }, { rejectValue: string }>(
  'importFile/shipments',
  ({ id, shipments }, thunkAPI) =>
    call(() => httpService.post(`${API_IMPORT_FILE_SHIPMENTS_URL}/${id}`, { shipments }), 'stockUi.importMsg.saveShipments', thunkAPI),
);

export const uploadImportDocument = createAsyncThunk<any, { id: number | string; form: FormData }, { rejectValue: string }>(
  'importFile/documentUpload',
  ({ id, form }, thunkAPI) =>
    call(
      () => httpService.post(`${API_IMPORT_FILE_DOCUMENTS_URL}/${id}`, form, { headers: { 'Content-Type': 'multipart/form-data' } }),
      'stockUi.importMsg.uploadDocument',
      thunkAPI,
    ),
);

export const destroyImportDocument = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importFile/documentDestroy',
  (docId, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_DOCUMENT_DESTROY_URL}/${docId}`), 'stockUi.importMsg.deleteDocument', thunkAPI),
);

/**
 * The stored document as a Blob, through httpService so the auth header rides
 * along. A refusal comes back as JSON (sometimes on a 2xx), so the type is checked.
 */
export const fetchImportDocument = async (docId: number | string): Promise<Blob> => {
  const readMessage = async (blob: any) => {
    try {
      return JSON.parse(await blob.text())?.message;
    } catch {
      return '';
    }
  };
  try {
    const res = await httpService.get(`${API_IMPORT_FILE_DOCUMENT_URL}/${docId}/download`, { responseType: 'blob' });
    if (String(res.data?.type || '').includes('json')) throw new Error((await readMessage(res.data)) || i18n.t('stockUi.importMsg.openDocument'));
    return res.data;
  } catch (error: any) {
    if (error?.toastReported) throw '';
    const data = error?.response?.data;
    throw (data instanceof Blob ? await readMessage(data) : '') || error?.message || i18n.t('stockUi.importMsg.openDocument');
  }
};

export const estimateImportDuty = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importFile/dutyEstimate',
  (id, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_DUTY_ESTIMATE_URL}/${id}`), 'stockUi.importMsg.estimateDuty', thunkAPI),
);

export const getHsCodes = createAsyncThunk<any, { search?: string }, { rejectValue: string }>(
  'importHsCode/list',
  (params, thunkAPI) => call(() => httpService.get(API_IMPORT_HS_CODE_LIST_URL, { params }), 'stockUi.importMsg.loadHsCodes', thunkAPI),
);

export const saveHsCodes = createAsyncThunk<any, { rows: any[] }, { rejectValue: string }>(
  'importHsCode/save',
  (payload, thunkAPI) => call(() => httpService.post(API_IMPORT_HS_CODE_SAVE_URL, payload), 'stockUi.importMsg.saveHsCodes', thunkAPI),
);

export const destroyHsCode = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importHsCode/destroy',
  (id, thunkAPI) => call(() => httpService.post(`${API_IMPORT_HS_CODE_DESTROY_URL}/${id}`), 'stockUi.importMsg.deleteHsCode', thunkAPI),
);

export const suggestHsCode = createAsyncThunk<any, number | string, { rejectValue: string }>(
  'importHsCode/suggest',
  (productId, thunkAPI) =>
    call(() => httpService.get(API_IMPORT_HS_CODE_SUGGEST_URL, { params: { product_id: productId } }), 'stockUi.importMsg.suggestHsCode', thunkAPI),
);

export const getImportDashboard = createAsyncThunk<any, void, { rejectValue: string }>(
  'importDashboard/get',
  (_, thunkAPI) => call(() => httpService.get(API_IMPORT_DASHBOARD_URL), 'stockUi.importMsg.loadDashboard', thunkAPI),
);

/** The product dropdown's own search (code, name or barcode), for matching pasted rows. */
export const searchProducts = async (q: string): Promise<any[]> => {
  const res = await httpService.get(API_PRODUCT_DDL_LIST_URL, { params: { q, limit: 50 } });
  const list = res?.data?.data?.data ?? res?.data?.data;
  return Array.isArray(list) ? list : [];
};

/* ---- Phase 3: settings, post, late cost, unpost, close, sales price ---- */

export const getImportSettings = createAsyncThunk<any, void, { rejectValue: string }>(
  'importSettings/get',
  (_, thunkAPI) => call(() => httpService.get(API_IMPORT_SETTINGS_URL), 'stockUi.importMsg.loadSettings', thunkAPI),
);

export const saveImportSettings = createAsyncThunk<any, { settings: { setting_key: string; coa4_id: any }[] }, { rejectValue: string }>(
  'importSettings/save',
  (payload, thunkAPI) => call(() => httpService.post(API_IMPORT_SETTINGS_URL, payload), 'stockUi.importMsg.saveSettings', thunkAPI),
);

type WithId<T = {}> = { id: number | string } & T;

export const getImportPostPreview = createAsyncThunk<any, WithId<{ warehouse_id?: string }>, { rejectValue: string }>(
  'importFile/postPreview',
  ({ id, warehouse_id }, thunkAPI) =>
    call(
      () => httpService.get(`${API_IMPORT_FILE_POST_PREVIEW_URL}/${id}`, { params: warehouse_id ? { warehouse_id } : {} }),
      'stockUi.importMsg.postPreview',
      thunkAPI,
    ),
);

export const postImportFile = createAsyncThunk<any, WithId<{ warehouse_id?: string }>, { rejectValue: string }>(
  'importFile/post',
  ({ id, warehouse_id }, thunkAPI) =>
    call(() => httpService.post(`${API_IMPORT_FILE_POST_URL}/${id}`, warehouse_id ? { warehouse_id } : {}), 'stockUi.importMsg.postFile', thunkAPI),
);

export const addImportLateCost = createAsyncThunk<any, WithId<{ cost: Record<string, any> }>, { rejectValue: string }>(
  'importFile/lateCost',
  ({ id, cost }, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_LATE_COST_URL}/${id}`, { cost }), 'stockUi.importMsg.addLateCost', thunkAPI),
);

export const unpostImportFile = createAsyncThunk<any, WithId<{ reason: string }>, { rejectValue: string }>(
  'importFile/unpost',
  ({ id, reason }, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_UNPOST_URL}/${id}`, { reason }), 'stockUi.importMsg.unpostFile', thunkAPI),
);

export const closeImportFile = createAsyncThunk<any, WithId<{ note?: string }>, { rejectValue: string }>(
  'importFile/close',
  ({ id, note }, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_CLOSE_URL}/${id}`, { note }), 'stockUi.importMsg.closeFile', thunkAPI),
);

export const updateImportSalesPrices = createAsyncThunk<any, WithId<{ items: { item_id: any; sales_price: any }[] }>, { rejectValue: string }>(
  'importFile/salesPrice',
  ({ id, items }, thunkAPI) =>
    call(() => httpService.post(`${API_IMPORT_FILE_SALES_PRICE_URL}/${id}`, { items }), 'stockUi.importMsg.updateSalesPrices', thunkAPI),
);

/* ---- Phase 4: payments ---- */

export const getImportPaymentPreview = createAsyncThunk<any, WithId<Record<string, any>>, { rejectValue: string }>(
  'importFile/paymentPreview',
  ({ id, ...params }, thunkAPI) =>
    call(() => httpService.get(`${API_IMPORT_FILE_PAYMENT_PREVIEW_URL}/${id}`, { params }), 'stockUi.importMsg.paymentPreview', thunkAPI),
);

export const addImportPayment = createAsyncThunk<any, WithId<Record<string, any>>, { rejectValue: string }>(
  'importFile/paymentAdd',
  ({ id, ...payload }, thunkAPI) => call(() => httpService.post(`${API_IMPORT_FILE_PAYMENTS_URL}/${id}`, payload), 'stockUi.importMsg.savePayment', thunkAPI),
);

export const cancelImportPayment = createAsyncThunk<any, WithId<{ reason: string }>, { rejectValue: string }>(
  'importFile/paymentCancel',
  ({ id, reason }, thunkAPI) => call(() => httpService.post(`${API_IMPORT_PAYMENT_CANCEL_URL}/${id}`, { reason }), 'stockUi.importMsg.cancelPayment', thunkAPI),
);

/* ---- Phase 5: reports ---- */

/** One report endpoint: `path` is 'register', 'due', 'landed-cost/12'... */
export const getImportReport = createAsyncThunk<any, { path: string; params?: Record<string, any> }, { rejectValue: string }>(
  'importReport/get',
  ({ path, params }, thunkAPI) =>
    call(() => httpService.get(`${API_IMPORT_REPORT_URL}/${path}`, { params }), 'stockUi.importMsg.loadReport', thunkAPI),
);
