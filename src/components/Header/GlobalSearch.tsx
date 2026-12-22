import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { matchSorter } from 'match-sorter';
import { FiSearch, FiX, FiFileText, FiShoppingCart, FiArrowDownLeft, FiArrowUpRight, FiUserPlus, FiPackage, FiBookOpen, FiBook, FiBox, FiCornerDownLeft, FiBarChart2, FiSettings, FiUsers, FiHome, FiTruck, FiDollarSign, FiRepeat, FiClipboard, FiLayers, FiGrid, FiBriefcase, FiShield, FiTag, FiCoffee, FiDroplet } from 'react-icons/fi';
import type { IconType } from 'react-icons';
import { hasAnyPermission, Permission } from '../Sidebar/permissionUtils';
import { branchFormVariant, branchInvoiceVariant, separateEntriesShown, unifiedEntryShown } from '../utils/userFeatureSettings';
import { getVoucherEditTarget } from '../utils/utils-functions/voucherEditNavigation';
import { VoucherPrintRegistry } from '../modules/vouchers/VoucherPrintRegistry';
import routes from '../services/appRoutes';
import { moduleOffFor } from '../modules/branch/branchModules';
import globalSearchItems, { GlobalSearchCondition, GlobalSearchItem } from './globalSearchItems';
import { Button } from '../../pages/UiElements/CustomButtons';
import { Input } from '../utils/fields/FormControls';
import { useTranslation } from 'react-i18next';
import { useMenuLabel } from '../../i18n/menuLabel';

const RESULT_LIMIT = 10;
const VOUCHER_NO_PATTERN = /^\d+-[\w-]+$/;
const MOBILE_NO_PATTERN = /^01\d{8,9}$/;
const QUICK_ACTION_TITLES = [
  'Sales Invoice',
  'Purchase Invoice',
  'Cash Received',
  'Cash Payment',
  'Add Customer & Supplier',
  'Add Product',
  'Ledger',
  'Cashbook',
  'Product Stock',
];
const QUICK_ACTION_LABELS: Record<string, string> = {
  'Sales Invoice': 'New Sale',
  'Purchase Invoice': 'New Purchase',
  'Cash Received': 'Cash Receive',
  'Cash Payment': 'Cash Payment',
  'Add Customer & Supplier': 'New Customer',
  'Add Product': 'New Product',
};

