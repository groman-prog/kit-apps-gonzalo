-- Prueba de la configuración de agentes desde Control Center (GRL-955). Igual en las apps que tengan agentes.
-- Ejecutar con todas las migraciones YA aplicadas, en una base de PRUEBAS desechable (nunca en Lovable Cloud).
-- Todo va dentro de una transacción que TERMINA EN ROLLBACK: no deja nada. Si algo no se cumple, «FALLO: …».
-- Datos inventados.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_agentes_configurar.sql <base_de_pruebas>
begin;

-- Un agente de prueba (como dueño), en versión 3.
insert into public.agente_config (clave, tipo, nombre, autonomias, modelo, autonomia, version)
values ('prueba-configurar', 'clasificar', 'Prueba', array['propone'], 'modelo/barato', 'propone', 3);

-- ---------- Sin sesión (anon) y con sesión (authenticated): no pueden llamarla ----------
set local role anon;
do $$
begin
  perform public.agente_configurar_desde_control_center('prueba-configurar', 9, false, 'm', '', 'propone', null, null, null, null);
  raise exception 'FALLO: anon puede configurar agentes';
exception when insufficient_privilege then null;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000009a2","role":"authenticated"}', true);
do $$
begin
  perform public.agente_configurar_desde_control_center('prueba-configurar', 9, false, 'm', '', 'propone', null, null, null, null);
  raise exception 'FALLO: authenticated puede configurar agentes';
exception when insufficient_privilege then null;
end $$;
reset role;

-- ---------- El servidor (service_role) ----------
set local role service_role;
do $$
declare
  v integer;
  c record;
begin
  -- Guarda la foto completa y devuelve la versión.
  v := public.agente_configurar_desde_control_center(
    'prueba-configurar', 4, false, '  modelo/otro ', 'Ojo con las fechas.', 'propone', 5000000, 30000, 200000, 1000000);
  if v <> 4 then raise exception 'FALLO: debía devolver la versión 4: %', v; end if;
  select * into c from public.agente_config where clave = 'prueba-configurar';
  if c.version <> 4 or c.activo or c.modelo <> 'modelo/otro' or c.instrucciones <> 'Ojo con las fechas.'
     or c.tope_gasto_dia_micros <> 5000000 or c.tope_tiempo_ms <> 30000
     or c.precio_entrada_micros_millon <> 200000 or c.precio_salida_micros_millon <> 1000000 then
    raise exception 'FALLO: no ha guardado los ajustes: %', row_to_json(c);
  end if;

  -- La misma versión otra vez es un reenvío: se acepta.
  v := public.agente_configurar_desde_control_center(
    'prueba-configurar', 4, false, 'modelo/otro', 'Ojo con las fechas.', 'propone', 5000000, 30000, 200000, 1000000);

  -- Una versión anterior: 55000, y no cambia nada.
  begin
    perform public.agente_configurar_desde_control_center(
      'prueba-configurar', 2, true, 'modelo/viejo', '', 'propone', null, null, null, null);
    raise exception 'FALLO: acepta una versión anterior';
  exception when sqlstate '55000' then null;
  end;
  if (select modelo from public.agente_config where clave = 'prueba-configurar') <> 'modelo/otro' then
    raise exception 'FALLO: una versión anterior ha cambiado el agente';
  end if;

  -- Una autonomía que el agente no admite: 22023.
  begin
    perform public.agente_configurar_desde_control_center(
      'prueba-configurar', 5, true, 'modelo/otro', '', 'actua', null, null, null, null);
    raise exception 'FALLO: acepta una autonomía que el agente no admite';
  exception when sqlstate '22023' then null;
  end;

  -- Un agente que no existe: P0002 (nunca lo crea).
  begin
    perform public.agente_configurar_desde_control_center(
      'no-existe', 1, true, 'modelo/otro', '', 'propone', null, null, null, null);
    raise exception 'FALLO: acepta un agente que no existe';
  exception when sqlstate 'P0002' then null;
  end;
  if exists (select 1 from public.agente_config where clave = 'no-existe') then
    raise exception 'FALLO: ha creado un agente';
  end if;

  -- Un tope de tiempo fuera de rango: lo para el check de la tabla.
  begin
    perform public.agente_configurar_desde_control_center(
      'prueba-configurar', 5, true, 'modelo/otro', '', 'propone', null, 10, null, null);
    raise exception 'FALLO: acepta un tope de tiempo fuera de rango';
  exception when check_violation then null;
  end;
end $$;
reset role;

rollback;
