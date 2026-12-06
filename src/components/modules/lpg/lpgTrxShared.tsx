import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../services/apiRoutes';
import httpService from '../../services/httpService';
import routes from '../../services/appRoutes';
import { failToast, unwrap } from '../quotation/quotationShared';

export { day, failToast, money, unwrap, ROW_ICON_CHIP } from '../quotation/quotationShared';

/** LPG transaction endpoints (contract §4). Local here until apiRoutes carries them. */
const LPG = `${API_BASE_URL}/lpg`;
export const LPG_TRX_API = {
  vouchers: `${LPG}/vouchers`,
  voucher: (id: any) => `${LPG}/vouchers/${id}`,
  remove: (id: any) => `${LPG}/vouchers/${id}/delete`,
  partyOwed: `${LPG}/party-owed`,
  stock: `${LPG}/stock`,
  save: (kind: string, id?: any) => `${LPG}/${kind}${id ? `/${id}` : ''}`,
};

/** lpg_vouchers.type → the key used for words, routes and the save endpoint. */
export const LPG_VOUCHER_TYPES: Record<number, string> = {
  1: 'purchase',
  2: 'sale',
  3: 'empty-received',
  4: 'empty-returned',
  5: 'damaged',
  6: 'swap',
  7: 'owed-opening',
};

/** The permission each type is saved, edited and deleted under. */
export const lpgTypePermission = (type: any) =>
  Number(type) === 2 ? 'lpg.sale' : Number(type) === 1 ? 'lpg.purchase' : 'lpg.adjust';

/** Route paths of these screens (appRoutes: lpg_vouchers, lpg_voucher_view, lpg_<kind>_edit). */
export const LPG_TRX_ROUTES = {
  list: routes.lpg_vouchers,
  view: (id: any) => routes.lpg_voucher_view.replace(':id', String(id)),
  edit: (kind: string, id: any) => `/lpg/${kind}/${id}`,
};

/** Owed opening has no form here, and an opening row (no mtm_id) is never edited; its line is set up on the Owed Opening screen. */
export const lpgEditPath = (row: any) => {
  const kind = LPG_VOUCHER_TYPES[Number(row?.type)];
  // No mtm_id = an opening row (damaged opening): changed only from the Opening screens.
  return kind && kind !== 'owed-opening' && row?.mtm_id ? LPG_TRX_ROUTES.edit(kind, row.id) : null;
};

/** One row of GET lpg/stock: a branch's brand × size with its prices and counts. */
export type LpgCylinder = {
  id: number;
  manufacture_id: number;
  pack_size_id: number;
  brand_name: string;
  size_name: string;
  sells_gas: number;
  full: number;
  empty: number;
  gas_purchase_price: number;
  gas_sale_price: number;
  cylinder_cost: number;
  cylinder_sale_price: number;
  full_item_id: number;
  empty_item_id: number;
  status: number;
  /** This brand × size's exchange rule; null = no rule (not accepted as another brand). */
  exchange: { accept: number; charge: number } | null;
};

export const lpgList = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []);

export const cylName = (c?: Partial<LpgCylinder> | null) => (c ? `${c.brand_name ?? ''} ${c.size_name ?? ''}`.trim() : '');

/** The branch's cylinders with full / empty stock and exchange rule, loaded once per form. */
export const useLpgCylinders = (errorText: string) => {
  const [cylinders, setCylinders] = useState<LpgCylinder[]>([]);

  useEffect(() => {
    httpService
      .get(LPG_TRX_API.stock)
      .then((res) => setCylinders(lpgList(unwrap(res))))
      .catch((error) => failToast(error, errorText));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byId = (id: any) => cylinders.find((c) => Number(c.id) === Number(id));
  return { cylinders, byId };
};

/** Brand A-Z, then size by its number (5.5 Kg before 12 Kg). */
const bySizeNumber = (c: LpgCylinder) => parseFloat(String(c.size_name ?? '').replace(/[^\d.]/g, '')) || 0;
const byBrandThenSize = (a: LpgCylinder, b: LpgCylinder) =>
  String(a.brand_name ?? '').localeCompare(String(b.brand_name ?? '')) || bySizeNumber(a) - bySizeNumber(b);

/**
 * Dropdown options: active cylinders, plus the one a saved line already holds,
 * brand then size. A native select: typing the brand's first letters jumps to it.
 */
export const cylOptionsOf = (cylinders: LpgCylinder[], t: (k: string, o?: any) => string, keep: any = '', gasOnly = false) =>
  [...cylinders]
    .sort(byBrandThenSize)
    .filter((c) => (Number(c.status) !== 0 && (!gasOnly || Number(c.sells_gas) !== 0)) || String(c.id) === String(keep))
    .map((c) => ({ id: String(c.id), name: t('lpgTrx:cylStock', { name: cylName(c), full: Number(c.full) || 0, empty: Number(c.empty) || 0 }) }));

/**
 * Empties a refill may take back for `cyl`: its own brand (no charge), or another
 * brand of the same size whose exchange rule accepts it (that rule's charge).
 */
export const acceptedEmpties = (cyl: LpgCylinder | undefined, cylinders: LpgCylinder[]) => {
  if (!cyl) return [];
  return cylinders
    .filter((c) => Number(c.pack_size_id) === Number(cyl.pack_size_id))
    .map((c) => {
      if (Number(c.manufacture_id) === Number(cyl.manufacture_id)) return { cyl: c, charge: 0 };
      return c.exchange && Number(c.exchange.accept) ? { cyl: c, charge: Number(c.exchange.charge) || 0 } : null;
    })
    .filter(Boolean) as { cyl: LpgCylinder; charge: number }[];
};

export const SECTION = 'rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3';
export const TH = 'px-2 py-2 font-medium whitespace-nowrap';
export const TD = 'px-2 py-1.5 align-top';

/** The LPG voucher id behind a voucher number, or null when it is not an LPG voucher. */
export const lpgVoucherIdFor = async (vrNo: string): Promise<number | null> => {
  try {
    const data = unwrap(await httpService.get(LPG_TRX_API.vouchers, { params: { q: vrNo, per_page: 10 } }));
    const hit = lpgList(data).find((row) => String(row.vr_no) === String(vrNo));
    return hit ? Number(hit.id) : null;
  } catch {
    return null;
  }
};

/** Prefixes an LPG voucher can carry: sale 3/10, purchase 4/9, cylinder 14, damaged 26, swap money 1/2/5. */
export const LPG_VOUCHER_PREFIXES = ['1', '2', '3', '4', '5', '9', '10', '14', '26'];
