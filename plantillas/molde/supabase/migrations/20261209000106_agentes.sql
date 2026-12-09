-- Molde de apps (GRL-950): agentes de IA, igual en todas las apps que tengan uno. Una app la copia con su propio
-- nombre de archivo cuando llega su primer agente («nada por si acaso»); en una app nueva se aplica tal cual.
-- Decisiones de Gonzalo del 9 dic 2026: los agentes trabajan en la app y Control Center los gobierna.
--  - agente_config: una fila por agente (interruptor, modelo, instrucciones, versión, autonomía, topes y precio).
--    La siembra la migración de la app; después solo la cambia Control Center.
--  - agente_ejecucion: cada llamada (entrada mínima, salida, modelo, versión, tokens, coste estimado, duración,
--    estado y origen).
--  - agente_decision: qué se hizo con la propuesta y quién (persona o agente).
-- Solo escribe el servidor (clave de servicio) y nadie borra. El resumen para Control Center manda «agentes» con
-- las cifras de 35 días, sin el contenido de las ejecuciones.
-- Sirve también para una app que ya tenga agente_ejecucion y agente_decision (las de Terrats, GRL-613): crea lo que
-- falta y añade columnas sin tocar las filas. Repetible.
-- Deshacer: supabase/deshacer/20261209000106_agentes.sql.

-- 1. Configuración de cada agente.
create table if not exists public.agente_config (
  clave text primary key check (clave ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(clave) <= 60),
  tipo text not null check (char_length(btrim(tipo)) between 1 and 60),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 120),
  que_hace text not null default '' check (char_length(que_hace) <= 500),
  -- Las autonomías que soporta el código del agente; Control Center solo elige entre estas.
  autonomias text[] not null
    check (cardinality(autonomias) >= 1 and autonomias <@ array['propone', 'actua']::text[]),
  activo boolean not null default true,
  modelo text not null check (char_length(btrim(modelo)) between 1 and 120),
  instrucciones text not null default '' check (char_length(instrucciones) <= 20000),
  version integer not null default 0 check (version >= 0),
  autonomia text not null check (autonomia in ('propone', 'actua') and autonomia = any (autonomias)),
  -- Importes en millonésimas de euro («micros»). Sin tope, null. El coste es estimado.
  tope_gasto_dia_micros bigint check (tope_gasto_dia_micros is null or tope_gasto_dia_micros >= 0),
  tope_tiempo_ms integer check (tope_tiempo_ms is null or tope_tiempo_ms between 1000 and 300000),
  precio_entrada_micros_millon bigint check (precio_entrada_micros_millon is null or precio_entrada_micros_millon >= 0),
  precio_salida_micros_millon bigint check (precio_salida_micros_millon is null or precio_salida_micros_millon >= 0),
  actualizado_en timestamptz not null default now()
);

comment on table public.agente_config is
  'Agentes de IA de la app (GRL-950): una fila por agente con lo que manda Control Center. Solo la escribe el servidor.';

-- 2. Rastro de cada ejecución.
create table if not exists public.agente_ejecucion (
  id uuid primary key default gen_random_uuid(),
  agente text not null,
  modelo text not null,
  entrada jsonb not null,
  salida jsonb,
  error text,
  tokens_entrada integer check (tokens_entrada is null or tokens_entrada >= 0),
  tokens_salida integer check (tokens_salida is null or tokens_salida >= 0),
  creado_por uuid references auth.users (id),
  creado_en timestamptz not null default now()
);

alter table public.agente_ejecucion
  add column if not exists tipo text,
  add column if not exists version integer check (version is null or version >= 0),
  add column if not exists origen text check (origen is null or origen in ('persona', 'tarea', 'prueba')),
  add column if not exists estado text check (estado is null or estado in ('ok', 'no_valida', 'fallo', 'parada')),
  add column if not exists coste_micros bigint check (coste_micros is null or coste_micros >= 0),
  add column if not exists duracion_ms integer check (duracion_ms is null or duracion_ms >= 0);

-- El agente es la clave de su fila de agente_config (antes, en Terrats, una lista cerrada con la tarea aparte).
alter table public.agente_ejecucion drop constraint if exists agente_ejecucion_agente_check;
alter table public.agente_ejecucion drop constraint if exists agente_ejecucion_agente_clave;
alter table public.agente_ejecucion add constraint agente_ejecucion_agente_clave
  check (agente ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(agente) <= 60);
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'agente_ejecucion' and column_name = 'tarea') then
    alter table public.agente_ejecucion alter column tarea drop not null;
  end if;
end
$$;
-- Lo escribe el servidor: una tarea programada no tiene persona.
alter table public.agente_ejecucion alter column creado_por drop not null;

create index if not exists agente_ejecucion_agente_fecha on public.agente_ejecucion (agente, creado_en desc);

comment on table public.agente_ejecucion is
  'Cada ejecución de un agente de IA: entrada mínima, salida, modelo, versión, tokens, coste estimado, duración y estado. Solo la escribe el servidor. No se edita ni se borra.';

-- 3. Qué se hizo con lo que propuso el agente.
create table if not exists public.agente_decision (
  id uuid primary key default gen_random_uuid(),
  ejecucion_id uuid not null references public.agente_ejecucion (id),
  decision jsonb not null,
  creado_por uuid references auth.users (id),
  creado_en timestamptz not null default now()
);

alter table public.agente_decision
  add column if not exists quien text check (quien is null or quien in ('persona', 'agente'));
