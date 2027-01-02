// Hosting Server host setup
// REACT_MAIN_HOST
// {
// "kpsnew": "accounts.kps.cashbookbd.com",
//  "gmenterprise": "accounts.gme.cashbookbd.com",
//  "cashbookbd_accounts_krf": "accounts.krf.cashbookbd.com",
//  "accountsmbdpp": "accounts.mbdpp.cashbookbd.com",
//  "accounts_nibirnirman": "accounts.nibirnirman.cashbookbd.com",
//  "accounts_rmr": "accounts.rmr.cashbookbd.com",
//  "accountsscn": "accounts.scn.cashbookbd.com",
//  "accounts_sinthia": "accounts.sinthia.cashbookbd.com"
// }



// REACT_MAIN_REMOTE_DIR
// {
// "kpsnew": "/home/cashbookbd_accounts/htdocs/accounts.kps.cashbookbd.com/",
// "gmenterprise": "/home/accounts_gme/htdocs/accounts.gme.cashbookbd.com/",
// "cashbookbd_accounts_krf": "/home/cashbookbd_accounts_krf/htdocs/accounts.krf.cashbookbd.com/",
// "accountsmbdpp": "/home/accountsmbdpp/htdocs/accounts.mbdpp.cashbookbd.com/",
// "accounts_nibirnirman": "/home/accounts_nibirnirman/htdocs/accounts.nibirnirman.cashbookbd.com/",
// "accounts_rmr": "/home/accounts_rmr/htdocs/accounts.rmr.cashbookbd.com/",
// "accountsscn": "/home/accountsscn/htdocs/accounts.scn.cashbookbd.com/",
// "accounts_sinthia": "/home/accounts_sinthia/htdocs/accounts.sinthia.cashbookbd.com/"
// }

// REACT_MAIN_API_URLS 
// {
// "kpsnew": "https://kpsnew.cashbookbd.com",
//  "gmenterprise": "https://gmenterprise.cashbookbd.com",
//  "cashbookbd_accounts_krf": "https://krf.cashbookbd.com",
//  "accountsmbdpp": "https://mbdpp.cashbookbd.com",
//  "accounts_nibirnirman": "https://nibirnirman.cashbookbd.com",
//  "accounts_rmr": "https://rmrs.cashbookbd.com",
//  "accountsscn": "https://sonycybernet.cashbookbd.com",
//  "accounts_sinthia": "https://sinthia.cashbookbd.com"
// }


//  "newnibirnirman": "/home/newnibirnirman/htdocs/nibirnirman.cashbookbd.com",
// "kpshostingusr": "/home/kpshostingusr/htdocs/kpsnew.cashbookbd.com",

// LARAVEL_MAIN_ROOT_PATHS 
// {
//  "cashbookbd-gme": "/home/cashbookbd-gme/htdocs/gmenterprise.cashbookbd.com",
//  "cashbookbdkrf": "/home/cashbookbdkrf/htdocs/krf.cashbookbd.com",
//  "cashbookbdmbdpp": "/home/cashbookbdmbdpp/htdocs/mbdpp.cashbookbd.com",
//  "cashbookbdrmr": "/home/cashbookbdrmr/htdocs/rmr.cashbookbd.com",
//  "sonycybernet": "/home/sonycybernet/htdocs/sonycybernet.cashbookbd.com",
//  "admin_sinthiacb": "/home/admin_sinthiacb/htdocs/sinthia.cashbookbd.com"
// }



// export const API_BASE_URLs = import.meta.env.VITE_API_URL;


// export const API_REMOTE_URL = 'https://sonycybernet.cashbookbd.com';
// export const API_REMOTE_URL = 'https://rmrs.cashbookbd.com';
// export const API_REMOTE_URL = 'https://mbdpp.cashbookbd.com';
// export const API_REMOTE_URL = 'http://127.0.0.1:8000';
// export const API_REMOTE_URL = 'https://staging.cashbookbd.com';
// export const API_REMOTE_URL = 'http://cashbook_api.test';
// export const API_REMOTE_URL = 'https://krf.cashbookbd.com';
// export const API_REMOTE_URL = 'https://mikdad.cashbookbd.com';
// export const API_REMOTE_URL = 'https://kpsnew.cashbookbd.com';
// export const API_REMOTE_URL = 'https://sinthia.cashbookbd.com';
// export const API_REMOTE_URL = 'https://nibirnirman.cashbookbd.com';
// export const API_REMOTE_URL = 'https://gme.cashbookbd.com';
// export const API_REMOTE_URL  = import.meta.env.VITE_API_BASE_URL;

// let API_REMOTE_URLs = window.location.origin;

// const localHosts = ['localhost', '127.0.0.1', 'cashbook_api.test'];

// if (localHosts.includes(window.location.hostname)) {
//   API_REMOTE_URL = 'http://cashbook_api.test';
// }

// export { API_REMOTE_URL };

// export const API_REMOTE_URL = import.meta.env.VITE_API_URL;



// export const API_CSRF_COOKIES = `${API_BASE_URL}sanctum/csrf-cookie`;

// export const API_LOGIN_URL = `${API_REMOTE_URL}api/user/login`;
// export const API_LOGOUT_URL = `${API_BASE_URL}api/user/logout`;
// export const API_SIGNUP_URL = `${API_BASE_URL}api/user/signup`;

// export const API_REMOTE_URL = 'https://nibirnirman.cashbookbd.com';
const RUNTIME_API_HOST_OVERRIDES: Record<string, string> = {
  'app.cashbookbd.com': 'https://my.cashbookbd.com',
};

const resolveTenantApiUrl = (): string => {
  // The one-install build (no VITE_API_URL) always calls /api on its own host:
  // accounts-<client>.cashbookbd.com/api. The host map below is for the
  // per-site builds only, which always set VITE_API_URL.
  if (!import.meta.env.VITE_API_URL) {
    return window.location.origin;
  }
  if(window.location.host == "accounts.nibirnirman.cashbookbd.com") {
    return 'https://nibirnirman.cashbookbd.com';
  }
  if(window.location.host == "accounts.staging.cashbookbd.com") {
    return 'https://staging.cashbookbd.com';
  }
  if(window.location.host == "accounts.aft.cashbookbd.com") {
    return 'https://aft.cashbookbd.com';
  }
  if(window.location.host == "accounts.kbr.cashbookbd.com") {
    return 'https://kbr.cashbookbd.com';
  }
  if(window.location.host == "accounts.kps.cashbookbd.com") {
    return 'https://kps.cashbookbd.com';
  }
  if(window.location.host == "my.cashbookbd.com") {
    return 'https://app.cashbookbd.com';
  }
  if(window.location.host == "sinthia.cashbookbd.com") {
    return 'https://accounts.sinthia.cashbookbd.com';
  }
  // A build without VITE_API_URL is the one-install build: the API is on the
  // same host (abc.cashbookbd.com/api) and the host decides the client.
  return import.meta.env.VITE_API_URL || window.location.origin;
};


export const API_REMOTE_URL = resolveTenantApiUrl();


export const API_CSRF_COOKIES = `${API_REMOTE_URL}/sanctum/csrf-cookie`;
export const API_BASE_URL = `${API_REMOTE_URL}/api`;
export const API_PURCHASE_RETURN_STORE_URL = `${API_BASE_URL}/purchase-return/api-store`;
export const API_SALES_RETURN_STORE_URL = `${API_BASE_URL}/sales-return/api-store`;
// The edit lookup by Vr. No. and the correction that rebuilds the return in
// place, both of them the general returns' own endpoints: a Tiles branch is a
// branch, not a separate set of books.
export const API_PURCHASE_RETURN_EDIT_URL = `${API_BASE_URL}/purchase-return/api-edit`;
export const API_PURCHASE_RETURN_UPDATE_URL = `${API_BASE_URL}/purchase-return/api-update`;
export const API_SALES_RETURN_EDIT_URL = `${API_BASE_URL}/sales-return/api-edit`;
export const API_SALES_RETURN_UPDATE_URL = `${API_BASE_URL}/sales-return/api-update`;
// export const API_BASE_URL = API_REMOTE_URL + '/api';
export const API_LOGIN_URL = `${API_BASE_URL}/login`;
export const API_FORGOT_PASSWORD_REQUEST_OTP_URL = `${API_BASE_URL}/forgot-password/request-otp`;
export const API_FORGOT_PASSWORD_VERIFY_OTP_URL = `${API_BASE_URL}/forgot-password/verify-otp`;
export const API_FORGOT_PASSWORD_RESET_URL = `${API_BASE_URL}/forgot-password/reset`;
// Public: the registration form has no token to read the branch-settings list with.
export const API_REGISTER_BUSINESS_TYPES_URL = `${API_BASE_URL}/register/business-types`;
export const API_REGISTER_REQUEST_OTP_URL = `${API_BASE_URL}/register/request-otp`;
export const API_REGISTER_VERIFY_OTP_URL = `${API_BASE_URL}/register/verify-otp`;
// "Continue with mobile": sign-up and sign-in by a code sent to a number.
export const API_AUTH_OTP_REQUEST_URL = `${API_BASE_URL}/auth/otp/request`;
export const API_AUTH_OTP_VERIFY_URL = `${API_BASE_URL}/auth/otp/verify`;
// "Continue with Google": the client id (null = not offered here), and the sign-in.
export const API_AUTH_GOOGLE_CONFIG_URL = `${API_BASE_URL}/auth/google/config`;
export const API_AUTH_GOOGLE_URL = `${API_BASE_URL}/auth/google`;
// The one form an account without a company may send.
export const API_ONBOARDING_BUSINESS_URL = `${API_BASE_URL}/onboarding/business`;
export const API_ONBOARDING_MOBILE_REQUEST_OTP_URL = `${API_BASE_URL}/onboarding/mobile/request-otp`;
export const API_ONBOARDING_MOBILE_VERIFY_OTP_URL = `${API_BASE_URL}/onboarding/mobile/verify-otp`;
export const API_SUBSCRIPTION_PLANS_URL = `${API_BASE_URL}/subscription/plans`;
export const API_SUBSCRIPTION_CURRENT_URL = `${API_BASE_URL}/subscription/current`;
export const API_SUBSCRIPTION_PAYMENT_HISTORY_URL = `${API_BASE_URL}/subscription/payments`;
export const API_SUBSCRIPTION_PAYMENT_SUBMIT_URL = `${API_BASE_URL}/subscription/manual-payment`;
export const API_SUBSCRIPTION_PAY_ONLINE_URL = `${API_BASE_URL}/subscription/pay-online`;
export const API_SUBSCRIPTION_ADMIN_OVERVIEW_URL = `${API_BASE_URL}/admin/subscription/overview`;
export const API_SUBSCRIPTION_ADMIN_COMPANIES_URL = `${API_BASE_URL}/admin/subscription/companies`;
export const API_SUBSCRIPTION_ADMIN_TENANTS_URL = `${API_BASE_URL}/admin/subscription/tenant-subscriptions`;
export const API_SUBSCRIPTION_ADMIN_PAYMENTS_URL = `${API_BASE_URL}/admin/subscription/payment-requests`;
export const API_SUBSCRIPTION_ADMIN_APPROVE_PAYMENT_URL = `${API_BASE_URL}/admin/subscription/payments`;
export const API_SUBSCRIPTION_ADMIN_ASSIGN_URL = `${API_BASE_URL}/admin/subscription/assign`;
export const API_SUBSCRIPTION_ADMIN_PLANS_URL = `${API_BASE_URL}/admin/subscription/plans`;
export const API_SUBSCRIPTION_ADMIN_ONBOARDING_INCOMPLETE_URL = `${API_BASE_URL}/admin/subscription/onboarding-incomplete`;
export const API_RESELLER_ADMIN_BASE_URL = `${API_BASE_URL}/admin/resellers`;
export const API_RESELLER_ADMIN_OVERVIEW_URL = `${API_RESELLER_ADMIN_BASE_URL}/overview`;
export const API_RESELLER_ADMIN_COMPANIES_URL = `${API_RESELLER_ADMIN_BASE_URL}/companies`;
export const API_RESELLER_ADMIN_PAYMENTS_URL = `${API_RESELLER_ADMIN_BASE_URL}/payments`;
export const API_RESELLER_ADMIN_COMMISSION_LEDGERS_URL = `${API_RESELLER_ADMIN_BASE_URL}/commission-ledgers`;
export const API_RESELLER_ADMIN_PAY_COMMISSION_URL = `${API_RESELLER_ADMIN_BASE_URL}/pay-commission`;
export const API_RESELLER_ADMIN_ASSIGN_COMPANY_URL = `${API_RESELLER_ADMIN_BASE_URL}/assign-company`;
export const API_RESELLER_DASHBOARD_URL = `${API_BASE_URL}/reseller/dashboard`;
export const API_RESELLER_COMPANIES_URL = `${API_BASE_URL}/reseller/companies`;
export const API_RESELLER_PAYMENTS_URL = `${API_BASE_URL}/reseller/payments`;
export const API_RESELLER_COMMISSION_LEDGERS_URL = `${API_BASE_URL}/reseller/commission-ledgers`;
// export const API_LOGIN_URL = API_BASE_URL + '/login';
export const API_LOGOUT_URL = `${API_BASE_URL}/logout`;
export const API_DEVICES_URL = `${API_BASE_URL}/devices`;
export const API_DEVICE_REVOKE_URL = `${API_BASE_URL}/devices`; // + /{tokenId}
export const API_LOGIN_RELEASE_DEVICE_URL = `${API_BASE_URL}/login/release-device`;
// export const API_LOGOUT_URL = API_BASE_URL + '/logout';
export const API_AUTH_CHECK_URL = `${API_BASE_URL}/me`;
// export const API_AUTH_CHECK_URL = API_BASE_URL + '/me';
export const API_NOTIFICATION_SUMMARY_URL = `${API_BASE_URL}/notifications/summary`;
export const API_NOTIFICATION_DISMISS_URL = `${API_BASE_URL}/notifications/dismiss`;

// Customer
export const API_CUSTOMER_BASE_URL = `${API_BASE_URL}/customer`;
export const API_CUSTOMER_FROM_UI_URL = `${API_BASE_URL}/contact/customer/update/ui/`;
// Drops the opening balance and sends its journal voucher to the trash.
export const API_CUSTOMER_OPENING_DELETE_URL = `${API_BASE_URL}/contact/customer/opening-balance/delete/`;
// Opening balances from an Excel sheet: check every row, then save the whole batch.
export const API_CUSTOMER_OPENING_IMPORT_CHECK_URL = `${API_BASE_URL}/contact/customer/opening-import/check`;
export const API_CUSTOMER_OPENING_IMPORT_SAVE_URL = `${API_BASE_URL}/contact/customer/opening-import/save`;
export const API_CUSTOMER_OPENING_IMPORT_ROW_URL = `${API_BASE_URL}/contact/customer/opening-import/row`;

// Settings url
export const API_APP_SETTING_URL = `${API_BASE_URL}/settings/get-settings`;
export const API_APP_BRANCH_SETTING_URL = `${API_BASE_URL}/settings/get-branch-settings`;
export const API_APP_TRX_DATE_URL = `${API_BASE_URL}/settings/trx-date`;
export const API_APP_SETTING_VOCHER_TYPE_URL = `${API_BASE_URL}/settings/voucher-types`;
// Language Settings (Phase 1): the company switch and one branch's defaults.
export const API_LANGUAGE_SETTINGS_URL = `${API_BASE_URL}/settings/language`;
export const API_SERVICE_LIST_URL = `${API_BASE_URL}/settings/service-list`;
export const API_SOFTWARE_INFO_URL = `${API_BASE_URL}/settings/software-info`;
export const API_SOFTWARE_INFO_UPDATE_URL = `${API_BASE_URL}/settings/software-info/update`;

// dashboard Routes
export const API_DASHBOARD_URL = `${API_BASE_URL}/dashboard/data`;
export const API_DASHBOARD_SUMMARY_URL = `${API_BASE_URL}/dashboard/summary`;
export const API_DASHBOARD_CASH_BOOK_URL = `${API_BASE_URL}/dashboard/cash-book`;
export const API_DASHBOARD_BRANCHES_URL = `${API_BASE_URL}/dashboard/branches`;
export const API_BRANCH_TRANSACTION_CHART_URL = `${API_BASE_URL}/dashboard/branch/transaction-chart-data`;
export const API_BRANCH_PURCHASE_SALES_CHART_URL = `${API_BASE_URL}/dashboard/branch/monthly-purchase-sales`;
export const API_HEAD_OFFICE_PAYMENT_CHART_URL = `${API_BASE_URL}/dashboard/head-office/payment/transaction-chart-data`;
export const API_HEAD_OFFICE_RECEIVED_CHART_URL = `${API_BASE_URL}/dashboard/head-office/received/transaction-chart-data`;
export const API_RECEIVED_REMITTANCE_URL = `${API_BASE_URL}/accounts/payment/specific-item`;
// API_PROJECT_RECEIVED_CHART_URL


// Charts
export const API_ITEM_COMPARE_CHART_URL = `${API_BASE_URL}/dashboard/branch/transaction-compare`;



// User Routes
export const API_USER_LIST_URL = `${API_BASE_URL}/user/user-list`;
export const API_ONLINE_USERS_URL = `${API_BASE_URL}/user/online-users`;
// Login history: who signed in, when, and from where.
export const API_USER_LOGIN_LOG_URL = `${API_BASE_URL}/user/login-log`;
export const API_USER_ADD_URL = `${API_BASE_URL}/user/add-user`;
export const API_USER_STORE_URL = `${API_BASE_URL}/user/store`;
export const API_USER_EDIT_URL = `${API_BASE_URL}/user/user-edit/`;
export const API_USER_TEMPORARY_PASSWORD_URL = `${API_BASE_URL}/user/temporary-password/`;
export const API_USER_DASHBOARD_PREFERENCES_URL = `${API_BASE_URL}/user/dashboard-preferences`;
export const API_USER_UPDATE_URL = `${API_BASE_URL}/user/user-update`;
// The caller's own language choice: 'en', 'local', or null (branch default).
export const API_USER_LANGUAGE_URL = `${API_BASE_URL}/user/language`;
// The signed-in user's own password; proven by the current one first.
export const API_USER_CHANGE_PASSWORD_URL = `${API_BASE_URL}/user/change-password`;
export const API_USER_TOGGLE_STATUS_URL = `${API_BASE_URL}/user/toggle-status`;
export const API_USER_CHECK = `${API_BASE_URL}/user/user-check`;
export const API_PROFILE_PHOTO_URL = `${API_BASE_URL}/user/profile-photo`;
// The signed-in user's own name and phone.
export const API_PROFILE_UPDATE_URL = `${API_BASE_URL}/user/profile-update`;
// Sends the code a new phone number must be proven with.
export const API_PROFILE_PHONE_OTP_URL = `${API_BASE_URL}/user/profile-phone-otp`;
export const API_PROFILE_COVER_URL = `${API_BASE_URL}/user/profile-cover`;

