-- Ejecutar después de schema.sql en Supabase.
alter table public.inventory add column if not exists stock_reserved integer not null default 0 check(stock_reserved>=0 and stock_reserved<=stock_current);
update public.products set active=false where sku like 'DEMO-%';

insert into public.categories(name,slug) values
('Protección solar','proteccion-solar'),('Combos','combos')
on conflict(slug) do nothing;

create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text,
 role text not null default 'customer' check(role in('customer','admin')),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "User reads own profile" on public.profiles;
create policy "User reads own profile" on public.profiles for select using(id=auth.uid());

create or replace function public.handle_auth_user_created()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''))
 on conflict(id) do nothing;
 return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_auth_user_created();
revoke all on function public.handle_auth_user_created() from public,anon,authenticated;

drop policy if exists "Customer reads own customer row" on public.customers;
create policy "Customer reads own customer row" on public.customers for select using(auth_user_id=auth.uid());
drop policy if exists "Customer reads own orders" on public.orders;
create policy "Customer reads own orders" on public.orders for select using(customer_id in(select c.id from public.customers c where c.auth_user_id=auth.uid()));
drop policy if exists "Customer reads own order items" on public.order_items;
create policy "Customer reads own order items" on public.order_items for select using(order_id in(select o.id from public.orders o join public.customers c on c.id=o.customer_id where c.auth_user_id=auth.uid()));

create table if not exists public.stock_alerts(
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.products(id) on delete cascade,
 email text not null,
 created_at timestamptz not null default now(),
 sent_at timestamptz,
 unique(product_id,email)
);
alter table public.stock_alerts enable row level security;
create index if not exists stock_alerts_pending_idx on public.stock_alerts(product_id) where sent_at is null;

create or replace function public.create_customer_order(
 p_user_id uuid,p_full_name text,p_phone text,p_zone text,p_items jsonb
) returns uuid language plpgsql security definer set search_path=public as $$
declare
 v_customer uuid; v_order uuid; v_item record; v_product record;
 v_qty integer; v_subtotal numeric(10,2):=0; v_unit numeric(10,2);
begin
 if p_user_id is null or p_full_name is null or length(trim(p_full_name))<2 or p_phone is null or p_zone is null then
  raise exception 'Invalid customer data';
 end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 or jsonb_array_length(p_items)>30 then
  raise exception 'Invalid items';
 end if;
 insert into public.customers(auth_user_id,full_name,phone,email)
 select p_user_id,trim(p_full_name),trim(p_phone),u.email from auth.users u where u.id=p_user_id
 on conflict(auth_user_id) do update set full_name=excluded.full_name,phone=excluded.phone
 returning id into v_customer;
 if v_customer is null then raise exception 'Customer not found'; end if;
 insert into public.orders(customer_id,status,payment_status,currency,delivery_address)
 values(v_customer,'pending','pending','BOB',jsonb_build_object('city','Santa Cruz de la Sierra','zone',trim(p_zone),'phone',trim(p_phone)))
 returning id into v_order;
 for v_item in select value from jsonb_array_elements(p_items) loop
  v_qty:=(v_item.value->>'quantity')::integer;
  if v_qty<1 or v_qty>20 then raise exception 'Invalid quantity'; end if;
  select p.id,p.name,p.price,p.sale_price into v_product from public.products p
   where p.id=(v_item.value->>'product_id')::uuid and p.active=true;
  if not found then raise exception 'Product not available'; end if;
  update public.inventory i set stock_reserved=i.stock_reserved+v_qty,updated_at=now()
   where i.product_id=v_product.id and i.stock_current-i.stock_reserved>=v_qty;
  if not found then raise exception 'Stock insuficiente'; end if;
  v_unit:=round(coalesce(v_product.sale_price,v_product.price),2);
  insert into public.order_items(order_id,product_id,product_name,quantity,unit_price)
  values(v_order,v_product.id,v_product.name,v_qty,v_unit);
  v_subtotal:=v_subtotal+v_unit*v_qty;
 end loop;
 update public.orders set subtotal=v_subtotal,total=v_subtotal where id=v_order;
 return v_order;
