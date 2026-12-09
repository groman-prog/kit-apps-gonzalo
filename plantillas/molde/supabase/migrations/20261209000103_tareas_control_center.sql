-- Molde de apps (GRL-931): copia de la migración 202612051500 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- GRL-829 · El resumen para Control Center manda las tareas programadas («tareas»).
-- Para cada tarea de pg_cron: nombre, horario, si está activa, cuándo corrió por última vez,
-- cuándo terminó bien por última vez y cómo acabó la última vez. Control Center avisa si va con retraso.
-- Solo lee el registro de pg_cron (y, si la tarea llama a la app, la respuesta de esa llamada).
-- No toca las tareas, ni datos, ni permisos del resumen. Nunca devuelve la orden de la tarea.
-- Repetible.
-- Deshacer: supabase/deshacer/20261209000103_tareas_control_center.sql.

-- 1. Si una llamada a la app (net.http_post) de una tarea falló o se cortó.
--    pg_net guarda las respuestas unas 6 horas: pasado ese tiempo no se puede saber y cuenta como bien.
create or replace function public.tarea_llamada_fallida(_orden text, _desde timestamptz)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v boolean;
begin
  if _desde is null or _orden is null or _orden not ilike '%net.http_post%'
     or to_regclass('net._http_response') is null then
    return false;
  end if;
  execute 'select exists (select 1 from net._http_response r
                           where r.created between $1 and $1 + interval ''3 minutes''
                             and (r.timed_out or r.error_msg is not null or r.status_code >= 400))'
    into v using _desde;
  return coalesce(v, false);
end;
$$;

-- 2. Las tareas programadas, para el resumen de Control Center. Solo lee el registro de pg_cron.
--    No devuelve la orden de la tarea (puede llevar claves): solo nombre, horario y cuándo terminó bien.
create or replace function public.tareas_para_control_center()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if to_regclass('cron.job') is null or to_regclass('cron.job_run_details') is null then
    return '[]'::jsonb;
  end if;
  execute $q$
    select coalesce(jsonb_agg(jsonb_build_object(
             'nombre', j.jobname,
             'horario', j.schedule,
             'activa', j.active,
             'ultima_vez', ult.start_time,
             'ultima_ok', ok.end_time,
             'ultimo_estado', case
               when ult.start_time is null then null
               when ult.status in ('starting', 'running') then 'en_marcha'
               when ult.status <> 'succeeded' then 'fallo'
               when public.tarea_llamada_fallida(j.command, ult.start_time) then 'fallo'
               else 'ok' end)
           order by j.jobname), '[]'::jsonb)
      from cron.job j
      left join lateral (
        select d.start_time, d.status from cron.job_run_details d
         where d.jobid = j.jobid order by d.start_time desc limit 1) ult on true
      left join lateral (
        select d.end_time from (
          select d2.start_time, d2.end_time from cron.job_run_details d2
           where d2.jobid = j.jobid and d2.status = 'succeeded'
           order by d2.start_time desc limit 50) d
         where not public.tarea_llamada_fallida(j.command, d.start_time)
         order by d.start_time desc limit 1) ok on true
  $q$ into v;
  return v;
end;
$$;

revoke all on function public.tarea_llamada_fallida(text, timestamptz) from public, anon, authenticated;
revoke all on function public.tareas_para_control_center() from public, anon, authenticated;
grant execute on function public.tarea_llamada_fallida(text, timestamptz) to service_role;
grant execute on function public.tareas_para_control_center() to service_role;

-- 3. El resumen añade el campo «tareas». Se parte de la definición que hay en la base
--    (no de una copia), y solo se inserta una línea delante de «'bots',».
--    Permisos y dueño no cambian (create or replace los conserva).
do $$
declare
  v_def text := pg_get_functiondef('public.resumen_para_control_center(text)'::regprocedure);
  v_marca constant text := '''bots'', coalesce((';
begin
  if v_def like '%tareas_para_control_center%' then
    raise notice 'El resumen ya manda las tareas: nada que cambiar.';
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_marca, ''))) / length(v_marca) <> 1 then
    raise exception 'El resumen no tiene la forma esperada: no se cambia nada.';
  end if;
  execute replace(v_def, v_marca, '''tareas'', public.tareas_para_control_center(),' || chr(10) || '    ' || v_marca);
end
$$;
