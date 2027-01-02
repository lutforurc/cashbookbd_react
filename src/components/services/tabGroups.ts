import routes from './appRoutes';
import type { RouteTab } from '../utils/others/RouteTabs';

// Menus whose screens show as tabs on one page. Each tab is its own route, so
// bookmarks, Global Search, help and tutorial links keep working.

// ---- HRM
export const ATTENDANCE_REPORT_TABS: RouteTab[] = [
  { label: 'Daily', path: routes.hrms_attendance_report, permission: 'hrm.attendance.report.view' },
  { label: 'Monthly', path: routes.hrms_attendance_monthly_report, permission: 'hrm.attendance.monthly.view' },
  { label: 'Overtime', path: routes.hrms_overtime_report, permission: 'hrm.overtime.report.view' },
  { label: 'Employee', path: routes.hrms_employee_attendance_report, permission: 'hrm.attendance.employee.view' },
  { label: 'Branch', path: routes.hrms_branch_attendance_summary, permission: 'hrm.attendance.branch.summary.view' },
  {
    label: 'Alerts',
    path: routes.hrms_attendance_exception_reports,
    permission: 'hrm.attendance.exception.view',
    also: [routes.hrms_absent_report, routes.hrms_late_report, routes.hrms_early_out_report],
  },
  { label: 'Holiday Calendar', path: routes.hrms_holiday_calendar_report, permission: 'hrm.holiday.calendar.view' },
  { label: 'General Duty', path: routes.hrms_general_duty_balance, permission: 'hrm.attendance.view' },
];

export const ATTENDANCE_TABS: RouteTab[] = [
  { label: 'Attendance Entry', path: routes.hrms_attendance_entry, permission: 'hrm.attendance.view' },
  { label: 'Attendance Register', path: routes.hrms_attendance_entries, permission: 'hrm.attendance.view' },
  { label: 'Leave Applications', path: routes.hrms_leave_applications, permission: 'hrm.leave.view' },
  { label: 'Leave Balance', path: routes.hrms_leave_balance, permission: 'hrm.leave.view' },
  { label: 'Unmatched Punches', path: routes.hrms_attendance_unmatched, permission: 'hrm.attendance.view' },
];

export const ATTENDANCE_SETTINGS_TABS: RouteTab[] = [
  { label: 'Attendance Setup', path: routes.hrms_attendance_setup, permission: 'hrm.attendance.setup.view' },
  { label: 'Attendance Devices', path: routes.hrms_attendance_devices, permission: 'hrm.attendance.device.manage' },
  { label: 'Audit History', path: routes.hrms_attendance_audit_history, permission: 'hrm.attendance.audit.view' },
];

export const SALARY_SETUP_TABS: RouteTab[] = [
  { label: 'Salary Components', path: routes.hrms_salary_component_list, permission: 'salary.component.manage', forms: true },
  { label: 'Salary Structures', path: routes.hrms_salary_structure_list, permission: 'salary.structure.manage', forms: true },
];

// Bonus Reports has no `forms`: /hrms/festival-bonus/generate belongs to Generate.
export const SALARY_REPORT_TABS: RouteTab[] = [
  { label: 'Salary Reports', path: routes.hrms_salary_sheet_list, permission: 'salary.sheet.view', forms: true },
  { label: 'Bonus Reports', path: routes.hrms_festival_bonus_list, permission: 'festival.bonus.view' },
  { label: 'Department Salary Cost', path: routes.hrms_salary_department_cost, permission: 'salary.sheet.view' },
  { label: 'Daily Cost vs Production', path: routes.hrms_daily_cost_vs_production, permission: 'salary.sheet.view' },
  { label: 'Monthly Wage Sheet', path: routes.hrms_salary_wage_sheet, permission: 'salary.sheet.view' },
  { label: 'Salary Mismatch', path: routes.hrm_mismatch_payment, permission: 'hrm.mismatch.payment.view' },
];

export const SALARY_GENERATE_TABS: RouteTab[] = [
  { label: 'Salary Generate', path: routes.hrms_salary_generate, permission: 'salary.generate' },
  { label: 'Bonus Generate', path: routes.hrms_festival_bonus_generate, permission: 'festival.bonus.generate', also: [routes.hrms_festival_bonus_update] },
];

