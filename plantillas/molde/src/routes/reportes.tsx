import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MessageSquareReply, Send } from "lucide-react";
import { useId, useState, type FormEvent } from "react";

import { MarcoApp } from "@/components/marco-app";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ETIQUETA_ESTADO_REPORTE,
  ETIQUETA_TIPO,
  LONGITUD_MAXIMA_TEXTO,
  formatoMomento as fechaCorta,
  hiloDeReporte,
  mensajeErrorReporte,
  tieneNovedad,
  ultimaActividad,
  validarMensaje,
  type EntradaHilo,
  type Reporte,
} from "kit-apps-gonzalo/reportes";

import { tituloPestana } from "@/lib/app";
import { useEscribirMensaje, useMisReportes } from "@/lib/reportes.consultas";
import { requerirSesion } from "@/lib/sesion";
import { cn } from "@/lib/utils";

interface BusquedaReportes {
  id?: string;
}

export const Route = createFileRoute("/reportes")({
  ssr: false,
  validateSearch: (datos: Record<string, unknown>): BusquedaReportes => {
    const id = datos["id"];
    return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? { id } : {};
  },
  beforeLoad: ({ location }) => requerirSesion(location.href),
  head: () => ({
    meta: [{ title: tituloPestana("Reportes") }, { name: "robots", content: "noindex" }],
  }),
  component: Reportes,
});

function Reportes() {
  const { usuario } = Route.useRouteContext();
  const { id } = Route.useSearch();
  const consulta = useMisReportes();
  const reportes = consulta.data ?? [];
  const elegido = id ? reportes.find((r) => r.id === id) : undefined;

  return (
    <MarcoApp usuario={usuario}>
      <h1 className="text-xl font-semibold text-foreground">Reportes</h1>

      {consulta.isPending ? (
        <p className="mt-6 text-sm text-muted-foreground" role="status">
          Cargando tus reportes…
        </p>
      ) : consulta.isError ? (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>
            No se han podido leer tus reportes. Recarga la página para volver a probar.
          </AlertDescription>
        </Alert>
      ) : reportes.length === 0 ? (
        <p className="mt-6 border bg-card p-4 text-sm text-muted-foreground">
          Aún no has enviado ningún reporte. Usa el botón «Reportar» del menú para contarnos un
          fallo o una mejora.
        </p>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          {/* En móvil, con un reporte abierto solo se ve su detalle. */}
          <div className={cn(elegido && "hidden md:block")}>
            <ListaReportes reportes={reportes} elegidoId={elegido?.id} />
          </div>
          {elegido ? (
            <DetalleReporte key={elegido.id} reporte={elegido} />
          ) : (
            <p className="hidden border bg-card p-4 text-sm text-muted-foreground md:block">
              Elige un reporte para ver su estado y la conversación.
            </p>
          )}
        </div>
      )}
    </MarcoApp>
  );
}

function EstadoReporteBadge({ reporte }: { reporte: Reporte }) {
  return (
    <Badge
      variant={reporte.estado === "resuelto" ? "default" : "outline"}
      className="shrink-0 font-normal"
    >
      {ETIQUETA_ESTADO_REPORTE[reporte.estado]}
    </Badge>
  );
}

/** Señal de que hay una respuesta nuestra sin contestar: icono y texto, no solo color. */
function AvisoRespuesta() {
  return (
    <Badge variant="default" className="shrink-0 gap-1 font-medium">
      <MessageSquareReply aria-hidden className="size-3" />
      Respuesta nueva
    </Badge>
  );
}