// Admin Notifications (platform admin broadcasts)
export const API_ADMIN_NOTIFICATIONS_URL = `${API_BASE_URL}/admin/notifications`;

// Business Type lookup (platform admin CRUD + open ddl for branch settings).
// The registration form reads its own public copy -- see API_REGISTER_BUSINESS_TYPES_URL.
export const API_ADMIN_BUSINESS_TYPES_URL = `${API_BASE_URL}/admin/business-types`;
export const API_ADMIN_TENANTS_URL = `${API_BASE_URL}/admin/support/tenants`;
export const API_ADMIN_TENANT_ACTIVITY_URL = `${API_BASE_URL}/admin/support/tenant-activity`;
export const API_ADMIN_TENANT_SIZES_URL = `${API_BASE_URL}/admin/support/tenant-sizes`;
export const API_ADMIN_TENANT_PAYMENTS_URL = `${API_BASE_URL}/admin/support/tenant-payments`;
export const API_ADMIN_TENANT_ANNOUNCEMENTS_URL = `${API_BASE_URL}/admin/support/tenant-announcements`;
export const API_ADMIN_TENANT_REMINDERS_URL = `${API_BASE_URL}/admin/support/tenant-reminders`;
export const API_BUSINESS_TYPES_DDL_URL = `${API_BASE_URL}/business-types/ddl`;

// Inventory System lookup (platform admin CRUD + open ddl for branch settings)
export const API_ADMIN_INVENTORY_SYSTEMS_URL = `${API_BASE_URL}/admin/inventory-systems`;
export const API_INVENTORY_SYSTEMS_DDL_URL = `${API_BASE_URL}/inventory-systems/ddl`;
// Editing the walkthrough links. Reading them needs no endpoint -- the settings
// payload already carries the screen_key -> url map every screen looks up.
export const API_ADMIN_TUTORIAL_VIDEOS_URL = `${API_BASE_URL}/admin/tutorial-videos`;

// Highlight Rules (platform admin CRUD + open active list the reports apply)
export const API_ADMIN_HIGHLIGHT_RULES_URL = `${API_BASE_URL}/admin/highlight-rules`;
export const API_HIGHLIGHT_RULES_ACTIVE_URL = `${API_BASE_URL}/highlight-rules/active`;

// Master website templates -- the company-website catalogue the platform owns.
// ⚠️ PLATFORM ADMIN ONLY on the server (platform.admin), and reachable only
// through the Admin menu here. A company selects one through the website
// builder in the Next.js app, not through this endpoint.
export const API_ADMIN_WEBSITE_TEMPLATES_URL = `${API_BASE_URL}/admin/website-templates`;

// Mobile app versions: /list, /store, /update/{id}, /preview (platform admin);
// /check is the app's own public call.
export const API_APP_VERSION_URL = `${API_BASE_URL}/app-version`;

// Role Routes
export const API_ROLE_LIST_URL = `${API_BASE_URL}/role/role-list`;
export const API_DDL_ROLE_LIST_URL = `${API_BASE_URL}/ddl/role/role-list`;

// Company Routes
export const API_COMPANY_LIST_URL = `${API_BASE_URL}/company/company-list`;
export const API_COMPANY_EDIT_URL = `${API_BASE_URL}/company/company-edit/`;
export const API_COMPANY_UPDATE_URL = `${API_BASE_URL}/company/company-update`;

// Branch Routes
export const API_USER_CURRENT_BRANCH_URL = `${API_BASE_URL}/user/current-branch`;
export const API_USER_SWITCH_BRANCH_URL = `${API_BASE_URL}/user/switch-branch`;
export const API_OFFICE_HOURS_URL = `${API_BASE_URL}/settings/office-hours`;
export const API_BRANCH_LIST_URL = `${API_BASE_URL}/branch/branch-list`;
export const API_BRANCH_EDIT_URL = `${API_BASE_URL}/branch/branch-edit/`;
export const API_BRANCH_UPDATE_URL = `${API_BASE_URL}/branch/branch-update`;
export const API_BRANCH_STORE_URL = `${API_BASE_URL}/branch/branch-store`;
export const API_BRANCH_CLEAR_OPENING_URL = `${API_BASE_URL}/branch/clear-opening`;
export const API_BRANCH_CLEAR_TRANSACTION_URL = `${API_BASE_URL}/branch/clear-transaction`;
export const API_BRANCH_HOTEL_RESET_PREVIEW_URL = `${API_BASE_URL}/branch/hotel-reset/preview`;
export const API_BRANCH_HOTEL_RESET_RUN_URL = `${API_BASE_URL}/branch/hotel-reset/run`;
export const API_BRANCH_STATUS_URL = `${API_BASE_URL}/branch/branch-status`;
export const API_SEND_SMS_URL = `${API_BASE_URL}/admin/sms/sent-list`;
export const API_SMS_TEMPLATE_LIST_URL = `${API_BASE_URL}/admin/sms/templates`;
export const API_SMS_TEMPLATE_DETAILS_URL = `${API_BASE_URL}/admin/sms/templates/`;
export const API_SMS_TEMPLATE_STORE_URL = `${API_BASE_URL}/admin/sms/templates/store`;
export const API_SMS_TEMPLATE_UPDATE_URL = `${API_BASE_URL}/admin/sms/templates/update/`;
export const API_SMS_TEMPLATE_PREVIEW_URL = `${API_BASE_URL}/admin/sms/templates/preview`;

export const API_ALL_DDL_BRANCH_URL = `${API_BASE_URL}/branch/ddl/all-branch`;
export const API_ALL_DDL_PROTECTED_BRANCH_URL = `${API_BASE_URL}/branch/ddl/protected-branch`;

// Warehouse Routes
export const ACTIVE_WAREHOUSE_DDL_URL = `${API_BASE_URL}/active/warehouse`;
export const API_BRANCH_TRANSFER_LIST_URL = `${API_BASE_URL}/warehouse/transfer/list`;
export const API_BRANCH_TRANSFER_DETAILS_URL = `${API_BASE_URL}/warehouse/transfer/details/`;
export const API_BRANCH_TRANSFER_COMPARISON_URL = `${API_BASE_URL}/warehouse/transfer/comparison/`;
export const API_BRANCH_TRANSFER_DESTROY_URL = `${API_BASE_URL}/warehouse/transfer/destroy/`;
export const API_BRANCH_TRANSFER_UPDATE_URL = `${API_BASE_URL}/warehouse/transfer/update/`;
export const API_BRANCH_TRANSFER_UPDATE_WITH_RECEIVE_URL = `${API_BASE_URL}/warehouse/transfer/update-with-receive/`;
export const API_BRANCH_RECEIVED_LIST_URL = `${API_BASE_URL}/warehouse/received/list`;
export const API_BRANCH_TRANSFER_AVAILABLE_STOCK_URL = `${API_BASE_URL}/warehouse/transfer/available-stock`;
export const API_BRANCH_TRANSFER_STORE_URL = `${API_BASE_URL}/warehouse/transfer/issue`;
export const API_BRANCH_RECEIVED_STORE_URL = `${API_BASE_URL}/warehouse/transfer/receive`;

// Material Issue Routes
export const API_MATERIAL_ISSUE_LIST_URL = `${API_BASE_URL}/material-issue/list`;
export const API_MATERIAL_ISSUE_DETAILS_URL = `${API_BASE_URL}/material-issue/details`;
export const API_MATERIAL_ISSUE_STORE_URL = `${API_BASE_URL}/material-issue/store`;
export const API_MATERIAL_ISSUE_UPDATE_URL = `${API_BASE_URL}/material-issue/update/`;
export const API_MATERIAL_ISSUE_DESTROY_URL = `${API_BASE_URL}/material-issue/destroy/`;
export const API_MATERIAL_ISSUE_PRODUCT_WISE_REPORT_URL = `${API_BASE_URL}/material-issue/report/product-wise`;
export const API_MATERIAL_ISSUE_SUMMARY_REPORT_URL = `${API_BASE_URL}/material-issue/report/summary`;

// Product Out Routes (নষ্ট / হারানো মাল)
// The stock moves on `store` -- a write-off is posted at SAVE (owner,
// 2026-10-15) -- and `destroy` takes it back off. Approving one in the Approval
// Center is a sign-off and moves nothing.
export const API_PRODUCT_OUT_LIST_URL = `${API_BASE_URL}/product-out/list`;
export const API_PRODUCT_OUT_DETAILS_URL = `${API_BASE_URL}/product-out/details`;
export const API_PRODUCT_OUT_STORE_URL = `${API_BASE_URL}/product-out/store`;
// A slip not yet approved, changed in place: `${URL}/${id}`.
export const API_PRODUCT_OUT_UPDATE_URL = `${API_BASE_URL}/product-out/update`;
export const API_PRODUCT_OUT_DESTROY_URL = `${API_BASE_URL}/product-out/destroy`;
export const API_PRODUCT_OUT_REPORT_URL = `${API_BASE_URL}/product-out/report`;
// Answers cust_party_infos.id, which is what pom.party_id points at.
export const API_PRODUCT_OUT_PARTY_URL = `${API_BASE_URL}/product-out/party`;
export const API_PRODUCT_OUT_REASON_LIST_URL = `${API_BASE_URL}/product-out/reason/list`;
export const API_PRODUCT_OUT_REASON_STORE_URL = `${API_BASE_URL}/product-out/reason/store`;
export const API_PRODUCT_OUT_REASON_UPDATE_URL = `${API_BASE_URL}/product-out/reason/update`;
export const API_PRODUCT_OUT_REASON_DESTROY_URL = `${API_BASE_URL}/product-out/reason/destroy`;

// Product In Routes (ক্রয় ছাড়া মাল ঢোকা)
// The mirror of the block above, and the same lifecycle: posted at SAVE,
// reversed by `destroy`, signed off in the Approval Center.
export const API_PRODUCT_IN_LIST_URL = `${API_BASE_URL}/product-in/list`;
export const API_PRODUCT_IN_DETAILS_URL = `${API_BASE_URL}/product-in/details`;
export const API_PRODUCT_IN_STORE_URL = `${API_BASE_URL}/product-in/store`;
// A receipt not yet approved, changed in place: `${URL}/${id}`.
export const API_PRODUCT_IN_UPDATE_URL = `${API_BASE_URL}/product-in/update`;
export const API_PRODUCT_IN_DESTROY_URL = `${API_BASE_URL}/product-in/destroy`;
export const API_PRODUCT_IN_REPORT_URL = `${API_BASE_URL}/product-in/report`;
// Answers cust_party_infos.id, which is what pim.party_id points at.
export const API_PRODUCT_IN_PARTY_URL = `${API_BASE_URL}/product-in/party`;
// ⚠️ The one route with no Product Out twin, and the reason the rate box can
// behave at all: it answers what THIS product should be received at, and whether
// the books hold a rate for it. `source: 'none'` is what opens the box.
export const API_PRODUCT_IN_RATE_URL = `${API_BASE_URL}/product-in/rate`;
export const API_PRODUCT_IN_REASON_LIST_URL = `${API_BASE_URL}/product-in/reason/list`;
export const API_PRODUCT_IN_REASON_STORE_URL = `${API_BASE_URL}/product-in/reason/store`;
export const API_PRODUCT_IN_REASON_UPDATE_URL = `${API_BASE_URL}/product-in/reason/update`;
export const API_PRODUCT_IN_REASON_DESTROY_URL = `${API_BASE_URL}/product-in/reason/destroy`;

// Production (Manufacturing) Routes (উৎপাদন)
// A batch: inputs taken out of stock and one output put back. Unlike a write-off
// or a receipt, the stock moves at POST (`/post`), not at save -- a draft moves
// nothing -- and `/reverse` takes it back. The list, the posting and the two
// reports all live under one prefix.
export const API_PRODUCTION_LIST_URL = `${API_BASE_URL}/production/list`;
export const API_PRODUCTION_VOUCHER_TYPES_URL = `${API_BASE_URL}/production/voucher-types`;
export const API_PRODUCTION_DETAILS_URL = `${API_BASE_URL}/production/details`;
// The posted expense lines a batch may be costed from (Factory Labour and the
// like), with how much of each is still free.
export const API_PRODUCTION_ALLOCATABLE_URL = `${API_BASE_URL}/production/allocatable-expenses`;
// How much of a product is on hand at a date, for the input rows.
export const API_PRODUCTION_STOCK_URL = `${API_BASE_URL}/production/available-stock`;
export const API_PRODUCTION_INPUT_UNITS_URL = `${API_BASE_URL}/production/input-units`;
export const API_PRODUCTION_STORE_URL = `${API_BASE_URL}/production/store`;
export const API_PRODUCTION_UPDATE_URL = `${API_BASE_URL}/production/update`;
// The act that moves stock: `${URL}/${id}`.
export const API_PRODUCTION_POST_URL = `${API_BASE_URL}/production/post`;
export const API_PRODUCTION_REVERSE_URL = `${API_BASE_URL}/production/reverse`;
export const API_PRODUCTION_DESTROY_URL = `${API_BASE_URL}/production/destroy`;
// The two reports: the register (list) and batch costing (detail).
export const API_PRODUCTION_REGISTER_URL = `${API_BASE_URL}/production/report/register`;
export const API_PRODUCTION_COSTING_URL = `${API_BASE_URL}/production/report/costing`;
// Production Sales Return -- the ordinary return's ledger rows, but the goods go
// back at the ORIGINAL sale's cost rather than the price they were sold at.
export const API_PRODUCTION_SALES_RETURN_STORE_URL = `${API_BASE_URL}/production/sales-return/store`;
export const API_PRODUCTION_SALES_RETURN_EDIT_URL = `${API_BASE_URL}/production/sales-return/edit`;
export const API_PRODUCTION_SALES_RETURN_UPDATE_URL = `${API_BASE_URL}/production/sales-return/update`;
// Production Sales -- a sale of its own, because the old sales form refuses a
// price-0 line and a free gift is exactly that (v4 খ-৯).
export const API_PRODUCTION_SALES_STORE_URL = `${API_BASE_URL}/production/sales/store`;
export const API_PRODUCTION_SALES_EDIT_URL = `${API_BASE_URL}/production/sales/edit`;
export const API_PRODUCTION_SALES_UPDATE_URL = `${API_BASE_URL}/production/sales/update`;
// Production Purchase -- the old purchase's tables and ledger, plus the
// supplier's free line (price 0), which the old form refuses (v4 খ-৯).
export const API_PRODUCTION_PURCHASE_STORE_URL = `${API_BASE_URL}/production/purchase/store`;
export const API_PRODUCTION_PURCHASE_EDIT_URL = `${API_BASE_URL}/production/purchase/edit`;
export const API_PRODUCTION_PURCHASE_UPDATE_URL = `${API_BASE_URL}/production/purchase/update`;
// Schemes: the rule that grants the free goods. `match` is what the sales form
// previews for one line; destroy RETIRES rather than deletes.
export const API_PRODUCTION_SCHEME_LIST_URL = `${API_BASE_URL}/production/schemes`;
export const API_PRODUCTION_SCHEME_MATCH_URL = `${API_BASE_URL}/production/schemes/match`;
export const API_PRODUCTION_SCHEME_STORE_URL = `${API_BASE_URL}/production/schemes/store`;
export const API_PRODUCTION_SCHEME_UPDATE_URL = `${API_BASE_URL}/production/schemes/update`;
export const API_PRODUCTION_SCHEME_DESTROY_URL = `${API_BASE_URL}/production/schemes/destroy`;
// The free goods given away in a period, at what they cost.
export const API_PRODUCTION_FREE_GOODS_URL = `${API_BASE_URL}/production/report/free-goods`;
export const API_PRODUCTION_EXPIRY_URL = `${API_BASE_URL}/production/report/expiry`;
// Recipe -- the standard materials for ONE product, versioned and dated. With
// ?date= the list is only the version in force on that date (the entry form's
// picker); without it, every version (the Recipe screen).
export const API_PRODUCTION_RECIPE_LIST_URL = `${API_BASE_URL}/production/recipes`;
// One version with its lines: `${URL}/${id}`.
export const API_PRODUCTION_RECIPE_DETAILS_URL = `${API_BASE_URL}/production/recipes`;
export const API_PRODUCTION_RECIPE_STORE_URL = `${API_BASE_URL}/production/recipes/store`;
export const API_PRODUCTION_RECIPE_UPDATE_URL = `${API_BASE_URL}/production/recipes/update`;
// Copy a version forward: `${URL}/${id}`.
export const API_PRODUCTION_RECIPE_NEW_VERSION_URL = `${API_BASE_URL}/production/recipes/new-version`;
export const API_PRODUCTION_RECIPE_DESTROY_URL = `${API_BASE_URL}/production/recipes/destroy`;

// Chart of Accounts
// COAL1
export const API_COAL1_LIST_URL = `${API_BASE_URL}/coal1/coal1-list`;

// COAL2
export const API_COAL2_LIST_URL = `${API_BASE_URL}/coal2/coal2-list`;

// COAL3
export const API_COAL3_LIST_URL = `${API_BASE_URL}/coal3/coal3-list`;

// COAL4
export const API_COAL4_LIST_URL = `${API_BASE_URL}/coal4/coal4-list`;
export const API_COAL4_CHART_URL = `${API_BASE_URL}/coal4/chart`;
export const API_COAL4_STORE_URL_V = `${API_BASE_URL}/coal4/store`;
export const API_COAL4_UPDATE_URL_V = `${API_BASE_URL}/coal4/update/`;
export const API_COAL4_DDL_URL = `${API_BASE_URL}/chart_of_accounts/ddl/l4-list`;

