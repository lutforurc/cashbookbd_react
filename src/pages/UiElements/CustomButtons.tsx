import LogoLoader from '../../common/Loader/LogoLoader';
import React from 'react';
import i18n from '../../i18n';
import {
  FiArrowLeft, FiArrowRight, FiCalendar, FiCheck, FiCheckCircle, FiCheckSquare, FiClock,
  FiDownload, FiEdit2, FiEye, FiPlay, FiPlus, FiPrinter, FiRefreshCw, FiRotateCcw, FiSave,
  FiSearch, FiSend, FiTool, FiTrash2, FiUpload, FiX,
} from 'react-icons/fi';
import { BUTTON_BASE, BUTTON_HEIGHT, BUTTON_VARIANT, ButtonVariant } from '../../theme/buttonStyles';

/** The row width below which a responsive label gives way to its icon. */
export type ResponsiveLabelAt = 'sm' | 'lg' | 'xl' | '2xl';

// Define the props for the Button component
interface ButtonProps {
  id?: string;
  name?: string;
  label?: string | number;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  buttonLoading?: boolean;
  icon?: React.ReactNode;
  onKeyDown?: (event: React.KeyboardEvent<HTMLButtonElement>) => void; // ✅ FIXED
  /**
   * Drops to the icon alone when the row is narrower than a container width:
   * `true` is 42rem (`@2xl`, a row of five), `'xl'` 36rem (a row of four),
   * `'lg'` 32rem (a row of three), `'sm'` 24rem (three small buttons). The row must carry `@container`. For button
   * rows that sit in a half-width column, where the labels stop fitting long
   * before the screen is small -- and stop needing to go at a width that
   * depends on how many buttons share the row.
   */
  responsiveLabel?: boolean | ResponsiveLabelAt;
  /**
   * A button inside a table row has to be shorter than one under a form. The
   * padding and the type size are chosen here rather than passed in through
   * className, because a px- utility handed to a button that already carries
   * one does not win -- tailwind decides that by its own order, not ours.
   */
  size?: 'sm' | 'md';
  /** Tooltip. Falls back to the label when the label itself is hidden. */
  title?: string;
  /**
   * What the button is for, said in colour: the ordinary action, the one the
   * screen exists for, or one that removes something.
   *
   * Left off, it stays the grey-turning-blue button the app is full of. Naming
   * it is what a screen should do instead of overriding the background with
   * `!important`, which is how the Sign In button used to get its brand blue.
   */
  variant?: ButtonVariant;
}
/**
 * One shape for a row of Save / Cancel / Delete buttons inside a table.
 *
 * The height is stated rather than left to the padding, so buttons carrying
 * different labels and icons cannot come out a pixel apart. The width is left
 * to the equal grid tracks they sit in -- pair this with `grid grid-cols-3`,
 * and keep a slot standing where a button is conditional, or the row shifts
 * sideways as that button comes and goes.
 */
export const ROW_ACTION_BUTTON_CLASS = 'h-7! w-full';

/**
 * The button every button in the app is made of.
 *
 * It renders a plain <button> and adds almost nothing: the transition, and the
 * cursor a disabled control should carry. Everything a call site passes --
 * classes, handlers, aria, type -- goes straight through, so moving a screen
 * onto this changes nothing about how it looks.
 *
 * What it changes is where the app's buttons are. There were four hundred
 * hand-written ones, and a change to how a button feels -- a focus ring, a
 * disabled state, a press animation -- had to be made four hundred times or
 * not at all. Made here, it reaches all of them.
 *
 * `variant` is the way out of bespoke classes: pass one and the shared colours
 * come with it. A call site that passes none keeps exactly the classes it has.
 *
 * `type` is deliberately not defaulted. A <button> inside a form submits it
 * unless told otherwise, and several forms in this app rely on that.
 */
export const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }
>(({ className = '', variant, children, ...rest }, ref) => (
  <button
    ref={ref}
    className={`${BUTTON_HEIGHT} transition-colors disabled:cursor-not-allowed ${
      variant ? BUTTON_VARIANT[variant] : ''
    } ${className}`}
    {...rest}
  >
    {children}
  </button>
));

