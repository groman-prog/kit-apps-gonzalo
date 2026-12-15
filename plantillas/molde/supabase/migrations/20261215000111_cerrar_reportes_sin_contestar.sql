-- Molde (GRL-1051): copia de la migración 20261215120000 de Core Arrebola (GRL-965), igual en todas las apps.
-- Decisión de Gonzalo del 15 dic 2026: si administración responde un reporte y quien lo envió no contesta en 7 días,
-- el reporte se cierra solo. Aditiva y repetible. En una app nueva no hay reportes previos.
--
-- QUÉ HACE
--   1. Tabla `copias.reporte_cerrado_sin_contestar`: cada reporte que se cierra solo deja aquí su estado anterior y la
--      hora del cierre (copia previa de las filas, dentro de la base). RLS activada y sin políticas: solo service_role.
--   2. `cerrar_reportes_sin_contestar(_dias)`: pasa a `cerrado` los reportes no cerrados cuya última novedad es de
--      administración (respuesta oficial o mensaje del hilo, también los escritos desde Control Center), tiene más de
--      `_dias` días (7 por defecto) y quien lo envió no ha escrito nada después. Devuelve cuántos ha cerrado. No envía
--      ningún mensaje. Solo la ejecuta service_role (y pg_cron).
--   3. Tarea de pg_cron `cerrar-reportes-sin-contestar`, cada día a las 03:15 (hora UTC).
--   Un reporte cerrado se puede reabrir desde Control Center (reabrir_reporte_control_center, GRL-971).
--
-- No cambia ninguna función ni tabla existente: no lleva copia previa de definiciones.
-- Deshacer: supabase/deshacer/20261215000111_cerrar_reportes_sin_contestar.sql

begin;

create schema if not exists copias;
revoke all on schema copias from public, anon, authenticated;

create table if not exists copias.reporte_cerrado_sin_contestar (
  reporte_id uuid not null,
  estado_anterior text not null,
  cerrado_en timestamptz not null default now()
);
alter table copias.reporte_cerrado_sin_contestar enable row level security;
revoke all on copias.reporte_cerrado_sin_contestar from public, anon, authenticated;

create or replace function public.cerrar_reportes_sin_contestar(_dias integer default 7)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_n integer;
begin
  if _dias is null or _dias < 1 then
    raise exception 'Los días tienen que ser 1 o más.' using errcode = '22023';
  end if;
  with ultimas as (
    select r.id, r.estado,
           greatest(r.respondido_en,
                    (select max(m.creado) from public.reporte_mensaje m
                      where m.reporte_id = r.id and m.de = 'admin')) as ultima_admin,
           greatest(r.creado,
                    (select max(m.creado) from public.reporte_mensaje m
                      where m.reporte_id = r.id and m.de = 'autor')) as ultima_autor
      from public.reporte r
     where r.estado <> 'cerrado'
  ), cerrar as (
    select id, estado from ultimas
     where ultima_admin is not null
       and ultima_admin > ultima_autor
       and ultima_admin < now() - make_interval(days => _dias)
  ), copia as (
    insert into copias.reporte_cerrado_sin_contestar (reporte_id, estado_anterior)
      select id, estado from cerrar
  )
  update public.reporte r set estado = 'cerrado'
    from cerrar c
   where r.id = c.id;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function public.cerrar_reportes_sin_contestar(integer) from public, anon, authenticated;
grant execute on function public.cerrar_reportes_sin_contestar(integer) to service_role;

do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('cerrar-reportes-sin-contestar', '15 3 * * *',
                          'select public.cerrar_reportes_sin_contestar(7)');
  end if;
end $$;

commit;
