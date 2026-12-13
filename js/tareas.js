// @ts-check

import { esFechaValida, lunesDe, sumarDias } from './fechas.js';

// Las tareas (§19, pedido del usuario el 13/12/2026): lo que uno decide hacer, para un día, para
// una semana o sin fecha todavía. Sirven para organizar el día.
//
// Van en una lista aparte (`registrador:v1:tareas`), no como registros (decisión 7): una tarea se
// mueve, se tilda y se cambia; un registro cuenta algo que ya pasó. Viajan en el respaldo.
//
// Lo que no se hizo no se arrastra solo (decisión 8): queda en "Atrasadas" hasta que se tilda, se
// mueve o se pasan todas a hoy. Funciones puras, con pruebas: no cambian la lista que reciben.

/** @typedef {'dia' | 'semana' | 'sin fecha'} Cuando */

/**
 * @typedef {object} Tarea
 * @property {string} id
 * @property {string} texto
 * @property {Cuando} cuando
 * @property {string | null} fecha  el día ("dia"), el lunes de la semana ("semana") o null ("sin fecha")
 * @property {string | null} hecha  el día en que se tildó, o null
 * @property {string} creada        momento local, como lo da momentoLocal()
 */

export const MAXIMO_DE_LETRAS_TAREA = 120;
const CUANDOS = ['dia', 'semana', 'sin fecha'];

/** Sin espacios de más. */
const limpio = (/** @type {string} */ texto) => texto.trim().replace(/\s+/g, ' ');

/**
 * El error de un texto de tarea, o '' si sirve.
 *
 * @param {unknown} texto
 */
function errorDeTexto(texto) {
  const t = typeof texto === 'string' ? limpio(texto) : '';
  if (t === '') return 'Escribí la tarea.';
  if (t.length > MAXIMO_DE_LETRAS_TAREA) return `La tarea puede tener ${MAXIMO_DE_LETRAS_TAREA} letras como mucho.`;
  return '';
}

/**
 * Dónde va una tarea: para "semana", la fecha pasa a ser el lunes de esa semana; para "sin fecha",
 * null.
 *
 * @param {unknown} cuando
 * @param {unknown} fecha
 * @returns {{cuando: Cuando, fecha: string | null, error: string}}
 */
export function ubicar(cuando, fecha) {
  if (cuando === 'sin fecha') return { cuando, fecha: null, error: '' };
  if (cuando !== 'dia' && cuando !== 'semana') return { cuando: 'sin fecha', fecha: null, error: 'Elegí cuándo: un día, una semana o sin fecha.' };
  if (typeof fecha !== 'string' || !esFechaValida(fecha)) return { cuando, fecha: null, error: 'La fecha no es válida.' };
  return { cuando, fecha: cuando === 'semana' ? lunesDe(fecha) : fecha, error: '' };
}

/**
 * Las tareas a partir de lo guardado. Deja afuera lo que no sirve en vez de fallar: lo guardado
 * puede venir de un respaldo.
 *
 * @param {unknown} guardadas
 * @returns {Tarea[]}
 */
export function completarTareas(guardadas) {
  if (!Array.isArray(guardadas)) return [];
  /** @type {Tarea[]} */
  const tareas = [];
  const ids = new Set();
  for (const t of guardadas) {
    if (typeof t?.id !== 'string' || ids.has(t.id) || errorDeTexto(t.texto) || !CUANDOS.includes(t.cuando)) continue;
    const lugar = ubicar(t.cuando, t.fecha);
    if (lugar.error || (t.cuando !== 'sin fecha' && lugar.fecha !== t.fecha)) continue;
    const hecha = typeof t.hecha === 'string' && esFechaValida(t.hecha) ? t.hecha : null;
    ids.add(t.id);
    tareas.push({ id: t.id, texto: limpio(t.texto), cuando: lugar.cuando, fecha: lugar.fecha, hecha, creada: typeof t.creada === 'string' ? t.creada : '' });
  }
  return tareas;
}

/**
 * Suma una tarea al final de la lista.
 *
 * @param {Tarea[]} tareas
 * @param {{texto: string, cuando: Cuando, fecha: string | null}} nueva
 * @param {string} momento cuándo se crea (momentoLocal())
 * @param {string} [id]
 * @returns {{tareas: Tarea[], error: string}} error vacío si se agregó
 */
export function agregarTarea(tareas, nueva, momento, id = crypto.randomUUID()) {
  const error = errorDeTexto(nueva.texto);
  if (error) return { tareas, error };
  const lugar = ubicar(nueva.cuando, nueva.fecha);
  if (lugar.error) return { tareas, error: lugar.error };
  return { tareas: [...tareas, { id, texto: limpio(nueva.texto), cuando: lugar.cuando, fecha: lugar.fecha, hecha: null, creada: momento }], error: '' };
}

