import { FiCheckCircle, FiMinusCircle } from 'react-icons/fi';

/**
 * Active / inactive as an icon, for a narrow Status column (owner, 1 Jan 2027).
 * The word is the tooltip and what a screen reader says.
 */
const StatusIcon = ({ on, label }: { on: boolean; label: string }) => (
  <span title={label} aria-label={label} role="img" className="inline-flex align-middle">
    {on ? (
      <FiCheckCircle className="text-lg text-emerald-600 dark:text-emerald-400" />
    ) : (
      <FiMinusCircle className="text-lg text-slate-400 dark:text-slate-500" />
    )}
  </span>
);

export default StatusIcon;
