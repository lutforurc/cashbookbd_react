import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  FiCheckCircle,
  FiClock,
  FiEdit2,
  FiEye,
  FiMoreHorizontal,
  FiPrinter,
  FiRotateCcw,
  FiTrash2,
} from 'react-icons/fi';
import { CARD } from '../../../theme/surfaceStyles';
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
const CELL_PADDING_PX = 24;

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
  _buttons: number,
  // Kept so the screens' calls stand; every row now shows one ⋯ (owner, 2026-12-27).
  _options: { toggle?: boolean; perLine?: number } = {},
): string => `${Math.max(CHIP_PX + CELL_PADDING_PX, ACTION_HEADING_PX)}px`;

/** "ACTION" at the heading's text-xs, plus the cell's px-3. */
const ACTION_HEADING_PX = 80;

/** The wrapper's classes, for a cell that has to add its own (a `relative` for a popup). */
export const ROW_ACTIONS_CLASS = 'flex flex-nowrap items-center justify-center gap-2';

/**
 * Inside a row's ⋯ list: how a RowAction (or ActionButtons) knows to draw itself
 * as a named line instead of a chip, and how it closes the list.
 */
const RowMenuContext = createContext<{ close: () => void } | null>(null);
export const useRowMenu = () => useContext(RowMenuContext);

/**
 * ⚠️ EVERY ROW'S ACTIONS ARE ONE ⋯ BUTTON (owner, 2026-12-27). Pressing it opens
 * a list of the row's actions, each its icon and its word; the column stays one
 * chip wide on every screen however many actions a row has.
 *
 * The list is portalled to the body and `fixed`, because the table sits in
 * overflow boxes that would clip it; anchored on the button's right edge and
 * flipped above it near the bottom. Outside click, Escape, scroll or resize
 * closes it, and so does choosing a line.
 *
 * ⚠️ The list stays MOUNTED while closed (only hidden), so a popup an action
 * opens -- ActionButtons' delete confirm -- is not torn down with it.
 *
 * `wrap` and `className` are kept so the screens' calls stand.
 */
export const RowActions: React.FC<{ children: React.ReactNode; className?: string; wrap?: boolean }> = ({
  children,
  className = '',
}) => {
  const { t } = useTranslation();
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const close = () => setPos(null);

  useEffect(() => {
    if (!pos) return undefined;
    const inside = (target: EventTarget | null) =>
      Boolean(panelRef.current?.contains(target as Node) || triggerRef.current?.contains(target as Node));
    const onPointerDown = (event: MouseEvent) => {
      if (!inside(event.target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onScroll = (event: Event) => {
      if (!panelRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [pos]);

  // A row with nothing to do shows no ⋯.
  if (!React.Children.toArray(children).length) return null;

  const open = (button: HTMLElement) => {
    const rect = button.getBoundingClientRect();
    const lines = panelRef.current?.querySelectorAll('[role="menuitem"]').length || 1;
    const flip = window.innerHeight - rect.bottom < lines * 36 + 24;
    setPos({
      position: 'fixed',
      right: Math.max(8, window.innerWidth - rect.right),
      ...(flip ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  };

  return (
    <div className={`${ROW_ACTIONS_CLASS} ${className}`.trim()}>
      <span ref={triggerRef} className="inline-flex">
        <IconButton
          icon={<FiMoreHorizontal className="h-4 w-4" />}
          tone="default"
          title={t('uiLabel.Actions')}
          className={ROW_ICON_CHIP}
          onClick={(event: React.MouseEvent<HTMLButtonElement>) => (pos ? close() : open(event.currentTarget))}
        />
      </span>
      {createPortal(
        <div
          ref={panelRef}
          role="menu"
          style={pos ?? undefined}
          className={`${pos ? 'flex' : 'hidden'} z-50 w-max min-w-28 flex-col items-stretch rounded-md border border-[rgb(var(--c-border))] ${CARD} py-1 text-left shadow-lg`}
        >
          <RowMenuContext.Provider value={{ close }}>{children}</RowMenuContext.Provider>
        </div>,
        document.body,
      )}
    </div>
  );
};

/** A tone's colour for an icon on a ⋯ list line. */
const TONE_TEXT: Record<string, string> = {
  primary: 'text-blue-600 dark:text-blue-400',
  success: 'text-green-600 dark:text-green-400',
  warning: 'text-amber-500 dark:text-amber-400',
  danger: 'text-red-600 dark:text-red-400',
  default: 'text-slate-500 dark:text-slate-300',
};

/** One line of a ⋯ list: icon, word, the list closing after the action runs. */
export const RowMenuItem: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  tone?: string;
  label: string;
  title?: string;
  disabled?: boolean;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}> = ({ icon: Icon, tone = 'default', label, title, disabled, onClick }) => {
  const menu = useRowMenu();
  return (
    <button
      type="button"
      role="menuitem"
      title={title && title !== label ? title : undefined}
      disabled={disabled}
      className="flex w-full items-center gap-2 whitespace-nowrap px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-700"
      onClick={(event) => {
        // The action first, while the line can still be measured (a confirm placed under it).
        onClick?.(event);
        menu?.close();
      }}
    >
      <Icon className={`h-4 w-4 shrink-0 ${TONE_TEXT[tone] ?? TONE_TEXT.default}`} />
      {label}
    </button>
  );
};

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
  const menu = useRowMenu();
  const preset = kind ? KINDS[kind] : undefined;
  const Icon = icon ?? preset?.icon ?? FiEdit2;

  // On a ⋯ list the kind's own short word names the line; a screen's longer title stays the hover.
  if (menu) {
    return (
      <RowMenuItem
        icon={Icon}
        tone={tone ?? preset?.tone ?? 'default'}
        label={preset ? t(preset.title) : title ?? ''}
        title={title}
        disabled={disabled}
        onClick={onClick}
      />
    );
  }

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
