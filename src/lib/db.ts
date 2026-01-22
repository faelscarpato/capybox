import { supabase } from './supabase';
import type {
  Product,
  Supply,
  Expense,
  PackingKit,
  PackingKitItem,
  PurchaseQuote,
  PurchaseQuoteItem,
  InventoryItem,
  InventoryMovement,
  AccountPayable,
  AccountReceivable,
  Customer
} from './types';

// === Produtos ===

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('id,name,type,sku,unit,dimensions,cost_price,selling_price,stock_quantity,min_stock_level,is_active,supplier_id,category,color,created_at')
    .eq('type', 'product')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data as Product[]) ?? [];
}

export async function upsertProduct(p: Partial<Product> & { name: string; type?: string }): Promise<void> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    throw new Error('Usuario nao autenticado.');
  }
  const payload = {
    user_id: userData.user.id,
    name: p.name,
    type: p.type ?? 'product',
    sku: p.sku ?? null,
    unit: p.unit ?? null,
    dimensions: p.dimensions ?? {},
    cost_price: p.cost_price ?? 0,
    selling_price: p.selling_price ?? 0,
    stock_quantity: p.stock_quantity ?? 0,
    min_stock_level: p.min_stock_level ?? 0,
    is_active: p.is_active ?? true,
    supplier_id: p.supplier_id ?? null,
    category: p.category ?? null,
    color: p.color ?? null
  };
  const { error } = await supabase.from('inventory_items').insert(payload);
  if (error) throw error;
}

export async function updateProduct(id: string, patch: Partial<Product>): Promise<void> {
  const { error } = await supabase.from('inventory_items').update(patch).eq('id', id);
  if (error) throw error;
}

export async function applySale(args: {
  product_id: string;
  customer_id?: string | null;
  quantity: number;
  channel: string;
  region?: string | null;
  sale_price: number;
  item_cost?: number | null;
  shipping_cost?: number;
  channel_fee_rate?: number | null;
  packaging_cost?: number | null;
  extra_cost?: number;
  notes?: string | null;
  sold_at?: string;
}): Promise<string> {
  const totalAmount = Math.max(0, Number(args.sale_price ?? 0) * Math.max(1, Number(args.quantity ?? 1)));
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    throw new Error('Usuario nao autenticado.');
  }

  let customerName = 'Cliente nao informado';
  if (args.customer_id) {
    const { data: customerRow, error: customerError } = await supabase
      .from('customers')
      .select('name')
      .eq('id', args.customer_id)
      .single();
    if (customerError) throw customerError;
    customerName = customerRow?.name ?? customerName;
  }

  const { data, error } = await supabase
    .from('sales')
    .insert({
      user_id: userData.user.id,
      customer_id: args.customer_id ?? null,
      channel: args.channel,
      region: args.region ?? null,
      total_amount: totalAmount,
      net_profit: null,
      sale_date: args.sold_at ?? new Date().toISOString(),
      status: 'open'
    })
    .select('id')
    .single();
  if (error) throw error;
  const saleId = (data as { id: string }).id;

  const { error: itemError } = await supabase.from('sale_items').insert({
    sale_id: saleId,
    item_id: args.product_id,
    quantity: Math.max(1, Number(args.quantity ?? 1)),
    unit_price: Number(args.sale_price ?? 0),
    cost_snapshot: args.item_cost ?? null
  });
  if (itemError) throw itemError;

  const { error: movementError } = await supabase.rpc('apply_inventory_movement', {
    p_item_id: args.product_id,
    p_movement_type: 'out',
    p_quantity: Math.max(1, Number(args.quantity ?? 1)),
    p_reason: 'Venda',
    p_reference_type: 'sale',
    p_reference_id: saleId
  });
  if (movementError) throw movementError;

  const { error: receivableError } = await supabase.from('accounts_receivable').insert({
    sale_id: saleId,
    customer_name: customerName,
    category: 'venda',
    amount: totalAmount,
    due_date: new Date().toISOString().slice(0, 10),
    status: 'open'
  });
  if (receivableError) throw receivableError;

  return saleId;
}

// === Tarefas diárias ===

export async function ensureTodayTasks(_defaultTasks: string[]): Promise<void> {
  const { error } = await supabase.rpc('ensure_daily_tasks');
  if (error) throw error;
}

