import React from 'react';
import ReactDatePicker, { registerLocale } from 'react-datepicker';
import { bn as banglaLocale } from 'date-fns/locale';
import { isValid as isValidDate, parse as parseDate } from 'date-fns';
import 'react-datepicker/dist/react-datepicker.css';
import { FIELD_BASE, FIELD_LABEL } from '../../../theme/fieldStyles';
import { useLanguage } from '../../../i18n/useLanguage';
import { toLatinDigits, toLocalDigits } from '../../../i18n/mapper';
import { datePickerFormat } from '../utils-functions/appDate';
import { useTranslation } from 'react-i18next';
import DatePresets from './DatePresets';

// The calendar's month names and weekday headings come from a date-fns locale,
// so Bangla is registered once and drawn when the screen is in Bangla.
registerLocale('bn', banglaLocale);

// react-datepicker 7 ships no `exports` map, and under Vite 8's rolldown its
// default import can arrive as the module object rather than the component —
// "Element type is invalid ... got: object" on every screen with a date field.
// Unwrap one level when that happens; under Vite 4 this is a no-op.
const DatePicker: typeof ReactDatePicker =
  ((ReactDatePicker as any).default ?? ReactDatePicker) as typeof ReactDatePicker;

/**
 * The date field's own input: a date reads in Bangla digits ("২৪/১১/২০২৬") while the
 * screen is in a local language -- at rest AND while it is clicked into and typed in.
 *
 * ⚠️ The picker parses whatever its input holds, and it parses Latin digits only. So on a
 * plain date field (`typeFormat`) this input keeps what is typed itself: it shows it in
 * Bangla digits, reads it as Latin, and hands the picker a finished Date (`onTyped`) --
 * the picker's own text handling is not used. Every other field (month, year, time, an
 * English screen) is left to the picker. The date handed to the caller is a Date object,
 * never a formatted string.
 */
const BanglaDateInput = React.forwardRef<HTMLInputElement, any>((props, ref) => {
  const { code } = useLanguage();
  // Bangla only: another local language must not get Bangla digits.
  const local = code === 'bn';
  // What is being typed, or null while the picker's own value is shown.
  const [text, setText] = React.useState<string | null>(null);
  const { onBlur, onChange, value, keepLocalDigits, typeFormat, onTyped, ...rest } = props;
  const raw = value == null ? '' : String(value);
  const own = local && Boolean(typeFormat);

  // A date chosen in the calendar (or committed from the typing) replaces the typed text.
  React.useEffect(() => setText(null), [raw]);

  const shown = text ?? (local ? toLocalDigits(raw, code) : raw);

  return (
    <input
      {...rest}
      ref={ref}
      value={shown}
      {...(own ? { 'data-local-digits': '' } : {})}
      onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
        if (!own) {
          onChange?.(event);
          return;
        }
        const latin = toLatinDigits(event.target.value);
        setText(toLocalDigits(latin, code));
        if (latin.trim() === '') {
          onTyped(null);
          return;
        }
        const date = parseDate(latin, typeFormat, new Date());
        if (isValidDate(date)) onTyped(date);
      }}
      onBlur={(event: React.FocusEvent<HTMLInputElement>) => {
        setText(null);
        onBlur?.(event);
      }}
    />
  );
});
BanglaDateInput.displayName = 'BanglaDateInput';

interface DatePickerProps {
  id?: string; // ID for the date picker component
  name?: string; // Name for the date picker component
  selectedDate?: Date | null;
  setSelectedDate: (date: Date | null) => void;
  setCurrentDate: (date: Date | null) => void;
  className?: string; // Additional class name for the date picker component (optional)
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void; // Optional onKeyDown prop
  label?: string; // Label for the date picker component
  placeholder?: string; // Placeholder text for the date picker input
  month?: boolean; // Show month/year picker instead of date picker
  /** With `month`: whole month names ("জানুয়ারি", "January") instead of the short ones ("জানু"). */
  fullMonth?: boolean;
  /** A year alone (2025, 2026) -- for reports kept by calendar year. */
  year?: boolean;
  /** Also pick a time — for fields that schedule something, not just date it. */
  showTime?: boolean;
  disabled?: boolean;
  /** Show the built-in clear (×) so an optional date can be emptied again. */
  isClearable?: boolean;
  /** Earliest day the calendar will offer, when a field has a lower bound. */
  minDate?: Date | null;
  /** Given on a report's Start Date: offers ready-made ranges that set both ends. */
  onRange?: (from: Date, to: Date) => void;
}

