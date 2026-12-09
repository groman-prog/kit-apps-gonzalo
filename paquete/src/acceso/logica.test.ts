import { describe, expect, it } from "vitest"

import {
  accesoQuitado,
  aFilaUsuario,
  crearLimitador,
  envioEnlaceNuevo,
  destinoSeguro,
  esAdministracion,
  esCorreoValido,
  esPapel,
  estadoUsuario,
  fechaCorta,
  mensajeErrorContrasenaNueva,
  mensajeErrorInicioSesion,
  papelDe,
  quedaOtraAdministracion,
  normalizarCorreo,
  ordenarUsuarios,
  tieneAcceso,
  urlActivar,
  validarContrasena,
} from "./logica"

const AHORA = new Date("2026-12-04T10:00:00Z")
/** Como lo guarda Supabase Auth al quitar el acceso: una fecha muy lejana. */
const BLOQUEADO = "2126-11-10T10:00:00Z"

describe("estadoUsuario", () => {
  it("es «invitado» mientras no ha elegido contraseña, aunque haya abierto el enlace", () => {
    expect(
      estadoUsuario({
        id: "1",
        last_sign_in_at: "2026-11-20T10:00:00Z",
        user_metadata: {},
      }),
    ).toBe("invitado")
    expect(estadoUsuario({ id: "1" })).toBe("invitado")
  })

  it("es «activo» cuando ya ha completado el alta", () => {
    expect(estadoUsuario({ id: "1", user_metadata: { alta_completada: true } })).toBe("activo")
  })

  it("no acepta una marca que no sea exactamente true", () => {
    expect(estadoUsuario({ id: "1", user_metadata: { alta_completada: "true" } })).toBe("invitado")
  })

  it("es «sin acceso» si se le ha quitado, haya completado el alta o no", () => {
    expect(
      estadoUsuario({
        id: "1",
        banned_until: BLOQUEADO,
        user_metadata: { alta_completada: true },
      }),
    ).toBe("sin_acceso")
    expect(estadoUsuario({ id: "1", banned_until: BLOQUEADO })).toBe("sin_acceso")
  })
})

describe("accesoQuitado", () => {
  it("vale mientras el bloqueo sigue en vigor", () => {
    expect(accesoQuitado({ banned_until: BLOQUEADO }, AHORA)).toBe(true)
    expect(accesoQuitado({ banned_until: "2026-12-01T10:00:00Z" }, AHORA)).toBe(false)
    expect(accesoQuitado({ banned_until: null }, AHORA)).toBe(false)
    expect(accesoQuitado({}, AHORA)).toBe(false)
  })

  it("una fecha que no se entiende cuenta como bloqueo", () => {
    expect(accesoQuitado({ banned_until: "no es una fecha" }, AHORA)).toBe(true)
  })
})

describe("aFilaUsuario", () => {
  it("solo enseña último acceso a los activos y pasa el correo a minúsculas", () => {
    const invitado = aFilaUsuario({
      id: "a",
      email: "Rosa@Ejemplo.es",
      invited_at: "2026-11-01T09:00:00Z",
      last_sign_in_at: "2026-11-02T09:00:00Z",
    })
    expect(invitado).toEqual({
      id: "a",
      correo: "rosa@ejemplo.es",
      estado: "invitado",
      papel: "equipo",
      invitadoEn: "2026-11-01T09:00:00Z",
      ultimoAcceso: null,
    })

    const activo = aFilaUsuario({
      id: "b",
      email: "b@ejemplo.es",
      created_at: "2026-10-01T09:00:00Z",
      last_sign_in_at: "2026-11-02T09:00:00Z",
      user_metadata: { alta_completada: true },
    })
    expect(activo.invitadoEn).toBe("2026-10-01T09:00:00Z")
    expect(activo.ultimoAcceso).toBe("2026-11-02T09:00:00Z")
  })

  it("a quien se le quita el acceso sigue en la lista, con su último acceso", () => {
    const sinAcceso = aFilaUsuario({
      id: "c",
      email: "c@ejemplo.es",
      invited_at: "2026-10-01T09:00:00Z",
      last_sign_in_at: "2026-11-02T09:00:00Z",
      banned_until: BLOQUEADO,
      user_metadata: { alta_completada: true },
    })
    expect(sinAcceso.estado).toBe("sin_acceso")
    expect(sinAcceso.ultimoAcceso).toBe("2026-11-02T09:00:00Z")

    const invitadoSinAcceso = aFilaUsuario({
      id: "d",
      email: "d@ejemplo.es",
      invited_at: "2026-10-01T09:00:00Z",
      last_sign_in_at: "2026-10-01T09:05:00Z",
      banned_until: BLOQUEADO,
    })
    expect(invitadoSinAcceso.estado).toBe("sin_acceso")
    expect(invitadoSinAcceso.ultimoAcceso).toBeNull()
  })
})

