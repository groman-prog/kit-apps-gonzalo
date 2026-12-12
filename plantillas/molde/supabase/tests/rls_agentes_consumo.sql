-- Prueba de lo que hace y consume cada agente de IA en el resumen para Control Center (GRL-1013). Igual en las apps
-- que tengan agentes. Ejecutar con todas las migraciones YA aplicadas, en una base de PRUEBAS desechable (nunca en
-- Lovable Cloud). Todo va dentro de una transacción que TERMINA EN ROLLBACK: no deja nada. Si algo no se cumple,
-- «FALLO: …». Datos inventados.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_agentes_consumo.sql <base_de_pruebas>
begin;

-- ---------- Sin sesión (anon) y con sesión (authenticated): no leen el resumen ----------
set local role anon;
do $$
begin
  perform public.agentes_para_control_center();
  raise exception 'FALLO: anon puede leer el resumen de los agentes';
exception when insufficient_privilege then null;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000009a4","role":"authenticated"}', true);
do $$
begin
  perform public.agentes_para_control_center();
  raise exception 'FALLO: authenticated puede leer el resumen de los agentes';
exception when insufficient_privilege then null;
end $$;
reset role;

-- ---------- El servidor (service_role) apunta ejecuciones y lee el resumen ----------
-- Sin la sesión de antes: el servidor escribe sin usuario (en Terrats, el disparador firmaría con él).
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
declare
  a jsonb;
  dia jsonb;
  vacio jsonb;
begin
  insert into public.agente_config (clave, tipo, nombre, autonomias, modelo, autonomia)
  values ('prueba-consumo', 'clasificar', 'Prueba', array['propone'], 'modelo/barato', 'propone'),
         ('prueba-sin-trabajo', 'clasificar', 'Sin trabajo', array['propone'], 'modelo/barato', 'propone');

  -- Dos de una persona (1 s y 3 s), una de una tarea (2 s), una prueba sin duración y una parada por tope (que no
  -- cuenta para el tiempo: no llega a llamar a la IA).
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida, origen, duracion_ms,
                                       coste_micros)
  values ('prueba-consumo', 'modelo/barato', 1, 'ok', '{}', '{}', 'persona', 1000, 500),
         ('prueba-consumo', 'modelo/barato', 1, 'ok', '{}', '{}', 'persona', 3000, 700),
         ('prueba-consumo', 'modelo/barato', 1, 'fallo', '{}', '{}', 'tarea', 2000, null),
         ('prueba-consumo', 'modelo/barato', 1, 'ok', '{}', '{}', 'prueba', null, 100),
         ('prueba-consumo', 'modelo/barato', 1, 'parada', '{}', '{}', 'persona', 90000, null);

  select x into a from jsonb_array_elements(public.agentes_para_control_center()) x
   where x ->> 'clave' = 'prueba-consumo';
  if jsonb_array_length(a -> 'dias') <> 1 then raise exception 'FALLO: debía haber un día: %', a -> 'dias'; end if;
  dia := a -> 'dias' -> 0;
  if (dia ->> 'ejecuciones')::int is distinct from 5 or (dia ->> 'paradas')::int is distinct from 1
     or (dia ->> 'fallos')::int is distinct from 1 then
    raise exception 'FALLO: las cifras de antes cambian: %', dia;
  end if;
  if (dia ->> 'duracion_media_ms')::int is distinct from 2000
     or (dia ->> 'duracion_max_ms')::int is distinct from 3000 then
    raise exception 'FALLO: tiempo mal (media 2000 y máximo 3000, sin la parada): %', dia;
  end if;
  if (dia ->> 'por_persona')::int is distinct from 3 or (dia ->> 'por_tarea')::int is distinct from 1
     or (dia ->> 'por_prueba')::int is distinct from 1 then
    raise exception 'FALLO: origen mal: %', dia;
  end if;
  if (dia ->> 'coste_micros')::int is distinct from 1300 then raise exception 'FALLO: coste mal: %', dia; end if;

  -- Un agente sin trabajo sigue saliendo, sin días.
  select x into vacio from jsonb_array_elements(public.agentes_para_control_center()) x
   where x ->> 'clave' = 'prueba-sin-trabajo';
  if vacio is null or jsonb_array_length(vacio -> 'dias') <> 0 then
    raise exception 'FALLO: el agente sin trabajo no sale bien: %', vacio;
  end if;
end $$;
reset role;

rollback;
