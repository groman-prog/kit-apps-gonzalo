-- Prueba de la migración de agentes de IA (GRL-950). Igual en las apps que tengan agentes.
-- Ejecutar con todas las migraciones YA aplicadas, en una base de PRUEBAS desechable (nunca en Lovable Cloud).
-- Todo va dentro de una transacción que TERMINA EN ROLLBACK: no deja nada. Si algo no se cumple, «FALLO: …».
-- Datos inventados.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_agentes.sql <base_de_pruebas>
begin;

-- ---------- Una ejecución de hace dos días (como dueño: hay apps cuyo disparador fija la fecha al insertar) ----------
do $$
declare
  v_id uuid;
begin
  insert into public.agente_ejecucion (agente, modelo, estado, entrada, coste_micros)
  values ('prueba-clasificar', 'modelo/barato', 'ok', '{}', 99999) returning id into v_id;
  update public.agente_ejecucion set creado_en = now() - interval '2 days' where id = v_id;
end $$;

-- ---------- El servidor (service_role) siembra, apunta y decide ----------
set local role service_role;
do $$
declare
  v_id uuid;
begin
  insert into public.agente_config (clave, tipo, nombre, que_hace, autonomias, modelo, autonomia, tope_gasto_dia_micros)
  values ('prueba-clasificar', 'clasificar', 'Prueba', 'Clasifica de mentira', array['propone'], 'modelo/barato', 'propone', 5000);
  begin
    insert into public.agente_config (clave, tipo, nombre, autonomias, modelo, autonomia)
    values ('otra-prueba', 'clasificar', 'Otra', array['propone'], 'modelo/barato', 'actua');
    raise exception 'FALLO: se admite una autonomía que el agente no soporta';
  exception when check_violation then null;
  end;
  begin
    insert into public.agente_config (clave, tipo, nombre, autonomias, modelo, autonomia)
    values ('Con Espacios', 'clasificar', 'Otra', array['propone'], 'modelo/barato', 'propone');
    raise exception 'FALLO: se admite una clave rara';
  exception when check_violation then null;
  end;
  update public.agente_config set instrucciones = 'Ojo.', version = 1 where clave = 'prueba-clasificar';

  insert into public.agente_ejecucion (agente, tipo, modelo, version, origen, estado, entrada, salida, coste_micros, duracion_ms)
  values ('prueba-clasificar', 'clasificar', 'modelo/barato', 1, 'tarea', 'ok', '{}', '{"eleccion":"A"}', 3000, 250)
  returning id into v_id;
  insert into public.agente_ejecucion (agente, tipo, modelo, version, origen, estado, entrada, error, coste_micros)
  values ('prueba-clasificar', 'clasificar', 'modelo/barato', 1, 'tarea', 'no_valida', '{}', 'Falta la elección.', 1000);
  insert into public.agente_ejecucion (agente, tipo, modelo, version, origen, estado, entrada, error)
  values ('prueba-clasificar', 'clasificar', 'modelo/barato', 1, 'tarea', 'parada', '{}', 'Tope.');
  insert into public.agente_decision (ejecucion_id, decision, quien) values (v_id, '{"aceptadas":1}', 'agente');

  if public.agente_gasto_hoy('prueba-clasificar') <> 4000 then
    raise exception 'FALLO: el gasto de hoy debía ser 4000: %', public.agente_gasto_hoy('prueba-clasificar');
  end if;
  begin
    delete from public.agente_ejecucion;
    raise exception 'FALLO: el servidor puede borrar el rastro';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.agente_ejecucion set error = 'cambiado';
    raise exception 'FALLO: el servidor puede cambiar el rastro';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.agente_decision;
    raise exception 'FALLO: el servidor puede borrar decisiones';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.agente_config;
    raise exception 'FALLO: el servidor puede borrar agentes';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------- Sin sesión (anon): nada ----------
set local role anon;
do $$
begin
  begin
    perform 1 from public.agente_config;
    raise exception 'FALLO: anon puede leer agente_config';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.agente_ejecucion;
    raise exception 'FALLO: anon puede leer el rastro';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.agente_ejecucion (agente, modelo, entrada) values ('prueba-clasificar', 'm', '{}');
    raise exception 'FALLO: anon puede apuntar ejecuciones';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------- Con sesión (authenticated): no escribe ni cambia la configuración; sin política no ve el rastro ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000009a1","role":"authenticated"}', true);
do $$
begin
  begin
    perform 1 from public.agente_config;
    raise exception 'FALLO: authenticated puede leer agente_config';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.agente_config set activo = false;
    raise exception 'FALLO: authenticated puede apagar agentes';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.agente_ejecucion (agente, modelo, entrada) values ('prueba-clasificar', 'm', '{}');
    raise exception 'FALLO: authenticated puede apuntar ejecuciones falsas';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.agente_decision (ejecucion_id, decision)
    select id, '{}' from public.agente_ejecucion limit 1;
    raise exception 'FALLO: authenticated puede apuntar decisiones';
  exception when insufficient_privilege then null;
  end;
  if exists (select 1 from public.agente_ejecucion) or exists (select 1 from public.agente_decision) then
    raise exception 'FALLO: sin política, authenticated ve el rastro';
  end if;
  begin
    perform public.agente_gasto_hoy('prueba-clasificar');
    raise exception 'FALLO: authenticated puede leer el gasto';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.agentes_para_control_center();
    raise exception 'FALLO: authenticated puede leer las cifras de los agentes';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------- Las cifras para Control Center: configuración sin instrucciones y cifras por día ----------
do $$
declare
  j jsonb := public.agentes_para_control_center();
  a jsonb := (select e from jsonb_array_elements(j) e where e->>'clave' = 'prueba-clasificar');
  hoy jsonb;
begin
  -- La app puede tener ya sus agentes sembrados: se mira el de la prueba.
  if a is null then
    raise exception 'FALLO: falta el agente de la prueba: %', j;
  end if;
  -- GRL-1012 añade las cifras de éxito: se exigen estos campos y que nunca vayan las instrucciones ni los precios.
  if not (select array_agg(k) from jsonb_object_keys(a) k)
         @> array['activo', 'actualizado_en', 'autonomia', 'autonomias', 'clave', 'dias', 'modelo', 'nombre',
                  'que_hace', 'tipo', 'tope_gasto_dia_micros', 'tope_tiempo_ms', 'ultima_vez', 'ultimo_estado',
                  'version']
     or a ?| array['instrucciones', 'precio_entrada_micros_millon', 'precio_salida_micros_millon'] then
    raise exception 'FALLO: cada agente debía traer sus campos (sin instrucciones ni precios): %', a;
  end if;
  if (a->>'version')::int <> 1 or jsonb_array_length(a->'dias') <> 2 then
    raise exception 'FALLO: versión o días mal: %', a;
  end if;
  hoy := a->'dias'->1;
  if (hoy->>'ejecuciones')::int <> 3 or (hoy->>'fallos')::int <> 1 or (hoy->>'paradas')::int <> 1
     or (hoy->>'coste_micros')::bigint <> 4000 then
    raise exception 'FALLO: cifras de hoy mal: %', hoy;
  end if;
end $$;

-- ---------- El resumen para Control Center lleva «agentes» ----------
do $$
begin
  if to_regprocedure('public.resumen_para_control_center(text)') is not null
     and pg_get_functiondef(to_regprocedure('public.resumen_para_control_center(text)')) not like '%agentes_para_control_center%' then
    raise exception 'FALLO: el resumen para Control Center no manda los agentes';
  end if;
end $$;

rollback;