const QUICK_ACTION_ICONS: Record<string, { icon: IconType; tone: string }> = {
  'Sales Invoice': { icon: FiFileText, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' },
  'Purchase Invoice': { icon: FiShoppingCart, tone: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  'Cash Received': { icon: FiArrowDownLeft, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  'Cash Payment': { icon: FiArrowUpRight, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
  'Add Customer & Supplier': { icon: FiUserPlus, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  'Add Product': { icon: FiPackage, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  Ledger: { icon: FiBookOpen, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  Cashbook: { icon: FiBook, tone: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' },
  'Product Stock': { icon: FiBox, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
};
const GROUP_ICONS: Record<string, { icon: IconType; tone: string }> = {
  'Admin': { icon: FiSettings, tone: 'bg-slate-50 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300' },
  'Reports': { icon: FiBarChart2, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  'Report': { icon: FiBarChart2, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  'Financial Report': { icon: FiBarChart2, tone: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' },
  'Analytics': { icon: FiBarChart2, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  'HRM': { icon: FiUsers, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  'Real Estate': { icon: FiHome, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  'LPG Business': { icon: FiDroplet, tone: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  'Transaction': { icon: FiDollarSign, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  'Account': { icon: FiDollarSign, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  'Products': { icon: FiPackage, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  'Product Tracking': { icon: FiPackage, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  'Branch Transfer': { icon: FiTruck, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
  'Hotel': { icon: FiCoffee, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
  'Invoice': { icon: FiFileText, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' },
  'Quotation': { icon: FiClipboard, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' },
  'Customer & Supplier': { icon: FiUsers, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  'Customer': { icon: FiUsers, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  'Reseller': { icon: FiUsers, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  'Chart of Accounts': { icon: FiLayers, tone: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' },
  'VR Settings': { icon: FiSettings, tone: 'bg-slate-50 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300' },
  'Orders': { icon: FiShoppingCart, tone: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  'Labour Items': { icon: FiBriefcase, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  'Requisition': { icon: FiClipboard, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
  'Old Software': { icon: FiRepeat, tone: 'bg-slate-50 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300' },
  'Dashboard': { icon: FiGrid, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  'Inventory': { icon: FiBox, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
  'Company Scheme': { icon: FiTag, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  'User Management': { icon: FiShield, tone: 'bg-slate-50 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300' },
  'Assets': { icon: FiBriefcase, tone: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' },
};
const DEFAULT_ICON = { icon: FiSearch, tone: 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-300' };

const canShowItem = (
  permissions: Permission[] | undefined,
  item: GlobalSearchItem,
  conditions: Record<GlobalSearchCondition, boolean>,
  branch: any,
) => {
  if (item.when && !conditions[item.when]) return false;
  // A module the branch switched off offers none of its screens.
  if (moduleOffFor(branch, item.path)) return false;
  if (!item.permissions || item.permissions.length === 0) return true;
  return hasAnyPermission(permissions, item.permissions);
};

const GlobalSearch = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  // A page's title in the screen's language, from the sidebar's own glossary.
  const ml = useMenuLabel();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const voucherRegistryRef = useRef<any>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // Phones only: the box is hidden below `sm` until the magnifier in the bar is tapped.
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const permissions = useSelector((state: any) => state.settings?.data?.permissions ?? []);
  const settingsData = useSelector((state: any) => state.settings?.data);
  const currentBranch = useSelector((state: any) => state.branchList?.currentBranch);
  const settings = useSelector((state: any) => state.settings);

  // Branch Setup -> Invoice Setup: an explicit combined choice is the only
  // combined entry search offers; Automatic leaves the business type to decide,
  // exactly as the sidebar does.
  const combinedVariant = branchInvoiceVariant(settings, 'invoice_variant_combined');

  // Branch Setup -> Forms Setup: which way the branch takes its received and
  // payment entries. Automatic leaves both ways on offer, exactly as the
  // sidebar does.
  const receivedMode = branchFormVariant(settings, 'received_entry_mode');
  const paymentMode = branchFormVariant(settings, 'payment_entry_mode');

  // Read exactly as the sidebar reads them, so search offers what the menu offers.
  const conditions = useMemo<Record<GlobalSearchCondition, boolean>>(
    () => ({
      deliveryStock: Number(settingsData?.branch?.deduct_stock_on_delivery) === 1,
      yearClosing: Number(currentBranch?.company?.year_closing_enabled) === 1,
      tradingCombined: combinedVariant ? combinedVariant === 'trading' : currentBranch?.business_type_id === 8,
      tilesCombined: combinedVariant ? combinedVariant === 'tiles' : Boolean(currentBranch?.is_tiles_and_sanitary),
      installmentTrade: currentBranch?.business_type_id == 4,
      platformAdmin: Boolean(settingsData?.is_platform_admin),
      separateReceived: separateEntriesShown(receivedMode),
      unifiedReceived: unifiedEntryShown(receivedMode),
      separatePayment: separateEntriesShown(paymentMode),
      unifiedPayment: unifiedEntryShown(paymentMode),
    }),
    [settingsData, currentBranch, combinedVariant, receivedMode, paymentMode],
  );

  const availableItems = useMemo(
    () => globalSearchItems.filter((item) => canShowItem(permissions, item, conditions, settingsData?.branch)),
    [permissions, conditions, settingsData?.branch],
  );

  const quickActions = useMemo(() => {
    const itemMap = new Map(availableItems.map((item) => [item.title, item]));

    return QUICK_ACTION_TITLES.map((title) => itemMap.get(title)).filter(
      (item): item is GlobalSearchItem => Boolean(item),
    );
  }, [availableItems]);

  const results = useMemo(() => {
    const searchText = query.trim();
    if (!searchText) return quickActions.slice(0, RESULT_LIMIT);

    // The translated title and group are searched as well, so a page can be
    // found by the words the menu shows in Bangla, not only by its English.
    return matchSorter(availableItems, searchText, {
      keys: [
        'title',
        (item: GlobalSearchItem) => ml(item.title),
        'group',
        (item: GlobalSearchItem) => ml(item.group),
        'path',
        'keywords',
      ],
    }).slice(0, RESULT_LIMIT);
  }, [availableItems, query, quickActions, ml]);

  const voucherTarget = useMemo(() => {
    const searchText = query.trim();
    if (!VOUCHER_NO_PATTERN.test(searchText)) return null;

    return getVoucherEditTarget(searchText);
  }, [query]);

  const isCustomerMobileSearch = useMemo(() => MOBILE_NO_PATTERN.test(query.trim()), [query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setMobileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      const isQuickActionShortcut =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';

      if (!isQuickActionShortcut) return;

      event.preventDefault();
      setOpen(true);
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, []);

  const resetSearch = () => {
    setQuery('');
    setOpen(false);
    setMobileOpen(false);
    setActiveIndex(0);
  };

  useEffect(() => {
    if (!mobileOpen) return;
    setOpen(true);
    inputRef.current?.focus();
  }, [mobileOpen]);

  const goToItem = (item: GlobalSearchItem | undefined) => {
    if (!item) return;
    navigate(item.path);
    resetSearch();
    inputRef.current?.blur();
  };

  const printVoucher = () => {
    const voucherNo = query.trim();

    if (!voucherTarget || !voucherNo) return;

    voucherRegistryRef.current?.printVoucher({ vr_no: voucherNo });
    resetSearch();
    inputRef.current?.blur();
  };

  const goToCustomerSearch = () => {
    const mobileNo = query.trim();

    if (!isCustomerMobileSearch) return;

    navigate(routes.supplier_customer_list, {
      state: {
        customerGlobalSearch: true,
        customerSearch: mobileNo,
      },
    });
    resetSearch();
    inputRef.current?.blur();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (voucherTarget) {
      printVoucher();
      return;
    }

    if (isCustomerMobileSearch) {
      goToCustomerSearch();
      return;
    }

    goToItem(results[activeIndex] ?? results[0]);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
      return;
    }

    if (event.key === 'Escape') {
      resetSearch();
      inputRef.current?.blur();
    }
  };

  return (
    <>
    <div
      ref={wrapperRef}
      // flex-1, not w-full: a full-width box squeezed the logo beside it over
      // the magnifier. It takes what the bar has left, up to max-w-xl.
      className={`min-w-0 flex-1 max-w-xl sm:relative sm:block ${
        // On a phone the open box lies over the whole bar, in the bar's own colour.
        mobileOpen
          ? 'max-sm:absolute max-sm:inset-0 max-sm:z-[100000] max-sm:flex max-sm:max-w-none max-sm:items-center max-sm:bg-[rgb(var(--c-header))] max-sm:px-3'
          : 'hidden'
      }`}
    >
      <form onSubmit={handleSubmit} className="w-full">
        <div className="relative">
          <Button
            type="submit"
            className="absolute left-0 top-1/2 -translate-y-1/2 text-[rgb(var(--c-text-muted))] hover:text-primary dark:text-white/85 dark:hover:text-white"
            aria-label={t('uiLabel.Search')}
          >
            <FiSearch size={20} />
          </Button>

          <Input
            ref={inputRef}
            type="text"
            value={query}
            placeholder={t('shellUi.searchOrQuickAction')}
            // Deliberately not FIELD_BASE. This is not a form field on a form
            // -- it floats in the header with the magnifier and the Ctrl K chip
            // positioned against its own edges, so a border and a solid fill
            // put both of those on top of the frame and boxed in what used to
            // read as part of the bar. Only the colours are shared.
            className="w-full bg-transparent pl-9 pr-16 text-[rgb(var(--c-text))] placeholder-gray-400 outline-none transition focus:outline-none dark:placeholder-white/75 xl:w-125"
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            aria-label={t('uiLabel.Global search')}
          />

          {query ? (
            <Button
              type="button"
              className="absolute right-0 top-1/2 -translate-y-1/2 text-[rgb(var(--c-text-muted))] hover:text-danger dark:text-[rgb(var(--c-text-muted))]"
              onClick={resetSearch}
              aria-label={t('uiLabel.Clear search')}
            >
              <FiX size={18} />
            </Button>
          ) : (
            <>
            <Button
              type="button"
              className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-[rgb(var(--c-text-muted))] sm:hidden"
              onClick={resetSearch}
              aria-label={t('shellUi.closeSearch')}
            >
              <FiX size={20} />
            </Button>
            <span className="pointer-events-none absolute right-0 top-1/2 hidden -translate-y-1/2 rounded border border-[rgb(var(--c-border))] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))] md:inline-flex">
              Ctrl K
            </span>
            </>
          )}
        </div>
      </form>

      {open ? (
        <div className="zone-reset absolute left-0 top-full z-999 mt-3 w-full overflow-hidden rounded-[2px] border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl">
          {voucherTarget || isCustomerMobileSearch || results.length > 0 ? (
            <ul className="max-h-[min(38rem,80vh)] overflow-y-auto p-2">
              {!query.trim() && results.length > 0 ? (
                <li className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">
                  {t('uiLabel.Quick Actions')}
                </li>
              ) : null}
              {voucherTarget ? (
                <li>
                  <Button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 border-b border-[rgb(var(--c-border))] px-4 py-2.5 text-left text-sm hover:bg-gray-2 dark:hover:bg-meta-4"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={printVoucher}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-[rgb(var(--c-text))]">
                        {t('shellUi.printPreviewOf', { label: voucherTarget.label })}
                      </span>
                      <span className="block truncate text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">{query.trim()}</span>
                    </span>
                    <span className="shrink-0 truncate text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">{t('shellUi.voucherPrint')}</span>
                  </Button>
                </li>
              ) : null}
              {isCustomerMobileSearch ? (
                <li>
                  <Button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 border-b border-[rgb(var(--c-border))] px-4 py-2.5 text-left text-sm hover:bg-gray-2 dark:hover:bg-meta-4"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={goToCustomerSearch}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-[rgb(var(--c-text))]">{t('shellUi.searchCustomer')}</span>
                      <span className="block truncate text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">{query.trim()}</span>
                    </span>
                    <span className="shrink-0 truncate text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">{t('uiLabel.List Customers')}</span>
                  </Button>
                </li>
              ) : null}
              {results.map((item, index) => {
                const { icon: Icon, tone } = QUICK_ACTION_ICONS[item.title] ?? GROUP_ICONS[item.group] ?? DEFAULT_ICON;
                const active = activeIndex === index;
                return (
                  <li
                    key={`${item.path}-${item.title}`}
                    className="py-0.5"
                  >
                    <Button
                      type="button"
                      // !h-auto: Button's fixed height is shorter than a two-line row, so the
                      // highlight spilled over the dividers.
                      className="flex !h-auto w-full items-center gap-2 !bg-transparent !px-1 !py-0 text-left text-sm"
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => goToItem(item)}
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] ${tone}`}>
                        <Icon size={17} />
                      </span>
                      <span
                        className={`flex min-w-0 flex-1 items-center gap-3 rounded-[2px] px-3 py-1.5 transition-colors duration-150 ${
                          active ? tone : ''
                        }`}
                      >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium leading-tight text-[rgb(var(--c-text))]">
                          {!query.trim() ? ml(QUICK_ACTION_LABELS[item.title] ?? item.title) : ml(item.title)}
                        </span>
                        <span className="block truncate text-xs text-[rgb(var(--c-text-muted))]">{ml(item.group)}</span>
                      </span>
                      <span
                        className={`hidden max-w-[45%] shrink-0 truncate rounded-[2px] px-2 py-0.5 font-mono text-[11px] text-[rgb(var(--c-text-muted))] dark:bg-white/10 sm:inline ${
                          active ? 'bg-white' : 'bg-gray-100'
                        }`}
                      >
                        {item.path}
                      </span>
                      {active ? <FiCornerDownLeft size={14} className="shrink-0" /> : null}
                      </span>
                    </Button>
                    {index < results.length - 1 ? (
                      <div
                        // The lines above and below the highlighted row step aside for it.
                        className={`ml-14 mr-4 mt-1 border-b ${
                          active || activeIndex === index + 1 ? 'border-transparent' : 'border-[rgb(var(--c-border))]/60'
                        }`}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-3 text-sm text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">{t('shellUi.noMatchingPages')}</div>
          )}
        </div>
      ) : null}

      <VoucherPrintRegistry ref={voucherRegistryRef} rowsPerPage={12} fontSize={12} />
    </div>
    {mobileOpen ? null : (
      <Button
        type="button"
        className="ml-auto mr-2 p-1.5 text-[rgb(var(--c-text))] sm:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label={t('shellUi.openSearch')}
      >
        <FiSearch size={22} />
      </Button>
    )}
    </>
  );
};

export default GlobalSearch;
