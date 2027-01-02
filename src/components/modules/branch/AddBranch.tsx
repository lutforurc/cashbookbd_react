import { CARD } from '../../../theme/surfaceStyles';
import React, { useEffect, useRef, useState } from 'react';
import { FIELD_FILE, FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import RichTextEditor from '../../utils/fields/RichTextEditor';
import HelmetTitle from '../../utils/others/HelmetTitle';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import {
  downPaymentBases,
  ledgerDiscountSplit,
  moneySpellFormat,
  padLogoPositions,
  padPrintModes,
  printerSettings,
  printPadHeading,
  status,
} from '../../utils/fields/DataConstant';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import StepTimeline from '../../utils/others/StepTimeline';
import { FiArrowLeft, FiArrowRight, FiRefreshCcw, FiSave } from 'react-icons/fi';
import { useParams, useNavigate } from 'react-router-dom';
import { editBranch, storeBranch, updateBranch } from './branchSlice';
import BilingualInput from '../../utils/fields/BilingualInput';
import { useLanguage } from '../../../i18n/useLanguage';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import Loader from '../../../common/Loader';
import { getBranchSettings, getSettings } from '../settings/settingsSlice';
import { toast } from 'react-toastify';
import {
  API_BRANCH_CLEAR_OPENING_URL,
  API_BRANCH_CLEAR_TRANSACTION_URL,
  API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL,
  API_HRMS_SALARY_ENGINE_URL,
  API_HRMS_SETUP_PURGE_URL,
  API_BRANCH_HOTEL_RESET_PREVIEW_URL,
  API_BRANCH_HOTEL_RESET_RUN_URL,
  API_REMOTE_URL,
} from '../../services/apiRoutes';
import FormToggleField from '../../utils/utils-functions/FormToggleField';
import { formatMobile } from '../../utils/utils-functions/mobileFormat';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import httpService from '../../services/httpService';
import { hasPermission } from '../../utils/permissionChecker';
import { Input } from '../../utils/fields/FormControls';
import PadLogo from '../../utils/utils-functions/PadLogo';
import {
  PAD_LOGO_DEFAULT_HEIGHT,
  PAD_LOGO_DEFAULT_MARGIN,
  PAD_LOGO_DEFAULT_WIDTH,
  PAD_LOGO_MAX_HEIGHT,
  PAD_LOGO_MAX_MARGIN,
  PAD_LOGO_MAX_WIDTH,
  PAD_LOGO_MIN_HEIGHT,
  PAD_LOGO_MIN_MARGIN,
  PAD_LOGO_MIN_WIDTH,
  normalizePadLogoPosition,
  padLogoHeight,
  padLogoMargin,
  padLogoWidth,
} from '../../utils/utils-functions/padLogoLayout';
import type { PadLogoConfig } from '../../utils/utils-functions/padLogoLayout';
import { resolveAssetUrl } from '../../services/resolveAssetUrl';
import LanguageSettings from '../settings/LanguageSettings';
import EmployeeIdCardSettings from '../hrms/employee/EmployeeIdCardSettings';
import { isModuleOn } from './branchModules';
import { toLocalDigits } from '../../../i18n/mapper';
import { DATE_FORMATS, DEFAULT_DATE_FORMAT, formatDateAs, normalizeDateFormat } from '../../utils/utils-functions/appDateCore';

const shouldStripPublicPrefix = /^(https?:\/\/)?(localhost|127\.0\.0\.1|cashbook_api\.test)(:\d+)?$/i.test(
  API_REMOTE_URL,
);

/**
 * What a number field holds: the number itself, never the text the box happens
 * to show. Empty is its own state -- a cleared box, or a decimal mid-typing --
 * so the field can be retyped without snapping back to zero.
 */
type NumberField = number | '';

interface branchItem {
  id: string | number;
  branch_id?: string | number;
  name: string;
  branch_types_id: string;
  branchTypeText?: string; // Add this line
  business_type_id: string;
  inventory_system_id: string | number;
  email: string;
  pad_heading_print: string;
  /** Whether a print draws its own pad head or leaves room for a printed one. */
  pad_print_mode: string;
  /** How much of the page top a pre-printed pad head takes, in px. */
  preprinted_pad_height: NumberField;
  /** Whether the pad head prints the company's logo at all. Off by default. */
  pad_logo_enabled: boolean;
  /** Which side of the pad head the logo takes: 'right', 'left' or 'top'. */
  pad_logo_position: string;
  /** The box the logo is drawn in, in CSS px. */
  pad_logo_width: NumberField;
  pad_logo_height: NumberField;
  /** How far the logo sits from the paper's edges, in px. */
  pad_logo_margin_top: NumberField;
  pad_logo_margin_right: NumberField;
  pad_logo_margin_left: NumberField;
  address: string;
  print_size: string;
  contact_person: string;
  paper_size: string;
  print_sizeText?: string; // Add this line
  purchase_note: string;
  sales_note: string;
  combined_invoice_note: boolean;
  /**
   * The preferred existing form for each invoice category, or '' for Automatic.
   * Automatic keeps choosing the form from the business type, exactly as the
   * screens did before this setting existed.
   */
  invoice_variant_purchase: string;
  invoice_variant_sales: string;
  invoice_variant_purchase_return: string;
  invoice_variant_sales_return: string;
  invoice_variant_combined: string;
  form_variant_cash_received: string;
  form_variant_cash_payment: string;
  form_variant_bank_received: string;
  form_variant_bank_payment: string;
  /** Which way this branch takes its received entries: '', 'unified' or 'separate'. */
  received_entry_mode: string;
  /** The same, chosen on its own, for its payment entries. */
  payment_entry_mode: string;
  money_format: string;
  mobile_number_format: string;
  phone: string;
  notes: string;
  invoice_label: string;
  /**
   * What the sales invoice calls its four handwritten figures. Blank means the
   * invoice shows the standard names, which is where the fallback lives -- see
   * the sales invoice screen.
   */
  manual_voucher_no_label: string;
  manual_voucher_date_label: string;
  manual_challan_no_label: string;
  manual_challan_date_label: string;
  /**
   * How this branch's party ledger reads a bill that carries a discount.
   * `''` is the report as it has always read; `'1'` shows the bill whole with
   * the discount broken out beside it. Display only -- the books do not move.
   */
  ledger_discount_split: string;
  /**
   * Whether the Purchase and Sales ledgers print the product lines inside
   * their Product & Details column. Off leaves the account and the voucher's
   * note, and the quantity, rate and total columns untouched. Display only.
   */
  ledger_show_product_details: boolean;
  decimal_places: number;
  rounding_mode: string;
  dashboard_top_sales_days: number;
  dashboard_top_purchase_days: number;
  dashboard_due_soon_days: number;
  /** How far back the transaction button on List Customers opens. */
  default_report_days: NumberField;
  device_identifier_text?: string;
  status: string;
  warranty_controll: boolean;
  have_warehouse: boolean;
  share_product_with_other_branch: boolean;
  share_customer_with_other_branch: boolean;
  have_customer_sl: boolean;
  have_is_guaranter: boolean;
  have_customer_nominee: boolean;
  stock_report_type: boolean;
  need_product_group: boolean;
  need_package: boolean;
  need_code: boolean;
  /**
   * Branch Setup -> Product Setup -> "Editable Measurement on Product List?".
   * On, the Product List draws Measurement, Measurement Unit, Package Size and
   * Package Type as inputs that save as each box is left. Off, the four columns
   * are not drawn at all.
   */
  product_list_inline_edit: boolean;
  is_opening: boolean;
  /** Opening চলাকালীন movement থাকা সত্ত্বেও opening বদলানোর ছাড়। */
  multiple_opening_allow: boolean;
  use_bangla: boolean;
  report_zero_bal: boolean;
  warn_negative_stock_sale: boolean;
  block_negative_stock_sale: boolean;
  deduct_stock_on_delivery: boolean;
  re_sale_to_advance: boolean;
  re_cost_to_wip: boolean;
  manufactur_control: boolean;
  sms_service: boolean;
  received_sms: boolean;
  purchase_sms: boolean;
  sales_sms: boolean;
  payment_sms: boolean;
  booking_sms: boolean;
  day_close_reminder: boolean;
  day_close_auto: boolean;
  cash_payment_discount: boolean;
  import_module: boolean;
  branch_transfer_module: boolean;
  labour_module: boolean;
  hrm_module: boolean;
  requisition_module: boolean;
  asset_module: boolean;
  help_module: boolean;
  date_format: string;
  pad_header_image?: string;
  show_instalment_list: boolean;
  show_brand_in_invoice: boolean;
  show_category_in_invoice: boolean;
  show_description_in_invoice: boolean;
  /**
   * Branch Setup -> Product Dropdown: which lines the product search box shows
   * beside a product's name. Read back settled by the API, so a branch that has
   * never opened the step answers on for the five the dropdown has always
   * shown and off for brand and group.
   */
  product_ddl_show_name: boolean;
  product_ddl_show_category: boolean;
  product_ddl_show_brand: boolean;
  product_ddl_show_group: boolean;
  product_ddl_show_purchase_price: boolean;
  product_ddl_show_sales_price: boolean;
  product_ddl_show_unit: boolean;
  product_ddl_show_balance: boolean;
  /** 'single' or 'multiple' -- one line per product in the search box, or the
      details on lines of their own. */
  product_ddl_lines: string;
  /**
   * Branch Setup -> Customer / Supplier Dropdown: the same two answers for the
   * party search box the invoice screens pick a customer or a supplier with.
   * Read back settled, so a branch that has never opened the step answers on --
   * the box has always shown all four of these.
   */
  party_ddl_show_code: boolean;
  party_ddl_show_mobile: boolean;
  party_ddl_show_address: boolean;
  party_ddl_show_father: boolean;
  /** 'single' or 'multiple', for the party box. */
  party_ddl_lines: string;
  show_spelling_of_money: boolean;
  show_sales_balance_summary: boolean;
  /**
   * Branch Setup -> Invoice Setup -> "Block Sales Below Purchase Price?".
   *
   * On is the rule every tiles branch has always had: the sales invoice
   * refuses a line whose rate is under what the product cost. Off, the desk may
   * write a loss sale -- a clearance, or a batch bought at a price the market
   * has since fallen under. Read by the tiles sales screen alone.
   *
   * ⚠️ On for a branch that has never been asked, which is the behaviour that
   * existed before this switch -- see the hydration below.
   */
  block_below_cost_sale: boolean;
  /** The tiles sales invoice's Reference switch; on for a branch never asked. */
  show_sales_reference: boolean;
  need_demo_tutorial: boolean;
  need_customer_contact_person: boolean;
  due_list_with_address: boolean;
  due_list_show_area: boolean;
  daily_book_show_bank_balance: boolean;
  daily_book_show_mobile_balance: boolean;
  need_relation_info: boolean;
  need_customer_mother_name: boolean;
  need_customer_sex: boolean;
  /** When the day turns over at this property. HH:MM. */
  hotel_check_in_time: string;
  hotel_check_out_time: string;
  /**
   * How long a tentative hold keeps a room, in whole hours -- and the longest
   * the desk may ask for.
   *
   * ⚠️ Hours on the clock, not days. A hold used to run to the end of its last
   * day, so one taken in the morning and one taken at night lapsed together.
   */
  hotel_hold_hours: string;
  hotel_hold_max_hours: string;
  /** The small print under the registration card a guest signs at check-in. */
  hotel_registration_terms: string;
  /**
   * How this property quotes its rates: 'exclusive' (the rate is before VAT and
   * service charge, both added on the bill -- the way every property has billed
   * so far) or 'inclusive' (the rate the guest is quoted is the whole price, and
   * the bill works the tax and service charge back out of it).
   *
   * ⚠️ A SNAPSHOT, NOT A RECALCULATION. A bill already made keeps the figures it
   * was made at; this only changes what the NEXT line is worked out as.
   */
  hotel_vat_mode: string;
  /** 'customer' (default): a balance at check-out goes to a party. 'bill': it may stay on the booking. */
  hotel_due_mode: string;
  /** 'bill' (default): income is posted with the bill. 'settlement': with the money, on one voucher. */
  hotel_income_mode: string;
  /** False when the company has no Guest Receivable head, so 'settlement' cannot be chosen. */
  hotel_guest_receivable_ready?: boolean;
  salutation_male: string;
  salutation_female: string;
  salutation_other: string;
  letter_signature: string;
  need_customer_date_of_birth: boolean;
  need_customer_occupation: boolean;
  need_customer_permanent_address: boolean;
  need_customer_photo: boolean;
  need_customer_national_id: boolean;
  need_nominee_photo: boolean;
  need_customer_area: boolean;
  /**
   * Whether a customer is looked after by a member of staff: the picker on the
   * Add and Edit Customer forms, and the filter and column on List Customers.
   */
  need_customer_handle_by_employee: boolean;
  show_voucher_image: boolean;
  multi_product_order: boolean;
  /** Whether the cash forms ask which product a receipt or payment was for. */
  product_tracking: boolean;
  /** Whether Product List shows its second delete button (product + opening invoice). */
  delete_with_opening_invoice: boolean;
  /** Invoices dated before this day may be deleted with their product. */
  delete_with_opening_invoice_date: string;
  company_scheme: boolean;
  old_software_module: boolean;
  quotation_module: boolean;
  lpg_business_module: boolean;
  halkhata_module: boolean;
  zakat_module: boolean;
  somity_module: boolean;
  reseller_dashboard_module: boolean;
  business_insights_module: boolean;
  invoice_module: boolean;
  company_scheme_due_days: NumberField;
  /** '' = no fixed day (the days rule); '0'..'6' = Sunday..Saturday. */
  company_scheme_due_weekday: string;
  /** Share of the property value the allotment letter asks for up front, as a percentage. */
  down_payment_percent: NumberField;
  /** What that share is taken on: 'total' or 'net_payable'. */
  down_payment_base: string;
  /** Yearly late-payment rate the allotment letter quotes, as a percentage. */
  delay_charge_percent: NumberField;
  /**
   * What an allotment letter's reference number starts with, e.g. 'BST/ALLOT'.
   * The year and the sale's serial are added to it to suggest a number, which
   * the clerk issuing the letter can still overwrite.
   */
  letter_ref_prefix: string;
  /**
   * Whether the letter carries its reference number at all. Off, the Ref No
   * line is left off the page -- for an office that numbers its letters by
   * hand on the printed sheet, or does not number them.
   */
  print_letter_ref: boolean;
  /**
   * The date the branch's allotment letters carry, as YYYY-MM-DD. Left empty,
   * the screen issuing a letter offers today. Either way it is only what the
   * clerk is shown -- they can write another date over it before issuing.
   */
  letter_ref_date: string;
  /** Announce a new company registration to this branch. */
  registration_alert: boolean;
  /** Also text the numbers below when one registers. */
  registration_alert_sms: boolean;
  /** Comma-separated mobile numbers the alert texts. */
  registration_alert_mobile: string;
  /** Whether anyone may open an account from the public register page. */
  self_signup_enabled: boolean;
  /** Google Web Client ID; empty = no "Continue with Google" button. */
  google_client_id: string;
}

const resolveImageUrl = (path?: string) => {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const normalizedPath = path
    .replace(/^\/+/, '')
    .replace(shouldStripPublicPrefix ? /^public\//i : /$^/, '');
  return `${API_REMOTE_URL}/${normalizedPath}`;
};

const buildBranchFormData = (data: branchItem, file: File | null) => {
  const payload = new FormData();

  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (key === 'pad_header_image') return;

    if (typeof value === 'boolean') {
      payload.append(key, value ? '1' : '0');
      return;
    }

    payload.append(key, String(value));
  });

  if (file) {
    payload.append('pad_header_image', file);
  }

  return payload;
};

/**
 * The forms a branch may choose, one list per category.
 *
 * The values are the identifiers the screens already switch on, so a saved
 * choice opens the matching existing form; '' is Automatic, which keeps
 * choosing the form as before. The labels are the trade-neutral names the
 * branch sees, never the business-type names behind them. Only forms a
 * category actually has are listed, and no two entries open the same form --
 * except "Both", which is a mode over the two invoice categories rather than a
 * form of its own: it leaves both forms reachable from the one menu entry.
 */
const FORM_VARIANT_OPTIONS: Record<string, { id: string; name: string }[]> = {
  invoice_variant_purchase: [
    { id: '', name: 'Automatic' },
    // Not a third form: a mode. It keeps both existing forms attached to the
    // one Invoice -> Purchase entry and lets the screen ask which one this
    // bill is. The other invoice categories are unchanged.
    { id: 'both', name: 'Both — choose per invoice' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'electronics', name: 'Smart' },
    { id: 'construction', name: 'Classic' },
    { id: 'trading', name: 'Essential' },
  ],
  invoice_variant_sales: [
    { id: '', name: 'Automatic' },
    { id: 'both', name: 'Both — choose per invoice' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'electronics', name: 'Smart' },
    { id: 'company_scheme', name: 'Partner' },
    { id: 'trading', name: 'Essential' },
    { id: 'general', name: 'Standard' },
  ],
  invoice_variant_purchase_return: [
    { id: '', name: 'Automatic' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'standard', name: 'Standard' },
  ],
  invoice_variant_sales_return: [
    { id: '', name: 'Automatic' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'general', name: 'Standard' },
  ],
  invoice_variant_combined: [
    { id: '', name: 'Automatic' },
    { id: 'not_applicable', name: 'Not Applicable' },
    { id: 'trading', name: 'Essential' },
    { id: 'tiles', name: 'Elegant' },
  ],
  // Cash and bank: the trade screens these categories actually have. Cash has a
  // trading screen; bank has only the tiles and the one generic screen.
  form_variant_cash_received: [
    { id: '', name: 'Automatic' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'trading', name: 'Essential' },
    { id: 'general', name: 'Standard' },
  ],
  form_variant_cash_payment: [
    { id: '', name: 'Automatic' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'trading', name: 'Essential' },
    { id: 'general', name: 'Standard' },
  ],
  form_variant_bank_received: [
    { id: '', name: 'Automatic' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'general', name: 'Standard' },
  ],
  form_variant_bank_payment: [
    { id: '', name: 'Automatic' },
    { id: 'tiles', name: 'Elegant' },
    { id: 'general', name: 'Standard' },
  ],
  // The received and payment sides, each taken as one unified screen or as its
  // two separate cash/bank ones. The two choices are independent.
  received_entry_mode: [
    { id: '', name: 'Automatic' },
    { id: 'unified', name: 'Received Entry Form' },
    { id: 'separate', name: 'Separate Cash & Bank Forms' },
  ],
  payment_entry_mode: [
    { id: '', name: 'Automatic' },
    { id: 'unified', name: 'Payment Entry Form' },
    { id: 'separate', name: 'Separate Cash & Bank Forms' },
  ],
};

const toBooleanFlag = (value: unknown) => value == 1 || value === '1' || value === true;

/**
 * What the allotment letter signs off with when a branch has saved nothing —
 * seeded into the editor so it can be reworded rather than typed from scratch.
 * Kept in step with the fallback in pdf/allotment-letter.blade.php.
 */
const defaultSignatureBlock = (companyName = '') =>
  '<p><strong>Authorized Signatory and Company Seal</strong></p>' +
  '<p>Managing Director / Chief Executive Officer</p>' +
  (companyName ? `<p>${companyName}</p>` : '');

/**
 * How much of the page top a pre-printed pad head is assumed to take when a
 * branch has saved no measurement -- about the depth of the software one.
 */
const defaultPreprintedPadHeight = 150;

/**
 * The rates the allotment letter has always quoted, kept as the values a branch
 * starts from. Match the fallbacks in UnitSaleController.
 */
const defaultDownPaymentPercent = 30;
const defaultDownPaymentBase = 'total';
const defaultDelayChargePercent = 10;
const defaultCompanySchemeDueDays = 30;
/** Kept in step with the `?? 30` in SettingsController::branch(). */
const defaultReportDays = 30;
const schemeDueWeekdays = [
  { id: '', name: 'No fixed day (use days)' },
  { id: '0', name: 'Sunday' },
  { id: '1', name: 'Monday' },
  { id: '2', name: 'Tuesday' },
  { id: '3', name: 'Wednesday' },
  { id: '4', name: 'Thursday' },
  { id: '5', name: 'Friday' },
  { id: '6', name: 'Saturday' },
];

/** Branch Setup -> Product Dropdown. Multiple Line is what the box has always
    done, so it is also what a branch that has never been asked gets. */
const ddlLineOptions = [
  { id: 'multiple', name: 'Multiple Line' },
  { id: 'single', name: 'Single Line' },
];

/**
 * A saved choice as the form's own text. Unset metas come back false, so only
 * a real answer is kept.
 */
const metaTextOr = (value: unknown, fallback: string) =>
  value === null || value === undefined || value === '' || value === false
    ? fallback
    : String(value);

/**
 * A number of hours, said the way somebody says it.
 *
 * 168 is a correct answer to "how long is the hold" and an unreadable one. The
 * field takes hours because that is what the engine counts, and this is what
 * makes 168 legible as a week without making the form ask in two units.
 *
 * Days only where the hours divide into whole ones -- "1 day 12 hours" is
 * harder to read at a glance than "36 hours", and the number in the box is the
 * one that decides anything.
 */
const spellHours = (value: string): string => {
  const hours = Number(value);

  if (!Number.isFinite(hours) || hours < 1) return '';
  if (hours % 24 !== 0) return `${hours} hour${hours === 1 ? '' : 's'}`;

  const days = hours / 24;

  if (days % 7 === 0 && days > 7) {
    const weeks = days / 7;
    return `${days} days — ${weeks} weeks`;
  }

  return `${days} day${days === 1 ? '' : 's'}`;
};

/**
 * A stored 'YYYY-MM-DD' as a date on the calendar.
 *
 * Read out by hand rather than handed to `new Date`, which reads that shape as
 * UTC midnight — east of Greenwich that is still the day before, and the picker
 * would open on it.
 */
const parseIsoDate = (value: string): Date | null => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

  if (!parts) {
    return null;
  }

  const date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

