import { useState } from 'react';
import Select, { StylesConfig } from 'react-select';
import { useTranslation } from 'react-i18next';
import useLocalStorage from '../../../../hooks/useLocalStorage';
import { FIELD_HEIGHT_REM, withFieldHeight } from '../../../../theme/fieldStyles';
import { matchesWords } from '../../../utils/utils-functions/searchText';
import { YearEmployee } from './yearlySalaryData';

type Props = {
  people: YearEmployee[];
  /** The employees whose statements to print. */
  onSelect: (chosen: YearEmployee[]) => void;
};

/** Statements are a page each: more than this at once stalls the browser. */
const BATCH = 200;

/** The statement's employee picker: searched by name, mobile, address or card. */
const YearlyEmployeeSelect = ({ people, onSelect }: Props) => {
  const { t } = useTranslation();
  const [themeMode] = useLocalStorage('color-theme', 'light');
  const dark = themeMode === 'dark';
  const text = dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))';

  const [chosen, setChosen] = useState<any>(null);

  // Everybody at once, or in runs of BATCH where there are more.
  const groups = Array.from({ length: Math.ceil(people.length / BATCH) }, (_, index) => {
    const from = index * BATCH;
    const members = people.slice(from, from + BATCH);
    const range = people.length > BATCH ? ` (${from + 1}–${from + members.length})` : '';
    return {
      value: `all-${index}`,
      label: `${t('hrmSalary.yearlyAllEmployees')}${range}`,
      person: null as YearEmployee | null,
      members,
    };
  });
  const options = [
    ...groups,
    ...people.map((person) => ({
      value: person.key,
      label: person.name,
      person: person as YearEmployee | null,
      members: [person],
    })),
  ];

  const styles: StylesConfig<any> = {
    control: (base) => ({
      ...base,
      minHeight: FIELD_HEIGHT_REM,
      borderRadius: 0,
      boxShadow: 'none',
      fontSize: '0.875rem',
      borderColor: dark ? 'rgb(var(--c-strokedark))' : 'rgb(var(--c-gray-300))',
      backgroundColor: dark ? 'rgb(var(--c-form-input))' : 'rgb(var(--c-white))',
    }),
    menu: (base) => ({
      ...base,
      width: 'max-content',
      minWidth: '100%',
      maxWidth: 'min(360px, 90vw)',
      backgroundColor: dark ? 'rgb(var(--c-graydark))' : 'rgb(var(--c-white))',
    }),
    menuPortal: (base) => ({ ...base, zIndex: 1000 }),
    option: (base, { isFocused }) => ({
      ...base,
      fontSize: '0.85rem',
      backgroundColor: isFocused
        ? dark ? 'rgb(var(--c-gray-600))' : 'rgb(var(--c-gray-200))'
        : 'transparent',
      color: text,
    }),
    input: (base) => ({ ...base, color: text }),
    singleValue: (base) => ({ ...base, color: text }),
  };

  return (
    <div className="w-60 max-w-full">
      <Select
        aria-label={t('hrmSalary.yearlyChooseEmployee')}
        placeholder={t('hrmSalary.yearlyChooseEmployee')}
        options={options}
        value={chosen}
        // Choosing the same name again fires too, so it can be reprinted.
        onChange={(option: any) => {
          if (!option) return;
          setChosen(option);
          onSelect(option.members);
        }}
        filterOption={(option: any, input: string) => {
          const person: YearEmployee | null = option.data.person;
          const words = person
            ? [person.name, person.nameLocal, person.mobile, person.address, person.cardNo]
            : [option.data.label];
          return matchesWords(words.filter(Boolean).join(' '), input);
        }}
        // The box itself shows the name alone; the list adds mobile and address.
        formatOptionLabel={(option: any, { context }) => context === 'value' ? option.label : (
          <div className="leading-tight">
            <div>{option.label}</div>
            {option.person?.mobile ? <div className="text-xs opacity-70">{option.person.mobile}</div> : null}
            {option.person?.address ? <div className="text-xs opacity-70">{option.person.address}</div> : null}
          </div>
        )}
        styles={withFieldHeight(styles)}
        menuPortalTarget={document.body}
      />
    </div>
  );
};

export default YearlyEmployeeSelect;
