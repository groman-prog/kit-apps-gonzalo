-- Molde de apps (GRL-931): copia de la migración 202612020900 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- GRL-773 · Puerta de escritura para responder reportes desde Control Center.
-- Aditiva: crea una función nueva. No cambia ni borra nada que ya exista
-- (ni `responder_reporte_admin` ni `publicar_respuesta_reporte`). Repetible.
-- Deshacer: supabase/deshacer/20261209000102_escribir_reporte_control_center.sql.
--
-- La llama solo la función de servidor `escribir-reporte-control-center` con la clave de servicio.
-- Escribe en el chat del reporte como `admin`, sin exigir respuesta oficial previa,
-- sin depender de la sesión y sin cambiar el `estado`. Un reporte cerrado no admite mensajes.

create or replace function public.escribir_mensaje_reporte_control_center(p_reporte_id uuid, p_texto text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  _estado text;
  _mensaje uuid;
begin
  select r.estado into _estado from public.reporte r where r.id = p_reporte_id;
  if not found then
    raise exception 'No existe ese reporte.' using errcode = 'P0002';
  end if;
  if _estado = 'cerrado' then
    raise exception 'Este reporte está cerrado y ya no se puede escribir en él.' using errcode = '55000';
  end if;
  if p_texto is null or char_length(btrim(p_texto)) = 0 then
    raise exception 'Falta el texto del mensaje.' using errcode = '22023';
  end if;

  insert into public.reporte_mensaje (reporte_id, de, texto)
  values (p_reporte_id, 'admin', btrim(p_texto))
  returning id into _mensaje;

  update public.reporte set actualizado = now() where id = p_reporte_id;
  return _mensaje;
end;
$$;

revoke all on function public.escribir_mensaje_reporte_control_center(uuid, text) from public, anon, authenticated;
grant execute on function public.escribir_mensaje_reporte_control_center(uuid, text) to service_role;