// Reports
// Ledger url
export const API_REPORT_LEDGER_URL = `${API_BASE_URL}/reports/api-ledger`;

// Purchase Ledger url
export const API_REPORT_PURCHASE_LEDGER_URL = `${API_BASE_URL}/reports/purchase/ledger`;
// Sales Ledger url
export const API_REPORT_SALES_LEDGER_URL = `${API_BASE_URL}/reports/sales/ledger`;
// Purchase Return / Sales Return ledger urls — the ledger's shape over vouchers
// 12 and 13, which write their own masters rather than a negative invoice.
export const API_REPORT_PURCHASE_RETURN_LEDGER_URL = `${API_BASE_URL}/reports/purchase/return-ledger`;
export const API_REPORT_SALES_RETURN_LEDGER_URL = `${API_BASE_URL}/reports/sales/return-ledger`;

// Customer Sales Report url
// Every sales invoice line, filed by customer and then by the product's brand,
// group and category.
export const API_REPORT_CUSTOMER_SALES_URL = `${API_BASE_URL}/reports/customer-sales`;

// Names the driver on a sale before its delivery challan is printed. Writes
// two columns the accounts never read, so it is allowed to whoever may open
// the ledger rather than to whoever may edit a sale.
export const API_SALES_CHALLAN_DRIVER_URL = `${API_BASE_URL}/sales/challan-driver`;
// The challan itself, rendered. Trailing slash: the raw main_trx_id goes on
// the end. HTML rather than PDF -- the template lays out with flexbox and
// pulls Bootstrap from a CDN, neither of which DomPDF does, so a PDF of it
// would be a working download of a broken-looking paper.
export const API_SALES_CHALLAN_URL = `${API_BASE_URL}/sales/challan/`;
// The same challan as data rather than as a rendered page, so the React
// renderer can lay it out the way the branch's saved template says. Trailing
// slash: the raw main_trx_id goes on the end.
export const API_SALES_CHALLAN_DATA_URL = `${API_BASE_URL}/sales/challan-data/`;

// A branch's saved print layout. GET `${url}/{docType}?branch_id=` reads one,
// POST writes one, DELETE puts the branch back on the built-in default.
export const API_PRINT_TEMPLATE_URL = `${API_BASE_URL}/print-templates`;

// Stock Product url
export const API_REPORT_PRODUCT_STOCK_URL = `${API_BASE_URL}/reports/product-stock`;
export const API_REPORT_BRANCH_TRANSFER_URL = `${API_BASE_URL}/reports/branch-transfer`;
export const API_REPORT_BRANCH_RECEIVE_URL = `${API_BASE_URL}/reports/branch-receive`;
export const API_REPORT_BRANCH_STOCK_URL = `${API_BASE_URL}/reports/branch-stock`;
export const API_REPORT_CLOSING_STOCK_URL = `${API_BASE_URL}/reports/closing-stock`;
export const API_REPORT_STOCK_IMEI_DATA_URL = `${API_BASE_URL}/reports/stock-imei-data`;

// Categories Wise Products In Out of Stock url
export const API_REPORT_CAT_IN_OUT_URL = `${API_BASE_URL}/reports/category-wise-in-out`;

// Cash Book url
export const API_REPORT_CASHBOOK_URL = `${API_BASE_URL}/reports/cashbook`;
export const API_REPORT_BANKBOOK_URL = `${API_BASE_URL}/reports/bankbook`;
export const API_REPORT_CASH_BANK_RECEIVED_PAYMENT_URL = `${API_BASE_URL}/reports/cash-bank-received-payment`;
export const API_REPORT_GROUP_DATA_URL = `${API_BASE_URL}/reports/group/report/data`;
export const API_REPORT_GROUP_SETUP_URL = `${API_BASE_URL}/reports/group-report/setup`;

// Profit Loss url
export const API_REPORT_PROFIT_LOSS_URL = `${API_BASE_URL}/reports/profit-loss`;
// The same trading account a day at a time: per-date purchase, sales and the
// difference between them. Same heads and scope as the report above.
export const API_REPORT_PROFIT_LOSS_DATE_WISE_URL = `${API_BASE_URL}/reports/profit-loss-date-wise`;
// Cash in hand, bank and profit for a From-To range, on one page.
export const API_REPORT_MONTHLY_STATEMENT_URL = `${API_BASE_URL}/reports/monthly-statement`;
export const API_REPORT_PROFIT_LOSS_EXPENSE_SUMMARY_URL = `${API_BASE_URL}/reports/profit-loss-expense-summary`;
export const API_REPORT_PRODUCT_PROFIT_LOSS_URL = `${API_BASE_URL}/reports/product-profit-loss`;
export const API_REPORT_PRODUCT_PROFIT_SUMMARY_URL = `${API_BASE_URL}/reports/product-profit-summary`;
// One row per sales invoice: its amount and the profit the goods on it made.
export const API_REPORT_INVOICE_WISE_PROFIT_URL = `${API_BASE_URL}/reports/invoice-wise-profit`;
export const API_REPORT_BUSINESS_SUMMARY_URL = `${API_BASE_URL}/reports/business-summary`;
export const API_REPORT_BUSINESS_SUMMARY_DETAIL_URL = `${API_BASE_URL}/reports/business-summary-detail`;
export const API_REPORT_PRODUCT_LEDGER_DATA_URL = `${API_BASE_URL}/reports/product-ledger-data`;
export const API_REPORT_PRODUCT_STATEMENT_URL = `${API_BASE_URL}/reports/product-statement`;
export const API_REPORT_DATE_WISE_IN_OUT_URL = `${API_BASE_URL}/reports/in-out/date-wise/data`;
export const API_REPORT_DATE_WISE_IN_OUT_DETAILS_URL = `${API_BASE_URL}/reports/in-out/date-wise/details`;
// Balance Sheet url
export const API_REPORT_BALANCE_SHEET_URL = `${API_BASE_URL}/reports/balance-sheet`;
export const API_REPORT_BANK_INFORMATION_DATA_URL = `${API_BASE_URL}/reports/bank-information-data`;
export const API_REPORT_CONNECTED_MEMBER_DATA_URL = `${API_BASE_URL}/reports/connected-member-data`;
// Trial Balance Group url
export const API_REPORT_TRIAL_BALANCE_LEVEL3_URL = `${API_BASE_URL}/reports/trialbalance-level3`;
export const API_REPORT_TRIAL_BALANCE_WRITE_OFF_URL = `${API_BASE_URL}/reports/trialbalance-level3-write-off`;
// Trial Balance Details url
export const API_REPORT_TRIAL_BALANCE_LEVEL4_URL = `${API_BASE_URL}/reports/trialbalance-level4`;
// Cash Flow Statement url -- the indirect-method statement under Trial Balance Details
export const API_REPORT_CASH_FLOW_STATEMENT_URL = `${API_BASE_URL}/reports/cash-flow-statement`;
// General Ledger url -- one Accounts Head, or all of them, under the same menu
export const API_REPORT_GENERAL_LEDGER_URL = `${API_BASE_URL}/reports/general-ledger`;
export const API_REPORT_GENERAL_LEDGER_ACCOUNTS_URL = `${API_BASE_URL}/reports/general-ledger/accounts`;
// Expense Report url
export const API_REPORT_EXPENSE_URL = `${API_BASE_URL}/reports/expense-report`;
// Expense Report details url
export const API_REPORT_EXPENSE_DETAILS_URL = `${API_BASE_URL}/reports/expense-report-details`;
// Cash Book url
export const API_REPORT_DUE_LIST_URL = `${API_BASE_URL}/reports/duelist`;
// The cash book with a bank column beside the cash one.
export const API_REPORT_CASH_BOOK_TWO_COLUMN_URL = `${API_BASE_URL}/reports/cash-book-two-column`;
// The day's paper day book: receipts and payments down the two sides, footed by
// the kind of voucher that moved the till.
export const API_REPORT_DAILY_ACCOUNT_BOOK_URL = `${API_BASE_URL}/reports/daily-account-book`;
export const API_REPORT_VOUCHER_REGISTER_URL = `${API_BASE_URL}/reports/voucher-register`;
export const API_REPORT_VOUCHER_REGISTER_VOUCHERS_URL = `${API_BASE_URL}/reports/voucher-register/vouchers`;
// Who recommended a sale -- the totals, the bills behind one row, and the
// referrer list the invoice popup picks from (kept on the report screen).
export const API_REPORT_REFERRER_SALES_URL = `${API_BASE_URL}/reports/referrer-sales`;
export const API_REPORT_REFERRER_BILLS_URL = `${API_BASE_URL}/reports/referrer-sales/bills`;
export const API_REFERRERS_URL = `${API_BASE_URL}/referrers`;
export const API_REPORT_CUSTOMER_SUPPLIER_STATEMENT_URL = `${API_BASE_URL}/reports/ledger-with-product`;
// Company & Product-wise financial tracking
export const API_PRODUCT_TRACKING_SETTINGS_URL = `${API_BASE_URL}/product-tracking/settings`;
export const API_PRODUCT_TRACKING_AVAILABLE_PRODUCTS_URL = `${API_BASE_URL}/product-tracking/available-products`;
export const API_PRODUCT_TRACKING_PRODUCTS_URL = `${API_BASE_URL}/product-tracking/products`;
export const API_PRODUCT_FINANCIAL_STATEMENT_URL = `${API_BASE_URL}/reports/product-financial-statement`;
export const API_PRODUCT_TRACKING_SUMMARY_URL = `${API_BASE_URL}/reports/product-tracking-summary`;
// Date Wise Report url
export const API_DATE_WISE_TOTAL_URL = `${API_BASE_URL}/reports/date-wise-total-data`;
export const API_SOMITY_COLLECTION_SHEET_URL = `${API_BASE_URL}/somity-report/collection-sheet`;
export const API_SOMITY_DDL_URL = `${API_BASE_URL}/somity-report/ddl`;
export const API_SOMITY_MONTHLY_REPORT_DATA_URL = `${API_BASE_URL}/somity-report/monthly-report/data`;
export const API_SOMITY_EMPLOYEE_COLLECTION_DATA_URL = `${API_BASE_URL}/somity-report/emp-wise-aday/data`;

// Mitch Match url
export const API_REPORT_MITCH_MATCH_URL = `${API_BASE_URL}/reports/mitch-match/data`;
// Report Mismatch url (VR Settings) -- the list and the repair for one row
export const API_REPORT_MISMATCH_LIST_URL = `${API_BASE_URL}/reports/mismatch/list`;
export const API_REPORT_MISMATCH_FIX_URL = `${API_BASE_URL}/reports/mismatch/fix`;
export const API_DEMO_STATUS_URL = `${API_BASE_URL}/demo/status`;
export const API_DEMO_REFRESH_URL = `${API_BASE_URL}/demo/refresh`;
export const API_DEMO_CARDS_URL = `${API_BASE_URL}/demo/cards`;
export const API_DEMO_LOGIN_URL = `${API_BASE_URL}/demo/login`;
// HRMS Mismatch Payment url
export const API_REPORT_HRM_MISMATCH_PAYMENT_URL = `${API_BASE_URL}/reports/hrm-mismatch-payment/data`;
export const API_REPORT_HRM_MISMATCH_PAYMENT_DELETE_URL = `${API_BASE_URL}/reports/hrm-mismatch-payment/delete`;

// Chart of Accounts
export const API_CHART_OF_ACCOUNTS_L1_URL = `${API_BASE_URL}/coal1/coal1-list`;
export const API_CHART_OF_ACCOUNTS_L2_URL = `${API_BASE_URL}/coal2/coal2-list`;
export const API_CHART_OF_ACCOUNTS_L3_URL = `${API_BASE_URL}/coal3/coal3-list`;
export const API_CHART_OF_ACCOUNTS_L3_STORE_URL = `${API_BASE_URL}/coal3/store`;
export const API_CHART_OF_ACCOUNTS_L3_UPDATE_URL = `${API_BASE_URL}/coal3/update`;
export const API_CHART_OF_ACCOUNTS_DDL_L3_URL = `${API_BASE_URL}/chart_of_accounts/ddl/l3-list`;
export const API_COAL3_ID_BY_L4_URL = `${API_BASE_URL}/coal3/l4-list/`;
export const API_CHART_OF_ACCOUNTS_BY_ID_L3_URL = `${API_BASE_URL}/coal3/`;
export const API_CHART_OF_ACCOUNTS_L4_URL = `${API_BASE_URL}/coal4/coal4-list`;
export const API_CHART_OF_ACCOUNTS_L4_STORE_URL = `${API_BASE_URL}/coal4/store`;
export const API_CHART_OF_ACCOUNTS_L4_UPDATE_URL = `${API_BASE_URL}/coal4/update`;
export const API_CHART_OF_ACCOUNTS_DDL_L4_URL = `${API_BASE_URL}/chart_of_accounts/ddl/l4-list`;
export const API_CHART_OF_ACCOUNTS_BY_ID_L4_URL = `${API_BASE_URL}/coal4/`;

// Opening balances for the money accounts -- cash, banks, mobile banking.
// Deliberately not part of the COA L4 screen: most of the chart is expense and
// sales heads, which open at nothing.
export const API_ACCOUNT_OPENING_LIST_URL = `${API_BASE_URL}/account/opening-balance/list`;
export const API_ACCOUNT_OPENING_UPDATE_URL = `${API_BASE_URL}/account/opening-balance/update/`;
export const API_ACCOUNT_OPENING_DELETE_URL = `${API_BASE_URL}/account/opening-balance/delete/`;


// Cash Received url
export const API_CASH_RECEIVED_URL = `${API_BASE_URL}/trading/cash/received`;
export const API_CASH_RECEIVED_EDIT_URL = `${API_BASE_URL}/trading/cash/received/api-edit`;
export const API_CASH_RECEIVED_UPDATE_URL = `${API_BASE_URL}/trading/cash/received/api-update`;
export const API_CASH_RECEIVED_SUGGESTIONS_URL = `${API_BASE_URL}/cash/remarks/suggestions`;
export const API_TILES_PREVIOUS_BALANCE_URL = `${API_BASE_URL}/trading/cash/received/previous-balance`;
export const API_HEAD_OFFICE_CASH_RECEIVED_STORE_URL = `${API_BASE_URL}/accounts/received`;
export const API_HEAD_OFFICE_CASH_RECEIVED_EDIT_URL = `${API_BASE_URL}/accounts/received/api-edit`;
export const API_HEAD_OFFICE_CASH_RECEIVED_UPDATE_URL = `${API_BASE_URL}/accounts/received/api-update`;
export const API_HEAD_OFFICE_CASH_RECEIVED_APPROVE_URL = `${API_BASE_URL}/accounts/voucher/approved`;

// Cash Payment url
export const API_CASH_PAYMENT_STORE_URL = `${API_BASE_URL}/trading/cash/payment`;
export const API_CASH_PAYMENT_EDIT_URL = `${API_BASE_URL}/trading/cash/payment/api-edit`;
export const API_CASH_PAYMENT_UPDATE_URL = `${API_BASE_URL}/trading/cash/payment/api-update`;
export const API_HEAD_OFFICE_CASH_PAYMENT_STORE_URL = `${API_BASE_URL}/accounts/payment`;
export const API_HEAD_OFFICE_CASH_PAYMENT_EDIT_URL = `${API_BASE_URL}/accounts/payment/api-edit`;
export const API_HEAD_OFFICE_CASH_PAYMENT_UPDATE_URL = `${API_BASE_URL}/accounts/payment/api-update`;

// Journal url
export const API_JOURNAL_STORE_URL = `${API_BASE_URL}/accounts/journal/store`;
export const API_JOURNAL_EDIT_URL = `${API_BASE_URL}/accounts/journal/edit`;
export const API_JOURNAL_UPDATE_URL = `${API_BASE_URL}/accounts/journal/update`;

// Inter-Branch money transfer. There is no sending endpoint: a transfer is
// recorded from the payment voucher that carries it. These are the tracking,
// receiving and dashboard reads.
export const API_INTERBRANCH_TRANSFER_INCOMING_URL = `${API_BASE_URL}/inter-branch/transfer/incoming`;
export const API_INTERBRANCH_TRANSFER_OUTGOING_URL = `${API_BASE_URL}/inter-branch/transfer/outgoing`;
export const API_INTERBRANCH_TRANSFER_RECEIVE_URL = `${API_BASE_URL}/inter-branch/transfer/receive`;
export const API_INTERBRANCH_TRANSFER_REVERSE_URL = `${API_BASE_URL}/inter-branch/transfer/reverse`;
export const API_INTERBRANCH_TRANSFER_ACCOUNTS_URL = `${API_BASE_URL}/inter-branch/transfer/accounts`;
export const API_INTERBRANCH_TRANSFER_DASHBOARD_URL = `${API_BASE_URL}/dashboard/inter-branch-transfers`;


// Bank Received url
export const API_BANK_RECEIVED_URL = `${API_BASE_URL}/general/bank/received`;
export const API_BANK_GENERAL_EDIT_URL = `${API_BASE_URL}/general/bank/general/edit`;
export const API_BANK_GENERAL_UPDATE_URL = `${API_BASE_URL}/general/bank/update`;
export const API_BANK_RECEIVED_LIST_URL = `${API_BASE_URL}/general/bank/received/list`;


// Bank Payment url
export const API_BANK_PAYMENT_URL = `${API_BASE_URL}/general/bank/payment`;
export const API_BANK_PAYMENT_EDIT_URL = `${API_BASE_URL}/general/bank/payment/edit`;
export const API_BANK_PAYMENT_UPDATE_URL = `${API_BASE_URL}/general/bank/payment/update`;
export const API_BANK_PAYMENT_LIST_URL = `${API_BASE_URL}/general/bank/payment/list`;



// Real Estate Area url
export const API_AREA_SAVE_URL = `${API_BASE_URL}/real-estate/area/store`;
export const API_AREA_EDIT_URL = `${API_BASE_URL}/real-estate/area/edit`;
export const API_AREA_UPDATE_URL = `${API_BASE_URL}/real-estate/area/update`;
export const API_AREA_DELETE_URL = `${API_BASE_URL}/real-estate/area/delete`;
export const API_AREA_LIST_URL = `${API_BASE_URL}/real-estate/area/list`;
export const API_AREA_DDL_URL = `${API_BASE_URL}/real-estate/project-areas/ddl`;


