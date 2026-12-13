import { FiArrowDownCircle, FiArrowUpCircle, FiShoppingBag, FiShoppingCart, FiUserPlus } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import routes from '../../services/appRoutes';
import { hasPermission } from '../../utils/permissionChecker';
import { branchFormVariant, separateEntriesShown, unifiedEntryShown } from '../../utils/userFeatureSettings';

/** The day's five jobs, one press from the dashboard. Each follows its sidebar entry's rule. */
const QuickActions = () => {
  const { t } = useTranslation();
  const settings = useSelector((state: any) => state.settings);
  const permissions = settings?.data?.permissions || [];
  const can = (name: string) => hasPermission(permissions, name);

  // Separate screen where the branch shows it, else the unified entry screen.
  const cash = (setting: string, separate: string, permission: string, unified: string, unifiedPermission: string) => {
    const mode = branchFormVariant(settings, setting);
    if (separateEntriesShown(mode) && can(permission)) return separate;
    return unifiedEntryShown(mode) && can(unifiedPermission) ? unified : null;
  };

  const actions = [
    {
      label: t('menuLabel.Cash Received'),
      Icon: FiArrowDownCircle,
      to: cash('received_entry_mode', routes.cash_receive, 'cash.received.create', routes.hotel_received_entry, 'received.entry.create'),
    },
    {
      label: t('menuLabel.Cash Payment'),
      Icon: FiArrowUpCircle,
      to: cash('payment_entry_mode', routes.cash_payment, 'cash.payment.create', routes.hotel_payment_entry, 'payment.entry.create'),
    },
    { label: t('menuLabel.Sales'), Icon: FiShoppingBag, to: can('sales.create') ? routes.inv_sales : null },
    { label: t('menuLabel.Purchase'), Icon: FiShoppingCart, to: can('purchase.create') ? routes.inv_purchase : null },
    { label: t('uiLabel.New Customer'), Icon: FiUserPlus, to: can('cs.view') ? routes.supplier_customer_add : null },
  ].filter((action) => action.to);

  if (!actions.length) return null;

  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {actions.map(({ label, Icon, to }) => (
        <Link
          key={to}
          to={to as string}
          className="inline-flex flex-1 basis-32 items-center justify-center gap-2 rounded-md border border-[rgb(var(--c-border))] bg-white px-3 py-2.5 text-sm font-medium text-[rgb(var(--c-text))] shadow-sm transition hover:border-blue-500 hover:text-blue-500 dark:bg-boxdark sm:flex-none"
        >
          <Icon className="h-4 w-4 shrink-0 text-blue-500" />
          {label}
        </Link>
      ))}
    </div>
  );
};

export default QuickActions;
