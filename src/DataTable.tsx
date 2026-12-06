import React from 'react';
import { withFieldHeight } from './theme/fieldStyles';
import Select from 'react-select';

interface OptionType {
  value: string;
  label: string;
  additionalDetails: string;
}

interface DropdownProps {
  options: OptionType[];
  onSelect: (selectedOption: OptionType | null) => void;
}

const DataTable: React.FC<DropdownProps> = ({ options, onSelect }) => {
  const formatOptionLabel = ({ label, additionalDetails }: OptionType) => (
    <div>
      <div>{label}</div>
      <div className='text-sm opacity-70'>{additionalDetails}</div>
    </div>
  );

  return (
    <Select
      options={options}
      onChange={(selectedOption) => onSelect(selectedOption as OptionType)}
      formatOptionLabel={formatOptionLabel}
      styles={withFieldHeight()}
    />
  );
};

export default DataTable;


