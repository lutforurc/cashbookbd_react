import {
  USER_EDIT_ERROR,
  USER_EDIT_PENDING,
  USER_EDIT_SUCCESS,
  USER_LIST_ERROR,
  USER_LIST_PENDING,
  USER_LIST_SUCCESS,
  USER_STORE_ERROR,
  USER_STORE_PENDING,
  USER_STORE_SUCCESS,
  USER_UPDATE_ERROR,
  USER_UPDATE_PENDING,
  USER_UPDATE_SUCCESS,
} from '../../constant/constant/constant';

import {
  API_USER_EDIT_URL,
  API_USER_LIST_URL,
  API_USER_STORE_URL,
  API_USER_TEMPORARY_PASSWORD_URL,
  API_USER_TOGGLE_STATUS_URL,
  API_USER_UPDATE_URL,

  // ✅ ADD these in apiRoutes
  // e.g. export const API_PROFILE_PHOTO_URL = '/api/profile/photo';
  // e.g. export const API_PROFILE_COVER_URL = '/api/profile/cover';
  API_PROFILE_PHOTO_URL,
  API_PROFILE_COVER_URL,
  API_PROFILE_UPDATE_URL,
  API_PROFILE_PHONE_OTP_URL,
} from '../../services/apiRoutes';

import httpService from '../../services/httpService';

/** The first thing the API said went wrong: a validation message if there is one, else its own. */
export const extractApiErrorMessage = (payload: any, fallback = 'Something went wrong.'): string => {
  const validationErrors = payload?.errors;
  if (validationErrors && typeof validationErrors === 'object') {
    const firstFieldErrors = Object.values(validationErrors).find(
      (value) => Array.isArray(value) && value.length > 0,
    ) as string[] | undefined;

    if (firstFieldErrors?.[0]) {
      return firstFieldErrors[0];
    }
  }

  return (
    payload?.error?.message ||
    payload?.message ||
    fallback
  );
};

/** ✅ NEW: Upload action types (এখানেই add করলাম যাতে পুরোনো constants ফাইল না ভাঙে) */
export const USER_PHOTO_UPLOAD_PENDING = 'USER_PHOTO_UPLOAD_PENDING';
export const USER_PHOTO_UPLOAD_SUCCESS = 'USER_PHOTO_UPLOAD_SUCCESS';
export const USER_PHOTO_UPLOAD_ERROR = 'USER_PHOTO_UPLOAD_ERROR';

export const USER_COVER_UPLOAD_PENDING = 'USER_COVER_UPLOAD_PENDING';
export const USER_COVER_UPLOAD_SUCCESS = 'USER_COVER_UPLOAD_SUCCESS';
export const USER_COVER_UPLOAD_ERROR = 'USER_COVER_UPLOAD_ERROR';

interface userListParam {
  page: number;
  perPage: number;
  search: string;
  ownersOnly?: boolean;
  /** Every user of every tenant company, not one owner each. */
  allTenantUsers?: boolean;
}

export const getUser =
  ({ page, perPage, search = '', ownersOnly = false, allTenantUsers = false }: userListParam) =>
  (dispatch: any) => {
    dispatch({ type: USER_LIST_PENDING });
    httpService.get(
      API_USER_LIST_URL +
        `?page=${page}&per_page=${perPage}&search=${search}` +
        `&owners_only=${ownersOnly ? 1 : 0}&all_tenant_users=${allTenantUsers ? 1 : 0}`,
    )
      .then((res) => {
        let _data = res.data;
        if (_data.success) {
          dispatch({
            type: USER_LIST_SUCCESS,
            payload: _data.data.data,
          });
        } else {
          dispatch({
            type: USER_LIST_ERROR,
            payload: _data.error.message,
          });
        }
      })
      .catch((err) => {
        dispatch({
          type: USER_LIST_ERROR,
          payload: 'Something went wrong',
        });
      });
  };

export const editUser = (id: number) => (dispatch: any) => {
  dispatch({ type: USER_EDIT_PENDING });
  httpService.get(API_USER_EDIT_URL + `${id}`)
    .then((res) => {
      let _data = res.data;
      if (_data.success) {
        dispatch({
          type: USER_EDIT_SUCCESS,
          payload: _data.data.data,
        });
      } else {
        dispatch({
          type: USER_EDIT_ERROR,
          payload: _data.error.message,
        });
      }
    })
    .catch((err) => {
      dispatch({
        type: USER_EDIT_ERROR,
        payload: 'Something went wrong',
      });
    });
};

