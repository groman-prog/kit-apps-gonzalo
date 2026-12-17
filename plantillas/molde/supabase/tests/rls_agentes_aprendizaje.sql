-- Prueba del aprendizaje de los agentes de IA (GRL-1089): el valor final de lo corregido y quién lo corrigió.
-- Igual en las apps que tengan agentes. Ejecutar con todas las migraciones YA aplicadas, en una base de PRUEBAS
-- desechable (nunca en Lovable Cloud). Todo va dentro de una transacción que TERMINA EN ROLLBACK: no deja nada. Si algo
-- no se cumple, «FALLO: …». Datos inventados.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_agentes_aprendizaje.sql <base_de_pruebas>
begin;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010a9', 'revisora@ejemplo.test');

-- ---------- Con sesión (authenticated): no escribe decisiones ni lee los casos ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000010a9","role":"authenticated"}', true);
do $$
begin
  perform public.agente_casos_para_control_center('prueba-aprender', 'todas', 10);
  raise exception 'FALLO: authenticated puede leer los casos';
exception when insufficient_privilege then null;
end $$;
reset role;

-- ---------- El servidor (service_role) apunta y lee ----------
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
declare
  e1 uuid; e2 uuid;
  casos jsonb;
  d jsonb;
begin
  insert into public.agente_config (clave, tipo, nombre, autonomias, modelo, autonomia, que_es_acierto)
  values ('prueba-aprender', 'clasificar', 'Prueba', array['propone'], 'modelo/barato', 'propone',
          'La persona confirma la propuesta sin tocarla.');
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida)
  values ('prueba-aprender', 'modelo/barato', 1, 'ok', '{"pedido":"A"}', '{"kilos":100,"fecha":"2026-12-01"}')
  returning id into e1;
  insert into public.agente_ejecucion (agente, modelo, version, estado, entrada, salida)
  values ('prueba-aprender', 'modelo/barato', 1, 'ok', '{"pedido":"B"}', '{"kilos":200}') returning id into e2;

  -- Una persona corrige los kilos; el agente confirma otra solo.
  insert into public.agente_decision (ejecucion_id, decision, quien, creado_por, etapa, resultado, campos_corregidos,
                                      valor_final, comentario)
  values (e1, '{}', 'persona', '00000000-0000-0000-0000-0000000010a9', 'revision', 'corregida', array['kilos'],
          '{"kilos":120}', 'Eran cajas de 6 kilos.');
  insert into public.agente_decision (ejecucion_id, decision, quien, etapa, resultado)
  values (e2, '{}', 'agente', 'revision', 'acierto');

  begin
    insert into public.agente_decision (ejecucion_id, decision, resultado, valor_final) values (e2, '{}', 'corregida', '[1,2]');
    raise exception 'FALLO: se admite un valor final que no es un objeto';
  exception when check_violation then null;
  end;
  begin
    insert into public.agente_decision (ejecucion_id, decision, resultado, valor_final)
    values (e2, '{}', 'corregida', jsonb_build_object('texto', repeat('x', 30000)));
    raise exception 'FALLO: se admite un valor final enorme';
  exception when check_violation then null;
  end;

  casos := public.agente_casos_para_control_center('prueba-aprender', 'corregidas', 10);
  if jsonb_array_length(casos) <> 1 then raise exception 'FALLO: debía ser 1 corregida: %', casos; end if;
  d := casos -> 0 -> 'decisiones' -> 0;
  if d -> 'valor_final' <> '{"kilos":120}'::jsonb then raise exception 'FALLO: falta el valor final: %', d; end if;
  if d ->> 'corregido_por' is distinct from 'revisora@ejemplo.test' then
    raise exception 'FALLO: falta quién corrigió: %', d;
  end if;

  casos := public.agente_casos_para_control_center('prueba-aprender', 'aciertos', 10);
  d := casos -> 0 -> 'decisiones' -> 0;
  if d ->> 'corregido_por' is not null then raise exception 'FALLO: una decisión del agente trae persona: %', d; end if;

  -- El resumen (que leen los bots) no trae ni el correo ni el valor final.
  if public.agentes_para_control_center()::text like '%revisora@ejemplo.test%'
     or public.agentes_para_control_center()::text like '%"kilos": 120%' then
    raise exception 'FALLO: el resumen manda quién corrigió o el valor final';
  end if;
end $$;
reset role;

rollback;
