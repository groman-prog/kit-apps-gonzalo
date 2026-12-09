-- Molde de apps (GRL-931): copia de la migración 202612061000 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- Deshacer de 202612061000_cerrar_reporte_control_center.sql (GRL-904).
-- Quita la función nueva. No toca datos: los reportes ya cerrados se quedan cerrados. Idempotente.
drop function if exists public.cerrar_reporte_control_center(uuid);