describe("ordenarUsuarios", () => {
  it("pone primero los invitados y luego ordena por correo", () => {
    const filas = ordenarUsuarios([
      {
        id: "1",
        correo: "zeta@x.es",
        estado: "activo",
        papel: "equipo",
        invitadoEn: null,
        ultimoAcceso: null,
      },
      {
        id: "2",
        correo: "beta@x.es",
        estado: "invitado",
        papel: "equipo",
        invitadoEn: null,
        ultimoAcceso: null,
      },
      {
        id: "3",
        correo: "alfa@x.es",
        estado: "activo",
        papel: "equipo",
        invitadoEn: null,
        ultimoAcceso: null,
      },
    ])
    expect(filas.map((f) => f.id)).toEqual(["2", "3", "1"])
  })

  it("deja al final a quien no tiene acceso", () => {
    const filas = ordenarUsuarios([
      {
        id: "1",
        correo: "alfa@x.es",
        estado: "sin_acceso",
        papel: "equipo",
        invitadoEn: null,
        ultimoAcceso: null,
      },
      {
        id: "2",
        correo: "zeta@x.es",
        estado: "activo",
        papel: "equipo",
        invitadoEn: null,
        ultimoAcceso: null,
      },
      {
        id: "3",
        correo: "beta@x.es",
        estado: "invitado",
        papel: "equipo",
        invitadoEn: null,
        ultimoAcceso: null,
      },
    ])
    expect(filas.map((f) => f.id)).toEqual(["3", "2", "1"])
  })
})

describe("correo", () => {
  it("normaliza espacios y mayúsculas", () => {
    expect(normalizarCorreo("  Charlie@Ejemplo.ES ")).toBe("charlie@ejemplo.es")
  })

  it("valida la forma básica", () => {
    expect(esCorreoValido("a@b.es")).toBe(true)
    expect(esCorreoValido(" a@b.es ")).toBe(true)
    expect(esCorreoValido("a@b")).toBe(false)
    expect(esCorreoValido("sin arroba")).toBe(false)
    expect(esCorreoValido("")).toBe(false)
  })
})

describe("validarContrasena", () => {
  it("pide una longitud mínima", () => {
    expect(validarContrasena("corta", "corta")).toMatch(/al menos 8/)
  })

  it("pide que las dos coincidan", () => {
    expect(validarContrasena("unaclavelarga", "otraclavelarga")).toMatch(/no coinciden/)
  })

  it("acepta una contraseña válida", () => {
    expect(validarContrasena("unaclavelarga", "unaclavelarga")).toBeNull()
  })
})

describe("mensajeErrorInicioSesion", () => {
  it("no revela si el correo existe", () => {
    const credenciales = mensajeErrorInicioSesion("Invalid login credentials")
    const desconocido = mensajeErrorInicioSesion("User not found")
    expect(credenciales).toBe(desconocido)
    expect(credenciales).toBe("El correo o la contraseña no son correctos.")
  })

  it("tampoco dice que a esa persona se le ha quitado el acceso", () => {
    expect(mensajeErrorInicioSesion("User is banned")).toBe(
      mensajeErrorInicioSesion("Invalid login credentials"),
    )
  })

  it("distingue el exceso de intentos", () => {
    expect(mensajeErrorInicioSesion("Request rate limit reached")).toMatch(/Demasiados intentos/)
  })
})

