import routes from '../services/appRoutes';

/**
 * A condition beyond permissions that the sidebar also applies, read from the
 * branch the user is working in. GlobalSearch decides each one exactly as the
 * sidebar does, so search never offers a screen the menu hides.
 */
export type GlobalSearchCondition = 'deliveryStock' | 'yearClosing' | 'tradingCombined' | 'tilesCombined' | 'installmentTrade' | 'platformAdmin' | 'separateReceived' | 'unifiedReceived' | 'separatePayment' | 'unifiedPayment';

export type GlobalSearchItem = {
  title: string;
  path: string;
  group: string;
  keywords?: string[];
  /**
   * Any one of these opens the item -- the same list the page's route guard
   * in App.tsx accepts, so a result can never land on No Access.
   */
  permissions?: string[];
  when?: GlobalSearchCondition;
};

const globalSearchItems: GlobalSearchItem[] = [
  { title: 'Dashboard', path: routes.dashboard, group: 'Dashboard', keywords: ['home'] },

  { title: 'Profile', path: routes.profile, group: 'Account' },
  { title: 'Help', path: routes.help, group: 'Account', keywords: ['manual', 'guide', 'how to'], permissions: ['help.view'] },

  { title: 'Reseller Dashboard', path: routes.reseller_dashboard, group: 'Reseller', permissions: ['reseller.dashboard.view'] },

  { title: 'Cash Received', path: routes.cash_receive, group: 'Transaction', keywords: ['cash receive', 'new cash receive', 'money received'], permissions: ['cash.received.create'], when: 'separateReceived' },
  { title: 'Cash Payment', path: routes.cash_payment, group: 'Transaction', keywords: ['new cash payment', 'pay cash'], permissions: ['cash.payment.create'], when: 'separatePayment' },
  { title: 'Bank Received', path: routes.bank_receive, group: 'Transaction', permissions: ['bank.received.create'], when: 'separateReceived' },
  { title: 'Bank Payment', path: routes.bank_payment, group: 'Transaction', permissions: ['bank.payment.create'], when: 'separatePayment' },
  { title: 'Employee Loan', path: routes.employee_loan, group: 'Transaction', permissions: ['hrm.loan.create'] },
  { title: 'Journal', path: routes.journal, group: 'Transaction', permissions: ['journal.create'] },
  { title: 'Inter-Branch Transfers', path: routes.inter_branch, group: 'Transaction', keywords: ['inter branch', 'branch money transfer'], permissions: ['interbranch.transfer.view'] },

  { title: 'Branch Transfer', path: routes.branch_transfer, group: 'Inventory', permissions: ['branch.issue.create'] },
  { title: 'Branch Received', path: routes.branch_received, group: 'Inventory', permissions: ['branch.received.create'] },

  { title: 'Transfer List', path: routes.report_branch_transfer_list, group: 'Report', keywords: ['challan list', 'issued challans', 'branch transfer list'], permissions: ['branch.issue.list.view'] },
  { title: 'Receive List', path: routes.report_branch_receive_list, group: 'Report', keywords: ['received challans', 'branch receive list'], permissions: ['branch.received.list.view'] },

  { title: 'Trading Combined', path: routes.inv_trading_combined, group: 'Invoice', permissions: ['trading.combined.create'], when: 'tradingCombined' },
  { title: 'Combined Invoice', path: routes.inv_tiles_combined, group: 'Invoice', keywords: ['tiles combined', 'tiles and sanitary'], permissions: ['tiles.combined.create'], when: 'tilesCombined' },
  { title: 'Purchase Invoice', path: routes.inv_purchase, group: 'Invoice', keywords: ['new purchase', 'buy', 'purchase entry'], permissions: ['purchase.create'] },
  { title: 'Purchase Import', path: routes.inv_purchase_import, group: 'Invoice', permissions: ['purchase.import'] },
  { title: 'Purchase Return', path: routes.inv_purchase_return, group: 'Invoice', permissions: ['purchase.return.view'] },
  { title: 'Sales Invoice', path: routes.inv_sales, group: 'Invoice', keywords: ['new sale', 'sell', 'sales entry'], permissions: ['sales.create'] },
  { title: 'Sales Import', path: routes.inv_sales_import, group: 'Invoice', permissions: ['sales.import'] },
  { title: 'Sales Return', path: routes.inv_sales_return, group: 'Invoice', permissions: ['sales.return', 'sales.return.create', 'sales.return.view', 'sales.return.edit'] },
  { title: 'Labour Invoice', path: routes.inv_labour, group: 'Invoice', permissions: ['labour.invoice.create'] },

  { title: 'Product List', path: routes.product_list, group: 'Products', permissions: ['products.view'] },
  { title: 'Add Product', path: routes.product_create, group: 'Products', keywords: ['new product', 'create product'], permissions: ['products.view'] },
  { title: 'Product Opening Import', path: routes.product_opening_import, group: 'Products', keywords: ['opening stock', 'excel', 'import', 'upload'], permissions: ['product.opening.edit'] },

  { title: 'Customer Opening Import', path: routes.customer_opening_import, group: 'Customer & Supplier', keywords: ['opening balance', 'due', 'excel', 'import', 'upload'], permissions: ['party.opening.edit'] },

  { title: 'Low Stock Products', path: routes.product_low_stock, group: 'Products', permissions: ['low.stock'] },
  { title: 'Negative Stock Products', path: routes.product_negative_stock, group: 'Products', permissions: ['negative.stock'] },
  { title: 'Slow Moving Products', path: routes.product_slow_moving, group: 'Products', permissions: ['slow.moving'] },
  { title: 'Warehouse Difference', path: routes.product_warehouse_difference, group: 'Products', permissions: ['warehouse.difference'] },
  { title: 'Brand List', path: routes.brand_list, group: 'Products', permissions: ['brand.list'] },
  { title: 'Product Units', path: routes.product_unit_list, group: 'Products', permissions: ['product.unit'] },
  { title: 'Category List', path: routes.category_list, group: 'Products', permissions: ['category.view'] },
  { title: 'Product Group', path: routes.product_group_list, group: 'Products', permissions: ['product_group.view'] },
  { title: 'Pack Size', path: routes.pack_size_list, group: 'Products', permissions: ['package.size.view'] },

  { title: 'Customer & Supplier List', path: routes.supplier_customer_list, group: 'Customer & Supplier', permissions: ['cs.view'] },
  { title: 'Add Customer & Supplier', path: routes.supplier_customer_add, group: 'Customer & Supplier', keywords: ['new customer', 'new supplier', 'create customer'], permissions: ['cs.view'] },

  { title: 'CoA L1', path: routes.coal1_list, group: 'Chart of Accounts', keywords: ['chart accounts level 1'], permissions: ['coa.l1.view'] },
  { title: 'CoA L2', path: routes.coal2_list, group: 'Chart of Accounts', keywords: ['chart accounts level 2'], permissions: ['coa.l2.view'] },
  { title: 'CoA L3', path: routes.coal3_list, group: 'Chart of Accounts', keywords: ['chart accounts level 3'], permissions: ['coa.l3.view'] },
  { title: 'CoA L4', path: routes.coal4_list, group: 'Chart of Accounts', keywords: ['chart accounts level 4'], permissions: ['coa.l4.view'] },
  { title: 'Account Opening Balance', path: routes.account_opening_balance, group: 'Chart of Accounts', keywords: ['bank opening balance', 'cash opening', 'mobile banking opening'], permissions: ['bank.opening.view'] },

  { title: 'Date Wise Total', path: routes.report_date_wise_total, group: 'Reports', permissions: ['date.wise.total'] },
  { title: 'Cashbook', path: routes.report_cashbook, group: 'Reports', permissions: ['cashbook.view'] },
  { title: 'Bank Book', path: routes.report_bankbook, group: 'Reports', permissions: ['bank.book'] },
  { title: 'Profit Loss', path: routes.profit_loss, group: 'Financial Report', permissions: ['profit.loss'] },
  { title: 'Profit Loss (Date Wise)', path: routes.profit_loss_date_wise, group: 'Financial Report', keywords: ['profit loss date wise', 'daily profit loss', 'date wise purchase sales'], permissions: ['profit.loss.date.wise'] },
  { title: 'Monthly Statement', path: routes.monthly_statement, group: 'Financial Report', keywords: ['monthly statement', 'cash in hand', 'cash sales due sales', 'sales profit'], permissions: ['monthly.statement'] },
  { title: 'Balance Sheet', path: routes.balance_sheet, group: 'Financial Report', permissions: ['balancesheet.view'] },
  { title: 'Business Summary', path: routes.business_summary, group: 'Financial Report', permissions: ['business.summary'] },
  { title: 'Trial Balance Group', path: routes.trial_balance_level3, group: 'Financial Report', permissions: ['trial.balance.l3'] },
  { title: 'Trial Balance Details', path: routes.trial_balance_level4, group: 'Financial Report', permissions: ['trial.balance.l4'] },
  { title: 'Trial Balance', path: routes.trial_balance, group: 'Financial Report', permissions: ['trial.balance'] },
  { title: 'Cash Flow Statement', path: routes.cash_flow_statement, group: 'Financial Report', keywords: ['cash flow', 'operating activities', 'investing', 'financing'], permissions: ['cash.flow.statement'] },
  { title: 'General Ledger', path: routes.general_ledger, group: 'Financial Report', keywords: ['ledger', 'accounts head', 'all accounts'], permissions: ['general.ledger'] },
  { title: 'Bank Information', path: routes.bank_information, group: 'Reports', permissions: ['bank.information'] },
  { title: 'Connected Member', path: routes.connected_member, group: 'Reports', permissions: ['connected.member.view'] },
  { title: 'Product Profit Loss', path: routes.product_profit_loss, group: 'Financial Report', permissions: ['productwise.profit'] },
  { title: 'Product Profit Summary', path: routes.product_profit_summary, group: 'Financial Report', permissions: ['productwise.profit.summary'] },
  { title: 'Invoice Wise Profit', path: routes.invoice_wise_profit, group: 'Financial Report', keywords: ['invoice profit', 'profit per invoice', 'invoice wise'], permissions: ['invoice.wise.profit'] },
  { title: 'Customer Supplier Statement', path: routes.customer_supplier_statement, group: 'Reports', permissions: ['ledger.details'] },
  { title: 'Due Installments', path: routes.due_installment_list, group: 'Reports', permissions: ['installment.due.view'], when: 'installmentTrade' },
  { title: 'Employee Installments', path: routes.employee_wise_installment, group: 'Reports', permissions: ['installment.employee.view'], when: 'installmentTrade' },
  { title: 'Due List', path: routes.report_due_list, group: 'Reports', permissions: ['due.list'] },
  { title: 'Ledger', path: routes.report_ledger, group: 'Reports', permissions: ['ledger.customer'] },
  { title: 'Product In Out', path: routes.product_ledger_data, group: 'Reports', permissions: ['product.in.out'] },
  { title: 'Labour Ledger', path: routes.report_labour_ledger, group: 'Reports', permissions: ['ledger.labour'] },
  { title: 'Purchase Ledger', path: routes.purchase_ledger, group: 'Reports', permissions: ['purchase.ledger'] },
  { title: 'Sales Ledger', path: routes.sales_ledger, group: 'Reports', permissions: ['sales.ledger'] },
  { title: 'Mitch Match', path: routes.mitch_match, group: 'Reports', keywords: ['mismatch'], permissions: ['mitch.match'] },
  { title: 'Group Report', path: routes.group_report, group: 'Reports', permissions: ['group.report'] },
  { title: 'Collection Sheet', path: routes.somity_collection_sheet, group: 'Reports', permissions: ['collection.sheet'] },
  { title: 'Monthly Report', path: routes.somity_monthly_report, group: 'Reports', permissions: ['monthly.report'] },
  { title: 'Closing Stock', path: routes.report_closing_stock, group: 'Reports', permissions: ['product.stock.view'] },
  { title: 'Stock Details', path: routes.somity_stock_details, group: 'Reports', permissions: ['product.stock.details'] },
  { title: 'Product Stock', path: routes.report_product_stock, group: 'Reports', permissions: ['product.stock.view'] },
  { title: 'IMEI Stock', path: routes.report_imei_stock, group: 'Reports', permissions: ['imei.stock'] },
  { title: 'Category Wise In Out', path: routes.cat_wise_in_out, group: 'Reports', permissions: ['product.in.out.catwise'] },
  { title: 'Date Wise In Out', path: routes.report_date_wise_in_out, group: 'Reports', permissions: ['product.in.out.datewise'] },

  { title: 'Orders', path: routes.order_list, group: 'Orders', permissions: ['order.view'] },
  { title: 'Average Price', path: routes.order_avg_price, group: 'Orders', permissions: ['order.avg.price'] },
  { title: 'Order With Transaction', path: routes.order_with_transaction, group: 'Orders', permissions: ['order.transaction.view'] },
  { title: 'Pending Deliveries', path: routes.order_undelivery, group: 'Orders', permissions: ['order.view'] },
  { title: 'Delivery History', path: routes.order_delivery_history, group: 'Orders', permissions: ['order.transaction.view'] },

  { title: 'Day Close', path: routes.day_close, group: 'Admin', permissions: ['dayclose.create'] },
  { title: 'Jump Date', path: routes.day_jump, group: 'Admin', permissions: ['dayclose.jumpdate'] },
  { title: 'Branch Settings', path: routes.branch_list, group: 'Admin', permissions: ['branch.view'] },
  { title: 'Company Settings', path: routes.company_list, group: 'Admin', permissions: ['company.view'] },
  { title: 'Users', path: routes.user_list, group: 'Admin', permissions: ['all.user.view'] },
  { title: 'Online Users', path: routes.online_users, group: 'Admin', permissions: ['online.users'] },
  { title: 'Check Register', path: routes.unit_payment_list, group: 'Admin', permissions: ['check.register.view'] },
  { title: 'Voucher Approval', path: routes.admin_voucher_approval, group: 'Admin', permissions: ['voucher.approval'] },
  { title: 'Remove Approval', path: routes.admin_remove_approval, group: 'Admin', permissions: ['remove.approval'] },
  { title: 'Change Voucher Type', path: routes.admin_change_voucher_type, group: 'Admin', permissions: ['change.vourcher.type'] },
  { title: 'Change Voucher Date', path: routes.admin_change_date, group: 'Admin', permissions: ['voucher.date.change'] },
  { title: 'Image Upload', path: routes.image_upload, group: 'Admin', permissions: ['voucher.photo.upload'] },
  { title: 'Bulk Upload', path: routes.bulk_upload, group: 'Admin', permissions: ['bulk.photo.upload'] },

  { title: 'Roles', path: routes.roles, group: 'User Management', permissions: ['roles.view'] },

  { title: 'Requisitions', path: routes.requisition, group: 'Requisition', permissions: ['requisition.view'] },
  { title: 'Create Requisition', path: routes.requisition_create, group: 'Requisition', permissions: ['requisition.create'] },
  { title: 'Requisition Comparison', path: routes.requisition_comparison, group: 'Requisition', permissions: ['requisition.comparison'] },

  { title: 'Quotation List', path: routes.quotation_list, group: 'Quotation', keywords: ['quote', 'estimate', 'proposal'], permissions: ['quotation.view'] },
  { title: 'New Quotation', path: routes.quotation_new, group: 'Quotation', keywords: ['quote', 'estimate'], permissions: ['quotation.create'] },
  { title: 'Quotation Register', path: routes.quotation_report_register, group: 'Quotation', permissions: ['quotation.report'] },
  { title: 'Quotation Conversion Summary', path: routes.quotation_report_conversion, group: 'Quotation', permissions: ['quotation.report'] },
  { title: 'Quotations Expiring Soon', path: routes.quotation_report_expiring, group: 'Quotation', permissions: ['quotation.report'] },
  { title: 'Quotation Settings', path: routes.quotation_settings, group: 'Quotation', permissions: ['quotation.edit'] },
  { title: 'Quotation Print Design', path: routes.quotation_print_designer, group: 'Quotation', permissions: ['quotation.edit'] },

  { title: 'Voucher Delete', path: routes.voucher_delete, group: 'VR Settings', permissions: ['voucher.delete'] },
  { title: 'Installment Delete', path: routes.installment_delete, group: 'VR Settings', permissions: ['installment.delete'] },
  { title: 'Recycle Bin', path: routes.recyclebin, group: 'VR Settings', permissions: ['voucher.recycle'] },
  { title: 'Voucher History', path: routes.voucher_history, group: 'VR Settings', permissions: ['voucher.history'] },
  { title: 'Voucher Activity', path: routes.voucher_activity, group: 'VR Settings', permissions: ['log.changes'] },
  { title: 'Report Mismatch', path: routes.report_mismatch, group: 'VR Settings', keywords: ['company', 'balance sheet', 'difference'], permissions: ['mitmatch.report'] },

  { title: 'Employees', path: routes.hrms_employee_list, group: 'HRM', permissions: ['employee.view'] },
  { title: 'Designation Levels', path: routes.hrms_designation_level_list, group: 'HRM', permissions: ['hrm.designation.level.view'] },
  { title: 'Departments', path: routes.hrms_department_list, group: 'HRM', permissions: ['hrm.department.view'] },
  { title: 'Grades', path: routes.hrms_grade_list, group: 'HRM', keywords: ['pay grade', 'pay scale'], permissions: ['hrm.grade.view'] },
  { title: 'Designations', path: routes.hrms_designation_list, group: 'HRM', keywords: ['structure', 'organization setup', 'designation level', 'department'], permissions: ['hrm.designation.view'] },
  { title: 'Attendance Register', path: routes.hrms_attendance_entries, group: 'HRM', keywords: ['attendance entry in out', 'manual attendance', 'হাজিরা খাতা'], permissions: ['hrm.attendance.view'] },
  { title: 'Attendance Report', path: routes.hrms_attendance_report, group: 'HRM', keywords: ['present absent attendance summary'], permissions: ['hrm.attendance.report.view'] },
  { title: 'Overtime Report', path: routes.hrms_overtime_report, group: 'HRM', keywords: ['ot overtime eligible amount minutes attendance'], permissions: ['hrm.overtime.report.view'] },
  { title: 'Attendance Alerts', path: routes.hrms_attendance_exception_reports, group: 'HRM', keywords: ['absent missing late early out exception report employee attendance deduction'], permissions: ['hrm.attendance.exception.view'] },
  { title: 'Employee Attendance', path: routes.hrms_employee_attendance_report, group: 'HRM', keywords: ['employee attendance history present absent leave late'], permissions: ['hrm.attendance.employee.view'] },
  { title: 'Branch Attendance Summary', path: routes.hrms_branch_attendance_summary, group: 'HRM', keywords: ['branch project attendance summary present absent late'], permissions: ['hrm.attendance.branch.summary.view'] },
  { title: 'Holiday Calendar', path: routes.hrms_holiday_calendar_report, group: 'HRM', keywords: ['holiday calendar weekly holiday attendance'], permissions: ['hrm.holiday.calendar.view'] },
  { title: 'Monthly Attendance', path: routes.hrms_attendance_monthly_report, group: 'HRM', keywords: ['attendance matrix monthly project'], permissions: ['hrm.attendance.monthly.view'] },
  { title: 'Leave Applications', path: routes.hrms_leave_applications, group: 'HRM', keywords: ['leave approval application'], permissions: ['hrm.leave.view'] },
  { title: 'Leave Balance', path: routes.hrms_leave_balance, group: 'HRM', keywords: ['leave quota taken remaining'], permissions: ['hrm.leave.view'] },
  { title: 'Attendance Setup', path: routes.hrms_attendance_setup, group: 'HRM', keywords: ['shift holiday leave'], permissions: ['hrm.attendance.setup.view'] },
  { title: 'Attendance Devices', path: routes.hrms_attendance_devices, group: 'HRM', keywords: ['face terminal adms zkteco senseface device serial'], permissions: ['hrm.attendance.device.manage'] },
  { title: 'Unmatched Punches', path: routes.hrms_attendance_unmatched, group: 'HRM', keywords: ['punch unmatched biometric face map'], permissions: ['hrm.attendance.view'] },
  { title: 'Salary Generate', path: routes.hrms_salary_generate, group: 'HRM', permissions: ['salary.generate'] },
  { title: 'Salary Components', path: routes.hrms_salary_component_list, group: 'HRM', keywords: ['pay head allowance mobile bill lunch bill basic'], permissions: ['salary.component.manage'] },
  { title: 'Salary Structures', path: routes.hrms_salary_structure_list, group: 'HRM', keywords: ['template structure pay head'], permissions: ['salary.structure.manage'] },
  { title: 'Bonus Generate', path: routes.hrms_festival_bonus_generate, group: 'HRM', permissions: ['festival.bonus.generate'] },
  { title: 'Loan Balance', path: routes.employee_loan_balance, group: 'HRM', permissions: ['employee.loan.balance.view'] },
  { title: 'Loan Ledger', path: routes.employee_loan_ledger, group: 'HRM', permissions: ['employee.loan.ledger.view'] },
  { title: 'Salary Reports', path: routes.hrms_salary_sheet_list, group: 'HRM', permissions: ['salary.sheet.view'] },
  { title: 'Bonus Reports', path: routes.hrms_festival_bonus_list, group: 'HRM', permissions: ['festival.bonus.view'] },

  { title: 'Comparison', path: routes.item_chart, group: 'Analytics', permissions: ['analytics.comparison'] },

  { title: 'Customer Dashboard', path: routes.customer_dashboard, group: 'Customer', permissions: ['customer.dashboard'] },

  // Every other screen the sidebar opens. Permissions are the page's own
  // route guard in App.tsx, so whatever search offers will open.
  { title: 'Delivery Dashboard', path: routes.delivery_dashboard, group: 'Dashboard', permissions: ['delivery.dashboard.view'], when: 'deliveryStock' },

  { title: 'Bank Reconciliation', path: routes.bank_reconciliation, group: 'Transaction', keywords: ['bank statement match'], permissions: ['bank.reconciliation.view'] },
  { title: 'Cheque Register', path: routes.cheque_register, group: 'Transaction', permissions: ['cheque.register.view'] },
  { title: 'Year Closing', path: routes.year_closing, group: 'Transaction', keywords: ['close year', 'financial year end'], permissions: ['year.closing.run'], when: 'yearClosing' },
  { title: 'Budget', path: routes.budget, group: 'Transaction', permissions: ['budget.view'] },
  { title: 'Installments', path: routes.installment_list, group: 'Transaction', permissions: ['installment.create'] },

  { title: 'Delivery', path: routes.inv_delivery, group: 'Invoice', keywords: ['challan', 'deliver goods'], permissions: ['delivery.view'], when: 'deliveryStock' },

  { title: 'Branch Issue Report', path: routes.report_branch_transfer, group: 'Branch Transfer', permissions: ['branch.transfer.create'] },
  { title: 'Branch Receive Report', path: routes.report_branch_receive, group: 'Branch Transfer', permissions: ['branch.received.report.view'] },
  { title: 'Branch Stock', path: routes.report_branch_stock, group: 'Branch Transfer', permissions: ['branch.stock.view'] },
  { title: 'Material Issue', path: routes.material_issue, group: 'Branch Transfer', permissions: ['material.issue.create'] },
  { title: 'Issue List', path: routes.material_issue_list, group: 'Branch Transfer', permissions: ['asset.issue.view'] },
  { title: 'Materials Issue Product-wise Report', path: routes.material_issue_product_wise_report, group: 'Branch Transfer', keywords: ['material issue report', 'purchase issue ledger'], permissions: ['material.issue.create'] },
  { title: 'Materials Issue Summary Report', path: routes.material_issue_summary_report, group: 'Branch Transfer', keywords: ['material stock summary', 'issue summary'], permissions: ['material.issue.create'] },
  { title: 'Product Out', path: routes.product_out, group: 'Branch Transfer', keywords: ['damage', 'lost', 'write off', 'stock out'], permissions: ['product.out.create'] },
  { title: 'Product Out Register', path: routes.product_out_report, group: 'Branch Transfer', keywords: ['write-off register', 'damage list'], permissions: ['product.out.report.view'] },
  { title: 'Product Out Reasons', path: routes.product_out_reason, group: 'Branch Transfer', permissions: ['product.out.reason.manage'] },
  { title: 'Product In', path: routes.product_in, group: 'Branch Transfer', keywords: ['stock in', 'found', 'return in'], permissions: ['product.in.create'] },
  { title: 'Product In Register', path: routes.product_in_report, group: 'Branch Transfer', keywords: ['stock in register'], permissions: ['product.in.report.view'] },
  { title: 'Product In Reasons', path: routes.product_in_reason, group: 'Branch Transfer', permissions: ['product.in.reason.manage'] },

  { title: 'Cash & Bank Book', path: routes.report_cashbook_two_column, group: 'Reports', keywords: ['two column', 'cash bank book'], permissions: ['bankbook.view'] },
  { title: 'Daily Account Book', path: routes.report_daily_account_book, group: 'Reports', permissions: ['daily.accounts.book'] },
  { title: 'Voucher Register', path: routes.report_voucher_register, group: 'Reports', keywords: ['all vouchers', 'voucher list'], permissions: ['voucher.register'] },
  { title: 'Sales Referrer', path: routes.report_referrer, group: 'Reports', permissions: ['sales.referrer'] },
  { title: 'Ageing', path: routes.ageing_report, group: 'Reports', keywords: ['due age', 'receivable ageing'], permissions: ['ageing.report.view'] },
  { title: 'Audit Trail', path: routes.audit_trail, group: 'Reports', keywords: ['who changed', 'activity log'], permissions: ['audit.trail.view'] },
  { title: 'Cash & Bank Summary', path: routes.cash_bank_received_payment, group: 'Reports', permissions: ['cash.bank.summery'] },
  { title: 'Expense Report', path: routes.expense_report, group: 'Financial Report', permissions: ['expense.report'] },
  { title: 'Godown Stock', path: routes.report_godown_stock, group: 'Reports', permissions: ['godown.stock'] },
  { title: 'Purchase Return', path: routes.purchase_return_ledger, group: 'Reports', permissions: ['purchase.return.ledger'] },
  { title: 'Tiles Purchase', path: routes.report_tiles_purchase, group: 'Reports', permissions: ['tiles.purchase.report'] },
  { title: 'Sales Return', path: routes.sales_return_ledger, group: 'Reports', permissions: ['sales.return.ledger'] },
  { title: 'Delivery Report', path: routes.report_delivery, group: 'Reports', keywords: ['delivery list', 'challan report'], permissions: ['delivery.report.view'], when: 'deliveryStock' },
  { title: 'Customer Sales', path: routes.report_customer_sales, group: 'Reports', permissions: ['customer.sales.report'] },

  { title: 'Old ERP Record', path: routes.legacy_record, group: 'Old Software', permissions: ['legacy.record.view'] },
  { title: 'Old ERP Record (Old Version)', path: routes.legacy_old_record, group: 'Old Software', permissions: ['legacy.old.record.view'] },
  { title: 'Old ERP Account', path: routes.legacy_accounts, group: 'Old Software', permissions: ['legacy.accounts.view'] },

  { title: 'Product Tracking Settings', path: routes.product_tracking_settings, group: 'Product Tracking', permissions: ['product.tracking.settings.view'] },
  { title: 'Product Financial Statement', path: routes.product_financial_statement, group: 'Product Tracking', permissions: ['product.tracking.report.view'] },
  { title: 'Product Receivable & Payable', path: routes.product_tracking_summary, group: 'Product Tracking', permissions: ['product.tracking.summary.view'] },

  { title: 'Company Scheme Receivable', path: routes.company_scheme_receivable, group: 'Company Scheme', permissions: ['company.scheme.view'] },
  { title: 'Company Scheme Receipts', path: routes.company_scheme_receipts, group: 'Company Scheme', permissions: ['company.scheme.receipts.view'] },

  { title: 'Real Estate Location', path: routes.real_estate_area_list, group: 'Real Estate', permissions: ['real.estate.area.view'] },
  { title: 'Projects', path: routes.real_estate_project_list, group: 'Real Estate', permissions: ['real.estate.project.view'] },
  { title: 'Buildings', path: routes.real_estate_buildings_list, group: 'Real Estate', permissions: ['real.estate.building.view'] },
  { title: 'Floor List', path: routes.real_estate_floor_list, group: 'Real Estate', permissions: ['real.estate.floor.view'] },
  { title: 'Unit List', path: routes.real_estate_floor_unit_list, group: 'Real Estate', permissions: ['real.estate.unit.view'] },
  { title: 'Real Estate Charges', path: routes.real_estate_unit_types_list, group: 'Real Estate', permissions: ['real.estate.charge.view'] },
  { title: 'Layout', path: routes.real_estate_flat_layout, group: 'Real Estate', permissions: ['real.estate.layout.view'] },
  { title: 'Unit Sales', path: routes.real_estate_unit_sales, group: 'Real Estate', permissions: ['real.estate.unit.sale.view'] },
  { title: 'Sold Units', path: routes.real_estate_sold_units, group: 'Real Estate', permissions: ['real.estate.sold.unit.view'] },
  { title: 'Sales Summary', path: routes.report_sales_summary, group: 'Real Estate', permissions: ['real.estate.sales.summary'] },
  { title: 'Installment Create', path: routes.real_estate_installment_create, group: 'Real Estate', permissions: ['real.estate.installment.create'] },
  { title: 'Unit Handover', path: routes.real_estate_unit_handover, group: 'Real Estate', permissions: ['real.estate.unit.handover.view'] },
  { title: 'Fitting Templates', path: routes.real_estate_fittings, group: 'Real Estate', permissions: ['real.estate.fittings.view'] },
  { title: 'Unit Fittings', path: routes.real_estate_unit_fittings, group: 'Real Estate', permissions: ['real.estate.fittings.view'] },
  { title: 'Buyer Dues', path: routes.real_estate_buyer_dues, group: 'Real Estate', permissions: ['real.estate.sold.unit.view'] },
  { title: 'Project Cash Expense', path: routes.real_estate_project_expense, group: 'Real Estate', permissions: ['real.estate.project.expense.view'] },
  { title: 'Project Bank Expense', path: routes.real_estate_project_bank_expense, group: 'Real Estate', permissions: ['real.estate.project.expense.view'] },
  { title: 'Project Income', path: routes.real_estate_project_income, group: 'Real Estate', permissions: ['real.estate.project.income.view'] },
  { title: 'Project Purchase', path: routes.real_estate_project_purchase, group: 'Real Estate', permissions: ['real.estate.project.purchase.view'] },
  { title: 'Project Labour', path: routes.real_estate_project_labour, group: 'Real Estate', permissions: ['real.estate.project.labour.view'] },
  { title: 'Project Summary', path: routes.real_estate_project_summary_report, group: 'Real Estate', permissions: ['real.estate.project.summary.view'] },
  { title: 'Project Cost Report', path: routes.real_estate_project_cost_report, group: 'Real Estate', permissions: ['real.estate.project.cost.view'] },
  { title: 'Project Income Report', path: routes.real_estate_project_income_report, group: 'Real Estate', permissions: ['real.estate.project.income.report.view'] },

  { title: 'Assets', path: routes.asset_setup, group: 'Assets', keywords: ['fixed asset', 'depreciation', 'asset register'], permissions: ['asset.category.view', 'asset.register.view'] },
  // Filed under Assets with the sidebar entry it opens (2026-11-11). The old
  // words stay in `keywords`: people who knew it as a hotel screen will type them.
  { title: 'Asset & Inventory Purchase', path: routes.hotel_asset_purchase, group: 'Transaction', keywords: ['accounts transaction', 'inventory purchase', 'hotel asset purchase', 'buy furniture', 'asset purchase'], permissions: ['hotel.accounts.transaction.create'] },

  { title: 'Hotel Bookings', path: routes.hotel_bookings, group: 'Hotel', keywords: ['room booking', 'guest', 'check in', 'check out'], permissions: ['hotel.booking.view'] },
  { title: 'Settled Booking List', path: routes.hotel_settled_bookings, group: 'Hotel', keywords: ['settled', 'paid', 'closed bill', 'checked out'], permissions: ['hotel.booking.view'] },
  { title: 'Hotel Calendar', path: routes.hotel_calendar, group: 'Hotel', keywords: ['tape chart', 'room availability'], permissions: ['hotel.calendar.view'] },
  { title: 'Housekeeping', path: routes.hotel_housekeeping, group: 'Hotel', permissions: ['hotel.housekeeping.view'] },
  { title: 'Amenity Issue', path: routes.hotel_amenity_issue, group: 'Hotel', permissions: ['hotel.amenity.issue.view'] },
  { title: 'Hotel Payment Entry', path: routes.hotel_payment_entry, group: 'Transaction', permissions: ['payment.entry.create'], when: 'unifiedPayment' },
  { title: 'Hotel Received Entry', path: routes.hotel_received_entry, group: 'Transaction', permissions: ['received.entry.create'], when: 'unifiedReceived' },
  { title: 'Hotel Reports', path: routes.hotel_reports, group: 'Hotel', permissions: ['hotel.report.view'] },
  { title: 'Booking-wise Due', path: routes.hotel_booking_due, group: 'Hotel', keywords: ['hotel due', 'guest owes', 'outstanding'], permissions: ['hotel.booking.due.view'] },
  { title: 'Hotel Setup', path: routes.hotel_setup, group: 'Hotel', keywords: ['rooms', 'halls', 'floors', 'room types', 'shift'], permissions: ['hotel.building.view', 'hotel.floor.view', 'hotel.room.type.view', 'hotel.resource.view'] },

  { title: 'Product Statement', path: routes.product_statement, group: 'Products', permissions: ['product.statement.view'] },

  { title: 'Labour Category', path: routes.labour_category, group: 'Labour Items', permissions: ['labour.category.view'] },
  { title: 'Labour Item', path: routes.labour_item, group: 'Labour Items', permissions: ['labour.item.view'] },

  { title: 'Print Template Designer', path: routes.print_template_designer, group: 'Admin', permissions: ['print.template.view'] },
  { title: 'Software Information', path: routes.software_info, group: 'Admin', permissions: ['software.information'] },
  { title: 'Arrange Menu', path: routes.menu_arrangement, group: 'Admin', permissions: ['menu.arrangement'] },
  { title: 'Login History', path: routes.user_login_log, group: 'Admin', permissions: ['user.login.log'] },
  { title: 'Company User', path: routes.company_user_list, group: 'Admin', permissions: ['company.user'] },
  { title: 'Resellers', path: routes.reseller_admin, group: 'Admin', permissions: ['reseller.view'] },
  { title: 'Admin Notifications', path: routes.admin_notifications, group: 'Admin', permissions: ['admin.notifications.view'] },
  { title: 'In-App Messages', path: routes.admin_in_app_messages, group: 'Admin', permissions: ['admin.in.app.messages.view'] },
  { title: 'Business Types', path: routes.business_types, group: 'Admin', permissions: ['business.create'] },
  { title: 'Inventory Systems', path: routes.inventory_systems, group: 'Admin', permissions: ['inventory.systems.view'] },
  { title: 'Tutorial Videos', path: routes.tutorial_videos, group: 'Admin', permissions: ['tutorial.videos.manage'] },
  { title: 'Website Templates', path: routes.website_templates, group: 'Admin', permissions: ['website.templates.manage'], when: 'platformAdmin' },
  { title: 'App Versions', path: routes.app_versions, group: 'Admin', permissions: ['app.version.manage'], when: 'platformAdmin' },
  { title: 'Highlight Rules', path: routes.highlight_rules, group: 'Admin', permissions: ['highlight.rules'] },
  { title: 'Add Role', path: routes.add_role, group: 'Admin', permissions: ['roles.create'] },
  { title: 'Add Permission', path: routes.add_permission, group: 'Admin', permissions: ['permission.create'] },
  { title: 'Add Group Report', path: routes.group_report_setup, group: 'Admin', permissions: ['group.report.setup'] },
  { title: 'Approval Center', path: routes.approval_center, group: 'Admin', permissions: ['approval.center'] },
  { title: 'SMS Logs', path: routes.sms_send, group: 'Admin', permissions: ['sms.logs'] },
  { title: 'SMS Templates', path: routes.sms_template_list, group: 'Admin', permissions: ['sms.templates'] },

  { title: 'Attendance Audit History', path: routes.hrms_attendance_audit_history, group: 'HRM', permissions: ['hrm.attendance.audit.view'] },
  { title: 'Salary Mismatch', path: routes.hrm_mismatch_payment, group: 'HRM', permissions: ['hrm.mismatch.payment.view'] },

  // Forms and pages reached from inside another screen rather than the
  // sidebar -- the "+ Add" behind a list, the account pages behind the user
  // menu. Same rule: the page's own route guard. Pages that only work when
  // opened from a row (an edit, an update) are left out.
  { title: 'New Hotel Booking', path: routes.hotel_booking_new, group: 'Hotel', keywords: ['add booking', 'guest check in'], permissions: ['hotel.booking.view'] },
  { title: 'Hall Booking', path: routes.hotel_hall_bookings, group: 'Hotel', keywords: ['hall', 'community centre', 'shift'], permissions: ['hotel.booking.view'] },
  { title: 'New Amenity Issue', path: routes.hotel_amenity_issue_new, group: 'Hotel', permissions: ['hotel.amenity.issue.view'] },
  { title: 'Add Category', path: routes.category_create, group: 'Products', keywords: ['new category'], permissions: ['category.view'] },
  { title: 'Add Brand', path: routes.brand_create, group: 'Products', keywords: ['new brand'], permissions: ['brand.list'] },
  { title: 'Add Product Unit', path: routes.product_unit_create, group: 'Products', keywords: ['new unit'], permissions: ['product.unit'] },
  { title: 'Add Labour Category', path: routes.labour_category_create, group: 'Labour Items', permissions: ['labour.category.view'] },
  { title: 'Add Labour Item', path: routes.labour_item_create, group: 'Labour Items', permissions: ['labour.item.view'] },
  { title: 'Add CoA L3', path: routes.coal3_add, group: 'Chart of Accounts', keywords: ['new account group'], permissions: ['coa.l3.view'] },
  { title: 'Add CoA L4', path: routes.coal4_add, group: 'Chart of Accounts', keywords: ['new account', 'new ledger head'], permissions: ['coa.l4.view'] },
  { title: 'Add Branch', path: routes.branch_add, group: 'Admin', keywords: ['new branch'], permissions: ['branch.view'] },
  { title: 'Add User', path: routes.user_add, group: 'Admin', keywords: ['new user'], permissions: ['all.user.create', 'user.create', 'user.store'] },
  { title: 'Add Order', path: routes.order_add, group: 'Orders', keywords: ['new order'], permissions: ['order.view'] },
  { title: 'Received Entry (Check Register)', path: routes.unit_payment_entry, group: 'Admin', permissions: ['check.register.view'] },
  { title: 'Order Print Template Designer', path: routes.order_template_designer, group: 'Admin', permissions: ['print.template.view'] },
  { title: 'Approval Audit', path: routes.approval_center_audit, group: 'Admin', permissions: ['approval.center'] },
  { title: 'Add SMS Template', path: routes.sms_template_create, group: 'Admin', permissions: ['sms.templates'] },
  { title: 'Add Employee', path: routes.hrms_employee_add, group: 'HRM', keywords: ['new employee'], permissions: ['employee.view'] },
  { title: 'Add Designation Level', path: routes.hrms_designation_level_create, group: 'HRM', permissions: ['hrm.designation.level.view'] },
  { title: 'Add Designation', path: routes.hrms_designation_create, group: 'HRM', permissions: ['hrm.designation.view'] },
  { title: 'Absent Report', path: routes.hrms_absent_report, group: 'HRM', permissions: ['hrm.attendance.exception.view'] },
  { title: 'Late Report', path: routes.hrms_late_report, group: 'HRM', permissions: ['hrm.attendance.exception.view'] },
  { title: 'Early Out Report', path: routes.hrms_early_out_report, group: 'HRM', permissions: ['hrm.attendance.exception.view'] },
  { title: 'Add Real Estate Location', path: routes.real_estate_area_add, group: 'Real Estate', permissions: ['real.estate.area.view'] },
  { title: 'Project Activities', path: routes.real_estate_project_activities, group: 'Real Estate', permissions: ['real.estate.project.view'] },
  { title: 'Add Unit', path: routes.real_estate_add_floor_unit, group: 'Real Estate', permissions: ['real.estate.unit.view'] },
  { title: 'Add Charge', path: routes.real_estate_unit_types_create, group: 'Real Estate', permissions: ['real.estate.charge.view'] },
  { title: 'Switch Branch', path: routes.switch_branch, group: 'Account' },
  { title: 'Change Password', path: routes.change_password, group: 'Account' },
  { title: 'My Devices', path: routes.my_devices, group: 'Account' },
  { title: 'My Tasks', path: routes.my_tasks, group: 'Account', keywords: ['todo'] },
  { title: 'My Subscription', path: routes.my_subscription, group: 'Account', keywords: ['plan', 'package'] },
  { title: 'Billing History', path: routes.subscription_billing_history, group: 'Account', keywords: ['payment', 'invoice'] },
  { title: 'Pricing', path: routes.subscription_pricing, group: 'Account', keywords: ['upgrade', 'plans'] },
];

export default globalSearchItems;
