-- Ejecutar en Supabase después de c14_reservations.sql y c15_consultant_accounts.sql.
-- Guarda la campaña al crear cada pedido para que los filtros sean históricos y fiables.
alter table public.reservations add column if not exists campaign text;
create index if not exists reservations_campaign_created_idx on public.reservations(campaign, created_at desc);

create or replace function public.create_guest_reservation(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_delivery_zone text,
  p_consultant_code text,
  p_payment_choice text,
  p_items jsonb,
  p_campaign text
) returns table(reservation_id uuid, reservation_code text, total numeric, consultant_name text)
language plpgsql security definer set search_path = public as $$
declare
  v_reservation_id uuid;
  v_reservation_code text;
  v_consultant_id uuid;
  v_consultant_name text;
  v_item jsonb;
  v_product record;
  v_quantity integer;
  v_unit_price numeric(10,2);
  v_total numeric(10,2) := 0;
begin
  if p_customer_name is null or length(trim(p_customer_name)) < 2
     or p_customer_phone is null or length(trim(p_customer_phone)) < 7
     or p_delivery_zone is null or length(trim(p_delivery_zone)) < 2 then
    raise exception 'Datos de reserva inválidos';
  end if;
  if p_payment_choice not in ('qr', 'reserve') then raise exception 'Forma de continuación inválida'; end if;
  if p_campaign is null or length(trim(p_campaign)) not between 2 and 80 then raise exception 'Campaña inválida'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'La bolsa no contiene productos válidos';
  end if;
  select c.id, c.display_name into v_consultant_id, v_consultant_name
  from public.consultant_codes c where c.code = upper(trim(coalesce(p_consultant_code, 'JENNYC13'))) and c.active = true;
  if v_consultant_id is null then raise exception 'Código de consultora inválido'; end if;
  insert into public.reservations(consultant_id, customer_name, customer_phone, customer_email, delivery_zone, payment_choice, campaign)
  values(v_consultant_id, trim(p_customer_name), trim(p_customer_phone), nullif(trim(coalesce(p_customer_email, '')), ''), trim(p_delivery_zone), p_payment_choice, trim(p_campaign))
  returning id, reservations.reservation_code into v_reservation_id, v_reservation_code;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then raise exception 'Cantidad inválida'; end if;
    select p.id, p.sku, p.name, p.price, p.sale_price into v_product
    from public.products p where p.sku = trim(v_item->>'sku') and p.active = true;
    if not found then raise exception 'Un producto ya no está disponible'; end if;
    v_unit_price := round(coalesce(v_product.sale_price, v_product.price), 2);
    insert into public.reservation_items(reservation_id, product_id, sku, product_name, quantity, unit_price)
    values(v_reservation_id, v_product.id, v_product.sku, v_product.name, v_quantity, v_unit_price);
    v_total := v_total + v_unit_price * v_quantity;
  end loop;
  update public.reservations r set total = v_total, updated_at = now() where r.id = v_reservation_id;
  return query select v_reservation_id, v_reservation_code, v_total, v_consultant_name;
end;
$$;
revoke all on function public.create_guest_reservation(text,text,text,text,text,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.create_guest_reservation(text,text,text,text,text,text,jsonb,text) to service_role;