// Installment url
export const API_INSTALLMENT_LIST_URL = `${API_BASE_URL}/accounts/installment/details`;
export const API_FILTER_INSTALLMENT_LIST_URL = `${API_BASE_URL}/accounts/installment/filter`;
export const API_EMPLOYEES_INSTALLMENT_LIST_URL = `${API_BASE_URL}/accounts/installment/employees`;
export const API_INSTALLMENT_DETAILS_BY_ID_URL = `${API_BASE_URL}/accounts/installment/details`;
export const API_INSTALLMENT_RECEIVED_URL = `${API_BASE_URL}/accounts/installment/received`;
export const API_INSTALLMENT_EARLY_PAYMENT_APPLY_URL = `${API_BASE_URL}/accounts/installment/early-payment/apply`;

// Products Route
export const API_PRODUCT_LIST_URL = `${API_BASE_URL}/product/product-list`;
export const API_PRODUCT_DDL_LIST_URL = `${API_BASE_URL}/product/ddl/list`;
export const API_PRODUCT_LOW_STOCK_URL = `${API_BASE_URL}/product/low-stock`;
export const API_PRODUCT_NEGATIVE_STOCK_URL = `${API_BASE_URL}/product/negative-stock`;
export const API_PRODUCT_SLOW_MOVING_URL = `${API_BASE_URL}/product/slow-moving`;
export const API_PRODUCT_WAREHOUSE_DIFFERENCE_URL = `${API_BASE_URL}/product/warehouse-difference`;
export const API_PRODUCT_ADD_URL = `${API_BASE_URL}/product/add-product`;
export const API_PRODUCT_STORE_URL = `${API_BASE_URL}/product/store`;
export const API_PRODUCT_EDIT_URL = `${API_BASE_URL}/product/product-edit/`;
export const API_PRODUCT_HISTORY_URL = `${API_BASE_URL}/product/history/`;
export const API_PRODUCT_UPDATE_URL = `${API_BASE_URL}/product/update`;
export const API_PRODUCT_CHECK = `${API_BASE_URL}/product/product-check`;
export const API_PRODUCT_UPDATE_BY_RATE_URL = `${API_BASE_URL}/product/update-qty-rate`;
// Drops the opening stock and sends its voucher to the trash.
export const API_PRODUCT_OPENING_DELETE_URL = `${API_BASE_URL}/product/opening/delete`;
// Opening stock from an Excel sheet: check every row, then save one per call.
export const API_PRODUCT_OPENING_IMPORT_CHECK_URL = `${API_BASE_URL}/product/opening-import/check`;
export const API_PRODUCT_OPENING_IMPORT_ROW_URL = `${API_BASE_URL}/product/opening-import/row`;
export const API_PRODUCT_DELETE_URL = `${API_BASE_URL}/product/delete`;
// The same delete, but takes the one old purchase invoice that brought the
// product in -- only when the owner's conditions hold.
export const API_PRODUCT_DELETE_WITH_PURCHASE_URL = `${API_BASE_URL}/product/delete-with-purchase`;


// Brand Route
export const API_BRAND_LIST_URL = `${API_BASE_URL}/product/brand/list`;
export const API_BRAND_SAVE_URL = `${API_BASE_URL}/product/brand/store`;
export const API_BRAND_EDIT_URL = `${API_BASE_URL}/product/brand/edit`;
export const API_BRAND_UPDATE_URL = `${API_BASE_URL}/product/brand/update`;
export const API_BRAND_DDL_URL = `${API_BASE_URL}/product/brand/ddl`;
export const API_BRAND_DELETE_URL = `${API_BASE_URL}/product/brand/delete/`;

// Product Unit Route
export const API_PRODUCT_UNIT_LIST_URL = `${API_BASE_URL}/product/unit/list`;
export const API_PRODUCT_UNIT_SAVE_URL = `${API_BASE_URL}/product/unit/store`;
export const API_PRODUCT_UNIT_EDIT_URL = `${API_BASE_URL}/product/unit/edit`;
export const API_PRODUCT_UNIT_UPDATE_URL = `${API_BASE_URL}/product/unit/update`;
export const API_PRODUCT_UNIT_DDL_URL = `${API_BASE_URL}/product/unit/ddl`;
// Category Route
export const API_CATEGORY_DDL_URL = `${API_BASE_URL}/category/category-ddl`;
export const API_CATEGORY_LIST_URL = `${API_BASE_URL}/category/category-list`;
export const API_CATEGORY_ADD_URL = `${API_BASE_URL}/category/add-category`;
export const API_CATEGORY_STORE_URL = `${API_BASE_URL}/category/api-store`;
export const API_CATEGORY_DELETE_URL = `${API_BASE_URL}/category/delete`;
export const API_CATEGORY_EDIT_URL = `${API_BASE_URL}/category/edit/`;
export const API_CATEGORY_UPDATE_URL = `${API_BASE_URL}/category/category-update`;
export const API_CATEGORY_CHECK = `${API_BASE_URL}/category/category-check`;

// Product Group Route
export const API_PRODUCT_GROUP_DDL_URL = `${API_BASE_URL}/product-group/product-group-ddl`;
export const API_PRODUCT_GROUP_LIST_URL = `${API_BASE_URL}/product-group/product-group-list`;
export const API_PRODUCT_GROUP_STORE_URL = `${API_BASE_URL}/product-group/api-store`;
export const API_PRODUCT_GROUP_DELETE_URL = `${API_BASE_URL}/product-group/delete`;

// Pack Size Route
export const API_PACK_SIZE_DDL_URL = `${API_BASE_URL}/pack-size/pack-size-ddl`;
export const API_PACK_SIZE_LIST_URL = `${API_BASE_URL}/pack-size/pack-size-list`;
export const API_PACK_SIZE_STORE_URL = `${API_BASE_URL}/pack-size/api-store`;
export const API_PACK_SIZE_DELETE_URL = `${API_BASE_URL}/pack-size/delete`;

// Trading Purchase Route
export const API_TRADING_PURCHASE_STORE_URL = `${API_BASE_URL}/trading/purchase/api-store`;
export const API_TRADING_PURCHASE_EDIT_URL = `${API_BASE_URL}/trading/purchase/api-edit`;
export const API_TRADING_PURCHASE_UPDATE_URL = `${API_BASE_URL}/trading/purchase/api-update`;
export const API_TRADING_PURCHASE_SUGGESTIONS_URL = `${API_BASE_URL}/trading/purchase/suggestions`;
export const API_TRADING_COMBINED_STORE_URL = `${API_BASE_URL}/trading/combined/api-store`;
export const API_TRADING_COMBINED_EDIT_URL = `${API_BASE_URL}/trading/combined/api-edit`;
export const API_TRADING_COMBINED_UPDATE_URL = `${API_BASE_URL}/trading/combined/api-update`;
export const API_TRADING_COMBINED_SUGGESTIONS_URL = `${API_BASE_URL}/trading/combined/suggestions`;

// Construction Purchase Route
export const API_CONSTRUCTION_PURCHASE_STORE_URL = `${API_BASE_URL}/construction/purchase/api-store`;
export const API_CONSTRUCTION_PURCHASE_EDIT_URL = `${API_BASE_URL}/construction/purchase/api-edit`;
export const API_CONSTRUCTION_PURCHASE_UPDATE_URL = `${API_BASE_URL}/construction/purchase/api-update`;



// Electronics Purchase Route
export const API_ELECTRONICS_PURCHASE_STORE_URL = `${API_BASE_URL}/electronics/purchase/store`;
export const API_ELECTRONICS_PURCHASE_EDIT_URL = `${API_BASE_URL}/electronics/purchase/edit`;
export const API_ELECTRONICS_PURCHASE_UPDATE_URL = `${API_BASE_URL}/electronics/purchase/update`;

// Trading Sales Route
export const API_TRADING_SALES_STORE_URL = `${API_BASE_URL}/trading/sales/api-store`;
export const API_TRADING_SALES_EDIT_URL = `${API_BASE_URL}/trading/sales/api-edit`;
export const API_TRADING_SALES_UPDATE_URL = `${API_BASE_URL}/trading/sales/api-update`;
export const API_TRADING_SALES_SUGGESTIONS_URL = `${API_BASE_URL}/trading/sales/suggestions`;

// Trading Sales Route
export const API_ELECTRONICS_SALES_STORE_URL = `${API_BASE_URL}/electronics/sales/store`;
export const API_ELECTRONICS_SALES_EDIT_URL = `${API_BASE_URL}/electronics/sales/edit`;
export const API_ELECTRONICS_SALES_UPDATE_URL = `${API_BASE_URL}/electronics/sales/update`;
export const API_ELECTRONICS_SALES_INVOICE_PRINT_URL = `${API_BASE_URL}/electronics/sales/invoice-print`;

// Delivery: the Tiles and Sanitary voucher that takes the stock out when the
// shop sends the goods, rather than when it bills.
export const API_DELIVERY_PENDING_URL = `${API_BASE_URL}/delivery/pending`;
export const API_DELIVERY_STORE_URL = `${API_BASE_URL}/delivery/store`;
export const API_DELIVERY_EDIT_URL = `${API_BASE_URL}/delivery/edit`;
export const API_DELIVERY_UPDATE_URL = `${API_BASE_URL}/delivery/update`;
export const API_DELIVERY_CANCEL_URL = `${API_BASE_URL}/delivery/cancel`;
export const API_DELIVERY_LIST_URL = `${API_BASE_URL}/delivery/list`;
export const API_DELIVERY_REPORT_URL = `${API_BASE_URL}/delivery/report`;
export const API_DELIVERY_PRINT_DATA_URL = `${API_BASE_URL}/delivery/print-data`;
export const API_DELIVERY_CANCEL_REMAINING_URL = `${API_BASE_URL}/delivery/cancel-remaining`;
export const API_DELIVERY_CANCEL_REMAINING_REVERSE_URL = `${API_BASE_URL}/delivery/cancel-remaining/reverse`;
export const API_DELIVERY_CANCEL_REMAINING_PRINT_URL = `${API_BASE_URL}/delivery/cancel-remaining/print-data`;

//
export const API_CONSTRUCTION_DDL_LABOUR_URL = `${API_BASE_URL}/construction/ddl/labour-list`;
// Purchase Route
export const API_CONSTRUCTION_LABOUR_STORE_URL = `${API_BASE_URL}/construction/labour/api-store`;
export const API_CONSTRUCTION_LABOUR_EDIT_URL = `${API_BASE_URL}/construction/labour/api-edit`;
export const API_CONSTRUCTION_LABOUR_UPDATE_URL = `${API_BASE_URL}/construction/labour/api-update`;

// Orders Route
export const API_ORDERS_DDL_URL = `${API_BASE_URL}/invoice/order/search`;
export const API_ORDERS_LIST_URL = `${API_BASE_URL}/invoice/order/list`;
export const API_ORDERS_TRANSACTION_URL = `${API_BASE_URL}/invoice/order/transaction`;
export const API_ADMIN_ORDERS_TRANSACTION_URL = `${API_BASE_URL}/admin/order/transaction`;
export const API_ORDERS_EDIT_URL = `${API_BASE_URL}/invoice/order/edit/`;
export const API_ORDERS_STORE_URL = `${API_BASE_URL}/invoice/order/store`;
export const API_ORDERS_UPDATE_URL = `${API_BASE_URL}/invoice/order/update`;
export const API_ORDERS_STATUS_URL = `${API_BASE_URL}/invoice/order/status`;
export const API_ORDERS_AVERAGE_URL = `${API_BASE_URL}/invoice/order/avg-price`;

// Day Close Route
export const API_DAYCLOSE_STORE_URL = `${API_BASE_URL}/admin/dayclose`;

// Contact Details Route
export const API_CONTACT_DETAILS_LIST_URL = `${API_BASE_URL}/contact/details`;
export const API_STORE_CUSTOMER_URL = `${API_BASE_URL}/contact/store`;
export const API_CUSTOMER_MOBILE_CHECK_URL = `${API_BASE_URL}/contact/mobile-check`;
// The Customer Number Add Customer starts with: highest + 1, blank where off.
export const API_NEXT_CUSTOMER_NUMBER_URL = `${API_BASE_URL}/contact/next-customer-number`;
export const API_CONTACT_EDIT_URL = `${API_BASE_URL}/contact/edit/`;
export const API_CONTACT_UPDATE_URL = `${API_BASE_URL}/contact/update/`;
export const API_CONTACT_DELETE_URL = `${API_BASE_URL}/contact/delete/`;


// Area Route
export const API_DDL_AREA_LIST_URL = `${API_BASE_URL}/area/ddl-list`;
export const API_SOMITY_AREA_LIST_URL = `${API_BASE_URL}/area/list`;
export const API_SOMITY_AREA_ADDRESS_DDL_URL = `${API_BASE_URL}/area/address-ddl`;
export const API_SOMITY_AREA_STORE_URL = `${API_BASE_URL}/area/store`;
export const API_SOMITY_AREA_UPDATE_URL = `${API_BASE_URL}/area/update`;
export const API_SOMITY_AREA_DELETE_URL = `${API_BASE_URL}/area/delete`;
export const API_SOMITY_AREA_MEMBERS_URL = `${API_BASE_URL}/area/members`;
export const API_SOMITY_AREA_COLLECTION_URL = `${API_BASE_URL}/area/collection`;
export const API_SOMITY_AREA_COLLECTION_DATE_URL = `${API_BASE_URL}/area/collection-date`;

// Image Upload Route
// /admin/voucher/upload/{id}

export const API_IMAGE_UPLOAD_URL = `${API_BASE_URL}/admin/voucher/upload/`;
export const API_DELETE_VOUCHER_IMAGE_URL = `${API_BASE_URL}/admin/voucher/image/delete/`;
export const API_BULK_IMAGE_UPLOAD_URL = `${API_BASE_URL}/admin/bulk-image/upload`;

// User management Routes
export const API_GET_ROLES_URL = `${API_BASE_URL}/role/role-list`;
export const API_ROLE_STORE_URL = `${API_BASE_URL}/role/create/new`;
export const API_GET_PERMISSIONS_URL = `${API_BASE_URL}/role/permission-list`;
export const API_GET_PERMISSION_GROUPS_URL = `${API_BASE_URL}/role/permission-groups`;
export const API_PERMISSION_STORE_URL = `${API_BASE_URL}/role/permission/create/new`;
export const API_PERMISSION_UPDATE_URL = `${API_BASE_URL}/role/permission/update`;
export const API_GET_SELECTED_PERMISSIONS_URL = `${API_BASE_URL}/role/selected-permissions`;
export const API_UPDATE_ROLE_PERMISSIONS_URL = `${API_BASE_URL}/role/role-permission-assign`;
export const API_OWNER_ROLE_GROUP_URL = `${API_BASE_URL}/admin/owner-role-group`;
export const API_OWNER_ROLE_GROUP_SYNC_URL = `${API_BASE_URL}/admin/owner-role-group/sync`;

// Voucher Approval Routes
export const API_VOUCHER_APPROVAL_STORE_URL = `${API_BASE_URL}/admin/voucher/voucher-approval-all`;

export const API_VOUCHER_APPROVAL_REMOVE_URL = `${API_BASE_URL}/admin/voucher/remove-approval`;
export const API_VOUCHER_APPROVAL_REMOVE_BY_ID_URL = `${API_BASE_URL}/admin/voucher/remove/approval`;

export const API_APPROVAL_CENTER_SUMMARY_URL = `${API_BASE_URL}/approval-center/summary`;
export const API_APPROVAL_CENTER_AUDIT_URL = `${API_BASE_URL}/approval-center/audit`;
export const API_APPROVAL_CENTER_ACTION_URL = `${API_BASE_URL}/approval-center/action`;
export const API_VOUCHER_TYPE_CHANGE_STORE_URL = `${API_BASE_URL}/admin/voucher/voucher-type-change`;
export const API_VOUCHER_TYPE_URL = `${API_BASE_URL}/settings/voucher-types`;

export const API_VOUCHER_DATE_CHANGE_URL = `${API_BASE_URL}/admin/voucher/date-change`;

// Image Upload Route
export const API_VOUCHER_IMAGE_FOR_UPLOAD_URL = `${API_BASE_URL}/admin/voucher-list/for-image-upload`;

// Customer Routes
export const API_CUSTOMER_LOGIN_URL = `${API_CUSTOMER_BASE_URL}/login`;
export const API_CUSTOMER_LOGOUT_URL = `${API_CUSTOMER_BASE_URL}/logout`;
export const API_CUSTOMER_AUTH_CHECK_URL = `${API_CUSTOMER_BASE_URL}/me`;
export const API_CUSTOMER_CHANGE_PASSWORD_URL = `${API_CUSTOMER_BASE_URL}/change-password`;
export const API_CUSTOMER_STATEMENT_URL = `${API_CUSTOMER_BASE_URL}/statement`;
export const API_CUSTOMER_DUES_URL = `${API_CUSTOMER_BASE_URL}/dues`;
export const API_CUSTOMER_SUMMARY_URL = `${API_CUSTOMER_BASE_URL}/summary`;
export const API_CUSTOMER_VOUCHER_URL = `${API_CUSTOMER_BASE_URL}/voucher/`;

// Admin-side: set/reset a customer's portal password
export const API_CUSTOMER_SET_PASSWORD_URL = `${API_BASE_URL}/contact/customer/set-password/`;
// Streams the printable customer profile sheet as a PDF.
export const API_CUSTOMER_PROFILE_PDF_URL = `${API_BASE_URL}/contact/customer/pdf/`;
// Who changed this customer, and what they changed. Append the customer id.
export const API_CUSTOMER_ACTIVE_URL = `${API_BASE_URL}/contact/customer/active/`;
export const API_CUSTOMER_HISTORY_URL =`${API_BASE_URL}/contact/customer/history/`;
// The branch's balance-range presets beside the Customer list's search box. GET reads, POST { ranges } saves.
export const API_CUSTOMER_BALANCE_RANGES_URL = `${API_BASE_URL}/contact/balance-ranges`;






