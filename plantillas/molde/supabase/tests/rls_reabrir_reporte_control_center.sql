-- Prueba de reabrir_reporte_control_center (GRL-971). Base de PRUEBAS desechable; datos inventados.
-- Todo va dentro de una transacción que termina en ROLLBACK. Si algo no se cumple, `raise exception 'FALLO: …'`.
begin;

create temp table ids on commit drop as
with nuevo as (insert into public.reporte (user_id, correo, tipo, texto) values ('00000000-0000-0000-0000-0000000000d2', 'otra@ejemplo.invalid', 'mejora', 'Reporte inventado') returning id)
select id from nuevo;

do $$
declare
  _id uuid := (select id from ids limit 1);
  _estado text;
begin
  -- Un reporte que no está cerrado no se toca (55000).
  begin
    perform public.reabrir_reporte_control_center(_id);
    raise exception 'FALLO: reabrir un reporte que no está cerrado debía dar 55000';
  exception when sqlstate '55000' then null;
  end;

  -- Uno que no existe: P0002.
  begin
    perform public.reabrir_reporte_control_center('00000000-0000-4000-8000-0000000009a1');
    raise exception 'FALLO: reabrir un reporte que no existe debía dar P0002';
  exception when sqlstate 'P0002' then null;
  end;

  -- Cerrado → en_curso, sin mensajes nuevos.
  perform public.cerrar_reporte_control_center(_id);
  perform public.reabrir_reporte_control_center(_id);
  select estado into _estado from public.reporte where id = _id;
  if _estado is distinct from 'en_curso' then
    raise exception 'FALLO: tras reabrir, el reporte debía quedar en_curso y está en %', _estado;
  end if;

  -- Se puede volver a cerrar.
  perform public.cerrar_reporte_control_center(_id);
  select estado into _estado from public.reporte where id = _id;
  if _estado is distinct from 'cerrado' then
    raise exception 'FALLO: tras reabrir, debía poder cerrarse otra vez';
  end if;
end $$;

-- Solo service_role la ejecuta.
do $$
begin
  if has_function_privilege('authenticated', 'public.reabrir_reporte_control_center(uuid)', 'execute')
     or has_function_privilege('anon', 'public.reabrir_reporte_control_center(uuid)', 'execute') then
    raise exception 'FALLO: anon o authenticated pueden reabrir reportes';
  end if;
  if not has_function_privilege('service_role', 'public.reabrir_reporte_control_center(uuid)', 'execute') then
    raise exception 'FALLO: service_role no puede reabrir reportes';
  end if;
end $$;

rollback;
