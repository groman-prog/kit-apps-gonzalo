import { useMemo, useState } from "react"
import { CabeceraPantalla, Tabla, type ColumnaTabla } from "../../paquete/src/tabla"
import { Cascaron } from "./cascaron"

// Página de muestra de las filas que se despliegan (GRL-1054): pedidos con sus líneas, con datos inventados. Las
// líneas se editan ahí mismo (cajas y OK de calidad). En el móvil, las líneas se abren en un panel a pantalla completa.
type OkCalidad = "Pendiente" | "OK" | "Rechazada"
type Linea = { id: string; formato: string; cajas: number; kgCaja: number; calidad: OkCalidad }
type Pedido = { id: string; codigo: string; cliente: string; estado: "Abierto" | "En preparación" | "Cargado"; entrega: string; lineas: Linea[] }

const CLIENTES = ["Cliente Ejemplo", "Mercado Demo", "Tienda Prueba", "Súper Inventado", "Frutas Modelo"]
const FORMATOS = ["Malla 2 kg", "Malla 5 kg", "Saco 10 kg", "Saco 25 kg", "Granel"]
const KG: Record<string, number> = { "Malla 2 kg": 2, "Malla 5 kg": 5, "Saco 10 kg": 10, "Saco 25 kg": 25, Granel: 500 }
const ESTADOS: Pedido["estado"][] = ["Abierto", "En preparación", "Cargado"]
const OKS: OkCalidad[] = ["Pendiente", "OK", "Rechazada"]

function datos(n: number): Pedido[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    codigo: `PED-${String(40 + i).padStart(4, "0")}`,
    cliente: CLIENTES[i % CLIENTES.length],
    estado: ESTADOS[(i * 5) % 3],
    entrega: `2026-12-${String(16 + (i % 12)).padStart(2, "0")}`,
    // Uno de cada siete pedidos aún no tiene líneas: lleva el hueco del chevron (TA8).
    lineas: Array.from({ length: i % 7 === 6 ? 0 : 1 + ((i * 3) % 4) }, (_, j) => {
      const formato = FORMATOS[(i + j * 2) % FORMATOS.length]
      return { id: `p${i + 1}-l${j + 1}`, formato, cajas: 20 + ((i * 7 + j * 13) % 80), kgCaja: KG[formato], calidad: OKS[(i + j) % 3] }
    }),
  }))
}

const cajas = (p: Pedido) => p.lineas.reduce((s, l) => s + l.cajas, 0)
const kilos = (p: Pedido) => p.lineas.reduce((s, l) => s + l.cajas * l.kgCaja, 0)
const okLineas = (p: Pedido) => `${p.lineas.filter((l) => l.calidad === "OK").length} de ${p.lineas.length}`
const numero = new Intl.NumberFormat("es-ES", { useGrouping: "always" })

const claseControl =
  "h-7 rounded-md border border-input bg-background px-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring max-sm:h-11 max-sm:text-base"

export function PaginaTablaPedidos() {
  const [lineaAbierta, setLineaAbierta] = useState<string | null>(null)
  const [pedidos, setPedidos] = useState(() => datos(60))

  const [vistas, setVistas] = useState("")
  const columnas = useMemo<ColumnaTabla<Pedido, Linea>[]>(() => {
    const cambiarLinea = (idLinea: string, cambio: Partial<Linea>) =>
      setPedidos((ps) => ps.map((p) => ({ ...p, lineas: p.lineas.map((l) => (l.id === idLinea ? { ...l, ...cambio } : l)) })))
    return [
      { id: "codigo", titulo: "Pedido", tipo: "texto", valor: (p) => p.codigo, ancho: 168, prioridad: 1, agrupable: false, celdaHija: (l) => l.formato },
      { id: "cliente", titulo: "Cliente", tipo: "lista", valor: (p) => p.cliente, ancho: 160, prioridad: 3 },
      { id: "estado", titulo: "Estado", tipo: "lista", valor: (p) => p.estado, opciones: ESTADOS, ancho: 136, prioridad: 4 },
      {
        id: "cajas",
        titulo: "Cajas",
        tipo: "numero",
        valor: cajas,
        total: "suma",
        ancho: 104,
        prioridad: 2,
        celdaHija: (l) => (
          <input
            type="number"
            min={0}
            aria-label={`Cajas de ${l.formato}`}
            value={l.cajas}
            onChange={(e) => cambiarLinea(l.id, { cajas: Math.max(0, Number(e.target.value) || 0) })}
            className={`${claseControl} w-20 text-right tabular-nums`}
          />
        ),
      },
      { id: "kg", titulo: "Kg", tipo: "numero", valor: kilos, total: "suma", ancho: 104, celdaHija: (l) => numero.format(l.cajas * l.kgCaja) },
      {
        id: "calidad",
        titulo: "OK calidad",
        tipo: "texto",
        valor: okLineas,
        sinOrden: true,
        sinFiltro: true,
        ancho: 132,
        celdaHija: (l) => (
          <select
            aria-label={`OK de calidad de ${l.formato}`}
            value={l.calidad}
            onChange={(e) => cambiarLinea(l.id, { calidad: e.target.value as OkCalidad })}
            className={`${claseControl} w-full max-w-32`}
          >
            {OKS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ),
      },
      { id: "entrega", titulo: "Entrega", tipo: "fecha", valor: (p) => p.entrega, ancho: 104 },
    ]
  }, [])

  return (
    <Cascaron migas={[{ etiqueta: "Pedidos" }]}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4" data-filas-vistas={vistas}>
        <CabeceraPantalla titulo="Pedidos de diciembre" />
        <Tabla
          id="muestra-pedidos"
          titulo="Pedidos"
          nombrePlural="pedidos"
          columnas={[...columnas]}
          filas={pedidos}
          idFila={(p) => p.id}
          // Con las columnas nuevas en cada pintado, como en las apps: guardar las filas vistas no puede entrar en bucle.
          alCambiarFilasVistas={(fs) => setVistas(fs.map((p) => p.codigo).join(" "))}
          hijas={{
            de: (p) => p.lineas,
            idHija: (l) => l.id,
            nombreFila: (p) => p.codigo,
            alPulsar: (l) => setLineaAbierta(l.id),
            seleccionada: lineaAbierta,
          }}
        />
      </div>
    </Cascaron>
  )
}
