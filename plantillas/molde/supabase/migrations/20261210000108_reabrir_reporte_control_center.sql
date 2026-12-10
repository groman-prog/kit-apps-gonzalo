-- GRL-971: la puerta de Control Center puede reabrir un reporte cerrado, sin texto.
-- Aditiva: crea una función nueva. No cambia ni borra nada que ya exista (ni
-- cerrar_reporte_control_center, ni escribir_mensaje_reporte_control_center). Repetible.
-- Deshacer: supabase/deshacer/20261210000108_reabrir_reporte_control_center.sql.
--
-- La llama solo la función de servidor `escribir-reporte-control-center` con la clave de servicio,
-- cuando el cuerpo es `{ reporte_id, accion: "reabrir" }`. Pasa un reporte `cerrado` a `en_curso`,
-- donde el usuario puede volver a escribir. Solo lo pide Gonzalo al reabrir un asunto en Control
-- Center: una contestación del usuario sigue sin reabrir un reporte cerrado.
-- No inserta mensajes ni avisos y no escribe nada al usuario.
-- No existe: P0002. No estaba cerrado: 55000 (no cambia nada).

create or replace function public.reabrir_reporte_control_center(p_reporte_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  _estado text;
begin
  select r.estado into _estado from public.reporte r where r.id = p_reporte_id for update;
  if not found then
    raise exception 'No existe ese reporte.' using errcode = 'P0002';
  end if;
  if _estado is distinct from 'cerrado' then
    raise exception 'Este reporte no está cerrado.' using errcode = '55000';
  end if;

  update public.reporte set estado = 'en_curso', actualizado = now() where id = p_reporte_id;
end;
$$;

revoke all on function public.reabrir_reporte_control_center(uuid) from public, anon, authenticated;
grant execute on function public.reabrir_reporte_control_center(uuid) to service_role;
