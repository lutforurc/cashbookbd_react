import routes from '../../services/appRoutes';
import {
  invoiceWorkflowFromRow,
  withInvoiceWorkflowQuery,
  type InvoiceWorkflow,
} from '../../modules/invoices/shared/invoiceWorkflow';

export interface VoucherEditTarget {
  route: string;
  label: string;
  prefix: string;
}

export interface VoucherAutoEditState {
  voucherAutoEdit: true;
  voucherAutoEditNo: string;
  voucherAutoEditPrefix: string;
  /**
   * Which invoice form wrote this voucher, when the row says. Sales Invoice and
   * Purchase Invoice each have two forms behind one route, and both print the
   * same prefix, so the number alone cannot reopen the right one from a report.
   */
  invoiceWorkflow?: InvoiceWorkflow;
  /**
   * The voucher's own id, when the row carries it. The Journal screen loads by
   * id: two vouchers can share a number, and a journal edit must land on the
   * one the row showed.
   */
  voucherAutoEditId?: number;
}

export interface CombinedVoucherOpenState {
  hasApprovedVoucher: boolean;
  editableVoucherNo: string;
}

const VOUCHER_EDIT_TARGETS: Record<string, VoucherEditTarget> = {
  '1': { route: routes.cash_received, label: 'Received Voucher', prefix: '1' },
  '2': { route: routes.cash_payment, label: 'Payment Voucher', prefix: '2' },
  '3': { route: routes.inv_sales, label: 'Sales Invoice', prefix: '3' },
  '4': { route: routes.inv_purchase, label: 'Purchase Invoice', prefix: '4' },
  '5': { route: routes.journal, label: 'Journal Voucher', prefix: '5' },
  // A purchase with nothing paid on it. It is booked as a journal and numbered
  // 9- rather than 4-, but it is entered and edited on the purchase screen like
  // any other purchase.
  '9': { route: routes.inv_purchase, label: 'Credit Purchase', prefix: '9' },
  // And its opposite number: a sale nobody has paid for, numbered 10- rather
  // than 3-, edited on the sales screen like any other sale.
  '10': { route: routes.inv_sales, label: 'Credit Sales', prefix: '10' },
  // The returns, numbered 12- and 13- -- see RETURN_VOUCHER_TYPE in the API's
  // ReturnTransaction. Both open on the branch's own return screen: a Tiles
  // branch is handed its own by the branch flag inside the general screen.
  '12': { route: routes.inv_purchase_return, label: 'Purchase Return', prefix: '12' },
  '13': { route: routes.inv_sales_return, label: 'Sales Return', prefix: '13' },
};

/**
 * Which purchase type the invoice was saved under, for the edit lookup.
 *
 * PurchaseEditRepository searches on transaction_type, and a credit purchase is
 * a journal (5) where a paid or part-paid purchase is a payment (2). The screen
 * remembers whichever type the operator last picked, so a 9- voucher opened
 * from a report would be searched as a cash purchase and found nowhere.
 */
export const getPurchaseTypeForVoucher = (
  vrNo: string | number | null | undefined,
  fallback: string,
): string => (getVoucherTypePrefix(vrNo) === '9' ? '5' : fallback);

/**
 * The same question on the selling side, for SalesEditRepository.
 *
 * A credit sale is a journal (5) where a sale received in whole or in part is a
 * receipt (1), and the screen remembers whichever type was last picked.
 */
export const getSalesTypeForVoucher = (
  vrNo: string | number | null | undefined,
  fallback: string,
): string => (getVoucherTypePrefix(vrNo) === '10' ? '5' : fallback);

/**
 * The same two vouchers, opened on the bank screens instead.
 *
 * ⚠️ THE NUMBER CANNOT SAY WHICH PAIR TO USE. Its prefix is the acc_vr_type row
 * -- 1 "Cash Receipt", 2 "Cash Payment" -- so it says received or paid and
 * nothing about cash or bank: money banked on the Bank Received screen is
 * numbered 1-... exactly as a cash receipt is. The caller has to know, and on
 * the Bank Book the server says so per row (`is_bank_voucher`).
 *
 * Sending a bank voucher to the cash screen was not merely inconvenient: the
 * cash screen would save it back with its money leg moved from the bank to
 * Cash.
 */
const BANK_VOUCHER_EDIT_TARGETS: Record<string, VoucherEditTarget> = {
  '1': { route: routes.bank_receive, label: 'Bank Received Voucher', prefix: '1' },
  '2': { route: routes.bank_payment, label: 'Bank Payment Voucher', prefix: '2' },
};

