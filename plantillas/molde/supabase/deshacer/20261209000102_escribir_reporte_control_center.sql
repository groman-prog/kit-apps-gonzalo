-- Molde de apps (GRL-931): copia de la migración 202612020900 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- Deshacer de 202612020900_escribir_reporte_control_center.sql (GRL-773).
-- Quita la función nueva. No toca datos: los mensajes ya escritos se conservan. Idempotente.
drop function if exists public.escribir_mensaje_reporte_control_center(uuid, text);
