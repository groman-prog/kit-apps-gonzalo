import { useCallback, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  AvisoCambiosSinGuardar,
  BotonGuardar,
  Campo,
  ErrorGuardar,
  claseControl,
  formatoImporte,
  leerNumero,
  numeroEntre,
  obligatorio,
  correoValido,
  useAvisoAlCerrar,
  useFormulario,
  type Errores,
} from "../../paquete/src/formulario"
import { CabeceraPantalla } from "../../paquete/src/tabla"
import { Cascaron } from "./cascaron"

// Página de muestra del formulario común (GRL-837), con datos inventados. No guarda nada.
type Obra = {
  codigo: string
  nombre: string
  correo: string
  inicio: string
  horas: string
  presupuesto: string
  notas: string
}

const VACIA: Obra = { codigo: "", nombre: "", correo: "", inicio: "", horas: "", presupuesto: "", notas: "" }

function comprobar(v: Obra): Errores<Obra> {
  return {
    codigo: obligatorio(v.codigo, "el código de la obra") ?? (/^[A-Z]{2}-\d{3}$/.test(v.codigo.trim()) ? undefined : "Escribe el código con este formato: NE-001"),
    nombre: obligatorio(v.nombre, "el nombre de la obra"),
    correo: correoValido(v.correo),
    inicio: obligatorio(v.inicio, "la fecha de inicio"),
    horas: numeroEntre(v.horas, 0, 10000),
    presupuesto: numeroEntre(v.presupuesto, 0, null),
  }
}

export function PaginaFormulario() {
  const navigate = useNavigate()
  const [avisoAbierto, setAvisoAbierto] = useState(false)
  const alGuardar = useCallback(async () => {
    await new Promise((r) => setTimeout(r, 600))
  }, [])
  const f = useFormulario({ iniciales: VACIA, comprobar, alGuardar })
  useAvisoAlCerrar(f.hayCambios)

  const volver = () => (f.hayCambios ? setAvisoAbierto(true) : navigate({ to: "/tabla" }))
  const presupuesto = leerNumero(f.valores.presupuesto)

  return (
    <Cascaron migas={[{ etiqueta: "Formulario" }]}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
        <CabeceraPantalla titulo="Nueva obra">
          <button type="button" className="inline-flex h-8 items-center rounded-md px-2.5 text-sm hover:bg-muted max-sm:h-11" onClick={volver}>
            Volver
          </button>
        </CabeceraPantalla>
        <form {...f.propsFormulario} className="flex max-w-xl flex-col gap-4">
          <Campo nombre="codigo" etiqueta="Código" ayuda="Dos letras, guion y tres cifras." error={f.errores.codigo} obligatorio>
            {(p) => (
              <input {...p} className={`${claseControl} max-w-40`} autoComplete="off" value={f.valores.codigo} onChange={(e) => f.cambiar("codigo", e.target.value.toUpperCase())} onBlur={() => f.salir("codigo")} />
            )}
          </Campo>
          <Campo nombre="nombre" etiqueta="Nombre" error={f.errores.nombre} obligatorio>
            {(p) => <input {...p} className={claseControl} value={f.valores.nombre} onChange={(e) => f.cambiar("nombre", e.target.value)} onBlur={() => f.salir("nombre")} />}
          </Campo>
          <Campo nombre="correo" etiqueta="Correo del encargado" opcional error={f.errores.correo}>
            {(p) => (
              <input {...p} type="email" autoComplete="email" className={claseControl} value={f.valores.correo} onChange={(e) => f.cambiar("correo", e.target.value)} onBlur={() => f.salir("correo")} />
            )}
          </Campo>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo nombre="inicio" etiqueta="Fecha de inicio" error={f.errores.inicio} obligatorio>
              {(p) => <input {...p} type="date" className={claseControl} value={f.valores.inicio} onChange={(e) => f.cambiar("inicio", e.target.value)} onBlur={() => f.salir("inicio")} />}
            </Campo>
            <Campo nombre="horas" etiqueta="Horas previstas" opcional error={f.errores.horas}>
              {(p) => <input {...p} inputMode="decimal" className={`${claseControl} text-right tabular-nums`} value={f.valores.horas} onChange={(e) => f.cambiar("horas", e.target.value)} onBlur={() => f.salir("horas")} />}
            </Campo>
          </div>
          <Campo
            nombre="presupuesto"
            etiqueta="Presupuesto"
            opcional
            ayuda={presupuesto !== null && !f.errores.presupuesto ? `Se guardará como ${formatoImporte(presupuesto)}.` : "En euros, con coma para los céntimos."}
            error={f.errores.presupuesto}
          >
            {(p) => (
              <input {...p} inputMode="decimal" className={`${claseControl} max-w-48 text-right tabular-nums`} value={f.valores.presupuesto} onChange={(e) => f.cambiar("presupuesto", e.target.value)} onBlur={() => f.salir("presupuesto")} />
            )}
          </Campo>
          <Campo nombre="notas" etiqueta="Notas" opcional>
            {(p) => <textarea {...p} rows={3} className={`${claseControl} h-auto py-1.5 max-sm:h-auto`} value={f.valores.notas} onChange={(e) => f.cambiar("notas", e.target.value)} />}
          </Campo>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <BotonGuardar estado={f.estado} hayCambios={f.hayCambios} etiqueta="Crear obra" />
              {f.hayCambios && f.estado !== "guardando" ? (
                <button type="button" className="inline-flex h-8 items-center rounded-md px-2.5 text-sm hover:bg-muted max-sm:h-11" onClick={f.descartar}>
                  Descartar cambios
                </button>
              ) : null}
            </div>
            <ErrorGuardar mensaje={f.mensajeError} />
          </div>
        </form>
      </div>
      <AvisoCambiosSinGuardar
        abierto={avisoAbierto}
        alSeguir={() => setAvisoAbierto(false)}
        alSalir={() => {
          setAvisoAbierto(false)
          f.descartar()
          navigate({ to: "/tabla" })
        }}
      />
    </Cascaron>
  )
}
