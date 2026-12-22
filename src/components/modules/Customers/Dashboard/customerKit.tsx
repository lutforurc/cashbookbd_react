import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle, FiCheckCircle, FiClock, FiInbox, FiLayers } from 'react-icons/fi';

/** Pieces the customer portal's tabs share. */

const COUNT_TONES = {
  total: 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300',
  paid: 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
  due: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  overdue: 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300',
};

/** How many installments there are, and where they stand. */
export const InstallmentCounts = (counts: { total: number; paid: number; due: number; overdue: number }) => {
  const { t } = useTranslation();
  const tiles = [
    { id: 'total', label: t('uiLabel.Total'), icon: <FiLayers /> },
    { id: 'paid', label: t('uiLabel.Paid'), icon: <FiCheckCircle /> },
    { id: 'due', label: t('uiLabel.Due'), icon: <FiClock /> },
    { id: 'overdue', label: t('uiLabel.Overdue'), icon: <FiAlertTriangle /> },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.id} className={`flex items-center justify-between gap-2 border-l-4 p-3 ${COUNT_TONES[tile.id]}`}>
          <span className="flex items-center gap-2 text-sm font-medium">
            {tile.icon}
            {tile.label}
          </span>
          <span className="text-2xl font-bold">{counts[tile.id] ?? 0}</span>
        </div>
      ))}
    </div>
  );
};

/** One table row as a phone shows it: what it is on the left, the money on the right. */
export const PhoneRow = ({
  title,
  detail,
  amount,
  note,
}: {
  title: React.ReactNode;
  detail?: React.ReactNode;
  amount: React.ReactNode;
  note?: React.ReactNode;
}) => (
  <li className="flex items-start justify-between gap-3 border-b border-[rgb(var(--c-border))] py-3 last:border-0">
    <div className="min-w-0">
      <div className="break-words font-medium text-[rgb(var(--c-text))]">{title}</div>
      {detail ? <div className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{detail}</div> : null}
    </div>
    <div className="shrink-0 text-right">
      <div className="font-semibold text-[rgb(var(--c-text))]">{amount}</div>
      {note ? <div className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{note}</div> : null}
    </div>
  </li>
);

/** What a list says when it has nothing in it. */
export const EmptyNote = ({ text, hint }: { text: React.ReactNode; hint?: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
    <FiInbox className="mb-1 h-8 w-8 text-primary/60 dark:text-blue-400/70" />
    <p className="font-medium text-[rgb(var(--c-text))]">{text}</p>
    {hint ? <p className="text-sm text-[rgb(var(--c-text-muted))]">{hint}</p> : null}
  </div>
);