// Labour Ledger Routes
export const API_LABOUR_LEDGER_URL = `${API_BASE_URL}/reports/labour/ledger`;
export const API_LABOUR_ITEMS_URL = `${API_BASE_URL}/labour/items`;


// Requisition Routes
export const API_REQUISITION_COMPARISONS_URL = `${API_BASE_URL}/requisition/comparison`;
export const API_REQUISITION_ITEMS_URL = `${API_BASE_URL}/requisition/items`;
export const API_REQUISITION_STORE_URL = `${API_BASE_URL}/requisition/store`;
export const API_REQUISITION_LIST_URL = `${API_BASE_URL}/requisition/list`;



// Voucher Settings Routes
// Voucher Delete URL
export const API_VOUCHER_DELETE_URL = `${API_BASE_URL}/voucher-settings/destroy`;
export const API_INSTALLMENT_DELETE_URL = `${API_BASE_URL}/voucher-settings/installment-destroy`;
export const API_VOUCHER_RECYCLEBIN_URL = `${API_BASE_URL}/voucher-settings/recyclebin`;
export const API_REMOVE_RECYCLEBIN_URL = `${API_BASE_URL}/voucher-settings/remove-recyclebin`;
export const API_RESTORE_RECYCLEBIN_URL = `${API_BASE_URL}/voucher-settings/restore-recyclebin`;




export const API_CHANGE_HISTORY_URL = `${API_BASE_URL}/history/information`;
export const API_TRANSACTION_HISTORY_URL = `${API_BASE_URL}/history/log-activities`;


// Employee Routes
// Dropdown List URL
export const API_EMPLOYEE_DDL_LIST_URL = `${API_BASE_URL}/hrms/employee/ddl-list`;
export const API_EMPLOYEE_DDL_SEARCH_URL = `${API_BASE_URL}/hrms/employee/ddl/list`;

export const API_EMPLOYEE_LIST_URL = `${API_BASE_URL}/hrms/employees`;
export const API_EMPLOYEE_SETTINGS_URL = `${API_BASE_URL}/hrms/employee/settings`;
export const API_EMPLOYEE_STORE_URL = `${API_BASE_URL}/hrms/employee/store`;
// Employees from an Excel sheet: the template, a check of every row, one save per row.
export const API_EMPLOYEE_IMPORT_COLUMNS_URL = `${API_BASE_URL}/hrms/employee/import/columns`;
export const API_EMPLOYEE_IMPORT_TEMPLATE_URL = `${API_BASE_URL}/hrms/employee/import/template`;
export const API_EMPLOYEE_IMPORT_CHECK_URL = `${API_BASE_URL}/hrms/employee/import/check`;
export const API_EMPLOYEE_IMPORT_ROW_URL = `${API_BASE_URL}/hrms/employee/import/row`;
export const API_EMPLOYEE_EDIT_URL = `${API_BASE_URL}/hrms/employee/edit/`;
export const API_EMPLOYEE_UPDATE_URL = `${API_BASE_URL}/hrms/employee/update/`;
export const API_EMPLOYEE_FROM_UI_URL = `${API_BASE_URL}/hrms/employee/update/ui/`;
export const API_EMPLOYEE_ASSIGN_DEPARTMENT_URL = `${API_BASE_URL}/hrms/employee/assign-department`;
// POST multipart `photo`, then the employee id: /hrms/employee/photo/{id}
export const API_EMPLOYEE_PHOTO_URL = `${API_BASE_URL}/hrms/employee/photo/`;
// GET reads, POST (multipart) saves the branch's ID card wording and signature.
export const API_EMPLOYEE_ID_CARD_SETTINGS_URL = `${API_BASE_URL}/hrms/employee/id-card/settings`;

// Quotation module (own main menu). {id} goes at the end where the URL ends in '/'.
export const API_QUOTATION_LIST_URL = `${API_BASE_URL}/quotation/list`;
// Digital Halkhata: `${API_HALKHATA_URL}/{id}/candidates`, `/{id}/invite`, `/{id}/report`.
export const API_HALKHATA_URL = `${API_BASE_URL}/halkhata`;
// Zakat: `${API_ZAKAT_URL}/report`, `/settings`.
export const API_ZAKAT_URL = `${API_BASE_URL}/zakat`;
export const API_QUOTATION_SHOW_URL = `${API_BASE_URL}/quotation/show/`;
export const API_QUOTATION_STORE_URL = `${API_BASE_URL}/quotation/store`;
export const API_QUOTATION_UPDATE_URL = `${API_BASE_URL}/quotation/update/`;
export const API_QUOTATION_STATUS_URL = `${API_BASE_URL}/quotation/status/`;
export const API_QUOTATION_REVISE_URL = `${API_BASE_URL}/quotation/revise/`;
export const API_QUOTATION_COPY_URL = `${API_BASE_URL}/quotation/copy/`;
// Permanent delete of a rejected or an expired quotation (and its lines).
export const API_QUOTATION_DELETE_URL = `${API_BASE_URL}/quotation/delete/`;
export const API_QUOTATION_PREFILL_URL = `${API_BASE_URL}/quotation/prefill/`;
export const API_QUOTATION_CUSTOMER_MATCH_URL = `${API_BASE_URL}/quotation/customer-match`;
export const API_QUOTATION_SETTINGS_URL = `${API_BASE_URL}/quotation/settings`;
export const API_QUOTATION_REPORT_REGISTER_URL = `${API_BASE_URL}/quotation/reports/register`;
export const API_QUOTATION_REPORT_CONVERSION_URL = `${API_BASE_URL}/quotation/reports/conversion`;
export const API_QUOTATION_REPORT_EXPIRING_URL = `${API_BASE_URL}/quotation/reports/expiring`;
// LPG Business module (own main menu). {id} goes at the end where the URL ends in '/'.
export const API_LPG_CYLINDERS_URL = `${API_BASE_URL}/lpg/cylinders`; // GET list, POST create; POST .../{id} update
export const API_LPG_CYLINDER_STATUS_URL = (id: number | string) => `${API_BASE_URL}/lpg/cylinders/${id}/status`;
export const API_LPG_CYLINDERS_SEED_URL = `${API_BASE_URL}/lpg/cylinders/seed-defaults`; // POST: the default brand x size set
export const API_LPG_CYLINDER_DELETE_URL = (id: number | string) => `${API_BASE_URL}/lpg/cylinders/${id}/delete`;
export const API_LPG_BRANDS_URL = `${API_BASE_URL}/lpg/brands`;
export const API_LPG_SIZES_URL = `${API_BASE_URL}/lpg/sizes`;
export const API_LPG_EXCHANGE_RULES_URL = `${API_BASE_URL}/lpg/exchange-rules`;
export const API_LPG_OPENING_STOCK_URL = `${API_BASE_URL}/lpg/opening-stock`;
export const API_LPG_OWED_OPENING_URL = `${API_BASE_URL}/lpg/owed-opening`;
export const API_LPG_VOUCHERS_URL = `${API_BASE_URL}/lpg/vouchers`; // GET list; GET .../{id}
export const API_LPG_VOUCHER_DELETE_URL = (id: number | string) => `${API_BASE_URL}/lpg/vouchers/${id}/delete`;
export const API_LPG_PURCHASE_URL = `${API_BASE_URL}/lpg/purchase`; // POST; .../{id} update
export const API_LPG_SALE_URL = `${API_BASE_URL}/lpg/sale`;
export const API_LPG_EMPTY_RECEIVED_URL = `${API_BASE_URL}/lpg/empty-received`;
export const API_LPG_EMPTY_RETURNED_URL = `${API_BASE_URL}/lpg/empty-returned`;
export const API_LPG_DAMAGED_URL = `${API_BASE_URL}/lpg/damaged`;
export const API_LPG_SWAP_URL = `${API_BASE_URL}/lpg/swap`;
export const API_LPG_PARTY_OWED_URL = `${API_BASE_URL}/lpg/party-owed`;
export const API_LPG_STOCK_URL = `${API_BASE_URL}/lpg/stock`;
export const API_LPG_DASHBOARD_URL = `${API_BASE_URL}/lpg/dashboard`;
export const API_LPG_REPORT_STOCK_URL = `${API_BASE_URL}/lpg/reports/stock`;
export const API_LPG_REPORT_OTHER_BRAND_EMPTIES_URL = `${API_BASE_URL}/lpg/reports/other-brand-empties`;
export const API_LPG_REPORT_CUSTOMER_OWED_URL = `${API_BASE_URL}/lpg/reports/customer-owed`;
export const API_LPG_REPORT_COMPANY_OWED_URL = `${API_BASE_URL}/lpg/reports/company-owed`;
export const API_LPG_REPORT_DAILY_SALES_URL = `${API_BASE_URL}/lpg/reports/daily-sales`;
export const API_LPG_REPORT_CYLINDER_LEDGER_URL = `${API_BASE_URL}/lpg/reports/cylinder-ledger`;
export const API_EMPLOYEE_STATUS_URL = `${API_BASE_URL}/hrms/employee/status`;
export const API_HRMS_DESIGNATION_LEVEL_LIST_URL = `${API_BASE_URL}/hrms/designation-levels/list`;
export const API_HRMS_DESIGNATION_LEVEL_STORE_URL = `${API_BASE_URL}/hrms/designation-levels/store`;
export const API_HRMS_DESIGNATION_LEVEL_EDIT_URL = `${API_BASE_URL}/hrms/designation-levels/edit`;
export const API_HRMS_DESIGNATION_LEVEL_UPDATE_URL = `${API_BASE_URL}/hrms/designation-levels/update`;
export const API_HRMS_DESIGNATION_LEVEL_DELETE_URL = `${API_BASE_URL}/hrms/designation-levels/delete`;
export const API_HRMS_DESIGNATION_LEVEL_DDL_URL = `${API_BASE_URL}/hrms/designation-levels/ddl`;
export const API_HRMS_DEPARTMENT_LIST_URL = `${API_BASE_URL}/hrms/departments/list`;
export const API_HRMS_DEPARTMENT_STORE_URL = `${API_BASE_URL}/hrms/departments/store`;
export const API_HRMS_DEPARTMENT_EDIT_URL = `${API_BASE_URL}/hrms/departments/edit`;
export const API_HRMS_DEPARTMENT_UPDATE_URL = `${API_BASE_URL}/hrms/departments/update`;
export const API_HRMS_DEPARTMENT_DELETE_URL = `${API_BASE_URL}/hrms/departments/delete`;
export const API_HRMS_DEPARTMENT_DDL_URL = `${API_BASE_URL}/hrms/departments/ddl`;
export const API_HRMS_GRADE_LIST_URL = `${API_BASE_URL}/hrms/grades/list`;
export const API_HRMS_GRADE_STORE_URL = `${API_BASE_URL}/hrms/grades/store`;
export const API_HRMS_GRADE_EDIT_URL = `${API_BASE_URL}/hrms/grades/edit`;
export const API_HRMS_GRADE_UPDATE_URL = `${API_BASE_URL}/hrms/grades/update`;
export const API_HRMS_GRADE_DELETE_URL = `${API_BASE_URL}/hrms/grades/delete`;
export const API_HRMS_SETUP_PURGE_URL = `${API_BASE_URL}/hrms/setup/purge`;
export const API_HRMS_DASHBOARD_URL = `${API_BASE_URL}/hrms/dashboard`;
export const API_HRMS_SEPARATIONS_URL = `${API_BASE_URL}/hrms/separations`;
export const API_HRMS_EMPLOYEE_CAREER_URL = `${API_BASE_URL}/hrms/employee/career`;
export const API_HRMS_PAYSLIP_SMS_URL = `${API_BASE_URL}/hrms/salary/payslip-sms`;
export const API_HRMS_PAY_FILE_URL = `${API_BASE_URL}/hrms/salary/pay-file`;
export const API_HRMS_PAY_ACCOUNT_URL = `${API_BASE_URL}/hrms/employee/pay-account`;
export const API_HRMS_LEAVE_LABOUR_TYPES_URL = `${API_BASE_URL}/hrms/leave/labour-types`;
export const API_HRMS_LEAVE_EARNED_URL = `${API_BASE_URL}/hrms/leave/earned`;
export const API_HRMS_LEAVE_MATERNITY_URL = `${API_BASE_URL}/hrms/leave/maternity`;
export const API_HRMS_EMPLOYEE_PORTAL_URL = `${API_BASE_URL}/hrms/employee/portal`;
export const API_HRMS_EMPLOYEE_PROFILE_URL = `${API_BASE_URL}/hrms/employee/profile`;
export const API_HRMS_GRADE_DDL_URL = `${API_BASE_URL}/hrms/grades/ddl`;
export const API_HRMS_GRADE_APPLY_STRUCTURE_URL = `${API_BASE_URL}/hrms/grades`;
export const API_HRMS_DESIGNATION_LIST_URL = `${API_BASE_URL}/hrms/designations/list`;
export const API_HRMS_DESIGNATION_STORE_URL = `${API_BASE_URL}/hrms/designations/store`;
export const API_HRMS_DESIGNATION_EDIT_URL = `${API_BASE_URL}/hrms/designations/edit`;
export const API_HRMS_DESIGNATION_UPDATE_URL = `${API_BASE_URL}/hrms/designations/update`;
export const API_HRMS_DESIGNATION_DELETE_URL = `${API_BASE_URL}/hrms/designations/delete`;
export const API_HRMS_DESIGNATION_DDL_URL = `${API_BASE_URL}/hrms/designations/ddl`;
export const API_FULL_SALARY_PAYMENT_URL = `${API_BASE_URL}/hrms/salary-payment-full`;

// Employee Loan Routes
export const API_EMPLOYEE_LOAN_DISBURSEMENT_URL = `${API_BASE_URL}/hrms/loan/disbursement`;
export const API_EMPLOYEE_LOAN_SEARCH_URL = `${API_BASE_URL}/hrms/loan/search`;
export const API_EMPLOYEE_LOAN_UPDATE_URL = `${API_BASE_URL}/hrms/loan/update`;
export const API_EMPLOYEE_LOAN_LEDGER_URL = `${API_BASE_URL}/hrms/loan/ledger`;
export const API_EMPLOYEE_LOAN_BALANCE_URL = `${API_BASE_URL}/hrms/loan/balance`;



// Salary Routes
export const API_SALARY_VIEW_URL = `${API_BASE_URL}/hrms/salary-view`;
export const API_SALARY_GENERATE_URL = `${API_BASE_URL}/hrms/salary-generate`;
export const API_SALARY_ATTENDANCE_GAPS_URL = `${API_BASE_URL}/hrms/salary-attendance-gaps`;
export const API_SALARY_SHEET_URL = `${API_BASE_URL}/hrms/salary-sheet`;
export const API_SALARY_SHEET_YEARLY_URL = `${API_BASE_URL}/hrms/salary-sheet-yearly`;
export const API_SALARY_SHEET_PRINT_URL = `${API_BASE_URL}/hrms/salary-sheet-print`;
export const API_SALARY_DEPARTMENT_COST_URL = `${API_BASE_URL}/hrms/salary-department-cost`;
export const API_DAILY_COST_VS_PRODUCTION_URL = `${API_BASE_URL}/hrms/reports/daily-cost-vs-production`;
export const API_GENERAL_DUTY_BALANCE_URL = `${API_BASE_URL}/hrms/reports/general-duty-balance`;
export const API_SALARY_WAGE_SHEET_URL = `${API_BASE_URL}/hrms/salary-wage-sheet`;
export const API_SALARY_WAGE_SHEET_LOCK_URL = `${API_BASE_URL}/hrms/salary-wage-sheet/lock`;
export const API_SALARY_WAGE_SHEET_UNLOCK_URL = `${API_BASE_URL}/hrms/salary-wage-sheet/unlock`;
export const API_SALARY_WAGE_SHEET_POST_URL = `${API_BASE_URL}/hrms/salary-wage-sheet/post`;
export const API_SALARY_SHEET_UPDATE_URL = `${API_BASE_URL}/hrms/salary-sheet-update`;
export const API_SALARY_SHEET_ROW_DELETE_URL = `${API_BASE_URL}/hrms/salary-sheet-row-delete`;

// Flexible salary components -- pay heads as data, not columns.
export const API_HRMS_SALARY_COMPONENT_LIST_URL = `${API_BASE_URL}/hrms/salary/components`;
export const API_HRMS_SALARY_COMPONENT_DDL_URL = `${API_BASE_URL}/hrms/salary/components/ddl`;
export const API_HRMS_SALARY_COMPONENT_EDIT_URL = `${API_BASE_URL}/hrms/salary/components/edit`;
export const API_HRMS_SALARY_COMPONENT_STORE_URL = `${API_BASE_URL}/hrms/salary/components/store`;
export const API_HRMS_SALARY_COMPONENT_UPDATE_URL = `${API_BASE_URL}/hrms/salary/components/update`;
export const API_HRMS_SALARY_COMPONENT_STATUS_URL = `${API_BASE_URL}/hrms/salary/components/status`;
export const API_HRMS_SALARY_COMPONENT_DELETE_URL = `${API_BASE_URL}/hrms/salary/components/delete`;

// Salary structures -- reusable templates of pay heads.
export const API_HRMS_SALARY_STRUCTURE_LIST_URL = `${API_BASE_URL}/hrms/salary/structures`;
export const API_HRMS_SALARY_STRUCTURE_DDL_URL = `${API_BASE_URL}/hrms/salary/structures/ddl`;
export const API_HRMS_SALARY_STRUCTURE_EDIT_URL = `${API_BASE_URL}/hrms/salary/structures/edit`;
export const API_HRMS_SALARY_STRUCTURE_STORE_URL = `${API_BASE_URL}/hrms/salary/structures/store`;
export const API_HRMS_SALARY_STRUCTURE_UPDATE_URL = `${API_BASE_URL}/hrms/salary/structures/update`;
export const API_HRMS_SALARY_STRUCTURE_STATUS_URL = `${API_BASE_URL}/hrms/salary/structures/status`;
export const API_HRMS_SALARY_STRUCTURE_DELETE_URL = `${API_BASE_URL}/hrms/salary/structures/delete`;

// An employee's own salary history -- append-only, effective dated.
export const API_HRMS_SALARY_EMPLOYEE_REVISION_URL = `${API_BASE_URL}/hrms/salary/employees`;

