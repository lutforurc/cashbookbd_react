import React from 'react';
import { FIELD_HELP, FIELD_LABEL, fieldClass } from '../../../theme/fieldStyles';
import { Select } from '../fields/FormControls';
import { useLanguage } from '../../../i18n/useLanguage';
import { displayName } from '../../../i18n/displayName';

interface SelectOptionProps {
  id?: string;
  name: string;
  label?: string;
  value?: string; // 🔥 controlled value
  defaultValue?: string;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLSelectElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLSelectElement>) => void;
  className?: string;
  /** Shut the box: it still shows the saved choice, but will not change it. */
  disabled?: boolean;
  data: { id: number | string; name: string; name_local?: string | null; disabled?: boolean }[];
  /** A line under the box saying what the choice decides. */
  description?: React.ReactNode;
}

const DropdownCommon: React.FC<SelectOptionProps> = ({
  id,
  name,
  label,
  value,
  defaultValue,
  onChange,
  onBlur,
  onKeyDown,
  className,
  disabled,
  data = [],
  description,
}) => {
  const { code } = useLanguage();

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id || name}
          className={`${FIELD_LABEL} text-left text-sm`}
        >
          {label}
        </label>
      )}

      <Select
        id={id}
        name={name}
        value={value}                 // ✅ parent controls value
        // React refuses both on one <select>: a controlled one drops the default.
        defaultValue={value === undefined ? defaultValue : undefined}
        disabled={disabled}
        onChange={onChange}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={fieldClass(undefined, `w-full block text-sm ${className}`)}
      >
        {data.map((item) => (
          <option key={item.id} value={item.id} disabled={item.disabled}>
            {displayName(item, 'name', code)}
          </option>
        ))}
      </Select>

      {description ? (
        <p className={FIELD_HELP}>
          {description}
        </p>
      ) : null}
    </div>
  );
};

export default DropdownCommon;