Button.displayName = 'Button';

/**
 * A single icon that does something: edit a row, print it, close a panel.
 *
 * These were written by hand about a hundred and fifty times, each with its own
 * size, its own hover and its own idea of which colour means delete -- so the
 * same action looked different from one table to the next, and changing how any
 * of them looked meant finding them all.
 *
 * `tone` names the meaning rather than the colour, so the palette can move
 * without every screen being edited. `title` is not decoration: an icon with no
 * words needs it, and it becomes the accessible name too.
 */
export type IconButtonTone = 'default' | 'primary' | 'warning' | 'danger' | 'success' | 'muted';

const ICON_TONE: Record<IconButtonTone, string> = {
  default: 'text-[rgb(var(--c-text-muted))] hover:text-black dark:text-[rgb(var(--c-text-muted))] dark:hover:text-white',
  primary: 'text-primary hover:opacity-80',
  warning: 'text-warning hover:opacity-80',
  danger: 'text-danger hover:opacity-80',
  success: 'text-meta-3 hover:opacity-80',
  muted: 'text-slate-400 hover:text-slate-700 dark:hover:text-white',
};

interface IconButtonProps {
  icon: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** Said aloud by a screen reader, and shown on hover. Required for a reason. */
  title: string;
  tone?: IconButtonTone;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onClick,
  title,
  tone = 'default',
  disabled = false,
  type = 'button',
  className = '',
}) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    title={title}
    aria-label={title}
    className={`inline-flex items-center justify-center transition disabled:cursor-not-allowed disabled:opacity-40 ${ICON_TONE[tone]} ${className}`}
  >
    {icon}
  </button>
);

/**
 * One tab of a segmented control -- Attendance against Vouchers, and the like.
 *
 * The pair of states was being spelled out at every call site, which is how two
 * segmented controls on two screens ended up different heights with different
 * blues. Here the caller says which one is on.
 */
