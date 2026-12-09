import { Link, useRouterState } from "@tanstack/react-router";
import { CircleCheck, MessageSquareWarning } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  LONGITUD_MAXIMA_TEXTO,
  avisoPrivacidad,
  mensajeErrorReporte,
  navegadorRecortado,
  pantallaDeRuta,
  validarTextoReporte,
  type TipoReporte,
} from "kit-apps-gonzalo/reportes";

import { APP } from "@/lib/app";
import { useCrearReporte } from "@/lib/reportes.consultas";

/** Botón «Reportar» del pie del menú. Abre el cajón con el formulario. */
export function BotonReportar({ alPulsar }: { alPulsar: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="min-h-11 w-full justify-start md:min-h-8"
      onClick={alPulsar}
    >
      <MessageSquareWarning aria-hidden />
      Reportar
    </Button>
  );
}

const PREGUNTA: Record<TipoReporte, string> = {
  fallo: "¿Qué ha pasado?",
  mejora: "¿Qué mejorarías?",
};

const PISTA: Record<TipoReporte, string> = {
  fallo: "Qué hacías, qué esperabas y qué ha salido.",
  mejora: "Qué te gustaría poder hacer y para qué.",
};

/**
 * Cajón para reportar un fallo o proponer una mejora desde cualquier pantalla.
 * Guarda la pantalla (solo la ruta) y el navegador para que podamos verlo igual.
 * Viene del molde (GRL-931); la lógica está en el kit (`kit-apps-gonzalo/reportes`).
 */
export function CajonReportar({
  abierto,
  alCambiar,
}: {
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
}) {
  const ruta = useRouterState({ select: (s) => s.location.pathname });
  const crear = useCrearReporte();
  const idTexto = useId();
  const idError = useId();

  const [tipo, setTipo] = useState<TipoReporte>("fallo");
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  // Cada vez que se abre, empieza limpio.
  useEffect(() => {
    if (abierto) {
      setTipo("fallo");
      setTexto("");
      setError(null);
      setEnviado(false);
      crear.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir
  }, [abierto]);

  const pantalla = pantallaDeRuta(ruta);

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const fallo = validarTextoReporte(texto);
    setError(fallo);
    if (fallo) return;
    crear.mutate(
      {
        tipo,
        texto: texto.trim(),
        pantalla,
        navegador: navegadorRecortado(
          typeof navigator === "undefined" ? null : navigator.userAgent,
        ),
      },
      { onSuccess: () => setEnviado(true) },
    );
  }

  return (
    <Sheet open={abierto} onOpenChange={alCambiar}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b p-4 pr-12 text-left">
          <SheetTitle>Reportar</SheetTitle>
          <SheetDescription>
            Cuéntanos un fallo o una mejora. Te contestamos en «Reportes».
          </SheetDescription>
        </SheetHeader>

        {enviado ? (
          <div className="flex flex-1 flex-col gap-4 p-4">
            <p className="flex items-start gap-2 text-foreground" role="status">
              <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
              Reporte enviado. Lo verás en «Reportes» con su estado y ahí te contestaremos.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/reportes" onClick={() => alCambiar(false)}>
                  Ver mis reportes
                </Link>
              </Button>
              <Button variant="outline" onClick={() => alCambiar(false)}>
                Cerrar
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={enviar} className="flex flex-1 flex-col" noValidate>
            <div className="flex-1 space-y-5 p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-foreground">Tipo</legend>
                <RadioGroup
                  value={tipo}
                  onValueChange={(v) => setTipo(v as TipoReporte)}
                  className="flex gap-6"
                >
                  {(["fallo", "mejora"] as const).map((opcion) => (
                    <div key={opcion} className="flex min-h-11 items-center gap-2 sm:min-h-8">
                      <RadioGroupItem value={opcion} id={`${idTexto}-${opcion}`} />
                      <Label htmlFor={`${idTexto}-${opcion}`} className="font-normal">
                        {opcion === "fallo" ? "Un fallo" : "Una mejora"}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </fieldset>

              <div className="space-y-2">
                <Label htmlFor={idTexto}>{PREGUNTA[tipo]}</Label>
                <Textarea
                  id={idTexto}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  rows={7}
                  maxLength={LONGITUD_MAXIMA_TEXTO}
                  placeholder={PISTA[tipo]}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? idError : undefined}
                />
                {error ? (
                  <p id={idError} className="text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
              </div>

              <p className="text-xs text-muted-foreground">
                {avisoPrivacidad(pantalla, APP.datosPrivados)}
              </p>

              {crear.isError ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    {mensajeErrorReporte(crear.error, "No se ha podido enviar. Vuelve a probar.")}
                  </AlertDescription>
                </Alert>
              ) : null}
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t p-4 sm:space-x-0">
              <Button type="button" variant="outline" onClick={() => alCambiar(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={crear.isPending}>
                {crear.isPending ? "Enviando…" : "Enviar"}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