export const getVoucherTypePrefix = (
  vrNo: string | number | null | undefined,
): string => {
  const normalizedVoucherNo = String(vrNo ?? '').trim();
  if (!normalizedVoucherNo) {
    return '';
  }

  return normalizedVoucherNo.split('-')[0]?.trim() || '';
};

/**
 * The voucher a report row's Edit button should open.
 *
 * Not always the row's own. A tiles-and-sanitary receipt collects the money and
 * a second voucher -- a 5- journal -- writes off the discount it allowed; the
 * two are one event, and the Ledger lists the journal's own party line. Left to
 * the prefix, Edit there opened the journal screen, where half of an event can
 * be changed without the other. The server names the receipt on such a row
 * (`edit_vr_no`), so the desk lands on the screen that owns the pair.
 *
 * Absent -- every other voucher, and an older server -- the row edits itself.
 */
export const getEditableVoucherNo = (row: any): string =>
  String(row?.edit_vr_no || '').trim() || String(row?.vr_no || '').trim();

export const getVoucherEditTarget = (
  vrNo: string | number | null | undefined,
  options?: { bank?: boolean },
): VoucherEditTarget | null => {
  const prefix = getVoucherTypePrefix(vrNo);

  // Invoices and journals have one screen each, so the bank list only holds the
  // two that come in a pair -- and a prefix missing from it falls through to
  // the ordinary target rather than to nothing.
  if (options?.bank) {
    return BANK_VOUCHER_EDIT_TARGETS[prefix] || VOUCHER_EDIT_TARGETS[prefix] || null;
  }

  return VOUCHER_EDIT_TARGETS[prefix] || null;
};

/**
 * Screens a voucher is edited on that its NUMBER cannot name.
 *
 * An Employee Loan is a "2-" payment voucher like any other, so the prefix
 * sent it to Cash Payment. The report says which screen wrote it, as
 * `edit_screen` on the row, and that wins over the prefix.
 */
const EDIT_SCREEN_TARGETS: Record<string, VoucherEditTarget> = {
  employee_loan: { route: routes.employee_loan, label: 'Employee Loan', prefix: '2' },
};

/**
 * The Production screens, for a voucher one of them wrote.
 *
 * A Production Sales, Production Purchase or Production Sales Return is
 * numbered as the old forms number theirs (3-/10-, 4-/9-, 13-), so the prefix
 * would open the old screen -- which the server will not let rebuild it. The
 * row says which form wrote it (`invoice_workflow: 'production'`), and that
 * wins over the prefix.
 */
const PRODUCTION_EDIT_TARGETS: Record<string, VoucherEditTarget> = {
  '3': { route: routes.production_sales, label: 'Production Sales', prefix: '3' },
  '10': { route: routes.production_sales, label: 'Production Sales', prefix: '10' },
  '4': { route: routes.production_purchase, label: 'Production Purchase', prefix: '4' },
  '9': { route: routes.production_purchase, label: 'Production Purchase', prefix: '9' },
  '13': { route: routes.production_sales_return, label: 'Production Sales Return', prefix: '13' },
};

const productionEditTarget = (row: any): VoucherEditTarget | null =>
  row?.invoice_workflow === 'production'
    ? PRODUCTION_EDIT_TARGETS[getVoucherTypePrefix(getEditableVoucherNo(row))] || null
    : null;

/**
 * An LPG voucher (`invoice_workflow: 'lpg'`) shares the sales, purchase, cash and
 * Product Out numbers, and only the LPG screens can rebuild it. Edit opens the
 * LPG Voucher List searched for that number (it reads voucherAutoEditNo).
 */
const lpgEditTarget = (row: any): VoucherEditTarget | null =>
  row?.invoice_workflow === 'lpg'
    ? { route: routes.lpg_vouchers, label: 'LPG Voucher', prefix: getVoucherTypePrefix(getEditableVoucherNo(row)) }
    : null;

/** Where a report row's voucher is edited: its own screen first, then the prefix. */
export const getVoucherEditTargetForRow = (
  row: any,
  options?: { bank?: boolean },
): VoucherEditTarget | null =>
  EDIT_SCREEN_TARGETS[String(row?.edit_screen ?? '')] ||
  productionEditTarget(row) ||
  lpgEditTarget(row) ||
  getVoucherEditTarget(getEditableVoucherNo(row), options);

