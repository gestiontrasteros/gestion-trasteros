-- Zona privada: firma y modelos de contrato/factura (solo usuarios con sesión; solo administradores escriben)
create table if not exists public.recursos (clave text primary key, valor text not null, actualizado timestamptz not null default now());
alter table public.recursos enable row level security;
drop policy if exists recursos_ver on public.recursos;
create policy recursos_ver on public.recursos for select to authenticated using (true);
drop policy if exists recursos_admin on public.recursos;
create policy recursos_admin on public.recursos for all to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on public.recursos from anon;
grant select, insert, update, delete on public.recursos to authenticated;
