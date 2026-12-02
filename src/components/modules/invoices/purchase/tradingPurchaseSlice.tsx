import {
  PURCHASE_TRADING_EDIT_ERROR,
  PURCHASE_TRADING_EDIT_PENDING,
  PURCHASE_TRADING_EDIT_SUCCESS,
  PURCHASE_TRADING_STORE_ERROR,
  PURCHASE_TRADING_STORE_PENDING,
  PURCHASE_TRADING_STORE_SUCCESS,
  PURCHASE_TRADING_UPDATE_ERROR,
  PURCHASE_TRADING_UPDATE_PENDING,
  PURCHASE_TRADING_UPDATE_SUCCESS,
} from '../../../constant/constant/constant';
import httpService from '../../../services/httpService';
import {
  API_TRADING_PURCHASE_EDIT_URL,
  API_TRADING_PURCHASE_STORE_URL,
  API_TRADING_PURCHASE_UPDATE_URL,
} from '../../../services/apiRoutes';

interface Product {
  id: number;
  product: number;
  product_name: string;
  unit: string;
  qty: string;
  price: string;
  bag: string;
  warehouse: string;
  variance?: string;
  variance_type?: string;
}

interface formData {
  account: string;
  accountName: string;
  invoice_no: string;
  invoice_date: string;
  paymentAmt: string;
  discountAmt: string | number;
  purchaseOrderNumber: string;
  purchaseOrderText: string;
  vehicleNumber: string;
  notes: string;
  // Tiles and Sanitary's own four figures -- blank on every other trade.
  manual_voucher_no?: string;
  manual_voucher_date?: string;
  manual_challan_no?: string;
  manual_challan_date?: string;
  // Which invoice form wrote this voucher; stored beside it by the API.
  invoice_workflow?: string;
  products: Product[];
}


export const purchaseStore = (data: formData, callback?: (message: string, success?: boolean) => void) => (dispatch: any) => {
    dispatch({ type: PURCHASE_TRADING_STORE_PENDING });
    httpService
      .post(API_TRADING_PURCHASE_STORE_URL, data)
      .then((res) => {
        const _data = res.data;
        if (_data.success) {
          dispatch({
            type: PURCHASE_TRADING_STORE_SUCCESS,
            payload: _data.data.data,
          });
          if ('function' == typeof callback) {
            callback(_data.message, true);
          }
        } else {
          dispatch({
            type: PURCHASE_TRADING_STORE_ERROR,
            payload: _data.message,
          });
          if ('function' == typeof callback) {
            callback(_data.message, false);
          }
        }
      })
      .catch((err) => {
        dispatch({
          type: PURCHASE_TRADING_STORE_ERROR,
          payload: (err?.response?.data?.message || err.message),
        });
        if ('function' == typeof callback) {
          callback((err?.response?.data?.message || err.message), false);
        }
      });
  };

// The third argument carries whatever the save answered with. A purchase that
// was paid off after being bought on credit comes back renumbered, and the
// screen has to be told its new number -- the box is still holding the old one.
export const purchaseUpdate = (data: formData, callback?: (message: string, success?: boolean, saved?: any) => void) => (dispatch: any) => {
    dispatch({ type: PURCHASE_TRADING_UPDATE_PENDING });
    httpService.post(API_TRADING_PURCHASE_UPDATE_URL, data)
      .then((res) => {
        const _data = res.data;
        if (_data.success) {
          dispatch({
            type: PURCHASE_TRADING_UPDATE_SUCCESS,
            payload: _data.data.data,
          });
          if ('function' == typeof callback) {
            callback(_data.message, true, _data.data?.data);
          }
        } else {
          dispatch({
            type: PURCHASE_TRADING_UPDATE_ERROR,
            payload: _data.message,
          });
          if ('function' == typeof callback) {
            callback(_data.message, false);
          }
        }
      })
      .catch((err) => {
        dispatch({
          type: PURCHASE_TRADING_UPDATE_ERROR,
          payload: (err?.response?.data?.message || err.message),
        });
        if ('function' == typeof callback) {
          callback((err?.response?.data?.message || err.message), false);
        }
      });
  };

interface editData {
  invoiceNo: string;
  purchaseType: string;
}

export const tradingPurchaseEdit =
  (data: editData, callback?: (message: string) => void) => (dispatch: any) => {
    dispatch({ type: PURCHASE_TRADING_EDIT_PENDING });
    httpService
      .post(API_TRADING_PURCHASE_EDIT_URL, data)
      .then((res) => {
        const _data = res.data;
        if (_data.success) {
          dispatch({
            type: PURCHASE_TRADING_EDIT_SUCCESS,
            payload: _data.data.data,
          });
          if ('function' == typeof callback) {
            callback(_data.message);
          }
        } else {
          dispatch({
            type: PURCHASE_TRADING_EDIT_ERROR,
            payload: _data.message,
          });
          if ('function' == typeof callback) {
            callback(_data.message);
          }
        }
      })
      .catch((err) => {
        dispatch({
          type: PURCHASE_TRADING_EDIT_ERROR,
          payload: (err?.response?.data?.message || err.message),
        });
        if ('function' == typeof callback) {
          callback((err?.response?.data?.message || err.message));
        }
      });
  };

const initialState = {
  isLoading: false,
  isSave: false,
  isEdit: false,
  isUpdated: false,
  data: {},
  errors: null,
};

const tradingPurchaseReducer = (state = initialState, action: any) => {
  switch (action.type) {
    case PURCHASE_TRADING_STORE_PENDING:
    case PURCHASE_TRADING_UPDATE_PENDING:
    case PURCHASE_TRADING_EDIT_PENDING:
      return {
        ...state,
        isLoading: true,
        isSave: false,
        isEdit: false,
        isUpdated: false,
      };

    case PURCHASE_TRADING_STORE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isSave: true,
        isEdit: false,
        isUpdated: false,
        data: action.payload,
        errors: null,
      };

    case PURCHASE_TRADING_UPDATE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isSave: true,
        isEdit: false,
        isUpdated: true,
        data: action.payload,
        errors: null,
      };

    case PURCHASE_TRADING_EDIT_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isEdit: true,
        isSave: false,
        isUpdated: false,
        data: action.payload,
        errors: null,
      };
    case PURCHASE_TRADING_STORE_ERROR:
    case PURCHASE_TRADING_EDIT_ERROR:
    case PURCHASE_TRADING_UPDATE_ERROR:
      return {
        ...state,
        isLoading: false,
        isSave: false,
        isEdit: false,
        isUpdated: false,
        errors: action.payload, // || action.error || {}, // Expecting error details here
      };
    default:
      return state;
  }
};

export default tradingPurchaseReducer;
