import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CabeceraPantalla, Tabla, formatoCelda, type ColumnaTabla } from "../../paquete/src/tabla"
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

/** Horas previstas por hojilla, para el desvío de muestra (GRL-1053): por debajo, el desvío sale en rojo. */
const HORAS_PREVISTAS = 150

/** Precio medio por hora de unas filas: importe entre horas (media ponderada, no media de precios). */
function precioMedio(filas: readonly Hojilla[]): number | null {
  const horas = filas.reduce((s, f) => s + f.horas, 0)
  return horas ? Math.round((filas.reduce((s, f) => s + f.importe, 0) / horas) * 100) / 100 : null
}

const COLUMNAS: ColumnaTabla<Hojilla>[] = [
  { id: "codigo", titulo: "Código", tipo: "texto", valor: (f) => f.codigo, ancho: 96, prioridad: 1, agrupable: false },
  { id: "trabajador", titulo: "Trabajador", tipo: "texto", valor: (f) => f.trabajador, ancho: 180, prioridad: 3 },
  { id: "obra", titulo: "Obra", tipo: "lista", valor: (f) => f.obra, ancho: 160, prioridad: 4 },
  { id: "estado", titulo: "Estado", tipo: "lista", valor: (f) => f.estado, opciones: ESTADOS, ancho: 128, prioridad: 3 },
  { id: "horas", titulo: "Horas", tipo: "numero", valor: (f) => f.horas, total: "suma", ancho: 88, prioridad: 5 },
  { id: "extras", titulo: "Extras", tipo: "numero", valor: (f) => f.extras, total: "suma", ancho: 88 },
  { id: "desvio", titulo: "Desvío", tipo: "numero", valor: (f) => f.horas - HORAS_PREVISTAS, total: "suma", negativoEnRojo: true, ancho: 96, prioridad: 2 },
  { id: "importe", titulo: "Importe", tipo: "importe", valor: (f) => f.importe, total: "suma", ancho: 120 },
  {
    id: "precio",
    titulo: "Precio por hora",
    tipo: "importe",
    valor: (f) => Math.round((f.importe / f.horas) * 100) / 100,
    total: precioMedio,
    celdaTotal: (total) => (
      <>
        <span className="mr-1 font-normal text-muted-foreground">media</span>
        {formatoCelda("importe", total)}
      </>
    ),
    ancho: 132,
  },
  { id: "entrega", titulo: "Entrega", tipo: "fecha", valor: (f) => f.entrega, ancho: 112 },
]

export function PaginaTabla() {
  const filas = useMemo(() => datos(240), [])
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  const [avisoFilas, setAvisoFilas] = useState({ veces: 0, ids: "", claves: "" })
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
          alCambiarFilasFiltradas={(filtradas) =>
            setAvisoFilas((a) => ({
              veces: a.veces + 1,
              ids: filtradas.map((f) => f.id).join(","),
              claves: filtradas[0] ? Object.keys(filtradas[0]).sort().join(",") : "",
            }))
          }
          acciones={
            <select aria-label="Encargado" className="h-8 rounded-md border border-input bg-background px-2 text-sm max-sm:h-11 max-sm:w-full">
              <option>Todos los encargados</option>
              <option>Encargada Uno</option>
            </select>
          }
        />
        <span hidden data-filas-filtradas={avisoFilas.ids} data-avisos-filas={String(avisoFilas.veces)} data-claves-fila={avisoFilas.claves} />
      </div>
    </Cascaron>
  )
}
