import React, { useState, useEffect, useMemo } from "react"; // ✅ Add useMemo import
import Select from "react-select";
import { FIELD_HEIGHT_REM, withFieldHeight } from '../../../theme/fieldStyles';
import { wordFilterOption } from './searchText';

interface CategoryDropdownProps {
  categoryDdl: { id: number | string; name: string; name_local?: string | null }[];
  onChange: (selectedOption: any) => void;
  className?: string;
  value?: string | number | null;
  placeholder?: string;
  /**
   * Render the open menu into this element. A card with `overflow-hidden`
   * would otherwise clip a react-select menu to the card's box; passing
   * document.body lets the panel follow the theme and stay above the page.
   */
  menuPortalTarget?: HTMLElement | null;
  /** A short fixed list does not need a search box; keyboard nav still works. */
  isSearchable?: boolean;
  /** Accessible name for the control. */
  ariaLabel?: string;
  /** Cap the open panel and let it scroll instead of growing without bound. */
  maxMenuHeight?: number;
  /** Shut the control while its options are loading or unavailable. */
  isDisabled?: boolean;
}

const CategoryDropdown: React.FC<CategoryDropdownProps> = ({
  categoryDdl,
  onChange,
  className,
  value,
  placeholder = 'Select Category...',
  menuPortalTarget = null,
  isSearchable = true,
  ariaLabel,
  maxMenuHeight,
  isDisabled = false,
}) => {
  const [selectedOption, setSelectedOption] = useState<any>(null);

  // ✅ Memoize options to stabilize reference
  const options = useMemo(
    () =>
      Array.isArray(categoryDdl)
        ? categoryDdl.map((item) => ({
            value: item.id,
            label: item.name,
            search: item.name_local ?? '',
          }))
        : [],
    [categoryDdl]
  );


useEffect(() => {
  if (value != null && options.length > 0) {
    const match = options.find(
      (opt) => opt.value.toString() === value.toString()
    );

    if (
      match &&
      (!selectedOption ||
        match.value.toString() !== selectedOption.value.toString())
    ) {
      setSelectedOption(match);
    }
  }
}, [value, options]);

  // ✅ যদি value না থাকে (optional), প্রথম option কে default সিলেক্ট করবে
  useEffect(() => {
    if (!value && options.length > 0 && !selectedOption) {
      setSelectedOption(options[0]);
      onChange(options[0]);
    }
  }, [options, value, selectedOption, onChange]); // ✅ Added selectedOption and onChange to deps

  const handleChange = (option: any) => {
    setSelectedOption(option);
    onChange(option);
  };

  return (
    <Select
      value={selectedOption}
      onChange={handleChange}
      options={options}
      filterOption={wordFilterOption}
      placeholder={placeholder}
      isSearchable={isSearchable}
      isDisabled={isDisabled}
      aria-label={ariaLabel}
      menuPortalTarget={menuPortalTarget ?? undefined}
      menuPosition={menuPortalTarget ? 'fixed' : 'absolute'}
      menuPlacement="auto"
      {...(maxMenuHeight ? { maxMenuHeight } : {})}
      className={`block text-sm bg-transparent outline-none dark:bg-boxdark dark:border-gray-600 dark:text-[rgb(var(--c-text))] dark:focus:ring-blue-500 dark:focus:border-blue-500 ${className}`}
      styles={withFieldHeight({
        // The one height, in the units react-select understands.
        control: (base) => ({ ...base, minHeight: FIELD_HEIGHT_REM }),
        // Above the dashboard content when the menu is portalled to the body.
        menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
      })}
      classNames={{
        control: (state) =>
          `${state.isDisabled ? "bg-gray-100!" : "bg-white!"} border-gray-300! rounded-none! dark:bg-boxdark! dark:border-gray-600! ${
            state.isFocused
              ? "dark:border-blue-500! dark:ring-blue-500!"
              : "dark:border-gray-600!"
          }`,
        placeholder: () => `text-[rgb(var(--c-placeholder))] text-sm`,
        input: () => `dark:text-[rgb(var(--c-text))] text-gray-900 text-sm`,
        menu: () => `bg-[rgb(var(--c-surface))] border border-gray-300 rounded-none!`,
        option: (state) =>
          `cursor-pointer text-sm ${
            state.isFocused
              ? "dark:bg-gray-700 bg-gray-100"
              : "bg-[rgb(var(--c-surface))]"
          }`,
        singleValue: () => `dark:text-[rgb(var(--c-text))] text-gray-900 text-sm`,
      }}
    />
  );
};

export default CategoryDropdown;