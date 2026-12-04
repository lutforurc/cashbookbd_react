import { MENU_ROUTES } from '../../Sidebar/menuRoutes';

/**
 * Branch Settings -> Modules: each sidebar group that a branch can switch off,
 * and the branch setting that switches it. Off, the group leaves the menu and
 * its screens show "module off" (DefaultLayout) -- on top of the role check,
 * never instead of it.
 *
 * Import, Manufacture, Product Tracking, Company Scheme and Old Software read as off until
 * saved on; the other seven read as on (SettingsController settles them), so a
 * branch that used them before the switch existed keeps its menus.
 */
export const BRANCH_MODULES: { menu: string; key: string; title: string }[] = [
  { menu: 'import', key: 'import_module', title: 'Import' },
  { menu: 'production', key: 'manufactur_control', title: 'Production' },
  { menu: 'branch-transfer', key: 'branch_transfer_module', title: 'Branch Transfer' },
  { menu: 'labour_items', key: 'labour_module', title: 'Labour Items' },
  { menu: 'hrm', key: 'hrm_module', title: 'HRM' },
  { menu: 'product_tracking', key: 'product_tracking', title: 'Product Tracking' },
  { menu: 'company_scheme', key: 'company_scheme', title: 'Company Scheme' },
  { menu: 'requisition', key: 'requisition_module', title: 'Requisition' },
  { menu: 'asset', key: 'asset_module', title: 'Assets' },
  { menu: 'help', key: 'help_module', title: 'Help' },
  { menu: 'legacy', key: 'old_software_module', title: 'Old Software' },
  { menu: 'reseller', key: 'reseller_dashboard_module', title: 'Reseller Dashboard' },
];

/** Whether the branch has this sidebar group on. A group not listed is always on. */
export const isModuleOn = (branch: any, menu: string): boolean => {
  const found = BRANCH_MODULES.find((m) => m.menu === menu);
  return !found || String(branch?.[found.key] ?? '') === '1';
};

/** The switched-off module the path belongs to, if any. */
export const moduleOffFor = (branch: any, pathname: string) =>
  BRANCH_MODULES.find(
    (m) =>
      !isModuleOn(branch, m.menu) &&
      (MENU_ROUTES[m.menu] ?? []).some(
        (path) => Boolean(path) && (pathname === path || pathname.startsWith(path + '/')),
      ),
  );