/** And back again, off the local parts for the same reason. */
const toIsoDate = (date: Date | null) =>
  date && !Number.isNaN(date.getTime())
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`
    : '';

/**
 * A saved rate as the number it is. Unset metas come back false, but a saved 0
 * is a real answer -- a branch that asks for nothing -- so it stays.
 */
const metaNumberOr = (value: unknown, fallback: number): number => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * The choice cards on the Hotel Setup step. Every option has its own colour.
 * Whole class names, because Tailwind only ships what it can read in the source.
 */
const HOTEL_RADIO_TONES = {
  blue: {
    bar: 'border-l-blue-500',
    card: 'border-blue-500 bg-blue-50 dark:bg-blue-500/15',
    title: 'text-blue-700 dark:text-blue-300',
    ring: 'border-blue-500',
    fill: 'border-blue-600 bg-blue-600',
  },
  violet: {
    bar: 'border-l-violet-500',
    card: 'border-violet-500 bg-violet-50 dark:bg-violet-500/15',
    title: 'text-violet-700 dark:text-violet-300',
    ring: 'border-violet-500',
    fill: 'border-violet-600 bg-violet-600',
  },
  amber: {
    bar: 'border-l-amber-500',
    card: 'border-amber-500 bg-amber-50 dark:bg-amber-500/15',
    title: 'text-amber-700 dark:text-amber-300',
    ring: 'border-amber-500',
    fill: 'border-amber-600 bg-amber-600',
  },
  teal: {
    bar: 'border-l-teal-500',
    card: 'border-teal-500 bg-teal-50 dark:bg-teal-500/15',
    title: 'text-teal-700 dark:text-teal-300',
    ring: 'border-teal-500',
    fill: 'border-teal-600 bg-teal-600',
  },
  indigo: {
    bar: 'border-l-indigo-500',
    card: 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15',
    title: 'text-indigo-700 dark:text-indigo-300',
    ring: 'border-indigo-500',
    fill: 'border-indigo-600 bg-indigo-600',
  },
  emerald: {
    bar: 'border-l-emerald-500',
    card: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15',
    title: 'text-emerald-700 dark:text-emerald-300',
    ring: 'border-emerald-500',
    fill: 'border-emerald-600 bg-emerald-600',
  },
};

type HotelRadioTone = keyof typeof HOTEL_RADIO_TONES;

const hotelRadioCard = (chosen: boolean, tone: HotelRadioTone, disabled = false) =>
  `relative flex items-start gap-3 rounded-lg border-2 border-l-[6px] p-4 transition ${
    disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md'
  } ${
    chosen
      ? `${HOTEL_RADIO_TONES[tone].card} shadow-md`
      : `border-[rgb(var(--c-border))] ${HOTEL_RADIO_TONES[tone].bar}`
  }`;

const hotelRadioTitle = (tone: HotelRadioTone) =>
  `block text-base font-bold ${HOTEL_RADIO_TONES[tone].title}`;

/** The radio itself, drawn; the real input stays in the label for the keyboard. */
const HotelRadioMark = ({ chosen, tone }: { chosen: boolean; tone: HotelRadioTone }) => (
  <span
    aria-hidden="true"
    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50 ${
      chosen ? HOTEL_RADIO_TONES[tone].fill : `bg-white dark:bg-transparent ${HOTEL_RADIO_TONES[tone].ring}`
    }`}
  >
    {chosen && (
      <svg viewBox="0 0 16 16" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M3 8.5l3.2 3.2L13 4.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </span>
);

/**
 * VAT Setup — the two ways a hotel bill can read its own rate card.
 *
 * ⚠️ THIS IS ABOUT WHAT A RATE MEANS, NOT WHAT A TAX IS. Both modes charge the
 * same service charge and the same VAT out of the same bill; they differ only
 * in whether the rate the guest was quoted is the room BEFORE those or the whole
 * price WITH them inside. A hotel that advertises a room at 3,000 and takes
 * 3,000 is inclusive even though the desk still separates rent, service charge
 * and VAT behind it.
 *
 * The figures below are worked at a 3,000 room, the 5% service charge and 15%
 * VAT, so the two cards can be read against each other line by line. They are
 * an illustration, not this property's rates — those live on Hotel Setup →
 * Service Charge and on each Room Type and Charge.
 *
 * ⚠️ INCLUSIVE ROUNDS ITS PARTS, NOT ITS TOTAL. Rent and service charge are
 * worked back out of the quoted price and rounded, and VAT is what is LEFT —
 * so the parts always add up to exactly what the guest was quoted. Rounding VAT
 * on its own would leave the bill a paisa off the rate card.
 */
const HOTEL_VAT_MODES = [
  {
    id: 'exclusive',
    label: 'VAT Excluding',
    blurb:
      'The rate is the room alone. Service charge and VAT come on top, so a 3,000 room bills more than 3,000.',
    lines: [
      ['Room rent', '3,000.00'],
      ['Service charge, 5%', '150.00'],
      ['VAT, 15% on 3,150.00', '472.50'],
    ],
    total: ['The guest pays', '3,622.50'],
  },
  {
    id: 'inclusive',
    label: 'VAT Including',
    blurb:
      'The rate is the whole price. The guest pays exactly it, and rent, service charge and VAT are worked back out of it.',
    lines: [
      ['Room rent', '2,484.47'],
      ['Service charge, 5%', '124.22'],
      ['VAT, the rest of the 3,000', '391.31'],
    ],
    total: ['The guest pays', '3,000.00'],
  },
];

const AddBranch = () => {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const branchEditData = useSelector((state: any) => state.branchList);
  const settings = useSelector((state: any) => state.settings);

  /**
   * The Modules and SaaS steps: Super Administrator and Administrator only (owner, 4 Dec
   * 2026) -- by role, as the API decides it (CompanyRoleScope::isAdministrator),
   * not by permission, which had drifted onto other roles.
   *
   * Hiding it is only tidiness. BranchController drops every platform setting
   * from the save for any other role, so a request posted straight at the
   * endpoint changes nothing.
   */
  const isAdministrator = Boolean(settings?.data?.is_administrator);

  /**
   * The face terminals step is for whoever administers them -- the same key the
   * API asks for, so the step never appears to somebody whose save would be
   * refused.
   */
  const canManageTerminals = hasPermission(settings?.data?.permissions || [], 'hrm.attendance.device.manage');

  // Built rather than fixed, so the step numbering and the "of N" count stay
  // right for everyone who does not see the extra one.
  // Language Settings: the company's Bangla switch and this branch's default
  // screen/print language and digits. Only for whoever holds the key its API
  // asks for. Saved by the branch's Update (it calls the step's own save
  // before leaving), so it has no button of its own.
  const canManageLanguage = hasPermission(settings?.data?.permissions || [], 'language.settings');
  // Owner-level: which salary engine this branch's Salary Generate uses.
  const canManageSalaryEngine = hasPermission(settings?.data?.permissions || [], 'salary.engine.manage');


  const paperSizeOptions = [
    { id: '', name: t('adminUi.branch.selectInvoicePageSize') },
    ...((settings?.branchSettings?.paperSize || []).map((item: any) => ({
      id: String(item?.id ?? ''),
      name: item?.name ?? '',
    })) as { id: string; name: string }[]),
  ];
  const initialBranch: branchItem = {
    id: '',
    branch_id: '',
    name: '',
    branch_types_id: '',
    branchTypeText: '', // Add this line
    business_type_id: '',
    inventory_system_id: 1, // default: General Inventory
    email: '',
    pad_heading_print: '',
    pad_print_mode: 'software',
    preprinted_pad_height: defaultPreprintedPadHeight,
    // Off unless the branch asks: the pad prints exactly as it did before the
    // logo existed, and no branch has to opt out after an upgrade.
    pad_logo_enabled: false,
    pad_logo_position: 'right',
    pad_logo_width: PAD_LOGO_DEFAULT_WIDTH,
    pad_logo_height: PAD_LOGO_DEFAULT_HEIGHT,
    pad_logo_margin_top: PAD_LOGO_DEFAULT_MARGIN,
    pad_logo_margin_right: PAD_LOGO_DEFAULT_MARGIN,
    pad_logo_margin_left: PAD_LOGO_DEFAULT_MARGIN,
    address: '',
    print_size: '',
    contact_person: '',
    paper_size: '',
    print_sizeText: '', // Add this line
    purchase_note: '',
    sales_note: '',
    combined_invoice_note: false,
    invoice_variant_purchase: '',
    invoice_variant_sales: '',
    invoice_variant_purchase_return: '',
    invoice_variant_sales_return: '',
    invoice_variant_combined: '',
    form_variant_cash_received: '',
    form_variant_cash_payment: '',
    form_variant_bank_received: '',
    form_variant_bank_payment: '',
    received_entry_mode: '',
    payment_entry_mode: '',
    money_format: '',
    mobile_number_format: '',
    phone: '',
    notes: '',
    invoice_label: '',
    manual_voucher_no_label: '',
    manual_voucher_date_label: '',
    manual_challan_no_label: '',
    manual_challan_date_label: '',
    ledger_discount_split: '',
    // On: every ledger has shown its product lines since the report existed.
    ledger_show_product_details: true,
    decimal_places: 0,
    rounding_mode: 'normal',
    dashboard_top_sales_days: 0,
    dashboard_top_purchase_days: 0,
    dashboard_due_soon_days: 0,
    default_report_days: defaultReportDays,
    device_identifier_text: '',
    status: '',
    warranty_controll: false,
    have_warehouse: false,
    share_product_with_other_branch: false,
    share_customer_with_other_branch: false,
    have_customer_sl: false,
    have_is_guaranter: false,
    have_customer_nominee: false,
    stock_report_type: false,
    need_product_group: false,
    need_package: false,
    need_code: false,
    product_list_inline_edit: false,
    is_opening: false,
    multiple_opening_allow: false,
    use_bangla: false,
    report_zero_bal: false,
    warn_negative_stock_sale: false,
    block_negative_stock_sale: false,
    deduct_stock_on_delivery: false,
    re_sale_to_advance: false,
    re_cost_to_wip: false,
    manufactur_control: false,
    sms_service: false,
    received_sms: false,
    purchase_sms: false,
    sales_sms: false,
    payment_sms: false,
    booking_sms: false,
    day_close_reminder: false,
    day_close_auto: false,
    cash_payment_discount: false,
    import_module: false,
    branch_transfer_module: true,
    labour_module: true,
    hrm_module: true,
    requisition_module: true,
    asset_module: true,
    help_module: true,
    date_format: DEFAULT_DATE_FORMAT,
    pad_header_image: '',
    show_instalment_list: false,
    show_brand_in_invoice: false,
    show_category_in_invoice: false,
    show_description_in_invoice: false,
    // Product Dropdown. The five the search box has always shown start on; the
    // two it has never shown start off. The API settles an untouched branch the
    // same way -- see getBranchEdit().
    product_ddl_show_name: true,
    product_ddl_show_category: true,
    product_ddl_show_brand: false,
    product_ddl_show_group: false,
    product_ddl_show_purchase_price: true,
    product_ddl_show_sales_price: true,
    product_ddl_show_unit: true,
    // Off even for a branch that has never opened this step: it is the one
    // detail that costs the search anything, and no branch shows one today.
    product_ddl_show_balance: false,
    product_ddl_lines: 'multiple',
    // Customer / Supplier Dropdown. All four lines the party search box has
    // always shown start on; the API settles an untouched branch the same way --
    // see getBranchEdit().
    party_ddl_show_code: true,
    party_ddl_show_mobile: true,
    party_ddl_show_address: true,
    party_ddl_show_father: true,
    party_ddl_lines: 'multiple',
    show_spelling_of_money: false,
    show_sales_balance_summary: false,
    // On: the tiles sales screen keeps refusing a line under its cost, which
    // is what every branch did before this switch existed.
    block_below_cost_sale: true,
    show_sales_reference: true,
    // Payroll: how a gross wage splits into pay heads. Off until set.
    wage_split_enabled: false,
    overtime_with_salary: false,
    wage_split_medical: '',
    wage_split_transport: '',
    wage_split_food: '',
    wage_split_divisor: '1.5',
    wage_split_house_rent_percent: '50',
    need_demo_tutorial: false,
    need_customer_contact_person: false,
    due_list_with_address: false,
    due_list_show_area: true,
    daily_book_show_bank_balance: true,
    daily_book_show_mobile_balance: true,
    need_relation_info: false,
    need_customer_mother_name: false,
    need_customer_sex: false,
    // Noon out and two in -- what most of the trade runs on, with two hours for
    // housekeeping between. The server holds the same pair, so a branch nobody
    // has asked reads the same here as it does on the hotel screens.
    hotel_check_in_time: '14:00',
    hotel_check_out_time: '12:00',
    // ⚠️ Two hours, and a day at most. A HOLD IS NOT A BOOKING -- it is the desk
    // waiting for somebody who said they were coming, so the default is a wait
    // and not a reservation. The server holds the same two numbers as its own
    // fallback, so the form and the engine cannot disagree about an unset
    // branch.
    hotel_hold_hours: '2',
    hotel_hold_max_hours: '24',
    hotel_registration_terms: '',
    // The way every property has billed so far: the rate is before tax.
    hotel_vat_mode: 'exclusive',
    hotel_due_mode: 'customer',
    hotel_income_mode: 'bill',
    salutation_male: '',
    salutation_female: '',
    salutation_other: '',
    letter_signature: defaultSignatureBlock(settings?.data?.company?.name || ''),
    need_customer_date_of_birth: false,
    need_customer_occupation: false,
    need_customer_permanent_address: false,
    need_customer_photo: false,
    need_customer_national_id: false,
    need_nominee_photo: false,
    need_customer_area: false,
    need_customer_handle_by_employee: false,
    show_voucher_image: false,
    multi_product_order: false,
    product_tracking: false,
    delete_with_opening_invoice: false,
    delete_with_opening_invoice_date: '',
    company_scheme: false,
    old_software_module: false,
    quotation_module: false,
    lpg_business_module: false,
    halkhata_module: false,
    zakat_module: false,
    somity_module: false,
    reseller_dashboard_module: true,
    business_insights_module: false,
    invoice_module: true,
    company_scheme_due_days: defaultCompanySchemeDueDays,
    company_scheme_due_weekday: '',
    down_payment_percent: defaultDownPaymentPercent,
    down_payment_base: defaultDownPaymentBase,
    delay_charge_percent: defaultDelayChargePercent,
    letter_ref_prefix: '',
    // On, because every letter printed so far has carried its reference.
    print_letter_ref: true,
    letter_ref_date: '',
    registration_alert: false,
    registration_alert_sms: false,
    registration_alert_mobile: '',
    self_signup_enabled: true,
    google_client_id: '',
  };
  const [buttonLoading, setButtonLoading] = useState(false);
  const [padHeaderFile, setPadHeaderFile] = useState<File | null>(null);
  const [padHeaderPreview, setPadHeaderPreview] = useState('');
  const [currentStep, setCurrentStep] = useState(0);
  const dispatch = useDispatch();

  const { id } = useParams();

  // Clearing an opening is only meaningful for a branch that already exists,
  // and only for those trusted with it. The branch must also still be taking
  // its openings -- see showClearOpening below.
  const canClearOpening =
    Boolean(id) &&
    hasPermission(settings?.data?.permissions || [], 'branch.opening.clear');
  const [confirmClearOpening, setConfirmClearOpening] = useState(false);
  const [clearingOpening, setClearingOpening] = useState(false);

  // Clearing a branch's transactions takes every voucher it holds out of the
  // books, so it carries a permission of its own rather than riding along on
  // the one that clears openings.
  const canClearTransactions =
    Boolean(id) &&
    hasPermission(settings?.data?.permissions || [], 'branch.transaction.clear');
  const [confirmClearTransactions, setConfirmClearTransactions] = useState(false);
  const [clearingTransactions, setClearingTransactions] = useState(false);

  // null while nothing is being cleared, 0-100 while the bar is on screen.
  const [clearProgress, setClearProgress] = useState<number | null>(null);
  // What the bar says while it runs and once it is done. Only one clear can be
  // in flight at a time, so a single pair covers both buttons.
  const [clearLabel, setClearLabel] = useState({ running: '', done: '' });
  const clearProgressTick = useRef<ReturnType<typeof setInterval> | null>(null);
  const clearProgressHide = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Leaving the page mid-clear would otherwise leave both timers running against
  // a component that no longer exists.
  useEffect(
    () => () => {
      if (clearProgressTick.current) clearInterval(clearProgressTick.current);
      if (clearProgressHide.current) clearTimeout(clearProgressHide.current);
    },
    [],
  );

  /**
   * A clear destroys or withdraws figures that are kept nowhere else, so it
   * should not feel like a button that does nothing. The bar is deliberately
   * unhurried: it creeps up while the request is in flight, easing off so it
   * never reaches the end on its own, and a fast answer is still held for
   * MIN_VISIBLE_MS before it completes. What the user reads is "this took some
   * doing", which is the truth of what just happened to their data.
   *
   * Both clears run this way, so the choreography lives here once and each
   * caller supplies only the endpoint and the words.
   */
  const runClear = async (options: {
    url: string;
    setBusy: (busy: boolean) => void;
    closeDialog: () => void;
    running: string;
    done: string;
    successFallback: string;
    errorFallback: string;
  }) => {
    if (!id) return;

    const MIN_VISIBLE_MS = 2600;
    const startedAt = Date.now();

    options.setBusy(true);
    // The dialog goes first, so the bar it would otherwise dim is in plain view.
    options.closeDialog();
    setClearLabel({ running: options.running, done: options.done });
    setClearProgress(4);

    if (clearProgressHide.current) clearTimeout(clearProgressHide.current);
    if (clearProgressTick.current) clearInterval(clearProgressTick.current);

    clearProgressTick.current = setInterval(() => {
      setClearProgress((current) => {
        const value = current ?? 0;
        if (value >= 92) return value;
        // Each step covers a twelfth of what is left, so it slows as it goes.
        return Math.min(92, value + Math.max(1, (92 - value) / 12));
      });
    }, 320);

    try {
      const response = await httpService.post(options.url, {
        branch_id: id,
      });

      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_VISIBLE_MS) {
        await new Promise((resolve) =>
          setTimeout(resolve, MIN_VISIBLE_MS - elapsed),
        );
      }

      toast.success(response?.data?.message || options.successFallback);
    } catch (error: any) {
      // A refusal the server explains -- no permission, expired session, no
      // network -- has already been said once by the http interceptor, and
      // saying it again only stacks the same words twice on screen.
      if (!error?.toastReported) {
        toast.error(
          error?.response?.data?.message ||
          error?.message ||
          options.errorFallback,
        );
      }
    } finally {
      if (clearProgressTick.current) {
        clearInterval(clearProgressTick.current);
        clearProgressTick.current = null;
      }

      setClearProgress(100);
      options.setBusy(false);

      // Long enough for the bar to visibly reach the end before it disappears.
      clearProgressHide.current = setTimeout(() => setClearProgress(null), 700);
    }
  };

  // SaaS Setup -> hard-delete all designations, levels, departments and grades.
  // One owner account only; the API decides it, this only hides the button.
  const canPurgeHrmSetup = Boolean(settings?.data?.can_purge_hrm_setup);
  const [confirmPurgeHrm, setConfirmPurgeHrm] = useState(false);
  const [purgeHrmText, setPurgeHrmText] = useState('');
  const [purgingHrm, setPurgingHrm] = useState(false);
  const [purgeEmployees, setPurgeEmployees] = useState(false);
  const [purgeSalary, setPurgeSalary] = useState(false);
  const [purgeBonus, setPurgeBonus] = useState(false);
  // Nothing ticked to start with: each deletion is chosen, never assumed (owner, 31 Dec 2026).
  const [purgeSetup, setPurgeSetup] = useState(false);
  const [purgeAttendance, setPurgeAttendance] = useState(false);
  const [purgeAttendanceAll, setPurgeAttendanceAll] = useState(false);
  const [purgeLoans, setPurgeLoans] = useState(false);

  const handlePurgeHrmSetup = async () => {
    if (purgingHrm || purgeHrmText !== 'DELETE' || !id) return;
    setPurgingHrm(true);
    try {
      const response = await httpService.post(API_HRMS_SETUP_PURGE_URL, {
        confirm: 'DELETE',
        branch_id: id,
        include_employees: purgeEmployees,
        include_salary: purgeSalary || purgeEmployees,
        include_bonus: purgeBonus || purgeEmployees,
        include_setup: purgeSetup,
        include_attendance: purgeAttendance || purgeEmployees,
        include_attendance_all: purgeAttendanceAll,
        include_loans: purgeLoans || purgeEmployees,
      });
      const c = response?.data?.data || {};
      const parts = [
        c.employees != null && t('saasSetup.purge.cntEmployees', { n: c.employees, v: c.employee_related_rows ?? 0 }),
        c.salary_rows != null && t('saasSetup.purge.cntSalary', { n: c.salary_rows, v: c.salary_vouchers ?? 0 }),
        c.bonus_rows != null && t('saasSetup.purge.cntBonus', { n: c.bonus_rows, v: c.bonus_vouchers ?? 0 }),
        c.attendance_rows != null && t('saasSetup.purge.cntAttendance', { n: c.attendance_rows }),
        c.loan_rows != null && t('saasSetup.purge.cntLoans', { n: c.loan_rows, v: c.loan_vouchers ?? 0 }),
        c.designations != null &&
          t('saasSetup.purge.cntSetup', {
            designations: c.designations,
            levels: c.designation_levels ?? 0,
            departments: c.departments ?? 0,
            grades: c.grades ?? 0,
          }),
      ].filter(Boolean);
      toast.success(toLocalDigits(t('saasSetup.purge.deleted', { summary: parts.join(', ') }), i18n.language));
      setConfirmPurgeHrm(false);
      setPurgeHrmText('');
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('saasSetup.purge.failed'));
      }
    } finally {
      setPurgingHrm(false);
    }
  };

  // Hotel branch -> Delete Hotel Data, permanently (owner, 2 Jan 2027).
  // One owner account and a hotel branch; the API decides both, this only hides the button.
  const canResetHotel = Boolean(settings?.data?.can_reset_hotel_branch);
  const [confirmHotelReset, setConfirmHotelReset] = useState(false);
  const [hotelResetText, setHotelResetText] = useState('');
  const [hotelResetPreview, setHotelResetPreview] = useState<any>(null);
  const [hotelResetLoading, setHotelResetLoading] = useState(false);
  const [hotelResetting, setHotelResetting] = useState(false);
  // One tick per kind of data, none ticked to start with: each deletion is
  // chosen, never assumed (owner, 2 Jan 2027). Same keys as the API's include_<kind>.
  const HOTEL_RESET_KINDS = ['bookings', 'payments', 'vouchers', 'openings', 'parties', 'products', 'hrm'] as const;
  type HotelResetKind = (typeof HOTEL_RESET_KINDS)[number];
  const noKinds = (): Record<HotelResetKind, boolean> =>
    Object.fromEntries(HOTEL_RESET_KINDS.map((k) => [k, false])) as Record<HotelResetKind, boolean>;
  const [hotelResetKinds, setHotelResetKinds] = useState<Record<HotelResetKind, boolean>>(noKinds);
  const hotelResetAny = HOTEL_RESET_KINDS.some((k) => hotelResetKinds[k]);
  const kindParams = (kinds: Record<HotelResetKind, boolean>) =>
    Object.fromEntries(HOTEL_RESET_KINDS.map((k) => [`include_${k}`, kinds[k]]));

  const closeHotelReset = () => {
    setConfirmHotelReset(false);
    setHotelResetText('');
    setHotelResetPreview(null);
    setHotelResetKinds(noKinds());
  };

  const toggleHotelResetKind = (kind: HotelResetKind, checked: boolean) => {
    const next = { ...hotelResetKinds, [kind]: checked };
    setHotelResetKinds(next);
    setHotelResetPreview(null);
    openHotelReset(next);
  };

  // The dialog opens on the server's own count, so what is typed DELETE for is what goes.
  const openHotelReset = async (kinds: Record<HotelResetKind, boolean> = hotelResetKinds) => {
    if (!id || hotelResetLoading) return;
    setHotelResetLoading(true);
    try {
      const response = await httpService.post(API_BRANCH_HOTEL_RESET_PREVIEW_URL, {
        branch_id: id,
        ...kindParams(kinds),
      });
      setHotelResetPreview(response?.data?.data || {});
      setConfirmHotelReset(true);
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('saasSetup.hotelReset.failed'));
      }
    } finally {
      setHotelResetLoading(false);
    }
  };

  const handleHotelReset = async () => {
    if (hotelResetting || hotelResetText !== 'DELETE' || !hotelResetAny || !id) return;
    setHotelResetting(true);
    try {
      const response = await httpService.post(API_BRANCH_HOTEL_RESET_RUN_URL, {
        branch_id: id,
        confirm: 'DELETE',
        ...kindParams(hotelResetKinds),
      });
      const c = response?.data?.data || {};
      toast.success(
        toLocalDigits(t('saasSetup.hotelReset.deleted', { n: c.total_rows ?? 0 }), i18n.language),
      );
      closeHotelReset();
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('saasSetup.hotelReset.failed'));
      }
    } finally {
      setHotelResetting(false);
    }
  };

  const handleClearOpening = () => {
    if (clearingOpening || clearingTransactions) return;

    return runClear({
      url: API_BRANCH_CLEAR_OPENING_URL,
      setBusy: setClearingOpening,
      closeDialog: () => setConfirmClearOpening(false),
      running: t('adminUi.branch.clearingOpeningBalances'),
      done: t('adminUi.branch.openingCleared'),
      successFallback: t('adminUi.branch.openingCleared'),
      errorFallback: t('adminUi.branch.couldNotClearOpening'),
    });
  };

  const handleClearTransactions = () => {
    if (clearingOpening || clearingTransactions) return;

    return runClear({
      url: API_BRANCH_CLEAR_TRANSACTION_URL,
      setBusy: setClearingTransactions,
      closeDialog: () => setConfirmClearTransactions(false),
      running: t('adminUi.branch.clearingTransactions'),
      done: t('adminUi.branch.transactionsCleared'),
      successFallback: t('adminUi.branch.transactionsCleared'),
      errorFallback: t('adminUi.branch.couldNotClearTransactions'),
    });
  };

  useEffect(() => {
    if (id) {
      dispatch(editBranch(id));
    }
  }, [dispatch, id]);

  useEffect(() => {
    if (
      settings?.branchSettings?.branchType?.length &&
      settings?.branchSettings?.businessType?.length &&
      settings?.branchSettings?.paperSize?.length
    ) {
      return;
    }

    dispatch(getBranchSettings(undefined) as any);
  }, [
    dispatch,
    settings?.branchSettings?.branchType?.length,
    settings?.branchSettings?.businessType?.length,
    settings?.branchSettings?.paperSize?.length,
  ]);

  useEffect(() => {
    const branch = branchEditData?.editData?.branch;
    if (branch) {
      const b = branch;

      setFormData(prev => ({
        ...prev,
        ...b,
        pad_heading_print: b.pad_heading_print != null ? String(b.pad_heading_print) : '',
        pad_print_mode: metaTextOr(b.pad_print_mode, 'software'),
        preprinted_pad_height: metaNumberOr(b.preprinted_pad_height, defaultPreprintedPadHeight),
        // A logo is off unless a saved answer says otherwise, which is what an
        // untouched meta reads as. The numbers fall back to the defaults the
        // form starts with, so an older branch never opens the screen blank.
        pad_logo_enabled: toBooleanFlag(b.pad_logo_enabled),
        pad_logo_position: normalizePadLogoPosition(b.pad_logo_position),
        pad_logo_width: metaNumberOr(b.pad_logo_width, PAD_LOGO_DEFAULT_WIDTH),
        pad_logo_height: metaNumberOr(b.pad_logo_height, PAD_LOGO_DEFAULT_HEIGHT),
        pad_logo_margin_top: metaNumberOr(b.pad_logo_margin_top, PAD_LOGO_DEFAULT_MARGIN),
        pad_logo_margin_right: metaNumberOr(b.pad_logo_margin_right, PAD_LOGO_DEFAULT_MARGIN),
        pad_logo_margin_left: metaNumberOr(b.pad_logo_margin_left, PAD_LOGO_DEFAULT_MARGIN),
        paper_size: b.paper_size != null ? String(b.paper_size) : '',
        device_identifier_text:
          b.device_identifier_text == null ||
            b.device_identifier_text === '' ||
            b.device_identifier_text === 0 ||
            b.device_identifier_text === '0'
            ? ''
            : String(b.device_identifier_text),
        dashboard_top_sales_days: b.dashboard_top_sales_days != null ? b.dashboard_top_sales_days : 0,
        dashboard_top_purchase_days:
          b.dashboard_top_purchase_days != null ? b.dashboard_top_purchase_days : 0,
        dashboard_due_soon_days:
          b.dashboard_due_soon_days != null ? b.dashboard_due_soon_days : 0,

        // 🔑 CHECKBOX FIX
        is_opening: toBooleanFlag(b.is_opening),
        // Off unless the branch asked for it, which is what an unsaved meta
        // reads back as.
        multiple_opening_allow: toBooleanFlag(b.multiple_opening_allow),
        // The API answers 1 for a branch that has never been asked, since its
        // ledgers have always printed the product lines. A key the server does
        // not send at all (an install a version behind) is read the same way.
        ledger_show_product_details:
          b.ledger_show_product_details == null
            ? true
            : toBooleanFlag(b.ledger_show_product_details),
        have_is_guaranter: toBooleanFlag(b.have_is_guaranter),
        have_customer_nominee: toBooleanFlag(b.have_customer_nominee),
        report_zero_bal: toBooleanFlag(b.report_zero_bal),
        warn_negative_stock_sale: toBooleanFlag(b.warn_negative_stock_sale),
        block_negative_stock_sale: toBooleanFlag(b.block_negative_stock_sale),
        deduct_stock_on_delivery: toBooleanFlag(b.deduct_stock_on_delivery),
        re_sale_to_advance: toBooleanFlag(b.re_sale_to_advance),
        re_cost_to_wip: toBooleanFlag(b.re_cost_to_wip),
        manufactur_control: toBooleanFlag(b.manufactur_control),
        warranty_controll: toBooleanFlag(b.warranty_controll),
        have_warehouse: toBooleanFlag(b.have_warehouse),
        share_product_with_other_branch: toBooleanFlag(b.share_product_with_other_branch),
        share_customer_with_other_branch: toBooleanFlag(b.share_customer_with_other_branch),
        have_customer_sl: toBooleanFlag(b.have_customer_sl),
        stock_report_type: toBooleanFlag(b.stock_report_type),
        need_product_group: toBooleanFlag(b.need_product_group),
        need_package: toBooleanFlag(b.need_package),
        need_code: toBooleanFlag(b.need_code),
        product_list_inline_edit: toBooleanFlag(b.product_list_inline_edit),
        use_bangla: toBooleanFlag(b.use_bangla),
        show_instalment_list: toBooleanFlag(b.show_instalment_list),
        show_spelling_of_money: toBooleanFlag(b.show_spelling_of_money),
        show_sales_balance_summary: toBooleanFlag(b.show_sales_balance_summary),
        // ⚠️ READ ON WHEN THE SERVER HAS NOTHING. A branch that has never been
        // asked keeps refusing a line under its cost -- the behaviour before
        // this switch existed -- so an absent answer must not read as off.
        show_sales_reference:
          b.show_sales_reference == null
            ? true
            : toBooleanFlag(b.show_sales_reference),
        block_below_cost_sale:
          b.block_below_cost_sale == null || b.block_below_cost_sale === ''
            ? true
            : toBooleanFlag(b.block_below_cost_sale),
        need_demo_tutorial: toBooleanFlag(b.need_demo_tutorial),
        // An unsaved meta reads back as false; show a blank box, not "false".
        wage_split_enabled: toBooleanFlag(b.wage_split_enabled),
        // Unsaved reads as off: overtime keeps its own sheet.
        overtime_with_salary: String(b.overtime_with_salary ?? '') === '1',
        wage_split_medical: b.wage_split_medical ? String(b.wage_split_medical) : '',
        wage_split_transport: b.wage_split_transport ? String(b.wage_split_transport) : '',
        wage_split_food: b.wage_split_food ? String(b.wage_split_food) : '',
        wage_split_divisor: b.wage_split_divisor ? String(b.wage_split_divisor) : '1.5',
        wage_split_house_rent_percent: b.wage_split_house_rent_percent ? String(b.wage_split_house_rent_percent) : '50',
        need_customer_contact_person: toBooleanFlag(b.need_customer_contact_person),
        due_list_with_address: toBooleanFlag(b.due_list_with_address),
        due_list_show_area: toBooleanFlag(b.due_list_show_area),
        daily_book_show_bank_balance: toBooleanFlag(b.daily_book_show_bank_balance),
        daily_book_show_mobile_balance: toBooleanFlag(b.daily_book_show_mobile_balance),
        // A pattern, not a flag: `false` is what an unset meta reads as, and
        // that would put the word "false" in the box.
        mobile_number_format: b.mobile_number_format ? String(b.mobile_number_format) : '',
        need_relation_info: toBooleanFlag(b.need_relation_info),
        need_customer_mother_name: toBooleanFlag(b.need_customer_mother_name),
        need_customer_sex: toBooleanFlag(b.need_customer_sex),
        hotel_check_in_time: b.hotel_check_in_time || '14:00',
        hotel_check_out_time: b.hotel_check_out_time || '12:00',
        hotel_hold_hours: String(b.hotel_hold_hours ?? 2),
        hotel_hold_max_hours: String(b.hotel_hold_max_hours ?? 24),
        hotel_registration_terms: b.hotel_registration_terms ? String(b.hotel_registration_terms) : '',
        // Anything other than the one other answer reads as the default, so a
        // value written by another version cannot leave the screen in a mode it
        // does not know how to bill.
        hotel_vat_mode: metaTextOr(b.hotel_vat_mode, 'exclusive') === 'inclusive' ? 'inclusive' : 'exclusive',
        hotel_due_mode: metaTextOr(b.hotel_due_mode, 'customer') === 'bill' ? 'bill' : 'customer',
        hotel_income_mode: metaTextOr(b.hotel_income_mode, 'bill') === 'settlement' ? 'settlement' : 'bill',
        hotel_guest_receivable_ready: b.hotel_guest_receivable_ready !== false,
        salutation_male: b.salutation_male ? String(b.salutation_male) : '',
        salutation_female: b.salutation_female ? String(b.salutation_female) : '',
        salutation_other: b.salutation_other ? String(b.salutation_other) : '',
        letter_signature: b.letter_signature
          ? String(b.letter_signature)
          : defaultSignatureBlock(settings?.data?.company?.name || ''),
        need_customer_date_of_birth: toBooleanFlag(b.need_customer_date_of_birth),
        need_customer_occupation: toBooleanFlag(b.need_customer_occupation),
        need_customer_permanent_address: toBooleanFlag(b.need_customer_permanent_address),
        need_customer_photo: toBooleanFlag(b.need_customer_photo),
        need_customer_national_id: toBooleanFlag(b.need_customer_national_id),
        need_nominee_photo: toBooleanFlag(b.need_nominee_photo),
        need_customer_area: toBooleanFlag(b.need_customer_area),
        need_customer_handle_by_employee: toBooleanFlag(b.need_customer_handle_by_employee),
        show_voucher_image: toBooleanFlag(b.show_voucher_image),
        multi_product_order: toBooleanFlag(b.multi_product_order),
        product_tracking: toBooleanFlag(b.product_tracking),
        delete_with_opening_invoice: toBooleanFlag(b.delete_with_opening_invoice),
        delete_with_opening_invoice_date: metaTextOr(b.delete_with_opening_invoice_date, '').slice(0, 10),
        company_scheme: toBooleanFlag(b.company_scheme),
        old_software_module: toBooleanFlag(b.old_software_module),
        quotation_module: toBooleanFlag(b.quotation_module),
        lpg_business_module: toBooleanFlag(b.lpg_business_module),
        halkhata_module: toBooleanFlag(b.halkhata_module),
        zakat_module: toBooleanFlag(b.zakat_module),
        somity_module: toBooleanFlag(b.somity_module),
        reseller_dashboard_module: b.reseller_dashboard_module === undefined || b.reseller_dashboard_module === null ? true : toBooleanFlag(b.reseller_dashboard_module),
        business_insights_module: toBooleanFlag(b.business_insights_module),
        invoice_module: b.invoice_module === undefined || b.invoice_module === null ? true : toBooleanFlag(b.invoice_module),
        company_scheme_due_days: metaNumberOr(b.company_scheme_due_days, defaultCompanySchemeDueDays),
        default_report_days: metaNumberOr(b.default_report_days, defaultReportDays),
        company_scheme_due_weekday: metaTextOr(b.company_scheme_due_weekday, ''),
        down_payment_percent: metaNumberOr(b.down_payment_percent, defaultDownPaymentPercent),
        down_payment_base: metaTextOr(b.down_payment_base, defaultDownPaymentBase),
        delay_charge_percent: metaNumberOr(b.delay_charge_percent, defaultDelayChargePercent),
        letter_ref_prefix: metaTextOr(b.letter_ref_prefix, ''),
        // The API resolves this one itself, answering 1 for a branch that has
        // never been asked -- so an old branch keeps printing its reference.
        print_letter_ref: toBooleanFlag(b.print_letter_ref),
        // Held as YYYY-MM-DD whatever the picker shows, so a stored value that
        // came with a time on it is cut back to the day.
        letter_ref_date: metaTextOr(b.letter_ref_date, '').slice(0, 10),
        registration_alert: toBooleanFlag(b.registration_alert),
        registration_alert_sms: toBooleanFlag(b.registration_alert_sms),
        registration_alert_mobile: metaTextOr(b.registration_alert_mobile, ''),
        self_signup_enabled: toBooleanFlag(b.self_signup_enabled),
        google_client_id: metaTextOr(b.google_client_id, ''),
        sms_service: toBooleanFlag(b.sms_service),
        received_sms: toBooleanFlag(b.received_sms),
        purchase_sms: toBooleanFlag(b.purchase_sms),
        sales_sms: toBooleanFlag(b.sales_sms),
        payment_sms: toBooleanFlag(b.payment_sms),
        booking_sms: toBooleanFlag(b.booking_sms),
        day_close_reminder: toBooleanFlag(b.day_close_reminder),
        day_close_auto: toBooleanFlag(b.day_close_auto),
        cash_payment_discount: toBooleanFlag(b.cash_payment_discount),
        import_module: toBooleanFlag(b.import_module),
        // Unset reads as on: these menus predate their switch.
        branch_transfer_module: b.branch_transfer_module === undefined || b.branch_transfer_module === null ? true : toBooleanFlag(b.branch_transfer_module),
        labour_module: b.labour_module === undefined || b.labour_module === null ? true : toBooleanFlag(b.labour_module),
        hrm_module: b.hrm_module === undefined || b.hrm_module === null ? true : toBooleanFlag(b.hrm_module),
        requisition_module: b.requisition_module === undefined || b.requisition_module === null ? true : toBooleanFlag(b.requisition_module),
        asset_module: b.asset_module === undefined || b.asset_module === null ? true : toBooleanFlag(b.asset_module),
        help_module: b.help_module === undefined || b.help_module === null ? true : toBooleanFlag(b.help_module),
        date_format: normalizeDateFormat(b.date_format),
        rounding_mode: ['normal', 'up', 'down'].includes(b.rounding_mode) ? b.rounding_mode : 'normal',
        pad_header_image: b.pad_header_image || b.pad_heading_image || b.letterhead_image || b.pad_image || b.header_image || '',
        show_brand_in_invoice: toBooleanFlag(b.show_brand_in_invoice),
        show_category_in_invoice: toBooleanFlag(b.show_category_in_invoice),
        show_description_in_invoice: toBooleanFlag(b.show_description_in_invoice),
        product_ddl_show_name: toBooleanFlag(b.product_ddl_show_name),
        product_ddl_show_category: toBooleanFlag(b.product_ddl_show_category),
        product_ddl_show_brand: toBooleanFlag(b.product_ddl_show_brand),
        product_ddl_show_group: toBooleanFlag(b.product_ddl_show_group),
        product_ddl_show_purchase_price: toBooleanFlag(b.product_ddl_show_purchase_price),
        product_ddl_show_sales_price: toBooleanFlag(b.product_ddl_show_sales_price),
        product_ddl_show_unit: toBooleanFlag(b.product_ddl_show_unit),
        product_ddl_show_balance: toBooleanFlag(b.product_ddl_show_balance),
        product_ddl_lines: metaTextOr(b.product_ddl_lines, 'multiple'),
        party_ddl_show_code: toBooleanFlag(b.party_ddl_show_code),
        party_ddl_show_mobile: toBooleanFlag(b.party_ddl_show_mobile),
        party_ddl_show_address: toBooleanFlag(b.party_ddl_show_address),
        party_ddl_show_father: toBooleanFlag(b.party_ddl_show_father),
        party_ddl_lines: metaTextOr(b.party_ddl_lines, 'multiple'),
        combined_invoice_note: toBooleanFlag(b.combined_invoice_note),
      }));

      setPadHeaderFile(null);
      setPadHeaderPreview(
        resolveImageUrl(
          b.pad_header_image ||
          b.pad_heading_image ||
          b.letterhead_image ||
          b.pad_image ||
          b.header_image ||
          '',
        ),
      );
    }
  }, [branchEditData?.editData?.branch]);

  const [formData, setFormData] = useState<branchItem>(initialBranch);

  // business_type: 9 Real Estate; 10 Hotel & Motel, 11 Resort, 13 Hotel / Motel.
  const isRealEstate = Number(formData?.business_type_id) === 9;
  const isHotel = [10, 11, 13].includes(Number(formData?.business_type_id));

  const steps = [
    'Basic Info',
    'Print Setup',
    ...(canManageLanguage ? ['Language Settings'] : []),
    'Invoice Setup',
    'Forms Setup',
    'Customer Setup',
    'Product Setup',
    'Dropdown',
    // Shown by the business type chosen on Basic Info; an administrator sees
    // both whatever the type (owner, 4 Dec 2026).
    ...(isAdministrator || isRealEstate ? ['Real Estate Setup'] : []),
    ...(isAdministrator || isHotel ? ['Hotel Setup'] : []),
    'Feature Controls',
    // Modules and SaaS Setup: Super Administrator and Administrator only.
    ...(isAdministrator ? ['Modules'] : []),
    // Attendance: the face terminal's options (terminal managers) and the
    // employee ID card (any HRM branch being edited) -- owner, 12 Dec 2026.
    ...(canManageTerminals || (formData?.id && isModuleOn(formData, 'hrm')) ? ['Attendance'] : []),
    ...(isAdministrator ? ['SaaS Setup'] : []),
  ];

  /**
   * Which panel to show, asked by name.
   *
   * The panels used to be keyed by the number they happened to sit at, so
   * inserting a step in the middle silently renamed every one after it --
   * Real Estate's fields appearing under the Feature Controls heading and so
   * on. Names do not shift when the list grows.
   */
  const stepIndex = (title: string) => steps.indexOf(title);
  const SAAS_STEP = stepIndex('SaaS Setup');
  // The Language Settings step's save, called by Update (see LanguageSettings).
  const languageSave = useRef<(() => Promise<boolean>) | null>(null);
  // The Attendance step's ID card settings, saved with the branch on Update.
  const idCardSave = useRef<(() => Promise<boolean>) | null>(null);
  // Set once the terminal options are read; until then the Update has nothing
  // of the branch's own to send, so it sends nothing (and overwrites nothing).
  const attendanceDeviceLoaded = useRef(false);

  /**
   * "Salary from pay heads": the branch's payroll_engine row. Saved on its own
   * the moment it is switched -- it is not part of the branch form, and the
   * API keeps it apart (salary.engine.manage). Off, Salary Generate is the old
   * fixed-column sheet; on, it prices every employee from their salary
   * revision with one column per pay head.
   */
  const [salaryEngineOn, setSalaryEngineOn] = useState(false);
  const [salaryEngineSaving, setSalaryEngineSaving] = useState(false);
  const { localCode, localName } = useLanguage();

  /** "Enable Bangla" on: the Bangla branch name is required too. */
  const localNameMissing = () => {
    if (localCode && !String((formData as any).name_local || '').trim()) {
      toast.error(t('data.localRequired', { field: t('uiLabel.Branch Name'), language: localName }));
      return true;
    }
    return false;
  };

  /**
   * The face terminals' two choices, kept apart from the branch payload: they
   * live in hrm_attendance_settings and are saved by their own endpoint, one
   * request per branch, not as part of the branch form.
   */
  const [attendanceDevice, setAttendanceDevice] = useState<any>({ auto_approve: false, retention_days: 0, allow_advance: false, sandwich_one_side: 'none' });
  const [attendanceDeviceLoading, setAttendanceDeviceLoading] = useState(false);

  /** Read this branch's terminal choices when the step is opened. */
  const faceAttendanceStep = stepIndex('Attendance');

  useEffect(() => {
    if (currentStep !== faceAttendanceStep || !canManageTerminals) return;

    const branchId = formData?.id;
    if (!branchId) return;

    let cancelled = false;
    setAttendanceDeviceLoading(true);

    httpService
      .get(API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL, { params: { branch_id: branchId } })
      .then((response) => {
        const value = response?.data?.data?.data;
        if (!cancelled && value) {
          setAttendanceDevice(value);
          attendanceDeviceLoaded.current = true;
        }
      })
      .catch(() => {
        if (!cancelled) toast.error(t('adminUi.branch.couldNotLoadTerminal'));
      })
      .finally(() => {
        if (!cancelled) setAttendanceDeviceLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentStep, faceAttendanceStep, canManageTerminals, formData?.id]);

  /**
   * Save the two terminal choices.
   *
   * ⚠️ ITS OWN REQUEST, NOT THE BRANCH FORM'S. These live in
   * hrm_attendance_settings; folding them into the branch payload would mean a
   * branch save that silently rewrote a permission-gated setting for a caller
   * who may not hold it.
   */
  const saveAttendanceDeviceSettings = async (): Promise<boolean> => {
    const branchId = formData?.id;

    // Saved with the branch on Update, and only once they were read: a step
    // never opened leaves the branch's terminal options as they are.
    if (!branchId || !canManageTerminals || !attendanceDeviceLoaded.current) return true;

    try {
      const response = await httpService.post(API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL, {
        branch_id: branchId,
        auto_approve: attendanceDevice.auto_approve ? 1 : 0,
        retention_days: Number(attendanceDevice.retention_days || 0),
        allow_advance: attendanceDevice.allow_advance ? 1 : 0,
        sandwich_one_side: attendanceDevice.sandwich_one_side || 'none',
      });

      if (response?.data?.success === false) {
        toast.error(response.data.message || t('adminUi.branch.terminalNotSaved'));
        return false;
      }

      return true;
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('adminUi.branch.terminalNotSaved'));
      return false;
    }
  };

  // Stationery that already carries the letterhead: nothing here draws one, so
  // the heading choice and its image have nothing to say.
  const usesPreprintedPad = formData?.pad_print_mode === 'preprinted';

  // Pad Logo. The preview draws the company's own mark where this branch puts
  // it, so the margins can be tuned without wasting a sheet of paper. The image
  // itself is uploaded on the Company screen -- this screen only places it.
  const padLogoEnabled = Boolean(formData.pad_logo_enabled);
  const companyLogoPath = settings?.data?.company?.company_logo || '';
  const companyLogoPreviewUrl = companyLogoPath
    ? resolveAssetUrl(companyLogoPath, settings?.data?.env)
    : '';
  const padLogoPreviewConfig: PadLogoConfig | null =
    padLogoEnabled && companyLogoPreviewUrl
      ? {
          src: companyLogoPreviewUrl,
          alt: settings?.data?.company?.name || t('adminUi.branch.companyLogo'),
          position: normalizePadLogoPosition(formData.pad_logo_position),
          width: padLogoWidth(formData.pad_logo_width),
          height: padLogoHeight(formData.pad_logo_height),
          marginTop: padLogoMargin(formData.pad_logo_margin_top),
          marginRight: padLogoMargin(formData.pad_logo_margin_right),
          marginLeft: padLogoMargin(formData.pad_logo_margin_left),
        }
      : null;
  /**
   * Logo Size: grows or shrinks the logo's box as a whole. The width is set and
   * the height follows in the same proportion, so the box keeps its shape --
   * changing only one side of an `object-fit: contain` box often shows no
   * change at all, because the other side is what holds the image back.
   */
  const setPadLogoSize = (nextWidth: number) => {
    setFormData((prev) => {
      const width = padLogoWidth(prev.pad_logo_width);
      const height = padLogoHeight(prev.pad_logo_height);
      const newWidth = Math.round(
        Math.min(PAD_LOGO_MAX_WIDTH, Math.max(PAD_LOGO_MIN_WIDTH, nextWidth)),
      );
      const newHeight = Math.round(
        Math.min(
          PAD_LOGO_MAX_HEIGHT,
          Math.max(PAD_LOGO_MIN_HEIGHT, (newWidth * height) / width),
        ),
      );

      return { ...prev, pad_logo_width: newWidth, pad_logo_height: newHeight };
    });
  };
  const padLogoCurrentWidth = padLogoWidth(formData.pad_logo_width);
  const padLogoCurrentHeight = padLogoHeight(formData.pad_logo_height);

  // A pad the software does not draw gets no logo, and the screen says why
  // rather than leaving the switch on and the printing mysteriously bare.
  const padLogoDisabledNotice = !padLogoEnabled
    ? ''
    : usesPreprintedPad
      ? t('adminUi.branch.logoOffPreprinted')
      : Number(formData?.pad_heading_print) === 3
        ? t('adminUi.branch.logoOffCustomImage')
        : '';

  // Both conditions, not either: the permission says who may clear an opening,
  // and "Opening ongoing?" says the branch is still in the period where an
  // opening is being entered. Once that is switched off the figures have been
  // settled and traded against, so wiping them is no longer a correction.
  const showClearOpening = canClearOpening && Boolean(formData.is_opening);

  // Gated on the same two conditions as Clear Opening. Withdrawing every
  // voucher a branch holds belongs to the period where its books are still
  // being set up; once "Opening ongoing?" is switched off the branch is trading
  // for real and a wholesale clear is no longer a correction.
  const showClearTransactions = canClearTransactions && Boolean(formData.is_opening);

  // One bar serves both buttons, and it spins while either is working.
  const clearInFlight = clearingOpening || clearingTransactions;

  // Branch Setup -> Forms Setup: unified hides the two separate selectors on
  // that side. Their saved values stay in formData and are saved back
  // untouched, so switching to Separate brings the choices back.
  const receivedUnified = String(formData?.received_entry_mode || '') === 'unified';
  const paymentUnified = String(formData?.payment_entry_mode || '') === 'unified';

  // Hotel Setup -> VAT Setup. Anything that is not the one other answer reads as
  // excluding, which is how every property has billed so far -- so a branch
  // saved by another version, or not saved at all, lands on the behaviour it
  // already has rather than on one it was never set up for.
  const hotelVatMode = String(formData?.hotel_vat_mode || '') === 'inclusive' ? 'inclusive' : 'exclusive';
  const hotelDueMode = String(formData?.hotel_due_mode || '') === 'bill' ? 'bill' : 'customer';
  const hotelIncomeMode = String(formData?.hotel_income_mode || '') === 'settlement' ? 'settlement' : 'bill';
  const canIncomeAtSettlement = formData?.hotel_guest_receivable_ready !== false;

  // A form may only be chosen by someone who may open it: the four separate
  // cash/bank forms on their own create permission, and each unified entry on
  // its own transaction key -- the same keys its route guard, menu entry and
  // search entry ask for. No Hotel permission is involved. Disabling a choice
  // never touches a saved value -- the metas are written from formData, which
  // is left exactly as it is.
  const userPermissions = settings?.data?.permissions || [];
  const canReceivedEntry = hasPermission(userPermissions, 'received.entry.create');
  const canPaymentEntry = hasPermission(userPermissions, 'payment.entry.create');
  const canCashReceived = hasPermission(userPermissions, 'cash.received.create');
  const canBankReceived = hasPermission(userPermissions, 'bank.received.create');
  const canCashPayment = hasPermission(userPermissions, 'cash.payment.create');
  const canBankPayment = hasPermission(userPermissions, 'bank.payment.create');

  const receivedModeOptions = FORM_VARIANT_OPTIONS.received_entry_mode.map((option) => ({
    ...option,
    disabled: option.id === 'unified' && !canReceivedEntry,
  }));
  const paymentModeOptions = FORM_VARIANT_OPTIONS.payment_entry_mode.map((option) => ({
    ...option,
    disabled: option.id === 'unified' && !canPaymentEntry,
  }));

  const receivedNote = receivedUnified
    ? t('adminUi.branch.receivedUnifiedNote')
    : [
        !canReceivedEntry
          ? t('adminUi.branch.noPermReceivedEntry')
          : '',
        !canCashReceived || !canBankReceived
          ? t('adminUi.branch.noPermReceivedForms')
          : '',
      ]
        .filter(Boolean)
        .join(' ');
  const paymentNote = paymentUnified
    ? t('adminUi.branch.paymentUnifiedNote')
    : [
        !canPaymentEntry
          ? t('adminUi.branch.noPermPaymentEntry')
          : '',
        !canCashPayment || !canBankPayment
          ? t('adminUi.branch.noPermPaymentForms')
          : '',
      ]
        .filter(Boolean)
        .join(' ');

  useEffect(() => {
    return () => {
      if (padHeaderPreview.startsWith('blob:')) {
        URL.revokeObjectURL(padHeaderPreview);
      }
    };
  }, [padHeaderPreview]);

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, type, value, checked } = e.target;

    // If the input is a checkbox, use the 'checked' property, otherwise use 'value'
    const inputValue = type === 'checkbox' ? checked : value;

    // Update formData with the new value
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: inputValue,
    }));
  };

  /**
   * For the rates and measurements: what lands in state is the number, not the
   * text the box holds. A number input reports an empty string both for a
   * cleared box and for a half-typed decimal, and that empty is kept as it is
   * -- rounding it to 0 would swallow the keystroke and make "1.5" untypable.
   */
  const handleOnNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const parsed = Number(value);

    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: value === '' || !Number.isFinite(parsed) ? '' : parsed,
    }));
  };

  const handleOnSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: value,
    }));
  };

  /**
   * The picker deals in dates, the meta in text. Cleared, it saves nothing —
   * which is what makes each letter offer the day it is issued.
   */
  const handleRefDateChange = (date: Date | null) => {
    setFormData((prevFormData) => ({
      ...prevFormData,
      letter_ref_date: toIsoDate(date),
    }));
  };

  /** The cutoff for deleting a product with its opening invoice, as YYYY-MM-DD. */
  const handleOpeningInvoiceDateChange = (date: Date | null) => {
    setFormData((prevFormData) => ({
      ...prevFormData,
      delete_with_opening_invoice_date: toIsoDate(date),
    }));
  };

  const handleToggleFieldChange = (name: keyof branchItem, checked: boolean) => {
    setFormData((prevFormData) => ({
      ...prevFormData,
      [name]: checked,
    }));
  };

  const handlePadImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;

    if (padHeaderPreview.startsWith('blob:')) {
      URL.revokeObjectURL(padHeaderPreview);
    }

    setPadHeaderFile(file);

    if (!file) {
      setPadHeaderPreview(resolveImageUrl(formData.pad_header_image));
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setPadHeaderPreview(previewUrl);
  };

  useEffect(() => {
    const branchId = formData?.id;
    if (!branchId || !canManageSalaryEngine) return;

    let cancelled = false;
    httpService
      .get(API_HRMS_SALARY_ENGINE_URL, { params: { branch_id: branchId } })
      .then((response) => {
        const engine = response?.data?.data?.data?.engine;
        if (!cancelled) setSalaryEngineOn(engine === 'components');
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [formData?.id, canManageSalaryEngine]);

  const handleSalaryEngineChange = async (checked: boolean) => {
    const branchId = formData?.id;
    if (!branchId) return;

    setSalaryEngineSaving(true);
    try {
      const response = await httpService.post(API_HRMS_SALARY_ENGINE_URL, {
        branch_id: branchId,
        enabled: checked ? 1 : 0,
      });
      if (response?.data?.success === false) {
        toast.error(response?.data?.message || t('adminUi.branch.couldNotChangeSalaryEngine'));
        return;
      }
      setSalaryEngineOn(checked);
      toast.success(response?.data?.message || t('adminUi.branch.savedDot'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('adminUi.branch.couldNotChangeSalaryEngine'));
    } finally {
      setSalaryEngineSaving(false);
    }
  };

  const handleBranchUpdate = () => {
    if (localNameMissing()) return;
    setButtonLoading(true);
    dispatch(
      updateBranch(buildBranchFormData(formData, padHeaderFile), (res: any) => {
        setButtonLoading(false);
        if (res?.success) {
          toast.success(res?.message || t('adminUi.branch.branchUpdated'));
          // The language settings have their own endpoint; they save here, with
          // the branch, before the screen is left. A refusal shows its own toast.
          // So do the Attendance step's terminal options and ID card settings
          // (their own endpoints too), one after the other.
          const saveLanguage = languageSave.current;
          const saveIdCard = idCardSave.current;
          (saveLanguage ? saveLanguage() : Promise.resolve(true))
            .then(() => saveAttendanceDeviceSettings())
            .then(() => (saveIdCard ? saveIdCard() : true))
            .finally(() => {
            // Several of these switches (multi-product orders, voucher image, …)
            // are read from the session settings, which are otherwise only loaded
            // at login. Refetch them so a saved switch takes effect at once
            // instead of after the next sign-in.
            dispatch(getSettings(undefined) as any);
            navigate('/branch/branch-list');
          });
          return;
        }

        toast.error(res?.error?.message || res?.message || t('adminUi.branch.failedUpdateBranch'));
      })
    );
  };

  const handleBranchSave = () => {
    if (localNameMissing()) return;
    setButtonLoading(true);
    dispatch(
      storeBranch(buildBranchFormData(formData, padHeaderFile), (res: any) => {
        setButtonLoading(false);
        if (res?.success) {
          toast.success(res?.message || t('adminUi.branch.branchSaved'));
          setFormData(initialBranch);
          setPadHeaderFile(null);
          setPadHeaderPreview('');
          return;
        }
        toast.error(res?.error?.message || res?.message || t('adminUi.branch.failedSaveBranch'));
      })
    );
  };

  const goToNextStep = () => {
    setCurrentStep(prev => Math.min(prev + 1, steps.length - 1));
  };

  const goToPreviousStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };
  return (
    <>
      <HelmetTitle title={formData?.id ? t('adminUi.branch.updateBranchSettings') : t('adminUi.branch.addNewBranch')} />
      <div className='md:mt-2'></div>
      {/* Pinned to the top of the window rather than to the form, so it stays in
          view wherever the page happens to be scrolled. Above the modal layer,
          because the dialog is still fading out as the bar starts moving. */}
      {clearProgress !== null && (
        <div
          className="fixed inset-x-0 top-0 z-999999 h-1 bg-danger/20"
          role="progressbar"
          aria-label={t('uiLabel.Clearing opening balances')}
          aria-valuenow={Math.round(clearProgress)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-danger transition-all duration-500 ease-out"
            style={{ width: `${clearProgress}%` }}
          />
        </div>
      )}
      <>
        {branchEditData.isLoading == true ? <Loader /> : ''}

        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[250px_minmax(0,1fr)]">
            <StepTimeline title={t('stepTimeline.branchSettings')} steps={steps} current={currentStep} onSelect={setCurrentStep} />

            {/* Viewport-tall column so the action bar lands in the same spot on
                every step, however short that step's content is. */}
            <div className="flex min-h-[calc(100vh-7rem)] min-w-0 flex-col">
              <div className={`mb-4 rounded ${CARD} p-4 shadow-sm`}>
                {/* Ruled off, so the step's own heading reads apart from the
                  fields under it rather than as the first line of them. */}
                <div className="mb-3 border-b border-[rgb(var(--c-border))] pb-1.5">
                  <h2 className="text-base font-semibold leading-tight text-gray-800 dark:text-[rgb(var(--c-text))]">
                    {steps[currentStep]}
                  </h2>
                  <p className="mt-0.5 text-xs leading-snug text-gray-500">
                    {currentStep === stepIndex('Basic Info') && t('adminUi.branch.hintBasicInfo')}
                    {currentStep === stepIndex('Print Setup') && t('adminUi.branch.hintPrintSetup')}
                    {currentStep === stepIndex('Language Settings') &&
                      'Whether the software also runs in Bangla, and this branch\'s default screen and print language.'}
                    {currentStep === stepIndex('Invoice Setup') && t('adminUi.branch.hintInvoiceSetup')}
                    {currentStep === stepIndex('Forms Setup') && t('adminUi.branch.hintFormsSetup')}
                    {currentStep === stepIndex('Customer Setup') && t('adminUi.branch.hintCustomerSetup')}
                    {currentStep === stepIndex('Product Setup') && t('adminUi.branch.hintProductSetup')}
                    {currentStep === stepIndex('Dropdown') &&
                      t('adminUi.branch.hintDropdown')}
                    {currentStep === stepIndex('Real Estate Setup') && t('adminUi.branch.hintRealEstate')}
                    {currentStep === stepIndex('Hotel Setup') &&
                      t('adminUi.branch.hintHotel')}
                    {currentStep === stepIndex('Feature Controls') && t('adminUi.branch.hintFeatureControls')}
                    {currentStep === stepIndex('Modules') && t('branchModules.stepHint')}
                    {currentStep === faceAttendanceStep &&
                      t('adminUi.branch.hintFaceAttendance')}
                    {currentStep === SAAS_STEP &&
                      t('adminUi.branch.hintSaas')}
                  </p>
                </div>

                {currentStep === stepIndex('Basic Info') && (
                  <>
                    {/* One grid for the whole step, not one per group of fields.
                      A grid each starts its own rows, so a group that did not
                      divide by three left its last field stranded beside two
                      empty cells and pushed the next group down -- the four
                      identity fields did exactly that to Inventory System.
                      Flowing them together fills every row until the last. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <BilingualInput
                        name="name"
                        kind="name"
                        value={formData.name || ''}
                        localValue={(formData as any).name_local || ''}
                        placeholder={t('adminUi.branch.enterBranchName')}
                        label={t('adminUi.branch.enterBranchName')}
                        description={t('adminUi.branch.descBranchName')}
                        onChange={handleOnChange}
                        onLocalChange={(value) => setFormData((prev) => ({ ...prev, name_local: value }))}
                      />
                      <DropdownCommon
                        id="branch_types_id"
                        name={'branch_types_id'}
                        label={t('uiLabel.Select Branch Type')}
                        description={t('adminUi.branch.descBranchType')}
                        onChange={handleOnSelectChange}
                        value={formData?.branch_types_id || ''}
                        className="bg-transparent"
                        data={settings?.branchSettings?.branchType}
                      />
                      <DropdownCommon
                        id="business_type_id"
                        name={'business_type_id'}
                        label={t('uiLabel.Select Business Type')}
                        description={t('adminUi.branch.descBusinessType')}
                        onChange={handleOnSelectChange}
                        value={formData?.business_type_id || ''}
                        className="bg-transparent"
                        data={settings?.branchSettings?.businessType}
                      />
                      <DropdownCommon
                        id="inventory_system_id"
                        name={'inventory_system_id'}
                        label={t('uiLabel.Select Inventory System')}
                        description={t('adminUi.branch.descInventorySystem')}
                        onChange={handleOnSelectChange}
                        value={formData?.inventory_system_id || ''}
                        className="bg-transparent"
                        data={settings?.branchSettings?.inventorySystem}
                      />
                      <InputElement
                        id="email"
                        value={formData.email || ''}
                        name="email"
                        placeholder={t('adminUi.branch.enterBranchEmail')}
                        label={t('adminUi.branch.enterBranchEmail')}
                        description={t('adminUi.branch.descBranchEmail')}
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="phone"
                        value={formData.phone || ''}
                        name="phone"
                        placeholder={t('adminUi.branch.enterBranchPhone')}
                        label={t('adminUi.branch.enterBranchPhone')}
                        description={t('adminUi.branch.descBranchPhone')}
                        className={''}
                        onChange={handleOnChange}
                      />
                      <BilingualInput
                        name="contact_person"
                        localLabel={t('customerLocal.contact_person')}
                        value={formData.contact_person || ''}
                        localValue={(formData as any).contact_person_local || ''}
                        placeholder={t('adminUi.branch.enterContactPerson')}
                        label={t('adminUi.branch.enterContactPerson')}
                        description={t('adminUi.branch.descContactPerson')}
                        onChange={handleOnChange}
                        onLocalChange={(value) => setFormData((prev) => ({ ...prev, contact_person_local: value }))}
                      />
                      <BilingualInput
                        name="address"
                        kind="address"
                        value={formData.address || ''}
                        localValue={(formData as any).address_local || ''}
                        placeholder={t('adminUi.branch.enterBranchAddress')}
                        label={t('adminUi.branch.enterBranchAddress')}
                        description={t('adminUi.branch.descBranchAddress')}
                        onChange={handleOnChange}
                        onLocalChange={(value) => setFormData((prev) => ({ ...prev, address_local: value }))}
                      />
                      <BilingualInput
                        name="notes"
                        localLabel={t('companyLocal.notes')}
                        value={formData.notes || ''}
                        localValue={(formData as any).notes_local || ''}
                        placeholder={t('adminUi.branch.enterNotes')}
                        label={t('adminUi.branch.enterNotes')}
                        description={t('adminUi.branch.descNotes')}
                        onChange={handleOnChange}
                        onLocalChange={(value) => setFormData((prev) => ({ ...prev, notes_local: value }))}
                      />
                      <DropdownCommon
                        id="status"
                        name={'status'}
                        label={t('adminUi.branch.selectStatus')}
                        description={t('adminUi.branch.descStatus')}
                        onChange={handleOnSelectChange}
                        className="bg-transparent"
                        value={formData?.status?.toString() ?? ''}
                        data={status}
                      />
                    </div>
                  </>
                )}

                {currentStep === stepIndex('Print Setup') && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <DropdownCommon
                        id="pad_heading_print"
                        name={'pad_heading_print'}
                        label={t('uiLabel.Select Print Heading')}
                        description={t('adminUi.branch.descPrintHeading')}
                        onChange={handleOnSelectChange}
                        value={formData?.pad_heading_print || ''}
                        className="bg-transparent"
                        data={printPadHeading}
                      />
                      <DropdownCommon
                        id="print_size"
                        name={'print_size'}
                        label={t('uiLabel.Select Printer Settings')}
                        description={t('adminUi.branch.descPrinterSettings')}
                        onChange={handleOnSelectChange}
                        className="bg-transparent"
                        value={formData?.print_size || ''}
                        data={printerSettings}
                      />
                      <DropdownCommon
                        id="paper_size"
                        name={'paper_size'}
                        label={t('uiLabel.Invoice Page Size')}
                        description={t('adminUi.branch.descInvoicePageSize')}
                        onChange={handleOnSelectChange}
                        className="bg-transparent"
                        value={formData?.paper_size || ''}
                        data={paperSizeOptions}
                      />
                    </div>

                    {/* ---------- Pad Head ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      {t('uiLabel.Pad Head')}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <div>
                        <DropdownCommon
                          id="pad_print_mode"
                          name={'pad_print_mode'}
                          label={t('uiLabel.Pad Head Printing')}
                          onChange={handleOnSelectChange}
                          value={formData?.pad_print_mode || ''}
                          className="bg-transparent"
                          data={padPrintModes}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {t('adminUi.branch.padHeadPrintingHint')}
                        </p>
                      </div>
                      {/* Always on show, so the paper can be measured before the
                        branch switches over -- it just has nothing to do while
                        the software draws the heading itself. */}
                      <div>
                        <InputElement
                          id="preprinted_pad_height"
                          value={formData.preprinted_pad_height ?? ''}
                          name="preprinted_pad_height"
                          type="number"
                          min={0}
                          max={600}
                          step="1"
                          placeholder={t('adminUi.branch.enterBlankSpace')}
                          label={t('uiLabel.Blank Space at Top (px)')}
                          className={''}
                          onChange={handleOnNumberChange}
                          disabled={!usesPreprintedPad}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {usesPreprintedPad
                            ? t('adminUi.branch.blankSpaceHint')
                            : t('adminUi.branch.blankSpaceOnlyPreprinted')}
                        </p>
                      </div>
                    </div>

                    {Number(formData?.pad_heading_print) === 3 && !usesPreprintedPad && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                        <div className="flex flex-col">
                          <label
                            htmlFor="pad_header_image"
                            className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]"
                          >
                            {t('uiLabel.Pad Header Image')}
                          </label>
                          <Input
                            id="pad_header_image"
                            name="pad_header_image"
                            type="file"
                            accept="image/*"
                            onChange={handlePadImageChange}
                            className={FIELD_FILE}
                          />
                          <span className="mt-1 text-xs text-gray-500">
                            {t('adminUi.branch.padHeaderImageHint')}
                          </span>
                        </div>
                        <div className="md:col-span-2">
                          {padHeaderPreview ? (
                            <div className="rounded border border-gray-300 p-2">
                              <img
                                src={padHeaderPreview}
                                alt={t('adminUi.branch.padHeaderPreview')}
                                className="max-h-28 w-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="flex h-full min-h-28 items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-500">
                              {t('uiLabel.No image selected')}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* ---------- Pad Logo ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      {t('uiLabel.Pad Logo')}
                    </h4>
                    <FormToggleField
                      label={t('uiLabel.Show Company Logo on Pad')}
                      description={t('adminUi.branch.showCompanyLogoOnPadHint')}
                      checked={padLogoEnabled}
                      onChange={(checked) => handleToggleFieldChange('pad_logo_enabled', checked)}
                      className="mb-2"
                    />

                    {/* Logo Size: one control that makes the whole logo bigger
                        or smaller, keeping its shape. Width and Height below
                        still set each side exactly. */}
                    <div className="mb-2">
                      <label
                        htmlFor="pad_logo_size"
                        className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]"
                      >
                        {t('uiLabel.Logo Size')}
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPadLogoSize(padLogoCurrentWidth * 0.9)}
                          disabled={!padLogoEnabled || padLogoCurrentWidth <= PAD_LOGO_MIN_WIDTH}
                          className="h-8 w-8 shrink-0 rounded border border-[rgb(var(--c-border))] text-lg leading-none disabled:opacity-40"
                          title={t('uiLabel.Make the logo smaller')}
                          aria-label={t('uiLabel.Make the logo smaller')}
                        >
                          −
                        </button>
                        <input
                          id="pad_logo_size"
                          type="range"
                          min={PAD_LOGO_MIN_WIDTH}
                          max={PAD_LOGO_MAX_WIDTH}
                          step={1}
                          value={padLogoCurrentWidth}
                          onChange={(e) => setPadLogoSize(Number(e.target.value))}
                          disabled={!padLogoEnabled}
                          className="w-full max-w-md disabled:opacity-40"
                        />
                        <button
                          type="button"
                          onClick={() => setPadLogoSize(padLogoCurrentWidth * 1.1 + 1)}
                          disabled={!padLogoEnabled || padLogoCurrentWidth >= PAD_LOGO_MAX_WIDTH}
                          className="h-8 w-8 shrink-0 rounded border border-[rgb(var(--c-border))] text-lg leading-none disabled:opacity-40"
                          title={t('uiLabel.Make the logo bigger')}
                          aria-label={t('uiLabel.Make the logo bigger')}
                        >
                          +
                        </button>
                        <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                          {padLogoCurrentWidth} × {padLogoCurrentHeight} px
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {t('adminUi.branch.logoSizeHint')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <DropdownCommon
                        id="pad_logo_position"
                        name={'pad_logo_position'}
                        label={t('uiLabel.Logo Position')}
                        description={t('adminUi.branch.logoPositionHint')}
                        onChange={handleOnSelectChange}
                        className="bg-transparent"
                        value={formData?.pad_logo_position || 'right'}
                        data={padLogoPositions}
                        disabled={!padLogoEnabled}
                      />
                      <InputElement
                        id="pad_logo_width"
                        name="pad_logo_width"
                        value={formData.pad_logo_width ?? ''}
                        type="number"
                        min={PAD_LOGO_MIN_WIDTH}
                        max={PAD_LOGO_MAX_WIDTH}
                        step="1"
                        placeholder={t('uiLabel.Enter Logo Width')}
                        label={t('adminUi.branch.logoWidth')}
                        description={t('adminUi.branch.logoWidthHint')}
                        className={''}
                        onChange={handleOnNumberChange}
                        disabled={!padLogoEnabled}
                      />
                      <InputElement
                        id="pad_logo_height"
                        name="pad_logo_height"
                        value={formData.pad_logo_height ?? ''}
                        type="number"
                        min={PAD_LOGO_MIN_HEIGHT}
                        max={PAD_LOGO_MAX_HEIGHT}
                        step="1"
                        placeholder={t('uiLabel.Enter Logo Height')}
                        label={t('adminUi.branch.logoHeight')}
                        description={t('adminUi.branch.logoHeightHint')}
                        className={''}
                        onChange={handleOnNumberChange}
                        disabled={!padLogoEnabled}
                      />
                      <InputElement
                        id="pad_logo_margin_top"
                        name="pad_logo_margin_top"
                        value={formData.pad_logo_margin_top ?? ''}
                        type="number"
                        min={PAD_LOGO_MIN_MARGIN}
                        allowNegative
                        max={PAD_LOGO_MAX_MARGIN}
                        step="1"
                        placeholder={t('uiLabel.Enter Top Margin')}
                        label={t('adminUi.branch.topMargin')}
                        description={t('adminUi.branch.topMarginHint')}
                        className={''}
                        onChange={handleOnNumberChange}
                        disabled={!padLogoEnabled}
                      />
                      <InputElement
                        id="pad_logo_margin_right"
                        name="pad_logo_margin_right"
                        value={formData.pad_logo_margin_right ?? ''}
                        type="number"
                        min={PAD_LOGO_MIN_MARGIN}
                        allowNegative
                        max={PAD_LOGO_MAX_MARGIN}
                        step="1"
                        placeholder={t('uiLabel.Enter Right Margin')}
                        label={t('adminUi.branch.rightMargin')}
                        description={t('adminUi.branch.rightMarginHint')}
                        className={''}
                        onChange={handleOnNumberChange}
                        disabled={!padLogoEnabled || formData.pad_logo_position !== 'right'}
                      />
                      <InputElement
                        id="pad_logo_margin_left"
                        name="pad_logo_margin_left"
                        value={formData.pad_logo_margin_left ?? ''}
                        type="number"
                        min={PAD_LOGO_MIN_MARGIN}
                        allowNegative
                        max={PAD_LOGO_MAX_MARGIN}
                        step="1"
                        placeholder={t('uiLabel.Enter Left Margin')}
                        label={t('adminUi.branch.leftMargin')}
                        description={t('adminUi.branch.leftMarginHint')}
                        className={''}
                        onChange={handleOnNumberChange}
                        disabled={!padLogoEnabled || formData.pad_logo_position !== 'left'}
                      />
                    </div>

                    {/* The same placement, drawn on a sheet the size of a pad
                        head -- margins are easier to judge than to imagine. */}
                    {padLogoEnabled && (
                      <div className="mb-2">
                        <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                          {t('uiLabel.Pad Logo Preview')}
                        </label>
                        <div className="rounded border border-gray-300 bg-white p-3">
                          <div
                            className="mx-auto overflow-hidden rounded border border-dashed border-gray-200 p-2"
                            style={{ maxWidth: 560 }}
                          >
                            {!padLogoPreviewConfig && (
                              <div className="mb-2 flex min-h-10 items-center justify-center text-xs text-gray-500">
                                {t('adminUi.branch.noCompanyLogo')}
                              </div>
                            )}
                            <PadLogo config={padLogoPreviewConfig}>
                              <div className="text-center text-base font-bold uppercase text-gray-900">
                                {formData.name || t('uiLabel.Branch Name')}
                              </div>
                              <div className="text-center text-xs text-gray-900">
                                {formData.address || t('adminUi.branch.branchAddressPh')}
                              </div>
                              <div className="text-center text-xs text-gray-900">
                                {formData.phone || t('uiLabel.Phone')}
                              </div>
                            </PadLogo>
                            {/* The rule under the head, as the print draws it. */}
                            <div className="mt-1 border-t-2 border-gray-900" />
                          </div>
                          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                            {t('adminUi.branch.padLogoPreviewHint')}
                          </p>
                        </div>
                      </div>
                    )}

                    {padLogoDisabledNotice && (
                      <p className="mb-2 text-xs text-amber-600 dark:text-amber-400">
                        {padLogoDisabledNotice}
                      </p>
                    )}

                    {/* Letter greetings, picked by the customer's sex when a
                      document is printed. Blank falls back to the wording
                      built into the software. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <InputElement
                        id="salutation_male"
                        name="salutation_male"
                        value={formData.salutation_male || ''}
                        placeholder={t('adminUi.branch.dearSir')}
                        label={t('adminUi.branch.salutationMale')}
                        description={t('adminUi.branch.salutationMaleHint')}
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="salutation_female"
                        name="salutation_female"
                        value={formData.salutation_female || ''}
                        placeholder={t('adminUi.branch.dearMadam')}
                        label={t('adminUi.branch.salutationFemale')}
                        description={t('adminUi.branch.salutationFemaleHint')}
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="salutation_other"
                        name="salutation_other"
                        value={formData.salutation_other || ''}
                        placeholder={t('adminUi.branch.dearSirMadam')}
                        label={t('adminUi.branch.salutationOther')}
                        description={t('adminUi.branch.salutationOtherHint')}
                        className={''}
                        onChange={handleOnChange}
                      />
                    </div>

                    <div className="mb-2">
                      <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
                        {t('uiLabel.Letter Signature Block')}
                      </label>
                      <RichTextEditor
                        value={formData.letter_signature || ''}
                        placeholder={t('uiLabel.Authorized Signatory and Company Seal')}
                        onChange={(html) =>
                          setFormData((prev) => ({ ...prev, letter_signature: html }))
                        }
                      />
                      <span className="mt-1 block text-xs text-gray-500">
                        {t('adminUi.branch.letterSignatureHint')}
                      </span>
                    </div>

                  </>
                )}

                {currentStep === stepIndex('Invoice Setup') && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <InputElement
                        id="purchase_note"
                        value={formData.purchase_note || ''}
                        name="purchase_note"
                        placeholder={'Purchase Invoice Note'}
                        label={'Purchase Invoice Note'}
                        description="Standing wording printed at the foot of every purchase invoice -- terms, conditions, whatever the branch always says."
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="sales_note"
                        value={formData.sales_note || ''}
                        name="sales_note"
                        placeholder={'Sales Invoice Note'}
                        label={'Sales Invoice Note'}
                        description="The same, printed at the foot of every sales invoice."
                        className={''}
                        onChange={handleOnChange}
                      />
                      <DropdownCommon
                        id="money_format"
                        name={'money_format'}
                        label="Select Money Format"
                        description="Where the word Taka sits when the amount is written out -- before the words, after them, or wrapped in Only."
                        onChange={handleOnSelectChange}
                        className="bg-transparent"
                        value={formData?.money_format || ''}
                        data={moneySpellFormat}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <InputElement
                        id="invoice_label"
                        value={formData.invoice_label || ''}
                        name="invoice_label"
                        placeholder={'Enter Invoice Label'}
                        label={'Enter Invoice Label'}
                        description="What the paper calls itself at the top -- Invoice, Cash Memo, Bill, whatever the branch issues."
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="device_identifier_text"
                        value={formData.device_identifier_text || ''}
                        name="device_identifier_text"
                        placeholder={'Device Identifier Text'}
                        label={'Device Identifier Text'}
                        description="The word printed before a serial number on the invoice, such as IMEI or Engine No. Left blank, the number stands alone."
                        className={''}
                        onChange={handleOnChange}
                      />
                    </div>

                    {/* ⚠️ THE BRANCH NAMES THESE FOR ITSELF. Every counter calls
                        the handwritten papers something of its own -- challan,
                        gate pass, kacha bill -- so the four figures the sales
                        invoice keeps are named here. Left blank the invoice
                        falls back to the standard four names, which is where
                        the fallback lives and the only place it is written. */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-2">
                      <InputElement
                        id="manual_voucher_no_label"
                        value={formData.manual_voucher_no_label || ''}
                        name="manual_voucher_no_label"
                        placeholder={'Memo No.'}
                        label={'Memo No.'}
                        description="What the sales invoice calls its handwritten voucher number. Blank shows Memo No."
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="manual_voucher_date_label"
                        value={formData.manual_voucher_date_label || ''}
                        name="manual_voucher_date_label"
                        placeholder={'Memo Date'}
                        label={'Memo Date'}
                        description="The same for the voucher's date. Blank shows Memo Date."
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="manual_challan_no_label"
                        value={formData.manual_challan_no_label || ''}
                        name="manual_challan_no_label"
                        placeholder={'Challan No'}
                        label={'Challan No'}
                        description="What the sales invoice calls the paper the goods went out on. Blank shows Challan No."
                        className={''}
                        onChange={handleOnChange}
                      />
                      <InputElement
                        id="manual_challan_date_label"
                        value={formData.manual_challan_date_label || ''}
                        name="manual_challan_date_label"
                        placeholder={'Challan Date'}
                        label={'Challan Date'}
                        description="The same for the challan's date. Blank shows Challan Date."
                        className={''}
                        onChange={handleOnChange}
                      />
                    </div>

                    {/* ⚠️ HOW THE PARTY LEDGER READS A DISCOUNTED BILL, AND IT
                        IS DECIDED HERE RATHER THAN ON THE REPORT. A branch
                        answers once and every counter reads it the same way.
                        Neither answer moves a figure: the party's line is
                        posted net of the discount and the discount is its own
                        leg on a head of its own, so the split is the same money
                        told as full value plus concession instead of one net
                        line. Balances, totals, Trial Balance and P&L are
                        untouched. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <DropdownCommon
                        id="ledger_discount_split"
                        name={'ledger_discount_split'}
                        label="Ledger: Discounted Bill"
                        description="As it is now shows the party's line net of the discount -- one line a bill. The other shows the bill at full value with the discount as a line of its own on the opposite side."
                        onChange={handleOnSelectChange}
                        className="bg-transparent"
                        value={formData?.ledger_discount_split || ''}
                        data={ledgerDiscountSplit}
                      />
                      <FormToggleField
                        label="Show Product Information in Ledger Details"
                        description="Prints each product's name inside the Product & Details column of the Purchase and Sales ledgers. Off, the column still shows the account and the note, and the quantity, rate and total columns are untouched."
                        checked={Boolean(formData.ledger_show_product_details)}
                        onChange={(checked) =>
                          handleToggleFieldChange('ledger_show_product_details', checked)
                        }
                      />
                      {/* Sits directly to the right of the ledger switch, on
                          the same row, at every width. On, the sales invoice
                          offers "Deduct stock on delivery"; off, it does not --
                          and the stock always moves with the invoice, as it did
                          before this switch existed. */}
                      <FormToggleField
                        label="Enable Deduct Stock on Delivery"
                        description="Makes the 'Deduct stock on delivery' option available on this branch's sales invoices, so the stock leaves the godown when the delivery is posted rather than when the invoice is written. Turning it on does not switch any invoice on by itself -- each invoice still chooses. Off is the historical behaviour: every invoice takes the stock at once."
                        checked={Boolean(formData.deduct_stock_on_delivery)}
                        onChange={(checked) =>
                          handleToggleFieldChange('deduct_stock_on_delivery', checked)
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <InputElement
                        id="dashboard_top_sales_days"
                        value={formData.dashboard_top_sales_days || ''}
                        name="dashboard_top_sales_days"
                        placeholder={'Dashboard Top Sales Days'}
                        label={'Dashboard Top Sales Days'}
                        description="How many days back the dashboard's top-selling list counts. 1 means today alone; left empty it looks back 1 day."
                        className={''}
                        onChange={handleOnChange}
                      />

                      {/* ⚠️ ITS OWN WINDOW, BECAUSE BUYING IS A DIFFERENT
                          RHYTHM FROM SELLING. A shop restocks a line monthly,
                          so a seven-day purchase list is usually the week the
                          delivery happened to land. Empty means it follows the
                          sales window above, which is what every branch had
                          before this setting existed. */}
                      <InputElement
                        id="dashboard_top_purchase_days"
                        value={formData.dashboard_top_purchase_days || ''}
                        name="dashboard_top_purchase_days"
                        placeholder={'Dashboard Top Purchase Days'}
                        label={'Dashboard Top Purchase Days'}
                        description="How many days back the dashboard's top-purchase list counts. Left empty it follows the top-sales window above."
                        className={''}
                        onChange={handleOnChange}
                      />

                      {/* How far ahead the dashboard's installments card
                          looks. 7 by default: a weekly look is what a shop can
                          act on, while the installment schedule itself is
                          monthly. */}
                      <InputElement
                        id="dashboard_due_soon_days"
                        value={formData.dashboard_due_soon_days || ''}
                        name="dashboard_due_soon_days"
                        placeholder={'Dashboard Due Soon Days'}
                        label={'Dashboard Due Soon Days'}
                        description="How many days ahead the dashboard's installments card looks. Left empty it looks 7 days ahead."
                        className={''}
                        onChange={handleOnChange}
                      />

                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Show spelling of money in invoice?"
                        description="Prints the invoice total in words beneath the figure."
                        checked={Boolean(formData.show_spelling_of_money)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_spelling_of_money', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Balance Summary in Sales & Purchase Invoice"
                        description="Shows Previous Balance, Current Invoice, Discount, Received/Payment Amount and Total Tk. on the sales and purchase invoice screens. Off, the block is not drawn."
                        checked={Boolean(formData.show_sales_balance_summary)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_sales_balance_summary', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Instalment List in Invoice"
                        description="Prints the instalment schedule, with its dates and amounts, on an instalment sale."
                        checked={Boolean(formData.show_instalment_list)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_instalment_list', checked)
                        }
                      />
                      <FormToggleField
                        label="Show description in invoice?"
                        description="Prints each item's description line under its name."
                        checked={Boolean(formData.show_description_in_invoice)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_description_in_invoice', checked)
                        }
                      />
                      <FormToggleField
                        label={t('branch.showSalesReferenceLabel')}
                        description={t('branch.showSalesReferenceHint')}
                        checked={Boolean(formData.show_sales_reference)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_sales_reference', checked)
                        }
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Show Brand in Invoice?"
                        description="Prints the brand of each item beside its name."
                        checked={Boolean(formData.show_brand_in_invoice)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_brand_in_invoice', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Category in Invoice?"
                        description="Prints the category of each item beside its name."
                        checked={Boolean(formData.show_category_in_invoice)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_category_in_invoice', checked)
                        }
                      />
                      <FormToggleField
                        label="Show combined invoice note?"
                        description="Offers a note box on the combined trading entry, so one remark covers the whole invoice."
                        checked={Boolean(formData.combined_invoice_note)}
                        onChange={(checked) =>
                          handleToggleFieldChange('combined_invoice_note', checked)
                        }
                      />
                    </div>

                    {/* ---------- Stock ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Stock
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Warn On Negative Stock Sale?"
                        description="Asks before an invoice sells more than the branch holds. Goods often arrive before the supplier's bill does, so the sale still goes through once confirmed -- this only makes sure a wrong line is noticed at the time, rather than in a stock report weeks later."
                        checked={Boolean(formData.warn_negative_stock_sale)}
                        onChange={(checked) =>
                          handleToggleFieldChange('warn_negative_stock_sale', checked)
                        }
                      />
                      <FormToggleField
                        label="Block Negative Stock Sale?"
                        description="Refuses the invoice outright instead of asking, and nobody can override it. For a branch that only ever sells what it has already entered -- turn it off where goods are sold before the supplier's bill arrives, or the sale cannot be made at all."
                        checked={Boolean(formData.block_negative_stock_sale)}
                        onChange={(checked) =>
                          handleToggleFieldChange('block_negative_stock_sale', checked)
                        }
                      />
                    </div>

                    {/* ---------- Pricing ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      {t('branch.pricingHeading')}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      {/* On is the rule the tiles sales invoice has always
                          kept: a line under its cost is refused as it is added.
                          Off, a loss sale is written like any other line -- for
                          a clearance, or stock the market has moved under. */}
                      <FormToggleField
                        label={t('branch.blockBelowCostLabel')}
                        description={t('branch.blockBelowCostHint')}
                        checked={Boolean(formData.block_below_cost_sale)}
                        onChange={(checked) =>
                          handleToggleFieldChange('block_below_cost_sale', checked)
                        }
                      />
                    </div>
                  </>
                )}

                {currentStep === stepIndex('Forms Setup') && (
                  <>
                    {/* Which existing form each invoice category opens on.
                        Automatic leaves the choice to the Business Type, exactly
                        as it was before this setting existed. */}
                    <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Invoice Forms
                    </h4>
                    <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                      Choose your preferred form for each invoice category. Automatic keeps the current default.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <DropdownCommon
                        id="invoice_variant_purchase"
                        name="invoice_variant_purchase"
                        label="Purchase Invoice"
                        description="Which purchase invoice form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.invoice_variant_purchase || '')}
                        className="bg-transparent"
                        data={FORM_VARIANT_OPTIONS.invoice_variant_purchase}
                      />
                      <DropdownCommon
                        id="invoice_variant_sales"
                        name="invoice_variant_sales"
                        label="Sales Invoice"
                        description="Which sales invoice form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.invoice_variant_sales || '')}
                        className="bg-transparent"
                        data={FORM_VARIANT_OPTIONS.invoice_variant_sales}
                      />
                      <DropdownCommon
                        id="invoice_variant_purchase_return"
                        name="invoice_variant_purchase_return"
                        label="Purchase Return"
                        description="Which purchase return form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.invoice_variant_purchase_return || '')}
                        className="bg-transparent"
                        data={FORM_VARIANT_OPTIONS.invoice_variant_purchase_return}
                      />
                      <DropdownCommon
                        id="invoice_variant_sales_return"
                        name="invoice_variant_sales_return"
                        label="Sales Return"
                        description="Which sales return form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.invoice_variant_sales_return || '')}
                        className="bg-transparent"
                        data={FORM_VARIANT_OPTIONS.invoice_variant_sales_return}
                      />
                      <DropdownCommon
                        id="invoice_variant_combined"
                        name="invoice_variant_combined"
                        label="Combined Invoice"
                        description="Which combined invoice form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.invoice_variant_combined || '')}
                        className="bg-transparent"
                        data={FORM_VARIANT_OPTIONS.invoice_variant_combined}
                      />
                    </div>

                    {/* Received: one unified screen, or the two separate ones.
                        Automatic keeps both on offer, exactly as before. A form
                        may only be chosen by somebody who may open it. */}
                    <h4 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Received Forms
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <DropdownCommon
                        id="received_entry_mode"
                        name="received_entry_mode"
                        label="Mode"
                        description="Automatic offers both ways; Received Entry Form uses the one unified screen; Separate Cash & Bank Forms uses the two beside it."
                        onChange={handleOnSelectChange}
                        value={String(formData?.received_entry_mode || '')}
                        className="bg-transparent"
                        data={receivedModeOptions}
                      />
                      <DropdownCommon
                        id="form_variant_cash_received"
                        name="form_variant_cash_received"
                        label="Cash Received"
                        description="Which cash received form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.form_variant_cash_received || '')}
                        className="bg-transparent"
                        disabled={receivedUnified || !canCashReceived}
                        data={FORM_VARIANT_OPTIONS.form_variant_cash_received}
                      />
                      <DropdownCommon
                        id="form_variant_bank_received"
                        name="form_variant_bank_received"
                        label="Bank Received"
                        description="Which bank received form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.form_variant_bank_received || '')}
                        className="bg-transparent"
                        disabled={receivedUnified || !canBankReceived}
                        data={FORM_VARIANT_OPTIONS.form_variant_bank_received}
                      />
                    </div>
                    {receivedNote && (
                      <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                        {receivedNote}
                      </p>
                    )}

                    {/* Payment: the same two ways, chosen on its own. */}
                    <h4 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Payment Forms
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <DropdownCommon
                        id="payment_entry_mode"
                        name="payment_entry_mode"
                        label="Mode"
                        description="Automatic offers both ways; Payment Entry Form uses the one unified screen; Separate Cash & Bank Forms uses the two beside it."
                        onChange={handleOnSelectChange}
                        value={String(formData?.payment_entry_mode || '')}
                        className="bg-transparent"
                        data={paymentModeOptions}
                      />
                      <DropdownCommon
                        id="form_variant_cash_payment"
                        name="form_variant_cash_payment"
                        label="Cash Payment"
                        description="Which cash payment form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.form_variant_cash_payment || '')}
                        className="bg-transparent"
                        disabled={paymentUnified || !canCashPayment}
                        data={FORM_VARIANT_OPTIONS.form_variant_cash_payment}
                      />
                      <DropdownCommon
                        id="form_variant_bank_payment"
                        name="form_variant_bank_payment"
                        label="Bank Payment"
                        description="Which bank payment form this branch opens."
                        onChange={handleOnSelectChange}
                        value={String(formData?.form_variant_bank_payment || '')}
                        className="bg-transparent"
                        disabled={paymentUnified || !canBankPayment}
                        data={FORM_VARIANT_OPTIONS.form_variant_bank_payment}
                      />
                    </div>
                    {paymentNote && (
                      <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                        {paymentNote}
                      </p>
                    )}
                  </>
                )}

                {currentStep === stepIndex('Customer Setup') && (
                  <>
                    {/* ---------- Customer ---------- */}
                    <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Customer
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      {/* The "Need ..." switches all do the same thing: each one
                        puts its field on the Add and Edit Customer forms. Said
                        once here would be missed, so each says it for itself. */}
                      <FormToggleField
                        label="Use Customer Serial?"
                        description="Gives every customer a serial number of its own on the customer form."
                        checked={Boolean(formData.have_customer_sl)}
                        onChange={(checked) => handleToggleFieldChange('have_customer_sl', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Area?"
                        description="Adds the area field to the customer form, so customers can be grouped by locality."
                        checked={Boolean(formData.need_customer_area)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_area', checked)}
                      />
                      <FormToggleField
                        label="Customer Handle By Employee?"
                        description="Asks which member of your staff looks after each customer: a picker on the Add and Edit Customer forms, and a filter and an Employee column on List Customers. The list of names is your HRMS employee list for this branch."
                        checked={Boolean(formData.need_customer_handle_by_employee)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_handle_by_employee', checked)}
                      />
                      <FormToggleField
                        label="Customer Share with Other branch?"
                        description="Customers entered anywhere in the company can be picked here. Off, this branch sees only its own."
                        checked={Boolean(formData.share_customer_with_other_branch)}
                        onChange={(checked) =>
                          handleToggleFieldChange('share_customer_with_other_branch', checked)
                        }
                      />
                      <FormToggleField
                        label="Need Relation's Information?"
                        description="Adds the father's/husband's name and relation fields to the customer form."
                        checked={Boolean(formData.need_relation_info)}
                        onChange={(checked) => handleToggleFieldChange('need_relation_info', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Mother's Name?"
                        description="Adds the mother's name field to the customer form."
                        checked={Boolean(formData.need_customer_mother_name)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_mother_name', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Sex?"
                        description="Adds the sex field, which also decides which salutation a letter uses for the customer."
                        checked={Boolean(formData.need_customer_sex)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_sex', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Contact Person?"
                        description="Adds a contact person and their number, for customers reached through someone else."
                        checked={Boolean(formData.need_customer_contact_person)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_contact_person', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Date of Birth?"
                        description="Adds the date of birth field to the customer form."
                        checked={Boolean(formData.need_customer_date_of_birth)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_date_of_birth', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Occupation?"
                        description="Adds the occupation field to the customer form."
                        checked={Boolean(formData.need_customer_occupation)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_occupation', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Permanent Address?"
                        description="Adds a permanent address alongside the present one, as deeds and letters usually want both."
                        checked={Boolean(formData.need_customer_permanent_address)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_permanent_address', checked)}
                      />
                      <FormToggleField
                        label="Need Customer Photo?"
                        description="Adds the photo upload to the customer form."
                        checked={Boolean(formData.need_customer_photo)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_photo', checked)}
                      />
                      <FormToggleField
                        label="Need Customer National ID?"
                        description="Adds the national ID field to the customer form."
                        checked={Boolean(formData.need_customer_national_id)}
                        onChange={(checked) => handleToggleFieldChange('need_customer_national_id', checked)}
                      />
                      <FormToggleField
                        label="Use Bangla?"
                        description="Adds Bangla name fields beside the English ones, for papers that have to carry both."
                        checked={Boolean(formData.use_bangla)}
                        onChange={(checked) => handleToggleFieldChange('use_bangla', checked)}
                      />
                      {/* Unlike the switches above, these two do not add a field to
                        the customer form -- they decide what the Due List prints.
                        They sit here all the same: what they print is the
                        customer's own address, mobile and area, so they are looked
                        for with the rest of the customer's particulars rather than
                        among the operational switches. Boxed together because
                        both answer one question: what the Due List shows. */}
                      <div className="rounded border border-[rgb(var(--c-border))] p-2 md:col-span-2">
                        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Due List
                        </div>
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          <FormToggleField
                            label="Report Due List with Address?"
                            description="Prints each party's address and mobile beside the name on the Due List, so the sheet can be worked from in the field."
                            checked={Boolean(formData.due_list_with_address)}
                            onChange={(checked) =>
                              handleToggleFieldChange('due_list_with_address', checked)
                            }
                          />
                          <FormToggleField
                            label="Area Show in Due List?"
                            description="Shows the Area Code column on the Due List, on screen and on paper."
                            checked={Boolean(formData.due_list_show_area)}
                            onChange={(checked) =>
                              handleToggleFieldChange('due_list_show_area', checked)
                            }
                          />
                        </div>
                      </div>

                      {/* Not a switch, so it says what it does by showing it: the
                        line underneath is the pattern applied to a real number,
                        which is quicker to judge than any wording of the rule.

                        Only how the number is *shown* -- what is stored stays
                        the digits as typed, because that is what a phone dials
                        and what the duplicate check compares. */}
                      <div>
                        <InputElement
                          id="mobile_number_format"
                          name="mobile_number_format"
                          label="Mobile Number Format"
                          placeholder="#####-######"
                          value={formData.mobile_number_format || ''}
                          onChange={handleOnChange}
                          description={
                            <>
                              Groups every mobile number on screen. Write{' '}
                              <span className="font-semibold">#</span> for a digit; anything else is
                              printed as it stands. Leave empty to show numbers exactly as entered.
                              {formData.mobile_number_format ? (
                                <span className="mt-0.5 block">
                                  01973190490 →{' '}
                                  <span className="font-semibold text-primary">
                                    {formatMobile('01973190490', formData.mobile_number_format)}
                                  </span>
                                </span>
                              ) : null}
                            </>
                          }
                        />
                      </div>
                    </div>

                    {/* ---------- Transaction report ---------- */}
                    <div className="mt-4 border-t border-[rgb(var(--c-border))] pt-3">
                      <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Transaction Report
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                        {/* Not a field of the customer form -- it decides what the
                            transaction button on List Customers opens. It sits
                            here with the other party-report settings for the same
                            reason the Due List switch above does. */}
                        <div>
                          <InputElement
                            id="default_report_days"
                            value={formData.default_report_days ?? ''}
                            name="default_report_days"
                            type="number"
                            min={0}
                            step="1"
                            placeholder={'Enter Days'}
                            label={'Show Default Report Days'}
                            className={''}
                            onChange={handleOnNumberChange}
                          />
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            How far back the transaction button opens on List Customers:
                            the last this many days, up to the branch's transaction date.
                            The range can be changed again inside the report.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* ---------- Nominee & Guarantor ---------- */}
                    <div className="mt-4 border-t border-[rgb(var(--c-border))] pt-3">
                      <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Nominee &amp; Guarantor
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                        <FormToggleField
                          label="Use Customer Nominee?"
                          description="Opens the nominee section on the customer form -- who inherits the customer's claim."
                          checked={Boolean(formData.have_customer_nominee)}
                          onChange={(checked) => handleToggleFieldChange('have_customer_nominee', checked)}
                        />
                        <FormToggleField
                          label="Need Nominee Photo?"
                          description="Asks for the nominee's photograph as well as their particulars."
                          checked={Boolean(formData.need_nominee_photo)}
                          onChange={(checked) => handleToggleFieldChange('need_nominee_photo', checked)}
                        />
                        <FormToggleField
                          label="Use Guarantor?"
                          description="Opens the guarantor section on the customer form -- who stands behind the customer's dues."
                          checked={Boolean(formData.have_is_guaranter)}
                          onChange={(checked) => handleToggleFieldChange('have_is_guaranter', checked)}
                        />
                      </div>
                    </div>
                  </>
                )}

                {currentStep === stepIndex('Product Setup') && (
                  <>
                    {/* ---------- Order ---------- */}
                    <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Order
                    </h4>
                    {/* Each note sits in its own column, directly under the control
                      it explains -- never spilling under a neighbouring field. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <div>
                        <FormToggleField
                          label="Multi Product Order?"
                          checked={Boolean(formData.multi_product_order)}
                          onChange={(checked) =>
                            handleToggleFieldChange('multi_product_order', checked)
                          }
                          className=""
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          <strong>On:</strong> one order can carry several products.
                          <br />
                          <strong>Off:</strong> the original single-product order form.
                        </p>
                      </div>
                    </div>

                    {/* ---------- Stock ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Stock
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Stock With Zero?"
                        description="Keeps items with no balance on the stock report, so what has run out is still visible."
                        checked={Boolean(formData.report_zero_bal)}
                        onChange={(checked) => handleToggleFieldChange('report_zero_bal', checked)}
                      />
                      <FormToggleField
                        label="Need Product Group?"
                        description="Adds a Product Group dropdown ahead of Category on the Add Product form."
                        checked={Boolean(formData.need_product_group)}
                        onChange={(checked) => handleToggleFieldChange('need_product_group', checked)}
                      />
                      <FormToggleField
                        label="Need Package?"
                        description="Adds a Pack Size dropdown (12Kg, 35Kg) to the Add / Edit Product form."
                        checked={Boolean(formData.need_package)}
                        onChange={(checked) => handleToggleFieldChange('need_package', checked)}
                      />
                      <FormToggleField
                        label="Need Code?"
                        description="Adds a Product Code box to the Add / Edit Product form -- a code of your own, unique within the company."
                        checked={Boolean(formData.need_code)}
                        onChange={(checked) => handleToggleFieldChange('need_code', checked)}
                      />
                      <FormToggleField
                        label="Editable Measurement on Product List?"
                        description="Product List draws Measurement, Measurement Unit, Package Size and Package Type as columns, each saving as soon as its box is left. Off, the list does not show them."
                        checked={Boolean(formData.product_list_inline_edit)}
                        onChange={(checked) => handleToggleFieldChange('product_list_inline_edit', checked)}
                      />
                      <FormToggleField
                        label="Stock: Brand->Group->Category->Item"
                        description="Groups the stock report by brand, then category, then item, instead of listing items straight."
                        checked={Boolean(formData.stock_report_type)}
                        onChange={(checked) => handleToggleFieldChange('stock_report_type', checked)}
                      />
                      <FormToggleField
                        label="Warranty Control?"
                        description="Products carry a warranty period, asked for when the product is set up and tracked from the sale."
                        checked={Boolean(formData.warranty_controll)}
                        onChange={(checked) => handleToggleFieldChange('warranty_controll', checked)}
                      />
                      <FormToggleField
                        label="Product Share?"
                        description="Products entered anywhere in the company can be picked here. Off, this branch sees only its own."
                        checked={Boolean(formData.share_product_with_other_branch)}
                        onChange={(checked) =>
                          handleToggleFieldChange('share_product_with_other_branch', checked)
                        }
                      />
                      {/* Only user 1 -- the account owner -- may turn this on.
                          The API drops both keys for anyone else, so hiding
                          the switch and posting it by hand changes nothing. */}
                      {settings?.data?.user?.id === 1 && (
                        <>
                          <FormToggleField
                            label="Delete With Opening Invoice?"
                            description="Product List's second delete button removes a product together with the one old opening invoice that brought it in. Off, only the plain delete is shown. Only user 1 can change this."
                            checked={Boolean(formData.delete_with_opening_invoice)}
                            onChange={(checked) =>
                              handleToggleFieldChange('delete_with_opening_invoice', checked)
                            }
                          />
                          {formData.delete_with_opening_invoice && (
                            <div>
                              <InputDatePicker
                                id="delete_with_opening_invoice_date"
                                name="delete_with_opening_invoice_date"
                                label="Opening Invoice Cutoff Date"
                                className="w-full text-sm"
                                selectedDate={parseIsoDate(formData.delete_with_opening_invoice_date)}
                                setSelectedDate={handleOpeningInvoiceDateChange}
                                setCurrentDate={handleOpeningInvoiceDateChange}
                              />
                              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                Only an invoice dated <strong>before</strong> this day
                                can be deleted with its product. Set it before
                                switching the button on.
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}

                {currentStep === stepIndex('Dropdown') && (
                  <>
                    {/* Two boxes in one step, each with its own switches. First
                      the party search box -- Select Customer on a sales screen,
                      Select Supplier on a purchase one -- then the product box.
                      They share the step because they are the same kind of
                      setting, not because they share answers: showing a party's
                      address says nothing about a product's category. */}

                    {/* ---------- Customer / Supplier Dropdown ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Customer / Supplier Dropdown
                    </h4>
                    <div className="mb-4 max-w-xs">
                      <DropdownCommon
                        id="party_ddl_lines"
                        name="party_ddl_lines"
                        label="Dropdown Type"
                        onChange={handleOnSelectChange}
                        value={formData?.party_ddl_lines ?? 'multiple'}
                        className="bg-transparent"
                        data={ddlLineOptions}
                        description=""
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Show Code?"
                        description="Lists the party's own code beside the name -- what tells two parties of the same name apart."
                        checked={Boolean(formData.party_ddl_show_code)}
                        onChange={(checked) =>
                          handleToggleFieldChange('party_ddl_show_code', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Mobile?"
                        description="Lists the party's mobile number under the name."
                        checked={Boolean(formData.party_ddl_show_mobile)}
                        onChange={(checked) =>
                          handleToggleFieldChange('party_ddl_show_mobile', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Address?"
                        description="Lists the party's address under the name."
                        checked={Boolean(formData.party_ddl_show_address)}
                        onChange={(checked) =>
                          handleToggleFieldChange('party_ddl_show_address', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Father's Name?"
                        description="Lists the father's name the party was filed under, which the counter often recognises before the party's own name."
                        checked={Boolean(formData.party_ddl_show_father)}
                        onChange={(checked) =>
                          handleToggleFieldChange('party_ddl_show_father', checked)
                        }
                      />
                    </div>

                    {/* ---------- Product Dropdown ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Product Dropdown
                    </h4>
                    {/* How many lines each product takes, before which of the
                      switches below are worth turning on: Single Line has room
                      for one or two of them, Multiple Line for all of them. */}
                    <div className="mb-4 max-w-xs">
                      <DropdownCommon
                        id="product_ddl_lines"
                        name="product_ddl_lines"
                        label="Dropdown Type"
                        onChange={handleOnSelectChange}
                        value={formData?.product_ddl_lines ?? 'multiple'}
                        className="bg-transparent"
                        data={ddlLineOptions}
                        description=""
                      />
                    </div>
                    {/* One grid for the whole step, the same shape as the
                      Invoice Setup and Product Setup grids. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Show Category?"
                        description="Lists the category under each product's name in the search box."
                        checked={Boolean(formData.product_ddl_show_category)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_category', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Brand?"
                        description="Lists the brand under each product's name. A product with no brand shows none."
                        checked={Boolean(formData.product_ddl_show_brand)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_brand', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Group?"
                        description="Lists the group under each product's name, for a branch that files its products in groups."
                        checked={Boolean(formData.product_ddl_show_group)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_group', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Product Name?"
                        description="The name is the line a product is picked by. Off, only the details under it remain."
                        checked={Boolean(formData.product_ddl_show_name)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_name', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Purchase Price?"
                        description="Lists what the product cost. Still hidden from a user who may not see purchase prices."
                        checked={Boolean(formData.product_ddl_show_purchase_price)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_purchase_price', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Sales Price?"
                        description="Lists the price the product sells at."
                        checked={Boolean(formData.product_ddl_show_sales_price)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_sales_price', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Unit?"
                        description="Lists the unit the product is kept in, such as Kg or Pcs."
                        checked={Boolean(formData.product_ddl_show_unit)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_unit', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Balance?"
                        description="Lists what is left in stock on this branch. The only switch here that makes the product search work harder, so it is off by default."
                        checked={Boolean(formData.product_ddl_show_balance)}
                        onChange={(checked) =>
                          handleToggleFieldChange('product_ddl_show_balance', checked)
                        }
                      />
                    </div>
                  </>
                )}

                {currentStep === stepIndex('Real Estate Setup') && (
                  <>
                    {/* ---------- Accounting ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      {t('branch.reAccountingHeading')}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      {/* Only new sales follow it; a past sale keeps its head. */}
                      <FormToggleField
                        label={t('branch.reSaleToAdvanceLabel')}
                        description={t('branch.reSaleToAdvanceHint')}
                        checked={Boolean(formData.re_sale_to_advance)}
                        onChange={(checked) =>
                          handleToggleFieldChange('re_sale_to_advance', checked)
                        }
                      />
                      {/* Takes effect as a project voucher is next saved. */}
                      <FormToggleField
                        label={t('branch.reCostToWipLabel')}
                        description={t('branch.reCostToWipHint')}
                        checked={Boolean(formData.re_cost_to_wip)}
                        onChange={(checked) =>
                          handleToggleFieldChange('re_cost_to_wip', checked)
                        }
                      />
                    </div>

                    {/* ---------- Allotment Letter ---------- */}
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Allotment Letter
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <div>
                        <DropdownCommon
                          id="down_payment_base"
                          name={'down_payment_base'}
                          label="Down Payment Calculated On"
                          onChange={handleOnSelectChange}
                          value={formData?.down_payment_base || ''}
                          className="bg-transparent"
                          data={downPaymentBases}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          On the net payable balance the booking money is already
                          out, so it is not adjusted against the down payment again.
                        </p>
                      </div>
                      <div>
                        <InputElement
                          id="down_payment_percent"
                          value={formData.down_payment_percent ?? ''}
                          name="down_payment_percent"
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          placeholder={'Enter Down Payment (%)'}
                          label={'Down Payment (%)'}
                          className={''}
                          onChange={handleOnNumberChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          What the payment terms ask for when the sale itself
                          records no down payment.
                        </p>
                      </div>

                      <div>
                        <InputElement
                          id="delay_charge_percent"
                          value={formData.delay_charge_percent ?? ''}
                          name="delay_charge_percent"
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          placeholder={'Enter Delay Charge (%)'}
                          label={'Delay Charge (% per annum)'}
                          className={''}
                          onChange={handleOnNumberChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          The yearly rate the letter states on an overdue amount,
                          charged for the actual number of days of delay.
                        </p>
                      </div>

                      {/* Stands beside the two reference fields, because it is
                        what decides whether either of them reaches the paper. */}
                      <FormToggleField
                        label="Print Reference Number?"
                        description="The letter carries a Ref No line. Off, it prints without one, for an office that numbers its letters on the sheet by hand."
                        checked={Boolean(formData.print_letter_ref)}
                        onChange={(checked) => handleToggleFieldChange('print_letter_ref', checked)}
                      />

                      <div>
                        <InputElement
                          id="letter_ref_prefix"
                          value={formData.letter_ref_prefix ?? ''}
                          name="letter_ref_prefix"
                          type="text"
                          placeholder={'e.g. BST/ALLOT'}
                          label={'Reference No Prefix'}
                          className={''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Offered as written when a letter is issued — nothing is
                          added to it. Left blank, the letter falls back to the
                          project's initials. The clerk issuing a letter finishes
                          or replaces it against the register.
                        </p>
                      </div>

                      <div>
                        <InputDatePicker
                          id="letter_ref_date"
                          name="letter_ref_date"
                          label="Reference Date"
                          className="w-full text-sm"
                          selectedDate={parseIsoDate(formData.letter_ref_date)}
                          setSelectedDate={handleRefDateChange}
                          setCurrentDate={handleRefDateChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          The date letters are dated with. Left blank, each letter
                          is offered the day it is issued — which is the safer of
                          the two, since a date set here stays until it is changed.
                        </p>
                      </div>
                    </div>

                  </>
                )}

                {currentStep === stepIndex('Hotel Setup') && (
                  <>
                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Check-in and check-out
                    </h4>

                    {/* ⚠️ These two are not decoration, and the note says so.

                      The booking engine counts NIGHTS and never hours: a stay of
                      the 15th to the 18th holds three nights and leaves the 18th
                      free for the next guest. That is true only while check-out
                      comes BEFORE check-in on the same day. Reversed, the same
                      room is let to two parties for the hours between, every
                      turnover day, and nothing in the engine would notice. The
                      server refuses to save them that way round. */}
                    <div className="grid grid-cols-1 gap-2 mb-2 md:grid-cols-3">
                      <div>
                        <InputElement
                          id="hotel_check_out_time"
                          name="hotel_check_out_time"
                          type="time"
                          label="Check-out time"
                          value={formData.hotel_check_out_time || ''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          When the room has to be given up. Noon almost everywhere.
                        </p>
                      </div>

                      <div>
                        <InputElement
                          id="hotel_check_in_time"
                          name="hotel_check_in_time"
                          type="time"
                          label="Check-in time"
                          value={formData.hotel_check_in_time || ''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          When the next guest may take it. Two hours later leaves
                          housekeeping a window.
                        </p>
                      </div>


                    </div>

                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      How long a room is held
                    </h4>

                    {/* ⚠️ A HOLD TAKES REAL INVENTORY -- one row per bed per
                      night -- so this is how long an unconfirmed enquiry may
                      keep a room off the market. Too long and the desk turns
                      people away for rooms nobody is coming to; too short and a
                      guest who said they would ring back finds their room sold.
                      It is a commercial decision, which is why it is a setting
                      and not a number in the booking code.

                      Hours, on the clock. A hold used to run to the end of its
                      last day, so one taken at nine in the morning and one
                      taken at eleven at night lapsed at the same moment and the
                      second lasted fourteen hours longer for no reason anybody
                      chose. */}
                    <div className="grid grid-cols-1 gap-2 mb-2 md:grid-cols-3">
                      <div>
                        <InputElement
                          id="hotel_hold_hours"
                          name="hotel_hold_hours"
                          type="number"
                          min={1}
                          label="Hold lasts (hours)"
                          value={formData.hotel_hold_hours || ''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          When the desk names no date of its own.{' '}
                          {spellHours(formData.hotel_hold_hours) ? (
                            <strong className="text-black dark:text-white">
                              {spellHours(formData.hotel_hold_hours)}
                            </strong>
                          ) : null}
                        </p>
                      </div>

                      <div>
                        <InputElement
                          id="hotel_hold_max_hours"
                          name="hotel_hold_max_hours"
                          type="number"
                          min={1}
                          label="Longest hold (hours)"
                          value={formData.hotel_hold_max_hours || ''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          The most the desk may ask for.{' '}
                          {spellHours(formData.hotel_hold_max_hours) ? (
                            <strong className="text-black dark:text-white">
                              {spellHours(formData.hotel_hold_max_hours)}
                            </strong>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      VAT Setup
                    </h4>

                    {/* ⚠️ WHAT A RATE MEANS, NOT WHAT A TAX IS. Properties differ
                      on this, not by law but by how they advertise: one prints a
                      room at 3,000 plus tax, another prints 3,000 and means it.
                      Both keep the same books -- rent, service charge and VAT are
                      separated either way -- so this is one setting, not two
                      systems.

                      ⚠️ IT DOES NOT CONVERT ANYTHING. The rates on Room Types and
                      Charges are numbers, and this only changes how a number is
                      read: switching to including re-reads a 3,000 room as the
                      whole price, not as the rent. A property whose intention is
                      to keep collecting the same money has to raise its rate card
                      first, which is why the warning under the cards says so. */}
                    <div className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                      {HOTEL_VAT_MODES.map((mode) => {
                        const chosen = hotelVatMode === mode.id;
                        const tone: HotelRadioTone = mode.id === 'inclusive' ? 'violet' : 'blue';

                        return (
                          <label
                            key={mode.id}
                            className={hotelRadioCard(chosen, tone)}
                          >
                            {/* The name IS the meta key, so the same handler that
                                serves every other field writes it -- and what is
                                saved is the id, never the label, which is free to
                                be reworded later. */}
                            <input
                              type="radio"
                              name="hotel_vat_mode"
                              value={mode.id}
                              checked={chosen}
                              onChange={handleOnChange}
                              className="peer sr-only"
                            />
                            <HotelRadioMark chosen={chosen} tone={tone} />
                            <span className="min-w-0 text-sm">
                              <strong className={hotelRadioTitle(tone)}>{mode.label}</strong>
                              <span className="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-gray-400">
                                {mode.blurb}
                              </span>

                              {/* The two cards worked side by side, at the same
                                  quoted rate. The money is what settles the
                                  question -- no one has to take the sentence on
                                  trust. */}
                              <span className="mt-1.5 block border-t border-[rgb(var(--c-border))] pt-1.5 text-xs">
                                {mode.lines.map(([what, howMuch]) => (
                                  <span key={what} className="flex justify-between gap-2">
                                    <span className="text-gray-500 dark:text-gray-400">{what}</span>
                                    <span className="tabular-nums text-black dark:text-white">
                                      {howMuch}
                                    </span>
                                  </span>
                                ))}
                                <span className="mt-1 flex justify-between gap-2 border-t border-[rgb(var(--c-border))] pt-1">
                                  <span className="font-medium text-gray-500 dark:text-gray-400">
                                    {mode.total[0]}
                                  </span>
                                  <strong className="tabular-nums text-black dark:text-white">
                                    {mode.total[1]}
                                  </strong>
                                </span>
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <p className="mb-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                      Worked at a 3,000 room, the 5% service charge and 15% VAT. The rates themselves
                      are set on <strong>Hotel Setup &rarr; Service Charge</strong> and on each{' '}
                      <strong>Room Type</strong> and <strong>Charge</strong>.
                    </p>

                    {/* ⚠️ THE WARNING THAT MATTERS. Switching to including does not
                        raise the rate card to compensate, so a property that had
                        been taking 3,622.50 for a 3,000 room starts taking 3,000
                        the moment this is saved -- VAT and service charge still
                        due, but out of the same money. That is 17% off the
                        takings, and it must not be something somebody finds out
                        from the month's report. */}
                    <p className="mb-2 rounded-xs border border-amber-300 bg-amber-50 p-2 text-xs leading-snug text-amber-900 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-200">
                      <strong>Nothing already on file is converted.</strong> Bills already made keep
                      the figures they were made at, and the rates already typed on Room Types and
                      Charges are not changed. Switching to <strong>VAT Including</strong> re-reads
                      those rates as whole prices from that day on — so a property that means to go
                      on collecting the same money must raise its rate card first.
                    </p>

                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Due Setup
                    </h4>

                    {/* Same trick as VAT Setup: the radio's name IS the meta key and
                        what is saved is the id, never the label. */}
                    <div className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                      {[
                        {
                          id: 'customer',
                          tone: 'amber' as HotelRadioTone,
                          label: 'Customer-wise due',
                          blurb: 'A balance at check-out must be taken or billed to a party. The default.',
                        },
                        {
                          id: 'bill',
                          tone: 'teal' as HotelRadioTone,
                          label: 'Bill-wise due',
                          blurb:
                            'With the Check-out With Due permission, a guest may leave owing. The balance stays on the booking and is collected, billed to a party or written off later.',
                        },
                      ].map((mode) => (
                        <label
                          key={mode.id}
                          className={hotelRadioCard(hotelDueMode === mode.id, mode.tone)}
                        >
                          <input
                            type="radio"
                            name="hotel_due_mode"
                            value={mode.id}
                            checked={hotelDueMode === mode.id}
                            onChange={handleOnChange}
                            className="peer sr-only"
                          />
                          <HotelRadioMark chosen={hotelDueMode === mode.id} tone={mode.tone} />
                          <span className="min-w-0 text-sm">
                            <strong className={hotelRadioTitle(mode.tone)}>{mode.label}</strong>
                            <span className="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-gray-400">
                              {mode.blurb}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>

                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      Income Setup
                    </h4>

                    <div className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                      {[
                        {
                          id: 'bill',
                          tone: 'indigo' as HotelRadioTone,
                          label: 'Income at Bill',
                          blurb:
                            'Income and VAT post when the bill is made. Advance and settlement money both go to the advance head. The default.',
                          disabled: false,
                        },
                        {
                          id: 'settlement',
                          tone: 'emerald' as HotelRadioTone,
                          label: 'Income at Settlement',
                          blurb:
                            'The bill posts with the settlement, so the money goes to income and VAT. A balance left at check-out goes to Guest Receivable.',
                          disabled: !canIncomeAtSettlement,
                        },
                      ].map((mode) => (
                        <label
                          key={mode.id}
                          className={hotelRadioCard(hotelIncomeMode === mode.id, mode.tone, mode.disabled)}
                        >
                          <input
                            type="radio"
                            name="hotel_income_mode"
                            value={mode.id}
                            checked={hotelIncomeMode === mode.id}
                            disabled={mode.disabled}
                            onChange={handleOnChange}
                            className="peer sr-only"
                          />
                          <HotelRadioMark chosen={hotelIncomeMode === mode.id} tone={mode.tone} />
                          <span className="min-w-0 text-sm">
                            <strong className={hotelRadioTitle(mode.tone)}>{mode.label}</strong>
                            <span className="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-gray-400">
                              {mode.blurb}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>

                    {!canIncomeAtSettlement && (
                      <p className="mb-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                        Income at Settlement needs a Guest Receivable head, which this company does
                        not have yet.
                      </p>
                    )}

                    <p className="mb-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                      Changing this affects new bills only. Money already in Guest Receivable is
                      collected from that head.
                    </p>

                    <h4 className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      What the guest signs
                    </h4>

                    {/* The small print under the registration card -- the paper
                      a guest signs at check-in (name, ID, room, rate, dates).
                      The property's own words, in whichever language it
                      writes them; a rule list is kept as typed, line breaks
                      and all. Empty prints a card with no terms, which is
                      still a card. */}
                    <div className="mb-2">
                      <label
                        htmlFor="hotel_registration_terms"
                        className="mb-1 block text-sm text-black dark:text-white"
                      >
                        Registration card terms
                      </label>
                      <textarea
                        id="hotel_registration_terms"
                        name="hotel_registration_terms"
                        rows={5}
                        value={formData.hotel_registration_terms || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, hotel_registration_terms: e.target.value }))
                        }
                        placeholder={'Check-out by 12 noon. Visitors are not allowed in rooms after 10 pm. ...'}
                        className={`${FIELD_TEXTAREA} block w-full p-2 text-sm`}
                      />
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        Printed under every guest's registration card, above the two signature lines.
                      </p>
                    </div>

                    <p className="mb-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                      Only a branch that is a hotel uses these. Every other branch
                      can leave them alone.
                    </p>
                  </>
                )}

                {/* Kept mounted (hidden off its step) so what was chosen there is
                    still in hand when Update saves it from another step. */}
                {canManageLanguage && formData?.id ? (
                  <div className={currentStep === stepIndex('Language Settings') ? '' : 'hidden'}>
                    <LanguageSettings
                      branchId={Number(formData.id)}
                      registerSave={(save) => {
                        languageSave.current = save;
                      }}
                    />
                  </div>
                ) : (
                  currentStep === stepIndex('Language Settings') && (
                    <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                      Save the branch first. The language defaults are kept per branch, so there is nothing to set
                      until this one exists.
                    </p>
                  )
                )}

                {currentStep === faceAttendanceStep && (
                  <>
                    {!canManageTerminals ? null : !formData?.id ? (
                      <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                        Save the branch first. The terminal options are kept per branch, so there is nothing to set
                        until this one exists.
                      </p>
                    ) : attendanceDeviceLoading ? (
                      <Loader />
                    ) : (
                      <>
                        <p className="mb-3 text-xs leading-snug text-gray-500 dark:text-gray-400">
                          These apply to this branch’s face terminals — the ones registered under
                          HRM → Attendance → Attendance Devices. A branch left unset follows the company, and a
                          company left unset approves nothing automatically and keeps every punch.
                        </p>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div className="rounded border border-[rgb(var(--c-border))] p-3">
                            <DropdownCommon
                              id="device_auto_approve"
                              name="device_auto_approve"
                              label="Auto-approve terminal punches"
                              value={attendanceDevice.auto_approve ? '1' : '0'}
                              data={[
                                { id: '1', name: 'Yes — approve as they land' },
                                { id: '0', name: 'No — wait for an admin' },
                              ]}
                              onChange={(event: any) =>
                                setAttendanceDevice((prev: any) => ({
                                  ...prev,
                                  auto_approve: event.target.value === '1',
                                }))
                              }
                              className="font-medium"
                            />
                            <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                              On: a punch is approved the moment the terminal sends it, carrying its real status
                              (present / late / half day). Off: every device row waits in the Attendance Register for an
                              admin, as it always has.
                            </p>
                          </div>

                          <div className="rounded border border-[rgb(var(--c-border))] p-3">
                            <InputElement
                              id="device_retention_days"
                              name="device_retention_days"
                              label="Keep raw punches for (days)"
                              type="number"
                              value={String(attendanceDevice.retention_days ?? 0)}
                              onChange={(event: any) =>
                                setAttendanceDevice((prev: any) => ({
                                  ...prev,
                                  retention_days: event.target.value,
                                }))
                              }
                              className="w-full md:w-40"
                            />
                            <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                              0 keeps every punch forever. A number deletes older <b>raw punches</b> in a nightly job —
                              the attendance rows built from them are never touched. The punch log is the evidence
                              behind a day’s pay, so set this only when the branch has decided how long it is worth
                              keeping.
                            </p>
                          </div>

                          <div className="rounded border border-[rgb(var(--c-border))] p-3">
                            <DropdownCommon
                              id="allow_advance_attendance"
                              name="allow_advance_attendance"
                              label="Enter attendance ahead of the day"
                              value={attendanceDevice.allow_advance ? '1' : '0'}
                              data={[
                                { id: '1', name: 'Yes — up to the end of this month' },
                                { id: '0', name: 'No — only up to today' },
                              ]}
                              onChange={(event: any) =>
                                setAttendanceDevice((prev: any) => ({
                                  ...prev,
                                  allow_advance: event.target.value === '1',
                                }))
                              }
                              className="font-medium"
                            />
                            <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                              For a branch that pays salary before the month ends. On: days after today, up to this
                              month’s last day, can be entered by hand or filled as a range. Fill every employee, or
                              the ones left out are counted absent for those days. Once the salary sheet is made the
                              month is locked and a day entered by mistake can no longer be corrected.
                            </p>
                          </div>

                          <div className="rounded border border-[rgb(var(--c-border))] p-3">
                            <DropdownCommon
                              id="sandwich_one_side"
                              name="sandwich_one_side"
                              label="Sandwich: absent on one side of a holiday"
                              value={attendanceDevice.sandwich_one_side || 'none'}
                              data={[
                                { id: 'none', name: 'Nothing is cut' },
                                { id: 'weekly', name: 'Only the weekly holiday next to it' },
                                { id: 'all', name: 'All the holidays next to it' },
                              ]}
                              onChange={(event: any) =>
                                setAttendanceDevice((prev: any) => ({
                                  ...prev,
                                  sandwich_one_side: event.target.value,
                                }))
                              }
                              className="font-medium"
                            />
                            <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                              Example: absent (or on leave) Thursday, Friday the weekly holiday, Saturday–Sunday
                              government holidays, present Monday. Nothing: only Thursday is cut. Weekly: Thursday and
                              Friday. All: Thursday to Sunday. Absent on both sides always cuts every holiday between.
                              A leave application follows the same rule. Applies only where the attendance policy has
                              the sandwich rule on.
                            </p>
                          </div>
                        </div>


                        <p className="mt-3 text-xs leading-snug text-gray-500 dark:text-gray-400">
                          ⚠️ Enrollment stays on the terminal: no face template or photo reaches this server. The same
                          employee can be put on several terminals by copying the mapping in Attendance Devices —
                          the face is still enrolled on each device itself.
                        </p>
                      </>
                    )}

                  </>
                )}

                {/* Employee ID cards: wording and the authority's signature, per
                  branch, saved with the branch on Update. Kept mounted (hidden
                  off its step) so an edit survives a move to another step, as
                  the language settings do. Edit only, and only where HRM is on. */}
                {formData?.id && isModuleOn(formData, 'hrm') ? (
                  <div className={currentStep === faceAttendanceStep ? '' : 'hidden'}>
                    <EmployeeIdCardSettings
                      branchId={formData.id}
                      registerSave={(save) => {
                        idCardSave.current = save;
                      }}
                    />
                  </div>
                ) : null}

                {currentStep === stepIndex('Modules') && (
                  <>
                    {/* Each switch opens one sidebar group. Off, the group
                      leaves the menu and its screens say the module is off
                      (branchModules.ts) -- on top of the role, not instead. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      {([
                        ['invoice_module', 'Invoice'],
                        ['import_module', 'Import'],
                        ['manufactur_control', 'Manufacturing'],
                        ['branch_transfer_module', 'Branch Transfer'],
                        ['labour_module', 'Labour Items'],
                        ['hrm_module', 'HRM'],
                        ['product_tracking', 'Product Tracking'],
                        ['company_scheme', 'Company Scheme'],
                        ['quotation_module', 'Quotation'],
                        ['lpg_business_module', 'LPG Business'],
                        ['halkhata_module', 'Halkhata'],
                        ['zakat_module', 'Zakat'],
                        ['somity_module', 'Somity / Area'],
                        ['requisition_module', 'Requisition'],
                        ['asset_module', 'Assets'],
                        ['help_module', 'Help'],
                        ['old_software_module', 'Old Software'],
                        ['reseller_dashboard_module', 'Reseller Dashboard'],
                        ['business_insights_module', 'Business Insights'],
                      ] as [keyof branchItem, string][]).map(([key, name]) => (
                        <FormToggleField
                          key={key}
                          label={t('branchModules.toggle', { name: t(`branchModules.names.${name}`, name) })}
                          description={t(`branchModules.hints.${name}`)}
                          checked={Boolean(formData[key])}
                          onChange={(checked) => handleToggleFieldChange(key, checked)}
                        />
                      ))}
                    </div>
                    {formData.company_scheme && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                        <div>
                          <InputElement
                            id="company_scheme_due_days"
                            value={formData.company_scheme_due_days ?? ''}
                            name="company_scheme_due_days"
                            type="number"
                            min={0}
                            step="1"
                            placeholder={'Enter Days'}
                            label={'Scheme Due Days'}
                            className={''}
                            onChange={handleOnNumberChange}
                          />
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Days after the sale the brand is due to pay. The scheme sale
                            form offers this as its due date; it can still be changed there.
                          </p>
                        </div>
                        <div>
                          <DropdownCommon
                            id="company_scheme_due_weekday"
                            name={'company_scheme_due_weekday'}
                            label="Scheme Due Weekday"
                            onChange={handleOnSelectChange}
                            value={formData?.company_scheme_due_weekday ?? ''}
                            className="bg-transparent"
                            data={schemeDueWeekdays}
                          />
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            When the brand pays on a fixed day of the week, the due date
                            becomes the first such day after the sale, and the days above
                            are not used.
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {currentStep === stepIndex('Feature Controls') && (
                  <>
                    {/* One grid for the operational switches, not one per theme.
                      A grid each broke into rows of its own and left a toggle
                      stranded beside two empty cells whenever a group did not
                      divide by three. SMS is the one exception below: it is
                      ruled off because it answers a different question. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                      <FormToggleField
                        label="Multiple Warehouse?"
                        description="Vouchers say which warehouse stock moved in or out of. Off, everything sits in one."
                        checked={Boolean(formData.have_warehouse)}
                        onChange={(checked) => handleToggleFieldChange('have_warehouse', checked)}
                      />
                      <FormToggleField
                        label="Opening ongoing?"
                        description="The branch is still entering its opening figures, so products and parties can take an opening balance. Switch off once the books are settled."
                        checked={Boolean(formData.is_opening)}
                        onChange={(checked) => handleToggleFieldChange('is_opening', checked)}
                      />
                      <FormToggleField
                        label={t('uiLabel.Day Close reminder')}
                        description={t('uiLabel.After midnight, a strip at the top says the day has not been closed yet.')}
                        checked={Boolean(formData.day_close_reminder)}
                        onChange={(checked) => handleToggleFieldChange('day_close_reminder', checked)}
                      />
                      <FormToggleField
                        label={t('uiLabel.Automatic day close')}
                        description={t('uiLabel.Just after midnight the transaction date moves to today by itself. The Day Close button still works.')}
                        checked={Boolean(formData.day_close_auto)}
                        onChange={(checked) => handleToggleFieldChange('day_close_auto', checked)}
                      />
                      <FormToggleField
                        label="Cash Payment Discount?"
                        description="Real-estate Cash Payment shows the party's Previous Balance and a Discount field. Off, the screen keeps its Voucher Note."
                        checked={Boolean(formData.cash_payment_discount)}
                        onChange={(checked) => handleToggleFieldChange('cash_payment_discount', checked)}
                      />
                      <FormToggleField
                        label={t('uiLabel.Show Closing Bank Balance?')}
                        description={t('uiLabel.Shows the Closing Bank Balance table on the Daily Account Book, on screen and on paper.')}
                        checked={Boolean(formData.daily_book_show_bank_balance)}
                        onChange={(checked) => handleToggleFieldChange('daily_book_show_bank_balance', checked)}
                      />
                      <FormToggleField
                        label={t('uiLabel.Show Mobile Bank Balance?')}
                        description={t('uiLabel.Shows the Mobile Bank Balance table on the Daily Account Book, on screen and on paper.')}
                        checked={Boolean(formData.daily_book_show_mobile_balance)}
                        onChange={(checked) => handleToggleFieldChange('daily_book_show_mobile_balance', checked)}
                      />

                      {/* Sits in a grid cell of its own, so it lines up with the
                        toggles rather than interrupting their rhythm. Red,
                        because it destroys figures that are kept nowhere else. */}
                      {showClearOpening && (
                        <div className="flex items-center">
                          <ButtonLoading
                            type="button"
                            label="Clear Opening"
                            title="Set every opening balance in this branch back to zero"
                            icon={<FiRefreshCcw size={15} />}
                            buttonLoading={clearingOpening}
                            disabled={clearInFlight}
                            onClick={() => setConfirmClearOpening(true)}
                            variant="danger"
                            className="whitespace-nowrap rounded"
                          />
                        </div>
                      )}

                      {/* Its own cell beside Clear Opening, and red for the same
                        reason: it takes every voucher the branch holds out of
                        the books in one stroke. */}
                      {showClearTransactions && (
                        <div className="flex items-center">
                          <ButtonLoading
                            type="button"
                            label="Clear Transactions"
                            title="Withdraw every voucher in this branch from the books"
                            icon={<FiRefreshCcw size={15} />}
                            buttonLoading={clearingTransactions}
                            disabled={clearInFlight}
                            onClick={() => setConfirmClearTransactions(true)}
                            variant="danger"
                            className="whitespace-nowrap rounded"
                          />
                        </div>
                      )}

                      {/* ⚠️ Its own cell, NOT inside showClearTransactions.
                        That gate needs `branch.transaction.clear`, and tying
                        this to it would hide the switch from everyone who can
                        edit the branch but may not withdraw its vouchers. The
                        only thing it answers to is "Opening ongoing?" -- a
                        branch that has stopped taking openings has nothing to
                        correct. */}
                      {Boolean(formData.is_opening) && (
                        <div className="flex items-center">
                          <FormToggleField
                            label="Multiple opening allow?"
                            description=""
                            checked={Boolean(formData.multiple_opening_allow)}
                            onChange={(checked) =>
                              handleToggleFieldChange('multiple_opening_allow', checked)
                            }
                          />
                        </div>
                      )}

                      {/* The bar pinned to the top of the window is easy to miss
                        from down here, where the eye already is. This one spans
                        the row directly under the button that started the work,
                        and says what is being cleared while it runs. */}
                      {clearProgress !== null && (
                        <div className="col-span-1 md:col-span-3">
                          <div className="rounded border border-danger/30 bg-danger/5 px-3 py-2.5">
                            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium text-danger">
                              <span className="flex items-center gap-1.5">
                                <FiRefreshCcw
                                  size={13}
                                  className={clearInFlight ? 'animate-spin' : ''}
                                />
                                {clearInFlight ? clearLabel.running : clearLabel.done}
                              </span>
                              <span>{Math.round(clearProgress)}%</span>
                            </div>
                            <div
                              className="h-1.5 w-full overflow-hidden rounded-full bg-danger/20"
                              role="progressbar"
                              aria-label={clearLabel.running}
                              aria-valuenow={Math.round(clearProgress)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            >
                              <div
                                className="h-full rounded-full bg-danger transition-all duration-500 ease-out"
                                style={{ width: `${clearProgress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <FormToggleField
                        label="Need Demo Tutorial?"
                        description="Offers the guided walkthrough to users of this branch. Turn off once the staff know their way around."
                        checked={Boolean(formData.need_demo_tutorial)}
                        onChange={(checked) =>
                          handleToggleFieldChange('need_demo_tutorial', checked)
                        }
                      />
                      <FormToggleField
                        label="Show Voucher Image?"
                        description="Shows the image attached to a voucher in the Cash Book, Sales Ledger and Purchase Ledger."
                        checked={Boolean(formData.show_voucher_image)}
                        onChange={(checked) =>
                          handleToggleFieldChange('show_voucher_image', checked)
                        }
                      />

                    </div>

                    {/* Date Format, ruled off on its own: it changes how every
                      date in the branch reads, not what the branch does. Each
                      choice carries today's date so the owner sees the result. */}
                    <div className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4">
                      <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        {t('branch.dateFormatHeading')}
                      </h4>
                      <p className="mt-0.5 mb-2 text-xs leading-snug text-gray-500">
                        {t('branch.dateFormatIntro')}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <DropdownCommon
                          id="date_format"
                          name="date_format"
                          label={t('branch.dateFormatLabel')}
                          description={t('branch.dateFormatHint')}
                          onChange={handleOnSelectChange}
                          value={formData.date_format || DEFAULT_DATE_FORMAT}
                          className="bg-transparent"
                          data={(Object.keys(DATE_FORMATS) as Array<keyof typeof DATE_FORMATS>).map((format) => ({
                            id: format,
                            name: `${format} — ${formatDateAs(new Date(), format)}${
                              format === DEFAULT_DATE_FORMAT ? ` (${t('branch.dateFormatDefault')})` : ''
                            }`,
                          }))}
                        />
                        {/* Moved here from Invoice Setup (owner, 2 Dec 2026): it
                          decides how every amount reads, beside how every date
                          reads. Same field, same save. */}
                        <InputElement
                          id="decimal_places"
                          value={formData.decimal_places || 0}
                          name="decimal_places"
                          placeholder={'Enter Decimal Places'}
                          label={'Decimal Places'}
                          description="How many digits after the point every amount is shown with. 0 rounds to whole Taka."
                          className={''}
                          onChange={handleOnChange}
                        />
                        {/* Beside Decimal Places: which way an invoice total
                          goes when it has more digits than the branch keeps.
                          The server applies it to total, discount and payment. */}
                        <DropdownCommon
                          id="rounding_mode"
                          name="rounding_mode"
                          label={t('branch.roundingLabel')}
                          description={t('branch.roundingHint')}
                          onChange={handleOnSelectChange}
                          value={formData.rounding_mode || 'normal'}
                          className="bg-transparent"
                          data={[
                            { id: 'normal', name: t('branch.roundingNormal') },
                            { id: 'up', name: t('branch.roundingUp') },
                            { id: 'down', name: t('branch.roundingDown') },
                          ]}
                        />
                      </div>
                    </div>

                    {/* Payroll, ruled off on its own: it decides how this branch's
                      salaries are priced, a different question from the
                      operational switches above, and it saves the moment it is
                      switched rather than with the branch. */}
                    {formData?.id ? (
                      <div className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4">
                        <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          {t('branch.payrollHeading')}
                        </h4>
                        <p className="mt-0.5 mb-2 text-xs leading-snug text-gray-500">
                          {t('branch.payrollIntro')}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {canManageSalaryEngine ? (
                            <FormToggleField
                              label={t('branch.salaryEngineLabel')}
                              description={t('branch.salaryEngineHint')}
                              checked={salaryEngineOn}
                              disabled={salaryEngineSaving}
                              onChange={(checked) => handleSalaryEngineChange(checked)}
                            />
                          ) : null}
                          <FormToggleField
                            label={t('branch.wageSplitLabel')}
                            description={t('branch.wageSplitHint')}
                            checked={Boolean((formData as any).wage_split_enabled)}
                            onChange={(checked) => handleToggleFieldChange('wage_split_enabled' as any, checked)}
                          />
                          <FormToggleField
                            label={t('branch.overtimeWithSalaryLabel')}
                            description={t('branch.overtimeWithSalaryHint')}
                            checked={Boolean((formData as any).overtime_with_salary)}
                            onChange={(checked) => handleToggleFieldChange('overtime_with_salary' as any, checked)}
                          />
                        </div>
                        {(formData as any).wage_split_enabled ? (
                          <div className="mt-2 grid grid-cols-1 md:grid-cols-5 gap-2">
                            <InputElement id="wage_split_food" name="wage_split_food" label={t('branch.wageSplitFood')} type="number" value={(formData as any).wage_split_food || ''} onChange={handleOnChange} />
                            <InputElement id="wage_split_medical" name="wage_split_medical" label={t('branch.wageSplitMedical')} type="number" value={(formData as any).wage_split_medical || ''} onChange={handleOnChange} />
                            <InputElement id="wage_split_transport" name="wage_split_transport" label={t('branch.wageSplitTransport')} type="number" value={(formData as any).wage_split_transport || ''} onChange={handleOnChange} />
                            <InputElement id="wage_split_divisor" name="wage_split_divisor" label={t('branch.wageSplitDivisor')} type="number" step="0.01" value={(formData as any).wage_split_divisor || ''} description={t('branch.wageSplitDivisorHint')} onChange={handleOnChange} />
                            <InputElement id="wage_split_house_rent_percent" name="wage_split_house_rent_percent" label={t('branch.wageSplitHouseRent')} type="number" value={(formData as any).wage_split_house_rent_percent || ''} onChange={handleOnChange} />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* SMS used to flow on inside the grid above so no toggle sat
                      alone on a half-empty row. It reads better ruled off: these
                      decide what leaves the branch as a text message, which is a
                      different question from the operational switches above. */}
                    <>
                      <div className="mb-2 mt-4 border-t border-[rgb(var(--c-border))] pt-4">
                        <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          SMS Services
                        </h4>
                        <p className="mt-0.5 text-xs leading-snug text-gray-500">
                          Which events text the party, and who they go to. What each message
                          says is set on the SMS Template screen, not here.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                        {settings?.data?.user?.id === 1 && (
                          <FormToggleField
                            label="SMS Service"
                            description="The master switch for this branch. Off, none of the messages below go out however they are set."
                            checked={Boolean(formData.sms_service)}
                            onChange={(checked) => handleToggleFieldChange('sms_service', checked)}
                          />
                        )}
                        {!formData.sms_service && (
                          <p className="col-span-full font-bold text-sm text-blue-800 dark:text-gray-100">SMS Service is not active for this branch.</p>
                        )}
                        {Boolean(formData.sms_service) && (
                          <>
                            {/* Money first, both directions, then the two invoice
                                ones. Received and Payment are the same question
                                asked of cash in and cash out, so they read as a
                                pair; Sales and Purchase likewise. */}
                            <FormToggleField
                              label="Received SMS"
                              description="Texts the party when money received from them is posted."
                              checked={Boolean(formData.received_sms)}
                              onChange={(checked) => handleToggleFieldChange('received_sms', checked)}
                            />
                            <FormToggleField
                              label="Payment SMS"
                              description="Texts the party when money paid to them is posted."
                              checked={Boolean(formData.payment_sms)}
                              onChange={(checked) => handleToggleFieldChange('payment_sms', checked)}
                            />
                            <FormToggleField
                              label="Sales SMS"
                              description="Texts the customer when a sale is invoiced to them."
                              checked={Boolean(formData.sales_sms)}
                              onChange={(checked) => handleToggleFieldChange('sales_sms', checked)}
                            />
                            <FormToggleField
                              label="Purchase SMS"
                              description="Texts the supplier when a purchase is posted against them."
                              checked={Boolean(formData.purchase_sms)}
                              onChange={(checked) => handleToggleFieldChange('purchase_sms', checked)}
                            />
                            <FormToggleField
                              label="Hotel Booking SMS"
                              description="Texts the booker the booking-confirmed message the moment a hotel booking is saved."
                              checked={Boolean(formData.booking_sms)}
                              onChange={(checked) => handleToggleFieldChange('booking_sms', checked)}
                            />
                          </>
                        )}
                      </div>
                    </>
                  </>
                )}

                {/* SaaS Setup — the platform operator's own step. Guarded on the
                  index rather than a number, so it stays right if a step is
                  ever added above it. */}
                {SAAS_STEP >= 0 && currentStep === SAAS_STEP && (
                  <>
                    <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      New Company Registration
                    </h4>
                    <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                      What happens when someone signs up for a new company. These
                      belong to the branch that runs the platform — setting them on
                      a customer's branch does nothing.
                    </p>

                    <div className="grid grid-cols-1 gap-2 mb-2 md:grid-cols-3">
                      <div>
                        <FormToggleField
                          label="Notify on registration?"
                          checked={Boolean(formData.registration_alert)}
                          onChange={(checked) =>
                            handleToggleFieldChange('registration_alert', checked)
                          }
                          className=""
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Puts a notice in this branch's bell, on the web and in the
                          app. Costs nothing and cannot fail.
                        </p>
                      </div>

                      <div>
                        <FormToggleField
                          label="Also send SMS?"
                          checked={Boolean(formData.registration_alert_sms)}
                          onChange={(checked) =>
                            handleToggleFieldChange('registration_alert_sms', checked)
                          }
                          className=""
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Reaches you without opening anything, and is charged per
                          message.
                        </p>
                      </div>

                      <div>
                        <InputElement
                          id="registration_alert_mobile"
                          value={formData.registration_alert_mobile ?? ''}
                          name="registration_alert_mobile"
                          type="text"
                          placeholder={'01712345678, 01911111111'}
                          label={'Alert Mobile Number(s)'}
                          className={''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Separate several with commas. Left empty, no SMS is sent
                          however the switch is set.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 mb-2 md:grid-cols-3">
                      <div>
                        <FormToggleField
                          label={t('saasSetup.selfSignup')}
                          checked={Boolean(formData.self_signup_enabled)}
                          onChange={(checked) =>
                            handleToggleFieldChange('self_signup_enabled', checked)
                          }
                          className=""
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {t('saasSetup.selfSignupHint')}
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        <InputElement
                          id="google_client_id"
                          value={formData.google_client_id ?? ''}
                          name="google_client_id"
                          type="text"
                          placeholder={'1234567890-abc.apps.googleusercontent.com'}
                          label={t('saasSetup.googleClientId')}
                          className={''}
                          onChange={handleOnChange}
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {t('saasSetup.googleClientIdHint')}
                        </p>
                      </div>
                    </div>

                    {canPurgeHrmSetup && id && (
                      <div className="mt-4 rounded border border-danger/40 p-3">
                        <h4 className="mb-1 text-sm font-semibold text-danger">
                          {t('saasSetup.purge.title')}
                        </h4>
                        <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                          {t('saasSetup.purge.description')}
                        </p>
                        <ButtonLoading
                          onClick={() => setConfirmPurgeHrm(true)}
                          buttonLoading={purgingHrm}
                          label={t('saasSetup.purge.button')}
                          className="whitespace-nowrap rounded bg-danger px-4 py-1.5 text-white hover:bg-danger/90"
                        />
                      </div>
                    )}

                    {canResetHotel && id && isHotel && (
                      <div className="mt-4 rounded border border-danger/40 p-3">
                        <h4 className="mb-1 text-sm font-semibold text-danger">
                          {t('saasSetup.hotelReset.title')}
                        </h4>
                        <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                          {t('saasSetup.hotelReset.description')}
                        </p>
                        <ButtonLoading
                          onClick={() => openHotelReset(noKinds())}
                          buttonLoading={hotelResetLoading || hotelResetting}
                          label={t('saasSetup.hotelReset.button')}
                          className="whitespace-nowrap rounded bg-danger px-4 py-1.5 text-white hover:bg-danger/90"
                        />
                      </div>
                    )}

                  </>
                )}
              </div>

              {/* Kept within reach on the long steps, so Save needs no scrolling back. */}
              <div className="sticky bottom-0 z-20 mt-auto mb-2 rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]/95 px-3 py-2.5 shadow-lg backdrop-blur /95">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ButtonLoading
                      // One step back; from the first step there is nowhere back but the list (owner, 4 Dec 2026).
                      onClick={() => (currentStep === 0 ? navigate('/branch/branch-list') : goToPreviousStep())}
                      buttonLoading={false}
                      label="Back"
                      className="whitespace-nowrap text-center mr-0"
                      icon={<FiArrowLeft className="text-lg mr-2" />}
                    />
                    <ButtonLoading
                      onClick={() => {
                        if (padHeaderPreview.startsWith('blob:')) {
                          URL.revokeObjectURL(padHeaderPreview);
                        }
                        setFormData(initialBranch);
                        setPadHeaderFile(null);
                        setPadHeaderPreview('');
                        setCurrentStep(0);
                      }}
                      buttonLoading={buttonLoading}
                      label="Reset"
                      className="whitespace-nowrap rounded px-4 py-1.5"
                      icon={<FiRefreshCcw className="text-base mr-2" />}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ButtonLoading
                      onClick={goToPreviousStep}
                      buttonLoading={false}
                      disabled={currentStep === 0}
                      label="Previous"
                      className="whitespace-nowrap rounded px-4 py-1.5 disabled:cursor-not-allowed disabled:opacity-50"
                      icon={<FiArrowLeft className="text-base mr-2" />}
                    />
                    {currentStep < steps.length - 1 ? (
                      <ButtonLoading
                        onClick={goToNextStep}
                        buttonLoading={false}
                        label="Next"
                        variant="primary"
                        className="whitespace-nowrap rounded px-6 py-1.5"
                        icon={<FiArrowRight className="text-base mr-2" />}
                      />
                    ) : branchEditData.editData?.branch ? (
                      <ButtonLoading
                        onClick={handleBranchUpdate}
                        buttonLoading={buttonLoading}
                        label="Update"
                        variant="primary"
                        className="whitespace-nowrap rounded px-6 py-1.5"
                        icon={<FiSave className="text-base mr-2" />}
                      />
                    ) : (
                      <ButtonLoading
                        onClick={handleBranchSave}
                        buttonLoading={buttonLoading}
                        label="Save"
                        variant="primary"
                        className="whitespace-nowrap rounded px-6 py-1.5"
                        icon={<FiSave className="text-base mr-2" />}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Named plainly, because the figures cannot be recovered from here --
              they have to be typed in again. What is left alone is said too, so
              nobody expects the accounts to move. */}
          <ConfirmModal
            show={confirmClearOpening}
            title="Clear Opening Balances"
            message={
              <>
                Set every opening balance in this branch back to zero?
                <span className="mt-2 block text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">
                  Products and customers/suppliers both. The figures are not kept
                  anywhere else, so they will have to be entered again.
                </span>
                <span className="mt-2 block text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">
                  The journal and stock entries already posted are left as they
                  are.
                </span>
              </>
            }
            confirmLabel="Clear Opening"
            className="bg-danger hover:bg-danger/90"
            loading={clearingOpening}
            onCancel={() => setConfirmClearOpening(false)}
            onConfirm={handleClearOpening}
          />

          {/* Says plainly what survives: the vouchers are not erased, they stop
              counting. That is the difference between this and a deletion, and
              it is the thing somebody approving it needs to know. */}
          <ConfirmModal
            show={confirmClearTransactions}
            title="Clear Transactions"
            message={
              <>
                Withdraw every voucher in this branch from the books?
                <span className="mt-2 block text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">
                  Every voucher this branch holds is marked inactive at once, so
                  it stops showing in reports, ledgers and balances.
                </span>
                <span className="mt-2 block text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">
                  Nothing is deleted -- the entries stay on record -- but there
                  is no button here to bring them back.
                </span>
              </>
            }
            confirmLabel="Clear Transactions"
            className="bg-danger hover:bg-danger/90"
            loading={clearingTransactions}
            onCancel={() => setConfirmClearTransactions(false)}
            onConfirm={handleClearTransactions}
          />

          <ConfirmModal
            show={confirmPurgeHrm}
            title={t('saasSetup.purge.modalTitle')}
            message={
              <>
                {t('saasSetup.purge.modalMessage')}
                <input
                  className="mt-2 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 py-1 text-sm"
                  value={purgeHrmText}
                  onChange={(e) => setPurgeHrmText(e.target.value)}
                  placeholder="DELETE"
                  aria-label={t('saasSetup.purge.typeToConfirm')}
                />
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={purgeSetup}
                    onChange={(e) => setPurgeSetup(e.target.checked)}
                  />
                  {t('saasSetup.purge.optSetup')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={purgeEmployees}
                    onChange={(e) => setPurgeEmployees(e.target.checked)}
                  />
                  {t('saasSetup.purge.optEmployees')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={purgeSalary || purgeEmployees}
                    disabled={purgeEmployees}
                    onChange={(e) => setPurgeSalary(e.target.checked)}
                  />
                  {t('saasSetup.purge.optSalary')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={purgeBonus || purgeEmployees}
                    disabled={purgeEmployees}
                    onChange={(e) => setPurgeBonus(e.target.checked)}
                  />
                  {t('saasSetup.purge.optBonus')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={purgeAttendance || purgeEmployees}
                    disabled={purgeEmployees}
                    onChange={(e) => setPurgeAttendance(e.target.checked)}
                  />
                  {t('saasSetup.purge.optAttendance')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm font-semibold text-danger">
                  <input
                    type="checkbox"
                    checked={purgeAttendanceAll}
                    onChange={(e) => setPurgeAttendanceAll(e.target.checked)}
                  />
                  {t('saasSetup.purge.optAttendanceAll')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={purgeLoans || purgeEmployees}
                    disabled={purgeEmployees}
                    onChange={(e) => setPurgeLoans(e.target.checked)}
                  />
                  {t('saasSetup.purge.optLoans')}
                </label>
              </>
            }
            confirmLabel={t('saasSetup.purge.confirm')}
            className="bg-danger hover:bg-danger/90"
            loading={purgingHrm}
            disabled={purgeHrmText !== 'DELETE' || !(purgeSetup || purgeEmployees || purgeSalary || purgeBonus || purgeAttendance || purgeAttendanceAll || purgeLoans)}
            onCancel={() => {
              setConfirmPurgeHrm(false);
              setPurgeHrmText('');
              setPurgeEmployees(false);
              setPurgeSalary(false);
              setPurgeBonus(false);
              setPurgeSetup(true);
              setPurgeAttendance(false);
              setPurgeAttendanceAll(false);
              setPurgeLoans(false);
            }}
            onConfirm={handlePurgeHrmSetup}
          />

          <ConfirmModal
            show={confirmHotelReset}
            title={t('saasSetup.hotelReset.modalTitle')}
            message={
              <>
                {t('saasSetup.hotelReset.modalMessage')}
                {HOTEL_RESET_KINDS.map((kind) => {
                  // A receipt cannot outlive its booking: ticking bookings takes payments too.
                  const forced = kind === 'payments' && hotelResetKinds.bookings;
                  return (
                    <label key={kind} className="mt-2 flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={hotelResetKinds[kind] || forced}
                        disabled={forced || hotelResetLoading || hotelResetting}
                        onChange={(e) => toggleHotelResetKind(kind, e.target.checked)}
                      />
                      <span>{t(`saasSetup.hotelReset.opt.${kind}`)}</span>
                    </label>
                  );
                })}
                {hotelResetPreview && hotelResetAny && (
                  <ul className="mt-3 list-disc pl-5 text-sm">
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntBookings', { n: hotelResetPreview.bookings ?? 0 }), i18n.language)}</li>
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntPayments', { n: hotelResetPreview.payments ?? 0, rebooked: hotelResetPreview.payments_rebooked ?? 0 }), i18n.language)}</li>
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntVouchers', { n: hotelResetPreview.vouchers ?? 0, kept: hotelResetPreview.vouchers_kept ?? 0 }), i18n.language)}</li>
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntParties', { n: hotelResetPreview.parties ?? 0, kept: hotelResetPreview.parties_kept ?? 0 }), i18n.language)}</li>
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntProducts', { n: hotelResetPreview.products ?? 0, kept: hotelResetPreview.products_kept ?? 0 }), i18n.language)}</li>
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntOpenings', { n: hotelResetPreview.openings ?? 0 }), i18n.language)}</li>
                    <li>{toLocalDigits(t('saasSetup.hotelReset.cntHrm', { n: hotelResetPreview.employees ?? 0, rows: hotelResetPreview.hrm_rows ?? 0 }), i18n.language)}</li>
                    <li className="font-semibold">{toLocalDigits(t('saasSetup.hotelReset.cntTotal', { n: hotelResetPreview.total_rows ?? 0 }), i18n.language)}</li>
                  </ul>
                )}
                <span className="mt-2 block text-xs text-[rgb(var(--c-text-muted))]">
                  {t('saasSetup.hotelReset.keeps')}
                </span>
                <input
                  className="mt-2 w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-2 py-1 text-sm"
                  value={hotelResetText}
                  onChange={(e) => setHotelResetText(e.target.value)}
                  placeholder="DELETE"
                  aria-label={t('saasSetup.purge.typeToConfirm')}
                />
              </>
            }
            confirmLabel={t('saasSetup.purge.confirm')}
            className="bg-danger hover:bg-danger/90"
            loading={hotelResetting}
            disabled={hotelResetText !== 'DELETE' || !hotelResetAny || hotelResetLoading || !hotelResetPreview}
            onCancel={closeHotelReset}
            onConfirm={handleHotelReset}
          />
        </>
      </>
    </>
  );
};

export default AddBranch;

