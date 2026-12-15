-- Deshacer de 20261215000111_cerrar_reportes_sin_contestar.sql (GRL-1051; en Core Arrebola, GRL-965): para la tarea y quita la función.
-- La tabla copias.reporte_cerrado_sin_contestar se queda, porque guarda el estado anterior de los reportes cerrados.
-- Devolverles ese estado cambia datos que ya existen: necesita el sí de Gonzalo. Si lo da, sin ejecutar ahora:
--   update public.reporte r set estado = c.estado_anterior
--     from copias.reporte_cerrado_sin_contestar c
--    where r.id = c.reporte_id and r.estado = 'cerrado';
begin;
do $$
begin
  -- Sin la tabla de pg_cron (base de pruebas) no hay tarea que parar.
  if to_regclass('cron.job') is not null then
    execute 'select cron.unschedule(jobid) from cron.job where jobname = $1'
      using 'cerrar-reportes-sin-contestar';
  end if;
end $$;
drop function if exists public.cerrar_reportes_sin_contestar(integer);
commit;
