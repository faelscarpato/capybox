-- CapyWaveB CartonOps MVP RPCs

create or replace function public.calc_carton_quote(p_specs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  c_mm numeric := coalesce((p_specs->>'c_mm')::numeric, 0);
  l_mm numeric := coalesce((p_specs->>'l_mm')::numeric, 0);
  a_mm numeric := coalesce((p_specs->>'a_mm')::numeric, 0);
  qty numeric := coalesce((p_specs->>'qty')::numeric, 0);
  sheet_w_mm numeric := coalesce((p_specs->>'sheet_w_mm')::numeric, 0);
  sheet_h_mm numeric := coalesce((p_specs->>'sheet_h_mm')::numeric, 0);
  joint_mm numeric := coalesce((p_specs->>'joint_mm')::numeric, 0);
  flap_mm numeric := nullif((p_specs->>'flap_mm')::numeric, 0);
  price_per_m2 numeric := coalesce((p_specs->>'price_per_m2')::numeric, 0);
  setup_die numeric := coalesce((p_specs->>'setup_die')::numeric, 0);
  setup_plate numeric := coalesce((p_specs->>'setup_plate')::numeric, 0);
  margin_percent numeric := coalesce((p_specs->>'margin_percent')::numeric, 0);
  resolved_flap_mm numeric;
  blank_w_mm numeric;
  blank_h_mm numeric;
  per_sheet numeric;
  sheets_needed numeric;
  sheet_area_m2 numeric;
  blank_area_m2 numeric;
  used_area_m2 numeric;
  total_sheet_area_m2 numeric;
  waste_percent numeric;
  material_cost numeric;
  setup_cost numeric;
  subtotal_cost numeric;
  final_price numeric;
  unit_price numeric;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if c_mm <= 0 or l_mm <= 0 or a_mm <= 0 or qty <= 0 or sheet_w_mm <= 0 or sheet_h_mm <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end if;

  resolved_flap_mm := coalesce(flap_mm, l_mm / 2.0);
  blank_w_mm := 2 * c_mm + 2 * l_mm + joint_mm;
  blank_h_mm := a_mm + 2 * resolved_flap_mm;

  per_sheet := greatest(
    floor(sheet_w_mm / blank_w_mm) * floor(sheet_h_mm / blank_h_mm),
    floor(sheet_w_mm / blank_h_mm) * floor(sheet_h_mm / blank_w_mm)
  );

  if per_sheet < 1 then
    return jsonb_build_object('ok', false, 'error', 'blank_exceeds_sheet');
  end if;

  sheets_needed := ceil(qty / per_sheet);

  sheet_area_m2 := (sheet_w_mm * sheet_h_mm) / 1000000.0;
  blank_area_m2 := (blank_w_mm * blank_h_mm) / 1000000.0;
  used_area_m2 := blank_area_m2 * qty;
  total_sheet_area_m2 := sheet_area_m2 * sheets_needed;

  if total_sheet_area_m2 <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_area');
  end if;

  waste_percent := ((total_sheet_area_m2 - used_area_m2) / total_sheet_area_m2) * 100.0;

  material_cost := sheets_needed * sheet_area_m2 * price_per_m2;
  setup_cost := setup_die + setup_plate;
  subtotal_cost := material_cost + setup_cost;
  final_price := subtotal_cost * (1 + margin_percent / 100.0);
  unit_price := case when qty > 0 then final_price / qty else null end;

  return jsonb_build_object(
    'ok', true,
    'blank_w_mm', blank_w_mm,
    'blank_h_mm', blank_h_mm,
    'blank_area_m2', blank_area_m2,
    'per_sheet', per_sheet,
    'sheets_needed', sheets_needed,
    'waste_percent', waste_percent,
    'material_cost', material_cost,
    'setup_cost', setup_cost,
    'subtotal_cost', subtotal_cost,
    'final_price', final_price,
    'unit_price', unit_price
  );
end;
$$;

create or replace function public.suggest_scraps_for_blank(
  p_blank_w_mm numeric,
  p_blank_h_mm numeric,
  p_limit int default 10
)
returns table (
  id uuid,
  name text,
  stock_quantity numeric,
  dimensions jsonb
)
language sql
security definer
set search_path = public
as $$
  select id, name, stock_quantity, dimensions
  from inventory_items
  where user_id = auth.uid()
    and type = 'scrap'
    and (
      (coalesce((dimensions->>'width_mm')::numeric, 0) >= p_blank_w_mm
        and coalesce((dimensions->>'height_mm')::numeric, 0) >= p_blank_h_mm)
      or (coalesce((dimensions->>'width_mm')::numeric, 0) >= p_blank_h_mm
        and coalesce((dimensions->>'height_mm')::numeric, 0) >= p_blank_w_mm)
    )
  order by created_at desc
  limit p_limit;
$$;
