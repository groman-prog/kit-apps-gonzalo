-- Tarea programada propia de la copia diaria (GRL-832, 10 dic 2026). Plantilla común de kit-apps-gonzalo/copias:
-- cada app la copia en una migración suya y cambia URL_PUBLICADA por su dirección publicada. Repetible.
--
-- Por qué propia: la herramienta de tareas programadas de Lovable solo espera 5 segundos la respuesta. Esta tarea
-- espera hasta 4 minutos (ESPERA_TAREA_MS del kit), así que una llamada hace la copia entera (tarda menos de uno).
-- Llama cada 5 minutos de 01:00 a 04:55 UTC: es el reloj de los reintentos (5, 10, 20 y 40 minutos); cuando la
-- copia del día está hecha, las llamadas siguientes no hacen nada.
--
-- La clave: se crea aquí, al azar, dentro de la base, y vive solo en su caja fuerte (Vault). Nadie la ve ni la
-- copia: la tarea la lee al llamar y la ruta la comprueba con public.copia_token_valido (solo service_role), a
-- través de autenticarConToken del kit. Crear esta clave necesita el sí de Gonzalo (hoja «Qué necesita tu sí»).

do $$
begin
  -- Dos «if» separados: sin caja fuerte (base de pruebas) no se llega a mirar vault.secrets.
  if to_regnamespace('vault') is not null then
    if not exists (select 1 from vault.secrets where name = 'copia_diaria_token') then
      perform vault.create_secret(
        encode(extensions.gen_random_bytes(32), 'hex'),
        'copia_diaria_token',
        'GRL-832: clave de la tarea programada de la copia diaria. Solo la usa la base; nadie la ve.'
      );
    end if;
  end if;
end $$;

-- ¿La llamada trae la clave buena? Compara huellas (sha256), nunca devuelve la clave.
create or replace function public.copia_token_valido(p_token text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  if p_token is null or length(p_token) < 32 then
    return false;
  end if;
  select decrypted_secret into v from vault.decrypted_secrets where name = 'copia_diaria_token';
  return v is not null and extensions.digest(v, 'sha256') = extensions.digest(p_token, 'sha256');
end
$$;
revoke all on function public.copia_token_valido(text) from public, anon, authenticated;
grant execute on function public.copia_token_valido(text) to service_role;

-- Lanza la copia: una llamada a la ruta que espera hasta 4 minutos la respuesta. Solo la ejecuta la tarea.
create or replace function public.lanzar_copia_diaria()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text;
begin
  select decrypted_secret into v from vault.decrypted_secrets where name = 'copia_diaria_token';
  if v is null then
    raise exception 'Falta la clave copia_diaria_token en la caja fuerte';
  end if;
  return net.http_post(
    url := 'URL_PUBLICADA/api/public/copia-diaria',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v, 'Content-Type', 'application/json'),
    timeout_milliseconds := 240000
  );
end
$$;
revoke all on function public.lanzar_copia_diaria() from public, anon, authenticated, service_role;

do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('copia-diaria-propia', '*/5 1-4 * * *', 'select public.lanzar_copia_diaria()');
  end if;
end $$;
