// Agentes de IA comunes a las apps (GRL-950): `import { … } from "kit-apps-gonzalo/agentes"`. Solo en el servidor.
export { AUTONOMIAS, CABECERA_INSTRUCCIONES, componerSistema, configEfectiva, costeMicros, leerConfig, mensajeDeParada, puedeEjecutar, TIEMPO_MAXIMO_MS, TIEMPO_MINIMO_MS, } from "./logica.js";
export { ErrorPasarela, llamarPasarela, PASARELA } from "./pasarela.js";
export { TIPOS } from "./tipos.js";
export { crearAgentes, definirAgente, } from "./agente.js";
