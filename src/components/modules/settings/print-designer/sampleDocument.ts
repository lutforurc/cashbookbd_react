import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { quotationReportSample } from '../../../utils/print-designer/papers/quotationReportPapers';
import { IMPORT_LANDED_COST_SAMPLE } from '../../../utils/print-designer/papers/importLandedCostPaper';
import { importReportSample } from '../../../utils/print-designer/papers/importReportPapers';
import { CASH_RECEIVED_SAMPLE } from '../../../utils/print-designer/papers/cashReceivedPaper';
import { isLpgDocType, lpgSample } from '../../../utils/print-designer/papers/lpgPapers';
import { halkhataSample, isHalkhataDocType } from '../../../utils/print-designer/papers/halkhataPapers';
import { isZakatDocType, zakatSample } from '../../../utils/print-designer/papers/zakatPaper';
import { isProductReportDocType, productReportSample } from '../../../utils/print-designer/papers/productReportPapers';
import { DELIVERY_REPORT_SAMPLE } from '../../../utils/print-designer/papers/deliveryReportPapers';
import { CUSTOMER_LIST_SAMPLE } from '../../../utils/print-designer/papers/customerListPapers';
import { ORDER_LIST_SAMPLE } from '../../../utils/print-designer/papers/orderListPapers';
import { BUSINESS_SUMMARY_SAMPLE } from '../../../utils/print-designer/papers/businessSummaryPapers';
import { MONTHLY_STATEMENT_SAMPLE } from '../../../utils/print-designer/papers/monthlyStatementPapers';
import { EXPENSE_REPORT_SAMPLE } from '../../../utils/print-designer/papers/expenseReportPapers';
import { PRODUCT_PROFIT_LOSS_SAMPLE } from '../../../utils/print-designer/papers/productProfitLossPapers';
import { PRODUCT_PROFIT_SUMMARY_SAMPLE } from '../../../utils/print-designer/papers/productProfitSummaryPapers';
import { INVOICE_WISE_PROFIT_SAMPLE } from '../../../utils/print-designer/papers/invoiceWiseProfitPapers';
import { TRIAL_BALANCE_SAMPLE } from '../../../utils/print-designer/papers/trialBalancePapers';
import { PROFIT_LOSS_SAMPLE } from '../../../utils/print-designer/papers/profitLossPapers';
import { BALANCE_SHEET_SAMPLE } from '../../../utils/print-designer/papers/balanceSheetPapers';
import { CASH_FLOW_STATEMENT_SAMPLE } from '../../../utils/print-designer/papers/cashFlowStatementPapers';
import { BANK_INFORMATION_SAMPLE } from '../../../utils/print-designer/papers/bankInformationPapers';
import { DATE_WISE_TOTAL_SAMPLE } from '../../../utils/print-designer/papers/dateWiseTotalPapers';
import { VOUCHER_REGISTER_SAMPLE } from '../../../utils/print-designer/papers/voucherRegisterPapers';
import { GENERAL_LEDGER_SAMPLE } from '../../../utils/print-designer/papers/generalLedgerPapers';
import { GROUP_REPORT_SAMPLE } from '../../../utils/print-designer/papers/groupReportPapers';
import { CUSTOMER_SALES_SAMPLE } from '../../../utils/print-designer/papers/customerSalesPapers';
import { SALES_SUMMARY_SAMPLE } from '../../../utils/print-designer/papers/salesSummaryPapers';
import { SALES_REFERRER_SAMPLE } from '../../../utils/print-designer/papers/salesReferrerPapers';
import { RETURN_LEDGER_SAMPLE } from '../../../utils/print-designer/papers/returnLedgerPapers';
import { TILES_PURCHASE_SAMPLE } from '../../../utils/print-designer/papers/tilesPurchasePapers';
import { cashBankSample } from '../../../utils/print-designer/papers/cashBankPapers';
import { projectReportSample } from '../../../utils/print-designer/papers/projectReportPapers';
import { branchSomitySample } from '../../../utils/print-designer/papers/branchSomityPapers';
import { DELIVERY_HISTORY_SAMPLE } from '../../../utils/print-designer/papers/deliveryHistoryPapers';
import { PENDING_DELIVERIES_SAMPLE } from '../../../utils/print-designer/papers/pendingDeliveriesPapers';
import { PRODUCTION_REGISTER_SAMPLE } from '../../../utils/print-designer/papers/productionRegisterPapers';
import { BATCH_COSTING_SAMPLE } from '../../../utils/print-designer/papers/batchCostingPapers';
import {
  MATERIAL_ISSUE_PRODUCT_WISE_SAMPLE,
  MATERIAL_ISSUE_SAMPLE,
  MATERIAL_ISSUE_SUMMARY_SAMPLE,
} from '../../../utils/print-designer/papers/materialIssuePapers';
import {
  ATTENDANCE_SAMPLE,
  ATT_MONTHLY_SAMPLE,
  DEPT_SALARY_SAMPLE,
  EMPLOYEE_LIST_SAMPLE,
  FESTIVAL_BONUS_SAMPLE,
  LOAN_LEDGER_SAMPLE,
} from '../../../utils/print-designer/papers/hrmsPapers';
import { WAGE_SHEET_SAMPLE, WAGE_SUMMARY_SAMPLE } from '../../../utils/print-designer/papers/wageSheetPapers';
import {
  BUYER_DUES_SAMPLE,
  INSTALLMENT_STATEMENT_SAMPLE,
  SOLD_UNIT_SAMPLE,
  UNIT_FITTINGS_SAMPLE,
  UNIT_HANDOVER_SAMPLE,
} from '../../../utils/print-designer/papers/realEstatePapers';
import {
  DUE_INSTALLMENT_SAMPLE,
  LOW_STOCK_SAMPLE,
  PRODUCT_LIST_SAMPLE,
  PRODUCT_TRACKING_SAMPLE,
  STOCK_ALERT_SAMPLE,
} from '../../../utils/print-designer/papers/inventoryPapers';
import {
  APPROVAL_AUDIT_SAMPLE,
  BANK_RECON_SAMPLE,
  COLLECTION_SHEET_SAMPLE,
  EMPLOYEE_COLLECTION_SAMPLE,
  PL_DATE_WISE_SAMPLE,
} from '../../../utils/print-designer/papers/accountsPapers';
import { BRANCH_CHALLAN_SAMPLE } from '../../../utils/print-designer/papers/branchChallanPaper';

/**
 * A challan that never happened, for the designer's preview.
 *
 * Every field the catalogue offers is filled, and none of them are blank: a
 * preview whose sample had holes in it would show a tenant a paper with gaps
 * where their real challans print values, and they would design around the
 * gaps. Real names are avoided for the same reason a test invoice should not
 * carry a real customer's -- somebody eventually prints the preview.
 */
export const SAMPLE_DOCUMENT: DocumentData = {
  basic: {
    party_name: 'Sample Traders Ltd.',
    party_name_local: 'স্যাম্পল ট্রেডার্স লিমিটেড',
    bangla_name: 'স্যাম্পল ট্রেডার্স লিমিটেড',
    idfr_code: 'C-0142',
    manual_address: '12 Station Road, Sample Bazar, Dhaka',
    areas: 'Sample Bazar',
    area_bangla: 'স্যাম্পল বাজার',
    somity_id: '104',
    mobile: '01700000000',
    vr_no: '3-260800142',
    vr_date: dayjs().format('YYYY-MM-DD'),
    order_no: 'PO-1100025951',
    // The source invoice's handwritten memo pair, carried onto the challan.
    // Filled here so a tenant who drags them onto the paper sees a value in the
    // preview rather than a blank they would design around.
    manual_voucher_no: 'MV-2609-0114',
    manual_voucher_date: '2026-09-11',
    // The handwritten paper challan's pair, so the compact "Challan no & Date"
    // field shows a value in the preview too.
    manual_challan_no: 'CH-M-9087',
    manual_challan_date: '2026-09-11',
    created_by: 'Sample User',
    notes: 'Handle with care.',
    vehicle_no: 'DHAKA METRO TA-11-2233',
    driver_name: 'Sample Driver',
    driver_mobile: '01800000000',
  },
  products: [
    {
      id: 1,
      product_name: 'Deshi Atta 50 Kg',
      product_name_local: 'দেশি আটা ৫০ কেজি',
      category: 'Flour',
      description: 'Premium grade',
      qty: 320,
      unit: 'Bag',
      bag: 320,
      price: 2450,
      serial_no: '',
      warranty_days: 0,
      measurement_qty: 214.4,
      measurement_unit: 'Sqft',
      packaging_text: '6 Box 20 Kg',
    },
    {
      id: 2,
      product_name: 'Maida 50 Kg',
      product_name_local: 'ময়দা ৫০ কেজি',
      category: 'Flour',
      description: 'Fine milled',
      qty: 120,
      unit: 'Bag',
      bag: 120,
      price: 2680,
      serial_no: '',
      warranty_days: 0,
    },
    {
      id: 3,
      product_name: 'Soyabean Oil 5 Ltr',
      product_name_local: 'সয়াবিন তেল ৫ লিটার',
      category: 'Edible Oil',
      description: 'Refined',
      qty: 40,
      unit: 'Carton',
      bag: 0,
      price: 940,
      serial_no: 'SN-8842',
      warranty_days: 180,
    },
  ],
};

