-- Prueba de la base común de reportes (GRL-740), en base desechable y con datos inventados.
set client_min_messages = warning;

insert into auth.users (id, email, invited_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'Autora@Ejemplo.invalid', now(), '{"alta_completada": true}'),
  ('00000000-0000-0000-0000-0000000000d2', 'otra@ejemplo.invalid', now(), '{"alta_completada": true}'),
  ('00000000-0000-0000-0000-0000000000d3', 'sin-alta@ejemplo.invalid', now(), '{}');

-- ── La autora crea un reporte, lo lee y escribe en su hilo.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', false);
select set_config('prueba.reporte', public.crear_reporte('fallo', '  No carga la conciliación  ', '/conciliacion', 'Navegador de prueba')::text, false);
select public.registrar_entrada();
select public.registrar_entrada(); -- la segunda en 30 minutos no apunta nada
do $$ begin
  if (select count(*) from public.reporte) <> 1 then
    raise exception 'FALLO: la autora no ve su reporte';
  end if;
  if (select texto from public.reporte) <> 'No carga la conciliación' then
    raise exception 'FALLO: el texto no se guarda recortado';
  end if;
  if (select correo from public.reporte) <> 'autora@ejemplo.invalid' then
    raise exception 'FALLO: el correo del autor no se guarda en minúsculas';
  end if;
  if (select estado from public.reporte) <> 'nuevo' then
    raise exception 'FALLO: el reporte no nace como nuevo';
  end if;
end $$;
select public.escribir_mensaje_reporte(current_setting('prueba.reporte')::uuid, 'Pasa también en Reparto');
do $$ begin
  if (select count(*) from public.reporte_mensaje where de = 'autor') <> 1 then
    raise exception 'FALLO: la autora no ve su mensaje';
  end if;
  -- No puede escribir directo en las tablas.
  begin
    insert into public.reporte (user_id, texto) values (auth.uid(), 'directo');
    raise exception 'FALLO: se puede escribir directo en reporte';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.reporte set estado = 'cerrado';
    raise exception 'FALLO: la autora puede cambiar el estado';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.reporte_mensaje (reporte_id, de, texto)
      values (current_setting('prueba.reporte')::uuid, 'admin', 'falso');
    raise exception 'FALLO: la autora puede escribir como admin';
  exception when insufficient_privilege then null;
  end;
  -- Ni responder, ni cerrar, ni leer el registro de entradas.
  begin
    perform public.responder_reporte_admin(current_setting('prueba.reporte')::uuid, 'hola');
    raise exception 'FALLO: la app puede responder como admin';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cerrar_reporte_admin(current_setting('prueba.reporte')::uuid);
    raise exception 'FALLO: la app puede cerrar reportes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.registro_entrada;
    raise exception 'FALLO: la app lee el registro de entradas';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.control_center_clave;
    raise exception 'FALLO: la app lee la huella de la clave';
  exception when insufficient_privilege then null;
  end;
  -- Tipo y texto obligatorios.
  begin
    perform public.crear_reporte('otro', 'x');
    raise exception 'FALLO: se acepta un tipo que no es fallo ni mejora';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.crear_reporte('mejora', '   ');
    raise exception 'FALLO: se acepta un reporte vacío';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- ── Otra persona con acceso no ve el reporte ajeno ni escribe en su hilo.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}', false);
do $$ begin
  if (select count(*) from public.reporte) <> 0 or (select count(*) from public.reporte_mensaje) <> 0 then
    raise exception 'FALLO: se ven reportes de otra persona';
  end if;
  begin
    perform public.escribir_mensaje_reporte(current_setting('prueba.reporte')::uuid, 'intruso');
    raise exception 'FALLO: se puede escribir en el hilo de otra persona';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── Sin alta completada: ni crea ni lee.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d3","role":"authenticated"}', false);
do $$ begin
  begin
    perform public.crear_reporte('fallo', 'sin alta');
    raise exception 'FALLO: sin alta completada se crea un reporte';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.registrar_entrada(); -- sin acceso no apunta nada

