import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import httpService from '../../services/httpService';
import { API_APP_TRX_DATE_URL } from '../../services/apiRoutes';
import { getSettings } from '../../modules/settings/settingsSlice';

const POLL_MS = 2 * 60_000;
const MIN_GAP_MS = 10_000;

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
 * Mounted once, in the layout. Screens follow the new date through
 * `useOnTrxDateChange`.
 */
export const useTrxDateSync = () => {
  const dispatch = useDispatch();
  const data = useSelector((state: any) => state.settings?.data);
  const current = useRef({ trx: data?.trx_dt, branch: data?.user?.branch_id });
  current.current = { trx: data?.trx_dt, branch: data?.user?.branch_id };
  const ready = Boolean(data?.trx_dt);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'settings_updated') dispatch(getSettings(undefined) as any);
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
          await dispatch(getSettings(undefined) as any);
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
