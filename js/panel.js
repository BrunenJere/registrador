// @ts-check

import { totalesDeComidas } from './comidas.js';
import { diasEntrenados } from './deporte.js';
import { periodoDe, semanasEntre, sumarDias } from './fechas.js';
import { registrosDelPeriodo, totales } from './resumen.js';
import { tiempoPorTema } from './tiempo.js';

// Las cuentas de los gráficos de Registros (pedido del usuario, 07/12/2026). Puras: reciben los
// registros y un período, y devuelven números. pantalla.js los dibuja.

/** Calorías por gramo de cada macro: con esto se arma la dona de las comidas. */
export const KCAL_POR_GRAMO = Object.freeze({ proteinas: 4, carbohidratos: 4, grasas: 9 });

/**
 * Los días de un período, en orden.
 *
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd"
 * @returns {string[]}
 */
export function diasEntre(desde, hasta) {
  const dias = [];
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) dias.push(dia);
  return dias;
}

const redondear = (/** @type {number} */ n, decimales = 1) => Math.round(n * 10 ** decimales) / 10 ** decimales;

/**
 * Las comidas de un período: los totales, el promedio por día con comidas anotadas (los días sin
 * nada anotado no bajan el promedio) y las kcal de cada día.
 *
 * @param {import('./tipos.js').Registro[]} registros ya filtrados al período
 * @param {string[]} dias
 */
export function resumenDeComidas(registros, dias) {
  const comidas = registros.filter((r) => r.clase === 'comida');
  const total = totalesDeComidas(comidas);
  const diasConComidas = new Set(comidas.map((r) => r.fecha)).size;
  const divisor = Math.max(diasConComidas, 1);
  return {
    total,
    diasConComidas,
    promedio: {
      kcal: redondear(total.kcal / divisor),
      proteinas: redondear(total.proteinas / divisor),
      carbohidratos: redondear(total.carbohidratos / divisor),
      grasas: redondear(total.grasas / divisor),
    },
    porDia: dias.map((fecha) => ({ fecha, valor: totalesDeComidas(comidas.filter((r) => r.fecha === fecha)).kcal })),
  };
}

/**
 * Cuánto de las kcal viene de cada macro: proteínas × 4, carbohidratos × 4, grasas × 9.
 *
 * @param {{proteinas: number, carbohidratos: number, grasas: number}} macros en gramos
 * @returns {{clave: 'proteinas' | 'carbohidratos' | 'grasas', gramos: number, kcal: number, parte: number}[]} parte de 0 a 1
 */
export function repartoDeMacros(macros) {
  const claves = /** @type {const} */ (['proteinas', 'carbohidratos', 'grasas']);
  const kcal = claves.map((c) => macros[c] * KCAL_POR_GRAMO[c]);
  const suma = kcal.reduce((a, b) => a + b, 0);
  return claves.map((clave, i) => ({
    clave,
    gramos: macros[clave],
    kcal: redondear(kcal[i]),
    parte: suma > 0 ? kcal[i] / suma : 0,
  }));
}

/**
 * La plata de un período (sólo pesos: lo viejo en USD no se mezcla): ingresos, egresos, egresos
 * por categoría de mayor a menor y egresos de cada día.
 *
 * @param {import('./tipos.js').Registro[]} registros ya filtrados al período
 * @param {string[]} dias
 */
export function resumenDePlata(registros, dias) {
  const plata = registros.filter((r) => r.clase === 'finanza' && r.datos.moneda !== 'USD');
  const { ingresos, egresos } = totales(plata).ARS;
  const egresosDe = plata.filter((r) => r.datos.tipo === 'egreso');
  /** @type {Map<string, number>} */
  const porCategoria = new Map();
  for (const r of egresosDe) porCategoria.set(r.datos.categoria, (porCategoria.get(r.datos.categoria) ?? 0) + (r.datos.monto ?? 0));
  return {
    ingresos,
    egresos,
    porCategoria: [...porCategoria]
      .map(([categoria, monto]) => ({ categoria, monto: redondear(monto, 2) }))
      .sort((a, b) => b.monto - a.monto || a.categoria.localeCompare(b.categoria, 'es')),
    porDia: dias.map((fecha) => ({
      fecha,
      valor: redondear(egresosDe.filter((r) => r.fecha === fecha).reduce((s, r) => s + (r.datos.monto ?? 0), 0), 2),
    })),
  };
}

