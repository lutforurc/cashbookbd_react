import { toLatinDigits } from '../../../i18n/mapper';

/**
 * The one rule for a search done in the browser (a list box, a react-select's
 * filterOption): Bangla digits read as plain ones on both sides, so "12" finds
 * "১২ কেজি" and "১২" finds "12 Kg"; case is ignored; every typed word must
 * appear, in any order. A word may also match across spaces ("12kg" finds
 * "12 Kg"). Put the Bangla name in `text` beside the English one so either
 * language finds the row whichever is shown.
 */
export const foldSearch = (value: unknown): string => toLatinDigits(String(value ?? '')).toLowerCase();

export const matchesWords = (text: unknown, query: unknown): boolean => {
  const hay = foldSearch(text);
  const joined = hay.replace(/\s+/g, '');
  return foldSearch(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word) || joined.includes(word));
};

/**
 * react-select's filterOption with the rule above. It reads the label and an
 * optional `search` string the option carries (Bangla name, code etc.) -- not
 * the value, which is usually an id and would make "12" find row id 112.
 */
export const wordFilterOption = (option: any, input: string): boolean =>
  matchesWords(`${typeof option?.label === 'string' ? option.label : ''} ${option?.data?.search ?? ''}`, input);
