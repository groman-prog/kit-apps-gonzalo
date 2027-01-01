---
name: base-de-datos
description: Receta para cambiar la base de datos de una app de Gonzalo (Lovable Cloud) con una migración aditiva, su deshacer, su copia previa y su prueba, y aplicarla tras fusionar. Úsala antes de escribir cualquier SQL.
---

# Cambiar la base de datos (receta común de las apps, GRL-929)

Sin el sí de Gonzalo solo vale **añadir** sin tocar lo que ya hay: tablas, columnas, funciones o índices nuevos, y una tabla nueva con sus permisos si no cambia lo que alguien ya podía ver o hacer. Borrar o cambiar datos, roles, permisos o dinero necesita su sí literal.

1. **Mira el esquema real** en `drizzle/migrations/`, si existe, y en `supabase/migrations/`. Nunca escribas en `drizzle/`.
2. **Migración** en `supabase/migrations/AAAAMMDDHHMMSS_<grl>_<qué>.sql`:
   - nombre de 14 cifras, como las demás; antes de subirla, trae `main` y mira los archivos de `supabase/migrations/` de las PR abiertas del repo: si otra usa la misma hora o redefine la misma función, cambia la tuya y dilo en la PR;
   - antes de escribir una tabla nueva, lee las pruebas comunes de `supabase/tests/` que recorren todas las tablas (`git grep -n -l "pg_class\|pg_tables\|information_schema.tables" supabase/tests/`) y dale desde el principio lo que exigen (por ejemplo `superadmin_leer` en Core o la política de cuentas bloqueadas en Terrats);
   - SQL que se puede repetir: `create … if not exists`, `drop policy if exists` + `create policy`, `create or replace function`;
   - cada tabla nueva con RLS forzada y sus políticas; si la app tiene la política restrictiva de cuentas bloqueadas, añádela también;
   - funciones `security definer` con `set search_path = public`.
3. **Deshacer** en `supabase/deshacer/` (mismo nombre). **Copia previa** de las definiciones que cambias en `supabase/copias-previas/`. Las filas se copian dentro de la base, en el esquema `copias`, nunca en el repo.
4. **Probar** en una base desechable con `scripts/probar-migraciones.sh`. En el CI lo hace «Migraciones y RLS», con las pruebas de `supabase/tests/`.
   - **Postgres ya está instalado en el entorno de Claude, pero parado.** No instales nada. Arranca uno aparte (tarda un segundo):
     ```bash
     B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=/tmp/pg-prueba; install -d -o postgres "$D"
     su postgres -c "$B/initdb -D $D/datos -A trust -U postgres && $B/pg_ctl -w -D $D/datos -o '-p 54329 -k $D -c listen_addresses=' -l $D/log start"
     export PGHOST=/tmp/pg-prueba PGPORT=54329 PGUSER=postgres
     ```
   - **Son dos pasadas:** `bash scripts/probar-migraciones.sh` (migraciones y pruebas) y otra con `--deshacer supabase/deshacer/<archivo>.sql`, que solo aplica las migraciones y el deshacer y se salta las pruebas.
   - **En las pruebas,** las variables de `psql` (`:nombre`) no funcionan dentro de `do $$ … $$`: escribe ahí el valor o léelo con `current_setting`.
   - Si en tu entorno no hay Postgres o no te deja arrancarlo, dilo en «## Prueba»: lo pasa el CI.
5. **Antes de escribir en una tabla, mira sus políticas:** sin política, un update cambia cero filas y no da error.
6. **Tipos:** `src/integrations/supabase/types.ts` lo genera Lovable. Si la tabla nueva aún no tiene tipos, tipa a mano en `src/lib` y dilo en la PR.
7. **Aplicar**, solo con la PR ya fusionada:
   - `query_database` con el SQL del archivo, tal cual;
   - verifica leyendo: que la tabla existe, que tiene RLS y que anon no lee;
   - mira si Lovable dejó su registro en `drizzle/` y cuéntalo en el informe;
   - nunca uses `query_database` para SQL suelto ni para probar.
