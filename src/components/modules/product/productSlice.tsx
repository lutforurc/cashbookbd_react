import {
  PRODUCT_EDIT_ERROR,
  PRODUCT_EDIT_PENDING,
  PRODUCT_EDIT_SUCCESS,
  PRODUCT_LIST_DDL_ERROR,
  PRODUCT_LIST_DDL_PENDING,
  PRODUCT_LIST_DDL_SUCCESS,
  PRODUCT_LIST_ERROR,
  PRODUCT_LIST_PENDING,
  PRODUCT_LIST_SUCCESS,
  PRODUCT_STORE_ERROR,
  PRODUCT_STORE_PENDING,
  PRODUCT_STORE_SUCCESS,
  PRODUCT_UPDATE_BY_RATE_ERROR,
  PRODUCT_UPDATE_BY_RATE_PENDING,
  PRODUCT_UPDATE_BY_RATE_SUCCESS,
  PRODUCT_UPDATE_ERROR,
  PRODUCT_UPDATE_PENDING,
  PRODUCT_UPDATE_SUCCESS,
} from '../../constant/constant/constant';
import httpService from '../../services/httpService';
import {
  API_PRODUCT_DDL_LIST_URL,
  API_PRODUCT_DELETE_URL,
  API_PRODUCT_DELETE_WITH_PURCHASE_URL,
  API_PRODUCT_EDIT_URL,
  API_PRODUCT_LIST_URL,
  API_PRODUCT_STORE_URL,
  API_PRODUCT_OPENING_DELETE_URL,
  API_PRODUCT_UPDATE_BY_RATE_URL,
  API_PRODUCT_UPDATE_URL,
} from '../../services/apiRoutes';
import { getToken } from '../../../features/authReducer';
import i18n from '../../../i18n';

interface productParam {
  page: number;
  perPage: number;
  categoryId: number | string | null;
  brandId: number | string | null;
  groupId: number | string | null;
  search: string;
  /**
   * The column the list is ordered by, named the way the API names it, and
   * which way. Optional and empty by default, so every caller that has no sort
   * -- and the list on first open -- asks for exactly the request it always
   * asked for.
   */
  sortBy?: string | null;
  sortDir?: string | null;
}
interface productStoreData {
  product_name: string;
  product_description: string;
  category_id: string;
  product_type: string;
  purchase_price: string;
  sales_price: string;
  unit_id: string;
  order_level: string;
}
/* Filters change faster than the API answers, and responses are not
   guaranteed to arrive in order: a slow request for the old filter could land
   after the new one and repaint the table with rows that no longer answer it.
   Only the newest request is allowed to write. Module-level on purpose -- the
   counter belongs to the endpoint, not to a component instance. */
let latestListRequest = 0;

export const getProduct =
  ({ page, perPage, categoryId, brandId, groupId, search = '', sortBy, sortDir }: productParam) =>
    (dispatch: any) => {
      dispatch({ type: PRODUCT_LIST_PENDING });

      const requestId = ++latestListRequest;

      /* ⚠️ SORTING TRAVELS WITH THE REQUEST, never with the rows. The list is
         paged by the API, so the order has to be decided there -- over the whole
         filtered set, before the page is cut. Sorting the page the screen is
         holding would order ten rows and call it sorted.

         Absent (or empty) leaves the URL byte for byte what it always was, so a
         screen that has never chosen a sort sends the request it always did. */
      const sortQuery = sortBy
        ? `&sort_by=${encodeURIComponent(sortBy)}&sort_dir=${sortDir === 'desc' ? 'desc' : 'asc'}`
        : '';

      httpService
        .get(
          API_PRODUCT_LIST_URL +
          `?page=${page}&per_page=${perPage}&category_id=${categoryId}&brand_id=${brandId}&group_id=${groupId}&search=${search}` +
          sortQuery,
        )
        .then((res) => {
          if (requestId !== latestListRequest) return; // a newer filter already asked
          let _data = res.data;
          if (_data.success) {
            dispatch({
              type: PRODUCT_LIST_SUCCESS,
              // An empty array here is a valid answer -- the table clears and
              // says "No products found."; it is never merged with what was
              // on screen before.
              payload: _data.data.data,
            });
          } else {
            // notFound() carries its reason in `message` -- `error.message` is
            // empty there, so the old line handed the screen '' and an empty
            // table said nothing at all about why it was empty.
            dispatch({
              type: PRODUCT_LIST_ERROR,
              payload: _data?.error?.message || _data?.message || i18n.t('stockUi.product.noProductFound'),
            });
          }
        })
        .catch(() => {
          if (requestId !== latestListRequest) return;
          dispatch({
            type: PRODUCT_LIST_ERROR,
            payload: i18n.t('stockUi.product.somethingWrong'),
          });
        });
    };

