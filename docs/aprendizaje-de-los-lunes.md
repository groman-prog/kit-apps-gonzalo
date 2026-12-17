# Aprendizaje de los lunes (GRL-1091)

Versión básica del plan «Los agentes aprenden de cada corrección» (GRL-1085), aprobada por Gonzalo el 17 dic 2026. La
hace una tarea programada del proyecto «Base Común» cada lunes, en una conversación nueva. Es común a todos los
agentes de todas las apps y sustituye a la tarea «Mejoras semanales de los agentes de Core», que dejaba un documento en
Drive.

Qué hace: lee las correcciones de la semana de cada agente, junta los fallos que se repiten y los deja como «asuntos de
aprendizaje» en Control Center, en la ficha de cada agente (bloque «Aprendizaje»). Los asuntos se repasan con Gonzalo
en sesiones: nadie cambia instrucciones ni código de un agente por su cuenta.

## Dónde está cada cosa

- Apps con agentes y su proyecto de Lovable (solo lectura en todas):
  - Core Arrebola `23f3b00f-438b-4a4e-86ff-cb90f0b99d1d`: facturas de compra, pedidos por correo y vigilante.
  - Terrats `8ca33d7b-c32e-4fe9-8c7a-f41f777d6144`: gestoría (columnas y asociación).
  - CSE `a0ec5283-0f6c-41c1-8bc8-b81f724f856e`: facturas por correo (cuando tenga las tablas comunes, GRL-952).
  - Si una app nueva tiene `agente_decision`, entra sola: mira las cuatro con `query_database`.
- Asuntos: tabla `aprendizaje_asunto` de Control Center (Lovable `4429b7e5-1117-44e0-9b46-5af11ad1448e`). La app de
  cada asunto es la fila de `aplicaciones` con ese nombre («Core Arrebola», «App Terrats», «CSE Singular Stays»).
- Tarea del plan: GRL-1085. Tarea de esta receta: GRL-1091.

La ventana son los 7 días anteriores a la hora en que corre.

## 1. Leer las correcciones de la semana

En cada app, solo leyendo:

```sql
select e.agente, e.id as ejecucion, d.creado_en, d.resultado, d.etapa, d.campos_corregidos, d.valor_final, d.comentario,
       e.entrada, e.salida
from agente_decision d
join agente_ejecucion e on e.id = d.ejecucion_id
where d.creado_en >= now() - interval '7 days'
  and d.resultado in ('corregida', 'rechazada')
order by e.agente, d.creado_en;
```

- Si los nombres de columna no coinciden en una app, mira su migración del molde (`*_agentes*.sql`) y adapta la
  consulta; no cambies nada en la base.
- Core, además: `factura_recibida` (`propuesta_agente` frente a `correccion`) y los pedidos en borrador corregidos
  (`pedido_borrador`, `linea_pedido_borrador`) de la ventana. Son las mismas correcciones vistas desde la pantalla.
- Cuenta también los aciertos de cada agente para el informe (`resultado = 'acierto'`).

## 2. Juntar los fallos que se repiten

1. Por agente, agrupa las correcciones que fallan en lo mismo: el mismo campo corregido con el mismo tipo de error
   (por ejemplo, «la fecha sale en formato americano», «confunde el proveedor cuando el CIF viene sin guion»), o el
   mismo motivo en el comentario de la persona.
2. Un grupo es un asunto si pasa **dos veces o más** en la ventana, o si ya existe como asunto abierto o resuelto.
   Lo suelto va al informe como «visto una vez».
3. Para cada asunto decide dónde se arregla (`donde`):
   - `instrucciones`: el agente se equivoca y lo arreglaría una línea en su texto o un ejemplo;
   - `codigo`: el código de la app le pasa mal los datos o la comprobación deja pasar algo que no debe;
   - `datos`: falta o está mal un dato maestro (un proveedor, un artículo, una equivalencia).
4. Ponle un `patron` corto y estable en minúsculas con guiones (`fecha-formato-americano`): es lo que hace que la
   semana siguiente se sume al mismo asunto y no se cree otro.

## 3. Apuntar los asuntos en Control Center

Una fila por asunto. Se escribe con `query_database` en Control Center y se comprueba leyendo:

```sql
insert into public.aprendizaje_asunto (app_id, agente, patron, titulo, que_pasa, donde, recomendacion, veces, casos,
  primera_vez, ultima_vez)
values ((select id from public.aplicaciones where nombre = '<app>'), '<clave del agente>', '<patron>', '<título>',
  '<qué pasa>', '<donde>', '<recomendación>', <n>, array['<id de ejecución>', …], '<primera>', '<última>')
on conflict (app_id, agente, patron) do update set
  titulo = excluded.titulo, que_pasa = excluded.que_pasa, donde = excluded.donde,
  recomendacion = excluded.recomendacion,
  veces = aprendizaje_asunto.veces + excluded.veces,
  casos = (select array_agg(distinct x) from unnest(aprendizaje_asunto.casos || excluded.casos) x)[1:50],
  ultima_vez = greatest(aprendizaje_asunto.ultima_vez, excluded.ultima_vez),
  estado = case when aprendizaje_asunto.estado = 'resuelto' then 'abierto' else aprendizaje_asunto.estado end,
  estado_cambiado_en = case when aprendizaje_asunto.estado = 'resuelto' then now()
    else aprendizaje_asunto.estado_cambiado_en end,
  actualizado_en = now();
```

- `veces` suma solo los casos nuevos: antes de escribir, quita los ids de ejecución que ya están en `casos`.
- Un asunto **resuelto** que vuelve a pasar se reabre (el arreglo no funcionó). Uno **descartado** no se reabre nunca:
  solo se le suman los casos.
- Textos en español llano y cortos: `titulo` en una frase, `que_pasa` con lo que hace mal y cuántas veces,
  `recomendacion` con el cambio que propones. Nunca nombres de personas, correos, importes ni datos del cliente:
  los casos se ven desde la ficha del agente, por su id.
- Es lo único que se escribe. No se toca ninguna otra tabla de ninguna app.

## Informe y mensaje

- Comentario en GRL-1091 que empieza por «Claude · APRENDIZAJE DE LOS LUNES <fecha>»: por agente, aciertos y
  correcciones de la semana, asuntos nuevos, sumados y reabiertos, y lo visto una vez.
- Mensaje final a Gonzalo, corto y en llano: cuántos asuntos hay abiertos y en qué agentes, y que los tiene en
  Control Center, en la ficha de cada agente. Si no hubo correcciones, una sola línea.

## Lo que no hace

- No cambia instrucciones, código ni datos de ninguna app, ni publica.
- No escribe a personas ni a los bots.
- No toca secretos, accesos ni `.github/workflows/`.
