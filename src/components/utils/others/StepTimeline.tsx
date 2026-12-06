import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheck } from 'react-icons/fi';
import { TAB_ACTIVE } from './RouteTabs';

/**
 * A wizard's steps as one card: how far along up top, then the steps threaded
 * on a line -- solid behind you, the open one lit like a tab, dotted ahead.
 *
 * Every colour is a theme token (blue-N, --c-surface, --c-border), so Light,
 * Dark and Modern each paint it their own way with nothing said here: Modern
 * turns the blue into its navy by itself.
 *
 * ⚠️ THE LIT PILL IS ONE ELEMENT THAT SLIDES, not a state each row wears. Worn
 * by the row it went out on one step and came on at another -- a jump (owner,
 * 4 Dec 2026). For the slide to have somewhere steady to land, every row is
 * the same height: nothing but the pill moves.
 *
 * Like StepRail, the steps are plain <button>s -- the shared Button would hand
 * them the height of a text box.
 */

type StepState = 'active' | 'completed' | 'todo';

const ROW: Record<StepState, string> = {
  active: 'font-semibold text-blue-600 dark:text-blue-300',
  completed: 'text-slate-700 hover:bg-slate-500/10 dark:text-slate-200',
  todo: 'text-slate-400 hover:bg-slate-500/10 hover:text-blue-600 dark:hover:text-blue-300',
};

const DISC: Record<StepState, string> = {
  active:
    'scale-110 bg-linear-to-br from-blue-400 to-blue-600 text-white ring-4 ring-blue-500/20 ' +
    'shadow-[0_0_12px_rgb(var(--c-blue-500)/0.65)]',
  // Behind you: the same blue as the lit step, turned down. It was green, and
  // green beside the blue glow was two colours arguing (owner, 4 Dec 2026).
  completed: 'bg-blue-500/15 text-blue-600 ring-1 ring-inset ring-blue-500/45 dark:text-blue-300',
  todo: 'border-[1.5px] border-dashed border-slate-300 text-slate-400 dark:border-slate-600',
};

interface StepTimelineProps {
  /** What the wizard is, written over the steps. */
  title: string;
  /** The step names, in order. */
  steps: string[];
  /** Which one the wizard is showing, counted from zero. */
  current: number;
  /** Called with the index of the step that was clicked. */
  onSelect: (index: number) => void;
}

const RING = 2 * Math.PI * 19;

type Box = { top: number; left: number; width: number; height: number };

const StepTimeline: React.FC<StepTimelineProps> = ({ title, steps, current, onSelect }) => {
  const { t } = useTranslation('common');
  const share = steps.length ? current / steps.length : 0;

  const list = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  // Where the lit pill sits: the open row's own box, measured, so the pill is
  // right in the column and in the phone's sideways strip alike.
  const [lit, setLit] = useState<Box | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const row = rows.current[current];
      if (row) setLit({ top: row.offsetTop, left: row.offsetLeft, width: row.offsetWidth, height: row.offsetHeight });
    };

    place();

    // The strip becomes a column at md, and a row's box with it.
    const watch = new ResizeObserver(place);
    if (list.current) watch.observe(list.current);

    return () => watch.disconnect();
  }, [current, steps.length]);

  return (
    <nav
      aria-label={title}
      className="relative overflow-hidden rounded-2xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 shadow-sm md:sticky md:top-24 md:flex md:max-h-[calc(100vh-7rem)] md:flex-col md:self-start"
    >
      {/* The light the lit step throws, caught in the corner. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(rgb(var(--c-blue-500)/0.18),transparent_70%)]"
      />

      <div className="relative mb-2 flex items-center gap-3 border-b border-[rgb(var(--c-border))] px-2 pb-3 pt-1">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold leading-tight text-[rgb(var(--c-text))]">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {t('stepTimeline.done', { done: current, total: steps.length })}
          </p>
        </div>
        <div className="relative h-[46px] w-[46px] shrink-0">
          <svg width="46" height="46" className="-rotate-90">
            <defs>
              <linearGradient id="step-timeline-ring">
                <stop stopColor="rgb(var(--c-blue-400))" />
                <stop offset="1" stopColor="rgb(var(--c-blue-600))" />
              </linearGradient>
            </defs>
            <circle cx="23" cy="23" r="19" fill="none" strokeWidth="4.5" stroke="rgb(var(--c-border))" />
            {/* Nothing behind you yet: a round cap would still draw a dot. */}
            {share > 0 ? (
              <circle
                cx="23"
                cy="23"
                r="19"
                fill="none"
                strokeWidth="4.5"
                strokeLinecap="round"
                stroke="url(#step-timeline-ring)"
                strokeDasharray={`${RING * share} ${RING}`}
                className="transition-all duration-500"
              />
            ) : null}
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-[rgb(var(--c-text))]">
            {Math.round(share * 100)}%
          </span>
        </div>
      </div>

      {/* A strip that scrolls sideways on a phone; the threaded column from md up. */}
      <div
        ref={list}
        className="relative flex gap-1 overflow-x-auto px-1 pb-2 pt-1 md:min-h-0 md:flex-col md:gap-0.5 md:overflow-y-auto md:overflow-x-visible md:px-0.5"
      >
        {/* The tab pill's own lit state, so the open step and the open tab are
            one idea. Drawn once it has been measured: it arrives in place, and
            only slides from then on. */}
        {lit ? (
          <span
            aria-hidden
            style={lit}
            className={`pointer-events-none absolute rounded-full border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${TAB_ACTIVE}`}
          />
        ) : null}

        {steps.map((step, index) => {
          const state: StepState = index === current ? 'active' : index < current ? 'completed' : 'todo';

          return (
            <button
              key={step}
              ref={(el) => {
                rows.current[index] = el;
              }}
              type="button"
              onClick={() => onSelect(index)}
              aria-current={state === 'active' ? 'step' : undefined}
              className={`relative flex h-10 shrink-0 items-center gap-3 rounded-full pl-2 pr-4 text-left text-sm font-medium outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-blue-500/60 ${ROW[state]}`}
            >
              <span
                className={`relative z-10 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-all duration-300 ${DISC[state]}`}
              >
                {state === 'completed' ? <FiCheck strokeWidth={3.2} /> : index + 1}
              </span>
              <span className="min-w-0 truncate leading-tight">
                {step}
                {state === 'active' ? (
                  <small className="hidden animate-fade-in-up text-[10.5px] font-medium opacity-75 md:block">
                    {t('stepTimeline.stepOf', { n: index + 1, total: steps.length })}
                  </small>
                ) : null}
              </span>

              {/* The thread to the next step. None under the lit one: its glow is there. */}
              {state !== 'active' && index < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={`absolute left-[20px] top-[calc(50%+14px)] hidden md:block ${index === current - 1 ? 'h-[calc(50%-12px)]' : 'h-[calc(100%-26px)]'} ${
                    state === 'completed'
                      ? 'w-0.5 rounded-full bg-blue-500/45'
                      : 'w-0 border-l-2 border-dotted border-slate-300 dark:border-slate-600'
                  }`}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default StepTimeline;
