import { useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";

/**
 * Campo de contraseña con «Mostrar» / «Ocultar» (ficha «Entrar y usuarios»,
 * GRL-834). Deja pegar y usar el gestor de contraseñas: no bloquea nada.
 */
export function CampoContrasena(props: Omit<ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-20" />
      <button
        type="button"
        className="absolute inset-y-0 right-0 px-3 text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
        aria-pressed={visible}
        aria-controls={props.id}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? "Ocultar" : "Mostrar"}
      </button>
    </div>
  );
}
