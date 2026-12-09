-- Prueba de quién puede entrar (molde, GRL-931), en base desechable y con datos inventados.
-- Sale de la de CSE (GRL-813): sin invitación, sin alta o con el acceso quitado, fuera; al devolverlo, dentro.
set client_min_messages = warning;

insert into auth.users (id, email, invited_at, raw_user_meta_data, banned_until) values
  ('00000000-0000-0000-0931-0000000000a1', 'activa@ejemplo.invalid', now(), '{"alta_completada": true}', null),
  ('00000000-0000-0000-0931-0000000000a2', 'sin-acceso@ejemplo.invalid', now(), '{"alta_completada": true}', now() + interval '100 years'),
  ('00000000-0000-0000-0931-0000000000a3', 'bloqueo-pasado@ejemplo.invalid', now(), '{"alta_completada": true}', now() - interval '1 day'),
  ('00000000-0000-0000-0931-0000000000a4', 'sin-invitacion@ejemplo.invalid', null, '{"alta_completada": true}', null),
  ('00000000-0000-0000-0931-0000000000a5', 'invitada@ejemplo.invalid', now(), '{}', null);

set role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0931-0000000000a1","role":"authenticated"}', false);
do $$ begin
  if not public.tiene_acceso_app() then raise exception 'FALLO: quien tiene acceso se queda fuera'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0931-0000000000a2","role":"authenticated"}', false);
do $$ begin
  if public.tiene_acceso_app() then raise exception 'FALLO: a quien se le ha quitado el acceso le sigue valiendo'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0931-0000000000a3","role":"authenticated"}', false);
do $$ begin
  if not public.tiene_acceso_app() then raise exception 'FALLO: un bloqueo ya pasado deja fuera'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0931-0000000000a4","role":"authenticated"}', false);
do $$ begin
  if public.tiene_acceso_app() then raise exception 'FALLO: una cuenta creada sin invitación entra'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0931-0000000000a5","role":"authenticated"}', false);
do $$ begin
  if public.tiene_acceso_app() then raise exception 'FALLO: quien no ha elegido contraseña entra'; end if;
end $$;

-- Devolver el acceso: se levanta el bloqueo y vuelve a entrar.
reset role;
update auth.users set banned_until = null where id = '00000000-0000-0000-0931-0000000000a2';
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0931-0000000000a2","role":"authenticated"}', false);
do $$ begin
  if not public.tiene_acceso_app() then raise exception 'FALLO: al devolver el acceso no vuelve a entrar'; end if;
end $$;

-- Sin sesión (anon) no se puede ni llamar.
reset role;
set role anon;
do $$ begin
  perform public.tiene_acceso_app();
  raise exception 'FALLO: anon puede llamar a tiene_acceso_app';
exception when insufficient_privilege then null;
end $$;
reset role;
