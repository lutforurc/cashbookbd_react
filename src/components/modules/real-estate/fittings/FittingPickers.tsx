import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import MultiSelectDropdown from '../../../utils/utils-functions/MultiSelectDropdown';

/**
 * The two pickers a fittings line is made of, built on the app's own
 * dropdowns so they match every other form and theme: ProductDropdown (the
 * Product List, searched as on the sales and purchase screens) and
 * MultiSelectDropdown (the Brand list). Brands are kept as their names, joined
 * with ", ", which is how a line stores and prints them.
 *
 * Both open their lists on <body> above the SideDrawer (z-10000).
 */

export type Product = { id: number; name: string; unit_name?: string | null; brand?: string | null; rate: number };
export type Brand = { id: number; name: string };

/** A ProductDropdown option as a fittings line wants it: rate = sales price, else purchase price. */
const toProduct = (option: any): Product | null =>
  option
    ? {
        id: Number(option.value),
        name: option.label,
        unit_name: option.label_5 || null,
        brand: option.brand || null,
        rate: Number(option.label_4) > 0 ? Number(option.label_4) : Number(option.label_3) || 0,
      }
    : null;

export const ProductPick = ({
  id,
  name,
  onChange,
}: {
  id: string | number | null | undefined;
  name?: string | null;
  onChange: (product: Product | null) => void;
}) => (
  <ProductDropdown
    value={id ? { value: String(id), label: name || '' } : null}
    onSelect={(option) => onChange(toProduct(option))}
    menuZIndex={99999}
  />
);

const split = (text?: string | null) =>
  String(text || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const BrandsPick = ({
  brands,
  value,
  onChange,
  placeholder,
}: {
  brands: Brand[];
  value: string | null | undefined;
  onChange: (text: string) => void;
  placeholder?: string;
}) => {
  const names = split(value);
  // A name no longer in the Brand list still shows, so an old line reads as it was saved.
  const options = [
    ...brands.map((b) => ({ value: b.name, label: b.name })),
    ...names.filter((n) => !brands.some((b) => b.name === n)).map((n) => ({ value: n, label: n })),
  ];
  return (
    <div>
      <MultiSelectDropdown
        options={options}
        value={options.filter((o) => names.includes(String(o.value)))}
        onChange={(list) => onChange(list.map((o) => o.value).join(', '))}
        placeholder={placeholder}
        selectionLabel="brand"
        menuPortal
      />
      {names.length > 0 && <div className="mt-0.5 text-xs text-[rgb(var(--c-text-muted))]">{names.join(', ')}</div>}
    </div>
  );
};
