-- Molde de apps (GRL-931): copia de la migración 202611301400 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- GRL-740 · Base común de reportes (el estándar de Core Arrebola y Terrats):
-- reportes de usuarios con respuesta e hilo, registro de entradas, latido,
-- actividad de bots y el resumen de solo lectura para Control Center.
-- Aditiva: crea tablas y funciones nuevas. No cambia ni borra nada que ya exista. Idempotente.
-- Deshacer: supabase/deshacer/20261209000101_base_comun_reportes.sql.
--
-- Quién hace qué:
--   · Quien tiene acceso a la app (`tiene_acceso_app()`) crea reportes, lee los suyos
--     y escribe en su hilo, siempre con las funciones de abajo (sin escribir directo en las tablas).
--   · La respuesta, el «en curso» y el cierre solo los hace Control Center por medio de Lovi,
--     con el ok de Gonzalo: esas funciones no se pueden llamar con la clave pública de la app.
--   · Control Center lee `resumen_para_control_center(_clave)` con una clave que solo sirve
--     para ese resumen. En la base se guarda su huella (sha256), nunca la clave.
--
-- Datos mínimos: del autor, solo su cuenta y su correo de acceso. Sin datos de huéspedes,
-- limpiadoras ni propietarios; el resumen no lleva datos de negocio.

-- ─────────────────────────────────────────────────────────────
-- Tablas
-- ─────────────────────────────────────────────────────────────