/**
 * A sales order that never happened, for the same preview.
 *
 * Its rows are deliveries rather than products, so `qty`, `price` and `amount`
 * mean what one lorry-load carried, cost and came to. `due` is running, exactly
 * as the real payload builds it -- what is still owed after this delivery and
 * every one above it -- because a sample with a per-row due would let somebody
 * design a column that reads quite differently once real figures arrive.
 */
export const SAMPLE_ORDER_DOCUMENT: DocumentData = {
  basic: {
    // The wording the tokens stand in for. A sales order here because that is
    // what the sample is; a purchase order prints Purchase, Supplier Name and
    // Payment through the same three headings. Without them the preview would
    // show a heading with its token silently taken out -- "Details" over a
    // nameless party -- and a tenant would think the layout was broken.
    order_type_label: 'Sales',
    party_label: 'Customer Name',
    received_label: 'Received',
    order_for: 'Sample Poultry Group',
    order_for_local: 'স্যাম্পল পোল্ট্রি গ্রুপ',
    address: 'Sample House, Mohakhali CA, Dhaka',
    mobile: '01700000000',
    order_number: 'ORD-001/PO-72',
    order_date: dayjs().format(appDayjsFormat()),
    duration: `${dayjs().subtract(1, 'day').format(appDayjsFormat())} to ${dayjs().format(appDayjsFormat())}`,
    delivery_location: 'Sample Poultry Division, Baniarchala',
    transaction_account: 'City Bank - CD-1102',
    product_name: 'DORB',
    product_name_local: 'ডিওআরবি',
    order_rate: 26,
    total_order: 100000,
    order_amount: 2600000,
    unit: 'Kg',
    last_delivery_date: dayjs().format(appDayjsFormat()),
    contract_order_qty: 100000,
    trx_quantity: 95685,
    notes: '',
    created_by: 'Sample User',
  },
  products: [
    { id: 1, vr_no: '3-260800151', date: '19/08/2026', vehicle_no: 'DMT 17-0523', item_count: 1, qty: 15803, unit: 'Kg', price: 26, amount: 410878, received: 14500, due: 396378 },
    { id: 2, vr_no: '3-260800152', date: '19/08/2026', vehicle_no: 'DMT 16-3336', item_count: 1, qty: 16135, unit: 'Kg', price: 26, amount: 419510, received: 11400, due: 804488 },
    { id: 3, vr_no: '3-260800153', date: '19/08/2026', vehicle_no: 'DMT 15-2028', item_count: 1, qty: 15673, unit: 'Kg', price: 26, amount: 407498, received: 15100, due: 1196886 },
    { id: 4, vr_no: '3-260800154', date: '19/08/2026', vehicle_no: 'DMT 24-7837', item_count: 1, qty: 16313, unit: 'Kg', price: 26, amount: 424138, received: 15500, due: 1605524 },
    { id: 5, vr_no: '3-260800155', date: '20/08/2026', vehicle_no: 'BGT 11-1323', item_count: 1, qty: 15828, unit: 'Kg', price: 26, amount: 411528, received: 15000, due: 2002052 },
    { id: 6, vr_no: '3-260800156', date: '20/08/2026', vehicle_no: 'DMT 12-9860', item_count: 1, qty: 15933, unit: 'Kg', price: 26, amount: 414330, received: 14500, due: 2401882 },
  ],
  // For the Order Items band -- a several-product order's lines with what has
  // been delivered of each. Real arithmetic: remaining = ordered - delivered,
  // amount = ordered x rate. The second line is over-delivered on purpose, so
  // the preview shows the bold asterisk and its note.
  order_items: [
    { product_name: 'Marco Polo 8*12 (SP393LG)', unit: 'Pcs', ordered: 76, delivered: 76, remaining: 0, rate: 26, amount: 1976 },
    { product_name: 'Akij 8*12 (RP-627LBE)', unit: 'Pcs', ordered: 60, delivered: 64, remaining: 0, rate: 26, amount: 1560 },
    { product_name: 'Akij 16*16 (4TG-01)', unit: 'Pcs', ordered: 310, delivered: 200, remaining: 110, rate: 128, amount: 39680 },
  ],
};

/**
 * A hotel bill that never happened.
 *
 * ⚠️ THE ARITHMETIC IS REAL, and it has to be. A tenant lays out a bill by
 * reading this preview, and a sample whose lines did not add to its own total
 * would teach them the totals band is decorative. Two rooms for two nights at
 * 4,200, one laundry charge, 10% service charge and 15% VAT ON THE BASE PLUS
 * THE SERVICE CHARGE (§6.3):
 *
 *   base    16,800 + 349.50   = 17,149.50
 *   service 4 x 420           =  1,680.00
 *   VAT     4 x 693           =  2,772.00
 *   exact                     = 21,601.50
 *   rounded once on the total = 21,602.00, so 0.50 of rounding
 *
 * The half-taka is deliberate: with a round figure the Rounding line would
 * never appear in the preview, and a tenant would not know it exists until a
 * real bill printed one.
 */
export const HOTEL_BILL_SAMPLE: DocumentData = {
  basic: {
    guest_name: 'Sample Guest',
    guest_mobile: '01700000000',
    guest_nid: '1990123456789',
    guest_address: '12 Station Road, Sample Bazar, Dhaka',
    guest_count: 3,
    booker_name: 'Sample Traders Ltd.',
    booker_mobile: '01800000000',
    billed_to: 'Sample Traders Ltd.',

    booking_no: 'BK-2026-00142',
    booking_date: dayjs().format('YYYY-MM-DD'),
    booking_type: 'Corporate',
    booking_status: 'checked out',
    check_in_date: dayjs().subtract(2, 'day').format('YYYY-MM-DD'),
    check_out_date: dayjs().format('YYYY-MM-DD'),
    nights: 2,
    room_list: 'ANX / 201, ANX / 202',
    room_count: 2,
    stated_adults: 3,
    stated_children: 1,

    notes: 'Late check-out allowed.',
    voucher_no: '5-2608 00007',

    bill_base: 17149.5,
    bill_service_charge: 1680,
    bill_vat: 2772,
    bill_gross: 21601.5,
    bill_rounding: 0.5,
    bill_rounded: 21602,
    bill_paid: 10000,
    bill_written_off: 0,
    bill_due: 11602,
    line_count: 5,
  },
  products: [
    {
      description: 'ANX / 201 — night 1',
      charge_type: 'room rent',
      stay_date: dayjs().subtract(2, 'day').format('YYYY-MM-DD'),
      room: 'ANX / 201',
      room_facilities: 'Air conditioning, Wi-Fi, Balcony',
      room_description: 'Corner room, lake side.',
      quantity: 1,
      unit_rate: 4200,
      base_amount: 4200,
      service_charge_rate: 10,
      service_charge_amount: 420,
      vat_rate: 15,
      vat_amount: 693,
      line_total: 5313,
    },
    {
      description: 'ANX / 201 — night 2',
      charge_type: 'room rent',
      stay_date: dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
      room: 'ANX / 201',
      room_facilities: 'Air conditioning, Wi-Fi, Balcony',
      room_description: 'Corner room, lake side.',
      quantity: 1,
      unit_rate: 4200,
      base_amount: 4200,
      service_charge_rate: 10,
      service_charge_amount: 420,
      vat_rate: 15,
      vat_amount: 693,
      line_total: 5313,
    },
    {
      description: 'ANX / 202 — night 1',
      charge_type: 'room rent',
      stay_date: dayjs().subtract(2, 'day').format('YYYY-MM-DD'),
      room: 'ANX / 202',
      room_facilities: 'Air conditioning, Wi-Fi',
      room_description: 'Twin beds, garden side.',
      quantity: 1,
      unit_rate: 4200,
      base_amount: 4200,
      service_charge_rate: 10,
      service_charge_amount: 420,
      vat_rate: 15,
      vat_amount: 693,
      line_total: 5313,
    },
    {
      description: 'ANX / 202 — night 2',
      charge_type: 'room rent',
      stay_date: dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
      room: 'ANX / 202',
      room_facilities: 'Air conditioning, Wi-Fi',
      room_description: 'Twin beds, garden side.',
      quantity: 1,
      unit_rate: 4200,
      base_amount: 4200,
      service_charge_rate: 10,
      service_charge_amount: 420,
      vat_rate: 15,
      vat_amount: 693,
      line_total: 5313,
    },
    {
      description: 'Laundry, 3 pieces',
      charge_type: 'laundry',
      stay_date: dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
      // ⚠️ A charge with no room has none of the room's facts either. Filling
      // them in here would teach the designer that the columns are always
      // populated, and the first real bill with a laundry line would print two
      // blank cells nobody had planned for.
      room: null,
      room_facilities: null,
      room_description: null,
      quantity: 3,
      unit_rate: 116.5,
      base_amount: 349.5,
      service_charge_rate: 0,
      service_charge_amount: 0,
      vat_rate: 0,
      vat_amount: 0,
      line_total: 349.5,
    },
  ],
};

