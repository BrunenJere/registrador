// @ts-check

import { normalizar } from './textos.js';

// Las categorías de plata y los medios de pago, que cada uno arma a su gusto desde los ajustes
// (pedido del usuario, 07/12/2026). Se guardan en el celular; si nunca se tocaron, se usan estas.
//
// Las de egreso son generales (decididas por el usuario el 14/11/2026, P07-14): sirven para
// cualquiera y se agregan las propias. Quitar una no cambia lo ya anotado.

/** @typedef {{egreso: string[], ingreso: string[], medios: string[]}} Listas */

/** @type {Readonly<Listas>} */
export const LISTAS_POR_DEFECTO = Object.freeze({
  egreso: ['servicios', 'comida', 'necesidades', 'gustos', 'otros'],
  ingreso: ['sueldo', 'clientes', 'becas', 'familia', 'otros'],
  medios: ['efectivo', 'débito'],
});

/** Cuántas puede tener cada lista y cuántas letras cada nombre: que entren como botones. */
export const MAXIMO_POR_LISTA = 15;
export const MAXIMO_DE_LETRAS = 30;

/**
 * Las tres listas, a partir de lo guardado. Una lista que falta, está vacía o no es una lista de
 * textos vuelve a la de por defecto.
 *
 * @param {Record<string, unknown> | null} guardadas
 * @returns {Listas}
 */
export function completarListas(guardadas) {
  /** @type {any} */
  const listas = {};
  for (const clave of /** @type {const} */ (['egreso', 'ingreso', 'medios'])) {
    const lista = guardadas?.[clave];
    const sirve = Array.isArray(lista) && lista.length > 0 && lista.every((x) => typeof x === 'string' && x.trim() !== '');
    listas[clave] = sirve ? [.../** @type {string[]} */ (lista)] : [...LISTAS_POR_DEFECTO[clave]];
  }
  return listas;
}

/**
 * Cómo se guarda un nombre: sin espacios de más y en minúsculas ("  Mercado  Pago" → "mercado pago").
 *
 * @param {string} texto
 */
export function nombreLimpio(texto) {
  return texto.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Suma un nombre al final de una lista. No cambia la que recibe.
 *
 * @param {string[]} lista
 * @param {string} texto lo que se escribió
 * @returns {{lista: string[], error: string}} error vacío si se agregó
 */
export function agregarALista(lista, texto) {
  const nombre = nombreLimpio(texto);
  if (nombre === '') return { lista, error: 'Escribí un nombre.' };
  if (nombre.length > MAXIMO_DE_LETRAS) return { lista, error: `Hasta ${MAXIMO_DE_LETRAS} letras.` };
  // Comas y comillas romperían la fila del CSV que se copia.
  if (/[",;]/.test(nombre)) return { lista, error: 'Sin comas, punto y coma ni comillas.' };
  if (lista.some((x) => normalizar(x) === normalizar(nombre))) return { lista, error: `«${nombre}» ya está.` };
  if (lista.length >= MAXIMO_POR_LISTA) return { lista, error: `Hasta ${MAXIMO_POR_LISTA} por lista.` };
  return { lista: [...lista, nombre], error: '' };
}

/**
 * Saca un nombre de una lista. Tiene que quedar al menos uno. No cambia la que recibe.
 *
 * @param {string[]} lista
 * @param {string} nombre
 * @returns {{lista: string[], error: string}}
 */
export function quitarDeLista(lista, nombre) {
  if (lista.length <= 1) return { lista, error: 'Tiene que quedar al menos una.' };
  return { lista: lista.filter((x) => x !== nombre), error: '' };
}

/**
 * La lista con un valor más al final si no estaba: al editar un registro viejo, su categoría o
 * su medio se siguen pudiendo elegir aunque ya no estén en la lista.
 *
 * @param {string[]} lista
 * @param {string | undefined} valor
 */
export function conValor(lista, valor) {
  return valor && !lista.includes(valor) ? [...lista, valor] : lista;
}