export const LOAN_TABS: RouteTab[] = [
  { label: 'Loan Balance', path: routes.employee_loan_balance, permission: 'employee.loan.balance.view' },
  { label: 'Loan Ledger', path: routes.employee_loan_ledger, permission: 'employee.loan.ledger.view' },
];

export const DESIGNATION_TABS: RouteTab[] = [
  { label: 'Designations', path: routes.hrms_designation_list, permission: 'hrm.designation.view', forms: true },
  { label: 'Designation Levels', path: routes.hrms_designation_level_list, permission: 'hrm.designation.level.view', forms: true },
  { label: 'Departments', path: routes.hrms_department_list, permission: 'hrm.department.view', forms: true },
  { label: 'Grades', path: routes.hrms_grade_list, permission: 'hrm.grade.view', forms: true },
];

// ---- Admin
// Approval Center's audit page lives under its path (forms) and stays full-page.
export const DAILY_CONTROL_TABS: RouteTab[] = [
  { label: 'Day Close', path: routes.day_close, permission: 'dayclose.create' },
  { label: 'Approval Center', path: routes.approval_center, permission: 'approval.center', forms: true },
  { label: 'Voucher Approval', path: routes.admin_voucher_approval, permission: 'voucher.approval' },
  { label: 'Approval Remove', path: routes.admin_remove_approval, permission: 'remove.approval' },
  { label: 'Change Voucher Type', path: routes.admin_change_voucher_type, permission: 'change.vourcher.type' },
];

export const ORDER_TABS: RouteTab[] = [
  { label: 'Orders', path: routes.order_list, permission: 'order.view' },
  { label: 'Order With Transaction', path: routes.order_with_transaction, permission: 'order.transaction.view' },
  { label: 'Average Price', path: routes.order_avg_price, permission: 'order.avg.price' },
  // What is still owed on an order, and every delivery made against one. Both
  // read endpoints that already exist: the list's own `items[]`, and the
  // order's transaction endpoint. No new permission -- they are two views of
  // what `order.view` and `order.transaction.view` already open.
  { label: 'Pending Deliveries', path: routes.order_undelivery, permission: 'order.view' },
  { label: 'Delivery History', path: routes.order_delivery_history, permission: 'order.transaction.view' },
];

export const UPLOAD_TABS: RouteTab[] = [
  { label: 'Voucher Upload', path: routes.image_upload, permission: 'voucher.photo.upload' },
  { label: 'Bulk Upload', path: routes.bulk_upload, permission: 'bulk.photo.upload' },
];

// Paper Layout's paper switcher moves to the order-layout route; the tab stays lit there.
export const COMPANY_BRANCH_TABS: RouteTab[] = [
  { label: 'Company Settings', path: routes.company_list, permission: 'company.view' },
  { label: 'Branch Settings', path: routes.branch_list, permission: 'branch.view' },
  { label: 'Paper Layout', path: routes.print_template_designer, permission: 'print.template.view', also: [routes.order_template_designer] },
  { label: 'Software Information', path: routes.software_info, permission: 'software.information' },
];

// Company User, Online Users and Login History: Super Admin and Administrator
// only (owner, 29 Dec 2026), whatever permissions another role was given.
export const USER_TABS: RouteTab[] = [
  { label: 'User List', path: routes.user_list, permission: 'all.user.view' },
  { label: 'Company User', path: routes.company_user_list, permission: 'company.user', adminOnly: true },
  { label: 'Online Users', path: routes.online_users, permission: 'online.users', adminOnly: true },
  { label: 'Login History', path: routes.user_login_log, permission: 'user.login.log', adminOnly: true },
];

export const ROLE_TABS: RouteTab[] = [
  { label: 'Roles', path: routes.roles, permission: 'roles.view' },
  { label: 'Add Roles', path: routes.add_role, permission: 'roles.create' },
  { label: 'Add Permission', path: routes.add_permission, permission: 'permission.create' },
];

export const ADMIN_SETTINGS_TABS: RouteTab[] = [
  { label: 'Add Group Report', path: routes.group_report_setup, permission: 'group.report.setup' },
  { label: 'Highlight Rules', path: routes.highlight_rules, permission: 'highlight.rules' },
  { label: 'Arrange Menu', path: routes.menu_arrangement, permission: 'menu.arrangement' },
];

