export type Product = {
  id: string;
  name: string;
  type: string;
  sku: string | null;
  unit: string | null;
  dimensions: { width_mm?: number | null; height_mm?: number | null; length_mm?: number | null; thickness_mm?: number | null } | null;
  cost_price: number | null;
  selling_price: number | null;
  stock_quantity: number | null;
  min_stock_level: number | null;
  is_active: boolean | null;
  supplier_id: string | null;
  category: string | null;
  color: string | null;
  created_at: string;
};

export type Sale = {
  id: string;
  customer_id: string | null;
  channel: string;
  external_id: string | null;
  status: string | null;
  total_amount: number | null;
  net_profit: number | null;
  sale_date: string | null;
  region: string | null;
  created_at: string;
};

export type DailyTask = {
  id: string;
  task_name: string;
  task_date: string; // YYYY-MM-DD
  done: boolean;
  created_at: string;
  updated_at: string;
};

export type Alert = {
  id: string;
  product_id: string | null;
  alert_type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  resolved: boolean;
  created_at: string;
  resolved_at: string | null;
};

// === Novos tipos ===

export type Supply = {
  id: string;
  name: string;
  category: string;
  unit: string;
  supplier_name: string | null;
  cost_per_unit: number;
  stock_qty: number;
  min_qty: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Expense = {
  id: string;
  category: string;
  amount: number;
  payment_method: string | null;
  vendor: string | null;
  notes: string | null;
  paid_at: string;
  created_at: string;
  updated_at: string;
};

export type PackingKit = {
  id: string;
  name: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type PackingKitItem = {
  id: string;
  kit_id: string;
  supply_id: string;
  qty_per_order: number;
  created_at: string;
  updated_at: string;
};

export type PurchaseQuote = {
  id: string;
  supplier_name: string;
  title: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PurchaseQuoteItem = {
  id: string;
  quote_id: string;
  supply_id: string | null;
  product_id: string | null;
  description: string;
  unit: string;
  qty: number;
  unit_cost: number;
  created_at: string;
  updated_at: string;
};

export type InventoryItem = {
  id: string;
  name: string;
  type: string;
  stock_quantity: number | null;
  dimensions: { width_mm?: number | null; height_mm?: number | null; length_mm?: number | null; thickness_mm?: number | null } | null;
  category: string | null;
  color: string | null;
  created_at: string;
};

export type InventoryMovement = {
  id: string;
  item_id: string;
  movement_type: 'in' | 'out' | 'adjust';
  quantity: number;
  reason: string | null;
  reference_type: string | null;
  reference_id: string | null;
  occurred_at: string;
};

export type AccountPayable = {
  id: string;
  vendor_name: string;
  category: string | null;
  amount: number;
  due_date: string;
  status: 'open' | 'paid' | 'overdue';
  paid_at: string | null;
  notes: string | null;
  created_at: string;
};

export type AccountReceivable = {
  id: string;
  sale_id: string | null;
  customer_name: string;
  category: string | null;
  amount: number;
  due_date: string;
  status: 'open' | 'paid' | 'overdue';
  paid_at: string | null;
  notes: string | null;
  created_at: string;
};

export type Customer = {
  id: string;
  name: string;
  customer_type: 'pf' | 'pj';
  document: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
};