describe("destinoSeguro", () => {
  it("acepta rutas internas", () => {
    expect(destinoSeguro("/usuarios")).toBe("/usuarios")
  })

  it("rechaza otras webs, valores raros y bucles a /login", () => {
    expect(destinoSeguro("https://malo.example")).toBe("/")
    expect(destinoSeguro("//malo.example")).toBe("/")
    expect(destinoSeguro("/\\malo.example")).toBe("/")
    expect(destinoSeguro("/login?redirect=/")).toBe("/")
    expect(destinoSeguro(undefined)).toBe("/")
    expect(destinoSeguro(42)).toBe("/")
  })
})

describe("fechaCorta", () => {
  const ahora = new Date(2026, 10, 25, 12, 0)

  it("usa «Hoy» y «Ayer» con la hora", () => {
    expect(fechaCorta(new Date(2026, 10, 25, 9, 40).toISOString(), ahora)).toBe("Hoy, 09:40")
    expect(fechaCorta(new Date(2026, 10, 24, 17, 12).toISOString(), ahora)).toBe("Ayer, 17:12")
  })

  it("usa día y mes cortos, y el año si no es el actual", () => {
    expect(fechaCorta(new Date(2026, 9, 21, 8, 0).toISOString(), ahora)).toBe("21 oct")
    expect(fechaCorta(new Date(2025, 9, 21, 8, 0).toISOString(), ahora)).toBe("21 oct 2025")
  })

  it("muestra una raya si no hay fecha", () => {
    expect(fechaCorta(null, ahora)).toBe("—")
    expect(fechaCorta("no-es-fecha", ahora)).toBe("—")
  })
})

describe("tieneAcceso", () => {
  it("exige invitación y alta completada", () => {
    const alta = { alta_completada: true }
    expect(tieneAcceso({ invited_at: "2026-11-01T09:00:00Z", user_metadata: alta })).toBe(true)
    expect(tieneAcceso({ invited_at: "2026-11-01T09:00:00Z", user_metadata: {} })).toBe(false)
  })

  it("deja fuera una cuenta creada sin invitación aunque se ponga la marca", () => {
    expect(
      tieneAcceso({
        invited_at: null,
        user_metadata: { alta_completada: true },
      }),
    ).toBe(false)
    expect(tieneAcceso({ user_metadata: { alta_completada: true } })).toBe(false)
  })

  it("deja fuera a quien se le ha quitado el acceso, y vuelve a entrar si se le devuelve", () => {
    const usuario = {
      invited_at: "2026-11-01T09:00:00Z",
      user_metadata: { alta_completada: true },
    }
    expect(tieneAcceso({ ...usuario, banned_until: BLOQUEADO })).toBe(false)
    expect(tieneAcceso({ ...usuario, banned_until: null })).toBe(true)
  })
})

describe("enlace de los correos", () => {
  it("vuelve siempre a la dirección publicada de la app", () => {
    expect(urlActivar("https://ejemplo.lovable.app")).toBe("https://ejemplo.lovable.app/activar")
    expect(urlActivar("https://ejemplo.lovable.app/")).toBe("https://ejemplo.lovable.app/activar")
  })
})

