import React from "react";
import { FiEye } from "react-icons/fi";
import Pagination from "../utils-functions/Pagination";
import { FIELD_HEIGHT } from "../../../theme/fieldStyles";
import ToggleSwitch from "../fields/ToggleSwitch";
import { rl } from "../../../i18n/reportLabel";
import i18n from "../../../i18n";
import { CARD, SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD, TABLE_LINE } from "../../../theme/surfaceStyles";
import { rowActionClass } from "../../../theme/buttonStyles";

export interface TableHeaderCell {
  label: React.ReactNode;
  colSpan?: number;
  rowSpan?: number;
  className?: string;
}

export interface TableFooterCell {
  label: React.ReactNode;
  colSpan?: number;
  rowSpan?: number;
  className?: string;
}

export interface Column {
  key: string;
  header: React.ReactNode;
  headerClass?: string;
  cellClass?: string;
  /**
   * The column's share of the table, e.g. '80px' or '12%'. A bare number is
   * read as pixels.
   *
   * Landed on the `<col>` rather than on the cells: the table is
   * `table-fixed`, so one width per column is what decides the layout, and
   * ninety-odd screens were already passing this before it was read.
   */
  width?: string | number;
  render?: (row: any, index: number) => React.ReactNode;
  /**
   * The name this column sorts under.
   *
   * ⚠️ NO `sortKey` MEANS NOT SORTABLE, and nothing is drawn beside that
   * column's switch. The screen states the key rather than the Table guessing
   * one from `key`, because the key is what the SCREEN'S API will accept --
   * a page whose endpoint orders by `current_stock` cannot be sorted by sending
   * it `stock`, and the Table has no way to know which of the two it is.
   *
   * A screen that sets `sortKey` on nothing, or passes no `onSortChange`, gets
   * the menu it has always had: not one control more.
   */
  sortKey?: string;
  /**
   * Put away until the reader turns it on from the Columns menu. Only the
   * starting state: once this browser has a stored choice for the table
   * ("Show all" included), that choice wins.
   */
  defaultHidden?: boolean;
}

type SerialMarked = TableHeaderCell & { serial?: boolean };

export type SortDirection = 'asc' | 'desc';

/** Which column is sorted, and which way -- the shape a screen keeps and sends. */
export type SortChoice = { key: string; dir: SortDirection };

interface TableProps {
  columns: Column[];
  data: any[];
  perPage?: number;
  /**
   * Lets the reader pick how many rows a page holds ([20, 50, 100]), from a box
   * above the table; `perPage` is where it starts. Left off, the page size is fixed.
   */
  perPageOptions?: number[];
  /** The page buttons above the table too, not only under it (a long list). */
  pagerOnTop?: boolean;
  className?: string;
  tableClassName?: string;
  theadClassName?: string;
  tbodyClassName?: string;
  rowClassName?: string | ((row: any, index: number) => string);
  onRowClick?: (row: any, index: number) => void;
  getRowKey?: (row: any, index: number) => React.Key;
  getRowProps?: (row: any, index: number) => React.HTMLAttributes<HTMLTableRowElement>;
  noDataMessage?: string;
  headerRows?: TableHeaderCell[][];
  footerRows?: TableFooterCell[][];
  tableStyle?: React.CSSProperties;
  /** Shown at the left of the Columns button's row, e.g. a record count. */
  toolbarLeft?: React.ReactNode;
  /**
   * Extra content shown directly beneath a row, spanning every column.
   *
   * Return null for rows with nothing to add. Used for a row that opens to
   * reveal detail — a company's users under their owner — where putting the
   * detail at the foot of the table would lose which row it belonged to.
   */
  renderRowExpansion?: (row: any, index: number) => React.ReactNode;
  /**
   * Rule every cell, heading and footing included.
   *
   * ⚠️ ON BY DEFAULT, which is a decision about 108 screens rather than about
   * this file. A table of figures is read across as well as down -- a reader
   * coming down a column of rates and back along a row needs the grid to land
   * on, and the app's tables carry money on nearly every screen. It was one
   * horizontal hairline between rows, and nothing at all between columns.
   *
   * Where it is too heavy -- a two-column list, a panel that is a table only
   * by accident -- a screen turns it off with `bordered={false}` rather than
   * unpicking classes. Nothing passed cell borders through this component
   * before it existed, so nothing doubles up.
   */
  bordered?: boolean;
  /**
   * The sort in force, and what changing it means.
   *
   * ⚠️ OMIT `onSortChange` AND THE TABLE OFFERS NO SORTING AT ALL -- no arrows,
   * no reset line, not one pixel different from before any of this existed.
   * Sorting is a capability a screen opts into rather than something that turned
   * itself on across ninety-odd reports.
   *
   * ⚠️ AND THE TABLE DOES NOT SORT ITS OWN `data`, deliberately. The lists that
   * want this are paged by the server, so the order has to be decided there, on
   * the whole filtered set, before the page is cut -- a table that sorted the
   * page it happened to be holding would put ten rows in order and call it
   * sorted, while the column the reader chose stayed spread over every page.
   * What it does instead is say which column and direction were asked for, and
   * the screen fetches again.
   */
  sort?: SortChoice | null;
  onSortChange?: (next: SortChoice | null) => void;
  /**
   * Keep the heading row in view: the rows scroll inside a box that ends at
   * the bottom of the window, so the page above (tabs, title, filters) and the
   * column names stay put. Off by default; print is never clipped.
   */
  stickyHeader?: boolean;
  /** Pixels kept free under the box for what sits below the table (a Save button). */
  stickyReserve?: number;
}