export async function getTodayTasks(): Promise<Array<{ id: string; task_name: string; done: boolean }>> {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const task_date = `${yyyy}-${mm}-${dd}`;

  const { data, error } = await supabase
    .from('daily_tasks')
    .select('id,description,is_completed')
    .eq('due_date', task_date)
    .order('description', { ascending: true });
  if (error) throw error;
  return ((data as any[]) ?? []).map((row) => ({
    id: row.id,
    task_name: row.description,
    done: row.is_completed
  }));
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  const { error } = await supabase.from('daily_tasks').update({ is_completed: done }).eq('id', id);
  if (error) throw error;
}

// === Resumo de vendas ===

export async function getSalesSummaryLastNDays(days: number): Promise<{ gross: number; net_est: number; count: number }> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('sales')
    .select('total_amount,net_profit,sale_date')
    .gte('sale_date', since);
  if (error) throw error;

  let gross = 0;
  let net_est = 0;
  let count = 0;

  for (const row of (data as any[]) ?? []) {
    const total = Number(row.total_amount ?? 0);
    const net = row.net_profit == null ? total : Number(row.net_profit);
    gross += total;
    net_est += net;
    count += 1;
  }

  return { gross, net_est, count };
}

export type TodaySaleRow = {
  sale_date: string;
  total_amount: number | null;
  net_profit: number | null;
  region: string | null;
};

export async function listTodaySales(): Promise<TodaySaleRow[]> {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const startISO = new Date(`${yyyy}-${mm}-${dd}T00:00:00`).toISOString();
  const endISO = new Date(`${yyyy}-${mm}-${dd}T23:59:59`).toISOString();

  const { data, error } = await supabase
    .from('sales')
    .select('sale_date,total_amount,net_profit,region')
    .gte('sale_date', startISO)
    .lte('sale_date', endISO)
    .order('sale_date', { ascending: false });
  if (error) throw error;
  return (data as TodaySaleRow[]) ?? [];
}

export type SaleRow = {
  sale_date: string | null;
  total_amount: number | null;
  net_profit: number | null;
  region: string | null;
  status: string | null;
  channel: string | null;
};

export async function listSalesInRange(startISO: string, endISO: string): Promise<SaleRow[]> {
  const { data, error } = await supabase
    .from('sales')
    .select('sale_date,total_amount,net_profit,region,status,channel')
    .gte('sale_date', startISO)
    .lte('sale_date', endISO);
  if (error) throw error;
  return (data as SaleRow[]) ?? [];
}

// === Cartonagem (MVP) ===

export type CartonQuoteSpecs = {
  c_mm: number;
  l_mm: number;
  a_mm: number;
  qty: number;
  sheet_w_mm: number;
  sheet_h_mm: number;
  joint_mm: number;
  flap_mm?: number | null;
  price_per_m2: number;
  setup_die: number;
  setup_plate: number;
  margin_percent: number;
};

export type CartonQuoteResult = {
  ok: boolean;
  error?: string;
  blank_w_mm?: number;
  blank_h_mm?: number;
  blank_area_m2?: number;
  per_sheet?: number;
  sheets_needed?: number;
  waste_percent?: number;
  material_cost?: number;
  setup_cost?: number;
  subtotal_cost?: number;
  final_price?: number;
  unit_price?: number;
};

export async function calcCartonQuote(specs: CartonQuoteSpecs): Promise<CartonQuoteResult> {
  const { data, error } = await supabase.rpc('calc_carton_quote', { p_specs: specs });
  if (error) throw error;
  return (data as CartonQuoteResult) ?? { ok: false, error: 'no_data' };
}

export async function suggestScrapsForBlank(
  blank_w_mm: number,
  blank_h_mm: number,
  limit = 10
): Promise<InventoryItem[]> {
  const { data, error } = await supabase.rpc('suggest_scraps_for_blank', {
    p_blank_w_mm: blank_w_mm,
    p_blank_h_mm: blank_h_mm,
    p_limit: limit
  });
  if (error) throw error;
  return (data as InventoryItem[]) ?? [];
}

export async function listScrapItems(): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('id,name,type,stock_quantity,dimensions,category,color,created_at')
    .eq('type', 'scrap')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as InventoryItem[]) ?? [];
}

