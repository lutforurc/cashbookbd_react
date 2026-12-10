import React from 'react';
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
  inlineClassName = 'grid grid-cols-1 items-end gap-3 md:grid-cols-3 xl:grid-cols-4 min-[1881px]:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]',
}: FilterMenuShellProps) => {
  if (!enabled) {
    // The fields join the caller's wrapping row as flex items of their own
    // (`contents`), as on Ledger, so the toolbar after them sits beside the
    // last field wherever the row has room. This used to be one box held at
    // full width from 768 to 1880px, which sent the toolbar to a line of its
    // own however much room the line above had. `inlineClassName` is kept so
    // callers still compile; the shared row now decides the layout.
    void inlineClassName;
    return (
      <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">{children}</div>
    );
  }

  return (
    <>
      <div className="relative shrink-0" ref={containerRef}>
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
            className={`absolute left-0 top-full z-1000 mt-2 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-2xl ${menuWidthClassName}`}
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
