import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  FiCheckCircle,
  FiClock,
  FiEdit2,
  FiEye,
  FiPrinter,
  FiRotateCcw,
  FiTrash2,
} from 'react-icons/fi';
import { IconButton } from '../../../pages/UiElements/CustomButtons';
import type { IconButtonTone } from '../../../pages/UiElements/CustomButtons';
import { ROW_ICON_CHIP } from '../../modules/quotation/quotationShared';

/**
 * A table row's buttons, one look on every list: Product List's.
 *
 * ⚠️ WHY THIS EXISTS. The Action column was drawn by hand on every screen, so
 * the gap between two icons was 4px on one list, 8px on the next and 12px on a
 * third, and Edit was blue, green or amber depending on who wrote it. Labour
 * Category List had its two icons touching. Product List's bordered chips
 * (ROW_ICON_CHIP) with an 8px gap read best, so every list draws those now and
 * a screen only says which actions a row has.
 *
 *   <RowActions>
 *     {canEdit && <RowAction kind="edit" onClick={() => edit(row)} />}
 *     {canDelete && <RowAction kind="delete" onClick={() => ask(row)} />}
 *   </RowActions>
 *
 * A screen whose buttons must hold fixed slots (Hotel Bookings, Account Opening
 * Balance) keeps its own grid; it can still draw RowAction inside it.
 */

/** One chip (ROW_ICON_CHIP is h-8 w-8), the gap between two, and the Table cell's own px-3 padding. */
const CHIP_PX = 32;
const GAP_PX = 8;
const CELL_PADDING_PX = 24;
/** The on/off switch ActionButtons draws (w-12). */
const TOGGLE_PX = 48;

/**
 * The Action column's width for a row's most buttons, so no screen writes the
 * pixels by hand.
 *
 * ⚠️ COUNT THE MOST A ROW CAN SHOW, not the usual. A column too narrow for its
 * buttons pushes the last one out of the cell (flex-nowrap: they never wrap),
 * which is how Material Issue lost its Print icon when the chips came in. A
 * column a chip too wide only costs a little white space.
 *
 *   width: rowActionsWidth(3)                   // edit, delete, print
 *   width: rowActionsWidth(1, { toggle: true }) // edit and the on/off switch
 */
export const rowActionsWidth = (
  buttons: number,
  // perLine: the buttons on one line of a WRAPPING cell (<RowActions wrap>) -- the
  // column is then as wide as its widest line, the switch counted last, as drawn.
  options: { toggle?: boolean; perLine?: number } = {},
): string => {
  const chips = Math.max(0, Math.floor(buttons));
  const items = [...Array(chips).fill(CHIP_PX), ...(options.toggle ? [TOGGLE_PX] : [])];
  const perLine = Math.max(1, Math.floor(options.perLine ?? items.length));
  let content = 0;
  for (let at = 0; at < items.length; at += perLine) {
    const line = items.slice(at, at + perLine);
    content = Math.max(content, line.reduce((sum, width) => sum + width, 0) + Math.max(0, line.length - 1) * GAP_PX);
  }
  return `${Math.max(content, CHIP_PX) + CELL_PADDING_PX}px`;
};

/** The wrapper's classes, for a cell that has to add its own (a `relative` for a popup). */
export const ROW_ACTIONS_CLASS = 'flex flex-nowrap items-center justify-center gap-2';

/**
 * `wrap`: the buttons run onto a second line instead of widening the column --
 * pair it with rowActionsWidth(n, { perLine }) so the column is one line's width.
 */
export const RowActions: React.FC<{ children: React.ReactNode; className?: string; wrap?: boolean }> = ({
  children,
  className = '',
  wrap = false,
}) => (
  <div className={`${wrap ? ROW_ACTIONS_CLASS.replace('flex-nowrap', 'flex-wrap') : ROW_ACTIONS_CLASS} ${className}`.trim()}>
    {children}
  </div>
);

/** The common actions: each brings its icon, its colour and its word. */
export type RowActionKind = 'edit' | 'delete' | 'print' | 'history' | 'view' | 'approve' | 'unapprove';

const KINDS: Record<RowActionKind, { icon: React.ComponentType<{ className?: string }>; tone: IconButtonTone; title: string }> = {
  edit: { icon: FiEdit2, tone: 'warning', title: 'uiLabel.Edit' },
  delete: { icon: FiTrash2, tone: 'danger', title: 'uiLabel.Delete' },
  print: { icon: FiPrinter, tone: 'primary', title: 'uiLabel.Print' },
  history: { icon: FiClock, tone: 'primary', title: 'uiLabel.Change log' },
  view: { icon: FiEye, tone: 'primary', title: 'uiLabel.View' },
  approve: { icon: FiCheckCircle, tone: 'success', title: 'uiLabel.Approve' },
  unapprove: { icon: FiRotateCcw, tone: 'warning', title: 'uiLabel.Take the approval back off' },
};

type RowActionProps = {
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** A common action; or leave it off and give `icon`, `tone` and `title`. */
  kind?: RowActionKind;
  /** Any icon component, for an action the list above does not name. */
  icon?: React.ComponentType<{ className?: string }>;
  tone?: IconButtonTone;
  /** The hover word and the screen reader's name. Defaults to the kind's own. */
  title?: string;
  disabled?: boolean;
};

export const RowAction: React.FC<RowActionProps> = ({ kind, icon, tone, title, onClick, disabled }) => {
  const { t } = useTranslation();
  const preset = kind ? KINDS[kind] : undefined;
  const Icon = icon ?? preset?.icon ?? FiEdit2;

  return (
    <IconButton
      icon={<Icon className="h-4 w-4" />}
      tone={tone ?? preset?.tone ?? 'default'}
      title={title ?? (preset ? t(preset.title) : '')}
      className={ROW_ICON_CHIP}
      onClick={onClick}
      disabled={disabled}
    />
  );
};

export default RowActions;
