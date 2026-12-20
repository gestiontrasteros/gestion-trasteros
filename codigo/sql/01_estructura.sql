-- =====================================================================
-- GESTIÓN TRASTEROS · Estructura de la base de datos (Supabase)
-- Pegar entero en SQL Editor → New query → Run
-- =====================================================================

-- 1. Usuarios administradores (pueden ver todos los centros y dar permisos)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- 2. Ficha de cada usuario (nombre y email, para la pantalla de permisos)
create table if not exists public.usuarios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email   text,
  nombre  text
);

-- 3. Permisos: qué centros puede usar cada usuario
create table if not exists public.permisos (
  user_id uuid not null references auth.users(id) on delete cascade,
  centro  text not null check (centro in ('SOLOMOTOS','HIPPOBOX','MITRASTERO')),
  primary key (user_id, centro)
);

-- 4. Datos del programa: cada cliente, contrato, factura, remesa... es un registro
create table if not exists public.registros (
  centro          text not null check (centro in ('SOLOMOTOS','HIPPOBOX','MITRASTERO')),
  tipo            text not null,
  id              text not null,
  datos           jsonb not null,
  version         integer not null default 1,
  actualizado     timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  primary key (centro, tipo, id)
);

-- 5. Historial: copia de cada registro antes de cambiarlo o borrarlo
create table if not exists public.historial (
  n        bigserial primary key,
  centro   text,
  tipo     text,
  id       text,
  accion   text,
  antes    jsonb,
  cuando   timestamptz not null default now(),
  quien    uuid
);

-- ---------------------------------------------------------------------
-- Funciones de permiso
-- ---------------------------------------------------------------------
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.puede(c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin()
      or exists (select 1 from public.permisos where user_id = auth.uid() and centro = c);
$$;

-- Versión y fecha automáticas en cada cambio + historial
create or replace function public.tr_registros() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
    new.actualizado := now();
    new.actualizado_por := auth.uid();
    insert into public.historial(centro,tipo,id,accion,antes,quien)
      values (old.centro, old.tipo, old.id, 'cambio', old.datos, auth.uid());
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.historial(centro,tipo,id,accion,antes,quien)
      values (old.centro, old.tipo, old.id, 'borrado', old.datos, auth.uid());
    return old;
  end if;
  return new;
end $$;

drop trigger if exists registros_cambios on public.registros;
create trigger registros_cambios before update or delete on public.registros
  for each row execute function public.tr_registros();

-- Al crear un usuario en Supabase se crea su ficha automáticamente
create or replace function public.tr_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.usuarios(user_id, email) values (new.id, new.email)
  on conflict (user_id) do update set email = excluded.email;
  return new;
end $$;

drop trigger if exists nuevo_usuario on auth.users;
create trigger nuevo_usuario after insert on auth.users
  for each row execute function public.tr_nuevo_usuario();

-- ---------------------------------------------------------------------
-- Seguridad por filas (nadie ve nada sin permiso)
-- ---------------------------------------------------------------------
alter table public.admins    enable row level security;
alter table public.usuarios  enable row level security;
alter table public.permisos  enable row level security;
alter table public.registros enable row level security;
alter table public.historial enable row level security;

drop policy if exists admins_ver on public.admins;
create policy admins_ver on public.admins for select to authenticated
  using (user_id = auth.uid() or public.es_admin());
drop policy if exists admins_gestion on public.admins;
create policy admins_gestion on public.admins for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists usuarios_ver on public.usuarios;
create policy usuarios_ver on public.usuarios for select to authenticated
  using (user_id = auth.uid() or public.es_admin());
drop policy if exists usuarios_gestion on public.usuarios;
create policy usuarios_gestion on public.usuarios for update to authenticated
  using (public.es_admin() or user_id = auth.uid())
  with check (public.es_admin() or user_id = auth.uid());

drop policy if exists permisos_ver on public.permisos;
create policy permisos_ver on public.permisos for select to authenticated
  using (user_id = auth.uid() or public.es_admin());
drop policy if exists permisos_gestion on public.permisos;
create policy permisos_gestion on public.permisos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists registros_todo on public.registros;
create policy registros_todo on public.registros for all to authenticated
  using (public.puede(centro)) with check (public.puede(centro));

drop policy if exists historial_ver on public.historial;
create policy historial_ver on public.historial for select to authenticated
  using (public.puede(centro));

-- Acceso de los usuarios con sesión (la seguridad por filas decide qué ve cada uno)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.registros, public.permisos, public.admins to authenticated;
grant select, update on public.usuarios to authenticated;
grant select on public.historial to authenticated;
grant execute on function public.es_admin(), public.puede(text) to authenticated;

-- Los visitantes sin sesión no tienen acceso a nada
revoke all on public.admins, public.usuarios, public.permisos, public.registros, public.historial from anon;

-- Avisos en tiempo real entre ordenadores
do $$ begin
  alter publication supabase_realtime add table public.registros;
exception when others then null; end $$;

-- ---------------------------------------------------------------------
-- Alta inicial: los usuarios que ya existen pasan a ser administradores
-- (debe existir solo el de Olga María al ejecutar este script)
-- ---------------------------------------------------------------------
insert into public.usuarios(user_id, email)
  select id, email from auth.users on conflict (user_id) do nothing;
insert into public.admins(user_id)
  select id from auth.users on conflict do nothing;

select 'Estructura creada correctamente' as resultado,
       (select count(*) from public.admins) as administradores;
