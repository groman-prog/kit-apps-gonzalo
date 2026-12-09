import { createFileRoute } from "@tanstack/react-router";

import { MarcoApp } from "@/components/marco-app";
import { APP, tituloPestana } from "@/lib/app";
import { requerirSesion } from "@/lib/sesion";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: ({ location }) => requerirSesion(location.href),
  head: () => ({ meta: [{ title: tituloPestana() }] }),
  component: Inicio,
});

/** Inicio del molde (GRL-931): al construir la app, aquí van sus pantallas de trabajo. */
function Inicio() {
  const { usuario } = Route.useRouteContext();
  return (
    <MarcoApp usuario={usuario}>
      <h1 className="text-xl font-semibold text-foreground">{APP.nombre}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Aún no hay pantallas de trabajo. Si algo falla o echas algo en falta, usa «Reportar» en el
        menú.
      </p>
    </MarcoApp>
  );
}
