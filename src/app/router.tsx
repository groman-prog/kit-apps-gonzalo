import { createRootRoute, createRoute, createRouter, redirect, Outlet } from "@tanstack/react-router"
import { AlmacenProvider } from "@/datos/almacen"
import { leerBusqueda } from "@/app/busqueda"
import { PaginaTareas } from "@/paginas/tareas"
import { PaginaNueva } from "@/paginas/nueva"
import { PaginaAjustes } from "@/paginas/ajustes"
import { PaginaComponentes } from "@/paginas/componentes"
import { PaginaCabecera } from "@/paginas/cabecera"
import { PaginaTabla } from "@/paginas/tabla"
import { PaginaTablaFijas } from "@/paginas/tabla-fijas"
import { PaginaTablaPedidos } from "@/paginas/tabla-pedidos"
import { PaginaFormulario } from "@/paginas/formulario"

const raiz = createRootRoute({
  component: () => (
    <AlmacenProvider>
      <Outlet />
    </AlmacenProvider>
  ),
})

const indice = createRoute({
  getParentRoute: () => raiz,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/tareas" })
  },
})

const tareas = createRoute({
  getParentRoute: () => raiz,
  path: "/tareas",
  validateSearch: leerBusqueda,
  component: PaginaTareas,
})

const nueva = createRoute({
  getParentRoute: () => raiz,
  path: "/tareas/nueva",
  component: PaginaNueva,
})

const ajustes = createRoute({
  getParentRoute: () => raiz,
  path: "/ajustes",
  component: PaginaAjustes,
})

const componentes = createRoute({
  getParentRoute: () => raiz,
  path: "/componentes",
  component: PaginaComponentes,
})

const cabecera = createRoute({
  getParentRoute: () => raiz,
  path: "/cabecera",
  component: PaginaCabecera,
})

const tabla = createRoute({
  getParentRoute: () => raiz,
  path: "/tabla",
  component: PaginaTabla,
})

const tablaPedidos = createRoute({
  getParentRoute: () => raiz,
  path: "/tabla-pedidos",
  component: PaginaTablaPedidos,
})

const tablaFijas = createRoute({
  getParentRoute: () => raiz,
  path: "/tabla-fijas",
  component: PaginaTablaFijas,
})

const formulario = createRoute({
  getParentRoute: () => raiz,
  path: "/formulario",
  component: PaginaFormulario,
})

export const router = createRouter({
  routeTree: raiz.addChildren([indice, tareas, nueva, ajustes, componentes, cabecera, tabla, tablaPedidos, tablaFijas, formulario]),
  defaultPreload: false,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