/**
 * Cambia el texto o el cuándo de una tarea (moverla es cambiarle el cuándo).
 *
 * @param {Tarea[]} tareas
 * @param {string} id
 * @param {{texto?: string, cuando?: Cuando, fecha?: string | null}} cambios
 * @returns {{tareas: Tarea[], error: string}}
 */
export function cambiarTarea(tareas, id, cambios) {
  const tarea = tareas.find((t) => t.id === id);
  if (!tarea) return { tareas, error: 'No se encontró esa tarea. Puede que ya se haya borrado.' };
  const texto = cambios.texto ?? tarea.texto;
  const error = errorDeTexto(texto);
  if (error) return { tareas, error };
  const lugar = ubicar(cambios.cuando ?? tarea.cuando, cambios.fecha === undefined ? tarea.fecha : cambios.fecha);
  if (lugar.error) return { tareas, error: lugar.error };
  return { tareas: tareas.map((t) => (t.id === id ? { ...t, texto: limpio(texto), cuando: lugar.cuando, fecha: lugar.fecha } : t)), error: '' };
}

/**
 * Tilda una tarea (hecha hoy) o, si ya estaba hecha, la destilda.
 *
 * @param {Tarea[]} tareas
 * @param {string} id
 * @param {string} hoy
 * @returns {Tarea[]}
 */
export function tildarTarea(tareas, id, hoy) {
  return tareas.map((t) => (t.id === id ? { ...t, hecha: t.hecha ? null : hoy } : t));
}

/**
 * @param {Tarea[]} tareas
 * @param {string} id
 * @returns {Tarea[]}
 */
export function borrarTarea(tareas, id) {
  return tareas.filter((t) => t.id !== id);
}

/**
 * Las que no se hicieron a tiempo: de un día anterior a hoy, o de una semana que ya terminó. La de
 * hoy y la de esta semana no están atrasadas. De la más vieja a la más nueva.
 *
 * @param {Tarea[]} tareas
 * @param {string} hoy
 * @returns {Tarea[]}
 */
export function atrasadas(tareas, hoy) {
  const lunes = lunesDe(hoy);
  return tareas
    .filter((t) => !t.hecha && t.fecha !== null && ((t.cuando === 'dia' && t.fecha < hoy) || (t.cuando === 'semana' && t.fecha < lunes)))
    .sort((a, b) => /** @type {string} */ (a.fecha).localeCompare(/** @type {string} */ (b.fecha)));
}

/**
 * Las de un día (hechas o no), en el orden en que se agregaron.
 *
 * @param {Tarea[]} tareas
 * @param {string} fecha
 */
export function tareasDelDia(tareas, fecha) {
  return tareas.filter((t) => t.cuando === 'dia' && t.fecha === fecha);
}

/**
 * Las de la semana de esa fecha que no tienen día.
 *
 * @param {Tarea[]} tareas
 * @param {string} fecha cualquier día de la semana
 */
export function tareasDeLaSemana(tareas, fecha) {
  const lunes = lunesDe(fecha);
  return tareas.filter((t) => t.cuando === 'semana' && t.fecha === lunes);
}

/**
 * La bandeja: las que no tienen fecha y no se hicieron. Las que se tildaron hoy siguen a la vista
 * (tachadas) por si fue sin querer; desde mañana ya no se muestran, pero quedan guardadas.
 *
 * @param {Tarea[]} tareas
 * @param {string} hoy
 */
export function tareasSinFecha(tareas, hoy) {
  return tareas.filter((t) => t.cuando === 'sin fecha' && (!t.hecha || t.hecha === hoy));
}

/**
 * "Pasar todas a hoy": las atrasadas pasan al día de hoy.
 *
 * @param {Tarea[]} tareas
 * @param {string} hoy
 * @returns {Tarea[]}
 */
export function pasarAHoy(tareas, hoy) {
  const ids = new Set(atrasadas(tareas, hoy).map((t) => t.id));
  return tareas.map((t) => (ids.has(t.id) ? { ...t, cuando: /** @type {Cuando} */ ('dia'), fecha: hoy } : t));
}

/**
 * Las tareas de un período y cuántas se hicieron, para Registros ("4 de 6 hechas") y el Copiar
 * detalle: las de cada día del período y las de las semanas que entran enteras en él.
 *
 * @param {Tarea[]} tareas
 * @param {string} desde
 * @param {string} hasta
 * @returns {{tareas: Tarea[], total: number, hechas: number}}
 */
export function resumenDeTareas(tareas, desde, hasta) {
  const delPeriodo = tareas.filter((t) => {
    if (t.fecha === null) return false;
    if (t.cuando === 'dia') return t.fecha >= desde && t.fecha <= hasta;
    return t.fecha >= desde && sumarDias(t.fecha, 6) <= hasta;
  });
  return { tareas: delPeriodo, total: delPeriodo.length, hechas: delPeriodo.filter((t) => t.hecha).length };
}
