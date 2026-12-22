-- Ejecutar después de schema.sql, c13_accounts.sql y c14_reservations.sql.
-- Este cambio cierra la autoinscripción como consultora y enlaza cada perfil con sus reservas.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer','consultant','admin'));
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists zone text;
alter table public.consultant_codes add column if not exists auth_user_id uuid unique references auth.users(id) on delete set null;
alter table public.consultant_codes add column if not exists payment_qr_url text;
alter table public.consultant_codes add column if not exists avatar_url text;
alter table public.consultant_codes add column if not exists email text;
create unique index if not exists one_primary_admin_account on public.profiles(role) where role='admin';

-- Solicitudes de reserva: cada consultora solo puede leer las propias.
drop policy if exists "Consultant reads own reservations" on public.reservations;
create policy "Consultant reads own reservations" on public.reservations for select to authenticated
using (consultant_id in (select c.id from public.consultant_codes c where c.auth_user_id = auth.uid()));
drop policy if exists "Consultant reads own reservation items" on public.reservation_items;
create policy "Consultant reads own reservation items" on public.reservation_items for select to authenticated
using (reservation_id in (select r.id from public.reservations r join public.consultant_codes c on c.id=r.consultant_id where c.auth_user_id=auth.uid()));

-- Datos públicos mínimos para que el checkout muestre opciones activas.
grant select (code, display_name, active, payment_qr_url) on public.consultant_codes to anon, authenticated;
drop policy if exists "Public sees active consultant options" on public.consultant_codes;
create policy "Public sees active consultant options" on public.consultant_codes for select to anon, authenticated using (active=true);

-- Perfiles privados: cada persona puede leer y editar los campos no privilegiados propios.
drop policy if exists "User updates own profile" on public.profiles;
create policy "User updates own profile" on public.profiles for update to authenticated
using (id=auth.uid()) with check (id=auth.uid());
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, phone, zone) on public.profiles to authenticated;

-- El bucket guarda fotos de perfil por UUID, evitando que una consultora sobrescriba otra.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('consultant-avatars','consultant-avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "User manages own avatar" on storage.objects;
create policy "User manages own avatar" on storage.objects for all to authenticated
using (bucket_id='consultant-avatars' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='consultant-avatars' and (storage.foldername(name))[1]=auth.uid()::text);

-- Bloquea altas públicas directas de auth.users. Las invitaciones administrativas de Supabase
-- mantienen invited_at y pueden crear las cuentas privadas.
create or replace function public.handle_auth_user_created()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.invited_at is null then raise exception 'El registro está cerrado. Solicita una invitación a la administración.'; end if;
 insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''))
 on conflict(id) do nothing;
 return new;
end $$;
revoke all on function public.handle_auth_user_created() from public,anon,authenticated;

create or replace function public.admin_consultant_stats()
returns table(consultant_code text, reservation_count bigint, pending_count bigint, confirmed_sales numeric)
language sql security definer set search_path=public as $$
 select c.code, count(r.id), count(r.id) filter(where r.status='pending'), coalesce(sum(r.total) filter(where r.payment_status='paid'),0)
 from public.consultant_codes c left join public.reservations r on r.consultant_id=c.id
 group by c.code order by c.code;
$$;
revoke all on function public.admin_consultant_stats() from public,anon,authenticated;
grant execute on function public.admin_consultant_stats() to service_role;

-- No promover cuentas automáticamente. Jenny debe crear/invitar las cuentas desde Supabase Auth
-- y enlazarlas con consultant_codes.auth_user_id después de comprobar su identidad.
-- Promoción inicial del usuario administrador: después de invitar su correo confirmado, asignar role='admin'
-- al UUID de auth.users comprobado en el dashboard de Supabase. Nunca guardar una contraseña aquí.
