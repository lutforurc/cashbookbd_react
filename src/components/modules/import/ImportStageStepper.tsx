import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiAnchor, FiCheck, FiCreditCard, FiEdit3, FiLayers, FiLock, FiShield } from 'react-icons/fi';
import { FaShip } from 'react-icons/fa6';
import { IMPORT_STATUSES, fmtDay } from './importConstants';

/**
 * The file's journey, Draft → Closed, as a stepper.
 *
 * Done stages are filled with a tick and joined by a lit line; the current one
 * carries the same glow as the app's active pill tab; the rest wait, dashed.
 * A date shows only under a stage the file has actually reached -- a stage it
 * reached once and has since been moved back from (Cleared, then back to
 * Arrived) no longer reads as done.
 */
const ICONS: Record<string, React.ReactNode> = {
  draft: <FiEdit3 />,
  lc_open: <FiCreditCard />,
  shipped: <FaShip />,
  arrived: <FiAnchor />,
  cleared: <FiShield />,
  posted: <FiLayers />,
  closed: <FiLock />,
};

type Props = { status: string; stageDates: Record<string, string> };

const ImportStageStepper = ({ status, stageDates }: Props) => {
  const { t } = useTranslation('common');
  const current = Math.max(0, IMPORT_STATUSES.indexOf(status as any));
  // A closed file has finished every step, its own included.
  const allDone = status === 'closed';

  return (
    <div className="overflow-x-auto rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-2 pb-3 pt-4">
      <ol className="grid min-w-[620px] grid-cols-7" aria-label={t('importFile.stages')}>
        {IMPORT_STATUSES.map((s, i) => {
          const state = allDone || i < current ? 'done' : i === current ? 'current' : 'todo';
          const lit = allDone || i <= current;
          const date = lit ? fmtDay(stageDates[s]) : '';

          const circle =
            state === 'done'
              ? 'bg-[rgb(var(--c-primary))] text-white shadow-sm'
              : state === 'current'
                ? 'h-10! w-10! -mt-0.5 bg-[rgb(var(--c-primary)/0.18)] text-[17px] text-[rgb(var(--c-primary))] ring-[3px] ring-[rgb(var(--c-primary))] shadow-[0_0_0_6px_rgb(var(--c-primary)/0.14),0_0_22px_rgb(var(--c-primary)/0.55)]'
                : 'border-2 border-dashed border-[rgb(var(--c-border-strong))] bg-[rgb(var(--c-surface))] text-[rgb(var(--c-text-muted))]';

          return (
            <li key={s} className="relative flex flex-col items-center px-1 text-center" aria-current={state === 'current' ? 'step' : undefined}>
              {/* The line from the previous stage's centre to this one's. */}
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute right-1/2 top-[18px] h-[3px] w-full -translate-y-1/2 rounded-full transition-colors ${
                    lit ? 'bg-[rgb(var(--c-primary))]' : 'bg-[rgb(var(--c-border))]'
                  }`}
                />
              )}
              <span className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-[15px] transition-all ${circle}`}>
                {/* A slow, soft pulse behind the current stage only. */}
                {state === 'current' && (
                  <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-[rgb(var(--c-primary)/0.22)] [animation-duration:2.2s]" />
                )}
                {state === 'done' ? <FiCheck className="text-base" strokeWidth={3} /> : ICONS[s]}
              </span>
              <span
                className={`mt-2 text-[13px] leading-tight ${
                  state === 'current'
                    ? 'font-semibold text-[rgb(var(--c-primary))]'
                    : state === 'done'
                      ? 'font-medium text-[rgb(var(--c-text))]'
                      : 'text-[rgb(var(--c-text-muted))]'
                }`}
              >
                {t(`importFile.status.${s}`)}
              </span>
              <span className="mt-0.5 min-h-[16px] text-[11px] tabular-nums text-[rgb(var(--c-text-muted))]">{date}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default ImportStageStepper;