/* ------------------------------------------------------------------ */
/* Columns the reader has put away                                     */
/* ------------------------------------------------------------------ */

/**
 * Which columns a reader has hidden, kept in their own browser.
 *
 * ⚠️ EVERY TABLE IN THE APP GETS THIS WITHOUT BEING TOLD, and that is the whole
 * reason it lives here rather than in a prop: ninety-odd reports build their
 * columns through this one component, so a screen does not have to know the
 * feature exists. Nothing is stored on a screen that passes no `columns` array,
 * and nothing changes on any screen until somebody opens the menu and unticks a
 * column -- with nothing hidden, every branch below is the code that was there
 * before.
 *
 * The key is the route plus the column KEYS, not the route alone: a page that
 * shows two tables would otherwise hide a column in both when the reader meant
 * one. ⚠️ The cost of that choice is that a report whose columns change -- a
 * developer adding one, a screen building its columns from a filter -- is a
 * different key, so the reader's choice is quietly back to the default rather
 * than hiding a column that moved.
 */
const STORAGE_PREFIX = 'table-cols:';

/** What a column with no `width` is counted at when the table's width is summed. */
const UNSIZED_COLUMN_PX = 200;

/**
 * The serial-number column, known by its key: every screen names it one of
 * these, whatever its heading says in whichever language.
 *
 * It is headed "#" and kept as narrow as its numbers (owner, 27 Dec 2026), so
 * the room goes to the columns that hold words. A width or w-* class a screen
 * passed for it is ignored: under table-fixed an unsized column takes a full
 * share, and the old per-screen widths were all wider than the digits.
 */
const SERIAL_KEYS = new Set(['sl', 'sl_no', 'sl_number', 'serial', 'serial_no', 'serial_number', '__sl']);
export const isSerialColumn = (column: Column) => SERIAL_KEYS.has(String(column.key));
/** Five digits and px-2 either side. */
const SERIAL_WIDTH_PX = 56;
const SERIAL_CELL = 'w-[1%] whitespace-nowrap px-2 text-center';
/** A screen's own width classes, taken off the serial column. */
const withoutWidth = (classes?: string) =>
  String(classes || '').replace(/(^|\s)(?:[\w-]+:)*!?(?:min-|max-)?w-\S+/g, ' ');
const columnWidth = (column: Column) => (isSerialColumn(column) ? SERIAL_WIDTH_PX : column.width);

/**
 * The narrowest the table may be for its columns' widths to hold: the pixel
 * widths summed, UNSIZED_COLUMN_PX for each column without one. A percentage
 * is a share of whatever width the table ends up with, so it adds nothing.
 */
export const tableWidthPx = (columns: Column[]): number =>
  columns.reduce((sum, column) => {
    const width = columnWidth(column);
    if (width === undefined || width === '') return sum + UNSIZED_COLUMN_PX;
    if (typeof width === 'number') return sum + width;
    return /^\s*\d+(\.\d+)?px\s*$/.test(width) ? sum + parseFloat(width) : sum;
  }, 0);

const readHidden = (key: string, defaults: string[] = []): string[] => {
  try {
    const stored = window.localStorage.getItem(key);
    // Nothing stored yet: the screen's defaultHidden columns.
    if (stored === null) return defaults;
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry === 'string') : [];
  } catch {
    // A browser that refuses storage -- private mode, or storage full. A
    // reader who cannot keep the choice still gets to make it.
    return defaults;
  }
};