// Website Templates: the platform admin only, whatever the permission says -- its API sits
// behind platform.admin, so a tenant holding the permission would only be refused.
export const PLATFORM_TABS: RouteTab[] = [
  { label: 'Resellers', path: routes.reseller_admin, permission: 'reseller.view' },
  { label: 'Admin Notifications', path: routes.admin_notifications, permission: 'admin.notifications.view' },
  { label: 'Problem Reports', path: routes.admin_problem_reports, permission: 'admin.notifications.view' },
  { label: 'In-App Messages', path: routes.admin_in_app_messages, permission: 'admin.in.app.messages.view', forms: true },
  { label: 'Business Types', path: routes.business_types, permission: 'business.create' },
  { label: 'Inventory Systems', path: routes.inventory_systems, permission: 'inventory.systems.view' },
  { label: 'Tutorial Videos', path: routes.tutorial_videos, permission: 'tutorial.videos.manage' },
  { label: 'Website Templates', path: routes.website_templates, permission: 'website.templates.manage', forms: true, platformOnly: true },
  { label: 'App Versions', path: routes.app_versions, permission: 'app.version.manage', platformOnly: true },
];

export const SMS_TABS: RouteTab[] = [
  { label: 'SMS Logs', path: routes.sms_send, permission: 'sms.logs' },
  { label: 'SMS Templates', path: routes.sms_template_list, permission: 'sms.templates', forms: true },
];

// ---- Products
export const PRODUCT_TABS: RouteTab[] = [
  { label: 'Product List', path: routes.product_list, permission: 'products.view' },
  { label: 'Product Statement', path: routes.product_statement, permission: 'product.statement.view' },
  { label: 'Opening Import', path: routes.product_opening_import, permission: 'product.opening.edit' },
];

export const CLASSIFICATION_TABS: RouteTab[] = [
  { label: 'Category', path: routes.category_list, permission: 'category.view' },
  { label: 'Brand', path: routes.brand_list, permission: 'brand.list' },
  { label: 'Product Group', path: routes.product_group_list, permission: 'product_group.view' },
  { label: 'Pack Size', path: routes.pack_size_list, permission: 'package.size.view' },
  { label: 'Product Unit', path: routes.product_unit_list, permission: 'product.unit' },
];

export const STOCK_ALERT_TABS: RouteTab[] = [
  { label: 'Low Stock', path: routes.product_low_stock, permission: 'low.stock' },
  { label: 'Negative Stock', path: routes.product_negative_stock, permission: 'negative.stock' },
  { label: 'Slow Moving', path: routes.product_slow_moving, permission: 'slow.moving' },
  { label: 'Warehouse Difference', path: routes.product_warehouse_difference, permission: 'warehouse.difference' },
];

// ---- VR Settings
export const VR_CORRECTION_TABS: RouteTab[] = [
  { label: 'Voucher Date Change', path: routes.admin_change_date, permission: 'voucher.date.change' },
  { label: 'Voucher Delete', path: routes.voucher_delete, permission: 'voucher.delete' },
  { label: 'Installment Delete', path: routes.installment_delete, permission: 'installment.delete' },
  { label: 'Recycle Bin', path: routes.recyclebin, permission: 'voucher.recycle' },
];

export const VR_AUDIT_TABS: RouteTab[] = [
  { label: 'History', path: routes.voucher_history, permission: 'voucher.history' },
  { label: 'Log Changes', path: routes.voucher_activity, permission: 'log.changes' },
  { label: 'Report Mismatch', path: routes.report_mismatch, permission: 'mitmatch.report' },
  { label: 'Audit Trail', path: routes.audit_trail, permission: 'audit.trail.view' },
  { label: 'Mismatch', path: routes.mitch_match, permission: 'mitch.match' },
];

// ---- Customer & Supplier
export const PARTY_TABS: RouteTab[] = [
  { label: 'Customers', path: routes.supplier_customer_list, permission: 'cs.view' },
  { label: 'Opening Import', path: routes.customer_opening_import, permission: 'party.opening.edit' },
  { label: 'Area Information', path: routes.area_information, permission: 'cs.view' },
  { label: 'Area-wise Balance', path: routes.area_balance, permission: 'cs.view' },
  { label: 'Somity-wise Collection', path: routes.area_collection, permission: 'cs.view' },
  { label: 'Collection Date', path: routes.area_collection_date, permission: 'cs.view' },
];