alter table public.agente_decision alter column creado_por drop not null;

create index if not exists agente_decision_ejecucion on public.agente_decision (ejecucion_id, creado_en desc);

comment on table public.agente_decision is
  'Qué se hizo con la propuesta de un agente de IA y quién (persona o agente). Solo la escribe el servidor. No se edita ni se borra.';

-- 4. Permisos: solo el servidor escribe; nadie edita el rastro ni borra. Quien ha entrado conserva el permiso de
--    lectura del rastro, pero sin política no ve nada (una app puede abrirlo, como Terrats a administración).
alter table public.agente_config enable row level security;
alter table public.agente_ejecucion enable row level security;
alter table public.agente_decision enable row level security;

revoke all on table public.agente_config from public, anon, authenticated;
revoke all on table public.agente_ejecucion from public, anon;
revoke all on table public.agente_decision from public, anon;
revoke insert, update, delete, truncate on table public.agente_ejecucion from authenticated;
revoke insert, update, delete, truncate on table public.agente_decision from authenticated;
drop policy if exists "Agentes: alta solo administración" on public.agente_ejecucion;
drop policy if exists "Decisiones de agentes: alta solo administración" on public.agente_decision;

revoke all on table public.agente_config from service_role;
revoke all on table public.agente_ejecucion from service_role;
revoke all on table public.agente_decision from service_role;
grant select, insert, update on table public.agente_config to service_role;
grant select, insert on table public.agente_ejecucion to service_role;
grant select, insert on table public.agente_decision to service_role;

-- 5. Lo gastado hoy (hora de Madrid) por un agente, para su tope. Coste estimado, en micros.
create or replace function public.agente_gasto_hoy(_clave text)
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(e.coste_micros), 0)::bigint
    from public.agente_ejecucion e
   where e.agente = _clave
     and e.creado_en >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid');
$$;

-- 6. Los agentes para el resumen de Control Center: su configuración (sin las instrucciones ni los precios), la
--    última ejecución y las cifras por día de los últimos 35 días. Nada del contenido de las ejecuciones.
create or replace function public.agentes_para_control_center()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'clave', c.clave, 'tipo', c.tipo, 'nombre', c.nombre, 'que_hace', c.que_hace,
           'activo', c.activo, 'modelo', c.modelo, 'version', c.version,
           'autonomia', c.autonomia, 'autonomias', to_jsonb(c.autonomias),
           'tope_gasto_dia_micros', c.tope_gasto_dia_micros, 'tope_tiempo_ms', c.tope_tiempo_ms,
           'actualizado_en', c.actualizado_en,
           'ultima_vez', u.creado_en, 'ultimo_estado', u.estado,
           'dias', coalesce(d.dias, '[]'::jsonb))
         order by c.clave), '[]'::jsonb)
    from public.agente_config c
    left join lateral (
      select e.creado_en, coalesce(e.estado, case when e.error is null then 'ok' else 'fallo' end) as estado
        from public.agente_ejecucion e
       where e.agente = c.clave
       order by e.creado_en desc
       limit 1) u on true
    left join lateral (
      select jsonb_agg(jsonb_build_object(
               'dia', x.dia, 'ejecuciones', x.ejecuciones, 'fallos', x.fallos, 'paradas', x.paradas,
               'tokens_entrada', x.tokens_entrada, 'tokens_salida', x.tokens_salida, 'coste_micros', x.coste_micros)
             order by x.dia) as dias
        from (
          select (e.creado_en at time zone 'Europe/Madrid')::date as dia,
                 count(*) as ejecuciones,
                 count(*) filter (where e.estado in ('fallo', 'no_valida')
                                     or (e.estado is null and e.error is not null)) as fallos,
                 count(*) filter (where e.estado = 'parada') as paradas,
                 coalesce(sum(e.tokens_entrada), 0) as tokens_entrada,
                 coalesce(sum(e.tokens_salida), 0) as tokens_salida,
                 sum(e.coste_micros) as coste_micros
            from public.agente_ejecucion e
           where e.agente = c.clave and e.creado_en >= now() - interval '35 days'
           group by 1) x) d on true;
$$;

revoke all on function public.agente_gasto_hoy(text) from public, anon, authenticated;
revoke all on function public.agentes_para_control_center() from public, anon, authenticated;
grant execute on function public.agente_gasto_hoy(text) to service_role;
grant execute on function public.agentes_para_control_center() to service_role;

-- 7. El resumen añade el campo «agentes». Se parte de la definición que hay en la base (no de una copia) y solo se
--    inserta una línea delante de «'bots',». Permisos y dueño no cambian (create or replace los conserva).
do $$
declare
  v_def text;
  v_marca constant text := '''bots'', coalesce((';
begin
  if to_regprocedure('public.resumen_para_control_center(text)') is null then
    raise notice 'Esta base no tiene resumen para Control Center: nada que cambiar.';
    return;
  end if;
  v_def := pg_get_functiondef('public.resumen_para_control_center(text)'::regprocedure);
  if v_def like '%agentes_para_control_center%' then
    raise notice 'El resumen ya manda los agentes: nada que cambiar.';
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_marca, ''))) / length(v_marca) <> 1 then
    raise exception 'El resumen no tiene la forma esperada: no se cambia nada.';
  end if;
  execute replace(v_def, v_marca, '''agentes'', public.agentes_para_control_center(),' || chr(10) || '    ' || v_marca);
end
$$;
