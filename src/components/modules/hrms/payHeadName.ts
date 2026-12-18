/**
 * A pay head's name in the language on screen.
 *
 * The system pay heads are seeded in English with no Bangla name, so a screen reading `name_local`
 * alone shows English whatever the language is. The Bangla names live here, by the head's code, and
 * are used where a company has not typed its own `name_local` (which always wins). A head this does
 * not know (a company's own) reads as it was named.
 */
const SYSTEM_BANGLA: Record<string, string> = {
  basic: 'মূল বেতন',
  house_rent: 'বাড়ি ভাড়া',
  medical_allowance: 'চিকিৎসা ভাতা',
  mobile_bill: 'মোবাইল বিল',
  lunch_bill: 'দুপুরের খাবার বিল',
  attendance_bonus: 'হাজিরা বোনাস',
  mid_day_meal: 'দুপুরের খাবার ভাতা',
  conveyance: 'যাতায়াত ভাতা',
  overtime: 'ওভারটাইম',
  loan_deduction: 'ঋণ কর্তন',
  attendance_deduction: 'হাজিরা কর্তন',
  other_deduction: 'অন্যান্য কর্তন',
  revenue_stamp: 'রেভিনিউ স্ট্যাম্প',
};

export const payHeadName = (row: any, lang: string | null | undefined): string => {
  if (!row) return '';
  const english = row.name == null ? '' : String(row.name);
  if (!lang || lang === 'en') return english;

  const own = row.name_local == null ? '' : String(row.name_local).trim();
  return own || SYSTEM_BANGLA[String(row.code ?? '')] || english;
};
