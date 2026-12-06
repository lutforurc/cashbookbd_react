import {
  API_LOGIN_URL,
  API_DEMO_LOGIN_URL,
  API_LOGOUT_URL,
  API_CSRF_COOKIES,
  API_AUTH_CHECK_URL,
  API_LOGIN_RELEASE_DEVICE_URL,
} from '../components/services/apiRoutes';
import Cookies from 'js-cookie';
import httpService from '../components/services/httpService';
import { Dispatch, AnyAction } from 'redux';
import { userCurrentBranch } from '../components/modules/branch/branchSlice';
import { getSettings } from '../components/modules/settings/settingsSlice';
import {
  CURRENT_DIRECTION_STORAGE_KEY,
  CURRENT_LANGUAGE_STORAGE_KEY,
} from '../i18n/currentLanguage';

type AuthError = { message: string } | null;

export type ActiveDevice = {
  id: number;
  name: string;
  ip: string | null;
  last_used_at: string | null;
  created_at: string | null;
};

// Set when the API rejects a login because the plan's device limit is full.
export type DeviceLimitBlock = {
  message: string;
  deviceLimit: number | null;
  devices: ActiveDevice[];
} | null;

type AuthState = {
  isLoading: boolean;
  isLoggedIn: boolean;
  me: any;
  errors: AuthError;
  deviceLimit: DeviceLimitBlock;
  // The stored token could not be checked (429, 5xx, network) -- the session
  // is kept and the sign-in screen offers to try again.
  checkFailed?: boolean;
};

// Server error code for "plan device limit reached".
const DEVICE_LIMIT_CODE = 10010;

export const getToken = () => Cookies.get('_trio_lead_token');

/**
 * Whether this signed-in user has no company yet -- someone who opened an
 * account with a mobile number and has not filled in the business form.
 *
 * Two tests because `me` has two sources: GET /me carries `needs_business`,
 * the login answer's user carries only the columns. `=== null` and not a
 * falsy test: `me` starts as {} before anything has loaded, and that must not
 * read as "no business".
 */
export const needsBusiness = (me: any): boolean =>
  !!me && (me.needs_business === true || me.company_id === null);

export const storeToken = (token: string, remember?: boolean | string) => {
  const rememberBool = remember === true || remember === 'true' || remember === '1';
  // Secure cookies are silently dropped by browsers on http origins (except
  // localhost) — e.g. a LAN IP or an http *.test domain. That would stop the
  // token (and therefore "Remember me") from persisting, so only mark the
  // cookie Secure when the page is actually served over https.
  const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:';

  Cookies.set('_trio_lead_token', token, {
    path: '/',
    secure: isSecure,
    sameSite: 'lax',
    ...(rememberBool ? { expires: 30 } : {}), // remember → 30 days, else session cookie
  });
};

export const removeData = () => {
  Cookies.remove('_trio_lead_token', { path: '/' });
  Cookies.remove('laravel_session');
  Cookies.remove('XSRF-TOKEN');
  localStorage.removeItem('settings');
  // The language belongs to the user who chose it. Left behind, the next user
  // on this browser would open the login page -- and their first requests --
  // in the previous user's language.
  localStorage.removeItem(CURRENT_LANGUAGE_STORAGE_KEY);
  localStorage.removeItem(CURRENT_DIRECTION_STORAGE_KEY);
  clearReportFilters();
};

/**
 * The reports keep their last filters -- branch included -- in sessionStorage,
 * which outlives a reload, a branch switch and a logout. Left there, the next
 * report opens on a branch the user has left, or on another user's. Every one
 * of their keys says "filter"; nothing else in sessionStorage does.
 */
export const clearReportFilters = () => {
  Object.keys(window.sessionStorage)
    .filter((key) => key.includes('filter'))
    .forEach((key) => window.sessionStorage.removeItem(key));
};

// actions
interface InitialLoginData {
  loginId: string;
  password: string;
  remember?: boolean | string;
  callback?: (response: any) => void;
  /** A staging demo card's key: signs in as that demo, no password. */
  demo?: string;
}

export const login = ({ loginId, password, remember, callback, demo }: InitialLoginData) => async (dispatch: any) => {
    dispatch({ type: 'AUTH/login/pending' });

    try {
      await httpService.get(API_CSRF_COOKIES);

      const response = await httpService.post(
        demo ? API_DEMO_LOGIN_URL : API_LOGIN_URL,
        demo ? { demo } : {
          email: loginId,
          phone: loginId,
          mobile: loginId,
          password,
        },
        {
          xsrfHeaderName: 'X-XSRF-TOKEN',
          withCredentials: true,
        },
      );

      if (response?.status === 200 && response?.data?.success) {
        storeToken(response.data.data.token, remember);

        dispatch({
          type: 'AUTH/login/success',
          payload: response.data.data.user,
        });

        if (typeof callback === 'function') callback(response);
        return;
      }

      removeData();
      dispatch({
        type: 'AUTH/login/error',
        payload: { message: response?.data?.message ?? 'Invalid username or password.' },
      });
    } catch (error: any) {
      const payload = error?.response?.data;

      // Plan device limit reached — surface the active devices so the user can
      // sign one out instead of being told their password is wrong.
      if (error?.response?.status === 403 && payload?.error?.code === DEVICE_LIMIT_CODE) {
        removeData();
        dispatch({
          type: 'AUTH/login/deviceLimit',
          payload: {
            message: payload?.error?.message ?? 'Device limit reached for your plan.',
            deviceLimit: payload?.data?.device_limit ?? null,
            devices: payload?.data?.devices ?? [],
          },
        });
        return;
      }

      // The response interceptor has already put this message on screen
      // (network failure, expired session, permission refusal). Dispatching an
      // error here would show a second, vaguer toast for the same request, so
      // settle the loading state without producing a message.
      if (error?.toastReported) {
        removeData();
        dispatch({ type: 'AUTH/login/errorReported' });
        return;
      }

      const msg =
        payload?.message ??
        payload?.error?.message ??
        payload?.error ??
        error?.message ??
        'Invalid username or password.';

      removeData();
      dispatch({
        type: 'AUTH/login/error',
        payload: { message: typeof msg === 'string' ? msg : 'Invalid username or password.' },
      });
    }
  };

