-- Molde de apps (GRL-931): copia de la migración 202612061000 de CSE, igual en todas las apps. En una app nueva
-- se aplica tal cual al crearla; no hay datos previos, así que no lleva copia previa.
-- GRL-904 · Puerta de Control Center: cerrar un reporte sin texto.
-- Aditiva: crea una función nueva. No cambia ni borra nada que ya exista
-- (ni `cerrar_reporte_admin`, ni `escribir_mensaje_reporte_control_center`). Repetible.
-- Deshacer: supabase/deshacer/20261209000105_cerrar_reporte_control_center.sql.
--
-- La llama solo la función de servidor `escribir-reporte-control-center` con la clave de servicio,
-- cuando el cuerpo es `{ reporte_id, estado: "cerrado" }`. Pasa el reporte a `cerrado`.
-- No inserta mensajes ni avisos y no escribe nada al usuario.
-- No existe: P0002. Ya estaba cerrado: 55000 (no cambia nada).

create or replace function public.cerrar_reporte_control_center(p_reporte_id uuid)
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
  if _estado = 'cerrado' then
    raise exception 'Este reporte ya estaba cerrado.' using errcode = '55000';
  end if;

  update public.reporte set estado = 'cerrado', actualizado = now() where id = p_reporte_id;
end;
$$;

revoke all on function public.cerrar_reporte_control_center(uuid) from public, anon, authenticated;
grant execute on function public.cerrar_reporte_control_center(uuid) to service_role;
