import i18n from '../../../i18n';

export const orderType = [
  { id: 1, name: 'Purchase' },
  { id: 2, name: 'Sales' },
];
export const isPayable = [
  { id: "", name: 'Select Pay Type' },
  { id: 0, name: 'Not Payable' },
  { id: 1, name: 'Payable' },
];

export const employeeGroup = [

  { id: 1, name: 'Owners Group' },
  { id: 2, name: 'Engineers Group' },
  { id: 3, name: 'Officer Group' },
  { id: 4, name: 'Staff Group' },
  { id: 5, name: 'Labour Group' },
];

export const bankNames = [
  { id: 1, name: 'Jamuna Bank' },
  { id: 2, name: 'Al Arafa Islami Bank' },
];

export const branchHeading = [
  { id: 1, name: 'Branch Pad Heading' },
  { id: 2, name: 'Company Pad Heading' },
];

export const warrantyType = [
  { id: 0, name: 'Not Applicable' },
  { id: 1, name: 'Warranty' },
  { id: 2, name: 'Guarantee' },
  { id: 3, name: 'Custom' },
];



export const moneySpellFormat = [
  { id: 1, name: 'Taka ... Only' },
  { id: 2, name: '... Taka Only' },
  { id: 3, name: 'Only ... Taka' },
  { id: 4, name: 'Only Taka ...' },
];

/**
 * How the party ledger reads a bill that carries a discount.
 *
 * `''` is the first option and the default: the party's own line, net of the
 * discount, one line a voucher -- the report as it has always read. `'1'`
 * shows the bill at full value with the discount as a line of its own on the
 * other side. Both are the same money; only the telling differs.
 */
export const ledgerDiscountSplit = [
  { id: '', name: 'As it is now' },
  { id: 1, name: 'Bill whole + discount line' },
];

export const printPadHeading = [
  { id: 1, name: 'Branch Pad Heading' },
  { id: 2, name: 'Company Pad Heading' },
  { id: 3, name: 'Custom Image Pad' },
];

/**
 * Where the company logo sits on a pad head. The ids are the values the
 * pad_logo_position meta is read for; the margins beside them are in CSS px, the
 * same unit the pre-printed pad's blank space is measured in.
 */
export const padLogoPositions = [
  { id: 'right', name: 'Right Side' },
  { id: 'left', name: 'Left Side' },
  { id: 'top', name: 'Top (above the heading)' },
];

export const printerSettings = [
  { id: 1, name: 'Normal Printer' },
  { id: 2, name: 'POS Printer' },
];

/**
 * Whether a printed page draws its own letterhead or leaves the top of the
 * paper blank for stationery that already carries one. The ids are the values
 * the pad_print_mode meta is read for.
 */
export const padPrintModes = [
  { id: 'software', name: 'Software Generated Pad Head' },
  { id: 'preprinted', name: 'Pre-printed Pad (leave blank space)' },
];

/**
 * What the allotment letter's down payment rate is a share of. The ids are the
 * values the down_payment_base meta is read for in UnitSaleController.
 */
export const downPaymentBases = [
  { id: 'total', name: 'Total Property Value' },
  { id: 'net_payable', name: 'Net Payable Balance after Booking Money' },
];

export const status = [
  { id: "", name: 'Select Status' },
  { id: "0", name: 'Inactive' },
  { id: "1", name: 'Active' },
  { id: "2", name: 'Pending' },
  { id: "3", name: 'Deleted' },
];

export const businessTypes = [
  { id: 1, name: 'General Business' },
  { id: 2, name: 'LP Gas Business' },
  { id: 3, name: 'Manufacturing Business' },
  { id: 4, name: 'Computer and Accessories' },
  { id: 5, name: 'Tourism' },
  { id: 6, name: 'Commission Agent' },
  { id: 7, name: 'Construction' },
  { id: 8, name: 'Trading Business' },
  { id: 9, name: 'Real Estate' },
];

