/*
 * El menú de la app (molde, GRL-931). Solo lógica pura: el marco (`components/marco-app.tsx`) lo pinta.
 * Arriba van las pantallas de trabajo de la app; abajo, «Usuarios» (solo Administración) y «Reportes»,
 * justo encima de la sesión (regla NA1 de docs/guia.md).
 */
export interface EnlaceMenu {
  to: string;
  etiqueta: string;
  /** Solo lo ve Administración. Es solo la interfaz: el servidor lo vuelve a comprobar. */
  soloAdministracion?: boolean;
}

/** Pantallas de trabajo. Al construir la app, se añaden aquí en el orden en que se usan. */
export const ENLACES_ARRIBA: readonly EnlaceMenu[] = [{ to: "/", etiqueta: "Inicio" }];

export const ENLACES_ABAJO: readonly EnlaceMenu[] = [
  { to: "/usuarios", etiqueta: "Usuarios", soloAdministracion: true },
  { to: "/reportes", etiqueta: "Reportes" },
];

/** Los enlaces que ve cada persona. */
export function enlacesVisibles(
  enlaces: readonly EnlaceMenu[],
  esAdministracion: boolean,
): EnlaceMenu[] {
  return enlaces.filter((e) => esAdministracion || !e.soloAdministracion);
}
