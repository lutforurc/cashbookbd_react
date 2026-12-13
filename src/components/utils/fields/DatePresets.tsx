import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { datePresets } from '../utils-functions/datePresets';

/** The preset buttons shown inside a report's Start Date calendar. */
const DatePresets = ({ onPick }: { onPick: (from: Date, to: Date) => void }) => {
  const { t } = useTranslation();
  const trx = useSelector((state: any) => state.settings?.data?.trx_dt);
  const fyStart = useSelector((state: any) => Number(state.settings?.data?.company?.fy_start_month) || 7);

  // The business date, dd/mm/yyyy or yyyy-mm-dd; today only if it has not arrived.
  const parts = String(trx || '').slice(0, 10).split(/[/-]/).map(Number);
  const [year, month, day] = parts[0] > 31 ? parts : [...parts].reverse();
  const base = year && month && day ? new Date(year, month - 1, day) : new Date(new Date().setHours(0, 0, 0, 0));

  return (
    <div className="flex w-60 flex-wrap justify-center gap-1 p-2">
      {datePresets(base, fyStart).map(({ label, from, to }) => (
        <button
          key={label}
          type="button"
          onClick={() => onPick(from, to)}
          className="rounded border border-[rgb(var(--c-border))] px-2 py-1 text-xs hover:border-blue-500 hover:text-blue-500"
        >
          {t(`uiLabel.${label}`)}
        </button>
      ))}
    </div>
  );
};

export default DatePresets;
