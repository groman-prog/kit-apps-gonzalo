import { describe, expect, it } from "vitest";

import { tituloPestana, APP } from "@/lib/app";
import { ENLACES_ABAJO, ENLACES_ARRIBA, enlacesVisibles } from "@/lib/menu";

describe("menú del molde (GRL-931)", () => {
  it("Usuarios solo para Administración; Reportes para todos", () => {
    expect(enlacesVisibles(ENLACES_ABAJO, false).map((e) => e.to)).toEqual(["/reportes"]);
    expect(enlacesVisibles(ENLACES_ABAJO, true).map((e) => e.to)).toEqual([
      "/usuarios",
      "/reportes",
    ]);
  });

  it("arriba empieza por Inicio", () => {
    expect(ENLACES_ARRIBA[0]).toEqual({ to: "/", etiqueta: "Inicio" });
  });

  it("título de la pestaña con el nombre de la app", () => {
    expect(tituloPestana()).toBe(APP.nombre);
    expect(tituloPestana("Reportes")).toBe(`Reportes, ${APP.nombre}`);
  });
});
