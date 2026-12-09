-- Molde de apps (GRL-931): copia de la migración 202612051700 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- GRL-828 · Fallos de la app: lo que le falla a un usuario se apunta solo, sin datos personales,
-- y el resumen para Control Center manda los abiertos («fallos») para que avise.
-- Añade la tabla «fallo» y tres funciones. No toca datos, ni accesos, ni permisos de nada que ya exista.
-- Repetible.
-- Deshacer: supabase/deshacer/20261209000104_fallos.sql.

-- 1. Tabla de fallos. Solo se escribe con apuntar_fallo y solo se lee con el resumen
--    (las dos con security definer): sin políticas, nadie la lee ni la cambia desde la app.
--    Nunca guarda datos personales: el mensaje y la pantalla se limpian antes de guardar.
create table if not exists public.fallo (
  id uuid primary key default gen_random_uuid(),
  huella text not null unique,
  origen text not null check (origen in ('pantalla', 'servidor')),
  mensaje text not null check (char_length(mensaje) <= 300),
  ruta text not null default '' check (char_length(ruta) <= 200),
  veces integer not null default 1 check (veces >= 1),
  primera_vez timestamptz not null default now(),
  ultima_vez timestamptz not null default now(),
  resuelto_en timestamptz
);

alter table public.fallo enable row level security;
revoke all on table public.fallo from public, anon, authenticated;

comment on table public.fallo is
  'Fallos de la app (GRL-828): qué falló, en qué pantalla, cuándo y cuántas veces. Sin datos personales.';

-- 2. Limpia un texto antes de guardarlo: fuera correos, enlaces, identificadores, documentos,
--    cuentas, teléfonos y números largos, valores entre comillas, nombres de archivo y rutas.
create or replace function public.limpiar_texto_fallo(_texto text, _largo integer)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := left(split_part(coalesce(_texto, ''), E'\n', 1), 2000);
begin
  v := regexp_replace(v, '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '[correo]', 'g');
  v := regexp_replace(v, 'https?://[^[:space:]]+', '[enlace]', 'gi');
  v := regexp_replace(v, '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '[id]', 'g');
  v := regexp_replace(v, '[[:<:]][A-Z]{2}[0-9]{2}( ?[A-Z0-9]{4}){3,7}( ?[A-Z0-9]{1,4})?[[:>:]]', '[cuenta]', 'g');
  v := regexp_replace(v, '[[:<:]][XYZxyz]?[0-9]{7,8}[A-Za-z][[:>:]]', '[documento]', 'g');
  v := regexp_replace(v, '\+?[0-9][0-9 .-]{4,}[0-9]', '[número]', 'g');
  v := regexp_replace(v, '=\([^)]*\)', '=(…)', 'g');
  v := regexp_replace(v, '"[^"]*[[:space:][:digit:]@][^"]*"', '"…"', 'g');
  v := regexp_replace(v, '''[^'']*[[:space:][:digit:]@][^'']*''', '''…''', 'g');
  v := regexp_replace(v, '[^[:space:]"'']+\.(pdf|xlsx|xls|csv|docx|doc|jpg|jpeg|png|zip|txt)[[:>:]]', '[archivo]', 'gi');
  v := regexp_replace(v, '(/[^/[:space:]]+){2,}', '[ruta]', 'g');
  v := btrim(regexp_replace(v, '[[:space:]]+', ' ', 'g'));
  return left(v, _largo);
end;
$$;

-- 3. Apunta un fallo. Un mismo fallo (mismo origen, pantalla y mensaje) es una sola fila con
--    su número de veces. Tope: 50 fallos distintos por hora y 5000 en total.
create or replace function public.apuntar_fallo(_origen text, _mensaje text, _ruta text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mensaje text;
  v_ruta text;
  v_huella text;
begin
  if _origen is null or _origen not in ('pantalla', 'servidor') then
    return;
  end if;
  v_mensaje := public.limpiar_texto_fallo(_mensaje, 300);
  if v_mensaje = '' then
    v_mensaje := 'Error sin mensaje';
  end if;
  -- La pantalla: solo la ruta, sin lo que va detrás de ? o #, y con los trozos que llevan
  -- números (identificadores, fechas) cambiados por :id.
  v_ruta := split_part(split_part(coalesce(_ruta, ''), '?', 1), '#', 1);
  v_ruta := regexp_replace(v_ruta, '/[^/]*[0-9@][^/]*', '/:id', 'g');
  v_ruta := left(regexp_replace(v_ruta, '[^[:alnum:]/:._-]', '', 'g'), 200);
  v_huella := md5(_origen || '|' || v_ruta || '|' || v_mensaje);

  update public.fallo
     set veces = least(veces + 1, 1000000000), ultima_vez = now(), resuelto_en = null
   where huella = v_huella;
  if found then
    return;
  end if;
  if (select count(*) from public.fallo where primera_vez > now() - interval '1 hour') >= 50
     or (select count(*) from public.fallo) >= 5000 then
    return;
  end if;
  insert into public.fallo (huella, origen, mensaje, ruta)
  values (v_huella, _origen, v_mensaje, v_ruta)
  on conflict (huella) do update
    set veces = least(public.fallo.veces + 1, 1000000000), ultima_vez = now(), resuelto_en = null;
end;
$$;

-- 4. Los fallos abiertos, para el resumen de Control Center: los no resueltos que han pasado
--    en los últimos 7 días. El número y los 20 más recientes.
create or replace function public.fallos_para_control_center()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'abiertos', (select count(*) from public.fallo f
                  where f.resuelto_en is null and f.ultima_vez > now() - interval '7 days'),
    'lista', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', f.id, 'origen', f.origen, 'mensaje', f.mensaje, 'ruta', f.ruta,
               'veces', f.veces, 'primera_vez', f.primera_vez, 'ultima_vez', f.ultima_vez)
             order by f.ultima_vez desc)
        from (select * from public.fallo f
               where f.resuelto_en is null and f.ultima_vez > now() - interval '7 days'
               order by f.ultima_vez desc limit 20) f), '[]'::jsonb));
$$;

revoke all on function public.limpiar_texto_fallo(text, integer) from public, anon, authenticated;
revoke all on function public.apuntar_fallo(text, text, text) from public, anon, authenticated;
revoke all on function public.fallos_para_control_center() from public, anon, authenticated;
grant execute on function public.limpiar_texto_fallo(text, integer) to service_role;
-- Quien ha entrado en la app apunta los fallos de su pantalla; el servidor, con la clave de servicio.
grant execute on function public.apuntar_fallo(text, text, text) to authenticated, service_role;
grant execute on function public.fallos_para_control_center() to service_role;

-- 5. El resumen añade el campo «fallos». Se parte de la definición que hay en la base
--    (no de una copia), y solo se inserta una línea delante de «'bots',».
--    Permisos y dueño no cambian (create or replace los conserva).
do $$
declare
  v_def text := pg_get_functiondef('public.resumen_para_control_center(text)'::regprocedure);
  v_marca constant text := '''bots'', coalesce((';
begin
  if v_def like '%fallos_para_control_center%' then
    raise notice 'El resumen ya manda los fallos: nada que cambiar.';
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_marca, ''))) / length(v_marca) <> 1 then
    raise exception 'El resumen no tiene la forma esperada: no se cambia nada.';
  end if;
  execute replace(v_def, v_marca, '''fallos'', public.fallos_para_control_center(),' || chr(10) || '    ' || v_marca);
end
$$;
