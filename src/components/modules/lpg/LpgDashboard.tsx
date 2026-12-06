import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import httpService from '../../services/httpService';
import routes from '../../services/appRoutes';
import { hasPermission } from '../../utils/permissionChecker';
import { API_LPG_DASHBOARD_URL } from '../../services/apiRoutes';
import {
  SECTION,
  cylinderName,
  money,
  qty,
  reportError,
  unwrap,
} from './lpgShared';

/** The tiles, in order: where the number sits in GET lpg/dashboard, and whether it is money. */
const TILES: { key: string; read: (d: any) => any; money?: boolean }[] = [
  { key: 'full_stock', read: (d) => d?.full_stock },
  { key: 'empty_stock', read: (d) => d?.empty_stock },
  { key: 'other_brand_empties', read: (d) => d?.other_brand_empties },
  { key: 'at_customers', read: (d) => d?.at_customers },
  { key: 'at_company', read: (d) => d?.at_company },
  { key: 'today_cylinders', read: (d) => d?.today?.cylinders },
  { key: 'today_total', read: (d) => d?.today?.total, money: true },
  { key: 'month_cylinders', read: (d) => d?.month?.cylinders },
  { key: 'month_total', read: (d) => d?.month?.total, money: true },
];

const SHORTCUTS: { label: string; path: string; permission: string }[] = [
  { label: 'lpg:menu.sale', path: routes.lpg_sale, permission: 'lpg.sale' },
  {
    label: 'lpg:menu.purchase',
    path: routes.lpg_purchase,
    permission: 'lpg.purchase',
  },
  {
    label: 'lpg:menu.emptyReceived',
    path: routes.lpg_empty_received,
    permission: 'lpg.adjust',
  },
  {
    label: 'lpg:menu.vouchers',
    path: routes.lpg_vouchers,
    permission: 'lpg.view',
  },
  {
    label: 'lpg:menu.stock',
    path: routes.lpg_report_stock,
    permission: 'lpg.report',
  },
  {
    label: 'lpg:menu.customerOwed',
    path: routes.lpg_report_customer_owed,
    permission: 'lpg.report',
  },
  {
    label: 'lpg:menu.cylinders',
    path: routes.lpg_cylinders,
    permission: 'lpg.setup',
  },
];

/** The day at a glance: stock, today's sales, cylinders owed both ways, plus the usual doors. */
export default function LpgDashboard() {
  const { t } = useTranslation();
  const permissions = useSelector(
    (s: any) => s.settings?.data?.permissions ?? [],
  );
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    httpService
      .get(API_LPG_DASHBOARD_URL)
      .then((response: any) => live && setData(unwrap(response)))
      .catch((error: any) => live && reportError(error, t('lpg:loadFailed')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [t]);

  const lowStock = Array.isArray(data?.low_stock) ? data.low_stock : [];

  return (
    <div>
      <HelmetTitle title={t('lpg:dash.title')} />
      {loading ? <Loader /> : null}

      {data ? (
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {TILES.map((tile) => (
            <div key={tile.key} className={SECTION}>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                {t(`lpg:dash.tiles.${tile.key}`)}
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {tile.money ? money(tile.read(data)) : qty(tile.read(data))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {lowStock.length ? (
        <div className={`${SECTION} mb-5`}>
          <h2 className="mb-2 text-base font-semibold text-danger">
            {t('lpg:dash.lowStock')}
          </h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {lowStock.map((c: any) => (
              <li key={c.lpg_cylinder_id}>
                {cylinderName(c)}:{' '}
                <span className="font-semibold">{qty(c.full)}</span>{' '}
                {t('lpg:col.full')}{' '}
                <span className="text-xs opacity-75">
                  ({t('lpg:dash.alertAt', { qty: qty(c.low_stock_at ?? 5) })})
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <h2 className="mb-2 text-base font-semibold">
        {t('lpg:dash.shortcuts')}
      </h2>
      <div className="flex flex-wrap gap-2">
        {SHORTCUTS.filter((s) => hasPermission(permissions, s.permission)).map(
          (s) => (
            <Link
              key={s.path}
              to={s.path}
              className={`${SECTION} text-sm font-medium text-primary hover:underline`}
            >
              {t(s.label)}
            </Link>
          ),
        )}
      </div>
    </div>
  );
}
