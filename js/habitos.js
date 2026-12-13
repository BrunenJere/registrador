// @ts-check

import { normalizar } from './textos.js';

// El seguidor de hábitos (§18, pedido del usuario el 13/12/2026): cada uno arma su lista en los
// ajustes, con una meta de días por semana, y cada día un hábito está hecho o no hecho.
//
// Un hábito hecho es un registro más, con `clase: "habito"` y `datos: {habito: "Lectura"}`
// (decisión 1 de §18): existe el registro, está hecho; destildarlo lo borra. Así viaja en el
// respaldo y entra en los períodos de Registros sin otra forma de guardar. Los días y los
// promedios se calculan, no se guardan (principio 5).
//
// La lista arranca vacía: los hábitos de cada uno no van en el código (la app es para otros
// también, §17). Funciones puras, con pruebas.

/**
 * @typedef {object} Habito
 * @property {string} nombre  como se escribió, por ejemplo "Lectura"
 * @property {number} meta    días por semana, de 1 a 7
 */

/** Cuántos hábitos entran en la lista y cuántas letras cada nombre: que entren como botones. */
export const MAXIMO_DE_HABITOS = 10;
export const MAXIMO_DE_LETRAS = 30;

/**
 * Lee una meta escrita: un entero de 1 a 7, o null si no se puede.
 *
 * @param {unknown} valor un número o lo escrito en el formulario
 * @returns {number | null}
 */
export function leerMeta(valor) {
  const numero = typeof valor === 'number' ? valor : /^\s*\d+\s*$/.test(String(valor)) ? Number(valor) : NaN;
  return Number.isInteger(numero) && numero >= 1 && numero <= 7 ? numero : null;
}

/**
 * La lista de hábitos a partir de lo guardado. Deja afuera lo que no sirve (sin nombre, meta
 * fuera de 1 a 7, repetidos) en vez de fallar: lo guardado puede venir de un respaldo.
 *
 * @param {unknown} guardados
 * @returns {Habito[]}
 */
export function completarHabitos(guardados) {
  if (!Array.isArray(guardados)) return [];
  /** @type {Habito[]} */
  const habitos = [];
  for (const h of guardados) {
    const nombre = typeof h?.nombre === 'string' ? nombreLimpio(h.nombre) : '';
    const meta = leerMeta(h?.meta);
    if (nombre === '' || meta === null || habitos.length >= MAXIMO_DE_HABITOS) continue;
    if (habitos.some((x) => mismoHabito(x.nombre, nombre))) continue;
    habitos.push({ nombre, meta });
  }
  return habitos;
}

/**
 * Sin espacios de más. A diferencia de las categorías, conserva las mayúsculas: "Inglés" se ve
 * como se escribió.
 *
 * @param {string} texto
 */
function nombreLimpio(texto) {
  return texto.trim().replace(/\s+/g, ' ');
}

/**
 * Si dos nombres son el mismo hábito, sin importar mayúsculas ni tildes ("inglés" e "Ingles").
 *
 * @param {string} a
 * @param {string} b
 */
export function mismoHabito(a, b) {
  return normalizar(a) === normalizar(b);
}

/**
 * Suma un hábito al final de la lista. No cambia la que recibe.
 *
 * @param {Habito[]} habitos
 * @param {string} texto el nombre escrito
 * @param {unknown} metaEscrita la meta escrita
 * @returns {{habitos: Habito[], error: string}} error vacío si se agregó
 */
export function agregarHabito(habitos, texto, metaEscrita) {
  const nombre = nombreLimpio(texto);
  if (nombre === '') return { habitos, error: 'Escribí un nombre.' };
  if (nombre.length > MAXIMO_DE_LETRAS) return { habitos, error: `Hasta ${MAXIMO_DE_LETRAS} letras.` };
  if (habitos.some((h) => mismoHabito(h.nombre, nombre))) return { habitos, error: `«${nombre}» ya está.` };
  if (habitos.length >= MAXIMO_DE_HABITOS) return { habitos, error: `Hasta ${MAXIMO_DE_HABITOS} hábitos.` };
  const meta = leerMeta(metaEscrita);
  if (meta === null) return { habitos, error: 'La meta son los días por semana: de 1 a 7.' };
  return { habitos: [...habitos, { nombre, meta }], error: '' };
}