export const updateProductQtyRate = (
  data: {
    product_id: number;
    branch_id: number;
    qty: number;
    rate: number;
    serial_no: string;
  }
) => async (dispatch: any) => {

  dispatch({ type: PRODUCT_UPDATE_BY_RATE_PENDING });

  try {
    const res = await httpService.post(API_PRODUCT_UPDATE_BY_RATE_URL, data);

    dispatch({
      type: PRODUCT_UPDATE_BY_RATE_SUCCESS,
      payload: res.data.data,
    });

    return res.data;
  } catch (error) {
    dispatch({
      type: PRODUCT_UPDATE_BY_RATE_ERROR,
    });

    throw error; // component catch করবে
  }
};


/* The Product List's other inline save: the four measurement/package fields,
   each written as its box is left. It rides the same endpoint as the
   opening-stock save -- the server tells the two apart by what the payload
   carries, and a request with no quantity never touches an opening voucher.
   No redux state is dispatched: this is one cell, and a full-table loader over
   it would be noise. */
export const saveProductInlineFields = (
  data: {
    product_id: number | string;
    measurement: string | number;
    measurement_unit_id: string | number;
    package_size: string | number;
    package_unit_id: string | number;
  }
) => async () => {
  const res = await httpService.post(API_PRODUCT_UPDATE_BY_RATE_URL, data);
  return res.data;
};


/* Removes the opening stock and sends its voucher to the trash. The product
   itself stays; deleteProduct() is the one that removes that. */
export const deleteProductOpening =
  (productId: string) => async () => {
    try {
      const res = await httpService.post(API_PRODUCT_OPENING_DELETE_URL, {
        product_id: productId,
      });

      return res.data;
    } catch (error: any) {
      // notFound() answers with a 2xx, so a real throw here is a network or
      // server error; keep whatever the API said when it said anything.
      return {
        success: false,
        message:
          error?.response?.data?.message || i18n.t('stockUi.product.openingDeleteFailed'),
      };
    }
  };

