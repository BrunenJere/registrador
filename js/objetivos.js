// @ts-check

import { leerDecimal } from './alimentos.js';
import { leerEntero, leerMonto } from './numeros.js';

// Objetivos que se cambian desde el menú de ajustes (pedido del usuario, 07/12/2026). Los gráficos
// de Registros muestran cuánto se avanzó contra cada uno.
//
// Cada objetivo tiene su propio período, el que tiene sentido para lo que mide:
// - comidas: por día (lo que se come se mide en el día);
// - deporte y tiempo: por semana (la rutina de S03 es semanal);
// - plata: por mes (el presupuesto de la bóveda es mensual);
// - los km del año: por año (§18, "600 km corridos en el año").
//
// Los valores se guardan sólo en el celular (localStorage y respaldo), nunca en el código: el repo
// es público y las calorías o los macros son datos de salud. Todos arrancan vacíos: cada uno pone
// los suyos.

/**
 * @typedef {object} DefinicionDeObjetivo
 * @property {string} clave
 * @property {'comidas' | 'deporte' | 'tiempo' | 'plata'} grupo
 * @property {string} etiqueta
 * @property {string} unidad      "kcal", "g", "km", "h", "$", "días" o "" (sesiones)
 * @property {'día' | 'semana' | 'mes' | 'año'} por
 * @property {'entero' | 'decimal' | 'monto'} tipo cómo se lee lo escrito
 * @property {number} maximo      para no aceptar un número escrito de más
 */

/** @type {readonly DefinicionDeObjetivo[]} */
export const OBJETIVOS = Object.freeze([
  { clave: 'kcal', grupo: 'comidas', etiqueta: 'Calorías', unidad: 'kcal', por: 'día', tipo: 'decimal', maximo: 10000 },
  { clave: 'proteinas', grupo: 'comidas', etiqueta: 'Proteínas', unidad: 'g', por: 'día', tipo: 'decimal', maximo: 1000 },
  { clave: 'carbohidratos', grupo: 'comidas', etiqueta: 'Carbohidratos', unidad: 'g', por: 'día', tipo: 'decimal', maximo: 1000 },
  { clave: 'grasas', grupo: 'comidas', etiqueta: 'Grasas', unidad: 'g', por: 'día', tipo: 'decimal', maximo: 1000 },
  // Día entrenado: un día con cualquier registro de ejercicio (§18). Va primero: es el objetivo principal.
  { clave: 'diasEntrenados', grupo: 'deporte', etiqueta: 'Días entrenados', unidad: 'días', por: 'semana', tipo: 'entero', maximo: 7 },
  { clave: 'corridas', grupo: 'deporte', etiqueta: 'Corridas', unidad: '', por: 'semana', tipo: 'entero', maximo: 21 },
  { clave: 'fuerza', grupo: 'deporte', etiqueta: 'Sesiones de fuerza', unidad: '', por: 'semana', tipo: 'entero', maximo: 21 },
  { clave: 'km', grupo: 'deporte', etiqueta: 'Km corriendo', unidad: 'km', por: 'semana', tipo: 'decimal', maximo: 300 },
  { clave: 'horasDeporte', grupo: 'deporte', etiqueta: 'Horas de entrenamiento', unidad: 'h', por: 'semana', tipo: 'decimal', maximo: 60 },
  { clave: 'kmAnio', grupo: 'deporte', etiqueta: 'Km corriendo en el año', unidad: 'km', por: 'año', tipo: 'decimal', maximo: 10000 },
  { clave: 'horasTiempo', grupo: 'tiempo', etiqueta: 'Horas anotadas en Tiempo', unidad: 'h', por: 'semana', tipo: 'decimal', maximo: 112 },
  { clave: 'topeEgresos', grupo: 'plata', etiqueta: 'Tope de egresos', unidad: '$', por: 'mes', tipo: 'monto', maximo: 1e10 },
]);

/** @typedef {Record<string, number | null>} Objetivos clave → valor, o null si no hay objetivo */

/**
 * Todos los objetivos, a partir de lo guardado. Lo que falta o no es un número válido queda en
 * null (sin objetivo).
 *
 * @param {Record<string, unknown> | null} guardados
 * @returns {Objetivos}
 */
export function completarObjetivos(guardados) {
  const base = guardados ?? {};
  /** @type {Objetivos} */
  const objetivos = {};
  for (const { clave, maximo } of OBJETIVOS) {
    const valor = /** @type {Record<string, unknown>} */ (base)[clave];
    objetivos[clave] = typeof valor === 'number' && Number.isFinite(valor) && valor > 0 && valor <= maximo ? valor : null;
  }
  return objetivos;
}

/**
 * Lee lo escrito en el formulario de objetivos. Un campo vacío es "sin objetivo".
 *
 * @param {Record<string, string>} textos clave → lo escrito
 * @returns {{objetivos: Objetivos, errores: {campo: string, mensaje: string}[]}}
 */
export function leerObjetivos(textos) {
  /** @type {Objetivos} */
  const objetivos = {};
  const errores = [];
  for (const { clave, etiqueta, tipo, maximo } of OBJETIVOS) {
    const texto = (textos[clave] ?? '').trim();
    if (texto === '') {
      objetivos[clave] = null;
      continue;
    }
    const valor = tipo === 'entero' ? leerEntero(texto) : tipo === 'monto' ? leerMonto(texto) : leerDecimal(texto);
    if (valor === null || valor <= 0 || valor > maximo) {
      const ejemplo = tipo === 'entero' ? 'un número entero, como 4' : tipo === 'monto' ? 'un monto, como 250.000' : 'un número, como 120 o 2,5';
      errores.push({ campo: clave, mensaje: `${etiqueta}: escribí ${ejemplo}, o dejalo vacío.` });
      continue;
    }
    objetivos[clave] = valor;
  }
  return { objetivos, errores };
}

/**
 * Un objetivo llevado a otro período: 4 corridas por semana son ~17,7 en un mes de 31 días; 600 km
 * en el año son ~147,9 en los primeros 90 días ("por dónde habría que ir").
 * Las semanas tienen 7 días; los meses y los años, los suyos.
 *
 * @param {number | null} valor
 * @param {'día' | 'semana' | 'mes' | 'año'} por el período del objetivo
 * @param {number} dias los días del período que se mira
 * @param {number} [diasDelObjetivo] si el objetivo es por mes o por año, cuántos días tiene ese
 *   mes o ese año (si no se pasa: 30 o 365)
 * @returns {number | null}
 */
export function metaDelPeriodo(valor, por, dias, diasDelObjetivo) {
  if (valor === null) return null;
  const divisor = por === 'día' ? 1 : por === 'semana' ? 7 : (diasDelObjetivo ?? (por === 'mes' ? 30 : 365));
  return Math.round((valor * dias * 10) / divisor) / 10;
}