const writeHidden = (key: string, hidden: string[]) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(hidden));
  } catch {
    /* as above: the menu still works, it just does not remember. */
  }
};

/**
 * A column nobody may put away.
 *
 * The Action column holds the buttons for the row, so hiding it leaves a report
 * whose rows cannot be opened, edited or paid -- a mistake somebody makes once
 * and then has to be talked through undoing. It never reaches the menu.
 */
const isActionColumn = (column: Column) => /^action/i.test(String(column.key || ''));

/**
 * A column's heading said in words, for the sort buttons to name themselves by.
 *
 * A heading is usually a string and occasionally a node, and a screen reader
 * cannot read a node -- so an unnamed one falls back to the column's key, which
 * is at worst a developer's word for the field and never an empty label.
 */
const headerText = (column: Column): string =>
  typeof column.header === 'string' && column.header.trim()
    ? column.header.trim()
    : String(column.key);

const SORT_BUTTON_BASE =
  'flex h-5 w-5 items-center justify-center rounded-sm border text-[10px] leading-none transition-colors';

const SORT_BUTTON_ON = 'border-primary bg-primary text-white';
const SORT_BUTTON_OFF =
  `${TABLE_LINE} text-[rgb(var(--c-text-muted))] hover:bg-[rgb(var(--c-page))]`;

/**
 * The pair of arrows beside one column's switch.
 *
 * ⚠️ BOTH ARE DRAWN, ALWAYS, for a column that can be sorted -- not only once
 * the column has been chosen. A pair that appeared on hover, or only on the
 * column already sorted, would leave the reader looking at a panel of switches
 * with no sign that any of them could be ordered, and this panel is opened
 * precisely to find out what can be done to the table.
 *
 * The one in force is filled; the other stays quiet. The pair is a radio in all
 * but name, so each button reports its own state with aria-pressed rather than
 * leaving the highlight to colour alone.
 */
const SortArrows: React.FC<{
  columnLabel: string;
  active: boolean;
  dir: SortDirection;
  onPick: (dir: SortDirection) => void;
}> = ({ columnLabel, active, dir, onPick }) => {
  const arrow = (direction: SortDirection, glyph: string, word: string) => {
    const chosen = active && dir === direction;

    return (
      <button
        type="button"
        title={`Sort ${columnLabel} ${word}`}
        aria-label={`Sort ${columnLabel} ${word}`}
        aria-pressed={chosen}
        onClick={() => onPick(direction)}
        className={`${SORT_BUTTON_BASE} ${chosen ? SORT_BUTTON_ON : SORT_BUTTON_OFF}`}
      >
        {glyph}
      </button>
    );
  };

  return (
    <span className="flex shrink-0 items-center gap-0.5">
      {arrow('asc', '↑', 'ascending')}
      {arrow('desc', '↓', 'descending')}
    </span>
  );
};

/**
 * Everything the column menu draws.
 *
 * ⚠️ TAKEN OUT OF Table ON PURPOSE, and sorting is what pulled it out. The panel
 * is the only part of this component a reader interacts with, and a panel that
 * cannot be opened without a browser cannot be checked without one either -- the
 * arrows, what each of them says, which one is lit, and the line that puts the
 * sort back would all have to be read out of the source instead of drawn. It
 * holds no state of its own: the Table passes every one of these in, so it
 * renders the same for a check as it does on the page.
 */