/**
 * A money receipt that never happened.
 *
 * ⚠️ NO TAX FIGURE, and `products` is empty. Both are the point rather than an
 * omission: a receipt is proof that money arrived, and one carrying a VAT line
 * becomes a VAT invoice for a stay that has not happened (OPEN-12, settled
 * 2026-08-26). The receipt's field catalogue offers neither, so a tenant
 * cannot put them back in the designer.
 */
export const HOTEL_RECEIPT_SAMPLE: DocumentData = {
  basic: {
    guest_name: 'Sample Guest',
    guest_mobile: '01700000000',
    booker_name: 'Sample Traders Ltd.',

    booking_no: 'BK-2026-00142',
    check_in_date: dayjs().format('YYYY-MM-DD'),
    check_out_date: dayjs().add(2, 'day').format('YYYY-MM-DD'),
    nights: 2,
    room_list: 'ANX / 201, ANX / 202',
    room_count: 2,

    payment_no: 'RC-2026-0042',
    payment_date: dayjs().format('YYYY-MM-DD'),
    purpose: 'Advance',
    method: 'Cash',
    reference: '',
    payment_notes: '',
    receipt_amount: 10000,
    receipt_kind: 'Received',
    advance_held: 10000,
    voucher_no: '1-2608 00019',
  },
  products: [],
};

/**
 * A sale that never happened, matching the screenshot this feature was built
 * from: two products (one with a warranty, one a flat service charge with
 * none), an installment plan, and every optional total at a real value where
 * non-zero -- the TDS charged and visible, the other two extra-charge lines
 * deliberately left at zero to prove they hide when there's nothing to show.
 */
export const SALES_INVOICE_SAMPLE: DocumentData = {
  basic: {
    party_name: 'MD. Sample Islam',
    party_name_local: 'মোঃ স্যাম্পল ইসলাম',
    mobile: '01700000000',
    manual_address: 'Sample Bazar, Sample Sadar, Sample District',
    notes: 'Sales By Installments.',
    vr_no: '3-260900038',
    vr_date: dayjs().format('YYYY-MM-DD'),
    // The two handwritten pairs the compact fields combine -- filled so the
    // preview shows "Memo no & Date" and "Challan no & Date" with values.
    manual_voucher_no: 'MV-2609-0114',
    manual_voucher_date: '2026-09-11',
    manual_challan_no: 'CH-M-9087',
    manual_challan_date: '2026-09-11',
    grand_total: 32520,
    tds_name: 'Installment Charge',
    tds_amount: 3600,
    service_charge_name: '',
    service_charge_amount: 0,
    carrying_outward_name: '',
    carrying_outward_amount: 0,
    discount_amount: 0,
    net_amount: 36120,
    received_amount: 7000,
    due_amount: 29120,
    // A party that already owed 5,000 before this bill, so the designer's
    // preview shows both lines and the rule between them. The real figure
    // comes from the server (see previousDueOf); this is the sample's own.
    previous_due: 5000,
    final_due: 34120,
    // 36,120 net + the 5,000 owed before this bill. Kept as the sum rather than
    // a fourth literal, so the sample cannot come to disagree with the paper.
    net_plus_previous: 41120,
    amount_words: 'Thirty Six Thousand One Hundred And Twenty Taka Only',
    printed_by: 'Sample User',
  },
  products: [
    {
      sl: 1,
      product_name: 'Xiaomi Redmi Note 15 6/128GB Variant',
      product_name_local: 'জিয়াওমি রেডমি নোট ১৫ ৬/১২৮জিবি',
      brand: 'Xiaomi',
      category: 'Mobile',
      group: 'Smartphone',
      code: 'XM-1506',
      description: '6 GB RAM, 128 GB storage',
      qty: 1,
      unit: 'pc',
      price: 28000,
      amount: 28000,
      serial_no: '862795086755008',
      warranty: '365 day',
      measurement_qty: 0.67,
      measurement_unit: 'Sqft',
      packaging_text: '',
    },
    {
      sl: 2,
      product_name: 'Sample Mobile Shop Service Charge (Stamp with Locker)',
      product_name_local: 'স্যাম্পল মোবাইল সার্ভিস চার্জ',
      brand: '',
      category: 'Service',
      group: '',
      code: '',
      description: '',
      qty: 1,
      unit: 'pc',
      price: 4520,
      amount: 4520,
      serial_no: '',
      warranty: '',
    },
  ],
  installments: [
    { due_date: dayjs().add(1, 'month').format('YYYY-MM-DD'), amount: 4860 },
    { due_date: dayjs().add(2, 'month').format('YYYY-MM-DD'), amount: 4860 },
    { due_date: dayjs().add(3, 'month').format('YYYY-MM-DD'), amount: 4860 },
    { due_date: dayjs().add(4, 'month').format('YYYY-MM-DD'), amount: 4860 },
    { due_date: dayjs().add(5, 'month').format('YYYY-MM-DD'), amount: 4860 },
    { due_date: dayjs().add(6, 'month').format('YYYY-MM-DD'), amount: 4820 },
  ],
};

/**
 * A purchase that never happened, for the same preview -- one product with a
 * warranty, one without, and a non-zero discount so that line's hide-when-zero
 * behavior can be seen NOT hiding here (compare against a real invoice with
 * no discount, where it correctly disappears).
 */
export const PURCHASE_INVOICE_SAMPLE: DocumentData = {
  basic: {
    party_name: 'Sample Wholesale Traders',
    party_name_local: 'স্যাম্পল হোলসেল ট্রেডার্স',
    mobile: '01700000000',
    manual_address: 'Sample Bazar, Sample Sadar',
    notes: 'Purchased against PO-1100025951.',
    vr_no: '4-260900021',
    vr_date: dayjs().format('YYYY-MM-DD'),
    // As on the sales sample: the supplier's own khata number and the challan
    // the goods came in under, so the compact fields preview with values.
    manual_voucher_no: 'PV-2609-0011',
    manual_voucher_date: '2026-09-12',
    manual_challan_no: 'CH-P-4471',
    manual_challan_date: '2026-09-12',
    total_amount: 84000,
    // The three charges a tiles purchase bill can carry, with the account names
    // a branch would give them -- the labels on the paper read these.
    tds_name: 'TDS / VAT',
    tds_amount: 1100,
    service_charge_name: 'Service Charge',
    service_charge_amount: 500,
    carrying_inward_name: 'Carrying Inward',
    carrying_inward_amount: 300,
    discount_amount: 2000,
    net_amount: 83900,
    paid_amount: 50000,
    due_amount: 33900,
    amount_words: 'Eighty Three Thousand Nine Hundred Taka Only',
  },
  products: [
    {
      sl: 1,
      product_name: 'Xiaomi Redmi Note 15 6/128GB Variant',
      product_name_local: 'জিয়াওমি রেডমি নোট ১৫ ৬/১২৮জিবি',
      brand: 'Xiaomi',
      category: 'Mobile',
      group: 'Smartphone',
      code: 'XM-1506',
      description: '6 GB RAM, 128 GB storage',
      qty: 3,
      unit: 'pc',
      // The measured figure and its unit, in the "Meas." cell's own shape. The
      // second line below has none, so the preview shows the empty case too.
      measurement_qty: 256.06,
      measurement_unit: 'Sqft',
      packaging_text: '2 Box',
      price: 24000,
      amount: 72000,
      serial_no: '',
      warranty: '365 day',
    },
    {
      sl: 2,
      product_name: 'Screen Guard (Pack of 10)',
      product_name_local: 'স্ক্রিন গার্ড (১০টির প্যাক)',
      brand: '',
      category: 'Accessories',
      group: '',
      code: 'SG-10',
      description: '',
      qty: 2,
      unit: 'pc',
      price: 6000,
      amount: 12000,
      serial_no: '',
      warranty: '',
    },
  ],
};

