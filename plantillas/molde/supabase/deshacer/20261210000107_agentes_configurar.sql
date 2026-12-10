-- Molde de apps (GRL-955): deshacer de 20261210000107_agentes_configurar.sql. Repetible. No toca filas: los
-- ajustes que ya mandó Control Center se quedan en agente_config.
drop function if exists public.agente_configurar_desde_control_center(text, integer, boolean, text, text, text, bigint, integer, bigint, bigint);
comment on column public.agente_config.tope_gasto_dia_micros is null;
comment on column public.agente_config.precio_entrada_micros_millon is null;
comment on column public.agente_config.precio_salida_micros_millon is null;