export const TableColumnsPanel: React.FC<{
  /** The columns the menu offers -- the action column never reaches it. */
  columns: Column[];
  hiddenColumns: string[];
  /** How many the reader has put away, for the "Show all" button's own state. */
  hiddenCount: number;
  /** The one switch that will not move, or null when more than one is shown. */
  lastShownMenuKey: string | null;
  menuId: string;
  menuPos: React.CSSProperties;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onToggle: (key: string) => void;
  onShowAll: () => void;
  /** Whether this table offers sorting at all -- see TableProps.onSortChange. */
  sortingOn: boolean;
  sortedKey: string | null;
  sortedDir: SortDirection;
  onSortChange?: (next: SortChoice | null) => void;
}> = ({
  columns,
  hiddenColumns,
  hiddenCount,
  lastShownMenuKey,
  menuId,
  menuPos,
  panelRef,
  onToggle,
  onShowAll,
  sortingOn,
  sortedKey,
  sortedDir,
  onSortChange,
}) => (
  <div
    ref={panelRef}
    style={menuPos}
    // ⚠️ WIDER ONLY WHERE SORTING IS OFFERED. The arrows need the room -- and a
    // panel grown for every one of ninety-odd reports, none of which asked for
    // them, would be a layout change nobody made a decision about.
    className={`z-50 overflow-y-auto rounded-sm ${CARD} p-2 shadow-lg ${
      sortingOn ? 'w-72' : 'w-64'
    }`}
  >
    <div className="mb-1 flex items-center justify-between border-b border-[rgb(var(--c-border))] pb-1">
      <span className="text-xs font-semibold text-[rgb(var(--c-text-muted))]">{rl("Columns")}</span>
      <button
        type="button"
        onClick={onShowAll}
        disabled={!hiddenCount}
        className="text-xs text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline dark:text-blue-400 dark:disabled:text-gray-500"
      >
        {rl("Show all")}
      </button>
    </div>

    {columns.map((column) => {
      const sortKey = sortingOn ? column.sortKey : undefined;

      return (
        <div key={column.key} className="flex items-center gap-1 py-0.5">
          <span
            className="min-w-0 flex-1"
            // The one switch that will not move, and why. Without this the
            // reader clicks it, nothing happens, and there is no way to find out
            // that the table is refusing rather than broken.
            title={
              String(column.key) === lastShownMenuKey
                ? rl('A table needs at least one column')
                : undefined
            }
          >
            <ToggleSwitch
              id={`${menuId}-${column.key}`}
              name={String(column.key)}
              label={column.header}
              // ⚠️ ON MEANS SHOWN. The switch is drawn left-to-right like any
              // other switch in the app, so the reader reads it as "this column
              // is on" -- not as "this column is hidden", which is what the
              // stored list actually holds.
              checked={!hiddenColumns.includes(column.key)}
              onChange={() => onToggle(String(column.key))}
              disabled={String(column.key) === lastShownMenuKey}
              className="w-full"
              // ⚠️ The sorted COLUMN is named as well as its direction. A filled
              // arrow says which way; on a list of seven it takes a moment to
              // see which row that arrow belongs to, and the row's own label
              // saying so is what the eye lands on first.
              labelClassName={
                'min-w-0 truncate text-xs ' +
                (sortKey && sortedKey === sortKey
                  ? 'font-semibold text-blue-600 dark:text-blue-400'
                  : 'text-gray-700 dark:text-gray-300')
              }
            />
          </span>

          {/* ⚠️ The sort pair sits BESIDE the switch rather than in a row of its
              own: it belongs to this column, and a second line per column would
              turn a list of seven into a list of fourteen. Nothing is drawn for
              a column the screen did not name a sort key for -- Sl and the
              action columns among them. */}
          {sortKey ? (
            <SortArrows
              columnLabel={headerText(column)}
              active={sortedKey === sortKey}
              dir={sortedDir}
              onPick={(dir) => onSortChange?.({ key: sortKey, dir })}
            />
          ) : null}
        </div>
      );
    })}

    {/* ⚠️ ONLY WHERE A SORT IS IN FORCE, and that is what makes it a way back
        rather than a button that mostly does nothing. What it restores is the
        order the list opens in -- not a sort of its own, and not "ascending by
        whatever was last chosen". */}
    {sortingOn && sortedKey ? (
      <div className="mt-1 border-t border-[rgb(var(--c-border))] pt-1">
        <button
          type="button"
          onClick={() => onSortChange?.(null)}
          title="Back to the list's own order"
          className={rowActionClass('outline', 'w-full rounded-sm')}
        >
          Reset sorting
        </button>
      </div>
    ) : null}
  </div>
);