export const getDdlProduct =
  (search = '') =>
    async (dispatch: any) => {
      try {
        const token = getToken();
        // Encoded: a Bangla (or Arabic) search word is not URL-safe as typed.
        const response = await fetch(API_PRODUCT_DDL_LIST_URL + `?q=${encodeURIComponent(search)}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await response.json();
        dispatch({ type: 'SET_PRODUCT_DDL_DATA', payload: data });
        return { payload: data.data.data }; // Ensure this is returned
      } catch (error) {
        console.error('Error fetching data:', error);
        throw error;
      }
    };

export const storeProduct =
  (data: productStoreData, callback?: (d: any) => void) =>
    async (dispatch: any) => {
      dispatch({ type: PRODUCT_STORE_PENDING });

      try {
        const res = await httpService.post(API_PRODUCT_STORE_URL, data);
        const _data = res.data;

        if (_data?.success) {
          dispatch({
            type: PRODUCT_STORE_SUCCESS,
            payload: _data?.data?.data,
          });
        } else {
          dispatch({
            type: PRODUCT_STORE_ERROR,
            payload: _data?.error?.message || _data?.message || i18n.t('stockUi.product.saveFailed'),
          });
        }

        if (typeof callback === 'function') {
          callback(_data);
        }

        return _data; // চাইলে component থেকে await করা যাবে
      } catch (err: any) {
        dispatch({
          type: PRODUCT_STORE_ERROR,
          payload:
            err?.response?.data?.message ||
            err?.message ||
            i18n.t('stockUi.product.somethingWrong'),
        });

        const fallback = {
          success: false,
          message:
            err?.response?.data?.message ||
            err?.message ||
            i18n.t('stockUi.product.somethingWrong'),
        };

        if (typeof callback === 'function') {
          callback(fallback);
        }

        return fallback;
      }
    };



export const updateProduct = (data: any, callback: any) => (dispatch: any) => {
  dispatch({ type: PRODUCT_UPDATE_PENDING });
  httpService.post(API_PRODUCT_UPDATE_URL, data)
    .then((res) => {
      let _data = res.data;
      if (_data.success) {
        dispatch({
          type: PRODUCT_UPDATE_SUCCESS,
          payload: _data.data.data,
        });
      } else {
        dispatch({
          type: PRODUCT_UPDATE_ERROR,
          payload: _data.error.message,
        });
      }
      if ('function' === typeof callback) {
        callback(_data);
      }
    })
    .catch((er) => {
      const message = er?.response?.data?.message || i18n.t('stockUi.product.somethingWrong');
      dispatch({
        type: PRODUCT_UPDATE_ERROR,
        payload: message,
      });
      // A refusal (a code or a name already taken) arrives as a 400, which
      // lands here -- so the caller is told, rather than left to assume it
      // saved.
      if ('function' === typeof callback) {
        callback({ success: false, message });
      }
    });
};

export const deleteProduct = (productId: string, callback: any) => () => {
  httpService
    .post(API_PRODUCT_DELETE_URL, { product_id: productId })
    .then((res) => {
      if ('function' === typeof callback) {
        callback(res.data);
      }
    })
    .catch((er) => {
      if ('function' === typeof callback) {
        // notFound() answers with a 2xx, so a real throw here is a network or
        // server error; keep whatever the API said when it said anything.
        callback({
          success: false,
          message:
            er?.response?.data?.message || i18n.t('stockUi.product.deleteFailed'),
        });
      }
    });
};

/* The product AND the one old purchase invoice that brought it in. The server
   refuses unless every one of the owner's conditions holds -- sold once, two
   invoices, a multi-line invoice, or a 01/10/2026-or-later invoice all stop it. */
export const deleteProductWithPurchase = (productId: string, callback: any) => () => {
  httpService
    .post(API_PRODUCT_DELETE_WITH_PURCHASE_URL, { product_id: productId })
    .then((res) => {
      if ('function' === typeof callback) {
        callback(res.data);
      }
    })
    .catch((er) => {
      if ('function' === typeof callback) {
        callback({
          success: false,
          message:
            er?.response?.data?.message ||
            i18n.t('stockUi.product.deleteWithPurchaseFailed'),
        });
      }
    });
};

export const editProduct = (id: number) => (dispatch: any) => {
  dispatch({ type: PRODUCT_EDIT_PENDING });
  httpService
    .get(API_PRODUCT_EDIT_URL + `${id}`)
    .then((res) => {
      let _data = res.data;
      if (_data.success) {
        dispatch({
          type: PRODUCT_EDIT_SUCCESS,
          payload: _data.data.data,
        });
      } else {
        dispatch({
          type: PRODUCT_EDIT_ERROR,
          payload: _data.error.message,
        });
      }
    })
    .catch((err) => {
      dispatch({
        type: PRODUCT_EDIT_ERROR,
        payload: i18n.t('stockUi.product.somethingWrong'),
      });
    });
};

// The create route clears what the last edit left behind.
const PRODUCT_EDIT_CLEAR = 'PRODUCT/edit/clear';
export const clearProductEditData = () => ({ type: PRODUCT_EDIT_CLEAR });

const initialState = {
  errors: null,
  data: {},
  dataByRate: {},
  editData: null,
  updateData: {},
  isLoading: false,
  isUpdate: false,
  isSave: false,
};

const productReducer = (state = initialState, action: any) => {
  switch (action.type) {
    case PRODUCT_EDIT_CLEAR:
      return { ...state, editData: null };
    case PRODUCT_UPDATE_PENDING:
    case PRODUCT_EDIT_PENDING:
    case PRODUCT_UPDATE_PENDING:
    case PRODUCT_UPDATE_BY_RATE_PENDING:
      return {
        ...state,
        isLoading: true,
        isUpdate: false,
        editData: null,
      };
    case PRODUCT_STORE_PENDING:
      return {
        ...state,
        isLoading: true,
        isSave: false,
      };

    case PRODUCT_EDIT_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isUpdate: false,
        editData: action.payload,
      };
    case PRODUCT_UPDATE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isUpdate: false,
        updateData: action.payload,
        // The saved product must not refill the next Add Product form.
        editData: null,
      };

    case PRODUCT_LIST_PENDING:
    case PRODUCT_LIST_DDL_PENDING:
    case PRODUCT_EDIT_PENDING:
      return {
        ...state,
        isLoading: true,
        isUpdate: false,
      };

    case PRODUCT_STORE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isSave: true,
        // `{}` here was a truthy object the list handed to
        // noDataMessage and React refused to print -- adding a product then
        // crashed the list with "Objects are not valid as a React child".
        errors: null,
      };

    case PRODUCT_UPDATE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isUpdate: true,
        updateData: action.payload,
      };
    case PRODUCT_EDIT_SUCCESS:
      return {
        ...state,
        isLoading: false,
        editData: action.payload,
      };
    case PRODUCT_LIST_SUCCESS:
    case PRODUCT_LIST_DDL_SUCCESS:

      return {
        ...state,
        isLoading: false,
        // A refusal that has been answered -- otherwise the list's empty state
        // keeps quoting a failure the next load already recovered from.
        errors: null,
        data: action.payload,
      };

    case PRODUCT_UPDATE_BY_RATE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        dataByRate: action.payload,
      };
    case PRODUCT_UPDATE_ERROR:
      return {
        ...state,
        isLoading: false,
        isUpdate: false,
        errors: action.payload,
      };

    case PRODUCT_STORE_ERROR:
      return {
        ...state,
        isLoading: false,
        isSave: false,
        errors: action.payload,
      };

    case PRODUCT_LIST_ERROR:
      return {
        ...state,
        isLoading: false,
        errors: action.payload,
        // A failed load must not leave the old rows on the table: they answer
        // the previous filter, not this one. A fresh object also re-runs the
        // list effect, which is what empties the table -- otherwise data keeps
        // its reference and the effect never fires.
        data: {},
      };

    case PRODUCT_LIST_DDL_ERROR:
    case PRODUCT_EDIT_ERROR:
    case PRODUCT_UPDATE_ERROR:
    case PRODUCT_UPDATE_BY_RATE_ERROR:
      return {
        ...state,
        isLoading: false,
        errors: action.payload,
        updateData: {},
        editData: null,

      };
    default:
      return state;
  }
};

export default productReducer;