// Component payroll (Phase 2). Refused with 409 on a branch whose engine flag
// is not 'components'.
export const API_HRMS_SALARY_ENGINE_URL = `${API_BASE_URL}/hrms/salary/engine`;
export const API_HRMS_SALARY_PREVIEW_URL = `${API_BASE_URL}/hrms/salary/preview`;
export const API_HRMS_SALARY_GENERATE_V2_URL = `${API_BASE_URL}/hrms/salary/generate-v2`;

export const API_FESTIVAL_BONUS_VIEW_URL = `${API_BASE_URL}/hrms/festival-bonus-view`;
export const API_FESTIVAL_BONUS_GENERATE_URL = `${API_BASE_URL}/hrms/festival-bonus-generate`;
export const API_FESTIVAL_BONUS_SHEET_URL = `${API_BASE_URL}/hrms/festival-bonus-sheet`;
export const API_FESTIVAL_BONUS_SHEET_PRINT_URL = `${API_BASE_URL}/hrms/festival-bonus-sheet-print`;
export const API_FESTIVAL_BONUS_SHEET_UPDATE_URL = `${API_BASE_URL}/hrms/festival-bonus-sheet-update`;
export const API_FESTIVAL_BONUS_PAYMENT_URL = `${API_BASE_URL}/hrms/festival-bonus-payment`;

// Attendance Management Routes
export const API_ATTENDANCE_SHIFT_LIST_URL = `${API_BASE_URL}/hrms/attendance/shifts`;
export const API_ATTENDANCE_SHIFT_STORE_URL = `${API_BASE_URL}/hrms/attendance/shifts/store`;
export const API_ATTENDANCE_SHIFT_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/shifts/update`;
export const API_ATTENDANCE_SHIFT_DELETE_URL = `${API_BASE_URL}/hrms/attendance/shifts/delete`;
export const API_ATTENDANCE_POLICY_LIST_URL = `${API_BASE_URL}/hrms/attendance/policies`;
export const API_ATTENDANCE_RULES_URL = `${API_BASE_URL}/hrms/attendance/rules`;
export const API_ATTENDANCE_POLICY_STORE_URL = `${API_BASE_URL}/hrms/attendance/policies/store`;
export const API_ATTENDANCE_POLICY_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/policies/update`;
export const API_ATTENDANCE_POLICY_DELETE_URL = `${API_BASE_URL}/hrms/attendance/policies/delete`;
export const API_ATTENDANCE_SHIFT_ROSTER_LIST_URL = `${API_BASE_URL}/hrms/attendance/shift-rosters`;
export const API_ATTENDANCE_SHIFT_ROSTER_STORE_URL = `${API_BASE_URL}/hrms/attendance/shift-rosters/store`;
export const API_ATTENDANCE_SHIFT_ROSTER_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/shift-rosters/update`;
export const API_ATTENDANCE_SHIFT_ROSTER_DELETE_URL = `${API_BASE_URL}/hrms/attendance/shift-rosters/delete`;
export const API_ATTENDANCE_SHIFT_ROSTER_ROTATION_URL = `${API_BASE_URL}/hrms/attendance/shift-rosters/rotation`;
export const API_ATTENDANCE_WEEKLY_HOLIDAY_LIST_URL = `${API_BASE_URL}/hrms/attendance/weekly-holidays`;
export const API_ATTENDANCE_WEEKLY_HOLIDAY_STORE_URL = `${API_BASE_URL}/hrms/attendance/weekly-holidays/store`;
export const API_ATTENDANCE_WEEKLY_HOLIDAY_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/weekly-holidays/update`;
export const API_ATTENDANCE_WEEKLY_HOLIDAY_DELETE_URL = `${API_BASE_URL}/hrms/attendance/weekly-holidays/delete`;
export const API_ATTENDANCE_HOLIDAY_LIST_URL = `${API_BASE_URL}/hrms/attendance/holidays`;
export const API_ATTENDANCE_HOLIDAY_STORE_URL = `${API_BASE_URL}/hrms/attendance/holidays/store`;
export const API_ATTENDANCE_HOLIDAY_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/holidays/update`;
export const API_ATTENDANCE_HOLIDAY_DELETE_URL = `${API_BASE_URL}/hrms/attendance/holidays/delete`;
export const API_ATTENDANCE_LEAVE_TYPE_LIST_URL = `${API_BASE_URL}/hrms/attendance/leave-types`;
export const API_ATTENDANCE_LEAVE_TYPE_STORE_URL = `${API_BASE_URL}/hrms/attendance/leave-types/store`;
export const API_ATTENDANCE_LEAVE_TYPE_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/leave-types/update`;
export const API_ATTENDANCE_LEAVE_TYPE_DELETE_URL = `${API_BASE_URL}/hrms/attendance/leave-types/delete`;
export const API_ATTENDANCE_ENTRY_LIST_URL = `${API_BASE_URL}/hrms/attendance/entries`;
export const API_ATTENDANCE_ENTRY_REPORT_URL = `${API_BASE_URL}/hrms/attendance/entries/report`;
export const API_ATTENDANCE_AUDIT_HISTORY_URL = `${API_BASE_URL}/hrms/attendance/entries/audit-history`;
export const API_ATTENDANCE_MONTHLY_SUMMARY_URL = `${API_BASE_URL}/hrms/attendance/monthly-summary`;
export const API_ATTENDANCE_ENTRY_STORE_URL = `${API_BASE_URL}/hrms/attendance/entries/store`;
export const API_ATTENDANCE_ENTRY_BULK_STORE_URL = `${API_BASE_URL}/hrms/attendance/entries/bulk-store`;
export const API_ATTENDANCE_ENTRY_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/entries/update`;
export const API_ATTENDANCE_ENTRY_APPROVE_URL = `${API_BASE_URL}/hrms/attendance/entries/approve`;
export const API_ATTENDANCE_ENTRY_BULK_CLEAR_URL = `${API_BASE_URL}/hrms/attendance/entries/bulk-clear`;
export const API_ATTENDANCE_ENTRY_DELETE_URL = `${API_BASE_URL}/hrms/attendance/entries/delete`;
export const API_ATTENDANCE_LEAVE_APPLICATION_LIST_URL = `${API_BASE_URL}/hrms/attendance/leave-applications`;
export const API_ATTENDANCE_LEAVE_APPLICATION_STORE_URL = `${API_BASE_URL}/hrms/attendance/leave-applications/store`;
export const API_ATTENDANCE_LEAVE_APPLICATION_APPROVE_URL = `${API_BASE_URL}/hrms/attendance/leave-applications/approve`;
export const API_ATTENDANCE_LEAVE_BALANCE_URL = `${API_BASE_URL}/hrms/attendance/leave-balances`;

// ADMS face terminals: the registered devices, the employees enrolled on each,
// and the codes nobody has claimed yet. The terminals themselves push to
// /iclock/* with no login -- that address is not called from the browser.
export const API_HRMS_ATTENDANCE_DEVICES_URL = `${API_BASE_URL}/hrms/attendance/devices`;
export const API_HRMS_ATTENDANCE_DEVICE_STORE_URL = `${API_BASE_URL}/hrms/attendance/devices/store`;
export const API_HRMS_ATTENDANCE_DEVICE_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/devices/update/`;
export const API_HRMS_ATTENDANCE_DEVICE_STATUS_URL = `${API_BASE_URL}/hrms/attendance/devices/status/`;
export const API_HRMS_ATTENDANCE_DEVICE_EMPLOYEES_URL = `${API_BASE_URL}/hrms/attendance/devices/`;
export const API_HRMS_ATTENDANCE_DEVICE_PUNCHES_URL = `${API_BASE_URL}/hrms/attendance/devices/`;
export const API_HRMS_ATTENDANCE_DEVICE_COMMANDS_URL = `${API_BASE_URL}/hrms/attendance/devices/`;
export const API_HRMS_ATTENDANCE_DEVICE_COMMAND_URL = `${API_BASE_URL}/hrms/attendance/devices/`;
export const API_HRMS_ATTENDANCE_MAPPING_URL = `${API_BASE_URL}/hrms/attendance/devices/`;
export const API_HRMS_ATTENDANCE_MAPPING_DELETE_URL = `${API_BASE_URL}/hrms/attendance/devices/map/delete/`;
export const API_HRMS_ATTENDANCE_MAPPING_UPDATE_URL = `${API_BASE_URL}/hrms/attendance/devices/map/update/`;
export const API_HRMS_ATTENDANCE_MAPPING_COPY_URL = `${API_BASE_URL}/hrms/attendance/devices/map/copy/`;
export const API_HRMS_ATTENDANCE_DEVICE_SETTINGS_URL = `${API_BASE_URL}/hrms/attendance/devices/settings`;
export const API_HRMS_ATTENDANCE_UNMATCHED_URL = `${API_BASE_URL}/hrms/attendance/unmatched-punches`;
export const API_HRMS_ATTENDANCE_UNMATCHED_ASSIGN_URL = `${API_BASE_URL}/hrms/attendance/unmatched-punches/assign`;
export const API_HRMS_ATTENDANCE_UNMATCHED_DELETE_URL = `${API_BASE_URL}/hrms/attendance/unmatched-punches/delete`;
export const API_HRMS_ATTENDANCE_PUNCHES_REBUILD_URL = `${API_BASE_URL}/hrms/attendance/punches/rebuild`;


// Real Estate Area url
export const API_PROJECT_STORE_URL = `${API_BASE_URL}/real-estate/projects`;
export const API_PROJECT_EDIT_URL = `${API_BASE_URL}/real-estate/projects/edit`;
export const API_PROJECT_UPDATE_URL = `${API_BASE_URL}/real-estate/projects/update`;
export const API_PROJECT_DELETE_URL = `${API_BASE_URL}/real-estate/projects/delete`;
export const API_PROJECT_LIST_URL = `${API_BASE_URL}/real-estate/projects/list`;
export const API_PROJECT_DDL_LIST_URL = `${API_BASE_URL}/real-estate/projects/ddl`;

// Real Estate Building url
export const API_BUILDING_STORE_URL = `${API_BASE_URL}/real-estate/buildings`;
export const API_BUILDING_EDIT_URL = `${API_BASE_URL}/real-estate/buildings/edit`;
export const API_BUILDING_UPDATE_URL = `${API_BASE_URL}/real-estate/buildings/update`;
export const API_BUILDING_DELETE_URL = `${API_BASE_URL}/real-estate/buildings/delete`;
export const API_BUILDING_LIST_URL = `${API_BASE_URL}/real-estate/buildings/list`;
export const API_BUILDING_DDL_LIST_URL = `${API_BASE_URL}/real-estate/buildings/ddl`;

// Project expense — a cash payment that says which project and which building
// the money went to. Its own endpoints; the ordinary payment screens are
// untouched by it.
export const API_PROJECT_EXPENSE_ACCOUNTS_DDL_URL = `${API_BASE_URL}/real-estate/project-expense/accounts/ddl`;
export const API_PROJECT_EXPENSE_PROJECTS_DDL_URL = `${API_BASE_URL}/real-estate/project-expense/projects/ddl`;
export const API_PROJECT_EXPENSE_BUILDINGS_DDL_URL = `${API_BASE_URL}/real-estate/project-expense/buildings/ddl`;
export const API_PROJECT_EXPENSE_STORE_URL = `${API_BASE_URL}/real-estate/project-expense/store`;
export const API_PROJECT_EXPENSE_EDIT_URL = `${API_BASE_URL}/real-estate/project-expense/edit`;
export const API_PROJECT_EXPENSE_UPDATE_URL = `${API_BASE_URL}/real-estate/project-expense/update`;
export const API_PROJECT_EXPENSE_REMARKS_SUGGESTIONS_URL = `${API_BASE_URL}/real-estate/project-expense/remarks/suggestions`;

// Project income — a cash receipt that says which project and which building
// earned the money. The mirror of project expense, and its own screen rather
// than a variant of Cash Received, which is left exactly as it is.
export const API_PROJECT_INCOME_ACCOUNTS_DDL_URL = `${API_BASE_URL}/real-estate/project-income/accounts/ddl`;
export const API_PROJECT_INCOME_PROJECTS_DDL_URL = `${API_BASE_URL}/real-estate/project-income/projects/ddl`;
export const API_PROJECT_INCOME_BUILDINGS_DDL_URL = `${API_BASE_URL}/real-estate/project-income/buildings/ddl`;
export const API_PROJECT_INCOME_STORE_URL = `${API_BASE_URL}/real-estate/project-income/store`;
export const API_PROJECT_INCOME_EDIT_URL = `${API_BASE_URL}/real-estate/project-income/edit`;
export const API_PROJECT_INCOME_UPDATE_URL = `${API_BASE_URL}/real-estate/project-income/update`;
export const API_PROJECT_INCOME_REMARKS_SUGGESTIONS_URL = `${API_BASE_URL}/real-estate/project-income/remarks/suggestions`;

// Project purchase — material bought for a project and its buildings. One
// Purchase ledger line per building, so a building can be asked what it cost.
export const API_PROJECT_PURCHASE_STORE_URL = `${API_BASE_URL}/real-estate/project-purchase/store`;
export const API_PROJECT_PURCHASE_EDIT_URL = `${API_BASE_URL}/real-estate/project-purchase/edit`;
export const API_PROJECT_PURCHASE_UPDATE_URL = `${API_BASE_URL}/real-estate/project-purchase/update`;
export const API_PROJECT_PURCHASE_ORDER_PREFILL_URL = `${API_BASE_URL}/real-estate/project-purchase/order-prefill`;
export const API_PROJECT_LABOUR_STORE_URL = `${API_BASE_URL}/real-estate/project-labour/store`;
export const API_PROJECT_LABOUR_EDIT_URL = `${API_BASE_URL}/real-estate/project-labour/edit`;
export const API_PROJECT_LABOUR_UPDATE_URL = `${API_BASE_URL}/real-estate/project-labour/update`;
export const API_UNIT_HANDOVER_BUILDINGS_URL = `${API_BASE_URL}/real-estate/unit-handover/buildings`;
export const API_UNIT_HANDOVER_UNITS_URL = `${API_BASE_URL}/real-estate/unit-handover/units`;
export const API_UNIT_HANDOVER_COMPLETE_URL = `${API_BASE_URL}/real-estate/unit-handover/complete`;
export const API_UNIT_HANDOVER_LANDOWNER_URL = `${API_BASE_URL}/real-estate/unit-handover/landowner`;
export const API_UNIT_HANDOVER_STORE_URL = `${API_BASE_URL}/real-estate/unit-handover/store`;
export const API_UNIT_HANDOVER_REVERSE_URL = `${API_BASE_URL}/real-estate/unit-handover/reverse`;
export const API_UNIT_HANDOVER_TRUE_UP_URL = `${API_BASE_URL}/real-estate/unit-handover/true-up`;
export const API_UNIT_HANDOVER_LETTER_URL = `${API_BASE_URL}/real-estate/unit-handover/letter`;

// Unit Fittings (real estate step 8): default fittings per flat and the change charge.
export const API_RE_FITTING_CATALOGUE_URL = `${API_BASE_URL}/real-estate/fittings/catalogue`;
export const API_RE_FITTING_TEMPLATES_URL = `${API_BASE_URL}/real-estate/fittings/templates`;
export const API_RE_FITTING_TEMPLATE_SAVE_URL = `${API_BASE_URL}/real-estate/fittings/templates/save`;
export const API_RE_FITTING_TEMPLATE_DELETE_URL = `${API_BASE_URL}/real-estate/fittings/templates/delete`;
export const API_RE_FITTING_BUILDINGS_URL = `${API_BASE_URL}/real-estate/fittings/buildings`;
export const API_RE_FITTING_UNITS_URL = `${API_BASE_URL}/real-estate/fittings/units`;
export const API_RE_FITTING_APPLY_URL = `${API_BASE_URL}/real-estate/fittings/apply`;
export const API_RE_FITTING_CLEAR_URL = `${API_BASE_URL}/real-estate/fittings/clear`;
export const API_RE_FITTING_UNIT_URL = `${API_BASE_URL}/real-estate/fittings/unit`;
export const API_RE_FITTING_UNIT_SAVE_URL = `${API_BASE_URL}/real-estate/fittings/unit/save`;

// What each project and each building has cost. Under the real-estate prefix
// rather than with the other reports, because they read the real-estate
// dimension tables and mean nothing to a branch that has none.
export const API_REPORT_PROJECT_SUMMARY_URL = `${API_BASE_URL}/real-estate/reports/project-summary`;
export const API_REPORT_PROJECT_BUILDING_DETAIL_URL = `${API_BASE_URL}/real-estate/reports/building-detail`;
export const API_REPORT_PROJECT_UNTAGGED_URL = `${API_BASE_URL}/real-estate/reports/untagged-expense`;

// What each project has earned. A report of its own rather than columns on the
// cost one, where every figure is something spent.
export const API_REPORT_PROJECT_INCOME_SUMMARY_URL = `${API_BASE_URL}/real-estate/reports/income-summary`;
export const API_REPORT_PROJECT_INCOME_DETAIL_URL = `${API_BASE_URL}/real-estate/reports/income-detail`;
export const API_REPORT_PROJECT_INCOME_UNTAGGED_URL = `${API_BASE_URL}/real-estate/reports/untagged-income`;
export const API_REPORT_UNIT_PROFIT_URL = `${API_BASE_URL}/real-estate/reports/unit-profit`;
export const API_REPORT_BUYER_DUES_URL = `${API_BASE_URL}/real-estate/reports/buyer-dues`;

// The developer's front page. One call, because the pieces agree with each
// other: inventory and the sales book are standing positions, the takings band
// is ranged, and both are summed on the server from the same payment rule the
// sold-units screen uses.
export const API_REAL_ESTATE_DASHBOARD_URL = `${API_BASE_URL}/real-estate/reports/dashboard`;

