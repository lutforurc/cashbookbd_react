import { toLocalDigits } from '../../../../i18n/mapper';
/**
 * The words printed ON the ID card.
 *
 * ⚠️ NOT THE UI'S t(). The card's language is chosen in the print dialog, and a
 * Bangla card must come out Bangla even when the screen is in English (and the
 * other way round), so the card keeps its own two small dictionaries.
 */

export type CardLang = 'bn' | 'en';

export const CARD_LABELS = {
  bn: {
    title: 'পরিচয় পত্র',
    name: 'নাম',
    designation: 'পদবী',
    department: 'বিভাগ',
    idNo: 'আইডি নং',
    bloodGroup: 'রক্তের গ্রুপ',
    joiningDate: 'যোগদানের তারিখ',
    issueDate: 'ইস্যুর তারিখ',
    employeeSign: 'শ্রমিকের স্বাক্ষর',
    authoritySign: 'কর্তৃপক্ষের স্বাক্ষর',
    permanentAddress: 'স্থায়ী ঠিকানা',
    mobile: 'মোবাইল নং',
    nid: 'জাতীয় পরিচয় পত্র নং',
    validity: 'কার্ডের মেয়াদ',
    years: 'বছর',
    until: 'পর্যন্ত',
    emergency: 'জরুরী প্রয়োজনে যোগাযোগের ঠিকানা',
    phone: 'ফোন',
    email: 'ইমেইল',
  },
  en: {
    title: 'Identity Card',
    name: 'Name',
    designation: 'Designation',
    department: 'Department',
    idNo: 'ID No',
    bloodGroup: 'Blood Group',
    joiningDate: 'Joining Date',
    issueDate: 'Issue Date',
    employeeSign: "Employee's Signature",
    authoritySign: "Authority's Signature",
    permanentAddress: 'Permanent Address',
    mobile: 'Mobile',
    nid: 'NID',
    validity: 'Card Validity',
    years: 'years',
    until: 'till',
    emergency: 'In case of emergency contact',
    phone: 'Phone',
    email: 'Email',
  },
} as const;

/**
 * ASCII digits to Bangla on a Bangla card; untouched on an English one. The
 * app's own rule (toLocalDigits): an English code such as "EMP-001" keeps its digits.
 */
export const cardDigits = (value: unknown, lang: CardLang): string => {
  const text = value === null || value === undefined ? '' : String(value);
  return toLocalDigits(text, lang === 'bn' ? 'bn' : 'en');
};

/** The Bangla field when the card is Bangla and it is filled, else the English one. */
export const pick = (row: any, field: string, lang: CardLang): string =>
  String((lang === 'bn' && row?.[`${field}_local`]) || row?.[field] || '');

/**
 * yyyy-mm-dd (or a Date) to dd/mm/yyyy as a plain string. A value already in
 * dd/mm/yyyy passes through; anything unreadable prints as given.
 */
export const cardDate = (value: unknown): string => {
  if (!value) return '';
  if (value instanceof Date) {
    const dd = String(value.getDate()).padStart(2, '0');
    const mm = String(value.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${value.getFullYear()}`;
  }
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(value);
};

/** The issue date (yyyy-mm-dd) moved on by whole years, as yyyy-mm-dd. */
export const addYears = (isoDate: string, years: number): string => {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const year = Number(m[1]) + years;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const day = m[2] === '02' && m[3] === '29' && !leap ? '28' : m[3];
  return `${year}-${m[2]}-${day}`;
};

/** One rule per line, blank lines dropped. */
export const ruleLines = (text?: string | null): string[] =>
  String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