function ListaReportes({
  reportes,
  elegidoId,
}: {
  reportes: Reporte[];
  elegidoId: string | undefined;
}) {
  return (
    <ul className="border bg-card [&>li+li]:border-t" aria-label="Tus reportes">
      {reportes.map((r) => {
        const activo = r.id === elegidoId;
        const novedad = tieneNovedad(r);
        return (
          <li key={r.id}>
            <Link
              to="/reportes"
              search={{ id: r.id }}
              aria-current={activo ? "true" : undefined}
              className={cn(
                "block px-3 py-3 hover:bg-resalte-suave focus-visible:bg-resalte-suave",
                activo && "bg-resalte-suave ring-1 ring-foreground ring-inset",
              )}
            >
              <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {ETIQUETA_TIPO[r.tipo]}, {fechaCorta(ultimaActividad(r))}
                </span>
                <EstadoReporteBadge reporte={r} />
              </span>
              <span className="mt-1 line-clamp-2 block text-sm text-foreground">{r.texto}</span>
              {novedad ? (
                <span className="mt-2 flex items-center gap-2 text-xs font-medium text-foreground">
                  <AvisoRespuesta />
                  <span>Tienes una respuesta</span>
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function DetalleReporte({ reporte }: { reporte: Reporte }) {
  const navigate = useNavigate();
  const hilo = hiloDeReporte(reporte);

  return (
    <section aria-labelledby="titulo-detalle" className="min-w-0 border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <h2 id="titulo-detalle" className="text-base font-semibold text-foreground">
            {ETIQUETA_TIPO[reporte.tipo]} del {fechaCorta(reporte.creado)}
          </h2>
          {reporte.pantalla ? (
            <p className="truncate text-xs text-muted-foreground">Pantalla: {reporte.pantalla}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tieneNovedad(reporte) ? <AvisoRespuesta /> : null}
          <EstadoReporteBadge reporte={reporte} />
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 md:hidden"
            onClick={() => void navigate({ to: "/reportes", search: {} })}
          >
            <ArrowLeft aria-hidden />
            Cerrar
          </Button>
        </div>
      </div>

      <ol className="space-y-3 px-4 py-4" aria-label="Conversación">
        {hilo.map((entrada, i) => (
          <EntradaConversacion key={i} entrada={entrada} />
        ))}
      </ol>

      <EscribirMensaje reporte={reporte} />
    </section>
  );
}

function EntradaConversacion({ entrada }: { entrada: EntradaHilo }) {
  const deLaPersona =
    entrada.clase === "reporte" || (entrada.clase === "mensaje" && entrada.de === "autor");
  const quien =
    entrada.clase === "reporte"
      ? "Tu reporte"
      : entrada.clase === "respuesta"
        ? entrada.frase
        : deLaPersona
          ? "Tú"
          : "Soporte";
  return (
    <li className={cn("flex", deLaPersona ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[90%] border px-3 py-2 text-sm",
          deLaPersona ? "bg-background" : "bg-resalte-suave",
          entrada.clase === "respuesta" && "border-foreground",
        )}
      >
        <p className="text-xs text-muted-foreground">
          <span className={cn(entrada.clase === "respuesta" && "font-medium text-foreground")}>
            {quien}
          </span>
          {", "}
          {fechaCorta(entrada.fecha)}
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-foreground">{entrada.texto}</p>
      </div>
    </li>
  );
}

function EscribirMensaje({ reporte }: { reporte: Reporte }) {
  const escribir = useEscribirMensaje();
  const idCampo = useId();
  const idError = useId();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const fallo = validarMensaje(texto);
    setError(fallo);
    if (fallo) return;
    escribir.mutate(
      { reporteId: reporte.id, texto: texto.trim() },
      { onSuccess: () => setTexto("") },
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-2 border-t px-4 py-3" noValidate>
      <Label htmlFor={idCampo}>Escribir un mensaje</Label>
      {reporte.estado === "cerrado" ? (
        <p className="text-xs text-muted-foreground">
          Este reporte está cerrado. Si escribes, lo leeremos, pero no se vuelve a abrir.
        </p>
      ) : null}
      <Textarea
        id={idCampo}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={3}
        maxLength={LONGITUD_MAXIMA_TEXTO}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
      />
      {error ? (
        <p id={idError} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {escribir.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {mensajeErrorReporte(
              escribir.error,
              "No se ha podido enviar el mensaje. Vuelve a probar.",
            )}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={escribir.isPending}>
          <Send aria-hidden />
          {escribir.isPending ? "Enviando…" : "Enviar mensaje"}
        </Button>
      </div>
    </form>
  );
}
