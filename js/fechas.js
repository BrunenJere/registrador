// @ts-check

// Fechas siempre con la hora LOCAL del celular.
//
// El error clásico que se evita acá: new Date().toISOString() devuelve la fecha y la hora en
// UTC (la hora de Greenwich). Argentina está 3 horas atrás (UTC−3), así que todo lo anotado
// después de las 21:00 quedaría con la fecha del día siguiente. Por eso las fechas se arman a
// mano con getFullYear, getMonth y getDate, que devuelven los valores locales.

/**
 * Completa con un cero a la izquierda: 5 → "05", 12 → "12".
 *
 * @param {number} n
 * @returns {string}
 */
function dosDigitos(n) {
  return String(n).padStart(2, '0');
}

/**
 * La fecha local de hoy (o de `ahora`), en el formato del historial.
 *
 * @param {Date} [ahora] el momento a convertir; si no se pasa, el momento actual
 * @returns {string} por ejemplo "2026-11-01"
 */
export function hoyLocal(ahora = new Date()) {
  const anio = ahora.getFullYear();
  const mes = dosDigitos(ahora.getMonth() + 1); // getMonth cuenta desde 0: enero es 0
  const dia = dosDigitos(ahora.getDate());
  return `${anio}-${mes}-${dia}`;
}

/**
 * El momento local con su zona horaria, para los campos `creado` y `actualizado`.
 *
 * @param {Date} [ahora] el momento a convertir; si no se pasa, el momento actual
 * @returns {string} por ejemplo "2026-11-01T21:40:05-03:00"
 */
export function momentoLocal(ahora = new Date()) {
  const hora = dosDigitos(ahora.getHours());
  const minutos = dosDigitos(ahora.getMinutes());
  const segundos = dosDigitos(ahora.getSeconds());

  // getTimezoneOffset devuelve cuántos minutos hay que SUMARLE a la hora local para llegar a
  // UTC. En Argentina da 180 (3 horas), por eso el signo se invierte: 180 → "-03:00".
  const diferencia = ahora.getTimezoneOffset();
  const signo = diferencia > 0 ? '-' : '+';
  const horasZona = dosDigitos(Math.floor(Math.abs(diferencia) / 60));
  const minutosZona = dosDigitos(Math.abs(diferencia) % 60);

  return `${hoyLocal(ahora)}T${hora}:${minutos}:${segundos}${signo}${horasZona}:${minutosZona}`;
}

/**
 * Verdadero si el texto tiene la forma aaaa-mm-dd y ese día existe en el calendario.
 *
 * @param {string} texto por ejemplo "2026-11-01"
 * @returns {boolean}
 */
export function esFechaValida(texto) {
  // 1. La forma: 4 dígitos, guion, 2 dígitos, guion, 2 dígitos.
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texto));
  if (!partes) {
    return false;
  }
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);

  // 2. Que el día exista. JavaScript no rechaza fechas imposibles: las "corre". El 30 de
  //    febrero lo convierte en el 2 de marzo. Entonces se arma la fecha y se revisa que siga
  //    siendo el mismo año, mes y día. Se usa UTC para que ningún cambio de horario de verano
  //    mueva el día.
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

/**
 * El mes de una fecha, para saber a qué archivo del historial va
 * (`Ingresos y egresos aaaa-mm`). Supone una fecha válida.
 *
 * @param {string} fecha por ejemplo "2026-11-01"
 * @returns {string} por ejemplo "2026-11"
 */
export function mesDe(fecha) {
  return fecha.slice(0, 7);
}

/**
 * Suma (o resta, con un número negativo) días a una fecha. Cruza meses y años sin problema:
 * Date.UTC acepta "el día 32 de octubre" y lo convierte en el 1 de noviembre.
 *
 * @param {string} fecha "aaaa-mm-dd"
 * @param {number} dias
 * @returns {string} "aaaa-mm-dd"
 */
export function sumarDias(fecha, dias) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  // En UTC no hay cambios de hora ni corrimientos: toISOString da la misma fecha armada.
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/**
 * El lunes de la semana de una fecha (las semanas van de lunes a domingo, como en S03).
 *
 * @param {string} fecha "aaaa-mm-dd"
 * @returns {string} "aaaa-mm-dd"
 */
export function lunesDe(fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  // getUTCDay da 0 el domingo, 1 el lunes… 6 el sábado. Días que hay que volver hasta el lunes:
  // lunes 0, martes 1… domingo 6.
  const desdeElLunes = (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
  return sumarDias(fecha, -desdeElLunes);
}

/**
 * El período que se ve en Registros: el día, la semana (de lunes a domingo), el mes o el año de
 * una fecha.
 *
 * @param {'día' | 'semana' | 'mes' | 'año'} vista
 * @param {string} fecha "aaaa-mm-dd"
 * @returns {{desde: string, hasta: string, dias: number}} desde y hasta incluidos
 */
export function periodoDe(vista, fecha) {
  if (vista === 'día') return { desde: fecha, hasta: fecha, dias: 1 };
  if (vista === 'semana') {
    const lunes = lunesDe(fecha);
    return { desde: lunes, hasta: sumarDias(lunes, 6), dias: 7 };
  }
  if (vista === 'año') {
    const anio = Number(fecha.slice(0, 4));
    // Bisiesto: divisible por 4, salvo los centenarios que no son divisibles por 400 (2100 no lo es).
    const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
    return { desde: `${anio}-01-01`, hasta: `${anio}-12-31`, dias: bisiesto ? 366 : 365 };
  }
  const [anio, mes] = fecha.split('-').map(Number);
  // El día 0 del mes siguiente es el último de este mes.
  const dias = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const primero = `${fecha.slice(0, 7)}-01`;
  return { desde: primero, hasta: sumarDias(primero, dias - 1), dias };
}

/**
 * Los lunes de las semanas que tocan un período, en orden. La primera y la última pueden empezar
 * o terminar fuera del período: 2027 arranca un viernes, así que su primera semana es la del lunes
 * 28/12/2026.
 *
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd"
 * @returns {string[]}
 */
export function semanasEntre(desde, hasta) {
  const lunes = [];
  for (let dia = lunesDe(desde); dia <= hasta; dia = sumarDias(dia, 7)) lunes.push(dia);
  return lunes;
}
