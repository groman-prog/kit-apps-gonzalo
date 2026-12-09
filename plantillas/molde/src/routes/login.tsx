import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { CampoContrasena } from "@/components/campo-contrasena";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { tituloPestana } from "@/lib/app";
import { sesionValida } from "@/lib/sesion";
import {
  altaCompletada,
  destinoSeguro,
  esCorreoValido,
  mensajeErrorInicioSesion,
  normalizarCorreo,
  URL_ACTIVAR,
} from "@/lib/usuarios";

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    if (await sesionValida()) {
      throw redirect({ href: destinoSeguro(search.redirect) });
    }
  },
  head: () => ({
    meta: [{ title: tituloPestana("Iniciar sesión") }, { name: "robots", content: "noindex" }],
  }),
  component: Login,
});

type Modo = "entrar" | "recuperar";

function Login() {
  const { redirect: destino } = Route.useSearch();
  const navigate = useNavigate();
  const [modo, setModo] = useState<Modo>("entrar");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setError(null);
    setAviso(null);
  }

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    if (!esCorreoValido(correo) || !contrasena) {
      setError("Escribe tu correo y tu contraseña.");
      return;
    }
    setEnviando(true);
    const { data, error: errorAuth } = await supabase.auth.signInWithPassword({
      email: normalizarCorreo(correo),
      password: contrasena,
    });
    setEnviando(false);
    if (errorAuth || !data.session) {
      setError(mensajeErrorInicioSesion(errorAuth?.message));
      return;
    }
    if (!data.session.user.invited_at) {
      await supabase.auth.signOut();
      setError(mensajeErrorInicioSesion(null));
      return;
    }
    if (!altaCompletada(data.session.user.user_metadata)) {
      await navigate({ to: "/activar" });
      return;
    }
    await navigate({ href: destinoSeguro(destino) });
  }

  async function recuperar(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    if (!esCorreoValido(correo)) {
      setError("Escribe un correo válido.");
      return;
    }
    setEnviando(true);
    const { error: errorAuth } = await supabase.auth.resetPasswordForEmail(
      normalizarCorreo(correo),
      { redirectTo: URL_ACTIVAR },
    );
    setEnviando(false);
    if (errorAuth && /rate limit|too many/i.test(errorAuth.message)) {
      setError(mensajeErrorInicioSesion(errorAuth.message));
      return;
    }
    // Mismo mensaje exista o no el correo, para no revelar quién tiene acceso.
    setAviso(
      "Si ese correo tiene acceso, te llegará un enlace para elegir una contraseña nueva. Mira también en la carpeta de correo no deseado.",
    );
  }

  if (modo === "recuperar") {
    return (
      <PantallaAcceso
        titulo="Recuperar contraseña"
        descripcion="Te mandamos un enlace para elegir una contraseña nueva."
      >
        <form onSubmit={recuperar} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="correo">Correo</Label>
            <Input
              id="correo"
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
          <Button type="submit" className="w-full" disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar enlace"}
          </Button>
          <Button
            type="button"
            variant="link"
            className="w-full"
            onClick={() => cambiarModo("entrar")}
          >
            Volver a iniciar sesión
          </Button>
        </form>
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso
      titulo="Iniciar sesión"
      descripcion="Solo pueden entrar las personas invitadas."
    >
      <form onSubmit={entrar} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="correo">Correo</Label>
          <Input
            id="correo"
            type="email"
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contrasena">Contraseña</Label>
          <CampoContrasena
            id="contrasena"
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            required
          />
        </div>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </Button>
        <Button
          type="button"
          variant="link"
          className="w-full"
          onClick={() => cambiarModo("recuperar")}
        >
          ¿Has olvidado la contraseña?
        </Button>
      </form>
    </PantallaAcceso>
  );
}
