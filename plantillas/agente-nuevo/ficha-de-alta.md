# Ficha de alta de un agente de IA (GRL-1012)

Se rellena con Gonzalo **antes de programar nada**. Va en la descripción de la tarea de Linear del agente y, ya
aprobada, se copia al comentario de cabecera de su `definirAgente`. Sin datos reales: los ejemplos, inventados.
La guía completa está en `docs/agentes.md` del kit.

## 1. Qué hace

- **App y proceso:** en qué app trabaja y qué parte del trabajo diario le toca.
- **En una frase:** «Lee … y propone …».
- **Qué recibe:** un documento, una foto, una lista, un correo… y de dónde sale.
- **Tipo** (de `TIPOS` en el kit). Si no hay uno que sirva, se añade antes al kit.

## 2. Qué es un acierto

- **Acierto:** cuándo cuenta como bien hecho. Por ejemplo, «la persona confirma el borrador sin tocarlo». Va en
  `exito.queEsUnAcierto` y en `que_es_acierto` de su fila de `agente_config`; Control Center lo enseña.
- **Corregida y rechazada:** cuándo se usa con cambios y cuándo no se usa.
- **Por filas o entera:** si una propuesta tiene varias filas, se cuentan las filas bien (`aciertos` y `total`).
- **Lo que confirma después la app (opcional):** un dato que llega más tarde y dice si salió bien de verdad (por
  ejemplo, «el pedido se sirvió sin incidencias»). Se apunta como decisión con etapa «despues».

## 3. Dónde vive

- **Pantalla:** dónde ve la persona la propuesta y la revisa.
- **Botones:** confirmar, corregir, rechazar y «Comentar la propuesta» (`ComentarPropuesta`, de
  `kit-apps-gonzalo/agentes-pantalla`).
- **Quién revisa:** qué papel (rol) de la app.

## 4. Qué se puede corregir

- La lista de campos de la propuesta que una persona puede cambiar (`exito.campos`). Con ella se cuenta qué falla
  más (`compararPropuesta`).

## 5. Modelo, autonomía y topes

- **Modelo:** uno de los permitidos en Control Center (`modelos_ia`): barato para clasificar, potente para leer y
  revisar.
- **Autonomía:** «propone» salvo sí de Gonzalo para «actúa solo» (solo donde se puede deshacer).
- **Tope de gasto al día** (por defecto, 5 créditos) y **tope de tiempo**.

## 6. Prueba antes de encenderlo

- Unos **10 casos de ejemplo inventados**, con lo que debería proponer en cada uno.
- **Acierto mínimo** para encenderlo (por ejemplo, 8 de 10). Hasta llegar, se queda apagado.

## 7. Los síes que necesita

Marca los que apliquen; cada uno, con la recomendación:

- [ ] El agente nuevo (siempre).
- [ ] Un tipo nuevo en el kit.
- [ ] «Actúa solo».
- [ ] Un modelo nuevo en la lista de permitidos, su precio o un tope distinto del de partida.
- [ ] Usar la clave de escritura de la app para sus agentes (la primera vez en esa app).
- [ ] Datos reales donde hoy hay datos de ejemplo.
- [ ] Leer un buzón de correo o una carpeta del cliente.