export const COA_TABS: RouteTab[] = [
  { label: 'Chart of Accounts', path: routes.chart_of_accounts, permission: 'coa.l4.view' },
  { label: 'CoA L1', path: routes.coal1_list, permission: 'coa.l1.view' },
  { label: 'CoA L2', path: routes.coal2_list, permission: 'coa.l2.view' },
  { label: 'CoA L3', path: routes.coal3_list, permission: 'coa.l3.view' },
  { label: 'Accounts Head List', path: routes.coal4_list, permission: 'coa.l4.view' },
  { label: 'Bank Opening', path: routes.account_opening_balance, permission: 'bank.opening.view' },
];

// ---- Hotel. `forms` so New Booking, check-in and the bill keep the menu lit.
export const HOTEL_BOOKING_TABS: RouteTab[] = [
  { label: 'Bookings', path: routes.hotel_bookings, permission: 'hotel.booking.view', forms: true },
  { label: 'Settled Booking List', path: routes.hotel_settled_bookings, permission: 'hotel.booking.view' },
];

// ---- Reports (each tab keeps the permission its sidebar entry checked)
export const REPORT_CASH_BANK_TABS: RouteTab[] = [
  { label: 'Cash Book', path: routes.report_cashbook, permission: 'cashbook.view' },
  { label: 'Cash & Bank Book', path: routes.report_cashbook_two_column, permission: 'bankbook.view' },
  { label: 'Daily Account Book', path: routes.report_daily_account_book, permission: 'daily.accounts.book' },
  { label: 'Bank Book', path: routes.report_bankbook, permission: 'bank.book' },
  { label: 'Cash & Bank Summary', path: routes.cash_bank_received_payment, permission: 'cash.bank.summery' },
  { label: 'Bank Information', path: routes.bank_information, permission: 'bank.information' },
  { label: 'Datewise Cash Total', path: routes.report_date_wise_total, permission: 'date.wise.total' },
  { label: 'Voucher Register', path: routes.report_voucher_register, permission: 'voucher.register' },
];

export const REPORT_LEDGER_TABS: RouteTab[] = [
  { label: 'Ledger', path: routes.report_ledger, permission: 'ledger.customer' },
  { label: 'Ledger Details', path: routes.customer_supplier_statement, permission: 'ledger.details' },
  { label: 'Labour Ledger', path: routes.report_labour_ledger, permission: 'ledger.labour' },
  { label: 'Due List', path: routes.report_due_list, permission: 'due.list' },
  { label: 'Ageing', path: routes.ageing_report, permission: 'ageing.report.view' },
  { label: 'Group Report', path: routes.group_report, permission: 'group.report' },
];

export const REPORT_SALES_TABS: RouteTab[] = [
  { label: 'Purchase Ledger', path: routes.purchase_ledger, permission: 'purchase.ledger' },
  { label: 'Tiles Purchase', path: routes.report_tiles_purchase, permission: 'tiles.purchase.report' },
  { label: 'Sales Ledger', path: routes.sales_ledger, permission: 'sales.ledger' },
  { label: 'Purchase Return', path: routes.purchase_return_ledger, permission: 'purchase.return.ledger' },
  { label: 'Sales Return', path: routes.sales_return_ledger, permission: 'sales.return.ledger' },
  { label: 'Customer Sales', path: routes.report_customer_sales, permission: 'customer.sales.report' },
  { label: 'Delivery Report', path: routes.report_delivery, permission: 'delivery.report.view', deliveryStock: true },
  { label: 'Referer', path: routes.report_referrer, permission: 'sales.referrer' },
];

export const REPORT_STOCK_TABS: RouteTab[] = [
  { label: 'Product Stock', path: routes.report_product_stock, permission: 'product.stock.view' },
  { label: 'Stock Details', path: routes.somity_stock_details, permission: 'product.stock.details' },
  { label: 'Godown Stock', path: routes.report_godown_stock, permission: 'godown.stock' },
  { label: 'IMEI Stock', path: routes.report_imei_stock, permission: 'imei.stock' },
  { label: 'Product In Out', path: routes.product_ledger_data, permission: 'product.in.out' },
  { label: 'Date-wise In/Out', path: routes.report_date_wise_in_out, permission: 'product.in.out.datewise' },
  { label: 'Cat-wise In/Out', path: routes.cat_wise_in_out, permission: 'product.in.out.catwise' },
];

