-- Deshacer de 20261210000108_reabrir_reporte_control_center.sql (GRL-971).
-- Quita la función nueva. No toca datos: los reportes ya reabiertos se quedan en en_curso. Idempotente.
drop function if exists public.reabrir_reporte_control_center(uuid);
