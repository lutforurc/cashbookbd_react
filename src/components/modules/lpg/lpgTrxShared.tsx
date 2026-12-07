import { useEffect, useState, type KeyboardEvent } from 'react';
import Select, { type StylesConfig } from 'react-select';
import i18n from 'i18next';
import { API_BASE_URL } from '../../services/apiRoutes';
import httpService from '../../services/httpService';
import routes from '../../services/appRoutes';
import { failToast, unwrap } from '../quotation/quotationShared';
import useLocalStorage from '../../../hooks/useLocalStorage';
import { FIELD_HEIGHT_REM, FIELD_LABEL, withFieldHeight } from '../../../theme/fieldStyles';
import { matchesWords } from '../../utils/utils-functions/searchText';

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
  /** Bangla name (the Full product's name_local without "ভরা"); null when none. */
  bangla_name?: string | null;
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

/** One name, in the screen's language: the Bangla name on a Bangla screen (when set), else English. */
export const withBangla = (name: string, c?: { bangla_name?: string | null } | null) =>
  String(i18n.language ?? '').startsWith('bn') && c?.bangla_name ? c.bangla_name : name;

/** Both names, so typing either language finds a cylinder whichever one is shown. */
export const cylSearchText = (c: Partial<LpgCylinder>) => `${cylName(c)} ${c.bangla_name ?? ''}`;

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
 * brand then size. Shown in CylinderSelect, which searches them as typed.
 */
export const cylOptionsOf = (cylinders: LpgCylinder[], t: (k: string, o?: any) => string, keep: any = '', gasOnly = false) =>
  [...cylinders]
    .sort(byBrandThenSize)
    .filter((c) => (Number(c.status) !== 0 && (!gasOnly || Number(c.sells_gas) !== 0)) || String(c.id) === String(keep))
    .map((c) => ({ id: String(c.id), name: t('lpgTrx:cylStock', { name: withBangla(cylName(c), c), full: Number(c.full) || 0, empty: Number(c.empty) || 0 }), search: cylSearchText(c) }));

/**
 * The cylinder picker: DropdownCommon's props (data with a '' placeholder row,
 * onChange(e.target.value), onKeyDown to the next field), but you can type to
 * search -- every typed word must appear, in any order ("bash 12").
 */
export const CylinderSelect = ({
  id,
  name,
  label,
  value,
  onChange,
  onKeyDown,
  data,
}: {
  id?: string;
  name?: string;
  label?: string;
  value?: string;
  onChange?: (e: { target: { value: string } }) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  data: { id: string | number; name: string; search?: string }[];
}) => {
  const [themeMode] = useLocalStorage('color-theme', 'light');
  const dark = themeMode === 'dark';
  const [menuOpen, setMenuOpen] = useState(false);

  const placeholder = data.find((d) => String(d.id) === '')?.name;
  const options = data.filter((d) => String(d.id) !== '').map((d) => ({ value: String(d.id), label: d.name, search: d.search ?? '' }));
  const selected = options.find((o) => o.value === String(value ?? '')) ?? null;

  // The theme's searchable dropdown look (DdlMultiline / ProductDropdown), so
  // the cylinder box matches the customer and product boxes beside it.
  const styles: StylesConfig<any> = {
    control: (base, state) => ({
      ...base,
      minHeight: FIELD_HEIGHT_REM,
      borderRadius: 0,
      borderColor: state.isFocused ? 'rgb(var(--c-blue-500))' : dark ? 'rgb(var(--c-strokedark))' : 'rgb(var(--c-gray-300))',
      backgroundColor: dark ? 'rgb(var(--c-form-input))' : 'rgb(var(--c-gray-3))',
      color: dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))',
      boxShadow: state.isFocused ? '0 0 0 1px rgb(var(--c-blue-500))' : '',
      fontSize: '0.9rem',
      '&:hover': { borderColor: state.isFocused ? 'rgb(var(--c-blue-500))' : dark ? 'rgb(var(--c-strokedark))' : 'rgb(var(--c-gray-300))' },
    }),
    option: (base, { isFocused, isSelected }) => ({
      ...base,
      whiteSpace: 'normal',
      backgroundColor: isFocused
        ? dark ? 'rgb(var(--c-graydark))' : 'rgb(var(--c-gray-200))'
        : isSelected
          ? dark ? 'rgb(var(--c-gray-600))' : 'rgb(var(--c-gray-300))'
          : dark ? 'rgb(var(--c-form-input))' : 'rgb(var(--c-white))',
      color: dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))',
      fontSize: '0.8rem',
      '&:hover': {
        backgroundColor: dark ? 'rgb(var(--c-gray-600))' : 'rgb(var(--c-gray-300))',
        color: dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))',
      },
    }),
    menu: (base) => ({
      ...base,
      zIndex: 1000,
      backgroundColor: dark ? 'rgb(var(--c-graydark))' : 'rgb(var(--c-white))',
      borderColor: dark ? 'rgb(var(--c-bodydark2))' : 'rgb(var(--c-black-2))',
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
    placeholder: (base) => ({ ...base, color: 'rgb(var(--c-placeholder))' }),
    singleValue: (base) => ({ ...base, color: dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))' }),
    input: (base) => ({ ...base, color: dark ? 'rgb(var(--c-white))' : 'rgb(var(--c-black-2))' }),
  };

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id || name} className={`${FIELD_LABEL} text-left text-sm`}>
          {label}
        </label>
      )}
      <Select
        inputId={id}
        name={name}
        options={options}
        value={selected}
        placeholder={placeholder}
        isClearable
        onChange={(o: any) => onChange?.({ target: { value: o?.value ?? '' } })}
        onMenuOpen={() => setMenuOpen(true)}
        onMenuClose={() => setMenuOpen(false)}
        onKeyDown={(e) => {
          // Menu open: let Enter pick the row first, then move on.
          if (e.key === 'Enter' && menuOpen) window.setTimeout(() => onKeyDown?.(e), 0);
          else onKeyDown?.(e);
        }}
        // Both names, Bangla digits folded, every word (searchText.ts). The
        // search text, not the label, so the stock counts in the label don't
        // make "12" find a cylinder holding 12 full.
        filterOption={(option: any, input: string) => matchesWords(option.data?.search || option.label, input)}
        styles={withFieldHeight(styles)}
        menuPortalTarget={document.body}
      />
    </div>
  );
};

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