create table if not exists public.reporte (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  correo text check (correo is null or char_length(correo) <= 320),
  tipo text not null default 'fallo' check (tipo in ('fallo', 'mejora')),
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  pantalla text check (pantalla is null or char_length(pantalla) <= 300),
  navegador text check (navegador is null or char_length(navegador) <= 500),
  -- nuevo → en_curso → resuelto | denegado (respuesta oficial) → cerrado (solo Gonzalo).
  estado text not null default 'nuevo'
    check (estado in ('nuevo', 'en_curso', 'resuelto', 'denegado', 'cerrado')),
  respuesta text check (respuesta is null or char_length(respuesta) <= 4000),
  respondido_en timestamptz,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create index if not exists reporte_user_id_idx on public.reporte (user_id, creado desc);

-- Hilo del reporte: `autor` es quien lo creó y `admin`, nuestra respuesta.
create table if not exists public.reporte_mensaje (
  id uuid primary key default gen_random_uuid(),
  reporte_id uuid not null references public.reporte (id) on delete cascade,
  de text not null check (de in ('autor', 'admin')),
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  creado timestamptz not null default now()
);

create index if not exists reporte_mensaje_reporte_idx on public.reporte_mensaje (reporte_id, creado);

-- Cada vez que alguien entra en la app (como mucho una fila cada 30 minutos por persona).
create table if not exists public.registro_entrada (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  creado timestamptz not null default now()
);

create index if not exists registro_entrada_user_idx on public.registro_entrada (user_id, creado desc);
create index if not exists registro_entrada_creado_idx on public.registro_entrada (creado desc);

-- Latido: una sola fila con el estado de la app.
create table if not exists public.latido_app (
  id smallint primary key default 1 check (id = 1),
  estado text not null default 'encendida' check (estado in ('encendida', 'mantenimiento', 'apagada')),
  actualizado timestamptz not null default now()
);

insert into public.latido_app (id) values (1) on conflict (id) do nothing;

-- Actividad de los bots que trabajen en esta app (hoy ninguno: el resumen manda la lista vacía).
create table if not exists public.bot_actividad (
  id uuid primary key default gen_random_uuid(),
  bot text not null check (char_length(btrim(bot)) between 1 and 80),
  accion text not null check (char_length(btrim(accion)) between 1 and 300),
  creado timestamptz not null default now()
);

create index if not exists bot_actividad_bot_idx on public.bot_actividad (bot, creado desc);

-- Huella (sha256 en hexadecimal) de la clave de lectura de Control Center. Nunca la clave.
create table if not exists public.control_center_clave (
  id smallint primary key default 1 check (id = 1),
  huella text not null check (huella ~ '^[0-9a-f]{64}$'),
  creado timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Seguridad por filas y permisos
-- ─────────────────────────────────────────────────────────────

alter table public.reporte enable row level security;
alter table public.reporte_mensaje enable row level security;
alter table public.registro_entrada enable row level security;
alter table public.latido_app enable row level security;
alter table public.bot_actividad enable row level security;
alter table public.control_center_clave enable row level security;
alter table public.control_center_clave force row level security;

-- La app solo lee sus reportes y su hilo; escribe con las funciones.
revoke all on table public.reporte, public.reporte_mensaje from anon, authenticated;
grant select on table public.reporte, public.reporte_mensaje to authenticated;

drop policy if exists "Autor: leer sus reportes" on public.reporte;
create policy "Autor: leer sus reportes" on public.reporte
  for select to authenticated
  using (user_id = auth.uid() and public.tiene_acceso_app());

drop policy if exists "Autor: leer el hilo de sus reportes" on public.reporte_mensaje;
create policy "Autor: leer el hilo de sus reportes" on public.reporte_mensaje
  for select to authenticated
  using (
    public.tiene_acceso_app()
    and exists (
      select 1 from public.reporte r
      where r.id = reporte_mensaje.reporte_id and r.user_id = auth.uid()
    )
  );

-- Registro de entradas, latido, bots y clave: fuera del alcance de la app (sin políticas ni permisos).
revoke all on table public.registro_entrada, public.latido_app, public.bot_actividad,
  public.control_center_clave from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Funciones de la app (con sesión y acceso)
-- ─────────────────────────────────────────────────────────────

-- Crea un reporte de quien llama. Devuelve su id.
create or replace function public.crear_reporte(
  _tipo text,
  _texto text,
  _pantalla text default null,
  _navegador text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  _id uuid;
  _correo text;
begin
  if not public.tiene_acceso_app() then
    raise exception 'No tienes acceso a esta acción.' using errcode = '42501';
  end if;
  if _tipo is null or _tipo not in ('fallo', 'mejora') then
    raise exception 'Elige si es un fallo o una mejora.' using errcode = '22023';
  end if;
  if _texto is null or char_length(btrim(_texto)) = 0 then
    raise exception 'Escribe qué ha pasado o qué mejorarías.' using errcode = '22023';
  end if;
  -- Freno a envíos repetidos sin querer.
  if (
    select count(*) from public.reporte
    where user_id = auth.uid() and creado > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'Has enviado muchos reportes seguidos. Espera un rato y vuelve a probar.'
      using errcode = '54000';
  end if;

  select u.email into _correo from auth.users u where u.id = auth.uid();

  insert into public.reporte (user_id, correo, tipo, texto, pantalla, navegador)
  values (
    auth.uid(),
    lower(_correo),
    _tipo,
    btrim(_texto),
    left(nullif(btrim(coalesce(_pantalla, '')), ''), 300),
    left(nullif(btrim(coalesce(_navegador, '')), ''), 500)
  )
  returning id into _id;

  return _id;
end;
$$;

-- El autor escribe en el hilo de su reporte. No cambia el estado (tampoco reabre un cerrado).
create or replace function public.escribir_mensaje_reporte(_reporte_id uuid, _texto text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  _id uuid;
begin
  if not public.tiene_acceso_app() then
    raise exception 'No tienes acceso a esta acción.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.reporte r where r.id = _reporte_id and r.user_id = auth.uid()
  ) then
    raise exception 'Ese reporte no es tuyo o no existe.' using errcode = '42501';
  end if;
  if _texto is null or char_length(btrim(_texto)) = 0 then
    raise exception 'Escribe el mensaje.' using errcode = '22023';
  end if;
  if (
    select count(*) from public.reporte_mensaje m
    where m.reporte_id = _reporte_id and m.de = 'autor' and m.creado > now() - interval '1 hour'
  ) >= 30 then
    raise exception 'Has escrito muchos mensajes seguidos. Espera un rato y vuelve a probar.'
      using errcode = '54000';
  end if;

  insert into public.reporte_mensaje (reporte_id, de, texto)
  values (_reporte_id, 'autor', btrim(_texto))
  returning id into _id;

  update public.reporte set actualizado = now() where id = _reporte_id;
  return _id;
end;
$$;

-- Apunta una entrada de quien llama (como mucho una cada 30 minutos).
create or replace function public.registrar_entrada()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.tiene_acceso_app() then
    return;
  end if;
  if exists (
    select 1 from public.registro_entrada e
    where e.user_id = auth.uid() and e.creado > now() - interval '30 minutes'
  ) then
    return;
  end if;
  insert into public.registro_entrada (user_id) values (auth.uid());
end;
$$;

revoke all on function public.crear_reporte(text, text, text, text) from public, anon;
revoke all on function public.escribir_mensaje_reporte(uuid, text) from public, anon;
revoke all on function public.registrar_entrada() from public, anon;
grant execute on function public.crear_reporte(text, text, text, text) to authenticated;
grant execute on function public.escribir_mensaje_reporte(uuid, text) to authenticated;
grant execute on function public.registrar_entrada() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Funciones de Control Center (solo Lovi, con el ok de Gonzalo; nunca con la clave pública)
-- ─────────────────────────────────────────────────────────────

-- Respuesta oficial: el reporte pasa a resuelto o denegado y el usuario la ve.
create or replace function public.publicar_respuesta_reporte(_id uuid, _respuesta text, _estado text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if _estado is null or _estado not in ('resuelto', 'denegado') then
    raise exception 'El estado de la respuesta es resuelto o denegado.' using errcode = '22023';
  end if;
  if _respuesta is null or char_length(btrim(_respuesta)) = 0 then
    raise exception 'Falta el texto de la respuesta.' using errcode = '22023';
  end if;
  update public.reporte
  set respuesta = btrim(_respuesta), estado = _estado, respondido_en = now(), actualizado = now()
  where id = _id;
  if not found then
    raise exception 'No existe ese reporte.' using errcode = 'P0002';
  end if;
end;
$$;

-- Réplica en el chat del reporte. No cambia el estado.
create or replace function public.responder_reporte_admin(_id uuid, _texto text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  _mensaje uuid;
begin
  if not exists (select 1 from public.reporte where id = _id) then
    raise exception 'No existe ese reporte.' using errcode = 'P0002';
  end if;
  if _texto is null or char_length(btrim(_texto)) = 0 then
    raise exception 'Falta el texto del mensaje.' using errcode = '22023';
  end if;
  insert into public.reporte_mensaje (reporte_id, de, texto)
  values (_id, 'admin', btrim(_texto))
  returning id into _mensaje;
  update public.reporte set actualizado = now() where id = _id;
  return _mensaje;
end;
$$;

-- Solo un reporte nuevo pasa a en curso; los demás no se tocan. Devuelve si lo ha movido.
create or replace function public.marcar_reporte_en_curso(_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.reporte set estado = 'en_curso', actualizado = now()
  where id = _id and estado = 'nuevo';
  return found;
end;
$$;

-- Cierra el reporte. Lo pide solo Gonzalo con «Cerrar» en Control Center. No escribe al usuario.
create or replace function public.cerrar_reporte_admin(_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.reporte set estado = 'cerrado', actualizado = now() where id = _id;
  if not found then
    raise exception 'No existe ese reporte.' using errcode = 'P0002';
  end if;
end;
$$;

-- Guarda la huella de la clave de lectura de Control Center (la clave no se guarda).
create or replace function public.fijar_clave_control_center(_clave text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if _clave is null or char_length(_clave) < 32 then
    raise exception 'La clave de lectura tiene que tener al menos 32 caracteres.' using errcode = '22023';
  end if;
  insert into public.control_center_clave (id, huella, creado)
  values (1, encode(sha256(convert_to(_clave, 'UTF8')), 'hex'), now())
  on conflict (id) do update set huella = excluded.huella, creado = excluded.creado;
end;
$$;

revoke all on function public.publicar_respuesta_reporte(uuid, text, text) from public, anon, authenticated;
revoke all on function public.responder_reporte_admin(uuid, text) from public, anon, authenticated;
revoke all on function public.marcar_reporte_en_curso(uuid) from public, anon, authenticated;
revoke all on function public.cerrar_reporte_admin(uuid) from public, anon, authenticated;
revoke all on function public.fijar_clave_control_center(text) from public, anon, authenticated;
grant execute on function public.publicar_respuesta_reporte(uuid, text, text) to service_role;
grant execute on function public.responder_reporte_admin(uuid, text) to service_role;
grant execute on function public.marcar_reporte_en_curso(uuid) to service_role;
grant execute on function public.cerrar_reporte_admin(uuid) to service_role;
grant execute on function public.fijar_clave_control_center(text) to service_role;

-- ─────────────────────────────────────────────────────────────
-- Resumen para Control Center (solo lectura, con la clave de lectura)
-- ─────────────────────────────────────────────────────────────

create or replace function public.resumen_para_control_center(_clave text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _huella text;
begin
  select c.huella into _huella from public.control_center_clave c where c.id = 1;
  if _huella is null or _clave is null
     or encode(sha256(convert_to(_clave, 'UTF8')), 'hex') <> _huella then
    raise exception 'Clave de lectura no válida' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'clave', 'clave-de-la-app', -- MOLDE: al dar de alta la app, pon aquí su clave (p. ej. «prueba-del-molde»).
    'estado', coalesce((select l.estado from public.latido_app l where l.id = 1), 'encendida'),
    'latido', now(),
    'usuarios_3_dias', (
      select count(distinct e.user_id) from public.registro_entrada e
      where e.creado > now() - interval '72 hours'
    ),
    'usuarios', coalesce((
      select jsonb_agg(
        jsonb_build_object('nombre', null, 'correo', x.correo, 'ultima_entrada', x.ultima)
        order by x.ultima desc
      )
      from (
        select lower(u.email) as correo, max(e.creado) as ultima
        from public.registro_entrada e
        join auth.users u on u.id = e.user_id
        where e.creado > now() - interval '72 hours'
        group by e.user_id, u.email
      ) x
    ), '[]'::jsonb),
    'reportes_abiertos', (
      select count(*) from public.reporte r where r.estado in ('nuevo', 'en_curso')
    ),
    'reportes_total', (select count(*) from public.reporte),
    'reportes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'tipo', a.tipo,
          'texto', a.texto,
          'fecha', a.creado,
          'respondido', a.respuesta is not null,
          'nombre', null,
          'correo', a.correo,
          'estado', a.estado,
          'ultima_actividad', a.ultima_actividad,
          'ultimo_mensaje_es_del_usuario', coalesce(a.ultimo_de = 'autor', false),
          'mensajes', a.mensajes
        )
        order by a.ultima_actividad desc
      )
      from (
        select
          r.id, r.tipo, r.texto, r.creado, r.respuesta, r.estado,
          coalesce(r.correo, lower(u.email)) as correo,
          greatest(r.creado, coalesce(r.respondido_en, r.creado), coalesce(m.ultimo, r.creado))
            as ultima_actividad,
          m.ultimo_de,
          coalesce(m.mensajes, '[]'::jsonb) as mensajes
        from public.reporte r
        left join auth.users u on u.id = r.user_id
        left join lateral (
          select
            max(rm.creado) as ultimo,
            (array_agg(rm.de order by rm.creado desc, rm.id desc))[1] as ultimo_de,
            jsonb_agg(
              jsonb_build_object('de', rm.de, 'texto', rm.texto, 'fecha', rm.creado)
              order by rm.creado, rm.id
            ) as mensajes
          from public.reporte_mensaje rm
          where rm.reporte_id = r.id
        ) m on true
        order by ultima_actividad desc
        limit 20
      ) a
    ), '[]'::jsonb),
    'bots', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'nombre', b.bot,
          'ultima_actividad', b.ultima,
          'acciones_24h', b.acciones_24h
        )
        order by b.ultima desc
      )
      from (
        select
          ba.bot,
          max(ba.creado) as ultima,
          count(*) filter (where ba.creado > now() - interval '24 hours') as acciones_24h
        from public.bot_actividad ba
        group by ba.bot
      ) b
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.resumen_para_control_center(text) from public;
grant execute on function public.resumen_para_control_center(text) to anon, authenticated, service_role;

-- TRUNCATE se salta la RLS y la app nunca vacía tablas (como en 202611271005).
revoke truncate on table public.reporte, public.reporte_mensaje, public.registro_entrada,
  public.latido_app, public.bot_actividad, public.control_center_clave from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Tiempo real: el autor ve llegar la respuesta sin recargar (la escucha pasa por RLS).
-- ─────────────────────────────────────────────────────────────

do $$
declare
  _tabla text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach _tabla in array array['reporte', 'reporte_mensaje'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = _tabla
      ) then
        execute format('alter publication supabase_realtime add table public.%I', _tabla);
      end if;
    end loop;
  end if;
end
$$;
