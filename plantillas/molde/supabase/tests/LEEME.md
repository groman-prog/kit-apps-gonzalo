# Pruebas de la base

`stub-supabase.sql` es una capa falsa mínima de Supabase para pruebas en una base desechable. Cada `rls_*.sql` que se añada aquí lo ejecuta `scripts/probar-migraciones.sh` después de las migraciones y de la semilla (`supabase/seed/*.sql`, datos inventados); una comprobación que falla lanza «FALLO: …». Una prueba desfasada se lista en `pendientes.txt` y el CI se la salta con aviso. Hoy CSE no tiene pruebas `rls_*.sql` ni semilla: la primera migración con RLS nueva debe traer la suya.