// The two installment reports exist only on business type 4 (real estate) branches.
export const REPORT_INSTALLMENT_TABS: RouteTab[] = [
  { label: 'Due Installments', path: routes.due_installment_list, permission: 'installment.due.view', businessType: 4 },
  { label: 'Employee Installments', path: routes.employee_wise_installment, permission: 'installment.employee.view', businessType: 4 },
  { label: 'Collection Sheet', path: routes.somity_collection_sheet, permission: 'collection.sheet' },
  { label: 'Connected Member', path: routes.connected_member, permission: 'connected.member.view' },
  { label: 'Monthly Report', path: routes.somity_monthly_report, permission: 'monthly.report' },
  // Blade's "Employwise Coll." (emp-wise-aday); Blade gates it on nothing, so it rides on Monthly Report's key.
  { label: 'Employwise Coll.', path: routes.somity_employee_collection, permission: 'monthly.report' },
];

// ---- Financial Statement
// Four groups, in the order the owner reads them: the profit reports, the dated
// statements, the trial balances, then the period-end accounts. Each statement
// keeps its own route and its own permission, so a role holding one of them
// opens that one tab and no more; a group with no permitted tab is not offered.
//
// ⚠️ `trial_balance_level4` and `trial_balance` are two names for ONE screen:
// both routes render TrialBalanceLevel4 under separate keys, so a role may hold
// either without the other. They stay two tabs for that reason.
export const FIN_PROFIT_TABS: RouteTab[] = [
  { label: 'Product Profit Loss', path: routes.product_profit_loss, permission: 'productwise.profit' },
  { label: 'Product Profit Summary', path: routes.product_profit_summary, permission: 'productwise.profit.summary' },
  { label: 'Invoice Wise Profit', path: routes.invoice_wise_profit, permission: 'invoice.wise.profit' },
];

export const FIN_PERIODIC_TABS: RouteTab[] = [
  { label: 'Profit Loss (Date Wise)', path: routes.profit_loss_date_wise, permission: 'profit.loss.date.wise' },
  { label: 'Monthly Statement', path: routes.monthly_statement, permission: 'monthly.statement' },
  { label: 'Expense Report', path: routes.expense_report, permission: 'expense.report' },
];

export const FIN_TRIAL_BALANCE_TABS: RouteTab[] = [
  { label: 'Trial Balance Details', path: routes.trial_balance_level4, permission: 'trial.balance.l4' },
  { label: 'Trial Balance Group', path: routes.trial_balance_level3, permission: 'trial.balance.l3' },
  { label: 'Trial Balance', path: routes.trial_balance, permission: 'trial.balance' },
];

export const FIN_FINAL_ACCOUNTS_TABS: RouteTab[] = [
  { label: 'Profit Loss', path: routes.profit_loss, permission: 'profit.loss' },
  { label: 'Balance Sheet', path: routes.balance_sheet, permission: 'balancesheet.view' },
  { label: 'Business Summary', path: routes.business_summary, permission: 'business.summary' },
  { label: 'Cash Flow Statement', path: routes.cash_flow_statement, permission: 'cash.flow.statement' },
  { label: 'General Ledger', path: routes.general_ledger, permission: 'general.ledger' },
];

// ---- Real Estate
// Four groups: the setup lists, the selling side, the project's day-to-day
// entries, then the project reports. Add/edit forms stay full-page.
export const RE_SETUP_TABS: RouteTab[] = [
  { label: 'Location', path: routes.real_estate_area_list, permission: 'real.estate.area.view' },
  { label: 'Projects', path: routes.real_estate_project_list, permission: 'real.estate.project.view' },
  { label: 'Buildings', path: routes.real_estate_buildings_list, permission: 'real.estate.building.view' },
  { label: 'Floors', path: routes.real_estate_floor_list, permission: 'real.estate.floor.view' },
  { label: 'Units', path: routes.real_estate_floor_unit_list, permission: 'real.estate.unit.view' },
  { label: 'Charges', path: routes.real_estate_unit_types_list, permission: 'real.estate.charge.view' },
  { label: 'Layout', path: routes.real_estate_flat_layout, permission: 'real.estate.layout.view' },
  { label: 'Fitting Templates', path: routes.real_estate_fittings, permission: 'real.estate.fittings.view' },
];

