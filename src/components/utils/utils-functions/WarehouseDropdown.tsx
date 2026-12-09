import React, { useEffect, useState } from 'react';
import { FIELD_PADDING, FIELD_SELECT } from '../../../theme/fieldStyles';
import { Select } from '../fields/FormControls';

interface SelectOptionProps {
  warehouseDdl: Array<{ id: string; name: string }>; // Assuming warehouseDdl is an array of objects
  onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLSelectElement>) => void;
  className?: string;
  id?: string;
  name?: string; // New prop for name
  defaultValue?: string; // New prop for default value
  /**
   * What the blank option reads. An invoice line either belongs to a warehouse
   * or it does not, so it stays "Not Applicable"; a report filter reads the
   * same blank value as "every warehouse" and says so.
   */
  emptyLabel?: string;
}

const WarehouseDropdown: React.FC<SelectOptionProps> = ({
  warehouseDdl,
  onChange,
  onKeyDown,
  className,
  id,
  name,
  defaultValue,
  emptyLabel = 'Not Applicable',
}) => {
  const [selectedValue, setSelectedValue] = useState<string>(defaultValue || '');

  // Update selected value when defaultValue changes
  useEffect(() => {
    //if (defaultValue) {
      setSelectedValue(defaultValue);
    //}
  }, [defaultValue]);

  const handleSelectChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedValue(event.target.value);
    onChange(event); // Call the parent onChange function
  };

  return (
    <Select
      id={id} 
      name={name || 'warehouse'}
      value={selectedValue} // Bind the value to state
      onChange={handleSelectChange}
      onKeyDown={onKeyDown} // Pass it to the select element
      className={`${FIELD_SELECT} ${FIELD_PADDING} block w-full text-sm ${className}`}
    >
      <option value="">{emptyLabel}</option>
      {warehouseDdl &&
        warehouseDdl.map((item: any, index: number) => (
          <option key={index} value={item.id}>{item.name}</option>
        ))}
    </Select>
  );
};

export default WarehouseDropdown;
