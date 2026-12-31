// Iconos de la tabla: trazos de Lucide (licencia ISC) copiados aquí para que el paquete no dependa de la versión
// de lucide-react de cada app. 16 px, trazo 2, del color del texto.
import type { ReactNode, SVGProps } from "react"

function Icono({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-4 shrink-0"
      {...props}
    >
      {children}
    </svg>
  )
}

export const IconoBuscar = () => (
  <Icono>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </Icono>
)
export const IconoFiltro = () => (
  <Icono>
    <path d="M3 6h18" />
    <path d="M7 12h10" />
    <path d="M10 18h4" />
  </Icono>
)
export const IconoOrdenar = () => (
  <Icono>
    <path d="m3 16 4 4 4-4" />
    <path d="M7 20V4" />
    <path d="m21 8-4-4-4 4" />
    <path d="M17 4v16" />
  </Icono>
)
export const IconoAgrupar = () => (
  <Icono>
    <rect width="7" height="7" x="3" y="3" rx="1" />
    <path d="M14 4h7" />
    <path d="M14 9h7" />
    <rect width="7" height="7" x="3" y="14" rx="1" />
    <path d="M14 15h7" />
    <path d="M14 20h7" />
  </Icono>
)
export const IconoColumnas = () => (
  <Icono>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18" />
    <path d="M15 3v18" />
  </Icono>
)
export const IconoExportar = () => (
  <Icono>
    <path d="M12 15V3" />
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 10 5 5 5-5" />
  </Icono>
)
export const IconoCerrar = () => (
  <Icono>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </Icono>
)
export const IconoFlechaArriba = () => (
  <Icono>
    <path d="m5 12 7-7 7 7" />
    <path d="M12 19V5" />
  </Icono>
)
export const IconoFlechaAbajo = () => (
  <Icono>
    <path d="M12 5v14" />
    <path d="m19 12-7 7-7-7" />
  </Icono>
)
export const IconoChincheta = ({ suelta }: { suelta?: boolean }) => (
  <Icono>
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    {suelta ? <path d="m2 2 20 20" /> : null}
  </Icono>
)
export const IconoChevron = ({ abierto }: { abierto: boolean }) => (
  <Icono style={{ transform: abierto ? "rotate(90deg)" : undefined }}>
    <path d="m9 18 6-6-6-6" />
  </Icono>
)
export const IconoAviso = (props: SVGProps<SVGSVGElement>) => (
  <Icono {...props}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8v4" />
    <path d="M12 16h.01" />
  </Icono>
)
export const IconoMas = () => (
  <Icono>
    <path d="M5 12h14" />
    <path d="M12 5v14" />
  </Icono>
)
export const IconoInfo = () => (
  <Icono>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </Icono>
)
export const IconoPuntos = () => (
  <Icono>
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </Icono>
)
export const IconoVer = () => (
  <Icono>
    <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
    <circle cx="12" cy="12" r="3" />
  </Icono>
)
export const IconoHecho = () => (
  <Icono>
    <path d="M20 6 9 17l-5-5" />
  </Icono>
)
