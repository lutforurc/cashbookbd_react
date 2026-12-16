import React, { useEffect, useRef, useState } from 'react';
import { FiFilter } from 'react-icons/fi';
import { Button } from '../../../pages/UiElements/CustomButtons';

interface FilterMenuShellProps {
  enabled: boolean;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  summaryText?: string;
  menuWidthClassName?: string;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  inlineClassName?: string;
}

const FilterMenuShell = ({
  enabled,
  isOpen,
  onToggle,
  children,
  summaryText = 'Use the filter',
  menuWidthClassName = 'w-[min(92vw,320px)]',
  containerRef,
  inlineClassName = '',
}: FilterMenuShellProps) => {
  const localRef = useRef<HTMLDivElement | null>(null);
  const shell = containerRef ?? localRef;
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties | null>(null);

  // The panel used to hang from the button's left edge, which put its right
  // half past the screen whenever the filter row had already used the width
  // (a phone, or a tablet with the search box beside it). Measured instead:
  // fixed to the viewport, kept inside both edges, and capped in height so a
  // long filter list scrolls rather than running off the bottom.
  useEffect(() => {
    if (!enabled || !isOpen) {
      setPanelStyle(null);
      return undefined;
    }

    const place = () => {
      const rect = shell.current?.getBoundingClientRect();
      if (!rect) return;

      const width = Math.min(window.innerWidth * 0.92, 320);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const top = rect.bottom + 8;
      const maxHeight = Math.max(160, window.innerHeight - top - 16);

      setPanelStyle({
        position: 'fixed',
        left,
        top,
        width,
        maxHeight,
        overflowY: 'auto',
      });
    };

    place();
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);

    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
    };
  }, [enabled, isOpen, shell]);

  if (!enabled) {
    // The fields join the caller's wrapping row as flex items of their own
    // (`contents`), as on Ledger, so the toolbar after them sits beside the
    // last field wherever the row has room. This used to be one box held at
    // full width from 768 to 1880px, which sent the toolbar to a line of its
    // own however much room the line above had. `inlineClassName` is kept so
    // callers still compile; the shared row now decides the layout.
    // A caller that passes `inlineClassName` gets its own grid instead (the
    // filter rows that need a purpose-built arrangement); with none, the fields
    // join the caller's wrapping row as flex items of their own.
    return (
      <div
        className={
          inlineClassName ||
          'contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1'
        }
      >{children}</div>
    );
  }

  return (
    <>
      <div className="relative shrink-0" ref={shell}>
        <Button
          type="button"
          onClick={onToggle}
          className={`inline-flex w-10 items-center justify-center rounded border text-sm transition ${
 isOpen
 ?'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300':'border-blue-500 bg-[rgb(var(--c-surface))] text-blue-600 hover:bg-blue-50 dark:border-blue-400 dark:text-blue-300 dark:hover:bg-slate-700'}`}
          title="Open filters"
          aria-label="Open filters"
        >
          <FiFilter size={16} />
        </Button>

        {isOpen && (
          <div
            className={`z-1000 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-2xl ${panelStyle ? 'fixed' : 'absolute left-0 top-full mt-2'} ${menuWidthClassName}`}
            style={panelStyle ?? undefined}
          >
            <div className="space-y-3">{children}</div>
          </div>
        )}
      </div>

      <div className="hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300">
        {summaryText}
      </div>
    </>
  );
};

export default FilterMenuShell;
