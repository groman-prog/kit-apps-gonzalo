-- Molde de apps (GRL-955): Control Center configura los agentes de IA de la app. Una app la copia con su propio
-- nombre de archivo cuando tiene agentes (después de 20261209000106_agentes.sql). Repetible.
-- Sí de Gonzalo del 10 dic 2026: la clave de escritura de Control Center sirve también para esto, en la función
-- agentes-control-center. Solo cambia agentes que ya existen; nunca crea ni borra.
-- Deshacer: supabase/deshacer/20261210000107_agentes_configurar.sql.

-- 1. Unidad de los importes: créditos de Lovable (Gonzalo, 10 dic 2026).
comment on column public.agente_config.tope_gasto_dia_micros is
  'Tope de gasto al día, en millonésimas de crédito de Lovable. Sin tope, null.';
comment on column public.agente_config.precio_entrada_micros_millon is
  'Precio por millón de tokens de entrada, en millonésimas de crédito de Lovable. Sin precio, null.';
comment on column public.agente_config.precio_salida_micros_millon is
  'Precio por millón de tokens de salida, en millonésimas de crédito de Lovable. Sin precio, null.';

-- 2. Guardar la foto completa de los ajustes que manda Control Center.
--    P0002: no existe el agente. 55000: la versión es anterior a la que tiene la app (la misma se acepta: es un
--    reenvío). 22023: el código del agente no admite esa autonomía. Los checks de la tabla dan 23514.
create or replace function public.agente_configurar_desde_control_center(
  p_clave text,
  p_version integer,
  p_activo boolean,
  p_modelo text,
  p_instrucciones text,
  p_autonomia text,
  p_tope_gasto_dia_micros bigint,
  p_tope_tiempo_ms integer,
  p_precio_entrada_micros_millon bigint,
  p_precio_salida_micros_millon bigint
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_autonomias text[];
begin
  select c.version, c.autonomias into v_version, v_autonomias
    from public.agente_config c
   where c.clave = p_clave
     for update;
  if not found then
    raise exception 'No existe ese agente.' using errcode = 'P0002';
  end if;
  if p_version is null or p_version < v_version then
    raise exception 'La app ya tiene una versión más nueva.' using errcode = '55000';
  end if;
  if p_autonomia is null or not (p_autonomia = any (v_autonomias)) then
    raise exception 'Este agente no admite esa autonomía.' using errcode = '22023';
  end if;

  update public.agente_config
     set activo = p_activo,
         modelo = btrim(p_modelo),
         instrucciones = coalesce(p_instrucciones, ''),
         version = p_version,
         autonomia = p_autonomia,
         tope_gasto_dia_micros = p_tope_gasto_dia_micros,
         tope_tiempo_ms = p_tope_tiempo_ms,
         precio_entrada_micros_millon = p_precio_entrada_micros_millon,
         precio_salida_micros_millon = p_precio_salida_micros_millon,
         actualizado_en = now()
   where clave = p_clave;
  return p_version;
end
$$;

comment on function public.agente_configurar_desde_control_center(text, integer, boolean, text, text, text, bigint, integer, bigint, bigint) is
  'Control Center guarda los ajustes de un agente que ya existe (GRL-955). Solo la llama el servidor.';

revoke all on function public.agente_configurar_desde_control_center(text, integer, boolean, text, text, text, bigint, integer, bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.agente_configurar_desde_control_center(text, integer, boolean, text, text, text, bigint, integer, bigint, bigint)
  to service_role;
