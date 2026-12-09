-- Molde de apps (GRL-931): copia de la migración 202611301400 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- Deshacer de 202611301400_base_comun_reportes.sql (GRL-740).
-- Devuelve `public` a como estaba y NO borra datos: las tablas nuevas, con sus
-- filas, pasan al esquema `copias`, sin acceso para la app. Idempotente.

create schema if not exists copias;

-- Funciones nuevas.
drop function if exists public.resumen_para_control_center(text);
drop function if exists public.fijar_clave_control_center(text);
drop function if exists public.cerrar_reporte_admin(uuid);
drop function if exists public.marcar_reporte_en_curso(uuid);
drop function if exists public.responder_reporte_admin(uuid, text);
drop function if exists public.publicar_respuesta_reporte(uuid, text, text);
drop function if exists public.registrar_entrada();
drop function if exists public.escribir_mensaje_reporte(uuid, text);
drop function if exists public.crear_reporte(text, text, text, text);

do $$
declare
  _tabla text;
begin
  -- Fuera de tiempo real.
  foreach _tabla in array array['reporte', 'reporte_mensaje'] loop
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = _tabla
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', _tabla);
    end if;
  end loop;

  -- Las tablas, con sus filas, al esquema `copias` (primero las que dependen de otras).
  foreach _tabla in array array[
    'reporte_mensaje', 'reporte', 'registro_entrada', 'latido_app', 'bot_actividad',
    'control_center_clave'
  ] loop
    if to_regclass(format('public.%I', _tabla)) is not null then
      if to_regclass(format('copias.%I', _tabla)) is not null then
        raise exception 'Ya hay una copias.%: revísala antes de deshacer.', _tabla;
      end if;
      execute format('alter table public.%I set schema copias', _tabla);
      execute format('revoke all on table copias.%I from anon, authenticated', _tabla);
    end if;
  end loop;
end
$$;