export const officeTypes = [
  { id: 1, name: 'Head Offices' },
  { id: 2, name: 'Project Office' },
  { id: 3, name: 'Sales Outlet' },
  { id: 4, name: 'Factory' },
  { id: 5, name: 'Branch Office' },
];
export const voucherTypes = [
  { id: 1, name: 'Cash Receipt' },
  { id: 2, name: 'Cash Payment' },
  { id: 3, name: 'Sales' },
  { id: 4, name: 'Purchase' },
  { id: 5, name: 'Journal Voucher' },
  { id: 6, name: 'Labour Invoice' },
  { id: 7, name: 'Issue Challan' },
  { id: 8, name: 'Receive Challan' },
  { id: 9, name: 'Credit Purchase' },
  { id: 10, name: 'Credit Sales' },
  { id: 11, name: 'Memo Voucher' },
  { id: 12, name: 'Purchase Return' },
  { id: 13, name: 'Sales Return' },
  { id: 14, name: 'Cylinder Transaction' },
  { id: 15, name: 'Product Transfer' },
  { id: 16, name: 'Rice Processing' },
  { id: 17, name: 'Serial Number' },
  { id: 18, name: 'Manpower' },
  { id: 19, name: 'Visa' },
  { id: 20, name: 'Realization' },
  { id: 21, name: 'Challan' },
  { id: 22, name: 'Realization Payment' },
  { id: 23, name: 'Requisition' },
];

export const ImageVoucherType = [
  { id: 1, name: 'Received Voucher' },
  { id: 2, name: 'Payment Voucher' },
  { id: 5, name: 'Journal Voucher' },
];
export const Attachment = [
  { id: 1, name: 'With Image' },
  { id: 2, name: 'No Image' },
];

// `name` is what the English screen shows; `name_local` is read by
// displayName() on a local-language screen, translated at run time. The ids
// (sent to the API) are unchanged.
// A getter on the row itself (not spread in, which would read it once).
const localName = <T extends object>(row: T, key: string) =>
  Object.defineProperty(row, 'name_local', {
    get: () => i18n.t(`adminUi.dataConstant.${key}`),
    enumerable: true,
  }) as T & { name_local: string };

export const InstallmentStatus = [
  localName({ id: 'overdue', name: 'Overdue' }, 'overdue'),
  localName({ id: 'pending', name: 'Pending' }, 'pending'),
  localName({ id: 'upcoming', name: 'Upcoming' }, 'upcoming'),
  localName({ id: 'partial', name: 'Partial' }, 'partial'),
];
export const ClientType = [
  localName({ id: '', name: 'Select Client Type' }, 'selectClientType'),
  localName({ id: 1, name: 'Customer' }, 'customer'),
  localName({ id: 2, name: 'Supplier' }, 'supplier'),
  localName({ id: 3, name: 'Supplier & Customer' }, 'supplierAndCustomer'),
  localName({ id: 4, name: 'Advance' }, 'advance'),
];



export const TrueFalse = [
  { id: 0, name: 'No' }, 
  { id: 1, name: 'Yes' },
];

export const relationType = [
  { id: 'father', name: 'Father' },
  { id: 'husband', name: 'Husband' },
  { id: 'other', name: 'Other' },
];

// Blank first, so a customer whose sex was never asked for stays that way.
export const sexType = [
  { id: '', name: 'Select Sex' },
  { id: 'male', name: 'Male' },
  { id: 'female', name: 'Female' },
  { id: 'other', name: 'Other' },
];
export const nomineeRelationType = [
  { id: 'father', name: 'Father' },
  { id: 'mother', name: 'Mother' },
  { id: 'husband', name: 'Husband' },
  { id: 'wife', name: 'Wife' },
  { id: 'brother', name: 'Brother' },
  { id: 'sister', name: 'Sister' },
  { id: 'grand mother', name: 'Grand Mother' },
  { id: 'grand father', name: 'Grand Father' },
  { id: 'other', name: 'Other' },
];