import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { MarcoApp } from "@/components/marco-app";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { tituloPestana } from "@/lib/app";
import { requerirSesion } from "@/lib/sesion";
import {
  DESCRIPCION_PAPEL,
  ETIQUETA_ESTADO,
  ETIQUETA_PAPEL,
  esCorreoValido,
  esPapel,
  fechaCorta,
  PAPELES,
  type EstadoUsuario,
  type FilaUsuario,
  type Papel,
} from "@/lib/usuarios";
import {
  cambiarPapel,
  devolverAcceso,
  invitarUsuario,
  listarUsuarios,
  quitarAcceso,
  reenviarInvitacion,
} from "@/lib/usuarios.functions";

export const Route = createFileRoute("/usuarios")({
  ssr: false,
  beforeLoad: ({ location }) => requerirSesion(location.href),
  head: () => ({
    meta: [{ title: tituloPestana("Usuarios") }, { name: "robots", content: "noindex" }],
  }),
  component: Usuarios,
});

const CLAVE_USUARIOS = ["usuarios"] as const;

const VARIANTE_ESTADO: Record<EstadoUsuario, "default" | "secondary" | "outline"> = {
  invitado: "secondary",
  activo: "default",
  sin_acceso: "outline",
};

function mensajeDe(error: unknown, porDefecto: string): string {
  return error instanceof Error && error.message ? error.message : porDefecto;
}

/** Las dos opciones de papel, con lo que puede hacer cada una. */
function ElegirPapel({
  nombre,
  valor,
  alCambiar,
}: {
  nombre: string;
  valor: Papel;
  alCambiar: (papel: Papel) => void;
}) {
  return (
    <RadioGroup
      aria-label="Papel"
      value={valor}
      onValueChange={(v) => esPapel(v) && alCambiar(v)}
      className="gap-3"
    >
      {PAPELES.map((p) => (
        <div key={p} className="flex items-start gap-2">
          <RadioGroupItem id={`${nombre}-${p}`} value={p} className="mt-0.5" />
          <Label htmlFor={`${nombre}-${p}`} className="font-normal leading-snug">
            <span className="font-medium">{ETIQUETA_PAPEL[p]}</span>
            <span className="block text-xs text-muted-foreground">{DESCRIPCION_PAPEL[p]}</span>
          </Label>
        </div>
      ))}
    </RadioGroup>
  );
}

