-- Ejecutar después de c15_consultant_accounts.sql.
-- Conserva por consultora el establecimiento habilitado por ATC y el QR generado por pedido.
alter table public.consultant_codes add column if not exists payment_establishment_id text;
alter table public.consultant_codes add column if not exists payment_establishment_name text;

alter table public.reservations add column if not exists payment_provider_reference text;
alter table public.reservations add column if not exists payment_qr_data text;
alter table public.reservations add column if not exists payment_qr_expires_at timestamptz;

create unique index if not exists reservations_payment_provider_reference_uidx
  on public.reservations(payment_provider_reference)
  where payment_provider_reference is not null;

comment on column public.consultant_codes.payment_establishment_id is 'Identificador de establecimiento de Red Enlace/ATC; no es una clave secreta.';
comment on column public.reservations.payment_qr_data is 'Imagen PNG Base64 del QR dinámico generado para el importe exacto de este pedido.';
