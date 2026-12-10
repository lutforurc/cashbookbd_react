export type AreaRow = {
  id: number;
  name: string;
  bangla?: string | null;
  somity_id?: string | number | null;
  collection_date?: number | string | null;
  officer_id?: number | string | null;
  officer_name?: string | null;
  thana_id?: number | string | null;
  thana_name?: string | null;
  thana_name_local?: string | null;
  district_id?: number | string | null;
  district_name?: string | null;
  district_name_local?: string | null;
  division_id?: number | string | null;
  division_name?: string | null;
  division_name_local?: string | null;
  members?: number | null;
  debit_bal?: number | string | null;
  credit_bal?: number | string | null;
};

/** The Bangla address name when the screen is in Bangla and one is stored; the English one otherwise. */
export const pickName = (language: string | undefined, name?: string | null, local?: string | null) =>
  (language?.startsWith('bn') && local?.trim() ? local : name) || '';

export const toNumber = (value: unknown) => {
  const parsed = Number(String(value ?? 0).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

const fmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (value: unknown) => fmt.format(toNumber(value));

// {data:[...]} or {data:{data:[...]}} -- the envelope differs by controller.
export const readList = (body: any): any[] => {
  const raw = body?.data?.data ?? body?.data ?? body;
  return Array.isArray(raw) ? raw : [];
};
