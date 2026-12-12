-- Molde de apps (GRL-1012): deshacer de 20261212000109_agentes_exito.sql. Repetible.
-- OJO: quita las columnas nuevas y, con ellas, los resultados y los comentarios que se hayan guardado. Antes, copia
-- las filas en el esquema copias de la base (nunca en el repo).

-- 1. El resumen vuelve a las cifras de GRL-950 (misma definición que 20261209000106_agentes.sql).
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

revoke all on function public.agentes_para_control_center() from public, anon, authenticated;
grant execute on function public.agentes_para_control_center() to service_role;

-- 2. Fuera los casos para Control Center y las columnas nuevas.
drop function if exists public.agente_casos_para_control_center(text, text, integer);
alter table public.agente_decision drop constraint if exists agente_decision_aciertos_total;
alter table public.agente_decision
  drop column if exists comentario,
  drop column if exists campos_corregidos,
  drop column if exists total,
  drop column if exists aciertos,
  drop column if exists etapa,
  drop column if exists resultado;
alter table public.agente_config drop column if exists que_es_acierto;