describe("papeles (GRL-875)", () => {
  const conAcceso = {
    invited_at: "2026-11-01T09:00:00Z",
    user_metadata: { alta_completada: true },
  }
  const admin = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    ...conAcceso,
    app_metadata: { papel: "administracion" },
    ...extra,
  })
  const equipo = (id: string) => ({ id, ...conAcceso, app_metadata: {} })

  it("sin papel guardado, o con uno raro, es «Equipo»", () => {
    expect(papelDe({})).toBe("equipo")
    expect(papelDe({ app_metadata: null })).toBe("equipo")
    expect(papelDe({ app_metadata: { papel: "Administracion" } })).toBe("equipo")
    expect(papelDe({ app_metadata: { papel: "administracion" } })).toBe("administracion")
  })

  it("el papel que pone el propio usuario en user_metadata no cuenta", () => {
    expect(papelDe({ user_metadata: { papel: "administracion" } } as never)).toBe("equipo")
    expect(
      esAdministracion({
        ...conAcceso,
        user_metadata: { alta_completada: true, papel: "administracion" },
      }),
    ).toBe(false)
  })

  it("solo es de Administración quien además tiene acceso", () => {
    expect(esAdministracion(admin("a"))).toBe(true)
    expect(esAdministracion(admin("a", { banned_until: BLOQUEADO }))).toBe(false)
    expect(esAdministracion(admin("a", { user_metadata: {} }))).toBe(false)
    expect(esAdministracion(admin("a", { invited_at: null }))).toBe(false)
    expect(esAdministracion(equipo("b"))).toBe(false)
  })

  it("nunca deja la app sin nadie de Administración con acceso", () => {
    expect(quedaOtraAdministracion([admin("a"), equipo("b")], "a")).toBe(false)
    expect(quedaOtraAdministracion([admin("a"), admin("b")], "a")).toBe(true)
    expect(quedaOtraAdministracion([admin("a"), admin("b", { banned_until: BLOQUEADO })], "a")).toBe(false)
    expect(quedaOtraAdministracion([admin("a"), admin("b", { user_metadata: {} })], "a")).toBe(false)
    expect(quedaOtraAdministracion([admin("a"), equipo("b")], "b")).toBe(true)
  })

  it("la fila lleva el papel", () => {
    expect(aFilaUsuario({ ...admin("a"), email: "a@ejemplo.es" }).papel).toBe("administracion")
    expect(aFilaUsuario({ ...equipo("b"), email: "b@ejemplo.es" }).papel).toBe("equipo")
  })

  it("solo acepta los dos papeles", () => {
    expect(esPapel("administracion")).toBe(true)
    expect(esPapel("equipo")).toBe(true)
    expect(esPapel("admin")).toBe(false)
    expect(esPapel(undefined)).toBe(false)
  })
})

describe("mensajeErrorContrasenaNueva", () => {
  it("avisa si la contraseña aparece en listas de contraseñas robadas", () => {
    expect(
      mensajeErrorContrasenaNueva(
        "Password is known to be weak and easy to guess, please choose a different one.",
      ),
    ).toBe("Esta contraseña aparece en listas de contraseñas robadas. Elige otra.")
  })

  it("pide que sea distinta de la anterior", () => {
    expect(mensajeErrorContrasenaNueva("New password should be different from the old password.")).toMatch(
      /distinta de la anterior/,
    )
  })

  it("si no sabe qué ha pasado, lo dice sin detalles", () => {
    expect(mensajeErrorContrasenaNueva(undefined)).toBe(
      "No se ha podido guardar la contraseña. Vuelve a probar.",
    )
  })
})

describe("enlace nuevo en /activar", () => {
  it("solo se envía a quien tiene invitación", () => {
    expect(envioEnlaceNuevo(undefined)).toBeNull()
    expect(envioEnlaceNuevo({ invited_at: null })).toBeNull()
  })

  it("invita si nunca abrió el enlace y recupera si ya lo abrió", () => {
    expect(envioEnlaceNuevo({ invited_at: "2026-11-20T10:00:00Z" })).toBe("invitar")
    expect(
      envioEnlaceNuevo({
        invited_at: "2026-11-20T10:00:00Z",
        email_confirmed_at: "2026-11-21",
      }),
    ).toBe("recuperar")
  })

  it("el limitador deja un envío por clave y minuto", () => {
    const l = crearLimitador(60_000)
    expect(l.intentar("a", 0)).toBe(true)
    expect(l.intentar("a", 30_000)).toBe(false)
    expect(l.intentar("b", 30_000)).toBe(true)
    expect(l.intentar("a", 60_000)).toBe(true)
  })
})
