-- Molde de apps (GRL-1013): ver qué hace y cuánto consume cada agente de IA desde Control Center. Una app la copia
-- con su propio nombre de archivo cuando tiene agentes (después de 20261212000109_agentes_exito.sql). Aditiva y
-- repetible: solo cambia la definición del resumen, que gana campos; no toca tablas ni filas.
-- Cada día de `dias` gana el tiempo medio y máximo de las ejecuciones (sin las paradas por tope, que no llegan a
-- llamar a la IA) y quién las lanzó (persona, tarea o prueba, de agente_ejecucion.origen). Solo cifras.
-- Deshacer: supabase/deshacer/20261213000110_agentes_consumo.sql (vuelve a la definición de GRL-1012).

-- Las cifras de cada agente para Control Center: lo de GRL-1012 y, por día, tiempo y origen de las ejecuciones.
create or replace function public.agentes_para_control_center()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with revision as (
    select distinct on (d.ejecucion_id)
           d.ejecucion_id, d.resultado,
           coalesce(d.aciertos, case when d.resultado = 'acierto' then 1 else 0 end) as items_acertados,
           coalesce(d.total, 1) as items_total,
           d.campos_corregidos
      from public.agente_decision d
     where d.resultado is not null and coalesce(d.etapa, 'revision') = 'revision'
     order by d.ejecucion_id, d.creado_en desc
  ),
  despues as (
    select distinct on (d.ejecucion_id) d.ejecucion_id, d.resultado
      from public.agente_decision d
     where d.resultado is not null and d.etapa = 'despues'
     order by d.ejecucion_id, d.creado_en desc
  ),
  casos as (
    select e.agente, e.creado_en, e.version, e.estado, e.error, e.tokens_entrada, e.tokens_salida, e.coste_micros,
           e.origen, e.duracion_ms,
           r.resultado, r.items_acertados, r.items_total, r.campos_corregidos,
           p.resultado as resultado_despues
      from public.agente_ejecucion e
      left join revision r on r.ejecucion_id = e.id
      left join despues p on p.ejecucion_id = e.id
     where e.creado_en >= now() - interval '90 days'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'clave', c.clave, 'tipo', c.tipo, 'nombre', c.nombre, 'que_hace', c.que_hace,
           'que_es_acierto', c.que_es_acierto,
           'activo', c.activo, 'modelo', c.modelo, 'version', c.version,
           'autonomia', c.autonomia, 'autonomias', to_jsonb(c.autonomias),
           'tope_gasto_dia_micros', c.tope_gasto_dia_micros, 'tope_tiempo_ms', c.tope_tiempo_ms,
           'actualizado_en', c.actualizado_en,
           'ultima_vez', u.creado_en, 'ultimo_estado', u.estado,
           'dias', coalesce(d.dias, '[]'::jsonb),
           'versiones', coalesce(v.versiones, '[]'::jsonb),
           'campos_corregidos', coalesce(k.campos, '[]'::jsonb),
           'comentarios_35_dias', coalesce(m.comentarios, 0))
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
               'tokens_entrada', x.tokens_entrada, 'tokens_salida', x.tokens_salida, 'coste_micros', x.coste_micros,
               'decisiones', x.decisiones, 'aciertos', x.aciertos, 'corregidas', x.corregidas,
               'rechazadas', x.rechazadas, 'items_acertados', x.items_acertados, 'items_total', x.items_total,
               'despues_bien', x.despues_bien, 'despues_total', x.despues_total,
               'duracion_media_ms', x.duracion_media_ms, 'duracion_max_ms', x.duracion_max_ms,
               'por_persona', x.por_persona, 'por_tarea', x.por_tarea, 'por_prueba', x.por_prueba)
             order by x.dia) as dias
        from (
          select (s.creado_en at time zone 'Europe/Madrid')::date as dia,
                 count(*) as ejecuciones,
                 count(*) filter (where s.estado in ('fallo', 'no_valida')
                                     or (s.estado is null and s.error is not null)) as fallos,
                 count(*) filter (where s.estado = 'parada') as paradas,
                 coalesce(sum(s.tokens_entrada), 0) as tokens_entrada,
                 coalesce(sum(s.tokens_salida), 0) as tokens_salida,
                 sum(s.coste_micros) as coste_micros,
                 count(s.resultado) as decisiones,
                 count(*) filter (where s.resultado = 'acierto') as aciertos,
                 count(*) filter (where s.resultado = 'corregida') as corregidas,
                 count(*) filter (where s.resultado = 'rechazada') as rechazadas,
                 coalesce(sum(s.items_acertados), 0) as items_acertados,
                 coalesce(sum(s.items_total), 0) as items_total,
                 count(*) filter (where s.resultado_despues = 'acierto') as despues_bien,
                 count(s.resultado_despues) as despues_total,
                 round(avg(s.duracion_ms) filter (where s.estado is distinct from 'parada'))::bigint
                   as duracion_media_ms,
                 max(s.duracion_ms) filter (where s.estado is distinct from 'parada') as duracion_max_ms,
                 count(*) filter (where s.origen = 'persona') as por_persona,
                 count(*) filter (where s.origen = 'tarea') as por_tarea,
                 count(*) filter (where s.origen = 'prueba') as por_prueba
            from casos s
           where s.agente = c.clave and s.creado_en >= now() - interval '35 days'
           group by 1) x) d on true
    left join lateral (
      select jsonb_agg(jsonb_build_object(
               'version', y.version, 'desde', y.desde, 'hasta', y.hasta,
               'ejecuciones', y.ejecuciones, 'fallos', y.fallos, 'coste_micros', y.coste_micros,
               'decisiones', y.decisiones, 'aciertos', y.aciertos, 'corregidas', y.corregidas,
               'rechazadas', y.rechazadas, 'items_acertados', y.items_acertados, 'items_total', y.items_total)
             order by y.version) as versiones
        from (
          select coalesce(s.version, 0) as version,
                 min(s.creado_en) as desde, max(s.creado_en) as hasta,
                 count(*) as ejecuciones,
                 count(*) filter (where s.estado in ('fallo', 'no_valida')
                                     or (s.estado is null and s.error is not null)) as fallos,
                 sum(s.coste_micros) as coste_micros,
                 count(s.resultado) as decisiones,
                 count(*) filter (where s.resultado = 'acierto') as aciertos,
                 count(*) filter (where s.resultado = 'corregida') as corregidas,
                 count(*) filter (where s.resultado = 'rechazada') as rechazadas,
                 coalesce(sum(s.items_acertados), 0) as items_acertados,
                 coalesce(sum(s.items_total), 0) as items_total
            from casos s
           where s.agente = c.clave
           group by 1) y) v on true
    left join lateral (
      select jsonb_agg(jsonb_build_object('campo', z.campo, 'veces', z.veces) order by z.veces desc, z.campo) as campos
        from (
          select f.campo, count(*) as veces
            from casos s, unnest(s.campos_corregidos) as f(campo)
           where s.agente = c.clave and s.creado_en >= now() - interval '35 days'
           group by f.campo
           order by count(*) desc, f.campo
           limit 10) z) k on true
    left join lateral (
      select count(*) as comentarios
        from public.agente_decision dd
        join public.agente_ejecucion ee on ee.id = dd.ejecucion_id
       where ee.agente = c.clave and dd.comentario is not null and btrim(dd.comentario) <> ''
         and dd.creado_en >= now() - interval '35 days') m on true;
$$;

revoke all on function public.agentes_para_control_center() from public, anon, authenticated;
grant execute on function public.agentes_para_control_center() to service_role;
