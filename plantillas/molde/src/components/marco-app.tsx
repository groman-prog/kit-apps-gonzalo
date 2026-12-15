import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { LogOut, Menu, MessagesSquare, UsersRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  AvisoRespuestaReporte,
  contarNovedades,
  pendientesDeReportes,
  textoNovedadesMenu,
} from "kit-apps-gonzalo/reportes";

import { BotonReportar, CajonReportar } from "@/components/reportar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { APP } from "@/lib/app";
import { ENLACES_ABAJO, ENLACES_ARRIBA, enlacesVisibles } from "@/lib/menu";
import { apuntarEntrada, leerMisReportes, useMisReportes } from "@/lib/reportes.consultas";
import type { UsuarioSesion } from "@/lib/sesion";

/*
 * Marco de las pantallas privadas (molde, GRL-931; sale del de CSE): menú a la izquierda en escritorio y
 * en un cajón en el móvil; abajo, «Usuarios» y «Reportes» (NA1), el botón «Reportar», quién ha entrado y salir.
 */

const claseActivo = "bg-muted font-medium text-foreground ring-1 ring-foreground";
const claseInactivo = "text-muted-foreground hover:text-foreground hover:underline";

const ICONOS: Record<string, typeof UsersRound> = {
  "/usuarios": UsersRound,
  "/reportes": MessagesSquare,
};

function Marca() {
  return (
    <Link to="/" className="flex items-center gap-2 font-semibold text-foreground">
      {APP.nombre}
    </Link>
  );
}

function MenuArriba({
  alElegir,
  esAdministracion,
}: {
  alElegir?: () => void;
  esAdministracion: boolean;
}) {
  return (
    <nav aria-label="Menú principal" className="flex flex-col gap-0.5 text-sm">
      {enlacesVisibles(ENLACES_ARRIBA, esAdministracion).map((enlace) => (
        <Link
          key={enlace.to}
          to={enlace.to}
          onClick={alElegir}
          activeOptions={{ exact: enlace.to === "/" }}
          className="block px-2 py-1"
          inactiveProps={{ className: claseInactivo }}
          activeProps={{ className: claseActivo }}
        >
          {enlace.etiqueta}
        </Link>
      ))}
    </nav>
  );
}

function MenuAbajo({
  alElegir,
  esAdministracion,
}: {
  alElegir?: () => void;
  esAdministracion: boolean;
}) {
  const reportes = useMisReportes();
  const novedades = contarNovedades(reportes.data ?? []);
  return (
    <nav
      aria-label={esAdministracion ? "Usuarios y reportes" : "Reportes"}
      className="space-y-0.5 border-t pt-4 text-sm"
    >
      {enlacesVisibles(ENLACES_ABAJO, esAdministracion).map(({ to, etiqueta }) => {
        const Icono = ICONOS[to];
        return (
          <Link
            key={to}
            to={to}
            onClick={alElegir}
            activeOptions={{ includeSearch: false }}
            className="flex items-center gap-2 px-2 py-1"
            inactiveProps={{ className: claseInactivo }}
            activeProps={{ className: claseActivo }}
          >
            {Icono ? <Icono aria-hidden className="size-4 shrink-0" /> : null}
            {etiqueta}
            {to === "/reportes" && novedades > 0 ? (
              <span className="ml-auto min-w-5 bg-foreground px-1.5 text-center text-xs font-medium tabular-nums text-background">
                <span aria-hidden>{novedades}</span>
                <span className="sr-only">{textoNovedadesMenu(novedades)}</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function MarcoApp({
  usuario,
  children,
  amplio = false,
}: {
  usuario: UsuarioSesion;
  children: ReactNode;
  /** Más ancho para pantallas con tablas grandes. */
  amplio?: boolean;
}) {
  const ancho = amplio ? "max-w-7xl" : "max-w-5xl";
  const navigate = useNavigate();
  const ruta = useRouterState({ select: (s) => s.location.pathname });
  const [saliendo, setSaliendo] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [reportarAbierto, setReportarAbierto] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") void navigate({ to: "/login" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  // Apunta la entrada para el recuento de Control Center (una vez por carga).
  useEffect(() => {
    apuntarEntrada();
  }, []);

  function abrirReportar() {
    setMenuAbierto(false);
    setReportarAbierto(true);
  }

  async function cerrarSesion() {
    setSaliendo(true);
    await supabase.auth.signOut();
    await navigate({ to: "/login" });
  }

  const pie = (
    <div className="space-y-2 border-t pt-4">
      <div className="px-2">
        <BotonReportar alPulsar={abrirReportar} />
      </div>
      <p className="truncate px-2 text-xs text-muted-foreground" title={usuario.correo}>
        {usuario.correo}
      </p>
      <Button variant="ghost" size="sm" onClick={cerrarSesion} disabled={saliendo}>
        <LogOut aria-hidden />
        Cerrar sesión
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen md:flex">
      {/* Escritorio: menú fijo a la izquierda. */}
      <aside className="hidden w-64 shrink-0 border-r md:block">
        <div className="sticky top-0 flex h-screen flex-col gap-6 overflow-y-auto px-3 py-4">
          <div className="px-2">
            <Marca />
          </div>
          <div className="flex-1">
            <MenuArriba esAdministracion={usuario.esAdministracion} />
          </div>
          <MenuAbajo esAdministracion={usuario.esAdministracion} />
          {pie}
        </div>
      </aside>

      {/* Móvil: barra arriba con un botón que abre el mismo menú. */}
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3 md:hidden">
        <Marca />
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMenuAbierto(true)}
          aria-label="Abrir menú"
        >
          <Menu aria-hidden />
          Menú
        </Button>
      </header>
      <Sheet open={menuAbierto} onOpenChange={setMenuAbierto}>
        <SheetContent side="left" className="flex flex-col gap-6 overflow-y-auto">
          <SheetTitle className="sr-only">Menú</SheetTitle>
          <Marca />
          <div className="flex-1">
            <MenuArriba
              alElegir={() => setMenuAbierto(false)}
              esAdministracion={usuario.esAdministracion}
            />
          </div>
          <MenuAbajo
            alElegir={() => setMenuAbierto(false)}
            esAdministracion={usuario.esAdministracion}
          />
          {pie}
        </SheetContent>
      </Sheet>
      <CajonReportar abierto={reportarAbierto} alCambiar={setReportarAbierto} />

      <main className={`mx-auto w-full min-w-0 ${ancho} px-4 py-6 md:px-8`}>
        {/* GRL-1051: franja con las respuestas sin leer a los reportes propios (la campanita no cambia). */}
        <AvisoRespuestaReporte
          ruta={ruta}
          className="mb-6"
          recordarAlVer
          leerPendientes={() => leerMisReportes().then(pendientesDeReportes)}
          enlace={({ franja, className, onClick, children: texto }) => (
            <Link
              to="/reportes"
              search={franja.reporteId ? { id: franja.reporteId } : {}}
              className={className}
              onClick={onClick}
            >
              {texto}
            </Link>
          )}
        />
        {children}
      </main>
    </div>
  );
}