interface TabButtonProps {
  label: React.ReactNode;
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const TabButton: React.FC<TabButtonProps> = ({
  label,
  active,
  onClick,
  icon,
  disabled = false,
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={active}
    className={`${BUTTON_BASE} px-4 text-sm ${
      active
        ? 'bg-primary text-white'
        : 'bg-gray-100 text-[rgb(var(--c-text-muted))] hover:bg-gray-200 dark:bg-meta-4 dark:text-[rgb(var(--c-text-muted))] dark:hover:bg-gray-700'
    } ${className}`}
  >
    {icon ? <span className="mr-2 inline-flex items-center">{icon}</span> : null}
    {label}
  </button>
);

/**
 * The icon a button gets when its caller names none, read off its label: the
 * first word of the label that is listed here decides, English or Bangla, any
 * case. A label nothing here knows gets a plain tick.
 */
const LABEL_ICONS: [React.ComponentType<{ className?: string }>, string[]][] = [
  [FiPlay, ['run', 'process', 'generate', 'execute']],
  [FiCheckSquare, ['apply', 'show', 'load', 'filter', 'প্রয়োগ']],
  [FiEye, ['view', 'preview', 'দেখুন']],
  [FiSearch, ['search', 'find', 'খুঁজুন']],
  [FiSave, ['save', 'saving', 'update', 'submit', 'post', 'সেভ', 'সংরক্ষণ', 'আপডেট', 'হালনাগাদ', 'পোস্ট']],
  [FiRotateCcw, ['reset', 'রিসেট']],
  [FiRefreshCw, ['reload', 'refresh', 'রিফ্রেশ']],
  [FiPrinter, ['print', 'প্রিন্ট']],
  [FiPlus, ['add', 'new', 'যোগ']],
  [FiTrash2, ['delete', 'remove', 'discard', 'মুছুন']],
  [FiArrowLeft, ['back', 'ফিরে']],
  [FiArrowRight, ['next', 'পরের']],
  [FiCheckCircle, ['confirm', 'approve', 'receive', 'নিশ্চিত']],
  [FiDownload, ['download', 'export', 'excel', 'pdf', 'ডাউনলোড']],
  [FiUpload, ['upload', 'import', 'আপলোড']],
  [FiSend, ['send', 'পাঠান']],
  [FiEdit2, ['edit', 'editing', 'সম্পাদনা', 'এডিট']],
  [FiTool, ['fix', 'adjust']],
  [FiX, ['cancel', 'close', 'বাতিল', 'বন্ধ']],
  [FiClock, ['history']],
  [FiCalendar, ['date']],
];
const ICON_BY_WORD = new Map(LABEL_ICONS.flatMap(([Icon, words]) => words.map((w) => [w, Icon] as const)));

const defaultIconFor = (label: string) => {
  const word = label.toLowerCase().split(/[^\p{L}\p{M}]+/u).find((w) => ICON_BY_WORD.has(w));
  const Icon = (word && ICON_BY_WORD.get(word)) || FiCheck;
  return <Icon className="h-5 w-5" />;
};

// Button component definition

export const ButtonLoading: React.FC<ButtonProps> = ({
  id,
  name,
  label,
  onClick,
  disabled = false,
  className = '',
  type = 'button',
  icon,
  onKeyDown,
  buttonLoading = false,
  responsiveLabel = false,
  size = 'md',
  title,
  variant = 'default',
}) => {
  const safeLabel = typeof label === 'string' || typeof label === 'number' ? String(label) : '';

  const resolvedIcon = icon ? icon : defaultIconFor(safeLabel);
  const hasLabel = safeLabel.trim().length > 0;
  const isSmall = size === 'sm';

  // Without a label on show, the button only has to hold its icon — and the
  // name it lost is worth keeping as a tooltip.
  // The width is the row's own (a `@container`), not the screen's: it was
  // `xl:`, the viewport, and a sidebar left the row half as wide as the screen
  // said -- labels showed and the row wrapped anyway. Written out per size
  // rather than built from a string, because tailwind only emits a class it
  // can read in the source. Icon alone, the button keeps the 52px an
  // icon-only PrintButton has.
  const at: ResponsiveLabelAt | null = responsiveLabel === true ? '2xl' : responsiveLabel || null;
  const RESPONSIVE = {
    sm: { sm: 'px-1.5 @sm:px-2 py-1', md: 'min-w-13 px-2 @sm:px-5', label: 'hidden @sm:inline', icon: '@sm:mr-2' },
    lg: { sm: 'px-1.5 @lg:px-2 py-1', md: 'min-w-13 px-2 @lg:px-5', label: 'hidden @lg:inline', icon: '@lg:mr-2' },
    xl: { sm: 'px-1.5 @xl:px-2 py-1', md: 'min-w-13 px-2 @xl:px-5', label: 'hidden @xl:inline', icon: '@xl:mr-2' },
    '2xl': { sm: 'px-1.5 @2xl:px-2 py-1', md: 'min-w-13 px-2 @2xl:px-5', label: 'hidden @2xl:inline', icon: '@2xl:mr-2' },
  } as const;
  const paddingClass = isSmall
    ? (at ? RESPONSIVE[at].sm : 'px-2 py-1')
    : (at ? RESPONSIVE[at].md : 'px-5');
  const textClass = isSmall ? 'text-xs' : 'text-sm';
  const labelClass = at ? RESPONSIVE[at].label : '';
  const iconSpacing = hasLabel ? (at ? RESPONSIVE[at].icon : 'mr-2') : '';

  return (
    <button
      id={id}
      name={name}
      type={type}
      onClick={onClick}
      disabled={disabled || buttonLoading}
      onKeyDown={onKeyDown}
      title={title ?? (responsiveLabel && hasLabel ? safeLabel : undefined)}
      className={`${BUTTON_BASE} ${BUTTON_VARIANT[variant]} ${textClass} ${paddingClass} ${className}`}
    >
      <span className="flex items-center">
        {/* The icon keeps its box while loading: the spinner is laid over it and
            the icon is only hidden, not removed. Swapping one for the other made
            the icon and the label jump sideways on every click, because a
            spinner is not the width of the icon it replaced. */}
        <span className={`${iconSpacing} relative inline-flex items-center`}>
          <span className={buttonLoading ? 'invisible inline-flex items-center' : 'inline-flex items-center'}>
            {resolvedIcon}
          </span>
          {buttonLoading ? (
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner small={isSmall} className="mr-0" />
            </span>
          ) : null}
        </span>
        {hasLabel ? <span className={labelClass}>{safeLabel}</span> : null}
      </span>
    </button>
  );
};

export const ButtonSuccess: React.FC<ButtonProps> = ({
  label,
  onClick,
  disabled = false,
  className = '',
  type = 'button',
  onKeyDown,
}) => {
  return (
    <>
      <button
        type={type}
        onClick={onClick}
        disabled={disabled}
        onKeyDown={onKeyDown}
        className={`${BUTTON_HEIGHT} text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:bg-blue-400 font-medium rounded-lg text-sm px-5 text-center dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800 inline-flex items-center ${className}`}
      >
        {label}
      </button>
    </>
  );
};

type PrintButtonProps = {
  label?: string; // optional
  onClick?: (() => void) | React.MouseEventHandler<HTMLButtonElement>; // flexible
  className?: string; // optional
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  /** Passed straight through to ButtonLoading -- see ButtonProps above. */
  size?: 'sm' | 'md';
  responsiveLabel?: boolean | ResponsiveLabelAt;
  title?: string;
};

/**
 * Print, drawn by ButtonLoading rather than beside it.
 *
 * This used to be its own copy of the same markup, and the copy had drifted.
 * The printer icon carried no size, so where every other button showed a 20px
 * icon this one showed a 1em icon that shrank with the type size. The label sat
 * as a bare text node instead of the span its neighbours wrap it in, which puts
 * it in the flex row as an anonymous item and lines it up by different rules.
 * And the size, responsive-label and tooltip behaviour that was added to
 * ButtonLoading never reached here, so Print stayed at full width on a narrow
 * screen while the buttons either side of it collapsed to their icons.
 *
 * Delegating settles all of it at once across the sixty-odd places this is
 * used, and leaves nothing to drift apart again.
 *
 * The opacity is the one thing added rather than inherited: Print is routinely
 * disabled until a report has data, and a cursor change alone left the button
 * looking ready when it was not.
 */
export const PrintButton: React.FC<PrintButtonProps> = ({
  label = '',
  onClick = () => { },
  className = '',
  type = 'button',
  disabled = false,
  size,
  responsiveLabel,
  title,
}) => (
  <ButtonLoading
    label={label}
    onClick={onClick}
    type={type}
    disabled={disabled}
    icon={<FiPrinter className="h-5 w-5" />}
    size={size}
    responsiveLabel={responsiveLabel}
    // An icon-only Print still names itself: the tooltip, and what Ctrl+P
    // (components/utils/hooks/useCtrlUUpdate.ts) finds the button by.
    title={title ?? (label.trim() ? undefined : i18n.t('uiLabel.Print'))}
    // With no label the button is 52px wide with the icon centred: wider than
    // a square, which the owner found too small beside the Rows and Font boxes,
    // narrower than the 60px the label padding gave a 20px icon. The screens
    // each used to guess a px- for this, none of them the same.
    // `print-btn` marks it for the phone layout of the print controls (style.css).
    className={`print-btn ${label.trim() ? '' : 'min-w-13 px-0!'} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
  />
);

interface DeleteButtonProps {
  label?: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

export const DeleteButton: React.FC<DeleteButtonProps> = ({
  label = "Confirm",
  onClick,
  loading = false,
  disabled = false,
  className = "",
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`${BUTTON_HEIGHT} text-white focus:outline-none font-medium text-sm px-5 text-center rounded inline-flex items-center justify-center ${className}`}
    >
      <span className="flex items-center">
        {loading ? (
          <>
            <Spinner />
            {label}
          </>
        ) : (
          <>
            <FiCheck className="text-white text-lg mr-2" />
            {label}
          </>
        )}
      </span>
    </button>
  );
};


const Spinner = ({ small = false, className = 'mr-2' }: { small?: boolean; className?: string }) => (
  <LogoLoader size={small ? 14 : 20} className={`shrink-0 text-white ${className}`} />
);
