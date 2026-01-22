-- CapyWaveB inventory movements, accounts, and customers

alter table if exists public.inventory_items
  add column if not exists category text,
  add column if not exists color text;

create table if not exists public.inventory_movements (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null default auth.uid(),
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  movement_type text not null,
  quantity numeric not null,
  reason text,
  reference_type text,
  reference_id uuid,
  occurred_at timestamptz not null default now(),
  constraint inventory_movements_type_check check (movement_type in ('in','out','adjust'))
);

create unique index if not exists inventory_movements_unique_ref
  on public.inventory_movements (user_id, item_id, movement_type, reference_type, reference_id);

alter table public.inventory_movements enable row level security;

create policy "inventory_movements_select" on public.inventory_movements
  for select using (auth.uid() = user_id);
create policy "inventory_movements_insert" on public.inventory_movements
  for insert with check (auth.uid() = user_id);
create policy "inventory_movements_update" on public.inventory_movements
  for update using (auth.uid() = user_id);
create policy "inventory_movements_delete" on public.inventory_movements
  for delete using (auth.uid() = user_id);

create or replace function public.apply_inventory_movement(
  p_item_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_reason text default null,
  p_reference_type text default null,
  p_reference_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_current numeric;
  v_delta numeric;
  v_next numeric;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if p_quantity is null or p_quantity <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_quantity');
  end if;

  select stock_quantity into v_current
  from public.inventory_items
  where id = p_item_id and user_id = v_user_id
  for update;

  if v_current is null then
    return jsonb_build_object('ok', false, 'error', 'item_not_found');
  end if;

  if p_movement_type = 'in' then
    v_delta := p_quantity;
  elsif p_movement_type = 'out' then
    v_delta := -p_quantity;
  elsif p_movement_type = 'adjust' then
    v_delta := p_quantity;
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_type');
  end if;

  v_next := greatest(0, coalesce(v_current, 0) + v_delta);

  update public.inventory_items
  set stock_quantity = v_next
  where id = p_item_id and user_id = v_user_id;

  insert into public.inventory_movements (
    user_id,
    item_id,
    movement_type,
    quantity,
    reason,
    reference_type,
    reference_id
  )
  values (
    v_user_id,
    p_item_id,
    p_movement_type,
    p_quantity,
    p_reason,
    p_reference_type,
    p_reference_id
  )
  on conflict on constraint inventory_movements_unique_ref do nothing;

  return jsonb_build_object('ok', true, 'stock_quantity', v_next);
end;
$$;

create table if not exists public.accounts_payable (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null default auth.uid(),
  vendor_name text not null,
  category text,
  amount numeric not null,
  due_date date not null,
  status text not null default 'open',
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  constraint accounts_payable_status_check check (status in ('open','paid','overdue'))
);

create table if not exists public.accounts_receivable (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null default auth.uid(),
  customer_name text not null,
  category text,
  amount numeric not null,
  due_date date not null,
  status text not null default 'open',
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  constraint accounts_receivable_status_check check (status in ('open','paid','overdue'))
);

alter table public.accounts_payable enable row level security;
alter table public.accounts_receivable enable row level security;

create policy "accounts_payable_select" on public.accounts_payable
  for select using (auth.uid() = user_id);
create policy "accounts_payable_insert" on public.accounts_payable
  for insert with check (auth.uid() = user_id);
create policy "accounts_payable_update" on public.accounts_payable
  for update using (auth.uid() = user_id);
create policy "accounts_payable_delete" on public.accounts_payable
  for delete using (auth.uid() = user_id);

create policy "accounts_receivable_select" on public.accounts_receivable
  for select using (auth.uid() = user_id);
create policy "accounts_receivable_insert" on public.accounts_receivable
  for insert with check (auth.uid() = user_id);
create policy "accounts_receivable_update" on public.accounts_receivable
  for update using (auth.uid() = user_id);
create policy "accounts_receivable_delete" on public.accounts_receivable
  for delete using (auth.uid() = user_id);

create table if not exists public.customers (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null default auth.uid(),
  name text not null,
  customer_type text not null default 'pf',
  document text,
  email text,
  phone text,
  address text,
  created_at timestamptz not null default now(),
  constraint customers_type_check check (customer_type in ('pf','pj'))
);

alter table if exists public.customers
  add column if not exists customer_type text,
  add column if not exists document text,
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists address text;

alter table public.customers enable row level security;

create policy "customers_select" on public.customers
  for select using (auth.uid() = user_id);
create policy "customers_insert" on public.customers
  for insert with check (auth.uid() = user_id);
create policy "customers_update" on public.customers
  for update using (auth.uid() = user_id);
create policy "customers_delete" on public.customers
  for delete using (auth.uid() = user_id);