export const updateUser = (data: any, callback: any) => (dispatch: any) => {
  dispatch({ type: USER_UPDATE_PENDING });
  httpService.post(API_USER_UPDATE_URL, data)
    .then((res) => {
      let _data = res.data;
      if (_data.success) {
        dispatch({
          type: USER_UPDATE_SUCCESS,
          payload: _data.message,
        });
      } else {
        dispatch({
          type: USER_UPDATE_ERROR,
          payload: _data.error.message,
        });
      }
      if ('function' === typeof callback) {
        callback(_data);
      }
    })
    .catch((err) => {
      const message = extractApiErrorMessage(err?.response?.data, 'Something went wrong.');
      dispatch({
        type: USER_UPDATE_ERROR,
        payload: message,
      });
      if ('function' === typeof callback) {
        callback({
          success: false,
          error: {
            message,
          },
        });
      }
    });
};

/**
 * Enable or disable a staff account.
 *
 * Resolves to the server's response either way; the caller decides what to
 * show and when to refresh the list, because the row has to snap back if the
 * server refused (disabling your own account, for one).
 */
export const toggleUserStatus = (id: string, status: boolean) => () => {
  return httpService
    .post(API_USER_TOGGLE_STATUS_URL, { usr_id: id, status: status ? 1 : 0 })
    .then((res) => res.data)
    .catch((err) => {
      const message = extractApiErrorMessage(
        err?.response?.data,
        'Failed to change the user status.',
      );
      return { success: false, message, error: { message } };
    });
};

export const generateUserTemporaryPassword = (id: number | string, callback?: any) => () => {
  return httpService
    .post(API_USER_TEMPORARY_PASSWORD_URL + `${id}`)
    .then((res) => {
      const _data = res.data;
      if ('function' === typeof callback) {
        callback(_data);
      }
      return _data;
    })
    .catch((err) => {
      const message = extractApiErrorMessage(err?.response?.data, 'Failed to generate temporary password.');
      const errorResponse = {
        success: false,
        message,
        error: {
          message,
        },
      };
      if ('function' === typeof callback) {
        callback(errorResponse);
      }
      return errorResponse;
    });
};

export const storeUser = (data: any, callback: any) => (dispatch: any) => {
  dispatch({ type: USER_STORE_PENDING });
  httpService
    .post(API_USER_STORE_URL, data)
    .then((res) => {
      let _data = res.data;
      if (_data.success) {
        dispatch({
          type: USER_STORE_SUCCESS,
          payload: _data.data.data,
        });
      } else {
        dispatch({
          type: USER_STORE_ERROR,
          payload: _data.error.message,
        });
      }
      if ('function' === typeof callback) {
        callback(_data);
      }
    })
    .catch((er) => {
      const message = extractApiErrorMessage(er?.response?.data, 'Something went wrong.');
      dispatch({
        type: USER_STORE_ERROR,
        payload: message,
      });
      if ('function' === typeof callback) {
        callback({
          success: false,
          error: {
            message,
          },
        });
      }
    });
};

/**
 * The signed-in user's own name and phone. Answers the callback with
 * `{ success, data?, message }`; the caller puts the new values into `auth.me`.
 * A changed phone needs `otp`, the code requestProfilePhoneOtp had sent to it;
 * a changed email needs `current_password`.
 */
export const updateProfile = (data: { name: string; phone: string; otp?: string; email?: string; current_password?: string }, callback: (res: any) => void) => () => {
  httpService
    .post(API_PROFILE_UPDATE_URL, data)
    .then((res) => {
      const _data = res.data;
      callback({
        success: !!_data?.success,
        data: _data?.data?.data ?? _data?.data,
        message: extractApiErrorMessage(_data, ''),
      });
    })
    .catch((err) => {
      callback({ success: false, message: extractApiErrorMessage(err?.response?.data) });
    });
};

/** Ask the server to text a code to the new phone number. */
export const requestProfilePhoneOtp = (phone: string, callback: (res: any) => void) => () => {
  httpService
    .post(API_PROFILE_PHONE_OTP_URL, { phone })
    .then((res) => {
      const _data = res.data;
      callback({
        success: !!_data?.success,
        data: _data?.data?.data ?? _data?.data,
        message: extractApiErrorMessage(_data, ''),
      });
    })
    .catch((err) => {
      callback({ success: false, message: extractApiErrorMessage(err?.response?.data) });
    });
};

/* ============================================================
   ✅ NEW: Profile Photo upload (FormData -> API)
   ============================================================ */
