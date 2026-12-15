-- Prueba de cerrar_reportes_sin_contestar (GRL-1051; la misma de Core Arrebola, GRL-965). Base de PRUEBAS desechable; datos inventados.
-- Todo va dentro de una transacción que termina en ROLLBACK. Si algo no se cumple, `raise exception 'FALLO: …'`.
begin;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000096a0', 'cierre@prueba.invalid');

-- a: respuesta oficial hace 8 días, sin contestar → se cierra.
-- b: mensaje de administración hace 8 días y el usuario contesta después → no se cierra.
-- c: mensaje de administración hace 3 días → todavía no.
-- d: sin respuesta de administración, enviado hace 20 días → no se cierra.
-- e: ya cerrado → no se toca ni se copia.
insert into public.reporte (id, user_id, tipo, texto, estado, creado, respuesta, respondido_en) values
  ('00000000-0000-4000-8000-0000000096a1', '00000000-0000-0000-0000-0000000096a0', 'fallo', 'Inventado a', 'resuelto', now() - interval '10 days', 'Hecho', now() - interval '8 days'),
  ('00000000-0000-4000-8000-0000000096a2', '00000000-0000-0000-0000-0000000096a0', 'fallo', 'Inventado b', 'en_curso', now() - interval '10 days', null, null),
  ('00000000-0000-4000-8000-0000000096a3', '00000000-0000-0000-0000-0000000096a0', 'mejora', 'Inventado c', 'nuevo', now() - interval '10 days', null, null),
  ('00000000-0000-4000-8000-0000000096a4', '00000000-0000-0000-0000-0000000096a0', 'mejora', 'Inventado d', 'nuevo', now() - interval '20 days', null, null),
  ('00000000-0000-4000-8000-0000000096a5', '00000000-0000-0000-0000-0000000096a0', 'fallo', 'Inventado e', 'cerrado', now() - interval '20 days', 'Hecho', now() - interval '19 days');
insert into public.reporte_mensaje (reporte_id, de, texto, creado) values
  ('00000000-0000-4000-8000-0000000096a2', 'admin', '¿Me das más datos?', now() - interval '8 days'),
  ('00000000-0000-4000-8000-0000000096a2', 'autor', 'Sí, aquí van', now() - interval '7 days'),
  ('00000000-0000-4000-8000-0000000096a3', 'admin', '¿Me das más datos?', now() - interval '3 days');

do $$
declare
  _n integer;
begin
  _n := public.cerrar_reportes_sin_contestar(7);
  if _n <> 1 then
    raise exception 'FALLO: debía cerrar 1 reporte y ha cerrado %', _n;
  end if;
  if (select estado from public.reporte where id = '00000000-0000-4000-8000-0000000096a1') <> 'cerrado' then
    raise exception 'FALLO: el reporte respondido hace 8 días sin contestar debía quedar cerrado';
  end if;
  if exists (select 1 from public.reporte where estado = 'cerrado' and id in (
      '00000000-0000-4000-8000-0000000096a2', '00000000-0000-4000-8000-0000000096a3', '00000000-0000-4000-8000-0000000096a4')) then
    raise exception 'FALLO: se ha cerrado un reporte que no tocaba';
  end if;
  if (select count(*) from copias.reporte_cerrado_sin_contestar
       where reporte_id = '00000000-0000-4000-8000-0000000096a1' and estado_anterior = 'resuelto') <> 1
     or (select count(*) from copias.reporte_cerrado_sin_contestar
          where reporte_id::text like '00000000-0000-4000-8000-0000000096a%') <> 1 then
    raise exception 'FALLO: la copia previa debía guardar solo el reporte cerrado con su estado anterior';
  end if;
  -- Repetirla no cierra nada más.
  if public.cerrar_reportes_sin_contestar(7) <> 0 then
    raise exception 'FALLO: la segunda pasada no debía cerrar nada';
  end if;
  -- Días no válidos.
  begin
    perform public.cerrar_reportes_sin_contestar(0);
    raise exception 'FALLO: 0 días debía dar 22023';
  exception when sqlstate '22023' then null;
  end;
end $$;

-- Solo service_role la ejecuta; la copia no la leen anon ni authenticated.
do $$
begin
  if has_function_privilege('authenticated', 'public.cerrar_reportes_sin_contestar(integer)', 'execute')
     or has_function_privilege('anon', 'public.cerrar_reportes_sin_contestar(integer)', 'execute') then
    raise exception 'FALLO: anon o authenticated pueden cerrar reportes';
  end if;
  if not has_function_privilege('service_role', 'public.cerrar_reportes_sin_contestar(integer)', 'execute') then
    raise exception 'FALLO: service_role no puede ejecutar la función';
  end if;
  if has_table_privilege('authenticated', 'copias.reporte_cerrado_sin_contestar', 'select')
     or has_table_privilege('anon', 'copias.reporte_cerrado_sin_contestar', 'select') then
    raise exception 'FALLO: anon o authenticated pueden leer la copia';
  end if;
end $$;

rollback;
