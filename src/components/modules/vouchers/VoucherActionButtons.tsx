import React, { useEffect, useRef, useState } from 'react';
import {
  FiCheckCircle,
  FiEdit,
  FiLock,
  FiLogIn,
  FiPrinter,
  FiTruck,
  FiXCircle,
} from 'react-icons/fi';
import { useSelector } from 'react-redux';
import { booksLockedUntil, inClosedYear, lockedUntilLabel } from '../../utils/userFeatureSettings';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { RowActions, RowMenuItem } from '../../utils/fields/RowActions';
import useTooltip from '../../utils/others/useTooltip';
import { useTranslation } from 'react-i18next';

/**
 * The app's own tooltip, put round one button.
 *
 * ⚠️ A COMPONENT RATHER THAN A HOOK CALL PER BUTTON, and it has to be: the
 * buttons below are rendered conditionally, and a hook called inside a
 * conditional runs in a different order from one render to the next -- the one
 * thing hooks may not do. Each button gets its own small component instead, so
 * the hook inside it is unconditional.
 *
 * The browser's own title= is not left in place beside it: two bubbles would
 * open over each other about half a second apart, one styled like the app and
 * one not.
 */
const Hint = ({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) => {
  const { anchorProps, tooltip } = useTooltip<HTMLSpanElement>(label);

  return (
    <>
      <span {...anchorProps} className="inline-flex">
        {children}
      </span>
      {tooltip}
    </>
  );
};

interface VoucherActionButtonsProps {
  row: any;
  voucherId: number;
  isApproved: boolean;
  approvingId?: number | null;
  removingApprovalId?: number | null;
  canShowApproveAction?: boolean;
  canShowRemoveApprovalAction?: boolean;
  canShowEditAction?: boolean;
  canShowPrintAction?: boolean;
  /**
   * A second paper off the same voucher -- the delivery challan. Off unless a
   * screen asks for it, so the four other ledgers that share these buttons keep
   * the row of icons they have.
   */
  canShowChallanAction?: boolean;
  /**
   * Whether this user may edit vouchers at all. Callers hide the edit button on
   * approved rows, which leaves an empty cell that reads like "nothing to do
   * here". With this on, such a row shows a lock instead: editing is blocked by
   * the approval, not missing. Someone with no edit rights sees nothing extra.
   */
  canEditVoucher?: boolean;
  onApprove?: (row: any) => void;
  onRemoveApproval?: (row: any) => void;
  onEdit?: (row: any) => void;
  onPrint?: (row: any) => void;
  onChallan?: (row: any) => void;
  stopPropagation?: boolean;
  printTitle?: string;
  editTitle?: string;
  challanTitle?: string;
  /** Show a compact confirm right beside the button instead of a centered modal. */
  confirmInline?: boolean;
  /** One ⋯ button that opens the actions as a named list, so the column stays narrow. */
  asMenu?: boolean;
}

const VoucherActionButtons = ({
  row,
  voucherId,
  isApproved,
  approvingId = null,
  removingApprovalId = null,
  canShowApproveAction = false,
  canShowRemoveApprovalAction = false,
  canShowEditAction = false,
  canShowPrintAction = false,
  canShowChallanAction = false,
  canEditVoucher = false,
  onApprove,
  onRemoveApproval,
  onEdit,
  onPrint,
  onChallan,
  stopPropagation = false,
  printTitle,
  editTitle,
  challanTitle,
  confirmInline = false,
  asMenu = false,
}: VoucherActionButtonsProps) => {
  const { t } = useTranslation('common');
  const printHint = printTitle ?? t('trxUi.printVoucher');
  const editHint = editTitle ?? t('trxUi.editVoucher');
  const challanHint = challanTitle ?? t('trxUi.printDeliveryChallan');

  /**
   * ⚠️ A CLOSED YEAR'S ROW SHOWS A LOCK, NOT A PENCIL (§42). The server refuses
   * an edit, a delete or an un-approval on a voucher dated inside a closed
   * year, with a sentence; this says the same thing before the click, so the
   * row reads as "locked by the closing" rather than "nothing to do here".
   * The date comes from the row in whatever shape the ledger carries it.
   */
  const currentBranch = useSelector((state: any) => state.branchList?.currentBranch);
  const lockedUntil = booksLockedUntil(currentBranch);
  const closedYear = inClosedYear(row?.vr_date, lockedUntil);

  const [pending, setPending] = useState<null | 'approve' | 'remove'>(null);
  // `fixed` position so the confirm escapes the table cell's overflow:hidden.
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const yesRef = useRef<HTMLButtonElement>(null);

  // Focus the "Yes" button when the confirm opens, so Enter executes it.
  useEffect(() => {
    if (pending && pos) {
      yesRef.current?.focus();
    }
  }, [pending, pos]);

  if (!row?.vr_no) {
    return null;
  }

  const withEventGuard = (
    callback?: (row: any) => void,
    guard?: () => boolean,
  ) => (event: React.MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (guard && !guard()) {
      return;
    }

    callback?.(row);
  };

  const openConfirm = (type: 'approve' | 'remove') => (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (stopPropagation) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (type === 'approve' && (isApproved || approvingId === voucherId)) return;
    if (type === 'remove' && removingApprovalId === voucherId) return;

    const rect = event.currentTarget.getBoundingClientRect();
    setPos({ top: rect.bottom + 10, left: rect.left + rect.width / 2 });
    setPending(type);
  };

  const closeConfirm = () => {
    setPending(null);
    setPos(null);
  };

  const confirmAction = () => {
    if (pending === 'approve') {
      onApprove?.(row);
    } else if (pending === 'remove') {
      onRemoveApproval?.(row);
    }
    closeConfirm();
  };

  const approvedByRaw = String(
    row?.approved_user?.name ??
    row?.approved_by_name ??
    row?.approved_by ??
    '',
  ).trim();

  /**
   * ⚠️ A BARE NUMBER IS NOT A NAME. Some endpoints resolve the approver before
   * sending -- the sales and purchase ledgers put the name in approved_by --
   * and others send the column as it stands, which is the user's id. "Approved
   * by 5" tells a reader less than "Approved" does, so an all-digit value is
   * dropped rather than printed.
   */
  const approvedByName = /^\d+$/.test(approvedByRaw) ? '' : approvedByRaw;

  /**
   * Who approved it, in one phrase.
   *
   * The tick, the cross and the lock all report the same fact and each used to
   * word it for itself -- the cross did not name the approver at all, which is
   * the icon an approved row actually shows. One phrase, so a row cannot answer
   * the same question three ways.
   */
  const approvedBy = approvedByName ? t('trxUi.approvedBy', { name: approvedByName }) : t('uiLabel.Approved');

  // The lock already says "approved", so the approve button's green tick would
  // be a second badge for the same fact. Drop it and keep the row to two icons.
  const showApprovedLock = canEditVoucher && isApproved && !canShowEditAction && !closedYear;

  // Only where somebody could otherwise have acted: a viewer with no rights
  // sees the row exactly as before.
  const showClosedYearLock = closedYear
    && (canEditVoucher || canShowEditAction || canShowRemoveApprovalAction);

  const approveClick = confirmInline
    ? openConfirm('approve')
    : withEventGuard(onApprove, () => !isApproved && approvingId !== voucherId);
  const removeClick = confirmInline
    ? openConfirm('remove')
    : withEventGuard(onRemoveApproval, () => removingApprovalId !== voucherId);

  // The ⋯ list's lines. The locks are not among them: they say what state the
  // row is in, so they stay in the cell beside the ⋯.
  const menu = (
    <RowActions>
      {canShowApproveAction && !showApprovedLock ? (
        <RowMenuItem
          icon={isApproved ? FiCheckCircle : FiLogIn}
          tone={isApproved ? 'success' : 'danger'}
          label={isApproved ? approvedBy : t('uiLabel.Approve')}
          disabled={isApproved || approvingId === voucherId}
          onClick={approveClick}
        />
      ) : null}
      {canShowPrintAction ? (
        <RowMenuItem icon={FiPrinter} tone="primary" label={t('uiLabel.Print')} onClick={withEventGuard(onPrint)} />
      ) : null}
      {canShowChallanAction ? (
        <RowMenuItem icon={FiTruck} tone="success" label={challanHint} onClick={withEventGuard(onChallan)} />
      ) : null}
      {canShowEditAction && !closedYear ? (
        <RowMenuItem icon={FiEdit} tone="primary" label={t('uiLabel.Edit')} onClick={withEventGuard(onEdit)} />
      ) : null}
      {canShowRemoveApprovalAction && !closedYear ? (
        <RowMenuItem
          icon={FiXCircle}
          tone="warning"
          label={t('uiLabel.Remove Approval')}
          title={approvedBy}
          disabled={removingApprovalId === voucherId}
          onClick={removeClick}
        />
      ) : null}
    </RowActions>
  );

  return (
    <div className={`flex items-center justify-center ${asMenu ? 'gap-1' : 'gap-2'}`}>
      {asMenu ? menu : null}

      {!asMenu && canShowApproveAction && !showApprovedLock ? (
        <Hint label={isApproved ? approvedBy : t('uiLabel.Approve voucher')}>
          <Button
            type="button"
            onClick={approveClick}
            className={`cursor-pointer ${isApproved ? 'cursor-default' : ''}`}
            disabled={isApproved || approvingId === voucherId}
          >
            {isApproved ? (
              <FiCheckCircle className="font-bold text-green-500" />
            ) : (
              <FiLogIn
                className={`${approvingId === voucherId ? 'text-amber-500' : 'text-red-500'}`}
              />
            )}
          </Button>
        </Hint>
      ) : null}

      {!asMenu && canShowRemoveApprovalAction && !closedYear ? (
        <Hint label={approvedBy}>
          <Button
            type="button"
            onClick={removeClick}
            className="text-amber-600"
            disabled={removingApprovalId === voucherId}
          >
            <FiXCircle className="cursor-pointer" />
          </Button>
        </Hint>
      ) : null}

      {!asMenu && canShowPrintAction ? (
        <Hint label={printHint}>
          <Button
            type="button"
            onClick={withEventGuard(onPrint)}
            className="text-blue-500"
          >
            <FiPrinter className="cursor-pointer" width="30" height="30" />
          </Button>
        </Hint>
      ) : null}

      {/* The challan sits beside the invoice rather than replacing it: they are
          two papers off one sale, and a driver leaving the gate needs the one
          the printer icon does not give him. A lorry, not a second printer --
          two printers side by side say nothing about which prints what. */}
      {!asMenu && canShowChallanAction ? (
        <Hint label={challanHint}>
          <Button
            type="button"
            onClick={withEventGuard(onChallan)}
            className="text-emerald-600 dark:text-emerald-400"
          >
            <FiTruck className="cursor-pointer" />
          </Button>
        </Hint>
      ) : null}

      {!asMenu && canShowEditAction && !closedYear ? (
        <Hint label={editHint}>
          <Button
            type="button"
            onClick={withEventGuard(onEdit)}
            className="text-blue-500"
          >
            <FiEdit className="cursor-pointer" />
          </Button>
        </Hint>
      ) : null}

      {showClosedYearLock ? (
        <Hint
          label={t('trxUi.yearClosedLocked', { date: lockedUntilLabel(lockedUntil) })}
        >
          <span className="inline-flex cursor-help text-amber-600 dark:text-amber-400">
            <FiLock />
            <span className="sr-only">{t('trxUi.yearClosedShort')}</span>
          </span>
        </Hint>
      ) : null}

      {showApprovedLock ? (
        <Hint
          label={`${t('trxUi.approvedLocked', { approved: approvedBy })}${
            canShowRemoveApprovalAction ? ` ${t('trxUi.removeApprovalToEdit')}` : ''
          }`}
        >
          <span className="inline-flex cursor-help text-amber-600 dark:text-amber-400">
            <FiLock />
            <span className="sr-only">{t('trxUi.lockedForEditing', { approved: approvedBy })}</span>
          </span>
        </Hint>
      ) : null}

      {/* Confirm — box popover right below the clicked button */}
      {confirmInline && pending && pos ? (
        <div
          className="fixed z-50"
          style={{ top: pos.top, left: pos.left, transform: 'translateX(-50%)' }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              confirmAction();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              closeConfirm();
            }
          }}
        >
          <div className="relative bg-[rgb(var(--c-surface))] border border-[rgb(var(--c-border))] shadow-md rounded-md px-4 py-3">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-[rgb(var(--c-surface))] border-l border-t border-[rgb(var(--c-border))] rotate-45"></div>
            <p className="text-sm text-[rgb(var(--c-text))] mb-3 text-center whitespace-nowrap">
              {pending === 'approve' ? t('trxUi.approveThisVoucher') : t('trxUi.removeApprovalQ')}
            </p>
            <div className="flex justify-center gap-3">
              <Button
                type="button"
                ref={yesRef}
                onClick={confirmAction}
                variant={pending === 'approve' ? 'success' : 'warning'}
                className="px-4 text-sm rounded"
              >
                {t('uiLabel.Yes')}
              </Button>
              <Button
                type="button"
                onClick={closeConfirm}
                variant="ghost"
                className="px-4 text-sm rounded"
              >
                {t('uiLabel.No')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default VoucherActionButtons;
