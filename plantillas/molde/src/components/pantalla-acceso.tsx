import type { ReactNode } from "react";

import { APP } from "@/lib/app";

/** Contenedor centrado para /login y /activar. */
export function PantallaAcceso({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion?: string | undefined;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm border bg-card p-6">
        <p className="text-sm font-semibold text-muted-foreground">{APP.nombre}</p>
        <h1 className="mt-4 text-2xl font-semibold text-foreground">{titulo}</h1>
        {descripcion ? <p className="mt-2 text-sm text-muted-foreground">{descripcion}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