export const RE_SALES_TABS: RouteTab[] = [
  { label: 'Unit Sales', path: routes.real_estate_unit_sales, permission: 'real.estate.unit.sale.view' },
  { label: 'Sold Units', path: routes.real_estate_sold_units, permission: 'real.estate.sold.unit.view' },
  { label: 'Buyer Dues', path: routes.real_estate_buyer_dues, permission: 'real.estate.sold.unit.view' },
  { label: 'Installment Create', path: routes.real_estate_installment_create, permission: 'real.estate.installment.create' },
  { label: 'Check Register', path: routes.unit_payment_list, permission: 'check.register.view' },
  { label: 'Sales Summary', path: routes.report_sales_summary, permission: 'real.estate.sales.summary' },
  { label: 'Unit Handover', path: routes.real_estate_unit_handover, permission: 'real.estate.unit.handover.view' },
  { label: 'Unit Fittings', path: routes.real_estate_unit_fittings, permission: 'real.estate.fittings.view' },
];

export const RE_PROJECT_ENTRY_TABS: RouteTab[] = [
  { label: 'Cash Expense', path: routes.real_estate_project_expense, permission: 'real.estate.project.expense.view' },
  { label: 'Bank Expense', path: routes.real_estate_project_bank_expense, permission: 'real.estate.project.expense.view' },
  { label: 'Project Income', path: routes.real_estate_project_income, permission: 'real.estate.project.income.view' },
  { label: 'Project Purchase', path: routes.real_estate_project_purchase, permission: 'real.estate.project.purchase.view' },
  { label: 'Project Labour', path: routes.real_estate_project_labour, permission: 'real.estate.project.labour.view' },
];

export const RE_PROJECT_REPORT_TABS: RouteTab[] = [
  { label: 'Project Summary', path: routes.real_estate_project_summary_report, permission: 'real.estate.project.summary.view' },
  { label: 'Project Cost', path: routes.real_estate_project_cost_report, permission: 'real.estate.project.cost.view' },
  { label: 'Project Income Report', path: routes.real_estate_project_income_report, permission: 'real.estate.project.income.report.view' },
];

// ---- Branch Transfer
// Four groups: the challans, their reports, stock going out, stock coming in.
export const BT_TRANSFER_TABS: RouteTab[] = [
  { label: 'Branch Issue', path: routes.branch_transfer, permission: 'branch.issue.create' },
  { label: 'Branch Receive', path: routes.branch_received, permission: 'branch.received.create' },
  { label: 'Transfer List', path: routes.report_branch_transfer_list, permission: 'branch.issue.list.view' },
  { label: 'Receive List', path: routes.report_branch_receive_list, permission: 'branch.received.list.view' },
];

export const BT_REPORT_TABS: RouteTab[] = [
  { label: 'Issue Report', path: routes.report_branch_transfer, permission: 'branch.transfer.create' },
  { label: 'Receive Report', path: routes.report_branch_receive, permission: 'branch.received.report.view' },
  { label: 'Branch Stock', path: routes.report_branch_stock, permission: 'branch.stock.view' },
];

export const BT_PRODUCT_OUT_TABS: RouteTab[] = [
  { label: 'Material Issue', path: routes.material_issue, permission: 'material.issue.create' },
  // The issued-challans table, on its own: it sits under the Material Issue
  // form as well, but a reader checking what has gone out should not have to
  // pass a form first. It answers to the list endpoint's own permission.
  { label: 'Issue List', path: routes.material_issue_list, permission: 'asset.issue.view' },
  { label: 'Product-wise Report', path: routes.material_issue_product_wise_report, permission: 'material.issue.create' },
  { label: 'Summary Report', path: routes.material_issue_summary_report, permission: 'material.issue.create' },
  { label: 'Product Out', path: routes.product_out, permission: 'product.out.create' },
  { label: 'Write-off Register', path: routes.product_out_report, permission: 'product.out.report.view' },
  { label: 'Out Reasons', path: routes.product_out_reason, permission: 'product.out.reason.manage' },
];

