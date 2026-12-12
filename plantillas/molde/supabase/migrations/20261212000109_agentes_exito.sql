-- Molde de apps (GRL-1012): medir el éxito de cada agente de IA y recoger las opiniones de quien revisa lo que
-- propone. Una app la copia con su propio nombre de archivo cuando tiene agentes (después de
-- 20261209000106_agentes.sql). Aditiva y repetible: añade columnas sin tocar las filas que ya hay.
-- Síes de Gonzalo del 12 dic 2026: columnas nuevas para las ediciones y los comentarios; Control Center puede ver el
-- detalle de los casos (cambia la decisión 6 del 9 dic, «solo cifras»), sin datos de personas: el rastro de cada
-- agente los quita antes de guardar.
-- Deshacer: supabase/deshacer/20261212000109_agentes_exito.sql.

-- 1. Qué es un acierto para cada agente (lo siembra la migración de la app; Control Center lo enseña).
alter table public.agente_config
  add column if not exists que_es_acierto text not null default ''
    check (char_length(que_es_acierto) <= 500);

-- 2. Cómo salió cada propuesta.
--    resultado: «acierto» (se usó tal cual), «corregida» (se usó con cambios) o «rechazada» (no se usó).
--    etapa: «revision» (lo que decidió la persona al revisarla) o «despues» (lo que confirman más tarde los datos de
--    la app). Sin etapa cuenta como revisión.
--    aciertos y total: para una propuesta de varias filas (por ejemplo, 48 de 50 bien).
--    campos_corregidos: qué cambió la persona. comentario: su opinión, sin nombres de personas.
alter table public.agente_decision
  add column if not exists resultado text check (resultado is null or resultado in ('acierto', 'corregida', 'rechazada')),
  add column if not exists etapa text check (etapa is null or etapa in ('revision', 'despues')),
  add column if not exists aciertos integer check (aciertos is null or aciertos >= 0),
  add column if not exists total integer check (total is null or total >= 1),
  add column if not exists campos_corregidos text[]
    check (campos_corregidos is null or cardinality(campos_corregidos) <= 50),
  add column if not exists comentario text check (comentario is null or char_length(comentario) <= 2000);

alter table public.agente_decision drop constraint if exists agente_decision_aciertos_total;
alter table public.agente_decision add constraint agente_decision_aciertos_total
  check (aciertos is null or total is null or aciertos <= total);

comment on column public.agente_decision.resultado is
  'Cómo salió la propuesta: acierto (tal cual), corregida (con cambios) o rechazada. Null en las decisiones de antes de GRL-1012.';
comment on column public.agente_decision.comentario is
  'Opinión de quien revisó la propuesta, hasta 2.000 caracteres. Sin nombres de personas.';

-- 3. Las cifras de cada agente para Control Center: lo de antes (GRL-950) y, además, qué es un acierto, cómo
--    salieron las propuestas por día y por versión, qué campos se corrigen más y cuántos comentarios hay. Sin el
--    texto de los comentarios: el resumen también lo leen los bots. De cada ejecución cuenta su última decisión de
--    revisión con resultado; los aciertos por filas, si los hay (si no, la propuesta cuenta como una fila).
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
               'despues_bien', x.despues_bien, 'despues_total', x.despues_total)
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
                 count(s.resultado_despues) as despues_total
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

-- 4. Los casos de un agente, con su detalle, para la ficha de Control Center (y para el mejorador, que los lee desde
--    allí). Solo la llama el servidor, desde la puerta agentes-control-center. Lo que entra y sale es lo que guarda el
--    rastro del agente, que ya quita los datos de personas. Filtro: todas, aciertos, corregidas, rechazadas o
--    fallos. Como mucho 50 casos, los más recientes. Un agente que no existe devuelve null.
create or replace function public.agente_casos_para_control_center(_clave text, _filtro text, _limite integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limite integer := least(greatest(coalesce(_limite, 20), 1), 50);
  v_filtro text := coalesce(_filtro, 'todas');
  v_casos jsonb;
begin
  if not exists (select 1 from public.agente_config c where c.clave = _clave) then
    return null;
  end if;
  if v_filtro not in ('todas', 'aciertos', 'corregidas', 'rechazadas', 'fallos') then
    raise exception 'Filtro no válido.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(x.caso order by x.creado_en desc), '[]'::jsonb) into v_casos
    from (
      select e.creado_en, jsonb_build_object(
               'id', e.id, 'creado_en', e.creado_en, 'version', e.version, 'modelo', e.modelo,
               'origen', e.origen,
               'estado', coalesce(e.estado, case when e.error is null then 'ok' else 'fallo' end),
               'error', e.error, 'entrada', e.entrada, 'salida', e.salida,
               'coste_micros', e.coste_micros, 'duracion_ms', e.duracion_ms,
               'resultado', r.resultado,
               'decisiones', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'creado_en', d.creado_en, 'quien', d.quien, 'etapa', coalesce(d.etapa, 'revision'),
                          'resultado', d.resultado, 'aciertos', d.aciertos, 'total', d.total,
                          'campos_corregidos', to_jsonb(d.campos_corregidos), 'comentario', d.comentario,
                          'decision', d.decision)
                        order by d.creado_en)
                   from public.agente_decision d
                  where d.ejecucion_id = e.id), '[]'::jsonb)) as caso
        from public.agente_ejecucion e
        left join lateral (
          select d.resultado
            from public.agente_decision d
           where d.ejecucion_id = e.id and d.resultado is not null and coalesce(d.etapa, 'revision') = 'revision'
           order by d.creado_en desc
           limit 1) r on true
       where e.agente = _clave
         and (v_filtro = 'todas'
              or (v_filtro = 'aciertos' and r.resultado = 'acierto')
              or (v_filtro = 'corregidas' and r.resultado = 'corregida')
              or (v_filtro = 'rechazadas' and r.resultado = 'rechazada')
              or (v_filtro = 'fallos' and (e.estado in ('fallo', 'no_valida')
                                           or (e.estado is null and e.error is not null))))
       order by e.creado_en desc
       limit v_limite) x;
  return v_casos;
end
$$;

comment on function public.agente_casos_para_control_center(text, text, integer) is
  'Los últimos casos de un agente con su detalle, para Control Center (GRL-1012). Solo la llama el servidor.';

revoke all on function public.agente_casos_para_control_center(text, text, integer) from public, anon, authenticated;
grant execute on function public.agente_casos_para_control_center(text, text, integer) to service_role;
