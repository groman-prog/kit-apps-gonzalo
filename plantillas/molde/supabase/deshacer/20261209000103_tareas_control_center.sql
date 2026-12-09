-- Molde de apps (GRL-931): copia de la migración 202612051500 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- Deshacer de 202612051500_tareas_control_center.sql (GRL-829).
-- Quita la línea «'tareas'» del resumen (partiendo de la definición que hay en la base)
-- y borra las dos funciones nuevas. No toca datos ni permisos. Repetible.
do $$
declare
  v_def text;
  v_linea constant text := '''tareas'', public.tareas_para_control_center(),' || chr(10) || '    ';
begin
  if to_regprocedure('public.resumen_para_control_center(text)') is null then
    return;
  end if;
  v_def := pg_get_functiondef('public.resumen_para_control_center(text)'::regprocedure);
  if v_def like '%' || v_linea || '%' then
    execute replace(v_def, v_linea, '');
  elsif v_def like '%tareas_para_control_center%' then
    raise exception 'El resumen manda las tareas de otra forma: quítalo a mano.';
  end if;
end
$$;

drop function if exists public.tareas_para_control_center();
drop function if exists public.tarea_llamada_fallida(text, timestamptz);
