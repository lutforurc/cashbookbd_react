import { formatAppDate } from '../utils-functions/appDate';
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { toLocalDigits } from '../../../i18n/mapper';
import httpService from '../../services/httpService';
import { API_APP_TRX_DATE_URL } from '../../services/apiRoutes';
import { getSettings } from '../../modules/settings/settingsSlice';

const POLL_MS = 2 * 60_000;
const MIN_GAP_MS = 10_000;
/** How long a reload started by this hook may take and still be announced. */
const ANNOUNCE_MS = 30_000;

/**
 * Keeps every open tab on the branch's current transaction date.
 *
 * - Another tab of this browser did Day Close / Jump Date: it writes
 *   `settings_updated` to localStorage, and the storage event reloads settings
 *   here at once.
 * - Another browser or PC did it: no event reaches this one, so while the tab
 *   is on screen it asks the server for the date (a tiny call) every two
 *   minutes and whenever the tab comes back into view. Only a different date
 *   or branch reloads the full settings.
 *
 * A date moved that way is announced with a small notice, so someone halfway
 * through a voucher knows the day changed under them. The tab that did the Day
 * Close itself shows its own message and gets no second one.
 *
 * Mounted once, in the layout. Screens follow the new date through
 * `useOnTrxDateChange`.
 */
export const useTrxDateSync = () => {
  const dispatch = useDispatch();
  const data = useSelector((state: any) => state.settings?.data);
  const current = useRef({ trx: data?.trx_dt, branch: data?.user?.branch_id });
  current.current = { trx: data?.trx_dt, branch: data?.user?.branch_id };
  const ready = Boolean(data?.trx_dt);
  const { t, i18n } = useTranslation('common');

  // Set just before a reload this hook starts; the date change it brings is
  // announced. Reloads started anywhere else (this tab's own Day Close) are not.
  const announceUntil = useRef(0);
  const reload = () => {
    announceUntil.current = Date.now() + ANNOUNCE_MS;
    return dispatch(getSettings(undefined) as any);
  };

  const seen = useRef({ trx: data?.trx_dt, branch: data?.user?.branch_id });
  useEffect(() => {
    const before = seen.current;
    seen.current = { trx: data?.trx_dt, branch: data?.user?.branch_id };
    if (!before.trx || !data?.trx_dt || before.trx === data.trx_dt) return;
    if (String(before.branch) !== String(data?.user?.branch_id)) return; // a branch switch, not a new day
    if (Date.now() > announceUntil.current) return;
    announceUntil.current = 0;
    toast.info(t('uiLabel.Transaction date changed to {{date}}.', { date: toLocalDigits(formatAppDate(data.trx_dt) || data.trx_dt, i18n.language) }), {
      toastId: 'trx-date-changed',
    });
  }, [data?.trx_dt, data?.user?.branch_id]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'settings_updated') reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [dispatch]);

  useEffect(() => {
    if (!ready) return undefined;

    let lastCheck = Date.now();
    let busy = false;

    const check = async () => {
      if (busy || document.hidden || !navigator.onLine || Date.now() - lastCheck < MIN_GAP_MS) return;
      busy = true;
      lastCheck = Date.now();
      try {
        const res = await httpService.get(API_APP_TRX_DATE_URL);
        const fresh = res?.data?.data?.data;
        if (!fresh?.trx_dt) return;
        const moved =
          fresh.trx_dt !== current.current.trx ||
          (fresh.branch_id != null && current.current.branch != null && String(fresh.branch_id) !== String(current.current.branch));
        if (moved) {
          await reload();
          // Tell this browser's other tabs too, without waiting for their poll.
          try {
            localStorage.setItem('settings_updated', Date.now().toString());
          } catch {
            // storage unavailable: those tabs will catch up on their own poll
          }
        }
      } catch {
        // offline or logged out: try again next time
      } finally {
        busy = false;
      }
    };

    const timer = setInterval(check, POLL_MS);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [ready, dispatch]);
};

/**
 * Runs `onMove(previous, next)` when the branch's transaction date changes
 * while this screen is open (Day Close here, in another tab or on another PC).
 * Not on the first load. A screen uses it to move a date field that still shows
 * the old date; a date the user picked, or a saved record being edited, stays.
 */
export const useOnTrxDateChange = (onMove: (previous: string, next: string) => void) => {
  const trxDt: string | undefined = useSelector((state: any) => state.settings?.data?.trx_dt);
  const previous = useRef(trxDt);
  const handler = useRef(onMove);
  handler.current = onMove;

  useEffect(() => {
    const before = previous.current;
    previous.current = trxDt;
    if (before && trxDt && before !== trxDt) handler.current(before, trxDt);
  }, [trxDt]);
};