-- ── Anónimo: ni crea reportes ni lee el resumen sin clave.
reset role;
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
do $$ begin
  begin
    perform public.crear_reporte('fallo', 'anónimo');
    raise exception 'FALLO: anon crea reportes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.reporte;
    raise exception 'FALLO: anon lee reportes';
  exception when insufficient_privilege then null;
  end;
  -- Sin clave fijada, el resumen se niega.
  begin
    perform public.resumen_para_control_center('cualquier-cosa');
    raise exception 'FALLO: el resumen responde sin clave fijada';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── Control Center (Lovi, como dueño de la base): en curso, respuesta, chat y cierre.
reset role;
select public.fijar_clave_control_center('clave-de-prueba-inventada-de-mas-de-32-caracteres');
do $$
declare
  _r uuid := current_setting('prueba.reporte')::uuid;
begin
  if not public.marcar_reporte_en_curso(_r) then
    raise exception 'FALLO: un reporte nuevo no pasa a en curso';
  end if;
  perform public.publicar_respuesta_reporte(_r, 'Arreglado, gracias', 'resuelto');
  if public.marcar_reporte_en_curso(_r) then
    raise exception 'FALLO: marcar en curso pisa un reporte resuelto';
  end if;
  if (select estado from public.reporte where id = _r) <> 'resuelto' then
    raise exception 'FALLO: la respuesta no deja el reporte resuelto';
  end if;
  perform public.responder_reporte_admin(_r, '¿Te sigue pasando?');
  begin
    perform public.publicar_respuesta_reporte(_r, 'x', 'cerrado');
    raise exception 'FALLO: la respuesta oficial acepta un estado que no es resuelto o denegado';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- La autora contesta después de la respuesta: no cambia el estado.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', false);
select public.escribir_mensaje_reporte(current_setting('prueba.reporte')::uuid, 'Ya va bien');
do $$ begin
  if (select estado from public.reporte) <> 'resuelto' then
    raise exception 'FALLO: una contestación de la autora cambia el estado';
  end if;
  if (select respuesta from public.reporte) <> 'Arreglado, gracias' then
    raise exception 'FALLO: la autora no ve la respuesta oficial';
  end if;
end $$;

-- ── Resumen con la clave buena (como anon, igual que Control Center).
reset role;
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
do $$
declare
  _j jsonb := public.resumen_para_control_center('clave-de-prueba-inventada-de-mas-de-32-caracteres');
  _rep jsonb := _j -> 'reportes' -> 0;
begin
  if not (_j ?& array['clave', 'estado', 'latido', 'usuarios_3_dias', 'usuarios', 'reportes_abiertos',
                      'reportes_total', 'reportes', 'bots']) then
    raise exception 'FALLO: al resumen le faltan claves: %', _j;
  end if;
  if _j ->> 'estado' <> 'encendida' then raise exception 'FALLO: el latido no dice encendida'; end if;
  if (_j ->> 'usuarios_3_dias')::int <> 1 then
    raise exception 'FALLO: usuarios_3_dias debería ser 1 y es %', _j ->> 'usuarios_3_dias';
  end if;
  if _j -> 'usuarios' -> 0 ->> 'correo' <> 'autora@ejemplo.invalid' then
    raise exception 'FALLO: la lista de usuarios no trae el correo';
  end if;
  if (_j ->> 'reportes_total')::int <> 1 or (_j ->> 'reportes_abiertos')::int <> 0 then
    raise exception 'FALLO: los recuentos de reportes no cuadran: %', _j;
  end if;
  if jsonb_typeof(_j -> 'bots') <> 'array' or jsonb_array_length(_j -> 'bots') <> 0 then
    raise exception 'FALLO: sin bots, la lista debería ir vacía';
  end if;
  if not (_rep ?& array['id', 'texto', 'fecha', 'respondido', 'nombre', 'correo', 'estado',
                        'ultima_actividad', 'ultimo_mensaje_es_del_usuario', 'mensajes']) then
    raise exception 'FALLO: al reporte del resumen le faltan claves: %', _rep;
  end if;
  if _rep ? 'user_id' or _rep ? 'navegador' then
    raise exception 'FALLO: el resumen expone user_id o navegador';
  end if;
  if (_rep ->> 'respondido')::boolean is not true or _rep ->> 'estado' <> 'resuelto' then
    raise exception 'FALLO: el reporte del resumen no sale respondido';
  end if;
  if (_rep ->> 'ultimo_mensaje_es_del_usuario')::boolean is not true then
    raise exception 'FALLO: no se señala que el último mensaje es de la autora';
  end if;
  if jsonb_array_length(_rep -> 'mensajes') <> 3
     or _rep -> 'mensajes' -> 0 ->> 'de' <> 'autor'
     or _rep -> 'mensajes' -> 1 ->> 'de' <> 'admin' then
    raise exception 'FALLO: el chat del resumen no va en orden: %', _rep -> 'mensajes';
  end if;
  -- Clave mala: se niega.
  begin
    perform public.resumen_para_control_center('clave-equivocada-clave-equivocada-xx');
    raise exception 'FALLO: el resumen acepta una clave mala';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── Cierre: solo Control Center; una contestación posterior no lo reabre.
