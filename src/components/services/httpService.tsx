import axios from 'axios';
import Cookies from 'js-cookie';
import { toast } from 'react-toastify';
import { API_BASE_URL, API_LOGIN_URL, API_CSRF_COOKIES } from './apiRoutes';
import { getDeviceId } from './deviceId';
import {
    getCurrentLanguage,
    CURRENT_DIRECTION_STORAGE_KEY,
    CURRENT_LANGUAGE_STORAGE_KEY,
} from '../../i18n/currentLanguage';
import i18n from '../../i18n';
import { noteRefusal } from '../../lib/whyFailed/refusalContext';
import { findNegativePath, isNegativeNumeric } from '../utils/utils-functions/nonNegative';

const AUTH_TOKEN_COOKIE = '_trio_lead_token';

const getStoredToken = () => Cookies.get(AUTH_TOKEN_COOKIE);

axios.defaults.headers.post['Content-Type'] = 'application/json';
axios.defaults.withCredentials = true;

const httpService = axios.create({
    baseURL: API_BASE_URL
});

/** The refusal of a negative number, naming the box on screen that holds it. */
const negativeMessage = (): string => {
    const box = Array.from(
        document.querySelectorAll<HTMLInputElement>('input[aria-invalid="true"]'),
    ).find((input) => isNegativeNumeric(input.value));
    const field = box?.labels?.[0]?.textContent?.trim();

    return field
        ? i18n.t('shellUi.negativeField', { field, value: box?.value })
        : i18n.t('shellUi.negativeValue');
};

httpService.interceptors.request.use(function (config) {
    const token = getStoredToken();
    config.xsrfHeaderName = 'X-XSRF-TOKEN';
    config.withCredentials = true;
    // Identifies this browser as one device slot against the plan's limit.
    config.headers['X-Device-Id'] = getDeviceId();
    // The locale the server should answer in. Read from the module-level store
    // rather than from i18next, so this interceptor never depends on the
    // translation bundle having loaded.
    config.headers['Accept-Language'] = getCurrentLanguage();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    /*
     * ⚠️ THE SECOND HALF OF THE NO-NEGATIVE RULE, and the half a field cannot
     * give: a form that never renders through InputElement -- a hand-built
     * table row, a modal, a payload assembled in a reducer -- would otherwise
     * slip past the inline error and reach the server. Nothing carrying a
     * negative number leaves the browser.
     *
     * The server refuses the same thing independently
     * (App\Http\Middleware\RejectNegativeNumbers); this is here so the clerk
     * hears about it at once instead of after a round trip. A caller with a
     * genuinely signed body may opt out with `allowNegativeValues` on the
     * request config. Cancelled, not failed, so the network-error toast stays
     * quiet -- see the response interceptor below.
     */
    const method = (config.method || 'get').toLowerCase();
    const carriesBody = method === 'post' || method === 'put' || method === 'patch';

    if (carriesBody && !(config as any).allowNegativeValues) {
        const negativeField = findNegativePath(config.data);

        if (negativeField) {
            const message = negativeMessage();
            const refusal = new axios.CanceledError(message);
            (refusal as any).toastReported = true;
            (refusal as any).negativeField = negativeField;

            toast.info(message, { toastId: 'negative-value', autoClose: 6000 });

            return Promise.reject(refusal);
        }
    }

    return config;
});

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

/**
 * Clear all client-side auth/session state. The one copy: authReducer's
 * removeData() is this function, so an expired session (below) and a logout
 * clear exactly the same things.
 */
export const clearSession = () => {
    Cookies.remove(AUTH_TOKEN_COOKIE, { path: '/' });
    Cookies.remove('laravel_session');
    Cookies.remove('XSRF-TOKEN');
    try {
        localStorage.removeItem('settings');
        // The language belongs to the user who chose it. Left behind, the next
        // user on this browser would open the login page -- and their first
        // requests -- in the previous user's language.
        localStorage.removeItem(CURRENT_LANGUAGE_STORAGE_KEY);
        localStorage.removeItem(CURRENT_DIRECTION_STORAGE_KEY);
        clearReportFilters();
    } catch {
        /* ignore storage access errors */
    }
};

// Guard so a burst of concurrent 401s triggers only one redirect.
let sessionExpiredHandled = false;

// The same guard for the subscription block. A dashboard fires a dozen calls at
// once, and every one of them comes back 403 — without this the user gets
// twelve toasts and twelve navigations.
let subscriptionBlockHandled = false;

// And for an account with no company yet (see 10040 below).
let businessRequiredHandled = false;

// Marks an error the interceptor has already put on screen, so a caller with a
// catch of its own can stay quiet instead of repeating the same words.
const markReported = (error: any) => {
    if (error && typeof error === 'object') {
        error.toastReported = true;
    }
    return error;
};

