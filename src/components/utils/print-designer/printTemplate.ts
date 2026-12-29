/**
 * What a printed document is, written down as data instead of as a component.
 *
 * This is multi-tenant software and no two customers want the same challan.
 * Building a Blade or a React component per customer does not end -- fifty
 * tenants is fifty files, and a change to how a challan paginates has to be
 * made fifty times. So a document is described here as a list of bands, each
 * naming which fields it prints and what to call them, and ONE renderer draws
 * whatever the description says.
 *
 * Deliberately NOT a free canvas of x/y boxes. A challan's row count is not
 * known when it is designed -- three lines or forty -- so anything positioned
 * absolutely would ride over its own footer on a long one and never reach a
 * second page. Bands flow, and the renderer paginates them. Fixed positioning
 * is the right tool only for printing into the boxes of pre-printed stationery,
 * which is a separate mode and not this one.
 */

import {
  ALL_LPG_LINE_FIELDS,
  LPG_INFO_FIELDS,
  LPG_PAPER_LIST,
  isLpgDocType,
  lpgLineFields,
  lpgPaper,
  lpgPresets,
  type LpgDocType,
} from './papers/lpgPapers';
import {
  ALL_HALKHATA_LINE_FIELDS,
  HALKHATA_INFO_FIELDS,
  HALKHATA_OWN_FORMAT_DEFAULTS,
  HALKHATA_PAPER_LIST,
  halkhataLineFields,
  halkhataPaper,
  halkhataPresets,
  isHalkhataDocType,
  type HalkhataDocType,
} from './papers/halkhataPapers';
import {
  ZAKAT_INFO_FIELDS,
  ZAKAT_LINE_FIELDS,
  ZAKAT_OWN_FORMAT_DEFAULT,
  ZAKAT_PAPER_LIST,
  isZakatDocType,
  zakatPaper,
  zakatPresets,
  type ZakatDocType,
} from './papers/zakatPaper';
import {
  ALL_BRANCH_SOMITY_INFO_FIELDS,
  ALL_BRANCH_SOMITY_LINE_FIELDS,
  BRANCH_SOMITY_PAPER_LIST,
  branchSomityInfoFields,
  branchSomityLineFields,
  branchSomityPaper,
  branchSomityPresets,
  isBranchSomityDocType,
  type BranchSomityDocType,
} from './papers/branchSomityPapers';
import {
  DELIVERY_REPORT_INFO_FIELDS,
  DELIVERY_REPORT_LINE_FIELDS,
  DELIVERY_REPORT_PRESETS,
  deliveryReportPaper,
} from './papers/deliveryReportPapers';
import {
  CUSTOMER_LIST_INFO_FIELDS,
  CUSTOMER_LIST_LINE_FIELDS,
  CUSTOMER_LIST_PRESETS,
  customerListPaper,
} from './papers/customerListPapers';
import {
  ORDER_LIST_INFO_FIELDS,
  ORDER_LIST_LINE_FIELDS,
  ORDER_LIST_PRESETS,
  orderListPaper,
} from './papers/orderListPapers';
import {
  BUSINESS_SUMMARY_INFO_FIELDS,
  BUSINESS_SUMMARY_LINE_FIELDS,
  BUSINESS_SUMMARY_PRESETS,
  businessSummaryPaper,
} from './papers/businessSummaryPapers';
import {
  MONTHLY_STATEMENT_INFO_FIELDS,
  MONTHLY_STATEMENT_LINE_FIELDS,
  MONTHLY_STATEMENT_PRESETS,
  monthlyStatementPaper,
} from './papers/monthlyStatementPapers';
import {
  EXPENSE_REPORT_INFO_FIELDS,
  EXPENSE_REPORT_LINE_FIELDS,
  EXPENSE_REPORT_PRESETS,
  expenseReportPaper,
} from './papers/expenseReportPapers';
import {
  PRODUCT_PROFIT_LOSS_INFO_FIELDS,
  PRODUCT_PROFIT_LOSS_LINE_FIELDS,
  PRODUCT_PROFIT_LOSS_PRESETS,
  productProfitLossPaper,
} from './papers/productProfitLossPapers';
import {
  PRODUCT_PROFIT_SUMMARY_INFO_FIELDS,
  PRODUCT_PROFIT_SUMMARY_LINE_FIELDS,
  PRODUCT_PROFIT_SUMMARY_PRESETS,
  productProfitSummaryPaper,
} from './papers/productProfitSummaryPapers';
import {
  INVOICE_WISE_PROFIT_INFO_FIELDS,
  INVOICE_WISE_PROFIT_LINE_FIELDS,
  INVOICE_WISE_PROFIT_PRESETS,
  invoiceWiseProfitPaper,
} from './papers/invoiceWiseProfitPapers';
import {
  TRIAL_BALANCE_INFO_FIELDS,
  TRIAL_BALANCE_LINE_FIELDS,
  TRIAL_BALANCE_LEVEL3_PRESETS,
  TRIAL_BALANCE_LEVEL4_PRESETS,
  trialBalanceLevel3Paper,
  trialBalanceLevel4Paper,
} from './papers/trialBalancePapers';
import { PROFIT_LOSS_INFO_FIELDS, PROFIT_LOSS_LINE_FIELDS, PROFIT_LOSS_PRESETS, profitLossPaper } from './papers/profitLossPapers';
import { BALANCE_SHEET_INFO_FIELDS, BALANCE_SHEET_LINE_FIELDS, BALANCE_SHEET_PRESETS, balanceSheetPaper } from './papers/balanceSheetPapers';
import {
  CASH_FLOW_STATEMENT_INFO_FIELDS,
  CASH_FLOW_STATEMENT_LINE_FIELDS,
  CASH_FLOW_STATEMENT_PRESETS,
  cashFlowStatementPaper,
} from './papers/cashFlowStatementPapers';
import {
  BANK_INFORMATION_INFO_FIELDS,
  BANK_INFORMATION_LINE_FIELDS,
  BANK_INFORMATION_PRESETS,
  bankInformationPaper,
} from './papers/bankInformationPapers';
import {
  DATE_WISE_TOTAL_INFO_FIELDS,
  DATE_WISE_TOTAL_LINE_FIELDS,
  DATE_WISE_TOTAL_PRESETS,
  dateWiseTotalPaper,
} from './papers/dateWiseTotalPapers';
import {
  VOUCHER_REGISTER_INFO_FIELDS,
  VOUCHER_REGISTER_LINE_FIELDS,
  VOUCHER_REGISTER_PRESETS,
  voucherRegisterPaper,
} from './papers/voucherRegisterPapers';
import {
  GENERAL_LEDGER_INFO_FIELDS,
  GENERAL_LEDGER_LINE_FIELDS,
  GENERAL_LEDGER_PRESETS,
  generalLedgerPaper,
} from './papers/generalLedgerPapers';
import {
  GROUP_REPORT_INFO_FIELDS,
  GROUP_REPORT_LINE_FIELDS,
  GROUP_REPORT_PRESETS,
  groupReportPaper,
} from './papers/groupReportPapers';
import { CUSTOMER_SALES_INFO_FIELDS, CUSTOMER_SALES_LINE_FIELDS, CUSTOMER_SALES_PRESETS, customerSalesPaper } from './papers/customerSalesPapers';
import { SALES_SUMMARY_INFO_FIELDS, SALES_SUMMARY_LINE_FIELDS, SALES_SUMMARY_PRESETS, salesSummaryPaper } from './papers/salesSummaryPapers';
import { SALES_REFERRER_INFO_FIELDS, SALES_REFERRER_LINE_FIELDS, SALES_REFERRER_PRESETS, salesReferrerPaper } from './papers/salesReferrerPapers';
import { RETURN_LEDGER_INFO_FIELDS, RETURN_LEDGER_LINE_FIELDS, RETURN_LEDGER_PRESETS, returnLedgerPaper } from './papers/returnLedgerPapers';
import { TILES_PURCHASE_INFO_FIELDS, TILES_PURCHASE_LINE_FIELDS, TILES_PURCHASE_PRESETS, tilesPurchasePaper } from './papers/tilesPurchasePapers';
import {
  BANK_BOOK_INFO_FIELDS,
  BANK_BOOK_LINE_FIELDS,
  BANK_BOOK_PRESETS,
  CASH_BANK_INFO_FIELDS,
  CASH_BANK_LINE_FIELDS,
  CASH_BANK_RECEIVED_PAYMENT_INFO_FIELDS,
  CASH_BANK_RECEIVED_PAYMENT_LINE_FIELDS,
  CASH_BANK_RECEIVED_PAYMENT_PRESETS,
  CASH_BOOK_INFO_FIELDS,
  CASH_BOOK_LINE_FIELDS,
  CASH_BOOK_PRESETS,
  CASH_BOOK_TWO_COLUMN_INFO_FIELDS,
  CASH_BOOK_TWO_COLUMN_LINE_FIELDS,
  CASH_BOOK_TWO_COLUMN_PRESETS,
  DAILY_ACCOUNT_BOOK_INFO_FIELDS,
  DAILY_ACCOUNT_BOOK_LINE_FIELDS,
  DAILY_ACCOUNT_BOOK_PRESETS,
  bankBookPaper,
  cashBankReceivedPaymentPaper,
  cashBookPaper,
  cashBookTwoColumnPaper,
  dailyAccountBookPaper,
} from './papers/cashBankPapers';
import {
  PROJECT_COST_INFO_FIELDS,
  PROJECT_COST_LINE_FIELDS,
  PROJECT_COST_PRESETS,
  PROJECT_INCOME_INFO_FIELDS,
  PROJECT_INCOME_LINE_FIELDS,
  PROJECT_INCOME_PRESETS,
  PROJECT_SUMMARY_INFO_FIELDS,
  PROJECT_SUMMARY_LINE_FIELDS,
  PROJECT_SUMMARY_PRESETS,
  PROJECT_REPORT_INFO_FIELDS,
  PROJECT_REPORT_LINE_FIELDS,
  projectCostPaper,
  projectIncomePaper,
  projectSummaryPaper,
} from './papers/projectReportPapers';
import {
  DELIVERY_HISTORY_INFO_FIELDS,
  DELIVERY_HISTORY_LINE_FIELDS,
  DELIVERY_HISTORY_PRESETS,
  deliveryHistoryPaper,
} from './papers/deliveryHistoryPapers';
import {
  PENDING_DELIVERIES_INFO_FIELDS,
  PENDING_DELIVERIES_LINE_FIELDS,
  PENDING_DELIVERIES_PRESETS,
  pendingDeliveriesPaper,
} from './papers/pendingDeliveriesPapers';
import {
  PRODUCTION_REGISTER_INFO_FIELDS,
  PRODUCTION_REGISTER_LINE_FIELDS,
  PRODUCTION_REGISTER_PRESETS,
  productionRegisterPaper,
} from './papers/productionRegisterPapers';
import {
  BATCH_COSTING_INFO_FIELDS,
  BATCH_COSTING_LINE_FIELDS,
  BATCH_COSTING_PRESETS,
  batchCostingPaper,
} from './papers/batchCostingPapers';
import {
  MATERIAL_ISSUE_INFO_FIELDS,
  MATERIAL_ISSUE_LINE_FIELDS,
  MATERIAL_ISSUE_PRESETS,
  MATERIAL_ISSUE_PRODUCT_WISE_INFO_FIELDS,
  MATERIAL_ISSUE_PRODUCT_WISE_LINE_FIELDS,
  MATERIAL_ISSUE_PRODUCT_WISE_PRESETS,
  MATERIAL_ISSUE_SUMMARY_INFO_FIELDS,
  MATERIAL_ISSUE_SUMMARY_LINE_FIELDS,
  MATERIAL_ISSUE_SUMMARY_PRESETS,
  materialIssueProductWisePaper,
  materialIssueSlipPaper,
  materialIssueSummaryPaper,
} from './papers/materialIssuePapers';
import {
  ATTENDANCE_INFO_FIELDS,
  ATTENDANCE_LINE_FIELDS,
  ATTENDANCE_PRESETS,
  ATT_MONTHLY_INFO_FIELDS,
  ATT_MONTHLY_LINE_FIELDS,
  ATT_MONTHLY_PRESETS,
  DEPT_SALARY_INFO_FIELDS,
  DEPT_SALARY_LINE_FIELDS,
  DEPT_SALARY_PRESETS,
  EMPLOYEE_LIST_INFO_FIELDS,
  EMPLOYEE_LIST_LINE_FIELDS,
  EMPLOYEE_LIST_PRESETS,
  FESTIVAL_BONUS_INFO_FIELDS,
  FESTIVAL_BONUS_LINE_FIELDS,
  FESTIVAL_BONUS_PRESETS,
  LOAN_LEDGER_INFO_FIELDS,
  LOAN_LEDGER_LINE_FIELDS,
  LOAN_LEDGER_PRESETS,
  attendanceMonthlyPaper,
  attendanceSummaryPaper,
  departmentSalaryCostPaper,
  employeeListPaper,
  festivalBonusPaper,
  loanLedgerPaper,
} from './papers/hrmsPapers';
import {
  WAGE_SHEET_INFO_FIELDS,
  WAGE_SHEET_LINE_FIELDS,
  WAGE_SHEET_PRESETS,
  WAGE_SUMMARY_LINE_FIELDS,
  WAGE_SUMMARY_PRESETS,
  wageSheetPaper,
  wageSummaryPaper,
} from './papers/wageSheetPapers';
import {
  BUYER_DUES_INFO_FIELDS,
  BUYER_DUES_LINE_FIELDS,
  BUYER_DUES_PRESETS,
  INSTALLMENT_STATEMENT_INFO_FIELDS,
  INSTALLMENT_STATEMENT_LINE_FIELDS,
  INSTALLMENT_STATEMENT_PRESETS,
  SOLD_UNIT_INFO_FIELDS,
  SOLD_UNIT_LINE_FIELDS,
  SOLD_UNIT_PRESETS,
  UNIT_FITTINGS_INFO_FIELDS,
  UNIT_FITTINGS_LINE_FIELDS,
  UNIT_FITTINGS_PRESETS,
  UNIT_HANDOVER_INFO_FIELDS,
  UNIT_HANDOVER_LINE_FIELDS,
  UNIT_HANDOVER_PRESETS,
  buyerDuesPaper,
  installmentStatementPaper,
  soldUnitPaper,
  unitFittingsPaper,
  unitHandoverPaper,
} from './papers/realEstatePapers';
import {
  DUE_INSTALLMENT_INFO_FIELDS,
  DUE_INSTALLMENT_LINE_FIELDS,
  DUE_INSTALLMENT_PRESETS,
  LOW_STOCK_INFO_FIELDS,
  LOW_STOCK_LINE_FIELDS,
  LOW_STOCK_PRESETS,
  PRODUCT_LIST_INFO_FIELDS,
  PRODUCT_LIST_LINE_FIELDS,
  PRODUCT_LIST_PRESETS,
  PRODUCT_TRACKING_INFO_FIELDS,
  PRODUCT_TRACKING_LINE_FIELDS,
  PRODUCT_TRACKING_PRESETS,
  STOCK_ALERT_INFO_FIELDS,
  STOCK_ALERT_LINE_FIELDS,
  STOCK_ALERT_PRESETS,
  dueInstallmentPaper,
  lowStockPaper,
  productListPaper,
  productTrackingPaper,
  stockAlertPaper,
} from './papers/inventoryPapers';
import {
  APPROVAL_AUDIT_INFO_FIELDS,
  APPROVAL_AUDIT_LINE_FIELDS,
  APPROVAL_AUDIT_PRESETS,
  BANK_RECON_INFO_FIELDS,
  BANK_RECON_LINE_FIELDS,
  BANK_RECON_PRESETS,
  COLLECTION_SHEET_INFO_FIELDS,
  COLLECTION_SHEET_LINE_FIELDS,
  COLLECTION_SHEET_PRESETS,
  EMPLOYEE_COLLECTION_INFO_FIELDS,
  EMPLOYEE_COLLECTION_LINE_FIELDS,
  EMPLOYEE_COLLECTION_PRESETS,
  PL_DATE_WISE_INFO_FIELDS,
  PL_DATE_WISE_LINE_FIELDS,
  PL_DATE_WISE_PRESETS,
  approvalAuditPaper,
  bankReconciliationPaper,
  collectionSheetPaper,
  employeeCollectionPaper,
  plDateWisePaper,
} from './papers/accountsPapers';
import {
  BRANCH_CHALLAN_INFO_FIELDS,
  BRANCH_CHALLAN_LINE_FIELDS,
  BRANCH_CHALLAN_PRESETS,
  branchChallanPaper,
} from './papers/branchChallanPaper';
import {
  ALL_PRODUCT_REPORT_INFO_FIELDS,
  ALL_PRODUCT_REPORT_LINE_FIELDS,
  PRODUCT_REPORT_PAPER_LIST,
  isProductReportDocType,
  productReportInfoFields,
  productReportLineFields,
  productReportPaper,
  productReportPresets,
  type ProductReportDocType,
} from './papers/productReportPapers';

/**
 * Which paper. One renderer draws all of them; what differs is the field
 * catalogue each may draw from and the layout it starts out with.
 *
 * ⚠️ FOUR, AND THE LIST IS THE UNION OF TWO BRANCHES. Each grew this type on
 * its own -- one added the sales order, the other the hotel's two -- and
 * neither removed anything. A merge that kept one side would have deleted a
 * paper somebody is already saving layouts against, and the only symptom would
 * be "Unknown document type" on a screen that worked yesterday.
 *
 * ⚠️ `hotel_money_receipt` and `hotel_bill` are SEPARATE and must stay so. They
 * are different documents with different legal weight -- the VAT falls due on
 * the bill and not on the receipt (OPEN-12, settled 2026-08-26) -- and one type
 * serving both is how a receipt quietly acquires a tax line and becomes a VAT
 * invoice whatever the desk calls it.
 *
 * ⚠️ These strings are stored in print_templates.doc_type and are checked
 * against PrintTemplateController::DOC_TYPES. A new one needs a row in both
 * lists, and renaming one orphans every layout saved under the old name.
 */
import {
  QUOTATION_CONVERSION_INFO_FIELDS,
  QUOTATION_CONVERSION_LINE_FIELDS,
  QUOTATION_CONVERSION_PRESETS,
  QUOTATION_EXPIRING_INFO_FIELDS,
  QUOTATION_EXPIRING_LINE_FIELDS,
  QUOTATION_EXPIRING_PRESETS,
  QUOTATION_REGISTER_INFO_FIELDS,
  QUOTATION_REGISTER_LINE_FIELDS,
  QUOTATION_REGISTER_PRESETS,
  QUOTATION_REPORT_INFO_FIELDS,
  QUOTATION_REPORT_LINE_FIELDS,
  quotationConversionPaper,
  quotationExpiringPaper,
  quotationRegisterPaper,
} from './papers/quotationReportPapers';
import {
  IMPORT_LANDED_COST_INFO_FIELDS,
  IMPORT_LANDED_COST_LINE_FIELDS,
  IMPORT_LANDED_COST_PRESETS,
  importLandedCostPaper,
} from './papers/importLandedCostPaper';
import {
  IMPORT_REPORT_INFO_FIELDS,
  IMPORT_REPORT_LINE_FIELDS,
  importReportLineFields,
  importReportPaper,
  importReportPresets,
  isImportReportDocType,
} from './papers/importReportPapers';
import {
  CASH_RECEIVED_INFO_FIELDS,
  CASH_RECEIVED_LINE_FIELDS,
  CASH_RECEIVED_PRESETS,
  cashReceivedPaper,
} from './papers/cashReceivedPaper';

export type DocType =
  | 'cash_received'
  | 'import_landed_cost'
  | 'import_register'
  | 'import_supplier_due'
  | 'import_lc_status'
  | 'import_estimate_vs_actual'
  | 'import_supplier_lead_time'
  | 'import_product_history'
  | 'quotation_register'
  | 'quotation_expiring'
  | 'quotation_conversion'
  | 'sales_challan'
  | 'sales_order'
  | 'hotel_money_receipt'
  | 'hotel_bill'
  | 'sales_invoice'
  | 'purchase_invoice'
  | 'sales_return'
  | 'purchase_return'
  | 'sales_ledger'
  | 'purchase_ledger'
  | 'ledger'
  | 'ledger_details'
  | 'due_list'
  | 'order_transaction'
  | 'company_scheme_receivable'
  | 'company_scheme_receipts'
  | 'product_stock'
  | 'stock_details'
  | 'salary_sheet'
  | 'salary_wage_sheet'
  | 'salary_wage_summary'
  | 'salary_year_employee'
  | 'salary_year_month'
  | 'salary_statement'
  | 'salary_year_department'
  | 'salary_year_account'
  | 'quotation'
  | 'delivery_report'
  | 'customer_list'
  | 'order_list'
  | 'business_summary'
  | 'monthly_statement'
  | 'expense_report'
  | 'product_profit_loss'
  | 'product_profit_summary'
  | 'invoice_wise_profit'
  | 'trial_balance_level3'
  | 'trial_balance_level4'
  | 'profit_loss'
  | 'balance_sheet'
  | 'cash_flow_statement'
  | 'bank_information'
  | 'date_wise_total'
  | 'voucher_register'
  | 'general_ledger'
  | 'group_report'
  | 'customer_sales'
  | 'sales_summary'
  | 'sales_referrer'
  | 'return_ledger'
  | 'tiles_purchase'
  | 'cash_book'
  | 'cash_book_two_column'
  | 'bank_book'
  | 'daily_account_book'
  | 'cash_bank_received_payment'
  | 'project_cost'
  | 'project_income'
  | 'project_summary'
  | 'delivery_history'
  | 'pending_deliveries'
  | 'production_register'
  | 'production_costing'
  | 'material_issue_summary'
  | 'material_issue_product_wise'
  | 'material_issue'
  | 'dept_salary_cost'
  | 'loan_ledger'
  | 'festival_bonus'
  | 'attendance_summary'
  | 'attendance_monthly'
  | 'employee_list'
  | 'buyer_dues'
  | 'sold_unit_list'
  | 'unit_fittings'
  | 'unit_handover_list'
  | 'installment_statement'
  | 'low_stock'
  | 'stock_alert'
  | 'product_list'
  | 'product_tracking'
  | 'due_installment'
  | 'bank_reconciliation'
  | 'approval_audit'
  | 'profit_loss_date_wise'
  | 'somity_collection_sheet'
  | 'somity_employee_collection'
  | 'branch_challan'
  | BranchSomityDocType
  | LpgDocType
  | HalkhataDocType
  | ZakatDocType
  | ProductReportDocType;

/**
 * The papers the designer offers, in the order it offers them.
 *
 * ⚠️ Exported from here rather than written out in the designer, which is where
 * the hotel branch had put its own copy. Two lists is how a paper comes to
 * exist in the type and not in the dropdown -- or worse, the other way round.
 */
export const DOC_TYPES: { id: DocType; name: string; hint: string }[] = [
  {
    id: 'sales_challan',
    name: 'Delivery Challan',
    hint: 'What goes out with the goods.',
  },
  {
    id: 'sales_order',
    name: 'Order',
    hint: '',
  },
  {
    id: 'hotel_money_receipt',
    name: 'Hotel — Money Receipt',
    hint: '',
  },
  {
    id: 'hotel_bill',
    name: 'Hotel — Bill',
    hint: '',
  },
  {
    id: 'sales_invoice',
    name: 'Sales Invoice',
    hint: 'What the customer takes home with the goods.',
  },
  {
    id: 'purchase_invoice',
    name: 'Purchase Invoice',
    hint: 'What comes in with the goods, from the supplier.',
  },
  {
    id: 'sales_return',
    name: 'Sales Return',
    hint: 'What the customer hands back, and what was refunded for it.',
  },
  {
    id: 'purchase_return',
    name: 'Purchase Return',
    hint: 'What goes back to the supplier, and what was settled for it.',
  },
  {
    id: 'sales_ledger',
    name: 'Sales Ledger',
    hint: 'The report: many vouchers down one sheet, each with its own lines.',
  },
  {
    id: 'purchase_ledger',
    name: 'Purchase Ledger',
    hint: 'The report: many vouchers down one sheet, each with its own lines.',
  },
  {
    id: 'ledger',
    name: 'Ledger',
    hint: 'The account ledger: one account, a line per voucher, debit against credit, and the balance carried down.',
  },
  {
    id: 'ledger_details',
    name: 'Ledger Details',
    hint: 'The statement: one line per voucher, bought against sold, and a running balance.',
  },
  {
    id: 'due_list',
    name: 'Due List',
    hint: 'Who owes what as on a date, with how old the money is.',
  },
  {
    id: 'order_transaction',
    name: 'Order With Transaction',
    hint: 'One order, every voucher against it, and the balance carried down.',
  },
  {
    id: 'company_scheme_receivable',
    name: 'Company Scheme Receivable',
    hint: 'What each brand still owes, IMEI by IMEI, with the due date and days overdue.',
  },
  {
    id: 'company_scheme_receipts',
    name: 'Company Scheme Receipts',
    hint: 'What the brands paid: each receipt voucher and the IMEIs it paid for.',
  },
  {
    id: 'product_stock',
    name: 'Product Stock',
    hint: 'What is in hand: opening, what came in, what went out, and where it stands.',
  },
  {
    id: 'salary_sheet',
    name: 'Salary Sheet',
    hint: 'One month of salary for a branch, a row per employee.',
  },
  {
    id: 'salary_wage_summary',
    name: 'Monthly Wage Summary',
    hint: 'The last page of a department-wise wage sheet: a line for each department and the grand total.',
  },
  {
    id: 'salary_wage_sheet',
    name: 'Monthly Wage Sheet',
    hint: 'The A4 landscape wage sheet (six workers a page): pay heads, attendance, overtime, deductions and signatures.',
  },
  {
    id: 'salary_year_employee',
    name: 'Yearly Salary Sheet',
    hint: 'A year of net salary, a row per employee and a column per month.',
  },
  {
    id: 'salary_year_month',
    name: 'Yearly Salary Summary',
    hint: 'A year of salary, month by month.',
  },
  {
    id: 'salary_statement',
    name: 'Yearly Salary Statement',
    hint: "One employee's year, month by month. Each employee prints on a page of their own.",
  },
  {
    id: 'salary_year_department',
    name: 'Yearly Department Salary Cost',
    hint: 'Gross salary and bonus of each department, month by month.',
  },
  {
    id: 'salary_year_account',
    name: 'Employee Yearly Account',
    hint: "One employee's salary, bonus, loan and dues for the year on a page.",
  },
  {
    id: 'stock_details',
    name: 'Stock Details',
    hint: 'The same stocktake with each product’s rate and value beside it.',
  },
  {
    id: 'quotation',
    name: 'Quotation',
    hint: 'The price offer a customer gets before the sale: products, rates, VAT, validity and terms.',
  },
  {
    id: 'cash_received',
    name: 'Cash / Bank Received Voucher',
    hint: 'The 1- voucher: who paid, how much, the amount in words and the signatures.',
  },
  {
    id: 'import_landed_cost',
    name: 'Landed Cost Sheet',
    hint: 'Import: one file item by item, with each item’s landed cost and unit cost.',
  },
  {
    id: 'import_register',
    name: 'Import Register',
    hint: 'Import: every file in a period, its money and its voucher.',
  },
  {
    id: 'import_supplier_due',
    name: 'Import Supplier Due',
    hint: 'Import: what is still owed abroad, file by file.',
  },
  {
    id: 'import_lc_status',
    name: 'Import LC Status',
    hint: 'Import: each LC and how long it has left.',
  },
  {
    id: 'import_estimate_vs_actual',
    name: 'Import Estimate vs Actual',
    hint: 'Import: how far each cost ran from the estimate.',
  },
  {
    id: 'import_supplier_lead_time',
    name: 'Import Supplier Lead Time',
    hint: 'Import: how many days each supplier takes.',
  },
  {
    id: 'import_product_history',
    name: 'Import Product History',
    hint: 'Import: every time one product came in, at what price and cost.',
  },
  {
    id: 'quotation_register',
    name: 'Quotation Register',
    hint: 'The report: every quotation in a period, its status, total and the invoices made from it.',
  },
  {
    id: 'quotation_expiring',
    name: 'Quotations Expiring Soon',
    hint: 'The report: open quotations running out soon, and those already past their date.',
  },
  {
    id: 'quotation_conversion',
    name: 'Quotation Conversion Summary',
    hint: 'The report: how many quotations became sales in a period, and by whom.',
  },
  // The six LPG reports -- see papers/lpgPapers.ts.
  ...LPG_PAPER_LIST,
  // The three Digital Halkhata prints -- see papers/halkhataPapers.ts.
  ...HALKHATA_PAPER_LIST,
  // The Zakat Calculation -- see papers/zakatPaper.ts.
  ...ZAKAT_PAPER_LIST,
  // Six product reports -- see papers/productReportPapers.ts.
  ...PRODUCT_REPORT_PAPER_LIST,
  // Branch Transfer/Receive/Stock, Connected Member, Somity -- papers/branchSomityPapers.ts.
  ...BRANCH_SOMITY_PAPER_LIST,
  // See papers/deliveryReportPapers.ts.
  {
    id: 'delivery_report',
    name: 'Delivery Report',
    hint: 'Which invoices are fully delivered, which partly, and which not yet.',
  },
  // See papers/customerListPapers.ts.
  {
    id: 'customer_list',
    name: 'Customer List',
    hint: 'The Customer list screen: every party under its filters, with the balance total.',
  },
  // See papers/orderListPapers.ts. The Orders screen draws its table from it too.
  {
    id: 'order_list',
    name: 'Order List',
    hint: 'The Orders screen and its list print: every fact a field, any cell any facts, one per line.',
  },
  // The six financial / profit reports, papers/<name>Papers.ts. No saved layout = their own print.
  { id: 'business_summary', name: 'Business Summary', hint: 'Assets, Liabilities and Equity month by month, each with its total, then the Difference.' },
  { id: 'monthly_statement', name: 'Monthly Statement', hint: 'Cash receipts beside cash payments, credit transactions, bank totals and the profit summary.' },
  { id: 'expense_report', name: 'Expense Report', hint: 'Each expense head with opening, movement and closing as Dr and Cr.' },
  { id: 'product_profit_loss', name: 'Product Profit Loss', hint: 'Each product sold: purchase against sale and the effect.' },
  { id: 'product_profit_summary', name: 'Product Profit Summary', hint: 'One row per product: quantity, sales, cost and profit.' },
  { id: 'invoice_wise_profit', name: 'Invoice Wise Profit', hint: 'One row per sales invoice: amount, received, discount and profit.' },
  // The four statements -- see papers/trialBalancePapers.ts, profitLossPapers.ts,
  // balanceSheetPapers.ts and cashFlowStatementPapers.ts.
  { id: 'trial_balance_level3', name: 'Trial Balance', hint: 'The groups (ledgers under them in Detailed mode), Opening / Movement / Closing Dr and Cr, Grand Total and notes.' },
  { id: 'trial_balance_level4', name: 'Trial Balance Details', hint: 'One row per ledger, Opening / Movement / Closing Dr and Cr, and the Grand Total.' },
  { id: 'profit_loss', name: 'Profit & Loss Account', hint: 'Trading Account, Cost of Goods Sold and Net Profit or Loss Account, with the notes.' },
  { id: 'balance_sheet', name: 'Balance Sheet', hint: 'Assets, liabilities and equity by section, as a worksheet or a statement, with the notes.' },
  { id: 'cash_flow_statement', name: 'Cash Flow Statement', hint: 'Operating, investing and financing activities and the net change in cash (indirect method).' },
  // See papers/bankInformationPapers.ts, dateWiseTotalPapers.ts, voucherRegisterPapers.ts,
  // generalLedgerPapers.ts and groupReportPapers.ts.
  { id: 'bank_information', name: 'Bank Information', hint: 'Bank Information: each bank with its opening, received, payment and closing.' },
  { id: 'date_wise_total', name: 'Date-wise Total', hint: 'Date-wise Total: debit and credit per date, running totals and the balance.' },
  { id: 'voucher_register', name: 'Voucher Register', hint: 'Voucher Register: month by month, vouchers written, cash moved and cancelled.' },
  { id: 'general_ledger', name: 'General Ledger', hint: 'General Ledger: every account with its opening, voucher lines and closing.' },
  { id: 'group_report', name: 'Group Report', hint: 'Group Report: operating and purchase cost heads, month by month.' },
  // See papers/customerSalesPapers.ts, salesSummaryPapers.ts, salesReferrerPapers.ts,
  // returnLedgerPapers.ts and tilesPurchasePapers.ts.
  { id: 'customer_sales', name: 'Customer Sales', hint: 'Customer Sales Report: each customer and invoice, one row per product line.' },
  { id: 'sales_summary', name: 'Sales Summary', hint: 'Sales Summary Report: one row per buyer with sales, received and due.' },
  { id: 'sales_referrer', name: 'Sales Referrer', hint: 'Referrer report: what each referrer brought in, bills, value and discount.' },
  { id: 'return_ledger', name: 'Return Ledger', hint: 'Sales Return and Purchase Return ledgers: one row per return voucher.' },
  { id: 'tiles_purchase', name: 'Tiles Purchase', hint: 'Tiles Purchase Report: each purchase invoice with its tiles and commissions.' },
  // See papers/cashBankPapers.ts.
  { id: 'cash_book', name: 'Cash Book', hint: 'The Cash Book report: every cash voucher in the period, received and paid.' },
  { id: 'cash_book_two_column', name: 'Cash Book Two Column', hint: 'Cash and bank side by side, from Balance B/D to Balance C/D.' },
  { id: 'bank_book', name: 'Bank Book', hint: 'The Bank Book report: every bank voucher in the period, with its bank.' },
  { id: 'daily_account_book', name: 'Daily Account Book', hint: 'Receipts, payments, bank and mobile balances, and the closing figures.' },
  { id: 'cash_bank_received_payment', name: 'Cash & Bank (Received & Payment)', hint: 'Each account’s cash and bank received and paid, then bank by bank.' },
  // See papers/projectReportPapers.ts.
  {
    id: 'project_cost',
    name: 'Project Cost',
    hint: 'Real Estate -> Project Cost: one preset per tab; a layout prints the tab whose columns it uses.',
  },
  {
    id: 'project_income',
    name: 'Project Income',
    hint: 'Real Estate -> Project Income Report: one preset per tab; a layout prints the tab whose columns it uses.',
  },
  {
    id: 'project_summary',
    name: 'Project Summary',
    hint: 'Real Estate -> Project Summary: each project with expense, income, units, received and P&L.',
  },
  // See papers/deliveryHistoryPapers.ts.
  {
    id: 'delivery_history',
    name: 'Delivery History',
    hint: 'Orders -> Delivery History: one order, every delivery against it, with the totals.',
  },
  // See papers/pendingDeliveriesPapers.ts.
  {
    id: 'pending_deliveries',
    name: 'Pending Deliveries Report',
    hint: 'Orders with something still to deliver: one row per product line, In Total at the foot.',
  },
  // See papers/productionRegisterPapers.ts.
  {
    id: 'production_register',
    name: 'Production Register',
    hint: 'Manufacturing: one row per batch — output, quantity, expiry, material, allocated and true cost, unit cost, recipe, variance and status.',
  },
  // See papers/batchCostingPapers.ts.
  {
    id: 'production_costing',
    name: 'Batch Costing',
    hint: 'Manufacturing: one batch traced to its sources — the recipe against what was used, the inputs, consumed layers, allocated expenses and output layers.',
  },
  // See papers/materialIssuePapers.ts.
  { id: 'material_issue_summary', name: 'Materials Issue — Summary', hint: 'Every material’s received, issued and remaining quantities in the period.' },
  { id: 'material_issue_product_wise', name: 'Materials Issue — Product Wise', hint: 'One material’s purchases and issues in date order, with the balance carried.' },
  { id: 'material_issue', name: 'Material Issue Challan', hint: 'The issue slip: project, store, items issued, total quantity and signatures.' },
  // See papers/hrmsPapers.ts.
  { id: 'dept_salary_cost', name: 'Department Salary Cost', hint: 'Each department’s employees, salary, deduction, net, overtime and total cost.' },
  { id: 'loan_ledger', name: 'Loan Ledger', hint: 'One employee’s loan vouchers: received, payment and the installment they belong to.' },
  { id: 'festival_bonus', name: 'Festival Bonus', hint: 'One row per branch and bonus sheet: employees, bonus, paid and due.' },
  { id: 'attendance_summary', name: 'Attendance Summary', hint: 'Attendance grouped by shift or employee type: present, late, absent, leave and overtime.' },
  { id: 'attendance_monthly', name: 'Attendance Monthly Summary', hint: 'One row per employee: present, leave, absent, late, payable and deduction days.' },
  { id: 'employee_list', name: 'Employee List', hint: 'Every employee under the filters: serial, name, section, designation, grade and mobile.' },
  // See papers/realEstatePapers.ts.
  { id: 'buyer_dues', name: 'Buyer Dues', hint: 'Each sold unit’s total, received, due, installment count and overdue as on a date.' },
  { id: 'sold_unit_list', name: 'Customer Wise Sold Unit List', hint: 'Every buyer’s sold units and parking, with amount, total, received and due.' },
  { id: 'unit_fittings', name: 'Unit Fittings', hint: 'One unit’s fittings against what the buyer took, with the charge they leave.' },
  { id: 'unit_handover_list', name: 'Unit Handover', hint: 'Every unit’s sale price, received, due, landowner share, handover cost and state.' },
  { id: 'installment_statement', name: 'Installment Statement', hint: 'The schedule and the receipts against it, under section headings.' },
  // See papers/inventoryPapers.ts.
  { id: 'low_stock', name: 'Low Stock Products', hint: 'Products at or under their minimum: stock in, out and what is left.' },
  { id: 'stock_alert', name: 'Stock Alert', hint: 'Negative-stock or slow-moving products, with movement and how long they have sat.' },
  { id: 'product_list', name: 'Product List', hint: 'The Product screen’s list: name, category, unit, measurement and stock.' },
  { id: 'product_tracking', name: 'Product Tracking', hint: 'Each product’s receivable and payable movement, opening to closing.' },
  { id: 'due_installment', name: 'Due Installments', hint: 'Each unpaid or partly paid installment: amount, due, received and status.' },
  // See papers/accountsPapers.ts.
  { id: 'bank_reconciliation', name: 'Bank Reconciliation', hint: 'Every item not yet through the bank, with the book balance and what the bank should say.' },
  { id: 'approval_audit', name: 'Approval Audit', hint: 'Every attendance approval action with who took it, when, and the remarks.' },
  { id: 'profit_loss_date_wise', name: 'Profit & Loss (Date Wise)', hint: 'Purchase, sale, profit and loss day by day, with the totals.' },
  { id: 'somity_collection_sheet', name: 'Collection Sheet', hint: 'Each member’s sales, down payment, previous and this-month collection and balance.' },
  { id: 'somity_employee_collection', name: 'Employee Collection', hint: 'Each officer’s collection, percentage, grades, sales and outstanding.' },
  // See papers/branchChallanPaper.ts.
  { id: 'branch_challan', name: 'Branch Challan', hint: 'The branch transfer/receive challan: both branches, the receiver, the items and the signatures.' },
];

export type Align = 'left' | 'center' | 'right';

/** Where a cell's contents sit in a cell taller than they are. */
export type Valign = 'top' | 'middle' | 'bottom';

/** A label:value pair on the paper -- in the info block or among the totals. */
export type InfoItem = {
  /** Which value, by key from FIELD_CATALOG. */
  field: string;
  /** What this paper calls it. Empty keeps the catalogue's own name. */
  label?: string;
  /**
   * Leave the whole line off when the voucher has nothing for it, rather than
   * printing a label with blank beside it. Off for the fields somebody is meant
   * to fill in by hand at the gate.
   */
  hideIfEmpty?: boolean;
  /**
   * Leave the line off when it comes to the same figure as another one.
   *
   * ⚠️ For a total that only exists to show a SUBTRACTION. "Gross 3,600 / Net
   * Amount 3,600" on a bill nobody discounted says the same thing twice and
   * makes the reader look for the difference between them. With something taken
   * off, the two differ and both are worth printing.
   *
   * Compared as numbers, so 3,600 and 3,600.00 are the same figure. Only the
   * totals block honours it -- see TotalsBlock.
   */
  hideIfEqualTo?: string;
  /**
   * A rule across the line, above this one.
   *
   * ⚠️ Where a SUM happens, which is how a bill is read: the tax lines are
   * added to make the gross, the discount comes off to make the net, and what
   * was paid comes off to make what is owed. A rule over each of those three
   * says "the figures above this add up to this" without a word.
   *
   * Drawn only where the line is drawn -- a rule over a line hidden for having
   * nothing to say would be a rule under nothing.
   *
   * ⚠️ The tenant's switch, not the paper's: the designer draws a Line button on
   * every totals figure, and this is on only where they put it. The lines on the
   * default footer are set here too, but they are only the starting point --
   * they can be taken off one at a time.
   */
  ruleAbove?: boolean;
  /**
   * ⚠️ A LINE THAT ONLY MAKES SENSE WHERE ANOTHER LINE PRINTED.
   *
   * The owner's own case: a bill's "Net Tk." is worth showing where the party
   * already owed something -- the reader wants to see the net beside the old
   * balance and the grand total -- and is only noise on a party with no previous
   * due, where "Total 3,600 / Net Amount 3,600" says one thing twice. Naming
   * `previous_due` here means the net goes off the paper the moment that line
   * does, and comes back with it.
   *
   * ⚠️ OPT-IN, LINE BY LINE, and off unless a tenant sets it. Nothing in the
   * shipped defaults reads it, so a paper nobody has touched prints exactly as
   * it did; the switch is on the totals item in the designer, where a branch
   * that wants the pairing can add it and its neighbour that does not can leave
   * it alone. Every tenant's answer is stored in that tenant's own saved layout.
   *
   * ⚠️ MEASURED AGAINST WHAT WAS PRINTED, not against the voucher. The named
   * line may itself be off the paper for any of three reasons -- nothing to say,
   * the same figure as the line above it, or its own condition -- and this line
   * follows it in all three. A name that is on no line of this paper at all is
   * treated as satisfied: the tenant took that line away on purpose, and this
   * one should not disappear behind their back.
   *
   * Only the totals block honours it -- see TotalsBlock, which resolves a chain
   * of them.
   */
  hideUnlessShown?: string;
  /**
   * The three knobs of a rule: how it is drawn, and the paper on either side.
   *
   * Read by BOTH kinds of rule -- the `rule` field standing on its own in the
   * totals block, and the rule `ruleAbove` ties to the figure under it.
   *
   * ⚠️ They differ in their DEFAULT, and it is deliberate. A standalone rule has
   * `RULE_SPACE` of air either side, because a line between two lines of text
   * needs it to read as a rule rather than as an underline. A rule over a figure
   * has NONE, because that is how it was drawn before these were adjustable --
   * so a paper saved back then, with no margins stored, prints exactly as it did
   * rather than shifting every total down six pixels the moment it is opened.
   */
  ruleStyle?: 'solid' | 'dashed';
  /** Pixels of paper between the rule and the line above it. */
  ruleSpaceAbove?: number;
  /** Pixels of paper between the rule and the line below it. */
  ruleSpaceBelow?: number;
};

/** Pixels the rule stands clear of the lines around it, unless asked otherwise. */
export const RULE_SPACE = 6;

/** The pseudo-field that draws a rule of its own in the totals block. */
export const RULE_FIELD = 'rule';


/** One column of the product table. */
export type TableColumn = {
  field: string;
  label?: string;
  /** Share of the table width, in percent. Columns are normalised at render. */
  width?: number;
  align?: Align;
  /**
   * Where the cell sits in a row taller than it is.
   *
   * ⚠️ Left out on most columns on purpose. A row is as tall as its tallest
   * cell, and one column carrying a list -- a ledger voucher's products, three
   * lines of them -- makes every other cell in that row taller than its own
   * contents. The renderer's own rule (top for a list, middle for everything
   * else) is right for a figure beside two lines and wrong for one beside six,
   * and only the tenant knows which of the two they are looking at.
   *
   * Absent means that rule; set it and the column obeys.
   */
  valign?: Valign;
  /**
   * A second value, printed UNDER the first in the same cell.
   *
   * A hotel bill wants the room on one line and what the room offers beneath
   * it: "MB / 101 Deluxe Twin — 27th to 29th", then "AC, two single beds,
   * private bath, hot water, veranda and breakfast". That is one thing said in
   * two registers, not two columns -- a column of its own would put the
   * sentence beside the price and pull the table apart.
   *
   * ⚠️ It is a FIELD, not a fixed string. The sentence differs per row, and a
   * paper that typed it once would print the deluxe twin's description against
   * the single room below it.
   *
   * Empty on a row that has nothing to say, and then the line simply is not
   * drawn -- no blank second line, no cell taller than its neighbours.
   */
  subField?: string;
  /** Draw the second line in brackets, the way a note under a name reads. */
  subInBrackets?: boolean;
  /**
   * A composed column's colour per pattern line (index = line of the pattern),
   * a SCREEN_LINE_COLORS key or '' for none.
   *
   * ⚠️ SCREEN ONLY (owner, 2026-12-27): the web table paints these lines; the
   * paper never reads this and stays black. Offered on the Order List and the
   * Sales / Purchase Ledger, Ledger, Ledger Details and Cash Book (LINE_COLOR_DOC_TYPES).
   */
  lineColors?: string[];
  /**
   * A composed column's lines in bold (index = line of the pattern), on every
   * paper and on the web table alike (owner, 2026-12-29).
   */
  lineBold?: boolean[];
  /**
   * A heading over a run of columns -- "Deduction" over Loan, Stamp and
   * Other. Neighbouring columns with the same text share one cell above.
   */
  group?: string;
  /** The heading turned 90 degrees, read bottom to top -- for narrow figure columns. */
  vertical?: boolean;
  /** The cells under it turned the same way, the Grand Total included. */
  verticalText?: boolean;
  /**
   * For a COMPOSED column (product_flat / product_lines): HOW the product is
   * written, as the tenant writes it -- "{brand} {product_name} [({code})]".
   * Nobody can list in advance which of brand, group, category, name, code
   * and serial a shop puts on its bill, in what order, with what between
   * them, so the shop writes the sentence itself. See PRODUCT_TOKENS and
   * composeProduct() for the two rules.
   *
   * On a stacked column each line of the pattern is one line of the cell.
   * Absent means DEFAULT_PRODUCT_PATTERN -- what a layout saved before this
   * existed asked for.
   */
  pattern?: string;
  /**
   * ⚠️ THE LAYOUT NAMED THIS COLUMN DELIBERATELY, so the renderer must draw it
   * even where the paper's data has nothing to put in it.
   *
   * Set on read for the handful of line columns whose value may be absent from a
   * whole paper (measurement, packaging) -- see OPTIONAL_LINE_KEYS. Those are the
   * same columns the renderer would otherwise drop on its own account when every
   * row is blank (see the optionalLineFields filter in DocumentPrint), which is
   * right for the built-in default and wrong for a layout a tenant drew.
   *
   * Derived from the field name on every read, never stored on its own account:
   * a layout saved before this existed still earns it, and the built-in default
   * -- which never passes through normalizeTemplate -- does not.
   */
  explicit?: boolean;
};

/**
 * The facts a product pattern may name, each a line key the invoice adapters
 * fill. The order here is only the order of the buttons in the designer.
 */
export const PRODUCT_TOKENS: { key: string; name: string }[] = [
  { key: 'brand', name: 'Brand' },
  { key: 'category', name: 'Category' },
  { key: 'group', name: 'Group' },
  { key: 'product_name', name: 'Product Name' },
  { key: 'code', name: 'Code' },
  { key: 'description', name: 'Description' },
  // ⚠️ THE SAME FACT AS `description`, offered under the name a tenant looks
  // for. The product's own description is what the Product screen calls
  // "Product Description", and the invoices already carry it on the row as
  // `description` -- so this token is an ALIAS, not a second copy of the fact.
  // See sourceKeyFor() below.
  { key: 'product_description', name: 'Product Description' },
  { key: 'serial_no', name: 'Serial No' },
  // The warranty the invoice line carries ("365 day"), the same key the
  // product table's own Warranty column reads -- so it is a real row key, not
  // an alias, and shows the value the separate column would.
  { key: 'warranty', name: 'Warranty' },
];

/** All five naming facts, the broad thing first, one to a line. */
export const DEFAULT_PRODUCT_PATTERN = '{brand}\n{category}\n{group}\n{product_name}\n{serial_no}';

/**
 * A line field whose NAME differs from the row key that holds its value.
 *
 * ⚠️ AN ALIAS RATHER THAN A SECOND KEY. `product_description` is the product's
 * own description -- the fact every invoice adapter already lays on the row as
 * `description` -- so the catalogue offers the name a tenant looks for while
 * the value stays in the one place it has always been. Writing it as a second
 * key would be a duplicate of the same fact to keep in step on every paper; an
 * alias cannot drift, because there is nothing to keep in step.
 *
 * Every read of a line value goes through sourceKeyFor(): the composed product
 * patterns (resolvePattern) and a plain column or sub-field (DocumentPrint's
 * cell).
 */
export const LINE_KEY_ALIASES: Record<string, string> = {
  product_description: 'description',
};

/** The row key a line field's value lives under -- itself, or its alias. */
export const sourceKeyFor = (key: string): string => LINE_KEY_ALIASES[key] ?? key;

/**
 * The facts a DESCRIPTION pattern may name -- the parts the ledger's own
 * description is made of, offered one at a time so a shop may write that cell
 * in its own words: "{name} [{remarks}]", or the stack below, or the name and
 * the branch and nothing between them.
 *
 * These are the ADAPTER's row keys (ledgerDocumentData.ts), not catalogue line
 * fields, and that is on purpose: the parts of a description are not columns of
 * their own, and a key put in a catalogue is a key the flat by-key maps give to
 * every paper that shares it.
 */
export const DESCRIPTION_TOKENS: { key: string; name: string }[] = [
  { key: 'name', name: 'Entry Name' },
  { key: 'remarks', name: 'Remarks' },
  { key: 'branch_name', name: 'Branch' },
];

/** The description's parts, the ledger's own arrangement, one to a line. */
export const DEFAULT_DESCRIPTION_PATTERN = '{name}\n{remarks}\n{branch_name}';

/**
 * The parts a SALES / PURCHASE LEDGER's Product & Details cell is made of.
 *
 * The same idea as DESCRIPTION_TOKENS, over the other report: `coa_name` and
 * `notes` are scalars the adapters fill, and `products` is the LIST of that
 * voucher's product lines (salesLedgerDocumentData.ts). A pattern line that is
 * `{products}` alone stands for the list, one entry to a line; written inline
 * among other tokens it closes up onto that one line (see resolvePattern).
 *
 * ⚠️ NOT the invoice's PRODUCT_TOKENS. Brand, category, group, serial and the
 * rest are facts a voucher's row carries, and a ledger row -- one whole voucher,
 * many products -- has none of them. A product pattern here would print an
 * empty cell on every row for ever, which is exactly the bug this replaces: the
 * ledger's column used to be the composed `product_lines`, whose default named
 * those very facts.
 */
export const LEDGER_PRODUCT_TOKENS: { key: string; name: string }[] = [
  { key: 'coa_name', name: 'Account' },
  { key: 'products', name: 'Products (one per line)' },
  { key: 'vehicle_no', name: 'Vehicle No.' },
  { key: 'order_number', name: 'Order No.' },
  { key: 'order_notes', name: 'Order Note' },
  { key: 'notes', name: 'Notes' },
];

/** The ledger block, the adapter's own arrangement: account, products, note. */
// The vehicle line is optional: a voucher without one prints no empty line.
export const DEFAULT_LEDGER_PRODUCT_PATTERN =
  '{coa_name}\n{products}\n[Vehicle No: {vehicle_no}]\n{notes}';

/**
 * What each composed column writes when the tenant has not written a pattern.
 *
 * ⚠️ ONE TABLE, because the designer SHOWS this default in its box and the
 * renderer APPLIES it. Two copies of the same literal is a box promising one
 * thing and a paper printing another -- and a column whose shown default names
 * facts its own paper has not got (a product pattern on a ledger, a quantity on
 * a cash book) prints an empty cell for ever with nothing on screen to say why.
 */
export const COMPOSED_DEFAULTS: Record<string, string> = {
  product_flat: DEFAULT_PRODUCT_PATTERN,
  product_lines: DEFAULT_PRODUCT_PATTERN,
  own_format: '{qty} {unit}',
  description_format: DEFAULT_DESCRIPTION_PATTERN,
  product_details_format: DEFAULT_LEDGER_PRODUCT_PATTERN,
};

/**
 * What a new Own format column starts with on a paper whose rows are vouchers.
 * The general "{qty} {unit}" names nothing a voucher row has, so the column
 * printed blank until somebody rewrote it.
 */
export const OWN_FORMAT_DEFAULTS: Record<string, string> = {
  ledger: '{voucher_no}\n{voucher_date}\n{lg_name}\n{lg_remarks}',
  cash_book: '{cb_vr_no}\n{cb_vr_date}\n{cb_party}\n{cb_account}\n{cb_remarks}',
  bank_book: '{cb_vr_no}\n{cb_vr_date}\n{cb_party}\n{cb_account}\n{cb_remarks}',
  ...HALKHATA_OWN_FORMAT_DEFAULTS,
  zakat_report: ZAKAT_OWN_FORMAT_DEFAULT,
};

/** An Own format column with nothing written takes its paper's own start, where it has one. */
const withOwnFormatDefault = (columns: TableColumn[], docType: DocType): TableColumn[] =>
  columns.map((column) =>
    column.field === 'own_format' && !column.pattern?.trim() && OWN_FORMAT_DEFAULTS[docType]
      ? { ...column, pattern: OWN_FORMAT_DEFAULTS[docType] }
      : column,
  );

/** The pattern a composed column actually prints: its own, or its paper's default. */
export const composedPattern = (column: TableColumn): string =>
  column.pattern?.trim() || COMPOSED_DEFAULTS[column.field] || DEFAULT_PRODUCT_PATTERN;

/**
 * A column the renderer builds from its pattern rather than reads from one
 * key. The two product ones name the product's facts; `own_format` may name
 * ANY line field -- "{qty} / {unit}", "{product_name} @ {price}" -- and
 * `description_format` names the parts of a ledger's description. Each is
 * stacked wherever its pattern breaks a line.
 */
export const isComposedField = (key: string) =>
  key === 'product_flat' ||
  key === 'product_lines' ||
  key === 'own_format' ||
  key === 'description_format' ||
  key === 'product_details_format';

/**
 * One line of a pattern, written out for one row.
 *
 * Two rules, and only two:
 *   {key}      the row's value for that key, blank where it has none
 *   [ ... ]    an OPTIONAL stretch: kept, brackets off, when any token inside
 *              it has a value; dropped whole when none has -- so "[({code})]"
 *              prints "(A-17)" or nothing, never "()", and "[ - {code}]" takes
 *              its dash with it.
 * What is left is trimmed and its runs of spaces closed up, so a token that
 * came up blank in the middle of a line leaves no double space behind.
 */
export const resolvePattern = (
  line: string,
  row: any,
  // How a token's raw value is written -- the renderer hands in one that
  // separates thousands in a figure, so "{qty}" reads 1,500 and not 1500.
  write: (key: string, raw: any) => string = (_key, raw) => String(raw ?? '').trim(),
): string => {
  // ⚠️ A token may hold a LIST -- a ledger voucher's products -- and inline it
  // closes up onto one line, space-separated. The stacked case is composeProduct
  // below, which lays the same list out one entry to a line.
  const valueOf = (key: string) => {
    // An alias token ({product_description}) reads the key that holds the fact.
    const raw = row?.[sourceKeyFor(key.trim())];

    if (Array.isArray(raw)) {
      return raw
        .map((entry) => write(key.trim(), entry).trim())
        .filter(Boolean)
        .join(' ');
    }

    return write(key.trim(), raw).trim();
  };

  const optional = line.replace(/\[([^[\]]*)\]/g, (_match, inside: string) => {
    const filled = [...inside.matchAll(/\{([^{}]+)\}/g)].some(([, key]) => valueOf(key) !== '');
    return filled ? inside : '';
  });

  return optional
    .replace(/\{([^{}]+)\}/g, (_match, key: string) => valueOf(key))
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * The lines a composed column prints for one row, blank lines dropped: one
 * per line of the pattern on a stacked column, all of them run together on a
 * one-line column (the caller joins them).
 */
export const composeProduct = (
  row: any,
  column: TableColumn,
  write?: (key: string, raw: any) => string,
): string[] | null => {
  if (!isComposedField(column.field)) return null;

  const out: string[] = [];

  // An optional stretch that runs over several lines -- "[{name}\n{designation}]" -- reads
  // as each of its lines being optional on its own: a line shows when it has a value, and
  // the bracket never prints. (A stretch is only ever resolved within one line.)
  const pattern = composedPattern(column).replace(/\[([^\[\]]*\n[^\[\]]*)\]/g, (_all, inner: string) =>
    inner
      .split('\n')
      .map((line) => (line.trim() ? `[${line}]` : line))
      .join('\n'),
  );

  for (const line of pattern.split('\n')) {
    // A line that is ONE token holding a LIST -- the ledger's `{products}` --
    // stands for that list, one entry to a line, exactly as the adapter's own
    // `product_details_lines` would print it. Any other token is a single value.
    const solo = line.trim().match(/^\{([^{}]+)\}$/);
    const token = solo ? solo[1].trim() : '';
    const list = token ? row?.[token] : undefined;

    if (token && Array.isArray(list)) {
      list
        .map((entry) => (write ? write(token, entry) : String(entry ?? '')).trim())
        .filter(Boolean)
        .forEach((entry) => out.push(entry));
      continue;
    }

    const resolved = resolvePattern(line, row, write);
    if (resolved) out.push(resolved);
  }

  return out;
};

/**
 * A composed column whose cell is a stack: the product one, or any pattern with
 * a line break -- read off the pattern it will PRINT, not off the saved one, so
 * a column left blank stacks the way its own default stacks.
 */
export const isStackedComposed = (column: TableColumn) =>
  column.field === 'product_lines' ||
  ((column.field === 'own_format' ||
    column.field === 'description_format' ||
    column.field === 'product_details_format') &&
    composedPattern(column).includes('\n'));

export type SignatureItem = {
  /** The line under the rule -- "Received By", "ড্রাইভারের স্বাক্ষর". */
  label: string;
  /** Printed above the rule: a name the voucher holds, by field key. */
  field?: string;
};

export type BandType =
  | 'header'
  | 'title'
  | 'info'
  | 'table'
  | 'totals'
  | 'notes'
  | 'signature'
  | 'installments'
  | 'order_items'
  | 'spacer';

type BandBase = {
  /** Stable within a template; what drag-and-drop moves and React keys on. */
  id: string;
  type: BandType;
  show: boolean;
};

/**
 * The letterhead. It draws nothing itself -- PadPrinting already decides
 * between the branch's heading, the company's, an uploaded image and the blank
 * a pre-printed pad needs, and that decision belongs to Branch > Print Setup
 * rather than to every template that has a top.
 */
export type HeaderBand = BandBase & { type: 'header' };

export type TitleBand = BandBase & {
  type: 'title';
  text: string;
  align: Align;
  /** Multiplier on the document's own size, so one font control moves it all. */
  scale: number;
  underline: boolean;
};

export type InfoBand = BandBase & {
  type: 'info';
  columns: 1 | 2 | 3;
  /**
   * `rows` prints each field on its own labelled line -- the shape of a Bengali
   * order pad. `inline` runs them together, which is what a Delivery Challan
   * with four facts across the top wants.
   */
  layout: 'rows' | 'inline';
  /** Draw a box around each line, the way a printed pad does. */
  boxed: boolean;
  /**
   * How wide the label column stands, in `em`.
   *
   * Without it each label is as wide as its own word, so every value starts
   * wherever its label happened to end and the colons walk down the page in a
   * ragged line -- which is the first thing anybody notices about a pad that
   * was not printed by a press.
   *
   * In `em` rather than px or mm, so the column keeps its proportion to the
   * text when the document's size is changed. A width in px would hold its
   * measurement and lose its meaning: the same 90px is a roomy column at 10pt
   * and a cramped one at 16pt.
   *
   * `rows` layout only -- `inline` runs the fields together and has no column.
   */
  labelWidth: number;
  /**
   * Air above and below the text inside each row, in millimetres.
   *
   * This is what makes a row tall or short. A printed pad's rows are a fixed
   * depth chosen so a person can write in them with a pen; a challan that is
   * only read wants them tight, to fit more on the sheet.
   *
   * In millimetres because it is a distance on paper -- the same reason the
   * Blank Space band and the page margins are. The label column above is in
   * `em` instead, and the two units are not mixed carelessly: a label column
   * must keep its proportion to the text, and a row's depth must keep its
   * measurement against a ruler.
   *
   * `rows` layout only.
   */
  rowPadding: number;
  /**
   * Blank paper between one row and the next, in millimetres.
   *
   * Zero puts them flush, which for boxed rows means neighbours share an edge
   * and the block reads as one ruled table -- the look of the pad this started
   * as. Anything above zero separates them into distinct boxes, which is how a
   * pad from the press usually prints.
   *
   * `rows` layout only.
   */
  rowGap: number;
  items: InfoItem[];
};

export type TableBand = BandBase & {
  type: 'table';
  columns: TableColumn[];
  bordered: boolean;
  /** Repeat the column headings at the top of every page. */
  repeatHeader: boolean;
  /**
   * Blank lines added after the last product, so a short challan still fills
   * its table and nobody can add a line to it afterwards.
   */
  fillerRows: number;
  /**
   * A ruled row under the last product, footing the columns that have a total.
   *
   * ⚠️ It foots the columns the PAPER knows a total for -- not every column of
   * numbers. A rate column added up is nonsense, and a running balance added up
   * is worse than nonsense: it counts every earlier delivery again, and six
   * deliveries owing 24,01,810 foot as 84,03,048. See the totals map in
   * DocumentPrint, which is the only thing that knows the difference.
   *
   * Where it earns its place, it replaces a block of totals standing beside the
   * table: the same figures under their own headings, in one line rather than
   * four, and each one directly beneath the column it belongs to.
   */
  totalRow: boolean;
  /** What that row is called. "Grand Total" where nothing is said. */
  totalRowLabel: string;
  /**
   * Unit Fittings only: draw TWO tables from this one column set -- every
   * default line under the first title, then only the lines the buyer changed
   * under the second. Columns are split by side on their own (uf_new_* and
   * uf_charge belong to the change table; Item, Rate and the default figures
   * repeat there so a changed line can be read against what it replaced).
   */
  splitSides?: boolean;
  splitFirstTitle?: string;
  splitSecondTitle?: string;
  /**
   * The change table's own columns, when the branch has arranged them
   * differently from the defaults table. Absent = split the main set by side
   * (see unitFittingsColumns).
   */
  splitColumns?: TableColumn[];
};

/**
 * Unit Fittings' two-sided paper. `defaults` are the columns that describe what
 * the unit was given; `changes` are the buyer's side, plus Item and Rate so a
 * changed line can be read against what it replaced.
 */
export const unitFittingsColumns = (
  columns: TableColumn[],
  side: 'defaults' | 'changes',
): TableColumn[] =>
  side === 'defaults'
    ? columns.filter((column) => !column.field.startsWith('uf_new') && column.field !== 'uf_charge')
    : columns.filter(
        (column) =>
          column.field.startsWith('uf_new') ||
          column.field === 'uf_charge' ||
          ['sl', 'uf_item', 'uf_rate'].includes(column.field),
      );

/**
 * The Installment Details table -- a sale's own repayment schedule, printed
 * on its invoice.
 *
 * ⚠️ THE THREE COLUMNS ARE FIXED -- Sl, Due Date, Amount, reading
 * `installments[].due_date`/`installments[].amount` -- and a tenant may not
 * add, remove, or retarget one to a different field, unlike TableBand's
 * columns. What a tenant DOES get, from real-print feedback: the same
 * width-share and alignment a TableColumn already carries, plus the order
 * they print in -- so "Amount" can sit first, or "Due Date" can be centred,
 * without touching code. `columns` is a `TableColumn[]` for exactly that
 * reason: it is the same shape and the same width/align/reorder editor
 * TableBand already has, restricted to these three fields rather than a new
 * mechanism of its own.
 */
export type InstallmentBand = BandBase & {
  type: 'installments';
  /** "Installment Details" by default -- renameable like every other title. */
  title: string;
  bordered: boolean;
  /** Always exactly {field: 'sl'|'due_date'|'amount'}, in whatever order and
   *  width/align a tenant has set. See DEFAULT_INSTALLMENT_COLUMNS. */
  columns: TableColumn[];
  /**
   * Share of the page's printable width the WHOLE block stands, in percent --
   * 100 is edge to edge (within the page's own margins), a smaller share
   * leaves the rest of the row blank to its right. Left-aligned rather than
   * offering a side to dock it against: every existing use of this band
   * prints it before the totals and the signature, where the paper still
   * reads left to right, and a lone alignment control for a block nothing
   * else stands beside would be a knob with only one sensible position.
   */
  width: number;
};

export type TotalsBand = BandBase & {
  type: 'totals';
  align: Align;
  // 'boxes' -- each total in a box of its own, side by side across the page,
  // the label small above the figure: the row of four an order sheet opens
  // with (Order / Delivered / Received / Due).
  /**
   * `rows` stacks each total on its own labelled line -- the column of figures
   * a bill ends with, and what this band has always drawn.
   *
   * `inline` runs them across one line instead. An order sheet's four totals
   * take four lines and most of a hand's width of paper to say what fits on
   * one, and on a sheet that already runs to a second page for six deliveries
   * those lines are the difference.
   *
   * ⚠️ Not a global change to how totals draw. A hotel bill's column -- charges,
   * service, VAT, grand total, paid, due -- is read DOWNWARDS, each figure
   * against the one above it, and run together on one line it stops being a
   * reckoning and becomes a sentence. So it is the band that chooses, and the
   * default is what every existing paper already has.
   */
  layout: 'rows' | 'inline' | 'boxes';
  items: InfoItem[];
};

export type NotesBand = BandBase & {
  type: 'notes';
  text: string;
  align: Align;
  boxed: boolean;
};

export type SignatureBand = BandBase & {
  type: 'signature';
  items: SignatureItem[];
  /** How much air above the rules -- room for an actual signature. */
  space: number;
};

/**
 * Blank paper, on purpose.
 *
 * Nothing else on a template can leave a measured gap: every other band is as
 * tall as what is in it. That is wrong for the two things people actually ask
 * for -- room under the last line for a rubber stamp, and a push down the page
 * so the printed part lands under the letterhead of stationery that came from
 * the press. Both are "leave exactly this much paper here", which is what this
 * is, and a template may carry as many as it needs.
 *
 * Measured in millimetres rather than pixels. This is a distance on paper, and
 * it must not change when somebody changes the document's text size -- which is
 * exactly what a gap stated in ems or in lines would do.
 */
export type SpacerBand = BandBase & {
  type: 'spacer';
  /** Millimetres of blank paper. */
  height: number;
  /** Draw a faint rule through it -- a fold line, or a tear-off. */
  rule: boolean;
};

/**
 * The order's own products, each with what has been delivered of it -- the
 * "Order and delivery by product" table of a several-product order (a tiles
 * order of fifteen sizes and shades).
 *
 * Built the way InstallmentBand is: a second table with its own rows
 * (`order_items[]`), whose columns a tenant may reorder, resize, realign and
 * rename but not point at another field. Prints on the first page only.
 */
export type OrderItemsBand = BandBase & {
  type: 'order_items';
  title: string;
  bordered: boolean;
  columns: TableColumn[];
  /** A ruled row under the last product, footing the Amount column. */
  totalRow: boolean;
  width: number;
};

export type Band =
  | HeaderBand
  | TitleBand
  | InfoBand
  | TableBand
  | TotalsBand
  | NotesBand
  | SignatureBand
  | InstallmentBand
  | OrderItemsBand
  | SpacerBand;

export type PrintTemplate = {
  /** Bumped when the shape changes; normalise() migrates anything older. */
  version: 1;
  docType: DocType;
  /**
   * Which language the paper prints in.
   *
   * 'local' takes the Unicode local name (`*_local`) for the party and the
   * product lines wherever the data carries one, and falls back to the English
   * value when it does not. The labels themselves are the layout's own text,
   * so a Bangla paper is designed with Bangla labels -- this switch is about
   * the names and figures the books supply.
   *
   * Absent on every layout saved before this field existed, and read as 'en',
   * so no existing paper changes.
   */
  language?: 'en' | 'local';
  orientation: 'portrait' | 'landscape';
  /**
   * A4 unless the paper is meant to be a small receipt -- 'half' is exactly
   * the 210mm x 148.5mm sheet the old Electronics Sales Invoice's
   * half-portrait/half-landscape variants printed on. Defaults to 'a4' at
   * every construction site in this file, so the four papers that existed
   * before this field did are unaffected: nothing about a challan or a hotel
   * bill's page shrinks because a different paper started using this.
   */
  pageSize: 'a4' | 'half';
  fontSize: number;
  /**
   * Product lines per printed page. 0 keeps the whole document on one page,
   * which is what a challan of half a dozen lines wants.
   */
  rowsPerPage: number;
  /**
   * Millimetres of blank paper down the left and right edges.
   *
   * Measured from the edge of the sheet, not added to something else, so the
   * number a tenant types is the number they can hold a ruler against.
   *
   * They default to what every report in the app already prints at -- see
   * MARGIN_LEFT/MARGIN_RIGHT -- so a template saved before these existed comes
   * out of the printer exactly as it did. The left is the wider of the two
   * because the left edge is the one that gets punched and filed.
   *
   * Left and right only. The top and the bottom are the shared print
   * stylesheet's business: the foot is pinned a measured distance above the
   * paper edge for every report in the app together, and a template that could
   * move its own would be a report filed beside the others with its foot in a
   * different place. Room at the top of a particular challan is what a Blank
   * Space band is for.
   */
  marginLeft: number;
  marginRight: number;
  /** The app's standard foot -- software name, print time, page count. */
  showFooter: boolean;
  bands: Band[];
};

/**
 * What the shared print stylesheet already puts down each edge, in millimetres.
 *
 * PrintStyles gives every page an 10mm/8mm `@page` margin and then 8mm of
 * padding inside it. These are those two added up, which is the distance ink
 * actually starts from the edge of the paper today -- and therefore the only
 * defaults that leave existing challans unchanged.
 */
export const MARGIN_LEFT = 18;
export const MARGIN_RIGHT = 16;

/* ------------------------------------------------------------------ */
/* The field catalogue                                                 */
/* ------------------------------------------------------------------ */

export type FieldGroup =
  | 'party'
  | 'voucher'
  | 'transport'
  | 'product'
  | 'total'
  | 'manual'
  /** A rule of its own, rather than a figure with a label. */
  | 'rule'
  | 'line'
  /** The order's own terms -- what was agreed, and for how long. */
  | 'order'
  // The hotel's own. Kept apart from 'party' and 'voucher' rather than folded
  // in, because the picker is read by somebody looking for one thing: a desk
  // clerk hunting the guest's NID looks under Guest, not under Party.
  | 'guest'
  | 'stay'
  | 'bill'
  | 'receipt'
  | 'folio';

export type FieldDef = {
  key: string;
  /** What it is called before a tenant renames it. */
  name: string;
  group: FieldGroup;
  /** Right-aligned by default in a table, and summed in the totals band. */
  numeric?: boolean;
  /**
   * How the renderer prints it, where nothing in DocumentPrint's own switch
   * claims the key.
   *
   * Declared here rather than as another `case` because the switch was written
   * for one document and now serves three: a fourth would add twenty more
   * cases, and the twenty-first would be forgotten. The sales challan's fields
   * are untouched -- their cases still run first and behave exactly as they
   * always did.
   *
   *   money    a figure with thousand separators
   *   money2   the same, always to two decimals whatever the branch's
   *            decimal_places says -- hotel papers, where 156.52 is not 157
   *   date     DD/MM/YYYY, the way the desk reads a date
   *   words    the figure at `from`, spelled out
   *   percent  a rate as somebody says it -- "15%", "7.5%"
   *   count    a figure like money, but a whole count drops its ".00" (LPG cylinders)
   */
  format?: 'money' | 'money2' | 'date' | 'words' | 'percent' | 'count';
  /** For `format: 'words'` -- which key holds the figure to spell. */
  from?: string;
};

export const FIELD_GROUP_NAMES: Record<FieldGroup, string> = {
  party: 'Party',
  voucher: 'Voucher',
  transport: 'Transport',
  product: 'Products (as one line)',
  total: 'Totals',
  manual: 'Filled in by hand',
  rule: 'Rules & lines',
  line: 'Product line',
  order: 'Order terms',
  guest: 'Guest',
  stay: 'The stay',
  bill: 'Bill totals',
  receipt: 'This receipt',
  folio: 'Bill line',
};

/**
 * Every value a sales challan can print, and nothing else.
 *
 * The keys are the keys the challan-data endpoint answers with, so a template
 * naming a field the server does not send prints blank rather than breaking --
 * which is what should happen on a server whose database is a patch behind.
 */
export const FIELD_CATALOG: FieldDef[] = [
  // Who it goes to
  { key: 'party_name', name: 'Party Name', group: 'party' },
  { key: 'bangla_name', name: 'Party Name (Bangla)', group: 'party' },
  { key: 'idfr_code', name: 'Party Code', group: 'party' },
  { key: 'manual_address', name: 'Address', group: 'party' },
  { key: 'areas', name: 'Area', group: 'party' },
  { key: 'area_bangla', name: 'Area (Bangla)', group: 'party' },
  { key: 'somity_id', name: 'Somity No', group: 'party' },
  { key: 'mobile', name: 'Party Mobile', group: 'party' },
  // "হিসাব হবে" / "A/C-...". Not the customer -- the account the consignment is
  // charged against, which on a commission agent's challan is routinely a third
  // name. Filled at the gate by the challan dialog.
  { key: 'acc_name', name: 'Account (A/C)', group: 'party' },

  // Which paper this is
  { key: 'vr_no', name: 'Invoice No', group: 'voucher' },
  { key: 'vr_date', name: 'Invoice Date', group: 'voucher' },
  { key: 'order_no', name: 'Order / PO No', group: 'voucher' },
  // The source sales invoice's own handwritten pair -- its khata memo number
  // and date. A challan filed beside the book has to say which memo it went out
  // under, and the number the software allocated is not the one written in the
  // book. Read off the invoice and blank where it carries none: the system
  // voucher's own number and date are never put in their place.
  //
  // The date key is `manual_voucher_date`, the same one the sales invoice and
  // its returns already use -- one column, one name, so nothing here invents a
  // second field for the same fact.
  { key: 'manual_voucher_no', name: 'Manual Voucher No.', group: 'voucher' },
  { key: 'manual_voucher_date', name: 'Manual Voucher Date', group: 'voucher', format: 'date' },
  // The paper challan the gate wrote by hand, printed on the paper the
  // software prints. Null on every trade but Tiles and Sanitary -- see the
  // note on the sales invoice catalogue.
  { key: 'manual_challan_no', name: 'Manual Challan No', group: 'voucher' },
  { key: 'manual_challan_date', name: 'Manual Challan Date', group: 'voucher', format: 'date' },
  // The three pairs above, run onto ONE line each for a pad with no room for
  // two rows -- "3-260900001, 13/10/2026". Offered BESIDE the separate fields,
  // never in place of them: a saved layout keeps whichever it already names,
  // and a tenant picks the one that fits.
  { key: 'invoice_no_date', name: 'Invoice no & Date', group: 'voucher' },
  { key: 'memo_no_date', name: 'Memo no & Date', group: 'voucher' },
  { key: 'challan_no_date', name: 'Challan no & Date', group: 'voucher' },
  { key: 'created_by', name: 'Sales By', group: 'voucher' },
  /**
   * Whoever is printing, from the session -- not from the voucher.
   *
   * ⚠️ A DIFFERENT FACT FROM `created_by`, and both are worth having. The
   * voucher's creator prepared it; the person at the printer is the one whose
   * signature goes under the rule on THIS copy. A manager reprinting a clerk's
   * order signs their own name to it, and the clerk's name stays available for
   * a paper that wants to say who wrote the order in the first place.
   */
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'branch_address', name: 'Branch Address', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },

  // Who carried it
  { key: 'vehicle_no', name: 'Vehicle No', group: 'transport' },
  { key: 'driver_name', name: 'Driver Name', group: 'transport' },
  { key: 'driver_mobile', name: 'Driver Mobile', group: 'transport' },
  // "মোট ভাড়া". What the lorry is paid to carry it, agreed at the gate after
  // the invoice was raised -- so it is a figure on the challan, not a posting,
  // and nothing in the accounts reads it.
  { key: 'truck_fare', name: 'Truck Fare', group: 'transport', numeric: true },

  // The goods, written as one line each instead of as a table.
  //
  // A printed order pad does not have a product table -- it has "দ্রব্যের নাম :"
  // with a rule beside it, the way a pad from the press does. These are the
  // same product lines the table would draw, run together into a single value
  // so they can sit on such a line. A challan of one product reads as one name;
  // a challan of three reads as three, separated by commas, rather than
  // silently printing only the first.
  { key: 'product_names', name: 'Product Name(s)', group: 'product' },
  { key: 'product_categories', name: 'Category(s)', group: 'product' },
  { key: 'product_qty_list', name: 'Quantity with Unit', group: 'product' },
  { key: 'product_bag_list', name: 'Bag(s)', group: 'product' },
  { key: 'product_serials', name: 'Serial No(s)', group: 'product' },

  // A label with nothing beside it but a rule.
  //
  // Every pad has lines the software cannot fill -- the fare agreed at the
  // gate, the advance handed over, what is still owed. They are not in the
  // books and printing nothing against them is right; what the paper needs is
  // the label and somewhere to write. Add as many as the pad has, and name
  // each one on the row.
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },

  // What it adds up to
  { key: 'total_qty', name: 'Total Quantity', group: 'total', numeric: true },
  { key: 'total_bag', name: 'Total Bag', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'line_count', name: 'Number of Items', group: 'total', numeric: true },
  { key: 'amount_words', name: 'Amount In Words', group: 'total' },
];

/**
 * Every value a sales order can print.
 *
 * The keys are the ones normalizeOrderPrintPayload() in Orders.tsx settles on,
 * so a template naming one the server did not send prints blank rather than
 * breaking -- the same contract the challan catalogue keeps.
 *
 * Party fields keep the order's own names rather than the challan's. An order
 * is raised against `order_for`, not `party_name`, and inventing an alias so
 * the two catalogues could share a key would put a second name on one thing --
 * which is how a field ends up filled on one paper and blank on the other.
 */
export const ORDER_FIELD_CATALOG: FieldDef[] = [
  // Who it is for
  { key: 'order_for', name: 'Customer Name', group: 'party' },
  { key: 'address', name: 'Address', group: 'party' },
  { key: 'mobile', name: 'Mobile', group: 'party' },

  /* ⚠️ The three below are WORDS, not figures, and they are what lets one saved
     layout serve both kinds of order. ONE screen prints purchase orders and
     sales orders off the same template, so any heading fixed at "Sales" or
     "Customer" is wrong on half of them -- which is exactly what a purchase
     order headed "Sales Details" over a supplier's name was.

     They are worth more in a heading than in a value: a title, a label or a
     column heading naming one in braces -- "{order_type_label} Details",
     "{party_label}" -- gets this order's own word in its place. See caption()
     in DocumentPrint. Offered here as fields too, so the designer's own list
     tells a tenant the words exist. */
  { key: 'order_type_label', name: 'Purchase / Sales', group: 'party' },
  { key: 'party_label', name: 'Word for the party (Customer / Supplier)', group: 'party' },
  { key: 'received_label', name: 'Word for money in (Received / Payment)', group: 'party' },

  // Which paper this is
  { key: 'order_number', name: 'Order No', group: 'voucher' },
  { key: 'order_date', name: 'Order Date', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'branch_address', name: 'Branch Address', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  // ⚠️ The order paper keeps its OWN catalogue, so a field added to the challan's
  // never reaches it -- which is how its signature line came to offer no way of
  // naming anybody. Who is at the printer belongs on every paper that is signed.
  // Both facts, and see the note beside printed_by in FIELD_CATALOG for why:
  // the creator raised the order, the person at the printer signs this copy.
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'created_by', name: 'Prepared By (voucher)', group: 'voucher' },

  // What was agreed
  { key: 'product_name', name: 'Product Name', group: 'order' },
  { key: 'order_rate', name: 'Order Rate', group: 'order', numeric: true },
  { key: 'total_order', name: 'Order Quantity', group: 'order', numeric: true },
  { key: 'order_amount', name: 'Order Amount', group: 'order', numeric: true },
  { key: 'unit', name: 'Unit', group: 'order' },
  // The window the order runs for, already written as one string by the payload
  // -- "19/08/2026 to 20/08/2026" -- because that is how the desk says it.
  { key: 'duration', name: 'Duration', group: 'order' },
  { key: 'last_delivery_date', name: 'Last Delivery Date', group: 'order' },
  { key: 'delivery_location', name: 'Delivery Location', group: 'order' },
  // What the clerk typed as the account the money is expected to move through.
  // Free text, not a chart-of-accounts name, and blank on every order saved
  // before the field existed -- so a branch that puts it on their paper wants
  // hideIfEmpty on the row.
  { key: 'transaction_account', name: 'Transaction Account', group: 'order' },
  { key: 'contract_order_qty', name: 'Contract Quantity', group: 'order', numeric: true },
  { key: 'trx_quantity', name: 'Delivered Quantity', group: 'order', numeric: true },

  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },

  // What the deliveries add up to. total_qty and total_amount are the same two
  // the challan has; the other two are the order's own, and exist because its
  // table carries money received against each delivery.
  { key: 'total_qty', name: 'Total Quantity', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'total_received', name: 'Total Received', group: 'total', numeric: true },
  { key: 'total_due', name: 'Total Due', group: 'total', numeric: true },
  { key: 'line_count', name: 'Number of Deliveries', group: 'total', numeric: true },
  { key: 'amount_words', name: 'Amount In Words', group: 'total' },
];

/**
 * One delivery made against an order -- a row of the Sales Details table.
 *
 * `qty`, `price` and `amount` deliberately reuse the challan's line keys rather
 * than being called weight/rate/value. The renderer already separates thousands
 * in those three and already sums them, so borrowing the names means the order
 * table gets both for nothing; a private set of names would have meant teaching
 * the renderer the same lesson twice.
 */
export const ORDER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'vr_no', name: 'Inv. No.', group: 'line' },
  { key: 'date', name: 'Inv. Date', group: 'line' },
  { key: 'vehicle_no', name: 'Vehicle No.', group: 'line' },
  // How many products the invoice carried -- what a several-product order
  // shows in place of Quantity and Rate, which add 8*12 tiles to 16*16 ones.
  { key: 'item_count', name: 'Items', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'price', name: 'Rate', group: 'line', numeric: true },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'received', name: 'Received', group: 'line', numeric: true },
  // Running, not per row: what is still owed after this delivery and every one
  // above it. Worked out where the rows are built, because a renderer drawing
  // one cell cannot see the rows before it.
  { key: 'due', name: 'Due Amount', group: 'line', numeric: true },
];

/** The columns a product line can offer. `sl` is generated, not a data key. */
export const LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'category', name: 'Category', group: 'line' },
  { key: 'description', name: 'Description', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'qty_unit', name: 'Quantity + Unit', group: 'line' },
  { key: 'measurement_qty', name: 'Measurement', group: 'line', numeric: true },
  { key: 'measurement_unit', name: 'Measurement Unit', group: 'line' },
  // The measured figure and the unit it is measured in, in ONE cell --
  // "256.06 sqf". Offered beside the plain Measurement so a layout that already
  // prints the two apart is untouched, and so the designer's list says the
  // combined column exists.
  { key: 'measurement_qty_unit', name: 'Measurement + Unit', group: 'line' },
  { key: 'packaging_text', name: 'Packaging', group: 'line' },
  { key: 'bag', name: 'Bag', group: 'line', numeric: true },
  { key: 'price', name: 'Rate', group: 'line', numeric: true },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'serial_no', name: 'Serial No', group: 'line' },
  { key: 'warranty_days', name: 'Warranty', group: 'line' },
];

/* ------------------------------------------------------------------ */
/* The hotel's two papers                                              */
/* ------------------------------------------------------------------ */

/**
 * Who stayed, and when. Shared by the bill and the receipt, because a receipt
 * that does not name the stay is a slip of paper nobody can file.
 *
 * The keys are the keys App\Services\Hotel\HotelPaper answers with, so a
 * template naming a field an older server does not send prints blank rather
 * than breaking.
 */
const HOTEL_STAY_FIELDS: FieldDef[] = [
  // ⚠️ The guest and the booker are different people often enough to matter --
  // a company books, a driver sleeps. Both are offered, and a property prints
  // whichever its own paper names.
  { key: 'guest_name', name: 'Guest Name', group: 'guest' },
  { key: 'guest_mobile', name: 'Guest Mobile', group: 'guest' },
  { key: 'guest_nid', name: 'Guest NID', group: 'guest' },
  { key: 'guest_address', name: 'Guest Address', group: 'guest' },
  { key: 'guest_count', name: 'Guests Checked In', group: 'guest', numeric: true },
  { key: 'booker_name', name: 'Booked By', group: 'guest' },
  { key: 'booker_mobile', name: 'Booked By (Mobile)', group: 'guest' },
  // Whose name the bill is in: a name typed on the folio (§40 -- the guest's
  // employer, for a bill they will be reimbursed on) first, else the party the
  // bill was carried to or booked against. Empty when it is the guest's own.
  { key: 'billed_to', name: 'Billed To', group: 'guest' },
  // Who PAYS -- the party the bill is carried on or booked against -- on a
  // line of its own, because a bill made out to one company and owed by
  // another says two names. Empty where no party holds it.
  { key: 'bill_owed_by', name: 'On Account Of', group: 'guest' },

  { key: 'booking_no', name: 'Booking No', group: 'stay' },
  { key: 'booking_date', name: 'Booking Date', group: 'stay', format: 'date' },
  { key: 'booking_type', name: 'Booking Type', group: 'stay' },
  { key: 'booking_status', name: 'Status', group: 'stay' },
  { key: 'check_in_date', name: 'Check-in Date', group: 'stay', format: 'date' },
  { key: 'check_out_date', name: 'Check-out Date', group: 'stay', format: 'date' },
  // ⚠️ Nights, not days. Monday to Tuesday is ONE night and one night's rent,
  // and those two numbers being different is the commonest argument at a counter.
  { key: 'nights', name: 'Nights', group: 'stay', numeric: true },
  { key: 'room_list', name: 'Room(s)', group: 'stay' },
  { key: 'room_count', name: 'Number of Rooms', group: 'stay', numeric: true },
  { key: 'stated_adults', name: 'Adults (booked)', group: 'stay', numeric: true },
  { key: 'stated_children', name: 'Children (booked)', group: 'stay', numeric: true },

  { key: 'branch_name', name: 'Property', group: 'voucher' },
  { key: 'branch_address', name: 'Property Address', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  // For the accountant's copy -- the ledger entry this paper corresponds to.
  { key: 'voucher_no', name: 'Voucher No', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * The bill.
 *
 * ⚠️ `total_amount` and `amount_words` from the sales catalogue are DELIBERATELY
 * ABSENT. The renderer works those out by adding the line amounts up, which is
 * the EXACT figure -- and §6.3 rounds the bill ONCE on the whole total, so what
 * the guest is asked for is `bill_rounded`. Offering both would let a tenant put
 * a figure on the paper that disagrees with the till by up to fifty poisha, and
 * they would not find out until somebody counted the drawer.
 */
export const HOTEL_BILL_FIELDS: FieldDef[] = [
  // Who is at the printer. See the note beside it in FIELD_CATALOG.
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  // ⚠️ THE DAY THE BILL IS MADE, which is neither the day the stay was booked
  // (`booking_date`) nor either end of the stay. A property that shows Booking
  // Date on its paper needs this beside it, or the reader takes one date for
  // the other -- and it is this one the guest's accountant files the paper by.
  //
  // Read off the printer's clock, like `printed_at` below it, because nothing
  // on the folio stores a bill date: the bill is made when it is printed, which
  // at a counter is the moment of check-out. A REPRINT therefore carries the
  // day it was reprinted -- honest, and the same as the Print Time line every
  // paper already has. A fixed date would mean storing one, which is a column,
  // a migration and a decision about which moment to store; say the word if a
  // reprinted bill must keep its original date.
  { key: 'bill_date', name: 'Bill Date', group: 'bill', format: 'date' },
  ...HOTEL_STAY_FIELDS,

  { key: 'bill_base', name: 'Room & Charges', group: 'bill', numeric: true, format: 'money2' },
  // ⚠️ WHAT CAME OFF, and it comes off the GROSS -- after the service charge
  // and the VAT, which are both worked out on the room and charges. A guest
  // handed a bill for less than the tariff has to be able to see the
  // subtraction; a bill that quietly shows smaller rents cannot be checked
  // against the rate card.
  { key: 'bill_discount', name: 'Discount', group: 'bill', numeric: true, format: 'money2' },
  // Gross less discount, before the single rounding. `bill_rounded` is what is
  // actually asked for.
  { key: 'bill_net', name: 'Net (before rounding)', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_service_charge', name: 'Service Charge', group: 'bill', numeric: true, format: 'money2' },
  // ⚠️ On the BILL this is right and required -- the tax falls due here.
  { key: 'bill_vat', name: 'VAT', group: 'bill', numeric: true, format: 'money2' },
  // ⚠️ RATE BY RATE, as a sentence: "15% on 3,000.00 = 450.00; 5% on 800.00 =
  // 40.00". One bill carries several rates -- an air-conditioned room at 15%,
  // dinner at 5% -- and a single VAT figure cannot be checked by the guest's
  // accountant or by an officer. Empty on a bill with one rate, where the line
  // above already says it.
  { key: 'bill_vat_summary', name: 'VAT By Rate', group: 'bill' },
  // A discounted bill's own lines (2026-11-09) -- nought, and hidden, on any
  // other bill; see HotelPaper::bill.
  { key: 'bill_charges_incl', name: 'Charges VAT Incl. (discounted bill)', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_net_ex_vat', name: 'Net Excl. VAT (discounted bill)', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_vat_on_net', name: 'VAT On Net (discounted bill)', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_vat_on_net_rate', name: 'VAT On Net Rate', group: 'bill' },
  { key: 'bill_vat_on_net_2', name: 'VAT On Net, Other Rates', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_vat_on_net_2_rate', name: 'VAT On Net, Other Rates Rate', group: 'bill' },
  { key: 'bill_gross', name: 'Total (exact)', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_rounding', name: 'Rounding', group: 'bill', numeric: true, format: 'money2' },
  // What is actually asked for at the counter.
  { key: 'bill_rounded', name: 'Grand Total', group: 'bill', numeric: true, format: 'money2' },
  { key: 'bill_words', name: 'Grand Total In Words', group: 'bill', format: 'words', from: 'bill_rounded' },
  { key: 'bill_paid', name: 'Paid', group: 'bill', numeric: true, format: 'money2' },
  // A balance forgiven after check-out (bill-wise due). Comes off what is owed
  // like Paid does, so Grand Total - Paid - Written off = Balance Due.
  { key: 'bill_written_off', name: 'Written Off', group: 'bill', numeric: true, format: 'money2' },
  // Negative means the hotel is holding money over the bill, which is the
  // ordinary state of a booking with an advance and no nights billed yet.
  { key: 'bill_due', name: 'Balance Due', group: 'bill', numeric: true, format: 'money2' },
  { key: 'line_count', name: 'Number of Lines', group: 'bill', numeric: true },
];

/** One line of the bill. */
export const HOTEL_BILL_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'folio' },
  { key: 'description', name: 'Description', group: 'folio' },
  // The same line with the room's type in it. Offered beside the plain one so
  // that a paper already laid out goes on printing exactly what it printed
  // yesterday.
  { key: 'description_with_type', name: 'Description & Type', group: 'folio' },
  { key: 'charge_type', name: 'Charge Type', group: 'folio' },
  // The word the desk picked the charge by -- "Ticket", "Set Menu" -- rather
  // than the code behind it.
  { key: 'charge_type_name', name: 'Charge Name', group: 'folio' },
  // ⚠️ The second line of the description cell, whatever the row is: the
  // type's sentence, in brackets, under a room; the what-for, plain, under a
  // charge. The server writes the brackets, because only the row knows which
  // of the two it is -- so a column showing this must not add its own.
  { key: 'line_detail', name: 'Beneath the Name', group: 'folio' },
  // ⚠️ A row is one room over a RUN of nights, so its date is a FROM and a TO.
  // They are equal on a single night, and the description already reads as a
  // range -- these are for a property whose own paper wants them in columns.
  { key: 'stay_date', name: 'Date', group: 'folio', format: 'date' },
  { key: 'stay_date_to', name: 'Date To', group: 'folio', format: 'date' },
  { key: 'room', name: 'Room', group: 'folio' },
  // The room and what it is let as, in one phrase -- "MB / 101 Deluxe Twin".
  { key: 'room_with_type', name: 'Room & Type', group: 'folio' },
  { key: 'room_type', name: 'Room Type', group: 'folio' },
  // ⚠️ The TYPE's description, which is where a sentence true of every Deluxe
  // Twin belongs -- written once on the Room Types screen rather than onto
  // forty-four rooms, where the one with the typo prints it on a guest's bill.
  { key: 'room_type_description', name: 'Room Type Description', group: 'folio' },
  // ⚠️ WHAT THE ROOM IS, not what the line is. A bill naming "Deluxe 302" and
  // nothing else leaves the guest's own accountant with no record of what was
  // paid for. Offered rather than printed: neither is in any shipped layout, so
  // a paper that does not ask for them comes out exactly as it always did.
  //
  // ⚠️ And both read as the room stands TODAY, not as it stood on the night --
  // nothing here is stored against the folio. That is the honest answer for a
  // description and would be the wrong one for a rate, which is why rates are
  // read back from what was stored and these are not.
  { key: 'room_facilities', name: 'Room Facilities', group: 'folio' },
  { key: 'room_description', name: 'Room Description', group: 'folio' },
  { key: 'quantity', name: 'Quantity', group: 'folio', numeric: true },
  { key: 'unit_rate', name: 'Rate', group: 'folio', numeric: true, format: 'money2' },
  { key: 'base_amount', name: 'Amount', group: 'folio', numeric: true, format: 'money2' },
  { key: 'service_charge_rate', name: 'Service %', group: 'folio', numeric: true, format: 'percent' },
  { key: 'service_charge_amount', name: 'Service Charge', group: 'folio', numeric: true, format: 'money2' },
  // ⚠️ THE RATE, NOT THE MONEY, is what a line is best at saying. One bill
  // carries several -- 15% on an air-conditioned room, 7.5% on a fan one, 5% on
  // dinner -- and the guest's question is which rate applied to what. The money
  // is grouped by rate in the footing, where it can be divided back out and
  // checked; per line it never would be, because the VAT falls on the service
  // charge as well and 393.75 is not 15% of 2,500.
  { key: 'vat_rate', name: 'VAT %', group: 'folio', numeric: true, format: 'percent' },
  { key: 'vat_amount', name: 'VAT', group: 'folio', numeric: true, format: 'money2' },
  { key: 'line_total', name: 'Line Total', group: 'folio', numeric: true, format: 'money2' },
];

/**
 * The money receipt.
 *
 * ⚠️ NOT ONE TAX FIELD IN THE LIST, and that is the point of it being its own
 * catalogue. OPEN-12, settled 2026-08-26: VAT falls due when the BILL is made.
 * A receipt showing a VAT line becomes a VAT invoice whatever the desk calls
 * it, and the tax then falls due on money taken for a stay that has not
 * happened.
 *
 * Enforced by absence rather than by a warning: the fields are not offered in
 * the designer, and the server does not send them either. A note in a manual
 * would be obeyed for a year and then not.
 */
export const HOTEL_RECEIPT_FIELDS: FieldDef[] = [
  // Who is at the printer. See the note beside it in FIELD_CATALOG.
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  ...HOTEL_STAY_FIELDS,

  { key: 'payment_no', name: 'Receipt No', group: 'receipt' },
  { key: 'payment_date', name: 'Receipt Date', group: 'receipt', format: 'date' },
  { key: 'receipt_amount', name: 'Amount', group: 'receipt', numeric: true, format: 'money2' },
  { key: 'receipt_words', name: 'Amount In Words', group: 'receipt', format: 'words', from: 'receipt_amount' },
  // ⚠️ "Received" or "Refund". A refund is stored positive, so without this
  // word on the paper the two receipts are indistinguishable.
  { key: 'receipt_kind', name: 'Received / Refund', group: 'receipt' },
  { key: 'purpose', name: 'Purpose', group: 'receipt' },
  { key: 'method', name: 'Paid By', group: 'receipt' },
  { key: 'reference', name: 'Cheque / Txn No', group: 'receipt' },
  { key: 'payment_notes', name: 'Remarks', group: 'receipt' },
  // The guest's running position, which is what they usually ask about next.
  { key: 'advance_held', name: 'Total Held To Date', group: 'receipt', numeric: true, format: 'money2' },
];

/**
 * The Electronics Sales Invoice.
 *
 * Ported from ElectronicsSalesInvoicePrintBase.tsx's getSalesMeta(), which
 * this paper replaces. The three "extra charge" fields (tds/service
 * charge/carrying outward) keep their DYNAMIC names on purpose -- they are
 * whichever account the sale posted to coa4_id 41/198/42, named however the
 * tenant's own chart of accounts names it ("Installment Charge", "Delivery
 * Charge", whatever a branch actually calls it), not a fixed label. A
 * template names the AMOUNT field; the label the paper prints is read off
 * the sale itself, the same way `bill_vat_summary` already works on the
 * hotel bill.
 */
export const SALES_INVOICE_FIELD_CATALOG: FieldDef[] = [
  // Who it goes to
  { key: 'party_name', name: 'Customer Name', group: 'party' },
  { key: 'mobile', name: 'Customer Mobile', group: 'party' },
  { key: 'manual_address', name: 'Address', group: 'party' },

  // Which paper this is
  { key: 'vr_no', name: 'Invoice No', group: 'voucher' },
  { key: 'vr_date', name: 'Invoice Date', group: 'voucher', format: 'date' },
  { key: 'order_number', name: 'Order Number', group: 'voucher' },
  // "Ref: QT-2612-00001" when the invoice came from a quotation, else blank.
  { key: 'quotation_ref', name: 'Quotation Ref', group: 'voucher' },
  { key: 'delivery_location', name: 'Delivery Location', group: 'voucher' },
  { key: 'vehicle_no', name: 'Vehicle No', group: 'transport' },
  // The figures a Tiles and Sanitary shop writes beside the system's own --
  // its khata voucher, and the delivery challan that went out with the goods.
  // A trade with none of them sends null, which is what makes a hideIfEmpty
  // field on another trade's bill print nothing.
  { key: 'manual_voucher_no', name: 'Manual Voucher No', group: 'voucher' },
  { key: 'manual_voucher_date', name: 'Manual Voucher Date', group: 'voucher', format: 'date' },
  { key: 'manual_challan_no', name: 'Manual Challan No', group: 'voucher' },
  { key: 'manual_challan_date', name: 'Manual Challan Date', group: 'voucher', format: 'date' },
  // The three pairs above, run onto one line each -- "3-260900038, 11/10/2026".
  // The same three keys and the same renderer the Delivery Challan uses, so the
  // two papers cannot word them differently. Offered BESIDE the separate fields,
  // never in place of them: a saved layout keeps whichever it already names.
  { key: 'invoice_no_date', name: 'Invoice no & Date', group: 'voucher' },
  { key: 'memo_no_date', name: 'Memo no & Date', group: 'voucher' },
  { key: 'challan_no_date', name: 'Challan no & Date', group: 'voucher' },
  { key: 'created_by', name: 'Sales By', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'branch_address', name: 'Branch Address', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },

  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },

  // What it adds up to
  { key: 'grand_total', name: 'Total', group: 'total', numeric: true, format: 'money' },
  // The name is read off the sale's own chart of accounts -- see the note
  // above the catalogue. Empty on a sale with none, and the amount line
  // hides with it (TotalsBand already hides a zero money line).
  { key: 'tds_name', name: 'Extra Charge 1 -- Label', group: 'total' },
  { key: 'tds_amount', name: 'Extra Charge 1 -- Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'service_charge_name', name: 'Extra Charge 2 -- Label', group: 'total' },
  { key: 'service_charge_amount', name: 'Extra Charge 2 -- Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'carrying_outward_name', name: 'Extra Charge 3 -- Label', group: 'total' },
  { key: 'carrying_outward_amount', name: 'Extra Charge 3 -- Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'discount_amount', name: 'Discount', group: 'total', numeric: true, format: 'money' },
  { key: 'net_amount', name: 'Net Total', group: 'total', numeric: true, format: 'money' },
  { key: 'received_amount', name: 'Received', group: 'total', numeric: true, format: 'money' },
  { key: 'due_amount', name: 'Due', group: 'total', numeric: true, format: 'money' },
  // What the party owed BEFORE this bill, and what it owes once the bill is
  // added to it. The rule a paper draws between the two is not a new property
  // -- it is InfoItem.ruleAbove on the lower line, the same rule Net and Due
  // already stand under. `previous_due` is the server's own figure (the
  // party's balance before this voucher, the bill itself left out);
  // `final_due` is previous_due + this bill's own due, the running outstanding
  // the Tiles sales screen already totalled into its Total Tk.
  { key: 'previous_due', name: 'Previous Due', group: 'total', numeric: true, format: 'money' },
  { key: 'final_due', name: 'Final Due', group: 'total', numeric: true, format: 'money' },
  // ⚠️ ITS OWN KEY, because "Total" is already taken: `grand_total` above is the
  // product lines summed, which the paper prints as "Total Tk.". This is the
  // shop's own Grand Total -- what this bill comes to ON TOP OF what the party
  // already owed, so it is net + previous due and NOT final_due, which takes the
  // bill's due rather than its net.
  //
  // Summed in salesInvoiceDocumentData rather than here, beside the other two
  // derived dues: a renderer that did arithmetic would give the designer's own
  // preview a different answer from the paper whenever the sample and the
  // voucher disagreed.
  {
    key: 'net_plus_previous',
    name: 'Grand Total (Net + Previous Due)',
    group: 'total',
    numeric: true,
    format: 'money',
  },
  { key: 'amount_words', name: 'Net Amount in Word', group: 'total', format: 'words', from: 'net_amount' },
  // What is still owed on this bill, spelled out. Offered beside the net's own
  // words so a tenant may print either, both, or neither.
  { key: 'due_amount_words', name: 'Due Amount in Word', group: 'total', format: 'words', from: 'due_amount' },
  { key: 'line_count', name: 'Number of Items', group: 'total', numeric: true },
];

/** One product line of a sales invoice. */
export const SALES_INVOICE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'category', name: 'Category', group: 'line' },
  { key: 'brand', name: 'Brand', group: 'line' },
  { key: 'group', name: 'Group', group: 'line' },
  { key: 'code', name: 'Code', group: 'line' },
  // The product written the tenant's own way -- "{brand} {product_name}
  // [({code})]" -- as one line or as a stack. See TableColumn.pattern.
  { key: 'product_flat', name: 'Product — one line (own format)', group: 'line' },
  { key: 'product_lines', name: 'Product — stacked (own format)', group: 'line' },
  // Any facts at all, the tenant's way: "{qty} / {unit}", "{product_name} @ {price}".
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
  { key: 'description', name: 'Description', group: 'line' },
  // The product's own description, the field the Product screen calls "Product
  // Description". The SAME fact as `description` above -- an alias reading the
  // one row key, offered so a tenant finds it under the name they know (see
  // sourceKeyFor). Neither is in the built-in default, so adding this changes
  // no saved layout.
  { key: 'product_description', name: 'Product Description', group: 'line' },
  { key: 'serial_no', name: 'Serial No', group: 'line' },
  // The second line under the product name -- see TableColumn.subField.
  // "X day" the way the old component's getWarrantyInfo() read it.
  { key: 'warranty', name: 'Warranty', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'qty_unit', name: 'Quantity + Unit', group: 'line' },
  { key: 'measurement_qty', name: 'Measurement', group: 'line', numeric: true },
  { key: 'measurement_unit', name: 'Measurement Unit', group: 'line' },
  // The measured figure and its unit in one cell -- "256.06 sqf". The SAME key
  // and the SAME renderer the Delivery Challan uses, so the three papers cannot
  // word it differently. Offered beside the separate fields, never in place of
  // them.
  { key: 'measurement_qty_unit', name: 'Measurement + Unit', group: 'line' },
  { key: 'packaging_text', name: 'Packaging', group: 'line' },
  { key: 'price', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
];

/**
 * The Quotation -- a price offer, not a voucher. Nothing on it is posted.
 *
 * Party, branch, discount and total keys reuse the sales invoice's names
 * (same facts); the rest are the quotation's own. The keys are what
 * quotationDocument.ts fills from GET quotation/show/{id}. `net_amount` is the
 * quotation's total, so `amount_words` spells it with no rule of its own.
 */
export const QUOTATION_FIELD_CATALOG: FieldDef[] = [
  { key: 'party_name', name: 'Customer / Prospect Name', group: 'party' },
  { key: 'mobile', name: 'Mobile', group: 'party' },
  { key: 'manual_address', name: 'Address', group: 'party' },

  { key: 'quotation_no', name: 'Quotation No', group: 'voucher' },
  { key: 'revision', name: 'Revision', group: 'voucher' },
  { key: 'quotation_date', name: 'Quotation Date', group: 'voucher', format: 'date' },
  { key: 'valid_until', name: 'Valid Until', group: 'voucher', format: 'date' },
  { key: 'status_label', name: 'Status', group: 'voucher' },
  { key: 'terms', name: 'Terms & Conditions', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'created_by', name: 'Prepared By', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'branch_address', name: 'Branch Address', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },

  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },

  { key: 'subtotal', name: 'Subtotal', group: 'total', numeric: true, format: 'money' },
  { key: 'discount_amount', name: 'Discount', group: 'total', numeric: true, format: 'money' },
  { key: 'vat_amount', name: 'TDS / VAT', group: 'total', numeric: true, format: 'money' },
  // "(5%)" when the VAT / discount was typed as a percent, blank when Fixed --
  // a token in a totals label: "TDS / VAT {vat_percent_text} Tk.".
  { key: 'vat_percent_text', name: 'VAT %', group: 'total' },
  { key: 'discount_percent_text', name: 'Discount %', group: 'total' },
  { key: 'net_amount', name: 'Total', group: 'total', numeric: true, format: 'money' },
  { key: 'amount_words', name: 'Amount In Words', group: 'total', format: 'words', from: 'net_amount' },
  { key: 'line_count', name: 'Number of Items', group: 'total', numeric: true },
];

/** One product line of a quotation. VAT and discount are one amount each on the whole quote, not per line. */
export const QUOTATION_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'code', name: 'Code', group: 'line' },
  { key: 'description', name: 'Description', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'qty_unit', name: 'Quantity + Unit', group: 'line' },
  { key: 'price', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'amount', name: 'Line Total', group: 'line', numeric: true, format: 'money' },
];

/**
 * The Purchase Invoice. Ported from getPurchaseMeta() in
 * PurchaseInvoicePrintBase.tsx, which this paper replaces -- see the design
 * spec at docs/superpowers/specs/2026-09-20-purchase-invoice-print-designer-design.md.
 * No TDS/service-charge/carrying-outward and no installment plan -- a
 * purchase foots at Total, Discount, Net, Paid, Due and nothing else.
 */
export const PURCHASE_INVOICE_FIELD_CATALOG: FieldDef[] = [
  // Who it comes from
  { key: 'party_name', name: 'Supplier Name', group: 'party' },
  { key: 'mobile', name: 'Supplier Mobile', group: 'party' },
  { key: 'manual_address', name: 'Address', group: 'party' },

  // Which paper this is
  { key: 'vr_no', name: 'Voucher No', group: 'voucher' },
  { key: 'vr_date', name: 'Date', group: 'voucher', format: 'date' },
  { key: 'order_number', name: 'Purchase Order', group: 'voucher' },
  { key: 'delivery_location', name: 'Delivery Location', group: 'voucher' },
  { key: 'vehicle_no', name: 'Vehicle No', group: 'transport' },
  // ⚠️ THE SAME FOUR THE SALES INVOICE CARRIES, because they are the same four
  // columns on the same row: `main_trx_master.manual_voucher_no` and its three
  // siblings, written by whichever voucher screen the branch uses them on. A
  // purchase is a `main_trx_master` row like a sale is, so the supplier's own
  // khata number and the challan the goods came in under are read off it
  // exactly the way the customer's are -- see SALES_INVOICE_FIELD_CATALOG,
  // which the two returns also share.
  { key: 'manual_voucher_no', name: 'Manual Voucher No', group: 'voucher' },
  { key: 'manual_voucher_date', name: 'Manual Voucher Date', group: 'voucher', format: 'date' },
  { key: 'manual_challan_no', name: 'Manual Challan No', group: 'voucher' },
  { key: 'manual_challan_date', name: 'Manual Challan Date', group: 'voucher', format: 'date' },
  // The three compact pairs, on the same three keys and the same renderer the
  // Delivery Challan and the Sales Invoice use -- a purchase is a
  // `main_trx_master` row like a sale, so its voucher number, its date and the
  // supplier's two handwritten pairs come off the same columns.
  { key: 'invoice_no_date', name: 'Invoice no & Date', group: 'voucher' },
  { key: 'memo_no_date', name: 'Memo no & Date', group: 'voucher' },
  { key: 'challan_no_date', name: 'Challan no & Date', group: 'voucher' },
  { key: 'created_by', name: 'Prepared By', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'branch_address', name: 'Branch Address', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },

  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },

  // What it adds up to
  { key: 'total_amount', name: 'Total', group: 'total', numeric: true, format: 'money' },
  // The three charges a Tiles purchase bill can carry. Their NAMES come from
  // the accounts the bill posted to -- coa4 41, 42 and 197 -- the same way the
  // sales paper's three do, so the label is whatever the branch calls that head
  // ("TDS", "VAT", "Freight", ...) rather than a word fixed here. Listed under
  // the charge's everyday name rather than "Extra Charge 1/2/3", because this
  // paper's three are known and a designer list nobody can search is no use.
  { key: 'tds_name', name: 'TDS / VAT -- Label', group: 'total' },
  { key: 'tds_amount', name: 'TDS / VAT -- Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'service_charge_name', name: 'Service Charge -- Label', group: 'total' },
  { key: 'service_charge_amount', name: 'Service Charge -- Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'carrying_inward_name', name: 'Carrying Inward -- Label', group: 'total' },
  { key: 'carrying_inward_amount', name: 'Carrying Inward -- Amount', group: 'total', numeric: true, format: 'money' },
  { key: 'discount_amount', name: 'Discount', group: 'total', numeric: true, format: 'money' },
  { key: 'net_amount', name: 'Net Total', group: 'total', numeric: true, format: 'money' },
  { key: 'paid_amount', name: 'Paid', group: 'total', numeric: true, format: 'money' },
  { key: 'due_amount', name: 'Due', group: 'total', numeric: true, format: 'money' },
  { key: 'amount_words', name: 'Net Amount in Word', group: 'total', format: 'words', from: 'net_amount' },
  // What is still owed on this bill, spelled out. Offered beside the net's own
  // words so a tenant may print either, both, or neither.
  { key: 'due_amount_words', name: 'Due Amount in Word', group: 'total', format: 'words', from: 'due_amount' },
  { key: 'line_count', name: 'Number of Items', group: 'total', numeric: true },
];

/** One product line of a purchase invoice. */
export const PURCHASE_INVOICE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'category', name: 'Category', group: 'line' },
  { key: 'brand', name: 'Brand', group: 'line' },
  { key: 'group', name: 'Group', group: 'line' },
  { key: 'code', name: 'Code', group: 'line' },
  { key: 'product_flat', name: 'Product — one line (own format)', group: 'line' },
  { key: 'product_lines', name: 'Product — stacked (own format)', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
  { key: 'description', name: 'Description', group: 'line' },
  // Full parity with the sales invoice's product table: the same
  // "Product Description" name over the product's own description, an alias
  // for the `description` key above (see sourceKeyFor). Warranty is already
  // here, and both are off in the built-in default.
  { key: 'product_description', name: 'Product Description', group: 'line' },
  { key: 'serial_no', name: 'Serial No', group: 'line' },
  { key: 'warranty', name: 'Warranty', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'qty_unit', name: 'Quantity + Unit', group: 'line' },
  // Measurement and packaging, the same columns and the same renderer the Sales
  // Invoice and the Delivery Challan offer. The combined "Meas." cell reads the
  // same key as those two.
  { key: 'measurement_qty', name: 'Measurement', group: 'line', numeric: true },
  { key: 'measurement_unit', name: 'Measurement Unit', group: 'line' },
  { key: 'measurement_qty_unit', name: 'Measurement + Unit', group: 'line' },
  { key: 'packaging_text', name: 'Packaging', group: 'line' },
  { key: 'price', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
];

/* ------------------------------------------------------------------ */
/* The two ledgers                                                     */
/* ------------------------------------------------------------------ */

/**
 * The two facts a ledger knows that no voucher does.
 *
 * Deliberately short. A ledger's info block is a report heading -- which
 * period, which account, which product -- and everything else on it (the
 * branch, who is printing, a blank line) is already in the challan's own
 * catalogue, which `fieldsFor` hands over whole. Writing those out again here
 * would be a second definition of `branch_name` to keep in step with the
 * first, and this file's flat by-key maps resolve to whichever came last.
 */
export const LEDGER_INFO_FIELDS: FieldDef[] = [
  { key: 'report_range', name: 'Report Date', group: 'voucher' },
  { key: 'ledger_account', name: 'Account', group: 'party' },
  { key: 'ledger_product', name: 'Product', group: 'product' },
  { key: 'total_discount', name: 'Total Discount', group: 'total', numeric: true },
  { key: 'total_received', name: 'Total Received', group: 'total', numeric: true },
  { key: 'total_balance', name: 'Total Balance', group: 'total', numeric: true },
];

/**
 * A ledger row: one voucher, with its own product lines inside its cells.
 *
 * ⚠️ The `*_lines` fields are ARRAYS of ready-made strings, not numbers. Today's
 * ledger paper prints a voucher as a block -- the party, then a product per
 * line, then that product's quantity under it, its rate under that -- and a
 * table cell holding one value cannot say that. They are the same lines the
 * bespoke print draws, handed over as lines rather than flattened, and
 * DocumentPrint draws each on its own row. Kept out of the numeric columns on
 * purpose: nobody wants a column of product names footed.
 *
 * ⚠️ The flat `qty`/`amount`/`discount`/`received`/`balance` beside them are the
 * row's own figures -- what the screen's columns show -- and they are what the
 * Grand Total row adds up. `balance`, never `due`: DocumentPrint computes a
 * `total_due` as amount less received, which is the right footing for a running
 * order balance and the wrong one for a ledger, where a discount comes off as
 * well. `total_balance` is a plain sum of this column.
 *
 * ⚠️ PRODUCT & DETAILS IS OFFERED THREE WAYS, and NONE of them is the invoice's
 * composed `product_lines`. That key names the product's own facts (brand,
 * category, serial) and is resolved by pattern off the row; a ledger row carries
 * an ARRAY of ready-made lines instead, so a `product_lines` column on this
 * paper composed to nothing and printed blank -- the bug this replaces. The
 * three here are the same three the plain Ledger offers its Description:
 * `product_details_lines` (the block, one entry per line), `product_details_flat`
 * (the same block closed onto one line) and `product_details_format` (the
 * tenant's own arrangement of {coa_name} / {products} / {vehicle_no} / {notes}).
 */
export const LEDGER_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'challan_no', name: 'Challan / Invoice No', group: 'line' },
  { key: 'challan_date', name: 'Date', group: 'line' },
  { key: 'coa_name', name: 'Account', group: 'line' },
  // The challan's own key, reused: DocumentPrint already writes it as a plate.
  { key: 'vehicle_no', name: 'Vehicle No.', group: 'line' },
  { key: 'order_number', name: 'Order No.', group: 'line' },
  { key: 'order_notes', name: 'Order Note', group: 'line' },
  { key: 'product_details_lines', name: 'Product & Details (multi line)', group: 'line' },
  { key: 'product_details_flat', name: 'Product & Details (one line)', group: 'line' },
  { key: 'product_details_format', name: 'Product & Details (own format)', group: 'line' },
  { key: 'qty_lines', name: 'Quantity (one per line)', group: 'line' },
  { key: 'rate_lines', name: 'Rate (one per line)', group: 'line' },
  { key: 'amount_lines', name: 'Amount (one per line)', group: 'line' },
  { key: 'notes', name: 'Notes', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true, format: 'money' },
  { key: 'discount', name: 'Discount', group: 'line', numeric: true },
  { key: 'received', name: 'Received', group: 'line', numeric: true },
  { key: 'balance', name: 'Balance', group: 'line', numeric: true },
  // Any facts, on as many lines as wanted -- "{challan_no}\n{challan_date}" -- the
  // screen draws it too (paperScreenColumns.tsx).
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/**
 * The sales ledger's own list: the shared ledger fields, each product's unit
 * beside its quantity, and the bill charges. Unit is the sales side's only:
 * the purchase rows carry no unit, so the column would print blank there.
 */
export const SALES_LEDGER_LINE_FIELDS: FieldDef[] = [
  ...LEDGER_LINE_FIELDS.filter((f) => f.key !== 'discount').flatMap((f) =>
    f.key === 'qty_lines' ? [f, { key: 'unit_lines', name: 'Unit (one per line)', group: 'line' }] : [f],
  ),
  { key: 'service_charge', name: 'Service Charge', group: 'line', numeric: true },
  { key: 'transportation', name: 'Transportation', group: 'line', numeric: true },
  { key: 'tds_vat', name: 'TDS / VAT', group: 'line', numeric: true },
  { key: 'discount', name: 'Discount', group: 'line', numeric: true },
];

/** The purchase ledger's own list: the shared ledger fields plus the bill charges. */
export const PURCHASE_LEDGER_LINE_FIELDS: FieldDef[] = [
  ...LEDGER_LINE_FIELDS.filter((f) => f.key !== 'discount'),
  { key: 'service_charge', name: 'Service Charge', group: 'line', numeric: true },
  { key: 'transportation', name: 'Transportation', group: 'line', numeric: true },
  { key: 'tds_vat', name: 'TDS / VAT', group: 'line', numeric: true },
  { key: 'discount', name: 'Discount', group: 'line', numeric: true },
];

/**
 * Ledger Details -- the customer/supplier statement.
 *
 * Held apart from the two ledgers above rather than folded in with them: those
 * print a voucher's PRODUCTS, and this one prints the voucher itself -- what
 * was bought against what was sold, debit against credit, and the balance
 * carried down. The two have no field in common but Sl and the date.
 *
 * ⚠️ THERE IS NO `total_amount`, `total_qty`, `total_bag` OR `total_due` HERE,
 * and this catalogue is therefore NOT built on top of FIELD_CATALOG the way the
 * ledgers' is. Those four resolve, they resolve to nought, and they resolve to
 * nought silently: this report's rows carry no `qty`, no `amount` and no
 * `received`, so a total the catalogue offered would print 0 across a
 * statement somebody is reconciling against. What is offered below is what
 * this adapter actually fills, and nothing else.
 */
export const LEDGER_DETAILS_INFO_FIELDS: FieldDef[] = [
  // Who the statement is for.
  { key: 'party_name', name: 'Party Name', group: 'party' },
  { key: 'mobile', name: 'Party Mobile', group: 'party' },
  { key: 'manual_address', name: 'Address', group: 'party' },
  { key: 'ledger_page', name: 'Ledger Page', group: 'party' },

  // What it was filtered to. `ledger_product` is the same key the two ledgers
  // above use and means the same thing on all three -- the product a report was
  // narrowed to -- so a tenant who knows one knows the other. `report_trx_type`
  // is this paper's own: an account statement is routinely pulled for sales
  // only or purchases only, and the paper has to say which.
  { key: 'ledger_product', name: 'Product', group: 'product' },
  { key: 'report_trx_type', name: 'Transaction Type', group: 'voucher' },
  { key: 'report_range', name: 'Report Date', group: 'voucher' },

  /**
   * The two ends of the statement, and NOT totals.
   *
   * ⚠️ Neither is a sum of the column above it. Opening is what the account
   * stood at before the first row and closing is where the running balance
   * finished -- the server's own figures, handed over in `basic`, which is why
   * they carry a format and no `total_` prefix. A totals band reads a
   * `total_`-prefixed key off the table; these two it reads off the voucher,
   * and they print the same on page one as on page nine.
   */
  { key: 'opening_balance', name: 'Opening Balance', group: 'total', numeric: true, format: 'money' },
  { key: 'closing_balance', name: 'Closing Balance', group: 'total', numeric: true, format: 'money' },

  // What the table comes to. Plain sums of the columns of the same name, read
  // by the Grand Total row and by a totals band alike.
  { key: 'total_pur_qty', name: 'Total Purchase Quantity', group: 'total', numeric: true },
  { key: 'total_sal_qty', name: 'Total Sales Quantity', group: 'total', numeric: true },
  { key: 'total_pur_total', name: 'Total Purchase Value', group: 'total', numeric: true },
  { key: 'total_sal_total', name: 'Total Sales Value', group: 'total', numeric: true },
  { key: 'total_inv_amt', name: 'Total Inv. Amt', group: 'total', numeric: true },
  { key: 'total_debit', name: 'Total Debit', group: 'total', numeric: true },
  { key: 'total_credit', name: 'Total Credit', group: 'total', numeric: true },

  // The same handful of generic keys every catalogue carries, worded as the
  // challan words them: one answer in the flat maps is the point of them.
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * A statement row: one voucher, and the two sides of it.
 *
 * ⚠️ `running_balance`, NEVER `balance`. DocumentPrint's totals map holds a
 * `total_balance` -- a plain sum of a column called `balance`, added for the two
 * ledgers, where a balance is what a voucher left owing. Here the balance is
 * carried DOWN the page: adding the column up counts every earlier row again
 * and foots the statement at a figure nothing on it says. Naming it
 * `running_balance` leaves the column out of that map, so the Grand Total row
 * draws no figure under it -- which is the honest answer for a running column.
 *
 * ⚠️ `vehicle_no` is the challan's key, reused, because it is the same fact and
 * DocumentPrint already formats it the way a plate is written. This report's
 * own word for it is Truck, and the column's label says so.
 *
 * ⚠️ `voucher_no` AND `description_flat` ARE NEW KEYS RATHER THAN THE OBVIOUS
 * ONES. A statement row is a voucher of any of half a dozen kinds, and calling
 * its number `vr_no` would have put this paper's wording on the challan's
 * column of the same name -- the flat maps answer by key alone, last catalogue
 * in wins, and a rename nobody asked for is still a rename. `sl` and
 * `vehicle_no` are shared because their wording IS the shared one.
 */
export const LEDGER_DETAILS_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'voucher_no', name: 'Voucher No', group: 'line' },
  { key: 'voucher_date', name: 'Voucher Date', group: 'line' },
  { key: 'description_lines', name: 'Description (multi line)', group: 'line' },
  { key: 'description_flat', name: 'Description (one line)', group: 'line' },
  { key: 'vehicle_no', name: 'Vehicle No.', group: 'line' },
  { key: 'pur_qty', name: 'Purchase Quantity', group: 'line', numeric: true },
  { key: 'sal_qty', name: 'Sales Quantity', group: 'line', numeric: true },
  { key: 'rate', name: 'Rate', group: 'line', numeric: true },
  { key: 'pur_total', name: 'Purchase Value', group: 'line', numeric: true },
  { key: 'sal_total', name: 'Sales Value', group: 'line', numeric: true },
  { key: 'inv_amt', name: 'Inv. Amt', group: 'line', numeric: true },
  { key: 'debit', name: 'Debit', group: 'line', numeric: true },
  { key: 'credit', name: 'Credit', group: 'line', numeric: true },
  { key: 'running_balance', name: 'Balance', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/**
 * The plain Ledger -- one COA account's own book, debit against credit.
 *
 * Held apart from Ledger Details: that paper is a PARTY's statement, bought
 * against sold with a rate and a quantity on every voucher; this one is an
 * ACCOUNT's ledger, which on a chart-of-accounts system is routinely a bank,
 * a cash box or an expense head as often as it is a customer -- so it prints
 * debit, credit and a balance and nothing that assumes a product was sold.
 *
 * ⚠️ NOTHING HERE IS OFFERED THAT THIS REPORT CANNOT FILL. The endpoint behind
 * the screen (ReportsController::ledgerApi) answers with the account's own
 * posted lines -- the account, the voucher, its date, the remark, the branch,
 * debit, credit -- and joins no per-line inventory detail at all: whatever
 * products a voucher carried reach the paper as TEXT, inside the description
 * the server composes. So a product, brand, quantity, rate or amount column on
 * this paper would be a button that prints an empty cell on every row for ever,
 * and a trial of it costs a tenant the afternoon it takes to work out that the
 * data is not there. They come back the day the server puts a voucher's own
 * lines on these rows -- and that is this catalogue and the adapter together,
 * not a column anybody may lay out today.
 *
 * The one-line / stacked choice lives on the DESCRIPTION, the only multi-part
 * text this paper has, and it is offered THREE ways: `description_flat` as
 * "Description (one line)", `description_lines` as "Description (multi line)",
 * and `description_format` for a shop that wants to say which parts appear and
 * in what order (see DESCRIPTION_TOKENS). Anywhere else a column's `subField`
 * gives the same second line.
 *
 * ⚠️ THAT PARENTHESIS IS THE PICKER'S WORD, AND A COLUMN NEVER GIVEN A LABEL OF
 * ITS OWN WEARS IT ON THE PAPER -- an unlabelled column is headed by the
 * catalogue's name (DocumentPrint's `fieldName`). So the multi-line column
 * arrives headed "Description (multi line)" until the label is typed in, which
 * is where a paper's wording belongs anyway; the default layout below already
 * labels its own. The Ledger Details catalogue says the same two words.
 *
 * ⚠️ EVERY KEY HERE IS ONE ANOTHER CATALOGUE ALREADY OWNS, on purpose -- the
 * flat by-key maps answer by key alone, and a key meaning two things would
 * rename a column on some other paper. What this paper needs a WORD for and
 * does not share, the LAYOUT words itself (a column's own label), which is
 * where wording belongs anyway.
 */
export const LEDGER_REPORT_INFO_FIELDS: FieldDef[] = [
  // Which account the report is for.
  { key: 'ledger_account', name: 'Account', group: 'party' },
  { key: 'idfr_code', name: 'Account Code', group: 'party' },
  { key: 'manual_address', name: 'Address', group: 'party' },
  { key: 'mobile', name: 'Mobile', group: 'party' },

  // What it was filtered to.
  { key: 'report_range', name: 'Report Date', group: 'voucher' },

  // The two ends of the report. Neither is a sum of the column below: Opening
  // is where the account stood before the first row and Closing is where the
  // running balance finished -- the server's own figures, read off the voucher
  // rather than totalled, so they print the same on page one as on page nine.
  { key: 'opening_balance', name: 'Opening Balance', group: 'total', numeric: true, format: 'money' },
  { key: 'closing_balance', name: 'Closing Balance', group: 'total', numeric: true, format: 'money' },

  // What the table comes to -- plain sums of the columns of the same name, read
  // by the Grand Total row and by a totals band alike.
  { key: 'total_debit', name: 'Total Debit', group: 'total', numeric: true },
  { key: 'total_credit', name: 'Total Credit', group: 'total', numeric: true },

  // The handful of generic keys every heading uses, worded as everywhere else.
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * One account-ledger row: one voucher, its own note, and the money on it.
 *
 * ⚠️ EVERY KEY BUT `description_format` IS SHARED WITH OTHER PAPERS, and
 * deliberately: a voucher number is a voucher number, so the flat maps resolve
 * them once and the renderer already formats each the right way. The composed
 * one is the ledger's alone, because the parts it names are (DESCRIPTION_TOKENS
 * -- the adapter's own row keys, which no other paper fills).
 *
 * ⚠️ `running_balance`, NEVER `balance`: this one is CARRIED DOWN the page, not
 * summed. Naming it `balance` would make DocumentPrint's totals map add the
 * column up and put a second, different, wrong figure under it; the report ends
 * at the closing figure the totals band prints instead. Same rule, same reason
 * as LEDGER_DETAILS_LINE_FIELDS.
 */
export const LEDGER_REPORT_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'voucher_no', name: 'Voucher No', group: 'line' },
  { key: 'voucher_date', name: 'Voucher Date', group: 'line' },
  { key: 'description_lines', name: 'Description (multi line)', group: 'line' },
  { key: 'description_flat', name: 'Description (one line)', group: 'line' },
  /**
   * The description written to order -- which of its parts appear, in what
   * order, and whether they stack (see DESCRIPTION_TOKENS). `own_format` below
   * is the wider one: any fact of the row, the voucher number and date included.
   */
  { key: 'description_format', name: 'Description (own format)', group: 'line' },
  // Any facts, on as many lines as wanted (owner, 2026-12-28).
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
  // The description's parts one at a time. ⚠️ `lg_` keys: `name` and `remarks`
  // belong to other papers' catalogues, and the flat maps would rename them.
  { key: 'lg_name', name: 'Entry Name', group: 'line' },
  { key: 'lg_account', name: 'Account (other side)', group: 'line' },
  { key: 'lg_remarks', name: 'Remarks', group: 'line' },
  { key: 'lg_branch', name: 'Branch', group: 'line' },
  // The voucher's attached image: the screen shows its viewer button here; paper
  // can't, so it prints "Attached" where there is one.
  { key: 'lg_voucher_image', name: 'Voucher (image)', group: 'line' },

  // ⚠️ NO PRODUCT, BRAND, CATEGORY, CODE, QUANTITY, UNIT, RATE OR AMOUNT
  // COLUMN, and none of the PRODUCT composed ones either (`product_flat` /
  // `product_lines`). Not an oversight -- see the note on the
  // catalogue above: a ledger row carries none of those facts, so every one of
  // them would print an empty cell. A product composed column is the worst of
  // them, because its default pattern names brand, category, group and serial,
  // and a tenant would set a column up, print it, and find nothing on the paper
  // and no reason why.

  /**
   * The Tiles & Sanitary trade's own numbers, typed on the voucher by hand.
   *
   * ⚠️ NOT THE SYSTEM'S. `voucher_no` above is the number the software gave the
   * voucher; these two are what the shop wrote in its own khata -- the paper
   * voucher and the paper delivery challan -- and they are the reason a Tiles
   * ledger and its vouchers are reconcilable at all. Kept apart from
   * `voucher_no` in name and in wording so no layout can confuse the two.
   *
   * ⚠️ THE DESCRIPTION ALREADY CARRIES THEM, so a column here says the same
   * number twice. ReportsController appends both to the row's own name in
   * brackets -- money collected against KBR 12331 reads "Cash (KBR 12331)" --
   * for EVERY voucher type, which is where the desk finds a voucher by the
   * number written on the paper. They are offered anyway for the branch that
   * would rather read them in a column of their own, level with the debit and
   * credit, than inside the account's own line; the two are the same figure and
   * a layout wants one or the other, not both.
   *
   * Blank on a branch that keeps none (every trade but Tiles and Sanitary
   * writes null), which prints an empty cell rather than a nought -- there is
   * no number for this voucher, and nought is not a number.
   */
  { key: 'manual_voucher_no', name: 'Manual Voucher No', group: 'line' },
  { key: 'manual_challan_no', name: 'Manual Challan No', group: 'line' },

  // The money the account's own book turns on.
  { key: 'debit', name: 'Debit', group: 'line', numeric: true },
  { key: 'credit', name: 'Credit', group: 'line', numeric: true },
  { key: 'running_balance', name: 'Balance', group: 'line', numeric: true },
];

/**
 * The Due List: who owes what as on a date.
 *
 * Its own catalogue for the reason Ledger Details has one -- its rows carry no
 * qty, amount or received, and a total the challan's catalogue offered would
 * print a silent nought. What is here is what dueListDocumentData fills.
 */
export const DUE_LIST_INFO_FIELDS: FieldDef[] = [
  { key: 'as_on_date', name: 'As On', group: 'voucher' },
  // The rule behind the four buckets, said on the paper: a receipt here never
  // names the bill it settles, so the oldest open debt is taken as the one
  // paid. The page outlives the screen, and its reader has to know that.
  { key: 'ageing_rule', name: 'Ageing Rule', group: 'voucher' },
  { key: 'party_count', name: 'Number of Parties', group: 'total', numeric: true },

  { key: 'total_debit', name: 'Total Debit', group: 'total', numeric: true },
  { key: 'total_credit', name: 'Total Credit', group: 'total', numeric: true },
  { key: 'total_age_0_30', name: 'Total 0-30 days', group: 'total', numeric: true },
  { key: 'total_age_31_60', name: 'Total 31-60 days', group: 'total', numeric: true },
  { key: 'total_age_61_90', name: 'Total 61-90 days', group: 'total', numeric: true },
  { key: 'total_age_90_plus', name: 'Total 90+ days', group: 'total', numeric: true },

  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * A due list row: one party, its balance, and the age of that balance.
 *
 * `party_lines` is the name over the mobile over the address -- what the
 * bespoke paper prints when the branch's due_list_with_address is on -- and
 * `last_paid_lines` the date over its age; the scalar twins beside them are
 * for a tenant who wants one of the facts in a column of its own.
 *
 * ⚠️ The four `age_*` columns add up to `debit`, and the server checks that
 * for every row (ageing_check.php). They are footed by name in DocumentPrint's
 * totals map, because the Grand Total row reads only that map.
 */
export const DUE_LIST_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'party_lines', name: 'Party (name, mobile, address)', group: 'line' },
  { key: 'party_name', name: 'Party Name', group: 'line' },
  { key: 'mobile', name: 'Party Mobile', group: 'line' },
  { key: 'manual_address', name: 'Address', group: 'line' },
  { key: 'ledger_page', name: 'Ledger Page', group: 'line' },
  { key: 'area_code', name: 'Area Code', group: 'line' },
  { key: 'debit', name: 'Debit', group: 'line', numeric: true },
  { key: 'credit', name: 'Credit', group: 'line', numeric: true },
  { key: 'last_paid_lines', name: 'Last Paid (date, age)', group: 'line' },
  { key: 'last_paid', name: 'Last Paid Date', group: 'line' },
  { key: 'last_paid_age', name: 'Last Paid Age', group: 'line' },
  { key: 'age_0_30', name: '0-30 days', group: 'line', numeric: true },
  { key: 'age_31_60', name: '31-60 days', group: 'line', numeric: true },
  { key: 'age_61_90', name: '61-90 days', group: 'line', numeric: true },
  { key: 'age_90_plus', name: '90+ days', group: 'line', numeric: true },
  { key: 'oldest_age', name: 'Oldest Due Age', group: 'line' },
];

/**
 * Company Scheme Receivable: what each brand still owes, one row per IMEI.
 *
 * Its own catalogue, as the Due List has one: most of the challan's keys would
 * resolve here to a nought that reads as a figure. What is here is what
 * companySchemeDocumentData fills.
 *
 * ⚠️ `amount`, `received` and `balance` keep the names every other catalogue
 * gives them (a column's label on the paper is the layout's own anyway), and
 * they foot through DocumentPrint's existing total_amount / total_received /
 * total_balance -- nothing in the renderer had to learn about this paper.
 */
export const COMPANY_SCHEME_RECEIVABLE_INFO_FIELDS: FieldDef[] = [
  { key: 'company_name', name: 'Company', group: 'voucher' },
  { key: 'status_label', name: 'Status', group: 'voucher' },
  { key: 'as_on_date', name: 'As On', group: 'voucher' },
  { key: 'imei_count', name: 'Number of IMEIs', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'total_received', name: 'Total Received', group: 'total', numeric: true },
  { key: 'total_balance', name: 'Total Balance', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/** A receivable row: one IMEI on a scheme invoice, and where its money stands. */
export const COMPANY_SCHEME_RECEIVABLE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'invoice_lines', name: 'Invoice (no., date)', group: 'line' },
  { key: 'invoice_no', name: 'Invoice No.', group: 'line' },
  { key: 'sale_date', name: 'Sale Date', group: 'line' },
  { key: 'imei', name: 'IMEI', group: 'line' },
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'buyer_lines', name: 'Buyer (name, mobile)', group: 'line' },
  { key: 'buyer_name', name: 'Buyer Name', group: 'line' },
  { key: 'buyer_mobile', name: 'Buyer Mobile', group: 'line' },
  { key: 'company_name', name: 'Company', group: 'line' },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'received', name: 'Received', group: 'line', numeric: true },
  { key: 'balance', name: 'Balance', group: 'line', numeric: true },
  { key: 'due_date', name: 'Due Date', group: 'line' },
  { key: 'overdue_days', name: 'Days Overdue', group: 'line' },
  // Several facts in one cell, one under another -- "{imei}", then
  // "{product_name}", then "{buyer_name}" -- as the tenant writes the pattern.
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/** Company Scheme Receipts: each receipt voucher from a brand, IMEI by IMEI. */
/**
 * Salary Sheet: one month's sheet for a branch, a row per employee. Pay heads
 * differ by company, so the common codes are offered here and any other head
 * prints through "Own format" with its code -- {mobile_bill}.
 */
export const SALARY_SHEET_INFO_FIELDS: FieldDef[] = [
  { key: 'salary_month', name: 'Salary Month', group: 'voucher' },
  { key: 'vr_no', name: 'Voucher No', group: 'voucher' },
  { key: 'vr_date', name: 'Voucher Date', group: 'voucher' },
  { key: 'employee_count', name: 'Number of Employees', group: 'total', numeric: true },
  { key: 'total_gross', name: 'Total Salary', group: 'total', numeric: true, format: 'money' },
  { key: 'total_net', name: 'Total Net Salary', group: 'total', numeric: true, format: 'money' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/* The three yearly salary papers. Their keys start y_ so that a column of
   theirs is never mistaken for a same-named one elsewhere. */
const yearInfo = (extra: FieldDef[]): FieldDef[] => [
  { key: 'salary_year', name: 'Year', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  ...extra,
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];
const yearMoney = (key: string, name: string): FieldDef => ({ key, name, group: 'line', numeric: true, format: 'money' });
const YEAR_MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const YEAR_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR_AMOUNTS: [string, string][] = [
  ['y_gross', 'Gross Salary'],
  ['y_ot', 'OT Amount'],
  ['y_loan', 'Loan Deduction'],
  ['y_att', 'Attendance Deduction'],
  ['y_other', 'Other Deduction'],
  ['y_net', 'Net Salary'],
  ['y_paid', 'Payment Amount'],
  ['y_due', 'Due'],
];

export const SALARY_YEAR_EMPLOYEE_INFO_FIELDS: FieldDef[] = yearInfo([
  { key: 'employee_count', name: 'Number of Employees', group: 'total', numeric: true },
  { key: 'total_net', name: 'Total Net Salary', group: 'total', numeric: true, format: 'money' },
]);
export const SALARY_YEAR_EMPLOYEE_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'name', name: 'Name', group: 'line' },
  { key: 'mobile', name: 'Mobile', group: 'line' },
  { key: 'address', name: 'Address', group: 'line' },
  { key: 'designation', name: 'Designation', group: 'line' },
  { key: 'card_no', name: 'Card No', group: 'line' },
  ...YEAR_MONTH_KEYS.map((key, index) => yearMoney(`y_${key}`, YEAR_MONTH_NAMES[index])),
  yearMoney('y_total', 'Year Total'),
];

export const SALARY_YEAR_MONTH_INFO_FIELDS: FieldDef[] = yearInfo([]);
export const SALARY_YEAR_MONTH_LINE_FIELDS: FieldDef[] = [
  { key: 'y_month', name: 'Month', group: 'line' },
  // Not numeric: the same people each month, so the months are never added up.
  { key: 'y_employees', name: 'Employees', group: 'line' },
  ...YEAR_AMOUNTS.map(([key, name]) => yearMoney(key, name)),
  yearMoney('y_bonus', 'Bonus'),
];

export const SALARY_STATEMENT_INFO_FIELDS: FieldDef[] = yearInfo([
  { key: 'emp_name', name: 'Employee Name', group: 'voucher' },
  { key: 'emp_mobile', name: 'Mobile', group: 'voucher' },
  { key: 'emp_address', name: 'Address', group: 'voucher' },
  { key: 'emp_designation', name: 'Designation', group: 'voucher' },
  { key: 'emp_card_no', name: 'Card No', group: 'voucher' },
  { key: 'total_net', name: 'Total Net Salary', group: 'total', numeric: true, format: 'money' },
]);
export const SALARY_STATEMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'y_month', name: 'Month', group: 'line' },
  ...YEAR_AMOUNTS.map(([key, name]) => yearMoney(key, name)),
];

export const SALARY_YEAR_DEPARTMENT_INFO_FIELDS: FieldDef[] = yearInfo([
  { key: 'employee_count', name: 'Number of Employees', group: 'total', numeric: true },
]);
export const SALARY_YEAR_DEPARTMENT_LINE_FIELDS: FieldDef[] = [
  { key: 'y_department', name: 'Department', group: 'line' },
  { key: 'y_employees', name: 'Employees', group: 'line' },
  ...YEAR_MONTH_KEYS.map((key, index) => yearMoney(`y_${key}`, YEAR_MONTH_NAMES[index])),
  yearMoney('y_total', 'Year Total'),
];

export const SALARY_YEAR_ACCOUNT_INFO_FIELDS: FieldDef[] = yearInfo([
  { key: 'emp_name', name: 'Employee Name', group: 'voucher' },
  { key: 'emp_mobile', name: 'Mobile', group: 'voucher' },
  { key: 'emp_address', name: 'Address', group: 'voucher' },
  { key: 'emp_designation', name: 'Designation', group: 'voucher' },
  { key: 'emp_card_no', name: 'Card No', group: 'voucher' },
  { key: 'loan_opening', name: 'Opening Loan', group: 'total', numeric: true, format: 'money' },
  { key: 'loan_closing', name: 'Closing Loan', group: 'total', numeric: true, format: 'money' },
]);
export const SALARY_YEAR_ACCOUNT_LINE_FIELDS: FieldDef[] = [
  { key: 'y_month', name: 'Month', group: 'line' },
  yearMoney('y_net', 'Net Salary'),
  yearMoney('y_paid', 'Salary Paid'),
  yearMoney('y_bonus', 'Bonus'),
  yearMoney('y_bonus_paid', 'Bonus Paid'),
  yearMoney('y_due', 'Due'),
  yearMoney('y_taken', 'Loan Taken'),
  yearMoney('y_recovered', 'Loan Recovered'),
  yearMoney('y_balance', 'Loan Balance'),
];

export const SALARY_SHEET_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'name_designation', name: 'Name and Designation', group: 'line' },
  { key: 'name', name: 'Name', group: 'line' },
  { key: 'designation', name: 'Designation', group: 'line' },
  { key: 'card_no', name: 'Card No', group: 'line' },
  { key: 'grade', name: 'Grade', group: 'line' },
  { key: 'month_days', name: 'Days in Month', group: 'line', numeric: true },
  { key: 'working_days', name: 'Working Days', group: 'line', numeric: true },
  { key: 'present_days', name: 'Present Days', group: 'line', numeric: true },
  { key: 'absent_days', name: 'Absent Days', group: 'line', numeric: true },
  { key: 'leave_days', name: 'Leave Days', group: 'line', numeric: true },
  { key: 'holiday_days', name: 'Holidays (weekly + other)', group: 'line', numeric: true },
  { key: 'basic', name: 'Basic', group: 'line', numeric: true, format: 'money' },
  { key: 'house_rent', name: 'House Rent', group: 'line', numeric: true, format: 'money' },
  { key: 'medical_allowance', name: 'Medical Allowance', group: 'line', numeric: true, format: 'money' },
  { key: 'conveyance', name: 'Conveyance', group: 'line', numeric: true, format: 'money' },
  { key: 'lunch_bill', name: 'Lunch Bill', group: 'line', numeric: true, format: 'money' },
  { key: 'mobile_bill', name: 'Mobile Bill', group: 'line', numeric: true, format: 'money' },
  { key: 'attendance_bonus', name: 'Attendance Bonus', group: 'line', numeric: true, format: 'money' },
  { key: 'ot_hours', name: 'OT Hours', group: 'line', numeric: true },
  { key: 'ot_rate', name: 'OT Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'overtime', name: 'Overtime', group: 'line', numeric: true, format: 'money' },
  { key: 'gross', name: 'Total Salary', group: 'line', numeric: true, format: 'money' },
  { key: 'loan_deduction', name: 'Loan Deduction', group: 'line', numeric: true, format: 'money' },
  { key: 'attendance_deduction', name: 'Attendance Deduction', group: 'line', numeric: true, format: 'money' },
  { key: 'revenue_stamp', name: 'Revenue Stamp', group: 'line', numeric: true, format: 'money' },
  { key: 'total_deduction', name: 'Total Deduction', group: 'line', numeric: true, format: 'money' },
  { key: 'net_salary', name: 'Net Salary', group: 'line', numeric: true, format: 'money' },
  { key: 'paid', name: 'Paid', group: 'line', numeric: true, format: 'money' },
  { key: 'payment_vr_no', name: 'Payment Voucher', group: 'line' },
  { key: 'signature', name: 'Signature (blank)', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

export const COMPANY_SCHEME_RECEIPTS_INFO_FIELDS: FieldDef[] = [
  { key: 'report_period', name: 'Report Period', group: 'voucher' },
  { key: 'company_name', name: 'Company', group: 'voucher' },
  { key: 'voucher_count', name: 'Number of Vouchers', group: 'total', numeric: true },
  { key: 'imei_count', name: 'Number of IMEIs', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * A receipts row: one IMEI a voucher paid. The voucher's own facts
 * (`voucher_lines`, `company_name`, `sl`) stand on its first IMEI only, as on
 * the screen -- the lines under it read as belonging to it.
 */
export const COMPANY_SCHEME_RECEIPTS_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'voucher_lines', name: 'Voucher (no., date, cash/bank)', group: 'line' },
  { key: 'vr_no', name: 'Voucher No', group: 'line' },
  { key: 'vr_date', name: 'Date', group: 'line' },
  { key: 'method', name: 'Paid By', group: 'line' },
  { key: 'company_name', name: 'Company', group: 'line' },
  { key: 'imei', name: 'IMEI', group: 'line' },
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'invoice_no', name: 'Invoice No.', group: 'line' },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/**
 * Order With Transaction: one order, and every voucher raised against it.
 *
 * The order's own facts take the ORDER catalogue's keys (order_for, order_rate,
 * total_order ...) because they ARE the same facts, and the three word-fields
 * work the same way -- "{received_label}" over the payment column reads
 * Received on a sales order and Payment on a purchase one.
 *
 * ⚠️ NO `total_due` HERE. On the sales order it is amount less received; on
 * this paper the balance is amount less discount less payment, carried down.
 * What the sheet ends at is `closing_balance`, the last row's own figure, the
 * way Ledger Details says it.
 */
export const ORDER_TRANSACTION_INFO_FIELDS: FieldDef[] = [
  // ⚠️ Every key shared with another catalogue keeps that catalogue's wording:
  // the flat maps answer by key alone, last in wins, and a different name here
  // would rename the other paper's fallback label.
  { key: 'order_for', name: 'Customer Name', group: 'party' },
  { key: 'address', name: 'Address', group: 'party' },
  { key: 'order_type_label', name: 'Purchase / Sales', group: 'party' },
  { key: 'party_label', name: 'Word for the party (Customer / Supplier)', group: 'party' },
  { key: 'received_label', name: 'Word for money in (Received / Payment)', group: 'party' },

  { key: 'order_number', name: 'Order No', group: 'voucher' },
  { key: 'order_date', name: 'Order Date', group: 'voucher' },
  { key: 'notes', name: 'Notes', group: 'voucher' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },

  { key: 'product_name', name: 'Product Name', group: 'order' },
  { key: 'unit', name: 'Unit', group: 'order' },
  { key: 'contract_order_qty', name: 'Contract Quantity', group: 'order', numeric: true },
  { key: 'order_rate', name: 'Order Rate', group: 'order', numeric: true },
  { key: 'total_order', name: 'Order Quantity', group: 'order', numeric: true },
  { key: 'order_amount', name: 'Order Amount', group: 'order', numeric: true },
  { key: 'duration', name: 'Duration', group: 'order' },
  { key: 'delivery_location', name: 'Delivery Location', group: 'order' },

  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },

  { key: 'total_qty', name: 'Total Quantity', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Amount', group: 'total', numeric: true },
  { key: 'total_discount', name: 'Total Discount', group: 'total', numeric: true },
  { key: 'total_received', name: 'Total Received', group: 'total', numeric: true },
  { key: 'closing_balance', name: 'Closing Balance', group: 'total', numeric: true, format: 'money' },
  { key: 'line_count', name: 'Number of Deliveries', group: 'total', numeric: true },
];

/**
 * One voucher against the order. `qty`, `price`, `amount`, `received` and
 * `discount` are keys the renderer already separates and foots; `detail_lines`
 * is the product over the voucher's note over the ledger remark, as the
 * bespoke sheet stacks them. `running_balance` foots blank on purpose -- see
 * LEDGER_DETAILS_LINE_FIELDS -- and the sheet ends at `closing_balance`.
 */
export const ORDER_TRANSACTION_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  { key: 'voucher_no', name: 'Voucher No', group: 'line' },
  { key: 'voucher_date', name: 'Voucher Date', group: 'line' },
  { key: 'detail_lines', name: 'Product & Details', group: 'line' },
  { key: 'vehicle_no', name: 'Vehicle No.', group: 'line' },
  { key: 'qty', name: 'Quantity', group: 'line', numeric: true },
  { key: 'price', name: 'Rate', group: 'line', numeric: true },
  { key: 'amount', name: 'Amount', group: 'line', numeric: true },
  { key: 'discount', name: 'Discount', group: 'line', numeric: true },
  { key: 'received', name: 'Received', group: 'line', numeric: true },
  { key: 'running_balance', name: 'Balance', group: 'line', numeric: true },
];

/* ------------------------------------------------------------------ */
/* The two stock reports                                               */
/* ------------------------------------------------------------------ */

/**
 * The product's own facts, offered to BOTH stock papers as composed columns.
 *
 * ⚠️ THE TWO ARRANGEMENTS THE OWNER ASKED FOR ARE THESE THREE COLUMNS, and no
 * new mechanism was written for them. `product_flat` writes the facts on one
 * line, `product_lines` writes them one under the other, and `own_format` lets
 * a tenant say any facts at all in their own words -- the same three the sales
 * invoice already offers, resolved by the same composeProduct().
 *
 * A tenant switches arrangements by swapping the column, which is also how the
 * invoice does it: `product_flat` never stacks even where its pattern breaks a
 * line, and `product_lines` always does.
 *
 * ⚠️ The pattern reads the row's keys VERBATIM, with no aliasing, so each
 * adapter has to lay `brand`, `category`, `group`, `product_name`, `code` and
 * `unit` flat on every row it builds. The server sends the two reports under
 * different names (`brand_name`/`cat_name` on one, `brand`/`category`/`group`
 * on the other); the adapters are where those become the one set of names.
 */
const STOCK_PRODUCT_COLUMNS: FieldDef[] = [
  { key: 'product_name', name: 'Product Name', group: 'line' },
  { key: 'code', name: 'Code', group: 'line' },
  { key: 'brand', name: 'Brand', group: 'line' },
  { key: 'category', name: 'Category', group: 'line' },
  { key: 'group', name: 'Group', group: 'line' },
  { key: 'unit', name: 'Unit', group: 'line' },
  { key: 'product_flat', name: 'Product — one line (own format)', group: 'line' },
  { key: 'product_lines', name: 'Product — stacked (own format)', group: 'line' },
  { key: 'own_format', name: 'Own format (any facts)', group: 'line' },
];

/**
 * The facts both stock papers share in their heading: which period, which
 * branch, and which brand and category the report was narrowed to.
 *
 * ⚠️ `report_brand` AND `report_category` ARE NEW KEYS, not `brand`/`category`.
 * Those two name a PRODUCT's own facts on the line catalogue, and a heading key
 * of the same name would be one word meaning two things in one flat map -- which
 * is what the ledgers avoid by calling their filter `ledger_product` rather than
 * `product`.
 *
 * ⚠️ `report_group` IS NOT HERE, and Stock Details adds it below. The stocktake
 * has no Group filter to report -- ReportsController::productStockData never
 * looks at one -- and offering a heading field that can only ever print blank
 * is how a tenant ends up with "Group :" and nothing after it on their paper.
 */
const STOCK_INFO_FIELDS: FieldDef[] = [
  { key: 'report_range', name: 'Report Date', group: 'voucher' },
  { key: 'report_brand', name: 'Brand (filter)', group: 'product' },
  { key: 'report_category', name: 'Category (filter)', group: 'product' },
  { key: 'branch_name', name: 'Branch', group: 'voucher' },
  { key: 'printed_by', name: 'Printed By (signed in user)', group: 'voucher' },
  { key: 'printed_at', name: 'Print Time', group: 'voucher' },
  { key: 'blank', name: 'Blank line', group: 'manual' },
  { key: 'rule', name: 'Line', group: 'rule' },
];

/**
 * Product Stock: what is in hand, product by product.
 *
 * Its own catalogue rather than the challan's, for the reason every report here
 * has one: this paper's rows carry no `qty`, no `amount` and no `received`, so a
 * total the challan's catalogue offered would print a silent nought across a
 * stocktake somebody is counting against.
 *
 * ⚠️ `opening`, `stock_in` and `stock_out` are keys NO other paper has, which is
 * what lets DocumentPrint foot them for this one paper alone -- see the totals
 * map there, which had to name them because the Grand Total row reads that map
 * directly. `balance` and `qty` keep the names every other catalogue gives them
 * and foot through the entries those already have.
 */
export const PRODUCT_STOCK_INFO_FIELDS: FieldDef[] = [
  ...STOCK_INFO_FIELDS,

  { key: 'total_opening', name: 'Total Opening', group: 'total', numeric: true },
  { key: 'total_stock_in', name: 'Total Stock In', group: 'total', numeric: true },
  { key: 'total_stock_out', name: 'Total Stock Out', group: 'total', numeric: true },
  { key: 'total_balance', name: 'Total Balance', group: 'total', numeric: true },
  { key: 'line_count', name: 'Number of Products', group: 'total', numeric: true },
];

/** One product on a stocktake: what it opened at, moved, and stands at. */
export const PRODUCT_STOCK_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  ...STOCK_PRODUCT_COLUMNS,
  { key: 'opening', name: 'Opening', group: 'line', numeric: true },
  { key: 'stock_in', name: 'Stock In', group: 'line', numeric: true },
  { key: 'stock_out', name: 'Stock Out', group: 'line', numeric: true },
  { key: 'balance', name: 'Balance', group: 'line', numeric: true },
];

/**
 * Stock Details: the same stocktake, valued.
 *
 * ⚠️ `qty`, `price` and `amount` KEEP THE NAMES THE RENDERER ALREADY FOOTS --
 * `total_qty` adds up `qty` and `total_amount` adds up `amount`. Naming the
 * value column `total_stock` (the server's own word for it) would have footed
 * as a blank cell unless the totals map learned a fourth entry, and it is the
 * same figure either way.
 *
 * ⚠️ The adapter must set `amount` from the server's `total_stock`, NEVER from
 * `qty * price`. The server takes the purchase percentage off that value, so a
 * paper footing the multiplication would disagree with the screen it was
 * printed from.
 */
export const STOCK_DETAILS_INFO_FIELDS: FieldDef[] = [
  { key: 'as_on_date', name: 'As On', group: 'voucher' },
  ...STOCK_INFO_FIELDS,
  // This report alone of the two takes a Group filter, so it alone offers one.
  { key: 'report_group', name: 'Group (filter)', group: 'product' },

  { key: 'total_qty', name: 'Total Quantity', group: 'total', numeric: true },
  { key: 'total_amount', name: 'Total Value', group: 'total', numeric: true },
  { key: 'line_count', name: 'Number of Products', group: 'total', numeric: true },
];

/** One product on a valued stocktake. */
export const STOCK_DETAILS_LINE_FIELDS: FieldDef[] = [
  { key: 'sl', name: 'Sl. No.', group: 'line' },
  ...STOCK_PRODUCT_COLUMNS,
  { key: 'qty', name: 'Stock Quantity', group: 'line', numeric: true },
  { key: 'price', name: 'Rate', group: 'line', numeric: true, format: 'money' },
  { key: 'amount', name: 'Value', group: 'line', numeric: true, format: 'money' },
  // The purchase percentage the server took off the value -- offered so a
  // tenant can show their working. Not footed: a column of rates added up is
  // nonsense, and `total_purchase_pct` is deliberately not in the totals map.
  { key: 'purchase_pct', name: 'Purchase %', group: 'line', numeric: true, format: 'percent' },
];

const isLedger = (docType: DocType) =>
  docType === 'sales_ledger' || docType === 'purchase_ledger';

/** Which fields a paper may draw from. */
export const fieldsFor = (docType: DocType): FieldDef[] => {
  // The ledger's three own keys first, then the challan's whole catalogue under
  // them -- branch, print time, blank lines, the totals. A heading is a heading
  // on any paper, and one definition of each is the point of the flat maps.
  if (docType === 'product_stock') return PRODUCT_STOCK_INFO_FIELDS;
  if (docType === 'stock_details') return STOCK_DETAILS_INFO_FIELDS;
  if (isLedger(docType)) return [...LEDGER_INFO_FIELDS, ...FIELD_CATALOG];
  // Alone among the papers here: its catalogue is not the challan's with a few
  // keys on top, because most of the challan's keys resolve on this report to a
  // nought that reads as a figure. See the note on LEDGER_DETAILS_INFO_FIELDS.
  if (docType === 'ledger_details') return LEDGER_DETAILS_INFO_FIELDS;
  if (isBranchSomityDocType(docType)) return branchSomityInfoFields(docType);
  if (isLpgDocType(docType)) return LPG_INFO_FIELDS;
  if (isHalkhataDocType(docType)) return HALKHATA_INFO_FIELDS;
  if (isZakatDocType(docType)) return ZAKAT_INFO_FIELDS;
  if (isProductReportDocType(docType)) return productReportInfoFields(docType);
  // Its own catalogue for the same reason Ledger Details has one: most of the
  // challan's keys resolve on this report to a nought that reads as a figure.
  if (docType === 'ledger') return LEDGER_REPORT_INFO_FIELDS;
  if (docType === 'due_list') return DUE_LIST_INFO_FIELDS;
  if (docType === 'company_scheme_receivable') return COMPANY_SCHEME_RECEIVABLE_INFO_FIELDS;
  if (docType === 'company_scheme_receipts') return COMPANY_SCHEME_RECEIPTS_INFO_FIELDS;
  if (docType === 'salary_sheet') return SALARY_SHEET_INFO_FIELDS;
  if (docType === 'salary_wage_sheet' || docType === 'salary_wage_summary') return WAGE_SHEET_INFO_FIELDS;
  if (docType === 'salary_year_employee') return SALARY_YEAR_EMPLOYEE_INFO_FIELDS;
  if (docType === 'salary_year_month') return SALARY_YEAR_MONTH_INFO_FIELDS;
  if (docType === 'salary_statement') return SALARY_STATEMENT_INFO_FIELDS;
  if (docType === 'salary_year_department') return SALARY_YEAR_DEPARTMENT_INFO_FIELDS;
  if (docType === 'salary_year_account') return SALARY_YEAR_ACCOUNT_INFO_FIELDS;
  if (docType === 'order_transaction') return ORDER_TRANSACTION_INFO_FIELDS;
  if (docType === 'sales_order') return ORDER_FIELD_CATALOG;
  if (docType === 'delivery_report') return DELIVERY_REPORT_INFO_FIELDS;
  if (docType === 'cash_book') return CASH_BOOK_INFO_FIELDS;
  if (docType === 'cash_book_two_column') return CASH_BOOK_TWO_COLUMN_INFO_FIELDS;
  if (docType === 'bank_book') return BANK_BOOK_INFO_FIELDS;
  if (docType === 'daily_account_book') return DAILY_ACCOUNT_BOOK_INFO_FIELDS;
  if (docType === 'cash_bank_received_payment') return CASH_BANK_RECEIVED_PAYMENT_INFO_FIELDS;
  if (docType === 'customer_list') return CUSTOMER_LIST_INFO_FIELDS;
  if (docType === 'order_list') return ORDER_LIST_INFO_FIELDS;
  if (docType === 'business_summary') return BUSINESS_SUMMARY_INFO_FIELDS;
  if (docType === 'monthly_statement') return MONTHLY_STATEMENT_INFO_FIELDS;
  if (docType === 'expense_report') return EXPENSE_REPORT_INFO_FIELDS;
  if (docType === 'product_profit_loss') return PRODUCT_PROFIT_LOSS_INFO_FIELDS;
  if (docType === 'product_profit_summary') return PRODUCT_PROFIT_SUMMARY_INFO_FIELDS;
  if (docType === 'invoice_wise_profit') return INVOICE_WISE_PROFIT_INFO_FIELDS;
  if (docType === 'trial_balance_level3' || docType === 'trial_balance_level4') return TRIAL_BALANCE_INFO_FIELDS;
  if (docType === 'profit_loss') return PROFIT_LOSS_INFO_FIELDS;
  if (docType === 'balance_sheet') return BALANCE_SHEET_INFO_FIELDS;
  if (docType === 'cash_flow_statement') return CASH_FLOW_STATEMENT_INFO_FIELDS;
  if (docType === 'bank_information') return BANK_INFORMATION_INFO_FIELDS;
  if (docType === 'date_wise_total') return DATE_WISE_TOTAL_INFO_FIELDS;
  if (docType === 'voucher_register') return VOUCHER_REGISTER_INFO_FIELDS;
  if (docType === 'general_ledger') return GENERAL_LEDGER_INFO_FIELDS;
  if (docType === 'group_report') return GROUP_REPORT_INFO_FIELDS;
  if (docType === 'customer_sales') return CUSTOMER_SALES_INFO_FIELDS;
  if (docType === 'sales_summary') return SALES_SUMMARY_INFO_FIELDS;
  if (docType === 'sales_referrer') return SALES_REFERRER_INFO_FIELDS;
  if (docType === 'return_ledger') return RETURN_LEDGER_INFO_FIELDS;
  if (docType === 'tiles_purchase') return TILES_PURCHASE_INFO_FIELDS;
  if (docType === 'project_cost') return PROJECT_COST_INFO_FIELDS;
  if (docType === 'project_income') return PROJECT_INCOME_INFO_FIELDS;
  if (docType === 'project_summary') return PROJECT_SUMMARY_INFO_FIELDS;
  if (docType === 'delivery_history') return DELIVERY_HISTORY_INFO_FIELDS;
  if (docType === 'pending_deliveries') return PENDING_DELIVERIES_INFO_FIELDS;
  if (docType === 'production_register') return PRODUCTION_REGISTER_INFO_FIELDS;
  if (docType === 'production_costing') return BATCH_COSTING_INFO_FIELDS;
  if (docType === 'material_issue_summary') return MATERIAL_ISSUE_SUMMARY_INFO_FIELDS;
  if (docType === 'material_issue_product_wise') return MATERIAL_ISSUE_PRODUCT_WISE_INFO_FIELDS;
  if (docType === 'material_issue') return MATERIAL_ISSUE_INFO_FIELDS;
  if (docType === 'dept_salary_cost') return DEPT_SALARY_INFO_FIELDS;
  if (docType === 'loan_ledger') return LOAN_LEDGER_INFO_FIELDS;
  if (docType === 'festival_bonus') return FESTIVAL_BONUS_INFO_FIELDS;
  if (docType === 'attendance_summary') return ATTENDANCE_INFO_FIELDS;
  if (docType === 'attendance_monthly') return ATT_MONTHLY_INFO_FIELDS;
  if (docType === 'employee_list') return EMPLOYEE_LIST_INFO_FIELDS;
  if (docType === 'buyer_dues') return BUYER_DUES_INFO_FIELDS;
  if (docType === 'sold_unit_list') return SOLD_UNIT_INFO_FIELDS;
  if (docType === 'unit_fittings') return UNIT_FITTINGS_INFO_FIELDS;
  if (docType === 'unit_handover_list') return UNIT_HANDOVER_INFO_FIELDS;
  if (docType === 'installment_statement') return INSTALLMENT_STATEMENT_INFO_FIELDS;
  if (docType === 'low_stock') return LOW_STOCK_INFO_FIELDS;
  if (docType === 'stock_alert') return STOCK_ALERT_INFO_FIELDS;
  if (docType === 'product_list') return PRODUCT_LIST_INFO_FIELDS;
  if (docType === 'product_tracking') return PRODUCT_TRACKING_INFO_FIELDS;
  if (docType === 'due_installment') return DUE_INSTALLMENT_INFO_FIELDS;
  if (docType === 'bank_reconciliation') return BANK_RECON_INFO_FIELDS;
  if (docType === 'approval_audit') return APPROVAL_AUDIT_INFO_FIELDS;
  if (docType === 'profit_loss_date_wise') return PL_DATE_WISE_INFO_FIELDS;
  if (docType === 'somity_collection_sheet') return COLLECTION_SHEET_INFO_FIELDS;
  if (docType === 'somity_employee_collection') return EMPLOYEE_COLLECTION_INFO_FIELDS;
  if (docType === 'branch_challan') return BRANCH_CHALLAN_INFO_FIELDS;
  if (docType === 'quotation') return QUOTATION_FIELD_CATALOG;
  if (docType === 'cash_received') return CASH_RECEIVED_INFO_FIELDS;
  if (docType === 'import_landed_cost') return IMPORT_LANDED_COST_INFO_FIELDS;
  if (isImportReportDocType(docType)) return IMPORT_REPORT_INFO_FIELDS;
  if (docType === 'quotation_register') return QUOTATION_REGISTER_INFO_FIELDS;
  if (docType === 'quotation_expiring') return QUOTATION_EXPIRING_INFO_FIELDS;
  if (docType === 'quotation_conversion') return QUOTATION_CONVERSION_INFO_FIELDS;
  if (docType === 'hotel_bill') return HOTEL_BILL_FIELDS;
  if (docType === 'hotel_money_receipt') return HOTEL_RECEIPT_FIELDS;
  if (docType === 'sales_invoice') return SALES_INVOICE_FIELD_CATALOG;
  if (docType === 'purchase_invoice') return PURCHASE_INVOICE_FIELD_CATALOG;
  // ⚠️ The SAME catalogue objects, not copies. A return carries every field its
  // invoice does and no field its invoice does not -- name, voucher no, date,
  // the four totals, the amount in words -- so a copy would be a second list
  // that drifts the first time somebody adds a key to the invoice. Spreading
  // the same arrays into the two flat maps is what lets ALL_INFO_BY_KEY and
  // ALL_LINE_BY_KEY stay untouched below.
  if (docType === 'sales_return') return SALES_INVOICE_FIELD_CATALOG;
  if (docType === 'purchase_return') return PURCHASE_INVOICE_FIELD_CATALOG;
  return FIELD_CATALOG;
};

/**
 * The same function under the name the other branch gave it.
 *
 * ⚠️ An alias, not a copy. Both branches wrote this selector -- one called it
 * catalogFor, one fieldsFor -- and their call sites are spread across the
 * designer. Two implementations of "which fields may this paper offer" is a
 * pair that drifts the first time a fifth paper is added and only one of them
 * hears about it.
 */
export const catalogFor = fieldsFor;

/**
 * Which columns its table may draw from.
 *
 * A money receipt has none: it is one payment, and a table on it would be the
 * bill -- which is precisely the document a receipt must not become.
 */
const OWN_FORMAT_FIELD: FieldDef = { key: 'own_format', name: 'Own format (any facts)', group: 'line' };
const withOwnFormatCache = new Map<FieldDef[], FieldDef[]>();

/**
 * The line fields a paper may draw from, Own format always among them (owner,
 * 2026-12-28): composeProduct fills its {tokens} from whatever row the paper
 * has, so it works on every table. A list with no table at all (a money
 * receipt) stays empty. Cached per list so callers get a stable array.
 */
export const lineFieldsFor = (docType: DocType): FieldDef[] => {
  const list = ownLineFieldsFor(docType);
  if (!list.length || list.some((field) => field.key === 'own_format')) return list;
  let out = withOwnFormatCache.get(list);
  if (!out) withOwnFormatCache.set(list, (out = [...list, OWN_FORMAT_FIELD]));
  return out;
};

const ownLineFieldsFor = (docType: DocType): FieldDef[] => {
  // Its own list, not the challan's: a ledger row is a voucher, not a product,
  // and offering product name, unit and bag on it would be four fields the
  // adapter has nothing to put in.
  // A stock row is a product, not a voucher, and carries the figures a
  // stocktake reads rather than a sale's. Two lists rather than one because
  // what a stocktake shows and what it values are two different questions.
  if (docType === 'product_stock') return PRODUCT_STOCK_LINE_FIELDS;
  if (docType === 'stock_details') return STOCK_DETAILS_LINE_FIELDS;
  if (docType === 'purchase_ledger') return PURCHASE_LEDGER_LINE_FIELDS;
  if (docType === 'sales_ledger') return SALES_LEDGER_LINE_FIELDS;
  if (isLedger(docType)) return LEDGER_LINE_FIELDS;
  if (docType === 'ledger_details') return LEDGER_DETAILS_LINE_FIELDS;
  if (isBranchSomityDocType(docType)) return branchSomityLineFields(docType);
  if (isLpgDocType(docType)) return lpgLineFields(docType);
  if (isHalkhataDocType(docType)) return halkhataLineFields(docType);
  if (isZakatDocType(docType)) return ZAKAT_LINE_FIELDS;
  if (isProductReportDocType(docType)) return productReportLineFields(docType);
  if (docType === 'ledger') return LEDGER_REPORT_LINE_FIELDS;
  if (docType === 'due_list') return DUE_LIST_LINE_FIELDS;
  if (docType === 'company_scheme_receivable') return COMPANY_SCHEME_RECEIVABLE_LINE_FIELDS;
  if (docType === 'company_scheme_receipts') return COMPANY_SCHEME_RECEIPTS_LINE_FIELDS;
  if (docType === 'salary_sheet') return SALARY_SHEET_LINE_FIELDS;
  if (docType === 'salary_wage_sheet') return WAGE_SHEET_LINE_FIELDS;
  if (docType === 'salary_wage_summary') return WAGE_SUMMARY_LINE_FIELDS;
  if (docType === 'salary_year_employee') return SALARY_YEAR_EMPLOYEE_LINE_FIELDS;
  if (docType === 'salary_year_month') return SALARY_YEAR_MONTH_LINE_FIELDS;
  if (docType === 'salary_statement') return SALARY_STATEMENT_LINE_FIELDS;
  if (docType === 'salary_year_department') return SALARY_YEAR_DEPARTMENT_LINE_FIELDS;
  if (docType === 'salary_year_account') return SALARY_YEAR_ACCOUNT_LINE_FIELDS;
  if (docType === 'order_transaction') return ORDER_TRANSACTION_LINE_FIELDS;
  if (docType === 'sales_order') return ORDER_LINE_FIELDS;
  if (docType === 'delivery_report') return DELIVERY_REPORT_LINE_FIELDS;
  if (docType === 'cash_book') return CASH_BOOK_LINE_FIELDS;
  if (docType === 'cash_book_two_column') return CASH_BOOK_TWO_COLUMN_LINE_FIELDS;
  if (docType === 'bank_book') return BANK_BOOK_LINE_FIELDS;
  if (docType === 'daily_account_book') return DAILY_ACCOUNT_BOOK_LINE_FIELDS;
  if (docType === 'cash_bank_received_payment') return CASH_BANK_RECEIVED_PAYMENT_LINE_FIELDS;
  if (docType === 'customer_list') return CUSTOMER_LIST_LINE_FIELDS;
  if (docType === 'order_list') return ORDER_LIST_LINE_FIELDS;
  if (docType === 'business_summary') return BUSINESS_SUMMARY_LINE_FIELDS;
  if (docType === 'monthly_statement') return MONTHLY_STATEMENT_LINE_FIELDS;
  if (docType === 'expense_report') return EXPENSE_REPORT_LINE_FIELDS;
  if (docType === 'product_profit_loss') return PRODUCT_PROFIT_LOSS_LINE_FIELDS;
  if (docType === 'product_profit_summary') return PRODUCT_PROFIT_SUMMARY_LINE_FIELDS;
  if (docType === 'invoice_wise_profit') return INVOICE_WISE_PROFIT_LINE_FIELDS;
  if (docType === 'trial_balance_level3' || docType === 'trial_balance_level4') return TRIAL_BALANCE_LINE_FIELDS;
  if (docType === 'profit_loss') return PROFIT_LOSS_LINE_FIELDS;
  if (docType === 'balance_sheet') return BALANCE_SHEET_LINE_FIELDS;
  if (docType === 'cash_flow_statement') return CASH_FLOW_STATEMENT_LINE_FIELDS;
  if (docType === 'bank_information') return BANK_INFORMATION_LINE_FIELDS;
  if (docType === 'date_wise_total') return DATE_WISE_TOTAL_LINE_FIELDS;
  if (docType === 'voucher_register') return VOUCHER_REGISTER_LINE_FIELDS;
  if (docType === 'general_ledger') return GENERAL_LEDGER_LINE_FIELDS;
  if (docType === 'group_report') return GROUP_REPORT_LINE_FIELDS;
  if (docType === 'customer_sales') return CUSTOMER_SALES_LINE_FIELDS;
  if (docType === 'sales_summary') return SALES_SUMMARY_LINE_FIELDS;
  if (docType === 'sales_referrer') return SALES_REFERRER_LINE_FIELDS;
  if (docType === 'return_ledger') return RETURN_LEDGER_LINE_FIELDS;
  if (docType === 'tiles_purchase') return TILES_PURCHASE_LINE_FIELDS;
  if (docType === 'project_cost') return PROJECT_COST_LINE_FIELDS;
  if (docType === 'project_income') return PROJECT_INCOME_LINE_FIELDS;
  if (docType === 'project_summary') return PROJECT_SUMMARY_LINE_FIELDS;
  if (docType === 'delivery_history') return DELIVERY_HISTORY_LINE_FIELDS;
  if (docType === 'pending_deliveries') return PENDING_DELIVERIES_LINE_FIELDS;
  if (docType === 'production_register') return PRODUCTION_REGISTER_LINE_FIELDS;
  if (docType === 'production_costing') return BATCH_COSTING_LINE_FIELDS;
  if (docType === 'material_issue_summary') return MATERIAL_ISSUE_SUMMARY_LINE_FIELDS;
  if (docType === 'material_issue_product_wise') return MATERIAL_ISSUE_PRODUCT_WISE_LINE_FIELDS;
  if (docType === 'material_issue') return MATERIAL_ISSUE_LINE_FIELDS;
  if (docType === 'dept_salary_cost') return DEPT_SALARY_LINE_FIELDS;
  if (docType === 'loan_ledger') return LOAN_LEDGER_LINE_FIELDS;
  if (docType === 'festival_bonus') return FESTIVAL_BONUS_LINE_FIELDS;
  if (docType === 'attendance_summary') return ATTENDANCE_LINE_FIELDS;
  if (docType === 'attendance_monthly') return ATT_MONTHLY_LINE_FIELDS;
  if (docType === 'employee_list') return EMPLOYEE_LIST_LINE_FIELDS;
  if (docType === 'buyer_dues') return BUYER_DUES_LINE_FIELDS;
  if (docType === 'sold_unit_list') return SOLD_UNIT_LINE_FIELDS;
  if (docType === 'unit_fittings') return UNIT_FITTINGS_LINE_FIELDS;
  if (docType === 'unit_handover_list') return UNIT_HANDOVER_LINE_FIELDS;
  if (docType === 'installment_statement') return INSTALLMENT_STATEMENT_LINE_FIELDS;
  if (docType === 'low_stock') return LOW_STOCK_LINE_FIELDS;
  if (docType === 'stock_alert') return STOCK_ALERT_LINE_FIELDS;
  if (docType === 'product_list') return PRODUCT_LIST_LINE_FIELDS;
  if (docType === 'product_tracking') return PRODUCT_TRACKING_LINE_FIELDS;
  if (docType === 'due_installment') return DUE_INSTALLMENT_LINE_FIELDS;
  if (docType === 'bank_reconciliation') return BANK_RECON_LINE_FIELDS;
  if (docType === 'approval_audit') return APPROVAL_AUDIT_LINE_FIELDS;
  if (docType === 'profit_loss_date_wise') return PL_DATE_WISE_LINE_FIELDS;
  if (docType === 'somity_collection_sheet') return COLLECTION_SHEET_LINE_FIELDS;
  if (docType === 'somity_employee_collection') return EMPLOYEE_COLLECTION_LINE_FIELDS;
  if (docType === 'branch_challan') return BRANCH_CHALLAN_LINE_FIELDS;
  if (docType === 'quotation') return QUOTATION_LINE_FIELDS;
  if (docType === 'cash_received') return CASH_RECEIVED_LINE_FIELDS;
  if (docType === 'import_landed_cost') return IMPORT_LANDED_COST_LINE_FIELDS;
  if (isImportReportDocType(docType)) return importReportLineFields(docType);
  if (docType === 'quotation_register') return QUOTATION_REGISTER_LINE_FIELDS;
  if (docType === 'quotation_expiring') return QUOTATION_EXPIRING_LINE_FIELDS;
  if (docType === 'quotation_conversion') return QUOTATION_CONVERSION_LINE_FIELDS;
  if (docType === 'hotel_bill') return HOTEL_BILL_LINE_FIELDS;
  // A money receipt has none: it is one payment, and a table on it would be the
  // bill -- which is precisely the document a receipt must not become.
  if (docType === 'hotel_money_receipt') return [];
  if (docType === 'sales_invoice') return SALES_INVOICE_LINE_FIELDS;
  if (docType === 'purchase_invoice') return PURCHASE_INVOICE_LINE_FIELDS;
  // The invoice's own columns again -- see fieldsFor above for why these are
  // the same arrays rather than copies.
  if (docType === 'sales_return') return SALES_INVOICE_LINE_FIELDS;
  if (docType === 'purchase_return') return PURCHASE_INVOICE_LINE_FIELDS;
  return LINE_FIELDS;
};

/**
 * How wide a label column starts out, in `em`.
 *
 * Nine is enough for "Invoice Date" and for "ড্রাইভারের নাম", which are about
 * the longest labels either language puts on a challan. A pad with shorter
 * wording narrows it; one with a whole phrase for a label widens it.
 */
export const DEFAULT_LABEL_WIDTH = 9;

/**
 * How deep a row's padding starts out, in millimetres, and how far apart rows
 * start out.
 *
 * One millimetre is what the block was drawn with before either was a setting,
 * so a template saved earlier comes out of the printer as it always did. Rows
 * flush against each other for the same reason -- that is what they were.
 */
export const DEFAULT_ROW_PADDING = 1;
export const DEFAULT_ROW_GAP = 0;

/**
 * The Installment Details table's three columns, in the order and widths it
 * has always printed at. `field` is one of 'sl' | 'due_date' | 'amount' and
 * nothing else may appear here -- see InstallmentBand's own comment for why.
 * A tenant reorders, resizes, and realigns from these starting points; they
 * do not add a fourth or point one at a different field.
 */
export const DEFAULT_INSTALLMENT_COLUMNS: TableColumn[] = [
  { field: 'sl', label: 'SL', width: 15, align: 'center' },
  { field: 'due_date', label: 'Due Date', width: 45, align: 'left' },
  { field: 'amount', label: 'Amount', width: 40, align: 'right' },
];

/**
 * The Order Items table's columns: field is one of these eight and nothing
 * else (see OrderItemsBand). Read off `order_items[]`, which the order screen
 * builds from the order's lines and the API's delivered_qty.
 */
export const DEFAULT_ORDER_ITEM_COLUMNS: TableColumn[] = [
  { field: 'sl', label: 'Sl. No.', width: 7, align: 'center' },
  { field: 'product_name', label: 'Product', width: 30, align: 'left' },
  { field: 'unit', label: 'Unit', width: 7, align: 'center' },
  { field: 'ordered', label: 'Order', width: 10, align: 'right' },
  { field: 'delivered', label: 'Delivered', width: 10, align: 'right' },
  { field: 'remaining', label: 'Remaining', width: 10, align: 'right' },
  { field: 'rate', label: 'Rate', width: 10, align: 'right' },
  { field: 'amount', label: 'Amount', width: 14, align: 'right' },
];

const byKey = (list: FieldDef[]) =>
  list.reduce<Record<string, FieldDef>>((map, field) => {
    map[field.key] = field;
    return map;
  }, {});

/**
 * Every paper's fields in one map, for the lookups below.
 *
 * ⚠️ ONE PAIR OF MAPS, NOT TWO. Both branches built this and each covered only
 * the papers it knew about, so the merge arrived with ALL_INFO_BY_KEY over the
 * challan and the order beside INFO_BY_KEY over the challan and the hotel's --
 * two maps answering the same question, each blind to half the answer. A field
 * missing from whichever one a caller happened to use prints as its own key.
 *
 * ⚠️ Flat across doc types on purpose, and it only works because the keys do
 * not collide: the hotel reuses `branch_name`, `notes` and `printed_at` because
 * they mean the same thing on any paper, and everything else each paper adds is
 * its own. A key that meant two things on two papers would have to be renamed
 * before it went in here -- these lookups answer by key alone, and the renderer
 * asks them without knowing which document it is drawing.
 */
const ALL_INFO_BY_KEY = byKey([
  // The three Quotation reports: own qt_* keys, shared ones renamed by whatever follows.
  ...QUOTATION_REPORT_INFO_FIELDS,
  ...IMPORT_LANDED_COST_INFO_FIELDS,
  ...CASH_RECEIVED_INFO_FIELDS,
  ...IMPORT_REPORT_INFO_FIELDS,
  // Delivery Report first: its own keys, and the shared ones it names are renamed by those below.
  ...DELIVERY_REPORT_INFO_FIELDS,
  // Customer List first, for the same reason.
  ...CUSTOMER_LIST_INFO_FIELDS,
  ...ORDER_LIST_INFO_FIELDS,
  ...BUSINESS_SUMMARY_INFO_FIELDS,
  ...MONTHLY_STATEMENT_INFO_FIELDS,
  ...EXPENSE_REPORT_INFO_FIELDS,
  ...PRODUCT_PROFIT_LOSS_INFO_FIELDS,
  ...PRODUCT_PROFIT_SUMMARY_INFO_FIELDS,
  ...INVOICE_WISE_PROFIT_INFO_FIELDS,
  ...TRIAL_BALANCE_INFO_FIELDS,
  ...PROFIT_LOSS_INFO_FIELDS,
  ...BALANCE_SHEET_INFO_FIELDS,
  ...CASH_FLOW_STATEMENT_INFO_FIELDS,
  ...BANK_INFORMATION_INFO_FIELDS,
  ...DATE_WISE_TOTAL_INFO_FIELDS,
  ...VOUCHER_REGISTER_INFO_FIELDS,
  ...GENERAL_LEDGER_INFO_FIELDS,
  ...GROUP_REPORT_INFO_FIELDS,
  ...CUSTOMER_SALES_INFO_FIELDS,
  ...SALES_SUMMARY_INFO_FIELDS,
  ...SALES_REFERRER_INFO_FIELDS,
  ...RETURN_LEDGER_INFO_FIELDS,
  ...TILES_PURCHASE_INFO_FIELDS,
  ...CASH_BANK_INFO_FIELDS,
  ...PROJECT_REPORT_INFO_FIELDS,
  // Delivery History: own history_ keys; the shared ones it names are renamed by those below.
  ...DELIVERY_HISTORY_INFO_FIELDS,
  // Pending Deliveries: its own pd_ keys.
  ...PENDING_DELIVERIES_INFO_FIELDS,
  // LPG first: its own lpg_ keys, and the shared ones it names are renamed by those below.
  ...LPG_INFO_FIELDS,
  ...HALKHATA_INFO_FIELDS,
  ...ZAKAT_INFO_FIELDS,
  // The six product reports: own ps_/pl_/gs_/dw_/cw_ keys; shared ones renamed by those below.
  ...ALL_PRODUCT_REPORT_INFO_FIELDS,
  ...ALL_BRANCH_SOMITY_INFO_FIELDS,
  // First: it shares its keys with the sales invoice and renames none of them.
  ...QUOTATION_FIELD_CATALOG,
  // ⚠️ FIRST, not last, and it shares every key it has with a catalogue below --
  // debit, credit, balance, and the voucher/party words all mean here what they
  // mean everywhere. First, it names nothing and renames nothing; anything it
  // did own alone would still be added.
  ...LEDGER_REPORT_INFO_FIELDS,
  // ⚠️ FIRST, not last: the last definition of a key names it everywhere, and
  // these two share total_amount, as_on_date, branch_name ... with papers that
  // came before them. First, they add their own keys and rename nothing.
  ...COMPANY_SCHEME_RECEIVABLE_INFO_FIELDS,
  ...COMPANY_SCHEME_RECEIPTS_INFO_FIELDS,
  ...SALARY_SHEET_INFO_FIELDS,
  ...SALARY_YEAR_EMPLOYEE_INFO_FIELDS,
  ...SALARY_STATEMENT_INFO_FIELDS,
  ...SALARY_YEAR_DEPARTMENT_INFO_FIELDS,
  ...SALARY_YEAR_ACCOUNT_INFO_FIELDS,
  // The two stock papers, first for the same reason: they share total_amount,
  // as_on_date, branch_name, report_range, line_count and total_balance with
  // papers already in this list, and all they have to add is the three opening
  // / stock-in / stock-out totals.
  ...PRODUCT_STOCK_INFO_FIELDS,
  ...STOCK_DETAILS_INFO_FIELDS,
  ...FIELD_CATALOG,
  ...ORDER_FIELD_CATALOG,
  ...HOTEL_BILL_FIELDS,
  ...HOTEL_RECEIPT_FIELDS,
  ...SALES_INVOICE_FIELD_CATALOG,
  ...PURCHASE_INVOICE_FIELD_CATALOG,
  // Last, and it shares nothing with the rest: a ledger's own keys are three
  // facts and three totals no voucher has. Anything it did share would take the
  // name of the paper that came before it, which is what keeps a challan's
  // "Number of Items" from becoming a ledger's "Number of Vouchers" everywhere.
  ...LEDGER_INFO_FIELDS,
  ...LEDGER_DETAILS_INFO_FIELDS,
  ...DUE_LIST_INFO_FIELDS,
  ...ORDER_TRANSACTION_INFO_FIELDS,
  // The two manufacturing papers: own pr_* / pc_* keys only, so they add names
  // and rename nothing.
  ...PRODUCTION_REGISTER_INFO_FIELDS,
  ...BATCH_COSTING_INFO_FIELDS,
  ...MATERIAL_ISSUE_SUMMARY_INFO_FIELDS,
  ...MATERIAL_ISSUE_PRODUCT_WISE_INFO_FIELDS,
  ...MATERIAL_ISSUE_INFO_FIELDS,
  ...DEPT_SALARY_INFO_FIELDS,
  ...WAGE_SHEET_INFO_FIELDS,
  ...LOAN_LEDGER_INFO_FIELDS,
  ...FESTIVAL_BONUS_INFO_FIELDS,
  ...ATTENDANCE_INFO_FIELDS,
  ...ATT_MONTHLY_INFO_FIELDS,
  ...EMPLOYEE_LIST_INFO_FIELDS,
  ...BUYER_DUES_INFO_FIELDS,
  ...SOLD_UNIT_INFO_FIELDS,
  ...UNIT_FITTINGS_INFO_FIELDS,
  ...UNIT_HANDOVER_INFO_FIELDS,
  ...INSTALLMENT_STATEMENT_INFO_FIELDS,
  ...LOW_STOCK_INFO_FIELDS,
  ...STOCK_ALERT_INFO_FIELDS,
  ...PRODUCT_LIST_INFO_FIELDS,
  ...PRODUCT_TRACKING_INFO_FIELDS,
  ...DUE_INSTALLMENT_INFO_FIELDS,
  ...BANK_RECON_INFO_FIELDS,
  ...APPROVAL_AUDIT_INFO_FIELDS,
  ...PL_DATE_WISE_INFO_FIELDS,
  ...COLLECTION_SHEET_INFO_FIELDS,
  ...EMPLOYEE_COLLECTION_INFO_FIELDS,
  ...BRANCH_CHALLAN_INFO_FIELDS,
]);

const ALL_LINE_BY_KEY = byKey([
  ...QUOTATION_REPORT_LINE_FIELDS,
  ...IMPORT_LANDED_COST_LINE_FIELDS,
  ...CASH_RECEIVED_LINE_FIELDS,
  ...IMPORT_REPORT_LINE_FIELDS,
  ...DELIVERY_REPORT_LINE_FIELDS,
  ...CUSTOMER_LIST_LINE_FIELDS,
  ...ORDER_LIST_LINE_FIELDS,
  ...BUSINESS_SUMMARY_LINE_FIELDS,
  ...MONTHLY_STATEMENT_LINE_FIELDS,
  ...EXPENSE_REPORT_LINE_FIELDS,
  ...PRODUCT_PROFIT_LOSS_LINE_FIELDS,
  ...PRODUCT_PROFIT_SUMMARY_LINE_FIELDS,
  ...INVOICE_WISE_PROFIT_LINE_FIELDS,
  ...TRIAL_BALANCE_LINE_FIELDS,
  ...PROFIT_LOSS_LINE_FIELDS,
  ...BALANCE_SHEET_LINE_FIELDS,
  ...CASH_FLOW_STATEMENT_LINE_FIELDS,
  ...BANK_INFORMATION_LINE_FIELDS,
  ...DATE_WISE_TOTAL_LINE_FIELDS,
  ...VOUCHER_REGISTER_LINE_FIELDS,
  ...GENERAL_LEDGER_LINE_FIELDS,
  ...GROUP_REPORT_LINE_FIELDS,
  ...CUSTOMER_SALES_LINE_FIELDS,
  ...SALES_SUMMARY_LINE_FIELDS,
  ...SALES_REFERRER_LINE_FIELDS,
  ...RETURN_LEDGER_LINE_FIELDS,
  ...TILES_PURCHASE_LINE_FIELDS,
  ...CASH_BANK_LINE_FIELDS,
  ...PROJECT_REPORT_LINE_FIELDS,
  ...DELIVERY_HISTORY_LINE_FIELDS,
  ...PENDING_DELIVERIES_LINE_FIELDS,
  ...ALL_LPG_LINE_FIELDS,
  ...ALL_HALKHATA_LINE_FIELDS,
  ...ZAKAT_LINE_FIELDS,
  ...ALL_PRODUCT_REPORT_LINE_FIELDS,
  ...ALL_BRANCH_SOMITY_LINE_FIELDS,
  ...QUOTATION_LINE_FIELDS,
  // First for the reason the info map above is: every key it has is shared --
  // product, qty, rate, debit, credit, the balance -- so it adds nothing and
  // renames nothing.
  ...LEDGER_REPORT_LINE_FIELDS,
  // First for the reason the info map above is: they share product_name, code,
  // brand, category, group, unit, qty, price, amount and balance with the
  // invoice catalogues, and add only opening / stock_in / stock_out / purchase_pct.
  ...PRODUCT_STOCK_LINE_FIELDS,
  ...STOCK_DETAILS_LINE_FIELDS,
  ...COMPANY_SCHEME_RECEIVABLE_LINE_FIELDS, ...COMPANY_SCHEME_RECEIPTS_LINE_FIELDS, ...SALARY_SHEET_LINE_FIELDS, ...WAGE_SHEET_LINE_FIELDS, ...WAGE_SUMMARY_LINE_FIELDS, ...SALARY_YEAR_EMPLOYEE_LINE_FIELDS, ...SALARY_YEAR_MONTH_LINE_FIELDS, ...SALARY_YEAR_DEPARTMENT_LINE_FIELDS, ...SALARY_YEAR_ACCOUNT_LINE_FIELDS, ...LINE_FIELDS, ...ORDER_LINE_FIELDS, ...HOTEL_BILL_LINE_FIELDS, ...SALES_INVOICE_LINE_FIELDS, ...PURCHASE_INVOICE_LINE_FIELDS, ...LEDGER_LINE_FIELDS, ...LEDGER_DETAILS_LINE_FIELDS, ...DUE_LIST_LINE_FIELDS, ...ORDER_TRANSACTION_LINE_FIELDS, ...PRODUCTION_REGISTER_LINE_FIELDS, ...BATCH_COSTING_LINE_FIELDS, ...MATERIAL_ISSUE_SUMMARY_LINE_FIELDS, ...MATERIAL_ISSUE_PRODUCT_WISE_LINE_FIELDS, ...MATERIAL_ISSUE_LINE_FIELDS, ...DEPT_SALARY_LINE_FIELDS, ...LOAN_LEDGER_LINE_FIELDS, ...FESTIVAL_BONUS_LINE_FIELDS, ...ATTENDANCE_LINE_FIELDS, ...ATT_MONTHLY_LINE_FIELDS, ...EMPLOYEE_LIST_LINE_FIELDS, ...BUYER_DUES_LINE_FIELDS, ...SOLD_UNIT_LINE_FIELDS, ...UNIT_FITTINGS_LINE_FIELDS, ...UNIT_HANDOVER_LINE_FIELDS, ...INSTALLMENT_STATEMENT_LINE_FIELDS, ...LOW_STOCK_LINE_FIELDS, ...STOCK_ALERT_LINE_FIELDS, ...PRODUCT_LIST_LINE_FIELDS, ...PRODUCT_TRACKING_LINE_FIELDS, ...DUE_INSTALLMENT_LINE_FIELDS, ...BANK_RECON_LINE_FIELDS, ...APPROVAL_AUDIT_LINE_FIELDS, ...PL_DATE_WISE_LINE_FIELDS, ...COLLECTION_SHEET_LINE_FIELDS, ...EMPLOYEE_COLLECTION_LINE_FIELDS, ...BRANCH_CHALLAN_LINE_FIELDS]);

/** The catalogue's own name for a field, or the key itself if it is unknown. */
export const fieldName = (key: string) =>
  ALL_INFO_BY_KEY[key]?.name ?? ALL_LINE_BY_KEY[key]?.name ?? key;

export const lineFieldName = (key: string) => ALL_LINE_BY_KEY[key]?.name ?? key;

export const isNumericField = (key: string) =>
  Boolean(ALL_INFO_BY_KEY[key]?.numeric || ALL_LINE_BY_KEY[key]?.numeric);

/** True where a line field is one the totals band can add up. */
export const isNumericLineField = (key: string) =>
  Boolean(ALL_LINE_BY_KEY[key]?.numeric);

/**
 * How a field is printed, where DocumentPrint's own switch does not claim it.
 *
 * See FieldDef.format. Returns undefined for the sales challan's fields, every
 * one of which is either a plain string or already has a case of its own --
 * which is what keeps this from changing a single challan.
 */
export const fieldFormat = (key: string): FieldDef | undefined =>
  ALL_INFO_BY_KEY[key] ?? ALL_LINE_BY_KEY[key];

/* ------------------------------------------------------------------ */
/* Presets                                                             */
/* ------------------------------------------------------------------ */

/**
 * Ids are fixed rather than generated. A template is saved and read back, and
 * a band whose id changed between two loads would look like a different band
 * to React -- and to a tenant who had just dragged it somewhere.
 */
const band = <T extends Band>(value: T) => value;

const standardChallan = (): PrintTemplate => ({
  version: 1,
  docType: 'sales_challan',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Delivery Challan',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'party_name', label: 'Party' },
        { field: 'vr_no', label: 'Invoice No' },
        { field: 'manual_address', label: 'Address', hideIfEmpty: true },
        { field: 'vr_date', label: 'Invoice Date' },
        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'order_no', label: 'Order No', hideIfEmpty: true },
        // The handwritten challan's own number and date, for a Tiles and
        // Sanitary branch. Both hide on every other trade.
        { field: 'manual_challan_no', label: 'Challan No', hideIfEmpty: true },
        { field: 'manual_challan_date', label: 'Challan Date', hideIfEmpty: true },
      ],
    }),
    band<InfoBand>({
      id: 'transport',
      type: 'info',
      show: true,
      columns: 3,
      layout: 'inline',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'vehicle_no', label: 'Vehicle No', hideIfEmpty: true },
        { field: 'driver_name', label: 'Driver', hideIfEmpty: true },
        { field: 'driver_mobile', label: 'Mobile', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: 'Sl. No.', width: 6, align: 'center' },
        { field: 'product_name', label: 'Product Name', width: 42, align: 'left' },
        // "256.06 sqf" -- the measured figure and its own unit in one cell.
        // See cell('measurement_qty_unit') in DocumentPrint.
        { field: 'measurement_qty_unit', label: 'Meas.', width: 14, align: 'right' },
        { field: 'packaging_text', label: 'Packaging', width: 18, align: 'left' },
        // Quantity carries its own unit ("20 Bag") -- see cell('qty') in
        // DocumentPrint -- so there is no separate Unit column to repeat it in.
        { field: 'qty', label: 'Quantity', width: 20, align: 'right' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [{ field: 'total_qty', label: 'Total Quantity' }],
    }),
    band<NotesBand>({
      id: 'notes',
      type: 'notes',
      show: false,
      text: '',
      align: 'left',
      boxed: false,
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 60,
      items: [
        { label: 'Receiver Signature' },
        { label: 'Driver Signature' },
        { label: 'Sales By', field: 'created_by' },
      ],
    }),
  ],
});

/** Priced: the same challan with rate and amount, for a customer who wants it. */
const pricedChallan = (): PrintTemplate => {
  const template = standardChallan();
  const table = template.bands.find((b) => b.id === 'table') as TableBand;
  table.columns = [
    { field: 'sl', label: 'Sl. No.', width: 7, align: 'center' },
    { field: 'product_name', label: 'Product Name', width: 41, align: 'left' },
    { field: 'qty_unit', label: 'Quantity', width: 14, align: 'right' },
    { field: 'price', label: 'Rate', width: 15, align: 'right' },
    { field: 'amount', label: 'Amount', width: 23, align: 'right' },
  ];
  const totals = template.bands.find((b) => b.id === 'totals') as TotalsBand;
  totals.items = [
    { field: 'total_qty', label: 'Total Quantity' },
    { field: 'total_amount', label: 'Total Amount' },
    { field: 'amount_words', label: 'In Words' },
  ];
  return template;
};

/**
 * The shape of a Bengali order pad: every fact on its own boxed line, the
 * table below it, the terms at the foot. Labels are left in English because a
 * preset cannot know the tenant's wording -- renaming them is the first thing
 * the designer is for.
 */
const padChallan = (): PrintTemplate => {
  const template = standardChallan();
  template.fontSize = 14;

  const title = template.bands.find((b) => b.id === 'title') as TitleBand;
  title.underline = true;

  const info = template.bands.find((b) => b.id === 'info') as InfoBand;
  info.columns = 1;
  info.boxed = true;
  info.items = [
    { field: 'party_name', label: 'Receiver Name' },
    { field: 'manual_address', label: 'Address' },
    { field: 'order_no', label: 'Order No' },
    { field: 'vr_no', label: 'Challan No' },
    { field: 'vr_date', label: 'Date' },
  ];

  const transport = template.bands.find((b) => b.id === 'transport') as InfoBand;
  transport.columns = 1;
  transport.layout = 'rows';
  transport.boxed = true;
  transport.items = [
    { field: 'vehicle_no', label: 'Truck No' },
    { field: 'driver_name', label: 'Driver Name' },
    { field: 'driver_mobile', label: 'Mobile No' },
  ];

  const table = template.bands.find((b) => b.id === 'table') as TableBand;
  table.fillerRows = 4;

  const notes = template.bands.find((b) => b.id === 'notes') as NotesBand;
  notes.show = true;
  notes.boxed = true;
  notes.text =
    'Goods once delivered against this challan are the receiver’s responsibility. Any shortage in weight or quantity must be reported before the vehicle leaves.';

  return template;
};

/**
 * The shape of a printed Bengali order pad, with no product table at all.
 *
 * Every fact on its own boxed line -- goods, bags, quantity, lorry, driver --
 * because that is what a pad from the press looks like and what the person at
 * the gate is used to filling in. The product lines come through the
 * `product_*` fields, which run them together onto one line each instead of
 * drawing a table.
 *
 * The last three lines are blank on purpose. The fare agreed at the gate, the
 * advance handed over and what is still owed are not in the books, so the paper
 * carries the label and a rule and the gate writes them in -- exactly as the
 * printed pad does.
 */
const bengaliPadChallan = (): PrintTemplate => {
  const template = standardChallan();
  template.fontSize = 14;

  const title = template.bands.find((b) => b.id === 'title') as TitleBand;
  title.text = 'ডেলিভারি চালান';
  title.underline = true;

  const info = template.bands.find((b) => b.id === 'info') as InfoBand;
  info.columns = 1;
  info.boxed = true;
  // Wider than the default nine. Bengali sets wider per character than Latin,
  // and "ড্রাইভারের নাম" is the longest label on this pad -- at nine it would
  // wrap onto a second line and stand that one row taller than the rest.
  info.labelWidth = 11;
  info.items = [
    { field: 'party_name', label: 'প্রাপকের নাম' },
    { field: 'manual_address', label: 'ঠিকানা' },
    { field: 'order_no', label: 'অর্ডার নং' },
    { field: 'acc_name', label: 'হিসাব হবে' },
    { field: 'product_names', label: 'দ্রব্যের নাম' },
    { field: 'product_bag_list', label: 'বস্তা' },
    { field: 'product_qty_list', label: 'পরিমাণ' },
    { field: 'vehicle_no', label: 'ট্রাক নং' },
    { field: 'driver_name', label: 'ড্রাইভারের নাম' },
    { field: 'driver_mobile', label: 'মোবাইল নং' },
    { field: 'truck_fare', label: 'মোট ভাড়া' },
    // Still blank lines. Unlike the fare and the account, the advance handed to
    // the driver and what is left owing are not recorded anywhere in the
    // system, so the paper carries the label and a rule and the gate writes
    // them in -- which is what the printed pad does.
    { field: 'blank', label: 'অগ্রীম', hideIfEmpty: false },
    { field: 'blank', label: 'পাওনা', hideIfEmpty: false },
  ];

  // The transport block is already inside the list above, line by line.
  const transport = template.bands.find((b) => b.id === 'transport') as InfoBand;
  transport.show = false;

  // The whole point of this preset: the goods are lines, not a table.
  const table = template.bands.find((b) => b.id === 'table') as TableBand;
  table.show = false;

  const totals = template.bands.find((b) => b.id === 'totals') as TotalsBand;
  totals.show = false;

  const notes = template.bands.find((b) => b.id === 'notes') as NotesBand;
  notes.show = true;
  notes.align = 'center';
  notes.text =
    'বিঃদ্রঃ চালানে উল্লেখিত পণ্যের ওজন বা পরিমাণ কম হলে ট্রাক ভাড়া থেকে কর্তন করে ভাড়া প্রদান করার জন্য অনুরোধ করা হলো।';

  const signature = template.bands.find((b) => b.id === 'signature') as SignatureBand;
  signature.items = [{ label: 'ড্রাইভারের স্বাক্ষর' }, { label: 'কর্তৃপক্ষের স্বাক্ষর' }];

  return template;
};

/**
 * The sales order as it prints today.
 *
 * Drawn to match the paper that OrderTransactionPrint hard-codes, so that a
 * branch switching to the designer gets the sheet it already knows and can then
 * change it. A new default that looked better would still be a new sheet
 * arriving without warning on somebody's customer-facing paper.
 *
 * Two info columns, because the order's facts fall naturally in two halves: who
 * it is for on the left, what was agreed on the right. Then the deliveries made
 * against it, and what they come to.
 *
 * ⚠️ THREE HEADINGS ARE WRITTEN AS TOKENS, not as words, and they have to be:
 * this one layout is what the Orders screen prints a PURCHASE order on as well.
 * Fixed words put "Sales Details" at the top of a purchase order and "Customer
 * Name" against its supplier. {order_type_label}, {party_label} and
 * {received_label} are answered by the order itself -- see orderTypeWords() in
 * Orders.tsx and caption() in DocumentPrint -- and a tenant who would rather
 * have one word on every sheet just types it over the token.
 */
const standardOrder = (): PrintTemplate => ({
  version: 1,
  docType: 'sales_order',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      // Read in pairs: the band lays two columns out row by row, so these are
      // interleaved left, right, left, right. Who the order is for runs down
      // the left; what was agreed runs down the right, in the order the sheet
      // people already use puts them.
      items: [
        { field: 'order_for', label: '{party_label}' },
        { field: 'product_name', label: 'Product Name' },

        { field: 'address', label: 'Address', hideIfEmpty: true },
        { field: 'contract_order_qty', label: 'Contact Qty', hideIfEmpty: true },

        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'order_rate', label: 'Order Rate' },

        { field: 'duration', label: 'Duration', hideIfEmpty: true },
        { field: 'total_order', label: 'Order Qty' },

        { field: 'delivery_location', label: 'Delivery Location', hideIfEmpty: true },
        { field: 'order_amount', label: 'Amount' },

        { field: 'order_number', label: 'Order No' },
      ],
    }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: '{order_type_label} Details',
      align: 'center',
      scale: 1.1,
      underline: false,
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      // ⚠️ The four totals that stood beside this table are gone from the
      // totals band below and foot the columns instead: the same figures,
      // each under its own heading, in one ruled line rather than four
      // stacked ones. A rate has no total and gets a blank cell.
      totalRow: true,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: 'Sl. No.', width: 7, align: 'center' },
        { field: 'vr_no', label: 'Inv. No.', width: 15, align: 'center' },
        { field: 'date', label: 'Inv. Date', width: 12, align: 'center' },
        { field: 'vehicle_no', label: 'Vehicle No.', width: 14, align: 'center' },
        { field: 'qty', label: 'Quantity', width: 12, align: 'right' },
        { field: 'price', label: 'Rate', width: 8, align: 'right' },
        { field: 'amount', label: 'Amount', width: 12, align: 'right' },
        { field: 'received', label: '{received_label}', width: 10, align: 'right' },
        { field: 'due', label: 'Due Amount', width: 12, align: 'right' },
      ],
    }),
    // ⚠️ EMPTY, AND KEPT. The four totals it held -- quantity, amount,
    // received, due -- now foot the table above, each under the column it
    // belongs to, in one ruled line instead of four stacked ones beside it.
    // Repeating them here would print every figure twice.
    //
    // The band stays so that a property wanting a total the table cannot foot
    // has somewhere to put it; with no items it draws nothing at all.
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'inline',
      items: [],
    }),
    // The order's own note, under the totals where the sheet has always put it.
    //
    // An info band rather than the notes band beneath it, and the difference
    // matters: the notes band prints a FIXED string the tenant types once --
    // terms and conditions, the same on every sheet -- while this prints what
    // was written on this order. Hidden when there is none, so an order with no
    // note does not print an empty label.
    band<InfoBand>({
      id: 'order-note',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'inline',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [{ field: 'notes', label: 'Notes', hideIfEmpty: true }],
    }),
    band<NotesBand>({
      id: 'notes',
      type: 'notes',
      show: false,
      text: '',
      align: 'left',
      boxed: false,
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 60,
      // ⚠️ The person at the printer, not the voucher's creator. The hard-coded
      // order sheet this layout replaced printed the signed-in user here, and a
      // paper that changed whose name it asks to sign would be a change nobody
      // asked for. `created_by` is still in the catalogue for a property that
      // wants to name the clerk instead.
      items: [{ label: 'Prepared by', field: 'printed_by' }, { label: 'Authorized by' }],
    }),
  ],
});

export type PresetDef = {
  id: string;
  name: string;
  /** One line saying who this preset is for. */
  hint: string;
  build: () => PrintTemplate;
};

/**
 * The hotel bill.
 *
 * ⚠️ Base, service charge and VAT each shown on their own line rather than
 * folded into a total. A bill that gives only the final figure is unusable to
 * the guest's own accountant, and useless as evidence for a VAT return.
 *
 * ⚠️ It is titled "Bill", not "VAT Challan" or মূসক ৬.৩. Whether the client's
 * hotel must issue a Mushak 6.3 -- and whether an EFD machine is involved -- is
 * open question 6 in §6.3 of the spec and has not been answered. A Mushak has a
 * mandated format and an unbroken government serial, and calling this one would
 * be claiming something nobody has checked. When the answer comes it is a
 * layout saved in the designer plus, if a serial is required, a numbering
 * decision -- not a rewrite of this file.
 */
const hotelBill = (): PrintTemplate => ({
  version: 1,
  docType: 'hotel_bill',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Bill',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'guest_name', label: 'Guest' },
        { field: 'booking_no', label: 'Booking No' },
        { field: 'guest_mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'check_in_date', label: 'Check-in' },
        { field: 'room_list', label: 'Room' },
        { field: 'check_out_date', label: 'Check-out' },
        // Hidden when absent rather than printing "Billed To:" with a blank
        // beside it -- most stays are settled at the counter and belong to
        // nobody but the guest.
        { field: 'billed_to', label: 'Billed To', hideIfEmpty: true },
        // And who pays, where that is somebody else again: a bill made out
        // to the guest's employer and carried on a company's account. Hidden
        // where it would only repeat the line above.
        { field: 'bill_owed_by', label: 'On account of', hideIfEmpty: true, hideIfEqualTo: 'billed_to' },
        { field: 'nights', label: 'Nights' },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: 'Sl.', width: 6, align: 'center' },
        // ⚠️ The room, WHAT IT WAS LET AS, and the dates on one line, with the
        // type's own sentence beneath it in brackets. A bill naming "MB / 101"
        // and nothing else leaves the guest's own accountant with no record of
        // what was paid for -- and the sentence is the type's, so it is written
        // once on the Room Types screen rather than onto every room.
        //
        // A charge reads the other way up: what it IS on the line -- "Ticket"
        // -- and what for beneath, plain, as the desk typed it. One sub-field
        // carries both, brackets included where they belong (see the
        // catalogue), which is why the column adds none of its own.
        //
        // The second line is simply not drawn where a row has nothing to say,
        // so a property that never fills those in prints what it always did.
        {
          field: 'description_with_type',
          label: 'Description',
          width: 45,
          align: 'left',
          subField: 'line_detail',
        },
        { field: 'quantity', label: 'Qty', width: 7, align: 'right' },
        { field: 'unit_rate', label: 'Rate', width: 13, align: 'right' },
        // ⚠️ AND NOTHING AFTER IT. There was a "Total" column carrying the
        // line's own tax, and it footed to nothing: the column added up to
        // 3,019 while "Room & Charges" underneath said 2,500, and the reader was
        // left to work out that the difference was the tax listed further down.
        // The tax is stated once, in the footing, on the whole bill -- so the
        // last money column here is what the footing starts from.
        { field: 'base_amount', label: 'Amount', width: 17, align: 'right' },
        // ⚠️ WHICH RATE, not how much. A bill carries several -- 15% on an
        // air-conditioned room, 7.5% on a fan one, 5% on dinner -- and the
        // question a guest asks is which one applied to what. One narrow column
        // answers it; the money is grouped by rate in the footing, where it can
        // be divided back out and checked.
        { field: 'vat_rate', label: 'VAT', width: 7, align: 'right' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      // Stacked, and it matters here: a bill's figures are read downwards, each
      // against the one above it.
      layout: 'rows',
      items: [
        // ⚠️ THE ORDER IS THE ARITHMETIC, and it is the client's (2026-08-29):
        // the two taxes fall on the room and charges, they add up to the gross,
        // and the discount comes off THAT. A paper that put the discount higher
        // would be showing a subtraction the figures below it did not do.
        // Hidden (nought) on a discounted bill, which opens on
        // bill_charges_incl instead -- see HotelPaper::bill.
        { field: 'bill_base', label: 'Room & Charges', hideIfEmpty: true },
        // Both hidden when zero: a property whose rates are still at zero --
        // which is every install until the client's consultant answers §6.3 --
        // should print a bill with no tax lines on it, not two zeroes.
        { field: 'bill_service_charge', label: 'Service Charge', hideIfEmpty: true },
        { field: 'bill_vat', label: 'VAT', hideIfEmpty: true },
        // Drawn only where the bill carries more than one rate -- see the field.
        { field: 'bill_vat_summary', label: 'VAT by rate', hideIfEmpty: true },
        // Ruled off above: the charges and the two taxes add up to this.
        { field: 'bill_gross', label: 'Gross', ruleAbove: true, hideIfEmpty: true },
        // ⚠️ A DISCOUNTED BILL (owner, 2026-11-09) reads downwards with the
        // VAT once: Room Charges (VAT incl.) 1,150 / Discount 150 / Net Amount
        // 1,000 / Rent (excl. VAT) 869.57 / VAT 15% 130.43. The four lines
        // above are nought on it and hide; these are nought on any other bill.
        { field: 'bill_charges_incl', label: 'Room Charges (VAT incl.)', hideIfEmpty: true },
        // Hidden on a bill with no discount: a paper that prints "Discount —"
        // on every stay invites the question every time, and the answer is
        // always "none was given".
        { field: 'bill_discount', label: 'Discount', hideIfEmpty: true },
        // ⚠️ No Rounding line, by the client's decision. The rounding still
        // happens -- §6.3 rounds the bill once to the nearest taka, and the
        // ledger still has a head for the poisha -- it simply is not a line the
        // guest is shown. `bill_rounding` stays in the catalogue for a property
        // that wants it back.
        //
        // What is actually asked for at the counter: gross less discount,
        // rounded once.
        //
        // ⚠️ Off the paper on a bill nobody discounted, where it is the gross
        // again -- the same figure printed twice makes the reader hunt for a
        // difference that is not there. It comes back the moment something is
        // taken off, and on the rare bill where §6.3's rounding moved the total
        // by a few poisha.
        // Ruled off above: the discount comes off the gross to make this.
        {
          field: 'bill_rounded',
          label: 'Net Amount',
          hideIfEqualTo: 'bill_gross',
          ruleAbove: true,
        },
        // What the net is made of, VAT shown once: ONE line naming every rate
        // on the bill ("VAT 5% / 7.5% / 15%") over the whole VAT (owner,
        // 2026-11-10). bill_vat_on_net_2 is always nought now and hides; it
        // stays for saved layouts that still hold it.
        { field: 'bill_net_ex_vat', label: 'Rent (excl. VAT)', hideIfEmpty: true },
        { field: 'bill_vat_on_net', label: 'VAT {bill_vat_on_net_rate}', hideIfEmpty: true },
        { field: 'bill_vat_on_net_2', label: 'VAT {bill_vat_on_net_2_rate}', hideIfEmpty: true },
        // ⚠️ No "In Words" line either, by the same decision. The field stays in
        // the catalogue -- a property that wants the amount spelled out adds it
        // back in the designer -- it is simply not on the bill as it ships.
        //
        // Ruled off above so the breakdown above does not read into it.
        { field: 'bill_paid', label: 'Paid', ruleAbove: true },
        // Only on a bill that had a balance forgiven after check-out; the
        // nought on every other bill is hidden.
        { field: 'bill_written_off', label: 'Written off', hideIfEmpty: true },
        // And again: what was paid comes off what is owed.
        { field: 'bill_due', label: 'Balance Due', ruleAbove: true },
      ],
    }),
    band<NotesBand>({
      id: 'notes',
      type: 'notes',
      show: false,
      text: '',
      align: 'left',
      boxed: false,
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 50,
      items: [{ label: 'Guest Signature' }, { label: 'For the Hotel' }],
    }),
  ],
});

/**
 * The money receipt.
 *
 * ⚠️ NO TABLE BAND AT ALL, and no tax line anywhere. A receipt is one payment;
 * a table on it would be the bill, and a VAT line on it would make it a VAT
 * invoice for money taken against a stay that has not happened (OPEN-12).
 * The catalogue behind this doc type offers neither, so a tenant editing it in
 * the designer cannot add them back.
 *
 * Landscape half-page would be closer to what a real receipt book looks like,
 * but portrait is what every other paper in the app prints and what every
 * tenant's printer is set up for. A property that wants a half sheet says so in
 * the designer.
 */
const hotelReceipt = (): PrintTemplate => ({
  version: 1,
  docType: 'hotel_money_receipt',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Money Receipt',
      align: 'center',
      scale: 1.5,
      underline: true,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'payment_no', label: 'Receipt No' },
        { field: 'payment_date', label: 'Date' },
        { field: 'guest_name', label: 'Received From' },
        { field: 'booking_no', label: 'Booking No' },
        { field: 'guest_mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'method', label: 'Paid By' },
      ],
    }),
    band<InfoBand>({
      id: 'amount',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'rows',
      // Boxed, because this is the line the whole paper exists for and it
      // should not read as one of six facts.
      boxed: true,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: 2,
      rowGap: 0,
      items: [
        // ⚠️ "Received" or "Refund". A refund is stored positive, so without
        // this the two papers are the same document with the same figure on it.
        { field: 'receipt_kind', label: 'Nature' },
        { field: 'receipt_amount', label: 'Amount' },
        { field: 'receipt_words', label: 'In Words' },
        { field: 'purpose', label: 'On Account Of' },
        { field: 'reference', label: 'Cheque / Txn No', hideIfEmpty: true },
      ],
    }),
    band<InfoBand>({
      id: 'stay',
      type: 'info',
      show: true,
      columns: 3,
      layout: 'inline',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'check_in_date', label: 'Check-in' },
        { field: 'check_out_date', label: 'Check-out' },
        { field: 'room_list', label: 'Room', hideIfEmpty: true },
      ],
    }),
    band<NotesBand>({
      id: 'notes',
      type: 'notes',
      show: true,
      // ⚠️ Says what the paper is, in words, on the paper itself. An advance is
      // money held against a stay that has not happened -- a guest who reads
      // this as a bill has been told the wrong thing by their own receipt.
      text: 'An advance is money held against the stay. The bill is issued separately.',
      align: 'left',
      boxed: false,
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 50,
      items: [{ label: 'Received By' }],
    }),
  ],
});

/**
 * The Electronics Sales Invoice -- built to match, field for field, the
 * arrangement ElectronicsSalesInvoicePrintBase.tsx has always printed by
 * default: two-column party/voucher info, the product table with warranty as
 * a sub-line, a right-aligned totals column, the Installment Details table
 * beside it, and a signature line under the person who printed it. A branch
 * that never opens the designer gets exactly what it got before this
 * existed -- see the plan's Verification task for how that is checked.
 */
const salesInvoice = (): PrintTemplate => ({
  version: 1,
  docType: 'sales_invoice',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Sales Invoice',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      // This band was 6em wide, sized when its longest label was "Invoice No"
      // and 9em felt too big for "Name"/"Date". Tiles and Sanitary's four
      // figures changed the longest label -- "Manual Voucher Number" runs to
      // twenty-one characters -- so it is back to DEFAULT_LABEL_WIDTH (9em).
      // The four only show on a tiles bill; on every other trade the band
      // keeps its old shape because the items are in it but hide.
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'party_name', label: 'Name' },
        { field: 'vr_no', label: 'Invoice No' },
        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'vr_date', label: 'Date' },
        { field: 'manual_address', label: 'Address', hideIfEmpty: true },
        { field: 'notes', label: 'Notes', hideIfEmpty: true },
        // Hidden when the sale has none, so a trade that never types one keeps
        // the paper it had.
        { field: 'vehicle_no', label: 'Vehicle No', hideIfEmpty: true },
        { field: 'order_number', label: 'Sales Order', hideIfEmpty: true },
        { field: 'manual_voucher_no', label: 'Manual Voucher No', hideIfEmpty: true },
        { field: 'manual_voucher_date', label: 'Manual Voucher Date', hideIfEmpty: true },
        { field: 'manual_challan_no', label: 'Manual Challan No', hideIfEmpty: true },
        { field: 'manual_challan_date', label: 'Manual Challan Date', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      // ⚠️ ON, and it is the columns that decide what it says. The foot prints
      // a total only for a column the paper knows one for -- `qty` and `amount`
      // here, and the rate beside them not at all (six identical prices do not
      // add up to anything a reader wants). So the row arrives already summing
      // just the quantity and the money, with no rule of its own to learn.
      // A tenant who has saved a layout of their own keeps their own setting;
      // this is the built-in default, as every default here is.
      totalRow: true,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: '#', width: 5, align: 'center' },
        {
          field: 'product_name',
          label: 'Product',
          width: 38,
          align: 'left',
          // The room's second line, borrowed by name -- here it is the
          // warranty, printed under the product exactly as
          // getWarrantyInfo() always has.
          subField: 'warranty',
        },
        { field: 'measurement_qty', label: 'Measurement', width: 12, align: 'right' },
        { field: 'packaging_text', label: 'Packaging', width: 17, align: 'left' },
        { field: 'qty', label: 'Qty', width: 9, align: 'center' },
        { field: 'price', label: 'Rate', width: 10, align: 'right' },
        { field: 'amount', label: 'Amount', width: 9, align: 'right' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [
        { field: 'grand_total', label: 'Total Tk.', ruleAbove: false },
        { field: 'tds_amount', label: '{tds_name} Tk.', hideIfEmpty: true },
        { field: 'service_charge_amount', label: '{service_charge_name} Tk.', hideIfEmpty: true },
        { field: 'carrying_outward_amount', label: '{carrying_outward_name} Tk.', hideIfEmpty: true },
        { field: 'discount_amount', label: 'Discount Tk.', hideIfEmpty: true },
        { field: 'net_amount', label: 'Net Tk.', ruleAbove: true },
        { field: 'received_amount', label: 'Received Tk.' },
        { field: 'due_amount', label: 'Due Tk.', ruleAbove: true },
        // The bill's own due, plus what the party already owed. `ruleAbove` on
        // the lower line is the dash between the two -- the same way Net and
        // Due are read as a sum. Both drop off a party that owed nothing
        // before this bill: hideIfEmpty takes the nought, and hideIfEqualTo
        // takes the case where Final Due and Due are the same figure, which
        // would otherwise be the same line printed twice.
        { field: 'previous_due', label: 'Previous Due Tk.', hideIfEmpty: true },
        {
          field: 'final_due',
          label: 'Final Due Tk.',
          hideIfEmpty: true,
          ruleAbove: true,
          hideIfEqualTo: 'due_amount',
        },
        // The shop's own reading of the bill: the net plus what the party
        // already owed, which is the figure a khata is settled against.
        // ⚠️ hideIfEqualTo takes it off a party who owed nothing before this
        // bill -- there it is the net over again, and "Net Tk. 3,600 / Grand
        // Total Tk. 3,600" sends the reader looking for a difference.
        {
          field: 'net_plus_previous',
          label: 'Grand Total Tk.',
          hideIfEmpty: true,
          ruleAbove: true,
          hideIfEqualTo: 'net_amount',
        },
      ],
    }),
    band<InstallmentBand>({
      id: 'installments',
      type: 'installments',
      show: true,
      title: 'Installment Details',
      bordered: true,
      columns: DEFAULT_INSTALLMENT_COLUMNS,
      width: 100,
    }),
    band<InfoBand>({
      id: 'amount-words',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'inline',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [{ field: 'amount_words', label: 'Net Amount in Word', hideIfEmpty: true }],
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 50,
      items: [{ label: 'Authorized Signature', field: 'printed_by' }],
    }),
  ],
});

/**
 * The Quotation's built-in layout: pad, title, who and which quote, the lines,
 * the figures, the terms, and two signatures.
 */
const quotationPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'quotation',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Quotation',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'party_name', label: 'Name' },
        { field: 'quotation_no', label: 'Quotation No' },
        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'quotation_date', label: 'Date' },
        { field: 'manual_address', label: 'Address', hideIfEmpty: true },
        { field: 'valid_until', label: 'Valid Until', hideIfEmpty: true },
        { field: 'revision', label: 'Revision', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: false,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: '#', width: 5, align: 'center' },
        { field: 'product_name', label: 'Product', width: 56, align: 'left', subField: 'description' },
        { field: 'qty_unit', label: 'Qty', width: 11, align: 'center' },
        { field: 'price', label: 'Rate', width: 12, align: 'right' },
        { field: 'amount', label: 'Total', width: 16, align: 'right' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [
        { field: 'subtotal', label: 'Subtotal Tk.' },
        { field: 'vat_amount', label: 'TDS / VAT {vat_percent_text} Tk.', hideIfEmpty: true },
        { field: 'discount_amount', label: 'Discount {discount_percent_text} Tk.', hideIfEmpty: true },
        { field: 'net_amount', label: 'Total Tk.', ruleAbove: true },
      ],
    }),
    band<InfoBand>({
      id: 'amount-words',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'inline',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'amount_words', label: 'In Words', hideIfEmpty: true },
        { field: 'notes', label: 'Notes', hideIfEmpty: true },
      ],
    }),
    band<NotesBand>({
      id: 'terms',
      type: 'notes',
      show: true,
      text: '{terms}',
      align: 'left',
      boxed: true,
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 50,
      items: [
        { label: 'Prepared by', field: 'created_by' },
        { label: 'Authorised signature' },
      ],
    }),
  ],
});

/**
 * The Purchase Invoice -- built to match, field for field, the arrangement
 * PurchaseInvoicePrintBase.tsx has always printed by default: two-column
 * supplier/voucher info, the product table with warranty as a sub-line, a
 * right-aligned Total/Discount/Net/Paid/Due column, and a signature line.
 * No Installment band -- a purchase carries no repayment plan.
 */
const purchaseInvoice = (): PrintTemplate => ({
  version: 1,
  docType: 'purchase_invoice',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 13,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Purchase Invoice',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      // ⚠️ NOT the narrowed 6em any more. That width was chosen when the
      // longest label here was "Voucher No", and it is the same band the Sales
      // Invoice has: the four manual fields carry "Manual Voucher Number" at
      // twenty-one characters, which 6em cuts in half. Back to
      // DEFAULT_LABEL_WIDTH, as the Sales Invoice's own band already is. The
      // four only show on a branch that fills them in; everywhere else they are
      // in the band but hide, so every other trade's paper keeps its old shape.
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'party_name', label: 'Name' },
        { field: 'vr_no', label: 'Voucher No' },
        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'vr_date', label: 'Date' },
        { field: 'manual_address', label: 'Address', hideIfEmpty: true },
        { field: 'notes', label: 'Notes', hideIfEmpty: true },
        { field: 'order_number', label: 'Purchase Order', hideIfEmpty: true },
        { field: 'manual_voucher_no', label: 'Manual Voucher No', hideIfEmpty: true },
        { field: 'manual_voucher_date', label: 'Manual Voucher Date', hideIfEmpty: true },
        { field: 'manual_challan_no', label: 'Manual Challan No', hideIfEmpty: true },
        { field: 'manual_challan_date', label: 'Manual Challan Date', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      // Same foot as the Sales Invoice's -- see the note there. `qty` and
      // `amount` foot, the rate does not; a tenant with a saved layout keeps
      // whatever they set.
      totalRow: true,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: '#', width: 6, align: 'center' },
        { field: 'product_name', label: 'Product', width: 54, align: 'left', subField: 'warranty' },
        { field: 'qty', label: 'Qty', width: 12, align: 'center' },
        { field: 'price', label: 'Rate', width: 14, align: 'right' },
        { field: 'amount', label: 'Amount', width: 14, align: 'right' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [
        { field: 'total_amount', label: 'Total Tk.', ruleAbove: false },
        { field: 'tds_amount', label: '{tds_name} Tk.', hideIfEmpty: true },
        { field: 'service_charge_amount', label: '{service_charge_name} Tk.', hideIfEmpty: true },
        { field: 'carrying_inward_amount', label: '{carrying_inward_name} Tk.', hideIfEmpty: true },
        { field: 'discount_amount', label: 'Discount Tk.', hideIfEmpty: true },
        { field: 'net_amount', label: 'Net Tk.', ruleAbove: true },
        { field: 'paid_amount', label: 'Paid Tk.' },
        { field: 'due_amount', label: 'Due Tk.', ruleAbove: true },
      ],
    }),
    band<InfoBand>({
      id: 'amount-words',
      type: 'info',
      show: true,
      columns: 1,
      layout: 'inline',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [{ field: 'amount_words', label: 'Net Amount in Word', hideIfEmpty: true }],
    }),
    band<SignatureBand>({
      id: 'signature',
      type: 'signature',
      show: true,
      space: 50,
      items: [{ label: 'Authorized Signature', field: 'printed_by' }],
    }),
  ],
});

/**
 * A RETURN paper, drawn from its invoice's.
 *
 * ⚠️ Derived rather than copied. A return and its invoice print the same
 * document with two differences -- the title, and no installments -- so a
 * second literal factory would be 140 lines that drift the first time somebody
 * moves a band on the invoice. `ledgerHeading` parameterises the two ledgers
 * the same way.
 *
 * ⚠️ The installments band is DROPPED, not hidden. A return is settled on the
 * spot or carried on account, never financed; left in, it would print an
 * "Installment Details" heading over nothing on every return the branch hands
 * out.
 */
const returnPaper = (
  source: PrintTemplate,
  docType: DocType,
  title: string,
  /** What the return's own number is called. See the note below. */
  voucherLabel: string,
  /**
   * What the money line is called -- and it is NOT the invoice's word.
   *
   * A sale's money line reads "Received Tk." because the shop takes it in, and
   * a purchase's reads "Paid Tk." because the shop hands it over. A return moves
   * that money back the other way, so the same figure has to arrive under the
   * other word: the shop PAYS a sales return out, and RECEIVES a purchase
   * return in. Carry the invoice's own word over and the paper tells the
   * customer the opposite of what happened.
   */
  paymentLabel: string,
): PrintTemplate => ({
  ...source,
  docType,
  bands: source.bands
    .filter((b) => b.type !== 'installments')
    .map((b) => {
      if (b.type === 'title') return { ...b, text: title };

      /**
       * ⚠️ The voucher's label too, not just the title. Inheriting the
       * invoice's info band untouched would print "Invoice No" beside a
       * "Sales Return" heading -- a return paper calling itself an invoice on
       * the one line a customer reads first.
       */
      if (b.type === 'info') {
        return {
          ...b,
          items: (b.items ?? []).map((item) =>
            item.field === 'vr_no' ? { ...item, label: voucherLabel } : item,
          ),
        };
      }

      /**
       * The money line, reworded. Only the LABEL moves: the field keeps the
       * name its own invoice gave it (`received_amount` on the sales side,
       * `paid_amount` on the purchase side), so it stays a field this doc
       * type's catalogue knows and its money format still applies. See
       * `paymentLabel` above.
       */
      if (b.type === 'totals') {
        return {
          ...b,
          items: (b.items ?? []).map((item) =>
            item.field === 'received_amount' || item.field === 'paid_amount'
              ? { ...item, label: paymentLabel }
              : item,
          ),
        };
      }

      return b;
    }),
});

/**
 * The two ledgers -- built to match what SalesLedgerPrint.tsx and
 * PurchaseLedgerPrint.tsx print today: the report heading, then one row per
 * voucher with its product lines filling three cells beside it, and a Grand
 * Total foot row.
 *
 * A report, not a voucher, and the layout says so: no signature line, and no
 * amount in words. `rowsPerPage` is 0 and the type 9pt because that is the
 * paper these two screens have always produced -- the screen's own Rows per
 * page and Font size still override both, so the page count behaves exactly as
 * it did before there was a designer to print these from.
 *
 * ⚠️ ONE DIGRESSION from today's purchase paper, and it is deliberate: that one
 * has no Balance column, so its foot prints a Balance that no column of its own
 * adds up to. Here both papers carry the column and the foot sums it, which is
 * the same figure reached a way the designer can edit. Nobody's purchase ledger
 * changes on this -- a layout only prints once a tenant saves one -- and a
 * tenant who wants the eight columns back deletes the ninth.
 *
 * ⚠️ `printed_at` is deliberately not in the info band. DocumentPrint only
 * stamps the time in its footer on a paper that does not already date itself,
 * and a report reprinted in the afternoon should keep saying when it was
 * printed -- adding the field here would silently take that line away.
 */
const ledgerHeading = (docType: DocType, title: string): PrintTemplate => ({
  version: 1,
  docType,
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: title,
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'report_range', label: 'Report Date' },
        { field: 'ledger_account', label: 'Account', hideIfEmpty: true },
        { field: 'ledger_product', label: 'Product', hideIfEmpty: true },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Grand Total',
      columns: [
        { field: 'sl', label: 'Sl', width: 5, align: 'center' },
        {
          field: 'challan_no',
          label: 'Chal. & Date',
          width: 11,
          align: 'left',
          // The voucher's number over its date, which is how both ledgers have
          // always printed the second column.
          subField: 'challan_date',
        },
        // The voucher's block -- account, a product per line, its note -- written
        // to the tenant's own pattern, so the cell is theirs to edit in the
        // designer. NOT the invoice's composed `product_lines`, whose default
        // names product facts a ledger row does not carry and so prints blank.
        { field: 'product_details_format', label: 'Product & Details', width: 33, align: 'left' },
        // ⚠️ The three a voucher's own figures come in as lists, and the only
        // columns on this paper whose default is wrong. Every other cell here
        // holds one value and the renderer already centres it; these three hold
        // one figure per product line, so they would hang from the top of a box
        // as tall as the block beside them -- a Qty level with the first product
        // and pointing at nothing. Centred, each sits against the block it
        // belongs to, which is how both ledgers have always printed.
        { field: 'qty_lines', label: 'Qty', width: 8, align: 'right', valign: 'middle' },
        { field: 'rate_lines', label: 'Rate', width: 10, align: 'right', valign: 'middle' },
        { field: 'amount_lines', label: 'Total', width: 12, align: 'right', valign: 'middle' },
        { field: 'discount', label: 'Disc.', width: 6, align: 'right' },
        // ⚠️ The same field on both papers and a different wording, because it
        // is a different direction of money: a customer pays the shop, the shop
        // pays the supplier. "Received" over a purchase ledger's column would
        // read as though the supplier had paid us.
        { field: 'received', label: docType === 'sales_ledger' ? 'Received' : 'Payment', width: 8, align: 'right' },
        { field: 'balance', label: 'Balance', width: 7, align: 'right' },
      ],
    }),
  ],
});

export const SALES_LEDGER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Sales Ledger',
    hint: 'One row per voucher, its products beside it, and a Grand Total foot.',
    build: () => ledgerHeading('sales_ledger', 'Sales Ledger'),
  },
];

export const PURCHASE_LEDGER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Purchase Ledger',
    hint: 'One row per voucher, its products beside it, and a Grand Total foot.',
    build: () => ledgerHeading('purchase_ledger', 'Purchase Ledger'),
  },
];

/**
 * The customer/supplier statement, and the only paper here that is LANDSCAPE.
 *
 * Twelve columns of paired figures -- purchase against sales, debit against
 * credit -- do not fit a portrait sheet at a size anybody can read, which is
 * why the screen it comes from has always printed it sideways. A tenant who
 * wants it portrait may have it; they will find out why it is not.
 *
 * ⚠️ The Balance column is footed with nothing, on purpose: it is a running
 * balance, and the column above it already ends at the closing figure the
 * totals band prints. See LEDGER_DETAILS_LINE_FIELDS.
 */
const ledgerStatement = (): PrintTemplate => ({
  version: 1,
  docType: 'ledger_details',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Ledger Details',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'report_range', label: 'Report Date' },
        { field: 'party_name', label: 'Name' },
        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'manual_address', label: 'Address' },
        // The two filters, which print as "All" rather than vanishing: the
        // statement of one product's trade is a different document from the
        // account's, and a reader has to be able to tell which they hold.
        { field: 'ledger_product', label: 'Product' },
        { field: 'report_trx_type', label: 'Transaction Type' },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl', width: 4, align: 'center' },
        // The voucher's number over its date, as the screen prints it.
        { field: 'voucher_no', label: 'Vr No & Date', width: 10, align: 'center', subField: 'voucher_date' },
        { field: 'description_lines', label: 'Description', width: 21, align: 'left' },
        { field: 'vehicle_no', label: 'Truck', width: 8, align: 'left' },
        { field: 'pur_qty', label: 'Pur. Qty.', width: 6, align: 'right' },
        { field: 'sal_qty', label: 'Sal. Qty.', width: 6, align: 'right' },
        { field: 'rate', label: 'Rate', width: 6, align: 'right' },
        { field: 'pur_total', label: 'Pur. Total', width: 8, align: 'right' },
        { field: 'sal_total', label: 'Sal. Total', width: 8, align: 'right' },
        { field: 'inv_amt', label: 'Inv. Amt', width: 7, align: 'right' },
        { field: 'debit', label: 'Debit', width: 7, align: 'right' },
        { field: 'credit', label: 'Credit', width: 7, align: 'right' },
        // ⚠️ No foot under this one, and the renderer is what decides that --
        // see the note on the field. Left to its own default of centred, since
        // a single figure against a description of three lines reads better
        // level with the middle of them than hanging from the top.
        { field: 'running_balance', label: 'Balance', width: 7, align: 'right', valign: 'middle' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      // One line, as the screen's own summary bar has always been -- eight
      // figures read across, not down a column that would take eight lines off
      // a statement already running to several sheets.
      layout: 'inline',
      items: [
        { field: 'opening_balance', label: 'Opening' },
        { field: 'total_pur_qty', label: 'Pur. Qty', hideIfEmpty: true },
        { field: 'total_sal_qty', label: 'Sal. Qty', hideIfEmpty: true },
        { field: 'total_pur_total', label: 'Pur. Amt', hideIfEmpty: true },
        { field: 'total_sal_total', label: 'Sal. Amt', hideIfEmpty: true },
        { field: 'total_inv_amt', label: 'Inv. Amt', hideIfEmpty: true },
        { field: 'total_debit', label: 'Debit', hideIfEmpty: true },
        { field: 'total_credit', label: 'Credit', hideIfEmpty: true },
        { field: 'closing_balance', label: 'Closing' },
      ],
    }),
  ],
});

/**
 * The plain Ledger as the bespoke paper (LedgerPrint.tsx) has always drawn it:
 * the account's own book, a line per voucher, debit against credit, and the
 * balance carried down.
 *
 * ⚠️ WHAT THE BESPOKE SHEET DRAWS AS SUMMARY ROWS IS DRAWN HERE AS A TOTALS
 * BAND INSTEAD -- Opening and Closing on labelled lines, the two column sums
 * between them -- and the rows the table is handed are the VOUCHERS ONLY. The
 * bespoke sheet lists Range Total, Total and Balance as rows of the table, and
 * DocumentPrint's Grand Total foot adds up whatever rows it is given: handing
 * it those three as well would count the period's movement twice and put a
 * foot larger than the report on the page. The figures are all still here, each
 * said once, and the layout may move any of them where it likes.
 */
const ledgerReport = (): PrintTemplate => ({
  version: 1,
  docType: 'ledger',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Ledger',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'ledger_account', label: 'Name' },
        { field: 'report_range', label: 'Report Date' },
        { field: 'idfr_code', label: 'Code', hideIfEmpty: true },
        { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
        { field: 'manual_address', label: 'Address', hideIfEmpty: true },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      // The period's own movement, not the account's balance: the column sums
      // of Debit and Credit, with nothing under the running Balance -- the
      // renderer foots only what it is told to (see the totals map).
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: '#', width: 5, align: 'center' },
        // The voucher's number over its date, as the bespoke sheet prints it.
        { field: 'voucher_no', label: 'Vr No', width: 12, align: 'left', subField: 'voucher_date' },
        { field: 'description_lines', label: 'Description', width: 47, align: 'left' },
        { field: 'debit', label: 'Debit', width: 12, align: 'right' },
        { field: 'credit', label: 'Credit', width: 12, align: 'right' },
        // A single figure against a description that may run to several lines
        // reads better level with the middle of it than hanging from the top.
        { field: 'running_balance', label: 'Balance', width: 12, align: 'right', valign: 'middle' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'rows',
      items: [
        { field: 'opening_balance', label: 'Opening Balance' },
        { field: 'total_debit', label: 'Total Debit', hideIfEmpty: true },
        { field: 'total_credit', label: 'Total Credit', hideIfEmpty: true },
        // The rule under it is the reckoning: everything above is what leaves
        // the account where it now stands.
        { field: 'closing_balance', label: 'Closing Balance', ruleAbove: true },
      ],
    }),
  ],
});

/**
 * The Due List as the bespoke paper (DueListPrint.tsx) has always drawn it:
 * party, area, the two sides of the balance, when they last paid, and the
 * four ages of what is owed. Portrait -- ten columns, but most of them a
 * single figure wide.
 */
const dueListPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'due_list',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Due List',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'as_on_date', label: 'As On' },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
        { field: 'ageing_rule', label: 'Ageing', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl', width: 5, align: 'center' },
        { field: 'party_lines', label: 'Member Info', width: 27, align: 'left' },
        { field: 'area_code', label: 'Area', width: 8, align: 'center' },
        { field: 'debit', label: 'Debit', width: 10, align: 'right', valign: 'middle' },
        { field: 'credit', label: 'Credit', width: 10, align: 'right', valign: 'middle' },
        { field: 'last_paid_lines', label: 'Last Paid', width: 10, align: 'center' },
        { field: 'age_0_30', label: '0-30', width: 7.5, align: 'right', valign: 'middle' },
        { field: 'age_31_60', label: '31-60', width: 7.5, align: 'right', valign: 'middle' },
        { field: 'age_61_90', label: '61-90', width: 7.5, align: 'right', valign: 'middle' },
        { field: 'age_90_plus', label: '90+ d', width: 7.5, align: 'right', valign: 'middle' },
      ],
    }),
  ],
});

/**
 * Product Stock as the bespoke paper (StockBookPrintNormal.tsx) draws it: one
 * row per product, its name beside the four figures the stocktake reads.
 *
 * ⚠️ THE PRODUCT CELL IS `product_flat` HERE, AND THAT IS ONE OF THE TWO
 * ARRANGEMENTS THE OWNER ASKED FOR. `product_lines` writes the same facts down
 * the cell instead of across it, and `own_format` lets a tenant say any facts in
 * their own words; all three sit in the line catalogue of BOTH stock papers, so
 * swapping one for another is a drag in the designer and no new mechanism was
 * built for any of it.
 *
 * A stocktake is one line per product -- a stacked cell would make every row
 * three deep and halve what fits on the sheet -- so this paper starts flat and
 * the tenant stacks it if their paper says so.
 */
const productStockPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'product_stock',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Product Stock',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'report_range', label: 'Report Date' },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
        { field: 'report_brand', label: 'Brand', hideIfEmpty: true },
        { field: 'report_category', label: 'Category', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl', width: 5, align: 'center', valign: 'middle' },
        {
          field: 'product_flat',
          label: 'Product Name',
          width: 37,
          align: 'left',
          // Code in front of the name, as the screen and the old sheet print it.
          // ⚠️ Bracketed so a database without a code loses the separator too --
          // an unbracketed `{code} - ` would leave every row reading " - Name".
          //
          // ⚠️ AND NO `{brand}`: the brand is a heading row of its own above the
          // group now (see the __heading branch in DocumentPrint), so a pattern
          // that named it too would print it twice -- once over the group and
          // again on every line in it. A branch that lists its stock straight
          // still groups by category, and can add `{brand}` back here.
          pattern: '[{code} - ]{product_name}',
        },
        { field: 'unit', label: 'Unit', width: 8, align: 'center', valign: 'middle' },
        { field: 'opening', label: 'Opening', width: 12, align: 'right', valign: 'middle' },
        { field: 'stock_in', label: 'Stock In', width: 12, align: 'right', valign: 'middle' },
        { field: 'stock_out', label: 'Stock Out', width: 13, align: 'right', valign: 'middle' },
        { field: 'balance', label: 'Balance', width: 13, align: 'right', valign: 'middle' },
      ],
    }),
  ],
});

/**
 * Stock Details as ItemDetailsPrint.tsx draws it: the code in a column of its
 * own, the name beside it, the rate and the value past that.
 *
 * ⚠️ THIS SEED KEEPS THE CODE IN ITS OWN COLUMN even though the screen and the
 * paper behind the designer stopped doing that on 2026-10-10, when the owner
 * asked Stock Details to read like Product Stock -- its product cell now prints
 * `code - name`, with the chain it is filed under left to the headings, and
 * there is no column beside it. The seed is left alone because it is a starting
 * arrangement, not the paper: a tenant who wants the code standing on its own
 * can keep this, and one who wants the block can swap in `product_lines`, which
 * is in this paper's line catalogue along with `product_flat` and
 * `own_format`.
 */
const stockDetailsPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'stock_details',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Stock Details',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'report_range', label: 'Report Date' },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
        { field: 'report_brand', label: 'Brand', hideIfEmpty: true },
        { field: 'report_category', label: 'Category', hideIfEmpty: true },
        { field: 'report_group', label: 'Group', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl', width: 5, align: 'center', valign: 'middle' },
        { field: 'code', label: 'Code', width: 12, align: 'left', valign: 'middle' },
        { field: 'product_name', label: 'Product Details', width: 31, align: 'left' },
        { field: 'unit', label: 'Unit', width: 9, align: 'center', valign: 'middle' },
        { field: 'qty', label: 'Stock Qty', width: 14, align: 'right', valign: 'middle' },
        { field: 'price', label: 'Rate', width: 14, align: 'right', valign: 'middle' },
        { field: 'amount', label: 'Value', width: 15, align: 'right', valign: 'middle' },
      ],
    }),
  ],
});

/**
 * Order With Transaction as the bespoke sheet (OrderWithProductPrint.tsx)
 * draws it: the order's facts in two columns, the vouchers under them, and
 * the balance carried down. Landscape, as it has always printed.
 *
 * ⚠️ The Balance column foots blank; the sheet's last balance is the totals
 * band's `closing_balance`, which is what the bespoke foot printed there.
 */
const orderTransactionPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'order_transaction',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 10,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Order With Transaction',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'order_for', label: '{party_label}' },
        { field: 'product_name', label: 'Product Name' },
        { field: 'address', label: 'Address' },
        { field: 'contract_order_qty', label: 'Contract Qty' },
        { field: 'duration', label: 'Duration' },
        { field: 'order_rate', label: 'Order Rate' },
        { field: 'delivery_location', label: 'Delivery Location' },
        { field: 'total_order', label: 'Order Qty' },
        { field: 'order_number', label: 'Order No.' },
        { field: 'order_amount', label: 'Amount' },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl. No', width: 5, align: 'center' },
        { field: 'voucher_no', label: 'Chal. No. & Date', width: 11, align: 'left', subField: 'voucher_date' },
        { field: 'detail_lines', label: 'Product & Details', width: 24, align: 'left' },
        { field: 'vehicle_no', label: 'Truck Number', width: 10, align: 'left' },
        { field: 'qty', label: 'Quantity', width: 8, align: 'right', valign: 'middle' },
        { field: 'price', label: 'Rate', width: 7, align: 'right', valign: 'middle' },
        { field: 'amount', label: 'Total', width: 9, align: 'right', valign: 'middle' },
        { field: 'discount', label: 'Discount', width: 8, align: 'right', valign: 'middle' },
        { field: 'received', label: '{received_label}', width: 9, align: 'right', valign: 'middle' },
        { field: 'running_balance', label: 'Balance', width: 9, align: 'right', valign: 'middle' },
      ],
    }),
    band<TotalsBand>({
      id: 'totals',
      type: 'totals',
      show: true,
      align: 'right',
      layout: 'inline',
      items: [{ field: 'closing_balance', label: 'Balance' }],
    }),
    // The order's own note under the table. A bare token, so a blank note
    // takes the whole line away rather than printing "Note:" over nothing.
    band<NotesBand>({ id: 'notes', type: 'notes', show: true, text: '{notes}', align: 'left', boxed: false }),
  ],
});

export const ORDER_TRANSACTION_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Order With Transaction',
    hint: 'The order above, every voucher against it below, the balance carried down.',
    build: orderTransactionPaper,
  },
];

/**
 * Company Scheme Receivable as the screen's own print draws it: invoice, then
 * the phone and its buyer stacked in one Details cell (an own_format column),
 * then where the money stands and when it was due. Portrait, eight columns.
 *
 * ⚠️ Stacked rather than a column each: IMEI, product, buyer and mobile side by
 * side left each a sliver of the page, and an IMEI broke one digit to a line.
 */
const companySchemeReceivablePaper = (): PrintTemplate => ({
  version: 1,
  docType: 'company_scheme_receivable',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Company Scheme Receivable',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'company_name', label: 'Company' },
        { field: 'as_on_date', label: 'As On' },
        { field: 'status_label', label: 'Status' },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: '#', width: 4, align: 'center' },
        { field: 'invoice_lines', label: 'Invoice', width: 11, align: 'center' },
        {
          field: 'own_format',
          label: 'Details',
          width: 34,
          align: 'left',
          pattern: '{imei}\n{product_name}\n{buyer_name}\n{buyer_mobile}',
        },
        { field: 'amount', label: 'Receivable', width: 11, align: 'right', valign: 'middle' },
        { field: 'received', label: 'Received', width: 11, align: 'right', valign: 'middle' },
        { field: 'balance', label: 'Balance', width: 11, align: 'right', valign: 'middle' },
        { field: 'due_date', label: 'Due Date', width: 10, align: 'center', valign: 'middle' },
        { field: 'overdue_days', label: 'Overdue', width: 8, align: 'right', valign: 'middle' },
      ],
    }),
  ],
});

/**
 * Company Scheme Receipts as the screen's own print draws it: one row per IMEI,
 * the voucher's number, date and cash/bank on its first IMEI, and the IMEI with
 * its product and invoice stacked in one Details cell. Portrait, five columns.
 */
const companySchemeReceiptsPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'company_scheme_receipts',
  orientation: 'portrait',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({
      id: 'title',
      type: 'title',
      show: true,
      text: 'Company Scheme Receipts',
      align: 'center',
      scale: 1.5,
      underline: false,
    }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'report_period', label: 'Report Date' },
        { field: 'company_name', label: 'Company' },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: '#', width: 5, align: 'center' },
        { field: 'voucher_lines', label: 'Vr No', width: 15, align: 'center' },
        { field: 'company_name', label: 'Company', width: 22, align: 'left' },
        {
          field: 'own_format',
          label: 'Details',
          width: 42,
          align: 'left',
          pattern: '{imei}\n{product_name}\n{invoice_no}',
        },
        { field: 'amount', label: 'Amount', width: 16, align: 'right', valign: 'middle' },
      ],
    }),
  ],
});

/** Salary Sheet: landscape, a row per employee, name over designation. */
const salarySheetPaper = (): PrintTemplate => ({
  version: 1,
  docType: 'salary_sheet',
  orientation: 'landscape',
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({ id: 'title', type: 'title', show: true, text: 'Salary Sheet', align: 'center', scale: 1.5, underline: false }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items: [
        { field: 'salary_month', label: 'Month' },
        { field: 'vr_no', label: 'Voucher No', hideIfEmpty: true },
        { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      ],
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns: [
        { field: 'sl', label: 'Sl', width: 3, align: 'center', group: 'Basic Information' },
        // One cell, one fact to a line; add or drop lines in its pattern.
        { field: 'own_format', label: 'Name and Designation', width: 14, align: 'left', pattern: '{name}\n{designation}\n{card_no}', group: 'Basic Information' },
        { field: 'basic', label: 'Basic', width: 6, align: 'right', group: 'Salary Information', vertical: true },
        { field: 'house_rent', label: 'House Rent', width: 6, align: 'right', group: 'Salary Information', vertical: true },
        { field: 'medical_allowance', label: 'Medical Allowance', width: 5, align: 'right', group: 'Salary Information', vertical: true },
        { field: 'lunch_bill', label: 'Lunch Bill', width: 5, align: 'right', group: 'Salary Information', vertical: true },
        { field: 'month_days', label: 'Days in Month', width: 3, align: 'center', group: 'Month', vertical: true },
        { field: 'working_days', label: 'Working Days', width: 3, align: 'center', group: 'Month', vertical: true },
        { field: 'attendance_bonus', label: 'Attendance Bonus', width: 5, align: 'right', group: 'Total Salary', vertical: true },
        { field: 'overtime', label: 'Overtime', width: 5, align: 'right', group: 'Total Salary', vertical: true },
        { field: 'gross', label: 'Total Salary', width: 7, align: 'right', group: 'Total Salary', vertical: true },
        { field: 'attendance_deduction', label: 'Attendance Deduction', width: 5, align: 'right', group: 'Deduction', vertical: true },
        { field: 'loan_deduction', label: 'Loan', width: 5, align: 'right', group: 'Deduction', vertical: true },
        { field: 'revenue_stamp', label: 'Revenue Stamp', width: 4, align: 'right', group: 'Deduction', vertical: true },
        { field: 'total_deduction', label: 'Total Deduction', width: 6, align: 'right', group: 'Deduction', vertical: true },
        { field: 'net_salary', label: 'Net Salary', width: 7, align: 'right', vertical: true },
        { field: 'signature', label: 'Signature', width: 12, align: 'center' },
      ],
    }),
  ],
});

/** The same paper with every heading already in Bangla, as the owner's sheet prints. */
const SALARY_SHEET_BN: Record<string, string> = {
  'Salary Sheet': 'বেতন শিট',
  Month: 'মাস',
  'Voucher No': 'ভাউচার নং',
  Branch: 'শাখা',
  Total: 'সর্বমোট',
  'Basic Information': 'প্রাথমিক তথ্যাবলি',
  'Salary Information': 'বেতনের তথ্য',
  'Total Salary': 'মোট বেতন',
  Deduction: 'কর্তন',
  Sl: 'ক্রম',
  'Name and Designation': 'নাম এবং পদবী',
  Basic: 'বেসিক',
  'House Rent': 'বাড়ি ভাড়া',
  'Medical Allowance': 'চিকিৎসা ভাতা',
  'Lunch Bill': 'দুপুরের খাবার',
  'Days in Month': 'মাসের দিন',
  'Working Days': 'কর্মদিবস',
  'Attendance Bonus': 'হাজিরা বোনাস',
  Overtime: 'ওভারটাইম',
  'Attendance Deduction': 'হাজিরা কর্তন',
  Loan: 'ঋণ',
  'Revenue Stamp': 'রেভিনিউ স্ট্যাম্প',
  'Total Deduction': 'মোট কর্তন',
  'Net Salary': 'নিট বেতন',
  Signature: 'স্বাক্ষর',
};

const salarySheetPaperBangla = (): PrintTemplate => {
  const bn = (text?: string) => (text ? SALARY_SHEET_BN[text] ?? text : text);
  const paper = salarySheetPaper();
  return {
    ...paper,
    language: 'local',
    bands: paper.bands.map((one: any) => ({
      ...one,
      ...(one.text !== undefined ? { text: bn(one.text) } : {}),
      ...(one.totalRowLabel !== undefined ? { totalRowLabel: bn(one.totalRowLabel) } : {}),
      ...(one.items ? { items: one.items.map((item: any) => ({ ...item, label: bn(item.label) })) } : {}),
      ...(Array.isArray(one.columns)
        ? { columns: one.columns.map((column: any) => ({ ...column, label: bn(column.label), group: bn(column.group) })) }
        : {}),
    })),
  };
};

export const SALARY_SHEET_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Salary Sheet',
    hint: 'A row per employee: name over designation, pay heads, deductions and net.',
    build: salarySheetPaper,
  },
  {
    id: 'standard_bn',
    name: 'Salary Sheet (Bangla)',
    hint: 'The same sheet with every heading in Bangla, printed in Bangla.',
    build: salarySheetPaperBangla,
  },
];

/** A yearly salary paper: letterhead, title, a few facts and the table. */
const yearPaper = (
  docType: DocType,
  orientation: 'portrait' | 'landscape',
  title: string,
  items: any[],
  columns: any[],
): PrintTemplate => ({
  version: 1,
  docType,
  orientation,
  pageSize: 'a4',
  fontSize: 9,
  rowsPerPage: 0,
  marginLeft: MARGIN_LEFT,
  marginRight: MARGIN_RIGHT,
  showFooter: true,
  bands: [
    band<HeaderBand>({ id: 'header', type: 'header', show: true }),
    band<TitleBand>({ id: 'title', type: 'title', show: true, text: title, align: 'center', scale: 1.5, underline: false }),
    band<InfoBand>({
      id: 'info',
      type: 'info',
      show: true,
      columns: 2,
      layout: 'rows',
      boxed: false,
      labelWidth: DEFAULT_LABEL_WIDTH,
      rowPadding: DEFAULT_ROW_PADDING,
      rowGap: DEFAULT_ROW_GAP,
      items,
    }),
    band<TableBand>({
      id: 'table',
      type: 'table',
      show: true,
      bordered: true,
      repeatHeader: true,
      fillerRows: 0,
      totalRow: true,
      totalRowLabel: 'Total',
      columns,
    }),
  ],
});

/** The paper's own words in Bangla, for the Bangla preset. */
const YEAR_BN: Record<string, string> = {
  'Yearly Salary Sheet': 'বার্ষিক বেতন শিট',
  'Yearly Salary Summary': 'বার্ষিক বেতন সারসংক্ষেপ',
  'Yearly Salary Statement': 'বার্ষিক বেতন বিবরণী',
  'Yearly Department Salary Cost': 'বিভাগভিত্তিক বার্ষিক বেতন খরচ',
  'Employee Yearly Account': 'কর্মচারীর বার্ষিক হিসাব',
  Department: 'বিভাগ',
  'Salary Paid': 'বেতন পরিশোধ',
  Bonus: 'বোনাস',
  'Bonus Paid': 'বোনাস পরিশোধ',
  'Loan Taken': 'ঋণ গ্রহণ',
  'Loan Recovered': 'ঋণ আদায়',
  'Loan Balance': 'ঋণের বাকি',
  'Opening Loan': 'আগের ঋণ',
  Year: 'বছর',
  Branch: 'শাখা',
  Total: 'সর্বমোট',
  Sl: 'ক্রম',
  'Name and Designation': 'নাম ও পদবী',
  Name: 'নাম',
  Mobile: 'মোবাইল',
  Address: 'ঠিকানা',
  Designation: 'পদবী',
  Month: 'মাস',
  Employees: 'কর্মচারী',
  'Gross Salary': 'মোট বেতন',
  'OT Amount': 'ওটি টাকা',
  Loan: 'ঋণ কর্তন',
  'Att. Ded': 'হাজিরা কর্তন',
  'Other Ded.': 'অন্যান্য কর্তন',
  'Net Salary': 'নিট বেতন',
  Payment: 'পরিশোধ',
  Due: 'বাকি',
  Jan: 'জানু', Feb: 'ফেব্রু', Mar: 'মার্চ', Apr: 'এপ্রিল', May: 'মে', Jun: 'জুন',
  Jul: 'জুলাই', Aug: 'আগস্ট', Sep: 'সেপ্টে', Oct: 'অক্টো', Nov: 'নভে', Dec: 'ডিসে',
};

const yearPresets = (name: string, build: () => PrintTemplate): PresetDef[] => [
  { id: 'standard', name, hint: 'The yearly print as the Salary Sheet screen draws it.', build },
  {
    id: 'standard_bn',
    name: `${name} (Bangla)`,
    hint: 'The same paper with every heading in Bangla, printed in Bangla.',
    build: () => {
      const bn = (text?: string) => (text ? YEAR_BN[text] ?? text : text);
      const paper = build();
      return {
        ...paper,
        language: 'local',
        bands: paper.bands.map((one: any) => ({
          ...one,
          ...(one.text !== undefined ? { text: bn(one.text) } : {}),
          ...(one.totalRowLabel !== undefined ? { totalRowLabel: bn(one.totalRowLabel) } : {}),
          ...(one.items ? { items: one.items.map((item: any) => ({ ...item, label: bn(item.label) })) } : {}),
          ...(one.columns ? { columns: one.columns.map((column: any) => ({ ...column, label: bn(column.label) })) } : {}),
        })),
      };
    },
  },
];

const yearHeadItems = [
  { field: 'salary_year', label: 'Year' },
  { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
];
const yearAmountColumns = (width: number) =>
  ([
    ['y_gross', 'Gross Salary'],
    ['y_ot', 'OT Amount'],
    ['y_loan', 'Loan'],
    ['y_att', 'Att. Ded'],
    ['y_other', 'Other Ded.'],
    ['y_net', 'Net Salary'],
    ['y_paid', 'Payment'],
    ['y_due', 'Due'],
  ] as const).map(([field, label]) => ({ field, label, width, align: 'right' as const }));

const salaryYearEmployeePaper = (): PrintTemplate =>
  yearPaper('salary_year_employee', 'landscape', 'Yearly Salary Sheet', yearHeadItems, [
    { field: 'sl', label: 'Sl', width: 3, align: 'center' },
    { field: 'own_format', label: 'Name and Designation', width: 16, align: 'left', pattern: '{name}\n{mobile}\n{address}\n{designation}' },
    ...YEAR_MONTH_KEYS.map((key, index) => ({ field: `y_${key}`, label: YEAR_MONTH_NAMES[index], width: 6, align: 'right' as const })),
    { field: 'y_total', label: 'Total', width: 9, align: 'right' },
  ]);

const salaryYearMonthPaper = (): PrintTemplate =>
  yearPaper('salary_year_month', 'landscape', 'Yearly Salary Summary', yearHeadItems, [
    { field: 'y_month', label: 'Month', width: 14, align: 'left' },
    { field: 'y_employees', label: 'Employees', width: 8, align: 'center' },
    // Attendance and other deductions are not on the screen's list.
    ...yearAmountColumns(11)
      .filter((column) => column.field !== 'y_att' && column.field !== 'y_other')
      .flatMap((column) =>
        column.field === 'y_ot'
          ? [column, { field: 'y_bonus', label: 'Bonus', width: 11, align: 'right' as const }]
          : [column],
      ),
  ]);

const salaryStatementPaper = (): PrintTemplate =>
  yearPaper(
    'salary_statement',
    'portrait',
    'Yearly Salary Statement',
    [
      { field: 'emp_name', label: 'Name' },
      { field: 'salary_year', label: 'Year' },
      { field: 'emp_mobile', label: 'Mobile', hideIfEmpty: true },
      { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      { field: 'emp_address', label: 'Address', hideIfEmpty: true },
      { field: 'emp_designation', label: 'Designation', hideIfEmpty: true },
    ],
    [{ field: 'y_month', label: 'Month', width: 14, align: 'left' }, ...yearAmountColumns(11)],
  );

const salaryYearDepartmentPaper = (): PrintTemplate =>
  yearPaper('salary_year_department', 'landscape', 'Yearly Department Salary Cost', yearHeadItems, [
    { field: 'y_department', label: 'Department', width: 14, align: 'left' },
    { field: 'y_employees', label: 'Employees', width: 6, align: 'center' },
    ...YEAR_MONTH_KEYS.map((key, index) => ({ field: `y_${key}`, label: YEAR_MONTH_NAMES[index], width: 6, align: 'right' as const })),
    { field: 'y_total', label: 'Total', width: 9, align: 'right' },
  ]);

const salaryYearAccountPaper = (): PrintTemplate =>
  yearPaper(
    'salary_year_account',
    'portrait',
    'Employee Yearly Account',
    [
      { field: 'emp_name', label: 'Name' },
      { field: 'salary_year', label: 'Year' },
      { field: 'emp_mobile', label: 'Mobile', hideIfEmpty: true },
      { field: 'branch_name', label: 'Branch', hideIfEmpty: true },
      { field: 'emp_address', label: 'Address', hideIfEmpty: true },
      { field: 'loan_opening', label: 'Opening Loan', hideIfEmpty: true },
    ],
    [
      { field: 'y_month', label: 'Month', width: 12, align: 'left' },
      ...([
        ['y_net', 'Net Salary'],
        ['y_paid', 'Salary Paid'],
        ['y_bonus', 'Bonus'],
        ['y_bonus_paid', 'Bonus Paid'],
        ['y_due', 'Due'],
        ['y_taken', 'Loan Taken'],
        ['y_recovered', 'Loan Recovered'],
        ['y_balance', 'Loan Balance'],
      ] as const).map(([field, label]) => ({ field, label, width: 11, align: 'right' as const })),
    ],
  );

export const SALARY_YEAR_DEPARTMENT_PRESETS = yearPresets('Yearly Department Salary Cost', salaryYearDepartmentPaper);
export const SALARY_YEAR_ACCOUNT_PRESETS = yearPresets('Employee Yearly Account', salaryYearAccountPaper);
export const SALARY_YEAR_EMPLOYEE_PRESETS = yearPresets('Yearly Salary Sheet', salaryYearEmployeePaper);
export const SALARY_YEAR_MONTH_PRESETS = yearPresets('Yearly Salary Summary', salaryYearMonthPaper);
export const SALARY_STATEMENT_PRESETS = yearPresets('Yearly Salary Statement', salaryStatementPaper);

export const COMPANY_SCHEME_RECEIVABLE_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Company Scheme Receivable',
    hint: 'Invoice, IMEI, buyer, and what the brand still owes on each.',
    build: companySchemeReceivablePaper,
  },
];

export const COMPANY_SCHEME_RECEIPTS_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Company Scheme Receipts',
    hint: 'Each receipt voucher from a brand, with the IMEIs it paid for.',
    build: companySchemeReceiptsPaper,
  },
];

export const DUE_LIST_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Due List',
    hint: 'Party, balance, last payment and the four ages of the debt.',
    build: dueListPaper,
  },
];

export const PRODUCT_STOCK_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Product Stock',
    hint: 'One row per product, the name on one line beside opening, in, out and balance.',
    build: productStockPaper,
  },
];

export const STOCK_DETAILS_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Stock Details',
    hint: 'One row per product, its code and name beside the rate and the value.',
    build: stockDetailsPaper,
  },
];

export const LEDGER_DETAILS_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Ledger Details',
    hint: 'One line per voucher, bought against sold, with the balance carried down.',
    build: ledgerStatement,
  },
];

export const LEDGER_REPORT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Ledger',
    hint: 'One account, a line per voucher, debit against credit and the balance carried down.',
    build: ledgerReport,
  },
];

export const CHALLAN_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Challan',
    hint: 'Product, quantity and unit. No prices on the paper.',
    build: standardChallan,
  },
  {
    id: 'priced',
    name: 'Challan with Rate & Amount',
    hint: 'Adds rate, amount and the total in words.',
    build: pricedChallan,
  },
  {
    id: 'pad',
    name: 'Order Pad Style',
    hint: 'Every fact on its own boxed line, with terms at the foot.',
    build: padChallan,
  },
  {
    id: 'bengali-pad',
    name: 'Bengali Pad — no product table',
    hint: 'Goods, bags and quantity as labelled lines. Bengali labels.',
    build: bengaliPadChallan,
  },
];

/**
 * An order of several products -- tiles and sanitary, fifteen sizes on one
 * order. One quantity or one rate across them means nothing, so the paper
 * leads with four boxed totals, lists the products with what each has had
 * delivered, and lists the invoices by value alone.
 */
const severalProductOrder = (): PrintTemplate => {
  const base = standardOrder();
  const info = base.bands.find((b) => b.id === 'info') as InfoBand;
  const table = base.bands.find((b) => b.id === 'table') as TableBand;
  const title = base.bands.find((b) => b.id === 'title') as TitleBand;
  const rest = base.bands.filter((b) => !['header', 'info', 'title', 'table', 'totals'].includes(b.id));

  return {
    ...base,
    bands: [
      base.bands[0],
      band<InfoBand>({
        ...info,
        columns: 1,
        items: [
          { field: 'order_for', label: '{party_label}' },
          { field: 'address', label: 'Address', hideIfEmpty: true },
          { field: 'mobile', label: 'Mobile', hideIfEmpty: true },
          { field: 'duration', label: 'Duration', hideIfEmpty: true },
          { field: 'delivery_location', label: 'Delivery Location', hideIfEmpty: true },
          { field: 'order_number', label: 'Order No' },
        ],
      }),
      band<TotalsBand>({
        id: 'summary',
        type: 'totals',
        show: true,
        align: 'center',
        layout: 'boxes',
        items: [
          { field: 'order_amount', label: 'Order' },
          { field: 'total_amount', label: 'Delivered' },
          { field: 'total_received', label: '{received_label}' },
          { field: 'total_due', label: 'Due' },
        ],
      }),
      band<OrderItemsBand>({
        id: 'order_items',
        type: 'order_items',
        show: true,
        title: 'Order and delivery by product',
        bordered: true,
        columns: DEFAULT_ORDER_ITEM_COLUMNS,
        totalRow: true,
        width: 100,
      }),
      { ...title, text: 'Invoice list' },
      {
        ...table,
        columns: [
          { field: 'sl', label: 'Sl. No.', width: 8, align: 'center' },
          { field: 'vr_no', label: 'Inv. No.', width: 18, align: 'center' },
          { field: 'date', label: 'Inv. Date', width: 14, align: 'center' },
          { field: 'item_count', label: 'Items', width: 9, align: 'center' },
          { field: 'amount', label: 'Amount', width: 16, align: 'right' },
          { field: 'received', label: '{received_label}', width: 15, align: 'right' },
          { field: 'due', label: 'Due Amount', width: 16, align: 'right' },
        ],
      },
      ...rest,
    ],
  };
};

export const ORDER_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Order',
    hint: 'The order above, its deliveries below, and what they come to.',
    build: standardOrder,
  },
  {
    id: 'several_products',
    name: 'Several Products',
    hint: 'Four boxed totals, each product with what has been delivered of it, then the invoices.',
    build: severalProductOrder,
  },
];

export const QUOTATION_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Quotation',
    hint: 'Pad, the offered lines with VAT, the total in words, terms and two signatures.',
    build: quotationPaper,
  },
];

/**
 * The hotel's papers ship with one layout each rather than a shelf of them.
 *
 * The challan has four because four real tenants print four different challans.
 * Nobody has printed a hotel bill from this system yet, so a second and a third
 * would be guesses -- and a guess in a preset list is worse than an absence,
 * because somebody picks it and then has to undo it.
 */
export const HOTEL_BILL_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Standard Bill',
    hint: 'Charges as a table, with service charge and VAT shown separately.',
    build: hotelBill,
  },
];

export const HOTEL_RECEIPT_PRESETS: PresetDef[] = [
  {
    id: 'standard',
    name: 'Money Receipt',
    hint: 'One payment, the amount in words, and no tax line.',
    build: hotelReceipt,
  },
];

/** What the designer offers for the paper being edited. */
export const presetsFor = (docType: DocType): PresetDef[] => {
  if (docType === 'sales_ledger') return SALES_LEDGER_PRESETS;
  if (docType === 'purchase_ledger') return PURCHASE_LEDGER_PRESETS;
  if (docType === 'ledger_details') return LEDGER_DETAILS_PRESETS;
  if (isBranchSomityDocType(docType)) return branchSomityPresets(docType);
  if (isLpgDocType(docType)) return lpgPresets(docType);
  if (isHalkhataDocType(docType)) return halkhataPresets(docType);
  if (isZakatDocType(docType)) return zakatPresets();
  if (isProductReportDocType(docType)) return productReportPresets(docType);
  if (docType === 'ledger') return LEDGER_REPORT_PRESETS;
  if (docType === 'due_list') return DUE_LIST_PRESETS;
  if (docType === 'product_stock') return PRODUCT_STOCK_PRESETS;
  if (docType === 'stock_details') return STOCK_DETAILS_PRESETS;
  if (docType === 'company_scheme_receivable') return COMPANY_SCHEME_RECEIVABLE_PRESETS;
  if (docType === 'company_scheme_receipts') return COMPANY_SCHEME_RECEIPTS_PRESETS;
  if (docType === 'salary_sheet') return SALARY_SHEET_PRESETS;
  if (docType === 'salary_wage_sheet') return WAGE_SHEET_PRESETS;
  if (docType === 'salary_wage_summary') return WAGE_SUMMARY_PRESETS;
  if (docType === 'salary_year_employee') return SALARY_YEAR_EMPLOYEE_PRESETS;
  if (docType === 'salary_year_month') return SALARY_YEAR_MONTH_PRESETS;
  if (docType === 'salary_statement') return SALARY_STATEMENT_PRESETS;
  if (docType === 'salary_year_department') return SALARY_YEAR_DEPARTMENT_PRESETS;
  if (docType === 'salary_year_account') return SALARY_YEAR_ACCOUNT_PRESETS;
  if (docType === 'order_transaction') return ORDER_TRANSACTION_PRESETS;
  if (docType === 'sales_order') return ORDER_PRESETS;
  if (docType === 'delivery_report') return DELIVERY_REPORT_PRESETS;
  if (docType === 'cash_book') return CASH_BOOK_PRESETS;
  if (docType === 'cash_book_two_column') return CASH_BOOK_TWO_COLUMN_PRESETS;
  if (docType === 'bank_book') return BANK_BOOK_PRESETS;
  if (docType === 'daily_account_book') return DAILY_ACCOUNT_BOOK_PRESETS;
  if (docType === 'cash_bank_received_payment') return CASH_BANK_RECEIVED_PAYMENT_PRESETS;
  if (docType === 'customer_list') return CUSTOMER_LIST_PRESETS;
  if (docType === 'order_list') return ORDER_LIST_PRESETS;
  if (docType === 'business_summary') return BUSINESS_SUMMARY_PRESETS;
  if (docType === 'monthly_statement') return MONTHLY_STATEMENT_PRESETS;
  if (docType === 'expense_report') return EXPENSE_REPORT_PRESETS;
  if (docType === 'product_profit_loss') return PRODUCT_PROFIT_LOSS_PRESETS;
  if (docType === 'product_profit_summary') return PRODUCT_PROFIT_SUMMARY_PRESETS;
  if (docType === 'invoice_wise_profit') return INVOICE_WISE_PROFIT_PRESETS;
  if (docType === 'trial_balance_level3') return TRIAL_BALANCE_LEVEL3_PRESETS;
  if (docType === 'trial_balance_level4') return TRIAL_BALANCE_LEVEL4_PRESETS;
  if (docType === 'profit_loss') return PROFIT_LOSS_PRESETS;
  if (docType === 'balance_sheet') return BALANCE_SHEET_PRESETS;
  if (docType === 'cash_flow_statement') return CASH_FLOW_STATEMENT_PRESETS;
  if (docType === 'bank_information') return BANK_INFORMATION_PRESETS;
  if (docType === 'date_wise_total') return DATE_WISE_TOTAL_PRESETS;
  if (docType === 'voucher_register') return VOUCHER_REGISTER_PRESETS;
  if (docType === 'general_ledger') return GENERAL_LEDGER_PRESETS;
  if (docType === 'group_report') return GROUP_REPORT_PRESETS;
  if (docType === 'customer_sales') return CUSTOMER_SALES_PRESETS;
  if (docType === 'sales_summary') return SALES_SUMMARY_PRESETS;
  if (docType === 'sales_referrer') return SALES_REFERRER_PRESETS;
  if (docType === 'return_ledger') return RETURN_LEDGER_PRESETS;
  if (docType === 'tiles_purchase') return TILES_PURCHASE_PRESETS;
  if (docType === 'project_cost') return PROJECT_COST_PRESETS;
  if (docType === 'project_income') return PROJECT_INCOME_PRESETS;
  if (docType === 'project_summary') return PROJECT_SUMMARY_PRESETS;
  if (docType === 'delivery_history') return DELIVERY_HISTORY_PRESETS;
  if (docType === 'pending_deliveries') return PENDING_DELIVERIES_PRESETS;
  if (docType === 'production_register') return PRODUCTION_REGISTER_PRESETS;
  if (docType === 'production_costing') return BATCH_COSTING_PRESETS;
  if (docType === 'material_issue_summary') return MATERIAL_ISSUE_SUMMARY_PRESETS;
  if (docType === 'material_issue_product_wise') return MATERIAL_ISSUE_PRODUCT_WISE_PRESETS;
  if (docType === 'material_issue') return MATERIAL_ISSUE_PRESETS;
  if (docType === 'dept_salary_cost') return DEPT_SALARY_PRESETS;
  if (docType === 'loan_ledger') return LOAN_LEDGER_PRESETS;
  if (docType === 'festival_bonus') return FESTIVAL_BONUS_PRESETS;
  if (docType === 'attendance_summary') return ATTENDANCE_PRESETS;
  if (docType === 'attendance_monthly') return ATT_MONTHLY_PRESETS;
  if (docType === 'employee_list') return EMPLOYEE_LIST_PRESETS;
  if (docType === 'buyer_dues') return BUYER_DUES_PRESETS;
  if (docType === 'sold_unit_list') return SOLD_UNIT_PRESETS;
  if (docType === 'unit_fittings') return UNIT_FITTINGS_PRESETS;
  if (docType === 'unit_handover_list') return UNIT_HANDOVER_PRESETS;
  if (docType === 'installment_statement') return INSTALLMENT_STATEMENT_PRESETS;
  if (docType === 'low_stock') return LOW_STOCK_PRESETS;
  if (docType === 'stock_alert') return STOCK_ALERT_PRESETS;
  if (docType === 'product_list') return PRODUCT_LIST_PRESETS;
  if (docType === 'product_tracking') return PRODUCT_TRACKING_PRESETS;
  if (docType === 'due_installment') return DUE_INSTALLMENT_PRESETS;
  if (docType === 'bank_reconciliation') return BANK_RECON_PRESETS;
  if (docType === 'approval_audit') return APPROVAL_AUDIT_PRESETS;
  if (docType === 'profit_loss_date_wise') return PL_DATE_WISE_PRESETS;
  if (docType === 'somity_collection_sheet') return COLLECTION_SHEET_PRESETS;
  if (docType === 'somity_employee_collection') return EMPLOYEE_COLLECTION_PRESETS;
  if (docType === 'branch_challan') return BRANCH_CHALLAN_PRESETS;
  if (docType === 'quotation') return QUOTATION_PRESETS;
  if (docType === 'cash_received') return CASH_RECEIVED_PRESETS;
  if (docType === 'import_landed_cost') return IMPORT_LANDED_COST_PRESETS;
  if (isImportReportDocType(docType)) return importReportPresets(docType);
  if (docType === 'quotation_register') return QUOTATION_REGISTER_PRESETS;
  if (docType === 'quotation_expiring') return QUOTATION_EXPIRING_PRESETS;
  if (docType === 'quotation_conversion') return QUOTATION_CONVERSION_PRESETS;
  if (docType === 'hotel_bill') return HOTEL_BILL_PRESETS;
  if (docType === 'hotel_money_receipt') return HOTEL_RECEIPT_PRESETS;
  return CHALLAN_PRESETS;
};

export const defaultTemplate = (docType: DocType = 'sales_challan'): PrintTemplate => {
  if (docType === 'sales_ledger') return ledgerHeading('sales_ledger', 'Sales Ledger');
  if (docType === 'purchase_ledger') return ledgerHeading('purchase_ledger', 'Purchase Ledger');
  if (docType === 'ledger_details') return ledgerStatement();
  if (isBranchSomityDocType(docType)) return branchSomityPaper(docType);
  if (isLpgDocType(docType)) return lpgPaper(docType);
  if (isHalkhataDocType(docType)) return halkhataPaper(docType);
  if (isZakatDocType(docType)) return zakatPaper();
  if (isProductReportDocType(docType)) return productReportPaper(docType);
  if (docType === 'ledger') return ledgerReport();
  if (docType === 'due_list') return dueListPaper();
  if (docType === 'product_stock') return productStockPaper();
  if (docType === 'stock_details') return stockDetailsPaper();
  if (docType === 'company_scheme_receivable') return companySchemeReceivablePaper();
  if (docType === 'company_scheme_receipts') return companySchemeReceiptsPaper();
  if (docType === 'salary_sheet') return salarySheetPaper();
  if (docType === 'salary_wage_sheet') return wageSheetPaper();
  if (docType === 'salary_wage_summary') return wageSummaryPaper();
  if (docType === 'salary_year_employee') return salaryYearEmployeePaper();
  if (docType === 'salary_year_month') return salaryYearMonthPaper();
  if (docType === 'salary_statement') return salaryStatementPaper();
  if (docType === 'salary_year_department') return salaryYearDepartmentPaper();
  if (docType === 'salary_year_account') return salaryYearAccountPaper();
  if (docType === 'order_transaction') return orderTransactionPaper();
  if (docType === 'sales_order') return standardOrder();
  if (docType === 'delivery_report') return deliveryReportPaper();
  if (docType === 'cash_book') return cashBookPaper();
  if (docType === 'cash_book_two_column') return cashBookTwoColumnPaper();
  if (docType === 'bank_book') return bankBookPaper();
  if (docType === 'daily_account_book') return dailyAccountBookPaper();
  if (docType === 'cash_bank_received_payment') return cashBankReceivedPaymentPaper();
  if (docType === 'customer_list') return customerListPaper();
  if (docType === 'order_list') return orderListPaper();
  if (docType === 'business_summary') return businessSummaryPaper();
  if (docType === 'monthly_statement') return monthlyStatementPaper();
  if (docType === 'expense_report') return expenseReportPaper();
  if (docType === 'product_profit_loss') return productProfitLossPaper();
  if (docType === 'product_profit_summary') return productProfitSummaryPaper();
  if (docType === 'invoice_wise_profit') return invoiceWiseProfitPaper();
  if (docType === 'trial_balance_level3') return trialBalanceLevel3Paper();
  if (docType === 'trial_balance_level4') return trialBalanceLevel4Paper();
  if (docType === 'profit_loss') return profitLossPaper();
  if (docType === 'balance_sheet') return balanceSheetPaper();
  if (docType === 'cash_flow_statement') return cashFlowStatementPaper();
  if (docType === 'bank_information') return bankInformationPaper();
  if (docType === 'date_wise_total') return dateWiseTotalPaper();
  if (docType === 'voucher_register') return voucherRegisterPaper();
  if (docType === 'general_ledger') return generalLedgerPaper();
  if (docType === 'group_report') return groupReportPaper();
  if (docType === 'customer_sales') return customerSalesPaper();
  if (docType === 'sales_summary') return salesSummaryPaper();
  if (docType === 'sales_referrer') return salesReferrerPaper();
  if (docType === 'return_ledger') return returnLedgerPaper();
  if (docType === 'tiles_purchase') return tilesPurchasePaper();
  if (docType === 'project_cost') return projectCostPaper();
  if (docType === 'project_income') return projectIncomePaper();
  if (docType === 'project_summary') return projectSummaryPaper();
  if (docType === 'delivery_history') return deliveryHistoryPaper();
  if (docType === 'pending_deliveries') return pendingDeliveriesPaper();
  if (docType === 'production_register') return productionRegisterPaper();
  if (docType === 'production_costing') return batchCostingPaper();
  if (docType === 'material_issue_summary') return materialIssueSummaryPaper();
  if (docType === 'material_issue_product_wise') return materialIssueProductWisePaper();
  if (docType === 'material_issue') return materialIssueSlipPaper();
  if (docType === 'dept_salary_cost') return departmentSalaryCostPaper();
  if (docType === 'loan_ledger') return loanLedgerPaper();
  if (docType === 'festival_bonus') return festivalBonusPaper();
  if (docType === 'attendance_summary') return attendanceSummaryPaper();
  if (docType === 'attendance_monthly') return attendanceMonthlyPaper();
  if (docType === 'employee_list') return employeeListPaper();
  if (docType === 'buyer_dues') return buyerDuesPaper();
  if (docType === 'sold_unit_list') return soldUnitPaper();
  if (docType === 'unit_fittings') return unitFittingsPaper();
  if (docType === 'unit_handover_list') return unitHandoverPaper();
  if (docType === 'installment_statement') return installmentStatementPaper();
  if (docType === 'low_stock') return lowStockPaper();
  if (docType === 'stock_alert') return stockAlertPaper();
  if (docType === 'product_list') return productListPaper();
  if (docType === 'product_tracking') return productTrackingPaper();
  if (docType === 'due_installment') return dueInstallmentPaper();
  if (docType === 'bank_reconciliation') return bankReconciliationPaper();
  if (docType === 'approval_audit') return approvalAuditPaper();
  if (docType === 'profit_loss_date_wise') return plDateWisePaper();
  if (docType === 'somity_collection_sheet') return collectionSheetPaper();
  if (docType === 'somity_employee_collection') return employeeCollectionPaper();
  if (docType === 'branch_challan') return branchChallanPaper();
  if (docType === 'quotation') return quotationPaper();
  if (docType === 'cash_received') return cashReceivedPaper();
  if (docType === 'import_landed_cost') return importLandedCostPaper();
  if (isImportReportDocType(docType)) return importReportPaper(docType);
  if (docType === 'quotation_register') return quotationRegisterPaper();
  if (docType === 'quotation_expiring') return quotationExpiringPaper();
  if (docType === 'quotation_conversion') return quotationConversionPaper();
  if (docType === 'hotel_bill') return hotelBill();
  if (docType === 'hotel_money_receipt') return hotelReceipt();
  if (docType === 'sales_invoice') return salesInvoice();
  if (docType === 'purchase_invoice') return purchaseInvoice();
  // Each keeps its own family's word for the number: the sales side has always
  // said "Invoice No", so its return says "Return No"; the purchase side has
  // always said "Voucher No", which is as true of a return as of a bill.
  if (docType === 'sales_return') {
    return returnPaper(salesInvoice(), 'sales_return', 'Sales Return', 'Return No', 'Paid Tk.');
  }

  if (docType === 'purchase_return') {
    return returnPaper(
      purchaseInvoice(),
      'purchase_return',
      'Purchase Return',
      'Voucher No',
      'Received Tk.',
    );
  }
  return standardChallan();
};

/* ------------------------------------------------------------------ */
/* Reading one back                                                    */
/* ------------------------------------------------------------------ */

const ALIGNS: Align[] = ['left', 'center', 'right'];

const align = (value: any, fallback: Align): Align =>
  ALIGNS.includes(value) ? value : fallback;

const VALIGNS: Valign[] = ['top', 'middle', 'bottom'];

const bounded = (value: any, min: number, max: number, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

/**
 * ⚠️ EVERY KEY A SAVED ITEM MAY CARRY HAS TO BE NAMED HERE, and forgetting one
 * fails silently: this rebuilds each item from the keys it knows, so anything
 * absent from the list is dropped on the way in. A rule that was in the
 * database, and a line meant to hide itself, simply never reached the paper --
 * and nothing anywhere said why.
 */
const infoItems = (value: any): InfoItem[] =>
  (Array.isArray(value) ? value : [])
    .filter((item) => item && typeof item.field === 'string' && item.field)
    .map((item) => ({
      field: String(item.field),
      label: typeof item.label === 'string' ? item.label : undefined,
      hideIfEmpty: Boolean(item.hideIfEmpty),
      // Off unless a field is named -- a bad value must not hide a total.
      hideIfEqualTo:
        typeof item.hideIfEqualTo === 'string' && item.hideIfEqualTo
          ? item.hideIfEqualTo
          : undefined,
      // ⚠️ NAMED HERE OR THE CONDITION NEVER COMES BACK. It is saved to the
      // database and dropped on the way in, so the designer shows "Always"
      // again the moment it reloads -- and the next Save writes that back.
      hideUnlessShown:
        typeof item.hideUnlessShown === 'string' && item.hideUnlessShown
          ? item.hideUnlessShown
          : undefined,
      ruleAbove: Boolean(item.ruleAbove),
      // A rule of its own. Solid is what the paper already does, so only the
      // other one is remembered -- and the two gaps are kept only when they
      // were stated, which leaves a line added before they existed at the
      // renderer's own default rather than at a nought neither of us chose.
      ruleStyle: item.ruleStyle === 'dashed' ? 'dashed' : undefined,
      ruleSpaceAbove:
        item.ruleSpaceAbove === undefined || item.ruleSpaceAbove === null
          ? undefined
          : bounded(item.ruleSpaceAbove, 0, 60, RULE_SPACE),
      ruleSpaceBelow:
        item.ruleSpaceBelow === undefined || item.ruleSpaceBelow === null
          ? undefined
          : bounded(item.ruleSpaceBelow, 0, 60, RULE_SPACE),
    }));

/**
 * The line columns whose value may be missing from an entire paper, and which
 * the renderer therefore hides when no row carries one.
 *
 * ⚠️ A SAVED LAYOUT THAT NAMES ONE OF THESE OWNS IT. The hide is for the
 * built-in default -- a paper nobody has drawn, where an all-blank "Meas." or
 * "Packaging" column is noise. Where a tenant put the column on their own sheet
 * it is a request, and a request is not withdrawn because this month's bill
 * happens to have no measurement on it. See TableColumn.explicit.
 */
const OPTIONAL_LINE_KEYS = new Set<string>([
  'measurement_qty',
  'measurement_unit',
  'measurement_qty_unit',
  'packaging_text',
]);

/** The colours a composed column's line may take on the screen (never on paper). */
export const SCREEN_LINE_COLORS: { key: string; name: string; className: string }[] = [
  { key: 'green', name: 'Green', className: 'text-green-600 dark:text-green-400' },
  { key: 'red', name: 'Red', className: 'text-red-600 dark:text-red-400' },
  { key: 'blue', name: 'Blue', className: 'text-blue-600 dark:text-blue-400' },
  { key: 'amber', name: 'Amber', className: 'text-amber-600 dark:text-amber-400' },
  { key: 'purple', name: 'Purple', className: 'text-purple-600 dark:text-purple-400' },
  { key: 'gray', name: 'Gray', className: 'text-slate-500 dark:text-slate-400' },
];

/** The papers whose composed columns offer a colour per line. */
// Every paper a screen draws its table from (paperToScreenColumns); the rest are print-only.
export const LINE_COLOR_DOC_TYPES = new Set<string>([
  'order_list', 'sales_ledger', 'purchase_ledger', 'ledger', 'ledger_details', 'cash_book',
  'bank_book', 'cash_book_two_column', 'daily_account_book', 'due_list', 'general_ledger',
  'return_ledger', 'sales_summary', 'voucher_register',
  'delivery_report', 'delivery_history', 'pending_deliveries',
  'product_list', 'low_stock', 'stock_alert',
  'quotation_register', 'quotation_conversion', 'quotation_expiring',
  'customer_list', 'loan_ledger', 'due_installment', 'buyer_dues',
]);

/**
 * The papers whose composed columns print their line colours and bold ON PAPER
 * (owner, 2026-12-29). Every other paper keeps the 2026-12-27 rule: colour on
 * the web table only, the paper black.
 */
export const PAPER_LINE_STYLE_DOC_TYPES = new Set<string>(['zakat_report']);

const lineColorsOf = (value: any): string[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const keys = new Set(SCREEN_LINE_COLORS.map((color) => color.key));
  const colors = value.map((entry) => (keys.has(String(entry)) ? String(entry) : ''));
  return colors.some(Boolean) ? colors : undefined;
};

const tableColumns = (value: any): TableColumn[] =>
  (Array.isArray(value) ? value : [])
    .filter((item) => item && typeof item.field === 'string' && item.field)
    .map((item) => ({
      field: String(item.field),
      label: typeof item.label === 'string' ? item.label : undefined,
      width: bounded(item.width, 3, 100, 10),
      align: align(item.align, isNumericField(String(item.field)) ? 'right' : 'left'),
      // Undefined means "whatever the renderer does with a cell this shape",
      // which is the only answer a column saved before this existed can give.
      valign: VALIGNS.includes(item.valign) ? (item.valign as Valign) : undefined,
      // Absent on every column saved before this existed, which is every one:
      // no paper gains a second line it did not ask for.
      subField: typeof item.subField === 'string' && item.subField ? item.subField : undefined,
      subInBrackets: item.subInBrackets === true,
      lineColors: lineColorsOf(item.lineColors),
      lineBold: Array.isArray(item.lineBold) && item.lineBold.some(Boolean) ? item.lineBold.map(Boolean) : undefined,
      group: typeof item.group === 'string' && item.group.trim() ? item.group : undefined,
      vertical: item.vertical === true ? true : undefined,
      verticalText: item.verticalText === true ? true : undefined,
      // A layout saved in the day the column carried a `parts` list (2026-09-22)
      // is read as the pattern that list meant: one token per line, in its
      // order. Blank means the default, so a column can never be saved into
      // printing nothing.
      pattern: (() => {
        if (typeof item.pattern === 'string' && item.pattern.trim()) return item.pattern;
        const parts = Array.isArray(item.parts) ? item.parts.map(String).filter(Boolean) : [];
        return parts.length ? parts.map((key) => `{${key}}`).join('\n') : undefined;
      })(),
      // A layout that names one of these has asked for it -- see TableColumn.explicit.
      explicit: OPTIONAL_LINE_KEYS.has(String(item.field)) || undefined,
    }));

/**
 * The Installment band's columns, read back the same way TableBand's are
 * (`tableColumns`, just above) but held to the fixed three fields the type
 * allows -- a stray field from a hand-edited layout is dropped rather than
 * rendered as a blank column, and any of the three MISSING from what was
 * saved is appended from DEFAULT_INSTALLMENT_COLUMNS rather than left out,
 * so a truncated save can never drop Sl, Due Date, or Amount off the paper.
 */
const fixedColumns = (value: any, defaults: TableColumn[]): TableColumn[] => {
  const allowed = new Set(defaults.map((c) => c.field));
  const saved = tableColumns(value).filter((c) => allowed.has(c.field));
  const have = new Set(saved.map((c) => c.field));
  const missing = defaults.filter((c) => !have.has(c.field));
  return [...saved, ...missing];
};

const installmentColumns = (value: any): TableColumn[] =>
  fixedColumns(value, DEFAULT_INSTALLMENT_COLUMNS);

/**
 * Anything at all, turned into a template the renderer can trust.
 *
 * What comes back from the server is whatever was saved months ago by a version
 * of this screen that may not have had half these fields. Rather than guard
 * every read in the renderer, everything is filled in once here -- a missing
 * band keeps its default, an unknown band type is dropped, and a template that
 * lost its table gets one back, because a challan without a product table is
 * not a challan and the tenant would have nothing to drag onto.
 */
/** What this paper calls itself when a saved band has no title of its own. */
const defaultTitleOf = (template: PrintTemplate): string => {
  const title = template.bands.find((item) => item.type === 'title') as TitleBand | undefined;
  return title?.text ?? '';
};

/**
 * An order layout saved before the wording could vary, given the tokens.
 *
 * ⚠️ WHY A LAYOUT ALREADY IN THE DATABASE IS REWRITTEN AT ALL. The order sheet
 * shipped with three words fixed in its default -- "Sales Details", "Customer
 * Name", "Received" -- and the SAME layout prints purchase orders, where all
 * three are wrong: a purchase order came off the printer headed "Sales Details"
 * over its supplier's name. Teaching the renderer the tokens fixes the default
 * for layouts designed from today on; every branch that has already designed
 * one keeps its saved wording, and keeps printing the lie, until somebody opens
 * the designer and retypes three headings they have no reason to suspect.
 *
 * So the three the software itself wrote are swapped for the tokens that say
 * the same thing on a sales order and the right thing on a purchase one.
 *
 * ⚠️ EXACT MATCHES ONLY, and against the field as well as the words. A branch
 * that has already typed its own heading -- "Delivery Statement", "পার্টির নাম"
 * -- means it, and nothing here touches it. Rewritten text no longer matches,
 * so running twice changes nothing the first pass did not.
 */
const tokenizeOrderCaptions = (bands: Band[]): void => {
  bands.forEach((item) => {
    if (item.type === 'title' && item.text === 'Sales Details') {
      item.text = '{order_type_label} Details';
    }

    if (item.type === 'info') {
      item.items.forEach((entry) => {
        if (entry.field === 'order_for' && entry.label === 'Customer Name') {
          entry.label = '{party_label}';
        }
      });
    }

    if (item.type === 'table') {
      item.columns.forEach((column) => {
        if (column.field === 'received' && column.label === 'Received') {
          column.label = '{received_label}';
        }
      });
    }
  });
};

/**
 * A ledger layout saved while Product & Details was the composed
 * `product_lines`.
 *
 * ⚠️ WHY A SAVED LAYOUT IS REWRITTEN. `product_lines` was added to the invoice
 * designer's composed columns (brand / category / product_name / ...) after the
 * two ledgers shipped, and a ledger row carries none of those facts -- it holds
 * an ARRAY of ready-made lines under the same key. So a ledger layout saved
 * before this fix, and the built-in default it was designed from, printed a
 * blank Product & Details cell. Pointing that column at `product_details_format`
 * -- the tenant's own pattern over the adapter's keys, which by default writes
 * the same block -- restores the paper AND leaves the cell editable, which is
 * where it should have been; the pattern, if one was set, belonged to the other
 * field and goes with it.
 */
const retargetLedgerProductColumn = (bands: Band[]): void => {
  bands.forEach((item) => {
    if (item.type !== 'table') return;

    item.columns = item.columns.map((column) =>
      column.field === 'product_lines'
        ? { ...column, field: 'product_details_format', pattern: undefined }
        : column,
    );
  });
};

/** The fields that print a ledger row's product block, whichever form they take. */
const LEDGER_PRODUCT_FIELDS = new Set([
  'product_details_lines',
  'product_details_flat',
  'products',
]);

/** Whether a ledger column prints the voucher's product lines at all. */
const writesLedgerProducts = (column: TableColumn): boolean => {
  if (LEDGER_PRODUCT_FIELDS.has(String(column.field))) return true;

  if (column.field === 'product_details_format') {
    return composedPattern(column).includes('{products}');
  }

  // A pattern saved on any other composed column can name the block's token
  // too -- an `own_format` of "{coa_name} / {products}" is a product column,
  // whatever the field is called.
  return ['own_format', 'description_format', 'product_flat'].includes(
    String(column.field),
  ) && composedPattern(column).includes('{products}');
};

/**
 * A ledger layout whose Product & Details column prints only the account.
 *
 * ⚠️ WHY A SAVED LAYOUT IS REWRITTEN. A tenant who met the blank Product &
 * Details cell above could repair it in the designer by pointing the column at
 * "Account" -- or by cutting its pattern down to `{coa_name}` -- because those
 * were the only ways to get anything onto the paper. Both leave a heading that
 * promises Product & Details over a column holding the customer's name, while
 * the figures beside it are still one per product line. The heading is the
 * paper's own promise, so the column is put back on the voucher's block: the
 * account, a product per line, the note.
 *
 * ⚠️ EXACT LABEL ONLY. The standard ledger presets have always labelled this
 * column "Product & Details"; a layout that keeps a separate Account column of
 * its own is left exactly as its tenant arranged it, and a tenant who renamed
 * the column keeps the name they chose.
 */
const restoreLedgerProductColumn = (bands: Band[]): void => {
  bands.forEach((item) => {
    if (item.type !== 'table') return;

    item.columns = item.columns.map((column) => {
      if (String(column.label ?? '').trim().toLowerCase() !== 'product & details') {
        return column;
      }

      if (writesLedgerProducts(column)) return column;

      return { ...column, field: 'product_details_format', pattern: undefined };
    });
  });
};

/**
 * A bill layout saved while the second line was the room type's alone.
 *
 * ⚠️ WHY A SAVED LAYOUT IS REWRITTEN. The description column's second line
 * used to read `room_type_description`, bracketed by the column -- so a charge,
 * which has no room type, printed one line and said only what it was for. It
 * now reads `line_detail`, which the server fills for rooms and charges alike
 * and brackets itself where brackets belong. A layout saved with the old
 * sub-field would keep printing charges the old way until somebody opened the
 * designer, and there is nothing in the designer to open: the sub-field was
 * never a control, it was written by the software and carried through every
 * save. So it is the software's to move.
 *
 * ⚠️ EXACT MATCH ONLY, and the column's bracketing is switched off in the same
 * breath -- the brackets now arrive in the data, and a column still adding its
 * own would print a room's sentence as "((AC, veranda))". Running twice changes
 * nothing the first pass did not.
 */
const retargetBillSubLine = (bands: Band[]): void => {
  bands.forEach((item) => {
    if (item.type !== 'table') return;

    item.columns.forEach((column) => {
      if (column.subField === 'room_type_description') {
        column.subField = 'line_detail';
        column.subInBrackets = false;
      }
    });
  });
};

/**
 * A bill layout saved before "who pays" had a line of its own.
 *
 * ⚠️ WHY A LINE IS ADDED TO A LAYOUT SOMEBODY ARRANGED. Billed To used to be
 * the only name on the paper, and with §40 it can be the guest's employer
 * while a different company holds the account -- so a saved layout printed the
 * employer and said nothing about who would be chased for the money. That is
 * wrong paper, not a styling preference, and it is wrong on exactly the bills
 * where it matters.
 *
 * Added directly under Billed To, hidden where it is empty or would only
 * repeat that line -- so on every bill the layout printed correctly before,
 * it prints exactly as it did. Only where a layout names Billed To at all,
 * and never twice. Billed To is made to hide when empty in the same pass --
 * see inside.
 */
const addBillAccountLine = (bands: Band[]): void => {
  bands.forEach((item) => {
    if (item.type !== 'info') return;

    const at = item.items.findIndex((entry) => entry.field === 'billed_to');
    if (at < 0) return;

    // ⚠️ AND BILLED TO ITSELF HIDES WHEN THERE IS NOBODY. Most stays are
    // settled at the counter and belong to nobody but the guest, and "Billed
    // To :" with a blank beside it asks a question on every one of them. The
    // shipped layout has always hidden it; a saved one carries the designer's
    // default of false from the day the field was dropped in, which nobody
    // chose. Set, not merely defaulted, so the next save keeps it.
    item.items[at].hideIfEmpty = true;

    if (item.items.some((entry) => entry.field === 'bill_owed_by')) return;

    item.items.splice(at + 1, 0, {
      field: 'bill_owed_by',
      label: 'On account of',
      hideIfEmpty: true,
      hideIfEqualTo: 'billed_to',
      ruleAbove: false,
    });
  });
};

/**
 * A purchase layout saved before the bill could carry three charges.
 *
 * ⚠️ WHY A SAVED LAYOUT IS REWRITTEN. A Tiles and Sanitary purchase invoice now
 * posts Carrying Inward (coa4 197), the tax head the branch names TDS or VAT
 * (41) and Service Charge (42), and the paper has to show them or its net
 * would not add up -- the total on screen includes them, and a saved layout
 * printing Net without them would disagree with the ledger by exactly those
 * three figures. That is wrong paper, not a styling preference.
 *
 * Added under Total Tk., hidden where the figure is nought, so a bill with no
 * charges prints exactly as it did before the screen offered them. Only where
 * the layout names Total Tk. at all, and never twice.
 */
const addPurchaseChargeLines = (bands: Band[]): void => {
  bands.forEach((item) => {
    if (item.type !== 'totals') return;

    const at = item.items.findIndex((entry) => entry.field === 'total_amount');
    if (at < 0) return;

    const present = new Set(item.items.map((entry) => entry.field));
    const missing = [
      { field: 'tds_amount', label: '{tds_name} Tk.' },
      { field: 'service_charge_amount', label: '{service_charge_name} Tk.' },
      { field: 'carrying_inward_amount', label: '{carrying_inward_name} Tk.' },
    ].filter((entry) => !present.has(entry.field));

    if (!missing.length) return;

    item.items.splice(
      at + 1,
      0,
      ...missing.map((entry) => ({ ...entry, hideIfEmpty: true, ruleAbove: false })),
    );
  });
};

export const normalizeTemplate = (raw: any, docType: DocType = 'sales_challan'): PrintTemplate => {
  const fallback = defaultTemplate(docType);
  if (!raw || typeof raw !== 'object') return fallback;

  const source = Array.isArray(raw.bands) ? raw.bands : [];

  const bands = source
    .map((item: any): Band | null => {
      if (!item || typeof item !== 'object') return null;

      const base = {
        id: String(item.id || item.type || ''),
        show: item.show !== false,
      };
      if (!base.id) return null;

      switch (item.type) {
        case 'header':
          return { ...base, type: 'header' };
        case 'title':
          return {
            ...base,
            type: 'title',
            // ⚠️ The fallback comes from THIS paper's own default, not from the
            // word "Delivery Challan" -- a hotel bill saved without a title
            // would otherwise print the challan's heading over a guest's bill.
            text: typeof item.text === 'string' ? item.text : defaultTitleOf(fallback),
            align: align(item.align, 'center'),
            scale: bounded(item.scale, 0.8, 3, 1.5),
            underline: Boolean(item.underline),
          };
        case 'info':
          return {
            ...base,
            type: 'info',
            columns: (bounded(item.columns, 1, 3, 2) as 1 | 2 | 3),
            layout: item.layout === 'inline' ? 'inline' : 'rows',
            boxed: Boolean(item.boxed),
            // A template saved before the column existed has no width to read,
            // and falls to the default rather than to zero -- which would put
            // every label in a column no wider than nothing.
            labelWidth: bounded(item.labelWidth, 2, 30, DEFAULT_LABEL_WIDTH),
            rowPadding: bounded(item.rowPadding, 0, 20, DEFAULT_ROW_PADDING),
            rowGap: bounded(item.rowGap, 0, 20, DEFAULT_ROW_GAP),
            items: infoItems(item.items),
          };
        case 'table':
          return {
            ...base,
            type: 'table',
            columns: withOwnFormatDefault(tableColumns(item.columns), docType),
            bordered: item.bordered !== false,
            repeatHeader: item.repeatHeader !== false,
            fillerRows: bounded(item.fillerRows, 0, 30, 0),
            // ⚠️ Off for anything saved before this existed. A total row that
            // switched itself on would add a line to every challan in the
            // system on its next print.
            totalRow: item.totalRow === true,
            totalRowLabel:
              typeof item.totalRowLabel === 'string' && item.totalRowLabel.trim()
                ? item.totalRowLabel
                : 'Grand Total',
            // ⚠️ Undefined means a layout saved before this existed. For Unit
            // Fittings that one table mixed the defaults and the buyer's
            // changes; it is split now. An explicit `false` is kept, so a
            // branch that turns the second table off is not overruled.
            splitSides:
              item.splitSides === true ||
              (item.splitSides === undefined && docType === 'unit_fittings'),
            splitFirstTitle:
              typeof item.splitFirstTitle === 'string' && item.splitFirstTitle.trim()
                ? item.splitFirstTitle
                : 'Fittings included with the unit',
            splitSecondTitle:
              typeof item.splitSecondTitle === 'string' && item.splitSecondTitle.trim()
                ? item.splitSecondTitle
                : 'Changes requested by the buyer',
            ...(Array.isArray(item.splitColumns)
              ? { splitColumns: tableColumns(item.splitColumns) }
              : {}),
          };
        case 'totals':
          return {
            ...base,
            type: 'totals',
            align: align(item.align, 'right'),
            // ⚠️ 'rows' for anything saved before this existed, which is every
            // layout a tenant has. A default of 'inline' would have run the
            // totals of every bill in the system onto one line on the next
            // print, without anybody asking for it.
            layout: item.layout === 'inline' || item.layout === 'boxes' ? item.layout : 'rows',
            items: infoItems(item.items),
          };
        case 'notes':
          return {
            ...base,
            type: 'notes',
            text: typeof item.text === 'string' ? item.text : '',
            align: align(item.align, 'left'),
            boxed: Boolean(item.boxed),
          };
        case 'spacer':
          return {
            ...base,
            type: 'spacer',
            // Capped at 200mm: A4 is 297mm tall, and a gap taller than most of
            // the sheet is a mistyped number rather than a request.
            height: bounded(item.height, 0, 200, 10),
            rule: Boolean(item.rule),
          };
        case 'signature':
          return {
            ...base,
            type: 'signature',
            space: bounded(item.space, 0, 200, 60),
            items: (Array.isArray(item.items) ? item.items : [])
              .filter((entry: any) => entry && typeof entry.label === 'string')
              .map((entry: any) => ({
                label: entry.label,
                field: typeof entry.field === 'string' && entry.field ? entry.field : undefined,
              })),
          };
        case 'installments':
          return {
            ...base,
            type: 'installments',
            title: typeof item.title === 'string' && item.title.trim() ? item.title : 'Installment Details',
            bordered: item.bordered !== false,
            columns: installmentColumns(item.columns),
            // 100 for a template saved before this existed -- edge to edge,
            // exactly what it always drew.
            width: bounded(item.width, 10, 100, 100),
          };
        case 'order_items':
          return {
            ...base,
            type: 'order_items',
            title: typeof item.title === 'string' ? item.title : 'Order and delivery by product',
            bordered: item.bordered !== false,
            // Removable columns (owner, 9 Dec 2026): a dropped one stays dropped;
            // only an empty list falls back to the defaults.
            columns: (() => {
              const allowed = new Set(DEFAULT_ORDER_ITEM_COLUMNS.map((c) => c.field));
              const saved = tableColumns(item.columns).filter((c) => allowed.has(c.field));
              return saved.length ? saved : DEFAULT_ORDER_ITEM_COLUMNS;
            })(),
            totalRow: item.totalRow !== false,
            width: bounded(item.width, 10, 100, 100),
          };
        default:
          return null;
      }
    })
    .filter(Boolean) as Band[];

  // A template with no table cannot print a challan and cannot be repaired by
  // dragging, because there would be no table band to drag a column onto.
  if (!bands.some((item) => item.type === 'table')) {
    const spare = fallback.bands.find((item) => item.type === 'table') as TableBand;
    bands.push({ ...spare, id: 'table' });
  }

  // Safe to do in place: every band above was built here out of the saved JSON,
  // so nothing else is holding one.
  if (docType === 'sales_order') tokenizeOrderCaptions(bands);
  if (isLedger(docType)) {
    retargetLedgerProductColumn(bands);
    restoreLedgerProductColumn(bands);
  }
  if (docType === 'hotel_bill') {
    retargetBillSubLine(bands);
    addBillAccountLine(bands);
  }
  if (docType === 'purchase_invoice') addPurchaseChargeLines(bands);

  return {
    version: 1,
    docType,
    // A layout saved before the field existed prints exactly as it did.
    language: raw.language === 'local' ? 'local' : 'en',
    orientation: raw.orientation === 'landscape' ? 'landscape' : 'portrait',
    // Read back with the same "trust nothing, fall back to this paper's own
    // default" discipline as orientation beside it -- a template saved before
    // this field existed (every layout saved before today) has no pageSize to
    // read, and falls to 'a4' rather than to undefined.
    pageSize: raw.pageSize === 'half' ? 'half' : (fallback.pageSize ?? 'a4'),
    fontSize: bounded(raw.fontSize, 7, 24, fallback.fontSize),
    rowsPerPage: bounded(raw.rowsPerPage, 0, 200, 0),
    // Capped at 60mm: A4 is 210mm across, and two 60mm margins already leave
    // less than half the sheet to print on.
    marginLeft: bounded(raw.marginLeft, 0, 60, MARGIN_LEFT),
    marginRight: bounded(raw.marginRight, 0, 60, MARGIN_RIGHT),
    showFooter: raw.showFooter !== false,
    bands: bands.length ? bands : fallback.bands,
  };
};

/* ------------------------------------------------------------------ */
/* Adding a part                                                       */
/* ------------------------------------------------------------------ */

/**
 * An id no other band in this template is using.
 *
 * The type's own name where it is free -- 'spacer', 'notes' -- and numbered
 * after that. Ids have to be stable across a save and a reload, because they
 * are what drag-and-drop moves and what React keys the rows on; generating a
 * random one would give the same band a different identity every time the
 * screen was opened.
 */
export const nextBandId = (template: PrintTemplate, type: BandType): string => {
  const used = new Set(template.bands.map((item) => item.id));
  if (!used.has(type)) return type;

  let index = 2;
  while (used.has(`${type}-${index}`)) index += 1;
  return `${type}-${index}`;
};

/**
 * The parts a tenant may add to a paper, and what each starts out as.
 *
 * Header and table are missing on purpose. A second letterhead is not a thing,
 * and a second product table would need its own pagination -- the renderer
 * splits rows across pages against one table, and two would each want the whole
 * page. Everything else can appear as many times as somebody has a use for.
 */
export type AddableBand = {
  type: BandType;
  name: string;
  hint: string;
  build: (id: string) => Band;
  /** Offered only on these papers; every paper where absent. */
  docTypes?: DocType[];
};

export const ADDABLE_BANDS: AddableBand[] = [
  {
    type: 'spacer',
    name: 'Blank Space',
    hint: 'A measured gap — room for a stamp, or a push down the page.',
    build: (id) => band<SpacerBand>({ id, type: 'spacer', show: true, height: 10, rule: false }),
  },
  {
    type: 'info',
    name: 'Details Block',
    hint: 'Another set of labelled fields.',
    build: (id) =>
      band<InfoBand>({
        id,
        type: 'info',
        show: true,
        columns: 2,
        layout: 'rows',
        boxed: false,
        labelWidth: DEFAULT_LABEL_WIDTH,
        rowPadding: DEFAULT_ROW_PADDING,
        rowGap: DEFAULT_ROW_GAP,
        items: [],
      }),
  },
  {
    type: 'title',
    name: 'Heading',
    hint: 'A line of your own wording, at any size.',
    build: (id) =>
      band<TitleBand>({
        id,
        type: 'title',
        show: true,
        text: 'Heading',
        align: 'center',
        scale: 1.2,
        underline: false,
      }),
  },
  {
    type: 'notes',
    name: 'Terms & Notes',
    hint: 'A paragraph of your own — conditions, a warning, an instruction.',
    build: (id) =>
      band<NotesBand>({ id, type: 'notes', show: true, text: '', align: 'left', boxed: false }),
  },
  {
    type: 'totals',
    name: 'Totals',
    hint: 'Another set of summed figures.',
    build: (id) =>
      band<TotalsBand>({ id, type: 'totals', show: true, align: 'right', layout: 'rows', items: [] }),
  },
  {
    type: 'signature',
    name: 'Signatures',
    hint: 'Another row of ruled signature lines.',
    build: (id) =>
      band<SignatureBand>({ id, type: 'signature', show: true, space: 40, items: [{ label: 'Signature' }] }),
  },
  {
    type: 'installments',
    name: 'Installment Details',
    hint: 'A repayment schedule, read off the sale\'s own installment plan.',
    build: (id) =>
      band<InstallmentBand>({
        id,
        type: 'installments',
        show: true,
        title: 'Installment Details',
        bordered: true,
        columns: DEFAULT_INSTALLMENT_COLUMNS,
        width: 100,
      }),
  },
  {
    type: 'order_items',
    name: 'Order Items',
    hint: 'Each ordered product with what has been delivered of it and what is left.',
    docTypes: ['sales_order'],
    build: (id) =>
      band<OrderItemsBand>({
        id,
        type: 'order_items',
        show: true,
        title: 'Order and delivery by product',
        bordered: true,
        columns: DEFAULT_ORDER_ITEM_COLUMNS,
        totalRow: true,
        width: 100,
      }),
  },
];

/**
 * The same bill, for a sale that had no room behind it.
 *
 * ⚠️ A WALK-IN SALE IS BILLED ON THE HOTEL'S OWN BILL, deliberately -- the
 * money belongs in the same folio, the same charge types and the same reports
 * as a room's. What it must not do is print a room's questions: a meal has no
 * check-in, no check-out, no nights and no room list, and a layout that asks
 * for them prints a dash against each one. Four dashes down a bill read as a
 * paper somebody filled in badly, not as a paper that was never about rooms.
 *
 * Applied to whatever layout the branch actually uses -- its own from the
 * designer, or the shipped default -- so a property that has customised its
 * bill keeps every other change it made. It takes rows away and never adds a
 * field the layout did not have, with one exception: if dropping the stay
 * leaves the paper with no date at all, the booking date goes back in, because
 * an undated bill is not a bill.
 */
/**
 * A hall let by the shift alone: the bill keeps its dates and drops the
 * Nights line.
 *
 * A hall is sold by the part of the day, not the night, so "Nights" has no
 * honest answer -- 0 reads as a mistake and 1 was simply wrong. The server
 * already prints the dates the shifts were held on (`by_shift` on the bill's
 * basic block); this takes away only that one row, from whatever layout the
 * branch uses.
 */
export const asShiftBill = (template: PrintTemplate): PrintTemplate => ({
  ...template,
  bands: template.bands.map((band) =>
    band.type === 'info'
      ? ({
          ...band,
          items: (band as InfoBand).items.filter((item) => item.field !== 'nights'),
        } as InfoBand)
      : band,
  ),
});

export const asWalkInBill = (template: PrintTemplate): PrintTemplate => {
  /** Facts that exist only because somebody slept here. */
  const stayOnly = new Set([
    'check_in_date',
    'check_out_date',
    'nights',
    'room_list',
    'room_count',
    'stated_rooms',
  ]);

  const dated = new Set(['booking_date', 'check_in_date', 'check_out_date']);

  return {
    ...template,
    bands: template.bands.map((band) => {
      if (band.type === 'info') {
        const kept = (band as InfoBand).items.filter((item) => !stayOnly.has(item.field));
        const hasDate = kept.some((item) => dated.has(item.field));

        return {
          ...band,
          items: hasDate ? kept : [{ field: 'booking_date', label: 'Date' }, ...kept],
        } as InfoBand;
      }

      // "Room & Charges" against a plate of food. The figure is right and the
      // word is not, and it is the one line of a bill everybody reads.
      if (band.type === 'totals') {
        return {
          ...band,
          items: (band as TotalsBand).items.map((item) =>
            item.field === 'bill_base' ? { ...item, label: 'Charges' } : item,
          ),
        } as TotalsBand;
      }

      return band;
    }),
  };
};
