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

  if exists (
    select 1
    from public.inventory_movements
    where user_id = v_user_id
      and item_id = p_item_id
      and movement_type = p_movement_type
      and reference_type is not distinct from p_reference_type
      and reference_id is not distinct from p_reference_id
  ) then
    return jsonb_build_object('ok', true, 'stock_quantity', v_current);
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
  on conflict (user_id, item_id, movement_type, reference_type, reference_id) do nothing;

  return jsonb_build_object('ok', true, 'stock_quantity', v_next);
end;
$$;