export const uploadUserPhoto = (file: File, callback?: any) => (dispatch: any) => {
  dispatch({ type: USER_PHOTO_UPLOAD_PENDING });

  const formData = new FormData();
  formData.append('image', file);

  httpService.post(API_PROFILE_PHOTO_URL, formData, {
      headers: {'Content-Type': 'multipart/form-data'},
    })
    .then((res) => {
      const _data = res.data;
      if (_data?.success) {
        dispatch({
          type: USER_PHOTO_UPLOAD_SUCCESS,
          payload: _data?.url || _data?.data?.url || _data?.data?.photo_url || null,
        });
      } else {
        dispatch({
          type: USER_PHOTO_UPLOAD_ERROR,
          payload: _data?.error?.message || 'Upload failed',
        });
      }
      if ('function' === typeof callback) callback(_data);
    })
    .catch((err) => {
      dispatch({
        type: USER_PHOTO_UPLOAD_ERROR,
        payload: err?.response?.data?.message || 'Something went wrong',
      });

      if ('function' === typeof callback) callback({ success: false, error: err });
    });
};

/* ============================================================
   ✅ NEW: Cover upload (FormData -> API)
   ============================================================ */
export const uploadUserCover = (file: File, callback?: any) => (dispatch: any) => {
  dispatch({ type: USER_COVER_UPLOAD_PENDING });

  const formData = new FormData();
  formData.append('image', file);

  httpService.post(API_PROFILE_COVER_URL, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    .then((res) => {
      const _data = res.data;

      if (_data?.success) {
        dispatch({
          type: USER_COVER_UPLOAD_SUCCESS,
          payload: _data?.url || _data?.data?.url || _data?.data?.cover_url || null,
        });
      } else {
        dispatch({
          type: USER_COVER_UPLOAD_ERROR,
          payload: _data?.error?.message || 'Upload failed',
        });
      }

      if ('function' === typeof callback) callback(_data);
    })
    .catch((err) => {
      dispatch({
        type: USER_COVER_UPLOAD_ERROR,
        payload: err?.response?.data?.message || 'Something went wrong',
      });

      if ('function' === typeof callback) callback({ success: false, error: err });
    });
};

const initialState: any = {
  isLoading: false,
  errors: null,
  data: {},
  editData: {},

  // ✅ NEW state (existing untouched)
  uploadLoading: false,
  isPhotoUpdated: false,
  isCoverUpdated: false,
  photoUrl: null,
  coverUrl: null,
};

const userReducer = (state = initialState, action: any) => {
  switch (action.type) {
    case USER_UPDATE_PENDING:
      return {
        ...state,
        isLoading: true,
        isUpdate: false,
      };

    case USER_STORE_PENDING:
      return {
        ...state,
        isLoading: true,
        isSave: false,
      };

    case USER_LIST_PENDING:
    case USER_EDIT_PENDING:
      return {
        ...state,
        isLoading: true,
        isUpdate: false,
      };

    case USER_STORE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isSave: true,
        errors: {},
      };

    case USER_UPDATE_SUCCESS:
      return {
        ...state,
        isLoading: false,
        isUpdate: true,
        updateData: action.payload,
      };

    case USER_EDIT_SUCCESS:
      return {
        ...state,
        isLoading: false,
        editData: action.payload,
      };

    case USER_LIST_SUCCESS:
      return {
        ...state,
        isLoading: false,
        data: action.payload,
      };

    case USER_UPDATE_ERROR:
      return {
        ...state,
        isLoading: false,
        isUpdate: false,
        errors: action.payload,
      };

    case USER_STORE_ERROR:
      return {
        ...state,
        isLoading: false,
        isSave: false,
        errors: action.payload,
      };

    case USER_LIST_ERROR:
    case USER_EDIT_ERROR:
      return {
        ...state,
        isLoading: false,
        errors: action.payload,
      };

    /* =========================
       ✅ NEW reducer cases
       ========================= */
    case USER_PHOTO_UPLOAD_PENDING:
    case USER_COVER_UPLOAD_PENDING:
      return {
        ...state,
        uploadLoading: true,
        errors: null,
        isPhotoUpdated: false,
        isCoverUpdated: false,
      };

    case USER_PHOTO_UPLOAD_SUCCESS:
      return {
        ...state,
        uploadLoading: false,
        isPhotoUpdated: true,
        photoUrl: action.payload,
      };

    case USER_COVER_UPLOAD_SUCCESS:
      return {
        ...state,
        uploadLoading: false,
        isCoverUpdated: true,
        coverUrl: action.payload,
      };

    case USER_PHOTO_UPLOAD_ERROR:
    case USER_COVER_UPLOAD_ERROR:
      return {
        ...state,
        uploadLoading: false,
        errors: action.payload,
        isPhotoUpdated: false,
        isCoverUpdated: false,
      };

    default:
      return state;
  }
};

export default userReducer;