/**
 * Cambia la meta de un hábito. No cambia la lista que recibe.
 *
 * @param {Habito[]} habitos
 * @param {string} nombre
 * @param {unknown} metaEscrita
 * @returns {{habitos: Habito[], error: string}}
 */
export function cambiarMeta(habitos, nombre, metaEscrita) {
  const meta = leerMeta(metaEscrita);
  if (meta === null) return { habitos, error: 'La meta son los días por semana: de 1 a 7.' };
  return { habitos: habitos.map((h) => (h.nombre === nombre ? { ...h, meta } : h)), error: '' };
}

/**
 * Saca un hábito de la lista. Lo ya anotado queda guardado (y en el respaldo); sólo deja de
 * mostrarse. A diferencia de las categorías, la lista puede quedar vacía.
 *
 * @param {Habito[]} habitos
 * @param {string} nombre
 * @returns {Habito[]}
 */
export function quitarHabito(habitos, nombre) {
  return habitos.filter((h) => h.nombre !== nombre);
}

/**
 * Los registros de hábitos que cuentan: de la clase hábito y no anulados.
 *
 * @param {import('./tipos.js').Registro[]} registros
 */
function hechos(registros) {
  return registros.filter((r) => r.clase === 'habito' && !r.anulado);
}

/**
 * El registro que marca un hábito como hecho un día, o undefined si ese día no está hecho. Sirve
 * para destildar: se borra este registro.
 *
 * @param {import('./tipos.js').Registro[]} registros
 * @param {string} habito
 * @param {string} fecha "aaaa-mm-dd"
 * @returns {import('./tipos.js').Registro | undefined}
 */
export function buscarHecho(registros, habito, fecha) {
  return hechos(registros).find((r) => r.fecha === fecha && mismoHabito(r.datos.habito, habito));
}

/**
 * Los días distintos de un período en que un hábito está hecho, en orden.
 *
 * @param {import('./tipos.js').Registro[]} registros
 * @param {string} habito
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd"
 * @returns {string[]}
 */
export function diasHechos(registros, habito, desde, hasta) {
  const dias = new Set();
  for (const r of hechos(registros)) {
    if (r.fecha >= desde && r.fecha <= hasta && mismoHabito(r.datos.habito, habito)) dias.add(r.fecha);
  }
  return [...dias].sort();
}

/**
 * Cuántos días tiene un período, los dos extremos incluidos. Se cuenta acá (y no con diasEntre de
 * panel.js) para que panel.js pueda usar este archivo sin que se importen el uno al otro.
 *
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd"
 */
function cuantosDias(desde, hasta) {
  const utc = (/** @type {string} */ f) => {
    const [a, m, d] = f.split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((utc(hasta) - utc(desde)) / 86_400_000) + 1;
}

/**
 * Cada hábito de la lista en un período: los días hechos y el promedio por semana.
 *
 * El promedio es días hechos × 7 ÷ días que van, como el de los días entrenados: en un año en
 * curso, `diasQueVan` son los transcurridos (resumenDelAnio), así la parte que todavía no pasó no
 * lo baja. Si no se pasa, son los días del período.
 *
 * @param {import('./tipos.js').Registro[]} registros todos
 * @param {Habito[]} habitos la lista actual (los quitados no se muestran)
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd"
 * @param {number} [diasQueVan]
 * @returns {{nombre: string, meta: number, dias: string[], hechos: number, promedioPorSemana: number}[]}
 */
export function resumenDeHabitos(registros, habitos, desde, hasta, diasQueVan = cuantosDias(desde, hasta)) {
  return habitos.map(({ nombre, meta }) => {
    const dias = diasHechos(registros, nombre, desde, hasta);
    return {
      nombre,
      meta,
      dias,
      hechos: dias.length,
      promedioPorSemana: diasQueVan > 0 ? Math.round((dias.length * 70) / diasQueVan) / 10 : 0,
    };
  });
}
