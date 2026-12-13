// @ts-check

// El peso (§19): un registro por día con los kg (`clase: 'peso'`, `datos: {kg}`). El objetivo es un
// número o un rango (70 – 72 kg) y un ritmo en kg por semana. La línea esperada arranca en el
// primer peso del año y va a ese ritmo hasta llegar al objetivo; de ahí en adelante, se sostiene.
// Sirve igual para bajar o para subir: la dirección sale de dónde está el primer peso.
//
// Los números de cada uno (el peso de partida, el rango, el ritmo) se guardan en el celular, nunca
// en el código: son datos de salud y el repo es público.

/** @typedef {{fecha: string, kg: number}} Peso */
/** @typedef {{min: number, max: number}} Rango */

/** Días entre dos fechas "aaaa-mm-dd" (b − a). */
function diasDeDiferencia(/** @type {string} */ a, /** @type {string} */ b) {
  const utc = (/** @type {string} */ f) => {
    const [anio, mes, dia] = f.split('-').map(Number);
    return Date.UTC(anio, mes - 1, dia);
  };
  return Math.round((utc(b) - utc(a)) / 86400000);
}

/** "2026-12-13" + 5 días. */
function sumar(/** @type {string} */ fecha, /** @type {number} */ dias) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** Redondea a dos decimales (los kg se anotan con dos como mucho). */
const redondo = (/** @type {number} */ kg) => Math.round(kg * 100) / 100;

/**
 * Todos los pesos anotados (sin los anulados), del más viejo al más nuevo.
 *
 * @param {readonly import('./tipos.js').Registro[]} registros
 * @returns {Peso[]}
 */
export function pesosAnotados(registros) {
  return registros
    .filter((r) => r.clase === 'peso' && !r.anulado && typeof r.datos?.kg === 'number')
    .map((r) => ({ fecha: r.fecha, kg: r.datos.kg }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * El registro de peso de ese día, si lo hay (se anota uno por día).
 *
 * @param {readonly import('./tipos.js').Registro[]} registros
 * @param {string} fecha
 */
export function buscarPesoDelDia(registros, fecha) {
  return registros.find((r) => r.clase === 'peso' && !r.anulado && r.fecha === fecha);
}

/**
 * El objetivo como rango: un número solo es un rango de un punto; si se escribieron los dos al
 * revés, se ordenan. Sin ninguno, null.
 *
 * @param {number | null} desde
 * @param {number | null} hasta
 * @returns {Rango | null}
 */
export function rangoObjetivo(desde, hasta) {
  const valores = [desde, hasta].filter((x) => typeof x === 'number');
  if (valores.length === 0) return null;
  return { min: Math.min(...valores), max: Math.max(...valores) };
}

/**
 * Cuánto falta para entrar al rango: positivo si hay que bajar, negativo si hay que subir, 0 si ya
 * está adentro.
 *
 * @param {number} kg
 * @param {Rango} rango
 */
export function faltaParaElRango(kg, rango) {
  if (kg > rango.max) return redondo(kg - rango.max);
  if (kg < rango.min) return redondo(kg - rango.min);
  return 0;
}

/**
 * El peso esperado en una fecha: desde el de partida, a `ritmo` kg por semana hacia el rango, y
 * quieto al llegar. Antes del de partida, o sin ritmo o sin objetivo, null.
 *
 * @param {string} fecha
 * @param {Peso | null} inicio el primer peso del año
 * @param {number | null} ritmo kg por semana
 * @param {Rango | null} rango
 * @returns {number | null}
 */
export function pesoEsperado(fecha, inicio, ritmo, rango) {
  if (!inicio || !ritmo || !rango) return null;
  const dias = diasDeDiferencia(inicio.fecha, fecha);
  if (dias < 0) return null;
  const movido = (ritmo * dias) / 7;
  if (inicio.kg > rango.max) return redondo(Math.max(inicio.kg - movido, rango.max));
  if (inicio.kg < rango.min) return redondo(Math.min(inicio.kg + movido, rango.min));
  return inicio.kg; // ya está en el rango: se sostiene
}

/**
 * El día en que la línea esperada llega al rango, o null si ya arranca adentro.
 *
 * @param {Peso} inicio
 * @param {number} ritmo
 * @param {Rango} rango
 * @returns {string | null}
 */
export function fechaDeLlegada(inicio, ritmo, rango) {
  const falta = Math.abs(faltaParaElRango(inicio.kg, rango));
  if (falta === 0) return null;
  return sumar(inicio.fecha, Math.ceil((falta / ritmo) * 7));
}

/**
 * Los puntos de la línea esperada dentro de un período (para dibujarla): el comienzo, el día en que
 * llega al rango si cae adentro, y el final. Vacía si no hay con qué calcularla o si el período
 * termina antes del peso de partida.
 *
 * @param {string} desde
 * @param {string} hasta
 * @param {Peso | null} inicio
 * @param {number | null} ritmo
 * @param {Rango | null} rango
 * @returns {Peso[]}
 */
export function lineaEsperada(desde, hasta, inicio, ritmo, rango) {
  if (!inicio || !ritmo || !rango || hasta < inicio.fecha) return [];
  const comienzo = desde > inicio.fecha ? desde : inicio.fecha;
  const fechas = [comienzo];
  const llegada = fechaDeLlegada(inicio, ritmo, rango);
  if (llegada && llegada > comienzo && llegada < hasta) fechas.push(llegada);
  if (hasta !== comienzo) fechas.push(hasta);
  return fechas.map((fecha) => ({ fecha, kg: /** @type {number} */ (pesoEsperado(fecha, inicio, ritmo, rango)) }));
}

/**
 * Lo que muestra la tarjeta Peso de un período.
 *
 * @param {readonly import('./tipos.js').Registro[]} registros
 * @param {string} desde
 * @param {string} hasta
 * @param {{desde: number | null, hasta: number | null, ritmo: number | null}} objetivo
 */
export function resumenDePeso(registros, desde, hasta, objetivo) {
  const todos = pesosAnotados(registros);
  const puntos = todos.filter((p) => p.fecha >= desde && p.fecha <= hasta);
  const hastaElFinal = todos.filter((p) => p.fecha <= hasta);
  const ultimo = hastaElFinal.at(-1) ?? null;
  // El cambio: el último del período contra el último de antes (o, si no hay, el primero del período).
  const antes = todos.filter((p) => p.fecha < desde).at(-1) ?? null;
  const base = antes ?? (puntos.length > 1 ? puntos[0] : null);
  const cambio = puntos.length > 0 && base ? redondo(/** @type {Peso} */ (puntos.at(-1)).kg - base.kg) : null;

  const rango = rangoObjetivo(objetivo.desde, objetivo.hasta);
  // La línea arranca en el primer peso del año del período.
  const inicio = todos.find((p) => p.fecha.slice(0, 4) === hasta.slice(0, 4)) ?? null;
  const esperado = ultimo ? pesoEsperado(ultimo.fecha, inicio, objetivo.ritmo, rango) : null;
  return {
    puntos,
    ultimo,
    cambio,
    rango,
    falta: ultimo && rango ? faltaParaElRango(ultimo.kg, rango) : null,
    esperado,
    diferencia: ultimo && esperado !== null ? redondo(ultimo.kg - esperado) : null,
    linea: lineaEsperada(desde, hasta, inicio, objetivo.ritmo, rango),
  };
}
