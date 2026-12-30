import React from 'react';

/**
 * A row's status as one badge, the same on every list (owner, 30 Dec 2026):
 * a dot, the word, a light tint of the tone and a thin ring -- the look the
 * Attendance Devices list set. Lists used to colour bare text each their own way.
 *
 *   <StatusBadge tone={active ? 'success' : 'neutral'}>{label}</StatusBadge>
 */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONES: Record<StatusTone, { badge: string; dot: string }> = {
  success: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300', dot: 'bg-emerald-500' },
  warning: { badge: 'bg-amber-50 text-amber-800 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300', dot: 'bg-amber-500' },
  danger: { badge: 'bg-rose-50 text-rose-700 ring-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300', dot: 'bg-rose-500' },
  info: { badge: 'bg-sky-50 text-sky-700 ring-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300', dot: 'bg-sky-500' },
  neutral: { badge: 'bg-slate-100 text-slate-600 ring-slate-400/40 dark:bg-slate-500/20 dark:text-slate-300', dot: 'bg-slate-400' },
};

const StatusBadge: React.FC<{ tone: StatusTone; children: React.ReactNode; title?: string }> = ({ tone, children, title }) => {
  const look = TONES[tone];
  return (
    <span title={title} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${look.badge}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${look.dot}`} />
      {children}
    </span>
  );
};

export default StatusBadge;