// The trader's front page, and it carries only what the shop's page cannot
// answer: what the godown is worth, both sides of the money, the month's gross
// profit and the lines that made it. Today's sales, purchase and cash, and the
// month-by-month chart, come from the endpoints the shop dashboard already
// calls — so those tiles read identically on both pages.
//
// ⚠️ ONE PAYLOAD, TWO KINDS OF FIGURE. Stock value and the two ageing columns
// are positions on the `to` date and ignore `from`; the profit bands honour the
// range. The screen says which is which where they are read.
export const API_TRADING_DASHBOARD_URL = `${API_BASE_URL}/trading/reports/dashboard`;
// Business Insights: GET .../{growth|expenses|cash|dues|stock|compare}
export const API_BUSINESS_INSIGHTS_URL = `${API_BASE_URL}/reports/insights`;

// Real Estate Flat url
export const API_FLAT_STORE_URL = `${API_BASE_URL}/real-estate/flats`;
export const API_FLAT_EDIT_URL = `${API_BASE_URL}/real-estate/flats/edit`;
export const API_FLAT_UPDATE_URL = `${API_BASE_URL}/real-estate/flats/update`;
export const API_FLAT_DELETE_URL = `${API_BASE_URL}/real-estate/flats/delete`;
export const API_FLAT_LIST_URL = `${API_BASE_URL}/real-estate/flats/list`;
export const API_FLAT_DDL_LIST_URL = `${API_BASE_URL}/real-estate/flats/ddl`;
export const API_FLAT_LAYOUT_URL = `${API_BASE_URL}/real-estate/buildings/`;

// Real Estate Flat url
export const API_UNIT_LIST_URL = `${API_BASE_URL}/real-estate/units/list`;
export const API_UNIT_STORE_URL = `${API_BASE_URL}/real-estate/units`;
export const API_UNIT_EDIT_URL = `${API_BASE_URL}/real-estate/units/edit`;
export const API_UNIT_UPDATE_URL = `${API_BASE_URL}/real-estate/units/update`;
export const API_UNIT_DELETE_URL = `${API_BASE_URL}/real-estate/units/delete`;
export const API_UNIT_DDL_LIST_URL = `${API_BASE_URL}/real-estate/units/ddl`;
export const API_PARKING_DDL_LIST_URL = `${API_BASE_URL}/real-estate/parking/ddl`;
export const API_UNIT_CHARGE_DDL_LIST_URL = `${API_BASE_URL}/real-estate/units/charge-types/ddl`;

// Real Estate Unit Charge Types url
export const API_UNIT_CHARGE_TYPE_STORE_URL = `${API_BASE_URL}/real-estate/units/unit-charge-types`;
export const API_UNIT_CHARGE_TYPE_LIST_URL = `${API_BASE_URL}/real-estate/units/unit-charge-types/list`;
export const API_UNIT_CHARGE_TYPE_EDIT_URL = `${API_BASE_URL}/real-estate/units/unit-charge-types/edit`;
// export const API_UNIT_STORE_URL = `${API_BASE_URL}/real-estate/units`;
// export const API_UNIT_EDIT_URL = `${API_BASE_URL}/real-estate/units/edit`;
// export const API_UNIT_UPDATE_URL = `${API_BASE_URL}/real-estate/units/update`;
// export const API_UNIT_DDL_LIST_URL = `${API_BASE_URL}/real-estate/units/ddl`; 

// Unit Sale Routes
export const API_UNIT_SALE_STORE_URL = `${API_BASE_URL}/real-estate/unit/sales`;
export const API_UNIT_SALE_DDL_URL = `${API_BASE_URL}/real-estate/unit-sale/ddl`;
export const API_UNIT_SALE_SUMMARY_URL = `${API_BASE_URL}/real-estate/unit-sale/summary`;
// Correcting a sale already on the books — suffix the sale id. The buyer and
// the flat are not sent back: the server reads those off the sale, because both
// are printed on papers the buyer already holds.
export const API_UNIT_SALE_EDIT_URL = `${API_BASE_URL}/real-estate/unit-sale/edit/`;
export const API_UNIT_SALE_UPDATE_URL = `${API_BASE_URL}/real-estate/unit-sale/update/`;
// Withdrawing a sale — the wrong buyer or the wrong flat, which the edit above
// refuses. Suffix the sale id. Sends the voucher to the recycle bin, so it is
// undone by restoring the voucher rather than by another call here.
export const API_UNIT_SALE_CANCEL_URL = `${API_BASE_URL}/real-estate/unit-sale/cancel/`;
export const API_UNIT_SALE_SOLD_UNITS_URL = `${API_BASE_URL}/real-estate/unit-sale/sold-units`;
// The sales summary report. Its own endpoint rather than the sold-units list
// above, because it answers to its own permission: reading what every buyer of
// a project paid is not handed out with the right to enter a sale.
export const API_REAL_ESTATE_SALES_SUMMARY_URL = `${API_BASE_URL}/real-estate/reports/sales-summary`;
export const API_REAL_ESTATE_BUYER_LEDGER_URL = `${API_BASE_URL}/real-estate/unit-sale/buyer-ledger`;
export const API_UNIT_SALE_ALLOTMENT_LETTER_URL = `${API_BASE_URL}/real-estate/unit-sale/allotment-letter/`;
// One buyer's nominee list while the booking is still being typed — suffix the
// customer's chart-of-account id, the same value the sale is saved with.
export const API_UNIT_SALE_CUSTOMER_NOMINEES_URL = `${API_BASE_URL}/real-estate/unit-sale/customer/`;
// The booking form of one sale, versioned on its own series: suffix the sale id
// for the DEMO, 'generate/<id>' to issue, '<id>/print/<n>' to reprint B-n.
export const API_UNIT_SALE_BOOKING_FORM_URL = `${API_BASE_URL}/real-estate/unit-sale/booking-form/`;
// The scanned deed of one sale: POST to attach or replace, GET to read, DELETE
// to remove. Suffix the sale id, then '/documents'. Also the stem for a sale's
// nominees -- suffix the sale id, then '/nominees'.
export const API_UNIT_SALE_DOCUMENTS_URL = `${API_BASE_URL}/real-estate/unit-sale/`;

// In-app pop-up messaging
export const API_IN_APP_MESSAGE_SYNC_URL = `${API_BASE_URL}/in-app-messages/sync`;
export const API_IN_APP_MESSAGE_EVENTS_URL = `${API_BASE_URL}/in-app-messages/events`;
export const API_ADMIN_IN_APP_MESSAGE_URL = `${API_BASE_URL}/admin/in-app-messages`;
export const API_ADMIN_IN_APP_MESSAGE_UPLOAD_URL = `${API_BASE_URL}/admin/in-app-messages/upload-image`;
export const API_UNIT_SALE_INSTALLMENT_CREATE_URL = `${API_BASE_URL}/real-estate/unit-sale/installment-create`;
export const API_UNIT_SALE_INSTALLMENT_UPDATE_URL = `${API_BASE_URL}/real-estate/unit-sale/installment-update`;







// Labour setup — the categories and items a labour bill is built from.
export const API_LABOUR_CATEGORY_LIST_URL = `${API_BASE_URL}/labour-setup/categories`;
export const API_LABOUR_CATEGORY_DDL_URL = `${API_BASE_URL}/labour-setup/categories/ddl`;
export const API_LABOUR_CATEGORY_STORE_URL = `${API_BASE_URL}/labour-setup/categories/store`;
export const API_LABOUR_CATEGORY_UPDATE_URL = `${API_BASE_URL}/labour-setup/categories/update`;
export const API_LABOUR_CATEGORY_DELETE_URL = `${API_BASE_URL}/labour-setup/categories/delete`;
export const API_LABOUR_CATEGORY_STATUS_URL = `${API_BASE_URL}/labour-setup/categories/status`;
export const API_LABOUR_ITEM_LIST_URL = `${API_BASE_URL}/labour-setup/items`;
export const API_LABOUR_ITEM_STORE_URL = `${API_BASE_URL}/labour-setup/items/store`;
export const API_LABOUR_ITEM_UPDATE_URL = `${API_BASE_URL}/labour-setup/items/update`;
export const API_LABOUR_ITEM_DELETE_URL = `${API_BASE_URL}/labour-setup/items/delete`;
export const API_LABOUR_ITEM_STATUS_URL = `${API_BASE_URL}/labour-setup/items/status`;


// Hotel setup — buildings, floors, room types, and the rooms and seats inside
// them. One stem per table; the screens suffix /ddl, /store, /update/{id},
// /delete/{id} and /edit/{id} onto it, the way the labour setup screens do.
export const API_HOTEL_BUILDING_URL = `${API_BASE_URL}/hotel-setup/buildings`;
export const API_HOTEL_FLOOR_URL = `${API_BASE_URL}/hotel-setup/floors`;
export const API_HOTEL_ROOM_TYPE_URL = `${API_BASE_URL}/hotel-setup/room-types`;

/**
 * What a room offers -- the tick list behind the room form.
 *
 * ⚠️ THE COMPANY'S, not a property's, and that is why nothing here takes a
 * branch. A company running two hotels ticks "air conditioning" on rooms in
 * both, and two lists would be two spellings of one word within a season.
 */
export const API_HOTEL_FACILITY_URL = `${API_BASE_URL}/hotel-setup/facilities`;

/**
 * The parts of a day a hall is let for (§4.2).
 *
 * A room is sold by the night; a hall by the slot, and the same hall earns
 * twice on one date. Two slots that share an hour could both be sold for one
 * date -- the unique key counts (resource, date, slot) and cannot see the
 * clash -- so the server refuses an overlapping pair when they are DEFINED.
 */
export const API_HOTEL_SLOT_URL = `${API_BASE_URL}/hotel-setup/slots`;
// Also the stem for /types (the kinds a resource may be), /{id}/seats,
// /seats/update/{id} — where one bed is priced on its own — and /bulk-store,
// which is the same form as /store with a run of numbers in place of one.
export const API_HOTEL_RESOURCE_URL = `${API_BASE_URL}/hotel-setup/resources`;
// The whole property in one answer, for the elevation grid. Its own endpoint
// because the resources list paginates at ten, and a floor plan cannot be read
// ten rooms at a time.
export const API_HOTEL_LAYOUT_URL = `${API_BASE_URL}/hotel-setup/layout`;

/**
 * Buying what the hotel is furnished with — beds, chairs, a generator.
 *
 * ⚠️ It is numbered as a PURCHASE: the server gives it the Purchase Invoice
 * number (`4-...`) from the same generator every purchase uses, so it sits in
 * the purchase series. Only the asset head it debits is new. Nothing here
 * touches stock.
 */
export const API_HOTEL_ASSET_PURCHASE_URL = `${API_BASE_URL}/hotel-setup/asset-purchases`;
// Employee Purchase Advance: /list, /statement, /give, /settle.
export const API_PURCHASE_ADVANCE_URL = `${API_BASE_URL}/purchase-advance`;
// The asset heads, level 4, under Assets. Read from the chart of accounts
// rather than the fixed-asset module's categories: an asset head is what the
// ledger understands, and the two are not the same list.
export const API_HOTEL_ASSET_PURCHASE_ACCOUNTS_URL = `${API_HOTEL_ASSET_PURCHASE_URL}/accounts/ddl`;
// The catalogue a line is picked from. `asset_items`, not products: a chair is
// not stock, and its category is what decides the head the line debits.
export const API_HOTEL_ASSET_PURCHASE_ITEMS_URL = `${API_HOTEL_ASSET_PURCHASE_URL}/items/ddl`;

// The hotel's Payment Entry — one head paid from cash or a bank. It writes the
// same `2-` payment voucher the accounts Cash Payment and Bank Payment screens
// write, with the clerk's own number kept in manual_voucher_no.
export const API_HOTEL_PAYMENT_ENTRY_URL = `${API_BASE_URL}/hotel-setup/payment-entries/store`;

// The hotel's Received Entry — the mirror of the payment one: money in, against
// one head. It writes the accounts' `1-` receipt voucher.
export const API_HOTEL_RECEIVED_ENTRY_URL = `${API_BASE_URL}/hotel-setup/received-entries/store`;

// The List button on those screens and on Asset Purchase: one month's vouchers
// of one kind -- append /payment, /received or /asset. See VoucherListController.
export const API_HOTEL_VOUCHER_LIST_URL = `${API_BASE_URL}/hotel-setup/vouchers`;

// Bookings. The stem suffixes /store, /edit/{id}, /cancel/{id}, and — for the
// second stage of the form, on the day the guests arrive — /allotment/{id} and
// /allot/{id}.
export const API_HOTEL_BOOKING_URL = `${API_BASE_URL}/hotel-setup/bookings`;
// ⚠️ ADVISORY. What is free at the moment it is asked, and never a hold on
// anything — two clerks can both be told the same room is free and both be
// right. The bed is claimed by a unique key when the booking is saved.
export const API_HOTEL_BOOKING_AVAILABILITY_URL = `${API_BASE_URL}/hotel-setup/bookings/availability`;

/**
 * What is free in the HALLS on one date, sitting by sitting.
 *
 * Its own endpoint because it is a different question: a room is asked about
 * over a RANGE and answered per room; a hall on ONE DATE and answered per
 * sitting -- the morning free while the evening is a wedding is one hall with
 * two answers.
 */
export const API_HOTEL_HALL_URL = `${API_BASE_URL}/hotel-setup/bookings/halls`;
// The folio — screen 5. The stem suffixes /{id}, /{id}/bill, /{id}/charge and
// /{id}/receive.
//
// ⚠️ Every one of the three writes answers with the WHOLE folio again rather
// than with what it wrote. What was charged and what was paid are two different
// questions, and a screen that patched one of them in place would eventually
// show a bill and a balance from two different moments.
export const API_HOTEL_FOLIO_URL = `${API_BASE_URL}/hotel-setup/bookings/folio`;

// Check-out — screen 6. The stem suffixes /{id}, read and written.
//
// ⚠️ The GET is a PLAN, not a record: it says what the button would do on the
// departure date it is given, and its balance counts the nights that are not
// on the bill yet. Read it again whenever that date changes, or the desk is
// shown a figure for a day the guest is not leaving on.
export const API_HOTEL_CHECKOUT_URL = `${API_BASE_URL}/hotel-setup/bookings/checkout`;

// Who an unpaid balance can be carried to.
//
// ⚠️ Answers cust_party_infos.id. NOT interchangeable with the coa4 ids the
// chart dropdowns return — billed_to_party_id points at the party master.
export const API_HOTEL_PARTY_URL = `${API_BASE_URL}/hotel-setup/bookings/parties`;

// Has this telephone number stayed here before?
//
// ⚠️ Answers a name and a count of stays. NOT a national id -- the register
// it reads carries them, and nothing on the booking form needs one.
export const API_HOTEL_GUEST_URL = `${API_BASE_URL}/hotel-setup/bookings/guest`;

// Where money may be taken — this company's own cash and bank heads.
//
// ⚠️ Answers acc_coa_level4s.id, which is what `coa4_id` on a payment wants —
// the opposite of the line above, and the two must not be crossed. Required on
// every receipt since the §5 vouchers were written: a voucher cannot say which
// drawer the money went into if nobody said.
export const API_HOTEL_TILL_URL = `${API_BASE_URL}/hotel-setup/bookings/folio/tills`;

// Checked-out bookings that still owe, and what is held on open ones (bill-wise due).
export const API_HOTEL_BOOKING_DUE_URL = `${API_BASE_URL}/hotel-setup/reports/booking-due`;

// What cancelling a booking would do to the money, before it is done — how much
// is held, whether it has been billed (which forbids cancelling at all), and
// which tills a refund could come out of.
export const API_HOTEL_CANCELLATION_URL = `${API_BASE_URL}/hotel-setup/bookings/cancellation`;

// Who was in the building on a given night, and who is arriving or leaving.
//
// ⚠️ It reads the NIGHTS, not the booking's own dates. Check-out deletes the
// nights a guest did not sleep, so "holds a night on the 25th" is the only
// expression in the schema that means "was here on the 25th" — and a register a
// police officer reads has to mean that.
export const API_HOTEL_REGISTER_URL = `${API_BASE_URL}/hotel-setup/reports/register`;

// What money came in between two dates, and whether it reached the ledger.
//
// ⚠️ Every total is NETTED. A refund is stored positive — the direction lives in
// the purpose — so a report that summed the column would say the day took more
// than the drawer holds.
export const API_HOTEL_COLLECTION_URL = `${API_BASE_URL}/hotel-setup/reports/collection`;

// How the property DID — occupancy, ADR and RevPAR over any range of dates,
// with the shape of each night and each room type under them.
//
// ⚠️ NOT THE SAME THREE FIGURES AS THE CALENDAR'S, and the two must never be
// quoted at each other. The calendar answers the desk — per BED, holds counted
// as occupied, because a held bed cannot be sold to anybody else. This answers
// the owner — per ROOM (which is what ADR means everywhere in the trade) and
// holds excluded, because a telephone call that expires overnight is not a
// month's takings.
export const API_HOTEL_PERFORMANCE_URL = `${API_BASE_URL}/hotel-setup/reports/performance`;
// The month's room chart: a mark per room per night, for print.
export const API_HOTEL_ROOM_CHART_URL = `${API_BASE_URL}/hotel-setup/reports/room-chart`;

// How full a month was, night by night, with ADR and RevPAR against it.
//
// ⚠️ ADR and RevPAR are different divisions — per bed SOLD and per bed the
// property HAS. Quoting one for the other reports an empty month as a full one.
export const API_HOTEL_MONTH_URL = `${API_BASE_URL}/hotel-setup/calendar/month`;

// The tape chart: rooms down the side, nights across the top. What it is read
// for is the HOLES, which a list of bookings never shows.
export const API_HOTEL_TIMELINE_URL = `${API_BASE_URL}/hotel-setup/calendar/timeline`;

// Who owes this bill, and moving it to somebody else — §6.4.
//
// ⚠️ NOT a field edit. The money owed moves from one party's account to
// another's with a voucher against it, and only the OUTSTANDING balance moves:
// money already received stays with whoever paid it. Nothing is re-priced.
export const API_HOTEL_BILL_URL = `${API_BASE_URL}/hotel-setup/bookings/bill`;

// What can go on a bill, and which head each earns into — §33.
//
// ⚠️ Nothing here is required. A property that never opens it posts exactly as
// every install did before: room rent to Room Rent Income, everything else to
// Hotel Other Income. Editing one of the seven that ship writes THIS company's
// own version of it, which overrides the shipped row rather than changing it.
export const API_HOTEL_CHARGE_TYPE_URL = `${API_BASE_URL}/hotel-setup/charge-types`;

