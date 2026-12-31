import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FIELD_HELP,
  FIELD_LABEL,
  FIELD_TOOLTIP,
  FIELD_TOOLTIP_CARET_RIGHT,
  FIELD_TOOLTIP_CARET_UP,
  FieldSize,
  fieldClass,
} from '../../../theme/fieldStyles';
import { useTranslation } from 'react-i18next';
import { toLatinDigits, toLocalDigits } from '../../../i18n/mapper';
import { Input } from './FormControls';
import InputDatePicker from './DatePicker';
import { NEGATIVE_VALUE_MESSAGE, isNegativeNumeric } from '../utils-functions/nonNegative';

interface InputElementProps {
  id?: string;
  name?: string;
  label?: React.ReactNode;
  value?: string | number;
  title?: React.ReactNode;
  titleClassName?: string;
  /**
   * Which side the tooltip sits on. Beneath the field by default. `left` is for
   * a field in a strip that scrolls, where a bubble hanging below would earn
   * the strip a scrollbar -- see FIELD_TOOLTIP_LEFT.
   */
  titlePlacement?: 'bottom' | 'left';
  placeholder?: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  /** Paired with onBlur by fields that show one thing at rest and another while edited. */
  onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void;
  className?: string;
  type?: string;
  disabled?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  pattern?: string;
  list?: string;
  autoComplete?: string;
  required?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  /**
   * A line under the box saying what the value is for. Unlike `title`, which
   * hides in a tooltip until hovered, this is read without being looked for --
   * which is what a setting somebody meets once a year needs.
   */
  description?: React.ReactNode;
  /** Extra classes on the field's outer box (the input takes className). */
  wrapperClassName?: string;
  /**
   * One of the four heights the app actually uses, instead of passing `h-9.5`
   * through `className`. Left off, the field keeps the size it has always had.
   */
  size?: FieldSize;
  /**
   * Lets this box hold a negative number without the red refusal. Only for a
   * party's or money account's opening balance, where a negative is a credit;
   * the server allows it on exactly those fields (RejectNegativeNumbers).
   */
  allowNegative?: boolean;
  /** Read-only text drawn at the right end inside the box; not part of the value. */
  suffix?: React.ReactNode;
  /**
   * Shows the digits as Bangla digits while the screen is Bangla. The box then
   * is a text box (a number box cannot show them), and what is typed, Bangla or
   * Latin, reaches onChange as Latin digits, so nothing that parses it changes.
   */
  localDigits?: boolean;
  /** Keeps the on-screen translator off this box's hint: a bilingual field's English side. */
  noUiTranslate?: boolean;
}