function Usuarios() {
  const { usuario } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const listar = useServerFn(listarUsuarios);
  const invitar = useServerFn(invitarUsuario);
  const reenviar = useServerFn(reenviarInvitacion);
  const quitar = useServerFn(quitarAcceso);
  const devolver = useServerFn(devolverAcceso);
  const cambiar = useServerFn(cambiarPapel);

  const [correo, setCorreo] = useState("");
  const [papelNuevo, setPapelNuevo] = useState<Papel>("equipo");
  const [aCambiar, setACambiar] = useState<{ fila: FilaUsuario; papel: Papel } | null>(null);
  // Separado de `aCambiar` para que el diálogo no se vacíe mientras se cierra.
  const [cambioAbierto, setCambioAbierto] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [aQuitar, setAQuitar] = useState<FilaUsuario | null>(null);

  // Solo Administración carga la lista; el servidor lo comprueba otra vez.
  const consulta = useQuery({
    queryKey: CLAVE_USUARIOS,
    queryFn: () => listar(),
    enabled: usuario.esAdministracion,
  });

  const refrescar = () => queryClient.invalidateQueries({ queryKey: CLAVE_USUARIOS });

  const invitacion = useMutation({
    mutationFn: (datos: { correo: string; papel: Papel }) => invitar({ data: datos }),
    onSuccess: async ({ correo: enviado }) => {
      setCorreo("");
      setPapelNuevo("equipo");
      setAviso(`Invitación enviada a ${enviado}.`);
      await refrescar();
    },
    onError: async (error) => {
      setErrorFormulario(mensajeDe(error, "No se ha podido invitar."));
      await refrescar();
    },
  });

  const reenvio = useMutation({
    mutationFn: (id: string) => reenviar({ data: { id } }),
    onSuccess: ({ correo: enviado }) => setAviso(`Invitación reenviada a ${enviado}.`),
    onError: (error) => setErrorAccion(mensajeDe(error, "No se ha podido reenviar.")),
  });

  const baja = useMutation({
    mutationFn: (id: string) => quitar({ data: { id } }),
    onSuccess: async () => {
      setAQuitar(null);
      await refrescar();
    },
    onError: (error) => {
      setAQuitar(null);
      setErrorAccion(mensajeDe(error, "No se ha podido quitar el acceso."));
    },
  });

  const vuelta = useMutation({
    mutationFn: (id: string) => devolver({ data: { id } }),
    onSuccess: refrescar,
    onError: (error) => setErrorAccion(mensajeDe(error, "No se ha podido devolver el acceso.")),
  });

  const cambioPapel = useMutation({
    mutationFn: (datos: { id: string; papel: Papel }) => cambiar({ data: datos }),
    onSuccess: async () => {
      setCambioAbierto(false);
      await refrescar();
    },
    onError: (error) => {
      setCambioAbierto(false);
      setErrorAccion(mensajeDe(error, "No se ha podido cambiar el papel."));
    },
  });

  function limpiarMensajes() {
    setAviso(null);
    setErrorAccion(null);
    setErrorFormulario(null);
  }

  function enviarInvitacion(evento: FormEvent) {
    evento.preventDefault();
    limpiarMensajes();
    if (!esCorreoValido(correo)) {
      setErrorFormulario("Escribe un correo válido.");
      return;
    }
    invitacion.mutate({ correo, papel: papelNuevo });
  }

  const filas = consulta.data ?? [];

  if (!usuario.esAdministracion) {
    return (
      <MarcoApp usuario={usuario}>
        <div className="space-y-6">
          <h1 className="text-xl font-semibold text-foreground">Usuarios</h1>
          <p className="text-sm text-muted-foreground">
            Esta pantalla es solo para Administración.
          </p>
        </div>
      </MarcoApp>
    );
  }

  return (
    <MarcoApp usuario={usuario}>
      <div className="space-y-6">
        <h1 className="text-xl font-semibold text-foreground">Usuarios</h1>
        <p className="text-sm text-muted-foreground">
          Solo Administración ve esta pantalla. Quitar el acceso no borra nada.
        </p>

        <form onSubmit={enviarInvitacion} className="space-y-4 rounded-lg border p-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="correo-invitar">Invitar a una persona</Label>
            <Input
              id="correo-invitar"
              type="email"
              autoComplete="off"
              placeholder="nombre@empresa.es"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Le llega un correo con un enlace para elegir su contraseña. Si caduca, se la reenvías.
            </p>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Papel</legend>
            <ElegirPapel nombre="papel-nuevo" valor={papelNuevo} alCambiar={setPapelNuevo} />
          </fieldset>
          <Button type="submit" disabled={invitacion.isPending}>
            {invitacion.isPending ? "Enviando…" : "Enviar invitación"}
          </Button>
        </form>

        {errorFormulario ? (
          <Alert variant="destructive">
            <AlertDescription>{errorFormulario}</AlertDescription>
          </Alert>
        ) : null}
        {errorAccion ? (
          <Alert variant="destructive">
            <AlertDescription>{errorAccion}</AlertDescription>
          </Alert>
        ) : null}
        {aviso ? (
          <Alert>
            <AlertDescription>{aviso}</AlertDescription>
          </Alert>
        ) : null}

        {consulta.isPending ? (
          <p className="text-sm text-muted-foreground">Cargando usuarios…</p>
        ) : consulta.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {mensajeDe(consulta.error, "No se ha podido cargar la lista de usuarios.")}
            </AlertDescription>
          </Alert>
        ) : (
          <ul className="divide-y rounded-lg border">
            {filas.map((fila) => {
              const esYo = fila.id === usuario.id;
              return (
                <li
                  key={fila.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium text-foreground">{fila.correo}</span>
                      <Badge variant={VARIANTE_ESTADO[fila.estado]}>
                        {ETIQUETA_ESTADO[fila.estado]}
                      </Badge>
                      {esYo ? <span className="text-xs text-muted-foreground">(tú)</span> : null}
                    </div>
                    <p className="mt-1 text-sm text-foreground">{ETIQUETA_PAPEL[fila.papel]}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {fila.estado === "activo" || fila.ultimoAcceso
                        ? `Último acceso: ${fechaCorta(fila.ultimoAcceso)}`
                        : `Invitado: ${fechaCorta(fila.invitadoEn)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {fila.estado === "invitado" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={reenvio.isPending}
                        onClick={() => {
                          limpiarMensajes();
                          reenvio.mutate(fila.id);
                        }}
                      >
                        Reenviar la invitación
                      </Button>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        limpiarMensajes();
                        setACambiar({ fila, papel: fila.papel });
                        setCambioAbierto(true);
                      }}
                    >
                      Cambiar el papel
                    </Button>
                    {fila.estado === "sin_acceso" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={vuelta.isPending}
                        onClick={() => {
                          limpiarMensajes();
                          vuelta.mutate(fila.id);
                        }}
                      >
                        Devolver el acceso
                      </Button>
                    ) : esYo ? null : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          limpiarMensajes();
                          setAQuitar(fila);
                        }}
                      >
                        Quitar el acceso
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <AlertDialog open={aQuitar !== null} onOpenChange={(abierto) => !abierto && setAQuitar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Quitar el acceso a {aQuitar?.correo}?</AlertDialogTitle>
            <AlertDialogDescription>
              No podrá entrar desde ahora. No se borra nada de lo que ha hecho y puedes devolverle
              el acceso cuando quieras.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={baja.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={baja.isPending}
              onClick={(evento) => {
                evento.preventDefault();
                if (aQuitar) baja.mutate(aQuitar.id);
              }}
            >
              {baja.isPending ? "Quitando…" : "Quitar el acceso"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={cambioAbierto} onOpenChange={(abierto) => !abierto && setCambioAbierto(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cambiar el papel</DialogTitle>
            <DialogDescription>{aCambiar?.fila.correo}</DialogDescription>
          </DialogHeader>
          {aCambiar ? (
            <ElegirPapel
              nombre="papel-cambio"
              valor={aCambiar.papel}
              alCambiar={(papel) => setACambiar({ ...aCambiar, papel })}
            />
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={cambioPapel.isPending}
              onClick={() => setCambioAbierto(false)}
            >
              Cancelar
            </Button>
            <Button
              disabled={cambioPapel.isPending || aCambiar?.papel === aCambiar?.fila.papel}
              onClick={() => {
                if (aCambiar) cambioPapel.mutate({ id: aCambiar.fila.id, papel: aCambiar.papel });
              }}
            >
              {cambioPapel.isPending ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MarcoApp>
  );
}
