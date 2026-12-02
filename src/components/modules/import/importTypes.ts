/** Shapes from the Phase 1 contract. Numbers may arrive as strings from MySQL DECIMAL. */
type Num = number | string;

export interface ImportFileHeader {
  id?: number;
  file_no: string;
  status: string;
  supplier_party_id: string;
  supplier_name?: string;
  country: string;
  port_of_loading: string;
  port_of_discharge: string;
  incoterm: string;
  currency: string;
  fx_rate: Num;
  pi_no: string;
  pi_date: string;
  lc_no: string;
  lc_bank_coa4_id: string;
  lc_bank_name?: string;
  lc_date: string;
  lc_expiry_date: string;
  last_shipment_date: string;
  lc_margin_percent: Num;
  payment_terms: string;
  usance_days: Num;
  clearing_agent_party_id: string;
  clearing_agent_name?: string;
  margin_percent: Num;
  remarks: string;
}

export interface ImportFileItem {
  id?: number | null;
  /** Client-only key for a row not yet saved. */
  key: string;
  product_id: string;
  product_name?: string;
  product_code?: string;
  hs_code: string;
  description: string;
  qty: Num;
  unit: string;
  weight_per_unit: Num;
  unit_price_foreign: Num;
  fx_rate: Num;
  amount_foreign?: Num;
  amount_bdt?: Num;
  /** Phase 3: the final landed unit cost once posted; blank before. */
  landed_unit_cost_bdt?: Num;
  /** The product's sales price now, and the price the margin suggests. */
  sales_price?: Num;
  suggested_sales_price?: Num;
}

export interface ImportCost {
  id?: number | null;
  key: string;
  import_file_item_id: string;
  item_label?: string;
  cost_type: string;
  kind: string;
  currency: string;
  amount_foreign: Num;
  fx_rate: Num;
  amount_bdt?: Num | null;
  allocation: string;
  credit_coa4_id: string;
  credit_head_name?: string;
  note: string;
  cost_date: string;
  /** 'hs_estimate' marks a row the duty estimate wrote. */
  source?: string;
}

export interface ImportEvent {
  id: number;
  event: string;
  note?: string | null;
  payload?: any;
  created_by_name?: string;
  created_at: string;
}

export interface ImportFileListRow {
  id: number;
  file_no: string;
  status: string;
  pi_no?: string;
  pi_date?: string;
  supplier_name?: string;
  country?: string;
  currency?: string;
  fx_rate?: Num;
  lc_no?: string;
  lc_expiry_date?: string;
  total_foreign?: Num;
  total_bdt?: Num;
  cost_bdt?: Num;
  landed_bdt?: Num;
  item_count?: Num;
  created_at?: string;
}

/** Phase 2. Quantities per item on one shipment, keyed by the saved item's id. */
export interface ImportShipmentQty {
  shipped_qty: Num;
  received_qty: Num;
  short_qty: Num;
  damaged_qty: Num;
}

export interface ImportShipment {
  id?: number | null;
  key: string;
  bl_no: string;
  container_no: string;
  shipping_line: string;
  vessel: string;
  shipment_date: string;
  eta: string;
  arrival_date: string;
  free_time_until: string;
  remarks: string;
  qty: Record<string, ImportShipmentQty>;
}

export interface ImportDocument {
  id: number;
  shipment_id?: number | null;
  doc_type: string;
  doc_no?: string | null;
  doc_date?: string | null;
  expiry_date?: string | null;
  original_name?: string;
  mime?: string;
  size?: Num;
  uploaded_by_name?: string;
  created_at?: string;
}

export interface ImportChecklistRow {
  stage: string;
  doc_type: string;
  label?: string;
  present: boolean;
}

export interface ImportAlert {
  file_id: number;
  file_no?: string;
  type: string;
  date?: string | null;
  days_left?: number | null;
  message?: string;
}

/** Phase 3. A voucher the post (or a late cost) wrote for the file. */
export interface ImportVoucher {
  role: string;
  main_trx_id: number;
  vr_no: string;
  vr_date?: string;
  amount?: Num;
}

/** Phase 4. One payment against the file; a cancel keeps the row as 'cancelled'. */
export interface ImportPayment {
  id: number;
  payment_type: string;
  payment_date?: string;
  currency: string;
  amount_foreign: Num;
  payment_rate: Num;
  amount_bdt: Num;
  file_rate: Num;
  fx_diff_bdt: Num;
  source_coa4_id?: number | string | null;
  source_head_name?: string;
  main_trx_id?: number | null;
  vr_no?: string;
  status: 'active' | 'cancelled' | string;
  cancel_reason?: string | null;
  note?: string | null;
}

/** Phase 4. What is still owed on the file, and the margin the bank holds. */
export interface ImportDue {
  total_foreign: Num;
  paid_foreign: Num;
  due_foreign: Num;
  due_bdt_at_file_rate: Num;
  margin_held_bdt: Num;
  /** Sum of fx_diff_bdt over active payments: above 0 is a net loss, below 0 a net gain. */
  fx_gain_loss_total: Num;
}