const InputDatePicker: React.FC<DatePickerProps> = ({ selectedDate, setSelectedDate, setCurrentDate, className, id, name, onKeyDown, label, placeholder, month = false, fullMonth = false, year = false, showTime = false, disabled = false, isClearable = false, minDate = null, onRange }) => {
  const datePickerRef = React.useRef<ReactDatePicker>(null);
  const { code } = useLanguage();
  const { t } = useTranslation();
  const safeSelectedDate =
    selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime()) ? selectedDate : null;

  /**
   * ⚠️ A HALF-TYPED YEAR IS NOT A DATE.
   *
   * The box parses on every keystroke against dd/MM/yyyy, and `yyyy` happily
   * reads what is left mid-edit: backspace once through 20/07/2026 and "202" is
   * the year 202, a perfectly valid date somewhere in the third century. It was
   * committed to the state and read back as 20/07/0202 -- the field appeared to
   * corrupt itself under a single keypress.
   *
   * So a date is only taken when its year is one a ledger could be about.
   * Anything else is left uncommitted: react-datepicker goes on showing exactly
   * what was typed, the state keeps the last real date, and the moment the
   * fourth digit lands the value is taken as normal.
   *
   * ⚠️ Null is NOT rejected. Clearing the box is a thing people do on purpose --
   * a filter with no date on it is a question worth asking -- and refusing it
   * would be the other half of the same complaint.
   */
  const plausible = (date: Date | null) => {
    if (date === null) return true;

    const year = date.getFullYear();

    return year >= 1900 && year <= 2200;
  };

  const handleDateChange = (date: Date | null) => {
    if (!plausible(date)) return;

    setSelectedDate(date);
    setCurrentDate(date);

    // With a time to pick as well, closing on the first click would end the
    // job halfway — the calendar stays open until the clock is set too.
    if (!showTime) {
      datePickerRef.current?.setOpen(false);
    }
  };

  const openCalendar = () => {
    if (disabled) return;
    window.setTimeout(() => {
      datePickerRef.current?.setOpen(true);
    }, 0);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter') {
      // Enter on an EMPTY box is the quick "today". With a date typed in, Enter
      // keeps that date -- it used to be replaced by today, silently (owner,
      // 2 Dec 2026). The typed date is already committed by onChange.
      const typed = String((event.target as HTMLInputElement)?.value ?? '').trim();
      if (typed === '') {
        const today = new Date();
        setSelectedDate(today);
        setCurrentDate(today);
      }
      datePickerRef.current?.setOpen(false);
    }

    onKeyDown?.(event as React.KeyboardEvent<HTMLInputElement>);
  };

  return (
    <div className='date-field w-full'>
      <label className={`${FIELD_LABEL} text-sm`} htmlFor={id}>{label}</label>
      <DatePicker
        ref={datePickerRef}
        id={id}
        name={name || id}
        // Only a Bangla screen gets the Bangla calendar; every other language reads English.
        locale={code === 'bn' ? 'bn' : undefined}
        selected={safeSelectedDate}
        onChange={handleDateChange} // Update state when a new date is selected
        onFocus={openCalendar}
        onInputClick={openCalendar}
        dateFormat={year ? 'yyyy' : month ? (fullMonth ? 'MMMM yyyy' : 'MMM yyyy') : showTime ? `${datePickerFormat()} HH:mm` : datePickerFormat()} // The branch's Date Format
        showTimeSelect={showTime}
        timeFormat="HH:mm"
        timeIntervals={15}
        timeCaption={t('shellUi.time')}
        peekNextMonth
        placeholderText={placeholder ? placeholder : t('shellUi.enterValidDate')}
        wrapperClassName="w-full"
        // Opened from the field's left edge: centred under it, the wider month
        // calendar reached left past the field and slid under the sidebar.
        popperPlacement="bottom-start"
        popperClassName={`${month ? 'cashbook-month-picker-popper' : year ? 'cashbook-year-picker-popper' : 'cashbook-date-picker-popper'}${code === 'bn' ? ' cashbook-picker-bn' : ''}`}
        calendarClassName={month ? 'cashbook-month-picker' : year ? 'cashbook-year-picker' : undefined}
        dropdownMode="select"
        onKeyDown={handleKeyDown}
        shouldCloseOnSelect
        disabled={disabled}
        isClearable={isClearable}
        minDate={minDate ?? undefined}
        customInput={<BanglaDateInput keepLocalDigits={month && fullMonth} typeFormat={!month && !year && !showTime ? datePickerFormat() : undefined} onTyped={handleDateChange} />}
        className={`${FIELD_BASE} pl-3 ${className ?? ''}`}
        showMonthYearPicker={month}
        showFullMonthYearPicker={month && fullMonth}
        showYearPicker={year}
        showMonthDropdown={!month && !year}
        showYearDropdown={!year}
      >
        {onRange ? (
          <DatePresets
            onPick={(from, to) => {
              onRange(from, to);
              datePickerRef.current?.setOpen(false);
            }}
          />
        ) : null}
      </DatePicker>
      <style>
        {`
            .cashbook-date-picker-popper,
            .cashbook-month-picker-popper,
            .cashbook-year-picker-popper {
              z-index: 9999;
            }

            /* A Bangla calendar reads its month and day names in Bangla, so it
               is drawn in the Bangla face the rest of the app falls back to.
               Satoshi carries no Bangla glyphs. Any other language keeps the
               app's own face. */
            .cashbook-picker-bn,
            .cashbook-picker-bn * {
              font-family: 'NikoshBAN', sans-serif;
            }

            /* react-datepicker ships a light-only stylesheet, so on a dark page
               the calendar opened as a white card with black text — the one
               bright rectangle on the screen. Tailwind runs in class mode, so
               these hang off html.dark and leave the light theme untouched. */
            .dark .react-datepicker {
              background-color: rgb(var(--c-boxdark));
              border-color: rgb(var(--c-form-strokedark));
              color: rgb(var(--c-gray-200));
            }

            .dark .react-datepicker__header {
              background-color: rgb(var(--c-form-input));
              border-bottom-color: rgb(var(--c-form-strokedark));
            }

            .dark .react-datepicker__current-month,
            .dark .react-datepicker-time__header,
            .dark .react-datepicker__day-name,
            .dark .react-datepicker__day,
            .dark .react-datepicker__month-text,
            .dark .react-datepicker__year-text,
            .dark .react-datepicker-year-header,
            .dark .react-datepicker__time-name {
              color: rgb(var(--c-gray-200));
            }

            /* Days spilling in from the neighbouring month stay legible but
               clearly not part of this month. */
            .dark .react-datepicker__day--outside-month {
              color: rgb(var(--c-gray-400));
            }

            .dark .react-datepicker__day:hover,
            .dark .react-datepicker__month-text:hover,
            .dark .react-datepicker__year-text:hover {
              background-color: rgb(var(--c-form-strokedark));
              color: rgb(var(--c-white));
            }

            .dark .react-datepicker__day--selected,
            .dark .react-datepicker__day--keyboard-selected,
            .dark .react-datepicker__month-text--selected,
            .dark .react-datepicker__month-text--keyboard-selected,
            .dark .react-datepicker__year-text--selected,
            .dark .react-datepicker__year-text--keyboard-selected {
              background-color: rgb(var(--c-blue-500));
              color: rgb(var(--c-white));
            }

            .dark .react-datepicker__day--today,
            .dark .react-datepicker__month-text--today,
            .dark .react-datepicker__year-text--today {
              font-weight: 700;
              color: rgb(var(--c-blue-300));
            }

            .dark .react-datepicker__day--disabled {
              color: rgb(var(--c-gray-500));
            }

            /* The time column that appears beside the calendar when a field
               schedules something rather than just dating it. */
            .dark .react-datepicker__time-container,
            .dark .react-datepicker__time-container .react-datepicker__time {
              background-color: rgb(var(--c-boxdark));
              border-left-color: rgb(var(--c-form-strokedark));
            }

            .dark .react-datepicker__time-list-item {
              color: rgb(var(--c-gray-200));
            }

            .dark .react-datepicker__time-list-item:hover {
              background-color: rgb(var(--c-form-strokedark)) !important;
            }

            .dark .react-datepicker__time-list-item--selected {
              background-color: rgb(var(--c-blue-500)) !important;
              color: rgb(var(--c-white));
            }

            /* The month and year selects sit inside the header and would
               otherwise render as white boxes on the dark card. */
            .dark .react-datepicker__month-select,
            .dark .react-datepicker__year-select,
            .dark .react-datepicker__month-year-select {
              background-color: rgb(var(--c-boxdark));
              border: 1px solid rgb(var(--c-form-strokedark));
              color: rgb(var(--c-gray-200));
            }

            .dark .react-datepicker__navigation-icon::before,
            .dark .react-datepicker__year-read-view--down-arrow,
            .dark .react-datepicker__month-read-view--down-arrow {
              border-color: rgb(var(--c-bodydark2));
            }

            .dark .react-datepicker__navigation:hover *::before {
              border-color: rgb(var(--c-white));
            }

            /* The little arrow joining the popup to the input. */
            .dark .react-datepicker__triangle::before {
              border-bottom-color: rgb(var(--c-form-strokedark)) !important;
              border-top-color: rgb(var(--c-form-strokedark)) !important;
            }

            .dark .react-datepicker__triangle::after {
              border-bottom-color: rgb(var(--c-form-input)) !important;
              border-top-color: rgb(var(--c-boxdark)) !important;
            }

            /* The Modern (brand) look, light half: the calendar takes the
               app's surface and ink, its header is the navy top bar, and the
               chosen day is the navy button. Every colour is a token, so a
               colour the user saved on the theme form is followed too. The
               dark half is left to the .dark rules above. */
            html[data-design='brand']:not(.dark) .react-datepicker {
              background-color: rgb(var(--c-surface));
              border-color: rgb(var(--c-border));
              color: rgb(var(--c-text));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__header {
              background-color: rgb(var(--c-header));
              border-bottom-color: rgb(var(--c-header));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__current-month,
            html[data-design='brand']:not(.dark) .react-datepicker-time__header,
            html[data-design='brand']:not(.dark) .react-datepicker-year-header,
            html[data-design='brand']:not(.dark) .react-datepicker__header .react-datepicker__day-name {
              color: rgb(var(--c-white));
            }

            /* Modern theme: the month and year selects sit on the dark-blue
               header; give them a light box so their text stays readable. */
            html[data-design='brand']:not(.dark) .react-datepicker__month-select,
            html[data-design='brand']:not(.dark) .react-datepicker__year-select,
            html[data-design='brand']:not(.dark) .react-datepicker__month-year-select {
              background-color: rgb(var(--c-white));
              border: 1px solid rgb(var(--c-white));
              color: rgb(var(--c-text));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__navigation-icon::before {
              border-color: rgb(var(--c-white));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__day,
            html[data-design='brand']:not(.dark) .react-datepicker__month-text,
            html[data-design='brand']:not(.dark) .react-datepicker__year-text,
            html[data-design='brand']:not(.dark) .react-datepicker__time-list-item {
              color: rgb(var(--c-text));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__day--outside-month,
            html[data-design='brand']:not(.dark) .react-datepicker__day--disabled {
              color: rgb(var(--c-text-muted));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__day:hover,
            html[data-design='brand']:not(.dark) .react-datepicker__month-text:hover,
            html[data-design='brand']:not(.dark) .react-datepicker__year-text:hover {
              background-color: rgb(var(--c-table-head));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__day--today,
            html[data-design='brand']:not(.dark) .react-datepicker__month-text--today,
            html[data-design='brand']:not(.dark) .react-datepicker__year-text--today {
              font-weight: 700;
              color: rgb(var(--c-primary));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__day--selected,
            html[data-design='brand']:not(.dark) .react-datepicker__day--keyboard-selected,
            html[data-design='brand']:not(.dark) .react-datepicker__month-text--selected,
            html[data-design='brand']:not(.dark) .react-datepicker__month-text--keyboard-selected,
            html[data-design='brand']:not(.dark) .react-datepicker__year-text--selected,
            html[data-design='brand']:not(.dark) .react-datepicker__year-text--keyboard-selected,
            html[data-design='brand']:not(.dark) .react-datepicker__time-list-item--selected {
              background-color: rgb(var(--c-primary)) !important;
              color: rgb(var(--c-white));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__time-container,
            html[data-design='brand']:not(.dark) .react-datepicker__time-container .react-datepicker__time {
              background-color: rgb(var(--c-surface));
              border-left-color: rgb(var(--c-border));
            }

            html[data-design='brand']:not(.dark) .react-datepicker__triangle::before {
              border-bottom-color: rgb(var(--c-border)) !important;
            }

            html[data-design='brand']:not(.dark) .react-datepicker__triangle::after {
              border-bottom-color: rgb(var(--c-header)) !important;
            }

            .cashbook-month-picker {
              width: min(320px, calc(100vw - 1.5rem));
              border-radius: 2px;
              font-size: 14px;
            }

            .cashbook-month-picker .react-datepicker__month-container {
              width: 100%;
            }

            .cashbook-month-picker .react-datepicker__header {
              padding: 10px 0 8px;
            }

            .cashbook-month-picker .react-datepicker__current-month {
              font-size: 16px;
              font-weight: 700;
            }

            .cashbook-month-picker .react-datepicker__month {
              margin: 10px 14px 14px;
            }

            .cashbook-month-picker .react-datepicker__month-wrapper {
              display: grid;
              grid-template-columns: repeat(3, minmax(0, 1fr));
              gap: 8px;
            }

            .cashbook-month-picker .react-datepicker__month-text {
              width: auto;
              margin: 0;
              padding: 7px 0;
              border-radius: 4px;
            }

            /* The year list: three to a row in large, easy-to-hit cells, the
               month picker's treatment, so the choice reads as a choice and not
               as a column of small print. */
            .cashbook-year-picker {
              width: min(340px, calc(100vw - 1.5rem));
              border-radius: 4px;
              font-size: 16px;
            }

            .cashbook-year-picker .react-datepicker__year--container {
              width: 100%;
            }

            .cashbook-year-picker .react-datepicker__header {
              padding: 12px 0 10px;
            }

            .cashbook-year-picker .react-datepicker-year-header {
              font-size: 18px;
              font-weight: 700;
            }

            .cashbook-year-picker .react-datepicker__year {
              margin: 12px 16px 16px;
            }

            .cashbook-year-picker .react-datepicker__year-wrapper {
              display: grid;
              grid-template-columns: repeat(3, minmax(0, 1fr));
              gap: 10px;
              max-width: none;
            }

            .cashbook-year-picker .react-datepicker__year-text {
              width: auto;
              margin: 0;
              padding: 12px 0;
              border-radius: 6px;
              font-size: 17px;
              font-weight: 500;
              text-align: center;
              cursor: pointer;
            }

            .cashbook-year-picker .react-datepicker__year-text--selected,
            .cashbook-year-picker .react-datepicker__year-text--keyboard-selected {
              font-weight: 700;
            }
          `}
      </style>
    </div>
  );
};
export default InputDatePicker
