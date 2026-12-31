import { useMemo, useState } from "react"
import { CabeceraPantalla, ContadoresPantalla, MenuVer, SelectorVer, Tabla, type ColumnaTabla } from "../../paquete/src/tabla/index"
import { Cascaron } from "./cascaron"

// Muestra de la parte de arriba común (GRL-1217). Datos inventados.

type Estado = "sin-asignar" | "en-curso" | "listo" | "enviado"
type Pedido = { id: string; codigo: string; cliente: string; estado: Estado; cajas: number; anulado: boolean }

const ESTADOS: { id: Estado; titulo: string }[] = [
  { id: "sin-asignar", titulo: "Sin asignar" },
  { id: "en-curso", titulo: "En curso" },
  { id: "listo", titulo: "Listo para cargar" },
  { id: "enviado", titulo: "Enviado" },
]
const PEDIDOS: Pedido[] = Array.from({ length: 48 }, (_, i) => ({
  id: String(i + 1),
  codigo: `PED-${1001 + i}`,
  cliente: ["Cliente Uno", "Cliente Dos", "Cliente Tres"][i % 3],
  estado: ESTADOS[(i * 7) % 4].id,
  cajas: 40 + ((i * 37) % 200),
  anulado: i % 16 === 5,
}))
const COLUMNAS: ColumnaTabla<Pedido>[] = [
  { id: "codigo", titulo: "Pedido", tipo: "texto", valor: (p) => p.codigo, ancho: 120 },
  { id: "cliente", titulo: "Cliente", tipo: "texto", valor: (p) => p.cliente, ancho: 180 },
  { id: "estado", titulo: "Estado", tipo: "texto", valor: (p) => ESTADOS.find((e) => e.id === p.estado)!.titulo, ancho: 160 },
  { id: "cajas", titulo: "Cajas", tipo: "numero", valor: (p) => p.cajas, total: "suma", ancho: 104 },
]

export function PaginaCabecera() {
  const [pestana, setPestana] = useState("confirmados")
  const [estado, setEstado] = useState<Estado | null>(null)
  const [verAnulados, setVerAnulados] = useState(false)
  const [revision, setRevision] = useState<"pendientes" | "todos">("pendientes")
  const [hecho, setHecho] = useState("")
  const confirmados = pestana === "confirmados"
  const base = useMemo(() => PEDIDOS.filter((p) => verAnulados || !p.anulado), [verAnulados])
  const filas = confirmados ? base.filter((p) => !estado || p.estado === estado) : PEDIDOS.slice(0, revision === "pendientes" ? 3 : 9)
  return (
    <Cascaron migas={[{ etiqueta: "Cabecera" }]}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
        <CabeceraPantalla
          titulo="Pedidos"
          pestanas={[
            { id: "borradores", titulo: "Inbox de borradores", contador: 3, textoContador: "3 pendientes de revisar" },
            { id: "confirmados", titulo: "Pedidos confirmados" },
          ]}
          activa={pestana}
          alCambiarPestana={setPestana}
          info={<p>El color del círculo dice en qué punto está el pedido.</p>}
          masAcciones={[
            { titulo: "Notas para el agente", alPulsar: () => setHecho("Notas para el agente") },
            { titulo: "Notas y cambios de la semana", alPulsar: () => setHecho("Notas y cambios de la semana") },
          ]}
          principal={confirmados ? { titulo: "Nuevo pedido…", alPulsar: () => setHecho("Nuevo pedido") } : undefined}
          medio={
            confirmados ? (
              <ContadoresPantalla
                etiqueta="Pedidos por estado"
                contadores={ESTADOS.map((e) => ({ ...e, valor: base.filter((p) => p.estado === e.id).length }))}
                activo={estado}
                alCambiar={setEstado}
              />
            ) : undefined
          }
        />
        <p role="status" className="sr-only">
          {hecho}
        </p>
        <Tabla
          key={pestana}
          id={`muestra-cabecera-${pestana}`}
          titulo={confirmados ? "Pedidos confirmados" : "Borradores"}
          nombrePlural="pedidos"
          columnas={COLUMNAS}
          filas={filas}
          idFila={(p) => p.id}
          alto="pantalla"
          acciones={
            confirmados ? (
              <MenuVer opciones={[{ id: "anulados", titulo: "También los anulados", marcada: verAnulados, alCambiar: setVerAnulados }]} />
            ) : (
              <SelectorVer
                valor={revision}
                opciones={[
                  { id: "pendientes", titulo: "Pendientes" },
                  { id: "todos", titulo: "Todos" },
                ]}
                alCambiar={setRevision}
              />
            )
          }
        />
      </div>
    </Cascaron>
  )
}
