-- Prueba de la medición del éxito de los agentes de IA (GRL-1012). Igual en las apps que tengan agentes.
-- Ejecutar con todas las migraciones YA aplicadas, en una base de PRUEBAS desechable (nunca en Lovable Cloud).
-- Todo va dentro de una transacción que TERMINA EN ROLLBACK: no deja nada. Si algo no se cumple, «FALLO: …».
-- Datos inventados.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_agentes_exito.sql <base_de_pruebas>
begin;

-- ---------- Sin sesión (anon) y con sesión (authenticated): no leen los casos ----------
set local role anon;
do $$
begin
  perform public.agente_casos_para_control_center('prueba-exito', 'todas', 10);
  raise exception 'FALLO: anon puede leer los casos';
exception when insufficient_privilege then null;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000009a3","role":"authenticated"}', true);
do $$
begin
  perform public.agente_casos_para_control_center('prueba-exito', 'todas', 10);
  raise exception 'FALLO: authenticated puede leer los casos';
exception when insufficient_privilege then null;
end $$;
reset role;

-- ---------- El servidor (service_role) siembra, apunta y decide ----------
-- Sin la sesión de antes: el servidor escribe sin usuario (en Terrats, el disparador firmaría con él).
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
declare
  e1 uuid; e2 uuid; e3 uuid; e4 uuid; e5 uuid;
  a jsonb;
  dia jsonb;
  v1 jsonb;
  v2 jsonb;
  casos jsonb;
