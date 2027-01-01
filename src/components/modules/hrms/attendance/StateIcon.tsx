import React from 'react';
import { FiCalendar, FiCheckCircle, FiClock, FiLogOut, FiSave, FiSun, FiUmbrella, FiXCircle } from 'react-icons/fi';
import { TbCircleHalf2, TbHourglass } from 'react-icons/tb';
import { useTooltip } from '../../../utils/others/useTooltip';

// Attendance status / approval as an icon. Shared by the Daily report and the Register.
const STATE_ICONS: Record<string, { Icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  present: { Icon: FiCheckCircle, tone: 'text-emerald-600 dark:text-emerald-400' },
  approved: { Icon: FiCheckCircle, tone: 'text-emerald-600 dark:text-emerald-400' },
  late: { Icon: FiClock, tone: 'text-amber-600 dark:text-amber-400' },
  early_out: { Icon: FiLogOut, tone: 'text-orange-600 dark:text-orange-400' },
  half_day: { Icon: TbCircleHalf2, tone: 'text-fuchsia-600 dark:text-fuchsia-400' },
  absent: { Icon: FiXCircle, tone: 'text-rose-600 dark:text-rose-400' },
  rejected: { Icon: FiXCircle, tone: 'text-rose-600 dark:text-rose-400' },
  leave: { Icon: FiUmbrella, tone: 'text-violet-600 dark:text-violet-400' },
  holiday: { Icon: FiSun, tone: 'text-yellow-600 dark:text-yellow-400' },
  weekly_holiday: { Icon: FiCalendar, tone: 'text-slate-500 dark:text-slate-400' },
  pending: { Icon: TbHourglass, tone: 'text-amber-500 dark:text-amber-300' },
  // A Register row edited but not saved yet.
  'pending save': { Icon: FiSave, tone: 'text-sky-600 dark:text-sky-400' },
};

/** The word is shown in the app's own bubble (useTooltip), not the browser's `title=`. Unknown values fall back to the word. */
const StateIcon = ({ value, label }: { value?: string; label: string }) => {
  const entry = STATE_ICONS[String(value || '')];
  const { anchorProps, tooltip } = useTooltip<HTMLSpanElement>(entry ? label : null);
  if (!entry) return <span>{label || '-'}</span>;
  const { Icon, tone } = entry;
  return (
    <>
      <span {...anchorProps} tabIndex={0} aria-label={label} role="img" className="inline-flex align-middle">
        <Icon className={`text-xl ${tone}`} />
      </span>
      {tooltip}
    </>
  );
};

export default StateIcon;