export async function createScrapItem(payload: {
  name: string;
  stock_quantity: number;
  width_mm: number;
  height_mm: number;
  category?: string | null;
  color?: string | null;
}): Promise<void> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    throw new Error('Usuario nao autenticado.');
  }
  const { error } = await supabase.from('inventory_items').insert({
    user_id: userData.user.id,
    name: payload.name,
    type: 'scrap',
    stock_quantity: payload.stock_quantity,
    dimensions: {
      width_mm: payload.width_mm,
      height_mm: payload.height_mm
    },
    category: payload.category ?? null,
    color: payload.color ?? null
  });
  if (error) throw error;
}

// === Insumos ===

export async function listSupplies(): Promise<Supply[]> {
  const { data, error } = await supabase
    .from('supplies')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) throw error;
  return (data as Supply[]) ?? [];
}

export async function upsertSupply(p: Partial<Supply> & { name: string; category: string; unit: string }): Promise<void> {
  const { error } = await supabase.from('supplies').upsert(p, { onConflict: 'user_id,name' });
  if (error) throw error;
}

export async function updateSupply(id: string, patch: Partial<Supply>): Promise<void> {
  const { error } = await supabase.from('supplies').update(patch).eq('id', id);
  if (error) throw error;
}

// === Despesas ===

export async function listExpenses(): Promise<Expense[]> {
  const { data, error } = await supabase.from('expenses').select('*').order('paid_at', { ascending: false });
  if (error) throw error;
  return (data as Expense[]) ?? [];
}

export async function listExpensesInRange(startISO: string, endISO: string): Promise<Expense[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .gte('paid_at', startISO)
    .lte('paid_at', endISO)
    .order('paid_at', { ascending: true });
  if (error) throw error;
  return (data as Expense[]) ?? [];
}

export async function addExpense(e: {
  category: string;
  amount: number;
  payment_method?: string | null;
  vendor?: string | null;
  notes?: string | null;
  paid_at?: string;
}): Promise<void> {
  const { error } = await supabase.from('expenses').insert({
    category: e.category,
    amount: e.amount,
    payment_method: e.payment_method ?? null,
    vendor: e.vendor ?? null,
    notes: e.notes ?? null,
    paid_at: e.paid_at ?? new Date().toISOString()
  });
  if (error) throw error;
}

// === Kits de Embalagem ===

export async function listPackingKits(): Promise<PackingKit[]> {
  const { data, error } = await supabase
    .from('packing_kits')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) throw error;
  return (data as PackingKit[]) ?? [];
}

export async function upsertPackingKit(p: Partial<PackingKit> & { name: string }): Promise<void> {
  const { error } = await supabase.from('packing_kits').upsert(p, { onConflict: 'user_id,name' });
  if (error) throw error;
}

export async function updatePackingKit(id: string, patch: Partial<PackingKit>): Promise<void> {
  const { error } = await supabase.from('packing_kits').update(patch).eq('id', id);
  if (error) throw error;
}

export async function listPackingKitItems(kitId: string): Promise<PackingKitItem[]> {
  const { data, error } = await supabase
    .from('packing_kit_items')
    .select('*')
    .eq('kit_id', kitId);
  if (error) throw error;
  return (data as PackingKitItem[]) ?? [];
}

export async function listAllPackingKitItems(): Promise<PackingKitItem[]> {
  const { data, error } = await supabase.from('packing_kit_items').select('*');
  if (error) throw error;
  return (data as PackingKitItem[]) ?? [];
}

export async function upsertPackingKitItem(p: Partial<PackingKitItem> & { kit_id: string; supply_id: string; qty_per_order: number }): Promise<void> {
  const { error } = await supabase.from('packing_kit_items').upsert(p, { onConflict: 'kit_id,supply_id' });
  if (error) throw error;
}

export async function updatePackingKitItem(id: string, patch: Partial<PackingKitItem>): Promise<void> {
  const { error } = await supabase.from('packing_kit_items').update(patch).eq('id', id);
  if (error) throw error;
}

export async function applyPackingKit(kit_id: string): Promise<number> {
  const { data, error } = await supabase.rpc('apply_packing_kit', { p_kit_id: kit_id });
  if (error) throw error;
  return data as number;
}

export async function getPackingKitCost(kit_id: string): Promise<number> {
  const { data, error } = await supabase.rpc('get_packing_kit_cost', { p_kit_id: kit_id });
  if (error) throw error;
  return data as number;
}

