import { formatAppDate } from '../../utils/utils-functions/appDate';
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import routes from '../../services/appRoutes';
import { hasPermission } from '../../utils/permissionChecker';
import { toLocalDigits } from '../../../i18n/mapper';

/**
 * One slim strip, where the subscription notice sits, once the calendar has
 * passed the open transaction date -- i.e. midnight came and the day was not
 * closed. Only on branches that switched it on (Branch -> Feature Controls).
 *
 * "Today" is the SERVER's date, not this computer's: settings carries the
 * server's clock, and the gap to this PC's clock is remembered when it arrives,
 * so a PC set to the wrong day still warns at the server's midnight.
 */

// trx_dt arrives as dd/mm/yyyy.
const dayOf = (text?: string): Date | null => {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text ?? '');
  return parts ? new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1])) : null;
};

const ddmmyyyy = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;

const DayCloseReminder = () => {
  const { t, i18n } = useTranslation('common');
  // Dates and the day count in the screen's digits (Bangla on a Bangla screen).
  const local = (text: string) => toLocalDigits(text, i18n.language);
  const settings = useSelector((state: any) => state.settings?.data);
  const [tick, setTick] = useState(() => Date.now());
  const [hiddenFor, setHiddenFor] = useState('');

  // How far this PC's clock is from the server's, taken when settings arrive.
  const skew = useMemo(
    () => (settings?.server_time ? Number(settings.server_time) - Date.now() : 0),
    [settings?.server_time],
  );

  // Midnight has to show up without a reload; so does coming back to the tab.
  useEffect(() => {
    const now = () => setTick(Date.now());
    const timer = setInterval(now, 60_000);
    window.addEventListener('focus', now);
    document.addEventListener('visibilitychange', now);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', now);
      document.removeEventListener('visibilitychange', now);
    };
  }, []);

  // The server's wall clock: its UTC instant shifted by its own offset, read as UTC.
  const server = new Date(tick + skew + Number(settings?.server_tz_offset ?? -new Date().getTimezoneOffset()) * 60_000);
  const today = new Date(server.getUTCFullYear(), server.getUTCMonth(), server.getUTCDate());
  const trx = dayOf(settings?.trx_dt);
  const behind = trx ? Math.round((today.getTime() - trx.getTime()) / 86_400_000) : 0;
  // Automatic day close moves trx_dt at midnight, so there is nothing to remind.
  const due = Boolean(settings?.day_close_reminder) && !settings?.day_close_auto && behind >= 1;

  // A Day Close in another tab or on another PC reaches settings through
  // useTrxDateSync (in the layout), which clears this strip.

  // Hidden by this user for today only; it comes back tomorrow.
  const hideKey = `day-close-reminder:${settings?.user?.id ?? ''}:${settings?.trx_dt ?? ''}`;
  const todayText = ddmmyyyy(today);

  let stored = '';
  try {
    stored = window.localStorage.getItem(hideKey) ?? '';
  } catch {
    stored = '';
  }

  if (!due || stored === todayText || hiddenFor === todayText) {
    return null;
  }

  const hide = () => {
    try {
      window.localStorage.setItem(hideKey, todayText);
    } catch {
      // private window: hidden until the page reloads
    }
    setHiddenFor(todayText);
  };

  const late = behind > 1;
  const canClose = hasPermission(settings?.permissions ?? [], 'dayclose.create');

  return (
    <div
      role="alert"
      className={`mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded border-l-4 px-3 py-1.5 text-sm ${
        late
          ? 'border-red-600 bg-red-50 text-red-900 dark:bg-red-900/25 dark:text-red-100'
          : 'border-orange-500 bg-orange-50 text-orange-900 dark:bg-orange-900/25 dark:text-orange-100'
      }`}
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${late ? 'bg-red-500' : 'bg-orange-500'}`}
        />
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${late ? 'bg-red-600' : 'bg-orange-500'}`} />
      </span>

      <span className="min-w-0 flex-1">
        {t('uiLabel.Transaction date')} <strong>{local(formatAppDate(settings?.trx_dt) || (settings?.trx_dt ?? ''))}</strong>, {t('uiLabel.today')}{' '}
        <strong>{local(formatAppDate(todayText) || todayText)}</strong> —{' '}
        <strong>
          {late
            ? t('uiLabel.You are {{count}} days behind', { count: local(String(behind)) as any })
            : t('uiLabel.You are 1 day behind')}
        </strong>
        {canClose ? null : <span className="opacity-80"> {t('uiLabel.Ask the manager to close the day.')}</span>}
      </span>

      {canClose ? (
        <Link to={routes.day_close} className="whitespace-nowrap font-semibold underline-offset-2 hover:underline">
          {t('uiLabel.Day Close')} →
        </Link>
      ) : null}

      <button
        type="button"
        onClick={hide}
        title={t('uiLabel.Hide for today')}
        aria-label={t('uiLabel.Hide for today')}
        className="rounded p-0.5 opacity-70 hover:bg-black/10 hover:opacity-100"
      >
        <FiX size={14} />
      </button>
    </div>
  );
};

export default DayCloseReminder;
