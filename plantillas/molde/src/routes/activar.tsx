import { useServerFn } from "@tanstack/react-start";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { CampoContrasena } from "@/components/campo-contrasena";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { tituloPestana } from "@/lib/app";
import { pedirEnlaceNuevo } from "@/lib/usuarios.functions";
import {
  ESPERA_ENLACE_NUEVO_MS,
  esCorreoValido,
  LONGITUD_MINIMA_CONTRASENA,
  MARCA_ALTA_COMPLETADA,
  mensajeErrorContrasenaNueva,
  validarContrasena,
} from "@/lib/usuarios";

/**
 * Destino del enlace de invitación y del de «He olvidado mi contraseña».
 * Supabase deja la sesión en la URL; aquí la persona elige su contraseña y,
 * con eso, su alta queda completada (pasa de Invitado a Activo).
 */
export const Route = createFileRoute("/activar")({
  ssr: false,
  head: () => ({
    meta: [{ title: tituloPestana("Elige tu contraseña") }, { name: "robots", content: "noindex" }],
  }),
  component: Activar,
});

type Estado = "cargando" | "sin-enlace" | "listo";

function Activar() {
  const navigate = useNavigate();
  const [estado, setEstado] = useState<Estado>("cargando");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [repetida, setRepetida] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);
  const pedir = useServerFn(pedirEnlaceNuevo);

  useEffect(() => {
    let vigente = true;
    // getSession espera a que Supabase lea la sesión que trae el enlace.
    void supabase.auth.getSession().then(({ data }) => {
      if (!vigente) return;
      if (data.session && !data.session.user.invited_at) {
        // Cuenta creada sin invitación: no puede completar el alta.
        void supabase.auth.signOut();
        setEstado("sin-enlace");
      } else if (data.session) {
        setCorreo(data.session.user.email ?? "");
        setEstado("listo");
      } else {
        setEstado("sin-enlace");
      }
    });
    return () => {
      vigente = false;
    };
  }, []);

  async function pedirNuevo(evento: FormEvent) {
    evento.preventDefault();
    setAviso(null);
    if (!esCorreoValido(correo)) {
      setError("Escribe un correo válido.");
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      const respuesta = await pedir({ data: { correo } });
      setAviso(respuesta.mensaje);
      setBloqueado(true);
      setTimeout(() => setBloqueado(false), ESPERA_ENLACE_NUEVO_MS);
    } catch {
      setError("No se ha podido enviar. Vuelve a probar en un minuto.");
    } finally {
      setEnviando(false);
    }
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    const fallo = validarContrasena(contrasena, repetida);
    setError(fallo);
    if (fallo) return;

    setGuardando(true);
    const { error: errorAuth } = await supabase.auth.updateUser({
      password: contrasena,
      data: { [MARCA_ALTA_COMPLETADA]: true },
    });
    if (errorAuth) {
      setGuardando(false);
      setError(mensajeErrorContrasenaNueva(errorAuth.message));
      return;
    }
    // Renueva la sesión para que el servidor vea el alta completada.
    await supabase.auth.refreshSession();
    await navigate({ to: "/" });
  }

  if (estado === "cargando") {
    return (
      <PantallaAcceso titulo="Elige tu contraseña">
        <p className="text-sm text-muted-foreground">Comprobando el enlace…</p>
      </PantallaAcceso>
    );
  }

  if (estado === "sin-enlace") {
    return (
      <PantallaAcceso
        titulo="El enlace no vale"
        descripcion="Ha caducado o ya se ha usado. Escribe tu correo y te mandamos uno nuevo."
      >
        <form onSubmit={pedirNuevo} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="correo-nuevo">Correo</Label>
            <Input
              id="correo-nuevo"
              type="email"
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
            />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {aviso ? (
            <Alert>
              <AlertDescription>{aviso}</AlertDescription>
            </Alert>
          ) : null}
          <Button type="submit" className="w-full" disabled={enviando || bloqueado}>
            {enviando ? "Enviando…" : "Enviarme un enlace nuevo"}
          </Button>
          <Button asChild variant="link" className="w-full">
            <Link to="/login">Ir a iniciar sesión</Link>
          </Button>
        </form>
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso
      titulo="Elige tu contraseña"
      descripcion={correo ? `Para entrar con ${correo}.` : undefined}
    >
      <form onSubmit={guardar} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="contrasena">Contraseña nueva</Label>
          <CampoContrasena
            id="contrasena"
            autoComplete="new-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            aria-describedby="ayuda-contrasena"
            required
          />
          <p id="ayuda-contrasena" className="text-xs text-muted-foreground">
            Al menos {LONGITUD_MINIMA_CONTRASENA} caracteres. Mejor una frase con espacios: es más
            fácil de recordar.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="repetida">Repite la contraseña</Label>
          <CampoContrasena
            id="repetida"
            autoComplete="new-password"
            value={repetida}
            onChange={(e) => setRepetida(e.target.value)}
            required
          />
        </div>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <Button type="submit" className="w-full" disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar y entrar"}
        </Button>
      </form>
    </PantallaAcceso>
  );
}
