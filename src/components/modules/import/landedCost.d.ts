export declare const LANDED_COST_TYPES: string[];
export declare const round2: (value: unknown) => number;
export declare const round4: (value: unknown) => number;
export declare const isLanded: (costType: string) => boolean;

export interface LandedItemInput {
  id?: number | string | null;
  qty?: number | string;
  unit_price_foreign?: number | string;
  fx_rate?: number | string | null;
  amount_foreign?: number | string;
  amount_bdt?: number | string;
  weight_per_unit?: number | string;
}

export interface LandedCostInput {
  cost_type: string;
  kind: 'estimate' | 'actual' | string;
  currency?: string;
  amount_foreign?: number | string;
  fx_rate?: number | string;
  amount_bdt?: number | string | null;
  allocation: 'value' | 'qty' | 'weight' | 'direct' | string;
  import_file_item_id?: number | string | null;
}

export declare const itemAmounts: (
  item: LandedItemInput,
  fileFxRate: number | string,
) => { amount_foreign: number; fx_rate: number; amount_bdt: number };

export declare const costBdt: (cost: LandedCostInput) => number;

export declare const effectiveCosts: <T extends LandedCostInput>(costs: T[], landedOnly?: boolean, status?: string) => T[];

export declare const allocateCost: (
  amount: number | string,
  allocation: string,
  items: LandedItemInput[],
  directItemId?: number | string | null,
) => number[];

export interface LandedResult {
  rows: { share: number; landed_unit_cost: number | null; suggested_sales_price: number | null }[];
  totals: {
    total_foreign: number;
    total_bdt: number;
    cost_estimate_bdt: number;
    cost_actual_bdt: number;
    cost_effective_landed_bdt: number;
    cost_non_landed_bdt: number;
    landed_bdt: number;
  };
}

export declare const computeLanded: (
  items: LandedItemInput[],
  costs: LandedCostInput[],
  marginPercent?: number | string,
  status?: string,
) => LandedResult;