/**
 * A month of vouchers that never happened, for the two ledger previews.
 *
 * ONE sample for both papers, unlike everything else here: a sales ledger and a
 * purchase ledger hold the same keys, and the only thing they say differently
 * is what to call the money column -- Received against Payment, which is a
 * LABEL, and the label lives in the layout rather than in the data. A second
 * copy of these rows would be a second thing to keep in step for no gain the
 * tenant can see.
 *
 * ⚠️ The product lines are LISTS and the paper draws each entry on its own row
 * -- that is the whole shape of a ledger row, and a sample with one product per
 * voucher would preview a report that never appears. The figures are kept
 * consistent with each other too: amount less discount less received is the
 * balance, which is what the Grand Total row will be read against.
 */
export const LEDGER_SAMPLE: DocumentData = {
  basic: {
    report_range: '01/09/2026 to 20/09/2026',
    ledger_account: 'Sample Traders',
    ledger_product: 'Redmi Note 15',
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      challan_no: 'CH-10041',
      vehicle_no: 'DHAKA METRO-TA 11-2345',
      order_number: 'PO-260900012',
      order_notes: 'Deliver to the Bogura depot',
      challan_date: '05/09/2026',
      coa_name: 'Sample Traders',
      products: ['Xiaomi Redmi Note 15 6/128GB Variant', 'Screen Guard (Pack of 10)'],
      product_details_lines: [
        'Sample Traders',
        'Xiaomi Redmi Note 15 6/128GB Variant',
        'Screen Guard (Pack of 10)',
        'Vehicle No: DHAKA METRO-TA 11-2345',
        'Delivered by hand.',
      ],
      product_details_flat:
        'Sample Traders Xiaomi Redmi Note 15 6/128GB Variant Screen Guard (Pack of 10) Vehicle No: DHAKA METRO-TA 11-2345 Delivered by hand.',
      qty_lines: ['3', '10'],
      unit_lines: ['pcs', 'pcs'],
      rate_lines: ['24,000', '60'],
      amount_lines: ['72,000', '600'],
      qty: 13,
      amount: 72600,
      discount: 600,
      received: 60000,
      balance: 12000,
      notes: 'Delivered by hand.',
    },
    {
      sl: 2,
      challan_no: 'CH-10058',
      vehicle_no: 'DHAKA METRO-HA 14-0987',
      order_number: 'PO-260900015',
      challan_date: '12/09/2026',
      coa_name: 'Sample Traders',
      products: ['Samsung Galaxy A26 8/256GB'],
      product_details_lines: ['Sample Traders', 'Samsung Galaxy A26 8/256GB', 'Vehicle No: DHAKA METRO-HA 14-0987'],
      product_details_flat: 'Sample Traders Samsung Galaxy A26 8/256GB Vehicle No: DHAKA METRO-HA 14-0987',
      qty_lines: ['2'],
      unit_lines: ['pcs'],
      rate_lines: ['32,500'],
      amount_lines: ['65,000'],
      qty: 2,
      amount: 65000,
      discount: 0,
      received: 65000,
      balance: 0,
      notes: '',
    },
    {
      sl: 3,
      challan_no: 'CH-10074',
      challan_date: '18/09/2026',
      coa_name: 'Another Party',
      products: ['Realme C75 6/128GB', 'Back Cover'],
      product_details_lines: ['Another Party', 'Realme C75 6/128GB', 'Back Cover'],
      product_details_flat: 'Another Party Realme C75 6/128GB Back Cover',
      qty_lines: ['1', '4'],
      unit_lines: ['pcs', 'pcs'],
      rate_lines: ['18,900', '250'],
      amount_lines: ['18,900', '1,000'],
      qty: 5,
      amount: 19900,
      discount: 400,
      received: 0,
      balance: 19500,
      notes: '',
    },
  ],
};

/**
 * The statement's sample: one party's account, voucher by voucher.
 *
 * ⚠️ THE RUNNING BALANCE IS CARRIED DOWN, not invented per row -- each row's
 * figure is the one above it plus that row's debit less its credit, opening at
 * 12,000. A preview whose balance column did not add up would have a tenant
 * arranging columns around figures they cannot check, and the closing figure
 * the totals band prints is the last row's own.
 *
 * No lists here, unlike the two ledgers: this paper's cells hold one value each.
 */
export const LEDGER_DETAILS_SAMPLE: DocumentData = {
  basic: {
    report_range: '01/09/2026 to 20/09/2026',
    party_name: 'Sample Traders',
    mobile: '01711223344',
    manual_address: '12 Nawabpur Road, Dhaka',
    ledger_page: 'Page 41',
    ledger_product: 'Redmi Note 15',
    report_trx_type: 'All',
    opening_balance: 12000,
    closing_balance: 14700,
    // The two column sums, for the reason the ledger's sample carries them:
    // a totals line marked `hideIfEmpty` is measured against the voucher, not
    // against the rows, so leaving them out hides the line from the preview.
    total_debit: 32100,
    total_credit: 29400,
    total_inv_amt: 4300,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      voucher_no: 'PO-2071',
      voucher_date: '05/09/2026',
      description_lines: ['Purchase', 'Redmi Note 15 6/128GB Variant'],
      description_flat: 'Purchase Redmi Note 15 6/128GB Variant',
      vehicle_no: 'TA-11-2045',
      pur_qty: 300,
      sal_qty: 0,
      rate: 65,
      pur_total: 19500,
      sal_total: 0,
      inv_amt: 2500,
      debit: 0,
      credit: 0,
      debit_full: 19500,
      credit_full: 0,
      running_balance: 31500,
    },
    {
      sl: 2,
      voucher_no: 'CH-10041',
      voucher_date: '12/09/2026',
      description_lines: ['Sales', 'Delivered by hand.'],
      description_flat: 'Sales Delivered by hand.',
      vehicle_no: 'TA-11-2045',
      pur_qty: 0,
      sal_qty: 180,
      rate: 130,
      pur_total: 0,
      sal_total: 23400,
      inv_amt: 0,
      debit: 0,
      credit: 0,
      debit_full: 0,
      credit_full: 23400,
      running_balance: 8100,
    },
    {
      sl: 3,
      voucher_no: 'MR-3312',
      voucher_date: '16/09/2026',
      description_lines: ['Cash Received', 'Against CH-10041'],
      description_flat: 'Cash Received Against CH-10041',
      vehicle_no: '',
      pur_qty: 0,
      sal_qty: 0,
      rate: 0,
      pur_total: 0,
      sal_total: 0,
      inv_amt: 0,
      debit: 0,
      credit: 6000,
      debit_full: 0,
      credit_full: 6000,
      running_balance: 2100,
    },
    {
      sl: 4,
      voucher_no: 'PO-2088',
      voucher_date: '20/09/2026',
      description_lines: ['Purchase', 'Order PO-2088'],
      description_flat: 'Purchase Order PO-2088',
      vehicle_no: 'TA-11-2045',
      pur_qty: 200,
      sal_qty: 0,
      rate: 63,
      pur_total: 12600,
      sal_total: 0,
      inv_amt: 1800,
      debit: 0,
      credit: 0,
      debit_full: 12600,
      credit_full: 0,
      running_balance: 14700,
    },
  ],
};

/**
 * The plain Ledger's sample: one account's book, a line per voucher.
 *
 * ⚠️ THE PRODUCT, QUANTITY AND RATE FIELDS ARE LEFT OFF ON PURPOSE, and that is
 * the sample doing its job rather than a gap. The report this paper prints from
 * (ReportsController::ledgerApi) answers with the account's own posted lines --
 * debit, credit, a remark, a voucher -- and joins no inventory detail at all, so
 * there is nothing to put there. A sample that filled a product cell with a name
 * would have a tenant lay out a column that prints a live report blank, which is
 * exactly the hole this file's header warns about; the same reason the receipt's
 * sample carries no VAT line.
 *
 * ⚠️ THE RUNNING BALANCE IS CARRIED DOWN, not invented per row -- opening at
 * 45,000, each row the one above it plus its debit less its credit, closing where
 * it lands -- and Total Debit and Total Credit are the sums of the two columns,
 * so a preview whose figures did not reconcile would have a tenant arranging
 * columns around numbers they cannot check. Debit RAISES this balance; it is the
 * account's own book, not a party statement's.
 *
 * ⚠️ THE TWO KHATA NUMBERS, unlike the product ones, ARE SHOWN. A Tiles and
 * Sanitary branch does keep them -- on the voucher itself -- so a layout that
 * names them has something real to preview against, and leaving them off some
 * rows shows a tenant where they drop out. They are not put in the DEFAULT
 * layout: on every other trade they are blank, and a column of blanks is the
 * needless space the owner asked us to avoid.
 */
