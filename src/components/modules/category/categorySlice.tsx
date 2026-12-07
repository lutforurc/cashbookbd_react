import i18n from '../../../i18n';
import React, { Dispatch } from 'react';
import {
  CATEGORY_EDIT_ERROR,
  CATEGORY_EDIT_PENDING,
  CATEGORY_EDIT_SUCCESS,
  CATEGORY_LIST_DDL_ERROR,
  CATEGORY_LIST_DDL_PENDING,
  CATEGORY_LIST_DDL_SUCCESS,
  CATEGORY_LIST_ERROR,
  CATEGORY_LIST_PENDING,
  CATEGORY_LIST_SUCCESS,
  CATEGORY_STORE_ERROR,
  CATEGORY_STORE_PENDING,
  CATEGORY_STORE_SUCCESS,
  CATEGORY_UPDATE_ERROR,
  CATEGORY_UPDATE_PENDING,
  CATEGORY_UPDATE_SUCCESS,
} from '../../constant/constant/constant';
import httpService from '../../services/httpService';
import {
  API_CATEGORY_DDL_URL,
  API_CATEGORY_DELETE_URL,
  API_CATEGORY_LIST_URL,
  API_CATEGORY_STORE_URL,
} from '../../services/apiRoutes';

interface categoryParam {
  page: number;
  perPage: number;
  search: string;
}

export const getCategory =
  ({ page, perPage, search = '' }: categoryParam) =>
  (dispatch: any) => {dispatch({ type: CATEGORY_LIST_PENDING });
  httpService
      .get(
        API_CATEGORY_LIST_URL +
          `?page=${page}&per_page=${perPage}&search=${search}`,
      )
      .then((res) => {
        let _data = res.data;
        if (_data.success) {
          dispatch({
            type: CATEGORY_LIST_SUCCESS,
            payload: _data.data.data,
          });
        } else {
          dispatch({
            type: CATEGORY_LIST_ERROR,
            payload: _data.error.message,
          });
        }
      })
      .catch((err) => {
        dispatch({
          type: CATEGORY_LIST_ERROR,
          payload: i18n.t('adminUi.category.somethingWentWrong'),
        });
      });
  };

export const getCategoryDdl = () => async (dispatch: Dispatch<any>) => {
  dispatch({ type: CATEGORY_LIST_DDL_PENDING });

  try {
    const res = await httpService.get(API_CATEGORY_DDL_URL); // Await the API call
    const _data = res.data;

    if (_data.success) {
      dispatch({
        type: CATEGORY_LIST_DDL_SUCCESS,
        payload: _data.data, // Dispatch success with payload
      });
    } else {
      dispatch({
        type: CATEGORY_LIST_DDL_ERROR,
        payload: _data.error.message, // Dispatch error from API
      });
    }
  } catch (err) {
    dispatch({
      type: CATEGORY_LIST_DDL_ERROR,
      payload: i18n.t('adminUi.category.somethingWentWrong'), // Dispatch error if API fails
    });
  }
};

export const storeCategory = (data: any, callback?: (message: string, success?: boolean) => void) => (dispatch: any) => {
  dispatch({ type: CATEGORY_STORE_PENDING });

  httpService
    .post(API_CATEGORY_STORE_URL, data)
    .then((res) => {
      const _data = res.data;

      if (_data.success) {
        dispatch({
          type: CATEGORY_STORE_SUCCESS,
          payload: _data.data?.data ?? null,
        });

        if (typeof callback === 'function') {
          callback(_data.message ?? i18n.t('adminUi.category.createdOk'), true);
        }
      } else {
        dispatch({
          type: CATEGORY_STORE_ERROR,
          payload: _data.error?.message ?? i18n.t('adminUi.category.unexpectedError'),
        });

        if (typeof callback === 'function') {
          callback(_data.message ?? i18n.t('adminUi.category.unexpectedError'), false);
        }
      }
    })
    .catch((err) => {
      const errorMessage = err?.response?.data?.message || i18n.t('adminUi.category.somethingWentWrong');

      dispatch({
        type: CATEGORY_STORE_ERROR,
        payload: errorMessage,
      });

      if (typeof callback === 'function') {
        callback(errorMessage, false);
      }
    });
};



export const deleteCategory =
  (id: number | string, callback?: (message: string, success?: boolean) => void) =>
  (dispatch: any) => {
    dispatch({ type: CATEGORY_STORE_PENDING });

    httpService
      .post(`${API_CATEGORY_DELETE_URL}/${id}`)
      .then((res) => {
        const _data = res.data;

        if (_data.success) {
          dispatch({ type: CATEGORY_STORE_SUCCESS, payload: null });
          if (typeof callback === 'function') {
            callback(_data.message ?? i18n.t('adminUi.category.deletedOk'), true);
          }
        } else {
          dispatch({
            type: CATEGORY_STORE_ERROR,
            payload: _data.message ?? i18n.t('adminUi.category.deleteFailed'),
          });
          if (typeof callback === 'function') {
            callback(_data.message ?? i18n.t('adminUi.category.deleteFailed'), false);
          }
        }
      })
      .catch((err) => {
        const errorMessage = err?.response?.data?.message || i18n.t('adminUi.category.somethingWentWrong');
        dispatch({ type: CATEGORY_STORE_ERROR, payload: errorMessage });
        if (typeof callback === 'function') {
          callback(errorMessage, false);
        }
      });
  };

const initialState = {
  isLoading: false,
  // Has the dropdown call ever come back? `isLoading` cannot answer that: it
  // starts false, so the render before the thunk's pending action lands looks
  // exactly like a finished fetch with nothing in it -- and the screen draws an
  // empty box for that frame. Same flag, same reading, as areaSlice's `loaded`.
  loaded: false,
  errors: null,
  listData: [],
  ddlData: [],
    data: {},
};

const categoryReducer = (state = initialState, action: any) => {
  switch (action.type) {
    case CATEGORY_LIST_PENDING:
    case CATEGORY_LIST_DDL_PENDING:
    case CATEGORY_EDIT_PENDING:
      return {
        ...state,
        isLoading: true,
      };

    case CATEGORY_LIST_SUCCESS:
      return {
        ...state,
        isLoading: false,
        listData: action.payload,
      };

    case CATEGORY_LIST_DDL_SUCCESS:
      return {
        ...state,
        isLoading: false,
        loaded: true,
        ddlData: action.payload,
      };

    // ⚠️ Kept apart from the list's own error. The two shared a case until
    // `loaded` arrived, and sharing it now would have a failed *list* call
    // settle the *dropdown* gate -- an empty box where a spinner belonged.
    case CATEGORY_LIST_DDL_ERROR:
      return {
        ...state,
        isLoading: false,
        // A failed call has still come back -- there is nothing more to wait
        // for, and a box that spun forever would hide the error behind it.
        loaded: true,
        errors: action.payload,
      };

    case CATEGORY_LIST_ERROR:
      return {
        ...state,
        isLoading: false,
        errors: action.payload,
      };

    default:
      return state;
  }
};

export default categoryReducer;
