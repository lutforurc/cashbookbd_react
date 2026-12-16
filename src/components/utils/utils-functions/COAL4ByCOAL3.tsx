import React, { useState, useEffect } from "react";
import Select from "react-select";
import { FIELD_HEIGHT_REM, withFieldHeight } from '../../../theme/fieldStyles';
import { wordFilterOption } from './searchText';

interface COAL4ByCOAL3Props {
  categoryDdl: { id: number; name: string; name_local?: string | null }[];
  onChange: (selectedOption: any) => void;
  className?: string;
}

const COAL4ByCOAL3: React.FC<COAL4ByCOAL3Props> = ({
  categoryDdl,
  onChange,
  className,
}) => {
  const [selectedOption, setSelectedOption] = useState<any>(null);

  const options =
    Array.isArray(categoryDdl) &&
    categoryDdl.map((item) => ({
      value: item.id,
      label: item.name,
      search: item.name_local ?? '',
    }));


  useEffect(() => {
    if (options && options.length > 0 && !selectedOption) {
      setSelectedOption(options[0]);
      onChange(options[0]); 
    }
  }, [options]);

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
      placeholder="Select Category..."
      isSearchable
      className={`block text-sm bg-transparent outline-none dark:bg-boxdark dark:border-gray-600 dark:text-[rgb(var(--c-text))] dark:focus:ring-blue-500 dark:focus:border-blue-500 ${className}`}
      styles={withFieldHeight({
        // The one height, in the units react-select understands.
        control: (base) => ({ ...base, minHeight: FIELD_HEIGHT_REM }),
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

export default COAL4ByCOAL3;