// === Orcamentos ===

export async function listPurchaseQuotes(): Promise<PurchaseQuote[]> {
  const { data, error } = await supabase
    .from('purchase_quotes')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as PurchaseQuote[]) ?? [];
}

export async function createPurchaseQuote(p: {
  supplier_name: string;
  title?: string | null;
  status?: string;
  notes?: string | null;
}): Promise<PurchaseQuote> {
  const { data, error } = await supabase
    .from('purchase_quotes')
    .insert({
      supplier_name: p.supplier_name,
      title: p.title ?? null,
      status: p.status ?? 'draft',
      notes: p.notes ?? null
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as PurchaseQuote;
}

export async function updatePurchaseQuote(id: string, patch: Partial<PurchaseQuote>): Promise<void> {
  const { error } = await supabase.from('purchase_quotes').update(patch).eq('id', id);
  if (error) throw error;
}

export async function listPurchaseQuoteItems(quoteId: string): Promise<PurchaseQuoteItem[]> {
  const { data, error } = await supabase
    .from('purchase_quote_items')
    .select('*')
    .eq('quote_id', quoteId);
  if (error) throw error;
  return (data as PurchaseQuoteItem[]) ?? [];
}

export async function listAllPurchaseQuoteItems(): Promise<PurchaseQuoteItem[]> {
  const { data, error } = await supabase.from('purchase_quote_items').select('*');
  if (error) throw error;
  return (data as PurchaseQuoteItem[]) ?? [];
}

export async function addPurchaseQuoteItem(p: {
  quote_id: string;
  supply_id?: string | null;
  product_id?: string | null;
  description: string;
  unit: string;
  qty: number;
  unit_cost: number;
}): Promise<void> {
  const { error } = await supabase.from('purchase_quote_items').insert({
    quote_id: p.quote_id,
    supply_id: p.supply_id ?? null,
    product_id: p.product_id ?? null,
    description: p.description,
    unit: p.unit,
    qty: p.qty,
    unit_cost: p.unit_cost
  });
  if (error) throw error;
}

export async function updatePurchaseQuoteItem(id: string, patch: Partial<PurchaseQuoteItem>): Promise<void> {
  const { error } = await supabase.from('purchase_quote_items').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deletePurchaseQuoteItem(id: string): Promise<void> {
  const { error } = await supabase.from('purchase_quote_items').delete().eq('id', id);
  if (error) throw error;
}

// === Estoque preditivo ===

export type SalesSampleRow = {
  sale_date: string | null;
  total_amount: number | null;
};

export async function listSalesSince(startISO: string): Promise<SalesSampleRow[]> {
  const { data, error } = await supabase
    .from('sales')
    .select('sale_date,total_amount')
    .gte('sale_date', startISO);
  if (error) throw error;
  return (data as SalesSampleRow[]) ?? [];
}

// === Estoque (movimentos) ===

export async function listInventoryItems(): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('id,name,type,stock_quantity,dimensions,category,color,created_at')
    .or('is_active.is.null,is_active.eq.true')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data as InventoryItem[]) ?? [];
}

export async function listInventoryMovements(): Promise<InventoryMovement[]> {
  const { data, error } = await supabase
    .from('inventory_movements')
    .select('id,item_id,movement_type,quantity,reason,reference_type,reference_id,occurred_at')
    .order('occurred_at', { ascending: false });
  if (error) throw error;
  return (data as InventoryMovement[]) ?? [];
}

export async function applyInventoryMovement(payload: {
  item_id: string;
  movement_type: 'in' | 'out' | 'adjust';
  quantity: number;
  reason?: string | null;
}): Promise<{ ok: boolean; stock_quantity?: number; error?: string }> {
  const { data, error } = await supabase.rpc('apply_inventory_movement', {
    p_item_id: payload.item_id,
    p_movement_type: payload.movement_type,
    p_quantity: payload.quantity,
    p_reason: payload.reason ?? null,
    p_reference_type: 'manual',
    p_reference_id: null
  });
  if (error) throw error;
  return (data as any) ?? { ok: false, error: 'no_data' };
}

// === Clientes ===

export async function listCustomers(): Promise<Customer[]> {
  const { data, error } = await supabase
    .from('customers')
    .select('id,name,customer_type,document,email,phone,address,created_at')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data as Customer[]) ?? [];
}

