create extension if not exists pgcrypto;
create table if not exists public.categories(id uuid primary key default gen_random_uuid(),name text not null,slug text not null unique,parent_id uuid references public.categories(id),active boolean not null default true);
create table if not exists public.products(id uuid primary key default gen_random_uuid(),sku text unique,name text not null,slug text not null unique,description text not null default '',price numeric(10,2) not null check(price>=0),sale_price numeric(10,2),category_id uuid references public.categories(id),line text,images text[] not null default '{}',active boolean not null default true,featured boolean not null default false,created_at timestamptz not null default now());
create table if not exists public.inventory(product_id uuid primary key references public.products(id) on delete cascade,stock_current int not null default 0 check(stock_current>=0),stock_minimum int not null default 2,updated_at timestamptz not null default now());
create index if not exists inventory_low_stock on public.inventory(stock_current,stock_minimum);
create table if not exists public.product_variants(id uuid primary key default gen_random_uuid(),product_id uuid not null references public.products(id) on delete cascade,name text not null,value text not null,sku text unique,stock_current int not null default 0);
create table if not exists public.customers(id uuid primary key default gen_random_uuid(),auth_user_id uuid unique references auth.users(id),full_name text not null,phone text,email text,created_at timestamptz not null default now());
create table if not exists public.addresses(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id) on delete cascade,city text not null default 'Santa Cruz de la Sierra',zone text,address_line text not null,notes text);
create table if not exists public.orders(id uuid primary key default gen_random_uuid(),order_number bigint generated always as identity unique,customer_id uuid references public.customers(id),status text not null default 'pending' check(status in('pending','confirmed','preparing','shipped','delivered','cancelled')),payment_status text not null default 'pending' check(payment_status in('pending','paid','failed','refunded')),subtotal numeric(10,2) not null default 0,shipping numeric(10,2) not null default 0,total numeric(10,2) not null default 0,currency text not null default 'BOB',delivery_address jsonb not null default '{}',created_at timestamptz not null default now());
create table if not exists public.order_items(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id) on delete cascade,product_id uuid references public.products(id),product_name text not null,quantity int not null check(quantity>0),unit_price numeric(10,2) not null check(unit_price>=0));
create table if not exists public.payments(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id) on delete cascade,provider text not null,provider_reference text,status text not null default 'pending' check(status in('pending','paid','failed','refunded')),amount numeric(10,2) not null,receipt_path text,created_at timestamptz not null default now());
create table if not exists public.coupons(id uuid primary key default gen_random_uuid(),code text unique not null,discount_percent numeric(5,2),discount_amount numeric(10,2),expires_at timestamptz,active boolean not null default true);
create table if not exists public.consultant_applications(id uuid primary key default gen_random_uuid(),full_name text not null,national_id text,birth_date date,phone text not null,email text,zone text,sales_experience text,referred_by text,consent_at timestamptz,status text not null default 'new' check(status in('new','contacted','in_progress','approved','rejected')),internal_notes text,created_at timestamptz not null default now());
create index if not exists consultant_applications_status_idx on public.consultant_applications(status,created_at desc);
create table if not exists public.wishlists(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id) on delete cascade,product_id uuid not null references public.products(id) on delete cascade,unique(customer_id,product_id));
create table if not exists public.reviews(id uuid primary key default gen_random_uuid(),product_id uuid not null references public.products(id) on delete cascade,customer_id uuid references public.customers(id),rating int not null check(rating between 1 and 5),body text,approved boolean not null default false);
create table if not exists public.testimonials(id uuid primary key default gen_random_uuid(),author text not null,quote text not null,active boolean not null default false);
create table if not exists public.shipping_zones(id uuid primary key default gen_random_uuid(),zone text unique not null,cost numeric(10,2) not null default 0,active boolean not null default true);
create table if not exists public.site_settings(key text primary key,value jsonb not null default '{}');
create or replace function public.deduct_stock_for_order(p_order_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare i record; begin
 for i in select product_id,quantity from public.order_items where order_id=p_order_id and product_id is not null loop
  update public.inventory set stock_current=stock_current-i.quantity,updated_at=now() where product_id=i.product_id and stock_current>=i.quantity;
  if not found then raise exception 'Stock insuficiente para %',i.product_id; end if;
 end loop;
end $$;
create or replace function public.handle_payment_status() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status='paid' and old.status is distinct from 'paid' then
  perform public.deduct_stock_for_order(new.order_id); update public.orders set payment_status='paid',status='confirmed' where id=new.order_id;
 elsif new.status='failed' then update public.orders set payment_status='failed' where id=new.order_id;
 elsif new.status='refunded' and old.status='paid' then update public.inventory i set stock_current=i.stock_current+oi.quantity,updated_at=now() from public.order_items oi where oi.order_id=new.order_id and oi.product_id=i.product_id; update public.orders set payment_status='refunded',status='cancelled' where id=new.order_id;
 end if; return new;
end $$;
drop trigger if exists payment_status_trigger on public.payments;
create trigger payment_status_trigger after update of status on public.payments for each row execute function public.handle_payment_status();
alter table public.categories enable row level security;alter table public.products enable row level security;alter table public.inventory enable row level security;alter table public.product_variants enable row level security;alter table public.customers enable row level security;alter table public.addresses enable row level security;alter table public.orders enable row level security;alter table public.order_items enable row level security;alter table public.payments enable row level security;alter table public.coupons enable row level security;alter table public.consultant_applications enable row level security;alter table public.wishlists enable row level security;alter table public.reviews enable row level security;alter table public.testimonials enable row level security;alter table public.shipping_zones enable row level security;alter table public.site_settings enable row level security;
drop policy if exists "Public read active categories" on public.categories;
create policy "Public read active categories" on public.categories for select using(active);
drop policy if exists "Public read active products" on public.products;
create policy "Public read active products" on public.products for select using(active);
drop policy if exists "Public read inventory" on public.inventory;
create policy "Public read inventory" on public.inventory for select using(true);
-- Tablas con información personal y financiera sin lectura pública; las escrituras usan service_role en servidor.
insert into public.categories(name,slug) values('Tratamiento facial','tratamiento-facial'),('Maquillaje','maquillaje'),('Perfumes','perfumes'),('Joyería','joyeria'),('Cuidado personal','cuidado-personal') on conflict(slug) do nothing;
with seed(sku,name,slug,price,cat) as(values
('DEMO-001','Perfume Adrenaline','perfume-adrenaline',429,'perfumes'),('DEMO-002','Crema facial Elixir de Vida','crema-elixir-vida',289,'tratamiento-facial'),('DEMO-003','Labial Colorfix','labial-colorfix',149,'maquillaje'),('DEMO-004','Set cuidado de manos','set-cuidado-manos',119,'cuidado-personal'),('DEMO-005','Aretes dorados Aura','aretes-dorados-aura',199,'joyeria'),('DEMO-006','Paleta sombras Esencia','paleta-sombras-esencia',239,'maquillaje'),('DEMO-007','Agua de colonia Brisa','agua-colonia-brisa',299,'perfumes'),('DEMO-008','Serum facial luminosidad','serum-facial-luminosidad',319,'tratamiento-facial'),('DEMO-009','Máscara de pestañas','mascara-pestanas',159,'maquillaje'),('DEMO-010','Crema corporal nutritiva','crema-corporal',139,'cuidado-personal'),('DEMO-011','Collar dorado Luz','collar-dorado-luz',229,'joyeria'),('DEMO-012','Eau de parfum Floral','eau-parfum-floral',389,'perfumes'),('DEMO-013','Protector hidratante facial','protector-hidratante',199,'tratamiento-facial'),('DEMO-014','Rubor compacto','rubor-compacto',169,'maquillaje'),('DEMO-015','Pulsera dorada Aura','pulsera-dorada-aura',189,'joyeria'),('DEMO-016','Jabón líquido floral','jabon-liquido-floral',79,'cuidado-personal'),('DEMO-017','Crema de noche renovadora','crema-noche',269,'tratamiento-facial'),('DEMO-018','Delineador de ojos','delineador-ojos',129,'maquillaje'),('DEMO-019','Set mini fragancias','set-mini-fragancias',249,'perfumes'),('DEMO-020','Anillo dorado sencillo','anillo-dorado',159,'joyeria'))
insert into public.products(sku,name,slug,description,price,category_id,featured) select s.sku,s.name,s.slug,'Producto de demostración. Confirmar precio y stock con Jenny.',s.price,c.id,s.sku in('DEMO-001','DEMO-003','DEMO-005') from seed s join public.categories c on c.slug=s.cat on conflict(slug) do nothing;
insert into public.inventory(product_id,stock_current,stock_minimum) select id,case when sku='DEMO-004' then 0 else 5 end,2 from public.products where sku like 'DEMO-%' on conflict(product_id) do nothing;

do $$ begin alter publication supabase_realtime add table public.inventory; exception when duplicate_object then null; when undefined_object then null; end $$;

revoke all on function public.deduct_stock_for_order(uuid) from public, anon, authenticated;
grant execute on function public.deduct_stock_for_order(uuid) to service_role;
revoke all on function public.handle_payment_status() from public, anon, authenticated, service_role;