/** The auto-edit state for a report row, opened on the screen above. */
export const buildVoucherAutoEditStateForRow = (
  row: any,
  options?: { bank?: boolean },
): VoucherAutoEditState | null => {
  const voucherNo = getEditableVoucherNo(row);
  const target = getVoucherEditTargetForRow(row, options);
  const invoiceWorkflow = invoiceWorkflowFromRow(row);

  if (!voucherNo || !target) {
    return null;
  }

  return {
    voucherAutoEdit: true,
    voucherAutoEditNo: voucherNo,
    voucherAutoEditPrefix: target.prefix,
    ...(invoiceWorkflow ? { invoiceWorkflow } : {}),
    ...(Number(row?.mtm_id ?? row?.mtmid ?? row?.mtmId ?? row?.mid ?? 0) > 0
      ? { voucherAutoEditId: Number(row?.mtm_id ?? row?.mtmid ?? row?.mtmId ?? row?.mid) }
      : {}),
  };
};

/**
 * The route an Edit button should open for a row.
 *
 * For an invoice, the workflow the row carries rides in the query string, so
 * the one Sales/Purchase entry can mount the form that actually wrote it. A row
 * with no workflow -- every invoice older than the column -- keeps the plain
 * route and the screens' existing fallback.
 */
export const getVoucherEditRouteForRow = (
  row: any,
  target: VoucherEditTarget,
): string =>
  withInvoiceWorkflowQuery(target.route, invoiceWorkflowFromRow(row));

export const buildVoucherAutoEditState = (
  vrNo: string | number | null | undefined,
  options?: { bank?: boolean },
): VoucherAutoEditState | null => {
  const normalizedVoucherNo = String(vrNo ?? '').trim();
  const target = getVoucherEditTarget(normalizedVoucherNo, options);

  if (!normalizedVoucherNo || !target) {
    return null;
  }

  return {
    voucherAutoEdit: true,
    voucherAutoEditNo: normalizedVoucherNo,
    voucherAutoEditPrefix: target.prefix,
  };
};

const isApprovedValue = (value: any): boolean => {
  if (typeof value === 'boolean') return value;
  const normalized = String(value ?? '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'approved'].includes(normalized);
};

const getFirstTextValue = (source: any, keys: string[]): string => {
  if (!source || typeof source !== 'object') return '';

  for (const key of keys) {
    const value = source[key];
    const normalized = String(value ?? '').trim();
    if (normalized) return normalized;
  }

  return '';
};

const getFirstApprovedValue = (source: any, keys: string[]): boolean =>
  keys.some((key) => isApprovedValue(source?.[key]));

export const getCombinedVoucherOpenState = (source: any): CombinedVoucherOpenState => {
  if (!source || typeof source !== 'object') {
    return { hasApprovedVoucher: false, editableVoucherNo: '' };
  }

  const currentVoucherNo = getFirstTextValue(source, ['vr_no', 'voucher_no']);
  const currentPrefix = getVoucherTypePrefix(currentVoucherNo);
  const currentApproved = isApprovedValue(source.is_approved);

  const purchaseVoucherNo =
    getFirstTextValue(source, [
      'purchase_vr_no',
      'purchaseVrNo',
      'purchase_voucher_no',
      'purchaseVoucherNo',
      'purchase_voucher',
      'purchaseVoucher',
    ]) || (currentPrefix === '4' ? currentVoucherNo : '');
  const salesVoucherNo =
    getFirstTextValue(source, [
      'sales_vr_no',
      'salesVrNo',
      'sales_voucher_no',
      'salesVoucherNo',
      'sales_voucher',
      'salesVoucher',
    ]) || (currentPrefix === '3' ? currentVoucherNo : '');

  const purchaseApproved =
    getFirstApprovedValue(source, [
      'purchase_is_approved',
      'purchaseIsApproved',
      'is_purchase_approved',
      'purchase_approved',
      'purchaseApproved',
      'purchase_voucher_is_approved',
    ]) || (currentPrefix === '4' && currentApproved);
  const salesApproved =
    getFirstApprovedValue(source, [
      'sales_is_approved',
      'salesIsApproved',
      'is_sales_approved',
      'sales_approved',
      'salesApproved',
      'sales_voucher_is_approved',
    ]) || (currentPrefix === '3' && currentApproved);

  if (!purchaseApproved && !salesApproved) {
    return { hasApprovedVoucher: false, editableVoucherNo: '' };
  }

  if (purchaseApproved && !salesApproved && salesVoucherNo) {
    return { hasApprovedVoucher: true, editableVoucherNo: salesVoucherNo };
  }

  if (salesApproved && !purchaseApproved && purchaseVoucherNo) {
    return { hasApprovedVoucher: true, editableVoucherNo: purchaseVoucherNo };
  }

  return { hasApprovedVoucher: true, editableVoucherNo: '' };
};

export const getVoucherAutoEditNoFromState = (state: any): string => {
  if (!state || typeof state !== 'object') {
    return '';
  }

  if (!state.voucherAutoEdit || !state.voucherAutoEditNo) {
    return '';
  }

  return String(state.voucherAutoEditNo).trim();
};
