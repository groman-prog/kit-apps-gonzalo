-- Molde de apps (GRL-1089): deshacer de 20261217000112_agentes_aprendizaje.sql. Repetible.
-- Los casos vuelven a la definición de 20261212000109_agentes_exito.sql (sin valor final ni quién corrigió).
-- La columna valor_final se quita solo si está vacía: si ya guarda correcciones, se queda (no se pierde nada).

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

do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'agente_decision' and column_name = 'valor_final') then
    if exists (select 1 from public.agente_decision where valor_final is not null) then
      raise notice 'agente_decision.valor_final ya guarda correcciones: se queda.';
    else
      alter table public.agente_decision drop constraint if exists agente_decision_valor_final;
      alter table public.agente_decision drop column valor_final;
    end if;
  end if;
end
$$;