/**
 * El deporte de un período: corridas, fuerza, km (sólo de las corridas, como S03), minutos de
 * todas las actividades y días entrenados (§18).
 *
 * @param {import('./tipos.js').Registro[]} registros ya filtrados al período
 */
export function resumenDeDeporte(registros) {
  const r = { corridas: 0, fuerza: 0, km: 0, minutos: 0, sesiones: 0, dias: diasEntrenados(registros) };
  for (const { clase, datos } of registros) {
    if (clase !== 'ejercicio') continue;
    r.sesiones++;
    if (datos.actividad === 'correr') {
      r.corridas++;
      r.km += datos.km ?? 0;
    }
    if (datos.actividad === 'fuerza') r.fuerza++;
    r.minutos += datos.minutos ?? 0;
  }
  r.km = redondear(r.km, 2);
  return r;
}

/**
 * Todo lo que muestran los gráficos de un período.
 *
 * @param {import('./tipos.js').Registro[]} registros todos
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd"
 */
export function resumenDelPeriodo(registros, desde, hasta) {
  const delPeriodo = registrosDelPeriodo(registros, desde, hasta); // sin anulados
  const dias = diasEntre(desde, hasta);
  const porTema = tiempoPorTema(delPeriodo);
  return {
    registros: delPeriodo,
    comidas: resumenDeComidas(delPeriodo, dias),
    plata: resumenDePlata(delPeriodo, dias),
    deporte: resumenDeDeporte(delPeriodo),
    tiempo: { minutos: porTema.reduce((s, t) => s + t.minutos, 0), porTema },
  };
}

/**
 * El año de una fecha, para la vista Año (§18): el deporte del año, cuántos días van, el promedio
 * de días entrenados por semana y los días entrenados de cada semana.
 *
 * "Cuántos días van" (transcurridos) es lo que permite comparar con el objetivo a la fecha: del
 * 01/01 a hoy si el año está en curso, el año entero si ya pasó, 0 si todavía no empezó. Con eso,
 * la pantalla calcula "por dónde habría que ir" con metaDelPeriodo (600 km × 90 ÷ 365 ≈ 147,9).
 *
 * El promedio por semana es días entrenados × 7 ÷ días transcurridos: así una semana a medias (la
 * del 01/01, o la de hoy) no lo baja como si fuera una semana entera sin entrenar.
 *
 * @param {import('./tipos.js').Registro[]} registros todos
 * @param {string} fecha cualquier día del año que se quiere ver, "aaaa-mm-dd"
 * @param {string} hoy "aaaa-mm-dd"
 */
export function resumenDelAnio(registros, fecha, hoy) {
  const { desde, hasta, dias } = periodoDe('año', fecha);
  const transcurridos = hoy < desde ? 0 : hoy > hasta ? dias : diasEntre(desde, hoy).length;
  const delAnio = registrosDelPeriodo(registros, desde, hasta); // sin anulados
  const deporte = resumenDeDeporte(delAnio);
  return {
    desde,
    hasta,
    dias,
    transcurridos,
    deporte,
    promedioDiasPorSemana: transcurridos > 0 ? redondear((deporte.dias * 7) / transcurridos) : 0,
    // Cada semana recortada al año: la del 28/12/2026 cuenta sólo del 01/01 al 03/01/2027.
    porSemana: semanasEntre(desde, hasta).map((lunes) => {
      const inicio = lunes < desde ? desde : lunes;
      const domingo = sumarDias(lunes, 6);
      const fin = domingo > hasta ? hasta : domingo;
      return { fecha: lunes, valor: diasEntrenados(delAnio.filter((r) => r.fecha >= inicio && r.fecha <= fin)) };
    }),
  };
}
