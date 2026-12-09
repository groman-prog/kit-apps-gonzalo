-- Molde de apps (GRL-950): deshacer de 20261209000106_agentes.sql en una app que no tenía agentes. Repetible.
-- OJO: borra las tres tablas con su rastro. Una app que ya tenía agente_ejecucion y agente_decision antes de copiar
-- la migración (Terrats) no usa este fichero: lleva el suyo, que vuelve a la forma anterior sin borrar filas.

-- 1. El resumen deja de mandar «agentes»: se quita esa línea de la definición que hay en la base.
do $$
declare
  v_def text;
  v_linea constant text := '''agentes'', public.agentes_para_control_center(),' || chr(10) || '    ';
begin
  if to_regprocedure('public.resumen_para_control_center(text)') is null then
    return;
  end if;
  v_def := pg_get_functiondef('public.resumen_para_control_center(text)'::regprocedure);
  if v_def like '%' || v_linea || '%' then
    execute replace(v_def, v_linea, '');
  elsif v_def like '%agentes_para_control_center%' then
    raise exception 'El resumen manda los agentes de otra forma: deshazlo a mano.';
  end if;
end
$$;

-- 2. Fuera las funciones y las tablas.
drop function if exists public.agentes_para_control_center();
drop function if exists public.agente_gasto_hoy(text);
drop table if exists public.agente_decision;
drop table if exists public.agente_ejecucion;
drop table if exists public.agente_config;