export const LEDGER_REPORT_SAMPLE: DocumentData = {
  basic: {
    ledger_account: 'Cash In Hand',
    idfr_code: 'AC-1001',
    manual_address: 'Head Office, 12 Station Road, Dhaka',
    mobile: '01711223344',
    report_range: '01/09/2026 to 20/09/2026',
    opening_balance: 45000,
    closing_balance: 19850,
    // ⚠️ THE TWO COLUMN SUMS BELONG IN `basic`, even though the renderer works
    // them out from the rows. A totals line marked `hideIfEmpty` is measured
    // against the VOUCHER (`nothing()` reads basic), so with these two left out
    // the preview would hide the Total Debit and Total Credit lines the real
    // paper prints -- a tenant arranging a band around lines they cannot see.
    total_debit: 12850,
    total_credit: 38000,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      voucher_no: '1-260900003',
      voucher_date: '01/09/2026',
      // ⚠️ THE PARTS AS WELL AS THE WHOLE. A Description (own format) column
      // resolves its tokens off the ROW, so without these a pattern box the
      // tenant has just filled in would preview blank on every row. The branch
      // is carried on this row and the third only: on the real report it comes
      // from the report listing every branch at once, and the other two show
      // what a pattern does with a part a row has not got (its line drops out).
      name: 'Payment to Supplier',
      remarks: 'Against PO-2071',
      branch_name: 'Head Office',
      lg_name: 'Payment to Supplier',
      lg_account: 'Payment to Supplier',
      lg_remarks: 'Against PO-2071',
      lg_branch: 'Head Office',
      lg_voucher_image: 'Attached',
      description_lines: ['Payment to Supplier', 'Against PO-2071'],
      description_flat: 'Payment to Supplier Against PO-2071',
      // The khata numbers a Tiles & Sanitary branch types by hand -- the paper
      // voucher and the paper delivery challan. NOT the software's voucher_no
      // above. Shown on this row and the third, and left off the second and
      // fourth, so the preview shows both arrangements AND that a layout naming
      // them prints nothing on a branch that keeps none.
      manual_voucher_no: 'TV-2609-0114',
      manual_challan_no: 'CH-M-9087',
      debit: 12500,
      credit: 0,
      running_balance: 57500,
    },
    {
      sl: 2,
      voucher_no: '1-260900011',
      voucher_date: '05/09/2026',
      name: 'Cash Received',
      remarks: 'Against CH-10041',
      branch_name: '',
      lg_name: 'Cash Received',
      lg_account: 'Cash Received',
      lg_remarks: 'Against CH-10041',
      lg_branch: '',
      description_lines: ['Cash Received', 'Against CH-10041'],
      description_flat: 'Cash Received Against CH-10041',
      debit: 0,
      credit: 20000,
      running_balance: 37500,
    },
    {
      sl: 3,
      voucher_no: '2-260900004',
      voucher_date: '09/09/2026',
      // No remark on this one -- the report has none for a bank charge -- so a
      // pattern naming {remarks} drops that line rather than printing a gap.
      name: 'Bank Charge',
      remarks: '',
      branch_name: 'Head Office',
      lg_name: 'Bank Charge',
      lg_account: 'Bank Charge',
      lg_remarks: '',
      lg_branch: 'Head Office',
      description_lines: ['Bank Charge'],
      description_flat: 'Bank Charge',
      // A khata voucher but no paper challan: the challan line must drop out
      // rather than print an empty label beside it.
      manual_voucher_no: 'BV-2609-0007',
      manual_challan_no: '',
      debit: 350,
      credit: 0,
      running_balance: 37850,
    },
    {
      sl: 4,
      voucher_no: '3-260900014',
      voucher_date: '15/09/2026',
      name: 'Sales Collection',
      remarks: 'Counter sale',
      branch_name: '',
      lg_name: 'Sales Collection',
      lg_account: 'Sales Collection',
      lg_remarks: 'Counter sale',
      lg_branch: '',
      description_lines: ['Sales Collection', 'Counter sale'],
      description_flat: 'Sales Collection Counter sale',
      debit: 0,
      credit: 18000,
      running_balance: 19850,
    },
  ],
};

/**
 * The Due List's sample: four parties as on a date.
 *
 * ⚠️ Each row's four ages add up to its Debit, as the server guarantees for
 * the real report -- a preview whose buckets did not foot to the balance
 * beside them would have a tenant arranging columns around figures they
 * cannot check.
 */
export const DUE_LIST_SAMPLE: DocumentData = {
  basic: {
    as_on_date: '20/09/2026',
    ageing_rule: 'From voucher date, oldest unpaid amount settled first.',
    party_count: 4,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      party_lines: ['Sample Traders', '01711223344', '12 Nawabpur Road, Dhaka'],
      party_name: 'Sample Traders',
      mobile: '01711223344',
      manual_address: '12 Nawabpur Road, Dhaka',
      ledger_page: '41',
      area_code: 'A-3',
      debit: 45000,
      credit: 0,
      last_paid_lines: ['12/09/2026', '8d'],
      last_paid: '12/09/2026',
      last_paid_age: '8d',
      age_0_30: 20000,
      age_31_60: 15000,
      age_61_90: 10000,
      age_90_plus: 0,
      oldest_age: '',
    },
    {
      sl: 2,
      party_lines: ['Rahim Enterprise', '01811556677', 'Station Road, Bogura'],
      party_name: 'Rahim Enterprise',
      mobile: '01811556677',
      manual_address: 'Station Road, Bogura',
      ledger_page: '17',
      area_code: 'B-1',
      debit: 128000,
      credit: 0,
      last_paid_lines: ['03/06/2026', '3m 17d'],
      last_paid: '03/06/2026',
      last_paid_age: '3m 17d',
      age_0_30: 0,
      age_31_60: 0,
      age_61_90: 28000,
      age_90_plus: 100000,
      oldest_age: '1y 2m 5d',
    },
    {
      sl: 3,
      party_lines: ['Karim & Sons', '', ''],
      party_name: 'Karim & Sons',
      mobile: '',
      manual_address: '',
      ledger_page: '',
      area_code: '',
      debit: 0,
      credit: 6500,
      last_paid_lines: ['18/09/2026', '2d'],
      last_paid: '18/09/2026',
      last_paid_age: '2d',
      age_0_30: 0,
      age_31_60: 0,
      age_61_90: 0,
      age_90_plus: 0,
      oldest_age: '',
    },
    {
      sl: 4,
      party_lines: ['Nadia Store', '01911889900', 'Sherpur Bazar'],
      party_name: 'Nadia Store',
      mobile: '01911889900',
      manual_address: 'Sherpur Bazar',
      ledger_page: '88',
      area_code: 'A-3',
      debit: 9200,
      credit: 0,
      last_paid_lines: ['never'],
      last_paid: '',
      last_paid_age: 'never',
      age_0_30: 9200,
      age_31_60: 0,
      age_61_90: 0,
      age_90_plus: 0,
      oldest_age: '',
    },
  ],
};

/**
 * Order With Transaction's sample: one sales order and three vouchers against
 * it. The balance is carried down -- amount less discount less received, row
 * on row -- and `closing_balance` is the last row's own figure.
 */
export const ORDER_TRANSACTION_SAMPLE: DocumentData = {
  basic: {
    order_for: 'Sample Traders',
    address: '12 Nawabpur Road, Dhaka',
    order_type_label: 'Sales',
    party_label: 'Customer Name',
    received_label: 'Received',
    order_number: 'ORD-2026-041',
    order_date: '01/09/2026',
    product_name: 'Cement (Shah)',
    unit: 'Bag',
    contract_order_qty: 2000,
    order_rate: 520,
    total_order: 2000,
    order_amount: 1040000,
    duration: '01/09/2026 to 30/09/2026',
    delivery_location: 'Sherpur site',
    notes: 'Deliver mornings only.',
    closing_balance: 169000,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      voucher_no: '3-260900012',
      voucher_date: '05/09/2026',
      detail_lines: ['Cement (Shah)', 'Truck loaded at 7am'],
      vehicle_no: 'DMT-11-7226',
      qty: 500,
      price: 520,
      amount: 260000,
      discount: 0,
      received: 100000,
      running_balance: 160000,
    },
    {
      sl: 2,
      voucher_no: '3-260900019',
      voucher_date: '12/09/2026',
      detail_lines: ['Cement (Shah)'],
      vehicle_no: 'DMT-11-7226',
      qty: 400,
      price: 520,
      amount: 208000,
      discount: 4000,
      received: 145000,
      running_balance: 219000,
    },
    {
      sl: 3,
      voucher_no: '1-260900044',
      voucher_date: '18/09/2026',
      detail_lines: ['Cash', 'Against ORD-2026-041'],
      vehicle_no: '',
      qty: 0,
      price: 0,
      amount: 0,
      discount: 0,
      received: 50000,
      running_balance: 169000,
    },
  ],
};

