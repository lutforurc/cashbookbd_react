import store from '../../../store';
import {
  DEFAULT_DATE_FORMAT,
  dayjsPatternFor,
  formatDateAs,
  normalizeDateFormat,
  pickerPatternFor,
  type AppDateFormat,
} from './appDateCore';

export { DATE_FORMATS, DEFAULT_DATE_FORMAT, formatDateAs } from './appDateCore';
export type { AppDateFormat } from './appDateCore';

/**
 * The branch's Date Format (Branch Settings -> Feature Controls), read from the
 * store the way thousandSeparator reads decimal_places. Unset is dd/mm/yyyy,
 * exactly what every screen showed before the setting existed.
 */
export const appDateFormat = (): AppDateFormat =>
  normalizeDateFormat((store.getState() as any)?.settings?.data?.branch?.date_format);

/** True while the branch keeps the old dd/mm/yyyy, so legacy short forms stay as they were. */
export const isDefaultDateFormat = (): boolean => appDateFormat() === DEFAULT_DATE_FORMAT;

/** Any date in the branch's format: 'Y-m-d', 'Y-m-d H:i:s', ISO, Date, or 'd/m/Y'. '' when empty or unreadable. */
export const formatAppDate = (value: unknown, opts: { time?: boolean } = {}): string =>
  formatDateAs(value, appDateFormat(), opts);

/** For call sites that already format with dayjs: `.format(appDayjsFormat())`. */
export const appDayjsFormat = (): string => dayjsPatternFor(appDateFormat());

/** react-datepicker / date-fns pattern for the date box. */
export const datePickerFormat = (): string => pickerPatternFor(appDateFormat());
