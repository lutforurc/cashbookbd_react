import { MENU_ROUTES } from '../../Sidebar/menuRoutes';
import routes from '../../services/appRoutes';

/**
 * Branch Settings -> Modules: each sidebar group that a branch can switch off,
 * and the branch setting that switches it. Off, the group leaves the menu and
 * its screens show "module off" (DefaultLayout) -- on top of the role check,
 * never instead of it.
 *
 * Import, Manufacturing, Product Tracking, Company Scheme, Quotation, LPG Business, Halkhata, Zakat, Somity / Area, Old Software and Business Insights read as off until
 * saved on; the other eight read as on (SettingsController settles them), so a
 * branch that used them before the switch existed keeps its menus.
 */
/*
 * `extra`: screens that sit in another menu group but close with this module
 * (owner, 4 Dec 2026). A screen may close with two modules: Labour Invoice
 * needs both Invoice and Labour Items on.
 */
export const BRANCH_MODULES: { menu: string; key: string; title: string; extra?: string[]; defaultOn?: boolean }[] = [
  { menu: 'invoice', key: 'invoice_module', title: 'Invoice', extra: [routes.delivery_dashboard, routes.report_delivery], defaultOn: true },
  { menu: 'import', key: 'import_module', title: 'Import' },
  { menu: 'production', key: 'manufactur_control', title: 'Manufacturing' },
  { menu: 'branch-transfer', key: 'branch_transfer_module', title: 'Branch Transfer', defaultOn: true },
  { menu: 'labour_items', key: 'labour_module', title: 'Labour Items', extra: [routes.inv_labour, routes.report_labour_ledger], defaultOn: true },
  { menu: 'hrm', key: 'hrm_module', title: 'HRM', extra: [routes.employee_loan], defaultOn: true },
  { menu: 'product_tracking', key: 'product_tracking', title: 'Product Tracking' },
  { menu: 'company_scheme', key: 'company_scheme', title: 'Company Scheme' },
  { menu: 'quotation', key: 'quotation_module', title: 'Quotation' },
  { menu: 'lpg', key: 'lpg_business_module', title: 'LPG Business' },
  { menu: 'halkhata', key: 'halkhata_module', title: 'Halkhata' },
  { menu: 'zakat', key: 'zakat_module', title: 'Zakat' },
  // No sidebar group of its own: four tabs inside Customers (PARTY_TABS).
  { menu: 'somity', key: 'somity_module', title: 'Somity / Area', extra: [routes.area_information, routes.area_balance, routes.area_collection, routes.area_collection_date, routes.somity_collection_sheet, routes.somity_monthly_report, routes.somity_employee_collection] },
  { menu: 'requisition', key: 'requisition_module', title: 'Requisition', defaultOn: true },
  { menu: 'asset', key: 'asset_module', title: 'Assets', defaultOn: true },
  { menu: 'help', key: 'help_module', title: 'Help', defaultOn: true },
  { menu: 'legacy', key: 'old_software_module', title: 'Old Software' },
  { menu: 'reseller', key: 'reseller_dashboard_module', title: 'Reseller Dashboard', defaultOn: true },
  { menu: 'insights', key: 'business_insights_module', title: 'Business Insights' },
];

/**
 * Whether the branch has this sidebar group on. A group not listed is always on.
 * Not known yet -- no branch loaded (the first moment after F5), or the key not
 * sent -- reads as the server's own default (SettingsController::
 * DEFAULT_ON_MODULES): a page that is allowed must never flash "switched off".
 */
export const isModuleOn = (branch: any, menu: string): boolean => {
  const found = BRANCH_MODULES.find((m) => m.menu === menu);
  if (!found) return true;
  const value = branch?.[found.key];
  if (!branch || value === undefined || value === null || value === '') return Boolean(found.defaultOn);
  return String(value) === '1' || value === true;
};

/** The switched-off module the path belongs to, if any. Nothing until the branch is loaded. */
export const moduleOffFor = (branch: any, pathname: string) =>
  branch &&
  BRANCH_MODULES.find(
    (m) =>
      !isModuleOn(branch, m.menu) &&
      [...(MENU_ROUTES[m.menu] ?? []), ...(m.extra ?? [])].some(
        (path) => Boolean(path) && (pathname === path || pathname.startsWith(path + '/')),
      ),
  );
