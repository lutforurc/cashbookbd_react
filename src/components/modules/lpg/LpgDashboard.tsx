import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiChevronRight } from 'react-icons/fi';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import SideDrawer from '../../utils/components/SideDrawer';
import SearchInput from '../../utils/fields/SearchInput';
import { Button } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import routes from '../../services/appRoutes';
import { hasPermission } from '../../utils/permissionChecker';
import { API_LPG_DASHBOARD_URL } from '../../services/apiRoutes';
import {
  SECTION,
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

  const [lowOpen, setLowOpen] = useState(false);
  const [search, setSearch] = useState('');

  const lowStock: any[] = Array.isArray(data?.low_stock) ? data.low_stock : [];
  const outCount = lowStock.filter((c) => Number(c.full) <= 0).length;

  /** By brand; low-but-not-zero first (inside a brand and across brands), then out of stock. */
  const groups = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const rows = lowStock
      .filter((c) => {
        const name = `${c.brand_name ?? ''} ${c.size_name ?? ''}`.toLowerCase();
        return words.every((w) => name.includes(w));
      })
      .sort(
        (a, b) =>
          Number(Number(a.full) <= 0) - Number(Number(b.full) <= 0) ||
          String(a.brand_name ?? '').localeCompare(String(b.brand_name ?? '')) ||
          String(a.size_name ?? '').localeCompare(String(b.size_name ?? ''), undefined, { numeric: true }),
      );
    const byBrand = new Map<string, any[]>();
    rows.forEach((c) => {
      const brand = c.brand_name || '-';
      byBrand.set(brand, [...(byBrand.get(brand) ?? []), c]);
    });
    return [...byBrand.entries()];
  }, [lowStock, search]);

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
        <button
          type="button"
          onClick={() => setLowOpen(true)}
          className={`${SECTION} mb-5 flex w-full max-w-xl items-center gap-4 border-l-4 border-l-danger text-left transition-colors hover:bg-danger/5`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger/10 text-xl text-danger">
            <FiAlertTriangle />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-gray-500 dark:text-gray-400">
              {t('lpg:dash.lowStock')}
            </span>
            <span className="block text-2xl font-semibold">
              {t('lpg:dash.lowCount', { n: lowStock.length })}
            </span>
            <span className="mt-1 flex flex-wrap gap-2 text-xs">
              {outCount ? (
                <span className="rounded-full bg-danger/10 px-2 py-0.5 font-medium text-danger">
                  {t('lpg:dash.outOfStock')}: {outCount}
                </span>
              ) : null}
              {lowStock.length - outCount ? (
                <span className="rounded-full bg-warning/10 px-2 py-0.5 font-medium text-warning">
                  {t('lpg:dash.low')}: {lowStock.length - outCount}
                </span>
              ) : null}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
            {t('lpg:dash.viewList')} <FiChevronRight />
          </span>
        </button>
      ) : null}

      <SideDrawer
        open={lowOpen}
        onClose={() => setLowOpen(false)}
        title={t('lpg:dash.lowStock')}
        width="max-w-[560px]"
        footer={
          <Button
            type="button"
            variant="default"
            className="px-6"
            onClick={() => setLowOpen(false)}
          >
            {t('lpg:dash.close')}
          </Button>
        }
      >
        <SearchInput
          search={search}
          setSearchValue={setSearch}
          className="w-full"
          placeholder={t('lpg:dash.searchCylinder')}
        />
        <div className="mt-3 space-y-4">
          {groups.map(([brand, rows]) => (
            <div
              key={brand}
              className="overflow-hidden rounded-md border border-[rgb(var(--c-border))]"
            >
              <div className="flex items-center justify-between bg-[rgb(var(--c-border))]/40 px-3 py-2">
                <span className="font-semibold">{brand}</span>
                <span className="rounded-full bg-[rgb(var(--c-surface))] px-2 py-0.5 text-xs font-medium">
                  {rows.length}
                </span>
              </div>
              {rows.map((c: any) => {
                const out = Number(c.full) <= 0;
                return (
                  <div
                    key={c.lpg_cylinder_id}
                    className="flex items-center gap-3 px-3 py-2 even:bg-[rgb(var(--c-border))]/20"
                  >
                    <span className="min-w-[4.5rem] rounded-full border border-[rgb(var(--c-border))] px-2.5 py-0.5 text-center text-sm font-medium">
                      {c.size_name}
                    </span>
                    <span className="flex-1 text-xs text-gray-500 dark:text-gray-400">
                      {t('lpg:dash.alertAt', {
                        qty: qty(c.low_stock_at ?? 5),
                      })}
                    </span>
                    <span
                      className={`min-w-[4.5rem] rounded-md px-2 py-0.5 text-center text-sm font-semibold ${
                        out
                          ? 'bg-danger/10 text-danger'
                          : 'bg-warning/10 text-warning'
                      }`}
                      title={out ? t('lpg:dash.outOfStock') : t('lpg:dash.low')}
                    >
                      {qty(c.full)} {t('lpg:col.full')}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          {!groups.length ? (
            <div className="py-6 text-center text-sm text-gray-500">
              {t('lpg:noData')}
            </div>
          ) : null}
        </div>
      </SideDrawer>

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
