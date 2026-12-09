-- Prueba de la migración de fallos (GRL-828). Igual en las cuatro apps.
-- Ejecutar con todas las migraciones YA aplicadas, en una base de PRUEBAS desechable (nunca en Lovable Cloud).
-- Todo va dentro de una transacción que TERMINA EN ROLLBACK: no deja nada. Si algo no se cumple, «FALLO: …».
-- Datos inventados.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_fallos.sql <base_de_pruebas>
begin;

-- ---------- Sin sesión (anon): no apunta ni lee nada ----------
set local role anon;
do $$
begin
  begin
    perform public.apuntar_fallo('pantalla', 'TypeError: x', '/');
    raise exception 'FALLO: anon puede apuntar fallos';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.fallo;
    raise exception 'FALLO: anon puede leer los fallos';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------- Con sesión (authenticated): apunta, pero no lee ni cambia la tabla ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000008a8","role":"authenticated"}', true);
do $$
begin
  perform public.apuntar_fallo('pantalla',
    'Key (correo)=(ana.lopez@ejemplo.invalid) de "Ana López" con DNI 12345678Z y tel. +34 600 123 456', '/reservas/2026-12/abc123?q=ana');
  perform public.apuntar_fallo('pantalla',
    'Key (correo)=(otra.persona@ejemplo.invalid) de "Otra Persona" con DNI 87654321X y tel. +34 611 222 333', '/reservas/2026-11/zz9');
  perform public.apuntar_fallo('raro', 'no vale', '/');
  begin
    perform 1 from public.fallo;
    raise exception 'FALLO: authenticated puede leer los fallos';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.fallo;
    raise exception 'FALLO: authenticated puede borrar fallos';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.fallos_para_control_center();
    raise exception 'FALLO: authenticated puede leer el resumen de fallos';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------- Lo guardado: limpio, una sola fila y con sus veces ----------
do $$
declare
  f record;
  j jsonb;
begin
  if (select count(*) from public.fallo) <> 1 then
    raise exception 'FALLO: debía haber un solo fallo (el mismo, dos veces; el de origen raro no cuenta): %',
      (select jsonb_agg(to_jsonb(x)) from public.fallo x);
  end if;
  select * into f from public.fallo;
  if f.veces <> 2 or f.origen <> 'pantalla' or f.ruta <> '/reservas/:id/:id' then
    raise exception 'FALLO: veces, origen o ruta mal: % % %', f.veces, f.origen, f.ruta;
  end if;
  if f.mensaje ~* '(ana|otra|lópez|persona|ejemplo|12345678|87654321|600|611)' then
    raise exception 'FALLO: el mensaje guarda datos personales: %', f.mensaje;
  end if;
  if f.mensaje <> 'Key (correo)=(…) de "…" con DNI [documento] y tel. [número]' then
    raise exception 'FALLO: limpieza inesperada: %', f.mensaje;
  end if;

  perform public.apuntar_fallo('servidor', E'Error: boom\n    at algo (/app/x.ts:1:1)', '/api/tarea');
  j := public.fallos_para_control_center();
  if (j->>'abiertos')::int <> 2 or jsonb_array_length(j->'lista') <> 2 then
    raise exception 'FALLO: el resumen de fallos debía traer 2 abiertos: %', j;
  end if;
  if (select array_agg(k order by k) from jsonb_object_keys(j->'lista'->0) k)
     <> array['id', 'mensaje', 'origen', 'primera_vez', 'ruta', 'ultima_vez', 'veces'] then
    raise exception 'FALLO: cada fallo del resumen debía traer exactamente sus siete campos: %', j->'lista'->0;
  end if;
  -- En la misma transacción now() no cambia: se busca el del servidor por su origen.
  if (select e->>'mensaje' from jsonb_array_elements(j->'lista') e where e->>'origen' = 'servidor') <> 'Error: boom' then
    raise exception 'FALLO: del servidor se guarda solo la primera línea, sin la pila: %', j->'lista';
  end if;

  -- Resuelto o de hace más de 7 días: ya no cuenta como abierto. Si vuelve a pasar, se reabre.
  update public.fallo set resuelto_en = now() where origen = 'servidor';
  update public.fallo set ultima_vez = now() - interval '8 days' where origen = 'pantalla';
  if (public.fallos_para_control_center()->>'abiertos')::int <> 0 then
    raise exception 'FALLO: resueltos o viejos no debían contar';
  end if;
  perform public.apuntar_fallo('servidor', 'Error: boom', '/api/tarea');
  if (public.fallos_para_control_center()->>'abiertos')::int <> 1 then
    raise exception 'FALLO: un fallo resuelto que vuelve a pasar debía reabrirse';
  end if;

  -- Tope: 50 fallos nuevos por hora.
  for i in 1..60 loop
    perform public.apuntar_fallo('pantalla', 'Error distinto número ' || chr(64 + (i % 26) + 1) || chr(64 + (i / 26) + 1), '/');
  end loop;
  if (select count(*) from public.fallo where primera_vez > now() - interval '1 hour') <> 50 then
    raise exception 'FALLO: el tope de 50 por hora no se respeta: %',
      (select count(*) from public.fallo where primera_vez > now() - interval '1 hour');
  end if;
end $$;

-- ---------- El resumen para Control Center lleva «fallos» ----------
do $$
begin
  -- Control Center no tiene resumen (es quien lo lee): ahí no se comprueba.
  if to_regprocedure('public.resumen_para_control_center(text)') is not null
     and pg_get_functiondef(to_regprocedure('public.resumen_para_control_center(text)')) not like '%fallos_para_control_center%' then
    raise exception 'FALLO: el resumen para Control Center no manda los fallos';
  end if;
end $$;

rollback;