// A request that belongs to the sign-in flow itself. A failed sign-in must
// never be mistaken for an expired session: redirecting here reloads the page
// and throws away what the user typed. The login page is normally at `/login`,
// but matching the endpoints as well keeps this true wherever it is served.
const isSignInRequest = (config: any): boolean => {
    const url = typeof config?.url === 'string' ? config.url : '';
    return url.startsWith(API_LOGIN_URL) || url.startsWith(API_CSRF_COOKIES);
};

httpService.interceptors.response.use(
    (response) => {
        // A refusal arrives as HTTP 200 + success:false; remember it for "Why did this fail?".
        noteRefusal(response);
        return response;
    },
    (error) => {
        noteRefusal(error?.response);
        // No response object = network failure, timeout, CORS, or a cancelled request.
        if (!error?.response) {
            const isCancelled = (typeof axios.isCancel === 'function' && axios.isCancel(error)) || error?.code === 'ERR_CANCELED';
            if (!isCancelled) {
                toast.error(i18n.t('shellUi.networkError'), {
                    toastId: 'network-error',
                });
                return Promise.reject(markReported(error));
            }
            return Promise.reject(error);
        }

        const status = error.response.status;
        const onLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';

        // 401 while a token exists means the session/token expired → force re-login.
        // (No token, or already on /login, means it's a normal auth failure the
        // login flow handles itself — don't hijack it.)
        if (status === 401 && getStoredToken() && !onLoginPage && !isSignInRequest(error.config)) {
            if (!sessionExpiredHandled) {
                sessionExpiredHandled = true;
                clearSession();
                toast.error(i18n.t('shellUi.sessionExpired'), {
                    toastId: 'session-expired',
                });
                setTimeout(() => {
                    window.location.href = '/login';
                }, 600);
            }
            return Promise.reject(markReported(error));
        }

        // The device-limit 403 is a normal outcome of logging in, not a
        // permission failure — the login screen renders its own device
        // chooser for it, so don't show the generic toast over the top.
        const isDeviceLimit = error.response?.data?.error?.code === 10010;

        // 10031: SubscriptionActive refusing a company whose grace period is
        // over. RequireSubscription normally turns these away before a call is
        // made, but not always — a screen already open when the window closed
        // at midnight, a tab left overnight, or a subscription blocked by an
        // administrator mid-session. Sending them to /no-access is what stops
        // that page firing a dozen more calls that will all be refused too.
        const isSubscriptionBlocked = error.response?.data?.error?.code === 10031;

        if (isSubscriptionBlocked) {
            const path = typeof window !== 'undefined' ? window.location.pathname : '';
            // The renew pages are where a blocked user is meant to be; the
            // layout's own calls (menus, notifications) are refused there too,
            // and bouncing on them made Submit Payment unreachable.
            const onRenewPage = path === '/no-access' || path.startsWith('/subscription/');
            if (!subscriptionBlockHandled && !onRenewPage) {
                subscriptionBlockHandled = true;
                toast.error(
                    error.response?.data?.message || i18n.t('shellUi.subscriptionExpired'),
                    { toastId: 'subscription-blocked' },
                );
                setTimeout(() => {
                    window.location.href = '/no-access?reason=subscription';
                }, 600);
            }
            return Promise.reject(markReported(error));
        }

        // 10040: EnsureBusiness refusing an account that has no company yet.
        // DefaultLayout normally sends such a user to the onboarding form
        // before any call is made; this catches the calls that slip out first
        // (the ones the sign-in screen fires as it leaves). No toast: nothing
        // went wrong, the user simply has a form to fill in.
        if (status === 409 && error.response?.data?.error?.code === 10040) {
            const onOnboarding = typeof window !== 'undefined' && window.location.pathname === '/onboarding/business';
            if (!businessRequiredHandled && !onOnboarding) {
                businessRequiredHandled = true;
                window.location.href = '/onboarding/business';
            }
            return Promise.reject(markReported(error));
        }

        // Authenticated but not allowed — components rarely handle 403 distinctly.
        if (status === 403 && !isDeviceLimit) {
            const message =
                error.response?.data?.message ||
                error.response?.data?.error?.message ||
                i18n.t('shellUi.noPermission');
            // Some refusals are not faults — the server simply says no, and the
            // user is being told who to ask. Those come marked as a notice, and
            // red would overstate them.
            if (error.response?.data?.severity === 'info') {
                toast.info(message, { toastId: 'forbidden', autoClose: 6000 });
            } else {
                toast.error(message, { toastId: 'forbidden' });
            }
            return Promise.reject(markReported(error));
        }

        // 4xx (validation, not-found) and 5xx stay with the caller, which shows
        // its own context-specific message. Just pass the error through.
        return Promise.reject(error);
    },
);

export default httpService;