/** Which sample the preview draws for the paper being designed. *//**
 * Company Scheme Receivable: three IMEIs one brand owes for -- one paid in
 * part, one overdue -- so every column and the foot have something to show.
 */
export const COMPANY_SCHEME_RECEIVABLE_SAMPLE: DocumentData = {
  basic: {
    company_name: 'Samsung - Scheme',
    status_label: 'Open (not fully paid)',
    as_on_date: '23/09/2026',
    imei_count: 3,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      invoice_lines: ['3-260900001', '02/08/2026'],
      invoice_no: '3-260900001',
      sale_date: '02/08/2026',
      imei: '356789101112131',
      product_name: 'Galaxy A15',
      buyer_lines: ['Rahim Uddin', '01711223344'],
      buyer_name: 'Rahim Uddin',
      buyer_mobile: '01711223344',
      company_name: 'Samsung - Scheme',
      amount: 14000,
      received: 0,
      balance: 14000,
      due_date: '01/09/2026',
      overdue_days: '22 d',
    },
    {
      sl: 2,
      invoice_lines: ['3-260900014', '10/09/2026'],
      invoice_no: '3-260900014',
      sale_date: '10/09/2026',
      imei: '356789101112148',
      product_name: 'Galaxy A25',
      buyer_lines: ['Karim Hossain', '01811556677'],
      buyer_name: 'Karim Hossain',
      buyer_mobile: '01811556677',
      company_name: 'Samsung - Scheme',
      amount: 15500,
      received: 5000,
      balance: 10500,
      due_date: '10/10/2026',
      overdue_days: '',
    },
    {
      sl: 3,
      invoice_lines: ['3-260900021', '15/09/2026'],
      invoice_no: '3-260900021',
      sale_date: '15/09/2026',
      imei: '356789101112155',
      product_name: 'Galaxy M35',
      buyer_lines: ['Salma Begum', '01911889900'],
      buyer_name: 'Salma Begum',
      buyer_mobile: '01911889900',
      company_name: 'Samsung - Scheme',
      amount: 18000,
      received: 0,
      balance: 18000,
      due_date: '15/10/2026',
      overdue_days: '',
    },
  ],
};

/** Company Scheme Receipts: one bank receipt over two IMEIs, one cash over one. */
export const SALARY_SHEET_SAMPLE: DocumentData = {
  basic: { salary_month: 'November 2026', vr_no: '5-261100004', vr_date: '30/11/2026', employee_count: 2, total_gross: 49300, total_net: 46880, branch_name: 'Head Office' },
  products: [
    { sl: 1, name_designation: ['Labonno Rahman', 'Project Manager'], name: 'Labonno Rahman', designation: 'Project Manager', card_no: '2650', grade: '10th Grade', month_days: 30, working_days: 29, present_days: 24, absent_days: 1, leave_days: 0, holiday_days: 5, basic: 15470, house_rent: 7250, medical_allowance: 440, conveyance: 0, lunch_bill: 2900, mobile_bill: 0, attendance_bonus: 0, ot_hours: 0, ot_rate: 0, overtime: 0, gross: 26060, loan_deduction: 0, attendance_deduction: 2290, revenue_stamp: 20, total_deduction: 2310, net_salary: 23750, paid: 0, payment_vr_no: '', signature: '' },
    { sl: 2, name_designation: ['Anuar Hossen', 'Cook'], name: 'Anuar Hossen', designation: 'Cook', card_no: '', grade: '12th Grade', month_days: 30, working_days: 30, present_days: 24, absent_days: 0, leave_days: 1, holiday_days: 5, basic: 10200, house_rent: 6000, medical_allowance: 2000, conveyance: 0, lunch_bill: 4000, mobile_bill: 0, attendance_bonus: 1040, ot_hours: 0, ot_rate: 0, overtime: 0, gross: 23240, loan_deduction: 0, attendance_deduction: 0, revenue_stamp: 20, total_deduction: 20, net_salary: 23130, paid: 0, payment_vr_no: '', signature: '' },
  ],
};

const SAMPLE_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const sampleYearAmounts = { y_gross: 26060, y_ot: 0, y_loan: 1000, y_att: 0, y_other: 20, y_net: 25040, y_paid: 25040, y_due: 0 };

export const SALARY_YEAR_EMPLOYEE_SAMPLE: DocumentData = {
  basic: { salary_year: '2026', branch_name: 'Head Office', employee_count: 2, total_net: 577080 },
  products: ['Labonno Rahman', 'Anuar Hossen'].map((name, index) => ({
    sl: index + 1,
    name,
    mobile: '01700000000',
    address: 'Mirpur, Dhaka',
    designation: index ? 'Cook' : 'Project Manager',
    card_no: '',
    ...Object.fromEntries(SAMPLE_MONTHS.map((month) => [`y_${month.slice(0, 3).toLowerCase()}`, 24045])),
    y_total: 288540,
  })),
};

export const SALARY_YEAR_MONTH_SAMPLE: DocumentData = {
  basic: {
    salary_year: '2026', branch_name: 'Head Office',
    __foot: Object.fromEntries(Object.entries(sampleYearAmounts).map(([key, value]) => [key, value * 12])),
  },
  products: SAMPLE_MONTHS.map((month) => ({ y_month: month, y_employees: 2, y_bonus: 0, ...sampleYearAmounts })),
};

export const SALARY_STATEMENT_SAMPLE: DocumentData = {
  basic: {
    salary_year: '2026', branch_name: 'Head Office', emp_name: 'Labonno Rahman', emp_mobile: '01700000000',
    emp_address: 'Mirpur, Dhaka', emp_designation: 'Project Manager', emp_card_no: '2650', total_net: 300480,
    __foot: Object.fromEntries(Object.entries(sampleYearAmounts).map(([key, value]) => [key, value * 12])),
  },
  products: SAMPLE_MONTHS.map((month) => ({ y_month: month, ...sampleYearAmounts })),
};

export const SALARY_YEAR_DEPARTMENT_SAMPLE: DocumentData = {
  basic: { salary_year: '2026', branch_name: 'Head Office', employee_count: 8 },
  products: ['Accounts', 'Production'].map((name, index) => ({
    y_department: name,
    y_employees: index ? 5 : 3,
    ...Object.fromEntries(SAMPLE_MONTHS.map((month) => [`y_${month.slice(0, 3).toLowerCase()}`, 75000])),
    y_total: 900000,
  })),
};

export const SALARY_YEAR_ACCOUNT_SAMPLE: DocumentData = {
  basic: { ...SALARY_STATEMENT_SAMPLE.basic, loan_opening: 12000, loan_closing: 0 },
  products: SAMPLE_MONTHS.map((month, index) => ({
    y_month: month, y_net: 25040, y_paid: 25040, y_bonus: 0, y_bonus_paid: 0, y_due: 0,
    y_taken: 0, y_recovered: 1000, y_balance: 11000 - index * 1000,
  })),
};

export const COMPANY_SCHEME_RECEIPTS_SAMPLE: DocumentData = {
  basic: {
    report_period: '01/09/2026 to 23/09/2026',
    company_name: 'Samsung - Scheme',
    voucher_count: 2,
    imei_count: 3,
    branch_name: 'Head Office',
  },
  products: [
    {
      sl: 1,
      voucher_lines: ['1-260900003', '12/09/2026', 'BANK'],
      vr_no: '1-260900003',
      vr_date: '12/09/2026',
      method: 'BANK',
      company_name: 'Samsung - Scheme',
      imei: '356789101112131',
      product_name: 'Galaxy A15',
      invoice_no: '3-260900001',
      amount: 14000,
    },
    {
      sl: '',
      voucher_lines: [],
      vr_no: '',
      vr_date: '',
      method: '',
      company_name: '',
      imei: '356789101112148',
      product_name: 'Galaxy A25',
      invoice_no: '3-260900014',
      amount: 15500,
    },
    {
      sl: 2,
      voucher_lines: ['1-260900009', '20/09/2026', 'CASH'],
      vr_no: '1-260900009',
      vr_date: '20/09/2026',
      method: 'CASH',
      company_name: 'Samsung - Scheme',
      imei: '356789101112155',
      product_name: 'Galaxy M35',
      invoice_no: '3-260900021',
      amount: 5000,
    },
  ],
};