const TextInputElement: React.FC<InputElementProps> = ({
  id = '',
  name = '',
  label = '',
  value = '',
  title = '',
  titleClassName = '',
  titlePlacement = 'bottom',
  placeholder,
  onChange,
  onKeyDown,
  onBlur,
  onFocus,
  className = '',
  type = 'text',
  disabled = false,
  inputMode,
  pattern,
  list,
  autoComplete,
  required,
  min,
  max,
  step,
  description,
  wrapperClassName = '',
  size,
  allowNegative = false,
  suffix,
  // A box of figures reads in Bangla digits on a Bangla screen unless told not to: a number box, a
  // phone box, and a text box that holds nothing but figures (a phone, an amount, a code). Words are
  // left alone, and what is handed on is always Latin digits.
  noUiTranslate = false,
  localDigits = type === 'number' || type === 'tel' || (type === 'text' && /^[0-9০-৯\s+\-.,/:()]*$/.test(String(value ?? ''))),
}) => {
  const { i18n } = useTranslation();
  const local = (i18n.language || 'en') !== 'en';
  const bangla = localDigits && local;
  // No placeholder given: say what to enter, from the label ("শিফটের নাম লিখুন"),
  // rather than the same "Enter Text" in every box.
  if (placeholder === undefined) {
    const named = typeof label === 'string' ? label.replace(/\s*\*\s*$/, '').trim() : '';
    placeholder = !named
      ? 'Enter Text'
      : local && /[\u0980-\u09FF]/.test(named)
        ? `${named} লিখুন`
        : `Enter ${named}`;
  }
  if (bangla) {
    const latinChange = onChange;
    onChange = (event) => {
      event.target.value = toLatinDigits(event.target.value);
      latinChange(event);
    };
    value = toLocalDigits(String(value ?? ''), 'local');
    if (type === 'number') {
      type = 'text';
      inputMode = inputMode ?? 'decimal';
    }
  }
  const hasSuffix = suffix !== undefined && suffix !== null && suffix !== '';
  const nativeDateTimeClass = ['date', 'time', 'datetime-local', 'month'].includes(type)
    ? 'native-date-time-input'
    : '';

  /*
   * A field holding a negative number says so against itself, here, rather than
   * at save time.
   *
   * ⚠️ IT ASKS THE VALUE, NOT THE `type`. Most of this app's money boxes are
   * plain text inputs -- "Received Amount", "Discount Amount", a service charge
   * -- because they only ever hold digits; only a few declare `type="number"`.
   * Keying the rule off `type` left exactly those boxes silent, which is how a
   * form came to show the error under Quantity and none under the received
   * amount beside it. What decides it is whether the whole value READS as a
   * negative number: "14-261000019", a date and a phone number carry hyphens and
   * are not numbers, so they are untouched, while "-60000" is caught whatever
   * the box calls itself.
   *
   * A disabled box is left alone -- it is showing a figure, not taking one, and
   * the rule is over what a person may ENTER.
   */
  const negative = !disabled && !allowNegative && isNegativeNumeric(toLatinDigits(String(value ?? '')));

  // Where the bubble is on screen, or null when it is not shown. Measured from
  // the field at the moment of hover rather than laid out beside it: drawn into
  // the body, the bubble is no longer inside whatever the field is inside, so a
  // toolbar that scrolls cannot be made to scroll further by it, and a panel
  // that clips cannot cut it in half.
  const anchor = useRef<HTMLDivElement>(null);
  const [bubble, setBubble] = useState<{ top: number; left: number } | null>(null);

  const showTooltip = () => {
    const box = anchor.current?.getBoundingClientRect();
    if (!box || !title) return;

    // The bubble is at most 20rem wide (FIELD_TOOLTIP). Keep it inside the
    // viewport: a field near either edge used to hang half a tooltip off the
    // screen, and a `left` placement lost almost all of it.
    const width = Math.min(320, window.innerWidth - 16);
    const rawLeft =
      titlePlacement === 'left' ? box.left - 10 : box.left + box.width / 2;
    const left =
      titlePlacement === 'left'
        ? Math.max(8 + width, Math.min(rawLeft, window.innerWidth - 8))
        : Math.min(
            Math.max(rawLeft, 8 + width / 2),
            window.innerWidth - 8 - width / 2,
          );

    setBubble({
      top: titlePlacement === 'left' ? box.top + box.height / 2 : box.bottom + 10,
      left,
    });
  };
  const hideTooltip = () => setBubble(null);

  // Fixed to the viewport, so anything that moves the field underneath it
  // leaves the bubble pointing at empty air. Cheaper to take it away than to
  // follow the field around.
  useEffect(() => {
    if (!bubble) return undefined;
    window.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('resize', hideTooltip);
    return () => {
      window.removeEventListener('scroll', hideTooltip, true);
      window.removeEventListener('resize', hideTooltip);
    };
  }, [bubble]);

  return (
    <div className={`text-left flex flex-col ${wrapperClassName}`}>
      <label htmlFor={id || name} className={FIELD_LABEL}>
        {label}
      </label>

      <div
        ref={anchor}
        className="relative"
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocusCapture={showTooltip}
        onBlurCapture={hideTooltip}
      >
        <Input
          id={id}
          name={name}
          value={value}
          aria-label={typeof title === 'string' && title ? title : name || id || undefined}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          onFocus={onFocus}
          type={type}
          {...(bangla ? { 'data-local-digits': '' } : {})}
          {...(noUiTranslate ? { 'data-no-i18n': '' } : {})}
          placeholder={placeholder}
          disabled={disabled}
          inputMode={inputMode}
          pattern={pattern}
          list={list}
          autoComplete={autoComplete}
          required={required}
          min={min}
          max={max}
          step={step}
          aria-invalid={negative || undefined}
          className={fieldClass(
            size,
            `w-full ${nativeDateTimeClass} ${negative ? 'border-danger' : ''} ${className}`,
          )}
          style={{
            // Room for exactly the suffix, so a narrow box keeps the rest for typing.
            ...(hasSuffix
              ? { paddingRight: `calc(${String(suffix).length}ch + 1rem)` }
              : {}),
            ...(type === 'number'
              ? {
                  appearance: 'textfield',
                  MozAppearance: 'textfield',
                }
              : {}),
          }}
        />
        {hasSuffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center whitespace-nowrap bg-transparent text-sm font-medium text-[rgb(var(--c-gray-700))] dark:text-[rgb(var(--c-gray-300))]">
            {suffix}
          </span>
        ) : null}
      </div>

      {negative ? (
        <p role="alert" className="mt-1 text-sm text-danger">
          {NEGATIVE_VALUE_MESSAGE}
        </p>
      ) : null}

      {title && bubble
        ? createPortal(
            <div
              role="tooltip"
              style={{
                position: 'fixed',
                top: bubble.top,
                left: bubble.left,
                // Centred under the field, or ended at its left edge.
                transform:
                  titlePlacement === 'left'
                    ? 'translate(-100%, -50%)'
                    : 'translateX(-50%)',
                zIndex: 9999,
              }}
              className={`${FIELD_TOOLTIP} ${titleClassName}`}
            >
              <span
                className={
                  titlePlacement === 'left'
                    ? FIELD_TOOLTIP_CARET_RIGHT
                    : FIELD_TOOLTIP_CARET_UP
                }
              />
              {title}
            </div>,
            document.body,
          )
        : null}

      {description ? (
        <p className={FIELD_HELP}>{description}</p>
      ) : null}
    </div>
  );
};

/** 'YYYY-MM-DD' (what a date box holds) to a local Date, or null. */
const parseIsoDate = (value: unknown): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

const isoDate = (date: Date | null): string =>
  date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    : '';

/**
 * A `type="date"` box drawn as the app's own calendar, which follows the
 * screen's language -- the browser's native one is drawn in the browser's own
 * language whatever the app is set to. Callers keep their 'YYYY-MM-DD' string:
 * onChange still gets an event whose target carries name and value.
 */
const DateInputElement: React.FC<InputElementProps> = ({ id = '', name = '', label = '', value = '', placeholder, onChange, className = '', disabled = false }) => {
  const change = (date: Date | null) =>
    onChange({ target: { name, id, value: isoDate(date) }, currentTarget: { name, id, value: isoDate(date) } } as unknown as React.ChangeEvent<HTMLInputElement>);

  return (
    <InputDatePicker
      id={id}
      name={name}
      label={typeof label === 'string' ? label : undefined}
      placeholder={placeholder}
      selectedDate={parseIsoDate(value)}
      setSelectedDate={change}
      setCurrentDate={() => undefined}
      className={className}
      disabled={disabled}
      isClearable
    />
  );
};

const InputElement: React.FC<InputElementProps> = (props) =>
  props.type === 'date' ? <DateInputElement {...props} /> : <TextInputElement {...props} />;

export default InputElement;
