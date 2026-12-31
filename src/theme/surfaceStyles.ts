/**
 * The one place a surface's appearance is described: a card, a table's head and
 * body, the line between rows.
 *
 * Colour comes from tokens.css underneath, and that is the point. Screens had
 * been writing `bg-white dark:bg-boxdark` for a card and `bg-gray-100
 * dark:bg-gray-700` for a table head by hand, in two modes each -- which no
 * design could reach, so the new design (tokens.css, html[data-design='brand'])
 * recoloured the tables that asked the centre and left the rest behind.
 */

/** A card: a raised surface with a line round it. Radius, padding and shadow stay the caller's. */
export const CARD = 'border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]';

/** The surface alone, for a panel that draws no edge. */
export const SURFACE = 'bg-[rgb(var(--c-surface))]';

/** The band across the top of a table, and what is written on it. */
export const TABLE_HEAD = 'bg-[rgb(var(--c-table-head))] text-[rgb(var(--c-text))]';

/** The rows under it. */
export const TABLE_BODY = 'bg-[rgb(var(--c-table-body))]';

/** A total or summary row: a step off the body so the eye finds it. */
export const TABLE_FOOT = 'bg-[rgb(var(--c-table-head))] font-semibold text-[rgb(var(--c-text))]';

/**
 * The lines of a grid report with a two-row head (Leave Balance, Group
 * Report), one colour per theme in tokens.css. `!` because Table's own cell
 * border would otherwise win.
 */
export const GRID_HEAD_LINE = 'border border-[rgb(var(--c-grid-head))]!';
export const GRID_BODY_LINE = 'border border-[rgb(var(--c-grid-body))]!';

/** The line between rows and round cells. */
export const TABLE_LINE = 'border-[rgb(var(--c-border))]';
