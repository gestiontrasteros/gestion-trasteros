-- Registro de los correos enviados desde la nube
create table if not exists public.envios (
  id bigint generated always as identity primary key,
  centro text not null,
  para text not null,
  asunto text,
  fichero text,
  estado text not null,
  mensaje_id text,
  error text,
  usuario text,
  fecha timestamptz not null default now()
);
create index if not exists envios_centro_fecha on public.envios (centro, fecha desc);
alter table public.envios enable row level security;
drop policy if exists envios_ver on public.envios;
create policy envios_ver on public.envios for select to authenticated using (public.puede(centro));
drop policy if exists envios_crear on public.envios;
create policy envios_crear on public.envios for insert to authenticated with check (public.puede(centro));
grant select, insert on public.envios to authenticated;
grant usage on sequence public.envios_id_seq to authenticated;
revoke all on public.envios from anon;