end $$;
revoke all on function public.create_customer_order(uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.create_customer_order(uuid,text,text,text,jsonb) to service_role;

create or replace function public.handle_payment_status()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status='paid' and old.status is distinct from 'paid' then
  update public.inventory i set stock_current=i.stock_current-oi.quantity,stock_reserved=i.stock_reserved-oi.quantity,updated_at=now()
   from public.order_items oi where oi.order_id=new.order_id and oi.product_id=i.product_id;
  update public.orders set payment_status='paid',status='confirmed' where id=new.order_id;
 elsif new.status='failed' then
  update public.orders set payment_status='failed' where id=new.order_id;
 elsif new.status='refunded' and old.status='paid' then
  update public.inventory i set stock_current=i.stock_current+oi.quantity,updated_at=now()
   from public.order_items oi where oi.order_id=new.order_id and oi.product_id=i.product_id;
  update public.orders set payment_status='refunded',status='cancelled' where id=new.order_id;
 end if;
 return new;
end $$;
revoke all on function public.handle_payment_status() from public,anon,authenticated,service_role;

create or replace function public.release_cancelled_order_stock()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status='cancelled' and old.status='pending' and old.payment_status='pending' then
  update public.inventory i set stock_reserved=greatest(0,i.stock_reserved-oi.quantity),updated_at=now()
   from public.order_items oi where oi.order_id=new.id and oi.product_id=i.product_id;
 end if;
 return new;
end $$;
drop trigger if exists release_cancelled_order_stock_trigger on public.orders;
create trigger release_cancelled_order_stock_trigger after update of status on public.orders for each row execute function public.release_cancelled_order_stock();
revoke all on function public.release_cancelled_order_stock() from public,anon,authenticated,service_role;

with seed(sku,name,slug,category,normal,campaign,description,image,featured) as(values
('231','Ccori Parfum 50 ml','ccori-parfum-50','perfumes',810,405,'Perfume ambarado floral con notas de rosa blanca, canela dulce y chocolate.','/products/ccori.jpg',true),
('454','Loción Perfumada Ccori 200 ml','locion-ccori-200','cuidado-personal',190,95,'Loción corporal perfumada del aroma Ccori.','/products/ccori.jpg',false),
('43488','Aretes Ccori','aretes-ccori','joyeria',310,186,'Aretes bañados en oro amarillo de 24 quilates con finos cristales.','/products/astra-jewelry.jpg',false),
('81130','Set Cielo Edición Limitada','set-cielo-edl','combos',840,377,'Eau de Parfum 50 ml, jabón perfumado 90 g y desodorante perfumado 50 g.','/products/cielo-set.jpg',true),
('2211','Cielo en Rosa Eau de Parfum 50 ml','cielo-en-rosa-50','perfumes',670,335,'Perfume con notas de rosa, almendras tostadas y almizcle dulce. Incluye loción perfumada.','/products/cielo-set.jpg',true),
('2191','Ícono Eau de Parfum 50 ml','icono-edp-50','perfumes',670,335,'Notas de clementina, ylang ylang y sándalo. Incluye loción perfumada.','/products/ccori.jpg',false),
('827','Mini Set Colonias Soy','mini-set-soy','perfumes',260,143,'Dos colonias Soy Única y Soy Sexy de 60 ml cada una.','/products/soy-mini.jpg',true),
('906','Colonia Te Deseo Amor 200 ml','te-deseo-amor-200','perfumes',260,130,'Colonia edición limitada con lichi, chocolate blanco y musk.','/products/soy-mini.jpg',false),
('2187','Dúo Mix & Chic 2 x 1','duo-mix-chic-2x1','combos',580,290,'Elige dos colonias Mix & Chic Mango, Berry o Apple Tonic de 200 ml.','/products/body-scrub-berry.jpg',true),
('43892','Collar Astra','collar-astra','joyeria',1030,824,'Collar bañado en oro amarillo de 24 quilates con cristales.','/products/astra-jewelry.jpg',false),
('43893','Aretes Astra','aretes-astra','joyeria',560,448,'Aretes largos con baño de oro amarillo de 24 quilates.','/products/astra-jewelry.jpg',false),
('43898','Argollas Astra','argollas-astra','joyeria',300,240,'Argollas de 1.8 cm con poste.','/products/astra-jewelry.jpg',false),
('43894','Pulsera Astra','pulsera-astra','joyeria',670,536,'Pulsera de 19 cm bañada en oro amarillo de 24 quilates.','/products/astra-jewelry.jpg',false),
('781','Perfect Lip Dúo','perfect-lip-duo','maquillaje',450,270,'Delineador y suero crayón para labios con destellos dorados.','/products/palette.jpg',false),
('786','Esmalte de Uñas','esmalte-unas','maquillaje',130,78,'Esmalte de uñas en tonos festivos.','/products/palette.jpg',false),
('181','Polvos Compactos Antiedad','polvos-compactos-antiedad','maquillaje',390,195,'Polvos compactos de acabado mate sedoso. Tonos sujetos a disponibilidad.','/products/palette.jpg',false),
('6189','Paleta de Sombras','paleta-sombras','maquillaje',470,235,'Paleta de 11 g. Tonos sujetos a disponibilidad.','/products/palette.jpg',true),
('4725','Max Impact Rímel','max-impact-rimel','maquillaje',230,126,'Máscara de máximo volumen y alargamiento, 11 g.','/products/palette.jpg',false),
('6301','Súper Lift Rímel Efecto Abanico','super-lift-rimel','maquillaje',230,115,'Rímel de efecto abanico, 6 g.','/products/palette.jpg',false),
('4322','Hydra-Lip Labial Larga Duración','hydra-lip-larga-duracion','maquillaje',220,132,'Labial de larga duración con manteca de myrica y vitamina E.','/products/palette.jpg',false),
('80876','Set Mini Esenciales Aqua Fix','set-mini-aqua-fix','tratamiento-facial',500,275,'Limpiador hidratante, crema ultra hidratante SPF 30 y gel ultra hidratante en tamaño mini.','/products/aqua-fix.jpg',true),
('80875','Set Mini Esenciales Extracto Divino','set-mini-extracto-divino','tratamiento-facial',690,379,'Set mini de limpieza e hidratación reparadora.','/products/aqua-fix.jpg',false),
('15','Crema Rejuvenecedora para Ojos 15 g','crema-rejuvenecedora-ojos','tratamiento-facial',540,270,'Crema antiedad para el contorno de ojos, día y noche.','/products/aqua-fix.jpg',false),
('169','Suero Ultra Hidratante Efecto Relleno','suero-ultra-hidratante','tratamiento-facial',670,335,'Sérum facial de 30 ml con ácido hialurónico.','/products/aqua-fix.jpg',true),
('24','Crema Antimanchas Día SPF 50+','crema-antimanchas-dia','tratamiento-facial',440,308,'Crema de día SPF 50+ con acción despigmentante.','/products/aqua-fix.jpg',false),
('3','Limpiador Acción Antimanchas','limpiador-antimanchas','tratamiento-facial',270,189,'Limpiador facial de 120 ml para una rutina antimanchas.','/products/aqua-fix.jpg',false),
('7971','Set Antimanchas Día + Limpiador','set-antimanchas','combos',710,355,'Crema Antimanchas Día SPF 50+ más Limpiador Acción Antimanchas.','/products/aqua-fix.jpg',false),
('862','Loción de Seda Ámbar & Miel','locion-seda-ambar-miel','cuidado-personal',260,130,'Crema iluminadora perfumada edición limitada, 210 g.','/products/body-scrub-berry.jpg',false),
('802','Biomilk Crema Corporal L’Essence','biomilk-lessence','cuidado-personal',290,159,'Crema corporal edición limitada, 750 ml.','/products/body-scrub-berry.jpg',false),
('295','Colonia L’Essence Orquídea Exótica','colonia-lessence-orquidea','perfumes',250,175,'Colonia edición limitada de 200 ml.','/products/soy-mini.jpg',false),
('798','Azúcar Exfoliante Corporal Berry','azucar-exfoliante-berry','cuidado-personal',440,242,'Exfoliante corporal Mix & Chic de 350 g. Disponible Berry, Apple y Mango.','/products/body-scrub-berry.jpg',true),
('79811','Set Spa Uña de Gato','set-spa-una-gato','combos',460,230,'Limpiador exfoliante en gel para manos y cuerpo 200 g más crema de manos 50 g.','/products/body-scrub-berry.jpg',false),
('710','Total Block SPF 100 Barra','total-block-spf100-barra','proteccion-solar',300,165,'Protector solar en barra de 15 g, fácil de reaplicar.','/products/aqua-fix.jpg',false),
('200','Ohm Parfum 100 ml','ohm-parfum-100','perfumes',870,435,'Perfume masculino con toronja rosada, salvia y cuero.','/products/ohm-parfum.jpg',true),
('79896','Set Zentro Eau de Parfum + Desodorante','set-zentro-edp','combos',940,422,'Zentro Eau de Parfum 75 ml más desodorante perfumado 50 g.','/products/dendur-pair.jpg',true),
('2041','Zentro Privé Eau de Parfum 75 ml','zentro-prive-75','perfumes',850,425,'Aroma ambarado maderoso con azafrán, whisky bourbon y cuero.','/products/dendur-pair.jpg',false),
('81131','Set Solo Parfum Edición Limitada','set-solo-edl','combos',910,409,'Solo Parfum 80 ml, desodorante perfumado 50 g y jabón perfumado 90 g.','/products/dendur-pair.jpg',false),
('2213','Solo Elixir Parfum 80 ml','solo-elixir-80','perfumes',740,370,'Perfume maderoso ambarado. Incluye desodorante perfumado 50 g.','/products/dendur-pair.jpg',false),
('207','Osadía Eau de Parfum 75 ml','osadia-edp-75','perfumes',700,455,'Perfume maderoso aromático con hierbabuena, café y madera de ébano.','/products/dendur-pair.jpg',false),
('79892','Set Arom Eau de Parfum + Desodorante','set-arom-edp','combos',790,355,'Arom Eau de Parfum 90 ml más desodorante perfumado 50 g.','/products/dendur-pair.jpg',false),
('210','Arom Absolute Eau de Parfum 90 ml','arom-absolute-90','perfumes',700,350,'Perfume maderoso especiado con limón kaffir, cardamomo y cedro rojo.','/products/dendur-pair.jpg',false),
('206','Dendur Eau de Parfum 75 ml','dendur-edp-75','perfumes',700,420,'Fragancia ambarada especiada con pimienta negra, jengibre y tabaco.','/products/dendur-pair.jpg',false),
('2201','Dendur Destiny Eau de Parfum 75 ml','dendur-destiny-75','perfumes',700,420,'Fragancia maderosa ambarada con mandarina dulce, cuero e incienso.','/products/dendur-pair.jpg',false),
('216','Musk Eau de Parfum 2 x 100 ml','musk-edp-2x100','combos',560,560,'Promoción 2 x 1: pide un perfume Musk de 100 ml y recibe dos.','/products/ohm-parfum.jpg',false)
)
insert into public.products(sku,name,slug,description,price,sale_price,category_id,images,active,featured)
select s.sku,s.name,s.slug,s.description,s.normal,s.campaign,c.id,array[s.image],true,s.featured
from seed s join public.categories c on c.slug=s.category
on conflict(sku) do update set name=excluded.name,slug=excluded.slug,description=excluded.description,price=excluded.price,sale_price=excluded.sale_price,category_id=excluded.category_id,images=excluded.images,active=true,featured=excluded.featured;
insert into public.inventory(product_id,stock_current,stock_reserved,stock_minimum)
select p.id,0,0,2 from public.products p where p.active=true
on conflict(product_id) do nothing;


