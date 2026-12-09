-- Molde de apps (GRL-931): copia de la migración 202612051700 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- Deshacer de 202612051700_fallos.sql (GRL-828). Repetible.

-- 1. El resumen deja de mandar «fallos»: se quita esa línea de la definición que hay en la base.
do $$
declare
  v_def text;
  v_linea constant text := '''fallos'', public.fallos_para_control_center(),' || chr(10) || '    ';
begin
  if to_regprocedure('public.resumen_para_control_center(text)') is null then
    return;
  end if;
  v_def := pg_get_functiondef('public.resumen_para_control_center(text)'::regprocedure);
  if v_def like '%' || v_linea || '%' then
    execute replace(v_def, v_linea, '');
  elsif v_def like '%fallos_para_control_center%' then
    raise exception 'El resumen manda los fallos de otra forma: deshazlo a mano.';
  end if;
end
$$;

-- 2. Fuera las funciones y la tabla (con los fallos apuntados, que no son datos de nadie).
drop function if exists public.fallos_para_control_center();
drop function if exists public.apuntar_fallo(text, text, text);
drop function if exists public.limpiar_texto_fallo(text, integer);
drop table if exists public.fallo;
