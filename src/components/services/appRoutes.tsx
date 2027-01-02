const ROUTES = {
  login: '/login',
  forgot_password: '/forgot-password',
  public_register: '/register',
  public_register_otp: '/register/otp',
  // Where a signed-in account with no company yet is held until it has one.
  onboarding_business: '/onboarding/business',
  logout: '/logout',
  subscription_pricing: '/subscription/pricing',
  my_subscription: '/subscription/my-plan',
  subscription_payment_submit: '/subscription/payment-submit',
  subscription_billing_history: '/subscription/billing-history',
  subscription_admin: '/subscription/admin',
  subscription_plan_list: '/subscription/admin/plans',
  subscription_plan_entry: '/subscription/admin/plans/entry',
  subscription_plan_edit: '/subscription/admin/plans/edit/:id',
  subscription_onboarding_incomplete: '/subscription/admin/onboarding-incomplete',
  reseller_admin: '/admin/resellers',
  admin_notifications: '/admin/notifications',
  admin_problem_reports: '/admin/problem-reports',
  admin_in_app_messages: '/admin/in-app-messages',
  admin_in_app_message_create: '/admin/in-app-messages/create',
  admin_in_app_message_edit: '/admin/in-app-messages/edit/:id',
  business_types: '/admin/business-types',
  // Server Management -- the owner only (is_tenant_admin, enforced by the API).
  tenants: '/server-management/tenants',
  user_activity: '/server-management/user-activity',
  billing: '/server-management/billing',
  announcements: '/server-management/announcements',
  server_health: '/server-management/server-health',
  refusal_counts: '/server-management/refusal-counts',
  inventory_systems: '/admin/inventory-systems',
  tutorial_videos: '/admin/tutorial-videos',
  // Master website templates -- the platform's catalogue of company-website
  // templates. Platform admins only (enforced by platform.admin on the API).
  website_templates: '/admin/website-templates',
  website_template_editor: '/admin/website-templates/:id',
  // The mobile app's release list (platform admin, platform.admin on the API).
  app_versions: '/admin/app-versions',
  highlight_rules: '/admin/highlight-rules',
  reseller_dashboard: '/reseller/dashboard',
  business_insights: '/insights',

  // The product's own manual. Every signed-in user, no permission; the topic
  // lives in the address (`/help?topic=asset-category`).
  help: '/help',

  // Account / company deletion. The request page is public (a root route); the
  // review console is a platform-operator screen.
  account_deletion_request: '/account-deletion',
  account_deletion_admin: '/admin/account-deletions',
  account_deletion_admin_detail: '/admin/account-deletions/:id',

  // Customer Login
  customerLogin: '/customer/login',
  customerHome: '/customer',
  customerChangePassword: '/customer/change-password',

  // User Routes
  user_list: '/user/user-list',
  online_users: '/user/online-users',
  user_login_log: '/user/login-log',
  company_user_list: '/user/company-users',
  user_add: '/user/add-user',
  user_check: '/user/user-check',
  user_edit: '/user/user-edit/:id',
  user_update: '/user/user-update',

  // Dashboard
  main: '/',
  dashboard: '/dashboard',
  dashboard_two: '/dashboard-two',
  calendar: '/calendar',
  profile: '/profile',
  switch_branch: '/switch-branch',
  office_hours: '/office-hours',
  menu_arrangement: '/settings/menu-arrangement',
  // One route per paper the designer edits. Two entries rather than one
  // generic screen, because somebody looking for the order's layout looks for
  // "Order Layout" in the menu and would not open "Print Layout" to find it.
  print_template_designer: '/settings/challan-layout',
  order_template_designer: '/settings/order-layout',
  my_devices: '/my-devices',
  change_password: '/change-password',
  my_tasks: '/my-tasks',
  formElements: '/forms/form-elements',
  formLayout: '/forms/form-layout',
  ecommers: '/ecommers',
  buttons: '/ui/buttons',
  alert: '/ui/alerts',

  // Transactions
  cash_receive: '/accounts/cash/receive',
  due_collection: '/accounts/cash/due-collection',
  bank_receive: '/accounts/bank/receive',

  cash_payment: '/accounts/cash/payment',
  bank_payment: '/accounts/bank/payment',

  employee_loan: '/accounts/employee-loan', 
  purchase_advance: '/accounts/purchase-advance',
  employee_loan_ledger: '/accounts/employee-loan/ledger', 
  employee_loan_balance: '/accounts/employee-loan/balance',
  labour_category: '/labour-items/category',
  labour_category_create: '/labour-items/category/create',
  labour_category_edit: '/labour-items/category/edit',
  labour_item: '/labour-items/item',
  labour_item_create: '/labour-items/item/create',
  labour_item_edit: '/labour-items/item/edit',
  branch_transfer: '/inventory/branch-transfer',
  branch_received: '/inventory/branch-received',
  material_issue: '/inventory/material-issue',
  material_issue_list: '/inventory/material-issue-list',
  material_issue_product_wise_report: '/inventory/material-issue/report/product-wise',
  material_issue_summary_report: '/inventory/material-issue/report/summary',
  product_out: '/inventory/product-out',
  product_out_reason: '/inventory/product-out/reasons',
  product_out_report: '/inventory/product-out/register',
  product_in: '/inventory/product-in',
  product_in_reason: '/inventory/product-in/reasons',
  product_in_report: '/inventory/product-in/register',

  // Production (Manufacturing). The batch, the return, and the two reports the
  // feature owns. Only reachable on a branch whose Manufacture switch is on.
  production_entry: '/production/entry',
  production_sales: '/production/sales',
  production_sales_return: '/production/sales-return',
  production_purchase: '/production/purchase',
  production_scheme: '/production/scheme',
  production_recipe: '/production/recipe',
  production_register: '/production/register',
  production_free_goods: '/production/free-goods',
  production_expiry: '/production/expiry',
  production_costing: '/production/costing/:id',

  // Import Management. Only reachable on a branch whose Import Module switch is on.
  import_file_list: '/import/file',
  import_file_new: '/import/file/new',
  import_file_edit: '/import/file/:id',
  import_dashboard: '/import/dashboard',
  import_hs_code: '/import/hs-code',
  import_settings: '/import/settings',
  import_report_register: '/import/report/register',
  import_report_landed_cost: '/import/report/landed-cost',
  import_report_due: '/import/report/due',
  import_report_lc_status: '/import/report/lc-status',
  import_report_estimate_vs_actual: '/import/report/estimate-vs-actual',
  import_report_product_history: '/import/report/product-history',
  import_report_supplier_lead_time: '/import/report/supplier-lead-time',
  // Quotation (own menu; the branch's Quotation module switch hides it).
  quotation_list: '/quotation/list',
  quotation_new: '/quotation/new',
  quotation_edit: '/quotation/edit/:id',
  quotation_view: '/quotation/view/:id',
  quotation_settings: '/quotation/settings',
  quotation_report_register: '/quotation/reports/register',
  quotation_report_conversion: '/quotation/reports/conversion',
  quotation_report_expiring: '/quotation/reports/expiring',
  quotation_print_designer: '/quotation/print-designer',
  // Digital Halkhata (own menu; the branch's Halkhata module switch hides it).
  halkhata_list: '/halkhata/list',
  halkhata_new: '/halkhata/new',
  halkhata_edit: '/halkhata/edit/:id',
  halkhata_invite: '/halkhata/invite/:id',
  halkhata_report: '/halkhata/report/:id',
  // Zakat (own menu; the branch's Zakat module switch hides it).
  zakat_report: '/zakat/report',
  // LPG Business (own menu; the branch's LPG Business module switch hides it).
  lpg_dashboard: '/lpg/dashboard',
  lpg_cylinders: '/lpg/cylinders',
  lpg_exchange_settings: '/lpg/exchange-settings',
  lpg_opening_stock: '/lpg/opening-stock',
  lpg_owed_opening: '/lpg/owed-opening',
  lpg_sale: '/lpg/sale',
  lpg_sale_edit: '/lpg/sale/:id',
  lpg_purchase: '/lpg/purchase',
  lpg_purchase_edit: '/lpg/purchase/:id',
  lpg_empty_received: '/lpg/empty-received',
  lpg_empty_received_edit: '/lpg/empty-received/:id',
  lpg_empty_returned: '/lpg/empty-returned',
  lpg_empty_returned_edit: '/lpg/empty-returned/:id',
  lpg_damaged: '/lpg/damaged',
  lpg_damaged_edit: '/lpg/damaged/:id',
  lpg_swap: '/lpg/swap',
  lpg_swap_edit: '/lpg/swap/:id',
  lpg_vouchers: '/lpg/vouchers',
  lpg_voucher_view: '/lpg/vouchers/:id/view',
  lpg_report_stock: '/lpg/reports/stock',
  lpg_report_other_brand_empties: '/lpg/reports/other-brand-empties',
  lpg_report_customer_owed: '/lpg/reports/customer-owed',
  lpg_report_company_owed: '/lpg/reports/company-owed',
  lpg_report_daily_sales: '/lpg/reports/daily-sales',
  lpg_report_cylinder_ledger: '/lpg/reports/cylinder-ledger',

  journal: '/accounts/journal',

  // Inter-Branch money transfers: the Incoming / Outgoing views. There is no
  // sending route -- a transfer is opened by a payment voucher, not a screen.
  inter_branch: '/accounts/inter-branch',

  // Role Routes
  role_list: '/role/role-list',
  role_ddl_list: '/role/ddl-role-list',

  // Company Routes
  company_list: '/company/company-list',
  company_edit: '/company/company-edit/:id',
  software_info: '/settings/software-info',

  // Company & Product-wise financial tracking
  product_tracking_settings: '/settings/product-tracking',
  product_financial_statement: '/reports/product-financial-statement',
  product_tracking_summary: '/reports/product-receivable-payable',

  // Company scheme: what each brand still owes, IMEI by IMEI.
  company_scheme_receivable: '/company-scheme/receivable',
  company_scheme_receipts: '/company-scheme/receipts',

  // Branch routes
  branch_list: '/branch/branch-list',
  branch_add: '/branch/add-branch',
  branch_edit: '/branch/branch-edit/:id',
  branch_update: '/branch/branch-update',
  branch_store: '/branch/branch-store',
  branch_all_ddl_list: '/branch/ddl/all-branch',
  branch_ddl_protected_list: '/branch/ddl/protected-branch',
  sms_send: '/sms/send',
  sms_template_list: '/sms/templates',
  sms_template_create: '/sms/templates/create',
  sms_template_edit: '/sms/templates/edit/:id',

  // Nav Switcher
  nav_vertical: '/nav-vertical',
  nav_horizontal: '/nav-horizontal',

  // Chart of Accounts
  // COA L1
  coal1_list: '/coal1/coal1-list',
  coal1_add: '/coal1/add-coal1',

  // COA L2
  coal2_list: '/coal2/coal2-list',
  coal2_add: '/coal2/add-coal2',

  // COA L3
  coal3_list: '/coal3/coal3-list',
  coal3_add: '/coal3/add-coal3',
  coal3_edit: '/coal3/edit-coal3/:id',

  // COA L4
  coal4_ddl_list: '/coal4/coal4-list',
  coal4_list: '/coal4/coal4-list',
  chart_of_accounts: '/coal4/chart-of-accounts',
  coal4_add: '/coal4/add-coal4',
  coal4_edit: '/coal4/edit-coal4/:id',

  // Opening balances for cash, the banks and mobile banking. A screen of its
  // own rather than a column on the COA L4 list.
  account_opening_balance: '/coal4/opening-balance',

  report_ledger: '/reports/ledger',
  report_cashbook: '/reports/cashbook',
  report_cashbook_two_column: '/reports/cash-book-two-column',
  report_daily_account_book: '/reports/daily-account-book',
  report_voucher_register: '/reports/voucher-register',
  report_referrer: '/reports/sales-referrer',
  report_bankbook: '/reports/bankbook',
  cash_bank_received_payment: '/reports/cash-bank-received-payment',
  profit_loss: '/reports/profit-loss',
  // The same trading account a day at a time, under the report it belongs beside.
  profit_loss_date_wise: '/reports/profit-loss-date-wise',
  monthly_statement: '/reports/monthly-statement',
  product_profit_loss: '/reports/product-profit-loss',
  product_profit_summary: '/reports/product-profit-summary',
  invoice_wise_profit: '/reports/invoice-wise-profit',
  business_summary: '/reports/business-summary',
  product_ledger_data: '/reports/product-ledger-data',
  product_statement: '/product/product-statement',
  bank_information: '/reports/bank-information',
  connected_member: '/reports/connected-member',
  balance_sheet: '/reports/balance-sheet',
  trial_balance_level3: '/reports/trialbalance-level3',
  trial_balance_level4: '/reports/trialbalance-level4',
  // The standard Trial Balance URL the legacy screens have always used. It
  // reads the same posted ledger and the same component as the Details entry.
  trial_balance: '/reports/trialbalance',
  // The two statements that sit below Trial Balance Details in the menu.
  cash_flow_statement: '/reports/cash-flow-statement',
  general_ledger: '/reports/general-ledger',
  expense_report: '/reports/expense-report',
  customer_supplier_statement: '/reports/ledger-with-product',
  report_due_list: '/reports/due-list',
  report_date_wise_total: '/reports/date-wise-total-data',
  report_date_wise_in_out: '/reports/in-out/date-wise',
  report_product_stock: '/reports/product/stock',
  report_branch_transfer: '/reports/branch-transfer',
  report_branch_receive: '/reports/branch-receive',
  // The voucher lists. The two above are product-wise stock reports and answer
  // a different question, so these carry their own paths rather than replacing.
  report_branch_transfer_list: '/reports/branch-transfer-list',
  report_branch_receive_list: '/reports/branch-receive-list',
  report_branch_stock: '/reports/branch-stock',
  report_closing_stock: '/reports/closing-stock',
  somity_stock_details: '/somity-report/stock-details',
  report_imei_stock: '/reports/stock-imei',
  report_godown_stock: '/reports/godown-stock',
  report_sales_summary: '/reports/sales-summary',
  cat_wise_in_out: '/reports/cat-wise/in-out',
  purchase_ledger: '/reports/purchase-ledger',
  report_tiles_purchase: '/reports/tiles-purchase',
  sales_ledger: '/reports/sales-ledger',
  purchase_return_ledger: '/reports/purchase-return-ledger',
  sales_return_ledger: '/reports/sales-return-ledger',
  report_customer_sales: '/reports/customer-sales',
  mitch_match: '/reports/mitch-match',
  hrm_mismatch_payment: '/reports/hrm-mismatch-payment',
  report_labour_ledger: '/reports/labour/ledger',
  group_report: '/reports/group-report',
  group_report_setup: '/reports/group-report/setup',
  somity_collection_sheet: '/somity-report/collection-sheet',
  somity_monthly_report: '/somity-report/monthly-report',
  somity_employee_collection: '/somity-report/emp-wise-aday',

  // Cash Received',
  cash_received: '/accounts/cash/receive',

  // Products Route
  product_list: '/product/product-list',
  product_low_stock: '/product/low-stock',
  product_negative_stock: '/product/negative-stock',
  product_slow_moving: '/product/slow-moving',
  product_warehouse_difference: '/product/warehouse-difference',
  product_create: '/product/add-product',
  product_edit: '/product/edit/:id',
  product_opening_import: '/product/opening-import',
  product_store: '/product/store',


  // Brand Route
  brand_list: '/brand/brand-list',
  brand_create: '/brand/brand-create',

  // Product Unit Route
  product_unit_list: '/product-unit/unit-list',
  product_unit_create: '/product-unit/unit-create',
  product_unit_edit: '/product-unit/unit-edit/:id',

  // Category Route
  category_list: '/category/category-list',
  category_create: '/category/create',
  category_edit: '/category/edit',
  product_group_list: '/product-group/product-group-list',
  pack_size_list: '/pack-size/pack-size-list',
  category_store: '/category/store',

  // The archive of an old Old ERP. One screen: search a customer, open
  // their card, open the bill. Read-only, and nothing of it reaches the ledger.
  legacy_record: '/legacy/records',

  // The same client's older install, one version further back. Its own screen
  // over its own tables -- the two archives share nothing.
  legacy_old_record: '/legacy/old-records',

  // The old shop's own cash and bank accounts, out of `?p=ViewAccount`. Kept
  // as a backup and nothing more: these 48 never become a party and never
  // carry an opening balance.
  legacy_accounts: '/legacy/accounts',

  // Day Close
  day_close: '/admin/dayclose',
  day_jump: '/admin/jumpdate',

  // Voucher Approval
  admin_voucher_approval: '/admin/voucher-approval',
  admin_remove_approval: '/admin/remove-approval',
  approval_center: '/approval-center',
  approval_center_audit: '/approval-center/audit',
  admin_change_voucher_type: '/admin/voucher/type-change',
  admin_change_date: '/admin/voucher/date-change',

  image_upload: '/admin/image-upload',
  bulk_upload: '/admin/bulk-upload',

  // Invoices
  // Purchase
  inv_purchase: '/invoice/purchase',
  inv_purchase_import: '/invoice/purchase-import',
  inv_trading_combined: '/invoice/trading-combined',
  // The same one-form-buys-and-sells screen for a Tiles and Sanitary branch,
  // whose two money boxes replace Trading's single amount. Its own route so the
  // menu, the search and the report Edit buttons can point at the right one.
  inv_tiles_combined: '/invoice/tiles-combined',
  inv_purchase_return: '/invoice/purchase-return',
  // Sales
  inv_sales: '/invoice/sales',
  inv_sales_import: '/invoice/sales-import',
  inv_sales_return: '/invoice/sales-return',
  // Stock out on dispatch (Tiles and Sanitary).
  inv_delivery: '/invoice/delivery',
  report_delivery: '/reports/delivery',
  // The delivery system's own dashboard: what has gone out, what is still to
  // go. Reached from the Dashboard menu, on the same delivery.view permission
  // as the two screens above it.
  delivery_dashboard: '/delivery/dashboard',

  // Installment Routes
  installment_list: '/admin/installment-details',
  due_installment_list: '/reports/due-installments',
  employee_wise_installment: '/reports/employee-installment',


  unit_payment_list: '/admin/unit-payment-list', 
  unit_payment_edit: '/admin/unit-payment/edit/:id', 
  unit_payment_entry: '/admin/unit-payment/entry',

  // Invoice Routes
  inv_labour: '/invoice/labour-invoice',

  // Orders Route
  order_list: '/order/order-list',
  order_add: '/orders/add-order',
  order_edit: '/orders/edit/:id',
  order_avg_price: '/orders/avg-price',
  order_with_transaction: '/orders/with-transaction',
  order_undelivery: '/orders/undelivery',
  order_delivery_history: '/orders/delivery-history',

  // User Management Routes
  roles: '/user-management/roles',
  add_role: '/user-management/create-role',
  role_dashboard_cards: '/user-management/roles/:id/dashboard-cards',
  add_permission: '/user-management/create-permission',
  user_management_list: '/user-management/user-list',
  user_management_add: '/user-management/add-user',
  user_management_edit: '/user-management/edit-user',

  // Customer and Supplier Routes
  supplier_customer_list: '/customer-supplier/list',
  supplier_customer_add: '/customer-supplier/create',
  supplier_customer_edit: '/customer-supplier/edit/:id',
  customer_opening_import: '/customer/opening-import',
  area_information: '/customer/area-information',
  area_balance: '/customer/area-balance',
  area_collection: '/customer/area-collection',
  area_collection_date: '/customer/area-collection-date',

  customer_dashboard: '/customer-dashboard',

  // Requisition
  requisition: '/requisitions',
  requisition_comparison: '/requisition/comparison',
  requisition_create: '/requisition/create',

  // VR Settings
  voucher_delete: '/vr-settings/voucher-delete',
  installment_delete: '/vr-settings/installment-delete',
  recyclebin: '/vr-settings/recyclebin',
  report_mismatch: '/vr-settings/report-mismatch',
  demo_data: '/vr-settings/demo-data',

  // Voucher history
  voucher_history: '/vr-settings/voucher-history',
  voucher_activity: '/vr-settings/voucher-activity',

  // Real Estate Area
  real_estate_area_list: '/real-estate/area-list',
  real_estate_area_add: '/real-estate/add-area',
  real_estate_area_edit: '/real-estate/area-edit',
  real_estate_project_activities: '/real-estate/project-activities',
  real_estate_project_edit: '/real-estate/project-edit',
  real_estate_project_list: '/real-estate/project-list',
  real_estate_buildings: '/real-estate/buildings',
  real_estate_building_edit: '/real-estate/building-edit',
  real_estate_buildings_list: '/real-estate/building/list',
  real_estate_flat_layout: '/real-estate/flat-layout', 
  real_estate_add_building_floor: '/real-estate/building/floor',
  real_estate_floor_edit: '/real-estate/building/floor-edit',
  real_estate_floor_list: '/real-estate/building/floor/list',
  real_estate_add_floor_unit: '/real-estate/add-unit',
  real_estate_add_floor_unit_edit: "/real-estate/add-floor-unit/:id",
  real_estate_floor_unit_list: '/real-estate/unit/list',  
  real_estate_unit_types_create: '/real-estate/unit-types/create',
  real_estate_charge_type_edit: '/real-estate/charge-types/edit',
  real_estate_unit_types_list: '/real-estate/unit-types/list',
  real_estate_unit_sales: '/real-estate/unit-sales',
  // The same pricing screen, opened on a sale that already exists. Reached from
  // the sold-units report, which is where a wrong figure is noticed.
  real_estate_unit_sale_edit: '/real-estate/unit-sales/edit/:id',
  real_estate_sold_units: '/real-estate/sold-units',
  real_estate_installment_create: '/real-estate/installment-create',
  real_estate_unit_handover: '/real-estate/unit-handover',
  real_estate_fittings: '/real-estate/fittings',
  real_estate_unit_fittings: '/real-estate/unit-fittings',
  real_estate_buyer_dues: '/real-estate/buyer-dues',
  real_estate_project_expense: '/real-estate/project-expense',
  real_estate_project_bank_expense: '/real-estate/project-bank-expense',
  real_estate_project_income: '/real-estate/project-income',
  real_estate_project_purchase: '/real-estate/project-purchase',
  real_estate_project_labour: '/real-estate/project-labour',
  real_estate_project_cost_report: '/real-estate/project-cost-report',
  real_estate_project_income_report: '/real-estate/project-income-report',
  real_estate_project_summary_report: '/real-estate/project-summary-report',
  
  // HRM
  hrms_dashboard: '/hrms/dashboard',
  hrms_employee_list: '/hrms/employees',
  hrms_employee_profile: '/hrms/employee/profile/:id',
  hrms_employee_letters: '/hrms/employee/letters/:id',
  hrms_separation_list: '/hrms/separations',
  hrms_separation_new: '/hrms/separation/new',
  hrms_separation_edit: '/hrms/separation/:id',
  hrms_employee_add: '/hrms/employee/add', 
  hrms_employee_import: '/hrms/employee/import',
  hrms_employee_edit: '/hrms/employee/edit/:id', 
  hrms_designation_level_list: '/hrms/designation-levels',
  hrms_designation_level_create: '/hrms/designation-levels/create',
  hrms_designation_level_edit: '/hrms/designation-levels/edit/:id',
  hrms_designation_level_edit_base: '/hrms/designation-levels/edit',
  hrms_department_list: '/hrms/departments',
  hrms_department_create: '/hrms/departments/create',
  hrms_department_edit: '/hrms/departments/edit/:id',
  hrms_department_edit_base: '/hrms/departments/edit',
  hrms_grade_list: '/hrms/grades',
  hrms_grade_create: '/hrms/grades/create',
  hrms_grade_edit: '/hrms/grades/edit/:id',
  hrms_grade_edit_base: '/hrms/grades/edit',
  hrms_salary_component_list: '/hrms/salary-components',
  hrms_salary_component_create: '/hrms/salary-components/create',
  hrms_salary_component_edit: '/hrms/salary-components/edit/:id',
  hrms_salary_component_edit_base: '/hrms/salary-components/edit',
  hrms_salary_structure_list: '/hrms/salary-structures',
  hrms_salary_structure_create: '/hrms/salary-structures/create',
  hrms_salary_structure_edit: '/hrms/salary-structures/edit/:id',
  hrms_salary_structure_edit_base: '/hrms/salary-structures/edit',
  hrms_designation_list: '/hrms/designations',
  hrms_designation_create: '/hrms/designations/create',
  hrms_designation_edit: '/hrms/designations/edit/:id',
  hrms_designation_edit_base: '/hrms/designations/edit',
  hrms_attendance_entry: '/hrms/attendance/entry',
  hrms_attendance_entries: '/hrms/attendance/entries',
  hrms_attendance_report: '/hrms/attendance/report',
  hrms_attendance_audit_history: '/hrms/attendance/audit-history',
  hrms_overtime_report: '/hrms/attendance/overtime-report',
  hrms_attendance_exception_reports: '/hrms/attendance/exception-reports',
  hrms_absent_report: '/hrms/attendance/absent-report',
  hrms_late_report: '/hrms/attendance/late-report',
  hrms_early_out_report: '/hrms/attendance/early-out-report',
  hrms_employee_attendance_report: '/hrms/attendance/employee-report',
  hrms_branch_attendance_summary: '/hrms/attendance/branch-summary',
  hrms_holiday_calendar_report: '/hrms/attendance/holiday-calendar',
  hrms_general_duty_balance: '/hrms/attendance/general-duty',
  hrms_attendance_monthly_report: '/hrms/attendance/monthly-report',
  hrms_leave_applications: '/hrms/attendance/leaves',
  hrms_leave_balance: '/hrms/attendance/leave-balance',
  hrms_attendance_setup: '/hrms/attendance/setup',
  hrms_attendance_devices: '/hrms/attendance/devices',
  hrms_attendance_unmatched: '/hrms/attendance/unmatched-punches',
  
  hrms_salary_sheet_list: '/hrms/salary-sheet',
  hrms_salary_department_cost: '/hrms/salary-department-cost',
  hrms_daily_cost_vs_production: '/hrms/daily-cost-vs-production',
  hrms_salary_wage_sheet: '/hrms/salary-wage-sheet',
  hrms_salary_generate: '/hrms/salary/salary-generate',
  hrms_salary_sheet_update: '/hrms/salary-sheet/update',
  hrms_festival_bonus_generate: '/hrms/festival-bonus/generate',
  hrms_festival_bonus_update: '/hrms/festival-bonus/update',
  hrms_festival_bonus_list: '/hrms/festival-bonus',

  item_chart: '/item/item-chart',

  // Hotel. One screen with four tabs, because buildings, floors, room types
  // and rooms are one sitting of setup rather than four errands.
  // Fixed assets: the categories and the register, on one screen with two
  // tabs. Depreciation joins them here when it is built.
  asset_setup: '/asset/setup',

  // Ticking the bank statement off against the books. Under /accounts because
  // that is where the cash and bank vouchers live, and this is the monthly job
  // that checks them.
  bank_reconciliation: '/accounts/bank/reconciliation',

  // The cheque register -- the paper, beside the vouchers that record the money.
  // ⚠️ Not the real estate module's own instalment-cheque screen, which is
  // routes.unit_payment_list and answers to check.register.view.
  cheque_register: '/accounts/cheque-register',

  // Who owes what, and for how long. A report, under Reports, because that is
  // where somebody looks for it -- not under the vouchers it reads.
  ageing_report: '/reports/ageing',

  // Closing the year. Under /accounts because it writes a voucher -- it is an
  // act, not a report, however much it looks like one.
  year_closing: '/accounts/year-closing',

  // What was meant to be spent, against what was.
  budget: '/accounts/budget',

  // Who changed which voucher, and when. Under reports because it is read, not
  // done -- and its own permission, so the people it records do not gate it.
  audit_trail: '/reports/audit-trail',

  hotel_setup: '/hotel/setup',
  // Bookings are a screen of their own, not a sixth tab: setup is done once
  // and this is opened every day.
  hotel_bookings: '/hotel/bookings',
  // Checked out with nothing owed -- off the Bookings list, kept here.
  hotel_settled_bookings: '/hotel/bookings/settled',
  hotel_hall_bookings: '/hotel/hall-bookings',
  // Taking a booking, and changing one -- its own page rather than a panel
  // folded out above the list. The form carries a whole property's
  // availability grid and its halls, and it needs an address of its own: a
  // half-filled booking could not be reopened, the browser's Back closed
  // nothing, and nobody could send a colleague a link to the booking in
  // question.
  hotel_booking_new: '/hotel/bookings/new',
  // The same page with the booking's id on the end, the way check-in, the bill
  // and check-out already read.
  hotel_booking_edit: '/hotel/bookings/edit',
  // Checking a booking in is its own page, reached from a row with the booking
  // id on the end. A coach party is twelve rooms of five guests, and sixty rows
  // of six fields is not something a dialog holds.
  hotel_booking_check_in: '/hotel/check-in',
  // The bill, with the booking id on the end. Its own page rather than a panel
  // on the list: a folio is read alongside a guest standing at the desk, and it
  // has to hold the nights, the extras, the money and what is left of it.
  hotel_booking_folio: '/hotel/folio',
  // Ending the stay, with the booking id on the end. Its own page rather
  // than a dialog on the folio: it releases beds, and the desk has to see
  // which nights go back and what is left owing before it presses anything.
  hotel_booking_check_out: '/hotel/check-out',
  // Reading the property back: who was here, and what came in. One screen with
  // two tabs, because both are asked at the same moment of the morning and a
  // second screen would be a second place to pick a branch and a date.
  hotel_reports: '/hotel/reports',
  // Ended stays that still owe -- bill-wise due. Its own screen and menu entry:
  // it is the list somebody works down, not a tab of figures to read.
  hotel_booking_due: '/hotel/booking-due',
  // The property over time -- the month at a glance, and the tape chart the
  // desk reads for gaps. Its own screen: the availability grid answers a
  // question about two dates, and neither of these could be asked of it.
  hotel_calendar: '/hotel/calendar',
  // Is the room ready? Its own screen rather than a tab on setup: setup is a
  // sitting done once, and this is opened every morning by somebody who does
  // nothing else in the system.
  hotel_housekeeping: '/hotel/housekeeping',
  // Soap, towels and kitchen material leaving the store, and what is left --
  // the expense items (Assets → Items, kind Expense) bought on Accounts
  // Transaction. Issues go to a building, sometimes for an event, and work
  // their quantities out from the amenity kits. Quantity only; nothing posts.
  // Two tabs: the entries, and the Stock Balance.
  hotel_amenity_issue: '/hotel/amenity-issue',
  // The form is a page of its own: the list is what somebody opens, and a form
  // above it made the first thing on screen the one thing nobody came to read.
  // ?kind=issue | opening | adjust picks which entry it makes.
  hotel_amenity_issue_new: '/hotel/amenity-issue/new',
  // Buying what the hotel is furnished with -- beds, chairs, a generator. It
  // saves an ordinary cash payment voucher (see AssetPurchaseController).
  hotel_asset_purchase: '/hotel/assets/purchase',
  // Paying a supplier or a person from cash or bank, and its mirror. They keep
  // their hotel URLs but are general Transaction features now, each behind its
  // own key -- payment.entry.create / received.entry.create. No
  // Hotel permission is asked for, so a shop that never ran a hotel can still be
  // given the receipt and payment books.
  hotel_payment_entry: '/hotel/payment-entry',
  hotel_received_entry: '/hotel/received-entry',

  notFound: '*',
};

export default ROUTES;


