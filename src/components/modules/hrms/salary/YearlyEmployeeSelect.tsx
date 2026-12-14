import Select, { StylesConfig } from 'react-select';
import { useTranslation } from 'react-i18next';
import useLocalStorage from '../../../../hooks/useLocalStorage';
import { FIELD_HEIGHT_REM, withFieldHeight } from '../../../../theme/fieldStyles';
import { matchesWords } from '../../../utils/utils-functions/searchText';
import { YearEmployee } from './yearlySalaryData';

type Props = {
  people: YearEmployee[];
  /** An employee's key, or 'all'. */
  onSelect: (key: string) => void;
};

/** The statement's employee picker: searched by name, mobile, address or card. */
const YearlyEmployeeSelect = ({ people, onSelect }: Props) => {
  const { t } = useTranslation();
  const [themeMode] = useLocalStorage('color-theme', 'light');
  const dark = themeMode === 'dark';
  const text = dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))';

  const options = [
    { value: 'all', label: t('hrmSalary.yearlyAllEmployees'), person: null as YearEmployee | null },
    ...people.map((person) => ({ value: person.key, label: person.name, person: person as YearEmployee | null })),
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
  };

  return (
    <div className="w-60 max-w-full">
      <Select
        aria-label={t('hrmSalary.yearlyChooseEmployee')}
        placeholder={t('hrmSalary.yearlyChooseEmployee')}
        options={options}
        // Never holds a value, so the same employee can be printed again.
        value={null}
        onChange={(option: any) => option && onSelect(option.value)}
        filterOption={(option: any, input: string) => {
          const person: YearEmployee | null = option.data.person;
          const words = person
            ? [person.name, person.nameLocal, person.mobile, person.address, person.cardNo]
            : [option.data.label];
          return matchesWords(words.filter(Boolean).join(' '), input);
        }}
        formatOptionLabel={(option: any) => (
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
