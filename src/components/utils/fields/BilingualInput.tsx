import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../i18n/useLanguage';
import { FIELD_HEIGHT, FIELD_HELP } from '../../../theme/fieldStyles';
import InputElement from './InputElement';
import { Textarea } from './FormControls';
import { englishPlaceholder, localPlaceholder as localHint } from '../../../i18n/placeholderLanguage';

type Props = {
  /** The English field: its formik name, e.g. 'name' or 'manual_address'. */
  name: string;
  /**
   * Which generated local label to use: "Name (Bangla)", "Address (Bangla)"...
   * Left off, the local label is the English label + " (Bangla)".
   */
  kind?: 'name' | 'address' | 'description';
  label: React.ReactNode;
  /** The Bangla box's own label ("মায়ের নাম"); wins over `kind`. */
  localLabel?: React.ReactNode;
  placeholder?: string;
  value: string;
  localValue: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onLocalChange: (value: string) => void;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  /** The line under the box saying what it is for. */
  description?: React.ReactNode;
  /** Rows for a multi-line box (address, notes); left off it is one line. */
  rows?: number;
  /** Classes for that multi-line box, as the screen styles its others. */
  textareaClassName?: string;
};

/**
 * One box for a value written in English and in the company's local language,
 * with an EN | local switch beside it. Both values stay separate fields; only
 * one is on screen at a time. Without a local language it is a plain box.
 */
const BilingualInput = ({
  name,
  kind,
  label,
  localLabel,
  placeholder,
  value,
  localValue,
  onChange,
  onLocalChange,
  onBlur,
  onKeyDown,
  autoComplete,
  rows,
  textareaClassName = '',
  description,
}: Props) => {
  const { t } = useTranslation('common');
  const { code, localCode, localInfo, localName } = useLanguage();
  // Opens on the language the app is in.
  const [showLocal, setShowLocal] = useState(code !== 'en');

  // Each side hints in its own language (owner, 31 Dec 2026): EN in English,
  // the local side in the local language, whatever the screen is in.
  const englishHint = localCode ? englishPlaceholder(placeholder, label, localCode) ?? placeholder : placeholder;
  const localPlaceholder = localCode ? localHint(placeholder, localLabel ?? label, localCode, localName) : '';

  const english = (
    <InputElement
      id={name}
      name={name}
      label={label}
      placeholder={englishHint}
      noUiTranslate={Boolean(localCode)}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      autoComplete={autoComplete}
      description={description}
      className={localCode ? 'pr-22' : ''}
    />
  );

  if (!localCode && rows) {
    return (
      <div className="text-left flex flex-col">
        <label htmlFor={name} className="text-[rgb(var(--c-text))]">
          {label}
        </label>
        <Textarea
          id={name}
          name={name}
          rows={rows}
          value={value}
          onChange={(event: any) => onChange(event as any)}
          placeholder={placeholder}
          className={textareaClassName}
        />
      </div>
    );
  }

  if (!localCode) return english;

  const localShort = localInfo?.native_name || localInfo?.name || localCode;
  const tab = (active: boolean, filled: boolean, text: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative rounded-md px-1.5 text-[11px] font-semibold leading-none ${
        active
          ? 'bg-primary text-white shadow-sm'
          : 'text-[rgb(var(--c-gray-700))] dark:text-[rgb(var(--c-gray-300))]'
      }`}
    >
      {text}
      {filled && !active && (
        <span className="absolute right-px top-px h-1 w-1 rounded-full bg-primary" />
      )}
    </button>
  );

  const localTitle = localLabel ? (
    localLabel
  ) : kind ? (
    t(`data.${kind}InLanguage`, { language: localName })
  ) : (
    <>
      {label} ({localName})
    </>
  );

  const switcher = (
    <div
      role="group"
      aria-label={t('data.switchLanguage')}
      className="flex h-full rounded-lg bg-gray-2 p-0.5 dark:bg-meta-4"
      dir="ltr"
    >
      {tab(!showLocal, Boolean(value), 'EN', () => setShowLocal(false))}
      {tab(showLocal, Boolean(localValue), localShort, () => setShowLocal(true))}
    </div>
  );

  // Multi-line: the same switch, in the box's top-right corner.
  if (rows) {
    const fieldId = showLocal ? `${name}_local` : name;
    return (
      <div className="text-left flex flex-col">
        <label htmlFor={fieldId} className="text-[rgb(var(--c-text))]">
          {showLocal ? localTitle : label}
        </label>
        <div
          className="relative"
          dir={showLocal && localInfo?.direction === 'rtl' ? 'rtl' : 'ltr'}
          lang={showLocal ? localCode : undefined}
        >
          <Textarea
            id={fieldId}
            name={fieldId}
            rows={rows}
            value={showLocal ? localValue : value}
            onChange={(event: any) =>
              showLocal ? onLocalChange(event.target.value) : onChange(event as any)
            }
            placeholder={showLocal ? localPlaceholder : englishHint}
            {...(showLocal ? {} : { 'data-no-i18n': '' })}
            className={`${textareaClassName} pr-22`}
          />
          <div className="absolute right-1 top-1 h-7">{switcher}</div>
        </div>
      </div>
    );
  }

  // The switch sits inside the box, at its right end; the box keeps room for it.
  // The help line is drawn here, under the box, not by InputElement: the switch
  // is pinned to the bottom of this wrapper, and a help line inside it pushed
  // the switch down onto the text.
  return (
    <div>
    <div className="relative">
      <div
        dir={showLocal && localInfo?.direction === 'rtl' ? 'rtl' : 'ltr'}
        lang={showLocal ? localCode : undefined}
      >
        {showLocal ? (
          <InputElement
            id={`${name}_local`}
            name={`${name}_local`}
            label={
              localLabel ? (
                localLabel
              ) : kind ? (
                t(`data.${kind}InLanguage`, { language: localName })
              ) : (
                <>
                  {label} ({localName})
                </>
              )
            }
            placeholder={localPlaceholder}
            value={localValue}
            onChange={(event) => onLocalChange(event.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            className="pr-22"
          />
        ) : (
          React.cloneElement(english, { description: undefined })
        )}
      </div>
      <div className={`absolute bottom-0 right-1 flex items-center ${FIELD_HEIGHT}`} dir="ltr">
        <div
          role="group"
          aria-label={t('data.switchLanguage')}
          className="flex h-[calc(100%-8px)] rounded-lg bg-gray-2 p-0.5 dark:bg-meta-4"
        >
          {tab(!showLocal, Boolean(value), 'EN', () => setShowLocal(false))}
          {tab(showLocal, Boolean(localValue), localShort, () => setShowLocal(true))}
        </div>
      </div>
    </div>
      {description ? <p className={FIELD_HELP}>{description}</p> : null}
    </div>
  );
};

export default BilingualInput;