/**
 * Product Stock as the designer previews it: one row per product, what came in
 * and what went out and where it stands.
 *
 * ⚠️ `code` IS FILLED AND `group` IS EMPTY, which is what the report answers.
 * The code comes from ReportsController::productStockData (guarded -- older
 * databases have no such column, and there a `{code}` in a pattern prints blank,
 * which the sample cannot show both ways). `group` is not in the report's answer
 * at all: it is laid down blank so a layout is the same shape on either paper,
 * and a tenant who asks for it sees it drop out of a composed pattern here
 * exactly as it will on a real page.
 *
 * ⚠️ EVERY PRODUCT FACT IS FLAT ON THE ROW -- `brand`, `category`,
 * `product_name`, `unit` -- because that is what a composed pattern reads,
 * verbatim by key. The adapter lays the server's own `brand_name`/`cat_name` out
 * under these names, and a sample that kept the server's names would preview a
 * product cell with the tokens silently taken out of it.
 *
 * The four figures agree with each other -- each balance is its opening plus
 * what came in less what went out -- because the paper foots all four and a
 * reader runs a finger down them.
 */
export const PRODUCT_STOCK_SAMPLE: DocumentData = {
  basic: {
    report_range: '01/09/2026 to 20/09/2026',
    report_brand: 'Walton',
    report_category: 'Electronics',
    branch_name: 'Head Office',
  },
  products: [
    /**
     * ⚠️ THE HEADING ROWS ARE PART OF THE SAMPLE. A branch that groups its stock
     * by brand and category prints these as rows of their own, one cell across
     * the table -- brand at the margin, then its category one step in as
     * `brand → category` (`__depth`) -- and a
     * sample without them would show a tenant a flat page and then print a
     * grouped one. Which headings a real page carries is settled by the screen,
     * not here: see
     * toProductStockDocumentData.
     */
    { id: 'brand-1', __heading: 'Walton' },
    { id: 'cat-1', __heading: 'Walton → Electronics', __depth: 1 },
    {
      id: 1,
      sl: 1,
      brand: 'Walton',
      category: 'Electronics',
      product_name: 'Refrigerator 316 Ltr',
      unit: 'Pcs',
      code: 'WRT-316',
      group: '',
      opening: 12,
      stock_in: 30,
      stock_out: 22,
      balance: 20,
    },
    {
      id: 2,
      sl: 2,
      brand: 'Walton',
      category: 'Electronics',
      product_name: 'LED Television 43"',
      unit: 'Pcs',
      code: 'WLT-43S',
      group: '',
      opening: 8,
      stock_in: 15,
      stock_out: 6,
      balance: 17,
    },
    { id: 'brand-2', __heading: 'Singer' },
    { id: 'cat-2', __heading: 'Singer → Home Appliance', __depth: 1 },
    {
      id: 3,
      sl: 3,
      brand: 'Singer',
      category: 'Home Appliance',
      product_name: 'Rice Cooker 2.8 Ltr',
      unit: 'Pcs',
      code: 'SGR-RC28',
      group: '',
      opening: 25,
      stock_in: 0,
      stock_out: 9,
      balance: 16,
    },
    {
      id: 4,
      sl: 4,
      brand: 'Singer',
      category: 'Home Appliance',
      product_name: 'Ceiling Fan 56"',
      unit: 'Pcs',
      code: 'SGR-CF56',
      group: '',
      opening: 40,
      stock_in: 60,
      stock_out: 55,
      balance: 45,
    },
  ],
};

/**
 * Stock Details as the designer previews it: the same stocktake with each
 * product's rate and value beside it.
 *
 * ⚠️ A SECOND SAMPLE RATHER THAN A SHARED ONE, unlike the two ledgers. Those
 * differ only in which columns a layout prints; these two carry different FACTS
 * -- this one has a rate and a value and no opening or movement, the other the
 * reverse -- so one sample would misdescribe whichever paper it was not written
 * for. It is the same reason Stock Details has a catalogue of its own.
 *
 * ⚠️ `amount` IS THE SERVER'S `total_stock`, NOT `qty * price`. The report takes
 * the layer's purchase percentage off before it values anything, so a sample
 * (and an adapter) that multiplied the two would preview a figure the paper
 * never prints. `purchase_pct` is carried so a layout can say what was deducted.
 */
export const STOCK_DETAILS_SAMPLE: DocumentData = {
  basic: {
    as_on_date: '20/09/2026',
    report_range: '01/09/2026 to 20/09/2026',
    report_brand: 'Walton',
    report_category: 'Electronics',
    report_group: 'Home Appliance',
    branch_name: 'Head Office',
  },
  products: [
    {
      id: 1,
      sl: 1,
      brand: 'Walton',
      category: 'Electronics',
      group: 'Home Appliance',
      product_name: 'Refrigerator 316 Ltr',
      code: 'WRT-316',
      unit: 'Pcs',
      qty: 20,
      price: 48500,
      amount: 945750,
      purchase_pct: 2.5,
    },
    {
      id: 2,
      sl: 2,
      brand: 'Walton',
      category: 'Electronics',
      group: 'Home Appliance',
      product_name: 'LED Television 43"',
      code: 'WLT-43S',
      unit: 'Pcs',
      qty: 17,
      price: 41200,
      amount: 682890,
      purchase_pct: 2.5,
    },
    {
      id: 3,
      sl: 3,
      brand: 'Singer',
      category: 'Home Appliance',
      group: 'Kitchen',
      product_name: 'Rice Cooker 2.8 Ltr',
      code: 'SGR-RC28',
      unit: 'Pcs',
      qty: 16,
      price: 3450,
      amount: 54372,
      purchase_pct: 1.5,
    },
    {
      id: 4,
      sl: 4,
      brand: 'Singer',
      category: 'Home Appliance',
      group: 'Kitchen',
      product_name: 'Ceiling Fan 56"',
      code: 'SGR-CF56',
      unit: 'Pcs',
      qty: 45,
      price: 3980,
      amount: 176413,
      purchase_pct: 1.5,
    },
  ],
};

/**
 * The document the designer previews against.
 *
 * ⚠️ It has to be the right KIND of document. An order laid out against a
 * challan's sample previews as a page of blanks, and the tenant designing it
 * concludes the fields do not work rather than that the sample is the wrong
 * one.
 */
/**
 * The two returns preview against their invoice's sample with the voucher
 * number changed.
 *
 * ⚠️ Derived rather than written out. A return shows the same fields an
 * invoice does -- which is exactly why `sampleFor` cannot send it to the
 * challan below -- and only the number says which paper is on the screen. A
 * second literal sample would be fifty lines of copied figures to keep in step
 * with the invoice's.
 */
export const SALES_RETURN_SAMPLE: DocumentData = {
  ...SALES_INVOICE_SAMPLE,
  basic: { ...SALES_INVOICE_SAMPLE.basic, vr_no: '13-260900001' },
};

export const PURCHASE_RETURN_SAMPLE: DocumentData = {
  ...PURCHASE_INVOICE_SAMPLE,
  basic: { ...PURCHASE_INVOICE_SAMPLE.basic, vr_no: '12-260900001' },
};

/** A quotation that never happened, for the Quotation paper's preview. */
export const QUOTATION_SAMPLE: DocumentData = {
  basic: {
    party_name: 'Sample Builders Ltd.',
    party_name_local: 'স্যাম্পল বিল্ডার্স লিমিটেড',
    mobile: '01700000000',
    manual_address: '12 Station Road, Sample Bazar, Dhaka',
    quotation_no: 'QT-2612-00001',
    revision: '1',
    quotation_date: dayjs().format('YYYY-MM-DD'),
    valid_until: dayjs().add(15, 'day').format('YYYY-MM-DD'),
    status_label: 'Sent',
    terms: '1. Prices include delivery inside the city.\n2. 50% advance with the work order, the rest on delivery.\n3. This offer is valid until the date shown above.',
    notes: 'Colour samples on request.',
    created_by: 'Sample User',
    printed_by: 'Sample User',
    subtotal: 57000,
    discount_amount: 1000,
    vat_amount: 2850,
    net_amount: 58850,
  },
  products: [
    {
      product_name: 'Floor Tiles 24x24 Glossy',
      product_name_local: 'ফ্লোর টাইলস ২৪x২৪ গ্লসি',
      code: 'FT-2424',
      description: 'Ivory, grade A',
      qty: 100,
      unit: 'box',
      price: 450,
      amount: 45000,
    },
    {
      product_name: 'Wall Tiles 12x18 Matt',
      code: 'WT-1218',
      description: '',
      qty: 20,
      unit: 'box',
      price: 600,
      amount: 12000,
    },
  ],
};