/**
 * Frees a device slot from the login screen, where the user has no token yet.
 * Credentials are re-verified server-side.
 */
export const releaseDeviceAtLogin =
  ({
    loginId,
    password,
    tokenId,
    onSuccess,
    onError,
  }: {
    loginId: string;
    password: string;
    tokenId: number;
    onSuccess?: () => void;
    onError?: (message: string) => void;
  }) =>
  async (dispatch: any) => {
    try {
      const response = await httpService.post(API_LOGIN_RELEASE_DEVICE_URL, {
        email: loginId,
        phone: loginId,
        mobile: loginId,
        password,
        token_id: tokenId,
      });

      if (response?.data?.success) {
        dispatch({ type: 'AUTH/login/deviceReleased', payload: tokenId });
        if (typeof onSuccess === 'function') onSuccess();
        return;
      }

      if (typeof onError === 'function') {
        onError(response?.data?.error?.message ?? 'Could not sign that device out.');
      }
    } catch (error: any) {
      if (typeof onError === 'function') {
        onError(
          error?.response?.data?.error?.message ?? 'Could not sign that device out.',
        );
      }
    }
  };

export const authCheck = () => async (dispatch: Dispatch<AnyAction>) => {
  const token = getToken();
  if (!token) return;

  dispatch({ type: 'AUTH/login/pending' });

  try {
    const response = await httpService.get(API_AUTH_CHECK_URL);

    if (response.status === 200) {
      dispatch({ type: 'AUTH/login/success', payload: response.data });
      // No company yet: there is no branch and there are no settings to load,
      // and the API would refuse both.
      if (needsBusiness(response.data)) return;
      dispatch(userCurrentBranch() as any);
      dispatch(getSettings() as any);
      return;
    }

    removeData();
    dispatch({
      type: 'AUTH/login/error',
      payload: { message: 'Please login to continue.' },
    });
  } catch (error: any) {
    // Only a 401 says the token is no good. A 429, a 5xx or a dropped
    // connection says nothing about it: throwing the token away there signed
    // a busy user out for good.
    if (error?.response?.status === 401) {
      removeData();
      dispatch({
        type: 'AUTH/login/error',
        payload: { message: 'Please login to continue.' },
      });
      return;
    }
    dispatch({ type: 'AUTH/check/failed' });
  }
};

export const logout = () => (dispatch: any) => {
  // Best-effort server-side token revocation; clear locally regardless.
  // Without this the Sanctum token stays valid forever (tokens have no
  // expiry), so a "logged out" device would keep holding its device slot.
  if (getToken()) {
    httpService.post(API_LOGOUT_URL).catch(() => {});
  }
  removeData();
  dispatch({ type: 'AUTH/logout/success' });
  window.location.href = '/login';
};

// Reducer
const initialState: AuthState = {
  // A stored token means authCheck() is about to run: start in the loading
  // state so the layout waits for it instead of bouncing through /login.
  isLoading: !!getToken(),
  isLoggedIn: false,
  me: {},
  errors: null,
  deviceLimit: null,
};

const normalizeError = (payload: any): AuthError => {
  if (!payload) return { message: 'Login failed. Please try again.' };
  if (typeof payload === 'string') return { message: payload };
  if (typeof payload?.message === 'string') return { message: payload.message };
  if (typeof payload?.message?.message === 'string') return { message: payload.message.message };
  return { message: 'Login failed. Please try again.' };
};

const authReducer = (state = initialState, action: any): AuthState => {
  switch (action.type) {
    case 'AUTH/login/pending':
      return { ...state, isLoading: true, errors: null, deviceLimit: null, checkFailed: false };

    case 'AUTH/check/failed':
      return { ...state, isLoading: false, isLoggedIn: false, me: {}, errors: null, deviceLimit: null, checkFailed: true };

    case 'AUTH/login/success':
      return { ...state, isLoading: false, isLoggedIn: true, me: action.payload, errors: null, deviceLimit: null };

    case 'AUTH/login/error':
      return { ...state, isLoading: false, isLoggedIn: false, me: {}, errors: normalizeError(action.payload), deviceLimit: null };

    // The message was already shown by the response interceptor; only stop the
    // spinner, don't set errors (which would toast a second time on SignIn).
    case 'AUTH/login/errorReported':
      return { ...state, isLoading: false, isLoggedIn: false, me: {}, errors: null, deviceLimit: null };

    case 'AUTH/login/deviceLimit':
      return { ...state, isLoading: false, isLoggedIn: false, me: {}, errors: null, deviceLimit: action.payload };

    case 'AUTH/login/deviceReleased':
      return state.deviceLimit
        ? {
            ...state,
            deviceLimit: {
              ...state.deviceLimit,
              devices: state.deviceLimit.devices.filter((d) => d.id !== action.payload),
            },
          }
        : state;

    case 'AUTH/login/deviceLimitDismissed':
      return { ...state, deviceLimit: null };

    case 'AUTH/logout/success':
      return { ...state, isLoading: false, isLoggedIn: false, me: {}, errors: null, deviceLimit: null };

    default:
      return state;
  }
};

export default authReducer;