begin
  insert into public.agente_config (clave, tipo, nombre, autonomias, modelo, autonomia, que_es_acierto)
  values ('prueba-exito', 'clasificar', 'Prueba', array['propone'], 'modelo/barato', 'propone',
          'La persona confirma la propuesta sin tocarla.');

  -- Versión 1: un acierto y una corregida (cantidad). Versión 2: una rechazada, una de varias filas y un fallo.
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida, coste_micros)
  values ('prueba-exito', 'modelo/barato', 1, 'ok', '{"pedido":"A"}', '{"kilos":100}', 1000) returning id into e1;
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida, coste_micros)
  values ('prueba-exito', 'modelo/barato', 1, 'ok', '{"pedido":"B"}', '{"kilos":200}', 1000) returning id into e2;
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida, coste_micros)
  values ('prueba-exito', 'modelo/barato', 2, 'ok', '{"pedido":"C"}', '{"kilos":300}', 1000) returning id into e3;
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida, coste_micros)
  values ('prueba-exito', 'modelo/barato', 2, 'ok', '{"filas":10}', '{"propuestas":10}', 1000) returning id into e4;
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, error)
  values ('prueba-exito', 'modelo/barato', 2, 'no_valida', '{"pedido":"D"}', 'Falta la fecha.') returning id into e5;

  insert into public.agente_decision (ejecucion_id, decision, quien, etapa, resultado)
  values (e1, '{}', 'persona', 'revision', 'acierto');
  -- Una decisión de antes, sin resultado: no cuenta; la última de revisión con resultado manda.
  insert into public.agente_decision (ejecucion_id, decision, quien) values (e2, '{"vieja":true}', 'persona');
  insert into public.agente_decision (ejecucion_id, decision, quien, etapa, resultado, campos_corregidos, comentario)
  values (e2, '{}', 'persona', 'revision', 'corregida', array['cantidad'], 'Venía en cajas, no en kilos.');
  insert into public.agente_decision (ejecucion_id, decision, quien, etapa, resultado, campos_corregidos, comentario)
  values (e3, '{}', 'persona', null, 'rechazada', array['cantidad', 'fecha'], '   ');
  insert into public.agente_decision (ejecucion_id, decision, quien, etapa, resultado, aciertos, total, campos_corregidos)
  values (e4, '{}', 'persona', 'revision', 'corregida', 8, 10, array['cantidad']);
  -- Lo que confirman después los datos de la app.
  insert into public.agente_decision (ejecucion_id, decision, quien, etapa, resultado)
  values (e1, '{}', 'agente', 'despues', 'acierto');

  begin
    insert into public.agente_decision (ejecucion_id, decision, resultado, aciertos, total)
    values (e4, '{}', 'corregida', 11, 10);
    raise exception 'FALLO: se admiten más aciertos que filas';
  exception when check_violation then null;
  end;
  begin
    insert into public.agente_decision (ejecucion_id, decision, resultado) values (e4, '{}', 'regular');
    raise exception 'FALLO: se admite un resultado raro';
  exception when check_violation then null;
  end;

  -- Las cifras para Control Center.
  select x into a from jsonb_array_elements(public.agentes_para_control_center()) x
   where x ->> 'clave' = 'prueba-exito';
  if a ->> 'que_es_acierto' <> 'La persona confirma la propuesta sin tocarla.' then
    raise exception 'FALLO: falta qué es un acierto: %', a;
  end if;
  if jsonb_array_length(a -> 'dias') <> 1 then raise exception 'FALLO: debía haber un día: %', a -> 'dias'; end if;
  dia := a -> 'dias' -> 0;
  if (dia ->> 'ejecuciones')::int <> 5 or (dia ->> 'fallos')::int <> 1 or (dia ->> 'decisiones')::int <> 4
     or (dia ->> 'aciertos')::int <> 1 or (dia ->> 'corregidas')::int <> 2 or (dia ->> 'rechazadas')::int <> 1
     or (dia ->> 'items_acertados')::int <> 9 or (dia ->> 'items_total')::int <> 13
     or (dia ->> 'despues_bien')::int <> 1 or (dia ->> 'despues_total')::int <> 1 then
    raise exception 'FALLO: cifras del día mal: %', dia;
  end if;
  select x into v1 from jsonb_array_elements(a -> 'versiones') x where (x ->> 'version')::int = 1;
  select x into v2 from jsonb_array_elements(a -> 'versiones') x where (x ->> 'version')::int = 2;
  if (v1 ->> 'decisiones')::int <> 2 or (v1 ->> 'aciertos')::int <> 1 or (v1 ->> 'items_total')::int <> 2
     or (v2 ->> 'ejecuciones')::int <> 3 or (v2 ->> 'fallos')::int <> 1 or (v2 ->> 'rechazadas')::int <> 1
     or (v2 ->> 'items_acertados')::int <> 8 or (v2 ->> 'items_total')::int <> 11 then
    raise exception 'FALLO: cifras por versión mal: % / %', v1, v2;
  end if;
  if a -> 'campos_corregidos' -> 0 ->> 'campo' <> 'cantidad' or (a -> 'campos_corregidos' -> 0 ->> 'veces')::int <> 3
     or a -> 'campos_corregidos' -> 1 ->> 'campo' <> 'fecha' then
    raise exception 'FALLO: campos corregidos mal: %', a -> 'campos_corregidos';
  end if;
  if (a ->> 'comentarios_35_dias')::int <> 1 then
    raise exception 'FALLO: debía contar un comentario (el vacío no cuenta): %', a ->> 'comentarios_35_dias';
  end if;
  if a::text like '%Venía en cajas%' then
    raise exception 'FALLO: el resumen manda el texto de los comentarios';
  end if;

  -- Los casos.
  casos := public.agente_casos_para_control_center('prueba-exito', 'todas', 100);
  if jsonb_array_length(casos) <> 5 then raise exception 'FALLO: debían ser 5 casos: %', jsonb_array_length(casos); end if;
  casos := public.agente_casos_para_control_center('prueba-exito', 'corregidas', 10);
  if jsonb_array_length(casos) <> 2 then raise exception 'FALLO: debían ser 2 corregidas: %', casos; end if;
  if not exists (select 1 from jsonb_array_elements(casos) c, jsonb_array_elements(c -> 'decisiones') d
                  where d ->> 'comentario' = 'Venía en cajas, no en kilos.') then
    raise exception 'FALLO: el caso no trae el comentario: %', casos;
  end if;
  casos := public.agente_casos_para_control_center('prueba-exito', 'fallos', 10);
  if jsonb_array_length(casos) <> 1 or casos -> 0 ->> 'error' <> 'Falta la fecha.' then
    raise exception 'FALLO: el fallo no sale: %', casos;
  end if;
  casos := public.agente_casos_para_control_center('prueba-exito', 'todas', 2);
  if jsonb_array_length(casos) <> 2 then raise exception 'FALLO: no respeta el límite: %', jsonb_array_length(casos); end if;
  if public.agente_casos_para_control_center('no-existe', 'todas', 10) is not null then
    raise exception 'FALLO: un agente que no existe debía dar null';
  end if;
  begin
    perform public.agente_casos_para_control_center('prueba-exito', 'raro', 10);
    raise exception 'FALLO: acepta un filtro raro';
  exception when sqlstate '22023' then null;
  end;
end $$;
reset role;

rollback;
