-- Molde de apps (GRL-931). Deshacer de 20261209000100_acceso.sql. Repetible.
-- Solo funciona si antes se han deshecho las demás migraciones del molde (dependen de esta función) y la app
-- no tiene políticas propias que la usen; si las tiene, Postgres no deja quitarla y no se rompe nada.
drop function if exists public.tiene_acceso_app();