export async function createCustomer(payload: {
  name: string;
  customer_type: 'pf' | 'pj';
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}): Promise<void> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    throw new Error('Usuario nao autenticado.');
  }
  const { error } = await supabase.from('customers').insert({
    user_id: userData.user.id,
    name: payload.name,
    customer_type: payload.customer_type,
    document: payload.document ?? null,
    email: payload.email ?? null,
    phone: payload.phone ?? null,
    address: payload.address ?? null
  });
  if (error) throw error;
}

export async function updateCustomer(id: string, patch: Partial<Customer>): Promise<void> {
  const { error } = await supabase.from('customers').update(patch).eq('id', id);
  if (error) throw error;
}

// === Contas a pagar/receber ===

export async function listAccountsPayable(): Promise<AccountPayable[]> {
  const { data, error } = await supabase
    .from('accounts_payable')
    .select('id,vendor_name,category,amount,due_date,status,paid_at,notes,created_at')
    .order('due_date', { ascending: true });
  if (error) throw error;
  return (data as AccountPayable[]) ?? [];
}

export async function listAccountsReceivable(): Promise<AccountReceivable[]> {
  const { data, error } = await supabase
    .from('accounts_receivable')
    .select('id,sale_id,customer_name,category,amount,due_date,status,paid_at,notes,created_at')
    .order('due_date', { ascending: true });
  if (error) throw error;
  return (data as AccountReceivable[]) ?? [];
}

export async function createAccountPayable(payload: {
  vendor_name: string;
  category?: string | null;
  amount: number;
  due_date: string;
  notes?: string | null;
}): Promise<void> {
  const { error } = await supabase.from('accounts_payable').insert({
    vendor_name: payload.vendor_name,
    category: payload.category ?? null,
    amount: payload.amount,
    due_date: payload.due_date,
    notes: payload.notes ?? null,
    status: 'open'
  });
  if (error) throw error;
}

export async function createAccountReceivable(payload: {
  customer_name: string;
  category?: string | null;
  amount: number;
  due_date: string;
  notes?: string | null;
}): Promise<void> {
  const { error } = await supabase.from('accounts_receivable').insert({
    customer_name: payload.customer_name,
    category: payload.category ?? null,
    amount: payload.amount,
    due_date: payload.due_date,
    notes: payload.notes ?? null,
    status: 'open'
  });
  if (error) throw error;
}

export async function updateAccountPayable(id: string, patch: Partial<AccountPayable>): Promise<void> {
  const { error } = await supabase.from('accounts_payable').update(patch).eq('id', id);
  if (error) throw error;
}

export async function updateAccountReceivable(id: string, patch: Partial<AccountReceivable>): Promise<void> {
  const { error } = await supabase.from('accounts_receivable').update(patch).eq('id', id);
  if (error) throw error;
}

export async function updateSaleStatus(id: string, status: string): Promise<void> {
  const { error } = await supabase.from('sales').update({ status }).eq('id', id);
  if (error) throw error;
}

export type SaleItemRow = {
  sale_id: string;
  item_id: string | null;
  quantity: number;
};

async function listSaleIdsInRange(startISO: string, endISO: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('sales')
    .select('id')
    .gte('sale_date', startISO)
    .lte('sale_date', endISO);
  if (error) throw error;
  return (data as Array<{ id: string }>).map((row) => row.id);
}

export async function listSaleItemsInRange(startISO: string, endISO: string): Promise<SaleItemRow[]> {
  const saleIds = await listSaleIdsInRange(startISO, endISO);
  if (!saleIds.length) return [];
  const { data, error } = await supabase
    .from('sale_items')
    .select('sale_id,item_id,quantity')
    .in('sale_id', saleIds);
  if (error) throw error;
  return (data as SaleItemRow[]) ?? [];
}

export async function listSaleItemsSince(startISO: string): Promise<SaleItemRow[]> {
  const saleIds = await listSaleIdsInRange(startISO, new Date().toISOString());
  if (!saleIds.length) return [];
  const { data, error } = await supabase
    .from('sale_items')
    .select('sale_id,item_id,quantity')
    .in('sale_id', saleIds);
  if (error) throw error;
  return (data as SaleItemRow[]) ?? [];
}