// What the property charges in VAT and service charge, and from when.
//
// ⚠️ ONE RATE FOR THE WHOLE BILL, not one per charge type (§6.3 as settled
// 2026-08-29), with the discount taken off before either of them. A history
// rather than a setting: a new rate is a new row with its own start date, so a
// bill printed last year can still be explained. Nothing here reaches a bill
// already made — every bill freezes its two rates the day it is first billed.
export const API_HOTEL_TAX_RATE_URL = `${API_BASE_URL}/hotel-setup/tax-rates`;

// Is the room ready? The stem suffixes /move/{id} and /history/{id}.
//
// ⚠️ Cleanliness and occupancy are different questions. Whether a bed is SOLD
// comes from the nights; whether a room is FIT TO ENTER comes from here, and a
// room can be occupied and dirty at once. Only `out_of_order` changes what the
// booking screens may do — it takes the room off the market entirely.
export const API_HOTEL_HOUSEKEEPING_URL = `${API_BASE_URL}/hotel-setup/housekeeping`;

// The standard a room of each kind is made up with — soap, towels, tissue —
// with each line counted per ROOM or per GUEST (§4.3, §6.1).
//
// ⚠️ It issues nothing and moves no stock. Amenities leave the store on the
// Amenity Issue screen (API_HOTEL_ITEM_STOCK_URL); this is the yardstick those
// issues are measured against, and a property that never opens it goes on
// exactly as before with no expectation to compare.
export const API_HOTEL_AMENITY_KIT_URL = `${API_BASE_URL}/hotel-setup/amenity-kits`;

// Expected against issued, over a range of nights — plus the line §6.7 made a
// condition of the whole thing: how much of the month's issues say which event
// they fed.
//
// ⚠️ Unlike the performance figures, this does NOT refuse a property that lets
// no rooms. A community centre issues kitchen material for its events and needs
// the tagging half; the room half simply comes back empty.
export const API_HOTEL_AMENITY_VARIANCE_URL = `${API_BASE_URL}/hotel-setup/reports/amenity-variance`;

// How much VAT was collected at each rate between two dates, for the VAT
// return. Grouped by the rate RECORDED ON EACH BILL LINE rather than today's
// rate card — a rate changed since must not restate what was collected.
export const API_HOTEL_VAT_SUMMARY_URL = `${API_BASE_URL}/hotel-setup/reports/vat-summary`;

// The store of expense items (Assets → Items, kind Expense): issue, opening,
// count adjustment, Stock Balance and an item's ledger. Quantity only -- the
// cost was charged to the expense head when the item was bought.
//   GET  /items            expense items with what is on hand
//   GET  /moves, /moves/:id  issues, openings, adjustments
//   POST /store, /delete/:id
//   GET  /balance, /ledger/:itemId
export const API_HOTEL_ITEM_STOCK_URL = `${API_BASE_URL}/hotel-setup/item-stock`;

// Fixed assets — the categories that decide how fast a kind of thing wears out,
// and the register of the things themselves.
//
// ⚠️ A category is the COMPANY's and an asset is the BRANCH's. A rate is one
// bookkeeping decision for the whole company; an asset stands somewhere and is
// depreciated into that branch's accounts.
export const API_ASSET_CATEGORY_URL = `${API_BASE_URL}/asset/categories`;
// The chart of accounts the module needs, listed and made where it is missing.
// The stem suffixes /create.
export const API_ASSET_SETUP_URL = `${API_BASE_URL}/asset/setup`;
// The catalogue a purchase line is picked from. Each item's category decides
// which ledger head the purchase debits -- it is not stock, and not a register
// row; those are the two neighbours it is easiest to confuse it with.
export const API_ASSET_ITEM_URL = `${API_BASE_URL}/asset/items`;
export const API_ASSET_REGISTER_URL = `${API_BASE_URL}/asset/register`;

// The yearly charge. The stem suffixes /plan, /run and /reverse/{id}.
//
// ⚠️ /plan is read before /run is pressed, and both come from the same
// arithmetic on the server — a run writes a voucher into the books, so what it
// would do is put in front of a person before it does it.
export const API_ASSET_DEPRECIATION_URL = `${API_BASE_URL}/asset/depreciation`;

// The Schedule of Fixed Assets — the note the year-end accounts print, and the
// only place the register and the ledger can be seen agreeing.
export const API_ASSET_SCHEDULE_URL = `${API_BASE_URL}/asset/schedule`;

// Selling one, or writing it off. /plan/{id} shows the entry leg by leg;
// /store/{id} writes it.
//
// ⚠️ It also charges the depreciation owed up to the day it went — otherwise
// the June run would charge a year against a thing that left in September.
export const API_ASSET_DISPOSAL_URL = `${API_BASE_URL}/asset/disposal`;

// The three things that happen to an asset and never reach the ledger: who is
// holding it, whether it is still there, and what it has cost to keep.
//
// ⚠️ NONE OF THEM POSTS ANYTHING. A repair bill is paid through the ordinary
// expense voucher; the cost kept against an asset here is its service history,
// so that "is this worth keeping" has an answer beside the asset rather than in
// somebody's head.
//
// /history/{id} reads all three at once — one round trip draws the whole panel.
export const API_ASSET_HISTORY_URL = `${API_BASE_URL}/asset/history`;
export const API_ASSET_CUSTODY_URL = `${API_BASE_URL}/asset/custody`;
export const API_ASSET_VERIFY_URL = `${API_BASE_URL}/asset/verify`;
export const API_ASSET_MAINTENANCE_URL = `${API_BASE_URL}/asset/maintenance`;

// The count as a round: every asset, what the count said — and, the column that
// is the point of it, what nobody has looked at yet.
export const API_ASSET_VERIFICATION_ROUND_URL = `${API_BASE_URL}/asset/verification-round`;

// Who an asset can be handed to. An empty list is an ordinary answer: plenty of
// companies never set the HRMS up, and their custody log names the holder in
// writing instead.
export const API_ASSET_PEOPLE_URL = `${API_BASE_URL}/asset/people`;
export const API_ASSET_BRANCHES_URL = `${API_BASE_URL}/asset/asset-branches`;
export const API_ASSET_MOVEMENTS_URL = `${API_BASE_URL}/asset/movements`;

// What is being built: cost gathered under its own balance sheet head until the
// day it is finished, when it becomes one asset and starts to wear out.
//
// ⚠️ The list and its cost lines POST NOTHING — every bill was paid through an
// ordinary voucher coded to the work-in-progress head. Only /capitalise/{id}
// writes an entry, and it is the one under the permission that writes vouchers.
//
// The stem suffixes /store, /delete/{id}, /costs/{id}, /costs/delete/{id},
// /plan/{id} and /capitalise/{id}.
export const API_ASSET_CWIP_URL = `${API_BASE_URL}/asset/cwip`;

// Ticking the bank statement off against the books.
//
// ⚠️ NOTHING HERE POSTS. What the two sides cannot explain -- charges,
// interest, a cheque nobody entered -- is SHOWN as a difference, and an ordinary
// voucher is passed for it. The stem suffixes /accounts, /tick, /close and
// /reopen/{id}; the bare stem is the statement itself.
export const API_BANK_RECONCILIATION_URL = `${API_BASE_URL}/bank-reconciliation`;

// The cheque register: which cheque, drawn on which bank, dated when, and what
// became of it.
//
// ⚠️ Banking and clearing POST NOTHING -- they are facts about a piece of
// paper. /dishonour/{id} is the exception and turns the receipt voucher around
// leg for leg; /dishonour/plan/{id} shows those legs first.
export const API_CHEQUE_REGISTER_URL = `${API_BASE_URL}/cheque-register`;

// Who owes what, and for how long -- both ways round.
//
// ⚠️ It posts nothing. /terms is the one thing it writes: how many days a
// party gets to pay, which re-ages every bill of theirs at once.
export const API_AGEING_URL = `${API_BASE_URL}/ageing`;

// Closing the year: every profit-and-loss head emptied into capital, so the new
// year starts from nothing.
//
// ⚠️ The heaviest act in the accounts. /plan shows it leg by leg before /run
// writes it, and /reverse/{id} undoes one with a contra voucher.
export const API_YEAR_CLOSING_URL = `${API_BASE_URL}/year-closing`;

// What was meant to be spent, against what was.
//
// ⚠️ The actuals are never stored -- they are read from the ledger on every
// request, so an edited voucher moves the report at once.
export const API_BUDGET_URL = `${API_BASE_URL}/budget`;

// Who changed which voucher, and when. Reading only.
//
// ⚠️ /voucher/{id} is everything ever recorded about one voucher; the bare
// stem is the browsable window, which is the part that did not exist before.
export const API_AUDIT_TRAIL_URL = `${API_BASE_URL}/audit-trail`;

// The archived bills of an old Old ERP, read-only.
//
// ⚠️ NOTHING HERE WRITES. No store, no delete, and nothing posts to the ledger
// -- the books started from an opening balance that already summarises these.
//
// ⚠️ `parties` SEARCHES BY NAME, EVERYTHING ELSE IS BY ID. Two bills for one
// person read "Robiul Islam" and "Robiul Islam/Tolar Gate", so the name finds
// the party and the old system's own cid does the joining from there.
export const API_LEGACY_SOURCES_URL = `${API_BASE_URL}/legacy/sources`;
export const API_LEGACY_PARTIES_URL = `${API_BASE_URL}/legacy/parties`;
export const API_LEGACY_PARTY_URL = `${API_BASE_URL}/legacy/party`;
export const API_LEGACY_INVOICE_URL = `${API_BASE_URL}/legacy/invoice`;

// The old shop's own 48 accounts. Read-only, like everything else under
// /legacy -- they are the old system's own cash and bank accounts, kept as a
// backup and never posted to the new books.
export const API_LEGACY_ACCOUNTS_URL = `${API_BASE_URL}/legacy/accounts`;
export const API_LEGACY_ACCOUNT_URL = `${API_BASE_URL}/legacy/account`;

// The same client's OLDER install -- its own tables behind its own prefix, so
// the archive already in trial is never touched by work on this one.
export const API_LEGACY_OLD_SOURCES_URL = `${API_BASE_URL}/legacy-old/sources`;
export const API_LEGACY_OLD_PARTIES_URL = `${API_BASE_URL}/legacy-old/parties`;
export const API_LEGACY_OLD_PARTY_URL = `${API_BASE_URL}/legacy-old/party`;
export const API_LEGACY_OLD_INVOICE_URL = `${API_BASE_URL}/legacy-old/invoice`;

// Company scheme: what each brand still owes IMEI by IMEI, and its payments.
export const API_COMPANY_SCHEME_RECEIVABLES_URL = `${API_BASE_URL}/company-scheme/receivables`;
export const API_COMPANY_SCHEME_RECEIVE_URL = `${API_BASE_URL}/company-scheme/receive`;
export const API_COMPANY_SCHEME_RECEIPTS_URL = `${API_BASE_URL}/company-scheme/receipts`;
export const API_COMPANY_SCHEME_RECONCILE_URL = `${API_BASE_URL}/company-scheme/reconcile`;
export const API_COMPANY_SCHEME_SUMMARY_URL = `${API_BASE_URL}/company-scheme/summary`;
export const API_COMPANY_SCHEME_MARK_URL = `${API_BASE_URL}/company-scheme/mark`;
export const API_COMPANY_SCHEME_SALE_STORE_URL = `${API_BASE_URL}/company-scheme/sale/store`;
export const API_COMPANY_SCHEME_SALE_EDIT_URL = `${API_BASE_URL}/company-scheme/sale/edit`;
export const API_COMPANY_SCHEME_SALE_UPDATE_URL = `${API_BASE_URL}/company-scheme/sale/update`;

// Account / company deletion requests.
//   ...REQUEST_URL  PUBLIC -- a visitor with no account sends here.
//   ...CONTEXT_URL  the signed-in prefill + whether this user may ask for the
//                   whole company.
//   ...SUBMIT_URL   the signed-in submission.
//   ...ADMIN_*      the platform-operator review console.
export const API_ACCOUNT_DELETION_REQUEST_URL = `${API_BASE_URL}/account-deletion/request`;
export const API_ACCOUNT_DELETION_CONTEXT_URL = `${API_BASE_URL}/account-deletion/context`;
export const API_ACCOUNT_DELETION_SUBMIT_URL = `${API_BASE_URL}/account-deletion/submit`;
export const API_ACCOUNT_DELETION_ADMIN_LIST_URL = `${API_BASE_URL}/admin/account-deletions`;
export const API_ACCOUNT_DELETION_ADMIN_DETAIL_URL = `${API_BASE_URL}/admin/account-deletions`;

// Import Management (Phase 1): the import file -- header, items, costs, status.
export const API_IMPORT_FILE_LIST_URL = `${API_BASE_URL}/import/file/list`;
export const API_IMPORT_FILE_DETAILS_URL = `${API_BASE_URL}/import/file/details`;
export const API_IMPORT_FILE_NEXT_NO_URL = `${API_BASE_URL}/import/file/next-no`;
export const API_IMPORT_FILE_STORE_URL = `${API_BASE_URL}/import/file/store`;
export const API_IMPORT_FILE_UPDATE_URL = `${API_BASE_URL}/import/file/update`;
export const API_IMPORT_FILE_ITEMS_URL = `${API_BASE_URL}/import/file/items`;
export const API_IMPORT_FILE_COSTS_URL = `${API_BASE_URL}/import/file/costs`;
export const API_IMPORT_FILE_STATUS_URL = `${API_BASE_URL}/import/file/status`;
export const API_IMPORT_FILE_CLONE_URL = `${API_BASE_URL}/import/file/clone`;
export const API_IMPORT_FILE_DESTROY_URL = `${API_BASE_URL}/import/file/destroy`;

// Import Management (Phase 2): shipments, documents, duty estimate, HS codes, dashboard.
export const API_IMPORT_FILE_SHIPMENTS_URL = `${API_BASE_URL}/import/file/shipments`;
export const API_IMPORT_FILE_DOCUMENTS_URL = `${API_BASE_URL}/import/file/documents`;
export const API_IMPORT_FILE_DOCUMENT_URL = `${API_BASE_URL}/import/file/document`;
export const API_IMPORT_FILE_DOCUMENT_DESTROY_URL = `${API_BASE_URL}/import/file/document/destroy`;
export const API_IMPORT_FILE_DUTY_ESTIMATE_URL = `${API_BASE_URL}/import/file/duty-estimate`;
export const API_IMPORT_HS_CODE_LIST_URL = `${API_BASE_URL}/import/hs-code/list`;
export const API_IMPORT_HS_CODE_SAVE_URL = `${API_BASE_URL}/import/hs-code/save`;
export const API_IMPORT_HS_CODE_DESTROY_URL = `${API_BASE_URL}/import/hs-code/destroy`;
export const API_IMPORT_HS_CODE_SUGGEST_URL = `${API_BASE_URL}/import/hs-code/suggest`;
export const API_IMPORT_DASHBOARD_URL = `${API_BASE_URL}/import/dashboard`;

// Import Management (Phase 3): settings, post, late cost, unpost, close, sales price.
export const API_IMPORT_SETTINGS_URL = `${API_BASE_URL}/import/settings`;
export const API_IMPORT_FILE_POST_PREVIEW_URL = `${API_BASE_URL}/import/file/post-preview`;
export const API_IMPORT_FILE_POST_URL = `${API_BASE_URL}/import/file/post`;
export const API_IMPORT_FILE_LATE_COST_URL = `${API_BASE_URL}/import/file/late-cost`;
export const API_IMPORT_FILE_UNPOST_URL = `${API_BASE_URL}/import/file/unpost`;
export const API_IMPORT_FILE_CLOSE_URL = `${API_BASE_URL}/import/file/close`;
export const API_IMPORT_FILE_SALES_PRICE_URL = `${API_BASE_URL}/import/file/sales-price`;

// Import Management (Phase 4): payments.
export const API_IMPORT_FILE_PAYMENT_PREVIEW_URL = `${API_BASE_URL}/import/file/payment-preview`;
export const API_IMPORT_FILE_PAYMENTS_URL = `${API_BASE_URL}/import/file/payments`;
export const API_IMPORT_PAYMENT_CANCEL_URL = `${API_BASE_URL}/import/payment/cancel`;

// Import Management (Phase 5): reports, as /import/report/<name>[/<id>].
export const API_IMPORT_REPORT_URL = `${API_BASE_URL}/import/report`;

// "Why did this fail?" -- the client reports a refusal to the owner; the platform admin reads them.
export const API_SUPPORT_PROBLEM_REPORT_URL = `${API_BASE_URL}/support/problem-report`;
export const API_SUPPORT_MY_REPORTS_URL = `${API_BASE_URL}/support/my-reports`;
export const API_ADMIN_SUPPORT_REPORTS_URL = `${API_BASE_URL}/admin/support/reports`;
export const API_ADMIN_SUPPORT_REFUSAL_STATS_URL = `${API_BASE_URL}/admin/support/refusal-stats`;
export const API_SALARY_SHEET_PROJECT_SHOW_URL = `${API_BASE_URL}/hrms/salary-sheet-project-show`;
export const API_SALARY_SHEET_PROJECT_TAG_URL = `${API_BASE_URL}/hrms/salary-sheet-project-tag`;
export const API_ADMIN_SUPPORT_SERVER_HEALTH_URL = `${API_BASE_URL}/admin/support/server-health`;
export const API_ADMIN_SUPPORT_TENANT_TABLES_URL = `${API_BASE_URL}/admin/support/server-health/tenant-tables`;
export const API_ADMIN_SUPPORT_TENANT_SCHEMA_PLAN_URL = `${API_BASE_URL}/admin/support/server-health/tenant-schema-plan`;
export const API_ADMIN_SUPPORT_TENANT_SCHEMA_REFERENCE_URL = `${API_BASE_URL}/admin/support/server-health/tenant-schema-reference`;
export const API_ADMIN_SUPPORT_TENANT_CREATE_URL = `${API_BASE_URL}/admin/support/server-health/tenant-create`;
export const API_ADMIN_SUPPORT_TENANT_SCHEMA_APPLY_URL = `${API_BASE_URL}/admin/support/server-health/tenant-schema-apply`;
