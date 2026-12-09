-- Molde de apps (GRL-931): quién puede entrar, igual que en CSE (202611251000 y 202612041000, ficha «Entrar y
-- usuarios», GRL-834). Va la primera: las demás migraciones y todas las políticas de la app la usan.
-- En una app nueva se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
--
-- Puede entrar quien fue invitado (auth.users.invited_at), ya eligió su contraseña (marca alta_completada) y
-- no tiene el acceso quitado (bloqueo en vigor en auth.users.banned_until). Mismo criterio que la app
-- (kit-apps-gonzalo/acceso, tieneAcceso). Cada tabla nueva de la app pone en sus políticas
-- `using (public.tiene_acceso_app())`. Repetible.
-- Deshacer: supabase/deshacer/20261209000100_acceso.sql.

create or replace function public.tiene_acceso_app()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and u.invited_at is not null
      and coalesce((u.raw_user_meta_data ->> 'alta_completada')::boolean, false)
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

revoke all on function public.tiene_acceso_app() from public, anon;
grant execute on function public.tiene_acceso_app() to authenticated;
