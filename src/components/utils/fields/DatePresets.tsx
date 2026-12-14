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

  const presets = datePresets(base, fyStart);

  return (
    <div className="mt-1 grid w-full grid-cols-2 gap-1.5 border-t border-[rgb(var(--c-border))] pt-2.5 dark:border-[rgb(var(--c-form-strokedark))]">
      {presets.map(({ label, from, to }, i) => (
        <button
          key={label}
          type="button"
          onClick={() => onPick(from, to)}
          // The last one (financial year) is the widest label, so it takes the full row.
          className={`${i === presets.length - 1 ? 'col-span-2' : ''} h-8 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-whiter))] px-2 text-sm font-medium text-gray-700 transition-colors hover:border-[rgb(var(--c-primary))] hover:bg-[rgb(var(--c-primary))] hover:text-white focus-visible:outline-2 focus-visible:outline-[rgb(var(--c-primary))] dark:border-[rgb(var(--c-form-strokedark))] dark:bg-[rgb(var(--c-form-input))] dark:text-[rgb(var(--c-gray-200))]`}
        >
          {t(`uiLabel.${label}`)}
        </button>
      ))}
    </div>
  );
};

export default DatePresets;
