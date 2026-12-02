import React from 'react';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../utils-functions/appDate';

/**
 * "Who created this" for a voucher, in one place.
 *
 * The API already carries the author on a voucher (`user.name`) beside its
 * `created_at`, and the print sheets have always drawn it as the signature. The
 * on-screen reports are what this is for: the same fact, in the same two shapes,
 * everywhere -- a short line under a row in a list, and a small block in a
 * detail view whose vouchers show fewer columns.
 *
 * Nothing is guessed from a shape-specific field: which row calls it resolves
 * `created_by_name` / `user.name` / ... itself through `createdByOf`, so a
 * screen that names its field differently does not need its own copy.
 */

type Props = {
  createdBy?: string | null;
  createdAt?: string | null;
  updatedBy?: string | null;
  updatedAt?: string | null;
  approvedBy?: string | null;
  /** List line (default) or the wider detail block. */
  variant?: 'inline' | 'footer';
  className?: string;
};

/**
 * The author's name from whichever of the report shapes the row came in.
 *
 * Ordered so an explicit `created_by_name` wins over a relation object, because
 * a list endpoint that flattens the name does so for exactly this.
 */
export const createdByOf = (row: any): string =>
  row?.created_by_name ??
  row?.created_by?.name ??
  row?.user?.name ??
  row?.createdBy?.name ??
  row?.entry_by_name ??
  row?.entry_by?.name ??
  '';

/** The creation time from whichever field the row carries. */
export const createdAtOf = (row: any): string =>
  row?.created_at ?? row?.createdAt ?? row?.entry_at ?? '';

const formatWhen = (value?: string | null): string => {
  if (!value) return '';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format(`${appDayjsFormat()} hh:mm A`) : String(value);
};

const VoucherAudit: React.FC<Props> = ({
  createdBy,
  createdAt,
  updatedBy,
  updatedAt,
  approvedBy,
  variant = 'inline',
  className = '',
}) => {
  const by = String(createdBy ?? '').trim();
  const when = formatWhen(createdAt);
  const updatedByText = String(updatedBy ?? '').trim();
  const updatedWhen = formatWhen(updatedAt);
  const approvedByText = String(approvedBy ?? '').trim();

  if (variant === 'footer') {
    if (!by && !when && !updatedByText && !updatedWhen && !approvedByText) return null;

    return (
      <div className={`space-y-0.5 text-xs text-slate-500 dark:text-slate-400 ${className}`}>
        {(by || when) && (
          <div>
            <span className="font-medium">Created:</span> {by || '-'}
            {when ? <span> · {when}</span> : null}
          </div>
        )}
        {(updatedByText || updatedWhen) && (
          <div>
            <span className="font-medium">Updated:</span> {updatedByText || '-'}
            {updatedWhen ? <span> · {updatedWhen}</span> : null}
          </div>
        )}
        {approvedByText && (
          <div>
            <span className="font-medium">Approved:</span> {approvedByText}
          </div>
        )}
      </div>
    );
  }

  if (!by && !when) return null;

  return (
    <div className={`text-[11px] leading-tight text-slate-500 dark:text-slate-400 ${className}`}>
      {by ? <span>by {by}</span> : null}
      {by && when ? <span> · </span> : null}
      {when ? <span>{when}</span> : null}
    </div>
  );
};

export default VoucherAudit;