export const sampleFor = (docType: string): DocumentData => {
  if (docType === 'cash_received') return CASH_RECEIVED_SAMPLE;
  if (docType === 'import_landed_cost') return IMPORT_LANDED_COST_SAMPLE;
  const importReport = importReportSample(docType);
  if (importReport) return importReport;
  const quotationReport = quotationReportSample(docType);
  if (quotationReport) return quotationReport;
  if (isLpgDocType(docType)) return lpgSample(docType);
  if (isHalkhataDocType(docType)) return halkhataSample(docType);
  if (isZakatDocType(docType)) return zakatSample();
  if (isProductReportDocType(docType)) return productReportSample(docType);
  if (docType === 'delivery_report') return DELIVERY_REPORT_SAMPLE;
  const cashBank = cashBankSample(docType);
  if (cashBank) return cashBank;
  if (docType === 'customer_list') return CUSTOMER_LIST_SAMPLE;
  if (docType === 'order_list') return ORDER_LIST_SAMPLE;
  if (docType === 'business_summary') return BUSINESS_SUMMARY_SAMPLE;
  if (docType === 'monthly_statement') return MONTHLY_STATEMENT_SAMPLE;
  if (docType === 'expense_report') return EXPENSE_REPORT_SAMPLE;
  if (docType === 'product_profit_loss') return PRODUCT_PROFIT_LOSS_SAMPLE;
  if (docType === 'product_profit_summary') return PRODUCT_PROFIT_SUMMARY_SAMPLE;
  if (docType === 'invoice_wise_profit') return INVOICE_WISE_PROFIT_SAMPLE;
  if (docType === 'trial_balance_level3' || docType === 'trial_balance_level4') return TRIAL_BALANCE_SAMPLE;
  if (docType === 'profit_loss') return PROFIT_LOSS_SAMPLE;
  if (docType === 'balance_sheet') return BALANCE_SHEET_SAMPLE;
  if (docType === 'cash_flow_statement') return CASH_FLOW_STATEMENT_SAMPLE;
  if (docType === 'bank_information') return BANK_INFORMATION_SAMPLE;
  if (docType === 'date_wise_total') return DATE_WISE_TOTAL_SAMPLE;
  if (docType === 'voucher_register') return VOUCHER_REGISTER_SAMPLE;
  if (docType === 'general_ledger') return GENERAL_LEDGER_SAMPLE;
  if (docType === 'group_report') return GROUP_REPORT_SAMPLE;
  if (docType === 'customer_sales') return CUSTOMER_SALES_SAMPLE;
  if (docType === 'sales_summary') return SALES_SUMMARY_SAMPLE;
  if (docType === 'sales_referrer') return SALES_REFERRER_SAMPLE;
  if (docType === 'return_ledger') return RETURN_LEDGER_SAMPLE;
  if (docType === 'tiles_purchase') return TILES_PURCHASE_SAMPLE;
  const projectReport = projectReportSample(docType);
  if (projectReport) return projectReport;
  const branchSomity = branchSomitySample(docType);
  if (branchSomity) return branchSomity;
  if (docType === 'delivery_history') return DELIVERY_HISTORY_SAMPLE;
  if (docType === 'pending_deliveries') return PENDING_DELIVERIES_SAMPLE;
  if (docType === 'production_register') return PRODUCTION_REGISTER_SAMPLE;
  if (docType === 'production_costing') return BATCH_COSTING_SAMPLE;
  if (docType === 'material_issue_summary') return MATERIAL_ISSUE_SUMMARY_SAMPLE;
  if (docType === 'material_issue_product_wise') return MATERIAL_ISSUE_PRODUCT_WISE_SAMPLE;
  if (docType === 'material_issue') return MATERIAL_ISSUE_SAMPLE;
  if (docType === 'dept_salary_cost') return DEPT_SALARY_SAMPLE;
  if (docType === 'salary_wage_sheet') return WAGE_SHEET_SAMPLE;
  if (docType === 'salary_wage_summary') return WAGE_SUMMARY_SAMPLE;
  if (docType === 'loan_ledger') return LOAN_LEDGER_SAMPLE;
  if (docType === 'festival_bonus') return FESTIVAL_BONUS_SAMPLE;
  if (docType === 'attendance_summary') return ATTENDANCE_SAMPLE;
  if (docType === 'attendance_monthly') return ATT_MONTHLY_SAMPLE;
  if (docType === 'employee_list') return EMPLOYEE_LIST_SAMPLE;
  if (docType === 'buyer_dues') return BUYER_DUES_SAMPLE;
  if (docType === 'sold_unit_list') return SOLD_UNIT_SAMPLE;
  if (docType === 'unit_fittings') return UNIT_FITTINGS_SAMPLE;
  if (docType === 'unit_handover_list') return UNIT_HANDOVER_SAMPLE;
  if (docType === 'installment_statement') return INSTALLMENT_STATEMENT_SAMPLE;
  if (docType === 'low_stock') return LOW_STOCK_SAMPLE;
  if (docType === 'stock_alert') return STOCK_ALERT_SAMPLE;
  if (docType === 'product_list') return PRODUCT_LIST_SAMPLE;
  if (docType === 'product_tracking') return PRODUCT_TRACKING_SAMPLE;
  if (docType === 'due_installment') return DUE_INSTALLMENT_SAMPLE;
  if (docType === 'bank_reconciliation') return BANK_RECON_SAMPLE;
  if (docType === 'approval_audit') return APPROVAL_AUDIT_SAMPLE;
  if (docType === 'profit_loss_date_wise') return PL_DATE_WISE_SAMPLE;
  if (docType === 'somity_collection_sheet') return COLLECTION_SHEET_SAMPLE;
  if (docType === 'somity_employee_collection') return EMPLOYEE_COLLECTION_SAMPLE;
  if (docType === 'branch_challan') return BRANCH_CHALLAN_SAMPLE;
  if (docType === 'quotation') return QUOTATION_SAMPLE;
  if (docType === 'sales_order') return SAMPLE_ORDER_DOCUMENT;
  if (docType === 'hotel_bill') return HOTEL_BILL_SAMPLE;
  if (docType === 'hotel_money_receipt') return HOTEL_RECEIPT_SAMPLE;
  if (docType === 'sales_invoice') return SALES_INVOICE_SAMPLE;
  if (docType === 'purchase_invoice') return PURCHASE_INVOICE_SAMPLE;
  if (docType === 'sales_return') return SALES_RETURN_SAMPLE;
  if (docType === 'purchase_return') return PURCHASE_RETURN_SAMPLE;
  if (docType === 'sales_ledger' || docType === 'purchase_ledger') return LEDGER_SAMPLE;
  if (docType === 'product_stock') return PRODUCT_STOCK_SAMPLE;
  if (docType === 'stock_details') return STOCK_DETAILS_SAMPLE;
  if (docType === 'ledger_details') return LEDGER_DETAILS_SAMPLE;
  if (docType === 'ledger') return LEDGER_REPORT_SAMPLE;
  if (docType === 'due_list') return DUE_LIST_SAMPLE;
  if (docType === 'company_scheme_receivable') return COMPANY_SCHEME_RECEIVABLE_SAMPLE;
  if (docType === 'company_scheme_receipts') return COMPANY_SCHEME_RECEIPTS_SAMPLE;
  if (docType === 'salary_sheet') return SALARY_SHEET_SAMPLE;
  if (docType === 'salary_year_employee') return SALARY_YEAR_EMPLOYEE_SAMPLE;
  if (docType === 'salary_year_month') return SALARY_YEAR_MONTH_SAMPLE;
  if (docType === 'salary_statement') return SALARY_STATEMENT_SAMPLE;
  if (docType === 'salary_year_department') return SALARY_YEAR_DEPARTMENT_SAMPLE;
  if (docType === 'salary_year_account') return SALARY_YEAR_ACCOUNT_SAMPLE;
  if (docType === 'order_transaction') return ORDER_TRANSACTION_SAMPLE;
  return SAMPLE_DOCUMENT;
};