reset role;
select public.cerrar_reporte_admin(current_setting('prueba.reporte')::uuid);
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', false);
select public.escribir_mensaje_reporte(current_setting('prueba.reporte')::uuid, 'Una cosa más');
do $$ begin
  if (select estado from public.reporte) <> 'cerrado' then
    raise exception 'FALLO: un mensaje de la autora reabre un reporte cerrado';
  end if;
end $$;

-- ── Un reporte antiguo con contestación reciente sale primero en el resumen.
reset role;
update public.reporte set creado = now() - interval '30 days', respondido_en = now() - interval '29 days';
update public.reporte_mensaje set creado = now() - interval '29 days' where de <> 'autor' or texto <> 'Una cosa más';
insert into public.reporte (user_id, correo, tipo, texto, creado)
  values ('00000000-0000-0000-0000-0000000000d2', 'otra@ejemplo.invalid', 'mejora', 'Reporte de hace una semana', now() - interval '7 days');
do $$
declare
  _j jsonb := public.resumen_para_control_center('clave-de-prueba-inventada-de-mas-de-32-caracteres');
begin
  if (_j -> 'reportes' -> 0 ->> 'id')::uuid <> current_setting('prueba.reporte')::uuid then
    raise exception 'FALLO: el resumen no ordena por última actividad';
  end if;
  if (_j ->> 'reportes_abiertos')::int <> 1 then
    raise exception 'FALLO: reportes_abiertos no cuenta el nuevo';
  end if;
end $$;

-- ── Permisos y tiempo real.
do $$ begin
  if has_table_privilege('authenticated', 'public.reporte', 'TRUNCATE')
     or has_table_privilege('authenticated', 'public.reporte', 'INSERT') then
    raise exception 'FALLO: authenticated puede insertar o vaciar reporte';
  end if;
  if has_function_privilege('anon', 'public.fijar_clave_control_center(text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.fijar_clave_control_center(text)', 'EXECUTE') then
    raise exception 'FALLO: la app puede fijar la clave de Control Center';
  end if;
  if has_function_privilege('authenticated', 'public.publicar_respuesta_reporte(uuid,text,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.marcar_reporte_en_curso(uuid)', 'EXECUTE') then
    raise exception 'FALLO: la app puede publicar respuestas o marcar en curso';
  end if;
  if (select count(*) from pg_publication_tables
      where pubname = 'supabase_realtime' and tablename in ('reporte', 'reporte_mensaje')) <> 2 then
    raise exception 'FALLO: reporte y reporte_mensaje no están en tiempo real';
  end if;
  if (select count(*) from public.control_center_clave) <> 1
     or (select huella from public.control_center_clave) like '%clave%' then
    raise exception 'FALLO: la clave no se guarda como huella';
  end if;
end $$;