export const BT_PRODUCT_IN_TABS: RouteTab[] = [
  { label: 'Product In', path: routes.product_in, permission: 'product.in.create' },
  { label: 'Stock In Register', path: routes.product_in_report, permission: 'product.in.report.view' },
  { label: 'In Reasons', path: routes.product_in_reason, permission: 'product.in.reason.manage' },
];

// ---- Quotation: the three reports as tabs; the sidebar also lists each one.
export const QUOTATION_REPORT_TABS: RouteTab[] = [
  { label: 'Quotation Register', path: routes.quotation_report_register, permission: 'quotation.report' },
  { label: 'Conversion Summary', path: routes.quotation_report_conversion, permission: 'quotation.report' },
  { label: 'Expiring Soon', path: routes.quotation_report_expiring, permission: 'quotation.report' },
];

// ---- LPG Business: Setup, Transactions and Reports, each one sidebar entry (owner, 6 Dec 2026).
export const LPG_SETUP_TABS: RouteTab[] = [
  { label: 'Cylinders', path: routes.lpg_cylinders, permission: 'lpg.setup' },
  { label: 'Exchange Settings', path: routes.lpg_exchange_settings, permission: 'lpg.setup' },
  { label: 'Opening Stock', path: routes.lpg_opening_stock, permission: 'lpg.setup' },
  { label: 'Owed Opening', path: routes.lpg_owed_opening, permission: 'lpg.adjust' },
];

// `forms`: each form's edit page (/lpg/sale/12) and the voucher view light their tab.
export const LPG_TRX_TABS: RouteTab[] = [
  { label: 'LPG Sale', path: routes.lpg_sale, permission: 'lpg.sale', forms: true },
  { label: 'Refill Purchase', path: routes.lpg_purchase, permission: 'lpg.purchase', forms: true },
  { label: 'Empty Received', path: routes.lpg_empty_received, permission: 'lpg.adjust', forms: true },
  { label: 'Empty Returned', path: routes.lpg_empty_returned, permission: 'lpg.adjust', forms: true },
  { label: 'Damaged', path: routes.lpg_damaged, permission: 'lpg.adjust', forms: true },
  { label: 'Brand Swap', path: routes.lpg_swap, permission: 'lpg.adjust', forms: true },
  { label: 'Voucher List', path: routes.lpg_vouchers, permission: 'lpg.view', forms: true },
];

export const LPG_REPORT_TABS: RouteTab[] = [
  { label: 'Cylinder Stock', path: routes.lpg_report_stock, permission: 'lpg.report' },
  { label: 'Other-Brand Empties', path: routes.lpg_report_other_brand_empties, permission: 'lpg.report' },
  { label: 'Customer Owed', path: routes.lpg_report_customer_owed, permission: 'lpg.report' },
  { label: 'Company Owed', path: routes.lpg_report_company_owed, permission: 'lpg.report' },
  { label: 'Daily LPG Sales', path: routes.lpg_report_daily_sales, permission: 'lpg.report' },
  { label: 'Cylinder Ledger', path: routes.lpg_report_cylinder_ledger, permission: 'lpg.report' },
];

// ---- Production
export const PRODUCTION_TRX_TABS: RouteTab[] = [
  { label: 'Production Entry', path: routes.production_entry, permission: 'production.create' },
  { label: 'Sales', path: routes.production_sales, permission: 'production.create' },
  { label: 'Purchase', path: routes.production_purchase, permission: 'production.create' },
  { label: 'Sales Return', path: routes.production_sales_return, permission: 'production.sales.return.create' },
];

export const PRODUCTION_SETUP_TABS: RouteTab[] = [
  { label: 'Recipe', path: routes.production_recipe, permission: 'production.view' },
  { label: 'Scheme', path: routes.production_scheme, permission: 'production.create' },
];

export const PRODUCTION_REPORT_TABS: RouteTab[] = [
  { label: 'Register', path: routes.production_register, permission: 'production.report.view' },
  { label: 'Free Goods', path: routes.production_free_goods, permission: 'production.report.view' },
  { label: 'Near Expiry', path: routes.production_expiry, permission: 'production.report.view' },
];
