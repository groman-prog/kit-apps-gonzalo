import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CabeceraPantalla, Tabla, type ColumnaTabla } from "../../paquete/src/tabla"
import { Cascaron } from "./cascaron"

// Página de muestra de la tabla común (GRL-837), con datos inventados.
type Hojilla = {
  id: string
  codigo: string
  trabajador: string
  obra: string
  horas: number
  extras: number | null
  importe: number
  entrega: string | null
  estado: "Sin entregar" | "Entregada" | "Validada"
}

const NOMBRES = ["Ana Prueba", "Luis Ejemplo", "Marta Demo", "Pedro Inventado", "Sara Modelo", "Iván Ficticio", "Lucía Muestra", "Raúl Supuesto"]
const OBRAS = ["Nave Ejemplo", "Bloque Norte", "Reforma Plaza", "Almacén Prueba", "Colegio Demo"]
const ESTADOS: Hojilla["estado"][] = ["Sin entregar", "Entregada", "Validada"]

function datos(n: number): Hojilla[] {
  return Array.from({ length: n }, (_, i) => {
    const horas = 120 + ((i * 37) % 60)
    const estado = ESTADOS[(i * 7) % 3]
    return {
      id: `h${i + 1}`,
      codigo: `T-${String(100 + i).padStart(4, "0")}`,
      trabajador: NOMBRES[i % NOMBRES.length],
      obra: OBRAS[(i * 3) % OBRAS.length],
      horas,
      extras: i % 4 === 0 ? null : (i * 3) % 12,
      importe: Math.round(horas * (14.5 + (i % 5)) * 100) / 100,
      entrega: estado === "Sin entregar" ? null : `2026-11-${String(20 + (i % 10)).padStart(2, "0")}`,
      estado,
    }
  })
}

const COLUMNAS: ColumnaTabla<Hojilla>[] = [
  { id: "codigo", titulo: "Código", tipo: "texto", valor: (f) => f.codigo, ancho: 96, prioridad: 1, agrupable: false },
  { id: "trabajador", titulo: "Trabajador", tipo: "texto", valor: (f) => f.trabajador, ancho: 180, prioridad: 2 },
  { id: "obra", titulo: "Obra", tipo: "lista", valor: (f) => f.obra, ancho: 160, prioridad: 4 },
  { id: "estado", titulo: "Estado", tipo: "lista", valor: (f) => f.estado, opciones: ESTADOS, ancho: 128, prioridad: 3 },
  { id: "horas", titulo: "Horas", tipo: "numero", valor: (f) => f.horas, total: "suma", ancho: 88, prioridad: 5 },
  { id: "extras", titulo: "Extras", tipo: "numero", valor: (f) => f.extras, total: "suma", ancho: 88 },
  { id: "importe", titulo: "Importe", tipo: "importe", valor: (f) => f.importe, total: "suma", ancho: 120 },
  { id: "entrega", titulo: "Entrega", tipo: "fecha", valor: (f) => f.entrega, ancho: 112 },
]

export function PaginaTabla() {
  const filas = useMemo(() => datos(240), [])
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  return (
    <Cascaron migas={[{ etiqueta: "Tabla" }]}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
        <CabeceraPantalla titulo="Hojillas de noviembre">
          <Button type="button" className="h-8">
            + Nueva hojilla…
          </Button>
        </CabeceraPantalla>
        <Tabla
          id="muestra-hojillas"
          titulo="Hojillas"
          nombrePlural="hojillas"
          columnas={COLUMNAS}
          filas={filas}
          idFila={(f) => f.id}
          seleccionada={seleccionada}
          alPulsarFila={(f) => setSeleccionada(f.id)}
          acciones={
            <select aria-label="Encargado" className="h-8 rounded-md border border-input bg-background px-2 text-sm max-sm:h-11 max-sm:w-full">
              <option>Todos los encargados</option>
              <option>Encargada Uno</option>
            </select>
          }
        />
      </div>
    </Cascaron>
  )
}
