import routes from '../services/appRoutes';

/**
 * Which screens belong to which sidebar group.
 *
 * The groups used to answer "am I the open one?" from a hand-written list of
 * paths inside the sidebar -- two lists per group, in fact, one for the
 * highlight and one for the arrow, and they had drifted apart. A screen missing
 * from a list simply lost the mark: clicking Bank Book took the blue bar off
 * Reports, because Bank Book was in the menu but not in the list.
 *
 * This is that answer in one place, and it was read from the sidebar itself, so
 * it starts out matching what the menu actually links to. A screen added to a
 * group belongs here too -- one line, next to the link.
 */
export const MENU_ROUTES: Record<string, string[]> = {
  'dashboard': [
    '/dashboard',
    routes.delivery_dashboard,
    routes.lpg_dashboard,
    routes.import_dashboard,
    routes.reseller_dashboard,
    routes.business_insights,
  ],
  'transaction': [
    routes.cash_receive,
    routes.due_collection,
    '/accounts/cash/payment',
    '/accounts/bank/receive',
    '/accounts/bank/payment',
    routes.bank_reconciliation,
    routes.cheque_register,
    // Moved here from the Hotel menu, so the Transaction menu stays open and
    // marked while one of these is on screen.
    routes.hotel_received_entry,
    routes.hotel_payment_entry,
    routes.hotel_asset_purchase,
    routes.year_closing,
    routes.budget,
    routes.installment_list,
    routes.employee_loan,
    routes.purchase_advance,
    '/accounts/journal',
    routes.inter_branch,
  ],
  'invoice': [
    '/invoice/purchase',
    routes.inv_purchase_import,
    '/invoice/sales',
    routes.inv_sales_import,
    routes.inv_purchase_return,
    routes.inv_sales_return,
    '/invoice/labour-invoice',
    routes.inv_trading_combined,
    routes.inv_tiles_combined,
    routes.inv_delivery,
  ],
  'branch-transfer': [
    routes.branch_transfer,
    routes.branch_received,
    routes.report_branch_transfer_list,
    routes.report_branch_receive_list,
    routes.report_branch_transfer,
    routes.report_branch_receive,
    routes.report_branch_stock,
    routes.material_issue,
    routes.material_issue_list,
    routes.product_out,
    routes.product_out_reason,
    routes.product_out_report,
    routes.product_in,
    routes.product_in_reason,
    routes.product_in_report,
  ],
  'reports': [
    '/reports/cashbook',
    routes.report_cashbook_two_column,
    routes.report_daily_account_book,
    routes.report_bankbook,
    routes.ageing_report,
    routes.audit_trail,
    routes.cash_bank_received_payment,
    routes.bank_information,
    routes.connected_member,
    '/reports/due-installments',
    '/reports/employee-installment',
    '/reports/ledger',
    routes.customer_supplier_statement,
    routes.product_ledger_data,
    routes.report_date_wise_in_out,
    '/reports/labour/ledger',
    '/reports/due-list',
    routes.somity_collection_sheet,
    routes.somity_monthly_report,
    routes.somity_employee_collection,
    '/reports/date-wise-total-data',
    '/reports/product/stock',
    routes.somity_stock_details,
    routes.report_imei_stock,
    routes.report_godown_stock,
    '/reports/cat-wise/in-out',
    '/reports/purchase-ledger',
    '/reports/sales-ledger',
    '/reports/purchase-return-ledger',
    '/reports/sales-return-ledger',
    '/reports/group-report',
    '/reports/mitch-match',
    // Listed under Reports in the sidebar, so opening it has to light Reports.
    routes.report_delivery,
    // Reached from a list on one of the screens above rather than from the menu
    // itself; the old hand-written condition knew about it and this keeps that.
    '/reports/closing-stock',
  ],
  // The statements that used to close the Reports menu. Listed here so opening
  // one lights Financial Statement rather than Reports -- each path belongs to
  // exactly one group.
  'financial_statement': [
    routes.product_profit_loss,
    routes.product_profit_summary,
    routes.invoice_wise_profit,
    routes.profit_loss_date_wise,
    routes.monthly_statement,
    routes.trial_balance_level4,
    routes.trial_balance_level3,
    routes.trial_balance,
    routes.expense_report,
    routes.profit_loss,
    routes.balance_sheet,
    routes.business_summary,
    routes.cash_flow_statement,
    routes.general_ledger,
  ],
  // Old Software. The archive of the ERP the client migrated off -- kept apart
  // from Reports because it is a different system's records, not this one's.
  'legacy': [
    routes.legacy_record,
    routes.legacy_old_record,
    routes.legacy_accounts,
  ],
  // One screen, not a group -- listed so Branch Settings -> Modules can close it.
  'reseller': [
    routes.reseller_dashboard,
  ],
  // One screen, listed so Branch Settings -> Modules can close it.
  'insights': [
    routes.business_insights,
  ],
  'product_tracking': [
    routes.product_tracking_settings,
    routes.product_financial_statement,
    routes.product_tracking_summary,
  ],
  'company_scheme': [
    routes.company_scheme_receivable,
    routes.company_scheme_receipts,
  ],
  // One prefix: list, new, edit, view, settings, reports and the paper layout.
  'quotation': [
    '/quotation',
  ],
  // One prefix: setup, forms, lists and reports.
  'lpg': [
    '/lpg',
  ],
  // One prefix: list, new, edit, invite and report.
  'halkhata': [
    '/halkhata',
  ],
  'zakat': [
    '/zakat',
  ],
  'requisition': [
    routes.requisition,
    routes.requisition_create,
    routes.requisition_comparison,
  ],
  'production': [
    routes.production_entry,
    routes.production_sales,
    routes.production_purchase,
    routes.production_sales_return,
    routes.production_scheme,
    routes.production_recipe,
    routes.production_register,
    routes.production_free_goods,
    routes.production_expiry,
    // Reached from a row on the register rather than from the menu itself, but
    // listed so the Production menu stays open and marked while it is on screen.
    '/production/costing',
  ],
  'import': [
    // Also marks the new and edit screens: they sit under this path.
    routes.import_file_list,
    routes.import_dashboard,
    routes.import_hs_code,
    routes.import_settings,
    // Reports: one prefix covers all seven.
    '/import/report',
  ],
  'real-estate': [
    '/admin/check-register',
    routes.unit_payment_list,
    '/real-estate/area-list',
    routes.real_estate_project_list,
    routes.real_estate_buildings_list,
    routes.real_estate_floor_list,
    routes.real_estate_floor_unit_list,
    routes.real_estate_unit_types_list,
    '/real-estate/flat-layout',
    '/real-estate/unit-sales',
    routes.real_estate_sold_units,
    routes.report_sales_summary,
    routes.real_estate_installment_create,
    routes.real_estate_unit_handover,
    routes.real_estate_fittings,
    routes.real_estate_unit_fittings,
    routes.real_estate_buyer_dues,
    routes.real_estate_project_expense,
    routes.real_estate_project_bank_expense,
    routes.real_estate_project_income,
    routes.real_estate_project_purchase,
    routes.real_estate_project_labour,
    routes.real_estate_project_summary_report,
    routes.real_estate_project_cost_report,
    routes.real_estate_project_income_report,
    // Reached from a list on one of the screens above rather than from the menu
    // itself; the old hand-written condition knew about it and this keeps that.
    '/real-estate/add-area',
    '/real-estate/add-unit',
    '/real-estate/buildings',
    '/real-estate/project-activities',
    '/real-estate/unit-types/create',
  ],
  // The purchase form sits here too, so opening it keeps Assets open and marked
  // (moved from Hotel on 2026-11-11). Without this line the Assets group closes
  // the moment the link is followed.
  'asset': [routes.asset_setup],
  // The manual has no submenu of its own; listed so the entry is marked while
  // its page is open.
  'help': [routes.help],
  'hotel': [
    routes.hotel_setup,
    routes.hotel_bookings,
    routes.hotel_settled_bookings,
    routes.hotel_reports,
    routes.hotel_booking_due,
    routes.hotel_calendar,
    routes.hotel_housekeeping,
    routes.hotel_amenity_issue,
    // No menu entry of its own -- reached from the Issue button on the list.
    routes.hotel_amenity_issue_new,
    // No menu entry of its own -- it is reached from a booking. Listed so the
    // Hotel menu stays open and marked while somebody is on it.
    routes.hotel_booking_check_in,
    // Reached from a booking too, and listed for the same reason.
    routes.hotel_booking_check_out,
  ],
  'products': [
    '/brand/brand-list',
    '/category/category-list',
    '/product/product-list',
    routes.product_opening_import,
    routes.product_low_stock,
    routes.product_negative_stock,
    routes.product_slow_moving,
    routes.product_warehouse_difference,
    routes.product_unit_list,
    routes.product_statement,
    // Reached from a list on one of the screens above rather than from the menu
    // itself; the old hand-written condition knew about it and this keeps that.
    '/category/edit',
    '/product/edit',
    '/product-unit/unit-create',
  ],
  'labour_items': [
    routes.labour_category,
    routes.labour_item,
  ],
  'admin': [
    routes.company_list,
    '/branch/branch-list',
    routes.print_template_designer,
    routes.order_template_designer,
    routes.software_info,
    routes.menu_arrangement,
    routes.user_list,
    routes.online_users,
    routes.user_login_log,
    routes.company_user_list,
    routes.reseller_admin,
    routes.admin_notifications,
    routes.admin_problem_reports,
    routes.admin_in_app_messages,
    routes.business_types,
    routes.inventory_systems,
    routes.tutorial_videos,
    routes.website_templates,
    routes.app_versions,
    routes.highlight_rules,
    routes.roles,
    routes.add_role,
    routes.add_permission,
    '/admin/dayclose',
    routes.group_report_setup,
    '/order/order-list',
    routes.order_with_transaction,
    '/orders/avg-price',
    routes.order_undelivery,
    routes.order_delivery_history,
    routes.approval_center,
    '/admin/voucher-approval',
    '/admin/remove-approval',
    '/admin/voucher/type-change',
    '/admin/image-upload',
    '/admin/bulk-upload',
    routes.sms_send,
    routes.sms_template_list,
    // Reached from a list on one of the screens above rather than from the menu
    // itself; the old hand-written condition knew about it and this keeps that.
    '/admin/jumpdate',
  ],
  'vr_settings': [
    '/vr-settings/voucher-delete',
    '/vr-settings/installment-delete',
    routes.admin_change_date,
    routes.recyclebin,
    routes.voucher_history,
    routes.voucher_activity,
    routes.report_mismatch,
    routes.demo_data,
  ],
  'hrm': [
    // Every HRM screen sits under /hrms -- add/edit forms and the attendance
    // exception reports included -- so the off panel covers them all.
    '/hrms',
    '/hrms/employees',
    routes.hrms_designation_level_list,
    routes.hrms_department_list,
    routes.hrms_grade_list,
    routes.hrms_designation_list,
    routes.hrms_attendance_entry,
    routes.hrms_attendance_entries,
    routes.hrms_attendance_report,
    routes.hrms_attendance_audit_history,
    routes.hrms_overtime_report,
    routes.hrms_attendance_monthly_report,
    routes.hrms_attendance_exception_reports,
    routes.hrms_employee_attendance_report,
    routes.hrms_branch_attendance_summary,
    routes.hrms_holiday_calendar_report,
    routes.hrms_general_duty_balance,
    routes.hrms_leave_applications,
    routes.hrms_leave_balance,
    routes.hrms_attendance_setup,
    routes.hrms_attendance_devices,
    routes.hrms_attendance_unmatched,
    '/hrms/salary/salary-generate',
    routes.hrms_salary_component_list,
    routes.hrms_salary_structure_list,
    routes.hrms_festival_bonus_generate,
    routes.employee_loan_balance,
    routes.employee_loan_ledger,
    '/hrms/salary-sheet',
    routes.hrms_salary_department_cost,
    routes.hrms_daily_cost_vs_production,
    routes.hrm_mismatch_payment,
    routes.hrms_festival_bonus_list,
  ],
  'customer-supplier': [
    '/customer-supplier/list',
    routes.customer_opening_import,
    routes.area_information,
    routes.area_balance,
    routes.area_collection,
    routes.area_collection_date,
    '/coal1/coal1-list',
    '/coal2/coal2-list',
    '/coal3/coal3-list',
    '/coal4/coal4-list',
    '/coal4/opening-balance',
  ],
  'al-charts': [
    '/item/item-chart',
  ],
};

/**
 * Whether a group holds the screen on show.
 *
 * A child path counts when it is the whole path or the start of one, so an
 * edit screen sitting under its list -- /reports/ledger/42 -- keeps its group
 * lit rather than dropping the mark the moment a row is opened.
 */
export const isMenuActive = (menuId: string, pathname: string): boolean =>
  (MENU_ROUTES[menuId] ?? []).some(
    (path) => Boolean(path) && (pathname === path || pathname.startsWith(path + '/')),
  );