const Table: React.FC<TableProps> = ({
  columns,
  data,
  perPage,
  perPageOptions,
  pagerOnTop = false,
  className,
  tableClassName,
  theadClassName,
  tbodyClassName,
  rowClassName,
  onRowClick,
  getRowKey,
  getRowProps,
  noDataMessage = "",
  headerRows,
  footerRows,
  tableStyle,
  toolbarLeft,
  renderRowExpansion,
  bordered = true,
  sort = null,
  onSortChange,
  stickyHeader = false,
  stickyReserve = 24,
}) => {
  // stickyHeader: the box reaches from where it starts down to the window's
  // bottom edge, measured, so it fits whatever sits above it on each screen.
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [scrollMax, setScrollMax] = React.useState<number | undefined>(undefined);
  React.useLayoutEffect(() => {
    if (!stickyHeader) return;
    const fit = () => {
      const top = scrollRef.current?.getBoundingClientRect().top ?? 0;
      setScrollMax(Math.max(240, Math.floor(window.innerHeight - top - stickyReserve)));
    };
    const frame = requestAnimationFrame(fit);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
    };
  }, [stickyHeader, stickyReserve, data?.length]);
  /**
   * ⚠️ --c-border, THE TABLE'S OWN EDGE COLOUR, and it is deliberately quiet.
   * It is the token the rest of the grid and every card in the app already
   * uses, so a ruled table reads as part of the page rather than as a wireframe
   * over it. It follows the theme, and a user who changes the border colour
   * changes this with it. A heading with too little behind it to show against
   * is accepted: the rules are there to guide the eye down the figures, and the
   * figures are in the body.
   */
  const cell = bordered ? `border ${TABLE_LINE}` : "";

  const [page, setPage] = React.useState(1);
  // The reader's own page size, when the screen offers a choice (perPageOptions).
  const [chosenPerPage, setChosenPerPage] = React.useState<number | null>(null);
  const rows = Array.isArray(data) ? data : [];

  /* ---------------------------------------------------------------- */
  /* Hiding a column                                                   */
  /* ---------------------------------------------------------------- */

  const allColumns = Array.isArray(columns) ? columns : [];
  const menuColumns = allColumns.filter((column) => !isActionColumn(column));
  // One column is not a table, so the menu is not offered for it either.
  const canHide = menuColumns.length > 1;

  /**
   * Whether this table offers sorting at all.
   *
   * ⚠️ TWO CONDITIONS, AND BOTH BELONG TO THE SCREEN. A `onSortChange` says the
   * screen can actually act on a chosen order -- it has somewhere to send it --
   * and a column carrying a `sortKey` says there is something to order by.
   * Missing either, the panel below draws exactly what it drew before.
   */
  const sortingOn = Boolean(onSortChange) && allColumns.some((column) => column.sortKey);
  const sortedKey = sort?.key ?? null;
  const sortedDir: SortDirection = sort?.dir ?? 'asc';

  const storageKey = `${STORAGE_PREFIX}${window.location.pathname}#${allColumns
    .map((column) => column.key)
    .join('|')}`;

  const defaultHidden = allColumns.filter((column) => column.defaultHidden).map((column) => column.key);
  const [hiddenColumns, setHiddenColumns] = React.useState<string[]>(() => readHidden(storageKey, defaultHidden));
  const [menuOpen, setMenuOpen] = React.useState(false);
  /**
   * Where the panel hangs, measured off the button when it opens.
   *
   * `fixed`, not `absolute`, and that is the point rather than a detail: half
   * these tables live in an `overflow-hidden` card, which clips an absolutely
   * positioned panel to nothing. The same reason InlineConfirm is fixed.
   *
   * Hung below the button, or above it when the button is near the foot of the
   * window -- the panel is up to 18rem tall and would otherwise open off-screen
   * on the last report of a long page.
   */
  const [menuPos, setMenuPos] = React.useState<React.CSSProperties | null>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  // An id per table, because two tables on one page offer two menus and a
  // switch's id has to reach its own label and no other.
  const menuId = React.useId();

  const openMenu = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const GAP = 4;
    const below = window.innerHeight - rect.bottom - GAP - 8;
    const flip = below < 160;

    setMenuPos({
      position: 'fixed',
      right: Math.max(8, window.innerWidth - rect.right),
      maxHeight: Math.max(120, flip ? rect.top - GAP - 8 : below),
      ...(flip
        ? { bottom: window.innerHeight - rect.top + GAP }
        : { top: rect.bottom + GAP }),
    });
    setMenuOpen(true);
  };

  const closeMenu = () => {
    setMenuOpen(false);
    setMenuPos(null);
  };

  // Never nothing: an empty table reads as a broken report rather than as a
  // choice somebody made, and the last column cannot be put away.
  const keptColumns = allColumns.filter((column) => !hiddenColumns.includes(column.key));
  const visibleColumns = keptColumns.length ? keptColumns : allColumns;

  /**
   * The one menu column nobody may put away.
   *
   * Counted over `menuColumns` and not over every column: the Action column is
   * never in the menu, so counting it would let a reader put away everything
   * they were offered and leave a table of buttons with nothing to read.
   */
  const shownMenuColumns = menuColumns.filter((column) => !hiddenColumns.includes(column.key));
  const lastShownMenuKey =
    shownMenuColumns.length === 1 ? String(shownMenuColumns[0].key) : null;

  /**
   * How many columns the reader has actually put away.
   *
   * ⚠️ Derived from what is on the screen rather than from the stored list, so
   * it cannot claim a count the table is not honouring. It is also the only
   * signal anywhere that a report is short a column on purpose: the choice is
   * kept in this browser, and a reader who hid Balance last week comes back to
   * a report that looks like it never had one.
   */
  const hiddenCount = allColumns.length - visibleColumns.length;

  // ⚠️ Re-read rather than left to the initial state. A screen that builds its
  // columns from a filter changes this table's key without remounting it, and a
  // stale list would go on hiding columns by a name the table no longer has.
  React.useEffect(() => {
    setHiddenColumns(readHidden(storageKey, defaultHidden));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultHidden is keyed in storageKey
  }, [storageKey]);

  React.useEffect(() => {
    if (!menuOpen) return undefined;

    // ⚠️ The panel is no longer inside `menuRef` -- it is fixed, so it is still
    // a child in the DOM but it is no longer the same box on the screen. Both
    // have to be asked, or every click inside the panel counts as a click
    // outside it and shuts it.
    const inside = (target: Node) =>
      Boolean(menuRef.current?.contains(target) || panelRef.current?.contains(target));

    const onPointerDown = (event: MouseEvent) => {
      if (!inside(event.target as Node)) closeMenu();
    };

    // Escape returns the reader to the button they opened it from, so the
    // keyboard is where it was rather than at the top of the document.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      closeMenu();
      buttonRef.current?.focus();
    };

    /**
     * ⚠️ CAPTURE PHASE, and it is the whole reason this works.
     *
     * The app does not scroll the window: DefaultLayout puts the content in a
     * `flex h-screen overflow-hidden` shell with an `overflow-y-auto` column
     * inside it, so a listener on `window` never fires and the button would
     * slide up the screen with the panel left hanging where it was. A scroll
     * event does not bubble, but the capture phase still runs from the window
     * down to whatever scrolled, which is what reaches it.
     *
     * Its own list is exempt: the panel is `overflow-y-auto` too, and scrolling
     * through ten columns must not shut the panel being read.
     */
    const onScroll = (event: Event) => {
      if (panelRef.current?.contains(event.target as Node)) return;
      closeMenu();
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', closeMenu);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', closeMenu);
    };
  }, [menuOpen]);

  const toggleColumn = (key: string) => {
    // The last one stays: a table with no columns in it reads as a broken
    // report, not as a choice somebody made.
    if (String(key) === lastShownMenuKey) return;

    const next = hiddenColumns.includes(key)
      ? hiddenColumns.filter((entry) => entry !== key)
      : [...hiddenColumns, key];

    setHiddenColumns(next);
    writeHidden(storageKey, next);
  };

  const showAllColumns = () => {
    setHiddenColumns([]);
    writeHidden(storageKey, []);
  };

  /**
   * A heading or footing row, with the cells of hidden columns taken out.
   *
   * ⚠️ THESE ROWS ARE NOT BUILT FROM `columns` THE WAY THE BODY IS. A screen
   * hands over its own headerRows/footerRows, positioned the way HTML positions
   * any row: each cell covers as many columns as its colSpan says, counted from
   * the left. So a cell is dropped when the one column it covers is hidden, and
   * a spanning cell keeps its place with its colSpan cut by however many hidden
   * columns it covered.
   *
   * Without it a table keeps a heading or a totals bar one cell wider than its
   * own body -- the browser widens the table to fit and every figure slides a
   * column to the left of its heading.
   */
  const withoutHidden = <T extends { colSpan?: number }>(cells: T[]): T[] => {
    if (!hiddenColumns.length) return cells;

    const out: T[] = [];
    let index = 0;

    for (const cell of cells) {
      const span = Math.max(1, Number(cell.colSpan) || 1);
      const covered = allColumns.slice(index, index + span);
      const kept = covered.filter((column) => !hiddenColumns.includes(column.key)).length;

      index += span;

      if (kept === span) out.push(cell);
      else if (kept > 0) out.push({ ...cell, colSpan: kept });
    }

    return out;
  };

  /**
   * A screen's own first heading row: the one-column cell standing over the
   * serial column is headed "#" like the generated row. Only the first row --
   * a later row's cells start after whatever the first row's rowSpans hold.
   */
  const markSerialHeads = (cells: TableHeaderCell[]): SerialMarked[] => {
    let index = 0;
    return cells.map((headCell) => {
      const span = Math.max(1, Number(headCell.colSpan) || 1);
      const serial = span === 1 && Boolean(allColumns[index]) && isSerialColumn(allColumns[index]);
      index += span;
      return serial ? { ...headCell, serial } : headCell;
    });
  };

  const totalRows = rows.length;
  const pageSize = Number(chosenPerPage ?? perPage ?? 0);
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(totalRows / pageSize)) : 1;
  const startIndex = pageSize > 0 ? (page - 1) * pageSize : 0;
  const visibleData = pageSize > 0
    ? rows.slice(startIndex, page * pageSize)
    : rows;

  React.useEffect(() => {
    setPage(1);
  }, [totalRows, pageSize]);

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handlePageChange = (nextPage: number) => {
    setPage(Math.min(Math.max(nextPage, 1), totalPages));
  };

  return (
    <div className={`rounded-sm shadow-sm ${className || ""}`}>
      {/* The button sits ABOVE the table rather than floating over it: the
          column list is a setting for the table, and a panel over the headings
          would cover the very columns it was offering.

          The PANEL, though, is fixed-positioned rather than laid into the flow
          as it used to be. In the flow it pushed the table down the page every
          time it opened, and on a long report it opened above the fold and then
          scrolled away with the page it was setting up. */}
      {canHide || toolbarLeft || (pageSize > 0 && (pagerOnTop || perPageOptions?.length)) ? (
        <div ref={menuRef} className="flex flex-wrap items-center justify-between gap-2 px-2 pt-2">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            {toolbarLeft}
            {perPageOptions?.length && pageSize > 0 ? (
              <label className="inline-flex items-center gap-2 text-sm text-[rgb(var(--c-text-muted))]">
                <span>{i18n.t('uiLabel.Rows per page')}</span>
                <select
                  value={pageSize}
                  onChange={(event) => setChosenPerPage(Number(event.target.value))}
                  className={`${FIELD_HEIGHT} rounded-sm border border-[rgb(var(--c-border-strong))] bg-[rgb(var(--c-surface))] px-2 text-sm`}
                >
                  {Array.from(new Set([...(perPage ? [perPage] : []), ...perPageOptions])).sort((a, b) => a - b).map((size) => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </label>
            ) : null}
            {pagerOnTop && pageSize > 0 && totalRows > pageSize ? (
              <Pagination className="mt-0" currentPage={page} totalPages={totalPages} handlePageChange={handlePageChange} />
            ) : null}
          </div>
          {canHide ? (
          <button
            ref={buttonRef}
            type="button"
            onClick={() => (menuOpen ? closeMenu() : openMenu())}
            title="Show / hide columns"
            aria-label="Show or hide columns"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            className={rowActionClass('outline', 'gap-1 rounded-sm')}
          >
            <FiEye size={14} />
            Columns{hiddenCount ? ` (${hiddenCount})` : ''}
          </button>
          ) : null}
        </div>
      ) : null}

      {menuOpen && menuPos ? (
        <TableColumnsPanel
          columns={menuColumns}
          hiddenColumns={hiddenColumns}
          hiddenCount={hiddenCount}
          lastShownMenuKey={lastShownMenuKey}
          menuId={menuId}
          menuPos={menuPos}
          panelRef={panelRef}
          onToggle={toggleColumn}
          onShowAll={showAllColumns}
          sortingOn={sortingOn}
          sortedKey={sortedKey}
          sortedDir={sortedDir}
          onSortChange={onSortChange}
        />
      ) : null}

      <div
        ref={scrollRef}
        className={stickyHeader ? 'overflow-auto print:max-h-none! print:overflow-visible' : 'overflow-x-auto'}
        style={stickyHeader && scrollMax ? { maxHeight: scrollMax } : undefined}
      >
        {/* ⚠️ table-fixed IS IGNORED WHILE THE TABLE'S WIDTH IS AUTO -- min-w-full
            alone left the browser on the auto algorithm, so the columns' widths
            were overruled by their content and one long line in a cell squeezed
            every other column. A real width (the page's, or the columns' sum if
            larger) makes the <col> widths hold. A column with no width is counted
            at UNSIZED_COLUMN_PX so it shares what is left rather than vanishing. */}
        <table
          className={`min-w-full table-fixed lg:w-[max(100%,var(--table-w))] max-lg:table-auto text-left text-sm text-gray-700 dark:text-gray-300 ${tableClassName || ""}`}
          style={{ '--table-w': `${tableWidthPx(visibleColumns)}px`, ...tableStyle } as React.CSSProperties}
        >
          <colgroup>
            {visibleColumns.map((col) => (
              <col
                key={col.key}
                style={columnWidth(col) ? { width: columnWidth(col) } : undefined}
              />
            ))}
          </colgroup>

        <thead className={`${TABLE_HEAD} text-xs uppercase ${stickyHeader ? 'sticky top-0 z-10' : ''} ${theadClassName || ""}`}>
          {headerRows && headerRows.length > 0 ? (
            headerRows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {withoutHidden(rowIndex === 0 ? markSerialHeads(row) : row).map((headerCell, cellIndex) => (
                  <th
                    key={`${rowIndex}-${cellIndex}`}
                    colSpan={headerCell.colSpan}
                    rowSpan={headerCell.rowSpan}
                    className={
                      (headerCell as SerialMarked).serial
                        ? `${SERIAL_CELL} py-3 font-semibold align-middle ${cell} ${withoutWidth(headerCell.className)}`
                        : `px-3 py-3 font-semibold align-middle ${cell} ${headerCell.className || ""}`
                    }
                  >
                    {(headerCell as SerialMarked).serial ? '#' : headerCell.label}
                  </th>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              {visibleColumns.map((column) => (
                <th
                  key={column.key}
                  className={
                    isSerialColumn(column)
                      ? `${SERIAL_CELL} py-3 font-semibold align-middle ${cell} ${withoutWidth(column.headerClass)}`
                      : `px-3 py-3 font-semibold align-middle ${cell} ${column.headerClass || ""}`
                  }
                >
                  {isSerialColumn(column) ? '#' : column.header}
                </th>
              ))}
            </tr>
          )}
        </thead>

        <tbody className={`divide-y divide-[rgb(var(--c-border))] ${TABLE_BODY} ${tbodyClassName || ""}`}>
          {Array.isArray(visibleData) && visibleData.length > 0 ? (
            visibleData.map((row, rowIndex) => {
              const absoluteIndex = startIndex + rowIndex;
              const expansion = renderRowExpansion?.(row, absoluteIndex);
              const rowKey = getRowKey ? getRowKey(row, absoluteIndex) : absoluteIndex;

              return (
                <React.Fragment key={rowKey}>
                  <tr
                    {...(getRowProps ? getRowProps(row, absoluteIndex) : {})}
                    onClick={() => onRowClick?.(row, absoluteIndex)}
                    className={`transition-colors hover:bg-blue-50 dark:hover:bg-gray-700 ${
                      onRowClick ? "cursor-pointer " : ""
                    }${
                      typeof rowClassName === 'function'
                        ? rowClassName(row, absoluteIndex)
                        : rowClassName || ''
                    }`}
                  >
                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        className={
                          isSerialColumn(col)
                            ? `${SERIAL_CELL} py-2 align-middle ${cell} ${withoutWidth(col.cellClass)}`
                            : `truncate px-3 py-2 align-middle ${cell} ${col.cellClass || ""}`
                        }
                      >
                        {col.render ? col.render(row, absoluteIndex) : row[col.key]}
                      </td>
                    ))}
                  </tr>

                  {/* No hover tint and no row click: this is a panel that happens
                      to live in a table, not another record to act on. */}
                  {expansion ? (
                    <tr>
                      <td colSpan={visibleColumns.length} className="p-0">
                        {expansion}
                      </td>
                    </tr>
                  ) : null}
                </React.Fragment>
              );
            })
          ) : (
            <tr>
              <td
                colSpan={visibleColumns.length}
                className="py-4 text-center text-gray-500 dark:text-gray-400"
              >
                {noDataMessage || rl("No data found")}
              </td>
            </tr>
          )}
        </tbody>

        {footerRows && footerRows.length > 0 ? (
          <tfoot className={`${TABLE_FOOT} text-sm`}>
            {footerRows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {withoutHidden(row).map((footerCell, cellIndex) => (
                  <td
                    key={`${rowIndex}-${cellIndex}`}
                    colSpan={footerCell.colSpan}
                    rowSpan={footerCell.rowSpan}
                    className={`px-3 py-3 ${cell} ${footerCell.className || ""}`}
                  >
                    {footerCell.label}
                  </td>
                ))}
              </tr>
            ))}
          </tfoot>
        ) : null}
        </table>
      </div>
      {pageSize > 0 && totalRows > pageSize ? (
        <div className={`border-t ${TABLE_LINE} ${SURFACE} px-3 py-3 text-sm text-[rgb(var(--c-text-muted))]`}>
          {/* <span>
            Showing {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, totalRows)} of {totalRows}
          </span> */}
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            handlePageChange={handlePageChange}
          />
        </div>
      ) : null}
    </div>
  );
};

export default Table;
