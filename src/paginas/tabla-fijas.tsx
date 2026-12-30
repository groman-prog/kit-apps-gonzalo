import { useMemo, useState } from "react"
import { CabeceraPantalla, Tabla, type ColumnaTabla } from "../../paquete/src/tabla"
import { Cascaron } from "./cascaron"

// Página de muestra de las columnas fijas de fábrica (GRL-1000), con datos inventados: Avisos y Acciones salen también
// en el móvil, aunque no quepan, y se llega a ellas desplazando la tabla de lado.
type Persona = { correo: string; avisos: string[]; estado: "Activa" | "Invitada"; entrada: string }

const AVISOS = ["Pedidos", "Entregas", "Facturas"]
const NOMBRES = ["ana", "luis", "marta", "pedro", "sara", "ivan"]
const PERSONAS: Persona[] = NOMBRES.map((n, i) => ({
  correo: `${n}@ejemplo.invalid`,
  avisos: [AVISOS[i % 3]],
  estado: i % 4 === 3 ? "Invitada" : "Activa",
  entrada: `2026-12-${String(10 + i)}`,
}))

export function PaginaTablaFijas() {
  const [personas, setPersonas] = useState(PERSONAS)
  const columnas = useMemo<ColumnaTabla<Persona>[]>(() => {
    const cambiar = (correo: string, aviso: string, puesto: boolean) =>
      setPersonas((ps) => ps.map((p) => (p.correo === correo ? { ...p, avisos: AVISOS.filter((a) => (a === aviso ? puesto : p.avisos.includes(a))) } : p)))
    return [
      { id: "correo", titulo: "Correo", tipo: "texto", valor: (p) => p.correo, ancho: 176, agrupable: false },
      {
        id: "avisos",
        titulo: "Avisos",
        tipo: "lista",
        valor: (p) => p.avisos,
        opciones: AVISOS,
        fija: true,
        ancho: 320,
        celda: (p) => (
          <fieldset aria-label={`Avisos de ${p.correo}`} className="flex gap-3">
            {AVISOS.map((a) => (
              <label key={a} className="flex h-8 items-center gap-1.5">
                <input type="checkbox" className="size-4 accent-primary" checked={p.avisos.includes(a)} onChange={(e) => cambiar(p.correo, a, e.target.checked)} />
                {a}
              </label>
            ))}
          </fieldset>
        ),
      },
      {
        id: "acciones",
        titulo: "Acciones",
        tipo: "texto",
        valor: () => null,
        fija: true,
        sinOrden: true,
        sinFiltro: true,
        sinExportar: true,
        agrupable: false,
        ancho: 144,
        celda: (p) => (
          <button type="button" className="h-8 underline underline-offset-4" aria-label={`Quitar avisos de ${p.correo}`} onClick={() => AVISOS.forEach((a) => cambiar(p.correo, a, false))}>
            Quitar avisos
          </button>
        ),
      },
      { id: "estado", titulo: "Estado", tipo: "lista", valor: (p) => p.estado, ancho: 112, prioridad: 1 },
      { id: "entrada", titulo: "Última entrada", tipo: "fecha", valor: (p) => p.entrada, ancho: 128, prioridad: 2 },
    ]
  }, [])
  return (
    <Cascaron migas={[{ etiqueta: "Columnas fijas" }]}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
        <CabeceraPantalla titulo="Avisos por persona" />
        <Tabla id="muestra-fijas" titulo="Avisos por persona" nombrePlural="personas" columnas={columnas} filas={personas} idFila={(p) => p.correo} alto="ajustado" />
      </div>
    </Cascaron>
  )
}
